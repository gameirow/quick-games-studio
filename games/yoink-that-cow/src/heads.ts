import * as THREE from 'three';
import { candy, chrome, egg, enamel, gold, once, rubber, ruby, steel, toffee, wood } from './materials.ts';
import type { GunId, HeadId } from './rules/shop.ts';

/** The plunger heads, built as real shapes with real surfaces: rubber, candy, eggshell, gold, toffee. Nothing here is a painted picture. */

/** The cup's profile from the stick's sleeve round the dome, over the rolled lip and back up the inside: [radius, z, shade]. It opens towards -z. */
const PROFILE: [number, number, number][] = [
  [0.03, 0.352, 1], [0.05, 0.349, 1], [0.06, 0.342, 1], [0.063, 0.33, 1], [0.063, 0.312, 1], [0.069, 0.305, 1], [0.069, 0.296, 1], [0.063, 0.29, 1], [0.063, 0.272, 1], // the sleeve round the stick, with a ridge
  [0.074, 0.262, 1], [0.1, 0.248, 1], [0.128, 0.226, 1], [0.152, 0.192, 1], [0.169, 0.148, 1], [0.179, 0.1, 1], [0.184, 0.058, 1], [0.186, 0.03, 1], // the dome
  [0.192, 0.017, 1], [0.202, 0.008, 1], [0.21, -0.003, 1], [0.212, -0.012, 0.9], [0.206, -0.02, 0.75], [0.195, -0.022, 0.6], [0.185, -0.015, 0.55], // the rolled lip
  [0.177, 0.004, 0.5], [0.172, 0.045, 0.45], [0.164, 0.095, 0.42], [0.15, 0.142, 0.4], [0.127, 0.182, 0.38], [0.096, 0.21, 0.36], [0.055, 0.226, 0.35], [0.001, 0.232, 0.35], // the inside, darker
];
const SEGMENTS = 56, TAU = Math.PI * 2;
/** Parts that share a cup's material need a plain white colour on every vertex, since the cup's shading rides on vertex colours. */
const white = <G extends THREE.BufferGeometry>(g: G): G => { g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).fill(1), 3)); return g; };

/** Rubber colour of each gun's own cup. Sweet Tooth, Cluck Cannon and Royal Flush have their own surfaces instead. */
const RUBBER: Partial<Record<GunId, number>> = { red: 0xc22a1c, moo: 0xf08aa4, trombone: 0x8e2236 };

function cupGeometry(gun: GunId): THREE.LatheGeometry {
  const bag = gun === 'moo' ? (z: number) => 1 + 0.42 * Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (z - 0.03) / 0.24)))) : () => 1; // the udder bulges behind the rim
  const cup = new THREE.LatheGeometry(PROFILE.map(([r, z]) => new THREE.Vector2(r * bag(z), z)), SEGMENTS).rotateX(Math.PI / 2), shade = new Float32Array(cup.getAttribute('position').count * 3);
  for (let i = 0; i < shade.length / 3; i++) shade.fill(PROFILE[i % PROFILE.length][2], i * 3, i * 3 + 3);
  cup.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  if (gun === 'cluck') { const p = cup.getAttribute('position'); for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z > 0.05) continue; const a = (Math.atan2(p.getY(i), p.getX(i)) / TAU) * 11, tri = Math.abs((a - Math.floor(a)) * 2 - 1); p.setZ(i, z - 0.04 * tri * (1 - Math.max(0, z) / 0.05)); } cup.computeVertexNormals(); } // a cracked eggshell: the rim in jagged teeth
  return cup;
}
function cupMaterial(head: HeadId, gun: GunId): THREE.Material {
  if (head === 'toffee') return toffee();
  if (head === 'magnet') return steel();
  if (gun === 'sweet') return candy();
  if (gun === 'cluck') return egg();
  if (gun === 'flush') return gold();
  return rubber(RUBBER[gun] ?? RUBBER.red!); // Wide Mouth keeps the gun's own cup, only wider
}

const magnetBlue = () => once('magnetBlue', () => new THREE.MeshPhysicalMaterial({ color: 0x1e64d8, roughness: 0.3, clearcoat: 0.75, clearcoatRoughness: 0.14 }));
const MAG_ARC = new THREE.TorusGeometry(0.205, 0.036, 12, 28, Math.PI);
const MAG_TIP = new THREE.CylinderGeometry(0.036, 0.036, 0.08, 12).rotateX(Math.PI / 2);
/** Twin red/blue magnet collar wrapped around the plunger dome with bright silver pole tips. */
function magnetCollar(): THREE.Group {
  const m = new THREE.Group(); m.name = 'magnet';
  const redHalf = new THREE.Mesh(MAG_ARC, enamel()); redHalf.position.z = 0.05;
  const blueHalf = new THREE.Mesh(MAG_ARC, magnetBlue()); blueHalf.rotation.z = Math.PI; blueHalf.position.z = 0.05;
  const tipL = new THREE.Mesh(MAG_TIP, chrome()); tipL.position.set(-0.205, 0, -0.01);
  const tipR = new THREE.Mesh(MAG_TIP, chrome()); tipR.position.set(0.205, 0, -0.01);
  m.add(redHalf, blueHalf, tipL, tipR);
  return m;
}

