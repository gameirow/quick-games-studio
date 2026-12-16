import type { RankTier } from '../../../shared/leaderboard';
import { createInitialMissions, type ActiveMission } from './missions';

export interface CyberSkin {
  id: string;
  name: string;
  cost: number;
  head: string;
  bodyStart: string;
  bodyEnd: string;
  glow: string;
  petal: string;
  visor: string;
}

export const CYBER_SKINS: CyberSkin[] = [
  {
    id: 'emerald-circuit',
    name: 'Emerald Circuit',
    cost: 0,
    head: '#30ff9f',
    bodyStart: '#1ae68a',
    bodyEnd: '#0b7a6c',
    glow: 'rgba(48, 255, 159, 0.55)',
    petal: '#ff4fd8',
    visor: '#5bf7ff',
  },
  {
    id: 'sakura-pulse',
    name: 'Sakura Pulse',
    cost: 120,
    head: '#ff70c8',
    bodyStart: '#ff48b0',
    bodyEnd: '#7d1b7e',
    glow: 'rgba(255, 86, 186, 0.55)',
    petal: '#70f8ff',
    visor: '#fff59d',
  },
  {
    id: 'ultraviolet-orchid',
    name: 'UV Orchid',
    cost: 240,
    head: '#c270ff',
    bodyStart: '#9b4dff',
    bodyEnd: '#3b1c8c',
    glow: 'rgba(176, 92, 255, 0.58)',
    petal: '#30ff9f',
    visor: '#5bf7ff',
  },
  {
    id: 'solar-amber',
    name: 'Solar Pollen',
    cost: 380,
    head: '#ffd84d',
    bodyStart: '#ff9d2e',
    bodyEnd: '#8c3112',
    glow: 'rgba(255, 198, 60, 0.55)',
    petal: '#5bf7ff',
    visor: '#ffffff',
  },
  {
    id: 'arctic-moss',
    name: 'Arctic Cyan',
    cost: 560,
    head: '#5bf7ff',
    bodyStart: '#1ed4f0',
    bodyEnd: '#0d4d78',
    glow: 'rgba(91, 247, 255, 0.58)',
    petal: '#ff5eb5',
    visor: '#fff46b',
  },
  {
    id: 'prism-apex',
    name: 'Prism Apex',
    cost: 900,
    head: '#ffffff',
    bodyStart: '#5bf7ff',
    bodyEnd: '#ff4fd8',
    glow: 'rgba(255, 115, 232, 0.65)',
    petal: '#ffd84d',
    visor: '#30ff9f',
  },
];

export type BioUpgradeKey = 'comboWindow' | 'podLuck' | 'startShield' | 'sporeYield';

export interface BioUpgradeDef {
  key: BioUpgradeKey;
  name: string;
  desc: string;
  baseCost: number;
  costMult: number;
  maxLevel: number;
}

export const BIO_UPGRADES: BioUpgradeDef[] = [
  {
    key: 'comboWindow',
    name: 'Combo Decay',
    desc: 'Longer window to chain ×10 Overbloom combos',
    baseCost: 60,
    costMult: 1.65,
    maxLevel: 6,
  },
  {
    key: 'podLuck',
    name: 'Glitch Tuning',
    desc: 'Longer Glitch Pod buffs & faster Pod charge',
    baseCost: 80,
    costMult: 1.65,
    maxLevel: 6,
  },
  {
    key: 'startShield',
    name: 'Bio Barrier',
    desc: 'Absorb 1 fatal crash per run automatically',
    baseCost: 140,
    costMult: 2.1,
    maxLevel: 3,
  },
  {
    key: 'sporeYield',
    name: 'Spore Harvest',
    desc: 'Earn more Spores after every run',
    baseCost: 75,
    costMult: 1.65,
    maxLevel: 6,
  },
];

export function getBioUpgradeCost(def: BioUpgradeDef, level: number): number {
  return Math.round((def.baseCost * Math.pow(def.costMult, level)) / 5) * 5;
}

export const NEON_TIERS: RankTier[] = [
  { id: 'bronze', label: 'Sprout', color: '#45d490', minScore: 0 },
  { id: 'silver', label: 'Circuit', color: '#5bf7ff', minScore: 260 },
  { id: 'gold', label: 'Blossom', color: '#ffd84d', minScore: 620 },
  { id: 'emerald', label: 'Overgrowth', color: '#ff5eb5', minScore: 1100 },
  { id: 'diamond', label: 'Synth Apex', color: '#c270ff', minScore: 1750 },
  { id: 'crown', label: 'Biolord', color: '#ffffff', minScore: 2600 },
];

export type PodBuffId = 'phase' | 'chrono' | 'trimCash' | 'hyperBloom' | 'overbloom3x';

export interface PodBuffDef {
  id: PodBuffId;
  label: string;
  color: string;
  duration: number;
  tagline: string;
}

export const POD_BUFFS: Record<PodBuffId, PodBuffDef> = {
  phase: {
    id: 'phase',
    label: 'PHASE VINE',
    color: '#c270ff',
    duration: 7.5,
    tagline: 'Ghost through your own tail & laser-thorns!',
  },
  chrono: {
    id: 'chrono',
    label: 'CHRONO DEW',
    color: '#5bf7ff',
    duration: 7,
    tagline: 'Silky slow-mo precision + 2× points!',
  },
  trimCash: {
    id: 'trimCash',
    label: 'TRIM & HARVEST',
    color: '#30ff9f',
    duration: 2.8,
    tagline: 'Pruned tail into instant bonus points!',
  },
  hyperBloom: {
    id: 'hyperBloom',
    label: 'HYPER BLOOM',
    color: '#ff5eb5',
    duration: 4.5,
    tagline: '5 bonus neon berries sprouted!',
  },
  overbloom3x: {
    id: 'overbloom3x',
    label: '3× OVERBLOOM',
    color: '#ffd84d',
    duration: 7.5,
    tagline: 'Triple score on every lotus bite!',
  },
};

export interface NeonSave {
  spores: number;
  bestScore: number;
  bestCombo: number;
  totalRuns: number;
  podCharge: number; // 0..100
  selectedSkin: string;
  unlockedSkins: string[];
  upgrades: Record<BioUpgradeKey, number>;
  missions: ActiveMission[];
  missionsCompleted: number;
  dailyStreak: number;
  lastDailyClaim: string;
}

export function getMissionScoreMultiplier(missionsCompleted: number): number {
  return Math.min(2.5, 1 + Math.floor(missionsCompleted / 3) * 0.1);
}

export const DEFAULT_NEON_SAVE: NeonSave = {
  spores: 0,
  bestScore: 0,
  bestCombo: 0,
  totalRuns: 0,
  podCharge: 50,
  selectedSkin: 'emerald-circuit',
  unlockedSkins: ['emerald-circuit'],
  upgrades: {
    comboWindow: 0,
    podLuck: 0,
    startShield: 0,
    sporeYield: 0,
  },
  missions: createInitialMissions(0),
  missionsCompleted: 0,
  dailyStreak: 0,
  lastDailyClaim: '',
};

export const GRID_COLS = 24;
export const GRID_ROWS = 18;
