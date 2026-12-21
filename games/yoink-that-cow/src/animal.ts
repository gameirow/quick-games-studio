import * as THREE from 'three';
import { EYE, PEN } from './field.ts';
import { FIELD, HELM, JUMP, SQUASH } from './tuning.ts';
import { groundY } from './ground.ts';
import { clearIgloos } from './igloo.ts';
import { clearFountain } from './park.ts';
import { Rig, type Kind, type RigSource } from './rig.ts';
import { G, ICE, RULE, drift, type Rule } from './rules/places.ts';

export type State = 'graze' | 'hide' | 'hooked' | 'skid' | 'stretch' | 'fly' | 'bounce' | 'splat' | 'plant' | 'down' | 'rise' | 'pen';
export type Landing = 'plant' | 'back' | 'belly';
export type Events = (what: 'launch' | 'land' | 'plant' | 'drop' | 'up' | 'unplant' | 'penned' | 'dive' | 'surface' | 'splat' | 'back', a: Animal) => void;
type Grip = { at: THREE.Vector3; way: THREE.Vector3 };
interface Spec {
  pulls: number; speed: number; spins: number; longNeck?: boolean;
  /** Height of its middle when its head is in the mud, on its back, on its belly. */ low: Record<Landing, number>; /** How far it is tipped over when its head is in the mud. */ dive: number;
  /** How far the neck goes down to eat. */ graze: number; /** Nearest and furthest distance from the lookout. */ zone: [number, number]; /** Seconds of being aimed at before it runs. */ alert: number;
  /** Where the plunger sits, seen from the bone; from the model script. */ head: Grip; body: Grip; /** For aiming: height, forward, radius. */ hits: [number, number, number, 'body' | 'head'][];
  /** Flat against the screen: how far from the eye, how far below it. */ splat: [number, number];
}
const grip = (x: number, y: number, z: number, a: number, b: number, c: number): Grip => ({ at: new THREE.Vector3(x, y, z), way: new THREE.Vector3(a, b, c).normalize() });
export const SPEC: Record<Kind, Spec> = {
  chicken: { pulls: 1, speed: 4.6, spins: 3, low: { plant: 0.6, back: 0.38, belly: 0.4 }, dive: 2.2, graze: 1.5, zone: [36, 60], alert: 0.9, head: grip(0, 0.2, -0.04, 0, 0.8, -0.5), body: grip(-0.37, 0.04, 0, -1, 0.1, 0), hits: [[0.72, 0, 0.55, 'body'], [1.25, 0.35, 0.36, 'head']], splat: [2.5, 0.85] },
  pig: { pulls: 2, speed: 3.6, spins: 2, low: { plant: 1.05, back: 0.46, belly: 0.46 }, dive: 1.75, graze: 0.6, zone: [44, 72], alert: 1, head: grip(0, 0.32, 0.42, 0, 0.86, 0.5), body: grip(-0.53, 0.05, 0, -1, 0.1, 0), hits: [[0.92, 0.2, 0.6, 'body'], [0.92, -0.4, 0.6, 'body'], [1.28, 1, 0.5, 'head']], splat: [3.4, 0.6] },
  cow: { pulls: 2, speed: 3, spins: 2, low: { plant: 1.4, back: 0.56, belly: 0.56 }, dive: 1.75, graze: 1, zone: [54, 82], alert: 1.5, head: grip(0, 0.34, 0.46, 0, 0.73, 0.67), body: grip(-0.65, 0.07, 0, -1, 0.1, 0), hits: [[1.3, 0.35, 0.8, 'body'], [1.3, -0.5, 0.8, 'body'], [2, 1.45, 0.6, 'head']], splat: [4.6, 1.55] },
  giraffe: { pulls: 3, speed: 2.4, spins: 1, longNeck: true, low: { plant: 2.15, back: 0.8, belly: 0.72 }, dive: Math.PI, graze: 0, zone: [78, 108], alert: 1.3, head: grip(0, 0.47, 0.3, 0, 0.75, 0.55), body: grip(-0.56, 0.1, -0.1, -0.56, 0.1, 0), hits: [[2.3, 0, 1, 'body'], [1.1, 0, 0.8, 'body'], [3.4, 0.95, 0.55, 'head'], [4.2, 1.1, 0.55, 'head'], [4.75, 1.3, 0.6, 'head']], splat: [5, 2.9] },
  skunk: { pulls: 1, speed: 3.4, spins: 3, low: { plant: 0.85, back: 0.42, belly: 0.36 }, dive: 1.75, graze: 0.7, zone: [38, 88], alert: 99, head: grip(0, 0.24, 0.39, 0, 0.67, 0.74), body: grip(-0.37, 0.06, 0, -1, 0.1, 0), hits: [[0.72, 0.1, 0.5, 'body'], [1.1, 0.85, 0.4, 'head'], [1.6, -0.7, 0.45, 'body']], splat: [2.7, 0.6] },
  goat: { pulls: 2, speed: 4.4, spins: 2, low: { plant: 1.25, back: 0.5, belly: 0.5 }, dive: 1.75, graze: 1, zone: [46, 88], alert: 1.1, head: grip(0, 0.26, 0.45, 0, 0.79, 0.6), body: grip(-0.6, 0.07, 0, -1, 0.1, 0), hits: [[1.2, 0.3, 0.7, 'body'], [1.2, -0.5, 0.7, 'body'], [1.95, 1.35, 0.55, 'head']], splat: [3.6, 1.05] },
  bull: { pulls: 3, speed: 3.4, spins: 1, low: { plant: 1.75, back: 0.8, belly: 0.7 }, dive: 1.75, graze: 0.8, zone: [56, 90], alert: 1.8, head: grip(0, 0.36, 0.59, 0, 0.77, 0.63), body: grip(-0.79, 0.09, 0, -1, 0.1, 0), hits: [[1.6, 0.5, 1, 'body'], [1.5, -0.6, 0.95, 'body'], [2.5, 1.75, 0.75, 'head']], splat: [5, 1.1] },
  reindeer: { pulls: 3, speed: 4.2, spins: 1, low: { plant: 1.6, back: 0.46, belly: 0.48 }, dive: 1.75, graze: 1, zone: [70, 100], alert: 1.2, head: grip(0, 0.22, 0.3, 0, 0.96, 0.27), body: grip(-0.44, 0.06, 0, -1, 0.1, 0), hits: [[1.36, 0.35, 0.55, 'body'], [1.36, -0.45, 0.55, 'body'], [2.1, 1.05, 0.48, 'head'], [2.75, 0.45, 0.6, 'head']], splat: [4.8, 2] },
  polar: { pulls: 3, speed: 3.2, spins: 1, low: { plant: 1.6, back: 0.75, belly: 0.7 }, dive: 1.75, graze: 0.8, zone: [50, 90], alert: 1.6, head: grip(0, 0.32, 0.48, 0, 0.88, 0.46), body: grip(-0.8, 0.09, 0, -1, 0.1, 0), hits: [[1.45, 0.5, 0.95, 'body'], [1.45, -0.6, 0.95, 'body'], [2.2, 1.85, 0.6, 'head']], splat: [5, 1.3] },
  seal: { pulls: 2, speed: 2.6, spins: 2, low: { plant: 0.8, back: 0.42, belly: 0.4 }, dive: 1.75, graze: 0.6, zone: [40, 76], alert: 1.2, head: grip(0, 0.36, 0.19, -0.08, 0.87, 0.49), body: grip(-0.54, 0.07, 0, -1, 0.1, 0), hits: [[0.55, 0.6, 0.55, 'body'], [0.45, -0.3, 0.45, 'body'], [1.05, 0.85, 0.45, 'body'], [1.65, 0.95, 0.38, 'head']], splat: [3.2, 0.7] },
  penguin: { pulls: 1, speed: 3.8, spins: 3, low: { plant: 0.75, back: 0.4, belly: 0.4 }, dive: 2.2, graze: 0.9, zone: [38, 70], alert: 1, head: grip(0, 0.22, 0.2, -0.09, 0.81, 0.58), body: grip(-0.4, 0.04, 0, -1, 0.1, 0), hits: [[0.7, 0, 0.42, 'body'], [1.15, 0.05, 0.32, 'body'], [1.65, 0.12, 0.26, 'head']], splat: [2.6, 0.9] },
  yeti: { pulls: 3, speed: 3.4, spins: 1, low: { plant: 1.5, back: 0.65, belly: 0.65 }, dive: 2, graze: 0.5, zone: [55, 95], alert: 1.5, head: grip(0, 0.34, 0.45, -0.07, 0.53, 0.84), body: grip(-0.93, 0.06, 0, -1, 0.1, 0), hits: [[1.35, 0, 0.62, 'body'], [0.8, 0, 0.55, 'body'], [2.55, 0.15, 0.45, 'head']], splat: [5, 1.8] },
  zebra: { pulls: 2, speed: 4.4, spins: 2, low: { plant: 1.5, back: 0.46, belly: 0.48 }, dive: 1.75, graze: 1, zone: [56, 92], alert: 1.2, head: grip(0, 0.248, 0.258, -0.001, 0.609, 0.788), body: grip(-0.438, 0, 0, -0.999, -0.006, -0.008), hits: [[1.48, 0.35, 0.6, 'body'], [1.48, -0.4, 0.6, 'body'], [2.3, 0.95, 0.5, 'head']], splat: [4.6, 1.8] },
  ostrich: { pulls: 1, speed: 5, spins: 2, longNeck: true, low: { plant: 1.7, back: 0.7, belly: 0.65 }, dive: 2.4, graze: 0.6, zone: [48, 86], alert: 0.9, head: grip(0, 0.183, 0.191, 0.012, 0.783, 0.606), body: grip(-0.554, 0, 0, -1, 0, 0), hits: [[1.63, 0.1, 0.75, 'body'], [1.63, -0.55, 0.6, 'body'], [2.4, 0.45, 0.3, 'head'], [2.95, 0.5, 0.42, 'head']], splat: [4, 2.4] },
  elephant: { pulls: 3, speed: 2.6, spins: 1, low: { plant: 2, back: 0.95, belly: 0.9 }, dive: 1.75, graze: 0.8, zone: [62, 104], alert: 1.8, head: grip(0, 0.584, 0.609, 0.01, 0.649, 0.75), body: grip(-0.978, 0, 0, -1, 0, 0), hits: [[2.1, 0.5, 1.1, 'body'], [2.1, -0.7, 1.1, 'body'], [2.9, 1.5, 0.8, 'head']], splat: [5.4, 1.6] },
  lion: { pulls: 3, speed: 3.8, spins: 1, low: { plant: 1.4, back: 0.62, belly: 0.6 }, dive: 1.75, graze: 0.8, zone: [52, 92], alert: 1.4, head: grip(0, 0.389, 0.406, 0.011, 0.698, 0.702), body: grip(-0.461, 0, 0, -1, 0, 0), hits: [[1.17, 0.3, 0.6, 'body'], [1.17, -0.5, 0.6, 'body'], [1.9, 1.0, 0.65, 'head']], splat: [4.6, 1.3] },
  monkey: { pulls: 1, speed: 4.6, spins: 3, low: { plant: 0.87, back: 0.36, belly: 0.36 }, dive: 1.8, graze: 0.45, zone: [44, 84], alert: 0.9, head: grip(0, 0.243, 0.253, 0.01, 0.647, 0.753), body: grip(-0.27, 0, 0, -0.999, -0.01, 0), hits: [[0.87, 0, 0.42, 'body'], [1.428, 0.2515, 0.399, 'head']], splat: [3.4, 1.17] },
  babydino: { pulls: 1, speed: 4.1, spins: 3, low: { plant: 0.86, back: 0.53, belly: 0.53 }, dive: 1.8, graze: 0.45, zone: [39, 70], alert: 1, head: grip(0, 0.298, 0.311, 0.01, 0.664, 0.736), body: grip(-0.46, 0, 0, -1, 0, 0), hits: [[0.86, 0, 0.64, 'body'], [1.59, 0.8228, 0.502, 'head']], splat: [3.5, 1.14] },
  trike: { pulls: 2, speed: 3.3, spins: 2, low: { plant: 1.17, back: 0.7, belly: 0.7 }, dive: 1.8, graze: 0.45, zone: [51, 87], alert: 1.45, head: grip(0, 0.39, 0.407, 0.009, 0.683, 0.719), body: grip(-0.68, 0, 0, -1, 0, 0), hits: [[1.17, -0.41, 0.84, 'body'], [1.2, 0.37, 0.79, 'body'], [2, 1, 0.75, 'body'], [1.59, 1.291, 0.65, 'head']], splat: [5, 1.2] },
  longneck: { pulls: 3, speed: 2.4, spins: 1, longNeck: true, low: { plant: 1.59, back: 0.86, belly: 0.86 }, dive: 3.14, graze: 0, zone: [75, 106], alert: 1.6, head: grip(0, 0.325, 0.339, 0.011, 0.697, 0.703), body: grip(-0.73, 0, 0, -1, 0, 0), hits: [[1.6, -0.52, 0.98, 'body'], [1.61, 0.62, 1, 'body'], [4.48, 1.324, 0.536, 'head'], [2.72, 1.05, 0.48, 'head'], [3.59, 1.1, 0.46, 'head']], splat: [6, 3] },
  trex: { pulls: 3, speed: 3.3, spins: 1, low: { plant: 1.63, back: 0.86, belly: 0.86 }, dive: 1.8, graze: 0.45, zone: [59, 98], alert: 1.7, head: grip(0, 0.503, 0.525, 0.01, 0.7, 0.701), body: grip(-0.76, 0, 0, -1, 0, 0), hits: [[1.63, -0.43, 1, 'body'], [1.79, 0.5, 0.92, 'body'], [2.75, 1.4901, 0.832, 'head'], [2.75, 2.22, 0.454, 'head']], splat: [6, 2] },
  pigeon: { pulls: 1, speed: 4.3, spins: 3, low: { plant: 0.74, back: 0.45, belly: 0.45 }, dive: 1.8, graze: 0.45, zone: [37, 63], alert: 0.85, head: grip(0, 0.184, 0.192, 0.01, 0.678, 0.723), body: grip(-0.39, 0, 0, -0.994, 0, 0.04), hits: [[0.74, 0, 0.56, 'body'], [1.337, 0.4159, 0.3078, 'head']], splat: [2.45, 0.84] },
  keeper: { pulls: 2, speed: 3.6, spins: 2, low: { plant: 1.225, back: 0.43, belly: 0.43 }, dive: 1.8, graze: 0.2, zone: [45, 79], alert: 1.3, head: grip(0, 0.357, 0.372, -0.005, -0.067, 0.997), body: grip(-0.49, 0, 0, -0.99, -0.083, -0.002), hits: [[1.26, 0, 0.64, 'body'], [0.58, 0, 0.44, 'body'], [2.096, 0.249, 0.4446, 'head']], splat: [3.6, 1.65] },
  toad: { pulls: 1, speed: 3.6, spins: 3, low: { plant: 0.534, back: 0.47, belly: 0.47 }, dive: 1.8, graze: 0.45, zone: [34, 62], alert: 0.93, head: grip(0, 0.264, 0.276, 0.008, 0.753, 0.645), body: grip(-0.543, 0, 0, -0.965, 0, 0.177), hits: [[0.54, -0.063, 0.63, 'body'], [0.939, 0.372, 0.4332, 'head']], splat: [2.88, 0.689] },
  gator: { pulls: 3, speed: 2.9, spins: 1, low: { plant: 0.629, back: 0.445, belly: 0.445 }, dive: 1.8, graze: 0.27, zone: [48, 89], alert: 1.5, head: grip(0, 0.324, 0.338, 0.01, 0.725, 0.673), body: grip(-0.585, 0, 0, -1, 0, 0), hits: [[0.63, -0.58, 0.71, 'body'], [0.63, 0.4, 0.7, 'body'], [0.52, -1.47, 0.446, 'body'], [0.952, 1.2102, 0.5244, 'head'], [0.952, 2.04, 0.454, 'head']], splat: [4.7, 0.73] },
  bat: { pulls: 2, speed: 4.1, spins: 2, low: { plant: 0.691, back: 0.31, belly: 0.31 }, dive: 1.8, graze: 0.18, zone: [36, 68], alert: 1.16, head: grip(0, 0.214, 0.223, 0.009, 0.681, 0.721), body: grip(-0.286, 0, 0, -1, 0, 0), hits: [[0.736, 0.01, 0.593, 'body'], [1.104, 0.2154, 0.365, 'head']], splat: [2.86, 0.8] },
  ghost: { pulls: 1, speed: 3.1, spins: 3, low: { plant: 0.941, back: 0.55, belly: 0.55 }, dive: 1.8, graze: 0.12, zone: [44, 84], alert: 1.5, head: grip(0, 0.367, 0.383, -0.004, 0.667, 0.742), body: grip(-0.62, 0, 0, -0.906, 0.24, -0.269), hits: [[1, 0, 0.657, 'body'], [1.646, 0.2164, 0.5928, 'head'], [0.5, 0, 0.61, 'body']], splat: [3.43, 1.1] },
  alien: { pulls: 2, speed: 3.3, spins: 2, low: { plant: 1.4, back: 0.56, belly: 0.56 }, dive: 1.75, graze: 1, zone: [50, 82], alert: 1.6, head: grip(0, 0.34, 0.46, 0, 0.73, 0.67), body: grip(-0.65, 0.07, 0, -1, 0.1, 0), hits: [[1.3, 0.35, 0.8, 'body'], [1.3, -0.5, 0.8, 'body'], [2, 1.45, 0.6, 'head']], splat: [4.6, 1.55] },
};
const mudG = new THREE.SphereGeometry(1.05, 20, 8).scale(1, 0.14, 1), mudM = new THREE.MeshLambertMaterial({ color: 0x6b4526 });

