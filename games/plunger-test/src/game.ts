import * as THREE from 'three';
import { Animal, type Events, type Kind } from './animals';
import { EYE, Puffs, blocked, buildWorld, groundY, setPanic } from './world';
import { fanfare, heard, ladder, music, play, unlock, vary } from './sound';

const $ = (id: string) => document.getElementById(id)!;
const canvas = $('c') as HTMLCanvasElement, cross = $('cross'), tip = $('tip');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.1, 700); camera.rotation.order = 'YXZ'; camera.position.copy(EYE); scene.add(camera);
buildWorld(scene); const puffs = new Puffs(scene);
const FOV = 52, ZOOM = 20, clamp = THREE.MathUtils.clamp, rad = THREE.MathUtils.degToRad;
const touch = matchMedia('(pointer: coarse)').matches;

/** Everything worth tuning. */
const T = { start: 60, penalty: 5, shotSpeed: 135, forgive: touch ? 0.45 : 0.2, forgivePerM: touch ? 0.011 : 0.006, letGo: 2.2 };
const PAY: Partial<Record<Kind, number>> = { chicken: 10, pig: 15, cow: 20, giraffe: 40 };
const CROWD: Record<Kind, (level: number) => number> = {
  chicken: () => 4, cow: () => 4, pig: (l) => (l >= 2 ? 3 : 2), giraffe: () => 3,
  skunk: (l) => Math.min(5, 1 + l), goat: (l) => (l >= 5 ? 3 : l >= 3 ? 2 : l >= 2 ? 1 : 0), bull: (l) => (l >= 6 ? 2 : l >= 4 ? 1 : 0),
};
const KINDS = Object.keys(CROWD) as Kind[];

// ---------------------------------------------------------------- gun, plunger, rope
const lam = (color: number) => new THREE.MeshLambertMaterial({ color }), RED = 0xd63527, GOLD = 0xe0a52e, WOOD = 0x9c6a3c, STEEL = 0x8a93a0;
const gun = new THREE.Group(), part = (g: THREE.BufferGeometry, c: number) => { const m = new THREE.Mesh(g, lam(c)); gun.add(m); return m; };
const tube = (r1: number, r2: number, len: number, z: number, c: number) => part(new THREE.CylinderGeometry(r2, r1, len, 26).rotateX(-Math.PI / 2).translate(0, 0, z), c);
tube(0.15, 0.15, 0.44, 0.05, RED); part(new THREE.SphereGeometry(0.15, 24, 14).scale(1, 1, 0.8).translate(0, 0, 0.27), RED);
tube(0.168, 0.168, 0.1, -0.2, GOLD); tube(0.16, 0.16, 0.05, 0.16, GOLD); tube(0.09, 0.09, 0.1, 0.4, STEEL); tube(0.06, 0.06, 0.12, 0.47, WOOD);
for (let i = 0; i < 6; i++) part(new THREE.SphereGeometry(0.018, 8, 6).translate(Math.cos(i * 1.047) * 0.168, Math.sin(i * 1.047) * 0.168, -0.2), 0xffd873);
part(new THREE.BoxGeometry(0.05, 0.06, 0.12).translate(0, 0.18, 0.02), STEEL); part(new THREE.CylinderGeometry(0.055, 0.065, 0.36, 12).rotateX(-0.25).translate(0, -0.29, 0.2), WOOD);
part(new THREE.TorusGeometry(0.07, 0.014, 8, 18).rotateY(Math.PI / 2).translate(0, -0.2, 0.05), RED);
camera.add(gun); const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, -0.5); gun.add(muzzle);

/** Cup opens towards -Z, the way it flies. */
function makePlunger() {
  const prof = [[0.035, 0.24], [0.07, 0.23], [0.1, 0.2], [0.135, 0.15], [0.155, 0.09], [0.16, 0.04], [0.2, 0.012], [0.205, -0.01], [0.17, 0], [0.13, 0.08], [0.06, 0.16]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.Group(), cup = new THREE.Mesh(new THREE.LatheGeometry(prof, 28).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xe04436, side: THREE.DoubleSide }));
  g.add(cup, new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 10).rotateX(Math.PI / 2).translate(0, 0, 0.5), lam(0xc98f52))); return g;
}
const loaded = makePlunger(); loaded.position.z = -0.72; gun.add(loaded);
const shot = makePlunger(); shot.visible = false; scene.add(shot);
const SEG = 28, ropePos = new Float32Array((SEG + 1) * 6), ropeGeo = new THREE.BufferGeometry(); ropeGeo.setAttribute('position', new THREE.BufferAttribute(ropePos, 3));
{ const ix: number[] = []; for (let i = 0; i < SEG; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } ropeGeo.setIndex(ix); }
const rope = new THREE.Mesh(ropeGeo, new THREE.MeshBasicMaterial({ color: 0xd8b07a, side: THREE.DoubleSide, fog: false })); rope.frustumCulled = false; rope.visible = false; scene.add(rope);

