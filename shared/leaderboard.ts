/**
 * Pluggable Online Leaderboard + Daily Seed engine for Quick Games Studio.
 * - Supports Global All-Time and Daily Seed boards per game.
 * - Connects to a custom REST endpoint (e.g., Cloudflare Worker / Supabase) when VITE_LEADERBOARD_URL is set,
 *   and submits to CrazyGames SDK v3 leaderboards when running on CrazyGames.
 * - Blends deterministic realistic rivals + local persistence so the live HUD
 *   ("Next Rival to Beat") and rank climbs feel competitive even offline / in QA.
 */

import { loadSave, writeSave } from './storage';
import { portalSdk } from './portalSdk';

export type BoardKind = 'global' | 'daily';

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  skin: string;
  isPlayer?: boolean;
  country?: string;
  updatedAt: number;
}

export interface RankTier {
  id: 'bronze' | 'silver' | 'gold' | 'emerald' | 'diamond' | 'crown';
  label: string;
  color: string;
  minScore: number;
}

export interface NextRivalInfo {
  rival: LeaderboardEntry | null;
  pointsNeeded: number;
  currentRank: number;
  totalEntries: number;
  progressToRival: number; // 0..1
}

interface StoredBoardState {
  playerId: string;
  guestSecret: string;
  remoteKey: string;
  playerName: string;
  globalBest: number;
  dailyDate: string;
  dailyBest: number;
  playerEntries: Record<string, LeaderboardEntry[]>;
}

function randomGuestSecret(): string {
  try {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return (Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) + '0000000000000000').slice(0, 32);
  }
}

const DEFAULT_ADJECTIVES = [
  'Turbo', 'Neon', 'Spicy', 'Hyper', 'Glitch', 'Pixel', 'Bouncy', 'Cosmic',
  'Mochi', 'Zesty', 'Velvet', 'Solar', 'Astro', 'Crispy', 'Prism', 'Lucky',
  'Chonk', 'Snappy', 'Sly', 'Vibe', 'Frost', 'Blaze', 'Minty', 'Jolly',
];

const DEFAULT_NOUNS = [
  'Noodle', 'Viper', 'Cobra', 'Mamba', 'Wiggle', 'Sprout', 'Basil', 'Gecko',
  'Python', 'Ribbon', 'Koi', 'Wyrm', 'Fern', 'Slither', 'Udon', 'Gummy',
  'Ramen', 'Lotus', 'Fang', 'Coil', 'Nori', 'Pesto', 'Boba', 'Yuzu',
];

const FLAGS = ['US', 'BR', 'DE', 'JP', 'FR', 'GB', 'CA', 'KR', 'ES', 'PL', 'NL', 'AU'];

