import { tf, tr } from './i18n.ts';
/** Tunable game data: upgrades, zones, milestones, hats. Pure data, no DOM (also used by scripts/tune.ts). */

export type UpgradeId = 'power' | 'fuel' | 'wings' | 'bounce' | 'aero' | 'payday' | 'burst' | 'magnet' | 'bubble' | 'chute' | 'purse' | 'boots' | 'lucky' | 'springs';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  desc: string;
  icon: string;
  baseCost: number;
}

export const MAX_LEVEL = 10;
export const COST_GROWTH = 1.93;

export const UPGRADES: UpgradeDef[] = [
  { id: 'power', name: 'Rubber Band', desc: 'Launch harder', icon: '🪀', baseCost: 15 },
  { id: 'fuel', name: 'Rocket Fuel', desc: 'In the air: HOLD to fly', icon: '🚀', baseCost: 35 },
  { id: 'wings', name: 'Tie Wings', desc: 'Glide when falling', icon: '👔', baseCost: 50 },
  { id: 'bounce', name: 'Butt Cushion', desc: 'Bounce & skid further', icon: '🛋️', baseCost: 25 },
  { id: 'aero', name: 'Hair Gel', desc: 'Less air drag', icon: '💇', baseCost: 40 },
  { id: 'payday', name: 'Payday', desc: 'More cash per run', icon: '💰', baseCost: 70 },
  // Mid-air skills: the same button does more once the rocket is empty.
  { id: 'burst', name: 'Coffee Burst', desc: 'Rocket empty? TAP in the air for a kick', icon: '☕', baseCost: 250 },
  { id: 'magnet', name: 'Fridge Magnet', desc: 'Pulls coins to you', icon: '🧲', baseCost: 180 },
  { id: 'bubble', name: 'Bubble Wrap', desc: 'Perfect bounces go BOOM', icon: '💥', baseCost: 400 },
  { id: 'chute', name: 'Golden Parachute', desc: 'Rocket empty? HOLD to glide down', icon: '🪂', baseCost: 300 },
  // Money and bounce upgrades.
  { id: 'purse', name: 'Coin Purse', desc: '+25% coin cash per level', icon: '👛', baseCost: 200 },
  { id: 'boots', name: 'Steel-Toe Boots', desc: '+30% smash cash per level', icon: '🥾', baseCost: 280 },
  { id: 'lucky', name: 'Lucky Stapler', desc: 'More golden 10× smashables', icon: '🍀', baseCost: 450 },
  { id: 'springs', name: 'Spring Shoes', desc: 'Trampolines & bouncy things launch higher', icon: '👟', baseCost: 350 },
];

export type Levels = Record<UpgradeId, number>;

export const ZERO_LEVELS: Levels = { power: 0, fuel: 0, wings: 0, bounce: 0, aero: 0, payday: 0, burst: 0, magnet: 0, bubble: 0, chute: 0, purse: 0, boots: 0, lucky: 0, springs: 0 };

// ---------------------------------------------------------------- promotions (prestige)
export interface Rank {
  title: string;
  icon: string;
  /** Cash multiplier (stacks with Payday and perks). */
  pay: number;
  /** Zone index whose arrival unlocks the next promotion (-1 = top rank). */
  goal: number;
}
/** Each promotion resets cash and upgrades but keeps the title's permanent bonus. */
export const RANKS: Rank[] = [
  { title: 'Intern', icon: '📎', pay: 1, goal: 5 },
  { title: 'Manager', icon: '👔', pay: 2, goal: 6 },
  { title: 'Director', icon: '💼', pay: 3, goal: 7 },
  { title: 'Vice President', icon: '🏅', pay: 4.5, goal: 8 },
  { title: 'CEO', icon: '👑', pay: 6, goal: -1 },
];
/** "Company Jet": air drag multiplier per rank (drag is what limits distance, so this is the reach lever). */
export const RANK_DRAG = 0.82;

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
  /** Multiplier on destructible cash. */
  smashMult: number;
  /** Multiplier on coin value. */
  coinMult: number;
  /** Chance a smashable spawns golden (10x cash). */
  golden: number;
  /** Multiplier on trampoline / bouncy castle / umbrella / space-rock launches. */
  springs: number;
  /** Coffee Burst: taps per run and kick speed (m/s). */
  burstCharges: number;
  burstPower: number;
  /** Fridge Magnet: extra coin pickup radius (m). */
  magnet: number;
  /** Bubble Wrap: forward kick on a perfect bounce (0 = none) and blast radius. */
  bubble: number;
  bubbleR: number;
  /** Golden Parachute: seconds of canopy per run and forward sail acceleration. */
  chuteTime: number;
  chuteSail: number;
  /** Ride (while still attached): ground-friction multiplier, impact speed that knocks it off, extras. */
  rideSlide: number;
  rideBreak: number;
  rideMud: boolean;
  rideTramp: number;
  rideSmash: boolean;
  /** Rocket Skates: forward push on the ground (m/s²) for rideRollTime seconds. */
  rideRoll: number;
  rideRollTime: number;
  /** Skateboard: forward kick on a perfect bounce. */
  rideKick: number;
  /** Launcher: speed multiplier on a PERFECT launch, and a coin-value boost for the first stretch. */
  perfectMult: number;
  coinBoostUntil: number;
  coinBoostMult: number;
}

export type PerkId =
  | 'springs' | 'penny' | 'kite' | 'tank' | 'demo' | 'sling' | 'turbo' | 'overtime'
  | 'doubleshot' | 'expense' | 'flyer' | 'dutyfree' | 'hammock' | 'lotion';
export interface PerkDef {
  id: PerkId;
  /** Zone whose first arrival offers this perk. */
  zone: number;
  name: string;
  desc: string;
  icon: string;
}
/** A build choice each time a new zone is reached: pick 1 of 2, permanent. */
export const PERKS: PerkDef[] = [
  { id: 'springs', zone: 1, name: 'Springy Socks', desc: 'Bounce higher, skid further', icon: '🧦' },
  { id: 'penny', zone: 1, name: 'Lucky Penny', desc: '+10% cash from every run', icon: '🪙' },
  { id: 'kite', zone: 2, name: 'Kite Tie', desc: '+10% glide', icon: '🪁' },
  { id: 'tank', zone: 2, name: 'Spare Tank', desc: '+0.4 s rocket fuel', icon: '🛢️' },
  { id: 'demo', zone: 3, name: 'Demolition Expert', desc: '+75% cash from smashing', icon: '🧨' },
  { id: 'sling', zone: 3, name: 'Pro Slingshot', desc: '+4% launch power', icon: '🎯' },
  { id: 'turbo', zone: 4, name: 'Turbo Nozzle', desc: '+6% rocket thrust', icon: '🔥' },
  { id: 'overtime', zone: 4, name: 'Overtime Pay', desc: '+12% cash from every run', icon: '💼' },
  { id: 'doubleshot', zone: 5, name: 'Double Shot', desc: '+1 Coffee Burst per run', icon: '☕' },
  { id: 'expense', zone: 5, name: 'Expense Account', desc: '+15% cash from every run', icon: '💳' },
  { id: 'flyer', zone: 6, name: 'Frequent Flyer', desc: '+40% parachute time', icon: '✈️' },
  { id: 'dutyfree', zone: 6, name: 'Duty Free', desc: '+30% coin value', icon: '🛍️' },
  { id: 'hammock', zone: 7, name: 'Hammock', desc: '+12% glide', icon: '🌴' },
  { id: 'lotion', zone: 7, name: 'Sun Lotion', desc: '8% less air drag', icon: '🧴' },
];

