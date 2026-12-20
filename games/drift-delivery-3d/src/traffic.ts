/**
 * Live Japanese City Traffic Cars + Instanced Animated Sidewalk Pedestrians!
 * - Lazy-loaded Draco traffic GLBs (preloaded from the menu; a car only appears once its model is ready).
 * - All pedestrians rendered via 8 InstancedMeshes (= 8 draw calls total instead of ~280!).
 * - Distance-culled traffic + lowDetail traffic cap so renderer.info.render.calls stays well under 90!
 */

import * as THREE from 'three';
import { jumpHeight, RAMP_LENGTH } from './bridgeJump';
import { getZoneAt, type OrderDef } from './config';
import type { TrackWorld } from './track';
import { instantiateStylizedVehicle, loadVehicleTemplate } from './vehicleModels';

const TRAFFIC_MODEL_URLS = [
  './models/traffic-van.glb',
  './models/traffic-taxi.glb',
  './models/traffic-box-truck.glb',
  './models/traffic-180sx.glb',
  './models/traffic-rx7.glb',
];

/**
 * Start downloading the traffic car models in the background (call from the menu), so cars are
 * ready when the race starts instead of popping in late. Loads are cached, so this is safe to repeat.
 */
export function preloadTrafficModels(): void {
  for (const url of TRAFFIC_MODEL_URLS) void loadVehicleTemplate(url).catch(() => {});
}

interface TrafficCar {
  mesh: THREE.Group;
  wheels: THREE.Object3D[];
  modelUrl: string;
  modelLoaded: boolean;
  s: number;
  laneLat: number;
  dir: 1 | -1; // +1 same direction, -1 oncoming!
  speed: number;
  nearMissCooldown: number;
  hitCooldown: number;
  x: number;
  z: number;
  yaw: number;
  halfW: number;
  halfL: number;
  colorHex: number;
  instIdx: number;
  active: boolean;
}

interface Pedestrian {
  s: number;
  side: 1 | -1;
  latOffset: number;
  dir: 1 | -1;
  walkSpeed: number;
  phase: number;
  jumpTimer: number;
  startleCooldown: number;
  x: number;
  z: number;
  hasUmbrella: boolean;
  umbrellaIdx: number;
  instIdx: number;
  active: boolean;
}