// ---------------------------------------------------------------- state
type Mode = 'aim' | 'shot' | 'home' | 'hooked' | 'reel';
type Item = { kind: Kind; need: number; got: number; inc: number }; // inc = caught, still in the air
const GRIP: Record<Kind, number> = { chicken: 1.5, cow: 2.6, giraffe: 2.4, pig: 2.2, skunk: 1.7, goat: 2.2, bull: 3 };
const HEAD: Record<Kind, number> = { chicken: 0.4, cow: 0.75, giraffe: 0.7, pig: 0.7, skunk: 0.5, goat: 0.6, bull: 0.8 };
const BODY: Record<Kind, number> = { chicken: 0.55, cow: 1.35, giraffe: 1.1, pig: 1, skunk: 0.75, goat: 0.95, bull: 1.5 };
let frames = 0, mode: Mode = 'aim', modeT = 0, time = 0, freeze = 0, shake = 0, recoil = 0, slack = 0, tugKick = 0, flown = 0, missed = false;
let hitPart: 'body' | 'head' = 'body', hooked: Animal | null = null, shots = 0;
let phase: 'ready' | 'run' | 'over' = 'ready', clock = T.start, level = 1, cash = 0, done = 0, best = 0, streak = 0, caughtN = 0, wrongN = 0, overT = 0, lastSec = 99, beat = 0, stink = 0;
let order: Item[] = [];
const field: Animal[] = [], out: Animal[] = [], spawns: { kind: Kind; t: number }[] = []; Animal.herd = field;
const v3 = () => new THREE.Vector3();
const from = v3(), dir = v3(), flyDir = new THREE.Vector3(0, 0, -1), tmp = v3(), tmp2 = v3(), tmp3 = v3(), ropeEnd = v3(), from2 = v3(), side = v3();
const setMode = (m: Mode) => { mode = m; modeT = 0; }, pick = <A>(a: A[]) => a[Math.floor(Math.random() * a.length)];

// ---------------------------------------------------------------- orders, clock, penalties
function newOrder() {
  const n = level, plan: [Kind, number][] = n === 1 ? [['cow', 1], ['chicken', 1]] : n === 2 ? [['pig', 2], ['cow', 1]] : n === 3 ? [['giraffe', 1], ['chicken', 2]] : [];
  if (!plan.length) {
    const total = Math.min(6, 2 + Math.floor(n / 2)), c = new Map<Kind, number>();
    const kinds = (['chicken', 'cow', 'pig', 'giraffe'] as Kind[]).sort(() => Math.random() - 0.5).slice(0, Math.random() < 0.5 && total < 5 ? 2 : 3);
    for (let i = 0; i < total; i++) { const k = i < kinds.length ? kinds[i] : pick(kinds.filter((q) => (c.get(q) ?? 0) < (q === 'giraffe' ? 2 : 3))); c.set(k, (c.get(k) ?? 0) + 1); }
    plan.push(...c);
  }
  order = plan.map(([kind, need]) => ({ kind, need, got: 0, inc: 0 })); Animal.zest = Math.min(1.7, 0.85 + n * 0.09); fillField(false); board(true);
}
const wanted = (k: Kind) => order.find((o) => o.kind === k && o.got + o.inc < o.need);
function right(a: Animal) {
  const o = order.find((q) => q.kind === a.kind && q.inc > 0); if (!o) return;
  o.inc--; o.got++; a.scored = true; caughtN++; cash += Math.round((PAY[a.kind] ?? 10) * (1 + Math.min(streak, 5) * 0.1)); ladder(streak); streak++; board();
  if (!order.every((q) => q.got >= q.need)) return;
  const total = order.reduce((s, q) => s + q.need, 0), bonus = Math.max(4, Math.round(2 + total * 2.3 - Math.min(5, level * 0.4)));
  clock = Math.min(90, clock + bonus); done++; cash += 25 * level; floatText(`+${bonus}s`, 'good'); fanfare();
  for (const p of out) if (p.scored) { p.scored = false; if (p.state === 'pen') { p.leaving = true; puffs.burst(tmp3.copy(p.root.position), 6, 0xffd23e, 0.25, 6, 9); } } // the rest leave once they are back on their feet
  level++; newOrder();
}
function punish(a: Animal) {
  if (phase !== 'run') return; wrongN++; streak = 0; clock = Math.max(0, clock - T.penalty); floatText(`-${T.penalty}s`, 'bad'); play('wrong');
  $('time').animate([{ transform: 'translateX(-9px)' }, { transform: 'translateX(9px)' }, { transform: 'none' }], { duration: 90, iterations: 4 });
  if (a.kind === 'skunk') { stink = 1; play('spray'); }
}
/** Goats butt one catch out of the pen; bulls clear the lot. */
function rampage(a: Animal) {
  const mine = out.filter((p) => p.scored && !p.leaving && ['pen', 'down', 'plant', 'rise'].includes(p.state)), bull = a.kind === 'bull';
  play(bull ? 'smash' : 'thud'); play(a.kind); shake = bull ? 1 : 0.6;
  for (const p of bull ? mine : mine.slice(0, 1)) { const o = order.find((q) => q.kind === p.kind && q.got > 0); if (o) o.got--; puffs.burst(tmp3.copy(p.root.position), 8, 0xd9b98a, 0.3, 6, 8); p.fling(); play(p.kind + 'Panic', 1, 0.7); }
  board();
}

