import * as THREE from 'three';
import { loadRig, Rig, type Kind } from './rig.ts';
/** Work tool, opened with ?view=cow (default: the giraffe): one model by itself, from any side.
 *  window.__v.aim(angle, height, distance, look height, look z), .pose('calm' | 'scream'), .rig. Drag to turn. */
export async function viewer(): Promise<void> {
  const kind = (new URLSearchParams(location.search).get('view') || 'giraffe') as Kind, r = new THREE.WebGLRenderer({ canvas: document.getElementById('c') as HTMLCanvasElement, antialias: true }), s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, 0.1, 200); s.background = new THREE.Color(0xd7dbde);
  const sun = new THREE.DirectionalLight(0xffe9c4, 2.7); sun.position.set(4, 8, 5); s.add(new THREE.HemisphereLight(0xe6f3ff, 0xb9b59a, 1.9), sun); const rig = new Rig(await loadRig(kind)); s.add(rig.root); rig.flop(0.01, 0);
  const tall = new THREE.Box3().setFromObject(rig.root).max.y, at = { deg: 90, h: tall * 0.54, d: tall * 2.3, ly: tall * 0.5, lz: 0 };
  const draw = () => { r.setPixelRatio(devicePixelRatio); r.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); r.render(s, cam); };
  const aim = (deg = at.deg, h = at.h, d = at.d, ly = at.ly, lz = at.lz) => { Object.assign(at, { deg, h, d, ly, lz }); const a = (deg * Math.PI) / 180; cam.position.set(Math.sin(a) * d, h, lz + Math.cos(a) * d); cam.lookAt(0, ly, lz); draw(); };
  const pose = (name: 'calm' | 'scream') => { const x = name === 'scream'; rig.setFace(x ? 1 : 0, x ? 1.7 : 1, x ? 0 : 0.42); rig.setLegs(0, 0, x ? 0.8 : 0); rig.setWings(x ? 1 : 0); rig.setNeck(x ? 1.25 : 1, x ? 0.3 : 0); aim(); }; pose('calm');
  addEventListener('pointermove', (e) => { if (e.buttons) aim(at.deg - e.movementX * 0.5, at.h + e.movementY * 0.01 * tall); }); addEventListener('resize', draw);
  /** One picture with side, front and slanted views, calm and screaming, to judge a model at a glance. */
  const sheet = (w = 420, h = 360, views: [string, number, number?][] = [['calm', 90], ['calm', 0], ['calm', 35, 1], ['scream', 90], ['calm', 180], ['scream', 35, 1]]) => {
    const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = w * 3; c.height = h * Math.ceil(views.length / 3); r.setPixelRatio(1); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); const e = rig.bone('eyeL').getWorldPosition(new THREE.Vector3());
    views.forEach(([p, deg, close], i) => { pose(p as 'calm'); r.setPixelRatio(1); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); const a = (Number(deg) * Math.PI) / 180, d = tall * (close ? 1.25 : deg === 90 ? 2.7 : 2.25), y = close ? e.y * 0.95 : tall * 0.48, z = close ? e.z * 0.8 : 0; cam.position.set(Math.sin(a) * d, y + tall * 0.12, z + Math.cos(a) * d); cam.lookAt(0, y, z); r.render(s, cam); g.drawImage(r.domElement, (i % 3) * w, Math.floor(i / 3) * h, w, h); });
    return c;
  };
  Object.assign(window, { __v: { sheet, rig, aim, draw, pose, tall, at, r, s, cam } });
}
