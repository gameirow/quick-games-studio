/** Rotating 3-slot Farm Chores: micro-goals every round + permanent pay multiplier. Pure: tested with Node. */
export type ChoreKind = 'right' | 'orders' | 'coins' | 'streak' | 'power' | 'clean' | 'giraffe';

export interface Chore {
  kind: ChoreKind;
  target: number;
  progress: number;
  reward: number;
  label: string;
}

export interface RoundStats {
  right: number;
  wrong: number;
  orders: number;
  coins: number;
  maxStreak: number;
  powers: number;
  giraffes: number;
}

interface Template {
  kind: ChoreKind;
  base: number;
  step: number;
  cap?: number;
  reward: number;
  mode: 'add' | 'best';
  label: (n: number) => string;
}

const TEMPLATES: readonly Template[] = [
  { kind: 'right', base: 10, step: 6, reward: 160, mode: 'add', label: (n) => `Yoink ${n} wanted animals` },
  { kind: 'orders', base: 3, step: 2, reward: 180, mode: 'add', label: (n) => `Fill ${n} orders` },
  { kind: 'coins', base: 10, step: 8, reward: 150, mode: 'add', label: (n) => `Grab ${n} coins` },
  { kind: 'streak', base: 4, step: 2, cap: 10, reward: 190, mode: 'best', label: (n) => `Hit a ${n}-animal streak` },
  { kind: 'power', base: 2, step: 1, reward: 170, mode: 'add', label: (n) => `Hit ${n} power-up${n > 1 ? 's' : ''}` },
  { kind: 'giraffe', base: 2, step: 2, reward: 185, mode: 'add', label: (n) => `Yoink ${n} giraffes` },
  { kind: 'clean', base: 1, step: 1, cap: 3, reward: 240, mode: 'add', label: (n) => `Finish ${n} clean round${n > 1 ? 's' : ''} (0 wrong)` },
];

const BY_KIND = new Map<ChoreKind, Template>(TEMPLATES.map((t) => [t.kind, t]));

/** Every 3 chores completed grants a permanent +5% pay bonus, up to +50%. */
export function choreMultiplier(done: number): number {
  return Math.min(1.5, 1 + Math.floor(Math.max(0, done) / 3) * 0.05);
}

function makeChore(tpl: Template, done: number): Chore {
  const tier = Math.floor(Math.max(0, done) / 3);
  const raw = tpl.base + tpl.step * tier;
  const target = tpl.cap ? Math.min(tpl.cap, raw) : raw;
  const reward = tpl.reward + tier * 50;
  return { kind: tpl.kind, target, progress: 0, reward, label: tpl.label(target) };
}

export function initialChores(done = 0): Chore[] {
  return (['right', 'orders', 'streak'] as ChoreKind[]).map((k) => makeChore(BY_KIND.get(k)!, done));
}

/** Validates saved chores and ensures exactly 3 unique slots exist. */
export function sanitizeChores(raw: unknown, done: number): Chore[] {
  const out: Chore[] = [];
  const used = new Set<ChoreKind>();
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue;
      const r = item as Record<string, unknown>;
      const kind = r.kind as ChoreKind;
      const tpl = BY_KIND.get(kind);
      if (!tpl || used.has(kind)) continue;
      const target = typeof r.target === 'number' && Number.isFinite(r.target) && r.target >= 1 ? Math.floor(r.target) : tpl.base;
      const progress = typeof r.progress === 'number' && Number.isFinite(r.progress) ? Math.max(0, Math.min(target - 1, Math.floor(r.progress))) : 0;
      const reward = typeof r.reward === 'number' && Number.isFinite(r.reward) && r.reward > 0 ? Math.floor(r.reward) : tpl.reward;
      used.add(kind);
      out.push({ kind, target, progress, reward, label: tpl.label(target) });
      if (out.length === 3) break;
    }
  }
  let pickIdx = Math.max(0, done);
  while (out.length < 3) {
    const pool = TEMPLATES.filter((t) => !used.has(t.kind));
    const next = pool[pickIdx++ % pool.length] ?? TEMPLATES[0];
    used.add(next.kind);
    out.push(makeChore(next, done));
  }
  return out;
}

function statFor(kind: ChoreKind, st: RoundStats): number {
  switch (kind) {
    case 'right': return st.right;
    case 'orders': return st.orders;
    case 'coins': return st.coins;
    case 'streak': return st.maxStreak;
    case 'power': return st.powers;
    case 'giraffe': return st.giraffes;
    case 'clean': return st.right >= 8 && st.wrong === 0 ? 1 : 0;
  }
}

/** Advances chores with one finished round, swaps completed slots for fresh ones, and returns earned prizes. */
export function advanceChores(
  chores: Chore[],
  doneBefore: number,
  stats: RoundStats,
): { completed: { label: string; reward: number }[]; rewardCoins: number; choresDone: number } {
  const completed: { label: string; reward: number }[] = [];
  let rewardCoins = 0;
  let done = Math.max(0, doneBefore);

  for (let i = 0; i < chores.length; i++) {
    const c = chores[i];
    const tpl = BY_KIND.get(c.kind);
    if (!tpl) continue;
    const val = statFor(c.kind, stats);
    if (val <= 0) continue;
    c.progress = tpl.mode === 'best' ? Math.max(c.progress, val) : c.progress + val;
    if (c.progress >= c.target) {
      completed.push({ label: c.label, reward: c.reward });
      rewardCoins += c.reward;
      done++;
      const used = new Set(chores.map((x, idx) => (idx === i ? null : x.kind)));
      const pool = TEMPLATES.filter((t) => !used.has(t.kind));
      const nextTpl = pool[done % pool.length] ?? TEMPLATES[0];
      chores[i] = makeChore(nextTpl, done);
    }
  }
  return { completed, rewardCoins, choresDone: done };
}
