/**
 * Client for the studio's leaderboard Worker (server/leaderboard). Real players only: no
 * made-up rivals. Zero dependencies, one small request per call, 5 s timeout, and every
 * failure resolves to null so the game simply hides the board when offline.
 *
 * Identity follows CrazyGames' account rules: a signed-in CrazyGames player is identified by the
 * SDK's signed token (verified by the server) and shown with their CrazyGames username; everyone
 * else is a guest with a random id and a generated nickname. Players never type a name.
 */
import { portalSdk } from './portalSdk.ts';
import { loadSave, writeSave } from './storage.ts';

export type BoardKind = 'week' | 'all';

export interface BoardRow {
  rank: number;
  name: string;
  score: number;
  me: boolean;
}

/**
 * A player's place on a board. Far down a big board the server estimates the rank (approx) and
 * gives a percentile instead: show "Top 8%" rather than a precise-looking number.
 */
export interface Place {
  rank: number;
  best: number;
  approx?: boolean;
  top?: number;
}

export interface BoardView {
  board: BoardKind;
  entries: BoardRow[];
  me: Place | null;
  total: number;
  resetsAt: number | null;
}

export interface Standing extends Place {
  total: number;
}

export interface SubmitResult {
  name: string;
  week: Standing & { resetsAt: number };
  all: Standing;
}

interface Stored {
  guest: string;
  key: string;
  name: string;
  /** Best this player has had confirmed by the server for the current week (skips useless posts). */
  week: string;
  weekBest: number;
  /** Best run that could not be sent (offline); retried with the next run. */
  pending: number;
}

function randomId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Same week boundaries as the server: Monday 09:00 UTC. */
function localWeekKey(now = Date.now()): string {
  const off = 9 * 3600_000;
  const d = new Date(now - off);
  const day = (d.getUTCDay() + 6) % 7;
  return 'w' + new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)).toISOString().slice(0, 10);
}

export class Scoreboard {
  private readonly game: string;
  private readonly base: string;
  private readonly storageKey: string;
  private state: Stored;

  constructor(game: string, endpoint: string | undefined) {
    this.game = game;
    this.base = (endpoint ?? '').replace(/\/+$/, '');
    this.storageKey = `qgs-board:${game}`;
    this.state = loadSave<Stored>(this.storageKey, { guest: '', key: '', name: '', week: '', weekBest: 0, pending: 0 });
    if (!/^[A-Za-z0-9]{16,64}$/.test(this.state.guest)) {
      this.state.guest = randomId();
      writeSave(this.storageKey, this.state);
    }
  }

  /** False when the build has no leaderboard URL: the game should hide everything board-related. */
  get enabled(): boolean {
    return this.base !== '';
  }

  /** Name shown on the board, once the server has told us (empty before the first score). */
  get playerName(): string {
    return this.state.name;
  }

  private async call<T>(path: string, init?: RequestInit): Promise<T | null> {
    if (!this.enabled) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const res = await fetch(this.base + path, { ...init, signal: ctrl.signal });
      if (!res.ok) return null;
      return (await res.json()) as T;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Sends a finished run. Returns null (without a request) when it cannot beat this week's best.
   */
  async submit(score: number): Promise<SubmitResult | null> {
    if (!this.enabled) return null;
    const week = localWeekKey();
    if (this.state.week !== week) {
      // New week: last week's best and any unsent run no longer count.
      this.state.pending = 0;
      this.state.weekBest = 0;
    }
    const s = Math.max(Math.floor(score), this.state.pending || 0);
    if (s < 1) return null;
    if (this.state.week === week && s <= this.state.weekBest) return null;

    const token = await portalSdk.getUserToken();
    const res = await this.call<{ player: { key: string; name: string }; week: SubmitResult['week']; all: Standing }>(
      `/v1/${this.game}/score`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(token ? { score: s, token, guest: this.state.guest } : { score: s, guest: this.state.guest }),
      },
    );
    if (!res) {
      this.state.pending = s;
      this.state.week = week;
      writeSave(this.storageKey, this.state);
      return null;
    }
    this.state.pending = 0;
    this.state.key = res.player.key;
    this.state.name = res.player.name;
    this.state.week = week;
    this.state.weekBest = res.week.best;
    writeSave(this.storageKey, this.state);
    return { name: res.player.name, week: res.week, all: res.all };
  }

  async top(board: BoardKind, limit = 10): Promise<BoardView | null> {
    const me = this.state.key ? `&me=${encodeURIComponent(this.state.key)}` : '';
    return this.call<BoardView>(`/v1/${this.game}/top?board=${board}&limit=${limit}${me}`);
  }

  /** The privacy notice CrazyGames asks for when a game stores player data. */
  get privacyUrl(): string {
    return this.base + '/privacy';
  }
}
