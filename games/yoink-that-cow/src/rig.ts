import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

export type { Kind } from './rules/orders.ts';
import type { Kind } from './rules/orders.ts';
type Bone = { o: THREE.Object3D; at: THREE.Vector3 };
export const KINDS: readonly Kind[] = ['chicken', 'pig', 'cow', 'giraffe', 'skunk', 'goat', 'bull'];
/** Size of the eyes compared with the giraffe's: how far brows and eyes jump. */
const FACE: Record<Kind, number> = { giraffe: 1, cow: 0.84, pig: 0.65, chicken: 0.43, skunk: 0.59, goat: 0.73, bull: 0.98, alien: 0.84, reindeer: 0.52, polar: 0.54, seal: 0.4, penguin: 0.45, yeti: 0.6,
  zebra: 0.55, ostrich: 0.5, elephant: 0.6, lion: 0.6, monkey: 0.5, babydino: 0.5, trike: 0.6, longneck: 0.6, trex: 0.7, pigeon: 0.45, keeper: 0.5, toad: 0.5, gator: 0.55, bat: 0.45, ghost: 0.6 };
export interface RigSource { kind: Kind; scene: THREE.Object3D; material: THREE.MeshLambertMaterial }

const gltfLoader = new GLTFLoader(), texLoader = new THREE.TextureLoader();
const isCoarse = () => (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches) || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1 && /Macintosh/i.test(navigator.userAgent));
export async function loadModel(name: string): Promise<{ scene: THREE.Object3D; material: THREE.MeshLambertMaterial }> {
  const [gltf, map] = await Promise.all([gltfLoader.loadAsync(`./art/${name}.glb`), texLoader.loadAsync(`./art/${name}.webp`)]);
  map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = isCoarse() ? 1 : 4; return { scene: gltf.scene, material: new THREE.MeshLambertMaterial({ map, vertexColors: true }) };
}

// The new cast carries its palette and contact shadows in the mesh.
const painted = new Set<Kind>(['babydino','trike','longneck','trex','keeper','pigeon','ghost','toad','bat','gator','monkey','zebra','lion','ostrich','elephant']);
export async function loadRig(kind: Kind): Promise<RigSource> {
  if (!painted.has(kind)) return { kind, ...(await loadModel(kind)) };
  const { scene } = await gltfLoader.loadAsync(`./art/${kind}.glb`);
  return { kind, scene, material: new THREE.MeshLambertMaterial({ vertexColors: true }) };
}

/** Moon Farm's alien, badly dressed as a cow: reuses cow.glb with zero extra download, shifting pink/muzzle/hoof areas alien-green and adding a belly zip seam. */
export function alienRig(cow: RigSource): RigSource {
  const img = cow.material.map?.image as HTMLImageElement | undefined;
  if (!img) return { kind: 'alien', scene: cow.scene, material: cow.material.clone() };
  const c = document.createElement('canvas'), W = 512, H = 512; c.width = W; c.height = H;
  const g = c.getContext('2d')!; g.drawImage(img, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H), px = d.data;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], gr = px[i + 1], b = px[i + 2];
    // pink nose, ears, udders -> bright alien lime-green peeking out of the cow suit
    if (r > 135 && r - gr > 18 && r - b > 10) {
      px[i] = Math.round(gr * 0.48); px[i + 1] = Math.min(255, Math.round(r * 1.12 + 24)); px[i + 2] = Math.round(b * 0.36);
    } else if (r > 175 && gr > 170 && b > 155) {
      // white fur gets a subtle sickly mint-green glow
      px[i] = Math.round(r * 0.92); px[i + 1] = Math.min(255, Math.round(gr * 1.03)); px[i + 2] = Math.round(b * 0.88);
    }
  }
  g.putImageData(d, 0, 0);
  // metallic zipper seam down the belly patch
  g.strokeStyle = '#606872'; g.lineWidth = 5; g.beginPath(); g.moveTo(W * 0.65, H * 0.56); g.lineTo(W * 0.65, H * 0.92); g.stroke();
  g.strokeStyle = '#e4ecf4'; g.lineWidth = 3; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(W * 0.65, H * 0.56); g.lineTo(W * 0.65, H * 0.92); g.stroke();
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 4;
  return { kind: 'alien', scene: cow.scene, material: new THREE.MeshLambertMaterial({ map, vertexColors: true }) };
}