export function getUtcDateKey(): string {
  const d = new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDailySeed(gameSlug: string): number {
  return hashString(`${gameSlug}:daily:${getUtcDateKey()}`);
}

export function getRankTier(score: number, tiers: RankTier[]): RankTier {
  let best = tiers[0];
  for (const t of tiers) {
    if (score >= t.minScore) best = t;
  }
  return best;
}

export interface LeaderboardConfig {
  gameSlug: string;
  skins: string[];
  scoreScale: number; // e.g., 1000 for arena snake, 2500 for grid snake
  endpointUrl?: string;
  apiKey?: string;
  cgEncryptionKey?: string;
}

export class OnlineLeaderboard {
  private readonly cfg: LeaderboardConfig;
  private readonly storageKey: string;
  private state: StoredBoardState;
  private remoteCache: Partial<Record<BoardKind, LeaderboardEntry[]>> = {};
  private onlineStatus: 'local' | 'live' = 'local';

  constructor(cfg: LeaderboardConfig) {
    this.cfg = cfg;
    this.storageKey = `qgs_lb_${cfg.gameSlug}_v1`;
    const fallbackId = `p_${Math.floor(Math.random() * 1e9).toString(36)}`;
    const today = getUtcDateKey();
    const loaded = loadSave<StoredBoardState>(this.storageKey, {
      playerId: fallbackId,
      guestSecret: randomGuestSecret(),
      remoteKey: '',
      playerName: `Player${Math.floor(100 + Math.random() * 899)}`,
      globalBest: 0,
      dailyDate: today,
      dailyBest: 0,
      playerEntries: {},
    });
    if (!/^[A-Za-z0-9]{16,64}$/.test(loaded.guestSecret || '')) {
      loaded.guestSecret = randomGuestSecret();
    }
    if (typeof loaded.remoteKey !== 'string') {
      loaded.remoteKey = '';
    }
    if (loaded.dailyDate !== today) {
      loaded.dailyDate = today;
      loaded.dailyBest = 0;
      delete loaded.playerEntries[`daily_${loaded.dailyDate}`];
    }
    this.state = loaded;
    writeSave(this.storageKey, this.state);
  }

  public get isOnlineConnected(): boolean {
    return this.onlineStatus === 'live';
  }

  public get privacyUrl(): string {
    const ep = this.getEndpoint();
    return ep ? `${ep.replace(/\/+$/, '')}/privacy` : '';
  }

  public get playerId(): string {
    return this.state.playerId;
  }

  public get playerName(): string {
    return this.state.playerName;
  }

  public setPlayerName(name: string): void {
    const clean = name.replace(/[^a-zA-Z0-9 _\-]/g, '').trim().slice(0, 16);
    if (!clean) return;
    this.state.playerName = clean;
    for (const key of Object.keys(this.state.playerEntries)) {
      for (const entry of this.state.playerEntries[key]) {
        if (entry.id === this.state.playerId) entry.name = clean;
      }
    }
    writeSave(this.storageKey, this.state);
  }

  public async syncPortalIdentity(): Promise<void> {
    const user = await portalSdk.getUser();
    if (user?.username && this.state.playerName.startsWith('Player')) {
      this.setPlayerName(user.username);
    }
  }

  private getEndpoint(): string {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    return this.cfg.endpointUrl || env?.VITE_LEADERBOARD_URL || '';
  }

  private buildSeededRivals(board: BoardKind): LeaderboardEntry[] {
    const seedStr =
      board === 'daily'
        ? `${this.cfg.gameSlug}:rivals:daily:${getUtcDateKey()}`
        : `${this.cfg.gameSlug}:rivals:global:v1`;
    const rng = mulberry32(hashString(seedStr));
    const count = 24;
    const rivals: LeaderboardEntry[] = [];
    const usedNames = new Set<string>();
    const scale = board === 'daily' ? this.cfg.scoreScale * 0.72 : this.cfg.scoreScale;

    for (let i = 0; i < count; i++) {
      let name = '';
      for (let tries = 0; tries < 8; tries++) {
        const adj = DEFAULT_ADJECTIVES[Math.floor(rng() * DEFAULT_ADJECTIVES.length)];
        const noun = DEFAULT_NOUNS[Math.floor(rng() * DEFAULT_NOUNS.length)];
        const suffix = rng() > 0.65 ? String(Math.floor(10 + rng() * 89)) : '';
        const candidate = `${adj}${noun}${suffix}`;
        if (!usedNames.has(candidate)) {
          name = candidate;
          usedNames.add(candidate);
          break;
        }
      }
      // Smooth exponential ladder so early climbs happen in the first 30s,
      // while Top 3 feels genuinely aspirational.
      const t = i / (count - 1); // 0..1
      const curve = 0.08 + Math.pow(t, 2.35) * 1.45;
      const jitter = 0.92 + rng() * 0.16;
      const rawScore = Math.max(25, Math.round((scale * curve * jitter) / 5) * 5);

      rivals.push({
        id: `rival_${board}_${i}`,
        name,
        score: rawScore,
        skin: this.cfg.skins[Math.floor(rng() * this.cfg.skins.length)] || 'default',
        country: FLAGS[Math.floor(rng() * FLAGS.length)],
        updatedAt: Date.now() - Math.floor(rng() * 86_400_000),
      });
    }
    return rivals;
  }

  public getEntries(board: BoardKind): LeaderboardEntry[] {
    const today = getUtcDateKey();
    const bucketKey = board === 'daily' ? `daily_${today}` : 'global';
    const remote = this.remoteCache[board];
    const seeded = this.buildSeededRivals(board);
    // Use real players when connected; pad with seeded rivals if < 10 real players so "Next Rival" stays fun on day 1
    const base = remote
      ? remote.length >= 10
        ? remote
        : [...remote, ...seeded.slice(0, Math.max(0, 14 - remote.length))]
      : seeded;
    const localPlayer = this.state.playerEntries[bucketKey] ?? [];

    const merged = new Map<string, LeaderboardEntry>();
    for (const e of base) {
      const isMe = e.isPlayer || e.id === this.state.playerId || (this.state.remoteKey !== '' && e.id === this.state.remoteKey);
      merged.set(isMe ? this.state.playerId : e.id, { ...e, id: isMe ? this.state.playerId : e.id, isPlayer: isMe });
    }
    for (const p of localPlayer) {
      const existing = merged.get(this.state.playerId);
      if (!existing || p.score >= existing.score) {
        merged.set(this.state.playerId, { ...p, id: this.state.playerId, isPlayer: true });
      }
    }

    return Array.from(merged.values()).sort((a, b) => b.score - a.score);
  }

  public async refresh(board: BoardKind): Promise<LeaderboardEntry[]> {
    const endpoint = this.getEndpoint();
    if (endpoint) {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 5000);
      try {
        const base = endpoint.replace(/\/+$/, '');
        const workerBoard = board === 'daily' ? 'daily' : 'all';
        const meParam = this.state.remoteKey ? `&me=${encodeURIComponent(this.state.remoteKey)}` : '';
        const url = `${base}/v1/${encodeURIComponent(this.cfg.gameSlug)}/top?board=${workerBoard}&limit=24${meParam}`;
        const res = await fetch(url, {
          headers: this.cfg.apiKey ? { 'x-api-key': this.cfg.apiKey } : undefined,
          signal: ctrl.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as {
            entries?: Array<{ rank?: number; name: string; score: number; me?: boolean; id?: string; skin?: string }>;
          };
          if (Array.isArray(data.entries)) {
            this.onlineStatus = 'live';
            this.remoteCache[board] = data.entries.map((row, idx) => ({
              id: row.me ? this.state.playerId : (row.id ?? `live_${board}_${idx}_${row.name}`),
              name: row.name,
              score: row.score,
              skin: row.skin ?? this.cfg.skins[idx % this.cfg.skins.length] ?? 'default',
              isPlayer: Boolean(row.me),
              updatedAt: Date.now(),
            }));
          }
        }
      } catch {
        // Stay gracefully on local + seeded rivals when offline
      } finally {
        window.clearTimeout(timer);
      }
    }
    return this.getEntries(board);
  }

  public async submitScore(
    board: BoardKind,
    rawScore: number,
    skin: string,
  ): Promise<{ entries: LeaderboardEntry[]; rank: number; isNewBest: boolean }> {
    const score = Math.max(0, Math.floor(rawScore));
    const today = getUtcDateKey();
    if (this.state.dailyDate !== today) {
      this.state.dailyDate = today;
      this.state.dailyBest = 0;
    }

    let isNewBest = false;
    if (board === 'global' && score > this.state.globalBest) {
      this.state.globalBest = score;
      isNewBest = true;
    }
    if (board === 'daily' && score > this.state.dailyBest) {
      this.state.dailyBest = score;
      isNewBest = true;
    }

    const bucketKey = board === 'daily' ? `daily_${today}` : 'global';
    const prevList = this.state.playerEntries[bucketKey] ?? [];
    const prevSelf = prevList.find((e) => e.id === this.state.playerId);
    if (!prevSelf || score >= prevSelf.score) {
      const updated: LeaderboardEntry = {
        id: this.state.playerId,
        name: this.state.playerName,
        score,
        skin,
        isPlayer: true,
        updatedAt: Date.now(),
      };
      this.state.playerEntries[bucketKey] = [updated];
      writeSave(this.storageKey, this.state);
    }

    // Forward to CrazyGames SDK v3 leaderboard if available
    if (board === 'global' && score > 0) {
      void portalSdk.submitPortalScore(score, this.cfg.cgEncryptionKey);
    }

    // Forward to studio Cloudflare Worker + D1 backend if VITE_LEADERBOARD_URL is configured
    const endpoint = this.getEndpoint();
    if (endpoint && score > 0) {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 5000);
      try {
        const base = endpoint.replace(/\/+$/, '');
        const token = await portalSdk.getUserToken();
        const res = await fetch(`${base}/v1/${encodeURIComponent(this.cfg.gameSlug)}/score`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(this.cfg.apiKey ? { 'x-api-key': this.cfg.apiKey } : {}),
          },
          body: JSON.stringify(
            token
              ? { score, board, token, guest: this.state.guestSecret }
              : { score, board, guest: this.state.guestSecret },
          ),
          signal: ctrl.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { player?: { key?: string; name?: string } };
          if (data.player?.key) this.state.remoteKey = data.player.key;
          if (data.player?.name && token) this.state.playerName = data.player.name;
          writeSave(this.storageKey, this.state);
          this.onlineStatus = 'live';
          await this.refresh(board);
        }
      } catch {
        // Offline-safe fallback
      } finally {
        window.clearTimeout(timer);
      }
    }

    const entries = this.getEntries(board);
    const idx = entries.findIndex((e) => e.id === this.state.playerId);
    return {
      entries,
      rank: idx >= 0 ? idx + 1 : entries.length + 1,
      isNewBest,
    };
  }

  /**
   * Computes live "Next Rival to Beat" during active gameplay so the HUD
   * creates constant VAV-style micro-goals ("42 pts to pass #11 MochiViper!").
   */
  public getNextRival(board: BoardKind, liveScore: number): NextRivalInfo {
    const others = this.getEntries(board).filter((e) => e.id !== this.state.playerId);
    // others is sorted descending
    let rival: LeaderboardEntry | null = null;
    let passedCount = 0;
    let lastPassedScore = 0;

    for (let i = others.length - 1; i >= 0; i--) {
      if (liveScore >= others[i].score) {
        passedCount++;
        lastPassedScore = others[i].score;
      } else {
        rival = others[i];
        break;
      }
    }

    const totalEntries = others.length + 1;
    const currentRank = totalEntries - passedCount;
    if (!rival) {
      return {
        rival: null,
        pointsNeeded: 0,
        currentRank: 1,
        totalEntries,
        progressToRival: 1,
      };
    }

    const span = Math.max(1, rival.score - lastPassedScore);
    const progressToRival = Math.max(0, Math.min(1, (liveScore - lastPassedScore) / span));
    return {
      rival,
      pointsNeeded: Math.max(1, Math.ceil(rival.score - liveScore)),
      currentRank,
      totalEntries,
      progressToRival,
    };
  }
}
