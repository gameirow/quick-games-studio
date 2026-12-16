import type { RankTier } from '../../../shared/leaderboard';
import { createInitialChompMissions, type ActiveChompMission } from './missions';

export type SkinStyle =
  | 'classic'
  | 'gummy'
  | 'tiger'
  | 'cyber'
  | 'lava'
  | 'rainbow'
  | 'frost'
  | 'galaxy'
  | 'mecha'
  | 'dragon';

export interface ToySkin {
  id: string;
  name: string;
  tagline: string;
  cost: number;
  bodyA: string;
  bodyB: string;
  outline: string;
  belly: string;
  cheek: string;
  accent: string;
  style: SkinStyle;
  unlockNote?: string;
}

export const TOY_SKINS: ToySkin[] = [
  {
    id: 'emerald-king',
    name: 'Emerald King',
    tagline: 'Glossy arcade classic',
    cost: 0,
    bodyA: '#22d97b',
    bodyB: '#12b862',
    outline: '#0b5130',
    belly: '#b9ffcf',
    cheek: '#ff7fa3',
    accent: '#ffd83d',
    style: 'classic',
  },
  {
    id: 'gummy-berry',
    name: 'Gummy Berry',
    tagline: 'Sugar-coated jelly bounce',
    cost: 100,
    bodyA: '#ff5c93',
    bodyB: '#e83878',
    outline: '#6b1236',
    belly: '#ffd4e6',
    cheek: '#ffe169',
    accent: '#ffffff',
    style: 'gummy',
  },
  {
    id: 'mango-tiger',
    name: 'Mango Tiger',
    tagline: 'Fierce striped ambush cat',
    cost: 180,
    bodyA: '#ff9f2e',
    bodyB: '#ff6f1f',
    outline: '#5e2104',
    belly: '#fff0b3',
    cheek: '#ff4d6d',
    accent: '#3d1504',
    style: 'tiger',
  },
  {
    id: 'cyber-neon',
    name: 'Cyber Viper',
    tagline: 'Circuit plates & cyan visor',
    cost: 260,
    bodyA: '#1d2d44',
    bodyB: '#121e30',
    outline: '#08101c',
    belly: '#38e8ff',
    cheek: '#ff4fd8',
    accent: '#38f2ff',
    style: 'cyber',
  },
  {
    id: 'lava-magma',
    name: 'Magma Core',
    tagline: 'Volcanic crust, molten glow',
    cost: 360,
    bodyA: '#3b2424',
    bodyB: '#261515',
    outline: '#1a0a0a',
    belly: '#ff9b26',
    cheek: '#ffe14d',
    accent: '#ff4d1a',
    style: 'lava',
  },
  {
    id: 'rainbow-pop',
    name: 'Prism Candy',
    tagline: 'Live shifting rainbow beads',
    cost: 480,
    bodyA: '#ff5ea8',
    bodyB: '#38c7ff',
    outline: '#2b1b54',
    belly: '#fff5b8',
    cheek: '#ffffff',
    accent: '#ffd83d',
    style: 'rainbow',
  },
  {
    id: 'frost-yeti',
    name: 'Frost Fang',
    tagline: 'Glacial spikes & ice aura',
    cost: 600,
    bodyA: '#5ce1ff',
    bodyB: '#25a6f0',
    outline: '#0d4070',
    belly: '#e5fbff',
    cheek: '#ff8fb8',
    accent: '#d8f9ff',
    style: 'frost',
  },
  {
    id: 'galaxy-pop',
    name: 'Cosmic Nebula',
    tagline: 'Twinkling starfield scales',
    cost: 750,
    bodyA: '#6c2cf5',
    bodyB: '#3b159c',
    outline: '#1d0a4d',
    belly: '#e6d4ff',
    cheek: '#57f2ff',
    accent: '#ffe96b',
    style: 'galaxy',
  },
  {
    id: 'mecha-gold',
    name: 'Mecha Gold',
    tagline: 'Riveted armor & ruby sensors',
    cost: 950,
    bodyA: '#ffd84a',
    bodyB: '#e09319',
    outline: '#573303',
    belly: '#fff7c2',
    cheek: '#ff3b5c',
    accent: '#ff3b5c',
    style: 'mecha',
  },
  {
    id: 'dragon-emperor',
    name: 'Dragon Emperor',
    tagline: 'Dorsal fins & imperial scales',
    cost: 1200,
    bodyA: '#e82e4a',
    bodyB: '#b51736',
    outline: '#4a0715',
    belly: '#ffd84a',
    cheek: '#ff9f1c',
    accent: '#ffd83d',
    style: 'dragon',
    unlockNote: 'Or reach Crown Lv.10!',
  },
];

