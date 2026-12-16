import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { COVER, EYE, PEN, groundY } from './world';

export type Kind = 'chicken' | 'cow' | 'giraffe' | 'pig' | 'skunk' | 'goat' | 'bull';
type Box = [w: number, h: number, d: number, x: number, y: number, z: number, color: number, round?: number];

const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });

/** Rounded boxes merged into one mesh with painted vertices: a whole leg or body is one draw call. */
function merge(boxes: Box[]): THREE.BufferGeometry {
  return mergeGeometries(boxes.map(([w, h, d, x, y, z, color, round]) => {
    const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * (round ?? 0.28)).toNonIndexed();
    g.translate(x, y, z); g.deleteAttribute('uv');
    const c = new THREE.Color(color), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  }))!;
}

interface Spec {
  com: number; // height of the body centre when standing
  back: number; // height of the body centre when lying on its back
  body: Box[]; leg: Box[]; legs: [number, number][]; legY: number;
  neckAt: [number, number]; segs: number; segLen: number; seg: Box[]; rest: number; graze: number;
  head: Box[]; eye: [number, number, number, number]; // x, y, z, size
  tail: Box[]; tailAt: [number, number];
  wing?: Box[];
  hits: [number, number, number, 'body' | 'head'][]; // y, z (from the feet), radius
  zone: [number, number]; speed: number; pulls: number;
  plant: number; plantY: number; // nose-dive landing: tumble angle and body height
  alert: number; // seconds of being aimed at before it bolts
}

const W = 0xffffff, K = 0x2b2b33, PINK = 0xf7a8b8, YEL = 0xf6c445, BRN = 0xa8642a, RED = 0xe23b3b, ORG = 0xff9a2e;

