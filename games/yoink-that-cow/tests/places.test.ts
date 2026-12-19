import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { OPEN, RULE, airTime, drift, isOpen, kinds, lockNote, opened, picks, playable } from '../src/rules/places.ts';
import { bank, loadGame, store } from '../src/rules/save.ts';
import { Round } from '../src/rules/orders.ts';

const box = new Map<string, string>(); Object.assign(globalThis, { window: { localStorage: { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) } } });
beforeEach(() => { box.clear(); store(loadGame()); });

test('Farm at Night opens at 40 right animals ever; the farm is always open', () => {
  assert.deepEqual([OPEN.farm, OPEN.night, OPEN.bay, OPEN.moon], [0, 40, 120, 250]);
  assert.deepEqual([isOpen('farm', 0), isOpen('night', 39), isOpen('night', 40), isOpen('bay', 119), isOpen('bay', 120)], [true, false, true, false, true]);
});
test('a round that crosses 40 or 120 opens Night and Frozen Bay, once', () => {
  assert.deepEqual(opened(35, 47), ['night']); assert.deepEqual(opened(47, 60), []); assert.deepEqual(opened(0, 39), []); assert.deepEqual(opened(39, 40), ['night']);
  assert.deepEqual(opened(115, 125), ['bay']); assert.deepEqual(opened(125, 140), []);
});
test('all eight places are playable in unlock order', () => {
  assert.deepEqual(playable(), ['farm', 'night', 'bay', 'moon', 'savanna', 'dino', 'city', 'swamp']);
  assert.deepEqual([OPEN.savanna, OPEN.dino, OPEN.city, OPEN.swamp], [380, 520, 680, 850]);
  assert.deepEqual([RULE.savanna.stampede, RULE.dino.quake, RULE.city.dodge, RULE.swamp.fogWave], [true, true, true, true]);
});
test('Moon Farm opens at 250 right animals ever, once', () => {
  assert.equal(OPEN.moon, 250); assert.deepEqual([isOpen('moon', 249), isOpen('moon', 250)], [false, true]);
  assert.deepEqual(opened(240, 262), ['moon']); assert.deepEqual(opened(262, 300), []); assert.deepEqual(opened(30, 260), ['night', 'bay', 'moon']);
});
test("Moon Farm wants the farm's four; its wrong ones are the skunk, bull and alien", () => {
  assert.deepEqual(kinds('moon'), ['chicken', 'cow', 'pig', 'giraffe', 'skunk', 'bull', 'alien']);
  assert.deepEqual(kinds('farm'), ['chicken', 'cow', 'pig', 'giraffe', 'skunk', 'goat', 'bull']); assert.deepEqual(kinds('night'), kinds('farm'));
});
test('Frozen Bay wants penguins, seals and reindeer; its wrong ones are the yeti and the polar bear', () => {
  assert.deepEqual(kinds('bay'), ['penguin', 'seal', 'reindeer', 'yeti', 'polar']);
  const r = new Round(() => 0.3, 60, RULE.bay.want); assert.deepEqual(r.order.map((o) => [o.kind, o.need]), [['seal', 1], ['penguin', 1]]);
  for (const seed of [0, 0.2, 0.5, 0.8, 0.999]) { // later orders only ever ask for the Bay's three, and never more than two reindeer
    const q = new Round(() => seed, 60, RULE.bay.want); q.start();
    for (let i = 0; i < 12; i++) { for (const o of q.order) { assert.ok(['penguin', 'seal', 'reindeer'].includes(o.kind)); if (o.kind === 'reindeer') assert.ok(o.need <= 2); } for (const o of [...q.order]) for (let n = o.need; n > 0; n--) { q.yoinked(o.kind); q.landed(o.kind, true); } }
    assert.equal(q.level, 13);
  }
});
test('the last four places each want their own three animals and have their own wrong ones', () => {
  const want = { savanna: ['ostrich', 'zebra', 'elephant'], dino: ['babydino', 'trike', 'longneck'], city: ['penguin', 'zebra', 'elephant'], swamp: ['toad', 'bat', 'gator'] } as const;
  const wrong = { savanna: ['lion', 'monkey'], dino: ['trex'], city: ['pigeon', 'keeper'], swamp: ['ghost'] } as const;
  for (const id of ['savanna', 'dino', 'city', 'swamp'] as const) {
    assert.deepEqual(kinds(id), [...want[id], ...wrong[id]]);
    for (const seed of [0, 0.4, 0.999]) { // every order asks only for the place's own three, never more than two of the biggest
      const q = new Round(() => seed, 60, RULE[id].want); q.start();
      for (let i = 0; i < 10; i++) { for (const o of q.order) { assert.ok((want[id] as readonly string[]).includes(o.kind)); if (o.kind === want[id][2]) assert.ok(o.need <= 2); } for (const o of [...q.order]) for (let n = o.need; n > 0; n--) { q.yoinked(o.kind); q.landed(o.kind, true); } }
      assert.equal(q.level, 11);
    }
  }
});
test('Frozen Bay ice physics: slow to speed up, drifts on for ~1.5 s after stopping', () => {
  assert.equal(RULE.bay.slip, 1); assert.equal(RULE.farm.slip, 0); assert.equal(RULE.moon.slip, 0);
  // accelerating from rest to 4 m/s takes multiple steps (quarter-rate traction)
  let vx = 0, vz = 0; for (let i = 0; i < 15; i++) [vx, vz] = drift(vx, vz, 4, 0, 1 / 60); // 0.25 s
  assert.ok(vx > 1 && vx < 2.2, `after 0.25 s speed is ${vx.toFixed(2)} m/s`);
  // stopping from 4 m/s still coasts noticeably after 1.5 s
  vx = 4; vz = 0; let dist = 0; for (let i = 0; i < 90; i++) { [vx, vz] = drift(vx, vz, 0, 0, 1 / 60); dist += vx / 60; }
  assert.ok(vx > 0.6 && vx < 1.2, `after 1.5 s still drifting at ${vx.toFixed(2)} m/s`);
  assert.ok(dist > 2.5 && dist < 4, `drifted ${dist.toFixed(2)} m over 1.5 s`);
});
test('low gravity on the moon: everyone hops about 3 m, high and slow; yanked animals fly 1.6 times as long, and higher', () => {
  const m = RULE.moon, f = RULE.farm; assert.equal(m.gravity, 0.38); assert.equal(f.gravity, 1); assert.equal(f.hop, null);
  assert.equal(m.hop!.height, 3); assert.deepEqual(m.hop!.every, [2, 4]);
  const t = airTime(m.hop!.height, m.gravity); assert.ok(t > 1.5 && t < 2.2, `hop lasts ${t.toFixed(2)} s`); assert.ok(airTime(1.5, 1) < 0.8);
  assert.equal(m.air, 1.6); assert.ok(m.arc > 1.2 && m.arc <= 2); assert.deepEqual([f.air, f.arc], [1, 1]);
});
test('a saved place that is not open yet falls back to the farm', () => {
  const s = loadGame(); s.place = 'night'; s.caught = 10; store(s); assert.equal(loadGame().place, 'farm');
  s.caught = 40; store(s); assert.equal(loadGame().place, 'night');
  s.place = 'bay'; s.caught = 119; store(s); assert.equal(loadGame().place, 'farm');
  s.caught = 120; store(s); assert.equal(loadGame().place, 'bay');
  s.place = 'moon'; s.caught = 249; store(s); assert.equal(loadGame().place, 'farm');
  s.caught = 250; store(s); assert.equal(loadGame().place, 'moon');
});
test('stars and best are kept per place', () => {
  const s = loadGame(); s.caught = 40; bank(s, 'night', { accuracy: 1, times: 1, stars: 2, total: 300, right: 10 });
  assert.deepEqual([s.stars.night, s.best.night, s.stars.farm ?? 0, s.best.farm ?? 0], [2, 300, 0, 0]);
});
test('the place picker: one chip per built place, here, locked or new', () => {
  const at = (place: string, caught: number, best: Record<string, number>) => picks(place, caught, best).map((p) => `${p.id}${p.here ? '*' : ''}${p.locked ? ' locked' : ''}${p.dot ? ' new' : ''}`);
  assert.deepEqual(at('farm', 10, {}).slice(0, 4), ['farm*', 'night locked', 'bay locked', 'moon locked']);
  assert.equal(at('farm', 10, {}).length, 8);
  assert.deepEqual(at('farm', 40, { farm: 100 }).slice(0, 4), ['farm*', 'night new', 'bay locked', 'moon locked']);
  assert.deepEqual(at('night', 260, { farm: 100, night: 80 }).slice(0, 4), ['farm', 'night*', 'bay new', 'moon new']);
  assert.deepEqual(at('moon', 900, { farm: 100, night: 80, bay: 50, moon: 20 }).slice(4), ['savanna new', 'dino new', 'city new', 'swamp new']);
  assert.equal(lockNote('bay', 80), '❄️ Frozen Bay opens at 120 right animals (you have 80)');
  assert.equal(lockNote('moon', 120), '🪐 Moon Farm opens at 250 right animals (you have 120)');
  assert.equal(lockNote('swamp', 700), '👻 Haunted Swamp opens at 850 right animals (you have 700)');
});