export type HatId =
  | 'none'
  | 'crown'
  | 'shades'
  | 'viking'
  | 'propeller'
  | 'ninja'
  | 'chef'
  | 'wizard'
  | 'halo'
  | 'demon'
  | 'party';

export interface HatDef {
  id: HatId;
  name: string;
  desc: string;
  cost: number;
  swatch: string;
}

export const HAT_ACCESSORIES: HatDef[] = [
  { id: 'none', name: 'Bare Head', desc: 'Clean & streamlined', cost: 0, swatch: '#9ec9b7' },
  { id: 'crown', name: 'Royal Crown', desc: 'Jeweled miniature king crown', cost: 80, swatch: '#ffd83d' },
  { id: 'shades', name: 'Turbo Shades', desc: 'Deal-with-it glossy sunglasses', cost: 95, swatch: '#1c2836' },
  { id: 'party', name: 'Party Cone', desc: 'Festive striped hat + pom-pom', cost: 120, swatch: '#ff5c93' },
  { id: 'viking', name: 'Viking Horns', desc: 'Battle-ready horned helm', cost: 160, swatch: '#d6cbb8' },
  { id: 'propeller', name: 'Propeller Cap', desc: 'Actually spins as you slither!', cost: 200, swatch: '#38c7ff' },
  { id: 'ninja', name: 'Ninja Band', desc: 'Flowing crimson battle ribbons', cost: 240, swatch: '#e62e4d' },
  { id: 'chef', name: 'Chef Toque', desc: 'Cooking up rival cut-offs', cost: 280, swatch: '#ffffff' },
  { id: 'wizard', name: 'Star Wizard', desc: 'Enchanted starry mage hat', cost: 360, swatch: '#8b3dff' },
  { id: 'halo', name: 'Golden Halo', desc: 'Floating angelic energy ring', cost: 440, swatch: '#fff07c' },
  { id: 'demon', name: 'Inferno Horns', desc: 'Fiery curved boss horns', cost: 520, swatch: '#ff3b4e' },
];

export type TrailId = 'stars' | 'rainbow' | 'fire' | 'frost' | 'bubbles' | 'electric';

export interface TrailDef {
  id: TrailId;
  name: string;
  desc: string;
  cost: number;
  colorA: string;
  colorB: string;
}

export const TRAIL_EFFECTS: TrailDef[] = [
  { id: 'stars', name: 'Star Sparkle', desc: 'Classic golden arcade stars', cost: 0, colorA: '#fff275', colorB: '#ffb703' },
  { id: 'rainbow', name: 'Prism Stream', desc: 'Vibrant rainbow prism trail', cost: 150, colorA: '#ff5c93', colorB: '#38c7ff' },
  { id: 'fire', name: 'Blaze Embers', desc: 'Roaring orange-red fire sparks', cost: 240, colorA: '#ff942e', colorB: '#ff2e4c' },
  { id: 'frost', name: 'Cryo Crystals', desc: 'Shimmering cyan ice diamonds', cost: 320, colorA: '#8cf4ff', colorB: '#25a6f0' },
  { id: 'bubbles', name: 'Pop Bubbles', desc: 'Glossy floating soap bubbles', cost: 400, colorA: '#c4f5ff', colorB: '#ff9ee0' },
  { id: 'electric', name: 'Volt Arcs', desc: 'Crackling neon lightning bolts', cost: 520, colorA: '#38f2ff', colorB: '#b47bff' },
];

export type UpgradeKey = 'startMass' | 'magnet' | 'boostEco' | 'eggLuck' | 'dashCooldown';

export interface UpgradeDef {
  key: UpgradeKey;
  name: string;
  desc: string;
  baseCost: number;
  costMult: number;
  maxLevel: number;
}

