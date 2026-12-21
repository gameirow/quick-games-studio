/**
 * Drift Delivery Simulator 3D — V3 Master Configuration.
 * - Multi-zone progressive circuits (Alley -> Suspension Bridge -> Hillside Switchbacks -> Plaza)
 * - True 90° city turns, S-chicanes, 180° hairpins + Seamless Endless Tokyo Free-Drift Loop!
 * - Paint liveries, 4 physical 3D part upgrades (Turbo Exhausts, Drift Wing, Cargo Cage, Steel Bullbar)
 * - Strict Bronze / Silver / Gold / S-Platinum Medal grading + VIP Tip Spinner tiers!
 */

export type ZoneKind = 'alley' | 'bridge' | 'hillside' | 'plaza';
export type DistrictId = 'tokyo' | 'akihabara' | 'odaiba' | 'kyoto' | 'shibuya';
export type WeatherKind = 'sakura' | 'rain' | 'sunny' | 'leaves' | 'snow' | 'neon_night';
export type MedalRank = 'none' | 'bronze' | 'silver' | 'gold' | 'platinum';
export type CupId = 1 | 2;

export interface DistrictTheme {
  id: DistrictId;
  badge: string;
  weatherLabel: string;
  weather: WeatherKind;
  skyColor: number;
  skyCapColor: number;
  skyTint: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  roadTint: number;
  waterTint: number;
  sidewalkColor: number;
  nightGlow: boolean;
}

export const DISTRICT_THEMES: Record<DistrictId, DistrictTheme> = {
  tokyo: {
    id: 'tokyo',
    badge: 'TOKYO BAY · GOLDEN SUNSET',
    weatherLabel: 'Sakura Sunset',
    weather: 'sakura',
    skyColor: 0xee9c78,
    skyCapColor: 0xd98a7c,
    skyTint: 0xffffff,
    fogColor: 0xee9c78,
    fogNear: 150,
    fogFar: 360,
    sunColor: 0xffc278,
    sunIntensity: 1.48,
    hemiSky: 0xffe6c6,
    hemiGround: 0x6e5380,
    hemiIntensity: 1.24,
    rimColor: 0xff8ca2,
    rimIntensity: 0.62,
    roadTint: 0xffffff,
    waterTint: 0xffffff,
    sidewalkColor: 0xd8c8bd,
    nightGlow: false,
  },
  akihabara: {
    id: 'akihabara',
    badge: 'AKIHABARA · RAINY NEON DUSK',
    weatherLabel: 'Neon Rain',
    weather: 'rain',
    skyColor: 0x1e2040,
    skyCapColor: 0x14162e,
    skyTint: 0x5c68a8,
    fogColor: 0x22264a,
    fogNear: 105,
    fogFar: 280,
    sunColor: 0x7eb8ff,
    sunIntensity: 1.05,
    hemiSky: 0x89a6ff,
    hemiGround: 0x2f1e4a,
    hemiIntensity: 1.05,
    rimColor: 0xff4fd8,
    rimIntensity: 0.92,
    roadTint: 0x8ca0c8, // wet rain-slicked dusk asphalt!
    waterTint: 0x566da8,
    sidewalkColor: 0x7a7e9e,
    nightGlow: true,
  },
  odaiba: {
    id: 'odaiba',
    badge: 'ODAIBA WATERFRONT · SUNNY BAY',
    weatherLabel: 'Sunny Breeze',
    weather: 'sunny',
    skyColor: 0x72c8ff,
    skyCapColor: 0x4ba8f5,
    skyTint: 0xc2ecff,
    fogColor: 0x9cdbff,
    fogNear: 175,
    fogFar: 420,
    sunColor: 0xfff4d6,
    sunIntensity: 1.65,
    hemiSky: 0xdff5ff,
    hemiGround: 0x587d99,
    hemiIntensity: 1.35,
    rimColor: 0xffe08a,
    rimIntensity: 0.55,
    roadTint: 0xeaf0f6,
    waterTint: 0x7be0ff, // sparkling turquoise Tokyo Bay!
    sidewalkColor: 0xe6e8ec,
    nightGlow: false,
  },
  kyoto: {
    id: 'kyoto',
    badge: 'KYOTO BAMBOO PASS · MISTY AUTUMN',
    weatherLabel: 'Autumn Mist',
    weather: 'leaves',
    skyColor: 0xd49a68,
    skyCapColor: 0xb87e58,
    skyTint: 0xffe2be,
    fogColor: 0xdba574,
    fogNear: 88,
    fogFar: 255, // atmospheric golden mountain shrine mist!
    sunColor: 0xffb866,
    sunIntensity: 1.35,
    hemiSky: 0xffe2b8,
    hemiGround: 0x4f4338,
    hemiIntensity: 1.18,
    rimColor: 0xff7a45,
    rimIntensity: 0.65,
    roadTint: 0xf0e4d8,
    waterTint: 0xd4a678,
    sidewalkColor: 0xc8bca8,
    nightGlow: false,
  },
  shibuya: {
    id: 'shibuya',
    badge: 'SHIBUYA SCRAMBLE · MIDNIGHT NEON',
    weatherLabel: 'Midnight Neon',
    weather: 'neon_night',
    skyColor: 0x0f1229,
    skyCapColor: 0x090b1c,
    skyTint: 0x3b4280,
    fogColor: 0x131736,
    fogNear: 120,
    fogFar: 320,
    sunColor: 0x90d0ff,
    sunIntensity: 1.0,
    hemiSky: 0x6f8cff,
    hemiGround: 0x381c4f,
    hemiIntensity: 1.0,
    rimColor: 0x38f0ff,
    rimIntensity: 0.98,
    roadTint: 0x92a4c4,
    waterTint: 0x3c4d8a,
    sidewalkColor: 0x6f7494,
    nightGlow: true,
  },
};

