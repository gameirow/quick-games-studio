import type { Kind } from './rules/orders.ts';

/** Every number worth tuning. */
/** portraitFov: a tall phone screen. 56 makes the animals about a quarter bigger than 62 and keeps nearly as many in view (10 of 15); 52 loses a third of them. */
export const VIEW = { fov: 52, zoom: 20, portraitFov: 56 };
export const FIELD = {
  eye: [0, 8, 0] as const,
  pen: { x: -1.5, z: -16, hw: 7, hd: 4 },
  /** Trees in the field: plungers hit them, giraffes hide behind them. */
  cover: [[-22, -66, 1.15], [17, -72, 1.2], [-6, -90, 1.35], [28, -94, 1.3], [-31, -92, 1.3], [9, -104, 1.2]] as const,
  hay: [[-24, -48], [20, -60], [-9, -86], [30, -92]] as const,
  barn: [46, -120, -0.3] as const,
  /** The ground lifts a little here, to hide where the 3D field ends and the painting begins. */
  rim: 140,
};
export const BACKDROP = { radius: 235, degrees: 99, foot: -6.2, height: 1 };
export const GRASS = { near: 900, far: 2600, flowers: 190 };
/** The gun and the yank. Aim is kinder on a touch screen. */
export const GUN = { speed: 135, reach: 175, forgive: { mouse: 0.2, touch: 0.45 }, forgivePerM: { mouse: 0.006, touch: 0.011 }, letGo: 2.2, touchZoom: 28 };
/** How many of each are in the field, by order number. */
export const CROWD: Record<Kind, (level: number) => number> = {
  chicken: () => 4, cow: () => 4, pig: (l) => (l >= 2 ? 3 : 2), giraffe: () => 3,
  skunk: (l) => Math.min(5, 1 + l), goat: (l) => (l >= 5 ? 3 : l >= 3 ? 2 : l >= 2 ? 1 : 0), bull: (l) => (l >= 6 ? 2 : l >= 4 ? 1 : 0), alien: (l) => (l >= 3 ? 2 : 1), reindeer: () => 3, polar: (l) => (l >= 6 ? 2 : l >= 3 ? 1 : 0),
  seal: () => 3, penguin: () => 4, yeti: (l) => (l >= 5 ? 2 : 1),
  ostrich: () => 4, zebra: () => 4, elephant: () => 3, lion: (l) => (l >= 6 ? 2 : l >= 3 ? 1 : 0), monkey: (l) => (l >= 5 ? 3 : l >= 2 ? 2 : 1),
  babydino: () => 4, trike: () => 4, longneck: () => 3, trex: (l) => (l >= 6 ? 2 : l >= 2 ? 1 : 0),
  pigeon: (l) => Math.min(5, 1 + l), keeper: (l) => (l >= 6 ? 2 : l >= 3 ? 1 : 0),
  toad: () => 4, bat: () => 4, gator: () => 3, ghost: (l) => Math.min(4, 1 + Math.floor(l / 2)),
};
/** Metres the camera shows around a hooked animal, and how hard it hits the ground. */
export const CLOSE: Record<Kind, number> = { chicken: 5, skunk: 6, pig: 8, goat: 9, cow: 10, giraffe: 13, bull: 12, alien: 10, reindeer: 12, polar: 12, seal: 8, penguin: 6, yeti: 13, zebra: 11, ostrich: 10, elephant: 14, lion: 11, monkey: 7, babydino: 7, trike: 11, longneck: 14, trex: 14, pigeon: 5, keeper: 9, toad: 6, gator: 10, bat: 6, ghost: 10 };
export const WEIGHT: Record<Kind, number> = { chicken: 0.35, skunk: 0.4, pig: 0.7, goat: 0.75, cow: 0.9, giraffe: 1, bull: 1, alien: 0.85, reindeer: 0.85, polar: 1, seal: 0.7, penguin: 0.45, yeti: 1, zebra: 0.85, ostrich: 0.6, elephant: 1, lion: 0.9, monkey: 0.45, babydino: 0.5, trike: 0.9, longneck: 1, trex: 1, pigeon: 0.3, keeper: 0.75, toad: 0.4, gator: 0.8, bat: 0.35, ghost: 0.5 };
/** Coins and power-ups: never more than one line and one power-up at a time. Seconds of round time. */
export const PICKUP = {
  first: 10, gap: [12, 18] as const, life: 8, clocks: 2, gold: 1 / 3, clock: 5, bell: 5, hay: 12,
  coinFirst: 5, coinEvery: 10, coinLife: 8, line: 5, coin: 4, lineBonus: 10, goldTimes: 5,
  /** Where they hang: how far from the lookout, and how high (coins above the grass, power-ups on it). */ zone: [36, 74] as const, coinUp: [2.4, 5] as const, coinGap: 2.6,
  /** Hit sizes in metres, before the touch-screen kindness. */ coinR: 1.05, powerR: 1.35,
};
/** Hops that make timing matter, from this order on: height in metres, seconds between hops, and the squash before each one. Cows, giraffes, skunks and bulls stay on the ground; seals belly-bounce on the ice. */
export const JUMP: Partial<Record<Kind, { from: number; height: number; every: readonly [number, number] }>> = {
  chicken: { from: 3, height: 1.5, every: [2.2, 4.5] }, pig: { from: 4, height: 1.1, every: [2.8, 5.5] }, goat: { from: 4, height: 1.6, every: [2.5, 5] }, penguin: { from: 3, height: 1.0, every: [2.5, 5] }, seal: { from: 2, height: 1.3, every: [2.2, 4.4] },
  babydino: { from: 3, height: 1.2, every: [2.4, 4.8] }, toad: { from: 1, height: 1.6, every: [1.8, 3.6] }, bat: { from: 1, height: 2.6, every: [1.2, 2.4] }, monkey: { from: 2, height: 1.8, every: [2, 4] }, pigeon: { from: 1, height: 2.2, every: [1.5, 3] },
};
export const SQUASH = 0.32;
/** Moon Farm's fishbowl helmets: radius, and how far up and forward of the head bone the bowl's middle sits, in metres. */
export const HELM: Record<Kind, readonly [number, number, number]> = { chicken: [0.38, 0.2, 0.05], pig: [0.58, 0.08, 0.26], cow: [0.72, 0.15, 0.3], giraffe: [0.78, 0.32, 0.15], skunk: [0.42, 0.12, 0.12], goat: [0.55, 0.15, 0.15], bull: [0.78, 0.18, 0.22], alien: [0.76, 0.18, 0.3], reindeer: [0.62, 0.22, 0.28], polar: [0.8, 0.18, 0.3], seal: [0.52, 0.18, 0.2], penguin: [0.45, 0.07, 0.15], yeti: [0.6, 0.15, 0.12], zebra: [0.62, 0.15, 0.28], ostrich: [0.42, 0.1, 0.12], elephant: [0.95, 0.15, 0.3], lion: [0.75, 0.12, 0.25], monkey: [0.5, 0.12, 0.12], babydino: [0.5, 0.12, 0.2], trike: [0.8, 0.15, 0.3], longneck: [0.6, 0.12, 0.2], trex: [0.9, 0.15, 0.35], pigeon: [0.4, 0.1, 0.1], keeper: [0.5, 0.12, 0.08], toad: [0.5, 0.1, 0.15], gator: [0.6, 0.1, 0.4], bat: [0.45, 0.1, 0.1], ghost: [0.7, 0.1, 0.1] };
/** How often the joke sounds come: share of right landings that end in birds, a cuckoo or a wobble. */
export const FUNNY = { dazed: 0.35 };
/** Weak devices: judge 45 frames at a time; if one in ten takes longer than slowFrame seconds, give up a look, then wait settle seconds. */
export const QUALITY = { frames: 45, slowFrame: 1 / 42, settle: 1.5, sharp: 1.75, mobileSharp: 1.25, grass: 0.45 };
