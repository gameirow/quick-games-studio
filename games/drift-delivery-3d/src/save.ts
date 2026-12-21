/**
 * V3 Persistent Save State — Medals, Paint Liveries, 4 Physical Upgrades, Vehicles & Contracts.
 */

import { loadSave, writeSave } from '../../../shared/storage';
import {
  CONTRACT_TEMPLATES,
  MEDAL_ORDER,
  MEDAL_PROMOTION_BONUS,
  ORDERS,
  getNextDeliveryOrderId,
  isOrderUnlocked,
  type ContractTemplate,
  type MedalRank,
} from './config';

export interface ActiveContract {
  templateId: string;
  metric: ContractTemplate['metric'];
  tier: number;
  target: number;
  progress: number;
  rewardCoins: number;
  label: string;
}

export interface SaveData {
  coins: number;
  totalEarned: number;
  highestOrder: number;
  currentOrder: number;
  orderMedals: Record<number, MedalRank>;
  orderBestTime: Record<number, number>;
  bestScore: number;
  bestEndlessScore: number;
  selectedVehicle: string;
  unlockedVehicles: string[];
  selectedPaint: string;
  unlockedPaints: string[];
  upgrades: {
    engine: number;
    tires: number;
    straps: number;
    armor: number;
  };
  contracts: ActiveContract[];
  contractsDone: number;
  dailyStreak: number;
  lastDailyClaim: string;
  sfxMuted: boolean;
  musicMuted: boolean;
  runsCompleted: number;
  sawControlsIntro: boolean;
  sawWelcomeGuide: boolean;
  sawGradualTips: boolean;
  sawIntroShowcase: boolean;
  /** True once progressive Cup 1 -> Cup 2 campaign gating is active on this save. */
  campaignGated?: boolean;
}

const SAVE_KEY = 'qgs_drift_delivery_3d_v3';