const BIG: Record<Kind, number> = { chicken: 0.35, skunk: 0.4, pig: 0.7, goat: 0.75, cow: 0.9, giraffe: 1, bull: 1 };
const onAnimal: Events = (e, a) => {
  const at = tmp.copy(a.root.position), big = BIG[a.kind];
  if (e === 'launch') {
    vary('twang'); vary(a.kind + 'Panic'); vary('whistle', 1.2, 0.6); freeze = 0.04; shake = 0.5; recoil = 1.6; puffs.burst(at.setY(groundY(a.pos.x, a.pos.z) + 0.4), 12, 0xd9c08c, 0.8, 7);
    const i = field.indexOf(a); if (i >= 0) field.splice(i, 1); out.push(a); spawns.push({ kind: a.kind, t: 0.9 });
    const way = Math.random() < 0.5 ? -1 : 1; for (const o of field) if (o.pos.distanceTo(a.pos) < (o.kind === a.kind ? 45 : 14)) o.bolt(a.kind === 'cow' && o.kind === 'cow' ? way : undefined); // one cow goes, the herd goes
  } else if (e === 'splat') { play('splat'); play('squeak'); shake = 0.9; freeze = 0.06; punish(a); }
  else if (e === 'land' || e === 'plant') {
    play('thud', 1.5 - big * 0.6, 0.6 + big * 0.4); if (!a.flung) { shake = Math.max(shake, big * 0.6); freeze = 0.03; }
    puffs.burst(at.setY(groundY(a.pos.x, a.pos.z) + 0.3), 8 + big * 8, e === 'plant' ? 0x8f643a : 0xd9b98a, 0.16 + big * 0.12, 6 + big * 5, 14); if (a.kind === 'chicken') puffs.burst(at, 12, 0xffffff, 0.13, 4, 1);
    if (a.flung) return;
    for (const o of out) if (o !== a) o.startle(0.6 + big);
    if (!a.wrong) right(a); else if (a.kind === 'goat' || a.kind === 'bull') { punish(a); rampage(a); }
  } else if (e === 'drop') play('thud', 1.5, 0.3);
  else if (e === 'unplant') { play('pop', 0.8); puffs.burst(at.setY(0.3), 8, 0x8f643a, 0.2, 7, 14); }
  else if (e === 'penned') { if (!a.scored) { a.leaving = true; puffs.burst(at, 5, 0xffffff, 0.3, 3, 0); } }
  else if (e === 'back') { const i = out.indexOf(a); if (i >= 0) out.splice(i, 1); field.push(a); }
  else if (e === 'dive' || e === 'surface') { play('dig', 1, 0.35); puffs.burst(at.setY(groundY(a.pos.x, a.pos.z) + 0.3), 9, 0x6f4a2c, 0.3, 5, 12); }
};

