import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tally } from '../src/rules/pay.ts';

const t = (right: number, wrong: number) => tally({ animals: 100, orders: 0, right, wrong, coins: 0 });
test("the design's example gives 823", () => { const r = tally({ animals: 280, orders: 250, right: 16, wrong: 1, coins: 60 }); assert.equal(r.total, 823); assert.equal(r.times, 1.44); assert.equal(r.stars, 2); assert.equal(Math.round(r.accuracy * 100), 94); });
test('clean play pays up to half extra, sliding with accuracy: no cliff at 8 animals or at the first wrong one', () => { assert.equal(t(2, 0).times, 1.5); assert.equal(t(19, 1).times, 1.45); assert.equal(t(8, 2).times, 1.32); assert.equal(t(3, 1).times, 1.28); assert.equal(t(0, 0).times, 1); assert.ok(t(7, 0).times === t(8, 0).times); });
test('stars at 8, 14 and 20, the third with at most one wrong', () => { assert.deepEqual([7, 8, 13, 14, 19, 20].map((n) => t(n, 1).stars), [0, 1, 1, 2, 2, 3]); assert.equal(t(20, 2).stars, 2); });
test('an empty round is worth nothing and breaks nothing', () => { const r = tally({ animals: 0, orders: 0, right: 0, wrong: 0, coins: 0 }); assert.equal(r.total, 0); assert.equal(r.stars, 0); assert.equal(r.accuracy, 0); });
