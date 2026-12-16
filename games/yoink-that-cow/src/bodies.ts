import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { beakOrange, brass, cane, candy, chickenSkin, chrome, combRed, enamel, eyePupil, eyeWhite, glass, gold, gumball, gunmetal, lacquer, licorice, milkCan, pearl, plush, steel, varnish, water, wood } from './materials.ts';
import type { GunId } from './rules/shop.ts';

/** Gun bodies built from real parts in code, measured off the gun sheet (art/src/guns.jpeg, in its 2576-wide units). Same space as the old models: the barrel along z, pointing to +z, the middle at the origin. */
const K = 0.0015;

/** Every vertex white, or shaded by shade(i): brass rides on vertex colours so insides can be darker. */
function tint<G extends THREE.BufferGeometry>(g: G, shade: (i: number) => number = () => 1): G {
  const n = g.getAttribute('position').count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.fill(shade(i), i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; };

/** A gun measured off the sheet: its middle (sheet x) and barrel height (sheet y) set where the origin is. */
function sheet(cx: number, ay: number) {
  const at = (x: number, y: number, s = 0) => new THREE.Vector3(s * K, (ay - y) * K, (cx - x) * K);
  return {
    at,
    /** A round part turned along the barrel, from [sheet x, radius, shade] rows, at height y. */
    along(rows: [number, number, number?][], y = ay, n = 48): THREE.LatheGeometry { const g = new THREE.LatheGeometry(rows.map(([x, r]) => new THREE.Vector2(r * K, (cx - x) * K)), n).rotateX(Math.PI / 2).translate(0, (ay - y) * K, 0); return tint(g, (i) => rows[i % rows.length][2] ?? 1); },
    /** A round part standing upright at sheet x, from [sheet y, radius] rows. */
    upright(x: number, rows: [number, number][], s = 0, n = 40): THREE.LatheGeometry { return tint(new THREE.LatheGeometry(rows.map(([y, r]) => new THREE.Vector2(r * K, (ay - y) * K)), n).translate(s * K, 0, (cx - x) * K)); },
    /** A bent pipe through sheet points, with rounded ends. */
    pipe(pts: [number, number][], r: number, ends = true): THREE.BufferGeometry[] {
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => at(x, y)), false, 'centripetal'), out: THREE.BufferGeometry[] = [tint(new THREE.TubeGeometry(curve, Math.max(24, pts.length * 16), r * K, 20, false))];
      if (ends) for (const p of [curve.getPoint(0), curve.getPoint(1)]) out.push(tint(new THREE.SphereGeometry(r * K, 20, 12).translate(p.x, p.y, p.z)));
      return out;
    },
    /** A flat part cut from a sheet outline, half thick both sides of the middle, edges rounded; holes are more outlines. */
    slab(pts: [number, number][], half: number, holes: [number, number][][] = [], bevel = 3): THREE.BufferGeometry {
      const shape = (q: [number, number][]) => q.map(([x, y]) => new THREE.Vector2((cx - x) * K, (ay - y) * K)), sh = new THREE.Shape(shape(pts)); holes.forEach((h) => sh.holes.push(new THREE.Path(shape(h))));
      const b = Math.min(bevel, half * 0.8) * K, g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.0001, half * 2 * K - b * 2), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 16 });
      return tint(g.rotateY(-Math.PI / 2).translate(half * K - b, 0, 0));
    },
    /** A ring standing sideways (its hole facing left and right), at a sheet point. */
    ring(x: number, y: number, r: number, t: number): THREE.TorusGeometry { const p = at(x, y); return tint(new THREE.TorusGeometry(r * K, t * K, 12, 40).rotateY(Math.PI / 2).translate(p.x, p.y, p.z)); },
    /** A round part turned about the sideways axis through a sheet point, from [sideways offset, radius, shade] rows: knuckles, bosses, screw heads. */
    across(x: number, y: number, rows: [number, number, number?][], n = 32): THREE.LatheGeometry { const p = at(x, y); return tint(new THREE.LatheGeometry(rows.map(([s, r]) => new THREE.Vector2(r * K, s * K)), n).rotateZ(-Math.PI / 2).translate(0, p.y, p.z), (i) => rows[i % rows.length][2] ?? 1); },
  };
}

/** Slide Trombone: a brass band trombone whose top slide shoots out on every shot. */
function trombone(): THREE.Group {
  const S = sheet(520, 1016), g = new THREE.Group(), B = brass(), add = (geo: THREE.BufferGeometry | THREE.BufferGeometry[], m: THREE.Material = B, to: THREE.Object3D = g) => (Array.isArray(geo) ? geo : [geo]).forEach((x) => to.add(mesh(x, m)));
  // the bell, its rolled rim and dark throat, then the long main tube with a ferrule
  add(S.along([[345, 0.5, 0.22], [330, 26, 0.3], [300, 40, 0.38], [275, 58, 0.45], [250, 80, 0.52], [228, 103, 0.6], [210, 122, 0.68], [198, 132, 0.75], [193, 135, 0.9], [192, 139], [195, 142], [200, 141], [204, 137], [216, 121], [240, 91], [265, 67], [290, 50], [320, 38], [360, 30], [420, 25.5], [500, 23], [746, 22], [748, 25], [751, 26], [766, 26], [769, 25], [771, 22], [784, 22], [786, 25], [796, 25], [798, 21]], 1016, 64));
  add(S.pipe([[792, 1016], [826, 1020], [850, 1046], [856, 1094], [846, 1138], [816, 1162], [770, 1166], [640, 1166]], 21)); // the big U bend and its lower run into the third valve
  add(S.along([[700, 21], [702, 24], [712, 24], [714, 21]], 1166)); // a ferrule on it
  add(S.pipe([[550, 1156], [420, 1156], [376, 1159], [358, 1173], [362, 1190], [386, 1196], [550, 1196]], 12)); // the lower loop on the left
  add(S.pipe([[632, 1128], [718, 1128], [740, 1136], [742, 1148]], 10)); // the small slide behind the valves
  add(S.pipe([[789, 1036], [789, 1150]], 4)); add(S.pipe([[403, 1036], [403, 1154]], 4)); // braces
  add(S.ring(778, 1095, 16, 3)); add(S.ring(489, 1121, 13, 3.5)); // water-key wheel and finger ring
  add(tint(new THREE.CylinderGeometry(6 * K, 6 * K, 10 * K, 20).rotateZ(Math.PI / 2).translate(0, (1016 - 1095) * K, (520 - 778) * K))); // the wheel's hub
  for (const x of [550, 590, 632]) {
    add(S.upright(x, [[975, 0], [975.5, 16], [977, 18.5], [980, 18.5], [981, 17.5], [983, 18.5], [986, 18.5], [987, 17.5], [989, 18.5], [998, 18.5], [1000, 17], [1002, 15.5], [1232, 15.5], [1234, 17.5], [1236, 18], [1248, 18], [1250, 15], [1252, 8], [1253, 0]])); // ridged cap, casing, bottom cap
    add(S.upright(x, [[955, 5], [977, 5]]), chrome()); // stem
    add(S.upright(x, [[942, 0], [942.5, 11], [944, 15], [947, 16.5], [954, 16.5], [956, 12], [957, 0]]), pearl()); // mother-of-pearl button
  }
  for (const x of [501, 690]) add(S.upright(x, [[893, 0], [893.5, 10], [895, 15], [934, 15], [936, 10], [938, 8], [1000, 8], [1004, 11], [1008, 12], [1010, 0]])); // the posts the slide runs through
  const slide = new THREE.Group(); slide.name = 'slide'; g.add(slide);
  add(S.along([[370, 0], [371, 8], [374, 15], [380, 20], [392, 23], [412, 24], [440, 22], [462, 19], [476, 16], [484, 15], [486, 0]], 916), varnish(), slide); // left wooden grip
  add(S.along([[700, 0], [700.5, 14], [706, 15.5], [730, 19], [756, 22.5], [776, 23], [788, 19], [793, 12], [795, 0]], 916), varnish(), slide); // right wooden grip
  add(S.along([[484, 8], [702, 8]], 916, 24), chrome(), slide); // steel rod
  for (const x of [482, 698]) add(S.along([[x, 15], [x + 1, 17], [x + 7, 17], [x + 8, 15]], 916), B, slide); // brass ferrules where rod meets wood
  return g;
}