export interface TrafficInteractionResult {
  hit: { x: number; z: number; pushX: number; pushZ: number } | null;
  nearMiss: { x: number; z: number } | null;
  startledPed: { x: number; z: number } | null;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class TrafficSystem {
  public readonly group = new THREE.Group();
  private readonly cars: TrafficCar[] = [];
  private readonly peds: Pedestrian[] = [];
  private readonly disposables: { dispose: () => void }[] = [];
  private readonly instancedMeshes: THREE.InstancedMesh[] = [];
  private readonly track: TrackWorld;
  private readonly order: OrderDef;
  private readonly dummy = new THREE.Object3D();

  // Instanced ground shadows for traffic cars (1 draw call)
  private shadowInst: THREE.InstancedMesh | null = null;

  // Instanced pedestrians (6 draw calls total for ALL ~40 pedestrians — legs & arms paired!)
  private pedTorsoInst: THREE.InstancedMesh | null = null;
  private pedHeadInst: THREE.InstancedMesh | null = null;
  private pedHairInst: THREE.InstancedMesh | null = null;
  private pedLegsInst: THREE.InstancedMesh | null = null;
  private pedArmsInst: THREE.InstancedMesh | null = null;
  private pedUmbInst: THREE.InstancedMesh | null = null;

  private modelsLoadingStarted = false;
  private disposed = false;
  private lowDetail = false;

  constructor(
    track: TrackWorld,
    order: OrderDef,
    carCount: number,
    pedCount: number,
    seed: number,
    lowDetail: boolean,
    deferModelLoads = true,
  ) {
    this.track = track;
    this.order = order;
    this.lowDetail = lowDetail;
    const rng = makeRng(seed * 7919 + 42);

    this.spawnCars(carCount, rng);
    this.spawnPedestrians(pedCount, rng);
    this.setLowDetail(lowDetail);

    if (!deferModelLoads) {
      this.enableModelLoading();
    }
  }

  private spawnCars(count: number, rng: () => number): void {
    // Ordered lightest-first so fast initial traffic models pop in almost instantaneously!
    const trafficModels = [
      { url: './models/traffic-van.glb', len: 4.15, halfW: 1.08, color: 0xf0f4f8 },
      { url: './models/traffic-taxi.glb', len: 4.10, halfW: 0.98, color: 0xffe033 },
      { url: './models/traffic-box-truck.glb', len: 4.60, halfW: 1.15, color: 0xe6edf5 },
      { url: './models/traffic-180sx.glb', len: 4.15, halfW: 1.02, color: 0xe64539 },
      { url: './models/traffic-rx7.glb', len: 4.15, halfW: 1.00, color: 0x38bdf8 },
    ];

    const usableLen = Math.max(120, this.track.finishS - 95);
    const step = usableLen / Math.max(1, count);

    for (let i = 0; i < count; i++) {
      const cfg = trafficModels[i % trafficModels.length];
      const g = new THREE.Group();
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const laneLat = (dir > 0 ? 1 : -1) * (this.track.halfWidth * 0.44);
      // Keep spawn zone (s = 0..68) clear of traffic so the player never spawns inside a car!
      const s = 72 + i * step + rng() * 14;
      const spd = dir > 0 ? 13 + rng() * 5 : 15 + rng() * 6;

      this.group.add(g);
      this.cars.push({
        mesh: g,
        wheels: [],
        modelUrl: cfg.url,
        modelLoaded: false,
        s: this.track.closedLoop ? s % this.track.totalLength : Math.min(this.track.finishS - 30, s),
        laneLat,
        dir,
        speed: spd,
        nearMissCooldown: 0,
        hitCooldown: 0,
        x: 0,
        z: 0,
        yaw: 0,
        halfW: cfg.halfW,
        halfL: cfg.len * 0.5,
        colorHex: cfg.color,
        instIdx: i,
        active: true,
      });
    }

    if (this.cars.length > 0) {
      const shadowGeo = new THREE.CircleGeometry(2.05, 12);
      shadowGeo.rotateX(-Math.PI / 2);
      const shadowMat = new THREE.MeshBasicMaterial({
        color: 0x201228,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      });
      this.shadowInst = new THREE.InstancedMesh(shadowGeo, shadowMat, this.cars.length);
      this.shadowInst.frustumCulled = false;

      // No stand-in box cars: a car only shows up (and can be hit) once its real model has loaded.
      this.group.add(this.shadowInst);
      this.instancedMeshes.push(this.shadowInst);
      this.disposables.push(shadowGeo, shadowMat);
    }
  }

  /**
   * Call AFTER the first playable frame so CrazyGames boot only fetches the player's equipped vehicle!
   * Loads the 2 lightest traffic GLBs (van 30KB & taxi 37KB) first, then the remaining 3 asynchronously.
   */
  public enableModelLoading(): void {
    if (this.modelsLoadingStarted || this.disposed) return;
    this.modelsLoadingStarted = true;

    const attachCarModel = (car: TrafficCar) => {
      void loadVehicleTemplate(car.modelUrl)
        .then((template) => {
          if (this.disposed) return;
          const res = instantiateStylizedVehicle(template, {
            isHeroKei: false,
            applyPaintTint: false,
            lowDetail: this.lowDetail,
            mergeStaticToon: true,
            mergeAllForTraffic: true,
          });
          car.mesh.add(res.group);
          car.modelLoaded = true;
          for (const w of res.wheels) car.wheels.push(w);
          for (const d of res.disposables) this.disposables.push(d);
        })
        .catch((err) => {
          console.warn('[traffic] Failed to load traffic GLB:', car.modelUrl, err);
        });
    };

    const lightUrls = new Set(['./models/traffic-van.glb', './models/traffic-taxi.glb']);
    const lightCars = this.cars.filter((c) => lightUrls.has(c.modelUrl));
    const heavyCars = this.cars.filter((c) => !lightUrls.has(c.modelUrl));

    // Wave 1: lightweight models immediately
    for (const c of lightCars) attachCarModel(c);

    // Wave 2: remaining traffic models staggered cleanly 450ms later so first frames stay locked 60 FPS!
    if (heavyCars.length > 0) {
      window.setTimeout(() => {
        if (this.disposed) return;
        for (const c of heavyCars) attachCarModel(c);
      }, 450);
    }
  }

  private spawnPedestrians(count: number, rng: () => number): void {
    const jacketColors = [0xf46858, 0x3ec6b6, 0xffd24c, 0xff8fab, 0x6c8cff, 0xffffff, 0x8ac926];
    const umbrellaColors = [0xff595e, 0xffca3a, 0x60d8ff, 0xff99c8];
    const usableLen = Math.max(100, this.track.finishS - 24);

    let umbCount = 0;
    const pedJacketHex: number[] = [];
    const pedUmbHex: number[] = [];

    for (let i = 0; i < count; i++) {
      const side: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const dir: 1 | -1 = rng() < 0.5 ? 1 : -1;
      let s = 18 + (i / Math.max(1, count)) * usableLen + rng() * 8;
      const smpCheck = this.track.sampleAtS(s);
      if (getZoneAt(this.order, smpCheck.t) === 'bridge') {
        let foundSafe = false;
        for (let tries = 0; tries < 10; tries++) {
          const cand = 18 + rng() * usableLen;
          if (getZoneAt(this.order, this.track.sampleAtS(cand).t) !== 'bridge') {
            s = cand;
            foundSafe = true;
            break;
          }
        }
        if (!foundSafe) continue;
      }
      const latOffset = this.track.halfWidth + 1.85 + rng() * 1.4;
      const hasUmbrella = rng() < 0.3;
      const umbrellaIdx = hasUmbrella ? umbCount++ : -1;
      pedJacketHex.push(jacketColors[i % jacketColors.length]);
      if (hasUmbrella) pedUmbHex.push(umbrellaColors[i % umbrellaColors.length]);

      this.peds.push({
        s,
        side,
        latOffset,
        dir,
        walkSpeed: 1.8 + rng() * 1.2,
        phase: rng() * Math.PI * 2,
        jumpTimer: 0,
        startleCooldown: 0,
        x: 0,
        z: 0,
        hasUmbrella,
        umbrellaIdx,
        instIdx: this.peds.length,
        active: true,
      });
    }

    if (this.peds.length === 0) return;
    const n = this.peds.length;

    const skinMat = new THREE.MeshLambertMaterial({ color: 0xffd5b8 });
    const hairMat = new THREE.MeshLambertMaterial({ color: 0x261d30 });
    const pantsMat = new THREE.MeshLambertMaterial({ color: 0x353b52 });
    const jacketMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const umbMat = new THREE.MeshLambertMaterial({ color: 0xffffff });

    const headGeo = new THREE.SphereGeometry(0.24, 7, 7);
    const torsoGeo = new THREE.BoxGeometry(0.46, 0.62, 0.28);
    const limbGeo = new THREE.BoxGeometry(0.16, 0.52, 0.16);
    const umbGeo = new THREE.ConeGeometry(0.65, 0.26, 7);

    this.pedTorsoInst = new THREE.InstancedMesh(torsoGeo, jacketMat, n);
    this.pedHeadInst = new THREE.InstancedMesh(headGeo, skinMat, n);
    this.pedHairInst = new THREE.InstancedMesh(headGeo, hairMat, n);
    this.pedLegsInst = new THREE.InstancedMesh(limbGeo, pantsMat, n * 2);
    this.pedArmsInst = new THREE.InstancedMesh(limbGeo, jacketMat, n * 2);

    const col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      col.setHex(pedJacketHex[i]);
      this.pedTorsoInst.setColorAt(i, col);
      this.pedArmsInst.setColorAt(i * 2, col);
      this.pedArmsInst.setColorAt(i * 2 + 1, col);
    }
    if (this.pedTorsoInst.instanceColor) this.pedTorsoInst.instanceColor.needsUpdate = true;
    if (this.pedArmsInst.instanceColor) this.pedArmsInst.instanceColor.needsUpdate = true;

    const pedInsts = [
      this.pedTorsoInst,
      this.pedHeadInst,
      this.pedHairInst,
      this.pedLegsInst,
      this.pedArmsInst,
    ];
    if (umbCount > 0) {
      this.pedUmbInst = new THREE.InstancedMesh(umbGeo, umbMat, umbCount);
      for (let i = 0; i < umbCount; i++) {
        col.setHex(pedUmbHex[i]);
        this.pedUmbInst.setColorAt(i, col);
      }
      if (this.pedUmbInst.instanceColor) this.pedUmbInst.instanceColor.needsUpdate = true;
      pedInsts.push(this.pedUmbInst);
    }

    for (const inst of pedInsts) {
      inst.frustumCulled = false;
      this.group.add(inst);
      this.instancedMeshes.push(inst);
    }
    this.disposables.push(skinMat, hairMat, pantsMat, jacketMat, umbMat, headGeo, torsoGeo, limbGeo, umbGeo);
  }