export const UPGRADES: UpgradeDef[] = [
  {
    key: 'startMass',
    name: 'Chunky Start',
    desc: 'Start each run bigger & climb ranks faster',
    baseCost: 55,
    costMult: 1.6,
    maxLevel: 6,
  },
  {
    key: 'magnet',
    name: 'Candy Magnet',
    desc: 'Wider pull range for candy, coins & loot',
    baseCost: 70,
    costMult: 1.6,
    maxLevel: 6,
  },
  {
    key: 'boostEco',
    name: 'Turbo Sip',
    desc: 'Burn less length while boosting',
    baseCost: 85,
    costMult: 1.65,
    maxLevel: 6,
  },
  {
    key: 'dashCooldown',
    name: 'Dash Charger',
    desc: 'Faster Chomp Dash cooldown & bigger pulse',
    baseCost: 90,
    costMult: 1.65,
    maxLevel: 6,
  },
  {
    key: 'eggLuck',
    name: 'Mystery Luck',
    desc: 'Longer Fever/buffs & richer chests',
    baseCost: 100,
    costMult: 1.65,
    maxLevel: 6,
  },
];

export function getUpgradeCost(def: UpgradeDef, level: number): number {
  return Math.round((def.baseCost * Math.pow(def.costMult, level)) / 5) * 5;
}

export interface TrophyMilestone {
  level: number;
  xpRequired: number;
  label: string;
  rewardType: 'coins' | 'spin' | 'hat' | 'skin' | 'trail';
  rewardValue: number | string;
}

export const TROPHY_ROAD: TrophyMilestone[] = [
  { level: 2, xpRequired: 120, label: '+75 Coins', rewardType: 'coins', rewardValue: 75 },
  { level: 3, xpRequired: 300, label: 'Free Lucky Spin', rewardType: 'spin', rewardValue: 1 },
  { level: 4, xpRequired: 560, label: 'Party Cone Hat', rewardType: 'hat', rewardValue: 'party' },
  { level: 5, xpRequired: 900, label: '+150 Coins', rewardType: 'coins', rewardValue: 150 },
  { level: 6, xpRequired: 1350, label: 'Prism Stream Trail', rewardType: 'trail', rewardValue: 'rainbow' },
  { level: 7, xpRequired: 1900, label: '2 Lucky Spins', rewardType: 'spin', rewardValue: 2 },
  { level: 8, xpRequired: 2600, label: 'Golden Halo Hat', rewardType: 'hat', rewardValue: 'halo' },
  { level: 9, xpRequired: 3450, label: '+300 Coins', rewardType: 'coins', rewardValue: 300 },
  { level: 10, xpRequired: 4500, label: 'Dragon Emperor Skin!', rewardType: 'skin', rewardValue: 'dragon-emperor' },
];

export function getCrownLevel(xp: number): { level: number; nextXp: number; prevXp: number; progress: number } {
  let level = 1;
  let prevXp = 0;
  for (const m of TROPHY_ROAD) {
    if (xp >= m.xpRequired) {
      level = m.level;
      prevXp = m.xpRequired;
    } else {
      const span = Math.max(1, m.xpRequired - prevXp);
      return {
        level,
        nextXp: m.xpRequired,
        prevXp,
        progress: Math.max(0, Math.min(1, (xp - prevXp) / span)),
      };
    }
  }
  return { level, nextXp: prevXp, prevXp, progress: 1 };
}

export interface WheelSlice {
  label: string;
  color: string;
  type: 'coins' | 'xp' | 'chest' | 'cosmetic';
  amount: number;
}

export const WHEEL_SLICES: WheelSlice[] = [
  { label: '+60c', color: '#22d97b', type: 'coins', amount: 60 },
  { label: '+120 XP', color: '#38c7ff', type: 'xp', amount: 120 },
  { label: '+100c', color: '#ffb703', type: 'coins', amount: 100 },
  { label: 'LOOT!', color: '#c66bff', type: 'cosmetic', amount: 150 },
  { label: '+80c', color: '#ff5c93', type: 'coins', amount: 80 },
  { label: '+60% CH', color: '#ff942e', type: 'chest', amount: 60 },
  { label: '+160c', color: '#2ec4b6', type: 'coins', amount: 160 },
  { label: '350c ★', color: '#ffd83d', type: 'coins', amount: 350 },
];

