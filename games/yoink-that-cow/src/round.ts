import * as THREE from 'three';
import type { Aim, Look } from './aim.ts';
import { Animal } from './animal.ts';
import { EYE, PEN, type Field } from './field.ts';
import { groundY } from './ground.ts';
import type { Gun } from './gun.ts';
import type { Hud } from './hud.ts';
import { NightTorch } from './night.ts';
import { gild, type Hit, type PickupsView } from './pickups3d.ts';
import type { Puffs } from './puffs.ts';
import type { RigSource } from './rig.ts';
import { ICON, NAME, NEW_SPECIES_BONUS, OPEN, RULE, SPECIES_INFO, SPECIES_TOTAL, kinds, picks, type PlaceId } from './rules/places.ts';
import { advanceChores, choreMultiplier } from './rules/chores.ts';
import { CLOCK, ORDER_PRIZE, Round, SPEED_ORDER, type Kind } from './rules/orders.ts';
import { tally } from './rules/pay.ts';
import { Pickups, type Spawn } from './rules/pickups.ts';
import { bank, loadGame, store } from './rules/save.ts';
import { canAffordAny, effects, GUNS, nextGoal, type Effects } from './rules/shop.ts';
import { card, fanfare, ladder, play, setGun, setPlace, vary } from './sound.ts';
import { CLOSE, CROWD, FUNNY, GUN, PICKUP, VIEW, WEIGHT } from './tuning.ts';

type Mode = 'aim' | 'shot' | 'home' | 'hooked' | 'reel';
/** An animal on its way to the pen or in it. */
// A pen intruder knocks out either one catch or the whole current order.
const intruders: Partial<Record<Kind, number>> = {
  goat: 1, monkey: 1, bull: Infinity, polar: Infinity, lion: Infinity, trex: Infinity, keeper: Infinity,
};
interface Guest { a: Animal; /** The board asked for it. */ wanted: boolean; /** Counted in this order: a goat can knock it out. */ scored: boolean; leaving: boolean; size: number; /** Golden: pays five times, never wrong. */ gold?: boolean; /** Plunged right on the head/snout for +50% snoot bonus. */ head?: boolean }
interface Parts { src: RigSource[]; scene: THREE.Scene; camera: THREE.PerspectiveCamera; aim: Aim; gun: Gun; hud: Hud; puffs: Puffs; land: Field; picks: PickupsView }
const { clamp, degToRad: rad, radToDeg: deg } = THREE.MathUtils, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();

/** One player, one place, round after round. */
export class Game {
  readonly save = loadGame(); private fx: Effects = effects(this.save); /** Called when a new round is set up: the workshop closes. */ onRestart: () => void = () => {};
  rules = new Round(Math.random); readonly field: Animal[] = []; readonly guests: Guest[] = []; mode: Mode = 'aim'; shots = 0; pickups = new Pickups(Math.random); private gold: { a: Animal; id: number } | null = null; private glitter = 0;
  private spare: Animal[] = []; private coming: { kind: Kind; t: number }[] = []; private hooked: Animal | null = null; private t = 0; private time = 0; private freeze = 0; private shake = 0; private stink = 0; private slime = 0; private snow = 0; private poop = 0; private boo = 0; /** When this round was set up, for the swamp's fog banks. */ private born = 0; private over = 0; private beat = 0; private second = 99; private eventIn = 8; private quakeLeft = 0; private powersHit = 0;
  private dir = new THREE.Vector3(); private from = new THREE.Vector3(); private flown = 0; private missed = false; private p: Parts; private torch: NightTorch;
  constructor(p: Parts) {
    this.p = p; p.picks.blocked = p.land.blocked; this.torch = new NightTorch(p.scene); Animal.herd = this.field; p.aim.onFire((ray) => this.fire(ray)); p.aim.onPull(() => this.pull()); p.hud.onAgain = () => this.again(); p.hud.onShop = () => { if (this.rules.state === 'over') { this.p.hud.hideResults(); this.onShop(); } }; p.hud.onBeat = card; this.restart();
  }
  /** The results card's Workshop button. */ onShop: () => void = () => {};
  /** A round was banked; caught is what the save held before it, celebrate is true on a new record or 3 stars. */ onFinish: (caughtBefore: number, celebrate?: boolean) => void = () => {};
  again(): void { if (this.rules.state === 'over' && this.over > 0.5) this.restart(); }
  private get place(): PlaceId { return this.save.place as PlaceId; }
  restart(): void {
    Animal.rule = RULE[this.place]; Animal.helmets(this.place === 'moon'); Animal.glows(this.place === 'night' || this.place === 'swamp'); this.torch.setOn(this.place === 'night'); setPlace(this.place); this.p.land.setFogWave(0);
    const { gun, hud } = this.p; for (const a of [...this.field, ...this.guests.map((g) => g.a)]) this.rest(a); this.field.length = this.guests.length = this.coming.length = 0; this.hooked = null; gun.out = gun.taut = false; this.p.aim.setTouchZoom(false); this.set('aim');
    // Prune spare animals from other places so hidden skeletons & GPU bone textures never accumulate across biomes
    const here = new Set(kinds(this.place));
    for (let i = this.spare.length - 1; i >= 0; i--) if (!here.has(this.spare[i].kind)) { this.spare[i].remove(); this.spare.splice(i, 1); }
    this.unGold(); this.fx = effects(this.save); this.pickups = new Pickups(Math.random, { goldBonus: this.fx.goldBonus, lifeBonus: this.fx.powerSec, coinMult: this.fx.coinMult }); this.p.picks.clear(); Animal.stare = 0; void this.p.gun.setDesign(this.save.gun).then(() => this.p.gun.setHead(this.save.head)); setGun(this.save.gun); this.p.gun.setHead(this.save.head); this.p.gun.setRope(this.save.rope === 'own' ? GUNS[this.save.gun].rope : this.save.rope); this.rules = new Round(Math.random, CLOCK.start + this.fx.start, RULE[this.place].want); this.shots = this.stink = this.slime = this.snow = this.poop = this.boo = this.over = this.freeze = this.quakeLeft = this.powersHit = 0; this.eventIn = 7; this.second = 99; this.born = this.time; this.fill(true); hud.hideResults(); hud.cash(0); hud.streak(0); hud.board(this.rules.order, true); this.onRestart();
  }
  private set(m: Mode): void { this.mode = m; this.t = 0; }