  public setLowDetail(low: boolean): void {
    this.lowDetail = low;
    const maxCars = low ? Math.min(10, this.cars.length) : this.cars.length;
    for (let i = 0; i < this.cars.length; i++) {
      this.cars[i].active = i < maxCars;
      if (!this.cars[i].active) {
        this.cars[i].mesh.visible = false;
      }
    }
    for (let i = 0; i < this.peds.length; i++) {
      this.peds[i].active = !low || i % 2 === 0;
    }
  }

  private hideInst(inst: THREE.InstancedMesh | null, idx: number): void {
    if (!inst) return;
    this.dummy.position.set(0, -999, 0);
    this.dummy.scale.set(0, 0, 0);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.updateMatrix();
    inst.setMatrixAt(idx, this.dummy.matrix);
  }

  public update(dt: number, focusX = 0, focusZ = 0, hasFocus = false): void {
    const maxS = this.track.closedLoop ? this.track.totalLength : this.track.finishS - 22;
    const minS = this.track.closedLoop ? 0 : 24;
    const cullDist = this.lowDetail ? 165 : 265;
    const cullDistSq = cullDist * cullDist;
    const pedCullSq = (this.lowDetail ? 110 : 175) ** 2;

    // 1. Move AI Traffic Cars smoothly along spline lanes + distance-cull far cars!
    for (let i = 0; i < this.cars.length; i++) {
      const c = this.cars[i];
      if (!c.active) {
        c.mesh.visible = false;
        this.hideInst(this.shadowInst, c.instIdx);
        continue;
      }

      c.s += c.dir * c.speed * dt;
      if (this.track.closedLoop) {
        c.s = ((c.s % maxS) + maxS) % maxS;
      } else {
        if (c.s > maxS) c.s = minS;
        if (c.s < minS) c.s = maxS;
      }
      if (c.nearMissCooldown > 0) c.nearMissCooldown -= dt;
      if (c.hitCooldown > 0) c.hitCooldown -= dt;

      const smp = this.track.sampleAtS(c.s);
      c.x = smp.pos.x + smp.right.x * c.laneLat;
      c.z = smp.pos.z + smp.right.z * c.laneLat;
      c.yaw = Math.atan2(smp.tangent.x * c.dir, smp.tangent.z * c.dir);

      const dx = c.x - focusX;
      const dz = c.z - focusZ;
      const inRange = !hasFocus || dx * dx + dz * dz < cullDistSq;

      c.mesh.visible = inRange && c.modelLoaded;
      if (inRange) {
        if (!c.modelLoaded) {
          this.hideInst(this.shadowInst, c.instIdx);
          continue;
        }
        const jump = this.track.bridgeJump;
        const elevation = jump ? jumpHeight(c.s - jump.lip) : 0;
        c.mesh.position.set(c.x, 0.02 + elevation, c.z);
        c.mesh.rotation.y = c.yaw;
        for (const w of c.wheels) w.rotation.x += c.speed * dt * 2.2;

        if (jump && c.s >= jump.lip && c.s <= jump.gapEnd) {
          this.hideInst(this.shadowInst, c.instIdx);
          continue;
        }
        this.dummy.position.set(c.x, 0.05, c.z);
        this.dummy.rotation.set(0, c.yaw, 0);
        this.dummy.scale.set(0.84, 1, 1.32);
        this.dummy.updateMatrix();
        this.shadowInst?.setMatrixAt(c.instIdx, this.dummy.matrix);
      } else {
        this.hideInst(this.shadowInst, c.instIdx);
      }
    }
    if (this.shadowInst) this.shadowInst.instanceMatrix.needsUpdate = true;

    // 2. Walk instanced sidewalk pedestrians + turn around before bridge zones + surprised jump!
    if (this.pedTorsoInst) {
      const hidePed = (p: Pedestrian) => {
        this.hideInst(this.pedTorsoInst, p.instIdx);
        this.hideInst(this.pedHeadInst, p.instIdx);
        this.hideInst(this.pedHairInst, p.instIdx);
        this.hideInst(this.pedLegsInst, p.instIdx * 2);
        this.hideInst(this.pedLegsInst, p.instIdx * 2 + 1);
        this.hideInst(this.pedArmsInst, p.instIdx * 2);
        this.hideInst(this.pedArmsInst, p.instIdx * 2 + 1);
        if (p.hasUmbrella) this.hideInst(this.pedUmbInst, p.umbrellaIdx);
      };

      for (let i = 0; i < this.peds.length; i++) {
        const p = this.peds[i];
        if (!p.active) {
          hidePed(p);
          continue;
        }

        const nextS = p.s + p.dir * p.walkSpeed * dt;
        const nextSmp = this.track.sampleAtS(nextS);
        if ((!this.track.closedLoop && (nextS > maxS || nextS < minS)) || getZoneAt(this.order, nextSmp.t) === 'bridge') {
          p.dir = (p.dir === 1 ? -1 : 1) as 1 | -1;
        } else {
          p.s = this.track.closedLoop ? ((nextS % maxS) + maxS) % maxS : nextS;
        }
        if (p.startleCooldown > 0) p.startleCooldown -= dt;

        const smp = this.track.sampleAtS(p.s);
        p.x = smp.pos.x + smp.right.x * p.side * p.latOffset;
        p.z = smp.pos.z + smp.right.z * p.side * p.latOffset;

        const dx = p.x - focusX;
        const dz = p.z - focusZ;
        if (hasFocus && dx * dx + dz * dz > pedCullSq) {
          hidePed(p);
          continue;
        }

        const yaw = Math.atan2(smp.tangent.x * p.dir, smp.tangent.z * p.dir);
        const cy = Math.cos(yaw);
        const sy = Math.sin(yaw);

        let jumpY = 0;
        let legSwing = 0;
        let armSwingL = 0;
        let armSwingR = 0;
        if (p.jumpTimer > 0) {
          p.jumpTimer = Math.max(0, p.jumpTimer - dt);
          const u = 1 - p.jumpTimer / 0.48;
          jumpY = Math.sin(u * Math.PI) * 1.15;
          armSwingL = -2.4;
          armSwingR = -2.4;
        } else {
          p.phase += dt * p.walkSpeed * 3.8;
          legSwing = Math.sin(p.phase) * 0.55;
          armSwingL = -legSwing * 0.7;
          armSwingR = legSwing * 0.7;
        }

        const baseY = 0.24 + jumpY;
        const setPart = (
          inst: THREE.InstancedMesh | null,
          idx: number,
          lx: number, ly: number, lz: number,
          rx: number,
          sx = 1, syS = 1, sz = 1,
        ) => {
          if (!inst) return;
          this.dummy.position.set(p.x + lx * cy + lz * sy, baseY + ly, p.z - lx * sy + lz * cy);
          this.dummy.rotation.set(rx, yaw, 0, 'YXZ');
          this.dummy.scale.set(sx, syS, sz);
          this.dummy.updateMatrix();
          inst.setMatrixAt(idx, this.dummy.matrix);
        };

        setPart(this.pedTorsoInst, p.instIdx, 0, 0.88, 0, 0);
        setPart(this.pedHeadInst, p.instIdx, 0, 1.4, 0, 0);
        setPart(this.pedHairInst, p.instIdx, 0, 1.49, -0.02, 0, 1.06, 0.65, 1.06);
        setPart(this.pedLegsInst, p.instIdx * 2, -0.13, 0.34, 0, legSwing);
        setPart(this.pedLegsInst, p.instIdx * 2 + 1, 0.13, 0.34, 0, -legSwing);
        setPart(this.pedArmsInst, p.instIdx * 2, -0.33, 0.88, 0, armSwingL);
        setPart(this.pedArmsInst, p.instIdx * 2 + 1, 0.33, 0.88, 0, armSwingR);
        if (p.hasUmbrella) {
          setPart(this.pedUmbInst, p.umbrellaIdx, 0.28, 1.92, 0.1, 0);
        }
      }

      this.pedTorsoInst.instanceMatrix.needsUpdate = true;
      if (this.pedHeadInst) this.pedHeadInst.instanceMatrix.needsUpdate = true;
      if (this.pedHairInst) this.pedHairInst.instanceMatrix.needsUpdate = true;
      if (this.pedLegsInst) this.pedLegsInst.instanceMatrix.needsUpdate = true;
      if (this.pedArmsInst) this.pedArmsInst.instanceMatrix.needsUpdate = true;
      if (this.pedUmbInst) this.pedUmbInst.instanceMatrix.needsUpdate = true;
    }
  }

