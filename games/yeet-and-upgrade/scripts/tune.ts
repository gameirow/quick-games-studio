/**
 * Headless balance check: `npm run tune`.
 * A reasonable bot (40° launch, rocket held until dry, Coffee Burst at the top of the arc, Golden
 * Parachute on the way down) flies at several upgrade levels, then plays greedy "buy the cheapest
 * upgrade" careers through every promotion lap and reports minutes and runs per lap.
 * Env: PERK_PICK=0|1|9 (perk path, 9 = none), SKILL=1 (perfect launches and bounces), RANK=n (table only),
 * RIDE=<ride id> and LAUNCHER=<launcher id> (fly with that gear the whole time; default chair + slingshot).
 */
import {
  ZONES,
  PERKS,
  RANKS,
  type PerkId,
  UPGRADES,
  UPGRADE_UNLOCK_RUNS,
  UPGRADE_UNLOCK_RANK,
  ZERO_LEVELS,
  computeStats,
  upgradeCost,
  MAX_LEVEL,
  MILESTONES,
  type Levels,
  type RideId,
  type LauncherId,
  LAUNCHERS,
} from '../src/config.ts';
import { Run, computePayout } from '../src/sim.ts';
import { makeBot } from './bot.ts';

const DT = 1 / 120;
const SKILL = !!process.env.SKILL;
const RIDE = (process.env.RIDE ?? 'chair') as RideId;
const LAUNCHER = (process.env.LAUNCHER ?? 'sling') as LauncherId;
const LDEF = LAUNCHERS.find((l) => l.id === LAUNCHER)!;
const ANGLE = Math.max(LDEF.minDeg, Math.min(LDEF.maxDeg, 40));

let perks: PerkId[] = [];
/** lifetimeRun: a career's launch count (the first 3 get the starter course, as in the game). */
function simulate(levels: Levels, seed: number, rank: number, lifetimeRun = -1) {
  const run = new Run(computeStats(levels, perks, rank, RIDE, LAUNCHER), seed);
  if (lifetimeRun >= 0 && lifetimeRun < 3 && rank === 0) run.starterCourse(lifetimeRun === 0);
  run.launch((ANGLE * Math.PI) / 180, SKILL ? 0.9 : 1, 1);
  const bot = makeBot(SKILL);
  while (!run.done) run.step(DT, bot(run));
  const p = computePayout(run);
  return { dist: run.maxX, height: run.maxY, time: run.time, pay: p.total, smash: run.smashed, boom: run.explosions, smashPay: p.smashCash, bursts: run.bursts };
}

function avg(levels: Levels, rank: number) {
  let d = 0, h = 0, t = 0, p = 0, sm = 0, bm = 0, sp = 0;
  const N = 12;
  for (let s = 1; s <= N; s++) {
    const r = simulate(levels, s * 7919, rank);
    d += r.dist; h += r.height; t += r.time; p += r.pay; sm += r.smash; bm += r.boom; sp += r.smashPay;
  }
  return { dist: d / N, height: h / N, time: t / N, pay: p / N, smash: sm / N, boom: bm / N, smashShare: p ? sp / p : 0 };
}

const tableRank = Number(process.env.RANK ?? 0);
console.log(`Uniform level (rank ${RANKS[tableRank].title}) | dist m | height m | run s | payout | smashed | booms | smash %`);
for (let L = 0; L <= MAX_LEVEL; L++) {
  const lv = Object.fromEntries(Object.keys(ZERO_LEVELS).map((k) => [k, L])) as Levels;
  const r = avg(lv, tableRank);
  console.log(`L${String(L).padStart(2)}           | ${r.dist.toFixed(0).padStart(6)} | ${r.height.toFixed(0).padStart(8)} | ${r.time.toFixed(1).padStart(5)} | ${r.pay.toFixed(0).padStart(6)} | ${r.smash.toFixed(1).padStart(7)} | ${r.boom.toFixed(1).padStart(5)} | ${(r.smashShare * 100).toFixed(0)}%`);
}

