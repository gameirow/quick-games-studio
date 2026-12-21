import * as THREE from 'three';
import { EYE } from './field.ts';
import { dress, plunger } from './heads.ts';
import { gunModel } from './bodies.ts';
export { dress, plunger };
import type { GunId, HeadId } from './rules/shop.ts';
import { VIEW } from './tuning.ts';

const { degToRad: rad } = THREE.MathUtils, AHEAD = new THREE.Vector3(0, 0, 1), SEG = 28, Q = new THREE.Quaternion();
/** The models built so far. */
export const GUN_MODEL: Partial<Record<GunId, string>> = { red: 'gun-red', moo: 'gun-moo', cluck: 'gun-cluck', trombone: 'gun-trombone', sweet: 'gun-sweet', flush: 'gun-flush' };
/** Bigger guns are shrunk in the hand so none covers more of the field than Old Red. */
const HOLD: Partial<Record<GunId, number>> = { moo: 0.8, cluck: 0.72, trombone: 0.72, sweet: 0.78, flush: 0.85 };
/** How far the gun's mouth is in front of its middle, in model metres: the plunger sits there. */
const FRONT: Partial<Record<GunId, number>> = { moo: 0.36, cluck: 0.46, trombone: 0.49, sweet: 0.42, flush: 0.34 };
/** Where the loaded plunger sits on the unscaled model, for the workshop bench. */
export const cupAt = (id: GunId): number => (FRONT[id] ?? 0.33) + 0.38;
let noteMap: THREE.CanvasTexture | null = null;
/** A music note to trail the trombone's plunger. */
function noteSprite(): THREE.Sprite {
  if (!noteMap) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!; g.font = 'bold 54px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = '#5a0f1c'; g.strokeText('\u266A', 32, 34); g.fillStyle = '#ffe9a8'; g.fillText('\u266A', 32, 34); noteMap = new THREE.CanvasTexture(c); noteMap.colorSpace = THREE.SRGBColorSpace; }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: noteMap, transparent: true, depthWrite: false })); s.scale.setScalar(0.5); s.visible = false; return s;
}
/** Teats flop about after a yank, and a little while flying. */
export function wobble(g: THREE.Group, time: number, shake: number): void {
  const u = g.getObjectByName('teats'); if (!u) return; u.children.forEach((h, i) => { const t = h.children[0]; t.rotation.x = Math.PI / 2 + Math.sin(time * 23 + i * 1.7) * shake * 0.6; t.rotation.y = Math.cos(time * 19 + i) * shake * 0.4; });
}
/** Toffee drips slowly off the rim, falls, and starts again. */
export function drip(g: THREE.Group, time: number): void {
  const d = g.getObjectByName('drip'); if (!d) return; const u = (time / 2.4) % 1, fall = Math.max(0, u - 0.7) / 0.3; d.position.set(0.12, -0.2 - u * 0.05 - fall * fall * 0.9, 0.02); d.scale.set(1, 1 + u * 0.8, 1); d.visible = fall < 0.95;
}
export type RopeLook = 'rope' | 'licorice' | 'chain' | 'sausages' | 'scarf' | 'lights';
/** How wide each rope is next to plain rope, and how long one repeat of its pattern is, in rope widths. */
const ROPE_SIZE: Record<RopeLook, { wide: number; tile: number }> = { rope: { wide: 1, tile: 2 }, licorice: { wide: 1.1, tile: 2 }, chain: { wide: 1.4, tile: 1.6 }, sausages: { wide: 1.8, tile: 2.2 }, scarf: { wide: 2, tile: 1.5 }, lights: { wide: 1.6, tile: 3 } };
const looks = new Map<RopeLook, THREE.CanvasTexture>(), models: Record<string, Promise<THREE.Object3D>> = {};
/** One repeat of each rope, drawn at start: u runs along the rope, v across it. Fairy lights have two frames, top and bottom half, for the twinkle. */
function ropeMap(look: RopeLook): THREE.CanvasTexture {
  const had = looks.get(look); if (had) return had;
  const c = document.createElement('canvas'), W = 64, H = look === 'lights' ? 64 : 32; c.width = W; c.height = H; const g = c.getContext('2d')!;
  const twist = (base: string, dark: string, shine: string) => { g.fillStyle = base; g.fillRect(0, 0, W, H); g.lineWidth = 7; for (let x = -H; x < W + H; x += 16) { g.strokeStyle = dark; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + H, H); g.stroke(); g.strokeStyle = shine; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 6, 0); g.lineTo(x + 6 + H, H); g.stroke(); g.lineWidth = 7; } };
  if (look === 'rope') twist('#d8b07a', '#a8783e', '#f0d4a0');
  else if (look === 'licorice') twist('#2a1d1f', '#0d0809', '#6a4a52');
  else if (look === 'chain') { g.fillStyle = '#9a6e14'; g.fillRect(0, 12, W, 8); g.lineWidth = 9; g.strokeStyle = '#e2b23a'; g.beginPath(); g.ellipse(20, 16, 14, 10, 0, 0, Math.PI * 2); g.stroke(); g.strokeStyle = '#fff0a0'; g.lineWidth = 3; g.beginPath(); g.ellipse(20, 13, 12, 7, 0, Math.PI * 1.1, Math.PI * 1.8); g.stroke(); g.fillStyle = '#c8941e'; g.fillRect(36, 10, 28, 12); g.fillStyle = '#ffe080'; g.fillRect(36, 10, 28, 3); }
  else if (look === 'sausages') { g.fillStyle = '#d9c9a8'; g.fillRect(0, 15, W, 2); const grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, '#e48a6a'); grd.addColorStop(0.45, '#b4503a'); grd.addColorStop(1, '#7a2e22'); g.fillStyle = grd; g.beginPath(); g.ellipse(32, 16, 27, 15, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#f6b49866'; g.beginPath(); g.ellipse(28, 9, 16, 3, 0, 0, Math.PI * 2); g.fill(); }
  else if (look === 'scarf') { const band = ['#d8382e', '#f4efe2', '#3f8f3c', '#f4efe2']; for (let i = 0; i < 4; i++) { g.fillStyle = band[i]; g.fillRect(i * 16, 0, 16, H); } g.strokeStyle = '#0003'; g.lineWidth = 1.5; for (let x = 0; x < W; x += 6) for (let y = 0; y < H; y += 6) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 4); g.lineTo(x + 6, y); g.stroke(); } }
  else { const bulbs = ['#ff4d4d', '#ffd23a', '#4dd2ff', '#7dff6a']; for (const half of [0, 1]) { const y0 = half * 32; g.fillStyle = '#2a5a24'; g.fillRect(0, y0 + 11, W, 10); for (let i = 0; i < 2; i++) { const on = (i + half) % 2 === 0, x = 16 + i * 32; g.fillStyle = '#2b2b2b'; g.fillRect(x - 4, y0 + 2, 8, 6); g.beginPath(); g.ellipse(x, y0 + 17, 10, 14, 0, 0, Math.PI * 2); g.fillStyle = '#3a3a34'; g.fill(); g.globalAlpha = on ? 1 : 0.4; g.fillStyle = bulbs[(i * 2 + half) % 4]; g.fill(); g.globalAlpha = 1; if (on) { g.fillStyle = '#ffffffcc'; g.beginPath(); g.ellipse(x - 3, y0 + 12, 3, 5, 0, 0, Math.PI * 2); g.fill(); } } } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; if (look === 'lights') t.repeat.y = 0.5; looks.set(look, t); return t;
}
const ropeMaterial = (look: RopeLook) => new THREE.MeshBasicMaterial({ map: ropeMap(look), side: THREE.DoubleSide, fog: false, alphaTest: 0.5, transparent: false });
/** The fairy lights swap frames a few times a second. */
export function twinkle(time: number): void { const t = looks.get('lights'); if (t) t.offset.y = Math.floor(time * 2.5) % 2 ? 0.5 : 0; }
/** A rope hanging off the workshop bench: a flat strip facing the camera, from under the gun down out of sight, like the rope in play. */
export function hangingRope(look: RopeLook, from: THREE.Vector3, width = 0.05): THREE.Mesh {
  const w = width * ROPE_SIZE[look].wide, curve = new THREE.CatmullRomCurve3([from.clone(), from.clone().add(new THREE.Vector3(0.12, -0.25, 0)), from.clone().add(new THREE.Vector3(0.1, -0.7, 0)), from.clone().add(new THREE.Vector3(0.22, -1.6, 0))]);
  const n = 48, pts = curve.getSpacedPoints(n), pos: number[] = [], uv: number[] = [], idx: number[] = [], side = new THREE.Vector3(); let along = 0;
  for (let i = 0; i <= n; i++) {
    const p = pts[i], q = pts[Math.min(n, i + 1)], o = pts[Math.max(0, i - 1)]; side.set(-(q.y - o.y), q.x - o.x, 0).normalize().multiplyScalar(w / 2); if (i) along += p.distanceTo(pts[i - 1]) / (w * ROPE_SIZE[look].tile);
    pos.push(p.x + side.x, p.y + side.y, p.z, p.x - side.x, p.y - side.y, p.z); uv.push(along, 1, along, 0); if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); return new THREE.Mesh(geo, ropeMaterial(look));
}
/** The gun in the player's hand, the plunger that leaves it, and the rope between them. */
export class Gun {
  readonly shot = plunger(); recoil = 0; tug = 0; /** How loose the rope hangs. */ slack = 0; /** It hums while something pulls. */ taut = false;
  private hand = new THREE.Group(); private loaded = plunger(); private model: THREE.Object3D; private bell: THREE.Object3D | null = null; private beak: THREE.Object3D | null = null; private bits: Record<string, THREE.Object3D> = {}; private rest: Record<string, THREE.Vector3> = {}; private notes: THREE.Sprite[] = []; private swing = 0; private swingV = 0; private design: GunId = 'red'; private head: HeadId = 'classic'; private muzzle = new THREE.Object3D(); private trigger: THREE.Object3D | null = null; private camera: THREE.PerspectiveCamera;
  private rope: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; private look: RopeLook = 'rope'; private pos = new Float32Array((SEG + 1) * 6); private uvs = new Float32Array((SEG + 1) * 4); private mid = new THREE.Vector3(); private a = new THREE.Vector3(); private b = new THREE.Vector3(); private side = new THREE.Vector3(); private p = new THREE.Vector3();
  static async load(scene: THREE.Scene, camera: THREE.PerspectiveCamera): Promise<Gun> { return new Gun(scene, camera, await gunModel('red', 'gun-red')); }
  private constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera, model: THREE.Object3D) {
    this.camera = camera; this.model = model; for (let i = 0; i < 4; i++) { const n = noteSprite(); this.notes.push(n); scene.add(n); } this.hand.add(this.loaded, this.muzzle); this.fit(model); camera.add(this.hand); scene.add(this.shot); this.shot.visible = false; this.shot.traverse((o) => { o.castShadow = true; });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(this.uvs, 2)); g.setIndex(Array.from({ length: SEG }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
    this.rope = new THREE.Mesh(g, ropeMaterial('rope')); this.rope.frustumCulled = false; this.rope.visible = false; scene.add(this.rope);
  }
  private fit(m: THREE.Object3D): void {
    this.model = m; this.trigger = this.bell = this.beak = null; this.bits = {}; m.rotation.y = Math.PI; m.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.frustumCulled = false; if (o.name === 'trigger') this.trigger = o; if (o.name === 'bell') this.bell = o; if (o.name === 'beak') this.beak = o; if (['slide', 'globe', 'lid', 'lever'].includes(o.name)) { this.bits[o.name] = o; this.rest[o.name] ??= o.position.clone(); } }); this.hand.add(m);
    const h = HOLD[this.design] ?? 1, front = (FRONT[this.design] ?? 0.33) * h; m.scale.setScalar(h); this.muzzle.position.z = -(front + 0.05); this.loaded.position.z = -(front + 0.38);
  }
  /** Swaps the rope's look: the texture and how wide it hangs. */
  setRope(look: RopeLook): void { this.look = look; this.rope.material.map = ropeMap(look); this.rope.material.needsUpdate = true; }
  /** Swaps the plunger head, on the gun and on the one in flight. */
  setHead(head: HeadId): void { this.head = head; dress(this.shot, head, this.design); dress(this.loaded, head, this.design); }
  /** Swaps the gun in your hand; its model downloads the first time. */
  async setDesign(id: GunId): Promise<void> {
    const name = GUN_MODEL[id]; if (!name || id === this.design) return; this.design = id; const m = await (models[name] ??= gunModel(id, name)); if (this.design !== id) return;
    this.hand.remove(this.model); this.fit(m); this.setHead(this.head);
  }
  /** out: the plunger has left the gun. */
  set out(v: boolean) { this.shot.visible = this.rope.visible = v; this.loaded.visible = !v; }
  get out(): boolean { return this.shot.visible; }
  mouth(out: THREE.Vector3): THREE.Vector3 { return this.muzzle.getWorldPosition(out); }
  /** Points the plunger's stick this way, a little towards the gun with lean. */
  stickTo(way: THREE.Vector3, lean = 0): void { this.shot.quaternion.setFromUnitVectors(AHEAD, way); if (lean) this.shot.quaternion.slerp(Q.setFromUnitVectors(AHEAD, this.mouth(this.p).sub(this.shot.position).normalize()), lean); }
  update(dt: number, time: number, ptr: { x: number; y: number }): void {
    const { camera, hand } = this; this.recoil = Math.max(0, this.recoil - dt * 5); this.tug = Math.max(0, this.tug - dt * 4);
    // the gun keeps its size whatever the zoom
    const z = Math.tan(rad(camera.fov) / 2) / Math.tan(rad(VIEW.fov) / 2), tall = camera.aspect < 1, x = Math.min(0.56, 0.36 * camera.aspect), hum = this.taut ? Math.sin(time * 34) * 0.008 : 0, s = tall ? 0.42 : Math.min(0.56, 0.34 + camera.aspect * 0.13);
    hand.scale.set(z * s, z * s, s); hand.position.set((x + hum) * z, (-0.36 - this.tug * 0.06) * z, -0.98 + this.recoil * 0.12); hand.rotation.set((ptr.y * 0.12 + 0.1 + this.recoil * 0.2) * z, (-ptr.x * 0.2 + 0.42) * z, -0.06); hand.updateMatrixWorld(true);
    if (this.trigger) this.trigger.rotation.x = Math.min(1, this.recoil) * 0.5; drip(this.loaded, time); wobble(this.loaded, time, 0.15 + this.recoil * 0.4); wobble(this.shot, time, 0.25 + this.tug);
    if (this.bell) { if (this.tug > 0.9 && this.swingV >= 0) this.swingV = -7; this.swingV += (-90 * this.swing - 4 * this.swingV + this.recoil * 3) * dt; this.swing += this.swingV * dt; this.bell.rotation.x = this.swing; } // the cowbell swings on every tug
    if (this.beak) this.beak.rotation.x = -Math.min(1, this.recoil) * 0.7; // the chicken's beak drops open as it fires
    const { slide, globe, lid, lever } = this.bits, kick = Math.min(1, this.recoil);
    if (slide) slide.position.z = this.rest.slide.z - this.tug * 0.14 + kick * 0.1; // the trombone's slide shoots out on the shot and pulls in on each yank
    if (globe) { const j = 1 + Math.sin(time * 31) * kick * 0.14; globe.scale.set(1 / Math.sqrt(j), j, 1 / Math.sqrt(j)); } // the gumball globe jiggles
    if (lid) lid.rotation.x = -kick * 0.9; // the toilet lid flaps open
    if (lever) lever.rotation.x = (this.tug + kick) * 0.5; // and the flush lever goes down
    const music = this.out && this.design === 'trombone'; this.notes.forEach((n, i) => { n.visible = music; if (!music) return; const u = (time * 1.3 + i / 4) % 1; this.mouth(this.p).sub(this.shot.position).normalize(); n.position.copy(this.shot.position).addScaledVector(this.p, 0.6 + u * 2.2); n.position.y += 0.35 + Math.sin(u * 9 + i) * 0.25; n.material.opacity = 1 - u; n.scale.setScalar(0.35 + u * 0.3); });
    if (!this.out) return;
    const { a, b, side, p } = this; this.mouth(a); this.shot.updateMatrixWorld(); b.set(0, 0, 0.56).applyMatrix4(this.shot.matrixWorld); side.copy(b).sub(a).cross(p.copy(EYE).sub(b)).normalize(); if (side.lengthSq() < 0.5) side.set(1, 0, 0);
    const len = a.distanceTo(b), thin = rad(camera.fov) * 0.0028, size = ROPE_SIZE[this.look]; let along = 0; twinkle(time);
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG, w = Math.sin(Math.PI * u) * this.slack; p.lerpVectors(a, b, u); p.y += Math.sin(u * 16 - time * 30) * w * Math.min(1.1, len * 0.02) - w * len * 0.015; p.x += Math.cos(u * 13 - time * 26) * w * Math.min(1, len * 0.018); if (this.taut) p.y += Math.sin(time * 90 + u * 9) * Math.sin(Math.PI * u) * 0.03;
      // the width never drops below a sliver of the screen; the pattern repeats every few widths, so it keeps its shape however far
      const h = Math.max(0.013 * z, p.distanceTo(EYE) * thin) * size.wide;
      if (i) along += this.mid.set(this.pos[i * 6 - 6] + this.pos[i * 6 - 3], this.pos[i * 6 - 5] + this.pos[i * 6 - 2], this.pos[i * 6 - 4] + this.pos[i * 6 - 1]).multiplyScalar(0.5).distanceTo(p) / (2 * h * size.tile);
      const u4 = i * 4, p6 = i * 6;
      this.uvs[u4] = along; this.uvs[u4 + 1] = 1; this.uvs[u4 + 2] = along; this.uvs[u4 + 3] = 0;
      this.pos[p6] = p.x + side.x * h; this.pos[p6 + 1] = p.y + side.y * h; this.pos[p6 + 2] = p.z + side.z * h;
      this.pos[p6 + 3] = p.x - side.x * h; this.pos[p6 + 4] = p.y - side.y * h; this.pos[p6 + 5] = p.z - side.z * h;
    }
    this.rope.geometry.getAttribute('position').needsUpdate = true; this.rope.geometry.getAttribute('uv').needsUpdate = true;
  }
}
