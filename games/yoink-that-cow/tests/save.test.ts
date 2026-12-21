import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { initialChores } from '../src/rules/chores.ts';
import { bank, loadGame, saveBackend, useCrazyGamesData, KEY } from '../src/rules/save.ts';

const box = new Map<string, string>();
const win: Record<string, unknown> = { localStorage: { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) } };
Object.assign(globalThis, { window: win });
beforeEach(() => { delete win.CrazyGames; useCrazyGamesData([KEY]); box.clear(); box.set(KEY, '{}'); });
const round = (stars: 0 | 1 | 2 | 3, total: number, right = 10) => ({ accuracy: 1, times: 1 as const, stars, total, right });

test('a new player starts with nothing', () => assert.deepEqual(loadGame(), { v: 2, coins: 0, caught: 0, stars: {}, best: {}, sound: true, music: true, levels: { spring: 0, winch: 0, watch: 0, tip: 0, lucky: 0 }, owned: [], gun: 'red', head: 'classic', rope: 'own', place: 'farm', chores: initialChores(0), choresDone: 0, seen: [] }));
test('a version 1 save keeps coins, stars, best and caught; new fields default', () => {
  box.set(KEY, JSON.stringify({ v: 1, coins: 1234, caught: 56, stars: { farm: 2 }, best: { farm: 700 }, sound: false, music: true })); const s = loadGame();
  assert.deepEqual([s.v, s.coins, s.caught, s.stars.farm, s.best.farm, s.sound], [2, 1234, 56, 2, 700, false]); assert.deepEqual([s.gun, s.head, s.rope, s.place, s.owned.length, s.levels.spring], ['red', 'classic', 'own', 'farm', 0, 0]);
});
test('unknown gun, head, rope, place or levels fall back, coins are kept', () => {
  box.set(KEY, JSON.stringify({ v: 3, coins: 900, gun: 'saucer', head: 7, rope: 'spaghetti', place: 'mars', levels: { spring: 99, winch: -2, watch: 'x', laser: 4 }, owned: ['gun:saucer', 'gun:moo', 5, null] })); const s = loadGame();
  assert.deepEqual([s.coins, s.gun, s.head, s.rope, s.place], [900, 'red', 'classic', 'own', 'farm']); assert.deepEqual(s.levels, { spring: 3, winch: 0, watch: 0, tip: 0, lucky: 0 }); assert.deepEqual(s.owned, ['gun:moo']);
  box.set(KEY, JSON.stringify({ gun: 'moo', owned: [] })); assert.equal(loadGame().gun, 'red'); // equipped but not owned: back to Old Red
});
test('star prizes are paid once ever, and only the new ones', () => {
  const s = loadGame(); assert.equal(bank(s, 'farm', round(1, 100)).starPrize, 150); assert.equal(bank(s, 'farm', round(1, 50)).starPrize, 0); assert.equal(bank(s, 'farm', round(3, 100)).starPrize, 900); assert.equal(bank(s, 'farm', round(3, 100)).starPrize, 0);
  const again = loadGame(); assert.equal(again.coins, 100 + 150 + 50 + 100 + 900 + 100); assert.equal(again.stars.farm, 3); assert.equal(again.caught, 40);
});
test('a record needs to beat the last best; the first round is no record', () => { const s = loadGame(); assert.equal(bank(s, 'farm', round(0, 100)).record, false); assert.equal(bank(s, 'farm', round(0, 100)).record, false); assert.equal(bank(s, 'farm', round(0, 101)).record, true); assert.equal(loadGame().best.farm, 101); });
test("damaged saves still load (a broken one may come back from this session's memory)", () => {
  for (const bad of ['{', 'null', '[]', '7', '"x"', '{"coins":-5,"caught":"many","stars":{"farm":9,"x":"y"},"best":null,"sound":0}', '{"coins":1e999}']) {
    box.set(KEY, bad); const s = loadGame(); assert.ok(Number.isFinite(s.coins) && s.coins >= 0 && s.caught >= 0 && typeof s.sound === 'boolean'); assert.ok(Object.values(s.stars).every((n) => n >= 0 && n <= 3)); bank(s, 'farm', round(1, 10)); assert.ok(s.coins >= 10);
  }
});
test('CrazyGames cloud save migrates localStorage once and stops writing to localStorage', () => {
  box.set(KEY, JSON.stringify({ v: 2, coins: 777, caught: 45, place: 'night' }));
  const remote = new Map<string, string>();
  win.CrazyGames = { SDK: { data: { getItem: (k: string) => remote.get(k) ?? null, setItem: (k: string, v: string) => void remote.set(k, v), removeItem: (k: string) => void remote.delete(k) } } };
  assert.equal(useCrazyGamesData([KEY]), true); assert.equal(saveBackend(), 'crazygames-data');
  assert.equal(box.has(KEY), false); // removed from localStorage after migration
  const s = loadGame(); assert.deepEqual([s.coins, s.caught, s.place], [777, 45, 'night']);
  bank(s, 'night', round(1, 100)); assert.equal(box.has(KEY), false); assert.equal(loadGame().coins, 777 + 100 + 150);
});
test('disabled CrazyGames data module falls back cleanly to localStorage', () => {
  win.CrazyGames = { SDK: { data: { getItem() { throw new Error('dataModuleDisabled'); }, setItem() {}, removeItem() {} } } };
  assert.equal(useCrazyGamesData([KEY]), false); assert.equal(saveBackend(), 'local');
  const s = loadGame(); bank(s, 'farm', round(0, 50)); assert.equal(loadGame().coins, 50); assert.equal(box.has(KEY), true);
});
