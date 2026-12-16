import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Where the player's eyes are: on top of a wooden lookout, facing -Z. */
export const EYE = new THREE.Vector3(0, 8, 0);
/** The landing pen, just in front of and below the lookout. */
export const PEN = { x: -1.5, z: -16, hw: 7, hd: 4 };

/** Trees standing in the field: they stop plungers, and giraffes hide behind them. */
export const COVER = [{ x: -22, z: -66, s: 1.15 }, { x: 17, z: -72, s: 1.2 }, { x: -6, z: -90, s: 1.35 }, { x: 28, z: -94, s: 1.3 }, { x: -31, z: -92, s: 1.3 }, { x: 9, z: -104, s: 1.2 }];
/** True if a tree or bale stands at this point. */
export function blocked(p: THREE.Vector3): boolean {
  for (const c of COVER) { const g = groundY(c.x, c.z), r = Math.hypot(p.x - c.x, p.z - c.z), y = p.y - g; if (y < 3.2 * c.s ? r < 0.6 * c.s : Math.hypot(r, y - 5 * c.s) < 2.6 * c.s) return true; }
  return false;
}

export function groundY(x: number, z: number): number {
  const ramp = THREE.MathUtils.smoothstep(-z, 26, 60);
  return ramp * (Math.sin(x * 0.07 + 1) * 0.7 + Math.sin(z * 0.06 + x * 0.03) * 0.9) + THREE.MathUtils.smoothstep(-z, 118, 190) * 16 + THREE.MathUtils.smoothstep(Math.abs(x), 60, 130) * 12;
}

function paint(g: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const p = g.index ? g.toNonIndexed() : g; p.deleteAttribute('uv');
  const c = new THREE.Color(color), n = p.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  p.setAttribute('color', new THREE.BufferAttribute(a, 3)); return p;
}

function shade(g: THREE.BufferGeometry, low: number, high: number): THREE.BufferGeometry {
  const p = g.index ? g.toNonIndexed() : g, n = p.getAttribute('normal'), a = new Float32Array(n.count * 3), lo = new THREE.Color(low), hi = new THREE.Color(high), c = new THREE.Color(); p.deleteAttribute('uv');
  for (let i = 0; i < n.count; i++) { c.copy(lo).lerp(hi, THREE.MathUtils.clamp(n.getY(i) * 0.6 + 0.45, 0, 1)); a.set([c.r, c.g, c.b], i * 3); }
  p.setAttribute('color', new THREE.BufferAttribute(a, 3)); return p;
}

const skyU = { red: { value: 0 } };
let hemi: THREE.HemisphereLight, fog: THREE.Fog; const fogA = new THREE.Color(0xcfe8f5), fogB = new THREE.Color(0xff9a7a), hemiA = new THREE.Color(0xe6f3ff), hemiB = new THREE.Color(0xffb49a);
/** 0 = sunny, 1 = the last seconds. */
export function setPanic(k: number) { skyU.red.value = k; hemi.color.lerpColors(hemiA, hemiB, k); fog.color.lerpColors(fogA, fogB, k); }

