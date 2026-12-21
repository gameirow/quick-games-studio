import * as THREE from 'three';
import './workshop.css';
import { cupAt, dress, drip, wobble, GUN_MODEL, hangingRope, plunger, twinkle, type RopeLook } from './gun.ts';
import { gunModel } from './bodies.ts';
import type { Save } from './rules/save.ts';
import { buy, equip, GUNS, HEADS, MAX_LEVEL, price, ROPES, UPGRADE_PRICE, UPGRADES, type GunId, type HeadId, type Item, type RopeId, type Upgrade } from './rules/shop.ts';
import { play, prepare, setGun, vary } from './sound.ts';

const $ = (id: string) => document.getElementById(id)!, money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
type Tab = Item['tab'];
/** Upgrades first: they are what make the next round better. Guns, heads and ropes are for fun and style. */
const TABS: [Tab, string][] = [['upgrade', 'Upgrades'], ['gun', 'Guns'], ['head', 'Heads'], ['rope', 'Ropes']];
/** Guns with a model so far; the rest show as "?". */
const READY = Object.keys(GUN_MODEL) as GunId[], MODEL = GUN_MODEL;
const list = (tab: Tab): Item[] => (tab === 'gun' ? (Object.keys(GUNS) as GunId[]).map((id) => ({ tab, id })) : tab === 'head' ? (Object.keys(HEADS) as HeadId[]).map((id) => ({ tab, id })) : tab === 'rope' ? (Object.keys(ROPES) as RopeId[]).map((id) => ({ tab, id })) : (Object.keys(UPGRADES) as Upgrade[]).map((id) => ({ tab, id }))) as Item[];
const info = (it: Item): { name: string; line: string } => (it.tab === 'gun' ? GUNS[it.id] : it.tab === 'head' ? HEADS[it.id] : it.tab === 'rope' ? { name: ROPES[it.id].name, line: it.id === 'own' ? 'Each gun comes with its own' : 'Swaps onto any gun' } : UPGRADES[it.id]);