// Keep shared facade sets while giving each return visit its own lighting and weather.
const courseThemes: Partial<Record<number, DistrictTheme>> = {
  6: { ...DISTRICT_THEMES.odaiba, badge: 'GRAND PRIX · RACE DAY', weatherLabel: 'Race Day', roadTint: 0xd1ced8 },
  7: { ...DISTRICT_THEMES.akihabara, badge: 'HARAJUKU · CANDY LIGHTS', weatherLabel: 'Pink Dusk',
    weather: 'sakura', skyColor: 0xd880bb, skyCapColor: 0xb66da8, skyTint: 0xffa6e8, fogColor: 0xd880bb, sunColor: 0xffc1ed, hemiSky: 0xffdafb, roadTint: 0xd9bfeb },
  8: { ...DISTRICT_THEMES.odaiba, badge: 'YOKOHAMA · CONTAINER PORT', weatherLabel: 'Harbor Dawn',
    sunColor: 0xffcf90, fogColor: 0xf3c599, roadTint: 0xffe5c9, sidewalkColor: 0x918f89, waterTint: 0x5495ab },
  9: { ...DISTRICT_THEMES.kyoto, badge: 'HAKONE · FOREST PASS', weatherLabel: 'Mountain Mist',
    skyColor: 0xb3dcd2, skyCapColor: 0x5caea9, weather: 'sunny', fogColor: 0xb3dcd2, fogNear: 50, fogFar: 170, sunColor: 0xfffada, hemiSky: 0xc4fcff,
    hemiGround: 0x385649, rimColor: 0xa3fff1, roadTint: 0xacbdbd, waterTint: 0x49bbaa, sidewalkColor: 0x718e82 },
  10: { ...DISTRICT_THEMES.shibuya, badge: 'GINZA · EXPRESSWAY', weatherLabel: 'Electric Blue',
    fogColor: 0x16336a, skyTint: 0x2756a1, roadTint: 0x81aede, rimColor: 0x00ffff },
  11: { ...DISTRICT_THEMES.tokyo, badge: 'KAMAKURA · OCEAN CLIFFS', weatherLabel: 'Coastal Sunset',
    weather: 'sunny', fogColor: 0xffab86, waterTint: 0x80b6e2, sunColor: 0xff9c5a },
  12: { ...DISTRICT_THEMES.kyoto, badge: 'MT. FUJI · WINTER SUMMIT', weatherLabel: 'Snowfall',
    skyColor: 0xc5e3ff, skyCapColor: 0x579ae7, weather: 'snow', fogColor: 0xc5e3ff, fogNear: 105, fogFar: 300, sunColor: 0xfff6ef, hemiSky: 0xe0f4ff,
    hemiGround: 0x7292c3, rimColor: 0xbadfff, roadTint: 0xc1dafa, waterTint: 0xb3deff, sidewalkColor: 0xe2f3ff },
};

export function courseTheme(order: OrderDef): DistrictTheme {
  return courseThemes[order.id] ?? DISTRICT_THEMES[order.district];
}

export interface ZoneSpan {
  from: number; // 0..1
  to: number; // 0..1
  kind: ZoneKind;
}

export interface PaintLivery {
  id: string;
  name: string;
  cost: number;
  swatch: string;
  bodyColor: number;
  accentColor: number;
  cabColor: number;
}

export interface VehicleDef {
  id: string;
  name: string;
  tagline: string;
  cost: number;
  bodyColor: number;
  accentColor: number;
  cabColor: number;
  style: 'kei' | 'scooter' | 'van' | 'pickup' | 'buggy' | 'icecream';
  modelUrl: string;
  cargoAnchorY: number;
  cargoAnchorZ: number;
  wingY: number;
  wingZ: number;
  /** True when the GLB already has a stock rear wing (upgrades mount front aero canards instead of a 2nd wing!) */
  hasBuiltInWing?: boolean;
  topSpeed: number;
  handling: number;
  stability: number;
  maxHp: number;
  tipBonus: number;
}

export interface CargoDef {
  id: string;
  name: string;
  icon: string;
  pieces: number;
  wobble: number;
  rewardMult: number;
  kind: 'ramen' | 'pizza' | 'cake' | 'ducks' | 'piano';
}

export interface OrderDef {
  id: number;
  cup: CupId;
  district: DistrictId;
  jpLabel: string;
  accent: string;
  name: string;
  subtitle: string;
  pacing: 'intro' | 'twist' | 'relief' | 'skill' | 'boss' | 'endless';
  cargoId: CargoDef['id'];
  parTime: number; // Gold/Platinum time target
  timeLimit: number;
  baseCash: number;
  roadHalfWidth: number;
  /** True for closed-loop racing circuits (all 12 approved all-curve circuits!) */
  closedLoop?: boolean;
  /** True ONLY for Map 06 Endless Grand Prix Loop (infinite laps + Cash Out) */
  isEndless?: boolean;
  /** Number of laps to win for closed-loop delivery stages (default 1) */
  lapsToWin?: number;
  /** Control points [x, z] for the street circuit */
  points: [number, number][];
  /** Scenery zone transitions along the circuit */
  zones: ZoneSpan[];
  /** Fraction of the circuit at the takeoff lip. Omit on tracks without a straight bridge runout. */
  bridgeJump?: number;
  boosts: number[];
  /** Collectible on-road Nitro Boost Canister progress fractions */
  nitroPickups: number[];
  smashDensity: number;
  trafficCount: number;
  pedestrianCount: number;
  isSmashRush?: boolean;
  /** Multiplier on top speed, boost and nitro for this map (default 1). Below 1 = gentler learning map. */
  speedScale?: number;
}