export const SPEC: Record<Kind, Spec> = {
  chicken: {
    com: 0.72, back: 0.4,
    body: [[0.72, 0.66, 0.86, 0, 0, 0, W, 0.42], [0.4, 0.5, 0.24, 0, 0.26, -0.44, W], [0.3, 0.36, 0.2, 0, 0.44, -0.54, 0xe9e4da]],
    leg: [[0.09, 0.4, 0.09, 0, -0.2, 0, ORG], [0.24, 0.07, 0.32, 0, -0.4, 0.07, ORG]], legs: [[0.18, 0], [-0.18, 0]], legY: -0.3,
    neckAt: [0.18, 0.3], segs: 2, segLen: 0.2, seg: [[0.34, 0.3, 0.34, 0, 0.1, 0, W, 0.4]], rest: 0.1, graze: 1.9,
    head: [[0.42, 0.42, 0.42, 0, 0.16, 0.03, W, 0.4], [0.2, 0.13, 0.26, 0, 0.12, 0.32, ORG], [0.1, 0.2, 0.3, 0, 0.44, 0.02, RED], [0.1, 0.18, 0.1, 0, -0.03, 0.27, RED]],
    eye: [0.17, 0.24, 0.2, 0.1], tail: [[0.2, 0.34, 0.12, 0, 0.14, -0.04, W]], tailAt: [0.26, -0.5],
    wing: [[0.12, 0.42, 0.56, 0, -0.18, 0, 0xe9e4da, 0.4]],
    hits: [[0.72, 0, 0.55, 'body'], [1.2, 0.35, 0.35, 'head']],
    zone: [36, 60], speed: 4.6, pulls: 1, plant: 2.2, plantY: 0.42, alert: 0.9,
  },
  cow: {
    com: 1.45, back: 0.85,
    body: [[1.35, 1.25, 2.4, 0, 0, 0, W, 0.3], [0.5, 0.6, 0.8, 0.46, 0.2, 0.35, K, 0.35], [0.7, 0.4, 0.75, -0.2, 0.46, -0.6, K, 0.35], [0.4, 0.66, 0.62, -0.5, -0.12, 0.6, K, 0.35], [0.36, 0.5, 0.5, 0.52, -0.1, -0.75, K, 0.35], [0.6, 0.28, 0.6, 0, -0.68, -0.55, PINK, 0.4]],
    leg: [[0.36, 0.75, 0.38, 0, -0.34, 0, W], [0.4, 0.22, 0.42, 0, -0.74, 0, K]], legs: [[0.45, 0.85], [-0.45, 0.85], [0.45, -0.85], [-0.45, -0.85]], legY: -0.6,
    neckAt: [0.3, 1.05], segs: 2, segLen: 0.3, seg: [[0.62, 0.5, 0.62, 0, 0.12, 0, W, 0.35]], rest: 0.9, graze: 2.5,
    head: [[0.8, 0.8, 0.8, 0, 0.3, 0.1, W, 0.3], [0.42, 0.44, 0.3, 0.26, 0.5, 0.05, K, 0.3], [0.74, 0.44, 0.42, 0, 0.1, 0.56, PINK, 0.35], [0.1, 0.12, 0.06, 0.17, 0.14, 0.77, 0xb35a6e], [0.1, 0.12, 0.06, -0.17, 0.14, 0.77, 0xb35a6e], [0.14, 0.3, 0.14, 0.32, 0.8, 0, 0xe9dcc0], [0.14, 0.3, 0.14, -0.32, 0.8, 0, 0xe9dcc0], [0.34, 0.2, 0.1, 0.56, 0.5, 0, K], [0.34, 0.2, 0.1, -0.56, 0.5, 0, W]],
    eye: [0.22, 0.48, 0.5, 0.17], tail: [[0.09, 0.9, 0.09, 0, -0.4, 0, W], [0.2, 0.28, 0.2, 0, -0.88, 0, K]], tailAt: [0.4, -1.2],
    hits: [[1.45, 0, 1.15, 'body'], [2.0, 1.6, 0.7, 'head']],
    zone: [54, 82], speed: 3, pulls: 2, plant: 1.75, plantY: 0.95, alert: 1.5,
  },
  giraffe: {
    com: 2.35, back: 0.8,
    body: [[1.1, 1.1, 1.8, 0, 0, 0, YEL, 0.32], [0.3, 0.4, 0.5, 0.46, 0.15, 0.4, BRN], [0.3, 0.46, 0.42, 0.46, -0.1, -0.35, BRN], [0.3, 0.4, 0.5, -0.46, 0.1, 0.1, BRN], [0.3, 0.4, 0.4, -0.46, 0, -0.6, BRN], [0.5, 0.2, 0.5, 0.1, 0.48, -0.4, BRN], [0.4, 0.2, 0.4, -0.15, 0.48, 0.25, BRN]],
    leg: [[0.28, 1.75, 0.3, 0, -0.85, 0, YEL], [0.31, 0.3, 0.33, 0, -0.6, 0, BRN], [0.33, 0.24, 0.36, 0, -1.74, 0, 0x5b3a1e]], legs: [[0.36, 0.62], [-0.36, 0.62], [0.36, -0.62], [-0.36, -0.62]], legY: -0.45,
    neckAt: [0.3, 0.72], segs: 6, segLen: 0.42, seg: [[0.46, 0.52, 0.46, 0, 0.2, 0, YEL, 0.35], [0.2, 0.24, 0.3, 0.16, 0.2, 0, BRN], [0.2, 0.2, 0.3, -0.16, 0.06, 0.02, BRN], [0.1, 0.5, 0.12, 0, 0.2, -0.24, BRN]], rest: 0.3, graze: 0.9,
    head: [[0.6, 0.56, 0.66, 0, 0.2, 0.06, YEL, 0.35], [0.5, 0.36, 0.5, 0, 0.1, 0.52, 0xf9dfa0, 0.4], [0.07, 0.07, 0.05, 0.12, 0.2, 0.77, 0x7a4a20], [0.07, 0.07, 0.05, -0.12, 0.2, 0.77, 0x7a4a20], [0.09, 0.34, 0.09, 0.15, 0.6, -0.05, YEL], [0.17, 0.15, 0.17, 0.15, 0.8, -0.05, 0x5b3a1e], [0.09, 0.34, 0.09, -0.15, 0.6, -0.05, YEL], [0.17, 0.15, 0.17, -0.15, 0.8, -0.05, 0x5b3a1e], [0.3, 0.16, 0.08, 0.44, 0.36, -0.1, YEL], [0.3, 0.16, 0.08, -0.44, 0.36, -0.1, YEL]],
    eye: [0.24, 0.34, 0.32, 0.16], tail: [[0.07, 0.9, 0.07, 0, -0.4, 0, YEL], [0.16, 0.24, 0.16, 0, -0.86, 0, BRN]], tailAt: [0.35, -0.9],
    hits: [[2.35, 0, 1.0, 'body'], [1.1, 0, 0.8, 'body'], [3.4, 0.95, 0.55, 'head'], [4.2, 1.1, 0.55, 'head'], [5.0, 1.35, 0.65, 'head']],
    zone: [78, 108], speed: 4, pulls: 3, plant: Math.PI, plantY: 1.0, alert: 1.3,
  },
  pig: {
    com: 0.95, back: 0.6,
    body: [[1.2, 1.1, 1.7, 0, 0, 0, PINK, 0.45], [0.9, 0.5, 0.5, 0, 0.1, -0.7, 0xf39bb0, 0.45]],
    leg: [[0.3, 0.46, 0.32, 0, -0.2, 0, PINK], [0.32, 0.16, 0.34, 0, -0.47, 0, 0xb8606f]], legs: [[0.36, 0.5], [-0.36, 0.5], [0.36, -0.5], [-0.36, -0.5]], legY: -0.4,
    neckAt: [0.15, 0.7], segs: 1, segLen: 0.12, seg: [[0.7, 0.4, 0.6, 0, 0.05, 0, PINK, 0.45]], rest: 0.2, graze: 1.1,
    head: [[0.92, 0.86, 0.8, 0, 0.2, 0.15, PINK, 0.42], [0.5, 0.4, 0.3, 0, 0.1, 0.62, 0xf07f9b, 0.45], [0.1, 0.16, 0.06, 0.11, 0.1, 0.77, 0x9c4257], [0.1, 0.16, 0.06, -0.11, 0.1, 0.77, 0x9c4257], [0.3, 0.36, 0.1, 0.34, 0.68, 0.1, 0xf07f9b], [0.3, 0.36, 0.1, -0.34, 0.68, 0.1, 0xf07f9b]],
    eye: [0.24, 0.42, 0.5, 0.16], tail: [[0.12, 0.12, 0.3, 0, 0, -0.1, 0xf07f9b], [0.12, 0.28, 0.12, 0.08, 0.1, -0.22, 0xf07f9b]], tailAt: [0.25, -0.85],
    hits: [[0.95, 0, 0.9, 'body'], [1.2, 1, 0.55, 'head']],
    zone: [44, 72], speed: 3.6, pulls: 2, plant: 1.75, plantY: 0.7, alert: 1.0,
  },
  skunk: {
    com: 0.75, back: 0.5,
    body: [[0.8, 0.75, 1.3, 0, 0, 0, K, 0.42], [0.34, 0.12, 1.2, 0, 0.36, -0.03, W, 0.4]],
    leg: [[0.22, 0.42, 0.24, 0, -0.18, 0, K]], legs: [[0.26, 0.4], [-0.26, 0.4], [0.26, -0.4], [-0.26, -0.4]], legY: -0.34,
    neckAt: [0.22, 0.55], segs: 1, segLen: 0.14, seg: [[0.46, 0.34, 0.46, 0, 0.05, 0, K, 0.4]], rest: 0.15, graze: 1.0,
    head: [[0.66, 0.6, 0.66, 0, 0.2, 0.08, K, 0.42], [0.2, 0.16, 0.6, 0, 0.5, 0.06, W, 0.4], [0.36, 0.26, 0.34, 0, 0.1, 0.46, 0x8a8a94, 0.45], [0.14, 0.12, 0.1, 0, 0.18, 0.66, PINK], [0.2, 0.2, 0.1, 0.26, 0.54, 0, K], [0.2, 0.2, 0.1, -0.26, 0.54, 0, K]],
    eye: [0.17, 0.32, 0.38, 0.12], tail: [[0.5, 0.9, 0.46, 0, 0.4, -0.2, K, 0.45], [0.62, 0.8, 0.56, 0, 1.05, -0.1, K, 0.45], [0.26, 1.5, 0.18, 0, 0.8, -0.4, W, 0.45], [0.36, 0.3, 0.4, 0, 1.5, 0, W, 0.45]], tailAt: [0.2, -0.6],
    hits: [[0.75, 0, 0.65, 'body'], [1.0, 0.7, 0.4, 'head'], [1.6, -0.6, 0.5, 'body']],
    zone: [38, 88], speed: 3.4, pulls: 1, plant: 1.75, plantY: 0.6, alert: 99,
  },
  goat: {
    com: 1.25, back: 0.65,
    body: [[0.95, 0.95, 1.6, 0, 0, 0, 0xd8cdb8, 0.38], [0.7, 0.4, 1.2, 0, -0.4, 0, 0xc4b698, 0.45]],
    leg: [[0.24, 0.72, 0.26, 0, -0.32, 0, 0xd8cdb8], [0.26, 0.18, 0.3, 0, -0.72, 0, K]], legs: [[0.3, 0.55], [-0.3, 0.55], [0.3, -0.55], [-0.3, -0.55]], legY: -0.45,
    neckAt: [0.3, 0.65], segs: 2, segLen: 0.26, seg: [[0.46, 0.4, 0.5, 0, 0.1, 0, 0xd8cdb8, 0.4]], rest: 0.5, graze: 2.2,
    head: [[0.54, 0.58, 0.6, 0, 0.2, 0.08, 0xd8cdb8, 0.36], [0.42, 0.36, 0.42, 0, 0.06, 0.46, 0xefe7d6, 0.4], [0.16, 0.42, 0.14, 0, -0.26, 0.42, W, 0.4], [0.15, 0.5, 0.16, 0.17, 0.68, -0.06, 0x8c7a58], [0.14, 0.18, 0.4, 0.17, 0.92, -0.24, 0x8c7a58], [0.15, 0.5, 0.16, -0.17, 0.68, -0.06, 0x8c7a58], [0.14, 0.18, 0.4, -0.17, 0.92, -0.24, 0x8c7a58], [0.34, 0.14, 0.1, 0.42, 0.36, -0.02, 0xc4b698], [0.34, 0.14, 0.1, -0.42, 0.36, -0.02, 0xc4b698]],
    eye: [0.2, 0.34, 0.36, 0.13], tail: [[0.16, 0.3, 0.14, 0, 0.14, 0, W]], tailAt: [0.35, -0.8],
    hits: [[1.25, 0, 0.9, 'body'], [1.95, 1, 0.5, 'head']],
    zone: [46, 88], speed: 4.4, pulls: 2, plant: 1.75, plantY: 0.8, alert: 1.1,
  },
  bull: {
    com: 1.7, back: 1.0,
    body: [[1.6, 1.5, 2.6, 0, 0, 0, 0x6b3a26, 0.34], [1.75, 1.3, 1.0, 0, 0.3, 0.75, 0x5a2f1f, 0.42]],
    leg: [[0.42, 0.86, 0.44, 0, -0.38, 0, 0x6b3a26], [0.46, 0.24, 0.48, 0, -0.86, 0, K]], legs: [[0.52, 0.9], [-0.52, 0.9], [0.52, -0.9], [-0.52, -0.9]], legY: -0.72,
    neckAt: [0.35, 1.2], segs: 1, segLen: 0.3, seg: [[0.95, 0.7, 0.8, 0, 0.1, 0, 0x5a2f1f, 0.4]], rest: 0.6, graze: 1.6,
    head: [[0.92, 0.9, 0.86, 0, 0.25, 0.1, 0x6b3a26, 0.3], [0.8, 0.48, 0.42, 0, 0.02, 0.58, 0xd9a988, 0.35], [0.34, 0.3, 0.08, 0, -0.14, 0.82, 0xffc83a, 0.4], [0.7, 0.2, 0.2, 0.7, 0.68, 0, 0xf2e6cb], [0.2, 0.5, 0.2, 1.0, 0.88, 0.06, 0xf2e6cb], [0.7, 0.2, 0.2, -0.7, 0.68, 0, 0xf2e6cb], [0.2, 0.5, 0.2, -1.0, 0.88, 0.06, 0xf2e6cb], [0.3, 0.1, 0.1, 0.24, 0.66, 0.5, K], [0.3, 0.1, 0.1, -0.24, 0.66, 0.5, K]],
    eye: [0.24, 0.46, 0.52, 0.15], tail: [[0.1, 1.0, 0.1, 0, -0.45, 0, 0x6b3a26], [0.22, 0.3, 0.22, 0, -0.95, 0, K]], tailAt: [0.45, -1.3],
    hits: [[1.7, 0, 1.3, 'body'], [2.2, 1.7, 0.8, 'head']],
    zone: [56, 90], speed: 3.4, pulls: 3, plant: 1.75, plantY: 1.1, alert: 1.8,
  },
};

