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
/** A design never makes you stronger: shape, plunger, rope and sounds only. */
export const GUNS: Record<GunId, { price: number; name: string; line: string; rope: 'rope' | 'licorice' | 'chain' }> = {
  red: { price: 0, name: 'Old Red', line: 'Rubber and rope', rope: 'rope' }, moo: { price: 600, name: 'Moo-zooka', line: 'Moos when you yoink', rope: 'rope' },
  cluck: { price: 1200, name: 'Cluck Cannon', line: 'Squeaks when you yoink', rope: 'rope' }, trombone: { price: 2000, name: 'Slide Trombone', line: 'Plays when you yoink', rope: 'rope' },
  sweet: { price: 3000, name: 'Sweet Tooth', line: 'Pops and crunches', rope: 'licorice' }, flush: { price: 4500, name: 'Royal Flush', line: 'Flushes when you yoink', rope: 'chain' },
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
  /** Multiplier on animal + order pay (Tip Jar). */ payMult: number;
  /** Extra golden animal probability (Lucky Shoe). */ goldBonus: number;
  /** Extra seconds power-ups linger in the field (Lucky Shoe). */ powerSec: number;
  /** Coin grab radius multiplier (Coin Magnet head). */ coinReach: number;
  /** Coin value multiplier (Coin Magnet head). */ coinMult: number;
}
export function effects(s: Save): Effects {
  const { spring, winch, watch, tip, lucky } = s.levels, wide = s.head === 'wide', toffee = s.head === 'toffee', magnet = s.head === 'magnet';
  return {
    speed: (1 + 0.12 * spring) * (wide ? 0.75 : 1),
    home: 1 - 0.16 * winch,
    start: 4 * watch,
    forgive: wide ? 1.6 : 1,
    pullsLess: toffee ? 1 : 0,
    letGo: toffee ? 3.5 : GUN.letGo,
    payMult: 1 + 0.2 * tip,
    goldBonus: 0.1 * lucky,
    powerSec: 1.4 * lucky,
    coinReach: magnet ? 2.2 : 1,
    coinMult: magnet ? 1.5 : 1,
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