/** Paints a part one colour through its vertices, for materials that take their colour from them. */
function paint<G extends THREE.BufferGeometry>(g: G, hex: number): G { const c = new THREE.Color(hex); return tint(g, () => 1) && (g.getAttribute('color').array as Float32Array).forEach((_, i, a) => { a[i] = [c.r, c.g, c.b][i % 3]; }), g; }
/** The same random numbers every time. */
function seeded(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

/** Sweet Tooth: a candy-cane barrel, a red lacquer body and a glass globe of gumballs that jiggles on every shot. */
function sweet(): THREE.Group {
  const S = sheet(1395, 1057), g = new THREE.Group(), add = (geo: THREE.BufferGeometry | THREE.BufferGeometry[], m: THREE.Material, to: THREE.Object3D = g) => (Array.isArray(geo) ? geo : [geo]).forEach((x) => to.add(mesh(x, m)));
  add(S.along([[1142, 0, 0.15], [1142, 34, 0.2], [1120, 36, 0.45], [1115, 44, 0.85], [1113, 60], [1114, 76], [1117, 82], [1124, 84], [1170, 84], [1177, 82], [1181, 76]], 1057, 64), candy()); // the striped collar round the mouth
  add(S.along([[1108, 29], [1110, 33], [1136, 33], [1138, 0]], 1057), gold()); // brass bushing the plunger sits in
  add(S.along([[1178, 75], [1394, 75]], 1057, 64), cane()); // candy-cane barrel
  add(S.along([[1388, 72], [1391, 79], [1411, 79], [1414, 72]], 1057, 64), gold()); // front gold band
  add(S.along([[1410, 74], [1550, 74]], 1057, 64), lacquer()); // red lacquer body
  add(S.along([[1546, 74], [1549, 82], [1580, 82], [1584, 76], [1586, 50], [1587, 16], [1626, 16], [1628, 0]], 1057, 64), gold()); // rear gold band, back plate and stem
  add(S.along([[1626, 0], [1627, 30], [1630, 42], [1636, 47], [1660, 47], [1668, 44], [1673, 35], [1675, 0]], 1057, 64), candy()); // peppermint knob
  for (const [x, r] of [[1401, 80], [1565, 83]] as const) for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, p = S.at(x, 1057); add(tint(new THREE.SphereGeometry(4.5 * K, 10, 8).translate(Math.cos(a) * r * K, p.y + Math.sin(a) * r * K, p.z)), gold()); } // rivets round the bands
  for (const side of [1, -1]) { const p = S.at(1530, 1050, side * 78); add(tint(new THREE.CylinderGeometry(27 * K, 27 * K, 10 * K, 32).rotateZ(Math.PI / 2).translate(p.x, p.y, p.z)), gold()); add(tint(new THREE.SphereGeometry(9 * K, 16, 10).scale(0.6, 1, 1).translate(p.x + side * 5 * K, p.y, p.z)), chrome()); } // gold bosses on the sides
  add(S.slab([[1155, 982], [1162, 952], [1178, 937], [1196, 946], [1220, 976], [1218, 986]], 7), gold()); // sight
  add(S.slab([[1245, 990], [1250, 962], [1300, 960], [1306, 990]], 24, [], 6), gold()); // sleeve the licorice runs into
  add(S.slab([[1195, 1100], [1350, 1100], [1352, 1160], [1340, 1170], [1205, 1170], [1193, 1155]], 40, [], 8), varnish()); // wooden fore-grip under the barrel
  for (const x of [1220, 1325]) for (const side of [1, -1]) { const p = S.at(x, 1135, side * 40); add(tint(new THREE.SphereGeometry(6 * K, 12, 8).scale(0.5, 1, 1).translate(p.x, p.y, p.z)), gold()); } // its brass screws
  const grip: [number, number][] = [[1465, 1110], [1560, 1104], [1580, 1177], [1586, 1237], [1580, 1287], [1520, 1302], [1495, 1277], [1480, 1217], [1465, 1157]];
  add(S.slab(grip, 21, [], 5), gunmetal()); const mid = grip.reduce((a, [x, y]) => [a[0] + x / grip.length, a[1] + y / grip.length], [0, 0]);
  add(S.slab(grip.map(([x, y]) => [mid[0] + (x - mid[0]) * 0.72, mid[1] + (y - mid[1]) * 0.78] as [number, number]), 25, [], 4), wood()); // wood panels inset in the frame
  add(S.slab([[1365, 1118], [1470, 1118], [1478, 1180], [1450, 1196], [1395, 1192], [1372, 1160]], 7, [[[1386, 1130], [1460, 1130], [1458, 1174], [1402, 1180], [1388, 1156]]], 3), gold()); // trigger guard
  const trigger = new THREE.Group(); trigger.name = 'trigger'; const tp = S.at(1436, 1124); trigger.position.copy(tp); g.add(trigger);
  add(S.slab([[1425, 1122], [1448, 1122], [1442, 1170], [1428, 1186], [1420, 1170]], 5, [], 3).translate(-tp.x, -tp.y, -tp.z), lacquer(), trigger);
  const globe = new THREE.Group(); globe.name = 'globe'; const gp = S.at(1485, 985); globe.position.copy(gp); g.add(globe);
  const c = S.at(1485, 887).sub(gp), rand = seeded(7), balls: THREE.BufferGeometry[] = [], at: THREE.Vector3[] = [], COLORS = [0xe8303a, 0xf6c21c, 0x3cb44b, 0x2f7fe0, 0xf07a1c, 0xf06aa8, 0x8a4fd0, 0x40c8d8];
  for (let tries = 0; tries < 4000 && at.length < 30; tries++) { const p = new THREE.Vector3(rand() * 2 - 1, rand() * 1.3 - 1, rand() * 2 - 1).multiplyScalar(80 * K); if (p.length() > 80 * K || at.some((q) => q.distanceTo(p) < 37 * K)) continue; at.push(p); }
  at.forEach((p, i) => balls.push(paint(new THREE.SphereGeometry(19 * K, 18, 12).translate(c.x + p.x, c.y + p.y, c.z + p.z), COLORS[i % COLORS.length])));
  add(balls, gumball(), globe); // gumballs, settled in the bottom of the globe
  add(tint(new THREE.SphereGeometry(102 * K, 48, 32).translate(c.x, c.y, c.z)), glass(), globe); // glass globe
  add(S.upright(1485, [[750, 0], [751, 7], [753, 13], [760, 13], [762, 20], [766, 42], [772, 56], [782, 62], [790, 62], [793, 58], [796, 44], [797, 0]]).translate(-gp.x, -gp.y, -gp.z), lacquer(), globe); // red cap
  add(S.upright(1485, [[958, 0], [959, 52], [962, 58], [1008, 58], [1012, 52], [1013, 0]]), gold()); // gold collar under the globe
  const on = (x: number, y: number) => (x > 1180 && x < 1590 ? Math.sqrt(Math.max(0, 84 ** 2 - (y - 1057) ** 2)) + 8 : 0); // licorice lies on the barrel's side
  for (const side of [1, -1]) for (const pts of [[[1268, 962], [1275, 937], [1305, 922], [1345, 929], [1380, 967], [1410, 1017], [1450, 1062], [1495, 1082], [1530, 1069], [1550, 1042]], [[1585, 890], [1620, 899], [1638, 927], [1638, 967], [1620, 992], [1588, 997], [1570, 984]]] as [number, number][][]) {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => S.at(x, y, side * on(x, y))), false, 'centripetal'), tube = tint(new THREE.TubeGeometry(curve, 80, 11 * K, 14, false)), uv = tube.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * curve.getLength() / (22 * K * 1.3)); // the twist repeats along the hose
    add([tube, ...[0, 1].map((t) => { const q = curve.getPoint(t); return tint(new THREE.SphereGeometry(11 * K, 14, 10).translate(q.x, q.y, q.z)); })], licorice());
  }
  return g;
}