const GEO = new Map<string, THREE.BufferGeometry>();
const geo = (key: string, b: Box[]) => { let g = GEO.get(key); if (!g) GEO.set(key, (g = merge(b))); return g; };
const eyeWhite = new THREE.SphereGeometry(1, 12, 10), eyeWM = new THREE.MeshLambertMaterial({ color: 0xffffff }), eyeKM = new THREE.MeshBasicMaterial({ color: 0x15151c }), mouthM = new THREE.MeshBasicMaterial({ color: 0x7a1626 });
const mudG = new THREE.CircleGeometry(1.5, 20).rotateX(-Math.PI / 2), mudM = new THREE.MeshLambertMaterial({ color: 0x6f4a2c });

/** A floppy joint: a spring that chases a pose and overshoots. */
class Joint {
  x = 0; z = 0; vx = 0; vz = 0;
  constructor(public g: THREE.Object3D, public phase: number) {}
  step(dt: number, tx: number, tz: number, k: number, damp: number) {
    this.vx += ((tx - this.x) * k - this.vx * damp) * dt; this.vz += ((tz - this.z) * k - this.vz * damp) * dt;
    this.x += this.vx * dt; this.z += this.vz * dt; this.g.rotation.x = this.x; this.g.rotation.z = this.z;
  }
}