interface DataModule {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
let cloud: DataModule | null = null;

/** Where progress is currently stored. */
export function saveBackend(): 'crazygames-data' | 'local' {
  return cloud ? 'crazygames-data' : 'local';
}

/**
 * Switch to CrazyGames' cloud Data module when active; migrates any older localStorage save once
 * and removes the local copy so it cannot leak across signed-in accounts.
 */
export function useCrazyGamesData(): boolean {
  let data: DataModule | undefined;
  try {
    data = (window as unknown as { CrazyGames?: { SDK?: { data?: DataModule } } }).CrazyGames?.SDK?.data;
  } catch {
    cloud = null;
    return false;
  }
  if (!data) {
    cloud = null;
    return false;
  }
  try {
    let local: string | null = null;
    try {
      local = window.localStorage.getItem(SAVE_KEY);
    } catch {
      /* no localStorage */
    }
    if (local !== null) {
      if (data.getItem(SAVE_KEY) === null) data.setItem(SAVE_KEY, local);
      try {
        window.localStorage.removeItem(SAVE_KEY);
      } catch {
        /* ignore */
      }
    }
    data.getItem(SAVE_KEY); // throws dataModuleDisabled when Progress Save is off
    cloud = data;
    return true;
  } catch {
    cloud = null;
    return false;
  }
}

function loadRawSave(): SaveData {
  if (!cloud) return loadSave<SaveData>(SAVE_KEY, DEFAULT_SAVE);
  try {
    const raw = cloud.getItem(SAVE_KEY);
    if (!raw) return DEFAULT_SAVE;
    return { ...DEFAULT_SAVE, ...(JSON.parse(raw) as Partial<SaveData>) };
  } catch {
    return DEFAULT_SAVE;
  }
}

function buildContract(tpl: ContractTemplate, tier: number): ActiveContract {
  const target = tpl.baseTarget + tpl.stepTarget * tier;
  return {
    templateId: tpl.id,
    metric: tpl.metric,
    tier,
    target,
    progress: 0,
    rewardCoins: Math.round(tpl.rewardCoins * (1 + tier * 0.35)),
    label: tpl.label(target),
  };
}

function initialContracts(): ActiveContract[] {
  return [
    buildContract(CONTRACT_TEMPLATES[0], 0),
    buildContract(CONTRACT_TEMPLATES[1], 0),
    buildContract(CONTRACT_TEMPLATES[3], 0),
  ];
}

export const DEFAULT_SAVE: SaveData = {
  coins: 60, // Head-start effect
  totalEarned: 60,
  highestOrder: 1, // Progressive Cup 1 -> Cup 2 campaign unlock ladder
  currentOrder: 1,
  orderMedals: {},
  orderBestTime: {},
  bestScore: 0,
  bestEndlessScore: 0,
  selectedVehicle: 'kei',
  unlockedVehicles: ['kei'],
  selectedPaint: 'sunset',
  unlockedPaints: ['sunset'],
  upgrades: { engine: 0, tires: 0, straps: 0, armor: 0 },
  contracts: initialContracts(),
  contractsDone: 0,
  dailyStreak: 0,
  lastDailyClaim: '',
  sfxMuted: false,
  musicMuted: false,
  runsCompleted: 0,
  sawControlsIntro: false,
  sawWelcomeGuide: false,
  sawGradualTips: false,
  sawIntroShowcase: false,
  campaignGated: true,
};

function earnedHighestOrderFromMedals(orderMedals: Record<number, MedalRank>): number {
  let highest = 1;
  for (const o of ORDERS) {
    if (o.isEndless) continue;
    const m = orderMedals[o.id];
    if (m && m !== 'none') {
      const next = getNextDeliveryOrderId(o.id) ?? o.id;
      if (next > highest) highest = next;
    }
  }
  return highest;
}

export function loadGameSave(): SaveData {
  const loaded = loadRawSave();
  const contracts =
    Array.isArray(loaded.contracts) && loaded.contracts.length === 3
      ? loaded.contracts
      : initialContracts();
  const orderMedals = loaded.orderMedals ?? {};
  const earnedHighest = earnedHighestOrderFromMedals(orderMedals);
  const highestOrder = loaded.campaignGated
    ? Math.max(1, Math.min(ORDERS.length, Math.max(earnedHighest, loaded.highestOrder ?? 1)))
    : earnedHighest;

  const rawOrder = loaded.currentOrder ?? 1;
  // Before the GP final, slots 6 and 99 could both mean Endless.
  const candidateId = rawOrder === 99 || (rawOrder === 6 && highestOrder < 6)
    ? highestOrder : rawOrder;
  const candidateOrder = ORDERS.find((o) => o.id === candidateId) ?? ORDERS[0];
  const normalizedOrder = isOrderUnlocked(candidateOrder, highestOrder) ? candidateOrder.id : 1;

  return {
    ...DEFAULT_SAVE,
    ...loaded,
    currentOrder: normalizedOrder,
    highestOrder,
    campaignGated: true,
    upgrades: { ...DEFAULT_SAVE.upgrades, ...(loaded.upgrades ?? {}) },
    unlockedVehicles:
      Array.isArray(loaded.unlockedVehicles) && loaded.unlockedVehicles.length > 0
        ? loaded.unlockedVehicles
        : ['kei'],
    unlockedPaints:
      Array.isArray(loaded.unlockedPaints) && loaded.unlockedPaints.length > 0
        ? loaded.unlockedPaints
        : ['sunset'],
    orderMedals,
    orderBestTime: loaded.orderBestTime ?? {},
    contracts,
  };
}

export function persistSave(save: SaveData): void {
  if (!cloud) {
    writeSave(SAVE_KEY, save);
    return;
  }
  try {
    cloud.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    /* transient SDK error: next persistSave retries */
  }
}

const MEDAL_LADDER: MedalRank[] = ['bronze', 'silver', 'gold', 'platinum'];

export function upgradeOrderMedal(
  save: SaveData,
  orderId: number,
  medal: MedalRank,
): { upgraded: boolean; prev: MedalRank; bonusCoins: number } {
  const prev = save.orderMedals[orderId] ?? 'none';
  if (MEDAL_ORDER[medal] > MEDAL_ORDER[prev]) {
    let bonusCoins = 0;
    for (const rank of MEDAL_LADDER) {
      if (MEDAL_ORDER[rank] > MEDAL_ORDER[prev] && MEDAL_ORDER[rank] <= MEDAL_ORDER[medal]) {
        bonusCoins += MEDAL_PROMOTION_BONUS[rank];
      }
    }
    save.orderMedals[orderId] = medal;
    return { upgraded: true, prev, bonusCoins };
  }
  return { upgraded: false, prev, bonusCoins: 0 };
}

export function getContractMultiplier(save: SaveData): number {
  return Math.min(2.5, 1 + save.contractsDone * 0.15);
}

export function bumpContracts(
  save: SaveData,
  deltas: Partial<Record<ContractTemplate['metric'], number>>,
): { label: string; rewardCoins: number }[] {
  const completed: { label: string; rewardCoins: number }[] = [];
  for (let i = 0; i < save.contracts.length; i++) {
    const c = save.contracts[i];
    const add = deltas[c.metric];
    if (!add || add <= 0) continue;
    c.progress += add;
    if (c.progress >= c.target) {
      completed.push({ label: c.label, rewardCoins: c.rewardCoins });
      save.coins += c.rewardCoins;
      save.totalEarned += c.rewardCoins;
      save.contractsDone += 1;

      const used = new Set(save.contracts.map((x, idx) => (idx === i ? '' : x.templateId)));
      const pool = CONTRACT_TEMPLATES.filter((t) => !used.has(t.id));
      const nextTpl = pool[save.contractsDone % pool.length] ?? CONTRACT_TEMPLATES[0];
      const nextTier = Math.floor(save.contractsDone / 3);
      save.contracts[i] = buildContract(nextTpl, nextTier);
    }
  }
  return completed;
}

// Keep replay data separate so it never bloats routine coin and settings saves.
export function readBestLap(id: number, best: number): Uint8Array | undefined {
  if (!best) return;
  try {
    const raw = (cloud ?? window.localStorage).getItem(SAVE_KEY + '_lap1_' + id);
    if (!raw) return;
    const { time, data } = JSON.parse(raw);
    if (time === best && typeof data === 'string' && data.length < 20000) {
      return Uint8Array.from(atob(data), c => c.charCodeAt(0));
    }
  } catch { /* A missing or unreadable replay never blocks racing. */ }
}

export function writeBestLap(id: number, time: number, bytes: Uint8Array): void {
  try {
    const data = btoa(String.fromCharCode(...bytes));
    (cloud ?? window.localStorage).setItem(SAVE_KEY + '_lap1_' + id, JSON.stringify({time,data}));
  } catch { /* Storage is optional. The best time still lives in the main save. */ }
}
