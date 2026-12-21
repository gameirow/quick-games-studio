/** Which places there are, when they open, and each one's own rule. Pure: tested with Node. */
import { FARM_WANT, type Kind, type Want } from './orders.ts';
import { PLACE_IDS } from './save.ts';

export type PlaceId = (typeof PLACE_IDS)[number];
/** Right animals ever caught, over all places, that open each place. */
/** Right animals ever needed to open each place: a new one every few rounds for a young player catching ~10 a round (Swamp after ~35 rounds). */
export const OPEN: Record<PlaceId, number> = { farm: 0, night: 20, bay: 50, moon: 90, savanna: 140, dino: 200, city: 270, swamp: 350 };
export const NAME: Record<PlaceId, string> = { farm: 'Sunny Farm', night: 'Farm at Night', bay: 'Frozen Bay', moon: 'Moon Farm', savanna: 'Savanna', dino: 'Dino Valley', city: 'Runaway City', swamp: 'Haunted Swamp' };
export const ICON: Record<PlaceId, string> = { farm: '☀️', night: '🌙', bay: '❄️', moon: '🪐', savanna: '🦁', dino: '🌋', city: '🏙️', swamp: '👻' };
/** The picker's chip: one short word. */
export const SHORT: Record<PlaceId, string> = { farm: 'Day', night: 'Night', bay: 'Bay', moon: 'Moon', savanna: 'Savanna', dino: 'Dino', city: 'City', swamp: 'Swamp' };
/** All eight places are built and playable. */
const BUILT: PlaceId[] = ['farm', 'night', 'bay', 'moon', 'savanna', 'dino', 'city', 'swamp'];
export const playable = (): PlaceId[] => PLACE_IDS.filter((p) => BUILT.includes(p));
let everyOpen = false;
/** Play-test links only: every place open whatever has been caught. */
export const openEvery = (): void => { everyOpen = true; };
export const isOpen = (id: PlaceId, caught: number): boolean => everyOpen || caught >= OPEN[id];
/** Places that opened with this round. */
export const opened = (before: number, after: number): PlaceId[] => playable().filter((p) => OPEN[p] > before && OPEN[p] <= after);

