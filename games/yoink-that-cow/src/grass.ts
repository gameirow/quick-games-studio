import * as THREE from 'three';
import { groundY, soil } from './ground.ts';
import { FIELD, GRASS } from './tuning.ts';

let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function geometry(P: number[], C: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), N = new Float32Array(P.length); for (let i = 1; i < N.length; i += 3) N[i] = 1; // all normals point up, so grass catches light like the ground
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
/** A clump of blades leaning outwards. Close to the player they bend; far off one triangle each is enough. */
type V5 = [number, number, number, number, number];
function clump(blades: number, spread: number, h: number, w: number, bent: boolean): THREE.BufferGeometry {
  const P: number[] = [], C: number[] = [], put = (...[x, y, z, k, warm]: V5) => { P.push(x, y, z); C.push(k * (1 + warm), k, k * (1 - warm)); };
  for (let i = 0; i < blades; i++) {
    const a = rnd() * 6.28, d = Math.sqrt(rnd()) * spread, x = Math.cos(a) * d, z = Math.sin(a) * d, t = rnd() * 6.28, sx = Math.cos(t) * w, sz = Math.sin(t) * w, H = h * (0.6 + rnd() * 0.6);
    const lx = Math.cos(a) * H * 0.35 + (rnd() - 0.5) * 0.12, lz = Math.sin(a) * H * 0.35 + (rnd() - 0.5) * 0.12, tip = 1.28 + rnd() * 0.35, lo = 0.8;
    if (!bent) { put(x - sx, 0, z - sz, lo, 0); put(x + sx, 0, z + sz, lo, 0); put(x + lx, H, z + lz, tip, 0.06); continue; }
    const m = (lo + tip) / 2, mx = x + lx * 0.35, mz = z + lz * 0.35, my = H * 0.55, f = 0.75, A: V5 = [x - sx, 0, z - sz, lo, 0], B: V5 = [x + sx, 0, z + sz, lo, 0], D: V5 = [mx + sx * f, my, mz + sz * f, m, 0.03], E: V5 = [mx - sx * f, my, mz - sz * f, m, 0.03];
    for (const v of [A, B, D, A, D, E, E, D]) put(...v); put(x + lx, H, z + lz, tip, 0.06);
  }
  return geometry(P, C);
}
/** Three small flowers with their faces tilted towards the lookout. */
function flower(): THREE.BufferGeometry {
  const P: number[] = [], C: number[] = [], tri = (v: number[], c: number[]) => { P.push(...v); C.push(...c, ...c, ...c); };
  for (const [ox, oz, h] of [[0, 0, 0.5], [0.34, 0.2, 0.42], [-0.25, 0.32, 0.46]]) {
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, b = a + 0.95, r = 0.15; tri([ox, h, oz, ox + Math.cos(b) * r, h - Math.sin(b) * r, oz + Math.sin(b) * r, ox + Math.cos(a) * r, h - Math.sin(a) * r, oz + Math.sin(a) * r], [1, 1, 1]); }
    tri([ox - 0.06, h + 0.07, oz, ox, h - 0.03, oz + 0.1, ox + 0.06, h + 0.07, oz], [1, 0.62, 0.1]);
  }
  return geometry(P, C);
}

/** Grass and flowers over the whole field. It sways a little; `uTime` drives it. */
export function growGrass(scene: THREE.Scene, mobile = false): { group: THREE.Group; mat: THREE.MeshLambertMaterial; time: { value: number }; thin(k: number): void; flowers: THREE.InstancedMesh } {
  const time = { value: 0 }, group = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = (q) => {
    q.uniforms.uTime = time; q.vertexShader = 'uniform float uTime;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 at = instanceMatrix[3].xyz; float sway = position.y * position.y * 0.32; transformed.x += sway * (sin(uTime * 1.7 + at.x * 0.16 + at.z * 0.11) + 0.4 * sin(uTime * 4.3 + at.x)); transformed.z += sway * 0.5 * sin(uTime * 1.3 + at.z * 0.2);');
    q.fragmentShader = q.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); // both sides of a blade lit the same
  };
  const { pen } = FIELD, inPen = (x: number, z: number) => Math.abs(x - pen.x) < pen.hw + 0.6 && Math.abs(z - pen.z) < pen.hd + 0.6, full: [THREE.InstancedMesh, number][] = [];
  const sow = (geo: THREE.BufferGeometry, n: number, spot: () => [number, number], size: [number, number], tint: (x: number, z: number, c: THREE.Color) => void, spin = 6.28) => {
    const im = new THREE.InstancedMesh(geo, mat, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { let [x, z] = spot(); while (inPen(x, z)) [x, z] = spot(); const s = size[0] + rnd() * (size[1] - size[0]); im.setMatrixAt(i, M.compose(P.set(x, groundY(x, z) - 0.03, z), Q.setFromAxisAngle(up, (rnd() - 0.5) * spin), S.set(s, s * (0.85 + rnd() * 0.3), s))); tint(x, z, c); im.setColorAt(i, c); }
    im.frustumCulled = false; im.receiveShadow = !mobile; group.add(im); full.push([im, n]); return im;
  };
  const strip = (z0: number, z1: number): (() => [number, number]) => () => { const z = z0 - rnd() * (z0 - z1); return [(rnd() - 0.5) * (44 - z * 1.25), z]; };
  const own = (x: number, z: number, c: THREE.Color) => { soil(x, z, c).multiplyScalar(0.94 + rnd() * 0.16); };
  sow(clump(16, 0.75, 0.5, 0.045, true), GRASS.near, strip(-3, -52), [0.8, 1.3], own); sow(clump(13, 1.15, 0.5, 0.075, false), GRASS.far, strip(-50, -140), [0.85, 1.25], own);
  // patches of one colour; never pink or white, which read as pigs and chickens from the lookout
  const beds = Array.from({ length: 26 }, () => ({ at: strip(-8, -80)(), c: [0xffd94a, 0xffe27a, 0x8fa8ff, 0xb48cf0][Math.floor(rnd() * 4)] })); let bed = beds[0];
  const flowers = sow(flower(), GRASS.flowers, () => { bed = beds[Math.floor(rnd() * beds.length)]; return [bed.at[0] + (rnd() + rnd() - 1) * 5, bed.at[1] + (rnd() + rnd() - 1) * 4]; }, [0.6, 0.95], (_x, _z, c) => c.setHex(bed.c), 0.8);
  const thin = (k: number) => { for (const [m, n] of full) m.count = Math.round(n * k); };
  if (mobile) thin(0.35);
  scene.add(group); return { group, mat, time, flowers, thin };
}
