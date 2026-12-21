import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from '../src/rules/save.ts';
import { buy, canAffordAny, effects, equip, nextGoal, price, UPGRADE_PRICE } from '../src/rules/shop.ts';

const box = new Map<string, string>(); Object.assign(globalThis, { window: { localStorage: { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) } } });
beforeEach(() => { box.clear(); box.set('yoink-that-cow', '{}'); }); // shared/storage keeps a copy in memory too: an empty save, not a missing one, starts each test fresh
const rich = (coins = 1e6) => Object.assign(loadGame(), { coins });
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('upgrades cost 400, 1200, 3000 and stop at 3', () => {
  const s = rich(); assert.deepEqual([...UPGRADE_PRICE], [400, 1200, 3000]);
  for (const p of [400, 1200, 3000]) { assert.equal(price(s, { tab: 'upgrade', id: 'spring' }), p); assert.ok(buy(s, { tab: 'upgrade', id: 'spring' })); }
  assert.equal(price(s, { tab: 'upgrade', id: 'spring' }), null); assert.equal(buy(s, { tab: 'upgrade', id: 'spring' }), false); assert.equal(s.levels.spring, 3); assert.equal(s.coins, 1e6 - 4600);
});
test('spring 3 flies 36% faster, winch 3 about halves the wait, watch 3 adds 12 s', () => {
  const s = loadGame(); near(effects(s).speed, 1); near(effects(s).home, 1); assert.equal(effects(s).start, 0);
  Object.assign(s.levels, { spring: 3, winch: 3, watch: 3 }); near(effects(s).speed, 1.36); near(effects(s).home, 0.52); assert.equal(effects(s).start, 12);
});
test('Wide Mouth grabs 60% wider and flies 25% slower; spring still adds', () => {
  const s = rich(); assert.ok(buy(s, { tab: 'head', id: 'wide' })); near(effects(s).forgive, 1.6); near(effects(s).speed, 0.75);
  s.levels.spring = 2; near(effects(s).speed, 0.75 * 1.24); assert.equal(effects(s).pullsLess, 0);
});
test('Toffee: one yank less, 3.5 s to wriggle free; Classic: 0 and 2.2', () => {
  const s = rich(); assert.equal(effects(s).pullsLess, 0); assert.equal(effects(s).letGo, 2.2); near(effects(s).forgive, 1);
  assert.ok(buy(s, { tab: 'head', id: 'toffee' })); assert.equal(effects(s).pullsLess, 1); assert.equal(effects(s).letGo, 3.5); near(effects(s).speed, 1);
});
test('buying with exactly enough leaves 0; twice in a row pays once', () => {
  const s = rich(1200); assert.ok(buy(s, { tab: 'head', id: 'wide' })); assert.equal(s.coins, 0); assert.equal(buy(s, { tab: 'head', id: 'wide' }), false); assert.equal(s.coins, 0);
  assert.equal(price(s, { tab: 'head', id: 'wide' }), null); assert.equal(loadGame().coins, 0); // stored
});
test('cannot buy what you cannot afford, nor equip what you do not own', () => {
  const s = rich(599); assert.equal(buy(s, { tab: 'gun', id: 'moo' }), false); assert.equal(s.coins, 599); assert.equal(s.gun, 'red');
  assert.equal(equip(s, { tab: 'gun', id: 'moo' }), false); assert.equal(equip(s, { tab: 'upgrade', id: 'winch' }), false); assert.ok(equip(s, { tab: 'gun', id: 'red' })); // free ones are always yours
  assert.ok(price(s, { tab: 'gun', id: 'red' }) === null && price(s, { tab: 'head', id: 'classic' }) === null && price(s, { tab: 'rope', id: 'own' }) === null);
});
test('buying a gun equips it and keeps your rope choice', () => {
  const s = rich(); assert.ok(buy(s, { tab: 'rope', id: 'scarf' })); assert.equal(s.rope, 'scarf'); assert.ok(buy(s, { tab: 'gun', id: 'flush' })); assert.equal(s.gun, 'flush'); assert.equal(s.rope, 'scarf');
  assert.ok(equip(s, { tab: 'gun', id: 'red' })); assert.ok(equip(s, { tab: 'gun', id: 'flush' })); assert.equal(s.coins, 1e6 - 800 - 4500);
  const back = loadGame(); assert.equal(back.gun, 'flush'); assert.ok(back.owned.includes('gun:flush') && back.owned.includes('rope:scarf'));
});
test('Tip Jar boosts pay +20% per level, Lucky Shoe boosts golden chance & power-up stay', () => {
  const s = loadGame(); near(effects(s).payMult, 1); near(effects(s).goldBonus, 0); near(effects(s).powerSec, 0);
  Object.assign(s.levels, { tip: 3, lucky: 3 }); near(effects(s).payMult, 1.6); near(effects(s).goldBonus, 0.3); near(effects(s).powerSec, 4.2);
});
test('Coin Magnet head pulls coins 2.2x wider and pays 1.5x coin value', () => {
  const s = rich(); near(effects(s).coinReach, 1); near(effects(s).coinMult, 1);
  assert.ok(buy(s, { tab: 'head', id: 'magnet' })); assert.equal(s.head, 'magnet');
  near(effects(s).coinReach, 2.2); near(effects(s).coinMult, 1.5);
});
test('canAffordAny lights up at $300 (the cheapest rope) and turns off once broke', () => {
  const s = loadGame(); assert.equal(canAffordAny(s), false);
  s.coins = 299; assert.equal(canAffordAny(s), false);
  s.coins = 300; assert.equal(canAffordAny(s), true);
});
test('unlockable guns grant signature perks and nextGoal reports nearest item', () => {
  const s = rich();
  assert.ok(buy(s, { tab: 'gun', id: 'moo' })); assert.equal(effects(s).mooCalm, true);
  assert.ok(buy(s, { tab: 'gun', id: 'cluck' })); near(effects(s).speed, 1.15);
  assert.ok(buy(s, { tab: 'gun', id: 'trombone' })); assert.equal(effects(s).brassStun, true);
  assert.ok(buy(s, { tab: 'gun', id: 'sweet' })); assert.equal(effects(s).candyBonus, 12);
  assert.ok(buy(s, { tab: 'gun', id: 'flush' })); near(effects(s).home, 0.85); near(effects(s).payMult, 1.15);
  const fresh = loadGame(); fresh.coins = 220;
  assert.deepEqual(nextGoal(fresh), { name: 'String of sausages', need: 80 });
});
