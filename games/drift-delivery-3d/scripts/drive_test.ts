/**
 * Headless test drive: runs the real game physics on every circuit with an autopilot that drives
 * like a decent player (drifts into bends, straightens out on the exit), and reports where it hits
 * the walls. No traffic, ramps or pickups: this only tests whether the corners can be driven.
 *
 *   node scripts/drive_test.mjs              assist on (the game's default)
 *   node scripts/drive_test.mjs --no-assist  the car's own steering only
 *   node scripts/drive_test.mjs --cargo=cake every map with this cargo instead of its own
 *   node scripts/drive_test.mjs --sloppy     a careless driver who swerves side to side
 */
import * as THREE from 'three';
import { CARGOS, ORDERS, VEHICLES, type OrderDef } from '../src/config';
import { DriftPhysics, type InputState } from '../src/physics';
import type { TrackWorld } from '../src/track';

interface Sample {
  s: number;
  t: number;
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  curvature: number;
}

/** The parts of TrackWorld the physics reads, built the same way from the map points. */
function buildTrack(order: OrderDef): TrackWorld {
  const closedLoop = Boolean(order.closedLoop);
  const curve = new THREE.CatmullRomCurve3(order.points.map(([x, z]) => new THREE.Vector3(x, 0, z)), closedLoop, 'catmullrom', 0.42);
  const totalLength = curve.getLength();
  const stepCount = Math.max(160, Math.round(totalLength / 2.6));
  const samples: Sample[] = [];
  for (let i = 0; i <= stepCount; i++) {
    const t = i / stepCount;
    const u = closedLoop ? (i === stepCount ? 0 : t) : t;
    const pos = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u);
    tangent.y = 0;
    tangent.normalize();
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    samples.push({ s: t * totalLength, t, pos, tangent, right, curvature: 0 });
  }
  const sampleAtS = (s: number): Sample => {
    const c = closedLoop ? ((s % totalLength) + totalLength) % totalLength : THREE.MathUtils.clamp(s, 0, totalLength);
    const maxIdx = samples.length - 1;
    const f = (c / totalLength) * maxIdx;
    const i0 = Math.floor(f);
    const i1 = Math.min(maxIdx, i0 + 1);
    const a = f - i0;
    const s0 = samples[i0];
    const s1 = samples[i1];
    return {
      s: c,
      t: c / totalLength,
      pos: s0.pos.clone().lerp(s1.pos, a),
      tangent: s0.tangent.clone().lerp(s1.tangent, a).normalize(),
      right: s0.right.clone().lerp(s1.right, a).normalize(),
      curvature: 0,
    };
  };
  const project = (x: number, z: number, hintS: number) => {
    const maxIdx = samples.length - 1;
    const norm = closedLoop ? (((hintS % totalLength) + totalLength) % totalLength) / totalLength : THREE.MathUtils.clamp(hintS / totalLength, 0, 1);
    const centre = Math.round(norm * maxIdx);
    let bestS = hintS;
    let bestD2 = Infinity;
    for (let o = -8; o <= 14; o++) {
      let i = centre + o;
      if (closedLoop) i = ((i % maxIdx) + maxIdx) % maxIdx;
      else if (i < 0 || i >= maxIdx) continue;
      const a = samples[i].pos;
      const b = samples[i + 1].pos;
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const len2 = abx * abx + abz * abz;
      const u = len2 > 1e-6 ? THREE.MathUtils.clamp(((x - a.x) * abx + (z - a.z) * abz) / len2, 0, 1) : 0;
      const px = a.x + abx * u;
      const pz = a.z + abz * u;
      const d2 = (x - px) ** 2 + (z - pz) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestS = THREE.MathUtils.lerp(samples[i].s, samples[i + 1].s, u);
      }
    }
    const smp = sampleAtS(bestS);
    const dx = x - smp.pos.x;
    const dz = z - smp.pos.z;
    return { sample: smp, lateral: dx * smp.right.x + dz * smp.right.z, distSq: dx * dx + dz * dz };
  };
  const fake = {
    halfWidth: order.roadHalfWidth,
    closedLoop,
    totalLength,
    finishS: closedLoop ? totalLength : Math.max(120, totalLength - 115),
    samples,
    sampleAtS,
    project,
    getGroundHeight: () => ({ y: 0, slopeY: 0, onRamp: false }),
    boostPads: [],
    nitroPickups: [],
    coins: [],
    smashes: [],
    resetCollectibles: () => {},
    collectNitro: () => {},
    collectCoin: () => {},
    smashProp: () => {},
  };
  return fake as unknown as TrackWorld;
}

const noTraffic = { checkPlayerInteractions: () => ({ hit: null, nearMiss: null, startledPed: null }) };
const wrap = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