const TAU = Math.PI * 2;
/** A toilet-seat round: half-length a along the barrel, half-width b sideways; rounder at the front, squarer and a touch wider at the back. [along, sideways] at angle t, along > 0 towards the back. */
function oval(a: number, b: number, t: number, egg = 0.06): [number, number] { const c = Math.cos(t), s = Math.sin(t), p = c > 0 ? 0.72 : 1; return [a * Math.sign(c) * Math.abs(c) ** p, b * Math.sign(s) * Math.abs(s) ** p * (1 + egg * c)]; }
/** A surface through a grid of points (rows by columns, each with a shade), closed round its columns and, with wrap, round its rows too; the seams are smoothed. */
function grid(rows: number, cols: number, f: (r: number, c: number) => [THREE.Vector3, number], wrap = false, uvScale: [number, number] = [1, 1]): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [], g = new THREE.BufferGeometry();
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) { const [p, sh] = f(r, c); pos.push(p.x, p.y, p.z); col.push(sh, sh, sh); uv.push((c / cols) * uvScale[0], (r / rows) * uvScale[1]); if (r && c) { const A = (r - 1) * (cols + 1) + c - 1, B = A + cols + 1; idx.push(A, A + 1, B, B, A + 1, B + 1); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.getAttribute('normal') as THREE.BufferAttribute, v = new THREE.Vector3(), w = new THREE.Vector3(), pair = (i: number, j: number) => { v.fromBufferAttribute(n, i).add(w.fromBufferAttribute(n, j)).normalize(); n.setXYZ(i, v.x, v.y, v.z); n.setXYZ(j, v.x, v.y, v.z); };
  for (let r = 0; r <= rows; r++) pair(r * (cols + 1), r * (cols + 1) + cols);
  if (wrap) for (let c = 0; c <= cols; c++) pair(c, rows * (cols + 1) + c);
  return g;
}
/** Rounds an outline's corners, each cut back by up to r and bent round. */
function rounded(pts: [number, number][], r: number, n = 4): [number, number][] {
  const out: [number, number][] = [];
  pts.forEach((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.min(r, la / 2.2, lb / 2.2);
    const p0 = [p[0] + ((a[0] - p[0]) * k) / la, p[1] + ((a[1] - p[1]) * k) / la], p1 = [p[0] + ((b[0] - p[0]) * k) / lb, p[1] + ((b[1] - p[1]) * k) / lb];
    for (let j = 0; j <= n; j++) { const t = j / n, u = 1 - t; out.push([u * u * p0[0] + 2 * u * t * p[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * p[1] + t * t * p1[1]]); }
  });
  return out;
}
/** Points round a scroll's curl at (x, y): from radius r0 at angle a0, turning `turn` radians, out (or in) to radius r1. */
function curl(x: number, y: number, r0: number, r1: number, a0: number, turn: number): [number, number][] { const n = Math.max(8, Math.ceil(Math.abs(turn) * 5)); return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = a0 + turn * t, r = r0 + (r1 - r0) * t; return [x + Math.cos(a) * r, y + Math.sin(a) * r] as [number, number]; }); }
/** A raised line of filigree: a tube through the points that swells or thins from r0 to r1 (sheet units), with domed ends. */
function strand(pts: THREE.Vector3[], r0: number, r1: number, rad = 6): THREE.BufferGeometry[] {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), N = Math.min(56, Math.max(12, pts.length)), g = new THREE.TubeGeometry(curve, N, 1, rad, false), p = g.getAttribute('position'), c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const j = Math.floor(i / (rad + 1)); curve.getPointAt(j / N, c); v.fromBufferAttribute(p, i).sub(c).multiplyScalar((r0 + ((r1 - r0) * j) / N) * K).add(c); p.setXYZ(i, v.x, v.y, v.z); }
  return [tint(g), ...([[0, r0], [1, r1]] as const).map(([t, r]) => { const q = curve.getPointAt(t); return tint(new THREE.SphereGeometry(r * K, rad, 5).translate(q.x, q.y, q.z)); })];
}
/** A small round part standing on a surface at p, facing n, from [height, radius, shade] rows: screw heads, rivets, bumpers, bolt caps. */
function stud(p: THREE.Vector3, n: THREE.Vector3, rows: [number, number, number?][], seg = 24): THREE.LatheGeometry {
  return tint(new THREE.LatheGeometry(rows.map(([h, r]) => new THREE.Vector2(r * K, h * K)), seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.clone().normalize())).translate(p.x, p.y, p.z), (i) => rows[i % rows.length][2] ?? 1);
}
/** The slot cut across a screw head at p facing n, lying along `way`. */
function slot(p: THREE.Vector3, n: THREE.Vector3, way: THREE.Vector3, len: number, h: number): THREE.BufferGeometry {
  const y = n.clone().normalize(), x = way.clone().projectOnPlane(y).normalize(), z = new THREE.Vector3().crossVectors(x, y);
  return tint(new THREE.BoxGeometry(len * K, 2 * K, 2.2 * K).applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(p.clone().addScaledVector(y, h * K))));
}
/** Wraps a flat slab centred on y = 0 onto the side of a cylinder of radius r (sheet units), facing +x or -x. */
function wrapCylinder(g: THREE.BufferGeometry, r: number, side: number): THREE.BufferGeometry {
  const p = g.getAttribute('position'), R = r * K;
  for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vy = p.getY(i), a = vy / R, rad = R + side * vx; p.setXY(i, side * Math.cos(a) * rad, Math.sin(a) * rad); }
  g.computeVertexNormals(); return g;
}

/** Old Red: the classic toy-red plunger launcher with its chunky brass collar & side strap, top iron sight, wooden cocking knob and wood-panel pistol grip. */
function red(): THREE.Group {
  const S = sheet(590, 355), g = new THREE.Group(), E = enamel(), B = brass(), ST = steel(), GM = gunmetal(), X = new THREE.Vector3(1, 0, 0);
  const add = (geo: THREE.BufferGeometry | THREE.BufferGeometry[], m: THREE.Material, to: THREE.Object3D = g) => (Array.isArray(geo) ? geo : [geo]).forEach((x) => to.add(mesh(x, m)));
  const both = (f: (side: number) => THREE.BufferGeometry | THREE.BufferGeometry[], m: THREE.Material, to: THREE.Object3D = g) => { for (const side of [1, -1]) add(f(side), m, to); };
  // dark bore and stepped brushed-steel muzzle collar
  add(S.along([[432, 0.5, 0.14], [432, 37, 0.16], [378, 37, 0.25], [374, 42, 0.55], [374, 52, 0.9], [379, 59], [392, 60], [397, 56, 0.72], [404, 56, 0.72], [409, 63], [426, 63], [432, 58]], 355, 56), ST);
  // red nose dome, main barrel, proud rear rib and rounded tail cap
  add(S.along([[406, 61, 0.8], [412, 80, 0.92], [422, 92], [436, 97], [442, 98], [516, 98], [520, 99], [662, 99], [666, 96, 0.82], [671, 103], [676, 105], [702, 105], [708, 103], [712, 99], [728, 92], [742, 76], [750, 52], [754, 42], [754, 0]], 355, 64), E);
  // front chunky brass band with chamfered lips
  add(S.along([[434, 96, 0.85], [440, 108], [448, 112], [504, 112], [512, 108], [518, 98, 0.85]], 355, 64), B);
  // T-shaped brass side straps wrapped smoothly onto the barrel cylinder + rivets + rear slotted chrome screws
  both((side) => {
    const strap = wrapCylinder(S.slab(rounded([[498, 323], [540, 323], [585, 323], [634, 323], [656, 334], [662, 355], [656, 376], [634, 387], [585, 387], [540, 387], [498, 387]], 10), 6.5, [], 3), 102.5, side);
    const rev = stud(S.at(508, 355, side * 108), X.clone().multiplyScalar(side), [[0, 11], [3, 10.5], [6, 8.5], [8, 5], [8.5, 0]]);
    return [strap, rev];
  }, B);
  both((side) => stud(S.at(632, 355, side * 107.5), X.clone().multiplyScalar(side), [[0, 17], [3, 17], [6, 15], [8, 10], [8.6, 0]]), ST);
  both((side) => slot(S.at(632, 355, side * 107.5), X.clone().multiplyScalar(side), new THREE.Vector3(0, 1, 0.65), 25, 7.2), GM);
  // rivets around the front brass collar and the rear red rib
  for (const a of [0.75, 1.57, 2.39, -0.75, -2.39]) {
    const n = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
    add(stud(S.at(484, 355 - Math.sin(a) * 111, Math.cos(a) * 111), n, [[0, 10.5], [2.5, 10], [5.5, 7.5], [7, 4], [7.5, 0]]), B);
    add(stud(S.at(696, 355 - Math.sin(a) * 104, Math.cos(a) * 104), n, [[0, 9.5], [2.5, 9], [5, 6.5], [6.5, 3.5], [7, 0]]), B);
  }
  // rear steel tail collar + turned wooden cocking knob
  add(S.along([[744, 52], [750, 54], [762, 51], [766, 44], [768, 22], [774, 22]], 355, 40), GM);
  add(S.along([[764, 20], [768, 28], [773, 35], [782, 36], [785, 33], [788, 36], [806, 36], [813, 31], [816, 22], [817, 0]], 355, 36), wood());
  // top iron rear sight (base + two rounded peep ears + cross pin)
  add(S.slab(rounded([[596, 250], [686, 250], [688, 265], [594, 265]], 5), 20, [], 3), GM);
  both((side) => S.slab(rounded([[612, 254], [622, 212], [638, 206], [658, 208], [672, 224], [676, 254]], 6), 6, [], 2.5).translate(side * 12 * K, 0, 0), ST);
  add(S.across(646, 232, [[-19, 0], [-19, 7], [-17, 8], [17, 8], [19, 7], [19, 0]], 20), GM);
  // red pistol grip frame + integrated trigger guard
  const guardAndGrip: [number, number][] = [[474, 442], [696, 442], [704, 480], [730, 534], [756, 594], [760, 634], [738, 662], [684, 678], [644, 668], [630, 642], [636, 592], [620, 550], [568, 546], [512, 542], [486, 514]];
  const hole: [number, number][] = [[506, 456], [596, 456], [610, 482], [604, 514], [580, 526], [520, 524], [504, 496]];
  add(S.slab(rounded(guardAndGrip, 8), 22, [rounded(hole, 7)], 5), E);
  // small steel frame pin above the wood panel
  both((side) => stud(S.at(616, 466, side * 22), X.clone().multiplyScalar(side), [[0, 6.5], [2, 6], [3.5, 4], [4, 0]]), ST);
  // inset wooden pistol grip panels + 3 slotted steel screws each side
  const panel = S.slab(rounded([[628, 464], [686, 458], [698, 494], [724, 548], [744, 602], [742, 634], [718, 654], [680, 662], [662, 652], [668, 604], [658, 556], [630, 514]], 7), 26.5, [], 4);
  { const uv = panel.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - uv.getY(i) * 0.25) * 8, uv.getY(i) * 2.4); }
  add(panel, varnish());
  for (const [sx, sy, sr, tilt] of [[652, 482, 8.5, 0.5], [706, 590, 12.5, -0.6], [716, 634, 8, 0.4]] as const) {
    both((side) => stud(S.at(sx, sy, side * 26), X.clone().multiplyScalar(side), [[0, sr], [1.8, sr * 0.94], [3.4, sr * 0.72], [4.4, sr * 0.38], [4.8, 0]]), ST);
    both((side) => slot(S.at(sx, sy, side * 26), X.clone().multiplyScalar(side), new THREE.Vector3(0, 1, tilt), sr * 1.65, 4), GM);
  }
  // curved dark steel trigger
  const trigger = new THREE.Group(); trigger.name = 'trigger'; const tp = S.at(568, 454); trigger.position.copy(tp); g.add(trigger);
  add(S.slab(rounded([[558, 452], [584, 452], [584, 482], [568, 512], [550, 518], [548, 506], [560, 484], [558, 464]], 4), 6, [], 2.5).translate(-tp.x, -tp.y, -tp.z), GM, trigger);
  return g;
}