  // ---------------------------------------------------------------- animals come and go; nothing is ever built twice
  private enter(kind: Kind, side: boolean): void {
    const i = this.spare.findIndex((a) => a.kind === kind), a = i >= 0 ? this.spare.splice(i, 1)[0] : new Animal(kind, this.p.src.find((q) => q.kind === kind)!, this.p.scene, (what, who) => this.event(what, who));
    a.willSplat = a.flung = false; a.rig.root.visible = true; a.rig.root.scale.setScalar(1); a.placeInField(side); this.field.push(a);
  }
  private rest(a: Animal): void { gild(a.rig.root, false); a.placeInField(); a.rig.root.visible = false; this.spare.push(a); }
  private fill(now: boolean): void {
    Animal.zest = Math.min(1.7, 0.85 + this.rules.level * 0.09); Animal.level = this.rules.level;
    for (const k of kinds(this.place)) { let n = this.field.filter((a) => a.kind === k).length + this.coming.filter((c) => c.kind === k).length; while (n++ < CROWD[k](this.rules.level)) if (now) this.enter(k, false); else this.coming.push({ kind: k, t: 0.2 + Math.random() }); }
  }
  private event(what: string, a: Animal): void {
    const { puffs, gun } = this.p, big = WEIGHT[a.kind], g = this.guests.find((q) => q.a === a), at = C.set(a.pos.x, groundY(a.pos.x, a.pos.z) + 0.3, a.pos.z);
    if (what === 'launch') {
      vary('twang'); vary(`${a.kind}Panic`); vary('whistle', 1.2, 0.6); this.freeze = 0.04; this.shake = 0.5; gun.recoil = 1.6; puffs.burst(at, 12, this.place === 'bay' ? 0xdcf4ff : 0xc8e08a, 0.5 + big * 0.45, 7);
      if (this.fx.brassStun) { Animal.stare = Math.max(Animal.stare, 1.2); puffs.burst(at, 10, 0xffe46a, 0.6, 8); }
      const way = Math.random() < 0.5 ? -1 : 1; for (const o of this.field) if (o !== a && o.pos.distanceTo(a.pos) < (o.kind === a.kind ? 45 : 14)) o.bolt(a.kind === 'cow' && o.kind === 'cow' ? way : undefined); // one cow goes, the herd goes
    } else if (what === 'splat') { vary('splat'); play('squeak'); this.shake = 0.9; this.freeze = 0.06; this.punish(a); }
    else if (what === 'land' || what === 'plant') {
      vary('land', 1.5 - big * 0.6, 0.6 + big * 0.4); puffs.burst(at, Math.round(8 + big * 9), this.place === 'bay' ? 0xdcf4ff : what === 'plant' ? 0x9a6b40 : 0xd2a872, 0.35 + big * 0.5, 4 + big * 4); if (a.flung || !g) return;
      this.shake = Math.max(this.shake, big * 0.6); this.freeze = 0.03; for (const o of this.guests) if (o.a !== a) o.a.startle(0.6 + big);
      if (g.wanted) { this.right(g); if (Math.random() < FUNNY.dazed) setTimeout(() => vary('dazed'), 300); } else if (intruders[a.kind]) { this.punish(a); this.rampage(a); }
    } else if (what === 'drop') play('thud', 1.5, 0.3);
    else if (what === 'unplant') { play('pop', 0.8); puffs.burst(at, 7, 0x8a5c34, 0.45, 6); }
    else if (what === 'penned') { if (g && !g.scored) this.leave(g); }
    else if (what === 'back') { if (g) this.guests.splice(this.guests.indexOf(g), 1); this.field.push(a); }
    else if (what === 'dive' || what === 'surface') { play('dig', 1, 0.35); puffs.burst(at, 8, 0x8a5c34, 0.5, 5); }
  }
  private leave(g: Guest): void { g.leaving = true; this.p.puffs.burst(C.copy(g.a.pos).setY(1), 6, 0xfff2c8, 0.7, 4); }
  private right(g: Guest): void {
    const { rules } = this, { hud, puffs } = this.p, before = rules.animals; ladder(rules.streak); const l = rules.landed(g.a.kind, true, { head: g.head }); if (!l.right) return; g.scored = true;
    const penSpot = C.copy(g.a.pos).setY(1.2);
    if (g.gold) { this.powersHit++; rules.animals += (rules.animals - before) * (PICKUP.goldTimes - 1); hud.float(`x${PICKUP.goldTimes}!`, true, true); play('register', 1.1, 0.8); play('choir'); puffs.burst(penSpot, 14, 0xffd24a, 0.6, 7); }
    else if (l.head) { hud.float(`🎯 SNOOT +$${l.pay}`, true, true); puffs.burst(penSpot, 10, 0xfff09a, 0.5, 6); }
    if (this.fx.candyBonus > 0) { rules.animals += this.fx.candyBonus; puffs.burst(penSpot, 7, 0xff80c8, 0.45, 5); }
    const sp = SPECIES_INFO[g.a.kind];
    if (sp && !this.save.seen.includes(g.a.kind)) {
      this.save.seen.push(g.a.kind); store(this.save);
      rules.animals += NEW_SPECIES_BONUS;
      play('chime', 1.15, 0.8);
      hud.banner(`✨ NEW! ${sp[0]} ${sp[1]} (${this.save.seen.length}/${SPECIES_TOTAL}) +$${NEW_SPECIES_BONUS}`, 'new', 1800);
    }
    if (l.buzzer) { play('register', 1.15, 0.85); hud.banner('⏱️ BUZZER BEATER! +$50', 'fever', 1600); }
    else if (l.feverStart) { fanfare(); play('shimmer', 1.1, 0.8); hud.banner('🔥 YOINK FEVER! 1-TAP · 2× CASH!', 'fever', 1750); puffs.burst(C.set(PEN.x, 1.8, PEN.z), 18, 0xffb81c, 0.8, 9); }
    this.cash(); hud.streak(rules.streak, rules.fever);
    if (!l.orderDone) { hud.board(rules.order); return; }
    const bonusS = Math.round(l.bonusTime);
    if (bonusS >= 1) hud.float(`+${bonusS}s`, true);
    fanfare();
    puffs.burst(C.set(PEN.x, 1.6, PEN.z), 16, 0xffe066, 0.75, 8);
    if (l.speedOrder) {
      play('register', 1.12, 0.75);
      hud.banner(`⚡ SPEED ORDER #${rules.done}! +$${ORDER_PRIZE + SPEED_ORDER.bonus}${bonusS >= 1 ? ` · +${bonusS}s` : ''}`, 'gold', 1550);
    } else if (!l.feverStart && !l.buzzer) {
      hud.banner(`✅ ORDER #${rules.done}! +$${ORDER_PRIZE}${bonusS >= 1 ? ` · +${bonusS}s` : ''}`, 'gold', 1350);
    }
    for (const q of this.guests) if (q.scored) { q.scored = false; if (q.a.state === 'pen') this.leave(q); } // the rest leave once they are back on their feet
    this.fill(false); hud.board(rules.order, true);
  }
  private cash(): void {
    const r = this.rules, k = this.pickups, payMult = this.fx.payMult * choreMultiplier(this.save.choresDone);
    this.p.hud.cash(tally({ animals: r.animals, orders: r.orders, right: r.right, wrong: r.wrong, coins: k.coins, payMult }).total);
  }
  // ---------------------------------------------------------------- coins and power-ups
  private grab(h: Hit): void {
    const e = this.pickups.take(h.s.id); if (e?.kind !== 'coin') return; play('coin', 1 + h.s.slot * 0.09, 0.8); this.p.puffs.burst(h.at, 6, 0xffd34a, 0.35, 4); this.cash();
    if (e.pay > PICKUP.coin) { play('register'); this.p.hud.float(`+$${e.pay}`, true, true); }
  }
  /** Power-ups work at once; the plunger comes straight home. */
  private power(h: Hit): void {
    const e = this.pickups.take(h.s.id), { puffs, hud } = this.p; this.home(false); if (!e) return; this.powersHit++; this.freeze = 0.05; this.shake = Math.max(this.shake, 0.4);
    if (e.kind === 'clock') { this.rules.addTime(e.seconds); hud.float(`+${e.seconds}s`, true); play('windup'); puffs.burst(h.at, 10, 0xfff2c8, 0.5, 6); }
    else if (e.kind === 'bell') { Animal.stare = e.seconds + this.fx.powerSec * 0.5; play('cowbell'); puffs.burst(h.at, 8, 0xffe08a, 0.45, 5); }
    else if (e.kind === 'hay') this.boom(h.at, e.radius);
  }
  /** Hay bomb: wanted animals nearby rain into the pen while the order needs them; the rest tumble. Nothing here is wrong. */
  private boom(at: THREE.Vector3, radius: number): void {
    const { puffs } = this.p; play('hayBoom'); this.shake = 1; this.freeze = 0.07; puffs.burst(at, 26, 0xe8c25a, 1.4, 15); puffs.burst(at, 8, 0x9a8a70, 1.8, 6);
    for (const a of this.field.filter((q) => (q.state === 'graze' || q.state === 'hide') && q.pos.distanceTo(at) < radius)) {
      const wanted = this.rules.yoinked(a.kind), gold = this.gold?.a === a; if (gold) { this.pickups.take(this.gold!.id); this.gold = null; } this.field.splice(this.field.indexOf(a), 1); this.guests.push({ a, wanted, scored: false, leaving: false, size: 1, gold: gold && wanted });
      if (wanted) { this.coming.push({ kind: a.kind, t: 1.3 }); a.blast(); } else { if (gold) gild(a.rig.root, false); a.knockOver(at); }
    }
  }
  /** A golden animal: one the board wants, while it lasts. */
  private goldFor(s: Spawn): void {
    const c = this.field.filter((a) => a.state === 'graze' && this.rules.wants(a.kind) && a.pos.z > -90), a = c[Math.floor(Math.random() * c.length)]; if (!a) { this.pickups.take(s.id); return; }
    this.gold = { a, id: s.id }; gild(a.rig.root, true); play('shimmer'); this.p.puffs.burst(C.copy(a.pos).setY(groundY(a.pos.x, a.pos.z) + 1.5), 10, 0xffd24a, 0.6, 5);
  }
  private unGold(): void { if (this.gold) { gild(this.gold.a.rig.root, false); this.pickups.take(this.gold.id); this.gold = null; } }
  private pickupsStep(dt: number): void {
    const { picks, puffs } = this.p; Animal.stare = Math.max(0, Animal.stare - dt);
    if (this.rules.state === 'run' && this.rules.clock > 0) { const born = this.pickups.tick(dt); picks.sync(this.pickups.live, born); for (const s of born) if (s.kind === 'gold') this.goldFor(s); }
    picks.update(dt, this.time); const g = this.gold; if (!g) return;
    if (!this.field.includes(g.a)) return; if (!this.pickups.live.some((s) => s.id === g.id) || !this.rules.wants(g.a.kind)) { this.unGold(); return; }
    gild(g.a.rig.root, true, this.time); if ((this.glitter -= dt) <= 0) { this.glitter = 0.35; puffs.burst(C.copy(g.a.pos).setY(g.a.rig.root.position.y + g.a.rig.mid * 1.6), 2, 0xffe27a, 0.3, 2); }
  }
  private punish(a: Animal): void {
    if (this.rules.state !== 'run') return; this.rules.landed(a.kind, false); this.cash(); this.p.hud.streak(0); this.p.hud.float(`-${CLOCK.penalty}s`, false); this.p.hud.shakeClock(); vary('wrong');
    if (a.kind === 'skunk') { this.stink = 1; play('spray'); play('raspberry', 1, 0.8); }
    else if (a.kind === 'alien') { this.slime = 1; play('slime'); play('alien', 1.15, 0.85); }
    else if (a.kind === 'pigeon') { this.poop = 1; play('raspberry'); play('pigeon'); }
    else if (a.kind === 'ghost') { this.boo = 1; play('ghost'); play('theremin'); }
    else if (a.kind === 'yeti') { this.snow = 1; play('smash', 1.3, 0.7); play('yeti', 1.1, 0.8); }
  }
  /** Only catches from the unfinished order can be lost. */
  private rampage(a: Animal): void {
    const clear = intruders[a.kind] === Infinity; play(clear ? 'smash' : 'thud'); if (a.kind === 'bull') play('strike'); play(a.kind); this.shake = clear ? 1 : 0.6;
    for (const k of this.rules.knockOut(intruders[a.kind] ?? 0)) { const g = this.guests.find((q) => q.scored && q.a.kind === k); if (!g) continue; g.scored = false; this.p.puffs.burst(C.copy(g.a.pos).setY(1), 8, 0xd2a872, 0.8, 6); g.a.fling(); vary(`${k}Panic`, 1, 0.7); } this.p.hud.board(this.rules.order);
  }