  /** Clear traffic cars away from a revive/respawn position so the player is never spawn-hit. */
  public clearNear(px: number, pz: number, radius = 28): void {
    const rSq = radius * radius;
    const len = this.track.totalLength;
    for (const c of this.cars) {
      const dx = px - c.x;
      const dz = pz - c.z;
      if (dx * dx + dz * dz < rSq) {
        c.s = this.track.closedLoop ? (c.s + 70) % len : Math.min(this.track.finishS - 30, c.s + 70);
        c.hitCooldown = 1.5;
        c.nearMissCooldown = 1.5;
      }
    }
  }

  public checkPlayerInteractions(px: number, py: number, pz: number, playerSpeed: number): TrafficInteractionResult {
    const res: TrafficInteractionResult = { hit: null, nearMiss: null, startledPed: null };

    if (py < 1.9) {
      for (const c of this.cars) {
        if (!c.active || !c.modelLoaded) continue;
        // A mandatory launch needs a clear takeoff and a short recovery after touchdown.
        const jump = this.track.bridgeJump;
        if (jump && c.s >= jump.lip - RAMP_LENGTH - 3 && c.s <= jump.landing + 12) continue;
        const dx = px - c.x;
        const dz = pz - c.z;
        const distSq = dx * dx + dz * dz;
        if (distSq > 5.8 * 5.8) continue;

        // Oriented 2D box test in the traffic car's local forward/right frame so clean side-by-side
        // lane passes never trigger phantom hits while front/rear bumpers match the real car length.
        const fx = Math.sin(c.yaw);
        const fz = Math.cos(c.yaw);
        const rx = fz;
        const rz = -fx;
        const localFwd = dx * fx + dz * fz;
        const localLat = dx * rx + dz * rz;
        const hitHalfW = c.halfW + 0.85;
        const hitHalfL = c.halfL + 1.55;

        if (Math.abs(localLat) < hitHalfW && Math.abs(localFwd) < hitHalfL && c.hitCooldown <= 0) {
          c.hitCooldown = 0.7;
          c.nearMissCooldown = 1.5;
          const dist = Math.max(0.1, Math.sqrt(distSq));
          res.hit = { x: c.x, z: c.z, pushX: dx / dist, pushZ: dz / dist };
        } else if (
          Math.abs(localLat) < hitHalfW + 1.85 &&
          Math.abs(localFwd) < hitHalfL + 1.4 &&
          c.nearMissCooldown <= 0 &&
          playerSpeed > 22
        ) {
          c.nearMissCooldown = 2.2;
          res.nearMiss = { x: c.x, z: c.z };
        }
      }
    }

    if (playerSpeed > 18) {
      for (const p of this.peds) {
        if (!p.active || p.startleCooldown > 0) continue;
        const dx = px - p.x;
        const dz = pz - p.z;
        if (dx * dx + dz * dz < 6.2 * 6.2) {
          p.startleCooldown = 4.0;
          p.jumpTimer = 0.48;
          res.startledPed = { x: p.x, z: p.z };
          break;
        }
      }
    }

    return res;
  }

  public dispose(): void {
    this.disposed = true;
    for (const inst of this.instancedMeshes) inst.dispose();
    this.instancedMeshes.length = 0;
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
    this.group.clear();
  }
}