/** Moo-zooka: a dented brushed-steel milk can painted with cow spots, wooden top handle on brass arms, swinging brass cowbell, and sculpted brass grip. */
function moo(): THREE.Group {
  const S = sheet(1360, 345), g = new THREE.Group(), ST = steel(), MC = milkCan(), B = brass(), GM = gunmetal(), X = new THREE.Vector3(1, 0, 0);
  const add = (geo: THREE.BufferGeometry | THREE.BufferGeometry[], m: THREE.Material, to: THREE.Object3D = g) => (Array.isArray(geo) ? geo : [geo]).forEach((x) => to.add(mesh(x, m)));
  const both = (f: (side: number) => THREE.BufferGeometry | THREE.BufferGeometry[], m: THREE.Material, to: THREE.Object3D = g) => { for (const side of [1, -1]) add(f(side), m, to); };
  // dark inside bore, rolled milk-can lip, neck and curved shoulder with weld seam
  add(S.along([[1238, 0.5, 0.14], [1238, 64, 0.16], [1136, 64, 0.25], [1124, 68, 0.45], [1120, 74, 0.85], [1118, 85], [1124, 93], [1136, 94], [1146, 88], [1152, 81], [1178, 80], [1185, 83], [1193, 83], [1199, 80], [1218, 85], [1240, 98], [1264, 118], [1282, 136], [1292, 142], [1302, 142], [1306, 138]], 345, 64), ST);
  // main dented milk-can cylinder with matte black cow spots on shiny steel (integer u-repeat so the wrap seam is completely invisible)
  add(grid(28, 64, (r, c) => {
    const u = r / 28, t = (c / 64) * TAU - Math.PI / 2, x = 1302 + u * 256;
    // two subtle physical dents in the can sides so reflections bend naturally
    const d1 = Math.exp(-(((x - 1405) / 36) ** 2 + (Math.sin(t - 0.15) / 0.42) ** 2)) * (Math.cos(t - 0.15) > 0 ? 6.5 : 0);
    const d2 = Math.exp(-(((x - 1495) / 34) ** 2 + (Math.sin(t + 2.8) / 0.4) ** 2)) * (Math.cos(t + 2.8) > 0 ? 5.5 : 0);
    const rad = 138 - d1 - d2;
    return [S.at(x, 345 - Math.sin(t) * rad, Math.cos(t) * rad), 1 - (d1 + d2) * 0.015];
  }, false, [3, 0.9]), MC);
  // rear riveted steel reinforcement band + crimped dished milk-can end cap + 10 rivets
  add(S.along([[1552, 138], [1558, 144], [1596, 144], [1603, 138], [1607, 128], [1605, 118, 0.78], [1596, 112, 0.72], [1594, 86, 0.88], [1598, 48, 0.96], [1600, 0]], 345, 64), ST);
  add(S.along([[1596, 20], [1602, 22], [1606, 18], [1608, 0]], 345, 24), B); // brass centre boss on the back cap
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.15, n = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
    add(stud(S.at(1580, 345 - Math.sin(a) * 143.5, Math.cos(a) * 143.5), n, [[0, 10], [2.5, 9.5], [5, 7], [6.5, 3.5], [7, 0]], 18), ST);
  }
  // front milk-can wire ear loops (top & bottom of shoulder)
  add(S.pipe([[1212, 266], [1188, 240], [1194, 224], [1222, 220], [1240, 234], [1252, 266]], 8), ST);
  add(S.pipe([[1212, 424], [1188, 450], [1194, 466], [1222, 470], [1240, 456], [1252, 424]], 8), ST);
  // top carry handle: turned wooden grip, two angled brass arms to side bosses, front brass brace, rear steel bracket
  add(S.along([[1338, 0], [1340, 20], [1348, 25], [1368, 24], [1406, 20], [1446, 24], [1464, 24], [1472, 19], [1474, 0]], 178, 36), varnish());
  both((side) => {
    const p0 = S.at(1346, 268, side * 112), p1 = S.at(1408, 178, side * 24), n = new THREE.Vector3(side * 0.84, 0.54, 0).normalize();
    const curve = new THREE.CatmullRomCurve3([p0, p0.clone().lerp(p1, 0.5).add(new THREE.Vector3(side * 6 * K, 0, 0)), p1]);
    return [
      tint(new THREE.TubeGeometry(curve, 24, 11 * K, 14, false)),
      stud(p0, n, [[-4, 0], [-4, 24], [3, 25], [8, 23], [11, 18], [12, 12], [16, 11], [19, 8], [21, 0]], 24),
      stud(p1, X.clone().multiplyScalar(side), [[0, 15], [4, 14], [7, 10], [8, 0]], 18),
    ];
  }, B);
  add(S.pipe([[1304, 226], [1328, 194], [1346, 178]], 10), B);
  add(S.pipe([[1466, 178], [1484, 184], [1482, 222], [1490, 232]], 9), ST);
  add(S.slab(rounded([[1456, 212], [1504, 216], [1502, 232], [1454, 230]], 4), 22, [], 3), ST);
  // swinging brass cowbell under the front belly
  add(S.slab(rounded([[1276, 444], [1328, 444], [1322, 478], [1274, 478]], 5), 16, [], 3), B);
  both((side) => stud(S.at(1304, 464, side * 16), X.clone().multiplyScalar(side), [[0, 8], [2.5, 7.5], [4.5, 4.5], [5, 0]], 16), B);
  add(S.ring(1284, 480, 14, 4.5), B);
  const bell = new THREE.Group(); bell.name = 'bell'; const bp = S.at(1284, 482); bell.position.copy(bp); g.add(bell);
  add(tint(new THREE.TorusGeometry(13 * K, 4.5 * K, 12, 28).translate(0, -14 * K, 0)), B, bell); // bell top loop
  add(tint(new THREE.LatheGeometry([
    [0.5, 0, 1], [14, -18, 1], [22, -22, 1], [29, -38, 1], [36, -64, 1], [46, -88, 1], [54, -98, 1], [56, -104, 0.95], [52, -108, 0.8], [46, -106, 0.55],
    [40, -90, 0.35], [29, -56, 0.25], [16, -28, 0.2], [0.5, -24, 0.18],
  ].map(([r, y]) => new THREE.Vector2(r * K, y * K)), 40), (i) => [1, 1, 1, 1, 1, 1, 1, 0.95, 0.8, 0.55, 0.35, 0.25, 0.2, 0.18][i % 14]!), B, bell);
  add(tint(new THREE.CylinderGeometry(4 * K, 4 * K, 72 * K, 12).translate(0, -68 * K, 0)), B, bell);
  add(tint(new THREE.SphereGeometry(12 * K, 18, 12).translate(0, -108 * K, 0)), B, bell); // clapper ball
  // steel trigger guard, brass trigger, and chunky finger-grooved brass pistol grip
  add(S.slab(rounded([[1336, 470], [1458, 470], [1456, 526], [1410, 542], [1362, 534], [1338, 502]], 7), 8, [rounded([[1356, 482], [1438, 482], [1434, 516], [1402, 524], [1368, 518]], 6)], 3), ST);
  const trigger = new THREE.Group(); trigger.name = 'trigger'; const tp = S.at(1408, 472); trigger.position.copy(tp); g.add(trigger);
  add(S.slab(rounded([[1398, 470], [1422, 470], [1420, 498], [1406, 524], [1390, 528], [1390, 516], [1400, 498]], 4), 5.5, [], 2.5).translate(-tp.x, -tp.y, -tp.z), B, trigger);
  add(S.slab(rounded([[1444, 438], [1538, 438], [1538, 474], [1442, 476]], 6), 31, [], 4), B); // upper grip saddle
  both((side) => [[1468, 456], [1522, 456]].map(([rx, ry]) => stud(S.at(rx, ry, side * 31), X.clone().multiplyScalar(side), [[0, 7.5], [2, 7], [4, 4.5], [4.5, 0]], 16)), B);
  const gripPts: [number, number][] = [[1442, 468], [1534, 466], [1546, 512], [1562, 566], [1568, 614], [1550, 640], [1490, 652], [1458, 636], [1454, 606], [1468, 584], [1456, 558], [1466, 536], [1450, 510], [1442, 486]];
  add(S.slab(rounded(gripPts, 7), 24, [], 5), B);
  const platePts: [number, number][] = [[1466, 486], [1520, 484], [1534, 524], [1548, 574], [1550, 612], [1534, 630], [1492, 636], [1478, 618], [1484, 576], [1474, 530]];
  add(S.slab(rounded(platePts, 6), 27.5, [], 3), B);
  both((side) => stud(S.at(1524, 608, side * 27.5), X.clone().multiplyScalar(side), [[0, 10], [2, 9.5], [3.6, 7], [4.4, 3.5], [4.8, 0]], 18), B);
  both((side) => slot(S.at(1524, 608, side * 27.5), X.clone().multiplyScalar(side), new THREE.Vector3(0, 1, 0.7), 16, 4), GM);
  return g;
}