const assist = !process.argv.includes('--no-assist');
const sloppy = process.argv.includes('--sloppy');
const cargoArg = process.argv.find((a) => a.startsWith('--cargo='))?.slice(8) as keyof typeof CARGOS | undefined;
const vehicle = VEHICLES[0];
const upgrades = { engine: 0, tires: 0, straps: 0, armor: 0 };
const rows = [];
for (const order of ORDERS) {
  const track = buildTrack(order);
  const cargo = CARGOS[cargoArg ?? order.cargoId];
  const p = new DriftPhysics();
  p.reset(track, vehicle, cargo, upgrades);
  let lowestStability = 1;
  p.cornerAssistEnabled = assist;
  const input: InputState = { left: false, right: false, drift: false, nitro: false, brake: false };
  const dt = 1 / 60;
  const maxLat = track.halfWidth - 1.75;
  const hits: string[] = [];
  let lastHit = -99;
  let travelled = 0;
  let prevS = p.trackS;
  let time = 0;
  let wallFrames = 0;
  let frames = 0;
  let slowest = 99;
  let assistFrames = 0;
  let boxesLost = 0;
  const boxDropsAt: string[] = [];
  const events = {
    onBoxDropped: () => {
      boxesLost++;
      boxDropsAt.push(`${Math.round((travelled / track.totalLength) * 100)}%${p.cornerAssist > 0 ? '(assist)' : ''}`);
    },
    onCargoSpill: () => {
      boxesLost++;
      boxDropsAt.push('SPILL');
    },
  };
  while (!p.finished && travelled < track.totalLength + 50 && time < 240 && !p.truckExploded && !p.cargoSpilled) {
    // Autopilot ("pure pursuit"): aim at a point on the middle of the road ahead. Grip-steer through
    // gentle bends, drift when the bend needs more turn than grip gives, and balance the drift by
    // steering into it, holding neutral or counter-steering.
    const lookM = 10 + p.speed * 0.6;
    const target = track.sampleAtS(p.trackS + lookM).pos;
    const ang = wrap(Math.atan2(target.x - p.x, target.z - p.z) - p.travelYaw);
    const req = (2 * p.speed * Math.sin(ang)) / lookM; // yaw rate needed, rad/s, + = left
    if (Math.abs(req) > 0.8) input.drift = true;
    else if (Math.abs(req) < 0.45) input.drift = false;
    if (input.drift && p.isDrifting) {
      const into = req * p.driftDir;
      const inside = into > 0.75;
      const counter = into < 0.3;
      input.left = p.driftDir > 0 ? inside : counter;
      input.right = p.driftDir < 0 ? inside : counter;
    } else {
      input.left = req > 0.15;
      input.right = req < -0.15;
    }
    if (sloppy && !input.drift && Math.floor(time / 0.35) % 2 === 0 && Math.abs(req) < 0.3) {
      // Swerve: flick the wheel hard one way then the other every 0.35 s on gentle road.
      const flick = Math.floor(time / 0.7) % 2 === 0;
      input.left = flick;
      input.right = !flick;
    }
    p.step(dt, input, track, noTraffic as never, vehicle, cargo, upgrades, order, events);
    if (process.env.TRACE && order.id === Number(process.env.TRACE) && frames % 6 === 0 && p.cornerAssist > 0 && time < 60) {
      console.log(time.toFixed(2), 'ang', ang.toFixed(2), 'lat', p.lateral.toFixed(1), 'L', +input.left, 'R', +input.right, 'D', +input.drift, 'drifting', p.isDrifting, p.driftDir, 'spd', p.speed.toFixed(1), "assist", p.cornerAssist.toFixed(2), "pct", (travelled / track.totalLength * 100).toFixed(1));
    }
    time += dt;
    frames++;
    let ds = p.trackS - prevS;
    if (ds < -track.totalLength / 2) ds += track.totalLength;
    prevS = p.trackS;
    if (ds > 0 && ds < 30) travelled += ds;
    if (Math.abs(p.lateral) >= maxLat - 0.02) {
      wallFrames++;
      if (time - lastHit > 0.7) hits.push(`${Math.round((travelled / track.totalLength) * 100)}%`);
      lastHit = time;
    }
    if (p.cornerAssist > 0) assistFrames++;
    if (!p.finished) lowestStability = Math.min(lowestStability, p.stability);
    if (time > 5) slowest = Math.min(slowest, p.speed);
  }
  rows.push({
    map: `${order.id} ${order.name}`,
    finished: p.finished || travelled >= track.totalLength ? 'yes' : p.truckExploded ? 'WRECKED' : p.cargoSpilled ? 'SPILLED' : 'no',
    'lap s': Math.round(time),
    'wall hits': hits.length,
    'hits at (% of lap)': hits.join(' '),
    'damage': Math.round(p.maxHp - p.hp),
    cargo: cargo.id,
    'boxes lost': boxesLost,
    'lowest stack stability %': Math.round(lowestStability * 100),
    'box drops at': boxDropsAt.join(' '),
    'assist % of time': Math.round((assistFrames / frames) * 100),
    'slowest m/s': +slowest.toFixed(1),
  });
}
console.log(`Corner assist: ${assist ? 'ON' : 'OFF'}${sloppy ? ' · SLOPPY driver' : ''} · ${vehicle.name}, no upgrades, no traffic`);
console.table(rows);