export function applyPerks(s: Stats, perks: readonly PerkId[]): Stats {
  const has = (id: PerkId) => perks.includes(id);
  return {
    ...s,
    restitution: s.restitution + (has('springs') ? 0.03 : 0),
    friction: Math.max(0.12, s.friction - (has('springs') ? 0.03 : 0)),
    cashMult: s.cashMult * (has('penny') ? 1.1 : 1) * (has('overtime') ? 1.12 : 1) * (has('expense') ? 1.15 : 1),
    lift: s.lift * (has('kite') ? 1.1 : 1) * (has('hammock') ? 1.12 : 1),
    burstCharges: s.burstCharges > 0 && has('doubleshot') ? s.burstCharges + 1 : s.burstCharges,
    chuteTime: s.chuteTime * (has('flyer') ? 1.4 : 1),
    coinMult: s.coinMult * (has('dutyfree') ? 1.3 : 1),
    drag: s.drag * (has('lotion') ? 0.92 : 1),
    fuel: s.fuel > 0 && has('tank') ? s.fuel + 0.4 : s.fuel,
    smashMult: s.smashMult * (has('demo') ? 1.75 : 1),
    launchSpeed: s.launchSpeed * (has('sling') ? 1.04 : 1),
    thrust: s.thrust * (has('turbo') ? 1.06 : 1),
  };
}

export function computeStats(l: Levels, perks: readonly PerkId[] = [], rank = 0, ride: RideId = 'chair', launcher: LauncherId = 'sling', char: CharId = 'dave'): Stats {
  const c = CHARS.find((d) => d.id === char) ?? CHARS[0];
  return applyChar(computeGearStats(l, perks, rank, ride, launcher), c.perk);
}

function applyChar(s: Stats, p: CharPerk): Stats {
  return {
    ...s,
    coinMult: s.coinMult * (p.coin ?? 1),
    smashMult: s.smashMult * (p.smash ?? 1),
    restitution: s.restitution + (p.bounce ?? 0),
    drag: s.drag * (p.drag ?? 1),
    thrust: s.thrust * (p.thrust ?? 1),
  };
}

function computeGearStats(l: Levels, perks: readonly PerkId[], rank: number, ride: RideId, launcher: LauncherId): Stats {
  const s = applyPerks(baseStats(l), perks);
  const r = RANKS[Math.max(0, Math.min(RANKS.length - 1, rank))];
  const rd = RIDES.find((d) => d.id === ride) ?? RIDES[0];
  const ln = LAUNCHERS.find((d) => d.id === launcher) ?? LAUNCHERS[0];
  return {
    ...s,
    // Lift at or above 1 cancels gravity completely (endless glide until the 150 s cap), so clamp it.
    lift: Math.min(0.9, s.lift + ln.lift),
    restitution: s.restitution + ln.bounce,
    burstCharges: s.burstCharges + ln.bursts,
    cashMult: s.cashMult * r.pay,
    drag: s.drag * Math.pow(RANK_DRAG, rank),
    ...rd.fx,
    launchSpeed: s.launchSpeed * ln.speed,
    fuel: s.fuel + ln.fuel,
    perfectMult: ln.perfectMult,
    coinBoostUntil: ln.coinBoostUntil,
    coinBoostMult: ln.coinBoostMult,
  };
}