export interface UpgradeDef {
  id: 'engine' | 'tires' | 'straps' | 'armor';
  name: string;
  partLabel: string;
  icon: string;
  desc: string;
  maxLevel: number;
  baseCost: number;
  costScale: number;
}

export const PAINT_LIVERIES: PaintLivery[] = [
  { id: 'sunset', name: 'Sunset Coral', cost: 0, swatch: '#f46858', bodyColor: 0xf46050, accentColor: 0xfff4e8, cabColor: 0xfffaf3 },
  { id: 'taxi', name: 'Tokyo Taxi', cost: 220, swatch: '#ffe033', bodyColor: 0xffe438, accentColor: 0x169c53, cabColor: 0xfff07a },
  { id: 'matcha', name: 'Matcha Mint', cost: 480, swatch: '#3ec6b6', bodyColor: 0x3ed6c0, accentColor: 0x186e62, cabColor: 0x8ef0df },
  { id: 'sakura', name: 'Midnight Sakura', cost: 950, swatch: '#ff70a6', bodyColor: 0xff6ea8, accentColor: 0x312052, cabColor: 0xffa6c9 },
  { id: 'gold', name: 'Champion Gold', cost: 2800, swatch: '#d49b1a', bodyColor: 0xf5b726, accentColor: 0xff2f7a, cabColor: 0xffe478 },
];

export const VEHICLES: VehicleDef[] = [
  {
    id: 'kei',
    name: 'Stanced Drift Kei-Truck',
    tagline: 'Widebody Tokyo drift legend',
    cost: 0,
    bodyColor: 0xfff8f0,
    accentColor: 0xf46858,
    cabColor: 0xfffaf3,
    style: 'kei',
    modelUrl: './models/hero-kei-truck.glb',
    cargoAnchorY: 0.90,
    cargoAnchorZ: -0.84,
    wingY: 1.72,
    wingZ: -1.78,
    topSpeed: 30,
    handling: 1.0,
    stability: 1.0,
    maxHp: 100,
    tipBonus: 1.0,
  },
  {
    id: 'scooter',
    name: "Kaze '97 Ute",
    tagline: 'Razor-sharp alley drift pickup',
    cost: 1200,
    bodyColor: 0x6ba7d6,
    accentColor: 0xe64539,
    cabColor: 0x8cc0e8,
    style: 'scooter',
    modelUrl: './models/garage-hilux.glb',
    cargoAnchorY: 0.92,
    cargoAnchorZ: -1.05,
    wingY: 1.56,
    wingZ: -1.86,
    topSpeed: 32,
    handling: 1.15,
    stability: 0.96,
    maxHp: 90,
    tipBonus: 1.15,
  },
  {
    id: 'van',
    name: 'Tokyo Sushi Truck',
    tagline: 'Armored hull + bungee grip',
    cost: 2800,
    bodyColor: 0xf08c3a,
    accentColor: 0x62b846,
    cabColor: 0xfefaf2,
    style: 'van',
    modelUrl: './models/garage-sushi-truck.glb',
    cargoAnchorY: 2.20,
    cargoAnchorZ: -0.28,
    wingY: 2.34,
    wingZ: -1.72,
    topSpeed: 33,
    handling: 1.0,
    stability: 1.32,
    maxHp: 135,
    tipBonus: 1.25,
  },
  {
    id: 'pickup',
    name: 'Tofu Runner Coupe',
    tagline: 'Mountain-pass tofu slides',
    cost: 5500,
    bodyColor: 0xf5f5f5,
    accentColor: 0x22202b,
    cabColor: 0xffffff,
    style: 'pickup',
    modelUrl: './models/garage-ae86.glb',
    cargoAnchorY: 1.32,
    cargoAnchorZ: -0.26,
    wingY: 1.28,
    wingZ: -1.85,
    topSpeed: 35,
    handling: 1.2,
    stability: 1.14,
    maxHp: 115,
    tipBonus: 1.4,
  },
  {
    id: 'buggy',
    name: 'Raijin RS-4',
    tagline: 'Twin-turbo Bayside drift beast',
    cost: 10500,
    bodyColor: 0x2f6be0,
    accentColor: 0xffe14d,
    cabColor: 0x2f6be0,
    style: 'buggy',
    modelUrl: './models/garage-gtr.glb',
    cargoAnchorY: 1.38,
    cargoAnchorZ: -0.20,
    wingY: 1.42,
    wingZ: -1.88,
    hasBuiltInWing: true,
    topSpeed: 38,
    handling: 1.24,
    stability: 1.22,
    maxHp: 130,
    tipBonus: 1.65,
  },
  {
    id: 'icecream',
    name: 'Endurance GT Prototype',
    tagline: 'VIP platinum aero drift hypercar',
    cost: 18000,
    bodyColor: 0xf4f8fc,
    accentColor: 0x2692b8,
    cabColor: 0xffffff,
    style: 'icecream',
    modelUrl: './models/garage-endurance-gt.glb',
    cargoAnchorY: 1.20,
    cargoAnchorZ: -0.18,
    wingY: 1.38,
    wingZ: -1.96,
    hasBuiltInWing: true,
    topSpeed: 41,
    handling: 1.28,
    stability: 1.38,
    maxHp: 160,
    tipBonus: 2.0,
  },
];