export type State = 'graze' | 'hide' | 'hooked' | 'skid' | 'stretch' | 'fly' | 'splat' | 'bounce' | 'down' | 'plant' | 'rise' | 'pen';
export type Events = (e: 'launch' | 'land' | 'plant' | 'splat' | 'drop' | 'up' | 'unplant' | 'dive' | 'surface' | 'penned' | 'back', a: Animal) => void;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const ease = (t: number) => 1 - (1 - t) ** 3;
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);

export class Animal {
  readonly root = new THREE.Group();
  private readonly outer = new THREE.Group(); // squash and stretch along any direction
  private readonly inner = new THREE.Group(); // the body's own turn
  readonly body = new THREE.Group();
  readonly head = new THREE.Group();
  private readonly legs: Joint[] = [];
  private readonly wings: Joint[] = [];
  private readonly neck: { j: Joint; mesh: THREE.Mesh }[] = [];
  private readonly tail: Joint;
  private readonly eyes: THREE.Group[] = [];
  readonly s: Spec;
  state: State = 'graze';
  t = 0;
  yaw = rnd(0, 6.28);
  tumble = 0;
  pos = new THREE.Vector3();
  private goal = new THREE.Vector3();
  private wait = rnd(0, 3);
  private grazing = false;
  hop = 0; private hopV = 0;
  private from = new THREE.Vector3(); private to = new THREE.Vector3();
  private T = 1; private H = 5; private spin0 = 0; private spin1 = 0;
  stretch = 1; private stretchV = 0; private readonly axis = new THREE.Vector3(0, 1, 0);
  neckStretch = 1;
  hit: 'body' | 'head' = 'body';
  pullsLeft = 1;
  landing: 'back' | 'plant' | 'belly' = 'back';
  willSplat = false;
  force: Animal['landing'] | null = null;
  private eyeBig = 1;
  private hops = 0; private mouthSize = 0.1;
  shrink = 1; leaving = false;
  wrong = false; scored = false; flung = false;
  private wary = 0; private panic = 0; private juke = 0; private jukeT = 0; private sink = 0; private hideFor = 2;
  private mouth!: THREE.Mesh; private mud: THREE.Mesh | null = null;
  /** Everyone in the field, and how lively they are: rises with every order. */
  static herd: Animal[] = []; static zest = 1;