/** Cluck Cannon: a wide-eyed yellow rubber chicken whose lower beak drops open on every shot, with red comb & wattle, wings, tail feathers, dangling feet and a wooden grip. */
function cluck(): THREE.Group {
  const S = sheet(2190, 340), g = new THREE.Group(), Y = chickenSkin(), R = combRed(), O = beakOrange(), EW = eyeWhite(), EP = eyePupil(), GM = gunmetal(), ST = steel(), X = new THREE.Vector3(1, 0, 0);
  const add = (geo: THREE.BufferGeometry | THREE.BufferGeometry[], m: THREE.Material, to: THREE.Object3D = g) => (Array.isArray(geo) ? geo : [geo]).forEach((x) => to.add(mesh(x, m)));
  const both = (f: (side: number) => THREE.BufferGeometry | THREE.BufferGeometry[], m: THREE.Material, to: THREE.Object3D = g) => { for (const side of [1, -1]) add(f(side), m, to); };
  const blob = (x: number, y: number, s: number, rx: number, ry: number, rz: number, rotX = 0, rotY = 0, sh = 1) => {
    const p = S.at(x, y, s), q = tint(new THREE.SphereGeometry(1, 20, 14), () => sh).scale(rx * K, ry * K, rz * K);
    if (rotX) q.rotateX(rotX); if (rotY) q.rotateY(rotY); return q.translate(p.x, p.y, p.z);
  };
  // rubber chicken head, slender neck, and plump egg-shaped body lofted cleanly along the spine
  const SPINE: [number, number, number, number, number, number][] = [
    [1938, 344, 24, 24, 26, 0.76], [1954, 336, 46, 42, 46, 0.94], [1984, 330, 62, 54, 54, 1], [2018, 338, 54, 48, 48, 0.98],
    [2048, 356, 36, 38, 36, 0.95], [2084, 358, 38, 42, 38, 0.95], [2114, 356, 62, 70, 62, 0.97], [2160, 358, 90, 96, 86, 1],
    [2220, 362, 102, 104, 94, 1], [2284, 364, 96, 98, 90, 0.98], [2336, 366, 76, 80, 74, 0.94], [2366, 372, 42, 44, 42, 0.88], [2378, 376, 4, 4, 4, 0.8],
  ];
  add(grid(SPINE.length - 1, 48, (r, c) => {
    const [x, yc, rUp, rDn, rSide, sh] = SPINE[r], t = (c / 48) * TAU, ct = Math.cos(t), st = Math.sin(t);
    const ry = st > 0 ? rUp : rDn, shade = sh * (st < 0 ? 0.86 + 0.14 * (1 + st) : 1);
    return [S.at(x, yc - st * ry, ct * rSide), shade];
  }, false, [3, 3]), Y);
  // feathery neck ruff ring
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.15, r = 50;
    add(blob(2106, 356 - Math.sin(a) * r, Math.cos(a) * r, 14, 14, 24, 0, 0, 0.96), Y);
  }
  // dark open throat where the plunger stick enters
  add(S.along([[1960, 0.5, 0.15], [1960, 28, 0.18], [1926, 30, 0.25], [1918, 22, 0.35]], 346, 28), R);
  // curved upper beak (sculpted arch tapering to a hooked tip)
  const UBEAK: [number, number, number, number, number][] = [
    [1960, 326, 28, 8, 32], [1938, 318, 22, 6, 26], [1912, 316, 16, 4, 18], [1888, 322, 9, 3, 10], [1872, 329, 2, 2, 2],
  ];
  add(grid(UBEAK.length - 1, 24, (r, c) => {
    const [x, yc, rUp, rDn, rSide] = UBEAK[r], t = (c / 24) * TAU, ct = Math.cos(t), st = Math.sin(t);
    return [S.at(x, yc - st * (st > 0 ? rUp : rDn), ct * rSide), st < 0 ? 0.52 : 1];
  }), O);
  // hinged lower beak inside a turned holder so gun.ts's -recoil*0.7 swings the jaw DOWN open
  const bHold = new THREE.Group(), beak = new THREE.Group(), bp = S.at(1954, 354);
  bHold.position.copy(bp); bHold.rotation.y = Math.PI; beak.name = 'beak'; bHold.add(beak); g.add(bHold);
  const LBEAK: [number, number, number, number, number][] = [
    [1956, 360, 10, 22, 28], [1938, 376, 8, 18, 22], [1918, 396, 6, 12, 15], [1900, 410, 2, 4, 5],
  ];
  const lb = grid(LBEAK.length - 1, 24, (r, c) => {
    const [x, yc, rUp, rDn, rSide] = LBEAK[r], t = (c / 24) * TAU, ct = Math.cos(t), st = Math.sin(t);
    return [S.at(x, yc - st * (st > 0 ? rUp : rDn), ct * rSide).sub(bp), st > 0 ? 0.5 : 1];
  }).rotateY(Math.PI);
  add(lb, O, beak);
  add(tint(new THREE.SphereGeometry(14 * K, 14, 10).scale(0.9, 0.45, 1.3).translate(0, -14 * K, -18 * K), () => 0.72), R, beak); // tongue inside lower beak
  // huge bulging shocked cartoon eyes (eyelid rims, glossy sclera, panicked pupils, catchlights)
  both((side) => {
    const p = S.at(1974, 308, side * 34), n = new THREE.Vector3(side * 0.85, 0.12, 0.5).normalize();
    const rim = tint(new THREE.TorusGeometry(27 * K, 6.5 * K, 12, 28).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)).translate(p.x, p.y, p.z));
    return rim;
  }, O);
  both((side) => {
    const p = S.at(1974, 308, side * 38), catchP = p.clone().add(new THREE.Vector3(side * 24 * K, 10 * K, 14 * K));
    return [tint(new THREE.SphereGeometry(26 * K, 24, 18).translate(p.x, p.y, p.z)), tint(new THREE.SphereGeometry(3.2 * K, 10, 8).translate(catchP.x, catchP.y, catchP.z))];
  }, EW);
  both((side) => {
    const p = S.at(1966, 308, side * 38).add(new THREE.Vector3(side * 20 * K, 1 * K, 14 * K));
    return tint(new THREE.SphereGeometry(8.5 * K, 16, 12).translate(p.x, p.y, p.z));
  }, EP);
  // plump 4-lobe red comb on top of the head
  for (const [cx, cy, rx, ry, rz, tilt] of [[1958, 250, 11, 30, 16, 0.15], [1986, 224, 12, 36, 19, -0.15], [2016, 232, 11, 30, 17, -0.45], [2036, 254, 10, 24, 15, -0.75]] as const) {
    add(blob(cx, cy, 0, rx, ry, rz, tilt, 0), R);
  }
  // dangling pair of red wattle lobes under the chin
  both((side) => blob(1972 + (side > 0 ? 4 : -6), 414 + (side > 0 ? 4 : -4), side * 14, 13, 30, 16, 0, 0, 0.96), R);
  // folded plump wings hugging both sides of the body (with 3 scalloped feather tips)
  both((side) => [
    blob(2204, 356, side * 86, 22, 42, 62, -0.14, 0, 0.98),
    blob(2264, 332, side * 82, 14, 18, 48, -0.34, 0, 0.96),
    blob(2274, 358, side * 84, 14, 16, 44, -0.1, 0, 0.94),
    blob(2258, 382, side * 80, 13, 15, 38, 0.16, 0, 0.92),
  ], Y);
  // perky fanned tail feathers at the back
  for (const [tx, ty, ry, rz, tilt] of [[2346, 286, 46, 20, -0.55], [2368, 298, 40, 18, -0.9], [2376, 326, 30, 16, -1.2]] as const) {
    add(blob(tx, ty, 0, 14, ry, rz, tilt, 0, 0.96), Y);
  }
  // dangling splayed orange chicken feet out the back + tiny pale claws
  for (const [side, dy, dz] of [[1, 8, 14], [-1, -18, -10]] as const) {
    const leg = (pts: [number, number, number][], r: number) => {
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, s]) => S.at(x, y, s)));
      return [tint(new THREE.TubeGeometry(curve, 16, r * K, 10, false)), tint(new THREE.SphereGeometry(r * K, 10, 8).translate(...curve.getPoint(1).toArray()))];
    };
    const ankle: [number, number, number] = [2422 + dz, 424 + dy, side * 24];
    const tips: [number, number, number][] = [
      [ankle[0] + 58, ankle[1] - 18, ankle[2] + side * 22],
      [ankle[0] + 68, ankle[1] + 10, ankle[2] + side * 6],
      [ankle[0] + 54, ankle[1] + 34, ankle[2] - side * 14],
      [ankle[0] + 6, ankle[1] - 40, ankle[2] - side * 6],
    ];
    add(leg([[2356, 396 + dy * 0.4, side * 22], [2390, 412 + dy * 0.7, side * 23], ankle], 11), O);
    add(leg([ankle, [ankle[0] + 34, ankle[1] - 10, ankle[2] + side * 14], tips[0]], 7.5), O);
    add(leg([ankle, [ankle[0] + 42, ankle[1] + 6, ankle[2] + side * 4], tips[1]], 7.5), O);
    add(leg([ankle, [ankle[0] + 32, ankle[1] + 22, ankle[2] - side * 10], tips[2]], 7), O);
    add(leg([ankle, [ankle[0] - 2, ankle[1] - 24, ankle[2] - side * 4], tips[3]], 6.5), O);
    for (const t of tips) add(stud(S.at(...t), new THREE.Vector3(0, 0, -1), [[0, 5.5], [8, 3], [14, 0.5]], 10), pearl());
  }
  // wooden trigger guard, wooden pistol grip with inset side panels & slotted steel screws, and gunmetal trigger
  const guardAndGrip: [number, number][] = [[2128, 446], [2310, 446], [2316, 486], [2340, 542], [2356, 598], [2344, 632], [2294, 642], [2258, 630], [2252, 594], [2250, 544], [2236, 536], [2182, 542], [2148, 524], [2134, 486]];
  const hole: [number, number][] = [[2156, 464], [2234, 464], [2242, 494], [2234, 518], [2194, 524], [2162, 512], [2152, 488]];
  add(S.slab(rounded(guardAndGrip, 8), 22, [rounded(hole, 7)], 5), varnish());
  const gripPanel = S.slab(rounded([[2256, 474], [2304, 468], [2326, 526], [2344, 592], [2334, 622], [2296, 630], [2274, 616], [2272, 558], [2260, 510]], 6), 26, [], 3.5);
  { const uv = gripPanel.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - uv.getY(i) * 0.22) * 8, uv.getY(i) * 2.4); }
  add(gripPanel, wood());
  for (const [sx, sy, tilt] of [[2284, 496, 0.5], [2316, 594, -0.6]] as const) {
    both((side) => stud(S.at(sx, sy, side * 26), X.clone().multiplyScalar(side), [[0, 9.5], [2, 9], [3.6, 6.5], [4.5, 3], [5, 0]], 18), ST);
    both((side) => slot(S.at(sx, sy, side * 26), X.clone().multiplyScalar(side), new THREE.Vector3(0, 1, tilt), 15, 4), GM);
  }
  const trigger = new THREE.Group(); trigger.name = 'trigger'; const tp = S.at(2208, 466); trigger.position.copy(tp); g.add(trigger);
  add(S.slab(rounded([[2198, 464], [2222, 464], [2218, 494], [2204, 520], [2190, 522], [2190, 512], [2200, 494]], 4), 5.5, [], 2.5).translate(-tp.x, -tp.y, -tp.z), GM, trigger);
  return g;
}