function baseStats(l: Levels): Stats {
  return {
    launchSpeed: 18 + 6.5 * l.power,
    fuel: l.fuel === 0 ? 0 : 0.6 + 0.6 * l.fuel,
    thrust: 30 + 4 * l.fuel,
    lift: 0.082 * l.wings,
    restitution: 0.28 + 0.045 * l.bounce,
    friction: 0.6 - 0.04 * l.bounce,
    drag: 0.005 * Math.pow(0.8, l.aero),
    cashMult: 1 + 0.2 * l.payday,
    smashMult: 1 + 0.3 * l.boots,
    coinMult: 1 + 0.25 * l.purse,
    golden: 0.07 + 0.012 * l.lucky,
    springs: 1 + 0.05 * l.springs,
    burstCharges: l.burst === 0 ? 0 : 1 + (l.burst >= 4 ? 1 : 0) + (l.burst >= 8 ? 1 : 0),
    burstPower: 6 + 2.4 * l.burst,
    magnet: l.magnet === 0 ? 0 : 1.8 + 0.6 * l.magnet,
    bubble: l.bubble === 0 ? 0 : 3 + 1.5 * l.bubble,
    bubbleR: 5 + 0.3 * l.bubble,
    chuteTime: l.chute === 0 ? 0 : 1.2 + 0.35 * l.chute,
    chuteSail: 3 + 0.5 * l.chute,
    rideSlide: 1,
    rideBreak: 13,
    rideMud: false,
    rideTramp: 1,
    rideSmash: false,
    rideRoll: 0,
    rideRollTime: 0,
    rideKick: 0,
    perfectMult: 1.1,
    coinBoostUntil: 0,
    coinBoostMult: 1,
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
  style: 'office' | 'suburb' | 'humps' | 'beach' | 'city' | 'party' | 'airport' | 'island' | 'space';
}

/** Launches needed before each upgrade appears in the shop (progression doubles as tutorial). */
export const UPGRADE_UNLOCK_RUNS: Record<UpgradeId, number> = { power: 0, bounce: 0, payday: 2, fuel: 3, wings: 5, aero: 7, burst: 12, magnet: 16, bubble: 24, chute: 0, purse: 8, boots: 12, lucky: 18, springs: 22 };
/** Title needed before an upgrade appears (the Golden Parachute is a Manager perk). */
export const UPGRADE_UNLOCK_RANK: Partial<Record<UpgradeId, number>> = { chute: 1 };

export const ZONES: Zone[] = [
  { name: 'MONDAY', start: 0, skyTop: '#5fbfff', skyBottom: '#d4f1ff', ground: '#8b9099', groundEdge: '#f4d35e', far: '#a9c4dc', near: '#7d95ad', style: 'office' },
  { name: 'TUESDAY', start: 250, skyTop: '#6fd0ff', skyBottom: '#e6f8ff', ground: '#6cc25a', groundEdge: '#4f9a40', far: '#b9dfb0', near: '#e58f6b', style: 'suburb' },
  { name: 'WEDNESDAY', start: 800, skyTop: '#ffb760', skyBottom: '#ffe9c4', ground: '#dba65b', groundEdge: '#b88442', far: '#f2c98a', near: '#c98d4b', style: 'humps' },
  { name: 'THURSDAY', start: 1800, skyTop: '#3fcde6', skyBottom: '#cbf7ff', ground: '#f2d58a', groundEdge: '#e2be63', far: '#2aa7d8', near: '#59c7a6', style: 'beach' },
  { name: 'FRIDAY', start: 3200, skyTop: '#22164f', skyBottom: '#7d3f94', ground: '#3a3552', groundEdge: '#ff5fa8', far: '#3d2d6e', near: '#1d1838', style: 'city' },
  { name: 'THE WEEKEND', start: 5000, skyTop: '#ff73b3', skyBottom: '#ffe07a', ground: '#77e07a', groundEdge: '#ffffff', far: '#ffb0d6', near: '#ff8fc5', style: 'party' },
  { name: 'THE AIRPORT', start: 7500, skyTop: '#3f8fe0', skyBottom: '#d8ecff', ground: '#4b5260', groundEdge: '#ffd23f', far: '#a7bed6', near: '#6c7c93', style: 'airport' },
  { name: 'HOLIDAY ISLAND', start: 10000, skyTop: '#5b2f8f', skyBottom: '#ffb36b', ground: '#f3d9a0', groundEdge: '#ffffff', far: '#c0607e', near: '#1f6f5a', style: 'island' },
  { name: 'OUT OF OFFICE', start: 12500, skyTop: '#04050d', skyBottom: '#1a1d3a', ground: '#9496a3', groundEdge: '#c9cad3', far: '#262a50', near: '#3a3d58', style: 'space' },
];

/** Out of Office is in space: gravity there is this fraction of normal. */
export const SPACE_GRAVITY = 0.7;
export const SPACE_START = 12500;
export function gravityAt(x: number): number {
  return x >= SPACE_START ? GRAVITY * SPACE_GRAVITY : GRAVITY;
}

export const WEEKEND_DISTANCE = 5000;

export interface ZoneEmail {
  from: string;
  subject: string;
  body: string;
  /** Teaser for the next zone ("" at the end). */
  next: string;
}
/** One tiny story beat the first time each zone is reached (index = zone). */
export const ZONE_EMAILS: (ZoneEmail | null)[] = [
  null,
  { from: 'The Boss', subject: 'Where are you??', body: 'Your desk is empty and there is a chair-shaped hole in the window. Explain.', next: 'Rumour has it Wednesday is mostly sand.' },
  { from: 'HR', subject: 'Re: Re: Unauthorised flight', body: 'Flying is not a valid commute. Please fill in form 27B (attached, slightly on fire).', next: 'Thursday forecast: sunny, with a chance of beach.' },
  { from: 'IT Support', subject: 'Ticket #4471 closed', body: 'Your laptop says it is at the beach. Your laptop is not at the beach. YOU are at the beach.', next: 'Friday night in the city. Bring snacks.' },
  { from: 'The Boss', subject: 'Friday drinks?', body: 'If you fly past the office tonight, grab printer paper. Neon is not a dress code.', next: 'The Weekend is close. Can you smell it?' },
  { from: 'Mum', subject: 'So proud of you', body: 'You escaped Monday! Now come and visit. Bring the chair.', next: 'Psst: past the Weekend there is an Airport. Holiday?' },
  { from: 'Travel Desk', subject: 'Booking confirmed (?)', body: 'We booked you on flight YEET-1. You appear to BE the flight. Please keep off the runway.', next: 'Sunset forecast: Holiday Island.' },
  { from: 'The Boss', subject: 'Are you on holiday??', body: 'Your status says "Busy". Your photo shows a flamingo. We need to talk about your expenses.', next: 'Beyond the island: no signal, no meetings. Out of Office.' },
  { from: 'Auto-reply', subject: 'Out of Office', body: 'I am currently out of the office (and the atmosphere). I will reply to your email never.', next: '' },
];

/**
 * "What's this?" cards: the first time one of these comes into view, a small corner card explains
 * it while the game slows for a moment. zone = the first zone it can appear in (older saves count
 * everything up to their best zone as already seen). Obvious things (coins, trampolines, smashables,
 * people and animals) get no card.
 */
export interface ThingDef {
  kind: string;
  icon: string;
  name: string;
  desc: string;
  zone: number;
}
export const THINGS: ThingDef[] = [
  { kind: 'ramp', icon: '🛹', name: 'Kicker Ramp', desc: 'Skim into it low and it flicks you up.', zone: 0 },
  { kind: 'wetfloor', icon: '⚠️', name: 'Wet Floor', desc: 'Slide across it with zero friction. Wheee!', zone: 0 },
  { kind: 'meeting', icon: '📊', name: 'Boss Meeting', desc: 'Crash it: you slow down, but they pay you to leave.', zone: 0 },
  { kind: 'tnt', icon: '🧨', name: 'TNT', desc: 'Crash into it to blast forward. Rows of TNT set each other off.', zone: 0 },
  { kind: 'umbrella', icon: '⛱️', name: 'Beach Umbrella', desc: 'Land on top for a big SPROING up and forward.', zone: 1 },
  { kind: 'mud', icon: '🟤', name: 'Mud', desc: 'Sticky! Skid into it and you lose most of your speed.', zone: 1 },
  { kind: 'sprinkler', icon: '💦', name: 'Sprinkler', desc: 'Pass over it for a pop straight up.', zone: 1 },
  { kind: 'hedge', icon: '🌳', name: 'Hedge', desc: 'Crashing through the leaves costs you speed.', zone: 1 },
  { kind: 'fan', icon: '🌀', name: 'Big Fan', desc: 'Fly through the wind to get lifted up.', zone: 2 },
  { kind: 'grill', icon: '🔥', name: 'Barbecue', desc: 'Hit it for a KABOOM launch.', zone: 3 },
  { kind: 'gull', icon: '🐦', name: 'Seagull', desc: 'Careful: bumping a seagull slows you down.', zone: 3 },
  { kind: 'balloon', icon: '🎈', name: 'Balloon', desc: 'Pop it for a free boost upward.', zone: 4 },
  { kind: 'bouncy', icon: '🏰', name: 'Bouncy Castle', desc: 'Bounces harder than a trampoline, every time you land on it.', zone: 4 },
  { kind: 'jet', icon: '✈️', name: 'Parked Jet', desc: 'Its exhaust shoves you forward. Stay in the blast!', zone: 6 },
  { kind: 'palm', icon: '🌴', name: 'Palm Tree', desc: 'Hit the bent palm and it flings you forward and up.', zone: 7 },
  { kind: 'meteor', icon: '☄️', name: 'Space Rock', desc: 'Bounce off the top, again and again.', zone: 8 },
];

export function zoneIndexAt(x: number): number {
  let idx = 0;
  for (let i = 0; i < ZONES.length; i++) if (x >= ZONES[i].start) idx = i;
  return idx;
}

export type HatId = 'none' | 'party' | 'cone' | 'propeller' | 'bucket' | 'viking' | 'crown' | 'pilot' | 'straw' | 'astro' | 'santa' | 'chef' | 'cowboy' | 'wizard' | 'headphones' | 'unicorn' | 'halo' | 'beanie' | 'bunny' | 'tophat' | 'ufo';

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
  // Mid-goal for the long Thursday → Friday stretch (about minutes 6–14 of a first career). Saves before it are
  // migrated in main.ts (`msV`).
  { distance: 2150, label: '$400 Bonus', bonus: 400 },
  { distance: 2600, label: '$1.2K Bonus', bonus: 1200 },
  { distance: 3200, label: 'FRIDAY', hat: 'viking', bonus: 2000 },
  { distance: 4000, label: '$3K Bonus', bonus: 3000 },
  { distance: 5000, label: 'THE WEEKEND', hat: 'crown', bonus: 5000 },
  { distance: 6200, label: '$8K Bonus', bonus: 8000 },
  { distance: 7500, label: 'THE AIRPORT', hat: 'pilot', bonus: 12000 },
  { distance: 8700, label: '$16K Bonus', bonus: 16000 },
  { distance: 10000, label: 'HOLIDAY ISLAND', hat: 'straw', bonus: 25000 },
  { distance: 11200, label: '$35K Bonus', bonus: 35000 },
  { distance: 12500, label: 'OUT OF OFFICE', hat: 'astro', bonus: 50000 },
];