const { clamp } = THREE.MathUtils, TAU = Math.PI * 2, rnd = (a: number, b: number) => a + Math.random() * (b - a), ease = (k: number) => k * k * (3 - 2 * k);
const bowlG = new THREE.SphereGeometry(1, 28, 18), bowlM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, // retro astronaut glass helmet: crystal-clear middle, bright sky-glass rim & crisp twin curved highlights
  vertexShader: 'varying vec3 n, v; void main(){ n = normalize(normalMatrix*normal); vec4 p = modelViewMatrix*vec4(position,1.); v = normalize(-p.xyz); gl_Position = projectionMatrix*p; }',
  fragmentShader: 'varying vec3 n, v; void main(){ vec3 N = normalize(n), V = normalize(v); float f = pow(1.-abs(dot(N,V)), 1.85), s1 = pow(max(dot(reflect(-V,N), normalize(vec3(-.45,.72,.58))),0.), 42.), s2 = pow(max(dot(reflect(-V,N), normalize(vec3(.55,.35,.7))),0.), 24.)*.38; gl_FragColor = vec4(mix(vec3(.78,.94,1.), vec3(1.), clamp(s1+s2,0.,1.)), .08 + .82*f + s1*.95 + s2*.5); }' });
const collarG = new THREE.TorusGeometry(0.64, 0.11, 10, 28).rotateX(Math.PI / 2), collarM = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.65, roughness: 0.28 });
const stripeG = new THREE.TorusGeometry(0.66, 0.036, 8, 28).rotateX(Math.PI / 2), stripeM = new THREE.MeshLambertMaterial({ color: 0xe63b2e });
const stemG = new THREE.CylinderGeometry(0.032, 0.044, 0.52, 8).translate(0, 0.26, 0), bulbG = new THREE.SphereGeometry(0.115, 14, 10), alienM = new THREE.MeshLambertMaterial({ color: 0x52e838, emissive: 0x1b6612 }), bulbM = new THREE.MeshBasicMaterial({ color: 0xbaff52 }), hoofG = new THREE.SphereGeometry(0.16, 12, 8).scale(1.15, 0.7, 1.3), zipG = new THREE.BoxGeometry(0.07, 0.06, 0.82), zipM = new THREE.MeshStandardMaterial({ color: 0xdce4ee, metalness: 0.85, roughness: 0.25 });
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), WIDE = 36;
/** A value on a spring: overshoots and wobbles on its way to where it should be. */
class Spring { v = 0; x: number; constructor(x: number) { this.x = x; } to(x: number, stiff: number, damp: number, dt: number): number { this.v += ((x - this.x) * stiff - this.v * damp) * dt; return (this.x += this.v * dt); } }