  // ---------------------------------------------------------------- the shot and the yank
  private splatting(): boolean { return this.guests.some((g) => g.a.state === 'splat'); }
  private loaded(): boolean { return this.mode === 'aim' && this.rules.state !== 'over'; }
  private fire(ray: THREE.Ray): void {
    const { gun } = this.p; if (!this.loaded() || this.splatting() || (this.rules.state === 'run' && this.rules.clock <= 0)) return; this.rules.start(); this.shots++;
    this.dir.copy(ray.direction); gun.mouth(this.from).sub(EYE); this.flown = 0; gun.out = true; gun.shot.position.copy(this.from).add(EYE); gun.slack = 1; gun.recoil = 1; this.shake = Math.max(this.shake, 0.15); play('thoomp'); this.set('shot');
  }
  /** Flies straight where you aimed and grabs whatever it meets first. Trees count. */
  private fly(dt: number): void {
    const a0 = this.flown, { dir } = this, { gun, aim, puffs } = this.p, who = aim.touch ? 'touch' : 'mouse', soft = GUN.forgive[who] * this.fx.forgive, more = GUN.forgivePerM[who] * this.fx.forgive; this.flown += GUN.speed * this.fx.speed * dt; let best: Animal | null = null, part: 'body' | 'head' = 'body', near = Infinity;
    for (const a of this.field) if (a.state === 'graze') for (const s of a.spheres()) {
      const along = A.copy(s.c).sub(EYE).dot(dir), q = clamp(along, a0, this.flown); if (Math.abs(q - along) > s.r || along >= near) continue;
      if (B.copy(dir).multiplyScalar(q).add(EYE).distanceTo(s.c) < s.r + soft + along * more) { best = a; part = s.part; near = along; }
    }
    const at = A.copy(dir).multiplyScalar(this.flown).add(EYE), stop = this.flown > GUN.reach || at.y < groundY(at.x, at.z) || this.p.land.blocked(at) || this.p.land.blocked(B.copy(dir).multiplyScalar((a0 + this.flown) / 2).add(EYE));
    gun.shot.position.copy(at).addScaledVector(this.from, Math.max(0, 1 - this.flown / 30)); gun.stickTo(B.copy(dir).negate()); gun.shot.scale.setScalar(0.7 + Math.min(1, this.flown / 60) * 1.3);
    let hit: Hit | null = null; for (const h of this.p.picks.hits(dir, a0, this.flown, soft, more, this.fx.coinReach)) { if (h.along >= near) break; if (h.s.kind === 'coin') this.grab(h); else { hit = h; break; } }
    if (hit) this.power(hit); else if (best) this.hook(best, part); else if (stop) { play('miss'); this.rules.missed(); this.p.hud.streak(0); puffs.burst(gun.shot.position, 6, 0xb5d872, 0.5, 3); for (const o of this.field) if (o.pos.distanceTo(gun.shot.position) < 10) o.bolt(); this.home(true); }
  }
  private home(missed: boolean): void { this.missed = missed; this.from.copy(this.p.gun.shot.position); this.p.gun.taut = false; this.set('home'); }
  private hook(a: Animal, part: 'body' | 'head'): void {
    this.hooked = a;
    const snoot = part === 'head' && this.rules.wants(a.kind);
    const less = this.rules.fever > 0 ? 99 : this.fx.pullsLess + (snoot ? 1 : 0);
    a.hook(part, less); vary('stick'); play(a.kind, snoot ? 1.45 : 1.25, 0.9);
    if (snoot) { play('pop', 1.65, 0.7); this.p.puffs.burst(a.grip(A), 9, 0xffe87a, 0.45, 5); }
    else this.p.puffs.burst(a.grip(A), 5, 0xffffff, 0.3, 3);
    this.freeze = 0.05; this.shake = 0.3; this.p.gun.taut = true; this.set('hooked');
  }
  private pull(): boolean {
    const a = this.hooked, { gun } = this.p; if (this.mode !== 'hooked' || !a) return false; if (a.state !== 'hooked') return true; // still skidding: the press is used up, so it can't fire later
    const last = a.pull(); gun.recoil = 1.2; gun.tug = 1; this.shake = Math.max(this.shake, 0.35); this.t = 0;
    if (this.fx.mooCalm) { this.p.puffs.burst(gun.shot.position, 7, 0xfdfbf2, 0.3, 4); Animal.stare = Math.max(Animal.stare, 0.85); } // Moo-zooka milk squirt calms nearby animals
    if (!last) { vary('tug', 1 + 0.14 * (3 - a.pullsLeft)); this.p.puffs.burst(A.set(a.pos.x, groundY(a.pos.x, a.pos.z) + 0.3, a.pos.z), this.place === 'bay' ? 12 : 8, this.place === 'bay' ? 0xdcf4ff : 0xc8e08a, 0.6, 5); return true; }
    const wanted = this.rules.yoinked(a.kind), gold = this.gold?.a === a; if (gold) { this.pickups.take(this.gold!.id); this.gold = null; } a.willSplat = !gold && !wanted && !intruders[a.kind]; vary('creak'); this.field.splice(this.field.indexOf(a), 1); this.guests.push({ a, wanted, scored: false, leaving: false, size: 1, gold: gold && wanted, head: a.hit === 'head' }); this.coming.push({ kind: a.kind, t: 1.3 }); this.set('reel'); return true;
  }
  private release(): void { if (!this.hooked) return; this.hooked = null; play('pop', 1.2, 0.6); this.home(false); }
  private finish(): void {
    if (this.hooked) { const a = this.hooked, loose = this.mode === 'hooked'; this.release(); if (loose) a.free(); } this.p.aim.cancel(); this.p.aim.setTouchZoom(false); this.over = 0; play('gong');
    this.unGold(); this.p.picks.clear(); Animal.stare = 0; this.p.hud.streak(0);
    const r = this.rules, k = this.pickups;
    const payMult = this.fx.payMult * choreMultiplier(this.save.choresDone);
    const t = tally({ animals: r.animals, orders: r.orders, right: r.right, wrong: r.wrong, coins: k.coins, payMult });
    const before = this.save.caught, b = bank(this.save, this.save.place, t);
    const ch = advanceChores(this.save.chores, this.save.choresDone, {
      right: r.right, wrong: r.wrong, orders: r.done, coins: k.grabbed,
      maxStreak: r.maxStreak, powers: this.powersHit, giraffes: r.byKind.giraffe ?? 0,
    });
    if (ch.rewardCoins > 0 || ch.choresDone !== this.save.choresDone) {
      this.save.coins += ch.rewardCoins;
      this.save.choresDone = ch.choresDone;
    }
    store(this.save);
    const shopReady = canAffordAny(this.save);
    let nudge = '';
    const nextLocked = picks(this.save.place, this.save.caught, this.save.best).find((p) => p.locked);
    if (nextLocked && OPEN[nextLocked.id] - this.save.caught <= 12) {
      const rem = OPEN[nextLocked.id] - this.save.caught;
      nudge = `${ICON[nextLocked.id]} Only ${rem} more catch${rem === 1 ? '' : 'es'} to unlock ${NAME[nextLocked.id]}!`;
    } else if (!shopReady) {
      const goal = nextGoal(this.save);
      if (goal && goal.need <= 450) nudge = `⚡ Only $${goal.need.toLocaleString('en-US')} more for ${goal.name}!`;
    }
    this.p.hud.results(r, t, b.starPrize, b.record, this.save.coins, k.grabbed, k.coins, {
      chores: this.save.chores, completed: ch.completed, chorePrize: ch.rewardCoins,
      choreMult: choreMultiplier(this.save.choresDone), shopReady, first: before === 0,
      nudge, species: { count: this.save.seen.length, total: SPECIES_TOTAL },
    });
    this.onFinish(before, b.record || t.stars === 3);
  }