const { clamp, lerp } = THREE.MathUtils, Q = new THREE.Quaternion(), QI = new THREE.Quaternion(), V = new THREE.Vector3();
let eyeGlowMap: THREE.CanvasTexture | null = null;
function eyeGlowMaterial(): THREE.SpriteMaterial {
  if (!eyeGlowMap) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    grd.addColorStop(0, 'rgba(255,248,196,1)'); grd.addColorStop(0.32, 'rgba(255,220,96,0.92)'); grd.addColorStop(0.7, 'rgba(255,176,40,0.32)'); grd.addColorStop(1, 'rgba(255,160,20,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    eyeGlowMap = new THREE.CanvasTexture(c); eyeGlowMap.colorSpace = THREE.SRGBColorSpace;
  }
  return new THREE.SpriteMaterial({ map: eyeGlowMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
}
let glowMat: THREE.SpriteMaterial | null = null;
/** Haunted Swamp's fog swallows the glowing eyes too: 0 = clear, 1 = thick fog. */
export function fadeGlows(k: number): void { if (glowMat) glowMat.opacity = 1 - k * 0.92; }
/** One animal: a single skinned mesh, posed by moving its bones. Faces +z, feet at y = 0. */
export class Rig {
  readonly root = new THREE.Group();
  /** Turns and squashes the whole body round its middle. */
  readonly turn = new THREE.Group();
  private squash = new THREE.Group(); private unsquash = new THREE.Group(); private b: Record<string, Bone> = {}; private wob = 0; private wobV = 0; private t = Math.random() * 9;
  /** Height of the body's middle above the feet. */
  readonly mid: number; /** Joints in the neck: 4 for the giraffe, 2 for the others. */ private necks = 0;
  constructor(src: RigSource) {
    this.eye = FACE[src.kind]; this.painted = painted.has(src.kind); this.kind = src.kind;
    const m = clone(src.scene); m.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) { const s = o as THREE.SkinnedMesh; s.material = src.material; s.castShadow = s.receiveShadow = true; s.frustumCulled = false; } if ((o as THREE.Bone).isBone) this.b[o.name] = { o, at: o.position.clone() }; });
    this.mid = this.b.body.at.y; while (this.b[`neck${this.necks + 1}`]) this.necks++; this.unsquash.add(m); m.position.y = -this.mid; this.squash.add(this.unsquash); this.turn.add(this.squash); this.turn.position.y = this.mid; this.root.add(this.turn);
  }
  private readonly eye: number; private readonly painted: boolean; private readonly kind: Kind;
  private glows: THREE.Sprite[] | null = null;
  /** Farm at Night: two warm glowing eyes peering out of the dark on the eye bones. */
  glow(on: boolean): void {
    if (on && !this.glows) {
      glowMat ??= eyeGlowMaterial();
      this.root.updateMatrixWorld(true);
      this.glows = [];
      for (const n of ['L', 'R'] as const) {
        const b = this.b[`eye${n}`]?.o; if (!b) continue;
        // measured against the root: a pen guest that shrank away sits at 1% size, and must not get eyes 100× too big
        b.getWorldScale(V); const own = V.x; this.root.getWorldScale(V); const s = Math.max(0.01, own / V.x), k = Math.max(0.75, this.eye), sp = new THREE.Sprite(glowMat);
        sp.scale.setScalar((0.62 * k) / s);
        sp.position.set(0, 0, (0.26 * k) / s);
        sp.renderOrder = 3;
        b.add(sp); this.glows.push(sp);
      }
    }
    if (this.glows) for (const sp of this.glows) sp.visible = on;
  }
  bone(n: string): THREE.Object3D { return this.b[n].o; }
  /** stretch: 1 = normal length. bend: radians forwards and down over the whole neck. sway: sideways. wave(i): extra bend per joint, for a floppy neck. */
  setNeck(stretch: number, bend: number, sway = 0, wave: (i: number) => number = () => 0): void {
    const n = this.necks; for (let i = 1; i <= n; i++) { const { o, at } = this.b[`neck${i}`]; if (i > 1) o.position.copy(at).multiplyScalar(stretch); o.rotation.set(bend / n + wave(i), 0, sway / n + wave(i + 2) * 0.6); }
    const h = this.b.head; h.o.position.copy(h.at).multiplyScalar(stretch);
  }
  setHead(pitch: number, yaw = 0, roll = 0): void { this.b.head.o.rotation.set(pitch, yaw, roll, 'YXZ'); }
  /** phase: where in the stride. amount: 0 standing to 1 galloping. splay: 1 = all four flung out (flying, flat on the ground). trail: legs swept back. */
  setLegs(phase: number, amount: number, splay = 0, trail = 0): void {
    for (const [n, f, s] of [['FL', 0, 1], ['FR', 0.5, -1], ['BL', 2.7, 1], ['BR', this.b.FL1 ? 3.2 : 5.84, -1]] as const) {
      if (!this.b[`${n}1`]) continue;
      const a = phase + f, front = n[0] === 'F', up = this.b[`${n}1`].o, lo = this.b[`${n}2`].o, lift = Math.max(0, Math.cos(a)), loose = Math.sin(this.t * 17 + f * 3) * 0.16 * Math.max(splay, trail);
      up.rotation.set(-Math.sin(a) * 0.75 * amount + (front ? -0.85 : 0.75) * splay + trail * 1.15 + loose, 0, s * (splay * 0.75 + loose)); lo.rotation.set((front ? 1 : 0.7) * lift * amount * 1.2 + (front ? 0.5 : -0.15) * splay + trail * 0.25 + loose * 1.4, 0, 0);
    }
  }
  /** Folded bird wings lift outwards. The bat's wings already extend sideways. */
  setWings(k: number): void {
    for (const [n, s] of [['L', 1], ['R', -1]] as const) {
      const w = this.b[`wing${n}`];
      if (!w) continue;
      const lift = this.kind === 'bat' ? Math.sin(this.t * 19) * 0.79 : 0.85 + Math.sin(this.t * 34 + s) * 0.75;
      w.o.rotation.set(0.25 * k, 0, s * k * lift);
    }
  }
  /** mouth 0 to 1; eyes 1 = normal, 1.7 = popping out; lids 0 open to 1 shut. */
  /** Wide open, the lids slip inside the eyeball, so a bulging eye is white all round. */
  setFace(mouth: number, eyes: number, lids: number): void {
    if (this.painted) eyes = 1 + (eyes - 1) * 0.53;
    if (this.kind === 'ghost') this.b.jaw.o.scale.y = 1 + mouth * 2.6;
    else this.b.jaw.o.rotation.x = mouth * 0.72;
    const brow = clamp((eyes - 1) / 0.6, 0, 1), big = this.eye;
    for (const [n, s] of [['L', 1], ['R', -1]] as const) {
      const e = this.b[`eye${n}`], l = this.b[`lid${n}`], w = this.b[`brow${n}`]; e.o.scale.setScalar(eyes); e.o.position.copy(e.at).add(V.set(s * 0.03, 0.012, 0.03).multiplyScalar((big * (eyes - 1)) / 0.6)); l.o.scale.setScalar(eyes * lerp(0.78, 1, Math.min(1, lids * 5))); l.o.position.copy(e.o.position);
      l.o.rotation.x = lerp(-0.5, 0.98, lids); if (w) { w.o.position.copy(w.at).add(V.set(s * 0.02 * brow, 0.13 * brow - 0.035 * lids, 0.02 * brow).multiplyScalar(big)); w.o.rotation.z = s * (-0.35 * brow + 0.1 * lids); }
    }
  }
  /** Squash (k < 1) or stretch (k > 1) along a direction given in the animal's own space. */
  setSquash(along: THREE.Vector3, k: number): void { Q.setFromUnitVectors(V.set(0, 1, 0), along); const w = 1 / Math.sqrt(k); this.squash.quaternion.copy(Q); this.squash.scale.set(w, k, w); this.unsquash.quaternion.copy(QI.copy(Q).invert()); }
  /** Ears and tail: loose things that swing with speed. */
  flop(dt: number, speed: number): void {
    this.t += dt; this.wobV += (clamp(speed * 0.06, -1.2, 1.2) - this.wob) * 90 * dt - this.wobV * 5 * dt; this.wob += this.wobV * dt; const idle = Math.sin(this.t * 1.9) * 0.22, flick = Math.max(0, Math.sin(this.t * 0.9 + 1)) ** 30 * Math.sin(this.t * 30) * 0.4;
    this.b.tail1.o.rotation.set(this.wob * 0.9, 0, idle * (1 - Math.min(1, Math.abs(this.wob)))); this.b.tail2.o.rotation.set(this.wob * 0.7, 0, idle * 1.2);
    for (const [n, s] of [['L', 1], ['R', -1]] as const) if (this.b[`ear${n}`]) this.b[`ear${n}`].o.rotation.set(0, s * this.wob * 0.8, s * (-0.25 * Math.abs(this.wob) + (n === 'L' ? flick : 0)));
  }
  /** Frees this clone's skeleton GPU bone texture when an animal is pruned after leaving a place. */
  dispose(): void {
    this.root.traverse((o) => {
      const s = o as THREE.SkinnedMesh;
      if (s.isSkinnedMesh && s.skeleton?.boneTexture) { s.skeleton.boneTexture.dispose(); s.skeleton.boneTexture = null; }
    });
  }
}