/** A place's own rule. want: what its board asks for. gravity: share of the farm's. hop: every animal in the field hops. air/arc: flight length & height. slip: ice drift. stampede/quake/dodge/fogWave: place twists. */
export interface Rule {
  want: Want; gravity: number; hop: { height: number; every: readonly [number, number] } | null; air: number; arc: number; slip: number; wrong: Kind[];
  stampede?: boolean; quake?: boolean; dodge?: boolean; fogWave?: boolean;
}
const FARM: Rule = { want: FARM_WANT, gravity: 1, hop: null, air: 1, arc: 1, slip: 0, wrong: ['skunk', 'goat', 'bull'] };
/** Frozen Bay's ice physics: quarter-rate acceleration, ~1.5 s drift after stopping, and longer yank skids. */
export const ICE = { accel: 1.9, drag: 1.05, skid: 0.72 } as const;
/** One step of horizontal velocity on ice: slow to get going, slow to stop (drifts ~1.5 s). */
export function drift(vx: number, vz: number, tx: number, tz: number, dt: number): [number, number] {
  const k = 1 - Math.exp(-dt * (tx || tz ? ICE.accel : ICE.drag));
  return [vx + (tx - vx) * k, vz + (tz - vz) * k];
}
export const RULE: Record<PlaceId, Rule> = {
  farm: FARM, night: FARM,
  // everything slides; the board wants penguins, seals and reindeer. A yeti hits your screen with a snowball, a polar bear scares every catch out of the pen
  bay: { want: { kinds: ['penguin', 'seal', 'reindeer'], first: [[['seal', 1], ['penguin', 1]], [['penguin', 2], ['seal', 1]], [['reindeer', 1], ['penguin', 2]]] }, gravity: 1, hop: null, air: 1, arc: 1, slip: 1, wrong: ['yeti', 'polar'] },
  // low gravity: everyone hops; the goat stays home, and an alien badly dressed as a cow sneaks in
  moon: { want: FARM_WANT, gravity: 0.38, hop: { height: 3, every: [2, 4] }, air: 1.6, arc: 1.5, slip: 0, wrong: ['skunk', 'bull', 'alien'] },
  // herds stampede across; a lion clears the pen, a monkey steals one catch back
  savanna: { ...FARM, want: { kinds: ['ostrich', 'zebra', 'elephant'], first: [[['zebra', 1], ['ostrich', 1]], [['ostrich', 2], ['zebra', 1]], [['elephant', 1], ['ostrich', 2]]] }, wrong: ['lion', 'monkey'], stampede: true },
  // the volcano shakes the ground; the T. rex clears the pen
  dino: { ...FARM, want: { kinds: ['babydino', 'trike', 'longneck'], first: [[['trike', 1], ['babydino', 1]], [['babydino', 2], ['trike', 1]], [['longneck', 1], ['babydino', 2]]] }, wrong: ['trex'], quake: true },
  // the zoo got out: everyone dodges. A pigeon splats your screen, the angry zookeeper takes every catch back
  city: { ...FARM, want: { kinds: ['penguin', 'zebra', 'elephant'], first: [[['zebra', 1], ['penguin', 1]], [['penguin', 2], ['zebra', 1]], [['elephant', 1], ['penguin', 2]]] }, wrong: ['pigeon', 'keeper'], dodge: true },
  // fog rolls in; a ghost goes BOO in your face
  swamp: { ...FARM, want: { kinds: ['toad', 'bat', 'gator'], first: [[['bat', 1], ['toad', 1]], [['toad', 2], ['bat', 1]], [['gator', 1], ['toad', 2]]] }, wrong: ['ghost'], fogWave: true },
};
/** The farm's gravity, metres per second squared: what the animals are tuned to. */
export const G = 22;
/** Seconds in the air for a hop this high. */
export const airTime = (height: number, gravity: number): number => 2 * Math.sqrt((2 * height) / (G * gravity));
/** Every kind in a place's field: the wanted ones, then its wrong ones. */
export const kinds = (id: PlaceId): Kind[] => [...RULE[id].want.kinds, ...RULE[id].wrong];

/** The results card's place picker: one chip per built place. */
export interface Pick { id: PlaceId; here: boolean; locked: boolean; /** Open but never played: a red dot. */ dot: boolean }
export const picks = (place: string, caught: number, best: Record<string, number>): Pick[] =>
  playable().map((id) => { const here = id === place, locked = !isOpen(id, caught); return { id, here, locked, dot: !here && !locked && id !== 'farm' && best[id] === undefined }; });
export const lockNote = (id: PlaceId, caught: number): string => `${ICON[id]} ${NAME[id]} opens at ${OPEN[id]} right animals (you have ${caught})`;

/** Display names & icons for all 16 wanted species (plus bonus discovery reward). */
export const SPECIES_INFO: Partial<Record<Kind, [string, string]>> = {
  chicken: ['🐔', 'Chicken'], pig: ['🐷', 'Pig'], cow: ['🐄', 'Cow'], giraffe: ['🦒', 'Giraffe'],
  penguin: ['🐧', 'Penguin'], seal: ['🦭', 'Seal'], reindeer: ['🦌', 'Reindeer'],
  ostrich: ['🦩', 'Ostrich'], zebra: ['🦓', 'Zebra'], elephant: ['🐘', 'Elephant'],
  babydino: ['🦖', 'Baby Dino'], trike: ['🦕', 'Triceratops'], longneck: ['🦕', 'Longneck'],
  toad: ['🐸', 'Toad'], bat: ['🦇', 'Bat'], gator: ['🐊', 'Gator'],
};
export const SPECIES_TOTAL = Object.keys(SPECIES_INFO).length;
export const NEW_SPECIES_BONUS = 50;