  // ---------------------------------------------------------------- frame
  /** Follows the animal on the rope; null: the player looks where they like. */
  private look(): Look | null {
    const a = this.hooked, { aspect } = this.p.camera; if (!a || (this.mode !== 'hooked' && this.mode !== 'reel')) return null; const flying = a.state === 'fly', tall = aspect < 1, size = CLOSE[a.kind];
    const c = A.copy(a.rig.root.position); c.y += a.rig.mid * (a.kind === 'giraffe' && !flying ? 1.5 : 1.15); const d = c.sub(EYE).length(), up = Math.atan2(c.y, Math.hypot(c.x, c.z));
    return { yaw: Math.atan2(-c.x, -c.z), pitch: !flying ? up : a.willSplat ? up * (1 - clamp(a.t * 1.2, 0, 1)) : up - 0.06, fov: flying ? clamp(deg(2 * Math.atan((size * 1.5) / d)), 18, tall ? VIEW.portraitFov : VIEW.fov) : clamp(deg(2 * Math.atan(size / d / (tall ? aspect * 1.5 : 1) / 2)), 6, 40), speed: flying ? 9 : 13 };
  }
  /** The animal under the crosshair: it gets nervous, and the ring closes. */
  private watched(): Animal | null { const ray = this.p.aim.sight(); for (const a of this.field) if (a.state === 'graze') for (const s of a.spheres()) if (ray.distanceToPoint(s.c) < s.r * 1.15) return a; return null; }