export const HAT_NAMES: Record<HatId, string> = {
  none: 'Bare Head',
  party: 'Party Hat',
  cone: 'Traffic Cone',
  propeller: 'Propeller Cap',
  bucket: 'Beach Bucket',
  viking: 'Horned Helmet',
  crown: 'Weekend Crown',
  pilot: 'Pilot Cap',
  straw: 'Straw Hat',
  astro: 'Space Helmet',
  santa: 'Santa Hat',
  chef: 'Chef Hat',
  cowboy: 'Cowboy Hat',
  wizard: 'Wizard Hat',
  headphones: 'Headphones',
  unicorn: 'Unicorn Horn',
  halo: 'Golden Halo',
  beanie: 'Cozy Beanie',
  bunny: 'Bunny Ears',
  tophat: 'Fancy Top Hat',
  ufo: 'Tiny UFO',
};

// ---------------------------------------------------------------- challenges
/**
 * Three challenges are always open. Each is done within ONE flight; finishing one pays cash and a
 * star, and stars unlock exclusive hats (never sold). Targets scale with the player's records so
 * they stay reachable but take a little intention.
 */
export type ChallengeKind = 'dist' | 'height' | 'smash' | 'tramp' | 'people' | 'animals' | 'meeting' | 'tnt' | 'pbounce' | 'plaunch' | 'combo' | 'coins' | 'burst' | 'wetfloor';
export interface Challenge {
  kind: ChallengeKind;
  n: number;
}
interface ChallengeCtx {
  best: number;
  bestHeight: number;
  burst: number;
}
export interface ChallengeDef {
  kind: ChallengeKind;
  icon: string;
  text: (n: number) => string;
  /** Only offered once your best flight reaches this (so the thing actually spawns for you). */
  minBest: number;
  ok?: (c: ChallengeCtx) => boolean;
  target: (c: ChallengeCtx, r: number) => number;
}
const nice = (v: number): number => (v < 100 ? Math.round(v / 5) * 5 : v < 1000 ? Math.round(v / 25) * 25 : Math.round(v / 100) * 100);
export const CHALLENGES: ChallengeDef[] = [
  { kind: 'dist', icon: '📏', text: (n) => tf('Fly {n} m', { n }), minBest: 0, target: (c, r) => nice(Math.max(60, c.best * (0.75 + 0.25 * r))) },
  { kind: 'height', icon: '⬆️', text: (n) => tf('Get {n} m high', { n }), minBest: 0, target: (c, r) => nice(Math.max(8, c.bestHeight * (0.7 + 0.25 * r))) },
  { kind: 'smash', icon: '💥', text: (n) => tf('Smash {n} things', { n }), minBest: 25, target: (c, r) => 2 + Math.floor(r * 2) + (c.best > 800 ? 2 : 0) },
  { kind: 'tramp', icon: '🤸', text: (n) => tf('Bounce on {n} trampolines', { n }), minBest: 0, target: (c, r) => 2 + Math.floor(r * 2) + (c.best > 800 ? 1 : 0) },
  { kind: 'people', icon: '🙋', text: (n) => (n === 1 ? tr('Bump into someone') : tf('Bump into {n} people', { n })), minBest: 40, target: (_c, r) => 1 + Math.floor(r * 2) },
  { kind: 'animals', icon: '🐶', text: (n) => (n === 1 ? tr('Meet an animal') : tf('Meet {n} animals', { n })), minBest: 40, target: (_c, r) => 1 + Math.floor(r * 2) },
  { kind: 'meeting', icon: '📊', text: () => tr('Crash a boss meeting'), minBest: 90, target: () => 1 },
  { kind: 'tnt', icon: '🧨', text: (n) => tf('Blow up {n} TNT', { n }), minBest: 130, target: (_c, r) => 1 + Math.floor(r * 3) },
  { kind: 'pbounce', icon: '✨', text: (n) => (n === 1 ? tr('Land a PERFECT bounce') : tf('Land {n} PERFECT bounces', { n })), minBest: 60, target: (_c, r) => 1 + Math.floor(r * 2) },
  { kind: 'plaunch', icon: '🎯', text: () => tr('Do a PERFECT launch'), minBest: 0, target: () => 1 },
  { kind: 'combo', icon: '🔥', text: (n) => tf('Get a ×{n} coin combo', { n }), minBest: 60, target: (_c, r) => 3 + Math.floor(r * 3) },
  { kind: 'coins', icon: '🪙', text: (n) => tf('Grab {n} coins', { n }), minBest: 0, target: (c, r) => nice(Math.min(60, 6 + c.best / 60 + r * 6)) },
  { kind: 'burst', icon: '☕', text: (n) => (n === 1 ? tr('Use a Coffee Burst') : tf('Use {n} Coffee Bursts', { n })), minBest: 0, ok: (c) => c.burst > 0, target: (_c, r) => 1 + Math.floor(r * 2) },
  { kind: 'wetfloor', icon: '🧽', text: () => tr('Slide across a wet floor'), minBest: 50, target: () => 1 },
];
/** Stars from challenges unlock these exclusive hats. */
export const STAR_HATS: { stars: number; hat: HatId }[] = [
  { stars: 3, hat: 'chef' },
  { stars: 6, hat: 'cowboy' },
  { stars: 10, hat: 'wizard' },
  { stars: 15, hat: 'headphones' },
  { stars: 20, hat: 'unicorn' },
  { stars: 30, hat: 'halo' },
];
/** Daily streak calendar: what each day of the week pays. */
export const DAY_REWARDS: { icon: string; text: string }[] = [
  { icon: '💵', text: 'Paycheck' },
  { icon: '💵', text: 'Paycheck' },
  { icon: '☕', text: 'Paycheck + a free Super Coffee!' },
  { icon: '🎁', text: 'Paycheck + a Mystery Gift!' },
  { icon: '⭐', text: 'Paycheck + a challenge star!' },
  { icon: '💵', text: 'Paycheck' },
  { icon: '💰', text: 'DOUBLE pay + a Sick Day!' },
];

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

// ---------------------------------------------------------------- destructibles
export type SmashId =
  | 'cooler' | 'printer' | 'crates' | 'gnome' | 'mailbox' | 'hay' | 'sandcastle' | 'vending' | 'cake'
  | 'suitcase' | 'kiosk' | 'beachbar' | 'flamingo' | 'satellite' | 'cargo' | 'snowman';

export interface SmashDef {
  id: SmashId;
  w: number;
  h: number;
  /** Debris palette (first color is the main chunk color). */
  colors: string[];
  /** Pieces flung out when smashed. */
  pieces: number;
  /** Extra light, fluttering pieces (paper, letters, straw, frosting). */
  flutter?: string;
}