  constructor(public readonly kind: Kind, private readonly scene: THREE.Scene, private readonly emit: Events) {
    const s = (this.s = SPEC[kind]);
    const mesh = (key: string, b: Box[]) => { const m = new THREE.Mesh(geo(kind + key, b), MAT); m.castShadow = true; return m; };
    this.root.add(this.outer); this.outer.add(this.inner); this.inner.add(this.body); this.body.add(mesh('body', s.body));
    s.legs.forEach(([x, z], i) => { const g = new THREE.Group(); g.position.set(x, s.legY, z); g.add(mesh('leg', s.leg)); this.body.add(g); this.legs.push(new Joint(g, [0, Math.PI, Math.PI, 0][i])); });
    let at: THREE.Object3D = this.body;
    for (let i = 0; i < s.segs; i++) {
      const g = new THREE.Group(); if (i === 0) g.position.set(0, s.neckAt[0], s.neckAt[1]); else g.position.y = s.segLen;
      const m = mesh('seg', s.seg); g.add(m); at.add(g); this.neck.push({ j: new Joint(g, i * 0.7), mesh: m }); at = g;
    }
    this.head.position.y = s.segLen; this.head.add(mesh('head', s.head)); at.add(this.head);
    for (const sx of [1, -1]) {
      const [x, y, z, r] = s.eye, e = new THREE.Group(), w = new THREE.Mesh(eyeWhite, eyeWM), k = new THREE.Mesh(eyeWhite, eyeKM);
      w.scale.setScalar(r); k.scale.setScalar(r * 0.55); k.position.set(sx * r * 0.2, 0, r * 0.62); e.add(w, k); e.position.set(sx * x, y, z); this.head.add(e); this.eyes.push(e);
    }
    const m0 = s.head[1]; this.mouth = new THREE.Mesh(eyeWhite, mouthM); this.mouth.position.set(0, m0[4] - m0[1] * 0.62, m0[5] + m0[2] * 0.22); this.mouth.scale.setScalar(0.001); this.head.add(this.mouth); this.mouthSize = m0[0] * 0.36;
    const tg = new THREE.Group(); tg.position.set(0, s.tailAt[0], s.tailAt[1]); tg.add(mesh('tail', s.tail)); this.body.add(tg); this.tail = new Joint(tg, 0);
    if (s.wing) for (const sx of [1, -1]) { const g = new THREE.Group(); g.position.set(sx * 0.38, 0.16, 0); g.add(mesh('wing', s.wing)); this.body.add(g); this.wings.push(new Joint(g, sx)); }
    scene.add(this.root);
  }

  placeInField(fromSide = false) {
    const z = -rnd(...this.s.zone), half = Math.min(34, -z * 0.42);
    this.pos.set(rnd(-half, half), 0, z); this.goal.copy(this.pos);
    if (fromSide) { this.pos.x = (Math.random() < 0.5 ? -1 : 1) * (half + rnd(22, 34)); this.wait = 0; }
    this.state = 'graze'; this.t = 0;
  }

  /** World-space hit spheres, used for aiming. */
  spheres(): { c: THREE.Vector3; r: number; part: 'body' | 'head' }[] {
    const y = groundY(this.pos.x, this.pos.z), sn = Math.sin(this.yaw), cs = Math.cos(this.yaw);
    return this.s.hits.map(([h, z, r, part]) => ({ c: new THREE.Vector3(this.pos.x + sn * z, y + h + this.hop, this.pos.z + cs * z), r, part }));
  }

  private set(s: State) { this.state = s; this.t = 0; }

  hook(part: 'body' | 'head') {
    this.hit = part; this.pullsLeft = this.s.pulls; this.set('hooked'); this.hopV = 5; this.eyeBig = 1.7; this.grazing = false;
    for (const n of this.neck) { n.j.vx += rnd(-9, 9); n.j.vz += rnd(-9, 9); }
  }
  /** Being watched through the zoom makes it nervous, then it bolts. */
  notice(dt: number) { if (this.state !== 'graze' || this.panic > 0) return; this.wary += dt * Animal.zest * 2; if (this.wary > this.s.alert * 2) this.bolt(); }
  bolt(dir = Math.random() < 0.5 ? -1 : 1) {
    if (this.state !== 'graze') return; this.wary = 0; this.grazing = false; this.hopV = rnd(3, 5); this.eyeBig = 1.6;
    if (this.kind === 'pig' && Math.random() < 0.7) { this.dive(); return; }
    this.panic = rnd(1.6, 2.6); this.wait = 0; if (this.kind === 'giraffe') this.takeCover(); else this.goal.set(THREE.MathUtils.clamp(this.pos.x + dir * rnd(14, 26), -36, 36), 0, -rnd(...this.s.zone));
  }
  private takeCover() { const c = COVER.filter((q) => -q.z > this.s.zone[0] - 8 && -q.z < this.s.zone[1] - 3), q = c[Math.floor(Math.random() * c.length)]; if (q) this.goal.set((q.x / q.z) * (q.z - 4), 0, q.z - 4); }
  private dive() { this.set('hide'); this.hideFor = rnd(1.4, 2.4); if (!this.mud) { this.mud = new THREE.Mesh(mudG, mudM); this.scene.add(this.mud); } this.mud.position.set(this.pos.x, groundY(this.pos.x, this.pos.z) + 0.06, this.pos.z); this.mud.visible = true; this.emit('dive', this); }
  /** Knocked out of the pen, back to the field. */
  fling() {
    this.from.copy(this.root.position); this.to.set(rnd(-22, 22), 0, -rnd(44, 58)); this.to.y = groundY(this.to.x, this.to.z) + this.s.back; this.landing = 'back'; this.flung = true; this.scored = false; this.wrong = false;
    this.T = 1; this.H = 8; this.spin0 = 0; this.spin1 = Math.PI * 5; this.axis.set(0, 1, 0); this.stretch = 1.5; this.set('fly');
  }
  remove() { this.scene.remove(this.root); if (this.mud) this.scene.remove(this.mud); }
  free() { this.set('graze'); this.panic = 1.5; this.wait = 0; this.goal.set(this.pos.x + rnd(-12, 12), 0, THREE.MathUtils.clamp(this.pos.z - 8, -this.s.zone[1], -this.s.zone[0])); }

