/**
 * Quick Games Studio leaderboard Worker (Cloudflare Workers + D1). No dependencies.
 *
 *   POST /v1/:game/score   { score, token? , guest? }   -> your best and rank, this week and all time
 *   GET  /v1/:game/top?board=week|all&limit=10&me=KEY -> top entries (+ your row)
 *   GET  /privacy                                       -> the privacy notice the games link to
 *
 * Identity, following CrazyGames' account rules:
 * - Signed in on CrazyGames: the game sends the SDK's user token (a JWT). We verify its signature
 *   against CrazyGames' published keys and check it belongs to this game, then use their userId
 *   and username. A user id sent by the browser is never trusted.
 * - Guest: the game sends a random id it generated. The stored key is a hash of it, and the name
 *   is generated from it ("Turbo Intern #42"), so no typed text ever reaches the board.
 */
import { GAMES, type GameConfig } from './games';
import { metered, type Meter } from './meter';

export interface Env {
  DB: D1Database;
  IP_LIMIT?: RateLimit;
  PLAYER_LIMIT?: RateLimit;
  [secret: string]: unknown;
}

const CORS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS, ...extra },
  });
}

// ---------------------------------------------------------------------------------------------
// Weeks: Monday 09:00 UTC, the same reset as CrazyGames leaderboard seasons.
// ---------------------------------------------------------------------------------------------
const WEEK_OFFSET_MS = 9 * 3600_000;

export function weekStart(now: number): number {
  const shifted = new Date(now - WEEK_OFFSET_MS);
  const day = (shifted.getUTCDay() + 6) % 7; // Monday = 0
  const monday = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate() - day);
  return monday + WEEK_OFFSET_MS;
}

export function weekKey(now: number): string {
  return 'w' + new Date(weekStart(now)).toISOString().slice(0, 10);
}

export function dayKey(now: number): string {
  return 'd' + new Date(now).toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------------------------
// Identity
// ---------------------------------------------------------------------------------------------
interface Player {
  key: string;
  name: string;
  cgUserId?: string;
}

const ADJECTIVES = [
  'Sleepy', 'Turbo', 'Caffeinated', 'Grumpy', 'Sneaky', 'Overworked', 'Flying', 'Lucky',
  'Spicy', 'Wobbly', 'Mighty', 'Confused', 'Speedy', 'Fancy', 'Bouncy', 'Rogue',
];
const ROLES = [
  'Intern', 'Accountant', 'Manager', 'Clerk', 'Temp', 'Analyst', 'Receptionist', 'Janitor',
  'Boss', 'Courier', 'Designer', 'Coder', 'Barista', 'Auditor', 'Trainee', 'Admin',
];

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function guestPlayer(guestId: string): Promise<Player> {
  const h = await sha256Hex('qgs-guest:' + guestId);
  const adj = parseInt(h.slice(24, 26), 16) % ADJECTIVES.length;
  const role = parseInt(h.slice(26, 28), 16) % ROLES.length;
  const num = 10 + (parseInt(h.slice(28, 32), 16) % 90);
  const name = `${ADJECTIVES[adj]} ${ROLES[role]} #${num}`;
  return { key: 'g:' + h.slice(0, 24), name };
}

function b64urlToBytes(s: string): Uint8Array {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

interface Jwk extends JsonWebKey {
  kid?: string;
}
let jwksCache: { at: number; keys: Jwk[] } | null = null;

const CG_JWKS = 'https://userportal.crazygames.com/.well-known/jwks.json';

async function crazyGamesKeys(url: string, force = false): Promise<Jwk[]> {
  if (!force && jwksCache && Date.now() - jwksCache.at < 3600_000) return jwksCache.keys;
  const res = await fetch(url, {
    cf: { cacheTtl: 3600 },
  });
  if (!res.ok) throw new Error('jwks ' + res.status);
  const data = (await res.json()) as { keys?: Jwk[] };
  jwksCache = { at: Date.now(), keys: data.keys ?? [] };
  return jwksCache.keys;
}

/** Verifies a CrazyGames user token (RS256) and that it was issued for this game. */
async function crazyGamesPlayer(token: string, gameId: string, jwksUrl: string): Promise<Player | null> {
  if (!gameId) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0]))) as { alg?: string; kid?: string };
    if (header.alg !== 'RS256') return null;
    let jwk = (await crazyGamesKeys(jwksUrl)).find((k) => k.kid === header.kid);
    if (!jwk) jwk = (await crazyGamesKeys(jwksUrl, true)).find((k) => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const ok = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      key,
      b64urlToBytes(parts[2]),
      new TextEncoder().encode(parts[0] + '.' + parts[1]),
    );
    if (!ok) return null;
    const p = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1]))) as {
      userId?: string;
      gameId?: string | number;
      username?: string;
      exp?: number;
    };
    if (!p.userId || String(p.gameId) !== gameId) return null;
    if (!p.exp || p.exp * 1000 < Date.now()) return null;
    const name = (p.username ?? '').replace(/[^A-Za-z0-9._]/g, '').slice(0, 20) || 'Player';
    return { key: 'c:' + p.userId, name, cgUserId: p.userId };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------------------------------