export const SMASH: Record<SmashId, SmashDef> = {
  cooler: { id: 'cooler', w: 0.9, h: 1.7, colors: ['#7fc8ff', '#e5e7eb', '#9ca3af'], pieces: 7 },
  printer: { id: 'printer', w: 1.3, h: 1.1, colors: ['#d1d5db', '#6b7280', '#111827'], pieces: 6, flutter: '#ffffff' },
  crates: { id: 'crates', w: 3.2, h: 3.0, colors: ['#c98d4b', '#a86d33', '#e0b07a'], pieces: 10 },
  gnome: { id: 'gnome', w: 0.8, h: 1.2, colors: ['#ef4444', '#ffffff', '#3b82f6', '#ffcf9e'], pieces: 6 },
  mailbox: { id: 'mailbox', w: 0.8, h: 1.6, colors: ['#2563eb', '#6b4a2b', '#ef4444'], pieces: 6, flutter: '#fff7e0' },
  hay: { id: 'hay', w: 1.8, h: 1.3, colors: ['#e9c46a', '#d4a72c', '#b8860b'], pieces: 6, flutter: '#f4d58d' },
  sandcastle: { id: 'sandcastle', w: 2.0, h: 1.6, colors: ['#f2d58a', '#e2be63', '#ef4444'], pieces: 9 },
  vending: { id: 'vending', w: 1.3, h: 2.4, colors: ['#ef4444', '#1f2937', '#59f3ff', '#ffe066'], pieces: 10 },
  cake: { id: 'cake', w: 1.6, h: 1.5, colors: ['#ffb0d6', '#ffffff', '#8b4513', '#ffe066'], pieces: 8, flutter: '#ff5fa8' },
  suitcase: { id: 'suitcase', w: 1.5, h: 1.9, colors: ['#e85d75', '#3b82f6', '#f4b400', '#1f2937'], pieces: 8, flutter: '#ffffff' },
  kiosk: { id: 'kiosk', w: 1.0, h: 2.0, colors: ['#e5e7eb', '#2563eb', '#111827', '#59f3ff'], pieces: 7 },
  beachbar: { id: 'beachbar', w: 2.0, h: 2.3, colors: ['#c98d4b', '#f2d58a', '#ff6b6b', '#4ade80'], pieces: 9, flutter: '#f2d58a' },
  flamingo: { id: 'flamingo', w: 1.4, h: 1.6, colors: ['#ff7eb6', '#ffb0d6', '#ffcf33'], pieces: 6 },
  satellite: { id: 'satellite', w: 1.8, h: 1.6, colors: ['#d1d5db', '#2563eb', '#ffcf33', '#6b7280'], pieces: 8 },
  cargo: { id: 'cargo', w: 1.6, h: 1.4, colors: ['#e5e7eb', '#f97316', '#4b5563'], pieces: 7 },
  // December only (see season in sim.ts).
  snowman: { id: 'snowman', w: 1.1, h: 1.9, colors: ['#ffffff', '#e0f2fe', '#f97316', '#1d1b2e'], pieces: 9 },
};

/** Destructibles each zone spawns (index = zone). */
export const ZONE_SMASH: SmashId[][] = [
  ['cooler', 'printer', 'crates'],
  ['gnome', 'mailbox', 'crates'],
  ['hay', 'crates'],
  ['sandcastle', 'crates'],
  ['vending', 'crates'],
  ['cake', 'crates'],
  ['suitcase', 'kiosk', 'crates'],
  ['beachbar', 'flamingo', 'crates'],
  ['satellite', 'cargo'],
];

// ---------------------------------------------------------------- wardrobe
export type OutfitId = 'intern' | 'casual' | 'it' | 'boss' | 'gym' | 'disco' | 'gold' | 'chicken' | 'banana' | 'dino' | 'hotdog' | 'shark' | 'goldchicken' | 'tracksuit' | 'pajamas' | 'hero' | 'clover' | 'diamond';

/** Costume hoods/tails drawn over the body (hats are hidden under a hood). */
export type Costume = 'chicken' | 'banana' | 'dino' | 'hotdog' | 'shark' | 'goldchicken';
/** Lifetime feats that unlock exclusive costumes (never sold for cash or ads). */
export type FeatKind = 'bounces' | 'smashes' | 'tnt' | 'streak' | 'best' | 'rank';
export interface Feat {
  kind: FeatKind;
  n: number;
  /** "50 PERFECT BOUNCES" */
  text: string;
}

export interface Outfit {
  id: OutfitId;
  name: string;
  cost: number;
  shirt: string;
  sleeve: string;
  /** null = no tie. */
  tie: string | null;
  pants: string;
  pantsBack: string;
  shoes: string;
  costume?: Costume;
  /** Exclusive: earned by this feat only. */
  feat?: Feat;
  /** Only found in Mystery Gifts (never sold). */
  gift?: Rarity;
}

export const OUTFITS: Outfit[] = [
  { id: 'intern', name: 'Intern', cost: 0, shirt: '#ffffff', sleeve: '#e9eef5', tie: '#e11d48', pants: '#34446a', pantsBack: '#2d3a5a', shoes: '#1d1b2e' },
  { id: 'casual', name: 'Casual Friday', cost: 250, shirt: '#ff8a3d', sleeve: '#f97316', tie: null, pants: '#c8a97e', pantsBack: '#b8996e', shoes: '#7a4b2a' },
  { id: 'it', name: 'IT Support', cost: 600, shirt: '#3a7d44', sleeve: '#2f6a39', tie: null, pants: '#3b5b92', pantsBack: '#324f80', shoes: '#f3f4f6' },
  { id: 'boss', name: 'The Boss', cost: 1500, shirt: '#2f3542', sleeve: '#262b36', tie: '#ffcf33', pants: '#1f232b', pantsBack: '#181b21', shoes: '#0b0b0f' },
  { id: 'gym', name: 'Lunch-Break Gym', cost: 4000, shirt: '#e63946', sleeve: '#ffcf9e', tie: null, pants: '#9ca3af', pantsBack: '#8b929e', shoes: '#ffffff' },
  { id: 'disco', name: 'Disco Dave', cost: 9000, shirt: '#8e44ad', sleeve: '#7d3c98', tie: '#ff5fa8', pants: '#ffffff', pantsBack: '#e5e7eb', shoes: '#ffcf33' },
  { id: 'gold', name: 'Employee of the Year', cost: 25000, shirt: '#ffcf33', sleeve: '#f2b90f', tie: '#ffffff', pants: '#e6b422', pantsBack: '#d4a017', shoes: '#ffcf33' },
  // Exclusive costumes: earned only by feats, so owning one shows off.
  { id: 'chicken', name: 'Chicken Pajamas', cost: 0, costume: 'chicken', feat: { kind: 'bounces', n: 50, text: 'PERFECT BOUNCES' }, shirt: '#ffffff', sleeve: '#f1f1f1', tie: null, pants: '#ffffff', pantsBack: '#e8e8e8', shoes: '#ff9f1c' },
  { id: 'banana', name: 'Banana Suit', cost: 0, costume: 'banana', feat: { kind: 'smashes', n: 750, text: 'things smashed' }, shirt: '#ffe14d', sleeve: '#f5d322', tie: null, pants: '#ffe14d', pantsBack: '#f0cc1a', shoes: '#7a4b2a' },
  { id: 'dino', name: 'Dino Onesie', cost: 0, costume: 'dino', feat: { kind: 'streak', n: 5, text: 'day paycheck streak' }, shirt: '#4ade80', sleeve: '#34c46c', tie: '#d9f99d', pants: '#4ade80', pantsBack: '#34c46c', shoes: '#166534' },
  { id: 'hotdog', name: 'Hot Dog Suit', cost: 0, costume: 'hotdog', feat: { kind: 'tnt', n: 150, text: 'TNT explosions' }, shirt: '#e2553f', sleeve: '#e0a458', tie: '#facc15', pants: '#e0a458', pantsBack: '#c98d43', shoes: '#e0a458' },
  { id: 'shark', name: 'Shark Onesie', cost: 0, costume: 'shark', feat: { kind: 'best', n: 10000, text: 'm in one flight' }, shirt: '#7c9cb8', sleeve: '#6a89a5', tie: '#f8fafc', pants: '#7c9cb8', pantsBack: '#6a89a5', shoes: '#475569' },
  // Mystery Gift outfits: found in flight, never sold.
  { id: 'tracksuit', name: 'Retro Tracksuit', cost: 0, gift: 'common', shirt: '#2563eb', sleeve: '#1d4ed8', tie: null, pants: '#2563eb', pantsBack: '#1e40af', shoes: '#ffffff' },
  { id: 'pajamas', name: 'Cloud Pajamas', cost: 0, gift: 'common', shirt: '#bae6fd', sleeve: '#93c5fd', tie: null, pants: '#bae6fd', pantsBack: '#93c5fd', shoes: '#f9a8d4' },
  { id: 'hero', name: 'Super Intern', cost: 0, gift: 'rare', shirt: '#dc2626', sleeve: '#2563eb', tie: '#facc15', pants: '#2563eb', pantsBack: '#1d4ed8', shoes: '#dc2626' },
  { id: 'clover', name: 'Lucky Clover Suit', cost: 0, gift: 'rare', shirt: '#16a34a', sleeve: '#15803d', tie: '#facc15', pants: '#14532d', pantsBack: '#0f3d22', shoes: '#facc15' },
  { id: 'diamond', name: 'Diamond Suit', cost: 0, gift: 'legendary', shirt: '#a5f3fc', sleeve: '#67e8f9', tie: '#f0abfc', pants: '#e0f2fe', pantsBack: '#bae6fd', shoes: '#f0abfc' },
  { id: 'goldchicken', name: 'GOLDEN CHICKEN', cost: 0, costume: 'goldchicken', feat: { kind: 'rank', n: 4, text: 'become CEO' }, shirt: '#ffd700', sleeve: '#f2c200', tie: null, pants: '#ffd700', pantsBack: '#e6b800', shoes: '#ff9f1c' },
];