const TEAT = white(new THREE.CapsuleGeometry(0.036, 0.09, 6, 16).translate(0, 0.06, 0));
/** The Moo-zooka's cup is a cow's udder: four teats out of the back of the dome, which wobble when you yank. */
function udder(wide: number, mat: THREE.Material): THREE.Group {
  const u = new THREE.Group(); u.name = 'teats';
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) * (Math.PI / 2), hold = new THREE.Group(), t = new THREE.Mesh(TEAT, mat); hold.position.set(Math.cos(a) * 0.2 * wide, Math.sin(a) * 0.2 * wide, 0.19); hold.lookAt(hold.position.clone().multiply(new THREE.Vector3(1.6, 1.6, 1)).add(new THREE.Vector3(0, 0, 0.2))); t.rotation.x = Math.PI / 2; hold.add(t); u.add(hold); }
  return u;
}
const TOOTH = white(new THREE.ConeGeometry(0.03, 0.085, 12).rotateX(Math.PI / 2).translate(0, 0, 0.042)), BAND = white(new THREE.CylinderGeometry(0.098, 0.108, 0.05, 40, 1, true).rotateX(Math.PI / 2)), GEM = new THREE.SphereGeometry(0.017, 16, 12), BALL = white(new THREE.SphereGeometry(0.013, 12, 8));
/** The Royal Flush's cup wears a little gold crown round its sleeve, rubies on the band. */
function crown(wide: number): THREE.Group {
  const k = new THREE.Group(); k.name = 'crown'; k.add(new THREE.Mesh(BAND, gold())); k.position.z = 0.27; k.scale.set(wide, wide, 1);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.26, t = new THREE.Mesh(TOOTH, gold()), tip = new THREE.Mesh(BALL, gold()), gem = new THREE.Mesh(GEM, ruby()); t.position.set(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.02); t.lookAt(t.position.clone().multiplyScalar(1.15).setZ(0.2)); tip.position.set(Math.cos(a) * 0.112, Math.sin(a) * 0.112, 0.105); gem.position.set(Math.cos(a + 0.52) * 0.106, Math.sin(a + 0.52) * 0.106, 0); k.add(t, tip, gem); }
  return k;
}
const DRIP = white(new THREE.SphereGeometry(0.03, 16, 12));
/** Puts a head on a plunger: the cup opens towards -z, the way it flies. Wide Mouth is 1.6 times as wide; Toffee is shiny caramel and drips. */
export function dress(g: THREE.Group, head: HeadId = 'classic', gun: GunId = 'red'): THREE.Group {
  for (const o of g.children.filter((c) => ['cup', 'drip', 'teats', 'crown', 'magnet'].includes(c.name))) { g.remove(o); if (o.name === 'cup') ((o as THREE.Mesh).geometry as THREE.BufferGeometry).dispose(); }
  const geo = cupGeometry(gun), wide = head === 'wide' ? 1.6 : 1; if (wide > 1) geo.scale(wide, wide, 1);
  const mat = cupMaterial(head, gun), m = new THREE.Mesh(geo, mat); m.name = 'cup'; g.add(m);
  if (head === 'toffee') { const d = new THREE.Mesh(DRIP, mat); d.name = 'drip'; g.add(d); }
  if (head === 'magnet') g.add(magnetCollar());
  if (gun === 'moo') g.add(udder(wide, mat));
  if (gun === 'flush' && head !== 'toffee' && head !== 'magnet') g.add(crown(wide));
  g.traverse((o) => { o.castShadow = true; }); return g;
}
const STICK = new THREE.CylinderGeometry(0.034, 0.036, 0.34, 20, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.49), KNOB = new THREE.SphereGeometry(0.036, 20, 10, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.6).translate(0, 0, 0.66);
/** The plunger: a cup on a varnished wooden stick with a rounded end. */
export function plunger(head: HeadId = 'classic'): THREE.Group {
  const g = new THREE.Group(); g.add(new THREE.Mesh(STICK, wood()), new THREE.Mesh(KNOB, wood())); return dress(g, head);
}
