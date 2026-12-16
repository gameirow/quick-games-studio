/**
 * Subway Surfers / Jetpack Joyride style 3-Slot Live Contract Mission Engine for Chomp Crown.
 * - Always keeps 3 active micro-missions across runs.
 * - Completing missions grants instant Coins + permanently upgrades Score Multiplier (+0.1x per 3 contracts!).
 */

export type ChompMissionMetric =
  | 'eatCandy'
  | 'eatLoot'
  | 'cutoff'
  | 'graze'
  | 'eatEgg'
  | 'eatGolden'
  | 'maxCombo'
  | 'boostSec'
  | 'reachScore'
  | 'collectCoin'
  | 'triggerFever'
  | 'useDash'
  | 'bossKill';

export interface ActiveChompMission {
  id: string;
  metric: ChompMissionMetric;
  label: string;
  target: number;
  progress: number;
  reward: number;
}

interface MissionTemplate {
  metric: ChompMissionMetric;
  baseTarget: number;
  stepTarget: number;
  baseReward: number;
  format: (t: number) => string;
}

const TEMPLATES: MissionTemplate[] = [
  { metric: 'eatCandy', baseTarget: 18, stepTarget: 10, baseReward: 35, format: (t) => `Chomp ${t} Candies` },
  { metric: 'eatLoot', baseTarget: 8, stepTarget: 6, baseReward: 45, format: (t) => `Scoop ${t} Rival Loot Gems` },
  { metric: 'graze', baseTarget: 2, stepTarget: 2, baseReward: 50, format: (t) => `Score ${t} Close Shaves` },
  { metric: 'cutoff', baseTarget: 1, stepTarget: 1, baseReward: 60, format: (t) => `Cut Off ${t} Rival${t > 1 ? 's' : ''}` },
  { metric: 'eatEgg', baseTarget: 1, stepTarget: 1, baseReward: 45, format: (t) => `Crack ${t} Mystery Egg${t > 1 ? 's' : ''}` },
  { metric: 'eatGolden', baseTarget: 1, stepTarget: 1, baseReward: 65, format: (t) => `Chomp ${t} Golden Apple${t > 1 ? 's' : ''}` },
  { metric: 'maxCombo', baseTarget: 5, stepTarget: 2, baseReward: 50, format: (t) => `Hit a ×${t} Chomp Streak` },
  { metric: 'boostSec', baseTarget: 5, stepTarget: 4, baseReward: 40, format: (t) => `Turbo Boost for ${t}s` },
  { metric: 'reachScore', baseTarget: 350, stepTarget: 250, baseReward: 55, format: (t) => `Score ${t} in One Run` },
  { metric: 'collectCoin', baseTarget: 4, stepTarget: 4, baseReward: 50, format: (t) => `Grab ${t} Arena Gold Coins` },
  { metric: 'triggerFever', baseTarget: 1, stepTarget: 1, baseReward: 65, format: (t) => `Trigger Hyper Fever ${t}×` },
  { metric: 'useDash', baseTarget: 3, stepTarget: 2, baseReward: 45, format: (t) => `Use Chomp Dash ${t}×` },
  { metric: 'bossKill', baseTarget: 1, stepTarget: 1, baseReward: 95, format: (t) => `KO ${t} Bounty Boss${t > 1 ? 'es' : ''}` },
];

export function createInitialChompMissions(completedCount = 0): ActiveChompMission[] {
  const list: ActiveChompMission[] = [];
  const picks: ChompMissionMetric[] = ['eatCandy', 'graze', 'cutoff'];
  for (const m of picks) {
    const tpl = TEMPLATES.find((t) => t.metric === m)!;
    list.push(instantiateTemplate(tpl, completedCount));
  }
  return list;
}

function instantiateTemplate(tpl: MissionTemplate, completedCount: number): ActiveChompMission {
  const tier = Math.floor(completedCount / 3);
  const rawTarget = tpl.baseTarget + tier * tpl.stepTarget;
  const target =
    tpl.metric === 'maxCombo'
      ? Math.min(13, rawTarget)
      : tpl.metric === 'reachScore'
        ? Math.min(2400, rawTarget)
        : rawTarget;
  const reward = tpl.baseReward + tier * 15;
  return {
    id: `cm_${tpl.metric}_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    metric: tpl.metric,
    label: tpl.format(target),
    target,
    progress: 0,
    reward,
  };
}

export function refillChompMissions(
  current: ActiveChompMission[],
  completedCount: number,
): ActiveChompMission[] {
  const out = [...current];
  const used = new Set(out.map((m) => m.metric));
  while (out.length < 3) {
    const pool = TEMPLATES.filter((t) => !used.has(t.metric));
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? TEMPLATES[0];
    used.add(chosen.metric);
    out.push(instantiateTemplate(chosen, completedCount));
  }
  return out;
}

export function advanceChompMissions(
  missions: ActiveChompMission[],
  metric: ChompMissionMetric,
  value: number,
  mode: 'add' | 'set' = 'add',
): ActiveChompMission[] {
  const completed: ActiveChompMission[] = [];
  for (const m of missions) {
    if (m.metric !== metric) continue;
    const next = mode === 'set' ? Math.max(m.progress, value) : m.progress + value;
    m.progress = Math.min(m.target, next);
    if (m.progress >= m.target) {
      completed.push(m);
    }
  }
  return completed;
}