export class Animal {
  readonly rig: Rig; state: State = 'graze'; readonly pos = new THREE.Vector3(); yaw = 0; pullsLeft = 1; hit: 'body' | 'head' = 'body'; landing: Landing = 'plant'; t = 0;
  /** Set to choose how it lands; otherwise it is a surprise. */ force: Landing | null = null; /** Set before the last heave: it flies into the player's face first. */ willSplat = false;
  /** Everyone in the field, and how lively they are: rises with every order. */ static herd: Animal[] = []; static zest = 1; /** The order number: some kinds start hopping. */ static level = 1; /** Seconds everyone stands still and stares at the player (the dinner bell). */ static stare = 0;
  /** The place's own rule: gravity, hops for everyone, longer and higher flights (the moon). */ static rule: Rule = RULE.farm;
  private panic = 0; private wary = 0; private juke = 0; private jukeT = 0; private eating = false; private sink = 0; private hideFor = 2; private mud: THREE.Mesh | null = null; /** On its way back to the field. */ flung = false; private stride = Math.random() * 9; private flap = 0; private jumpIn = rnd(1, 4); private crouch = 0; private vx = 0; private vz = 0;
  private spec: Spec; private goal = new THREE.Vector3(); private wait = 3; private from = new THREE.Vector3(); private to = new THREE.Vector3(); private T = 1; private H = 5; private spin0 = 0; private spin1 = 0; private tumble = 0; private hop = 0; private hopV = 0; private y = 0;
  private bend = new Spring(0); private sway = new Spring(0); private neck = new Spring(1); private long = new Spring(1); private axis = new THREE.Vector3(0, 1, 0); private eyes = new Spring(1); private mouth = 0; private lids = 0.4; private splay = new Spring(0); private trail = new Spring(0);
  readonly kind: Kind; private emit: Events; private scene: THREE.Scene; private helm: THREE.Object3D | null = null; private antennae: THREE.Group | null = null;
  /** Fishbowl helmets on everyone (the moon), and glowing eyes in the dark (Farm at Night). */ static helmet = false; static glowing = false;
  static helmets(on: boolean): void { Animal.helmet = on; for (const a of Animal.made) a.dress(); }
  static glows(on: boolean): void { Animal.glowing = on; for (const a of Animal.made) a.rig.glow(on); }
  private static made: Animal[] = [];
  /** A glass bowl on the head bone, sized to the animal, with a metal collar. Built the first time it's needed. */
  private dress(): void {
    if (Animal.helmet && !this.helm) {
      const [r, up, fwd] = HELM[this.kind], head = this.rig.bone('head'), w = new THREE.Vector3(); this.rig.root.updateMatrixWorld(true); head.getWorldScale(w);
      const h = new THREE.Group(), bowl = new THREE.Mesh(bowlG, bowlM), collar = new THREE.Mesh(collarG, collarM), stripe = new THREE.Mesh(stripeG, stripeM); bowl.renderOrder = 2; collar.position.y = -0.78; stripe.position.y = -0.78; h.add(bowl, collar, stripe);
      h.scale.setScalar(r / w.x); h.position.set(0, up / w.y, fwd / w.z); head.add(h); this.helm = h;
    }
    if (this.helm) this.helm.visible = Animal.helmet;
  }
  /** The alien's giveaway costume bits: two glowing green antennae on the head, green alien feet peeking out, and a shiny zip under the belly. */
  private dressAlien(): void {
    const head = this.rig.bone('head'), body = this.rig.bone('body'), w = new THREE.Vector3(); this.rig.root.updateMatrixWorld(true); head.getWorldScale(w);
    const ant = new THREE.Group(); ant.position.set(0, 0.36 / w.y, 0.14 / w.z); ant.scale.setScalar(1 / w.x);
    for (const s of [-1, 1]) {
      const stalk = new THREE.Group(); stalk.position.set(s * 0.16, 0, 0); stalk.rotation.set(0.18, 0, -s * 0.38);
      const rod = new THREE.Mesh(stemG, alienM), tip = new THREE.Mesh(bulbG, bulbM); tip.position.y = 0.54; stalk.add(rod, tip); ant.add(stalk);
    }
    head.add(ant); this.antennae = ant;
    body.getWorldScale(w); const zip = new THREE.Mesh(zipG, zipM); zip.scale.setScalar(1 / w.x); zip.position.set(0, -0.58 / w.y, 0.05 / w.z); body.add(zip);
    for (const n of ['FL2', 'FR2', 'BL2', 'BR2']) { const b = this.rig.bone(n); if (!b) continue; b.getWorldScale(w); const f = new THREE.Mesh(hoofG, alienM); f.scale.setScalar(1 / w.x); f.position.set(0, -0.42 / w.y, 0.06 / w.z); b.add(f); }
  }
  constructor(kind: Kind, src: RigSource, scene: THREE.Scene, emit: Events) { this.kind = kind; this.emit = emit; this.scene = scene; this.spec = SPEC[kind]; this.rig = new Rig(src); scene.add(this.rig.root); Animal.made.push(this); this.dress(); if (kind === 'alien') this.dressAlien(); if (Animal.glowing) this.rig.glow(true); }