/** The barn workbench: your gun turns slowly in front of the painting, and you spend your coins. */
export class Workshop {
  onPlay: () => void = () => {}; isOpen = false;
  private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50); private back: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null; private art = 16 / 9;
  private stand = new THREE.Group(); private piece = new THREE.Group(); private cup = plunger(); private inner = new THREE.Group(); private rope: THREE.Mesh | null = null; private ropeOn: RopeLook | null = null; private shown: GunId | null = null; private turn = 0; private spin = 0; private time = 0; private kick = 0;
  private tab: Tab = 'gun'; private pick: Item = { tab: 'gun', id: 'red' }; private cash = 0; private save: Save; private built = false;
  constructor(save: Save) {
    this.save = save; this.camera.position.set(0, 0, 4.2);
    this.scene.add(new THREE.HemisphereLight(0xfff2dc, 0x6a4022, 1.6)); const lamp = new THREE.DirectionalLight(0xffd9a0, 2.6); lamp.position.set(-2, 3, 3); this.scene.add(lamp, this.stand); this.stand.add(this.piece);
    $('shopPlay').addEventListener('click', (e) => { (e.currentTarget as HTMLElement).blur(); this.onPlay(); });
    $('buy').addEventListener('click', (e) => { (e.currentTarget as HTMLElement).blur(); this.press(); });
    let drag: number | null = null, x0 = 0; const stage = $('stage');
    stage.addEventListener('pointerdown', (e) => { drag = e.pointerId; x0 = e.clientX; try { stage.setPointerCapture(e.pointerId); } catch { /* ignore */ } });
    stage.addEventListener('pointermove', (e) => { if (e.pointerId !== drag) return; this.spin = (e.clientX - x0) * 0.012; this.turn += this.spin; x0 = e.clientX; });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) stage.addEventListener(n, (e) => { if (e.pointerId === drag) drag = null; });
  }
  open(): void { this.isOpen = true; this.turn = -0.95; this.spin = 0; this.cash = this.save.coins; this.tab = 'upgrade'; this.pick = list('upgrade').find((it) => { const p = price(this.save, it); return p !== null && p <= this.save.coins; }) ?? list('upgrade')[0]; $('shop').classList.add('show'); $('hud').style.visibility = 'hidden'; void this.build().then(() => this.show(this.save.gun)); this.draw(); }
  close(): void { this.isOpen = false; setGun(this.save.gun); $('shop').classList.remove('show'); $('hud').style.visibility = ''; }
  update(dt: number): void {
    this.time += dt; this.kick = Math.max(0, this.kick - dt * 4); this.spin *= Math.exp(-dt * 3); this.turn += dt * ((Math.PI * 2) / 8) * (Math.abs(this.spin) > 0.002 ? 0 : 1); this.piece.rotation.y = this.turn; drip(this.cup, this.time); twinkle(this.time); wobble(this.cup, this.time, 0.2 + this.kick);
    if (this.cash !== this.save.coins) { const d = this.save.coins - this.cash; this.cash += Math.abs(d) < 2 ? d : d * Math.min(1, dt * 7); $('shopCash').textContent = money(this.cash); }
  }
  render(renderer: THREE.WebGLRenderer): void {
    const w = renderer.domElement.clientWidth || innerWidth, h = renderer.domElement.clientHeight || innerHeight, aspect = w / h, tall = aspect < 1; this.camera.aspect = aspect; this.camera.updateProjectionMatrix();
    if (this.back) { const dist = 10, vh = 2 * Math.tan(THREE.MathUtils.degToRad(17.5)) * (dist + 4.2), vw = vh * aspect, s = Math.max(vw / this.art, vh); this.back.scale.set(s * this.art, s, 1); this.back.position.set(0, tall ? vh * 0.08 : 0, -dist); }
    // the gun floats above the item row: the buttons take the bottom third
    const k = Math.tan(THREE.MathUtils.degToRad(17.5)) * 4.2; this.stand.position.set(0, (tall ? 0.18 : 0.1) * k, -this.kick * this.kick * 0.5); this.stand.scale.setScalar(tall ? 0.55 : 0.8);
    renderer.render(this.scene, this.camera);
  }

  private async build(): Promise<void> {
    if (!this.built) {
      this.built = true;
      void new THREE.TextureLoader().loadAsync('./art/bg-workshop.webp').then((map) => { map.colorSpace = THREE.SRGBColorSpace; const img = map.image as HTMLImageElement; this.art = img.width / img.height; this.back = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, depthWrite: false })); this.back.renderOrder = -1; this.scene.add(this.back); }).catch(() => { this.scene.background = new THREE.Color(0x6b3a22); });
    }
    await this.show(this.save.gun);
  }
  /** Puts a gun on the bench, with the head you have on, centred on its own middle. */
  private async show(id: GunId): Promise<void> {
    const name = MODEL[id]; if (!name || this.shown === id) { this.dressUp(); return; } this.shown = id;
    const model = await gunModel(id, name); if (this.shown !== id) return; /* each load is a fresh copy: a plain clone() would leave the skin on the original bones */ model.rotation.y = Math.PI;
    const inner = this.inner; inner.clear(); this.ropeOn = null; this.cup.position.set(0, 0, -cupAt(id)); dress(this.cup, this.headShown(), id); inner.add(model, this.cup);
    const box = new THREE.Box3().setFromObject(inner), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()); inner.position.sub(c);
    this.piece.clear(); this.piece.add(inner); this.piece.scale.setScalar(1.6 / Math.max(size.x, size.z)); this.piece.rotation.x = 0.12; this.dressUp();
  }
  /** The head and rope on the bench follow what you are looking at, else what you wear. */
  private dressUp(): void {
    dress(this.cup, this.headShown(), this.gunShown()); const look = this.ropeShown(); if (look === this.ropeOn || !this.inner.parent) return; this.ropeOn = look;
    if (this.rope) { this.stand.remove(this.rope); this.rope.geometry.dispose(); (this.rope.material as THREE.Material).dispose(); } this.rope = hangingRope(look, new THREE.Vector3(0, -0.4, 0.3), 0.06); this.stand.add(this.rope); // on the stand, not the turning gun: it always faces you
  }
  private ropeShown(): RopeLook { const r = this.pick.tab === 'rope' ? this.pick.id : this.save.rope, gun = this.pick.tab === 'gun' ? this.pick.id : this.save.gun; return r === 'own' ? GUNS[gun].rope : r; }
  private gunShown(): GunId { return this.pick.tab === 'gun' ? this.pick.id : this.save.gun; }
  /** Tapping a gun fires it once on the bench: its shot, a kick, and one of its launches. */
  private fire(id: GunId): void { setGun(id); void prepare(id).then(() => { if (!this.isOpen || this.gunShown() !== id) return; play('thoomp'); this.kick = 1; setTimeout(() => vary('twang', 1, 0.8), 140); }); }
  private headShown(): HeadId { return this.pick.tab === 'head' ? this.pick.id : this.save.head; }

  private press(): void {
    const it = this.pick, p = price(this.save, it);
    if (p === null) { if (equip(this.save, it)) play('pop', 1.2); }
    else if (buy(this.save, it)) { play('register'); }
    this.dressUp(); this.draw();
  }
  /** Redraws tabs, the row of items, and the line under it. */
  private draw(): void {
    const s = this.save; $('shopCash').textContent = money(this.cash);
    $('tabs').innerHTML = TABS.map(([t, label]) => `<button data-tab="${t}" class="${t === this.tab ? 'on' : ''}">${label}</button>`).join('');
    $('tabs').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { (b as HTMLElement).blur(); this.tab = b.dataset.tab as Tab; this.pick = list(this.tab).find((i) => this.worn(i)) ?? list(this.tab)[0]; play('clack'); if (this.tab !== 'gun') { setGun(this.save.gun); void this.show(this.save.gun); } else if (READY.includes(this.pick.id as GunId)) void this.show(this.pick.id as GunId); this.dressUp(); this.draw(); }));
    const items = list(this.tab);
    $('items').innerHTML = items.map((it, i) => {
      const ready = it.tab !== 'gun' || READY.includes(it.id), p = price(s, it), on = this.worn(it), mine = it.tab === this.pick.tab && it.id === this.pick.id;
      const tag = !ready ? '?' : it.tab === 'upgrade' ? `<span class="pips">${'●'.repeat(s.levels[it.id])}${'○'.repeat(MAX_LEVEL - s.levels[it.id])}</span>` : on ? '✓' : p === null ? 'Yours' : money(p);
      return `<button data-i="${i}" class="${mine ? 'pick' : ''} ${on ? 'worn' : ''} ${ready ? '' : 'soon'}"><b>${ready ? info(it).name : '?'}</b><small>${tag}</small></button>`;
    }).join('');
    $('items').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { (b as HTMLElement).blur(); this.pick = items[+b.dataset.i!]; play('clack', 1.2); if (this.pick.tab === 'gun') { const id = this.pick.id; if (READY.includes(id)) { void this.show(id); this.fire(id); } } else this.dressUp(); this.draw(); }));
    const it = this.pick, ready = it.tab !== 'gun' || READY.includes(it.id), p = price(s, it), b = $('buy') as HTMLButtonElement, d = info(it);
    $('itemName').textContent = ready ? d.name : '?'; $('itemLine').textContent = ready ? d.line : 'Coming soon';
    b.className = ''; b.disabled = false;
    if (!ready) { b.textContent = 'SOON'; b.disabled = true; }
    else if (it.tab === 'upgrade') { if (p === null) { b.textContent = 'FULL'; b.disabled = true; } else if (s.coins < p) { b.textContent = `Need ${money(p - s.coins)} more`; b.className = 'short'; } else b.textContent = `BUY ${money(p)}`; }
    else if (this.worn(it)) { b.textContent = 'EQUIPPED'; b.disabled = true; }
    else if (p === null) b.textContent = 'EQUIP';
    else if (s.coins < p) { b.textContent = `Need ${money(p - s.coins)} more`; b.className = 'short'; }
    else b.textContent = `BUY ${money(p)}`;
    if (it.tab === 'upgrade') $('itemLine').textContent = `${d.line} · level ${s.levels[it.id]} of ${MAX_LEVEL}${s.levels[it.id] < MAX_LEVEL ? `, next ${money(UPGRADE_PRICE[s.levels[it.id]])}` : ''}`;
  }
  private worn(it: Item): boolean { const s = this.save; return it.tab === 'gun' ? s.gun === it.id : it.tab === 'head' ? s.head === it.id : it.tab === 'rope' ? s.rope === it.id : false; }
}