function spawn(kind: Kind, fromSide: boolean) { const a = new Animal(kind, scene, onAnimal); a.placeInField(fromSide); field.push(a); }
function fillField(now: boolean) {
  for (const k of KINDS) { let n = field.filter((a) => a.kind === k).length + spawns.filter((s) => s.kind === k).length; while (n++ < CROWD[k](level)) if (now) spawn(k, false); else spawns.push({ kind: k, t: 0.2 + Math.random() }); }
}
function restart() {
  if (hooked) scene.attach(shot); hooked = null; for (const a of [...field, ...out]) a.remove(); field.length = out.length = spawns.length = 0; shot.visible = rope.visible = false; loaded.visible = true; setMode('aim');
  clock = T.start; level = 1; cash = done = streak = caughtN = wrongN = stink = shots = 0; lastSec = 99; phase = 'ready'; fillField(true); newOrder(); $('over').classList.remove('show');
}
function finish() {
  phase = 'over'; overT = 0; best = Math.max(best, cash); if (hooked) { const a = hooked, loose = mode !== 'reel'; release(); if (loose) a.free(); }
  holding = false; play('gong'); say('');
  $('over').innerHTML = `<div><h1>TIME!</h1><p><b>${done}</b> orders &nbsp; <b>${caughtN}</b> right &nbsp; <b>${wrongN}</b> wrong</p><h2>$${cash}</h2><p>Best $${best}</p><button>Play again</button></div>`; $('over').classList.add('show');
}
$('over').addEventListener('click', () => { if (overT > 0.6) restart(); });
addEventListener('keydown', (e) => { if (e.code === 'Space' && phase === 'over' && overT > 0.6) restart(); });

// ---------------------------------------------------------------- HUD
const FACE = {} as Record<Kind, string>;
/** Little portraits for the board, taken from the models themselves. */
function portraits() {
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(28, 1, 0.1, 50), l = new THREE.DirectionalLight(0xfff0d0, 2.4); l.position.set(3, 5, 6); s.add(l, new THREE.HemisphereLight(0xffffff, 0xb0a080, 2.4));
  renderer.setPixelRatio(1); renderer.setSize(144, 144, false); renderer.setClearColor(0, 0); const pic = document.createElement('canvas'); pic.width = pic.height = 144;
  for (const k of KINDS) {
    const a = new Animal(k, s, () => {}); a.state = 'pen'; for (let i = 0; i < 50; i++) { a.yaw = 0.45; a.pos.set(0, 0, 0); a.update(0.016, 1); }
    const h = a.head.getWorldPosition(v3()), d = { chicken: 2.6, skunk: 3.4, pig: 4.2, goat: 4.2, cow: 5, giraffe: 5.6, bull: 6.4 }[k]; h.y += k === 'giraffe' ? -0.1 : 0.15;
    c.position.set(h.x + d * 0.12, h.y + d * 0.08, h.z + d); c.lookAt(h); renderer.render(s, c); const g = pic.getContext('2d')!; g.clearRect(0, 0, 144, 144); g.drawImage(canvas, 0, 0); FACE[k] = pic.toDataURL(); a.remove();
  }
}
function board(fresh = false) {
  $('order').innerHTML = order.map((o) => `<div class="${o.got >= o.need ? 'ok' : ''}"><img src="${FACE[o.kind]}" alt="${o.kind}"><span>${o.got >= o.need ? '✓' : o.got + '/' + o.need}</span></div>`).join(''); $('cash').textContent = `$${cash}`;
  if (fresh) $('board').animate([{ transform: 'translateX(-50%) rotate(-3deg) scale(.7)' }, { transform: 'translateX(-50%) rotate(2deg) scale(1.08)' }, { transform: 'translateX(-50%)' }], { duration: 320 });
}
function floatText(t: string, cls: string) { const d = document.createElement('div'); d.className = `float ${cls}`; d.textContent = t; $('hud').append(d); setTimeout(() => d.remove(), 1000); }
const say = (text: string, yank = false) => { if (text && tip.textContent !== text) tip.textContent = text; const c = text ? (yank ? 'show yank' : 'show') : ''; if (tip.className !== c) tip.className = c; };

