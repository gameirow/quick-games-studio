import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Round, type Kind } from '../src/rules/orders.ts';

const round = () => { const r = new Round(() => 0.3); r.start(); return r; };
const list = (r: Round) => r.order.map((o) => `${o.need} ${o.kind}`).sort().join(', ');
/** Yank and land everything the board asks for. */
const fill = (r: Round) => { let last; for (const o of r.order.map((q) => ({ ...q }))) for (let i = 0; i < o.need; i++) { assert.equal(r.yoinked(o.kind), true); last = r.landed(o.kind, true); } return last!; };

test('the clock starts at 60 and only runs after start()', () => {
  const r = new Round(() => 0.3); r.tick(5); assert.equal(r.clock, 60); assert.equal(r.state, 'ready'); r.start(); r.tick(5); assert.equal(r.clock, 55); assert.equal(r.state, 'run');
});
test('the first three orders are always the same', () => {
  const r = round(); assert.equal(list(r), '1 chicken, 1 cow'); fill(r); assert.equal(list(r), '1 cow, 2 pig'); fill(r); assert.equal(list(r), '1 giraffe, 2 chicken');
});
test('later orders grow to six animals, only wanted kinds, never more than three kinds', () => {
  for (const seed of [0, 0.2, 0.5, 0.8, 0.999]) { const r = new Round(() => seed); r.start(); for (let i = 0; i < 14; i++) { const n = r.order.reduce((s, o) => s + o.need, 0); if (r.level > 3) assert.equal(n, Math.min(6, 2 + Math.floor(r.level / 2))); assert.ok(r.order.length <= 3); assert.ok(r.order.every((o) => ['chicken', 'pig', 'cow', 'giraffe'].includes(o.kind) && o.need <= 3)); fill(r); } }
});
test('a wrong landing costs exactly 5 seconds and the streak', () => {
  const r = round(); assert.equal(r.yoinked('skunk'), false); const l = r.landed('skunk', false); assert.equal(r.clock, 55); assert.equal(l.right, false); assert.equal(l.pay, 0); assert.equal(r.wrong, 1); assert.equal(r.streak, 0);
});
test('one cow too many is wrong, also while the first is still in the air', () => { const r = round(); assert.equal(r.yoinked('cow'), true); assert.equal(r.wants('cow'), false); assert.equal(r.yoinked('cow'), false); });
test('a filled order adds time, but the clock stops at 90', () => {
  const r = round(); r.tick(20); const l = fill(r); assert.ok(l.orderDone && l.bonusTime >= 4); assert.equal(r.clock, 40 + l.bonusTime); r.addTime(500); assert.equal(r.clock, 90); fill(r); assert.equal(r.clock, 90);
});
test('at zero the round waits for a right animal in the air', () => {
  const r = round(); r.yoinked('cow'); r.tick(100); assert.equal(r.clock, 0); assert.equal(r.state, 'run'); assert.equal(r.landed('cow', true).right, true); r.tick(0.1); assert.equal(r.state, 'over');
});
test('a filled order at the very last moment keeps the round going', () => { const r = round(); r.yoinked('chicken'); r.landed('chicken', true); r.yoinked('cow'); r.tick(100); r.landed('cow', true); r.tick(0.1); assert.equal(r.state, 'run'); assert.ok(r.clock > 0); });
test('a wrong animal in the air does not stretch the round', () => { const r = round(); r.yoinked('skunk'); r.tick(100); assert.equal(r.state, 'over'); });
test('after the end nothing counts any more', () => { const r = round(); r.tick(100); assert.equal(r.landed('skunk', false).pay, 0); assert.equal(r.wrong, 0); r.addTime(10); assert.equal(r.clock, 0); });
test('knocked-out animals are wanted again', () => {
  const r = round(); fill(r); for (const k of ['pig', 'pig'] as Kind[]) { r.yoinked(k); r.landed(k, true); } assert.equal(r.wants('pig'), false);
  assert.deepEqual(r.knockOut(1), ['pig']); assert.equal(r.wants('pig'), true); r.yoinked('pig'); r.landed('pig', true); assert.deepEqual(r.knockOut(99), ['pig', 'pig']); assert.deepEqual(r.knockOut(99), []);
});
test('prices: a streak pays up to half extra, every filled order $60', () => {
  const r = round(); r.yoinked('cow'); assert.equal(r.landed('cow', true).pay, 20); r.yoinked('chicken'); const l = r.landed('chicken', true); assert.equal(l.pay, 11 + 60); assert.equal(r.animals, 31); assert.equal(r.orders, 60);
  r.streak = 50; r.yoinked('cow'); assert.equal(r.landed('cow', true).pay, 30); r.missed(); assert.equal(r.streak, 0);
});
test('a longer start (pocket watch) is kept, but never above 90', () => { assert.equal(new Round(() => 0.3, 70).clock, 70); assert.equal(new Round(() => 0.3, 95).clock, 90); assert.equal(new Round(() => 0.3).clock, 60); });
test('Yoink Fever triggers at 5-streak, doubles animal pay, and breaks on miss/wrong', () => {
  const r = round();
  let started = false;
  for (let i = 0; i < 5; i++) {
    const k = r.order.find((o) => o.got + o.air < o.need)!.kind;
    r.yoinked(k);
    const l = r.landed(k, true);
    if (i === 4) started = Boolean(l.feverStart);
  }
  assert.equal(started, true);
  assert.ok(r.fever > 7);
  const k = r.order.find((o) => o.got + o.air < o.need)!.kind;
  r.yoinked(k);
  const fl = r.landed(k, true, { head: true });
  assert.equal(fl.fever, true);
  assert.equal(fl.head, true);
  assert.ok(fl.pay >= 30);
  r.missed();
  assert.equal(r.fever, 0);
});
test('speed order and buzzer beater pay bonus rewards', () => {
  const r = round();
  r.tick(3);
  const l = fill(r);
  assert.equal(l.speedOrder, true);
  assert.equal(r.orders, 100);
  r.yoinked(r.order[0].kind);
  r.tick(120);
  const bz = r.landed(r.order[0].kind, true);
  assert.equal(bz.buzzer, true);
  assert.ok(bz.pay >= 60);
});