const ZONE_STARTS = ZONES.map((z) => z.start);
const pickIdx = Number(process.env.PERK_PICK ?? 0);

/** Greedy career through every promotion. Returns minutes and runs for each lap. */
function career(seedBase: number, verbose: boolean) {
  perks = [];
  let lifetimeRuns = 0;
  let lifetimeBest = 0;
  const laps: { minutes: number; runs: number }[] = [];
  for (let rank = 0; rank < RANKS.length - 1; rank++) {
    const goal = ZONE_STARTS[RANKS[rank].goal];
    const levels: Levels = { ...ZERO_LEVELS };
    let cash = 0, best = 0, seconds = 0, runs = 0, msIndex = 0;
    while (best < goal && runs < 400) {
      const r = simulate(levels, seedBase + lifetimeRuns, rank, lifetimeRuns);
      runs++;
      lifetimeRuns++;
      seconds += r.time + 4; // aim + summary overhead
      cash += r.pay;
      best = Math.max(best, r.dist);
      lifetimeBest = Math.max(lifetimeBest, r.dist);
      for (const p of PERKS.filter((_, i) => i % 2 === pickIdx)) if (lifetimeBest >= ZONE_STARTS[p.zone] && !perks.some((q) => PERKS.find((d) => d.id === q)!.zone === p.zone)) perks = [...perks, p.id];
      while (msIndex < MILESTONES.length && best >= MILESTONES[msIndex].distance) {
        cash += MILESTONES[msIndex].bonus * RANKS[rank].pay;
        if (verbose && rank === 0) console.log(`  run ${runs} (${(seconds / 60).toFixed(1)} min): reached ${MILESTONES[msIndex].label}`);
        msIndex++;
      }
      for (;;) {
        const options = UPGRADES.filter((u) => levels[u.id] < MAX_LEVEL && lifetimeRuns >= UPGRADE_UNLOCK_RUNS[u.id] && rank >= (UPGRADE_UNLOCK_RANK[u.id] ?? 0))
          .map((u) => ({ u, cost: upgradeCost(u, levels[u.id]) }))
          .sort((a, b) => a.cost - b.cost);
        if (!options.length || options[0].cost > cash) break;
        cash -= options[0].cost;
        levels[options[0].u.id]++;
      }
    }
    if (verbose) console.log(`  lap ${rank + 1} ${RANKS[rank].title.padEnd(14)} -> ${ZONES[RANKS[rank].goal].name.padEnd(14)} ${(seconds / 60).toFixed(1)} min, ${runs} runs${best < goal ? ' (NOT REACHED)' : ''} levels ${JSON.stringify(levels)}`);
    laps.push({ minutes: seconds / 60, runs: best >= goal ? runs : NaN });
  }
  return laps;
}

console.log('\nCareer (greedy cheapest-first), first seed set in detail:');
const results = [1000, 5000, 9000, 13000, 17000, 21000].map((b, i) => career(b, i === 0));
console.log('\nLap                         | minutes (6 careers)              | mean min | mean runs');
let total = 0;
for (let lap = 0; lap < RANKS.length - 1; lap++) {
  const mins = results.map((r) => r[lap].minutes);
  const mean = mins.reduce((a, b) => a + b) / mins.length;
  const runs = results.reduce((a, r) => a + r[lap].runs, 0) / results.length;
  total += mean;
  console.log(`${lap + 1} ${RANKS[lap].title.padEnd(14)} -> ${ZONES[RANKS[lap].goal].name.padEnd(14)} | ${mins.map((m) => m.toFixed(1).padStart(5)).join(' ')} | ${mean.toFixed(1).padStart(8)} | ${runs.toFixed(0)}`);
}
console.log(`Total to ${RANKS[RANKS.length - 1].title}: ${total.toFixed(1)} min`);