  /** Put down standing still: nothing carries over from what it was doing before, so a new round's herd doesn't hop, stretch or swing its heads on the first frames. */
  place(x: number, z: number, yaw: number): void {
    this.pos.set(x, 0, z); this.goal.copy(this.pos); this.vx = this.vz = 0; this.yaw = yaw; this.set('graze'); this.tumble = 0; this.wait = rnd(2, 4);
    this.hop = this.hopV = this.sink = this.panic = this.wary = this.juke = this.jukeT = this.flap = this.mouth = 0; this.eating = false; this.lids = 0.42; this.jumpIn = rnd(1, 4); this.axis.set(0, 1, 0);
    for (const [s, x0] of [[this.bend, 0], [this.sway, 0], [this.neck, 1], [this.long, 1], [this.eyes, 1], [this.splay, 0], [this.trail, 0]] as const) { s.x = x0; s.v = 0; }
  }
  walkTo(x: number, z: number): void { this.goal.set(x, 0, z); }
  /** Somewhere in its own part of the field; fromSide: it walks in from the edge. */
  placeInField(fromSide = false): void {
    const z = -rnd(...this.spec.zone), half = Math.min(34, -z * 0.42), x = rnd(-half, half); this.place(x, z, rnd(0, TAU)); this.wait = rnd(0, 3); if (this.mud) this.mud.visible = false;
    if (!fromSide && this.spec.graze > 0 && this.wait < 2.6 && this.wait > 0.5) this.bend.x = this.spec.graze; // one that starts out eating already has its head down
    if (Animal.rule.slip && clearIgloos(this.pos)) this.goal.copy(this.pos);
    if (Animal.rule.dodge && clearFountain(this.pos)) this.goal.copy(this.pos);
    if (fromSide) { this.pos.x = (Math.random() < 0.5 ? -1 : 1) * (half + rnd(22, 34)); this.wait = 0; }
  }
  remove(): void { const i = Animal.made.indexOf(this); if (i >= 0) Animal.made.splice(i, 1); this.rig.dispose(); this.scene.remove(this.rig.root); if (this.mud) this.scene.remove(this.mud); }
  /** Round targets in the world, for aiming. */
  spheres(): { c: THREE.Vector3; r: number; part: 'body' | 'head' }[] {
    const y = groundY(this.pos.x, this.pos.z) + this.hop - this.sink * this.rig.mid * 1.35, s = Math.sin(this.yaw), c = Math.cos(this.yaw); return this.spec.hits.map(([h, z, r, part]) => ({ c: new THREE.Vector3(this.pos.x + s * z, y + h, this.pos.z + c * z), r, part }));
  }
  /** Being watched through the zoom makes it nervous, then it runs. */
  notice(dt: number): void { if (this.state !== 'graze' || this.panic > 0) return; this.wary += dt * Animal.zest * (Animal.rule.dodge ? 4 : 2); if (this.wary > this.spec.alert * 2) this.bolt(); }
  /** Dino Valley volcanic tremor: pops grazing animals into the air in panic. */
  quakePop(): void { if (this.state !== 'graze' || this.hop > 0.2) return; this.hopV = rnd(4.5, 7); this.eyes.x = 1.65; this.panic = Math.max(this.panic, 1.1); }
  /** Run! way: -1 left, 1 right. Pigs often dig in instead, giraffes go behind a tree. */
  bolt(way = Math.random() < 0.5 ? -1 : 1): void {
    if (this.state !== 'graze' || Animal.stare > 0) return; this.wary = 0; this.eating = false; this.hopV = rnd(3, 5); this.eyes.x = 1.5;
    if (this.kind === 'pig' && Math.random() < 0.7) { this.dig(); return; }
    this.panic = rnd(1.6, 2.6); this.wait = 0; if (this.kind === 'giraffe') this.takeCover(); else this.goal.set(clamp(this.pos.x + way * rnd(14, 26), -WIDE, WIDE), 0, -rnd(...this.spec.zone));
  }
  /** Something happened next to it: a hop in the pen, a run in the field. */
  startle(strength = 1): void { if (this.state === 'pen') { this.hopV = rnd(3, 5.5) * strength; this.eyes.x = 1.5; } else this.bolt(); }
  /** The plunger came off: back to eating, after a short run. */
  free(): void { this.set('graze'); this.panic = 1.5; this.wait = 0; const [a, b] = this.spec.zone; this.goal.set(this.pos.x + rnd(-12, 12), 0, clamp(this.pos.z - 8, -b, -a)); }
  /** Knocked out of the pen, back to the field. */
  fling(x = rnd(-22, 22), z = -rnd(44, 58), H = 8, T = 1): void {
    this.from.copy(this.rig.root.position).setY(this.y); this.to.set(x, 0, z); this.to.y = groundY(this.to.x, this.to.z) + this.spec.low.back; this.landing = 'back'; this.flung = true;
    this.T = T * Animal.rule.air; this.H = H * Animal.rule.arc; this.spin0 = 0; this.spin1 = Math.PI * 5; this.axis.set(0, 1, 0); this.long.x = 1.5; this.crouch = 0; this.set('fly');
  }
  /** Blown out of the field by the hay bomb, straight into the pen. */
  blast(): void { this.sink = 0; this.hop = this.hopV = this.crouch = 0; this.eating = false; this.hit = 'body'; if (this.mud) this.mud.visible = false; this.launch(); }
  /** Knocked over by the hay bomb: a short tumble away from it, then back to eating. */
  knockOver(from: THREE.Vector3): void { this.sink = 0; if (this.mud) this.mud.visible = false; V.copy(this.pos).sub(from).setY(0); if (V.lengthSq() < 0.01) V.set(1, 0, 0); V.normalize().multiplyScalar(rnd(5, 9)).add(this.pos); const [a, b] = this.spec.zone; this.fling(clamp(V.x, -WIDE, WIDE), clamp(V.z, -b, -a), 3.5, 0.8); }
  private takeCover(): void { const [a, b] = this.spec.zone, c = FIELD.cover.filter(([, z]) => -z > a - 8 && -z < b - 3), q = c[Math.floor(Math.random() * c.length)]; if (q) this.goal.set((q[0] / q[1]) * (q[1] - 4), 0, q[1] - 4); }
  private dig(): void { this.vx = this.vz = 0; this.set('hide'); this.hideFor = rnd(1.4, 2.4); if (!this.mud) { this.mud = new THREE.Mesh(mudG, mudM); this.mud.receiveShadow = true; this.scene.add(this.mud); } const x = this.pos.x + Math.sin(this.yaw) * 0.95, z = this.pos.z + Math.cos(this.yaw) * 0.95; this.mud.position.set(x, groundY(x, z) + 0.04, z); this.mud.visible = true; this.emit('dive', this); }
  /** Where to go next, each kind in its own way. */
  private wander(): void {
    const [a, b] = this.spec.zone; if (this.state === 'pen') { this.goal.set(PEN.x + rnd(1.6 - PEN.hw, PEN.hw - 1.6), 0, PEN.z + rnd(1.4 - PEN.hd, PEN.hd - 1.4)); return; }
    if (this.kind === 'pig' && Math.random() < 0.3) { this.dig(); return; }
    if (this.kind === 'giraffe' && Math.random() < 0.5) { this.takeCover(); return; }
    if (this.kind === 'skunk' && Animal.herd.length) { const o = Animal.herd[Math.floor(Math.random() * Animal.herd.length)]; this.goal.set(o.pos.x * 0.95, 0, clamp(o.pos.z + 3, -b, -a)); return; } // strolls right in front of somebody
    if (this.kind === 'bull' && Math.random() < 0.4) this.panic = 2.2; this.goal.set(clamp(this.pos.x + rnd(-16, 16), -WIDE, WIDE), 0, clamp(this.pos.z + rnd(-10, 10), -b, -a));
  }
  /** less: yanks the Toffee head saves; never below one. */
  hook(part: 'body' | 'head', less = 0): void { this.vx = this.vz = 0; this.hit = part; this.pullsLeft = Math.max(1, this.spec.pulls - less); this.eating = false; this.sink = 0; if (this.mud) this.mud.visible = false; this.hopV = 5; this.bend.v += rnd(-14, 14); this.sway.v += rnd(-14, 14); this.set('hooked'); }
  /** One heave on the rope. True when it was the last one. */
  pull(): boolean {
    if (this.state !== 'hooked') return false;
    this.axis.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    if (--this.pullsLeft > 0) { this.from.copy(this.pos); this.to.copy(this.pos).multiplyScalar(Animal.rule.slip ? ICE.skid : 0.84).setY(0); this.long.v += 7; if (this.hit === 'head') this.neck.v += this.spec.longNeck ? 16 : 6; this.set('skid'); return false; }
    this.set('stretch'); return true;
  }
  private set(s: State): void { this.state = s; this.t = 0; this.crouch = 0; }
  private turnTo(to: number, k: number): void { let d = (to - this.yaw) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; this.yaw += d * Math.min(1, k); }
  private launch(): void {
    const dist = Math.hypot(this.pos.x, this.pos.z), { low, spins, dive, splat } = this.spec; this.landing = this.force ?? (['back', 'plant', 'belly', 'plant'] as const)[Math.floor(Math.random() * 4)]; this.force = null;
    this.from.set(this.pos.x, this.y, this.pos.z); this.to.set(PEN.x + rnd(3.5 - PEN.hw, PEN.hw - 3.5), low[this.landing], PEN.z + rnd(-1.6, 1.6)); this.T = clamp(0.75 + dist * 0.006, 0.95, 1.4) * Animal.rule.air; this.H = (6 + dist * 0.07) * Animal.rule.arc;
    this.spin0 = this.tumble; this.spin1 = (this.landing === 'belly' ? 0 : this.landing === 'plant' ? dive : Math.PI) + TAU * spins; this.axis.set(-this.pos.x, 0, -this.pos.z).normalize().multiplyScalar(0.45).setY(0.9).normalize(); this.long.x = 1.7; this.set('fly'); this.emit('launch', this);
    this.yaw = Math.atan2(-this.pos.x, -this.pos.z) + (Math.random() < 0.5 ? 1 : -1) * rnd(0.7, 1.4);
    if (this.willSplat) { V.copy(this.from).sub(EYE).setY(0).normalize(); this.to.copy(EYE).addScaledVector(V, splat[0]); this.to.y -= splat[1]; this.spin1 = TAU * 2; this.H = 6; this.yaw = Math.atan2(EYE.x - this.to.x, EYE.z - this.to.z); }
  }