/** Royal Flush: a solid gold throne of a gun. A plush red seat on a moulded bowl of water, the lid up against the cistern (it flaps on every shot), a flush lever that goes down with every yank, and a filigreed bracket down to a wooden pistol grip. */
function flush(): THREE.Group {
  const S = sheet(2212, 1072), g = new THREE.Group(), G = gold(), add = (geo: THREE.BufferGeometry | THREE.BufferGeometry[], m: THREE.Material = G, to: THREE.Object3D = g) => (Array.isArray(geo) ? geo : [geo]).forEach((x) => to.add(mesh(x, m)));
  const both = (f: (side: number) => THREE.BufferGeometry | THREE.BufferGeometry[], m: THREE.Material = G, to: THREE.Object3D = g) => { for (const side of [1, -1]) add(f(side), m, to); };
  const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), side3 = (side: number) => X.clone().multiplyScalar(side);
  // the bowl: [sheet y, middle x, half-length, half-width, shade] from the bottom up the outside, over the rim, then down the darkening inside
  const OUT: [number, number, number, number, number?][] = [[1153, 2110, 1, 1, 0.5], [1151, 2110, 50, 42, 0.55], [1142, 2108, 63, 53, 0.62], [1130, 2106, 76, 64, 0.72], [1115, 2106, 93, 77, 0.82], [1098, 2108, 108, 88, 0.92], [1082, 2110, 124, 98], [1066, 2112, 133, 104], [1050, 2113, 134.5, 105], [1034, 2113, 134.5, 105.5], [1029.5, 2113, 133, 104], [1027, 2113, 128, 99]];
  const IN: [number, number, number, number, number?][] = [[1028, 2114, 122, 93, 0.85], [1031, 2116, 116, 87, 0.7], [1035, 2118, 108, 80, 0.55], [1040, 2120, 96, 70, 0.42], [1044, 2121, 76, 55, 0.33], [1046.5, 2122, 40, 29, 0.28], [1047, 2122, 1, 1, 0.28]];
  const BOWL = [...OUT, ...IN];
  add(grid(BOWL.length - 1, 80, (r, c) => { const [y, x, a, b, sh = 1] = BOWL[r], [u, v] = oval(a, b, (c / 80) * TAU); return [S.at(x + u, y, v), sh]; }));
  /** How far out the bowl's outside is, sideways, at a sheet point on its side. */
  const surf = (x: number, y: number): number => { let i = 0; while (i < OUT.length - 2 && OUT[i + 1][0] > y) i++; const [y0, x0, a0, b0] = OUT[i], [y1, x1, a1, b1] = OUT[i + 1], k = (y - y0) / (y1 - y0), xc = x0 + (x1 - x0) * k, a = a0 + (a1 - a0) * k, b = b0 + (b1 - b0) * k; let lo = 0, hi = Math.PI; for (let j = 0; j < 30; j++) { const m = (lo + hi) / 2; if (oval(a, b, m)[0] > x - xc) lo = m; else hi = m; } return oval(a, b, lo)[1]; };
  const hoop = (y: number, x: number, a: number, b: number, r: number) => tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 64 }, (_, i) => { const [u, v] = oval(a, b, (i / 64) * TAU); return S.at(x + u, y, v); }), true), 72, r * K, 8, true));
  add([hoop(1049, 2113, 135.5, 106, 3.2), hoop(1080, 2110, 125.5, 99.5, 3.2), hoop(1150, 2110, 60, 50, 3.5)]); // the rim's two mouldings and the bead where bowl meets pedestal
  const raised = (lines: [number, number][][], s: (x: number, y: number) => number, r0: number, r1: number, to: THREE.Object3D = g) => both((side) => lines.flatMap((l) => strand(l.map(([x, y]) => S.at(x, y, side * s(x, y))), r0, r1)), G, to);
  /** A trefoil of filigree k times its size on the bowl, round (x, y): two volutes, a bud on top and a drop below. */
  const trefoil = (x: number, y: number, k = 1): [number, number][][] => { const vol: [number, number][] = [...curl(-9.5, -2, 1.2, 6.5, Math.PI / 2 + 2.6 * Math.PI, -2.6 * Math.PI), [-4, 7], [0, 11]], bud: [number, number][] = [...curl(0, -8.5, 1, 4.8, Math.PI / 2 - 2.5 * Math.PI, 2.5 * Math.PI), [0, -1], [0, 11]]; return [vol, vol.map(([px, py]) => [-px, py] as [number, number]), bud, [[0, 8], [0, 13], [-1, 17]]].map((l) => l.map(([px, py]) => [x + px * k, y + py * k] as [number, number])); };
  raised([...trefoil(2046, 1046), ...trefoil(2182, 1045)], (x, y) => surf(x, y) + 0.8, 2.9, 2.5); // gold filigree on the rim band
  both((side) => { const s = surf(2096, 1114); return stud(S.at(2096, 1114, side * (s - 1)), side3(side), [[0, 7], [2, 6.5], [3.5, 5], [4.5, 2.5], [4.8, 0]]); }); // a round boss low on each side of the bowl
  add(S.along([[2030, 26, 0.3], [1978, 26, 0.4], [1974, 27, 0.6], [1972, 30], [1972.5, 33.5], [1975, 36], [1981, 37], [1987, 35.5], [1990, 32.5], [1993, 32], [1996, 35], [2000, 38.5], [2014, 39], [2020, 37.5], [2026, 32]], 1072, 48)); // the collar the plunger's stick goes into
  // the seat: a plush ring, flat underneath and padded on top
  add(grid(24, 96, (r, c) => { const f = (r / 24) * TAU, t = (c / 96) * TAU, cf = Math.cos(f), sf = Math.sin(f), w = 0.5 + 0.5 * Math.sign(cf) * Math.abs(cf) ** 0.7, h = 0.5 + 0.5 * Math.sign(sf) * Math.abs(sf) ** (sf > 0 ? 0.9 : 0.3), [ui, vi] = oval(78, 54, t), [uo, vo] = oval(134, 104, t); return [S.at(2122 + ui + (2112 + uo - 2122 - ui) * w, 1027 - h * 22, vi + (vo - vi) * w), 1]; }, true, [16, 3]), plush());
  // the water, sitting low in the bowl
  { const pts = Array.from({ length: 80 }, (_, i) => { const [u, v] = oval(88, 64, (i / 80) * TAU); return new THREE.Vector2(v * K, u * K); }), wp = S.at(2120, 1042.5), wg = new THREE.ShapeGeometry(new THREE.Shape(pts), 1).rotateX(-Math.PI / 2).translate(wp.x, wp.y, wp.z), p = wg.getAttribute('position'), uv = wg.getAttribute('uv'); for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - wp.x) / (130 * K) + 0.5, (p.getZ(i) - wp.z) / (176 * K) + 0.5); add(wg, water()); }
  // the pedestal and its foot, a little narrower sideways than long
  add(S.upright(2110, [[1136, 0], [1136, 50], [1146, 60], [1156, 63], [1168, 62], [1180, 64], [1190, 69], [1197, 76], [1201, 80], [1202, 0]], 0, 48).scale(0.85, 1, 1));
  add(S.upright(2112, [[1199, 0], [1199, 76], [1201, 83], [1204, 88], [1209, 91], [1222, 92], [1232, 91], [1240, 88], [1245, 83], [1248, 70], [1248, 0]], 0, 56).scale(0.86, 1, 1));
  both((side) => { const n = new THREE.Vector3(side * Math.cos(0.6), 0, -Math.sin(0.6)), p = S.at(2150, 1186, side * 44); return stud(p, n, [[-2, 0], [-2, 13], [1, 13.5], [2.2, 12], [2.2, 10.5], [5, 10], [7.5, 8], [9, 5], [9.6, 0]]); }); // the bolt caps that hold it down
  // the deck behind the seat that the cistern stands on, and the cistern's neck
  const plinth = (rows: [number, number, number, number, number?][]) => grid(rows.length - 1, 64, (r, c) => { const [y, x, a, b, sh = 1] = rows[r], [u, v] = oval(a, b, (c / 64) * TAU, 0); return [S.at(x + u, y, v), sh]; });
  add(plinth([[1054, 2272, 1, 1, 0.7], [1054, 2272, 58, 60, 0.7], [1050, 2272, 67, 69], [1038, 2272, 70, 72], [1029, 2272, 68, 70], [1025.5, 2272, 62, 64], [1024.5, 2272, 1, 1]]));
  add(plinth([[1048, 2342, 1, 1], [1048, 2342, 50, 68], [1043, 2342, 44, 62], [1030, 2342, 39, 57], [1012, 2342, 40, 58], [1003, 2342, 46, 64], [1000, 2342, 1, 1]]));
  // the cistern: body, a plinth round its foot, and a stepped cover
  add(S.slab(rounded([[2300, 846], [2434, 846], [2426, 960], [2418, 994], [2406, 1004], [2314, 1004], [2304, 994]], 10), 110, [], 9));
  add(S.slab(rounded([[2306, 989], [2424, 989], [2418, 1009], [2312, 1009]], 5), 114, [], 4));
  add(S.slab(rounded([[2294, 798], [2446, 798], [2446, 849], [2294, 849]], 7), 120, [], 7));
  add(S.slab(rounded([[2306, 784], [2434, 784], [2440, 800], [2300, 800]], 6), 111, [], 5));
  // on the cistern's back, the side you see in your hand: a moulded panel with a crest of filigree in it
  { const back = (y: number) => 2434 - (y - 846) * (8 / 114) + 9, onBack = (l: [number, number][], lift: number) => l.map(([s, y]) => S.at(back(y) + lift, y, s));
    add(strand(onBack([...rounded([[-86, 866], [86, 866], [86, 954], [-86, 954]], 14, 6), [-86, 866 + 14]], 1.2), 3, 3, 10));
    const crest = trefoil(0, 900, 2.3), tendril: [number, number][] = [[12, 918], [26, 923], [42, 920], [52, 911], ...curl(50, 902, 8.5, 1.8, Math.PI / 2 - 0.3, -2.6 * Math.PI)];
    add([...crest, tendril, tendril.map(([s, y]) => [-s, y] as [number, number])].flatMap((l) => strand(onBack(l, 1.6), 3.4, 2.6))); }
  // the hinges: a rod with ball ends through knuckles on posts from the deck, with straps over the seat's back
  const HX = 2250, HY = 1004, KN = (a: number, b: number): [number, number][] => [[a, 0], [a, 6.5], [a + 1.2, 8], [b - 1.2, 8], [b, 6.5], [b, 0]];
  add(S.across(HX, HY, [[-62, 0], [-62, 3.6], [62, 3.6], [62, 0]], 16));
  both((side) => [S.across(HX, HY, KN(24, 33).map(([s, r]) => [s * side, r])), S.across(HX, HY, KN(47, 56).map(([s, r]) => [s * side, r])), S.across(HX, HY, [[56, 0], [56, 4.5], [58.5, 6.5], [62, 6.8], [65, 5.5], [66.5, 0]].map(([s, r]) => [s * side, r]) as [number, number][]),
    S.slab(rounded([[2238, 1004], [2262, 1004], [2268, 1028], [2232, 1028]], 4), 16, [], 3).translate(side * 40 * K, 0, 0), S.slab(rounded([[2200, 1004], [2238, 999], [2252, 1003], [2238, 1009], [2200, 1010]], 4), 7, [], 2.5).translate(side * 40 * K, 0, 0),
    stud(S.at(2216, 1004, side * 40), new THREE.Vector3(0, 1, 0), [[0, 4.5], [1.5, 4], [2.6, 2.5], [3, 0]])]);
  // the lid: hinged at the back of the seat, standing up against the cistern. Its pivot sits in a holder turned round, so a shot flaps it forward and back
  const holder = new THREE.Group(), lid = new THREE.Group(), LEAN = 0.1, LM = new THREE.Matrix4().makeRotationY(Math.PI).multiply(new THREE.Matrix4().makeRotationX(-LEAN)); holder.position.copy(S.at(HX, HY)); holder.rotation.y = Math.PI; lid.name = 'lid'; holder.add(lid); g.add(holder);
  const L = (u: number, h: number, d: number) => new THREE.Vector3(u * K, h * K, d * K), LA = 118, LB = 98, LH = 124, onLid = (geo: THREE.BufferGeometry | THREE.BufferGeometry[]) => add((Array.isArray(geo) ? geo : [geo]).map((x) => x.applyMatrix4(LM)), G, lid);
  const lidRound = (a: number, b: number, n = 96) => Array.from({ length: n }, (_, i) => { const [al, s] = oval(a, b, (i / n) * TAU); return [s, LH - al] as [number, number]; });
  onLid(tint(new THREE.ExtrudeGeometry(new THREE.Shape(lidRound(LA, LB).map(([u, h]) => new THREE.Vector2(u * K, h * K))), { depth: 6 * K, bevelEnabled: true, bevelThickness: 3 * K, bevelSize: 3 * K, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -11 * K), () => 0.95)); // the lid itself
  for (const [inset, r, d] of [[6, 3, -1.6], [19, 2.1, -1.8]] as const) onLid(tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lidRound(LA - inset, LB - inset, 64).map(([u, h]) => L(u, h, d)), true), 72, r * K, 8, true))); // its raised rim and inner moulding
  for (const s of [1, -1]) {
    onLid(stud(L(s * 46, 196, -2), Z, [[0, 10], [2, 10], [3.5, 9], [5.5, 7], [7, 4], [7.5, 0]])); // bumpers
    const sc: [number, number][] = [...curl(4, 40, 1.6, 10, Math.PI - 3.4 * Math.PI, 3.4 * Math.PI), ...curl(-4, 10, 10, 1.8, 0, -3.2 * Math.PI)].map(([u, h]) => [s * (52 + u * 1.15), 36 + h * 1.15]), leaf: [number, number][] = [[0, 26], [5, 30], [9, 31], ...curl(10, 27, 3.5, 1, Math.PI / 2, -1.5 * Math.PI)].map(([u, h]) => [s * (52 + u * 1.15), 36 + h * 1.15]);
    onLid([...strand(sc.map(([u, h]) => L(u, h, -1)), 2.6, 2), ...strand(leaf.map(([u, h]) => L(u, h, -1)), 2, 1.4)]); // engraved scrolls
    onLid(tint(new THREE.ExtrudeGeometry(new THREE.Shape(rounded([[-8, 0], [8, 0], [8, 32], [0, 42], [-8, 32]], 5).map(([u, h]) => new THREE.Vector2((s * 40 + u) * K, h * K))), { depth: 2.5 * K, bevelEnabled: true, bevelThickness: 1 * K, bevelSize: 1 * K, bevelSegments: 2 }).translate(0, 0, -2 * K))); // hinge straps up the lid
    onLid(stud(L(s * 40, 28, 1.5), Z, [[0, 4], [1.4, 3.6], [2.4, 2.2], [2.8, 0]])); // and their rivets
    onLid(tint(new THREE.LatheGeometry(KN(34, 46).map(([u, r]) => new THREE.Vector2(r * K, u * s * K)), 32).rotateZ(-Math.PI / 2))); // the lid's own knuckles
  }
  // the flush lever on the cistern's side: a round plate, and a handle that a yank pulls down (another turned-round holder)
  add(S.across(2370, 880, [[109, 0], [109, 24], [111, 25.5], [113.5, 25], [115, 22], [115.5, 16], [116, 0]]));
  const lh = new THREE.Group(), lever = new THREE.Group(); lever.name = 'lever'; lh.position.copy(S.at(2370, 880, 116)); lh.rotation.y = Math.PI; lh.add(lever); g.add(lh);
  add([tint(new THREE.LatheGeometry([[0, 13.5], [4, 13.5], [8, 12], [11.5, 9], [13.5, 5], [14.2, 0]].map(([s, r]) => new THREE.Vector2(r * K, s * K)), 32).rotateZ(-Math.PI / 2)), tint(new THREE.LatheGeometry([[0, 0], [0.5, 6.5], [14, 6.5], [32, 8.4], [52, 10.4], [68, 12.6], [77, 12.8], [83, 10.5], [86.5, 6], [87.5, 0]].map(([dx, r]) => new THREE.Vector2(r * K, -dx * K)), 28).rotateX(Math.PI / 2).translate(11 * K, 0, 0))].map((x) => x.rotateY(Math.PI)), G, lever);
  // the bracket down from the bowl to the grip, its scrollwork, the grip frame and its wooden panels
  add(S.slab(rounded([[2214, 1040], [2370, 1036], [2362, 1058], [2348, 1085], [2345, 1108], [2357, 1127], [2377, 1172], [2392, 1222], [2400, 1258], [2397, 1279], [2374, 1292], [2322, 1301], [2303, 1296], [2293, 1270], [2287, 1232], [2281, 1200], [2276, 1175], [2272, 1150], [2262, 1138], [2215, 1136], [2200, 1124], [2200, 1080]], 7), 24, [], 6));
  raised([
    [...curl(2298, 1105, 2.5, 19, 3.6 * Math.PI, -3.6 * Math.PI), [2324, 1090], [2330, 1074], [2334, 1063], ...curl(2342, 1058, 7.5, 1.6, Math.PI * 0.95, 2.6 * Math.PI)],
    [...curl(2261, 1114, 1.8, 11, 3.2 * Math.PI, -3.2 * Math.PI), [2277, 1098], [2283, 1082], [2291, 1065], [2299, 1053], ...curl(2306, 1050, 6, 1.4, Math.PI * 0.9, 2.4 * Math.PI)],
    [[2304, 1084], [2302, 1068], [2309, 1055], [2318, 1047], ...curl(2323, 1049, 5, 1.3, Math.PI * 1.1, 2.4 * Math.PI)],
    [...curl(2276, 1088, 1.4, 8, 0.5 * Math.PI - 1.4 * Math.PI, 3.1 * Math.PI), [2290, 1097], [2296, 1084]],
    [[2268, 1128], [2284, 1131], [2300, 1130], [2316, 1124], [2326, 1112]],
  ], () => 25, 5, 2.6);
  const PANEL: [number, number][] = [[2301, 1132], [2340, 1125], [2352, 1136], [2370, 1180], [2384, 1234], [2386, 1262], [2376, 1275], [2336, 1279], [2325, 1266], [2314, 1222], [2302, 1172], [2296, 1146]];
  { const wp = S.slab(rounded(PANEL, 8), 27.5, [], 3), uv = wp.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - uv.getY(i) * 0.24) * 9, uv.getY(i) * 2.5); add(wp, varnish()); }
  both((side) => [[2323, 1153], [2361, 1246]].map(([x, y]) => stud(S.at(x, y, side * 27), side3(side), [[0, 7], [1.5, 6.6], [3, 5.2], [4, 3], [4.4, 0]])));
  both((side) => [[2323, 1153], [2361, 1246]].map(([x, y], i) => slot(S.at(x, y, side * 27), side3(side), new THREE.Vector3(0, 1, i ? 0.6 : -0.4), 12, 3.8)), gunmetal());
  add(S.slab(rounded([[2212, 1134], [2204, 1150], [2198, 1172], [2203, 1193], [2220, 1204], [2252, 1206], [2282, 1200], [2291, 1184], [2287, 1160], [2277, 1138]], 6), 8, [rounded([[2214, 1142], [2271, 1142], [2279, 1160], [2277, 1178], [2262, 1184], [2228, 1184], [2212, 1175], [2208, 1158]], 7)], 3)); // trigger guard
  const trigger = new THREE.Group(); trigger.name = 'trigger'; const tp = S.at(2255, 1140); trigger.position.copy(tp); g.add(trigger);
  add(S.slab(rounded([[2245, 1137], [2266, 1137], [2265, 1150], [2258, 1163], [2247, 1175], [2236, 1183], [2234, 1176], [2240, 1163], [2244, 1150]], 3), 5, [], 2.5).translate(-tp.x, -tp.y, -tp.z), G, trigger);
  return g;
}

/** Joins a group's own meshes that share a material into one, so a gun of forty parts draws in a handful. Child groups (moving parts) are merged on their own. */
function merge(g: THREE.Object3D): void {
  const by = new Map<THREE.Material, THREE.Mesh[]>();
  for (const o of [...g.children]) { if ((o as THREE.Mesh).isMesh) { const m = o as THREE.Mesh, k = m.material as THREE.Material; by.set(k, [...(by.get(k) ?? []), m]); } else merge(o); }
  for (const [mat, list] of by) { if (list.length < 2) continue; list.forEach((m) => g.remove(m)); const geos = list.map((m) => m.geometry), mixed = geos.some((x) => !x.index); g.add(mesh(mergeGeometries(mixed ? geos.map((x) => (x.index ? x.toNonIndexed() : x)) : geos), mat)); list.forEach((m) => m.geometry.dispose()); } // cut parts come unindexed
}
/** Every gun is now built in code from real materials. */
const BUILT: Record<GunId, () => THREE.Group> = { red, moo, cluck, trombone, sweet, flush };
/** A gun body ready to use: built from real parts and merged per material. */
export async function gunModel(id: GunId, _file?: string): Promise<THREE.Object3D> {
  const g = BUILT[id](); merge(g); return g;
}