// ---------------------------------------------------------------- aiming: hold to zoom, let go to fire
const ptr = { x: 0, y: 0 };
let yaw = 0, pitch = -0.1, fov = FOV, holding = false, holdT = 0, dragged = 0, aimYaw = 0, aimPitch = -0.1, lastX = 0, lastY = 0;
const offYaw = (nx: number, f: number) => Math.atan(nx * Math.tan(rad(f) / 2) * camera.aspect), offPitch = (ny: number, f: number) => Math.atan(ny * Math.tan(rad(f) / 2));
const toNdc = (e: PointerEvent) => [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2] as const;
canvas.addEventListener('pointerdown', (e) => {
  unlock(); canvas.setPointerCapture(e.pointerId); lastX = e.clientX; lastY = e.clientY; if (phase === 'over') return;
  if (mode === 'hooked') { pull(); return; }
  if (e.pointerType === 'mouse') [ptr.x, ptr.y] = toNdc(e);
  holding = true; holdT = 0; dragged = 0; syncAim();
});
canvas.addEventListener('pointermove', (e) => {
  const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY; const perPx = rad(fov) / innerHeight;
  if (e.pointerType === 'mouse') { [ptr.x, ptr.y] = toNdc(e); if (holding) { aimYaw -= dx * perPx * 1.5; aimPitch -= dy * perPx * 1.5; } }
  else if (holding) { dragged += Math.hypot(dx, dy); aimYaw -= dx * perPx * 1.7; aimPitch -= dy * perPx * 1.7; }
  aimYaw = clamp(aimYaw, -0.95, 0.95); aimPitch = clamp(aimPitch, -0.36, 0.2);
});
canvas.addEventListener('pointerup', (e) => {
  if (!holding) return; holding = false; if (mode !== 'aim') return;
  if (e.pointerType !== 'mouse' && dragged < 10) { const [x, y] = toNdc(e); fire(x, y); } else fire(ptr.x, ptr.y);
});
canvas.addEventListener('pointercancel', () => { holding = false; }); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
function syncAim() { if (!touch) { aimYaw = yaw - offYaw(ptr.x, fov); aimPitch = pitch + offPitch(ptr.y, fov); } }