// Read cost is what the free plan limits (5M rows/day), so nothing here scans a whole board:
// - totals and far-down ranks come from `hist`, a running count of players per score bucket
//   (bucket = floor(sqrt(score)), about 100 buckets for a 10 km game);
// - exact ranks are counted only near the top (at most EXACT_LIMIT rows scanned);
// - the top-10 list and the histogram are cached in memory for a few seconds per Worker instance.
const EXACT_LIMIT = 100;
const CACHE_MS = 10_000;

export const bucketOf = (score: number): number => Math.floor(Math.sqrt(score));

interface HistRow {
  bucket: number;
  n: number;
}

export interface Rank {
  rank: number;
  best: number;
  /** Set when the rank is estimated from the histogram (more than EXACT_LIMIT players ahead). */
  approx?: true;
  /** Percentile for approximate ranks: "top 8%". */
  top?: number;
}

const memo = new Map<string, { at: number; value: unknown }>();

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value as T;
  const value = await load();
  memo.set(key, { at: Date.now(), value });
  if (memo.size > 200) memo.delete(memo.keys().next().value as string);
  return value;
}

function forget(game: string, period: string): void {
  for (const k of [...memo.keys()]) if (k.includes(`|${game}|${period}|`)) memo.delete(k);
}

async function readHist(env: Env, game: string, period: string, fresh = false): Promise<HistRow[]> {
  const load = async () =>
    (
      await env.DB.prepare('SELECT bucket, n FROM hist WHERE game = ?1 AND period = ?2 AND n > 0')
        .bind(game, period)
        .all<HistRow>()
    ).results;
  return fresh ? load() : cached(`hist|${game}|${period}|`, load);
}

const histTotal = (h: HistRow[]): number => h.reduce((s, r) => s + r.n, 0);