// ---------------------------------------------------------------- characters
export type CharId = 'dave' | 'barb' | 'ron' | 'gertie' | 'kid' | 'bot';
/** What makes the character look different (drawn on the head). */
export type CharFeature = 'none' | 'glasses' | 'beard' | 'bun' | 'cap' | 'robot';
/** Small perks (multipliers, bounce is added): flavour, not pay-to-win. */
export interface CharPerk {
  coin?: number;
  smash?: number;
  bounce?: number;
  drag?: number;
  thrust?: number;
}
export interface CharDef {
  id: CharId;
  name: string;
  cost: number;
  rank: number;
  desc: string;
  feature: CharFeature;
  /** Fixed colours (robot plating, grey bun) override the skin/hair pickers. */
  skin?: string;
  hair?: string;
  perk: CharPerk;
}
export const CHARS: CharDef[] = [
  { id: 'dave', name: 'Dave the Intern', cost: 0, rank: 0, desc: 'Eager. No perk (yet).', feature: 'none', perk: {} },
  { id: 'barb', name: 'Barb from Accounting', cost: 1500, rank: 0, desc: 'Counts every coin: +10% coin cash', feature: 'glasses', perk: { coin: 1.1 } },
  { id: 'ron', name: 'Big Ron from Sales', cost: 6000, rank: 0, desc: 'Hits hard: +15% smash cash', feature: 'beard', perk: { smash: 1.15 } },
  { id: 'gertie', name: 'Grandma Gertie', cost: 20000, rank: 0, desc: 'Springy knees: bouncier landings', feature: 'bun', hair: '#d1d5db', perk: { bounce: 0.03 } },
  { id: 'kid', name: 'Bring-Your-Kid Day', cost: 50000, rank: 0, desc: 'Small and sleek: 8% less air drag', feature: 'cap', perk: { drag: 0.92 } },
  { id: 'bot', name: 'Printer-Bot 3000', cost: 120000, rank: 2, desc: 'Turbo toner: rockets push 10% harder', feature: 'robot', skin: '#b8c2cc', perk: { thrust: 1.1 } },
];

export type RideId = 'chair' | 'cart' | 'tub' | 'duck' | 'skate' | 'sled' | 'bumper' | 'skates';

type RideFx = Pick<Stats, 'rideSlide' | 'rideBreak' | 'rideMud' | 'rideTramp' | 'rideSmash' | 'rideRoll' | 'rideRollTime' | 'rideKick'>;
const NO_RIDE_FX: RideFx = { rideSlide: 1, rideBreak: 13, rideMud: false, rideTramp: 1, rideSmash: false, rideRoll: 0, rideRollTime: 0, rideKick: 0 };

export interface RideDef {
  id: RideId;
  name: string;
  cost: number;
  /** What it does (shop card). */
  desc: string;
  /** Job title needed to buy it (0 = any). */
  rank: number;
  /** Gameplay effects while the ride stays attached. A hard landing (impact speed above rideBreak) knocks it off; a PERFECT BOUNCE never does. */
  fx: RideFx;
}

/** Rides are gear: they change how you land and slide, and you keep them through promotions. */
export const RIDES: RideDef[] = [
  { id: 'chair', name: 'Swivel Chair', cost: 0, rank: 0, desc: 'No bonus. Flies off on hard landings.', fx: NO_RIDE_FX },
  { id: 'cart', name: 'Shopping Cart', cost: 800, rank: 0, desc: 'Keeps rolling: 25% less ground friction', fx: { ...NO_RIDE_FX, rideSlide: 0.75, rideBreak: 30 } },
  { id: 'tub', name: 'Bathtub', cost: 3000, rank: 0, desc: 'Mud can\'t stop you. Very sturdy.', fx: { ...NO_RIDE_FX, rideSlide: 0.9, rideMud: true, rideBreak: 40 } },
  { id: 'duck', name: 'Pool Duck', cost: 12000, rank: 0, desc: 'Trampolines & umbrellas +30% bounce', fx: { ...NO_RIDE_FX, rideTramp: 1.3, rideBreak: 30 } },
  { id: 'skate', name: 'Skateboard', cost: 30000, rank: 0, desc: '35% less friction, kickflip +5 m/s on PERFECT bounces. Wobbly!', fx: { ...NO_RIDE_FX, rideSlide: 0.65, rideKick: 5, rideBreak: 24 } },
  { id: 'sled', name: 'Cardboard Sled', cost: 80000, rank: 0, desc: '45% less ground friction', fx: { ...NO_RIDE_FX, rideSlide: 0.55, rideBreak: 32 } },
  { id: 'bumper', name: 'Bumper Car', cost: 160000, rank: 2, desc: 'Smashes through props at full speed, mud-proof', fx: { ...NO_RIDE_FX, rideSlide: 0.8, rideSmash: true, rideMud: true, rideBreak: 45 } },
  { id: 'skates', name: 'Rocket Skates', cost: 320000, rank: 3, desc: 'Boosts along the ground for 3 s, 40% less friction', fx: { ...NO_RIDE_FX, rideSlide: 0.6, rideRoll: 9, rideRollTime: 3, rideBreak: 32 } },
];