export function buildWorld(scene: THREE.Scene) {
  scene.background = new THREE.Color(0x8fd3ff); scene.fog = fog = new THREE.Fog(0xcfe8f5, 85, 270);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying float h; uniform float red; void main(){ vec3 a = mix(vec3(.80,.92,.98), vec3(.24,.56,.90), smoothstep(0.,.55,h)); vec3 b = mix(vec3(1.,.62,.42), vec3(.72,.16,.28), smoothstep(0.,.55,h)); gl_FragColor = vec4(mix(a,b,red),1.); }',
  })); scene.add(sky);

  hemi = new THREE.HemisphereLight(0xe6f3ff, 0x8fa650, 1.7); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe2ac, 3.1); sun.position.set(45, 80, 10); sun.target.position.set(0, 0, -55);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const c = sun.shadow.camera; c.left = -62; c.right = 62; c.top = 62; c.bottom = -62; c.near = 10; c.far = 190; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target);

  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const g = new THREE.PlaneGeometry(320, 260, 96, 80).rotateX(-Math.PI / 2).translate(0, 0, -95), p = g.getAttribute('position'), col = new Float32Array(p.count * 3), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); p.setY(i, groundY(x, z));
    k.setHex(0x93c247).lerp(new THREE.Color(0x689f35), 0.5 + 0.5 * Math.sin(x * 0.11 + Math.sin(z * 0.09) * 2));
    const wheat = THREE.MathUtils.smoothstep(Math.sin(x * 0.045 + 2.2) * Math.sin(z * 0.05 + 0.6), 0.25, 0.4) * (Math.abs(x) > 44 || z < -120 ? 1 : 0); k.lerp(new THREE.Color(Math.sin(x * 1.3 + z) > 0 ? 0xe0b455 : 0xd2a244), wheat); k.offsetHSL(0, 0, (Math.random() - 0.5) * 0.025); col.set([k.r, k.g, k.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const ground = new THREE.Mesh(g, mat); ground.receiveShadow = true; scene.add(ground);

  // ---- one merged mesh for the pen, the lookout and the barn
  const parts: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: number, ry = 0) => parts.push(paint(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), color));
  const { x: px, z: pz, hw, hd } = PEN;
  box(hw * 2, 0.08, hd * 2, px, 0.02, pz, 0xc19a5f);
  for (const z of [-34, -122]) for (let x = -60; x < 60; x += 6) { if (z === -34 && Math.abs(x + 3) < 26) continue; const y = groundY(x, z); box(0.3, 1.7, 0.3, x, y + 0.7, z, 0x7a4e2c); for (const h of [0.6, 1.2]) box(6, 0.2, 0.12, x + 3, (y + groundY(x + 6, z)) / 2 + h, z, 0x8a5c36); }
  for (const s of [-1, 1]) {
    for (const y of [0.55, 1.1]) { box(hw * 2, 0.22, 0.14, px, y, pz + s * hd, 0x8a5c36); box(0.14, 0.22, hd * 2, px + s * hw, y, pz, 0x8a5c36); }
    for (let i = 0; i <= 6; i++) box(0.32, 1.65, 0.32, px - hw + (i * hw) / 3, 0.8, pz + s * hd, 0x7a4e2c);
    for (let i = 1; i < 3; i++) box(0.32, 1.65, 0.32, px + s * hw, 0.8, pz - hd + (i * hd * 2) / 3, 0x7a4e2c);
  }
  // the lookout: a post with braces on the left, a roof edge above, the rail below
  const E = EYE.y; box(0.3, 7, 0.3, -2.35, E - 0.4, -3, 0x8a5a33); box(4.2, 0.2, 0.26, -1.9, E + 1.62, -3, 0x7a4e2c); parts.push(paint(new THREE.BoxGeometry(0.16, 1.5, 0.16).rotateZ(-0.8).translate(-1.85, E + 1.05, -3), 0x9a683d));
  for (let i = 0; i < 9; i++) box(0.46, 0.07, 1.5, -4 + i * 0.5, E + 1.8 + (i % 3) * 0.015, -2.5 + (i % 2) * 0.06, [0x6f4728, 0x7d522f, 0x8a5c36][i % 3]);
  const bx = 46, bz = -120, by = groundY(bx, bz); box(16, 8, 12, bx, by + 4, bz, 0xb8392b); box(5.4, 6, 0.3, bx, by + 3, bz + 6.1, 0x8f2a20); for (const a of [-0.84, 0.84]) parts.push(paint(new THREE.BoxGeometry(0.5, 7.6, 0.2).rotateZ(a).translate(bx, by + 3, bz + 6.3), 0xf2e8d5)); for (const x of [-2.8, 2.8]) box(0.5, 6, 0.3, bx + x, by + 3, bz + 6.25, 0xf2e8d5); box(6, 0.5, 0.3, bx, by + 6.1, bz + 6.25, 0xf2e8d5);
  parts.push(paint(new THREE.CylinderGeometry(6.4, 12.3, 3.6, 4).rotateY(Math.PI / 4).scale(1, 1, 0.8).translate(bx, by + 9.8, bz), 0x7d6350)); parts.push(paint(new THREE.CylinderGeometry(0.3, 6.6, 2.2, 4).rotateY(Math.PI / 4).scale(1, 1, 0.8).translate(bx, by + 12.6, bz), 0x8c7260));
  for (const [x, z] of [[-24, -48], [20, -60], [-9, -86], [30, -92]]) parts.push(paint(new THREE.CylinderGeometry(1.1, 1.1, 1.7, 14).rotateZ(Math.PI / 2).rotateY(x).translate(x, groundY(x, z) + 1, z), 0xe5b94e));
  const props = new THREE.Mesh(mergeGeometries(parts)!, mat); props.castShadow = props.receiveShadow = true; scene.add(props);

  // ---- trees, grass, clouds
  const blob = (r: number, x: number, y: number, z: number, lo = 0x3f7d2c, hi = 0x9fd04c) => shade(new THREE.SphereGeometry(r, 12, 9).translate(x, y, z), lo, hi);
  const tree = mergeGeometries([paint(new THREE.CylinderGeometry(0.34, 0.62, 3.6, 9).translate(0, 1.6, 0), 0x7a5232), blob(2, 0, 4.4, 0), blob(1.5, 1.5, 4.2, 0.5), blob(1.5, -1.5, 4.3, 0.3), blob(1.55, 0.5, 5.9, 0), blob(1.25, -0.8, 5.5, 0.9), blob(1.2, 0.8, 4.9, 1.3)])!;
  const M = new THREE.Matrix4(), Qn = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const scatter = (geo: THREE.BufferGeometry, n: number, at: () => [number, number], size: [number, number], m: THREE.Material = mat) => {
    const im = new THREE.InstancedMesh(geo, m, n);
    for (let i = 0; i < n; i++) { const [x, z] = at(), s = size[0] + Math.random() * (size[1] - size[0]); im.setMatrixAt(i, M.compose(P.set(x, groundY(x, z) - 0.05, z), Qn.setFromAxisAngle(up, Math.random() * 6.28), S.setScalar(s))); }
    im.frustumCulled = false; scene.add(im); return im;
  };
  const ct = new THREE.InstancedMesh(tree, mat, COVER.length); COVER.forEach((c, i) => ct.setMatrixAt(i, M.compose(P.set(c.x, groundY(c.x, c.z) - 0.1, c.z), Qn.setFromAxisAngle(up, i * 1.7), S.setScalar(c.s)))); ct.castShadow = true; ct.frustumCulled = false; scene.add(ct);
  scatter(tree, 64, () => { const side = Math.random(); return side < 0.5 ? [(Math.random() - 0.5) * 220, -126 - Math.random() * 55] : [(side < 0.75 ? -1 : 1) * (48 + Math.random() * 55), -28 - Math.random() * 110]; }, [0.8, 1.7]);
  const tuft = mergeGeometries([0, 1, 2].map((i) => paint(new THREE.ConeGeometry(0.07, 0.6, 3).rotateZ((i - 1) * 0.35).translate((i - 1) * 0.12, 0.25, 0), i === 1 ? 0xb4d862 : 0x7fae3f)))!;
  scatter(tuft, 1500, () => { const z = -24 - Math.random() ** 1.6 * 95; return [(Math.random() - 0.5) * (40 - z), z]; }, [0.8, 1.9]);
  const flower = mergeGeometries([paint(new THREE.IcosahedronGeometry(0.2, 0).translate(0, 0.45, 0), 0xffffff), paint(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 3).translate(0, 0.2, 0), 0x6fbf45)])!;
  scatter(flower, 120, () => { const z = -24 - Math.random() * 70; return [(Math.random() - 0.5) * (40 - z), z]; }, [0.5, 0.9]);
  const cloud = mergeGeometries([[0, 0, 0, 5], [5, -0.6, 1, 3.8], [-5, -0.8, 0, 3.4], [1.5, 2, -1, 3.8]].map(([x, y, z, r]) => shade(new THREE.SphereGeometry(r, 16, 12).scale(1, 0.75, 1).translate(x, y, z), 0xc9dcec, 0xffffff)))!;
  const cm = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(cloud, cm); m.position.set(-150 + i * 38, 48 + (i * 37) % 26, -190 - ((i * 53) % 50)); m.scale.setScalar(1 + ((i * 7) % 5) * 0.25); scene.add(m); }
}

