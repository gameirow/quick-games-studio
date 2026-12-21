import { loadSave as loadLocal, writeSave as writeLocal } from '../../../../shared/storage.ts';
import { initialChores, sanitizeChores, type Chore } from './chores.ts';
import { isOpen, playable } from './places.ts';
import { STAR_PRIZE, type Tally } from './pay.ts';
import { GUNS, HEADS, MAX_LEVEL, ROPES, type GunId, type HeadId, type RopeId, type Upgrade } from './shop.ts';

interface DataModule { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
let cloud: DataModule | null = null;
/** Where progress is currently stored, for QA and dev diagnostics. */
export const saveBackend = (): 'crazygames-data' | 'local' => (cloud ? 'crazygames-data' : 'local');
/** Switch to CrazyGames' cloud Data module when active; migrates any older localStorage save once and removes it so it can't leak across accounts. */
export function useCrazyGamesData(keys: string[] = [KEY]): boolean {
  let data: DataModule | undefined;
  try { data = (window as unknown as { CrazyGames?: { SDK?: { data?: DataModule } } }).CrazyGames?.SDK?.data; } catch { cloud = null; return false; }
  if (!data) { cloud = null; return false; }
  try {
    for (const key of keys) {
      let local: string | null = null;
      try { local = window.localStorage.getItem(key); } catch { /* no localStorage */ }
      if (local === null) continue;
      if (data.getItem(key) === null) data.setItem(key, local);
      try { window.localStorage.removeItem(key); } catch { /* ignore */ }
    }
    data.getItem(keys[0] ?? KEY); // throws dataModuleDisabled when Progress Save is off
    cloud = data; return true;
  } catch { cloud = null; return false; }
}
function loadRaw(key: string): Record<string, unknown> {
  if (!cloud) return loadLocal<Record<string, unknown>>(key, {});
  try {
    const raw = cloud.getItem(key); if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
  } catch { return {}; }
}
function writeRaw(key: string, value: Save): void {
  if (!cloud) { writeLocal(key, value); return; }
  try { cloud.setItem(key, JSON.stringify(value)); } catch { /* transient SDK error: next store() retries */ }
}

export interface Save {
  v: 2; coins: number; caught: number; stars: Record<string, number>; best: Record<string, number>; sound: boolean; music: boolean;
  /** Workshop upgrades, 0 to 3; an older save with more is clamped to 3. */ levels: Record<Upgrade, number>; /** Bought items as "gun:moo", "head:wide", "rope:scarf". */ owned: string[]; gun: GunId; head: HeadId; rope: RopeId; /** Last place played. */ place: string;
  /** Rotating 3-slot farm chores and total completed count. */ chores: Chore[]; choresDone: number;
  /** Unique wanted species caught at least once (for discovery album). */ seen: string[];
}
/** Every place the save may name; the place rules come in their own file. */
export const PLACE_IDS = ['farm', 'night', 'bay', 'moon', 'savanna', 'dino', 'city', 'swamp'] as const;
export const KEY = 'yoink-that-cow';
const num = (v: unknown, max = 1e12) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
const map = (v: unknown, max?: number) => Object.fromEntries(Object.entries(v && typeof v === 'object' && !Array.isArray(v) ? v : {}).map(([k, n]) => [k, num(n, max)]));
/** An item the shop still sells. */
const known = (o: string): boolean => { const [tab, id] = o.split(':'); const all: Record<string, object> = { gun: GUNS, head: HEADS, rope: ROPES }; return !!all[tab] && id in all[tab]; };
/** Whatever is stored, even rubbish or a version 1 save, comes back as a working save. */
export function loadGame(): Save {
  const s = loadRaw(KEY), lv = (s.levels && typeof s.levels === 'object' ? s.levels : {}) as Record<string, unknown>;
  const owned = Array.isArray(s.owned) ? [...new Set(s.owned.filter((o): o is string => typeof o === 'string' && known(o)))] : [];
  const seen = Array.isArray(s.seen) ? [...new Set(s.seen.filter((k): k is string => typeof k === 'string' && k.length > 0 && k.length < 24))] : [];
  const pick = <K extends string>(v: unknown, all: Record<K, { price: number }>, tab: string, none: K): K => (typeof v === 'string' && v in all && (all[v as K].price === 0 || owned.includes(`${tab}:${v}`)) ? (v as K) : none);
  const choresDone = num(s.choresDone);
  const chores = Array.isArray(s.chores) ? sanitizeChores(s.chores, choresDone) : initialChores(choresDone);
  const out: Save = {
    v: 2, coins: num(s.coins), caught: num(s.caught), stars: map(s.stars, 3), best: map(s.best), sound: s.sound !== false, music: s.music !== false,
    levels: { spring: num(lv.spring, MAX_LEVEL), winch: num(lv.winch, MAX_LEVEL), watch: num(lv.watch, MAX_LEVEL), tip: num(lv.tip, MAX_LEVEL), lucky: num(lv.lucky, MAX_LEVEL) }, owned,
    gun: pick(s.gun, GUNS, 'gun', 'red'), head: pick(s.head, HEADS, 'head', 'classic'), rope: pick(s.rope, ROPES, 'rope', 'own'), place: 'farm',
    chores, choresDone, seen,
  };
  // a place you can't play yet (not open, or not built in this version) falls back to the farm
  const want = PLACE_IDS.find((p) => p === s.place); if (want && playable().includes(want) && isOpen(want, out.caught)) out.place = want; return out;
}
export const store = (s: Save): void => writeRaw(KEY, s);
/** Adds a finished round to the save and stores it. */
export function bank(s: Save, place: string, t: Tally): { starPrize: number; record: boolean } {
  const had = s.stars[place] ?? 0, best = s.best[place] ?? 0, starPrize = STAR_PRIZE.slice(had, t.stars).reduce((a, b) => a + b, 0), record = best > 0 && t.total > best;
  s.coins += t.total + starPrize; s.caught += t.right; s.stars[place] = Math.max(had, t.stars); s.best[place] = Math.max(best, t.total); store(s); return { starPrize, record };
}
