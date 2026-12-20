import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { groundY } from './ground.ts';

/** Runaway City's park: a stone plaza with a fountain in the middle of the field, paths, benches, lamps and flower beds. */
export const FOUNTAIN = { x: 2, z: -52, basin: 4.2, plaza: 9.5 } as const;
const R = FOUNTAIN.basin;

/** Keep animals out of the fountain basin: pushes p to its rim and says if it had to. */
export function clearFountain(p: THREE.Vector3): boolean {
  const dx = p.x - FOUNTAIN.x, dz = p.z - FOUNTAIN.z, d = Math.hypot(dx, dz), keep = R + 1.2;
  if (d >= keep) return false;
  const k = keep / (d || 1); p.x = FOUNTAIN.x + (d ? dx : 1) * k; p.z = FOUNTAIN.z + dz * k; return true;
}
/** Plungers stop at the basin wall and the tiers. */
export function insideFountain(p: THREE.Vector3): boolean {
  const r = Math.hypot(p.x - FOUNTAIN.x, p.z - FOUNTAIN.z), y = p.y - groundY(FOUNTAIN.x, FOUNTAIN.z);
  return (r < R && y < 0.95) || (r < 1.9 && y < 2.1) || (r < 1 && y < 3.4);
}

type Part = [THREE.BufferGeometry, number];
const paint = (parts: Part[]): THREE.BufferGeometry => mergeGeometries(parts.map(([g0, hex]) => {
  const g = g0.index ? g0.toNonIndexed() : g0, c = new THREE.Color(hex), n = g.attributes.position.count, rgb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) rgb.set([c.r, c.g, c.b], i * 3);
  if (g.attributes.uv) g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(rgb, 3)); return g;
}));
const lathe = (pts: [number, number][], seg = 40) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const STONE = 0xe2d6bf, STONE_DARK = 0xb9aa8f, PAVE = 0xd8c9a8;