// ---------------------------------------------------------------- launchers
export type LauncherId = 'sling' | 'cannon' | 'catapult' | 'trebuchet' | 'spring' | 'ramp' | 'balloons' | 'confetti' | 'elevator' | 'mailtube';

export interface LauncherDef {
  id: LauncherId;
  name: string;
  cost: number;
  rank: number;
  desc: string;
  icon: string;
  /** Launch speed multiplier. */
  speed: number;
  /** Allowed aim, degrees. */
  minDeg: number;
  maxDeg: number;
  /** Power swings on its own while you hold (release in the green band for a PERFECT). */
  meter: boolean;
  /** Speed multiplier for a PERFECT launch. */
  perfectMult: number;
  /** Extra rocket seconds. */
  fuel: number;
  coinBoostUntil: number;
  coinBoostMult: number;
  /** Extra Coffee Burst charges. */
  bursts: number;
  /** Added to bounciness (restitution). */
  bounce: number;
  /** Added to glide lift. */
  lift: number;
}

const LAUNCHER_BASE = { speed: 1, minDeg: 8, maxDeg: 82, meter: false, perfectMult: 1.1, fuel: 0, coinBoostUntil: 0, coinBoostMult: 1, bursts: 0, bounce: 0, lift: 0 };

/** Launchers are gear too: kept through promotions, each changes how you start a flight. */
export const LAUNCHERS: LauncherDef[] = [
  { ...LAUNCHER_BASE, id: 'sling', name: 'Slingshot', cost: 0, rank: 0, icon: '🪀', desc: 'Drag back to aim and power' },
  { ...LAUNCHER_BASE, id: 'cannon', name: 'Water-Cooler Cannon', cost: 2500, rank: 0, icon: '💦', desc: 'Timing meter: release in the green for +25%', speed: 1.05, meter: true, perfectMult: 1.25 },
  { ...LAUNCHER_BASE, id: 'catapult', name: 'Desk Catapult', cost: 6000, rank: 0, icon: '🥄', desc: '+15% power and +1 Coffee Burst', speed: 1.15, minDeg: 30, maxDeg: 60, bursts: 1 },
  { ...LAUNCHER_BASE, id: 'trebuchet', name: 'Office Trebuchet', cost: 12000, rank: 0, icon: '🗄️', desc: '+20% power, high arcs (50–75°)', speed: 1.2, minDeg: 50, maxDeg: 75 },
  { ...LAUNCHER_BASE, id: 'spring', name: 'Mega Desk Spring', cost: 20000, rank: 0, icon: '🌀', desc: '+10% power, every bounce is springier', speed: 1.1, bounce: 0.06 },
  { ...LAUNCHER_BASE, id: 'ramp', name: 'Stair Ramp', cost: 40000, rank: 0, icon: '🪜', desc: '+25% power, low and fast (10–28°)', speed: 1.25, minDeg: 10, maxDeg: 28 },
  { ...LAUNCHER_BASE, id: 'balloons', name: 'Balloon Bundle', cost: 60000, rank: 0, icon: '🎈', desc: '+5% power, balloons help you glide', speed: 1.05, lift: 0.06 },
  { ...LAUNCHER_BASE, id: 'confetti', name: 'Confetti Cannon', cost: 90000, rank: 0, icon: '🎉', desc: '+10% power, coins ×3 for the first 300 m', speed: 1.1, coinBoostUntil: 300, coinBoostMult: 3 },
  { ...LAUNCHER_BASE, id: 'elevator', name: 'Rocket Elevator', cost: 250000, rank: 2, icon: '🛗', desc: '+30% power, steep (60–80°), +1 s rocket fuel', speed: 1.3, minDeg: 60, maxDeg: 80, fuel: 1 },
  { ...LAUNCHER_BASE, id: 'mailtube', name: 'Pneumatic Mail Tube', cost: 500000, rank: 3, icon: '📮', desc: '+38% power, fixed 40–50° shot', speed: 1.38, minDeg: 40, maxDeg: 50 },
];

export function clampAim(l: LauncherId, rad: number): number {
  const d = LAUNCHERS.find((x) => x.id === l) ?? LAUNCHERS[0];
  return Math.max((d.minDeg * Math.PI) / 180, Math.min((d.maxDeg * Math.PI) / 180, rad));
}

// ---------------------------------------------------------------- mystery gifts
/**
 * Mystery Gifts hold cosmetics only (hats, outfits, trails): never upgrades, never cash-for-power.
 * They are earned only (grab one in flight, or Day 4 of the paycheck calendar): never sold and
 * never behind an ad. Odds are shown in the Looks tab, and a gift never repeats an item you own.
 */
export type Rarity = 'common' | 'rare' | 'legendary';
export const GIFT_ODDS: Record<Rarity, number> = { common: 0.65, rare: 0.27, legendary: 0.08 };
export const RARITY_NAME: Record<Rarity, string> = { common: 'Common', rare: 'Rare', legendary: 'Legendary' };

export type TrailId = 'none' | 'confetti' | 'bubbles' | 'leaves' | 'paper' | 'fire' | 'slime' | 'candy' | 'rainbow' | 'galaxy';
/** Shapes drawn in renderTrails.ts. */
export type TrailShape =
  | 'maple' | 'oak' | 'leaf' | 'sheet' | 'plane' | 'note' | 'bubble' | 'pop' | 'flame' | 'ember' | 'smoke' | 'drop' | 'bone'
  | 'puff' | 'lolli' | 'sweet' | 'flake' | 'tri' | 'curl' | 'star' | 'twinkle' | 'planet';