const ray = new THREE.Raycaster(), splatting = () => out.some((a) => a.state === 'splat');
/** Who the crosshair rests on right now: only used to make animals nervous and to thicken the ring. */
function watched(): Animal | null {
  ray.setFromCamera(new THREE.Vector2(ptr.x, ptr.y), camera);
  for (const a of field) if (a.state === 'graze') for (const s of a.spheres()) if (ray.ray.distanceToPoint(s.c) < s.r * 1.15) return a;
  return null;
}
function fire(nx: number, ny: number) {
  if (mode !== 'aim' || splatting() || phase === 'over' || clock <= 0) return; if (phase === 'ready') phase = 'run'; shots++;
  ray.setFromCamera(new THREE.Vector2(nx, ny), camera); dir.copy(ray.ray.direction); muzzle.getWorldPosition(from).sub(EYE); flown = 0;
  shot.position.copy(from).add(EYE); shot.visible = true; loaded.visible = false; rope.visible = true; slack = 1; recoil = 1; shake = Math.max(shake, 0.15); play('thoomp'); setMode('shot'); say('');
}
/** Flies straight where you aimed and grabs whatever it meets first. Trees count. */
function flyShot(dt: number) {
  const a0 = flown; flown += T.shotSpeed * dt; let hit: { a: Animal; part: 'body' | 'head'; s: number; p: THREE.Vector3 } | null = null;
  for (const a of field) if (a.state === 'graze') for (const s of a.spheres()) {
    const along = tmp.copy(s.c).sub(EYE).dot(dir), q = clamp(along, a0, flown); if (Math.abs(q - along) > s.r) continue;
    const p = tmp2.copy(dir).multiplyScalar(q).add(EYE); if (p.distanceTo(s.c) < s.r + T.forgive + along * T.forgivePerM && (!hit || along < hit.s)) hit = { a, part: s.part, s: along, p: p.clone().sub(s.c).clampLength(0, s.r * 0.85).add(s.c) };
  }
  const pos = tmp.copy(dir).multiplyScalar(flown).add(EYE), stop = flown > 175 || pos.y < groundY(pos.x, pos.z) || blocked(pos) || blocked(tmp3.copy(dir).multiplyScalar((a0 + flown) / 2).add(EYE));
  shot.position.copy(pos).addScaledVector(from, Math.max(0, 1 - flown / 30)); flyDir.copy(dir); shot.quaternion.setFromUnitVectors(tmp3.set(0, 0, -1), dir); shot.scale.setScalar(0.7 + Math.min(1, flown / 60) * 1.3); ropeEnd.copy(shot.position);
  if (hit) { shot.position.copy(hit.p); hitPart = hit.part; shot.scale.setScalar(GRIP[hit.a.kind]); stick(hit.a); }
  else if (stop) { play('miss'); streak = 0; puffs.burst(shot.position, 6, 0x9bc85c, 0.3, 3); for (const o of field) if (o.pos.distanceTo(shot.position) < 10) o.bolt(); goHome(true); }
}
function goHome(miss: boolean) { missed = miss; from.copy(shot.position); setMode('home'); }
function stick(a: Animal) {
  hooked = a; a.hook(hitPart); a.wrong = false; shot.updateMatrixWorld(); (hitPart === 'head' ? a.head : a.body).attach(shot); shot.position.clampLength(0, (hitPart === 'head' ? HEAD : BODY)[a.kind]);
  play('stick'); play(a.kind, 1.25, 0.9); freeze = 0.05; shake = 0.3; puffs.burst(shot.getWorldPosition(tmp), 5, 0xffffff, 0.25, 3, 0); setMode('hooked');
}
function pull() {
  if (!hooked || hooked.state !== 'hooked') return; const a = hooked, last = a.pull(); recoil = 1.2; tugKick = 1; shake = Math.max(shake, 0.35); modeT = 0;
  if (last) { const o = wanted(a.kind); a.wrong = !o; if (o) o.inc++; else a.willSplat = a.kind !== 'goat' && a.kind !== 'bull'; vary('creak', a.s.pulls === 1 ? 1.5 : 1.15); setMode('reel'); say(''); }
  else { vary('tug', 1 + 0.14 * (a.s.pulls - 1 - a.pullsLeft)); // each extra tug sounds tighter
    puffs.burst(tmp.set(a.pos.x, groundY(a.pos.x, a.pos.z) + 0.3, a.pos.z), 8, 0xd9c08c, 0.6, 5); }
}
function release() { if (!hooked) return; hooked = null; scene.attach(shot); play('pop', 1.2, 0.6); goHome(false); }