export const CARGOS: Record<CargoDef['id'], CargoDef> = {
  ramen: { id: 'ramen', name: 'Hot Ramen Tower', icon: '🍜', pieces: 7, wobble: 1.05, rewardMult: 1.0, kind: 'ramen' },
  pizza: { id: 'pizza', name: '10-Box Pizza Stack', icon: '🍕', pieces: 10, wobble: 1.25, rewardMult: 1.25, kind: 'pizza' },
  cake: { id: 'cake', name: '5-Tier Wedding Cake', icon: '🎂', pieces: 5, wobble: 1.38, rewardMult: 1.5, kind: 'cake' },
  ducks: { id: 'ducks', name: 'Crates of Loose Ducks', icon: '🦆', pieces: 7, wobble: 0.78, rewardMult: 1.35, kind: 'ducks' },
  piano: { id: 'piano', name: 'VIP Grand Piano', icon: '🎹', pieces: 4, wobble: 1.45, rewardMult: 1.9, kind: 'piano' },
};

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'engine',
    name: 'Twin Turbo',
    partLabel: 'Twin Chrome Exhausts',
    icon: '🔥',
    desc: 'Higher speed, explosive drift snap & bigger Nitro punch',
    maxLevel: 8,
    baseCost: 90,
    costScale: 1.58,
  },
  {
    id: 'tires',
    name: 'Drift Aero',
    partLabel: 'Rear Drift Wing + Wide Tires',
    icon: '🛞',
    desc: 'Sharper 90° drift bite & faster Gold turbo charge',
    maxLevel: 8,
    baseCost: 90,
    costScale: 1.58,
  },
  {
    id: 'straps',
    name: 'Cargo Cage',
    partLabel: 'Steel Roof Straps',
    icon: '🧲',
    desc: 'Keeps chaotic boxes steadier & boosts VIP tips',
    maxLevel: 8,
    baseCost: 100,
    costScale: 1.60,
  },
  {
    id: 'armor',
    name: 'Steel Bullbar',
    partLabel: 'Front Bumper Guard',
    icon: '🛡️',
    desc: 'More Truck HP & less crash damage before catching fire',
    maxLevel: 6,
    baseCost: 115,
    costScale: 1.62,
  },
];

export function getUpgradeCost(def: UpgradeDef, currentLevel: number): number {
  return Math.round(def.baseCost * Math.pow(def.costScale, currentLevel));
}

export function getZoneAt(order: OrderDef, t: number): ZoneKind {
  for (const z of order.zones) {
    if (t >= z.from && t <= z.to) return z.kind;
  }
  return 'alley';
}

export const MEDAL_ORDER: Record<MedalRank, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
  platinum: 4,
};

/** One-time promotion coin bonus awarded for each medal tier reached per circuit. */
export const MEDAL_PROMOTION_BONUS: Record<MedalRank, number> = {
  none: 0,
  bronze: 25,
  silver: 50,
  gold: 90,
  platinum: 160,
};

export const ENDLESS_UNLOCK_ORDER = 3; // Unlocks after clearing Maps 01 & 02

export function isOrderUnlocked(order: OrderDef, highestOrder: number): boolean {
  if (order.isEndless) return highestOrder >= ENDLESS_UNLOCK_ORDER;
  return order.id <= highestOrder;
}

export function getUnlockRequirementLabel(order: OrderDef): string {
  if (order.isEndless) return 'Clear Map 02 to unlock';
  if (order.id === 7) return 'Beat Cup 1 Boss (Map 05)';
  if (order.id > 1) return `Clear Map ${String(order.id - 1).padStart(2, '0')} to unlock`;
  return '';
}

export function hasAffordableUpgradeOrVehicle(
  coins: number,
  unlockedVehicles: readonly string[],
  upgrades: Record<UpgradeDef['id'], number>,
): { any: boolean; vehicle: boolean; part: boolean } {
  const vehicle = VEHICLES.some((v) => !unlockedVehicles.includes(v.id) && coins >= v.cost);
  const part = UPGRADES.some((u) => upgrades[u.id] < u.maxLevel && coins >= getUpgradeCost(u, upgrades[u.id]));
  return { any: vehicle || part, vehicle, part };
}

export function computeMedal(params: {
  won: boolean;
  runTime: number;
  parTime: number;
  cargoRemaining: number;
  cargoTotal: number;
  score: number;
}): MedalRank {
  if (!params.won || params.cargoRemaining <= 0) return 'none';
  const ratio = params.cargoRemaining / Math.max(1, params.cargoTotal);
  if (params.runTime <= params.parTime && ratio >= 0.99 && params.score >= 1800) return 'platinum';
  if (params.runTime <= params.parTime + 7 && ratio >= 0.72) return 'gold';
  if (params.runTime <= params.parTime + 18 && ratio >= 0.42) return 'silver';
  return 'bronze';
}

/**
 * 12 Approved All-Curve Closed Drift Circuits (Cup 1: Maps 01–06 Tokyo Street, Cup 2: Maps 07–12 Japan GP)
 * Verified clearances: 50.7m – 74.6m minimum non-adjacent clearance, zero straights, zero self-intersections!
 */