  update(dt: number): void { if (this.freeze > 0) { this.freeze -= dt; return; } const n = dt > 0.036 ? 2 : 1; for (let i = 0; i < n; i++) this.step(dt / n); }
  private step(dt: number): void {
    const { rules } = this, { gun, hud, aim, camera, land, puffs } = this.p; this.time += dt; this.t += dt;
    for (const a of [...this.field]) a.update(dt, this.time);
    for (const g of [...this.guests]) { g.a.update(dt, this.time); if (!g.leaving) continue; g.size -= dt * 3.5; g.a.rig.root.scale.setScalar(Math.max(0.01, g.size)); if (g.size <= 0) { this.guests.splice(this.guests.indexOf(g), 1); this.rest(g.a); } }
    for (let i = this.coming.length - 1; i >= 0; i--) if ((this.coming[i].t -= dt) <= 0) this.enter(this.coming.splice(i, 1)[0].kind, true);
    this.stink = Math.max(0, this.stink - dt / 3.2); this.slime = Math.max(0, this.slime - dt / 2.8); this.snow = Math.max(0, this.snow - dt / 3); this.pickupsStep(dt);
    this.poop = Math.max(0, this.poop - dt / 2.4);
    this.boo = Math.max(0, this.boo - dt / 1.65);
    // place-specific world events: Savanna stampedes, Dino Valley volcano quakes, Haunted Swamp rolling fog
    const rule = Animal.rule;
    if (rules.state === 'run' && (rule.stampede || rule.quake) && (this.eventIn -= dt) <= 0) {
      if (rule.stampede) {
        this.eventIn = 10 + Math.random() * 4; play('rumble', 1.05, 0.7); this.shake = Math.max(this.shake, 0.36);
        const way = Math.random() < 0.5 ? -1 : 1;
        for (const a of this.field) if (a.state === 'graze') { a.bolt(way); puffs.burst(C.set(a.pos.x, groundY(a.pos.x, a.pos.z) + 0.3, a.pos.z), 4, 0xe8c474, 0.5, 4); }
      } else if (rule.quake) {
        this.eventIn = 7 + Math.random() * 4; this.quakeLeft = 1.6; play('rumble', 0.82, 0.85);
        for (const a of this.field) a.quakePop();
      }
    }
    if (this.quakeLeft > 0) { this.quakeLeft = Math.max(0, this.quakeLeft - dt); this.shake = Math.max(this.shake, 0.32); }
    if (rule.fogWave) { // a fog bank every 22 s from 6 s in: rolls in over 2 s, stays thick for 5, lifts over 2, then 13 s clear
      const age = this.time - this.born, k = age < 6 ? 0 : (age - 6) % 22; land.setFogWave(THREE.MathUtils.smoothstep(k, 0, 2) * (1 - THREE.MathUtils.smoothstep(k, 7, 9)));
    }

    const before = rules.state; rules.tick(dt); const s = Math.ceil(rules.clock), hot = rules.state === 'run' && rules.clock < 10;
    if (hot) { if (s !== this.second) { this.second = s; if (s > 0) play('tick', (s % 2 ? 1 : 0.8) + (10 - s) * 0.04); } this.beat -= dt; if (this.beat <= 0) { play('heart', 1, 0.6 + (10 - rules.clock) * 0.05); this.beat = 0.42 + rules.clock * 0.05; } }
    if (before === 'run' && rules.state === 'over') this.finish(); if (rules.state === 'over') this.over += dt;

    if (this.mode === 'shot') this.fly(dt);
    else if (this.mode === 'home') {
      const w = this.fx.home, u = Math.min(1, Math.max(0, this.t - (this.missed ? 0.1 * w : 0)) / ((this.missed ? 0.34 : 0.2) * w)); gun.mouth(A); gun.shot.position.lerpVectors(this.from, A, u * u); gun.shot.scale.setScalar(1.8 - u * 1.1); gun.slack = 0.6; if (u >= 1) { gun.out = false; gun.recoil = 0.5; play('pop', 1.5, 0.25); this.set('aim'); } // w: the winch brings it home sooner
    }
    const a = this.hooked;
    if (a && (this.mode === 'hooked' || this.mode === 'reel')) {
      a.rig.root.updateMatrixWorld(true); a.grip(gun.shot.position); gun.stickTo(a.gripWay(B), 0.3); gun.shot.scale.setScalar(1.75 * Math.min(1, 0.5 + a.rig.mid * 0.25)); gun.slack += ((a.state === 'fly' ? 0.8 : 0) - gun.slack) * Math.min(1, dt * 12); gun.taut = a.state !== 'fly';
      if (this.mode === 'hooked') { if (a.state === 'hooked' && this.t > this.fx.letGo) { this.release(); a.free(); play(a.kind); } } // wrong one? wait, and it wriggles off
      else if (a.state === 'fly' ? !a.willSplat && a.t > 0.32 : a.state !== 'stretch') this.release(); // the plunger lets go in mid-air, so you can fire again
    }

    const loaded = this.loaded(), T = this.time; aim.update(dt, loaded, this.look(), this.splatting()); this.shake = Math.max(0, this.shake - dt * 2.4);
    const panic = rules.state === 'run' ? clamp((10 - rules.clock) / 8, 0, 1) : 0, sh = this.shake * this.shake * rad(aim.fov) * 0.06 + panic * 0.0012 * (aim.fov / VIEW.fov);
    camera.fov = aim.fov; camera.updateProjectionMatrix(); camera.rotation.set(aim.pitch + Math.sin(T * 71) * sh, aim.yaw + Math.sin(T * 59 + 1) * sh, Math.sin(T * 47) * sh * 0.6); camera.updateMatrixWorld(); this.torch.aim(aim.sight()); land.setPanic(panic); gun.update(dt, T, aim.ptr); puffs.update(dt, camera);

    const w = loaded ? this.watched() : null; if (w && aim.zoomed) w.notice(dt); hud.cross(aim.ptr.x, aim.ptr.y, !aim.touch && !this.hooked && rules.state !== 'over', loaded, !!w); hud.zoomState(aim.isTouchZoomed, aim.touch && loaded && rules.state !== 'over'); hud.clock(rules.clock, hot); hud.streak(rules.streak, rules.fever); hud.mess(this.stink, panic * (0.55 + 0.45 * Math.sin(T * 9)), this.slime, this.snow, this.poop, this.boo);
    if (rules.state === 'ready' && loaded) hud.say(aim.touch ? 'Tap to fire · Drag to look' : 'Hold to zoom, let go to fire'); else if (this.mode === 'hooked' && rules.right + rules.wrong < 3) hud.say(aim.touch ? 'TAP TO YOINK!' : 'CLICK TO YOINK!', true); else hud.say('');
  }