// ---------------------------------------------------------------- frame
const SIZE: Record<Kind, number> = { chicken: 5, skunk: 6, pig: 8, goat: 9, cow: 10, giraffe: 13, bull: 12 };
function update(dt: number) {
  time += dt; modeT += dt; if (holding) holdT += dt;
  for (const a of [...field, ...out]) a.update(dt, time);
  for (let i = out.length - 1; i >= 0; i--) if (out[i].shrink <= 0) { out[i].remove(); out.splice(i, 1); }
  for (let i = spawns.length - 1; i >= 0; i--) if ((spawns[i].t -= dt) <= 0) { spawn(spawns[i].kind, true); spawns.splice(i, 1); }
  puffs.update(dt); stink = Math.max(0, stink - dt / 3.2);

  if (phase === 'run') {
    clock = Math.max(0, clock - dt); const s = Math.ceil(clock); if (s !== lastSec) { lastSec = s; if (s <= 10 && s > 0) play(s % 2 ? 'tick' : 'tock', 1 + (10 - s) * 0.04); }
    if (clock < 10) { beat -= dt; if (beat <= 0) { play('heart', 1, 0.6 + (10 - clock) * 0.05); beat = 0.42 + clock * 0.05; } }
    if (clock <= 0 && !order.some((o) => o.inc > 0)) finish(); // a right catch already in the air still counts
  } else if (phase === 'over') overT += dt;

  if (mode === 'shot') flyShot(dt);
  else if (mode === 'home') {
    const u = Math.min(1, Math.max(0, modeT - (missed ? 0.1 : 0)) / (missed ? 0.34 : 0.2)); muzzle.getWorldPosition(tmp); shot.position.lerpVectors(from, tmp, u * u); shot.scale.setScalar(1.8 - u * 1.1); ropeEnd.copy(shot.position); slack = 0.6;
    if (u >= 1) { shot.visible = rope.visible = false; loaded.visible = true; recoil = 0.5; play('pop', 1.5, 0.25); setMode('aim'); if (holding) { holdT = 0; syncAim(); } }
  } else if (hooked) { shot.localToWorld(ropeEnd.set(0, 0, 0.78)); slack += ((hooked.state === 'fly' ? 0.8 : 0) - slack) * Math.min(1, dt * 12); }
  if (mode === 'hooked' && hooked && hooked.state === 'hooked') {
    if (caughtN + wrongN < 3) say(touch ? 'TAP TO YANK!' : 'CLICK TO YANK!', true); else say('');
    if (modeT > T.letGo) { const a = hooked; release(); a.free(); play(a.kind); say(''); } // wrong one? wait, and it wriggles off
  }
  if (mode === 'reel' && hooked && (hooked.state === 'fly' ? !hooked.willSplat && hooked.t > 0.32 : hooked.state !== 'stretch')) release(); // the plunger lets go mid-air, so you can fire again

  // camera
  let ty: number, tp: number, tf = FOV, sp = 14; const portrait = camera.aspect < 1, wide = portrait ? 62 : FOV;
  if (hooked && (mode === 'hooked' || mode === 'reel')) {
    const c = tmp.copy(hooked.root.position), flying = hooked.state === 'fly'; if (hooked.kind === 'giraffe' && !flying) c.y += 1.2;
    const d = c.distanceTo(EYE); c.sub(EYE); ty = Math.atan2(-c.x, -c.z); tp = Math.atan2(c.y, Math.hypot(c.x, c.z)); if (flying) tp = hooked.willSplat ? tp * (1 - clamp(hooked.t * 1.2, 0, 1)) : tp - 0.06;
    const size = SIZE[hooked.kind]; tf = flying ? clamp(THREE.MathUtils.radToDeg(2 * Math.atan((size * 1.5) / d)), 18, wide) : clamp(THREE.MathUtils.radToDeg(2 * Math.atan(size / d / (portrait ? camera.aspect * 1.5 : 1) / 2)), 6, 40); sp = flying ? 9 : 13;
  } else if (touch) { ty = aimYaw; tp = aimPitch; tf = holding && mode === 'aim' && (dragged > 10 || holdT > 0.2) ? ZOOM + 8 : wide; sp = 18; ptr.x = ptr.y = 0; }
  else if (holding && mode === 'aim') { tf = holdT > 0.12 ? ZOOM : FOV; fov += (tf - fov) * Math.min(1, dt * 12); ty = aimYaw + offYaw(ptr.x, fov); tp = aimPitch - offPitch(ptr.y, fov); sp = 60; }
  else { ty = -ptr.x * 0.5; tp = -0.11 + ptr.y * 0.16; tf = wide; sp = 10; }
  renderer.shadowMap.needsUpdate = ++frames % 2 === 0;
  if (splatting()) { tf = wide; sp = 0; }
  yaw += (ty - yaw) * Math.min(1, dt * sp); pitch += (tp - pitch) * Math.min(1, dt * sp); fov += (tf - fov) * Math.min(1, dt * (hooked?.state === 'fly' ? 5 : 12));
  shake = Math.max(0, shake - dt * 2.4); const panic = phase === 'run' ? clamp((10 - clock) / 8, 0, 1) : 0, sh = shake * shake * rad(fov) * 0.06 + panic * 0.0012 * (fov / FOV);
  camera.fov = fov; camera.updateProjectionMatrix(); camera.rotation.set(pitch + Math.sin(time * 71) * sh, yaw + Math.sin(time * 59 + 1) * sh, Math.sin(time * 47) * sh * 0.6); camera.updateMatrixWorld(); setPanic(panic);

  // the gun keeps its size whatever the zoom
  recoil = Math.max(0, recoil - dt * 5); tugKick = Math.max(0, tugKick - dt * 4);
  const z = Math.tan(rad(fov) / 2) / Math.tan(rad(FOV) / 2), gx = Math.min(0.46, 0.34 * camera.aspect), hs = hooked && hooked.state !== 'fly' ? Math.sin(time * 34) * 0.008 : 0, gs = portrait ? 0.42 : Math.min(0.6, 0.36 + camera.aspect * 0.13);
  gun.scale.set(z * gs, z * gs, gs); gun.position.set((gx + hs) * z, (-0.33 - tugKick * 0.06) * z, -0.98 + recoil * 0.12); gun.rotation.set((ptr.y * 0.12 + 0.1 + recoil * 0.2) * z, (-ptr.x * 0.2 + 0.42) * z, -0.06); gun.updateMatrixWorld(true);

  if (rope.visible) {
    muzzle.getWorldPosition(from2); const len = from2.distanceTo(ropeEnd); side.copy(ropeEnd).sub(from2).cross(tmp.copy(EYE).sub(ropeEnd).addScalar(0.001)).normalize(); if (side.lengthSq() < 0.5) side.set(1, 0, 0);
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG, p = tmp.lerpVectors(from2, ropeEnd, u), w = Math.sin(Math.PI * u) * slack; p.y += Math.sin(u * 16 - time * 30) * w * Math.min(1.1, len * 0.02) - w * len * 0.015; p.x += Math.cos(u * 13 - time * 26) * w * Math.min(1, len * 0.018);
      if (hooked && hooked.state !== 'fly') p.y += Math.sin(time * 90 + u * 9) * Math.sin(Math.PI * u) * 0.03;
      const half = Math.max(0.013 * z, p.distanceTo(EYE) * rad(fov) * 0.0028); ropePos.set([p.x + side.x * half, p.y + side.y * half, p.z + side.z * half, p.x - side.x * half, p.y - side.y * half, p.z - side.z * half], i * 6);
    }
    ropeGeo.getAttribute('position').needsUpdate = true;
  }

  const aiming = mode === 'aim' && phase !== 'over', w = aiming ? watched() : null; if (w && holding && holdT > 0.15) w.notice(dt);
  cross.style.display = hooked || phase === 'over' ? 'none' : 'block'; cross.style.left = `${(ptr.x + 1) * 50}%`; cross.style.top = `${(1 - ptr.y) * 50}%`; cross.classList.toggle('on', !!w); cross.style.opacity = aiming ? '1' : '0.4';
  const tm = $('time'), hot = phase === 'run' && clock < 10, txt = hot ? clock.toFixed(1) : String(Math.ceil(clock)); if (tm.textContent !== txt) tm.textContent = txt; tm.classList.toggle('hot', hot);
  $('vig').style.opacity = String(panic * (0.55 + 0.45 * Math.sin(time * 9))); $('stink').style.opacity = String(Math.min(1, stink * 1.6));
  if (aiming && phase === 'ready') say(touch ? 'Drag to aim, let go to fire' : 'Hold to zoom, let go to fire'); else if (aiming) say('');
}