export const ORDERS: OrderDef[] = [
  // ================= CUP 1 · TOKYO STREET (MAPS 01–06) =================
  {
    id: 1,
    cup: 1,
    district: 'tokyo',
    jpLabel: '東京湾 · TOKYO BAY',
    accent: '#f46858',
    name: 'Tokyo Bay Drift Circuit',
    subtitle: 'All-curve bay horseshoe · 12 drift corners & curved bay bridge',
    pacing: 'intro',
    cargoId: 'ramen',
    parTime: 78,
    timeLimit: 134,
    baseCash: 120,
    // First map is the learning map: ~18% slower, fewer boost pads and less traffic.
    speedScale: 0.82,
    roadHalfWidth: 9.4,
    closedLoop: true,
    lapsToWin: 1,
    points: [
      [1, 40], [0, -55], [45, -140], [135, -165], [195, -101], [180, -20],
      [250, 15], [315, -45], [335, -140], [415, -185], [475, -120], [445, -35],
      [495, 55], [435, 124], [369, 172], [378, 245], [295, 285], [205, 245],
      [135, 285], [50, 250], [-25, 194], [-54, 133], [-16, 92],
    ],
    zones: [
      { from: 0.0, to: 0.22, kind: 'alley' },
      { from: 0.22, to: 0.56, kind: 'hillside' },
      { from: 0.56, to: 0.80, kind: 'bridge' },
      { from: 0.80, to: 1.0, kind: 'plaza' },
    ],
    bridgeJump: 0.584,
    boosts: [0.24, 0.68],
    nitroPickups: [0.09, 0.21, 0.36, 0.52, 0.66, 0.82, 0.93],
    smashDensity: 1.2,
    trafficCount: 9,
    pedestrianCount: 36,
  },
  {
    id: 2,
    cup: 1,
    district: 'akihabara',
    jpLabel: '秋葉原 · AKIHABARA NEON',
    accent: '#a855f7',
    name: 'Akihabara Neon Grid',
    subtitle: 'Rainy neon dusk · 15 urban hairpins, zigzag stairs & S-bends',
    pacing: 'twist',
    cargoId: 'pizza',
    parTime: 78,
    timeLimit: 134,
    baseCash: 165,
    roadHalfWidth: 9.0,
    closedLoop: true,
    lapsToWin: 1,
    points: [
      [0, 35], [0, -55], [-60, -110], [-155, -115], [-205, -185], [-145, -245],
      [-60, -230], [-10, -295], [-35, -370], [-125, -385], [-195, -445], [-150, -520],
      [-60, -505], [20, -555], [111, -545], [174, -476], [141, -395], [204, -327],
      [194, -255], [131, -206], [154, -138], [224, -75], [185, -1], [119, 48],
      [138, 145], [50, 183], [-42, 140], [-31, 79],
    ],
    zones: [
      { from: 0.0, to: 0.40, kind: 'alley' },
      { from: 0.40, to: 0.54, kind: 'bridge' },
      { from: 0.54, to: 0.82, kind: 'alley' },
      { from: 0.82, to: 1.0, kind: 'plaza' },
    ],
    boosts: [0.06, 0.28, 0.48, 0.70, 0.90],
    nitroPickups: [0.10, 0.24, 0.39, 0.54, 0.69, 0.84, 0.94],
    smashDensity: 1.35,
    trafficCount: 16,
    pedestrianCount: 40,
  },
  {
    id: 3,
    cup: 1,
    district: 'odaiba',
    jpLabel: 'お台場 · ODAIBA WATERFRONT',
    accent: '#38bdf8',
    name: 'Odaiba Ferris Carousel',
    subtitle: 'Sunny smash rush · 210° Ferris carousel, coastal waves & pier 180°',
    pacing: 'relief',
    cargoId: 'ducks',
    parTime: 78,
    timeLimit: 132,
    baseCash: 220,
    roadHalfWidth: 9.2,
    closedLoop: true,
    lapsToWin: 1,
    points: [
      [4, 42], [-1, -55], [45, -145], [135, -175], [215, -125], [220, -35],
      [160, 20], [195, 95], [285, 85], [355, 25], [375, -65], [455, -95],
      [510, -25], [465, 60], [525, 140], [480, 226], [396, 244], [320, 201],
      [250, 257], [188, 283], [106, 236], [35, 290], [-65, 305], [-145, 245],
      [-170, 150], [-105, 105], [-35, 115],
    ],
    zones: [
      { from: 0.0, to: 0.26, kind: 'plaza' },
      { from: 0.26, to: 0.58, kind: 'hillside' },
      { from: 0.58, to: 0.82, kind: 'bridge' },
      { from: 0.82, to: 1.0, kind: 'plaza' },
    ],
    boosts: [0.06, 0.26, 0.50, 0.70, 0.88],
    nitroPickups: [0.08, 0.22, 0.36, 0.52, 0.66, 0.80, 0.93],
    smashDensity: 2.1,
    trafficCount: 15,
    pedestrianCount: 40,
    isSmashRush: true,
  },
  {
    id: 4,
    cup: 1,
    district: 'kyoto',
    jpLabel: '京都 · KYOTO TOUGE',
    accent: '#f59e0b',
    name: 'Kyoto Serpent Touge',
    subtitle: 'Misty autumn switchbacks · 6 mountain 180°s, bamboo groves & Torii tunnels',
    pacing: 'skill',
    cargoId: 'cake',
    parTime: 86,
    timeLimit: 144,
    baseCash: 290,
    roadHalfWidth: 9.0,
    closedLoop: true,
    lapsToWin: 1,
    points: [
      [4, 39], [0, -55], [75, -110], [160, -85], [175, 0], [120, 70],
      [155, 145], [240, 125], [283, 51], [242, -34], [303, -107], [270, -195],
      [345, -260], [420, -210], [412, -127], [469, -55], [425, 30], [480, 110],
      [435, 200], [345, 225], [285, 290], [208, 282], [135, 241], [64, 295],
      [-35, 305], [-125, 245], [-170, 155], [-110, 105], [-35, 115],
    ],
    zones: [
      { from: 0.0, to: 0.08, kind: 'alley' },
      { from: 0.08, to: 0.64, kind: 'hillside' },
      { from: 0.64, to: 0.78, kind: 'bridge' },
      { from: 0.78, to: 1.0, kind: 'plaza' },
    ],
    boosts: [0.06, 0.25, 0.46, 0.68, 0.88],
    nitroPickups: [0.09, 0.22, 0.36, 0.50, 0.64, 0.79, 0.92],
    smashDensity: 1.35,
    trafficCount: 18,
    pedestrianCount: 40,
  },
  {
    id: 5,
    cup: 1,
    district: 'shibuya',
    jpLabel: '渋谷 · SHIBUYA MIDNIGHT',
    accent: '#ec4899',
    name: 'Shibuya Midnight Labyrinth',
    subtitle: 'CUP 1 BOSS · 16-corner neon Scramble, twin skyways & Boss Pocket',
    pacing: 'boss',
    cargoId: 'piano',
    parTime: 88,
    timeLimit: 148,
    baseCash: 400,
    roadHalfWidth: 8.6,
    closedLoop: true,
    lapsToWin: 1,
    points: [
      [0, 36], [0, -55], [-65, -115], [-160, -115], [-210, -185], [-155, -250],
      [-70, -225], [-10, -295], [55, -365], [145, -335], [166, -244], [227, -202],
      [313, -234], [362, -160], [324, -76], [260, -20], [302, 65], [385, 110],
      [390, 205], [306, 249], [216, 213], [146, 283], [67, 270], [-15, 213],
      [-99, 273], [-185, 236], [-235, 140], [-170, 65], [-100, 104], [-35, 100],
    ],
    zones: [
      { from: 0.0, to: 0.24, kind: 'alley' },
      { from: 0.24, to: 0.38, kind: 'bridge' },
      { from: 0.38, to: 0.54, kind: 'alley' },
      { from: 0.54, to: 0.68, kind: 'bridge' },
      { from: 0.68, to: 1.0, kind: 'plaza' },
    ],
    boosts: [0.05, 0.24, 0.44, 0.64, 0.84],
    nitroPickups: [0.08, 0.20, 0.33, 0.47, 0.61, 0.76, 0.90],
    smashDensity: 1.5,
    trafficCount: 20,
    pedestrianCount: 44,
  },
  {
    id: 6,
    cup: 1,
    district: 'tokyo',
    jpLabel: '無限GP · ENDLESS GRAND PRIX',
    accent: '#22c55e',
    name: 'Endless Grand Prix Loop',
    subtitle: 'Infinite curving GP arena · chain laps, drifts & overtakes until cash-out!',
    pacing: 'endless',
    cargoId: 'ramen',
    parTime: 999,
    timeLimit: 9999,
    baseCash: 80,
    roadHalfWidth: 9.4,
    closedLoop: true,
    isEndless: true,
    points: [
      [0, 40], [0, -60], [35, -155], [120, -195], [195, -140], [195, -60],
      [265, -20], [335, -75], [405, -115], [470, -60], [450, 25], [373, 59],
      [335, 130], [405, 195], [425, 280], [335, 330], [245, 285], [185, 215],
      [185, 135], [110, 100], [50, 155], [40, 245], [-35, 305], [-130, 270],
      [-190, 195], [-210, 105], [-131, 66], [-61, 124], [-15, 105],
    ],
    zones: [
      { from: 0.0, to: 0.22, kind: 'alley' },
      { from: 0.22, to: 0.44, kind: 'hillside' },
      { from: 0.44, to: 0.64, kind: 'bridge' },
      { from: 0.64, to: 1.0, kind: 'plaza' },
    ],
    boosts: [0.06, 0.26, 0.50, 0.72, 0.90],
    nitroPickups: [0.08, 0.20, 0.34, 0.48, 0.62, 0.76, 0.88, 0.95],
    smashDensity: 1.55,
    trafficCount: 20,
    pedestrianCount: 42,
  },

  // ================= CUP 2 · JAPAN GP (MAPS 07–12) =================
  {
    id: 7,
    cup: 2,
    district: 'akihabara',
    jpLabel: '原宿 · HARAJUKU NEON',
    accent: '#c084fc',
    name: 'Harajuku Neon Loop',
    subtitle: 'Stepped 90° box-chicane circuit · 15 electric street corners',
    pacing: 'twist',
    cargoId: 'pizza',
    parTime: 72,
    timeLimit: 124,
    baseCash: 360,
    roadHalfWidth: 9.0,
    closedLoop: true,
    lapsToWin: 1,
    points: [
      [0, 35], [0, -55], [75, -100], [74, -179], [154, -226], [150, -310],
      [235, -350], [320, -305], [325, -215], [255, -155], [295, -70], [385, -55],
      [435, 20], [385, 105], [295, 105], [227, 154], [245, 240], [160, 283],
      [75, 245], [13, 184], [-72, 216], [-169, 172], [-152, 99], [-79, 103],
      [-25, 101],
    ],
    zones: [
      { from: 0.0, to: 0.42, kind: 'alley' },
      { from: 0.42, to: 0.58, kind: 'bridge' },
      { from: 0.58, to: 0.82, kind: 'alley' },
      { from: 0.82, to: 1.0, kind: 'plaza' },
    ],
    boosts: [0.06, 0.28, 0.48, 0.72, 0.90],
    nitroPickups: [0.10, 0.24, 0.39, 0.54, 0.69, 0.85, 0.94],
    smashDensity: 1.4,
    trafficCount: 17,
    pedestrianCount: 40,
  },
  {
    id: 8,
    cup: 2,
    district: 'odaiba',
    jpLabel: '横浜 · YOKOHAMA HARBOR',
    accent: '#06b6d4',
    name: 'Yokohama Triple-Pier',
    subtitle: '3 deep waterfront 180° pier fingers · wavy bay bridge & dock S-bends',
    pacing: 'relief',
    cargoId: 'ducks',
    parTime: 96,
    timeLimit: 158,
    baseCash: 450,
    roadHalfWidth: 9.2,
    closedLoop: true,
    lapsToWin: 1,
    points: [
      [0, 50], [0, -60], [45, -145], [125, -150], [165, -75], [170, 25],
      [230, 75], [305, 25], [310, -85], [315, -195], [375, -255], [450, -205],
      [455, -90], [460, 15], [525, 65], [595, 10], [598, -96], [540, -170],
      [585, -260], [510, -335], [415, -310], [345, -375], [255, -350], [175, -295],
      [90, -355], [0, -320], [-95, -265], [-135, -175], [-85, -95], [-135, -15],
      [-95, 75], [-35, 95],
    ],
    zones: [
      { from: 0.0, to: 0.42, kind: 'plaza' },
      { from: 0.42, to: 0.80, kind: 'bridge' },
      { from: 0.80, to: 1.0, kind: 'plaza' },
    ],
    bridgeJump: 0.792,
    boosts: [0.05, 0.22, 0.40, 0.60, 0.78, 0.92],
    nitroPickups: [0.08, 0.19, 0.32, 0.46, 0.60, 0.74, 0.86, 0.94],
    smashDensity: 2.0,
    trafficCount: 19,
    pedestrianCount: 42,
    isSmashRush: true,
  },
  {
    id: 9,
    cup: 2,
    district: 'kyoto',
    jpLabel: '箱根 · MT. HAKONE PASS',
    accent: '#36bd96',
    name: 'Mt. Hakone Dragon Loop',
    subtitle: 'Undulating wavy mountain touge · 4-wave crest, Dragon 180° & Canyon 180°',
    pacing: 'skill',
    cargoId: 'cake',
    parTime: 78,
    timeLimit: 132,
    baseCash: 540,
    roadHalfWidth: 8.8,
    closedLoop: true,
    lapsToWin: 1,
    points: [
      [0, 35], [0, -55], [-55, -120], [-23, -203], [-95, -265], [-171, -304],
      [-146, -392], [-55, -415], [28, -448], [120, -405], [187, -463], [260, -425],
      [285, -335], [208, -283], [141, -224], [195, -145], [286, -145], [345, -75],
      [305, -1], [229, 47], [240, 133], [181, 200], [95, 175], [35, 225],
      [-45, 205], [-75, 125], [-25, 75],
    ],
    zones: [
      { from: 0.0, to: 0.54, kind: 'hillside' },
      { from: 0.54, to: 0.72, kind: 'bridge' },
      { from: 0.72, to: 0.88, kind: 'hillside' },
      { from: 0.88, to: 1.0, kind: 'plaza' },
    ],
    boosts: [0.06, 0.28, 0.50, 0.70, 0.89],
    nitroPickups: [0.09, 0.22, 0.36, 0.50, 0.65, 0.80, 0.93],
    smashDensity: 1.4,
    trafficCount: 18,
    pedestrianCount: 38,
  },
  {
    id: 10,
    cup: 2,
    district: 'shibuya',
    jpLabel: '銀座 · GINZA WANGAN',
    accent: '#f43f5e',
    name: 'Ginza Wangan Cloverleaf',
    subtitle: 'Midnight expressway · 200° cloverleaf, toll 180° & wavy neon skyway',
    pacing: 'skill',
    cargoId: 'ramen',
    parTime: 90,
    timeLimit: 150,
    baseCash: 650,
    roadHalfWidth: 8.8,
    closedLoop: true,
    lapsToWin: 1,
    points: [
      [0, 45], [0, -65], [55, -160], [160, -185], [235, -125], [240, -35],
      [180, 25], [165, 105], [245, 145], [335, 115], [420, 165], [500, 110],
      [530, 15], [470, -70], [520, -160], [505, -260], [415, -310], [320, -270],
      [244, -335], [156, -349], [75, -298], [-6, -355], [-100, -335], [-160, -255],
      [-115, -170], [-165, -90], [-115, -10], [-155, 75], [-95, 130], [-30, 95],
    ],
    zones: [
      { from: 0.0, to: 0.24, kind: 'alley' },
      { from: 0.24, to: 0.42, kind: 'bridge' },
      { from: 0.42, to: 0.58, kind: 'alley' },
      { from: 0.58, to: 0.78, kind: 'bridge' },
      { from: 0.78, to: 1.0, kind: 'plaza' },
    ],
    boosts: [0.05, 0.24, 0.44, 0.64, 0.82, 0.93],
    nitroPickups: [0.08, 0.20, 0.34, 0.48, 0.62, 0.76, 0.89],
    smashDensity: 1.45,
    trafficCount: 21,
    pedestrianCount: 42,
  },
  {
    id: 11,
    cup: 2,
    district: 'tokyo',
    jpLabel: '鎌倉 · KAMAKURA CLIFFS',
    accent: '#f97316',
    name: 'Kamakura Sunset Cliffs',
    subtitle: 'Golden coastal cliff carver · 220° headland, bay bridge & Lighthouse 180°',
    pacing: 'skill',
    cargoId: 'cake',
    parTime: 90,
    timeLimit: 150,
    baseCash: 780,
    roadHalfWidth: 8.8,
    closedLoop: true,
    lapsToWin: 1,
    points: [
      [0, 45], [0, -60], [-55, -150], [-155, -180], [-230, -125], [-235, -30],
      [-170, 35], [-195, 115], [-290, 130], [-365, 70], [-350, -20], [-420, -95],
      [-390, -195], [-435, -285], [-360, -350], [-265, -330], [-190, -385], [-105, -345],
      [-30, -395], [59, -365], [125, -295], [207, -322], [266, -253], [221, -179],
      [152, -131], [175, -36], [144, 43], [165, 125], [90, 165], [30, 105],
    ],
    zones: [
      { from: 0.0, to: 0.30, kind: 'hillside' },
      { from: 0.30, to: 0.48, kind: 'bridge' },
      { from: 0.48, to: 0.84, kind: 'hillside' },
      { from: 0.84, to: 1.0, kind: 'plaza' },
    ],
    boosts: [0.06, 0.24, 0.42, 0.62, 0.80, 0.92],
    nitroPickups: [0.09, 0.21, 0.35, 0.49, 0.64, 0.78, 0.91],
    smashDensity: 1.45,
    trafficCount: 20,
    pedestrianCount: 38,
  },
  {
    id: 12,
    cup: 2,
    district: 'kyoto',
    jpLabel: '富士山 · MT. FUJI FINALE',
    accent: '#80ccff',
    name: 'Mt. Fuji Grand Championship',
    subtitle: 'FINAL BOSS · 18 zero-straight corners, 200° Fuji Bowl & triple boss hairpins!',
    pacing: 'boss',
    cargoId: 'piano',
    parTime: 98,
    timeLimit: 164,
    baseCash: 980,
    roadHalfWidth: 8.6,
    closedLoop: true,
    lapsToWin: 1,
    points: [
      [4, 45], [0, -60], [70, -125], [150, -115], [180, -40], [125, 30],
      [165, 110], [250, 85], [270, 0], [245, -95], [315, -165], [405, -175],
      [475, -115], [495, -20], [441, 61], [388, 125], [430, 210], [355, 281],
      [264, 269], [204, 195], [121, 231], [54, 300], [-23, 286], [-87, 229],
      [-166, 262], [-260, 230], [-265, 140], [-196, 72], [-233, -21], [-165, -79],
      [-105, -15], [-85, 95], [-20, 110],
    ],
    zones: [
      { from: 0.0, to: 0.08, kind: 'alley' },
      { from: 0.08, to: 0.34, kind: 'hillside' },
      { from: 0.34, to: 0.52, kind: 'bridge' },
      { from: 0.52, to: 0.76, kind: 'hillside' },
      { from: 0.76, to: 1.0, kind: 'plaza' },
    ],
    bridgeJump: 0.420,
    boosts: [0.05, 0.22, 0.40, 0.58, 0.76, 0.91],
    nitroPickups: [0.08, 0.19, 0.31, 0.44, 0.57, 0.70, 0.83, 0.94],
    smashDensity: 1.6,
    trafficCount: 22,
    pedestrianCount: 42,
  },
];