/** The fountain's stonework, at its own origin. */
export function fountainGeometry(): THREE.BufferGeometry {
  return paint([
    [lathe([[R - 0.45, 0.55], [R - 0.45, 0.85], [R - 0.2, 0.95], [R + 0.15, 0.92], [R + 0.25, 0.75], [R + 0.25, 0.05], [R + 0.45, 0]]), STONE],
    [lathe([[0.01, 0.5], [R - 0.44, 0.5]], 40), 0x3f7f9a], // basin floor, seen through the water
    [lathe([[0.75, 0.5], [0.55, 0.8], [0.45, 1.4], [0.55, 1.75], [0.3, 1.8]]), STONE_DARK],
    [lathe([[0.3, 1.75], [1.85, 1.95], [1.95, 2.08], [1.75, 2.12], [0.5, 2.02]]), STONE],
    [lathe([[0.32, 2.05], [0.24, 2.5], [0.3, 2.85], [0.18, 2.9]]), STONE_DARK],
    [lathe([[0.18, 2.85], [0.95, 3.0], [1.0, 3.1], [0.85, 3.12], [0.2, 3.04]]), STONE],
    [new THREE.SphereGeometry(0.2, 12, 8).translate(0, 3.32, 0), STONE_DARK],
  ]);
}
/** Paving: the round plaza with a kerb, and four paths out to the edges of the park. Follows the ground. */
export function plazaGeometry(): THREE.BufferGeometry {
  const parts: Part[] = [];
  const strip = (pts: [number, number][], hw: number) => { // a ribbon along the points, 0.28 m above the ground so the grass stays under it
    const P: number[] = [], I: number[] = [];
    pts.forEach(([x, z], i) => { const [nx, nz] = pts[Math.min(i + 1, pts.length - 1)], [px, pz] = pts[Math.max(i - 1, 0)], dx = nx - px, dz = nz - pz, l = Math.hypot(dx, dz) || 1, ox = (-dz / l) * hw, oz = (dx / l) * hw; for (const s of [-1, 1]) { const ax = x + ox * s, az = z + oz * s; P.push(ax, groundY(ax, az) + 0.28, az); } if (i) { const a = (i - 1) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); parts.push([g, PAVE]);
  };
  const line = (x0: number, z0: number, x1: number, z1: number) => Array.from({ length: 24 }, (_, i): [number, number] => [x0 + ((x1 - x0) * i) / 23, z0 + ((z1 - z0) * i) / 23]);
  const { x, z, plaza } = FOUNTAIN;
  strip(line(x, z + plaza - 0.5, -1.5, -21), 1.6); strip(line(x, z - plaza + 0.5, x - 4, -118), 1.6);
  strip(line(x - plaza + 0.5, z, -70, z + 6), 1.6); strip(line(x + plaza - 0.5, z, 70, z - 4), 1.6);
  const y = groundY(x, z);
  parts.push([new THREE.CylinderGeometry(plaza, plaza, 0.3, 48).translate(x, y + 0.15, z), PAVE]);
  parts.push([new THREE.TorusGeometry(plaza, 0.16, 6, 48).rotateX(Math.PI / 2).translate(x, y + 0.3, z), STONE_DARK]);
  for (let i = 0; i < 3; i++) parts.push([new THREE.TorusGeometry(R + 1.2 + i * 1.5, 0.05, 4, 48).rotateX(Math.PI / 2).translate(x, y + 0.3, z), STONE_DARK]); // rings in the paving
  return paint(parts);
}
/** A park bench facing +z: wooden slats on black iron legs. */
export function benchGeometry(): THREE.BufferGeometry {
  const wood = 0xa8703c, iron = 0x2c3034, parts: Part[] = [];
  for (let i = 0; i < 3; i++) parts.push([new THREE.BoxGeometry(2.2, 0.07, 0.16).translate(0, 0.5, -0.2 + i * 0.2), wood]);
  for (let i = 0; i < 2; i++) parts.push([new THREE.BoxGeometry(2.2, 0.16, 0.06).rotateX(-0.25).translate(0, 0.78 + i * 0.22, -0.36 - i * 0.05), wood]);
  for (const s of [-1, 1]) { parts.push([new THREE.BoxGeometry(0.08, 0.5, 0.55).translate(s * 0.95, 0.25, -0.05), iron]); parts.push([new THREE.BoxGeometry(0.08, 0.6, 0.08).rotateX(-0.25).translate(s * 0.95, 0.75, -0.38), iron]); parts.push([new THREE.BoxGeometry(0.07, 0.07, 0.5).translate(s * 0.95, 0.72, -0.02), iron]); }
  return paint(parts);
}
/** A black lamp post with a warm glass lantern, 3.6 m. */
export function lampGeometry(): THREE.BufferGeometry {
  const iron = 0x24302a;
  return paint([
    [lathe([[0.22, 0], [0.2, 0.25], [0.1, 0.35], [0.07, 3.0], [0.12, 3.05]], 10), iron],
    [new THREE.CylinderGeometry(0.16, 0.24, 0.5, 6).translate(0, 3.3, 0), 0xffe9a0],
    [new THREE.ConeGeometry(0.32, 0.3, 6).translate(0, 3.7, 0), iron],
    [new THREE.SphereGeometry(0.06, 6, 4).translate(0, 3.88, 0), iron],
  ]);
}
/** A round flower bed: stone kerb, dark soil, a mound of red, yellow, pink and white blooms. */
export function bedGeometry(): THREE.BufferGeometry {
  const parts: Part[] = [[new THREE.TorusGeometry(1.6, 0.14, 6, 24).rotateX(Math.PI / 2).translate(0, 0.32, 0), STONE], [new THREE.CylinderGeometry(1.55, 1.55, 0.32, 24).translate(0, 0.16, 0), 0x5a3d26]];
  const blooms = [0xe8434f, 0xf5c531, 0xf27bb5, 0xfafafa, 0xff8a3d]; let s = 5; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  parts.push([new THREE.SphereGeometry(1.35, 16, 8).scale(1, 0.35, 1).translate(0, 0.32, 0), 0x4f8a2c]);
  for (let i = 0; i < 34; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 1.25, h = 0.32 + 0.45 * (1 - (r / 1.35) ** 2) ** 0.5; parts.push([new THREE.SphereGeometry(0.15 + rnd() * 0.07, 6, 4).translate(Math.cos(a) * r, h, Math.sin(a) * r), blooms[i % blooms.length]]); }
  return paint(parts);
}
/** Where the benches, lamps and flower beds stand: around the plaza and along the paths. */
export function parkSpots(): { benches: { x: number; z: number; yaw: number }[]; lamps: { x: number; z: number }[]; beds: { x: number; z: number }[] } {
  const { x, z, plaza } = FOUNTAIN, ring = (r: number, n: number, off: number) => Array.from({ length: n }, (_, i) => { const a = off + (i / n) * Math.PI * 2; return { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, a }; });
  const benches = ring(plaza - 1.1, 4, Math.PI / 4).map(({ x, z, a }) => ({ x, z, yaw: a + Math.PI }));
  benches.push({ x: -20, z: -46.5, yaw: Math.PI }, { x: 24, z: -59.5, yaw: 0 }, { x: -3.5, z: -82, yaw: Math.PI / 2 });
  const lamps = ring(plaza + 0.6, 8, Math.PI / 8).map(({ x, z }) => ({ x, z }));
  lamps.push({ x: -1.6, z: -33 }, { x: 3.2, z: -33 }, { x: -32, z: -45 }, { x: 36, z: -59 }, { x: -1, z: -78 });
  const beds = ring(plaza + 4, 4, Math.PI / 4).map(({ x, z }) => ({ x, z })); // between the paths
  beds.push({ x: -14, z: -36 }, { x: 14, z: -38 });
  return { benches, lamps, beds };
}

/** The fountain's water: still pools in the bowls, two falling curtains that stream, and a little jet on top. Call update(t) every frame. */
export function fountainWater(): { group: THREE.Group; update(t: number): void } {
  const group = new THREE.Group(), y0 = groundY(FOUNTAIN.x, FOUNTAIN.z); group.position.set(FOUNTAIN.x, y0, FOUNTAIN.z);
  const pool = new THREE.MeshPhongMaterial({ color: 0x5fb8de, specular: 0xffffff, shininess: 140, transparent: true, opacity: 0.85 });
  for (const [r, y] of [[R - 0.44, 0.78], [1.78, 2.06], [0.9, 3.08]] as const) group.add(new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2).translate(0, y, 0), pool));
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d')!; let s = 3; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) { const x = rnd() * 64, y = rnd() * 128, l = 20 + rnd() * 50, a = 0.25 + rnd() * 0.5; g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 1 + rnd() * 2.5; for (const o of [-128, 0, 128]) { g.beginPath(); g.moveTo(x, y + o); g.lineTo(x, y + o + l); g.stroke(); } }
  const streak = new THREE.CanvasTexture(c); streak.wrapS = streak.wrapT = THREE.RepeatWrapping; streak.repeat.set(10, 1);
  const fall = new THREE.MeshLambertMaterial({ color: 0xcdeeff, map: streak, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide });
  group.add(new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.25, 1.28, 40, 1, true).translate(0, 1.44, 0), fall), new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.18, 0.98, 32, 1, true).translate(0, 2.58, 0), fall));
  const n = 70, seed = new Float32Array(n).map((_, i) => (i * 0.618) % 1), jetT = { value: 0 };
  const jetG = new THREE.BufferGeometry(); jetG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); jetG.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const jet = new THREE.Points(jetG, new THREE.ShaderMaterial({ uniforms: { t: jetT }, transparent: true, depthWrite: false,
    vertexShader: 'attribute float seed; uniform float t; void main(){ float k = fract(t*.9 + seed), a = seed*91.; vec3 p = vec3(cos(a)*k*.55, 3.35 + k*2.2 - k*k*2.9, sin(a)*k*.55); vec4 v = modelViewMatrix*vec4(p,1.); gl_PointSize = clamp(110./-v.z, 1.5, 6.); gl_Position = projectionMatrix*v; }',
    fragmentShader: 'void main(){ float r = length(gl_PointCoord-.5); gl_FragColor = vec4(.9,.97,1., smoothstep(.5,.1,r)*.85); }' }));
  jet.frustumCulled = false; group.add(jet);
  return { group, update(t) { streak.offset.y = -t * 0.9; jetT.value = t; } };
}
