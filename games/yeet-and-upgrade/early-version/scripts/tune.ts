/**
 * Headless balance check: `npm run tune`.
 * Simulates a reasonable player (40° full-power launch, rocket held from the start) at
 * several upgrade levels and simulates a greedy "buy cheapest upgrade" career to estimate
 * total runs / minutes to reach THE WEEKEND.
 */
import { UPGRADES, ZERO_LEVELS, computeStats, upgradeCost, MAX_LEVEL, MILESTONES, WEEKEND_DISTANCE, type Levels } from '../src/config.ts';
import { Run, computePayout } from '../src/sim.ts';

const DT = 1 / 120;

function simulate(levels: Levels, seed: number) {
  const run = new Run(computeStats(levels), seed);
  run.launch((40 * Math.PI) / 180, 1, 1);
  while (!run.done) run.step(DT, true);
  return { dist: run.maxX, height: run.maxY, time: run.time, pay: computePayout(run).total };
}

function avg(levels: Levels) {
  let d = 0, h = 0, t = 0, p = 0;
  const N = 12;
  for (let s = 1; s <= N; s++) {
    const r = simulate(levels, s * 7919);
    d += r.dist; h += r.height; t += r.time; p += r.pay;
  }
  return { dist: d / N, height: h / N, time: t / N, pay: p / N };
}

console.log('Uniform level  | dist m | height m | run s | payout');
for (let L = 0; L <= MAX_LEVEL; L++) {
  const lv: Levels = { power: L, fuel: L, wings: L, bounce: L, aero: L, payday: L };
  const r = avg(lv);
  console.log(`L${String(L).padStart(2)}           | ${r.dist.toFixed(0).padStart(6)} | ${r.height.toFixed(0).padStart(8)} | ${r.time.toFixed(1).padStart(5)} | ${r.pay.toFixed(0)}`);
}

// Greedy career: after every run, buy the cheapest affordable upgrades (min-level first).
const levels: Levels = { ...ZERO_LEVELS };
let cash = 0;
let best = 0;
let seconds = 0;
let runs = 0;
let msIndex = 0;
const log: string[] = [];
while (best < WEEKEND_DISTANCE && runs < 400) {
  const r = simulate(levels, 1000 + runs);
  runs++;
  seconds += r.time + 4; // aim + summary overhead
  cash += r.pay;
  best = Math.max(best, r.dist);
  while (msIndex < MILESTONES.length && best >= MILESTONES[msIndex].distance) {
    cash += MILESTONES[msIndex].bonus;
    log.push(`run ${runs} (${(seconds / 60).toFixed(1)} min): reached ${MILESTONES[msIndex].label}`);
    msIndex++;
  }
  for (;;) {
    const options = UPGRADES.filter((u) => levels[u.id] < MAX_LEVEL)
      .map((u) => ({ u, cost: upgradeCost(u, levels[u.id]) }))
      .sort((a, b) => a.cost - b.cost);
    if (!options.length || options[0].cost > cash) break;
    cash -= options[0].cost;
    levels[options[0].u.id]++;
  }
}
console.log('\nCareer (greedy cheapest-first):');
for (const l of log) console.log('  ' + l);
console.log(`  total: ${runs} runs, ${(seconds / 60).toFixed(1)} min, levels ${JSON.stringify(levels)}`);