/** Puffs of dust, feathers and mud. */
export class Puffs {
  private readonly im: THREE.InstancedMesh; private readonly p: { pos: THREE.Vector3; v: THREE.Vector3; life: number; max: number; size: number; g: number }[] = []; private i = 0;
  private readonly m = new THREE.Matrix4(); private readonly c = new THREE.Color();
  constructor(scene: THREE.Scene, private readonly n = 160) {
    this.im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial(), n); this.im.frustumCulled = false;
    for (let i = 0; i < n; i++) { this.p.push({ pos: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, size: 0, g: 0 }); this.im.setMatrixAt(i, this.m.makeScale(0, 0, 0)); this.im.setColorAt(i, this.c.setHex(0xffffff)); }
    scene.add(this.im);
  }
  burst(at: THREE.Vector3, count: number, color: number, size = 0.4, speed = 4, gravity = 3) {
    for (let k = 0; k < count; k++) {
      const q = this.p[(this.i = (this.i + 1) % this.n)], a = Math.random() * 6.28; q.pos.copy(at); q.v.set(Math.cos(a) * speed * Math.random(), speed * (0.3 + Math.random() * 0.7), Math.sin(a) * speed * Math.random());
      q.life = q.max = 0.45 + Math.random() * 0.5; q.size = size * (0.6 + Math.random() * 0.8); q.g = gravity; this.im.setColorAt(this.i, this.c.setHex(color));
    }
    this.im.instanceColor!.needsUpdate = true;
  }
  update(dt: number) {
    this.p.forEach((q, i) => {
      if (q.life <= 0) return; q.life -= dt; q.v.y -= q.g * dt; q.pos.addScaledVector(q.v, dt); q.v.multiplyScalar(1 - 2 * dt);
      const s = q.life > 0 ? q.size * Math.sin(Math.PI * Math.min(1, (q.life / q.max) * 0.9 + 0.1)) : 0; this.im.setMatrixAt(i, this.m.makeScale(s, s, s).setPosition(q.pos));
    }); this.im.instanceMatrix.needsUpdate = true;
  }
}
