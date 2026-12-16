/** Which places there are, when they open, and each one's own rule. Pure: tested with Node. */
import type { Kind } from './orders.ts';
import { PLACE_IDS } from './save.ts';

export type PlaceId = (typeof PLACE_IDS)[number];
/** Right animals ever caught, over all places, that open each place. */
export const OPEN: Record<PlaceId, number> = { farm: 0, night: 40, bay: 120, moon: 250, savanna: 380, dino: 520, city: 680, swamp: 850 };
export const NAME: Record<PlaceId, string> = { farm: 'Sunny Farm', night: 'Farm at Night', bay: 'Frozen Bay', moon: 'Moon Farm', savanna: 'Savanna', dino: 'Dino Valley', city: 'Runaway City', swamp: 'Haunted Swamp' };
export const ICON: Record<PlaceId, string> = { farm: '☀️', night: '🌙', bay: '❄️', moon: '🪐', savanna: '🦁', dino: '🌋', city: '🏙️', swamp: '👻' };
/** The picker's chip: one short word. */
export const SHORT: Record<PlaceId, string> = { farm: 'Day', night: 'Night', bay: 'Bay', moon: 'Moon', savanna: 'Savanna', dino: 'Dino', city: 'City', swamp: 'Swamp' };
/** All eight places are built and playable. */
const BUILT: PlaceId[] = ['farm', 'night', 'bay', 'moon', 'savanna', 'dino', 'city', 'swamp'];
export const playable = (): PlaceId[] => PLACE_IDS.filter((p) => BUILT.includes(p));
export const isOpen = (id: PlaceId, caught: number): boolean => caught >= OPEN[id];
/** Places that opened with this round. */
export const opened = (before: number, after: number): PlaceId[] => playable().filter((p) => OPEN[p] > before && OPEN[p] <= after);

/** A place's own rule. gravity: share of the farm's. hop: every animal in the field hops. air/arc: flight length & height. slip: ice drift. stampede/quake/dodge/fogWave: place twists. */
export interface Rule {
  gravity: number; hop: { height: number; every: readonly [number, number] } | null; air: number; arc: number; slip: number; wrong: Kind[];
  stampede?: boolean; quake?: boolean; dodge?: boolean; fogWave?: boolean;
}
const FARM: Rule = { gravity: 1, hop: null, air: 1, arc: 1, slip: 0, wrong: ['skunk', 'goat', 'bull'] };
/** Frozen Bay's ice physics: quarter-rate acceleration, ~1.5 s drift after stopping, and longer yank skids. */
export const ICE = { accel: 1.9, drag: 1.05, skid: 0.72 } as const;
/** One step of horizontal velocity on ice: slow to get going, slow to stop (drifts ~1.5 s). */
export function drift(vx: number, vz: number, tx: number, tz: number, dt: number): [number, number] {
  const k = 1 - Math.exp(-dt * (tx || tz ? ICE.accel : ICE.drag));
  return [vx + (tx - vx) * k, vz + (tz - vz) * k];
}
export const RULE: Record<PlaceId, Rule> = {
  farm: FARM, night: FARM,
  bay: { gravity: 1, hop: null, air: 1, arc: 1, slip: 1, wrong: ['skunk', 'goat', 'bull'] },
  // low gravity: everyone hops; the goat stays home, and an alien badly dressed as a cow sneaks in
  moon: { gravity: 0.38, hop: { height: 3, every: [2, 4] }, air: 1.6, arc: 1.5, slip: 0, wrong: ['skunk', 'bull', 'alien'] },
  savanna: { ...FARM, stampede: true },
  dino: { ...FARM, quake: true },
  city: { ...FARM, dodge: true },
  swamp: { ...FARM, fogWave: true },
};
/** The farm's gravity, metres per second squared: what the animals are tuned to. */
export const G = 22;
/** Seconds in the air for a hop this high. */
export const airTime = (height: number, gravity: number): number => 2 * Math.sqrt((2 * height) / (G * gravity));
/** Every kind in a place's field: the four wanted, then its wrong ones. */
export const kinds = (id: PlaceId): Kind[] => ['chicken', 'pig', 'cow', 'giraffe', ...RULE[id].wrong];

/** The results card's place picker: one chip per built place. */
export interface Pick { id: PlaceId; here: boolean; locked: boolean; /** Open but never played: a red dot. */ dot: boolean }
export const picks = (place: string, caught: number, best: Record<string, number>): Pick[] =>
  playable().map((id) => { const here = id === place, locked = !isOpen(id, caught); return { id, here, locked, dot: !here && !locked && id !== 'farm' && best[id] === undefined }; });
export const lockNote = (id: PlaceId, caught: number): string => `${ICON[id]} ${NAME[id]} opens at ${OPEN[id]} right animals (you have ${caught})`;