async function rankOf(env: Env, game: string, period: string, score: number, hist: HistRow[]): Promise<Rank> {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM (SELECT 1 FROM scores WHERE game = ?1 AND period = ?2 AND score > ?3 LIMIT ${EXACT_LIMIT})`,
  )
    .bind(game, period, score)
    .first<{ n: number }>();
  const ahead = row?.n ?? 0;
  if (ahead < EXACT_LIMIT) return { rank: ahead + 1, best: score };

  // Far down the board: estimate from the histogram (players in higher buckets, plus the share
  // of this bucket that sits above the score).
  const b = bucketOf(score);
  const lo = b * b;
  const hi = (b + 1) * (b + 1) - 1;
  let above = 0;
  let inBucket = 0;
  for (const r of hist) {
    if (r.bucket > b) above += r.n;
    else if (r.bucket === b) inBucket = r.n;
  }
  const rank = Math.max(EXACT_LIMIT + 1, above + Math.round((inBucket * (hi - score)) / (hi - lo + 1)) + 1);
  const total = Math.max(rank, histTotal(hist));
  return { rank, best: score, approx: true, top: Math.max(1, Math.ceil((rank / total) * 100)) };
}

/**
 * Records a run on one board. Writes only when the run beats the player's best there (or the
 * player is new), and keeps the histogram in step in the same transaction.
 */
function writeBest(
  env: Env,
  game: string,
  period: string,
  p: Player,
  score: number,
  old: { score: number; name: string } | undefined,
  now: number,
): D1PreparedStatement[] {
  const inc = (bucket: number, by: number) =>
    env.DB.prepare(
      'INSERT INTO hist (game, period, bucket, n) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (game, period, bucket) DO UPDATE SET n = n + ?4',
    ).bind(game, period, bucket, by);
  if (!old) {
    return [
      env.DB.prepare('INSERT INTO scores (game, period, player, name, score, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)').bind(
        game, period, p.key, p.name, score, now,
      ),
      inc(bucketOf(score), 1),
    ];
  }
  if (score > old.score) {
    const out = [
      env.DB.prepare('UPDATE scores SET score = ?4, name = ?5, updated_at = ?6 WHERE game = ?1 AND period = ?2 AND player = ?3').bind(
        game, period, p.key, score, p.name, now,
      ),
    ];
    if (bucketOf(score) !== bucketOf(old.score)) out.push(inc(bucketOf(old.score), -1), inc(bucketOf(score), 1));
    return out;
  }
  if (p.name !== old.name) {
    // A CrazyGames player renamed themselves: keep the board in step.
    return [env.DB.prepare('UPDATE scores SET name = ?4 WHERE game = ?1 AND period = ?2 AND player = ?3').bind(game, period, p.key, p.name)];
  }
  return [];
}

// ---------------------------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------------------------
async function limited(binding: RateLimit | undefined, key: string): Promise<boolean> {
  if (!binding) return false;
  try {
    const { success } = await binding.limit({ key });
    return !success;
  } catch {
    return false;
  }
}

async function submit(req: Request, env: Env, ctx: ExecutionContext, slug: string, game: GameConfig): Promise<Response> {
  const ip = req.headers.get('CF-Connecting-IP') ?? 'local';
  if (await limited(env.IP_LIMIT, await sha256Hex('ip:' + ip))) return json({ error: 'slow down' }, 429);

  let body: { score?: unknown; token?: unknown; guest?: unknown; board?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad json' }, 400);
  }
  const score = typeof body.score === 'number' ? Math.floor(body.score) : NaN;
  if (!Number.isFinite(score) || score < 1 || score > game.maxScore) return json({ error: 'bad score' }, 400);
  const recordDaily = body.board === 'daily';

  let player: Player | null = null;
  if (typeof body.token === 'string' && body.token.length < 4096) {
    const gameId = typeof env[game.cgGameIdVar] === 'string' ? (env[game.cgGameIdVar] as string) : '';
    // CG_JWKS_URL exists only so local tests can sign their own tokens; never set it in production.
    const jwksUrl = typeof env.CG_JWKS_URL === 'string' && env.CG_JWKS_URL ? env.CG_JWKS_URL : CG_JWKS;
    player = await crazyGamesPlayer(body.token, gameId, jwksUrl);
  }
  if (!player && typeof body.guest === 'string' && /^[A-Za-z0-9]{16,64}$/.test(body.guest)) {
    player = await guestPlayer(body.guest);
  }
  if (!player) return json({ error: 'no player' }, 400);
  if (await limited(env.PLAYER_LIMIT, player.key)) return json({ error: 'slow down' }, 429);

  const now = Date.now();
  const week = weekKey(now);
  const day = dayKey(now);
  const periods = recordDaily ? [week, 'all', day] : [week, 'all'];
  const placeholders = periods.map((_, i) => `?${i + 2}`).join(', ');
  const { results: mine } = await env.DB.prepare(
    `SELECT period, score, name FROM scores WHERE game = ?1 AND period IN (${placeholders}) AND player = ?${periods.length + 2}`,
  )
    .bind(slug, ...periods, player.key)
    .all<{ period: string; score: number; name: string }>();
  const old = (period: string) => mine.find((r) => r.period === period);
  const writes = [
    ...writeBest(env, slug, week, player, score, old(week), now),
    ...writeBest(env, slug, 'all', player, score, old('all'), now),
    ...(recordDaily ? writeBest(env, slug, day, player, score, old(day), now) : []),
  ];
  if (writes.length) {
    await env.DB.batch(writes);
    forget(slug, week);
    forget(slug, 'all');
    if (recordDaily) forget(slug, day);
  }

  const weekBest = Math.max(score, old(week)?.score ?? 0);
  const allBest = Math.max(score, old('all')?.score ?? 0);
  const [wHist, aHist] = await Promise.all([readHist(env, slug, week, true), readHist(env, slug, 'all', true)]);
  const [w, a] = await Promise.all([rankOf(env, slug, week, weekBest, wHist), rankOf(env, slug, 'all', allBest, aHist)]);

  // Mirror a new weekly best to CrazyGames' own leaderboard once the game is invited to it.
  const cgKey = game.cgLeaderboardKeySecret ? env[game.cgLeaderboardKeySecret] : undefined;
  const prevWeek = old(week)?.score ?? 0;
  if (player.cgUserId && typeof cgKey === 'string' && cgKey && score > prevWeek) {
    ctx.waitUntil(
      fetch('https://leaderboard.crazygames.com/leaderboard/scores', {
        method: 'POST',
        headers: { 'X-API-Key': cgKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ scores: [{ userId: player.cgUserId, score, timestamp: new Date(now).toISOString() }] }),
      }).catch(() => undefined),
    );
  }

  return json({
    player: { key: player.key, name: player.name },
    week: { ...w, total: Math.max(w.rank, histTotal(wHist)), resetsAt: weekStart(now) + 7 * 86400_000 },
    all: { ...a, total: Math.max(a.rank, histTotal(aHist)) },
  });
}

async function top(url: URL, env: Env, slug: string): Promise<Response> {
  const rawBoard = url.searchParams.get('board');
  const board = rawBoard === 'all' ? 'all' : rawBoard === 'daily' ? 'daily' : 'week';
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit')) || 10));
  const me = url.searchParams.get('me') ?? '';
  const now = Date.now();
  const period = board === 'all' ? 'all' : board === 'daily' ? dayKey(now) : weekKey(now);

  const rows = await cached(`top|${slug}|${period}|${limit}`, async () =>
    (
      await env.DB.prepare(
        'SELECT player, name, score FROM scores WHERE game = ?1 AND period = ?2 ORDER BY score DESC, updated_at ASC LIMIT ?3',
      )
        .bind(slug, period, limit)
        .all<{ player: string; name: string; score: number }>()
    ).results,
  );
  const hist = await readHist(env, slug, period);

  // Equal scores share a rank.
  let rank = 0;
  let prev = -1;
  const entries = rows.map((r, i) => {
    if (r.score !== prev) rank = i + 1;
    prev = r.score;
    return { rank, name: r.name, score: r.score, me: r.player === me };
  });

  let mine: Rank | null = null;
  if (/^[cg]:[A-Za-z0-9]{1,64}$/.test(me)) {
    const own = await env.DB.prepare('SELECT score FROM scores WHERE game = ?1 AND period = ?2 AND player = ?3')
      .bind(slug, period, me)
      .first<{ score: number }>();
    if (own) mine = await rankOf(env, slug, period, own.score, hist);
  }

  return json({
    board,
    entries,
    me: mine,
    total: Math.max(entries.length, mine?.rank ?? 0, histTotal(hist)),
    resetsAt: board === 'week' ? weekStart(now) + 7 * 86400_000 : null,
  });
}

const PRIVACY = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Leaderboard privacy</title>
<style>body{font:16px/1.55 system-ui,sans-serif;max-width:640px;margin:40px auto;padding:0 18px;color:#1b1240}h1{font-size:24px}</style>
<h1>Leaderboard privacy notice</h1>
<p>Our games show an online leaderboard. To run it we store, for each player:</p>
<ul>
<li>your best score this week and of all time, and when it was set;</li>
<li>if you are signed in on CrazyGames: your CrazyGames user ID and username, as CrazyGames shares them with the game;</li>
<li>if you are a guest: a random ID created in your browser (we keep only a scrambled version) and a generated nickname.</li>
</ul>
<p>Your username or nickname and score are visible to other players. We do not store your IP address;
it is only used for a moment to stop spam. We do not sell or share this data, and we do not use it for ads.
Weekly entries are kept for 8 weeks; all-time entries stay until the game is retired.</p>
<p>If you are signed in on CrazyGames and play a game that is on the CrazyGames leaderboard, your best weekly
score is also sent to CrazyGames for that leaderboard.</p>
<p>To have your entry removed, contact the developer through the game's page.</p>`;

async function prune(env: Env, game: string, now: number): Promise<void> {
  // Weekly keys sort after 'all', so period >= 'w' only ever touches weekly boards.
  const weekCutoff = 'w' + new Date(weekStart(now) - 8 * 7 * 86400_000).toISOString().slice(0, 10);
  const dayCutoff = 'd' + new Date(now - 14 * 86400_000).toISOString().slice(0, 10);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM scores WHERE game = ?1 AND period >= 'w' AND period < ?2").bind(game, weekCutoff),
    env.DB.prepare("DELETE FROM hist WHERE game = ?1 AND period >= 'w' AND period < ?2").bind(game, weekCutoff),
    env.DB.prepare("DELETE FROM scores WHERE game = ?1 AND period >= 'd' AND period < ?2").bind(game, dayCutoff),
    env.DB.prepare("DELETE FROM hist WHERE game = ?1 AND period >= 'd' AND period < ?2").bind(game, dayCutoff),
  ]);
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const url = new URL(req.url);
    if (url.pathname === '/privacy') {
      return new Response(PRIVACY, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
    const meter: Meter = { read: 0, written: 0 };
    env = { ...env, DB: metered(env.DB, meter) };
    const res = await route(req, env, ctx, url);
    if (url.pathname.startsWith('/v1/')) {
      res.headers.set('X-Rows-Read', String(meter.read));
      res.headers.set('X-Rows-Written', String(meter.written));
      res.headers.set('Access-Control-Expose-Headers', 'X-Rows-Read, X-Rows-Written');
    }
    return res;
  },
} satisfies ExportedHandler<Env>;

async function route(req: Request, env: Env, ctx: ExecutionContext, url: URL): Promise<Response> {
  {
    const m = url.pathname.match(/^\/v1\/([a-z0-9-]{1,40})\/(score|top)$/);
    if (!m) return json({ error: 'not found' }, 404);
    const game = GAMES[m[1]];
    if (!game) return json({ error: 'unknown game' }, 404);
    try {
      if (m[2] === 'score' && req.method === 'POST') {
        // Old weekly boards are cleaned up now and then, piggybacking on real traffic.
        if (Math.random() < 0.01) ctx.waitUntil(prune(env, m[1], Date.now()).catch(() => undefined));
        return await submit(req, env, ctx, m[1], game);
      }
      if (m[2] === 'top' && req.method === 'GET') return await top(url, env, m[1]);
      return json({ error: 'method not allowed' }, 405);
    } catch (err) {
      console.error(err);
      return json({ error: 'server error' }, 500);
    }
  }
}
