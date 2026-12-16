/** Art proof only: the test's own scene, with its barn and trees swapped for the Blender ones. Nothing here is used by the game. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Animal, type Kind } from '../src/animals';
import { EYE, buildWorld, groundY } from '../src/world';

const canvas = document.getElementById('c') as HTMLCanvasElement, renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(52, 1, 0.1, 700); let seed = 11;
const real = Math.random; Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; buildWorld(scene); Math.random = real; // same layout on every visit
const load = async (n: string) => { const g = await new GLTFLoader().loadAsync(new URL(`./${n}.glb`, import.meta.url).href); let m!: THREE.Mesh; g.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) m = o as THREE.Mesh; }); return m.geometry; };
const [barnG, treeG, farG] = await Promise.all(['barn', 'tree', 'tree-far'].map(load)), mat = new THREE.MeshLambertMaterial({ vertexColors: true });

const BX = 46, BZ = -120, barn = new THREE.Mesh(barnG, mat); barn.position.set(BX, groundY(BX, BZ) - 0.3, BZ); barn.rotation.y = -0.3; barn.castShadow = barn.receiveShadow = true; scene.add(barn);
const swaps: { m: THREE.Mesh; old: THREE.BufferGeometry; now: THREE.BufferGeometry }[] = [];
scene.traverse((o) => {
  const m = o as THREE.Mesh, im = o as THREE.InstancedMesh; if (!m.isMesh || m === barn) return;
  if (im.isInstancedMesh) { if (im.count === 6) swaps.push({ m, old: m.geometry, now: treeG }); else if (im.count === 64) {
    swaps.push({ m, old: m.geometry, now: farG }); const q = new THREE.Matrix4(); // clear the view to the barn, in both versions
    for (let i = 0; i < 64; i++) { im.getMatrixAt(i, q); const x = q.elements[12], z = q.elements[14]; if (z > -134 && Math.abs(Math.atan2(x, -z) - 0.366) < 0.11) im.setMatrixAt(i, q.makeScale(0, 0, 0)); }
  } return; }
  if (!m.castShadow) return; // the merged pen, lookout and barn: cut the old barn out for the new view
  const p = m.geometry.getAttribute('position'), c = m.geometry.getAttribute('color'), n = m.geometry.getAttribute('normal'), P: number[] = [], C: number[] = [], N: number[] = [];
  for (let i = 0; i < p.count; i += 3) { if (Math.abs(p.getX(i) - BX) < 13 && Math.abs(p.getZ(i) - BZ) < 9 && p.getY(i) > groundY(BX, BZ) + 2.2) continue; if (Math.abs(p.getX(i) - BX) < 8.5 && p.getZ(i) > -126.1 && p.getZ(i) < -113 && p.getY(i) <= groundY(BX, BZ) + 2.2) continue; for (let k = i; k < i + 3; k++) { P.push(p.getX(k), p.getY(k), p.getZ(k)); C.push(c.getX(k), c.getY(k), c.getZ(k)); N.push(n.getX(k), n.getY(k), n.getZ(k)); } }
  const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', P], ['color', C], ['normal', N]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); swaps.push({ m, old: m.geometry, now: g });
});
// ---------------------------------------------------------------- grass: made in code, so it adds nothing to the download
const oldGrass: THREE.Object3D[] = [], grass = new THREE.Group(); scene.add(grass); let ground!: THREE.Mesh;
scene.traverse((o) => { const im = o as THREE.InstancedMesh, m = o as THREE.Mesh; if (im.isInstancedMesh) { if (im.count === 1500 || im.count === 120) oldGrass.push(im); } else if (m.isMesh && m.geometry.type === 'PlaneGeometry') ground = m; });
let g0 = 5; const rnd = () => { g0 = (g0 * 16807) % 2147483647; return g0 / 2147483647; }, vc = (g: THREE.BufferGeometry) => g.getAttribute('color') as THREE.BufferAttribute;
/** The ground's own colour at a spot, so every clump grows out of the field instead of sitting on it. */
function soil(x: number, z: number, out: THREE.Color) {
  const u = THREE.MathUtils.clamp((x + 160) / 320, 0, 0.999) * 96, v = THREE.MathUtils.clamp((z + 225) / 260, 0, 0.999) * 80, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, c = vc(ground.geometry), at = (a: number, b: number, k: number) => c.getComponent(b * 97 + a, k), q = [0, 1, 2].map((k) => (at(i, j, k) * (1 - fu) + at(i + 1, j, k) * fu) * (1 - fv) + (at(i, j + 1, k) * (1 - fu) + at(i + 1, j + 1, k) * fu) * fv); return out.setRGB(q[0], q[1], q[2]);
}
/** One clump: blades lean outwards; every normal points up, so it catches the light like the ground does. */
function clump(blades: number, spread: number, h: number, w: number, bent: boolean) {
  const P: number[] = [], C: number[] = [], N: number[] = [], put = (x: number, y: number, z: number, k: number, warm: number) => { P.push(x, y, z); C.push(k * (1 + warm), k, k * (1 - warm)); N.push(0, 1, 0); };
  for (let i = 0; i < blades; i++) {
    const a = rnd() * 6.28, d = Math.sqrt(rnd()) * spread, x = Math.cos(a) * d, z = Math.sin(a) * d, t = rnd() * 6.28, sx = Math.cos(t) * w, sz = Math.sin(t) * w, H = h * (0.6 + rnd() * 0.6), lx = Math.cos(a) * H * 0.35 + (rnd() - 0.5) * 0.12, lz = Math.sin(a) * H * 0.35 + (rnd() - 0.5) * 0.12, tip = 1.28 + rnd() * 0.35, lo = 0.8;
    if (!bent) { put(x - sx, 0, z - sz, lo, 0); put(x + sx, 0, z + sz, lo, 0); put(x + lx, H, z + lz, tip, 0.06); continue; }
    const m = (lo + tip) / 2, mx = x + lx * 0.35, mz = z + lz * 0.35, my = H * 0.55, f = 0.75;
    put(x - sx, 0, z - sz, lo, 0); put(x + sx, 0, z + sz, lo, 0); put(mx + sx * f, my, mz + sz * f, m, 0.03); put(x - sx, 0, z - sz, lo, 0); put(mx + sx * f, my, mz + sz * f, m, 0.03); put(mx - sx * f, my, mz - sz * f, m, 0.03); put(mx - sx * f, my, mz - sz * f, m, 0.03); put(mx + sx * f, my, mz + sz * f, m, 0.03); put(x + lx, H, z + lz, tip, 0.06);
  }
  const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', P], ['color', C], ['normal', N]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); return g;
}
const leafy = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); // both sides lit the same
leafy.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
const inPen = (x: number, z: number) => Math.abs(x + 1.5) < 7.6 && Math.abs(z + 16) < 4.6;
function sow(geo: THREE.BufferGeometry, n: number, spot: () => [number, number], size: [number, number], tint: (x: number, z: number, c: THREE.Color) => THREE.Color, spin = 6.28) {
  const im = new THREE.InstancedMesh(geo, leafy, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  for (let i = 0; i < n; i++) { let [x, z] = spot(); while (inPen(x, z)) [x, z] = spot(); const s = size[0] + rnd() * (size[1] - size[0]); im.setMatrixAt(i, M.compose(new THREE.Vector3(x, groundY(x, z) - 0.03, z), Q.setFromAxisAngle(up, (rnd() - 0.5) * spin), new THREE.Vector3(s, s * (0.85 + rnd() * 0.3), s))); im.setColorAt(i, tint(x, z, c)); }
  im.frustumCulled = false; im.receiveShadow = true; grass.add(im); return im;
}
const strip = (z0: number, z1: number): (() => [number, number]) => () => { const z = z0 - rnd() * (z0 - z1); return [(rnd() - 0.5) * (44 - z * 1.1), z]; }; // only where you can look
const own = (x: number, z: number, c: THREE.Color) => soil(x, z, c).multiplyScalar(0.94 + rnd() * 0.16);
const full = [sow(clump(16, 0.75, 0.5, 0.045, true), 900, strip(-3, -52), [0.8, 1.3], own), sow(clump(13, 1.15, 0.5, 0.075, false), 2600, strip(-50, -128), [0.85, 1.25], own)], FULL = full.map((m) => m.count);
// flowers grow in small patches of one colour; never pink or white, which read as pigs and chickens from the lookout
const petals = (() => { const P: number[] = [], C: number[] = [], N: number[] = [], tri = (a: number[], b: number[], c: number[], col: number[]) => { P.push(...a, ...b, ...c); C.push(...col, ...col, ...col); N.push(0, 1, 0, 0, 1, 0, 0, 1, 0); };
  for (const [ox, oz, h] of [[0, 0, 0.5], [0.34, 0.2, 0.42], [-0.25, 0.32, 0.46]]) { for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, b = a + 0.95, R = 0.15; tri([ox, h, oz], [ox + Math.cos(b) * R, h - Math.sin(b) * R, oz + Math.sin(b) * R], [ox + Math.cos(a) * R, h - Math.sin(a) * R, oz + Math.sin(a) * R], [1, 1, 1]); } tri([ox - 0.06, h + 0.07, oz], [ox, h - 0.03, oz + 0.1], [ox + 0.06, h + 0.07, oz], [1, 0.62, 0.1]); }
  const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', P], ['color', C], ['normal', N]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(v, 3)); return g; })();
{ const beds = Array.from({ length: 26 }, () => ({ at: strip(-8, -80)(), c: [0xffd94a, 0xffe27a, 0x8fa8ff, 0xb48cf0][Math.floor(rnd() * 4)] })); let bed = beds[0];
  sow(petals, 190, () => { bed = beds[Math.floor(rnd() * beds.length)]; return [bed.at[0] + (rnd() + rnd() - 1) * 5, bed.at[1] + (rnd() + rnd() - 1) * 4]; }, [0.6, 0.95], (_x, _z, c) => c.setHex(bed.c), 0.8); }
/** Soft painted blades over the bare ground between the clumps. Drawn once at start, repeats every 9 metres. */
const groundOld = ground.material as THREE.Material, groundNew = new THREE.MeshLambertMaterial({ vertexColors: true });
{ const c = document.createElement('canvas'), n = (c.width = c.height = 512), x = c.getContext('2d')!; x.fillStyle = '#dcdcdc'; x.fillRect(0, 0, n, n); x.lineCap = 'round';
  for (let i = 0; i < 5200; i++) { const px = rnd() * n, py = rnd() * n, l = 7 + rnd() * 13, a = -1.57 + (rnd() - 0.5) * 1.5, k = Math.round(188 + rnd() * 67); x.strokeStyle = `rgba(${k},${k},${Math.round(k * 0.9)},.5)`; x.lineWidth = 1.4 + rnd() * 1.8; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (px + ox < -24 || px + ox > n + 24 || py + oy < -24 || py + oy > n + 24) continue; x.beginPath(); x.moveTo(px + ox, py + oy); x.lineTo(px + ox + Math.cos(a) * l, py + oy + Math.sin(a) * l); x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; groundNew.map = t; groundNew.color.setScalar(1.38);
  const p = ground.geometry.getAttribute('position'), uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) uv.set([p.getX(i) / 9, p.getZ(i) / 9], i * 2); ground.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }

const VIEWS: [number, number, number, [number, number, number]][] = [[0, -0.11, 52, [0, 8, 0]], [-0.366, 0.012, 13, [0, 8, 0]], [0.32, -0.015, 13, [0, 8, 0]], [-0.35, -0.02, 40, [33, 11, -84]]]; // yaw, pitch, zoom, place
let on = true, view = 0, green = true;
function draw() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(innerWidth, innerHeight, false); for (const s of swaps) s.m.geometry = on ? s.now : s.old; barn.visible = on; const gr = on && green; grass.visible = gr; for (const o of oldGrass) o.visible = !gr; ground.material = gr ? groundNew : groundOld;
  const [y, p, f, at] = VIEWS[view]; camera.position.set(...at); camera.aspect = innerWidth / innerHeight; camera.fov = f; camera.rotation.set(p, y, 0, 'YXZ'); camera.updateProjectionMatrix(); renderer.render(scene, camera);
}
document.getElementById('art')!.onclick = () => { on = !on; draw(); }; document.getElementById('grass')!.onclick = () => { green = !green; on = true; draw(); }; document.getElementById('view')!.onclick = () => { view = (view + 1) % VIEWS.length; draw(); }; addEventListener('resize', draw); draw(); void EYE;
const zoo: Animal[] = [];
Object.assign(window, { __p: {
  /** Stands the small animals in the field at real distances, to check the grass doesn't hide them. */
  animals() { const at: [Kind, number, number][] = [['chicken', -3, -38], ['chicken', 2, -58], ['skunk', 7, -50], ['skunk', -9, -80], ['pig', -8, -55], ['pig', 12, -72]]; for (const [k, x, z] of at) { const a = new Animal(k, scene, () => {}); a.state = 'pen'; for (let i = 0; i < 30; i++) { a.yaw = 0.6; a.pos.set(x, 0, z); a.update(0.016, 1); } a.root.position.y = groundY(x, z); zoo.push(a); } draw(); }, set(o: boolean, v: number, g = true) { on = o; view = v; green = g; draw(); }, density(k: number) { full.forEach((m, i) => { m.count = Math.round(FULL[i] * k); }); draw(); }, info: () => renderer.info.render, time(n = 60) { const gl = renderer.getContext(), t = performance.now(), px = new Uint8Array(4); for (let i = 0; i < n; i++) { draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t) / n; } } });