function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
portraits(); addEventListener('resize', resize); resize(); restart();
function tick(dt: number) { if (freeze > 0) { freeze -= dt; return; } const n = Math.ceil(dt / 0.017); for (let i = 0; i < n; i++) update(dt / n); }
let last = performance.now(), manual = false;
renderer.setAnimationLoop((now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (manual) return; tick(dt); music(phase === 'run', clock); renderer.render(scene, camera); });

/** Test hook: step the game by hand and look inside. */
Object.assign(window, { __t: { heard,
  tune: T, pull, restart, manual(on = true) { manual = on; }, spawn: (k: Kind) => spawn(k, false), setClock(s: number) { clock = s; phase = 'run'; }, setLevel(l: number) { level = l; newOrder(); },
  step(sec: number, draw = true) { for (let t = 0; t < sec - 1e-6; t += 1 / 60) tick(1 / 60); if (draw) renderer.render(scene, camera); },
  info: () => ({ phase, clock: +clock.toFixed(1), level, cash, done, caughtN, wrongN, shots, mode, modeT, hooked: hooked?.state, hookedKind: hooked?.kind, wantHooked: hooked ? !!wanted(hooked.kind) : null, order: order.map((o) => `${o.kind} ${o.got}+${o.inc}/${o.need}`), out: out.map((p) => p.state + ' ' + p.kind), field: KINDS.map((k) => field.filter((a) => a.kind === k).length).join(), calls: renderer.info.render.calls, tris: renderer.info.render.triangles }),
  /** On-screen spot of every animal of a kind (or every wanted one), with its distance. */
  seen: (kind?: Kind) => field.filter((a) => a.state === 'graze' && (kind ? a.kind === kind : !!wanted(a.kind))).map((a) => { const c = a.spheres()[0].c, d = c.distanceTo(EYE), p = c.clone().project(camera); return { a, kind: a.kind, x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight, d }; }),
} });