export const RANK_TIERS: RankTier[] = [
  { id: 'bronze', label: 'Bronze', color: '#d98a4e', minScore: 0 },
  { id: 'silver', label: 'Silver', color: '#9bb4c9', minScore: 260 },
  { id: 'gold', label: 'Gold', color: '#ffca2c', minScore: 650 },
  { id: 'emerald', label: 'Emerald', color: '#27d980', minScore: 1200 },
  { id: 'diamond', label: 'Diamond', color: '#45d4ff', minScore: 1900 },
  { id: 'crown', label: 'Crown King', color: '#ff5eb5', minScore: 2800 },
];

export type MutatorId = 'magnet' | 'ghost' | 'freeBoost' | 'frenzy3x' | 'candyRain';

export interface MutatorDef {
  id: MutatorId;
  label: string;
  color: string;
  duration: number;
  tagline: string;
}

export const MUTATORS: Record<MutatorId, MutatorDef> = {
  magnet: {
    id: 'magnet',
    label: 'MEGA MAGNET',
    color: '#38c7ff',
    duration: 8.5,
    tagline: 'Vacuum every candy & coin nearby!',
  },
  ghost: {
    id: 'ghost',
    label: 'GHOST PHASE',
    color: '#b47bff',
    duration: 6.5,
    tagline: 'Phase safely through rival snakes!',
  },
  freeBoost: {
    id: 'freeBoost',
    label: 'FREE TURBO',
    color: '#ff942e',
    duration: 8,
    tagline: 'Unlimited boost with zero mass loss!',
  },
  frenzy3x: {
    id: 'frenzy3x',
    label: '3× CHOMP FEVER',
    color: '#ffd633',
    duration: 7.5,
    tagline: 'Triple points on every bite!',
  },
  candyRain: {
    id: 'candyRain',
    label: 'CANDY SHOWER',
    color: '#ff5c93',
    duration: 4.5,
    tagline: 'Jackpot candy & coin burst around you!',
  },
};

export interface ChompSave {
  coins: number;
  xp: number;
  bestScore: number;
  totalRuns: number;
  totalCutoffs: number;
  totalBossKills: number;
  totalFeverTriggers: number;
  chestCharge: number; // 0..100
  freeSpins: number;
  selectedSkin: string;
  unlockedSkins: string[];
  selectedHat: HatId;
  unlockedHats: HatId[];
  selectedTrail: TrailId;
  unlockedTrails: TrailId[];
  upgrades: Record<UpgradeKey, number>;
  missions: ActiveChompMission[];
  missionsCompleted: number;
  claimedMilestones: number[];
  dailyStreak: number;
  lastDailyClaim: string;
}

export function getMissionScoreMultiplier(missionsCompleted: number): number {
  return Math.min(2.5, 1 + Math.floor(missionsCompleted / 3) * 0.1);
}

export const DEFAULT_SAVE: ChompSave = {
  coins: 0,
  xp: 0,
  bestScore: 0,
  totalRuns: 0,
  totalCutoffs: 0,
  totalBossKills: 0,
  totalFeverTriggers: 0,
  chestCharge: 55,
  freeSpins: 1, // Welcome Spin right on session 1 for instant VAV dopamine!
  selectedSkin: 'emerald-king',
  unlockedSkins: ['emerald-king'],
  selectedHat: 'none',
  unlockedHats: ['none'],
  selectedTrail: 'stars',
  unlockedTrails: ['stars'],
  upgrades: {
    startMass: 0,
    magnet: 0,
    boostEco: 0,
    eggLuck: 0,
    dashCooldown: 0,
  },
  missions: createInitialChompMissions(0),
  missionsCompleted: 0,
  claimedMilestones: [],
  dailyStreak: 0,
  lastDailyClaim: '',
};

export const ARENA_RADIUS = 1650;
export const BASE_SPEED = 215;
export const BOOST_SPEED = 375;
export const MAX_RIVALS = 12;

export const CANDY_COLORS = [
  '#ff5978',
  '#ffb703',
  '#38c7ff',
  '#2ce082',
  '#b46bff',
  '#ff7b29',
];

export const RIVAL_NAMES = [
  'MochiFang', 'TurboGummy', 'WiggleBoss', 'BobaKing', 'ChonkWorm',
  'ZestyNoodle', 'SirSlither', 'JellyBean', 'CobraPop', 'MangoCoil',
  'NoriDash', 'PixelUdon', 'SnappyKoi', 'YuzuTail', 'DoodleBoa',
  'KoiNinja', 'SizzleFang', 'BobaViper', 'FrostBite', 'PestoKing',
];