  /** One heave on the rope. True when it was the last one. */
  pull(): boolean {
    if (this.state !== 'hooked') return false;
    this.pullsLeft--; this.axisAlong();
    if (this.pullsLeft > 0) {
      this.from.copy(this.pos); this.to.copy(this.pos).multiplyScalar(0.84); this.to.y = 0; this.stretch = 1.35; this.set('skid');
      for (const n of this.neck) n.j.vx += rnd(4, 10) * (this.hit === 'head' ? 1 : -1);
      return false;
    }
    this.set('stretch'); return true;
  }
  private axisToPlayer() { this.axis.set(-this.pos.x, 0, -this.pos.z).normalize().multiplyScalar(0.45); this.axis.y = 0.9; this.axis.normalize(); }

  /** Sausage-dog stretch: along the animal's own length. */
  private axisAlong() { this.axis.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }

  startle(strength = 1) {
    if (this.state === 'pen') { this.hopV = rnd(3, 5.5) * strength; this.eyeBig = 1.5; } else this.bolt();
  }

  private launch() {
    const dist = Math.hypot(this.pos.x, this.pos.z);
    this.from.set(this.pos.x, groundY(this.pos.x, this.pos.z) + this.s.com, this.pos.z);
    this.to.set(PEN.x + rnd(-PEN.hw + 1.6, PEN.hw - 1.6), 0, PEN.z + rnd(-PEN.hd + 1.2, PEN.hd - 1.2));
    this.landing = this.force ?? (['back', 'plant', 'belly', 'plant'] as const)[Math.floor(Math.random() * 4)]; this.force = null;
    const end = this.landing === 'plant' ? this.s.plant : this.landing === 'back' ? Math.PI : 0;
    this.to.y = this.landing === 'plant' ? this.s.plantY : this.landing === 'back' ? this.s.back : this.s.com * 0.6;
    this.T = THREE.MathUtils.clamp(0.75 + dist * 0.005, 0.9, 1.3); this.H = 6 + dist * 0.07;
    this.spin0 = this.tumble; this.spin1 = end + Math.PI * 2 * ({ chicken: 3, skunk: 3, pig: 2, cow: 2, goat: 2, bull: 1, giraffe: 1 }[this.kind]);
    if (this.willSplat) { // flies right at the player's face
      const d = { chicken: 2.5, cow: 4.6, giraffe: 5, pig: 3.4, skunk: 2.7, goat: 3.6, bull: 5 }[this.kind]; V.copy(this.from).sub(EYE).setY(0).normalize();
      this.to.copy(EYE).addScaledVector(V, d); this.to.y -= { chicken: 0.85, cow: 1.55, giraffe: 2.9, pig: 0.6, skunk: 0.6, goat: 1.05, bull: 1.1 }[this.kind]; this.spin1 = Math.PI * 4; this.H = 6;
    }
    this.axisToPlayer(); this.stretch = 1.9; this.set('fly'); this.emit('launch', this);
    this.yaw = this.willSplat ? Math.atan2(EYE.x - this.to.x, EYE.z - this.to.z) : Math.atan2(-this.pos.x, -this.pos.z) + (Math.random() < 0.5 ? 1 : -1) * rnd(0.7, 1.5);
  }

  private land() {
    if (this.willSplat) { this.willSplat = false; this.set('splat'); this.stretch = 0.12; this.stretchV = 0; this.axis.copy(this.to).sub(EYE).normalize(); this.emit('splat', this); return; }
    this.axis.set(0, 1, 0); this.stretch = this.landing === 'plant' ? 0.8 : 0.35; this.stretchV = 0;
    for (const n of this.neck) n.j.vx += rnd(-14, 14); for (const l of this.legs) l.vx += rnd(-20, 20);
    this.hops = this.landing === 'plant' ? 0 : 1;
    this.emit(this.landing === 'plant' ? 'plant' : 'land', this);
    if (this.hops) { this.from.copy(this.to); this.to.x = THREE.MathUtils.clamp(this.to.x + rnd(-1.6, 1.6), this.flung ? -40 : PEN.x - PEN.hw + 1, this.flung ? 40 : PEN.x + PEN.hw - 1); this.T = 0.42; this.H = 1.5; this.spin0 = this.spin1; this.set('bounce'); } else this.set('plant');
  }