/** Endless Grand Prix Loop (Map 06) — alias kept for tutorial & legacy save compatibility */
export const ENDLESS_ORDER: OrderDef = ORDERS.find((o) => o.isEndless)!;

/** Returns the next non-endless delivery circuit ID, or null if on the final championship (12). */
export function getNextDeliveryOrderId(currentId: number): number | null {
  for (const o of ORDERS) {
    if (o.id > currentId && !o.isEndless) return o.id;
  }
  return null;
}

export interface ContractTemplate {
  id: string;
  metric: 'driftMeters' | 'smashes' | 'goldBoosts' | 'deliveries' | 'coins';
  label: (target: number) => string;
  baseTarget: number;
  stepTarget: number;
  rewardCoins: number;
}

export const CONTRACT_TEMPLATES: ContractTemplate[] = [
  { id: 'drift', metric: 'driftMeters', label: (t) => `Drift ${t}m total`, baseTarget: 550, stepTarget: 320, rewardCoins: 95 },
  { id: 'smash', metric: 'smashes', label: (t) => `Smash ${t} crates & cones`, baseTarget: 28, stepTarget: 18, rewardCoins: 85 },
  { id: 'gold', metric: 'goldBoosts', label: (t) => `Fire ${t} Orange/Gold Turbos`, baseTarget: 8, stepTarget: 6, rewardCoins: 110 },
  { id: 'deliver', metric: 'deliveries', label: (t) => `Complete ${t} deliveries`, baseTarget: 2, stepTarget: 2, rewardCoins: 125 },
  { id: 'coins', metric: 'coins', label: (t) => `Collect ${t} road coins`, baseTarget: 65, stepTarget: 45, rewardCoins: 90 },
];
