import * as THREE from 'three';
import { gunModel } from './bodies.ts';
import { cupAt, GUN_MODEL } from './gun.ts';
import { plunger, dress } from './heads.ts';
import type { GunId, HeadId } from './rules/shop.ts';

/** Dev page (parts.html): every plunger head side by side under the workshop's light, turning slowly, to judge each part up close. Not in the build. */
const c = document.getElementById('c') as HTMLCanvasElement, r = new THREE.WebGLRenderer({ canvas: c, antialias: true }); r.setPixelRatio(Math.min(2, devicePixelRatio)); r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true;
const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); s.background = new THREE.Color(0x3a2c22);
s.add(new THREE.HemisphereLight(0xfff2dc, 0x6a4022, 1.6)); const lamp = new THREE.DirectionalLight(0xffd9a0, 2.6); lamp.position.set(-2, 3, 3); s.add(lamp);
const q = new URLSearchParams(location.search), angle = +(q.get('a') ?? 2.4);
const row: [HeadId, GunId][] = (q.get('set') === 'heads' ? [['classic', 'red'], ['wide', 'red'], ['toffee', 'red'], ['wide', 'moo'], ['toffee', 'flush'], ['wide', 'sweet']] : [['classic', 'red'], ['classic', 'moo'], ['classic', 'cluck'], ['classic', 'trombone'], ['classic', 'sweet'], ['classic', 'flush']]) as [HeadId, GunId][];
const gun = q.get('g') as GunId | null;
const set = q.get('set');
const all = gun || set === 'guns' ? [] : row.map(([h, g], i) => { const p = dress(plunger(), h, g); p.position.set((i - (row.length - 1) / 2) * 0.62, 0, 0); s.add(p); return p; });
document.getElementById('k')!.textContent = row.map(([h, g]) => `${g}/${h}`).join('   ');
cam.position.set(0, 0.35, 4); cam.lookAt(0, 0, 0);
const fit = () => Math.max(1, 1.75 / Math.max(0.5, innerWidth / innerHeight));
const stats = (o: THREE.Object3D) => { let m = 0, t = 0; o.traverse((x) => { const g = (x as THREE.Mesh).geometry; if ((x as THREE.Mesh).isMesh && g) { m++; t += g.index ? g.index.count / 3 : g.attributes.position.count / 3; } }); return `${m}m/${Math.round(t)}t`; };
if (gun) {
  cam.position.set(0, 0.25, 5.2 * fit()); cam.lookAt(0, 0, 0);
  const turns = [-Math.PI / 2, -Math.PI / 2 + 0.65, Math.PI / 2 - 0.5];
  let info: string = gun;
  for (let i = 0; i < 3; i++) { const p = new THREE.Group(), m = await gunModel(gun, GUN_MODEL[gun]!), c = dress(plunger(), 'classic', gun); if (i === 0) info = `${gun} (${stats(m)})`; c.position.z = cupAt(gun); c.rotation.y = Math.PI; p.add(m, c); p.scale.setScalar(0.82); p.position.set((i - 1) * 1.28, i === 1 ? -0.45 : 0.35, 0); p.userData.turn = turns[i]; s.add(p); all.push(p); }
  document.getElementById('k')!.textContent = info;
} else if (set === 'guns') {
  cam.position.set(0, 0, 5.9 * fit()); cam.lookAt(0, 0, 0);
  const grid: GunId[] = ['red', 'moo', 'cluck', 'trombone', 'sweet', 'flush'], labels: string[] = [];
  for (let i = 0; i < grid.length; i++) {
    const id = grid[i], p = new THREE.Group(), inner = new THREE.Group(), m = await gunModel(id, GUN_MODEL[id]!), c = dress(plunger(), 'classic', id);
    labels.push(`${id} ${stats(m)}`);
    c.position.z = cupAt(id); c.rotation.y = Math.PI; inner.add(m, c);
    const box = new THREE.Box3().setFromObject(inner), mid = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
    inner.position.sub(mid); p.add(inner); p.scale.setScalar(1.25 / Math.max(sz.x, sz.z));
    p.position.set(((i % 3) - 1) * 1.62, i < 3 ? 0.62 : -0.62, 0); p.userData.turn = -Math.PI / 2 + 0.16; s.add(p); all.push(p);
  }
  document.getElementById('k')!.textContent = labels.join('  ·  ');
}
const spin = q.has('spin');
r.setAnimationLoop((t) => { const w = innerWidth, h = innerHeight; if (c.width !== w * r.getPixelRatio()) { r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } all.forEach((p) => { p.rotation.set(gun || set === 'guns' ? 0.12 : 0.25, (p.userData.turn ?? angle) + (spin ? t / 2000 : 0), 0); }); r.render(s, cam); });
