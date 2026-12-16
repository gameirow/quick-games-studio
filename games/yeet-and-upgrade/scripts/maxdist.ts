/**
 * How far can a fully upgraded, near-perfect CEO fly? `npm run maxdist`
 * Every upgrade at max, top job title, the distance perks (both options where the choice is
 * unclear), launch angles 10–88°, and two styles: the plain bot (rocket, Coffee Burst at the
 * apex, Golden Parachute) and the expert, who also times a PERFECT BOUNCE on every landing.
 * Every ride and launcher is tried too (launch angles limited to each launcher's range).
 * Used to set the leaderboard's maximum score.
 */
/** Character to test (CHAR=bot npm run maxdist). */
const CHAR = (process.env.CHAR ?? 'dave') as CharId;
import { LAUNCHERS, PERKS, RANKS, RIDES, ZERO_LEVELS, MAX_LEVEL, computeStats, type CharId, type LauncherId, type Levels, type PerkId, type RideId } from '../src/config.ts';
import { Run } from '../src/sim.ts';
import { makeBot } from './bot.ts';

const DT = 1 / 120;
const RANK = RANKS.length - 1;
const maxed: Levels = Object.fromEntries(Object.keys(ZERO_LEVELS).map((k) => [k, MAX_LEVEL])) as Levels;

// Distance perks per zone. Cash perks never fly further, so only zones with two distance options branch.
const DISTANCE_PERKS: PerkId[][] = [['springs'], ['kite', 'tank'], ['sling'], ['turbo'], ['doubleshot'], ['flyer'], ['hammock', 'lotion']];
const combos: PerkId[][] = [[]];
for (const opts of DISTANCE_PERKS) {
  const next: PerkId[][] = [];
  for (const c of combos) for (const id of opts) next.push([...c, id]);
  combos.splice(0, combos.length, ...next);
}
if (!combos.every((c) => c.every((id) => PERKS.some((p) => p.id === id)))) throw new Error('unknown perk');

interface Gear {
  ride: RideId;
  launcher: LauncherId;
}

function fly(perks: PerkId[], angleDeg: number, seed: number, expert: boolean, g: Gear): number {
  const run = new Run(computeStats(maxed, perks, RANK, g.ride, g.launcher, CHAR), seed);
  run.launch((angleDeg * Math.PI) / 180, 0.9, 1); // inside the PERFECT band
  const bot = makeBot(expert);
  while (!run.done && run.time < 600) run.step(DT, bot(run));
  return run.maxX;
}

let best = { dist: 0, perks: [] as PerkId[], angle: 0, seed: 0, expert: false, gear: { ride: 'chair', launcher: 'sling' } as Gear };
const all: number[] = [];
const byGear: Record<string, number> = {};
for (const r of RIDES)
  for (const l of LAUNCHERS) {
    const gear: Gear = { ride: r.id, launcher: l.id };
    const key = `${r.id}+${l.id}`;
    byGear[key] = 0;
    for (const perks of combos)
      for (let angle = l.minDeg; angle <= l.maxDeg; angle += 6)
        for (const expert of [false, true])
          for (let seed = 1; seed <= 3; seed++) {
            const d = fly(perks, angle, seed * 7919, expert, gear);
            all.push(d);
            byGear[key] = Math.max(byGear[key], d);
            if (d > best.dist) best = { dist: d, perks, angle, seed, expert, gear };
          }
  }
// Refine around the best angle with many more seeds (props and TNT add luck).
let refined = 0;
let refinedRuns = 0;
const bl = LAUNCHERS.find((l) => l.id === best.gear.launcher)!;
for (let angle = Math.max(bl.minDeg, best.angle - 5); angle <= Math.min(bl.maxDeg, best.angle + 5); angle++)
  for (let seed = 1; seed <= 200; seed++) {
    refined = Math.max(refined, fly(best.perks, angle, seed * 104729, best.expert, best.gear));
    refinedRuns++;
  }
all.sort((a, b) => a - b);
console.log({
  title: RANKS[RANK].title,
  runs: all.length,
  median: Math.round(all[all.length >> 1]),
  best: Math.round(best.dist),
  bestSetup: { perks: best.perks, angle: best.angle, expertBounces: best.expert, ...best.gear },
  topGear: Object.entries(byGear)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([k, v]) => `${k} ${Math.round(v)}`),
  stockGear: Math.round(byGear['chair+sling']),
  [`bestOver${refinedRuns}MoreRuns`]: Math.round(refined),
});
