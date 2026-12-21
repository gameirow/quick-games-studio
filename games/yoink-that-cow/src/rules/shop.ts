/** The workshop: what is for sale, what it costs, and what it does. No pictures: tested with Node. */
import { store, type Save } from './save.ts';
import { GUN } from '../tuning.ts';

export type Upgrade = 'spring' | 'winch' | 'watch' | 'tip' | 'lucky';
export type HeadId = 'classic' | 'wide' | 'toffee' | 'magnet';
export type GunId = 'red' | 'moo' | 'cluck' | 'trombone' | 'sweet' | 'flush';
export type RopeId = 'own' | 'sausages' | 'scarf' | 'lights';
export type Item = { tab: 'upgrade'; id: Upgrade } | { tab: 'head'; id: HeadId } | { tab: 'gun'; id: GunId } | { tab: 'rope'; id: RopeId };

/** Three levels, each one you can feel in the next round. */
export const UPGRADE_PRICE: readonly number[] = [400, 1200, 3000];
export const UPGRADES: Record<Upgrade, { name: string; line: string }> = {
  spring: { name: 'Spring', line: 'The plunger flies 12% faster' },
  winch: { name: 'Winch', line: 'The plunger is back 16% sooner' },
  watch: { name: 'Pocket watch', line: '4 more seconds at the start' },
  tip: { name: 'Tip Jar', line: '+20% pay from animals & orders' },
  lucky: { name: 'Lucky Shoe', line: 'More golden animals & longer power-ups' },
};
export const HEADS: Record<HeadId, { price: number; name: string; line: string }> = {
  classic: { price: 0, name: 'Classic', line: 'Good old rubber' },
  wide: { price: 1200, name: 'Wide Mouth', line: 'Grabs wider, flies slower' },
  magnet: { price: 2000, name: 'Coin Magnet', line: 'Pulls nearby coins in & +50% coin value' },
  toffee: { price: 3000, name: 'Toffee', line: 'One yank less, but sticky when wrong' },
};
/** Each unlockable gun brings its own model, rope, sounds and a fun signature perk. */
export const GUNS: Record<GunId, { price: number; name: string; line: string; rope: 'rope' | 'licorice' | 'chain' }> = {
  red: { price: 0, name: 'Old Red', line: 'Rubber and rope', rope: 'rope' },
  moo: { price: 600, name: 'Moo-zooka', line: 'Moos on yoink · Milk blast calms nearby animals', rope: 'rope' },
  cluck: { price: 1200, name: 'Cluck Cannon', line: 'Squeaks on yoink · +15% faster plunger shots', rope: 'rope' },
  trombone: { price: 2000, name: 'Slide Trombone', line: 'Plays brass · Blast stuns nearby animals', rope: 'rope' },
  sweet: { price: 3000, name: 'Sweet Tooth', line: 'Pops & crunches · +$12 candy bonus per catch', rope: 'licorice' },
  flush: { price: 4500, name: 'Royal Flush', line: 'Flushes on yoink · 15% faster winch & +15% pay', rope: 'chain' },
};
export const ROPES: Record<RopeId, { price: number; name: string }> = { own: { price: 0, name: "The gun's own" }, sausages: { price: 300, name: 'String of sausages' }, scarf: { price: 800, name: 'Knitted scarf' }, lights: { price: 1500, name: 'Fairy lights' } };
export const MAX_LEVEL = UPGRADE_PRICE.length;

