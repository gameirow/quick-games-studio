import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from '../src/rules/save.ts';
import { buy, canAffordAny, effects, equip, price, UPGRADE_PRICE } from '../src/rules/shop.ts';

const box = new Map<string, string>(); Object.assign(globalThis, { window: { localStorage: { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) } } });
beforeEach(() => { box.clear(); box.set('yoink-that-cow', '{}'); }); // shared/storage keeps a copy in memory too: an empty save, not a missing one, starts each test fresh
const rich = (coins = 1e6) => Object.assign(loadGame(), { coins });
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);

test('upgrades cost 300, 600, 1200, 2000, 3500 and stop at 5', () => {
  const s = rich(); assert.deepEqual([...UPGRADE_PRICE], [300, 600, 1200, 2000, 3500]);
  for (const p of [300, 600, 1200, 2000, 3500]) { assert.equal(price(s, { tab: 'upgrade', id: 'spring' }), p); assert.ok(buy(s, { tab: 'upgrade', id: 'spring' })); }
  assert.equal(price(s, { tab: 'upgrade', id: 'spring' }), null); assert.equal(buy(s, { tab: 'upgrade', id: 'spring' }), false); assert.equal(s.levels.spring, 5); assert.equal(s.coins, 1e6 - 7600);
});
test('spring 3 flies 18% faster, winch 5 halves the wait, watch 5 adds 10 s', () => {
  const s = loadGame(); near(effects(s).speed, 1); near(effects(s).home, 1); assert.equal(effects(s).start, 0);
  Object.assign(s.levels, { spring: 3, winch: 5, watch: 5 }); near(effects(s).speed, 1.18); near(effects(s).home, 0.5); assert.equal(effects(s).start, 10);
});
test('Wide Mouth grabs 60% wider and flies 25% slower; spring still adds', () => {
  const s = rich(); assert.ok(buy(s, { tab: 'head', id: 'wide' })); near(effects(s).forgive, 1.6); near(effects(s).speed, 0.75);
  s.levels.spring = 2; near(effects(s).speed, 0.75 * 1.12); assert.equal(effects(s).pullsLess, 0);
});
test('Toffee: one yank less, 3.5 s to wriggle free; Classic: 0 and 2.2', () => {
  const s = rich(); assert.equal(effects(s).pullsLess, 0); assert.equal(effects(s).letGo, 2.2); near(effects(s).forgive, 1);
  assert.ok(buy(s, { tab: 'head', id: 'toffee' })); assert.equal(effects(s).pullsLess, 1); assert.equal(effects(s).letGo, 3.5); near(effects(s).speed, 1);
});
test('buying with exactly enough leaves 0; twice in a row pays once', () => {
  const s = rich(1500); assert.ok(buy(s, { tab: 'head', id: 'wide' })); assert.equal(s.coins, 0); assert.equal(buy(s, { tab: 'head', id: 'wide' }), false); assert.equal(s.coins, 0);
  assert.equal(price(s, { tab: 'head', id: 'wide' }), null); assert.equal(loadGame().coins, 0); // stored
});
test('cannot buy what you cannot afford, nor equip what you do not own', () => {
  const s = rich(799); assert.equal(buy(s, { tab: 'gun', id: 'moo' }), false); assert.equal(s.coins, 799); assert.equal(s.gun, 'red');
  assert.equal(equip(s, { tab: 'gun', id: 'moo' }), false); assert.equal(equip(s, { tab: 'upgrade', id: 'winch' }), false); assert.ok(equip(s, { tab: 'gun', id: 'red' })); // free ones are always yours
  assert.ok(price(s, { tab: 'gun', id: 'red' }) === null && price(s, { tab: 'head', id: 'classic' }) === null && price(s, { tab: 'rope', id: 'own' }) === null);
});
test('buying a gun equips it and keeps your rope choice', () => {
  const s = rich(); assert.ok(buy(s, { tab: 'rope', id: 'scarf' })); assert.equal(s.rope, 'scarf'); assert.ok(buy(s, { tab: 'gun', id: 'flush' })); assert.equal(s.gun, 'flush'); assert.equal(s.rope, 'scarf');
  assert.ok(equip(s, { tab: 'gun', id: 'red' })); assert.ok(equip(s, { tab: 'gun', id: 'flush' })); assert.equal(s.coins, 1e6 - 1000 - 6000);
  const back = loadGame(); assert.equal(back.gun, 'flush'); assert.ok(back.owned.includes('gun:flush') && back.owned.includes('rope:scarf'));
});
test('Tip Jar boosts pay +10% per level, Lucky Shoe boosts golden chance & power-up stay', () => {
  const s = loadGame(); near(effects(s).payMult, 1); near(effects(s).goldBonus, 0); near(effects(s).powerSec, 0);
  Object.assign(s.levels, { tip: 4, lucky: 5 }); near(effects(s).payMult, 1.4); near(effects(s).goldBonus, 0.3); near(effects(s).powerSec, 4);
});
test('Coin Magnet head pulls coins 2.2x wider and pays 1.5x coin value', () => {
  const s = rich(); near(effects(s).coinReach, 1); near(effects(s).coinMult, 1);
  assert.ok(buy(s, { tab: 'head', id: 'magnet' })); assert.equal(s.head, 'magnet');
  near(effects(s).coinReach, 2.2); near(effects(s).coinMult, 1.5);
});
test('canAffordAny lights up at $300 and turns off once broke', () => {
  const s = loadGame(); assert.equal(canAffordAny(s), false);
  s.coins = 299; assert.equal(canAffordAny(s), false);
  s.coins = 300; assert.equal(canAffordAny(s), true);
});