  update(dt: number, time: number) {
    this.t += dt; const s = this.s, st = this.state;
    let move = 0, flop = false, kick = 0, neckX = s.rest, neckZ = 0, neckTo = 1, stretchTo = 1, lean = 0, y = 0, useY = false;
    const gy = groundY(this.pos.x, this.pos.z);

    if (st === 'graze') { this.panic = Math.max(0, this.panic - dt); this.wary = Math.max(0, this.wary - dt * 0.7); }
    if (st === 'graze' || st === 'pen') {
      V.copy(this.goal).sub(this.pos).setY(0); const d = V.length();
      if (d > 0.4) {
        const wild = st === 'graze', fast = wild && (this.panic > 0 || Math.abs(this.pos.x) > 40), sp = s.speed * (fast ? 2.1 : 1) * (wild ? Animal.zest : 0.45);
        V.normalize();
        if (wild && d > 2 && (this.kind === 'chicken' || this.kind === 'goat' || fast)) { // zigzag, with sudden changes of mind
          this.jukeT -= dt; if (this.jukeT <= 0) { this.jukeT = rnd(0.3, 0.8); this.juke = rnd(-1, 1) * (this.kind === 'chicken' ? 1.35 : this.kind === 'goat' ? 1.1 : 0.5); }
          V.applyAxisAngle(UP, this.juke); if (this.kind === 'goat' && this.hop === 0) this.hopV = rnd(4, 6);
        }
        this.pos.addScaledVector(V, Math.min(d, sp * dt)); this.turn(Math.atan2(V.x, V.z), dt * 9); move = fast || sp > 4 ? 1.6 : 0.9; this.grazing = false; this.wait = wild ? rnd(0.4, 2.4) / Animal.zest : rnd(1.5, 4);
      } else {
        this.wait -= dt; if (this.wait < 2.6 && this.wait > 0.5 && this.t > 1) this.grazing = true;
        if (this.wait <= 0) {
          this.grazing = false;
          if (st === 'pen') this.goal.set(PEN.x + rnd(-PEN.hw + 1.2, PEN.hw - 1.2), 0, PEN.z + rnd(-PEN.hd + 1, PEN.hd - 1));
          else if (this.kind === 'pig' && Math.random() < 0.3) this.dive();
          else if (this.kind === 'giraffe' && Math.random() < 0.5) this.takeCover();
          else if (this.kind === 'skunk' && Animal.herd.length) { const o = Animal.herd[Math.floor(Math.random() * Animal.herd.length)]; this.goal.set(o.pos.x * 0.95, 0, THREE.MathUtils.clamp(o.pos.z + 3, -s.zone[1], -s.zone[0])); } // strolls right in front of somebody
          else { if (this.kind === 'bull' && Math.random() < 0.4) this.panic = 2.2; this.goal.set(THREE.MathUtils.clamp(this.pos.x + rnd(-16, 16), -36, 36), 0, THREE.MathUtils.clamp(this.pos.z + rnd(-10, 10), -s.zone[1], -s.zone[0])); }
        }
      }
      if (this.grazing) neckX = s.graze + Math.sin(time * 9 + this.yaw) * 0.12; else neckZ = Math.sin(time * 1.3 + this.yaw) * 0.12;
      this.tumble = 0; this.eyeBig += (1 - this.eyeBig) * dt * 1.2;
    } else if (st === 'hide') {
      const end = this.hideFor; this.sink = Math.min(1, this.t / 0.25) * Math.min(1, Math.max(0, (end - this.t) / 0.15)); neckX = -0.5; move = 0.4; this.eyeBig = 1.2;
      if (this.t > end) { this.sink = 0; this.hopV = 6; this.panic = 0.8; this.wait = 0; this.mud!.visible = false; this.set('graze'); this.goal.set(THREE.MathUtils.clamp(this.pos.x + rnd(-10, 10), -36, 36), 0, -rnd(...s.zone)); this.emit('surface', this); }
    } else if (st === 'hooked' || st === 'skid') {
      const toMe = Math.atan2(-this.pos.x, -this.pos.z), head = this.hit === 'head';
      this.turn(head ? toMe + (this.kind === 'giraffe' ? 0.35 : 0.95) : toMe + 1.9, dt * 9); move = 3.4; this.eyeBig = 1.7; // legs sprint, going nowhere
      lean = head ? -0.28 : 0.28; if (head) { neckX = 1.25; neckTo = 1.12; } else neckX = 0.1;
      neckZ = Math.sin(time * 22) * 0.25; stretchTo = 1.06 + Math.sin(time * 30) * 0.02;
      if (st === 'skid') { const k = Math.min(1, this.t / 0.34); this.pos.lerpVectors(this.from, this.to, ease(k)); lean *= 2; if (head) neckTo = 1.6; if (k >= 1) this.set('hooked'); }
      this.tumble += (lean - this.tumble) * Math.min(1, dt * 12);
    } else if (st === 'stretch') {
      // The joke: the neck (or the whole animal) stretches like gum before the body gives up.
      const k = Math.min(1, this.t / (this.s.pulls === 1 ? 0.22 : 0.34)), head = this.hit === 'head' && this.kind === 'giraffe';
      this.axisAlong(); this.eyeBig = 1.7 + k * 0.6; move = 5; this.tumble *= 1 - Math.min(1, dt * 14);
      if (head) { neckX = 1.5; neckTo = 1 + 2.6 * k; this.neckStretch = neckTo; } else { stretchTo = 1 + 1.5 * k; this.stretch = stretchTo; }
      if (k >= 1) this.launch();
    } else if (st === 'fly' || st === 'bounce') {
      const u = Math.min(1, this.t / this.T); this.pos.lerpVectors(this.from, this.to, u); y = this.from.y + (this.to.y - this.from.y) * u + 4 * this.H * u * (1 - u); useY = true;
      this.tumble = this.spin0 + (this.spin1 - this.spin0) * u; flop = true; kick = 1.25; this.eyeBig = 2;
      stretchTo = st === 'fly' ? 1 + 0.35 * (1 - u) : 1;
      if (u >= 1) { if (st === 'fly') this.land(); else { this.stretch = 0.6; this.set('down'); this.emit('drop', this); } }
    } else if (st === 'splat') {
      // Flat against the glass, sliding down.
      flop = true; kick = 0.25; neckX = 0; this.stretch = stretchTo = 0.12; const k = Math.min(1, this.t / 0.95);
      y = this.to.y - Math.max(0, k - 0.3) ** 2 * 3.2; useY = true; this.tumble = 0; this.eyeBig = 2.2;
      if (k >= 1) {
        this.from.set(this.pos.x, y, this.pos.z); this.to.set(PEN.x + rnd(-3, 3), s.back, PEN.z + rnd(-1, 1)); this.landing = 'back';
        this.T = 0.6; this.H = 1.2; this.spin0 = 0; this.spin1 = Math.PI; this.stretch = 1; this.set('fly');
      }
    } else if (st === 'down') {
      y = this.to.y; useY = true; flop = true; kick = 0.5; neckX = 1.5; this.tumble = this.spin1 + Math.sin(time * 11) * 0.07; this.eyeBig = 1.6;
      if (this.t > 0.5) { this.hopV = 6; this.set('rise'); this.emit('up', this); }
    } else if (st === 'plant') {
      y = this.to.y + Math.sin(time * 24) * 0.03; useY = true; flop = true; kick = 1.15; neckX = 0; this.tumble = this.spin1 + Math.sin(time * 17) * 0.08; this.eyeBig = 1.6; // head in the mud, legs going mad
      if (this.t > 1.1) { this.hopV = 8; this.set('rise'); this.emit('unplant', this); this.stretch = 1.5; }
    } else if (st === 'rise') {
      const k = Math.min(1, this.t / 0.45), end = Math.ceil(this.spin1 / (Math.PI * 2) - 0.01) * Math.PI * 2; this.tumble = this.spin1 + (end - this.spin1) * ease(k);
      const base = this.flung ? gy : 0; y = this.to.y + (base + s.com - this.to.y) * k + Math.sin(Math.PI * k) * 1.6; useY = true; flop = true; kick = 0.6;
      if (k >= 1) { this.tumble = 0; this.pos.y = 0; this.goal.copy(this.pos); this.wait = rnd(0.8, 2); this.hopV = 0; this.hop = 0; this.stretch = 0.75; if (this.flung) { this.flung = false; this.set('graze'); this.panic = 1; this.emit('back', this); } else { this.set('pen'); this.emit('penned', this); } }
    }

    if (!useY) { this.hopV -= 22 * dt; this.hop = Math.max(0, this.hop + this.hopV * dt); if (this.hop === 0 && this.hopV < 0) this.hopV = 0; y = gy + s.com + this.hop - this.sink * s.com * 1.35; }
    this.stretchV += ((stretchTo - this.stretch) * 320 - this.stretchV * 17) * dt; if (st !== 'stretch' && st !== 'splat') this.stretch = THREE.MathUtils.clamp(this.stretch + this.stretchV * dt, 0.2, 2.6);
    if (st !== 'stretch') this.neckStretch += (neckTo - this.neckStretch) * Math.min(1, dt * 14);

    // ---- pose
    if (this.leaving) this.shrink = Math.max(0, this.shrink - dt * 4);
    this.root.position.set(this.pos.x, y, this.pos.z); this.root.scale.setScalar(Math.max(0.001, this.shrink));
    Q.setFromUnitVectors(UP, V.copy(this.axis)); this.outer.quaternion.copy(Q); const inv = 1 / Math.sqrt(this.stretch); this.outer.scale.set(inv, this.stretch, inv);
    this.inner.quaternion.copy(Q).invert(); this.body.quaternion.setFromAxisAngle(UP, this.yaw).multiply(Q.setFromAxisAngle(X, this.tumble));
    const run = time * (move > 1.2 ? 26 : 11);
    this.legs.forEach((l, i) => l.step(dt, flop ? Math.sin(time * 21 + i * 1.9) * kick : Math.sin(run + l.phase) * Math.min(1.1, move * 0.5), flop ? Math.cos(time * 15 + i * 2.3) * kick * 0.5 * (i % 2 ? 1 : -1) : 0, 420, 22));
    const n = this.neck.length;
    this.neck.forEach(({ j, mesh }, i) => {
      const wave = flop && st !== 'splat' ? Math.sin(time * 9 - i * 0.75) * (n > 3 ? 0.42 : 0.35) * (kick > 0.4 ? 1 : 0.3) : 0;
      j.step(dt, neckX / n + wave, neckZ / n + (flop ? wave * 0.6 : 0), flop ? 130 : 190, flop ? 8 : 15);
      mesh.scale.y = this.neckStretch; const thin = 1 / Math.sqrt(this.neckStretch); mesh.scale.x = mesh.scale.z = Math.max(0.6, thin);
      if (i > 0) j.g.position.y = s.segLen * this.neckStretch;
    });
    this.head.position.y = s.segLen * this.neckStretch; this.head.rotation.x = flop ? 0 : -neckX * (this.grazing ? 0.35 : 0.9) + (st === 'stretch' ? 0.4 : 0);
    this.tail.step(dt, flop ? Math.sin(time * 18) : 0.35 + Math.sin(time * 4) * 0.1, Math.sin(time * 5 + this.yaw) * 0.5, 160, 9);
    this.wings.forEach((w, i) => w.step(dt, 0, (i ? -1 : 1) * (flop || move > 1.2 || this.hop > 0.05 ? 1 + Math.sin(time * 42) * 0.9 : 0.08), 900, 30));
    for (const e of this.eyes) e.scale.setScalar(this.eyeBig);
    const scream = flop || st === 'hooked' || st === 'stretch' || st === 'skid' ? 1 : 0.001, mo = this.mouth.scale.x / this.mouthSize, mn = Math.max(0.001, mo + (scream - mo) * Math.min(1, dt * 16)) * this.mouthSize; this.mouth.scale.set(mn, mn * (1.15 + Math.sin(time * 23) * 0.2), mn * 0.7);
    this.root.updateMatrixWorld(true);
  }

  private turn(to: number, k: number) { let d = (to - this.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; this.yaw += d * Math.min(1, k); }
}