  update(dt: number, time: number): void {
    this.t += dt; const s = this.spec, st = this.state, head = this.hit === 'head', gy = groundY(this.pos.x, this.pos.z), loose = st === 'fly' || st === 'bounce' || st === 'down' || st === 'plant' || st === 'rise' || st === 'splat';
    let walk = 0, bend = 0, sway = 0, neck = 1, long = 1, lean = 0, air = false, splay = 0, trail = 0, eyes = 1, lids = 0.42, mouth = 0, nod = 0, roll = 0, wave = 0, step = 0, flap = 0;

    if (st === 'graze' || st === 'pen') {
      V.copy(this.goal).sub(this.pos).setY(0); const d = V.length();
      const wild = st === 'graze', fast = wild && (this.panic > 0 || Math.abs(this.pos.x) > WIDE + 4); this.panic = Math.max(0, this.panic - dt); this.wary = Math.max(0, this.wary - dt * 0.7);
      const still = wild && Animal.stare > 0, jump = wild ? (Animal.rule.hop ? { from: 1, ...Animal.rule.hop } : JUMP[this.kind]) : undefined;
      if (still) { this.crouch = 0; this.goal.copy(this.pos); this.turnTo(Math.atan2(-this.pos.x, -this.pos.z), dt * 6); }
      else if (jump && Animal.level >= jump.from && (this.jumpIn -= dt) <= 0 && this.hop === 0 && this.crouch <= 0) { this.crouch = SQUASH; this.axis.set(0, 1, 0); }
      if (this.crouch > 0 && (this.crouch -= dt) <= 0) { this.hopV = Math.sqrt(2 * G * Animal.rule.gravity * jump!.height); this.long.x = 1.35; this.jumpIn = rnd(...jump!.every); }
      const slip = Animal.rule.slip > 0;
      let tx = 0, tz = 0, wantSp = 0;
      if (still) { eyes = 1.45; lids = 0; neck = 1.08; }
      else if (d > 0.4 && this.crouch <= 0) {
        const sp = s.speed * (fast ? 2.1 : 1) * (wild ? Animal.zest * (Animal.rule.dodge ? 1.22 : 1) : 0.45); V.normalize();
        if (wild && d > 2 && (this.kind === 'chicken' || this.kind === 'goat' || fast || (Animal.rule.dodge && (this.kind === 'penguin' || this.kind === 'zebra')))) { // zigzag, with sudden changes of mind
          this.jukeT -= dt; if (this.jukeT <= 0) { this.jukeT = rnd(0.3, 0.8); this.juke = rnd(-1, 1) * (this.kind === 'chicken' ? 1.35 : this.kind === 'goat' ? 1.1 : Animal.rule.dodge ? 0.85 : 0.5); }
          V.applyAxisAngle(UP, this.juke); if (this.kind === 'goat' && this.hop === 0) this.hopV = rnd(4, 6);
        }
        wantSp = sp;
        if (slip) { tx = V.x * sp; tz = V.z * sp; } else { this.pos.addScaledVector(V, Math.min(d, sp * dt)); if (Animal.rule.dodge && clearFountain(this.pos)) { this.goal.copy(this.pos); this.wait = 0; } }
        this.turnTo(Math.atan2(V.x, V.z), dt * (fast ? 9 : 5)); this.eating = false; this.wait = wild ? rnd(0.4, 2.4) / Animal.zest + 1.5 : rnd(1.5, 4);
        walk = fast ? 1 : 0.5; step = Math.min(30, (sp / this.rig.mid) * 6); bend = 0.12 + Math.sin(time * 3.2) * 0.05; if (fast) { eyes = 1.4; lids = 0.1; flap = 0.8; }
      } else {
        this.wait -= dt; this.eating = s.graze > 0 && this.wait < 2.6 && this.wait > 0.5; if (this.wait <= 0) { this.wait = rnd(1, 2); this.wander(); }
        bend = this.eating ? s.graze + Math.sin(time * (this.kind === 'chicken' ? 11 : 4)) * (this.kind === 'chicken' ? 0.5 : 0.08) : Math.sin(time * 0.8) * 0.06; sway = this.eating ? 0 : Math.sin(time * 0.6) * 0.16; nod = 0.08;
      }
      if (slip) {
        [this.vx, this.vz] = drift(this.vx, this.vz, tx, tz, dt);
        this.pos.x += this.vx * dt; this.pos.z += this.vz * dt;
        // soft comic bounce off the field or pen edges so nobody ever slides out of reach
        if (wild) {
          const [a, b] = s.zone, lim = Math.abs(this.pos.x) > WIDE + 4 ? Math.abs(this.pos.x) : WIDE;
          if (this.pos.x < -lim) { this.pos.x = -lim; this.vx = Math.abs(this.vx) * 0.5; } else if (this.pos.x > lim) { this.pos.x = lim; this.vx = -Math.abs(this.vx) * 0.5; }
          if (this.pos.z > -a) { this.pos.z = -a; this.vz = -Math.abs(this.vz) * 0.5; } else if (this.pos.z < -b) { this.pos.z = -b; this.vz = Math.abs(this.vz) * 0.5; }
          if (clearIgloos(this.pos)) { this.goal.copy(this.pos); this.wait = 0; this.vx *= -0.4; this.vz *= -0.4; }
        } else {
          const lx = PEN.x - PEN.hw + 1.4, rx = PEN.x + PEN.hw - 1.4, fz = PEN.z - PEN.hd + 1.2, bz = PEN.z + PEN.hd - 1.2;
          if (this.pos.x < lx) { this.pos.x = lx; this.vx = Math.abs(this.vx) * 0.5; } else if (this.pos.x > rx) { this.pos.x = rx; this.vx = -Math.abs(this.vx) * 0.5; }
          if (this.pos.z < fz) { this.pos.z = fz; this.vz = Math.abs(this.vz) * 0.5; } else if (this.pos.z > bz) { this.pos.z = bz; this.vz = -Math.abs(this.vz) * 0.5; }
        }
        const spd = Math.hypot(this.vx, this.vz), sideSlip = this.vx * Math.cos(this.yaw) - this.vz * Math.sin(this.yaw);
        if (wantSp > 0 && spd < wantSp * 0.72) { walk = 1; step = Math.min(34, (wantSp / this.rig.mid) * 9); eyes = Math.max(eyes, 1.32); } // legs churning frantically for traction on ice
        if (spd > 0.9 && (wantSp === 0 || Math.abs(sideSlip) > 1.1)) { // coasting or drifting sideways: splay legs, lean, panic!
          const slide = clamp(spd / 5.5, 0, 1);
          splay = Math.max(splay, 0.25 + slide * 0.45); sway += clamp(sideSlip * 0.12, -0.45, 0.45); roll += clamp(sideSlip * 0.08, -0.35, 0.35);
          eyes = Math.max(eyes, 1.38); lids = Math.min(lids, 0.12); mouth = Math.max(mouth, 0.35 * slide); flap = Math.max(flap, 0.75 * slide); this.eating = false;
        }
      }
      if (this.state === 'hide') return;
      if (this.crouch > 0) { long = 0.66; walk = 0; eyes = 1.3; bend = 0.1; this.eating = false; }
      if (this.hop > 0.3 && (this.kind === 'chicken' || this.kind === 'pigeon') && this.hopV > -12) flap = 1;
      if (this.kind === 'bat') flap = this.hop > 0 ? 0.82 : 0.35;
      mouth = 0.07 + 0.07 * Math.sin(time * 7.5); roll = Math.sin(time * 7.5) * 0.035; // chewing, unimpressed
      if (st === 'pen') { const dizzy = Math.max(0, 1 - this.t / 2.6); bend += Math.cos(time * 5) * 0.3 * dizzy; sway += Math.sin(time * 5) * 0.4 * dizzy; roll += Math.sin(time * 5) * 0.35 * dizzy; eyes = 1 + 0.22 * dizzy; mouth = Math.max(mouth, 0.35 * dizzy); lids = 0.42 - 0.1 * dizzy; }
      this.tumble = 0;
    } else if (st === 'hide') { // a pig in its hole: only eyes and ears stick out
      const end = this.hideFor; this.sink = Math.min(1, this.t / 0.25) * clamp((end - this.t) / 0.15, 0, 1); bend = -0.3; walk = 0.4; step = 14; eyes = 1.25; lids = 0.1; sway = Math.sin(time * 5) * 0.3;
      if (this.t > end) { this.sink = 0; this.hopV = 6; this.panic = 0.8; this.wait = 0; this.mud!.visible = false; this.set('graze'); this.goal.set(clamp(this.pos.x + rnd(-10, 10), -WIDE, WIDE), 0, -rnd(...s.zone)); this.emit('surface', this); }
    } else if (st === 'hooked' || st === 'skid') {
      const toMe = Math.atan2(-this.pos.x, -this.pos.z); this.turnTo(head ? toMe + 0.6 : toMe + 1.9, dt * 9); eyes = 1.62; lids = 0; mouth = 0.85 + Math.sin(time * 26) * 0.15; sway = Math.sin(time * 22) * 0.3; walk = 1.1; step = 27; flap = 1; // legs sprint, going nowhere
      lean = head ? -0.2 : 0.16; bend = head ? 0.6 : -0.1; neck = head ? 1.18 : 1;
      if (st === 'skid') { const k = Math.min(1, this.t / 0.36); this.pos.lerpVectors(this.from, this.to, ease(k)); walk = 0; trail = -0.55; lean *= 1.8; if (head) { neck = s.longNeck ? 2 : 1.4; bend = 0.8; } if (!head || !s.longNeck) long = 1.25; if (k >= 1) this.set('hooked'); }
    } else if (st === 'stretch') { // the joke: it stretches like gum before the feet give up
      const k = Math.min(1, this.t / (s.pulls === 1 ? 0.28 : 0.42)), e = k * k; flap = 1; eyes = 1.62 + e * 0.25; lids = 0; mouth = 1; trail = -0.55; lean = head ? -0.12 : 0;
      if (head && s.longNeck) { bend = 0.8; neck = 1 + 3.1 * e; this.neck.x = neck; this.neck.v = 0; } else { if (head) { neck = 1.2 + 0.7 * e; bend = 0.5; this.neck.x = neck; this.neck.v = 0; } long = 1 + 1.15 * e; this.long.x = long; this.long.v = 0; }
      if (k >= 1) this.launch();
    } else if (st === 'fly' || st === 'bounce') {
      flap = 1; const u = Math.min(1, this.t / this.T); this.pos.lerpVectors(this.from, this.to, u); this.y = this.from.y + (this.to.y - this.from.y) * u + 4 * this.H * u * (1 - u); air = true; this.tumble = this.spin0 + (this.spin1 - this.spin0) * u; eyes = 1.75; lids = 0; mouth = 1; splay = 0.9; wave = 0.2; long = st === 'fly' ? 1 + 0.25 * (1 - u) : 1; bend = st === 'bounce' ? (s.longNeck ? 1 : 0.5) : 0.2;
      if (u >= 1) this.land();
    } else if (st === 'splat') { // flat against the screen, sliding down
      const k = Math.min(1, this.t / 0.95); air = true; splay = 1.1; bend = 0; eyes = 1.9; lids = 0; mouth = 1; long = 0.12; this.tumble = 0; this.y = this.to.y - Math.max(0, k - 0.3) ** 2 * 3.2;
      if (k >= 1) { this.from.set(this.pos.x, this.y, this.pos.z); this.to.set(PEN.x + rnd(-3, 3), s.low.back, PEN.z + rnd(-1, 1)); this.landing = 'back'; this.T = 0.6; this.H = 1.2; this.spin0 = 0; this.spin1 = Math.PI; this.long.x = 1; this.axis.set(0, 1, 0); this.set('fly'); }
    } else if (st === 'plant') { // head in the mud, legs going mad
      air = true; this.y = this.to.y + Math.sin(time * 24) * 0.03; this.tumble = this.spin1 + Math.sin(time * 15) * 0.07; walk = 1.3; step = 27; flap = 1; splay = 0.35; eyes = 1.5; if (this.t > 1.25) { this.hopV = 8; this.long.x = 1.45; this.set('rise'); this.emit('unplant', this); }
    } else if (st === 'down') {
      air = true; this.y = this.to.y; splay = this.landing === 'belly' ? 1.15 : 0.7; bend = (this.landing === 'belly' ? 1.15 : 2) * (s.longNeck ? 1 : 0.4); wave = 0.03; this.tumble = this.spin1 + Math.sin(time * 11) * 0.04; eyes = 1.35; lids = 0.15; mouth = 0.5; if (this.t > 0.8) { this.set('rise'); this.emit('up', this); }
    } else { // rise
      const k = Math.min(1, this.t / 0.5), end = Math.ceil(this.spin1 / TAU - 0.01) * TAU; air = true; this.tumble = this.spin1 + (end - this.spin1) * ease(k); this.y = this.to.y + ((this.flung ? gy : 0) + this.rig.mid - this.to.y) * k + Math.sin(Math.PI * k) * 1.8; splay = 0.6 * (1 - k); eyes = 1.4; lids = 0; mouth = 0.6; wave = 0.1 * (1 - k);
      if (k >= 1) { this.tumble = 0; this.hop = this.hopV = 0; this.pos.y = 0; this.goal.copy(this.pos); this.long.x = 0.78; if (this.flung) { this.flung = false; this.set('graze'); this.panic = 1; this.emit('back', this); } else { this.set('pen'); this.emit('penned', this); } }
    }

    if (!air) { this.hopV -= G * Animal.rule.gravity * dt; this.hop = Math.max(0, this.hop + this.hopV * dt); if (this.hop === 0 && this.hopV < 0) this.hopV = 0; this.y = gy + this.rig.mid * (this.crouch > 0 ? this.long.x : 1) + this.hop - this.sink * this.rig.mid * 1.35 - (1 - Math.cos(this.trail.x * 1.15)) * this.rig.mid * 0.95; this.tumble += (lean - this.tumble) * Math.min(1, dt * 12); }
    if (st !== 'stretch' || (head && s.longNeck)) this.long.to(long, 320, 17, dt); if (st !== 'stretch' || !head) this.neck.to(neck, 260, 15, dt);
    this.bend.to(bend, loose ? 110 : 150, loose ? 7 : 14, dt); this.sway.to(sway, loose ? 110 : 150, loose ? 7 : 14, dt); this.splay.to(splay, 220, 16, dt); this.trail.to(trail, 260, 18, dt); this.eyes.to(eyes, 420, 20, dt); this.lids += (lids - this.lids) * Math.min(1, dt * 14); this.mouth += (mouth - this.mouth) * Math.min(1, dt * 20);

    const r = this.rig; r.root.position.set(this.pos.x, this.y - r.mid, this.pos.z); r.turn.quaternion.setFromAxisAngle(UP, this.yaw).multiply(Q.setFromAxisAngle(X, this.tumble)); r.setSquash(V.copy(this.axis).applyQuaternion(Q.copy(r.turn.quaternion).invert()), clamp(this.long.x, st === 'splat' ? 0.1 : 0.3, 2.6));
    r.setNeck(Math.max(0.7, this.neck.x), this.bend.x, this.sway.x, wave ? (i) => Math.sin(time * 9 - i * 0.8) * wave : undefined); r.setHead(nod - this.bend.x * (head && (st === 'stretch' || st === 'skid' || st === 'hooked') ? 0.85 : 0.45), 0, roll);
    this.stride += (step || 4.6) * dt; this.flap += (flap - this.flap) * Math.min(1, dt * 10); r.setWings(this.flap); r.setLegs(this.stride, walk, this.splay.x, this.trail.x); r.setFace(this.mouth, Math.max(0.8, this.eyes.x), this.lids); r.flop(dt, st === 'fly' ? 14 : st === 'stretch' || st === 'skid' ? -16 : walk);
    if (this.antennae) { const wig = (st === 'fly' || st === 'hooked' || st === 'stretch' ? 0.35 : 0.14); this.antennae.rotation.set(Math.sin(time * 9) * wig, 0, Math.cos(time * 7.5) * wig); }
  }
  private land(): void {
    if (this.willSplat) { this.willSplat = false; this.set('splat'); this.long.x = 0.12; this.long.v = 0; this.axis.copy(this.to).sub(EYE).normalize(); this.emit('splat', this); return; }
    if (this.state === 'bounce') { this.long.x = 0.7; this.set('down'); this.emit('drop', this); return; }
    this.axis.set(0, 1, 0); this.long.x = this.landing === 'plant' ? 0.72 : 0.4; this.long.v = 0; this.bend.v += rnd(-12, 12); this.sway.v += rnd(-12, 12);
    if (this.landing === 'plant') { this.set('plant'); this.emit('plant', this); return; }
    this.emit('land', this); this.from.copy(this.to); const sk = Animal.rule.slip ? 3.5 : 1.6; this.to.x = clamp(this.to.x + rnd(-sk, sk), this.flung ? -40 : PEN.x - PEN.hw + 2, this.flung ? 40 : PEN.x + PEN.hw - 2); this.T = Animal.rule.slip ? 0.58 : 0.42; this.H = Animal.rule.slip ? 0.95 : 1.3; this.spin0 = this.spin1; this.set('bounce');
  }
  /** A spot on a bone, in the world: where the plunger sits. */
  grip(out: THREE.Vector3): THREE.Vector3 { return out.copy(this.spec[this.hit].at).applyMatrix4(this.rig.bone(this.hit).matrixWorld); }
  /** Which way the plunger's stick points there. */
  gripWay(out: THREE.Vector3): THREE.Vector3 { return out.copy(this.spec[this.hit].way).applyQuaternion(this.rig.bone(this.hit).getWorldQuaternion(Q)); }
}
