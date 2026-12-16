/** Tunable game data: upgrades, zones, milestones, hats. Pure data, no DOM (also used by scripts/tune.ts). */

export type UpgradeId = 'power' | 'fuel' | 'wings' | 'bounce' | 'aero' | 'payday';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  desc: string;
  icon: string;
  baseCost: number;
}

export const MAX_LEVEL = 10;
export const COST_GROWTH = 1.8;

export const UPGRADES: UpgradeDef[] = [
  { id: 'power', name: 'Rubber Band', desc: 'Launch harder', icon: '🪀', baseCost: 15 },
  { id: 'fuel', name: 'Rocket Fuel', desc: 'Hold to boost longer', icon: '🚀', baseCost: 35 },
  { id: 'wings', name: 'Tie Wings', desc: 'Glide when falling', icon: '👔', baseCost: 50 },
  { id: 'bounce', name: 'Butt Cushion', desc: 'Bounce & skid further', icon: '🛋️', baseCost: 25 },
  { id: 'aero', name: 'Hair Gel', desc: 'Less air drag', icon: '💇', baseCost: 40 },
  { id: 'payday', name: 'Payday', desc: 'More cash per run', icon: '💰', baseCost: 70 },
];

export type Levels = Record<UpgradeId, number>;

export const ZERO_LEVELS: Levels = { power: 0, fuel: 0, wings: 0, bounce: 0, aero: 0, payday: 0 };

export function upgradeCost(def: UpgradeDef, level: number): number {
  return Math.round(def.baseCost * Math.pow(COST_GROWTH, level));
}

export const GRAVITY = 18;
export const ROCKET_ANGLE = 0.42; // radians above horizontal

export interface Stats {
  launchSpeed: number;
  fuel: number;
  thrust: number;
  lift: number;
  restitution: number;
  friction: number;
  drag: number;
  cashMult: number;
}

export function computeStats(l: Levels): Stats {
  return {
    launchSpeed: 18 + 6.5 * l.power,
    fuel: l.fuel === 0 ? 0 : 0.6 + 0.6 * l.fuel,
    thrust: 30 + 4 * l.fuel,
    lift: 0.082 * l.wings,
    restitution: 0.28 + 0.045 * l.bounce,
    friction: 0.6 - 0.04 * l.bounce,
    drag: 0.005 * Math.pow(0.8, l.aero),
    cashMult: 1 + 0.2 * l.payday,
  };
}

export interface Zone {
  name: string;
  start: number;
  skyTop: string;
  skyBottom: string;
  ground: string;
  groundEdge: string;
  far: string;
  near: string;
  style: 'office' | 'suburb' | 'humps' | 'beach' | 'city' | 'party';
}

export const ZONES: Zone[] = [
  { name: 'MONDAY', start: 0, skyTop: '#5fbfff', skyBottom: '#d4f1ff', ground: '#8b9099', groundEdge: '#f4d35e', far: '#a9c4dc', near: '#7d95ad', style: 'office' },
  { name: 'TUESDAY', start: 250, skyTop: '#6fd0ff', skyBottom: '#e6f8ff', ground: '#6cc25a', groundEdge: '#4f9a40', far: '#b9dfb0', near: '#e58f6b', style: 'suburb' },
  { name: 'WEDNESDAY', start: 800, skyTop: '#ffb760', skyBottom: '#ffe9c4', ground: '#dba65b', groundEdge: '#b88442', far: '#f2c98a', near: '#c98d4b', style: 'humps' },
  { name: 'THURSDAY', start: 1800, skyTop: '#3fcde6', skyBottom: '#cbf7ff', ground: '#f2d58a', groundEdge: '#e2be63', far: '#2aa7d8', near: '#59c7a6', style: 'beach' },
  { name: 'FRIDAY', start: 3200, skyTop: '#22164f', skyBottom: '#7d3f94', ground: '#3a3552', groundEdge: '#ff5fa8', far: '#3d2d6e', near: '#1d1838', style: 'city' },
  { name: 'THE WEEKEND', start: 5000, skyTop: '#ff73b3', skyBottom: '#ffe07a', ground: '#77e07a', groundEdge: '#ffffff', far: '#ffb0d6', near: '#ff8fc5', style: 'party' },
];

export const WEEKEND_DISTANCE = 5000;

export function zoneIndexAt(x: number): number {
  let idx = 0;
  for (let i = 0; i < ZONES.length; i++) if (x >= ZONES[i].start) idx = i;
  return idx;
}

export type HatId = 'none' | 'party' | 'cone' | 'propeller' | 'bucket' | 'viking' | 'crown';

export interface Milestone {
  distance: number;
  label: string;
  hat?: HatId;
  bonus: number;
}

export const MILESTONES: Milestone[] = [
  { distance: 60, label: 'Party Hat', hat: 'party', bonus: 15 },
  { distance: 150, label: '$50 Bonus', bonus: 50 },
  { distance: 250, label: 'TUESDAY', hat: 'cone', bonus: 80 },
  { distance: 500, label: '$150 Bonus', bonus: 150 },
  { distance: 800, label: 'WEDNESDAY', hat: 'propeller', bonus: 250 },
  { distance: 1200, label: '$500 Bonus', bonus: 500 },
  { distance: 1800, label: 'THURSDAY', hat: 'bucket', bonus: 800 },
  { distance: 2500, label: '$1.2K Bonus', bonus: 1200 },
  { distance: 3200, label: 'FRIDAY', hat: 'viking', bonus: 2000 },
  { distance: 4000, label: '$3K Bonus', bonus: 3000 },
  { distance: 5000, label: 'THE WEEKEND', hat: 'crown', bonus: 5000 },
];

export const HAT_NAMES: Record<HatId, string> = {
  none: 'Bare Head',
  party: 'Party Hat',
  cone: 'Traffic Cone',
  propeller: 'Propeller Cap',
  bucket: 'Beach Bucket',
  viking: 'Horned Helmet',
  crown: 'Weekend Crown',
};

export const CAPTIONS = [
  'HR has been notified.',
  'Out of office: permanently.',
  'The printer saw everything.',
  'Performance review: airborne.',
  'Synergy achieved.',
  'Per my last email: WHEEE.',
  'Your coffee is still warm.',
  'Circling back. Literally.',
  'That meeting could have been a yeet.',
  'Reply-all: AAAAAAA',
  'Thinking outside the cubicle.',
  'Moving fast and breaking chairs.',
];
