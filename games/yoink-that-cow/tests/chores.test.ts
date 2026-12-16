import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advanceChores, choreMultiplier, initialChores, sanitizeChores } from '../src/rules/chores.ts';
import { tally } from '../src/rules/pay.ts';
import { Pickups } from '../src/rules/pickups.ts';

test('initial chores provide 3 unique slots starting at 0 progress', () => {
  const c = initialChores(0);
  assert.equal(c.length, 3);
  assert.equal(new Set(c.map((x) => x.kind)).size, 3);
  assert.ok(c.every((x) => x.progress === 0 && x.target > 0 && x.reward > 0));
});

test('advancing chores pays rewards, swaps completed slots for fresh unique chores, and scales multiplier', () => {
  const c = initialChores(0);
  const res = advanceChores(c, 0, { right: 12, wrong: 0, orders: 4, coins: 6, maxStreak: 5, powers: 1, giraffes: 1 });
  assert.equal(res.completed.length, 3);
  assert.equal(res.choresDone, 3);
  assert.ok(res.rewardCoins >= 500);
  assert.equal(c.length, 3);
  assert.equal(new Set(c.map((x) => x.kind)).size, 3);
  assert.ok(Math.abs(choreMultiplier(0) - 1) < 1e-9);
  assert.ok(Math.abs(choreMultiplier(3) - 1.05) < 1e-9);
  assert.ok(Math.abs(choreMultiplier(60) - 1.5) < 1e-9);
});

test('sanitizeChores recovers from corrupt or duplicate arrays', () => {
  const c = sanitizeChores([{ kind: 'right', target: 10, progress: 99, reward: 160 }, { kind: 'right', target: 10, progress: 2, reward: 160 }, null], 2);
  assert.equal(c.length, 3);
  assert.equal(new Set(c.map((x) => x.kind)).size, 3);
  assert.equal(c[0].progress, 9);
});

test('payMult scales animal+order pay without scaling raw coins, and Pickups honors coinMult + lifeBonus', () => {
  const base = tally({ animals: 100, orders: 100, right: 8, wrong: 0, coins: 40 });
  const boosted = tally({ animals: 100, orders: 100, right: 8, wrong: 0, coins: 40, payMult: 1.5 });
  assert.equal(base.total, 340);
  assert.equal(boosted.total, 490);

  const p = new Pickups(() => 0.99, { lifeBonus: 3, coinMult: 1.5 });
  const bornCoins = p.tick(5);
  assert.equal(bornCoins.length, 5);
  const effect = p.take(bornCoins[0].id);
  assert.equal(effect?.kind, 'coin');
  assert.equal(effect?.pay, 6);
  const bornPower = p.tick(5);
  const power = bornPower.find((s) => s.kind !== 'coin')!;
  assert.equal(power.life, 11);
});
