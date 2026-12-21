import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { EYE, type Field } from './field.ts';
import { groundY } from './ground.ts';
import type { Spawn } from './rules/pickups.ts';
import { PICKUP as P } from './tuning.ts';

const { clamp } = THREE.MathUtils, rnd = (a: number, b: number) => a + Math.random() * (b - a), A = new THREE.Vector3(), B = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
/** Height of each power-up's middle above the ground: where the plunger hits it. */
const MID = { clock: 2.05, bell: 2.3, hay: 0.75 } as const;
type Power = keyof typeof MID;
interface Shown { s: Spawn; at: THREE.Vector3; spin: number; vx: number; age: number }
export interface Hit { s: Spawn; along: number; at: THREE.Vector3 }

/** Coins hanging in a line and one power-up at a time, in the field. Five coins are one draw call. */
export class PickupsView {
  blocked: Field['blocked'] = () => false;
  private coins: THREE.InstancedMesh; private power: Record<Power, THREE.Object3D>; private legs: THREE.Object3D[] = []; private spark: THREE.Object3D | null = null;
  private shown: Shown[] = []; private lineAt = new THREE.Vector3(); private lineWay = new THREE.Vector3(); private arch = 0; private glint: THREE.MeshLambertMaterial;
  static async load(scene: THREE.Scene): Promise<PickupsView> { try { return new PickupsView(scene, (await new GLTFLoader().loadAsync('./art/pickups.glb')).scene); } catch { return new PickupsView(scene, null); } }
  constructor(scene: THREE.Scene, src: THREE.Object3D | null) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true }); this.glint = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x6a4a00 });
    const get = (n: string) => { const o = src?.getObjectByName(n); if (!o) return new THREE.Group(); o.removeFromParent(); o.position.set(0, 0, 0); o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { const k = m as THREE.Mesh; k.material = m.name === 'haySpark' ? new THREE.MeshBasicMaterial({ color: 0xffb030, fog: false }) : mat; k.castShadow = true; } }); return o; };
    const coin = src?.getObjectByName('coin') as THREE.Mesh | undefined;
    this.coins = new THREE.InstancedMesh(coin?.geometry ?? new THREE.CylinderGeometry(0.9, 0.9, 0.25, 20).rotateX(Math.PI / 2), this.glint, P.line); this.coins.castShadow = true; this.coins.frustumCulled = false; this.coins.count = 0; scene.add(this.coins);
    this.power = { clock: get('clock'), bell: get('bell'), hay: get('haybomb') }; for (const o of Object.values(this.power)) { o.visible = false; scene.add(o); }
    for (const n of ['clockLegL', 'clockLegR']) { const l = this.power.clock.getObjectByName(n); if (l) this.legs.push(l); } this.spark = this.power.hay.getObjectByName('haySpark') ?? null;
  }
  /** A spot in front of the player, clear of obstacles. */
  private spot(out: THREE.Vector3, up: number): THREE.Vector3 {
    for (let i = 0; i < 12; i++) {
      const d = rnd(...P.zone), a = rnd(-0.55, 0.55); out.set(Math.sin(a) * d, 0, -Math.cos(a) * d); out.y = groundY(out.x, out.z) + up;
      if (![0, 3, 6].some((k) => this.blocked(A.copy(out).addScaledVector(B.copy(out).sub(EYE).normalize(), -k)))) break;
    }
    return out;
  }
  /** New things appear; gone things go. */
  sync(live: Spawn[], born: Spawn[]): void {
    for (const s of born) {
      if (s.kind === 'gold') continue; const at = new THREE.Vector3();
      if (s.kind === 'coin') {
        if (s.slot === 0) { this.spot(this.lineAt, rnd(...P.coinUp)); this.lineWay.set(-this.lineAt.z, 0, this.lineAt.x).normalize().applyAxisAngle(B.copy(this.lineAt).normalize(), rnd(-0.5, 0.5)); this.arch = Math.random() < 0.4 ? rnd(-1.4, 1.4) : 0; }
        const k = s.slot - (P.line - 1) / 2; at.copy(this.lineAt).addScaledVector(this.lineWay, k * P.coinGap); at.y += this.arch * (1 - (k / 2) ** 2);
      } else this.spot(at, 0);
      this.shown.push({ s, at, spin: Math.random() * 6, vx: (Math.random() < 0.5 ? -1 : 1) * 3.6, age: 0 });
    }
    this.shown = this.shown.filter((q) => live.includes(q.s));
  }
  clear(): void { this.shown.length = 0; this.coins.count = 0; for (const o of Object.values(this.power)) o.visible = false; }
  update(dt: number, time: number): void {
    let n = 0; for (const o of Object.values(this.power)) o.visible = false; this.glint.emissive.setRGB(0.42 + 0.18 * Math.sin(time * 6), 0.29 + 0.12 * Math.sin(time * 6), 0);
    for (const q of this.shown) {
      q.age += dt; const pop = q.age < 0.35 ? 1 + Math.sin((q.age / 0.35) * Math.PI) * 0.3 - (1 - q.age / 0.35) ** 2 : 1, size = Math.max(0.01, pop * clamp(q.s.life / 0.4, 0, 1));
      if (q.s.kind === 'coin') { q.spin += dt * 2.4; this.coins.setMatrixAt(n++, M.compose(A.copy(q.at).setY(q.at.y + Math.sin(time * 2 + q.s.slot) * 0.15), Q.setFromAxisAngle(UP, q.spin), S.setScalar(size))); continue; }
      const o = this.power[q.s.kind as Power]; o.visible = true; let tilt = 0, yaw = Math.atan2(-q.at.x, -q.at.z);
      if (q.s.kind === 'clock') { // runs across the field on little legs, and turns at the edges
        q.at.x += q.vx * dt; const a = Math.atan2(q.at.x, -q.at.z); if (Math.abs(a) > 0.6 || this.blocked(A.set(q.at.x + Math.sign(q.vx) * 1.5, q.at.y + 1, q.at.z))) q.vx = -Math.sign(a || q.vx) * Math.abs(q.vx);
        q.at.y = groundY(q.at.x, q.at.z) + Math.abs(Math.sin(time * 14)) * 0.25; tilt = Math.sign(q.vx) * 0.18; yaw += Math.sign(q.vx) * 0.5; this.legs.forEach((l, i) => (l.rotation.x = Math.sin(time * 14 + i * Math.PI) * 0.9));
      } else if (q.s.kind === 'bell') tilt = Math.sin(time * 2.2) * 0.04;
      else { tilt = Math.sin(time * 37) * 0.02; if (this.spark) this.spark.scale.setScalar(1.4 + Math.random() * 1.2); }
      o.position.copy(q.at); o.rotation.set(0, yaw, tilt, 'YXZ'); o.scale.setScalar(size);
    }
    const prev = this.coins.count; this.coins.count = n; if (n > 0 || prev > 0) this.coins.instanceMatrix.needsUpdate = true;
  }
  /** What the plunger meets between a0 and a1 metres along its flight, nearest first. */
  hits(dir: THREE.Vector3, a0: number, a1: number, soft: number, more: number, coinReach = 1): Hit[] {
    const out: Hit[] = [];
    for (const q of this.shown) {
      const coin = q.s.kind === 'coin', c = coin ? q.at : A.copy(q.at).setY(q.at.y + MID[q.s.kind as Power]), r = coin ? P.coinR * coinReach : P.powerR, along = B.copy(c).sub(EYE).dot(dir), at = clamp(along, a0, a1);
      if (Math.abs(at - along) > r || q.age < 0.2) continue; if (B.copy(dir).multiplyScalar(at).add(EYE).distanceTo(c) < r + soft + along * more) out.push({ s: q.s, along, at: c.clone() });
    }
    return out.sort((a, b) => a.along - b.along);
  }
}

/** Gold paint for a golden animal: the same picture, gilded, so it costs no new shader. */
const gilt = new Map<THREE.Material, THREE.MeshLambertMaterial>(), plain = new WeakMap<THREE.Object3D, THREE.Material>();
export function gild(root: THREE.Object3D, on: boolean, time = 0): void {
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; if (!plain.has(m)) plain.set(m, m.material as THREE.Material); const base = plain.get(m)! as THREE.MeshLambertMaterial;
    if (!on) { m.material = base; return; } let g = gilt.get(base); if (!g) { g = new THREE.MeshLambertMaterial({ map: base.map, vertexColors: true, color: 0xffc23a, emissive: 0x5a3a00 }); gilt.set(base, g); } g.emissive.setRGB(0.32 + 0.16 * Math.sin(time * 7), 0.2 + 0.1 * Math.sin(time * 7), 0); m.material = g;
  });
}
