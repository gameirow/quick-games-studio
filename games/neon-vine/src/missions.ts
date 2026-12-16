/**
 * Subway Surfers / Jetpack Joyride style 3-Slot Live Contract Mission Engine.
 * - Always keeps 3 active micro-missions across runs.
 * - Completing missions grants instant currency + permanently upgrades Score Multiplier (+0.1x per level!).
 */

export type MissionMetric =
  | 'eatLotus'
  | 'overclockEat'
  | 'graze'
  | 'clutchSave'
  | 'maxCombo'
  | 'portalWarp'
  | 'eatPod'
  | 'eatGolden'
  | 'reachStage';

export interface ActiveMission {
  id: string;
  metric: MissionMetric;
  label: string;
  target: number;
  progress: number;
  reward: number;
}

interface MissionTemplate {
  metric: MissionMetric;
  baseTarget: number;
  stepTarget: number;
  baseReward: number;
  format: (t: number) => string;
}

const TEMPLATES: MissionTemplate[] = [
  { metric: 'eatLotus', baseTarget: 6, stepTarget: 4, baseReward: 35, format: (t) => `Harvest ${t} Neon Lotus` },
  { metric: 'overclockEat', baseTarget: 3, stepTarget: 2, baseReward: 45, format: (t) => `Eat ${t} Lotus in Overclock` },
  { metric: 'graze', baseTarget: 3, stepTarget: 3, baseReward: 50, format: (t) => `Score ${t} Near-Miss Grazes` },
  { metric: 'maxCombo', baseTarget: 4, stepTarget: 2, baseReward: 50, format: (t) => `Hit a ×${t} Combo Chain` },
  { metric: 'portalWarp', baseTarget: 2, stepTarget: 2, baseReward: 45, format: (t) => `Warp through ${t} Portals` },
  { metric: 'eatPod', baseTarget: 1, stepTarget: 1, baseReward: 45, format: (t) => `Crack ${t} Glitch Pod${t > 1 ? 's' : ''}` },
  { metric: 'clutchSave', baseTarget: 1, stepTarget: 1, baseReward: 55, format: (t) => `Pull off ${t} Clutch Save${t > 1 ? 's' : ''}` },
  { metric: 'eatGolden', baseTarget: 1, stepTarget: 1, baseReward: 60, format: (t) => `Harvest ${t} Golden Lotus` },
  { metric: 'reachStage', baseTarget: 2, stepTarget: 1, baseReward: 55, format: (t) => `Reach Greenhouse Stage ${Math.min(4, t)}` },
];

export function createInitialMissions(completedCount = 0): ActiveMission[] {
  const list: ActiveMission[] = [];
  const used = new Set<MissionMetric>();
  const picks: MissionMetric[] = ['eatLotus', 'maxCombo', 'graze'];
  for (const m of picks) {
    const tpl = TEMPLATES.find((t) => t.metric === m)!;
    used.add(m);
    list.push(instantiateTemplate(tpl, completedCount));
  }
  return list;
}

function instantiateTemplate(tpl: MissionTemplate, completedCount: number): ActiveMission {
  const tier = Math.floor(completedCount / 3);
  const rawTarget = tpl.baseTarget + tier * tpl.stepTarget;
  const target = tpl.metric === 'reachStage' ? Math.min(4, rawTarget) : tpl.metric === 'maxCombo' ? Math.min(10, rawTarget) : rawTarget;
  const reward = tpl.baseReward + tier * 15;
  return {
    id: `m_${tpl.metric}_${Date.now()}_${Math.floor(Math.random() * 9999)}`,
    metric: tpl.metric,
    label: tpl.format(target),
    target,
    progress: 0,
    reward,
  };
}

export function refillMissions(current: ActiveMission[], completedCount: number): ActiveMission[] {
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

export function advanceMissions(
  missions: ActiveMission[],
  metric: MissionMetric,
  value: number,
  mode: 'add' | 'set' = 'add',
): ActiveMission[] {
  const completed: ActiveMission[] = [];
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