export interface TrailBitDef {
  shape: TrailShape;
  /** Size in meters. */
  size: number;
  colors: string[];
}
export interface TrailDef {
  id: TrailId;
  name: string;
  icon: string;
  rarity: Rarity;
  /** Positive falls, negative floats up. */
  gravity: number;
  /** How long a bit stays (s). */
  life: number;
  /** What streams out; listed twice = twice as likely. */
  bits: TrailBitDef[];
}
export const TRAILS: TrailDef[] = [
  { id: 'confetti', name: 'Confetti Trail', icon: '🎊', rarity: 'common', gravity: 5, life: 1.2, bits: [
    { shape: 'flake', size: 0.42, colors: ['#f43f5e', '#facc15', '#60a5fa', '#34d399', '#c084fc'] },
    { shape: 'flake', size: 0.36, colors: ['#fb923c', '#f472b6', '#22d3ee'] },
    { shape: 'tri', size: 0.4, colors: ['#facc15', '#60a5fa', '#f43f5e'] },
    { shape: 'curl', size: 0.75, colors: ['#f472b6', '#34d399', '#facc15'] },
  ] },
  { id: 'bubbles', name: 'Bubble Trail', icon: '🫧', rarity: 'common', gravity: -2.2, life: 1.3, bits: [
    { shape: 'bubble', size: 0.75, colors: ['#a5e8ff'] },
    { shape: 'bubble', size: 0.45, colors: ['#c4b5fd'] },
    { shape: 'bubble', size: 0.32, colors: ['#a7f3d0'] },
  ] },
  { id: 'leaves', name: 'Autumn Leaves', icon: '🍂', rarity: 'common', gravity: 2.2, life: 1.5, bits: [
    { shape: 'maple', size: 0.8, colors: ['#ea580c', '#dc2626', '#f59e0b'] },
    { shape: 'oak', size: 0.72, colors: ['#b45309', '#d97706'] },
    { shape: 'leaf', size: 0.6, colors: ['#facc15', '#84cc16', '#f97316'] },
  ] },
  { id: 'paper', name: 'Paperwork Trail', icon: '📄', rarity: 'common', gravity: 2.6, life: 1.4, bits: [
    { shape: 'sheet', size: 0.8, colors: ['#ffffff'] },
    { shape: 'sheet', size: 0.7, colors: ['#f8fafc'] },
    { shape: 'plane', size: 0.75, colors: ['#ffffff'] },
    { shape: 'note', size: 0.5, colors: ['#fde047', '#f9a8d4', '#86efac'] },
  ] },
  { id: 'fire', name: 'Fire Trail', icon: '🔥', rarity: 'rare', gravity: -4, life: 0.8, bits: [
    { shape: 'flame', size: 1.0, colors: ['#ef4423', '#f97316'] },
    { shape: 'flame', size: 0.75, colors: ['#f97316'] },
    { shape: 'ember', size: 0.2, colors: ['#ffb02e'] },
    { shape: 'smoke', size: 0.8, colors: ['#57534e'] },
  ] },
  { id: 'slime', name: 'Toxic Slime', icon: '🧪', rarity: 'rare', gravity: 9, life: 1, bits: [
    { shape: 'drop', size: 0.6, colors: ['#a3e635', '#84cc16'] },
    { shape: 'drop', size: 0.4, colors: ['#bef264'] },
    { shape: 'bubble', size: 0.35, colors: ['#bef264'] },
    { shape: 'bone', size: 0.5, colors: ['#ffffff'] },
  ] },
  { id: 'candy', name: 'Cotton Candy', icon: '🍭', rarity: 'rare', gravity: 1, life: 1.2, bits: [
    { shape: 'puff', size: 0.85, colors: ['#f9a8d4', '#bfdbfe'] },
    { shape: 'lolli', size: 0.8, colors: ['#f43f5e', '#8b5cf6'] },
    { shape: 'sweet', size: 0.65, colors: ['#34d399', '#fb923c', '#f472b6'] },
  ] },
  { id: 'rainbow', name: 'Rainbow Trail', icon: '🌈', rarity: 'legendary', gravity: 0.6, life: 1.1, bits: [
    { shape: 'star', size: 0.5, colors: ['#ffe14d', '#ffffff', '#ff9ad5'] },
    { shape: 'twinkle', size: 0.6, colors: ['#ffffff'] },
  ] },
  { id: 'galaxy', name: 'Galaxy Trail', icon: '🌌', rarity: 'legendary', gravity: 0, life: 1.4, bits: [
    { shape: 'twinkle', size: 0.75, colors: ['#f0abfc', '#a5b4fc', '#ffffff'] },
    { shape: 'twinkle', size: 0.45, colors: ['#ffffff'] },
    { shape: 'planet', size: 0.75, colors: ['#fb923c', '#38bdf8', '#f472b6'] },
    { shape: 'star', size: 0.4, colors: ['#fde68a'] },
  ] },
];
export const GIFT_HATS: { id: HatId; icon: string; rarity: Rarity }[] = [
  { id: 'beanie', icon: '🧶', rarity: 'common' },
  { id: 'bunny', icon: '🐰', rarity: 'common' },
  { id: 'tophat', icon: '🎩', rarity: 'rare' },
  { id: 'ufo', icon: '🛸', rarity: 'legendary' },
];
export interface GiftItem {
  kind: 'hat' | 'outfit' | 'trail';
  id: string;
  name: string;
  icon: string;
  rarity: Rarity;
}
const OUTFIT_ICON: Partial<Record<OutfitId, string>> = { tracksuit: '🏃', pajamas: '☁️', hero: '🦸', clover: '🍀', diamond: '💎' };
export const GIFT_POOL: GiftItem[] = [
  ...GIFT_HATS.map((h) => ({ kind: 'hat' as const, id: h.id, name: HAT_NAMES[h.id], icon: h.icon, rarity: h.rarity })),
  ...OUTFITS.filter((o) => o.gift).map((o) => ({ kind: 'outfit' as const, id: o.id, name: o.name, icon: OUTFIT_ICON[o.id] ?? '👕', rarity: o.gift as Rarity })),
  ...TRAILS.map((t) => ({ kind: 'trail' as const, id: t.id, name: t.name, icon: t.icon, rarity: t.rarity })),
];

/** Skin colors: natural tones first (old saves keep their index), then the silly ones. */
export const SKINS = [
  '#ffdfc4', '#f1c27d', '#d39a6a', '#a86b45', '#6b4226', '#3f2618',
  '#ff8fc5', '#ff5c5c', '#ff9a3c', '#ffe14d', '#a3e635', '#34c46a',
  '#2dd4bf', '#5fc8ff', '#4f7cff', '#a066ff', '#d66bff', '#f4f6ff', '#9aa3b2', '#4a4560',
];
/** Hair colors (new ones are appended so old saves keep their index). The last four are for punks. */
export const HAIRS = ['#5a3a1e', '#1d1b2e', '#e8c15a', '#c2452d', '#9ca3af', '#5fc8ff', '#ff5fa8', '#8b5cf6', '#22c55e', '#f8fafc'];

export type HairStyleId =
  | 'classic' | 'buzz' | 'spiky' | 'mohawk' | 'punk' | 'quiff' | 'mullet' | 'afro' | 'curly'
  | 'long' | 'ponytail' | 'pigtails' | 'bob' | 'buns' | 'locs' | 'emo' | 'bald';
/** Hairstyles in the wardrobe: all free, for everyone. */
export const HAIR_STYLES: { id: HairStyleId; name: string }[] = [
  { id: 'classic', name: 'Classic' },
  { id: 'buzz', name: 'Buzz Cut' },
  { id: 'spiky', name: 'Spiky' },
  { id: 'mohawk', name: 'Mohawk' },
  { id: 'punk', name: 'Punk Spikes' },
  { id: 'quiff', name: 'Rockabilly' },
  { id: 'mullet', name: 'Mullet' },
  { id: 'afro', name: 'Afro' },
  { id: 'curly', name: 'Curly' },
  { id: 'long', name: 'Long' },
  { id: 'ponytail', name: 'Ponytail' },
  { id: 'pigtails', name: 'Pigtails' },
  { id: 'bob', name: 'Bob' },
  { id: 'buns', name: 'Space Buns' },
  { id: 'locs', name: 'Locs' },
  { id: 'emo', name: 'Emo Fringe' },
  { id: 'bald', name: 'Bald' },
];
/** Guy or gal: gals get eyelashes (hairstyles are open to everyone). */
export type BodyId = 'guy' | 'gal';

/** Which milestone unlocks each hat (for "Reach 250 m" hints in the wardrobe). */
export function hatUnlockDistance(hat: HatId): number {
  return MILESTONES.find((m) => m.hat === hat)?.distance ?? 0;
}
