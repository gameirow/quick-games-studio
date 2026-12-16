import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Pickups, type Spawn } from '../src/rules/pickups.ts';

/** A repeatable stand-in for Math.random. */
const seeded = (s: number) => () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const POWERS = ['clock', 'bell', 'hay', 'gold'];
/** Runs a round for so many seconds; every spawn with the time it came. */
function run(p: Pickups, seconds: number, each?: (t: number) => void) { const out: (Spawn & { at: number })[] = []; for (let t = 0.05; t <= seconds + 1e-9; t += 0.05) { for (const s of p.tick(0.05)) out.push({ ...s, at: +t.toFixed(2) }); each?.(t); } return out; }
const powers = (s: Spawn[]) => s.filter((q) => q.kind !== 'coin');

test('the first power-up comes at 10 s, then one every 12 to 18 s', () => {
  for (let seed = 1; seed < 40; seed++) {
    const at = powers(run(new Pickups(seeded(seed)), 300)).map((s) => s.at); assert.equal(at[0], 10);
    for (let i = 1; i < at.length; i++) { const gap = at[i] - at[i - 1]; assert.ok(gap >= 12 - 1e-6 && gap <= 18 + 1e-6, `gap ${gap}`); }
  }
});
test('a power-up leaves after 8 s, and there is never more than one', () => {
  const p = new Pickups(seeded(3)); run(p, 17.9); assert.equal(powers(p.live).length, 1); run(p, 0.2); assert.equal(powers(p.live).length, 0);
  for (let seed = 1; seed < 40; seed++) { const q = new Pickups(seeded(seed)); run(q, 300, () => assert.ok(powers(q.live).length <= 1)); }
});
test('never the same power-up twice running, at most 2 clocks a round', () => {
  for (const r of [seeded(5), seeded(77), () => 0, () => 0.999]) {
    const k = powers(run(new Pickups(r), 300)).map((s) => s.kind); assert.ok(k.every((x) => POWERS.includes(x)));
    for (let i = 1; i < k.length; i++) assert.notEqual(k[i], k[i - 1]); assert.ok(k.filter((x) => x === 'clock').length <= 2);
  }
});
test('a golden animal in about one round of three, never twice', () => {
  let rounds = 0; for (let seed = 1; seed <= 600; seed++) { const n = powers(run(new Pickups(seeded(seed * 7919)), 90)).filter((s) => s.kind === 'gold').length; assert.ok(n <= 1); rounds += n; }
  assert.ok(rounds > 600 * 0.25 && rounds < 600 * 0.42, `${rounds} of 600`);
});
test('what a power-up does, and it can only be taken once', () => {
  const seen: Record<string, unknown> = {};
  for (let seed = 1; seed < 30; seed++) { const p = new Pickups(seeded(seed)); run(p, 120, () => { for (const s of powers(p.live)) if (s.kind !== 'gold') { seen[s.kind] = p.take(s.id); assert.equal(p.take(s.id), null); } }); }
  assert.deepEqual(seen, { clock: { kind: 'clock', seconds: 5 }, bell: { kind: 'bell', seconds: 5 }, hay: { kind: 'hay', radius: 12 } });
});
test('coins come in lines of five, one line at a time, 10 s apart', () => {
  const p = new Pickups(seeded(9)), s = run(p, 60, () => assert.ok(new Set(p.live.filter((q) => q.kind === 'coin').map((q) => q.line)).size <= 1)).filter((q) => q.kind === 'coin');
  const lines = [...new Set(s.map((q) => q.line))]; assert.ok(lines.length >= 5);
  for (const l of lines) { const c = s.filter((q) => q.line === l); assert.equal(c.length, 5); assert.deepEqual(c.map((q) => q.slot), [0, 1, 2, 3, 4]); }
  const first = lines.map((l) => s.find((q) => q.line === l)!.at); for (let i = 1; i < first.length; i++) assert.ok(Math.abs(first[i] - first[i - 1] - 10) < 1e-6);
});
test('a coin pays 4, the fifth of a line 10 more', () => {
  const p = new Pickups(seeded(2)), line = run(p, 12).filter((q) => q.kind === 'coin').slice(0, 5); const pay = line.map((c) => (p.take(c.id) as { pay: number }).pay);
  assert.deepEqual(pay, [4, 4, 4, 4, 14]); assert.equal(p.coins, 30); assert.equal(p.grabbed, 5); assert.equal(p.take(line[0].id), null);
});
test('four coins of a line pay no bonus', () => { const p = new Pickups(seeded(4)), line = run(p, 12).filter((q) => q.kind === 'coin').slice(0, 4); for (const c of line) p.take(c.id); assert.equal(p.coins, 16); });
