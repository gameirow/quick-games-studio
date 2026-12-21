/**
 * Headless test drive: runs the real game physics on every circuit with an autopilot that drives
 * like a decent player (drifts into bends, straightens out on the exit), and reports where it hits
 * the walls. Includes bridge jumps. No traffic or pickups.
 *
 *   node scripts/drive_test.mjs              drift on tight turns
 *   node scripts/drive_test.mjs --grip-only  steer without drift or brakes
 *   node scripts/drive_test.mjs --brake-only brake instead of drifting
 *   node scripts/drive_test.mjs --no-assist  the car's own steering only
 *   node scripts/drive_test.mjs --cargo=cake every map with this cargo instead of its own
 *   node scripts/drive_test.mjs --sloppy     a careless driver who swerves side to side
 *   node scripts/drive_test.mjs --hz=144     step the physics as a 144 Hz screen would
 */
import { recordGhosts } from './recordGhosts';
import * as THREE from 'three';
import { makeBridgeJump } from '../src/bridgeJump';
import { CARGOS, ORDERS, VEHICLES, getZoneAt, type OrderDef } from '../src/config';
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
    bridgeJump: makeBridgeJump(order.bridgeJump, totalLength, stepCount),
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
const brakeOnly = process.argv.includes('--brake-only');
const gripOnly = process.argv.includes('--grip-only');
const sloppy = process.argv.includes('--sloppy');
const cargoArg = process.argv.find((a) => a.startsWith('--cargo='))?.slice(8) as keyof typeof CARGOS | undefined;
const hz = Number(process.argv.find((a) => a.startsWith('--hz='))?.slice(5) ?? 60);
const vehicle = VEHICLES[0];
const upgrades = { engine: 0, tires: 0, straps: 0, armor: 0 };
// Check each jump independently of the autopilot, across the whole pad.
function checkBridge(order: OrderDef, track: TrackWorld) {
  const jump = track.bridgeJump;
  if (!jump) return;
  const check = (ok: boolean, what: string) => {
    if (!ok) throw new Error(order.name + ': ' + what);
  };
  const lip = track.sampleAtS(jump.lip);
  for (let s = jump.lip - 10; s <= jump.landing + 30; s += 1) {
    const sample = track.sampleAtS(s);
    if (s <= jump.gapEnd) check(getZoneAt(order, sample.t) === 'bridge', 'gap outside bridge');
    check(lip.tangent.angleTo(sample.tangent) < Math.PI / 9, 'bend in landing zone');
  }
  for (const mode of ['brake', 'cruise', 'nitro', 'gold']) {
    for (const side of [-1, 0, 1]) {
      const p = new DriftPhysics();
      const car = mode === 'gold' ? VEHICLES[VEHICLES.length - 1] : vehicle;
      const levels = { ...upgrades, engine: mode === 'gold' ? 8 : 0 };
      const cargo = CARGOS[order.cargoId];
      p.reset(track, car, cargo, levels);
      const start = track.sampleAtS(jump.lip - 12);
      p.trackS = start.s;
      p.x = start.pos.x + side * start.right.x * 5;
      p.z = start.pos.z + side * start.right.z * 5;
      p.travelYaw = p.heading = Math.atan2(start.tangent.x, start.tangent.z);
      const input = { left: false, right: false, drift: false, nitro: mode === 'nitro', brake: mode === 'brake' };
      p.speed = input.brake ? 9 : input.nitro ? 46 : 30;
      if (mode === 'gold') {
        p.boostTimer = 1.95;
        p.boostStrength = (13.5 + 8 * 1.4) * 1.38;
        p.speed = car.topSpeed * 1.4 + p.boostStrength;
      }
      let launches = 0, lands = 0;
      const events = { onRampLaunch: () => launches++, onLand: () => lands++ };
      for (let f = 0; f < 480 && p.trackS < jump.landing + 8; f++) {
        p.step(1/60, input, track, noTraffic as never, car, cargo, levels, order, events);
        if (p.trackS > jump.lip && p.trackS < jump.gapEnd) check(p.y > 1, mode + ' missed gap');
        check(Math.abs(p.lateral) < track.halfWidth - 1.76, mode + ' rail contact');
      }
      check(p.trackS >= jump.landing && p.y === 0 && launches === 1 && launches === lands,
        mode + ' did not cross cleanly');
    }
  }
}

const rows = [];
for (const order of ORDERS) {
  const track = buildTrack(order);
  checkBridge(order, track);
  if (process.argv.includes('--record-ghosts')) recordGhosts(order,track);
  const cargo = CARGOS[cargoArg ?? order.cargoId];
  const p = new DriftPhysics();
  p.reset(track, vehicle, cargo, upgrades);
  let lowestStability = 1;
  p.cornerAssistEnabled = assist;
  const input: InputState = { left: false, right: false, drift: false, nitro: false, brake: false };
  const dt = 1 / hz;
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
  let launches = 0, landings = 0;
  let boxesLost = 0;
  const boxDropsAt: string[] = [];
  const events = {
    onRampLaunch: () => launches++,
    onLand: () => landings++,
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
    if (Math.abs(req) > 0.55) input.drift = true;
    else if (Math.abs(req) < 0.38) input.drift = false;
    if (gripOnly || brakeOnly) input.drift = false;
    if (brakeOnly) input.brake = Math.abs(req) > 0.46;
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
    if (p.cornerAssist > 0 && !input.drift) throw new Error('Unexpected grip steering assist');
    if (p.cornerAssist > 0) assistFrames++;
    if (!p.finished) lowestStability = Math.min(lowestStability, p.stability);
    if (time > 5) slowest = Math.min(slowest, p.speed);
  }
  rows.push({
    map: `${order.id} ${order.name}`,
    finished: p.finished || travelled >= track.totalLength ? 'yes' : p.truckExploded ? 'WRECKED' : p.cargoSpilled ? 'SPILLED' : 'no',
    jumps: launches + '/' + landings,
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
console.log(`Corner assist: ${assist ? 'ON' : 'OFF'}${sloppy ? ' Â· SLOPPY driver' : ''} Â· ${vehicle.name}, no upgrades, no traffic`);
console.table(rows);