const cost = (it: Item): number => (it.tab === 'head' ? HEADS[it.id].price : it.tab === 'gun' ? GUNS[it.id].price : it.tab === 'rope' ? ROPES[it.id].price : 0);
const owns = (s: Save, it: Item): boolean => it.tab !== 'upgrade' && (cost(it) === 0 || s.owned.includes(`${it.tab}:${it.id}`));
/** What it costs now; null when it is yours already, or the upgrade is full. */
export function price(s: Save, it: Item): number | null {
  if (it.tab === 'upgrade') { const l = s.levels[it.id]; return l < MAX_LEVEL ? UPGRADE_PRICE[l] : null; }
  return owns(s, it) ? null : cost(it);
}
/** Pays, owns, equips and stores. False if it is not for sale or you can't afford it. */
export function buy(s: Save, it: Item): boolean {
  const p = price(s, it); if (p === null || s.coins < p) return false; s.coins -= p;
  if (it.tab === 'upgrade') s.levels[it.id]++; else { s.owned.push(`${it.tab}:${it.id}`); equip(s, it); } store(s); return true;
}
/** Only what you own; free ones are always yours. */
export function equip(s: Save, it: Item): boolean {
  if (!owns(s, it)) return false;
  if (it.tab === 'gun') s.gun = it.id; else if (it.tab === 'head') s.head = it.id; else if (it.tab === 'rope') s.rope = it.id; store(s); return true;
}
export interface Effects {
  /** Times the plunger's speed. */ speed: number;
  /** Times the wait for it to come back. */ home: number;
  /** Extra seconds at the start. */ start: number;
  /** Times the aim's kindness. */ forgive: number;
  pullsLess: number;
  /** Seconds a wrong animal hangs on before it wriggles free. */ letGo: number;
  /** Multiplier on animal + order pay (Tip Jar & Royal Flush). */ payMult: number;
  /** Extra golden animal probability (Lucky Shoe). */ goldBonus: number;
  /** Extra seconds power-ups linger in the field (Lucky Shoe). */ powerSec: number;
  /** Coin grab radius multiplier (Coin Magnet head). */ coinReach: number;
  /** Coin value multiplier (Coin Magnet head). */ coinMult: number;
  /** Extra cash per right catch (Sweet Tooth). */ candyBonus: number;
  /** Brass blast stuns nearby grazing animals (Slide Trombone). */ brassStun: boolean;
  /** Milk spray calms nearby animals when yanking (Moo-zooka). */ mooCalm: boolean;
}
export function effects(s: Save): Effects {
  const { spring, winch, watch, tip, lucky } = s.levels, wide = s.head === 'wide', toffee = s.head === 'toffee', magnet = s.head === 'magnet';
  const cluck = s.gun === 'cluck', flush = s.gun === 'flush';
  return {
    speed: (1 + 0.12 * spring) * (wide ? 0.75 : 1) * (cluck ? 1.15 : 1),
    home: (1 - 0.16 * winch) * (flush ? 0.85 : 1),
    start: 4 * watch,
    forgive: wide ? 1.6 : 1,
    pullsLess: toffee ? 1 : 0,
    letGo: toffee ? 3.5 : GUN.letGo,
    payMult: (1 + 0.2 * tip) * (flush ? 1.15 : 1),
    goldBonus: 0.1 * lucky,
    powerSec: 1.4 * lucky,
    coinReach: magnet ? 2.2 : 1,
    coinMult: magnet ? 1.5 : 1,
    candyBonus: s.gun === 'sweet' ? 12 : 0,
    brassStun: s.gun === 'trombone',
    mooCalm: s.gun === 'moo',
  };
}
/** True if the player can currently buy any unmaxed upgrade or unowned head/gun/rope. */
export function canAffordAny(s: Save): boolean {
  const check = (items: Item[]) => items.some((it) => { const p = price(s, it); return p !== null && s.coins >= p; });
  return check((Object.keys(UPGRADES) as Upgrade[]).map((id) => ({ tab: 'upgrade', id })))
    || check((Object.keys(HEADS) as HeadId[]).map((id) => ({ tab: 'head', id })))
    || check((Object.keys(GUNS) as GunId[]).map((id) => ({ tab: 'gun', id })))
    || check((Object.keys(ROPES) as RopeId[]).map((id) => ({ tab: 'rope', id })));
}
/** Nearest Workshop item the player cannot afford yet (for "Only $X more for ..." nudge). */
export function nextGoal(s: Save): { name: string; need: number } | null {
  const all: [Item, string][] = [
    ...(Object.keys(UPGRADES) as Upgrade[]).map((id): [Item, string] => [{ tab: 'upgrade', id }, UPGRADES[id].name]),
    ...(Object.keys(GUNS) as GunId[]).map((id): [Item, string] => [{ tab: 'gun', id }, GUNS[id].name]),
    ...(Object.keys(HEADS) as HeadId[]).map((id): [Item, string] => [{ tab: 'head', id }, HEADS[id].name]),
    ...(Object.keys(ROPES) as RopeId[]).map((id): [Item, string] => [{ tab: 'rope', id }, ROPES[id].name]),
  ];
  let best: { name: string; need: number } | null = null;
  for (const [it, name] of all) {
    const p = price(s, it);
    if (p === null || s.coins >= p) continue;
    const need = p - s.coins;
    if (!best || need < best.need) best = { name, need };
  }
  return best;
}