  // ---------------------------------------------------------------- for tests
  info() { const r = this.rules, h = this.hooked; return { state: r.state, clock: +r.clock.toFixed(1), level: r.level, right: r.right, wrong: r.wrong, done: r.done, money: r.animals + r.orders, coins: this.pickups.grabbed, gold: this.gold?.a.kind ?? null, shots: this.shots, mode: this.mode, t: this.t, hooked: h && { kind: h.kind, state: h.state, wanted: r.wants(h.kind) }, order: r.order.map((o) => `${o.kind} ${o.got}+${o.air}/${o.need}`), guests: this.guests.map((g) => `${g.a.kind} ${g.a.state}`), field: this.field.length, spare: this.spare.length }; }
  /** On-screen spot of every animal that can be hit. */
  seen() { return this.field.filter((a) => a.state === 'graze').map((a) => { const c = a.spheres()[0].c, d = c.distanceTo(EYE), hidden = [0.5, 0.65, 0.8, 0.9, 0.97].some((u) => this.p.land.blocked(C.lerpVectors(EYE, c, u))); c.project(this.p.camera); return { a, kind: a.kind, d, hidden, wanted: this.rules.wants(a.kind), x: ((c.x + 1) / 2) * innerWidth, y: ((1 - c.y) / 2) * innerHeight }; }); }
}
