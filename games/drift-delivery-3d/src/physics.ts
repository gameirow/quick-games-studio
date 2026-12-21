/**
 * V4 Gold-Standard Mario Kart 8 / OutRun 2 Kinematic Arcade Drift Physics!
 *
 * Why this feels 100x better (proven arcade drift architecture):
 * 1. Decouples TRAVEL DIRECTION (travelYaw) from VISUAL CAR POSE (driftVisualAngle):
 *    - Car glides smoothly along a predictable, controllable arc while posing 22Â°â€“34Â° sideways!
 * 2. True Mario Kart 8 Counter-Steer Authority:
 *    - Inside steer (align = +1): 1.95 rad/s razor-sharp apex carving (2x tighter than normal steering!).
 *    - Neutral (align = 0):       0.92 rad/s smooth sweeping boulevard drift.
 *    - Counter-steer (align = -1): 0.08 rad/s straightens out immediately â€” NEVER forces you into a wall!
 * 3. Crisp 0.14s Mario Kart "Drift Hop" on initiation (only locks direction once you steer Left or Right).
 * 4. ZERO pinball wall bounce: touching a guardrail glides cleanly parallel to the rail (no ping-ponging!).
 * 5. Exact Three.js right-handed basis everywhere: right = (-sin? no: fwdÃ—up = (-fz, 0, fx)) matching track.ts!
 * 6. Full Nitro tank (SHIFT), Truck HP (Smoke->Fire->Explosion), Live x2/x3/x4 Multiplier Bars,
 *    and chaotic coupled multi-link cargo pendulum!
 */

import * as THREE from 'three';
import { jumpHeight, RAMP_LENGTH } from './bridgeJump';
import type { CargoDef, OrderDef, VehicleDef } from './config';
import type { NitroPickup, SmashProp, TrackWorld } from './track';
import type { TrafficSystem } from './traffic';

export interface InputState {
  left: boolean;
  right: boolean;
  drift: boolean; // SPACE â€” Mario Kart hop + tight controllable drift + 3-tier mini-turbo
  nitro: boolean; // SHIFT â€” burn Blue Nitro tank
  brake: boolean; // S / Down
}

export interface CargoLinkState {
  ox: number;
  vx: number;
  oz: number;
  vz: number;
  rotZ: number;
  rotX: number;
  attached: boolean;
}

export interface PhysicsEvents {
  onDriftHop?: () => void;
  onDriftTierUp?: (tier: 1 | 2 | 3) => void;
  onTurboRelease?: (tier: 1 | 2 | 3) => void;
  onNitroPickup?: (np: NitroPickup) => void;
  onBoostPad?: () => void;
  onRampLaunch?: () => void;
  onLand?: (impact: number) => void;
  onSmash?: (prop: SmashProp, combo: number, cash: number) => void;
  onCoin?: (x: number, y: number, z: number, streak: number) => void;
  onWallScrape?: (x: number, y: number, z: number, intensity: number) => void;
  onTrafficNearMiss?: (x: number, y: number, z: number, bonus: number) => void;
  onTrafficHit?: (x: number, y: number, z: number) => void;
  onLowHp?: () => void;
  onPedestrianStartle?: (x: number, y: number, z: number) => void;
  onClutchSave?: () => void;
  onBoxDropped?: (x: number, y: number, z: number, remaining: number, total: number) => void;
  onCargoSpill?: (x: number, y: number, z: number) => void;
  onTruckExplode?: (x: number, y: number, z: number) => void;
  onLapComplete?: (lap: number) => void;
  onFinish?: () => void;
}

export interface UpgradeLevels {
  engine: number;
  tires: number;
  straps: number;
  armor: number;
}

/** Turn rate (rad/s) while airborne: ~70% of ground grip steering, enough to line up a landing. */
const AIR_STEER = 0.55;

/**
 * Corner assist: when the road ahead bends tighter than the car can turn at this speed, and the
 * player is steering (or drifting) into that bend, let the car turn up to this rate (rad/s) and
 * ease the speed down a little so the corner is makeable instead of a wall scrape.
 */
const CORNER_ASSIST_MAX_RATE = 2.3;
/** Never slow the car below this share of its top speed for the assist. */
const CORNER_ASSIST_MIN_SPEED = 0.62;

/**
 * Share of the steady cornering force that reaches the cargo stack. At 1 a clean full drift could
 * tip the top box off with no crash at all, which players read as boxes falling for no reason.
 */
const CARGO_STEADY_G = 0.44;
/** Seconds the top box must hang past its limit before it falls (time to see it and recover). */
const CARGO_DROP_GRACE = 0.45;

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class DriftPhysics {
  public x = 0;
  public y = 0;
  public z = 0;
  public vx = 0;
  public vz = 0;
  public vy = 0;

  /** Actual travel direction (where the truck moves on the road!) */
  public travelYaw = 0;
  /** Visual nose direction = travelYaw + driftVisualAngle */
  public heading = 0;
  /** Smooth sideways drift pose angle in radians (+ = nose left / tail right) */
  public slipAngle = 0;
  public speed = 0;
  public steerSmooth = 0;
  /** 0..1, how hard the corner assist is helping this frame (0 = not at all). */
  public cornerAssist = 0;
  /** Dev switch for comparing with and without the corner assist. */
  public cornerAssistEnabled = true;
  public bodyRoll = 0;

  // Drift, Hop, Nitro & Truck HP
  public isDrifting = false;
  public isUsingNitro = false;
  public driftDir = 0; // +1 left, -1 right, 0 = holding space waiting for steer direction
  public driftCharge = 0;
  public driftTier: 0 | 1 | 2 | 3 = 0;
  public boostTimer = 0;
  public boostStrength = 0;
  public nitro = 65;
  public hp = 100;
  public maxHp = 100;
  public truckExploded = false;
  /** Purely visual Mario Kart drift hop height (0..0.28m) â€” NEVER shakes camera! */
  public hopVisualY = 0;
  private hopTimer = 0;
  private prevDriftPressed = false;

  // Live Curved Multiplier Bars
  public overtakeMeter = 0;
  public stuntMeter = 0;
  public speedMeter = 0;
  public styleMultiplier = 1;

  // Chaotic multi-link cargo chain
  public cargoLinks: CargoLinkState[] = [];
  public cargoRemaining = 0;
  public cargoTotal = 0;
  public stability = 1.0;
  public cargoSpilled = false;
  public squash = 0;
  private topDangerTimer = 0;
  private wasInDanger = false;
  private prevTurnRate = 0;

  // Track progress & telemetry
  public trackS = 0;
  public lateral = 0;
  public progress = 0;
  public lapsCompleted = 0;
  public airborn = false;
  public runTime = 0;
  public finished = false;
  public finishSlideTimer = 0;

  // Scoring & stats
  public liveScore = 0;
  public runCoins = 0;
  public runCoinsCollected = 0;
  public runSmashes = 0;
  public runNearMisses = 0;
  public runDriftMeters = 0;
  public runGoldBoosts = 0;
  public smashCombo = 0;
  public smashComboTimer = 0;
  public coinStreak = 0;
  public coinStreakTimer = 0;

  private wallScrapeCooldown = 0;
  private trafficHitCooldown = 0;
  private boxDropCooldown = 0;
  private impactWobbleTimer = 0;
  private lowHpWarned = false;
  private lapHalfwayPassed = false;

  public reset(track: TrackWorld, vehicle: VehicleDef, cargo: CargoDef, upgrades: UpgradeLevels): void {
    const start = track.sampleAtS(10);
    this.x = start.pos.x;
    this.y = 0;
    this.z = start.pos.z;
    this.vx = 0;
    this.vz = 0;
    this.vy = 0;
    this.travelYaw = Math.atan2(start.tangent.x, start.tangent.z);
    this.heading = this.travelYaw;
    this.slipAngle = 0;
    this.speed = 0;
    this.steerSmooth = 0;
    this.bodyRoll = 0;

    this.isDrifting = false;
    this.isUsingNitro = false;
    this.driftDir = 0;
    this.driftCharge = 0;
    this.driftTier = 0;
    this.boostTimer = 0;
    this.boostStrength = 0;
    this.nitro = 65;
    this.maxHp = vehicle.maxHp + upgrades.armor * 24;
    this.hp = this.maxHp;
    this.truckExploded = false;
    this.hopVisualY = 0;
    this.hopTimer = 0;
    this.prevDriftPressed = false;

    this.overtakeMeter = 0;
    this.stuntMeter = 0;
    this.speedMeter = 0;
    this.styleMultiplier = 1;

    this.cargoTotal = cargo.pieces;
    this.cargoRemaining = cargo.pieces;
    this.cargoLinks = [];
    for (let i = 0; i < cargo.pieces; i++) {
      this.cargoLinks.push({ ox: 0, vx: 0, oz: 0, vz: 0, rotZ: 0, rotX: 0, attached: true });
    }
    this.stability = 1;
    this.topDangerTimer = 0;
    this.wasInDanger = false;
    this.cargoSpilled = false;
    this.squash = 0;
    this.prevTurnRate = 0;

    this.trackS = start.s;
    this.lateral = 0;
    this.progress = 0;
    this.lapsCompleted = 0;
    this.airborn = false;
    this.runTime = 0;
    this.finished = false;
    this.finishSlideTimer = 0;

    this.liveScore = 0;
    this.runCoins = 0;
    this.runCoinsCollected = 0;
    this.runSmashes = 0;
    this.runNearMisses = 0;
    this.runDriftMeters = 0;
    this.runGoldBoosts = 0;
    this.smashCombo = 0;
    this.smashComboTimer = 0;
    this.coinStreak = 0;
    this.coinStreakTimer = 0;
    this.wallScrapeCooldown = 0;
    this.trafficHitCooldown = 0;
    this.boxDropCooldown = 0;
    this.impactWobbleTimer = 0;
    this.lowHpWarned = false;
    this.lapHalfwayPassed = false;
  }

  public reviveTruckAndCargo(track: TrackWorld): void {
    const jump = track.bridgeJump;
    const respawn = this.trackS - 8;
    this.trackS = jump && respawn >= jump.lip - RAMP_LENGTH && respawn <= jump.gapEnd
      ? jump.lip - RAMP_LENGTH - 10 : Math.max(10, respawn);
    this.airborn = false;
    const smp = track.sampleAtS(this.trackS);
    this.x = smp.pos.x;
    this.z = smp.pos.z;
    this.y = 0;
    this.vy = 0;
    this.travelYaw = Math.atan2(smp.tangent.x, smp.tangent.z);
    this.heading = this.travelYaw;
    this.slipAngle = 0;
    this.speed = 18;
    this.vx = Math.sin(this.travelYaw) * this.speed;
    this.vz = Math.cos(this.travelYaw) * this.speed;
    this.truckExploded = false;
    this.cargoSpilled = false;
    this.hp = Math.round(this.maxHp * 0.75);
    this.nitro = 80;
    const restored = Math.max(2, Math.ceil(this.cargoTotal * 0.65));
    this.cargoRemaining = restored;
    for (let i = 0; i < this.cargoLinks.length; i++) {
      const l = this.cargoLinks[i];
      l.ox = 0;
      l.vx = 0;
      l.oz = 0;
      l.vz = 0;
      l.rotZ = 0;
      l.rotX = 0;
      l.attached = i < restored;
    }
    this.stability = 1;
    this.topDangerTimer = 0;
    this.boxDropCooldown = 1.2;
    this.lowHpWarned = false;
    this.isDrifting = false;
    this.driftDir = 0;
    this.driftCharge = 0;
    this.driftTier = 0;
    this.boostTimer = 1.0;
    this.boostStrength = 10;
  }

  private applyDamage(amount: number, knockBox: boolean, events: PhysicsEvents): void {
    if (this.truckExploded || this.cargoSpilled || this.finished) return;
    const prevHp = this.hp;
    this.hp = Math.max(0, this.hp - amount);
    if (amount >= 14) {
      this.overtakeMeter *= 0.45;
      this.stuntMeter *= 0.45;
      this.speedMeter *= 0.35;
    }
    if (this.hp <= 0) {
      this.truckExploded = true;
      this.cargoSpilled = true;
      this.cargoRemaining = 0;
      for (const l of this.cargoLinks) l.attached = false;
      events.onTruckExplode?.(this.x, this.y + 1.4, this.z);
      return;
    }
    if (!this.lowHpWarned && prevHp > this.maxHp * 0.25 && this.hp <= this.maxHp * 0.25) {
      this.lowHpWarned = true;
      events.onLowHp?.();
    }
    if (knockBox && this.boxDropCooldown <= 0) this.dropTopBox(events);
  }

  private dropTopBox(events: PhysicsEvents): void {
    let topIdx = -1;
    for (let i = this.cargoLinks.length - 1; i >= 0; i--) {
      if (this.cargoLinks[i].attached) {
        topIdx = i;
        break;
      }
    }
    if (topIdx < 0) return;
    this.cargoLinks[topIdx].attached = false;
    this.cargoRemaining -= 1;
    this.boxDropCooldown = 1.15;
    this.topDangerTimer = 0;

    if (this.cargoRemaining <= 0) {
      this.cargoSpilled = true;
      events.onCargoSpill?.(this.x, this.y + 1.5, this.z);
    } else {
      // Settle remaining boxes back inside the drop limit so one crash never domino-dumps the stack.
      for (const l of this.cargoLinks) {
        if (l.attached) {
          l.vx *= 0.35;
          l.ox = THREE.MathUtils.clamp(l.ox * 0.55, -0.85, 0.85);
        }
      }
      events.onBoxDropped?.(this.x, this.y + 1.8 + topIdx * 0.35, this.z, this.cargoRemaining, this.cargoTotal);
    }
  }

  public step(
    dt: number,
    input: InputState,
    track: TrackWorld,
    traffic: TrafficSystem,
    vehicle: VehicleDef,
    cargo: CargoDef,
    upgrades: UpgradeLevels,
    order: OrderDef,
    events: PhysicsEvents,
  ): void {
    if (this.finished) {
      this.finishSlideTimer += dt;
      this.speed = Math.max(0, this.speed - 24 * dt);
      this.vx = Math.sin(this.travelYaw) * this.speed;
      this.vz = Math.cos(this.travelYaw) * this.speed;
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      this.slipAngle = THREE.MathUtils.lerp(this.slipAngle, 0.42, dt * 5);
      this.heading = this.travelYaw + this.slipAngle;
      this.updateCargoChain(dt, 0, 0, cargo, 2.0, order, events, true);
      this.squash = Math.max(0, this.squash - dt * 4);
      return;
    }

    if (this.cargoSpilled || this.truckExploded) {
      this.speed = Math.max(0, this.speed - 22 * dt);
      this.vx = Math.sin(this.travelYaw) * this.speed;
      this.vz = Math.cos(this.travelYaw) * this.speed;
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      this.squash = Math.max(0, this.squash - dt * 4);
      return;
    }

    this.runTime += dt;

    const mapSpeed = order.speedScale ?? 1;
    const baseTopSpeed = vehicle.topSpeed * (1 + upgrades.engine * 0.03) * mapSpeed;
    const boostAdd = (12.5 + upgrades.engine * 0.65) * mapSpeed;
    // Keep handling bonus crisp & controllable (capped so upgraded fast cars never turn twitchy!)
    const handling = Math.min(1.18, 0.92 + (vehicle.handling - 1.0) * 0.45 + upgrades.tires * 0.025);
    const chargeSpeed = 1 + upgrades.tires * 0.09;
    const strapStability = vehicle.stability * (1 + upgrades.straps * 0.13);
    const armorDamageScale = Math.max(0.48, 1 - upgrades.armor * 0.08);

    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    if (this.smashComboTimer > 0) {
      this.smashComboTimer -= dt;
      if (this.smashComboTimer <= 0) this.smashCombo = 0;
    }
    if (this.coinStreakTimer > 0) {
      this.coinStreakTimer -= dt;
      if (this.coinStreakTimer <= 0) this.coinStreak = 0;
    }
    if (this.wallScrapeCooldown > 0) this.wallScrapeCooldown -= dt;
    if (this.trafficHitCooldown > 0) this.trafficHitCooldown -= dt;
    if (this.boxDropCooldown > 0) this.boxDropCooldown -= dt;
    if (this.impactWobbleTimer > 0) this.impactWobbleTimer -= dt;
    this.squash = Math.max(0, this.squash - dt * 4.5);

    // Manual SHIFT Nitro Tank
    this.isUsingNitro = input.nitro && this.nitro > 1.5;
    if (this.isUsingNitro) {
      this.nitro = Math.max(0, this.nitro - 32 * dt);
    } else {
      this.nitro = Math.min(100, this.nitro + 3.5 * dt);
    }

    // Steering input: +1 = LEFT (CCW yaw), -1 = RIGHT (CW yaw) â€” silky smooth ramp!
    const rawSteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    this.steerSmooth = THREE.MathUtils.lerp(this.steerSmooth, rawSteer, Math.min(1, dt * 8.5));

    // Sample current road tangent ahead of steering so drift can softly prevent inside-wall over-rotation!
    const curRoadSample = track.sampleAtS(this.trackS);
    const curRoadYaw = Math.atan2(curRoadSample.tangent.x, curRoadSample.tangent.z);
    // Positive when travelYaw has already turned deeper in driftDir than the road tangent
    const overTurnIntoDrift = wrapAngle(this.travelYaw - curRoadYaw) * this.driftDir;

    // =========================================================================
    // MARIO KART 8 / OUTRUN 2 KINEMATIC ARCADE DRIFT STATE MACHINE
    // =========================================================================
    const driftJustPressed = input.drift && !this.prevDriftPressed;
    this.prevDriftPressed = input.drift;

    // Smooth subtle Mario Kart visual hop (purely on chassis mesh â€” ZERO camera bounce or shake!)
    if (driftJustPressed && !this.airborn && this.speed > 10 && this.hopTimer <= 0) {
      this.hopTimer = 0.13;
      events.onDriftHop?.();
    }
    if (this.hopTimer > 0) {
      this.hopTimer = Math.max(0, this.hopTimer - dt);
      this.hopVisualY = Math.sin((this.hopTimer / 0.13) * Math.PI) * 0.24;
    } else {
      this.hopVisualY = 0;
    }

    let turnRate = 0;

    if (input.drift && this.isDrifting && this.airborn) {
      // Mid-air while drifting: keep the drift (and its charge) alive through the jump and allow a
      // modest amount of steering so the player can line up the landing.
      turnRate = this.steerSmooth * AIR_STEER * handling;
    } else if (input.drift && !this.airborn && this.speed > 11) {
      // Lock drift direction ONLY when the player actively steers Left or Right (NEVER yank randomly!)
      if (!this.isDrifting) {
        if (Math.abs(rawSteer) > 0.1) {
          this.isDrifting = true;
          this.driftDir = rawSteer > 0 ? 1 : -1;
          this.driftCharge = 0;
          this.driftTier = 0;
        }
      }

      if (this.isDrifting) {
        // Silky OutRun 2 / Mario Kart 8 Soft Arcade Drift:
        // align = +1 (steer INTO turn, e.g. Space+D on right curve) -> smooth 1.18 rad/s carve (NEVER whips into wall!)
        // align =  0 (neutral Space)                                -> gentle 0.56 rad/s sweeping drift
        // align = -1 (counter-steer)                                -> -0.10 rad/s gently widens outward!
        const align = this.steerSmooth * this.driftDir; // -1 .. +1
        const normalized = (align + 1) * 0.5; // 0 (full counter) .. 1 (full inside)
        const curved = Math.pow(normalized, 1.2);
        let driftArcRate = THREE.MathUtils.lerp(-0.10, 1.18, curved) * handling;

        // Soft inside-wall anti-oversteer cushion: if you're already angled >16Â° deeper than the curve
        // (or hugging the inside guardrail), softly feather the inward turn so the car glides along the curve!
        if (driftArcRate > 0) {
          const angleSoftener = 1 - THREE.MathUtils.smoothstep(overTurnIntoDrift, 0.24, 0.62) * 0.72;
          // Note: lateral > 0 is RIGHT side (driftDir = -1), lateral < 0 is LEFT side (driftDir = +1)
          const insideProximity = (-this.driftDir * this.lateral) / Math.max(1, track.halfWidth - 1.75);
          const edgeSoftener = 1 - THREE.MathUtils.smoothstep(insideProximity, 0.45, 0.95) * 0.68;
          driftArcRate *= Math.max(0.18, angleSoftener * edgeSoftener);
        }

        turnRate = this.driftDir * driftArcRate;

        // Expressive anime sideways tail-out pose (20Â° to 32Â°) with smooth entry
        const targetSlip = this.driftDir * THREE.MathUtils.lerp(0.32, 0.54, normalized);
        this.slipAngle = THREE.MathUtils.lerp(this.slipAngle, targetSlip, Math.min(1, dt * 5.5));

        // Charge 3-Tier Mini-Turbo + Refill Nitro + Fill x3 Stunt Bar!
        this.runDriftMeters += this.speed * dt;
        this.nitro = Math.min(100, this.nitro + 18 * dt);
        this.stuntMeter = Math.min(1, this.stuntMeter + 0.48 * dt);

        const prevTier = this.driftTier;
        // Soft-drifting / deep-drifting charges noticeably faster on big sweeping arcs!
        this.driftCharge += dt * chargeSpeed * (0.8 + normalized * 0.7);
        if (this.driftCharge >= 1.45) this.driftTier = 3;
        else if (this.driftCharge >= 0.78) this.driftTier = 2;
        else if (this.driftCharge >= 0.32) this.driftTier = 1;
        if (this.driftTier > prevTier && this.driftTier > 0) {
          events.onDriftTierUp?.(this.driftTier as 1 | 2 | 3);
        }
      } else {
        // Holding space on straight waiting for steer input: normal gentle steer
        turnRate = this.steerSmooth * 0.9 * handling;
        this.slipAngle = THREE.MathUtils.lerp(this.slipAngle, 0, Math.min(1, dt * 10));
      }
    } else {
      // Released DRIFT -> Fire Explosive Blue/Orange/Gold Mini-Turbo straight down the exit line!
      if (this.isDrifting && this.driftTier > 0) {
        const tier = this.driftTier as 1 | 2 | 3;
        this.boostTimer = tier === 3 ? 1.95 : tier === 2 ? 1.3 : 0.78;
        this.boostStrength = boostAdd * (tier === 3 ? 1.38 : tier === 2 ? 1.0 : 0.72);
        if (tier >= 2) this.runGoldBoosts += 1;
        this.nitro = Math.min(100, this.nitro + tier * 12);
        this.squash = 0.34;
        events.onTurboRelease?.(tier);
      }
      this.isDrifting = false;
      this.driftDir = 0;
      this.driftCharge = 0;
      this.driftTier = 0;

      // Smooth, predictable grip steering for straights & traffic weaving
      turnRate = this.steerSmooth * (this.airborn ? AIR_STEER : 0.78) * handling;
      this.slipAngle = THREE.MathUtils.lerp(this.slipAngle, this.steerSmooth * 0.05, Math.min(1, dt * 11));
    }

    // Corner assist (see CORNER_ASSIST_MAX_RATE): aim at a point on the road a short way ahead, on the
    // player's own line (eased a little toward the middle), so it never cuts into the inside wall.
    let cornerSpeedCap = Infinity;
    this.cornerAssist = 0;
    if (this.cornerAssistEnabled && !this.airborn && this.speed > 8) {
      const look = Math.min(28, 12 + this.speed * 0.32);
      const ahead = track.sampleAtS(this.trackS + look);
      const aimLat = this.lateral * 0.7;
      const dx = ahead.pos.x + ahead.right.x * aimLat - this.x;
      const dz = ahead.pos.z + ahead.right.z * aimLat - this.z;
      const dist = Math.max(4, Math.hypot(dx, dz));
      const alpha = wrapAngle(Math.atan2(dx, dz) - this.travelYaw);
      const need = (2 * this.speed * Math.sin(alpha)) / dist; // rad/s, + = left
      const dir = Math.sign(need);
      const natural = (this.isDrifting ? 1.18 : 0.78) * handling;
      const intoCorner = this.isDrifting
        ? this.driftDir === dir && this.steerSmooth * this.driftDir > -0.25
        : this.steerSmooth * dir > 0.3;
      if (intoCorner && Math.abs(need) > natural * 0.85 && Math.abs(need) > turnRate * dir) {
        const maxAssistRate = CORNER_ASSIST_MAX_RATE * Math.max(1, this.speed / 28);
        turnRate = dir * Math.min(Math.abs(need), maxAssistRate);
        this.cornerAssist = Math.min(1, Math.abs(need) / natural - 0.85);
        // Speed at which the car's own steering would almost manage this bend.
        cornerSpeedCap = Math.max(baseTopSpeed * CORNER_ASSIST_MIN_SPEED, (this.speed * natural * 1.25) / Math.abs(need));
      }
    }

    // Apply clean, predictable angular rotation to travelYaw!
    this.travelYaw = wrapAngle(this.travelYaw + turnRate * dt);
    this.heading = wrapAngle(this.travelYaw + this.slipAngle);

    // Momentum-preserving Arcade Speed (drifting carries extra flow speed, capped so maxed supercars stay human-playable!)
    const nitroAdd = this.isUsingNitro ? (14.0 + upgrades.engine * 0.65) * mapSpeed : 0;
    const turboAdd = this.boostTimer > 0 ? this.boostStrength : 0;
    const driftFlowBonus = this.isDrifting ? 2.4 : 0;
    const maxPlayableSpd = 70 * mapSpeed;
    const targetSpd = input.brake
      ? baseTopSpeed * 0.35
      : Math.min(cornerSpeedCap, maxPlayableSpd, baseTopSpeed + Math.max(turboAdd, nitroAdd) + driftFlowBonus);
    const accel = this.isUsingNitro || this.boostTimer > 0 ? 48 : input.brake ? 42 : 24 + upgrades.engine * 1.6;

    if (this.speed < targetSpd) this.speed = Math.min(targetSpd, this.speed + accel * dt);
    else {
      const decel = input.brake ? 42 : Math.max(12, (this.speed - targetSpd) * 2.2);
      this.speed = Math.max(targetSpd, this.speed - decel * dt);
    }

    // Move smoothly along travelYaw (100% predictable â€” NEVER snaps sideways into walls!)
    this.vx = Math.sin(this.travelYaw) * this.speed;
    this.vz = Math.cos(this.travelYaw) * this.speed;
    this.x += this.vx * dt;
    this.z += this.vz * dt;

    // Exact monotonic spline projection
    const prevS = this.trackS;
    const proj = track.project(this.x, this.z, this.trackS);
    this.trackS = proj.sample.s;
    this.lateral = proj.lateral;
    if (track.closedLoop) {
      if (this.trackS > track.totalLength * 0.4 && this.trackS < track.totalLength * 0.78) {
        this.lapHalfwayPassed = true;
      }
      if (prevS > track.totalLength * 0.85 && this.trackS < track.totalLength * 0.15) {
        if (order.isEndless) {
          this.lapsCompleted += 1;
          this.runCoins += 60;
          this.liveScore += 400;
          this.hp = Math.min(this.maxHp, this.hp + 20);
          track.resetCollectibles();
          events.onLapComplete?.(this.lapsCompleted);
        } else if (this.lapHalfwayPassed) {
          this.lapsCompleted += 1;
          const targetLaps = order.lapsToWin ?? 1;
          if (this.lapsCompleted >= targetLaps) {
            this.finished = true;
            this.finishSlideTimer = 0;
            this.progress = 1;
            events.onFinish?.();
          } else {
            this.lapHalfwayPassed = false;
            track.resetCollectibles();
            events.onLapComplete?.(this.lapsCompleted);
          }
        }
      }
      if (!this.finished) {
        this.progress = this.trackS / track.totalLength;
      }
    } else {
      this.progress = THREE.MathUtils.clamp(this.trackS / track.finishS, 0, 1);
    }

    const roadYaw = Math.atan2(proj.sample.tangent.x, proj.sample.tangent.z);
    const yawDiff = wrapAngle(roadYaw - this.travelYaw);

    // Prevent driving backwards (> 95 deg off track)
    if (Math.abs(yawDiff) > 1.52) {
      this.travelYaw = wrapAngle(roadYaw - Math.sign(yawDiff) * 1.52);
      this.heading = wrapAngle(this.travelYaw + this.slipAngle);
    }

    // SMOOTH GLIDING GUARDRAIL CONTAINMENT (ZERO pinball rebound & keeps angled drift nose inside rail!)
    const maxLat = track.halfWidth - 1.75;
    let extraCargoJolt = 0;
    if (Math.abs(this.lateral) > maxLat) {
      const sign = Math.sign(this.lateral);
      this.lateral = sign * maxLat;
      this.x = proj.sample.pos.x + proj.sample.right.x * this.lateral;
      this.z = proj.sample.pos.z + proj.sample.right.z * this.lateral;

      // Measure how hard the nose actually hit the rail (0 = gentle parallel rub, 1 = head-on angled slam!)
      const vOut = this.vx * proj.sample.right.x + this.vz * proj.sample.right.z;
      if (vOut * sign > 0) {
        const impactSpd = Math.abs(vOut);
        // Smoothly steer travelYaw parallel to the guardrail (NO bounce into the opposite wall!)
        this.travelYaw = wrapAngle(this.travelYaw + wrapAngle(roadYaw - this.travelYaw) * Math.min(1, dt * 16));
        this.heading = wrapAngle(this.travelYaw + this.slipAngle);
        this.speed = Math.max(12, this.speed * (1 - Math.min(0.28, impactSpd * 0.012)));

        if (this.wallScrapeCooldown <= 0 && impactSpd > 5.0) {
          this.wallScrapeCooldown = 0.42;
          const intensity = Math.min(1, impactSpd / 18);
          extraCargoJolt += -sign * Math.min(14, impactSpd * 0.85);
          this.impactWobbleTimer = 1.4;
          events.onWallScrape?.(this.x, this.y + 0.7, this.z, intensity);
          // Genuine angled guardrail slams consistently knock off 1 box on every circuit.
          if (impactSpd > 8.5) {
            const dmg = Math.min(12, 4 + (impactSpd - 8) * 0.75) * armorDamageScale;
            this.applyDamage(dmg, impactSpd > 10.5, events);
            if (this.truckExploded || this.cargoSpilled) return;
          }
        }
      }
    }

    // The broken span has a fixed landing. Boost changes the flight time, never the runout.
    const jump = track.bridgeJump;
    if (jump) {
      const along = this.trackS - jump.lip;
      const prevY = this.y;
      this.y = jumpHeight(along);
      if (prevS < jump.lip && along >= 0) {
        this.airborn = true;
        // Guide the launch toward the landing, preserving the player's line and air steering.
        const target = track.sampleAtS(jump.landing);
        const lane = this.lateral * 0.75;
        const aim = Math.atan2(target.pos.x + target.right.x * lane - this.x,
          target.pos.z + target.right.z * lane - this.z);
        this.travelYaw = wrapAngle(aim + THREE.MathUtils.clamp(wrapAngle(this.travelYaw - aim), -0.07, 0.07));
        this.heading = wrapAngle(this.travelYaw + this.slipAngle);
        this.stuntMeter = Math.min(1, this.stuntMeter + 0.45);
        events.onRampLaunch?.();
      }
      if (this.airborn && this.trackS >= jump.landing) {
        this.airborn = false;
        const impact = THREE.MathUtils.clamp(this.speed * 0.45, 8, 17);
        this.squash = THREE.MathUtils.clamp(impact / 13, 0.28, 1);
        extraCargoJolt += (Math.random() - 0.5) * impact * 0.75;
        events.onLand?.(impact);
      }
      this.vy = this.airborn || this.y > 0 ? (this.y - prevY) / Math.max(dt, 1e-5) : 0;
    }

    // Boost Pads
    for (const bp of track.boostPads) {
      if (bp.cooldown > 0) continue;
      const ds = Math.abs(this.trackS - bp.s);
      const wrapDs = track.closedLoop ? Math.min(ds, track.totalLength - ds) : ds;
      if (
        wrapDs < bp.length * 0.55 &&
        Math.abs(this.lateral - bp.lateralOffset) < bp.halfWidth + 1.0
      ) {
        bp.cooldown = 1.5;
        this.boostTimer = Math.max(this.boostTimer, 1.25);
        this.boostStrength = Math.max(this.boostStrength, boostAdd * 1.15);
        this.nitro = Math.min(100, this.nitro + 22);
        events.onBoostPad?.();
      }
    }

    // Collectible Glowing Nitro Canisters
    for (const np of track.nitroPickups) {
      if (!np.alive) continue;
      const ds = Math.abs(np.s - this.trackS);
      if (ds > 8.5 && (!track.closedLoop || track.totalLength - ds > 8.5)) continue;
      const dx = np.x - this.x;
      const dz = np.z - this.z;
      if (dx * dx + dz * dz < 3.1 * 3.1) {
        track.collectNitro(np);
        this.nitro = Math.min(100, this.nitro + 48);
        this.boostTimer = Math.max(this.boostTimer, 1.05);
        this.boostStrength = Math.max(this.boostStrength, boostAdd * 1.1);
        this.runCoins += 5;
        events.onNitroPickup?.(np);
      }
    }

    // Live AI Traffic Collisions + Near-Miss x2 Overtake Bar
    const trafficRes = traffic.checkPlayerInteractions(this.x, this.y, this.z, this.speed);
    if (trafficRes.nearMiss) {
      this.runNearMisses += 1;
      this.overtakeMeter = Math.min(1, this.overtakeMeter + 0.55);
      this.nitro = Math.min(100, this.nitro + 18);
      const bonus = 45 * Math.max(1, Math.min(4, this.styleMultiplier));
      const nearMissCash = 5 + Math.min(8, this.styleMultiplier * 2);
      this.runCoins += nearMissCash;
      this.liveScore += bonus;
      if (this.isDrifting) this.driftCharge += 0.35;
      events.onTrafficNearMiss?.(trafficRes.nearMiss.x, 1.8, trafficRes.nearMiss.z, nearMissCash);
    }
    if (trafficRes.hit && this.trafficHitCooldown <= 0) {
      this.trafficHitCooldown = 0.65;
      const nx = trafficRes.hit.pushX;
      const nz = trafficRes.hit.pushZ;
      this.x += nx * 1.25;
      this.z += nz * 1.25;
      // Re-clamp inside guardrails so traffic knockback can NEVER shove the truck through a rail!
      const afterHit = track.project(this.x, this.z, this.trackS);
      if (Math.abs(afterHit.lateral) > maxLat) {
        const clampedLat = Math.sign(afterHit.lateral) * maxLat;
        this.lateral = clampedLat;
        this.x = afterHit.sample.pos.x + afterHit.sample.right.x * clampedLat;
        this.z = afterHit.sample.pos.z + afterHit.sample.right.z * clampedLat;
      }
      this.speed = Math.max(10, this.speed * 0.62);
      // True right vector = (-cos(heading), sin(heading)) = (-fz, fx)!
      const trueRightX = -Math.cos(this.heading);
      const trueRightZ = Math.sin(this.heading);
      extraCargoJolt += (nx * trueRightX + nz * trueRightZ) * 7.5 + (Math.random() - 0.5) * 3;
      this.impactWobbleTimer = 1.4;
      events.onTrafficHit?.(trafficRes.hit.x, 1.2, trafficRes.hit.z);
      this.applyDamage(15 * armorDamageScale, true, events);
      if (this.truckExploded || this.cargoSpilled) return;
    }
    if (trafficRes.startledPed) {
      events.onPedestrianStartle?.(trafficRes.startledPed.x, 2.0, trafficRes.startledPed.z);
    }

    // Coins
    for (const c of track.coins) {
      if (!c.alive) continue;
      const ds = Math.abs(c.s - this.trackS);
      if (ds > 8.5 && (!track.closedLoop || track.totalLength - ds > 8.5)) continue;
      const dx = c.x - this.x;
      const dz = c.z - this.z;
      if (Math.abs(this.y + 1.05 - c.y) < 1.8 && dx * dx + dz * dz < 2.9 * 2.9) {
        track.collectCoin(c);
        this.coinStreak += 1;
        this.coinStreakTimer = 2.2;
        const val = 1 + (this.coinStreak >= 6 ? 1 : 0);
        this.runCoins += val;
        this.runCoinsCollected += 1;
        this.liveScore += (6 + Math.min(14, this.coinStreak)) * this.styleMultiplier;
        events.onCoin?.(c.x, c.y, c.z, this.coinStreak);
      }
    }

    // Destructible Smash Props
    const hasSmashArmor = this.boostTimer > 0 || this.isUsingNitro || this.isDrifting || order.isSmashRush;
    for (const p of track.smashes) {
      if (!p.alive) continue;
      const ds = Math.abs(p.s - this.trackS);
      if (ds > 8.5 && (!track.closedLoop || track.totalLength - ds > 8.5)) continue;
      const dx = p.x - this.x;
      const dz = p.z - this.z;
      const hitR = p.radius + 1.25;
      if (dx * dx + dz * dz < hitR * hitR && this.y < 1.9) {
        track.smashProp(p);
        this.runSmashes += 1;
        this.smashCombo += 1;
        this.smashComboTimer = 2.6;
        this.overtakeMeter = Math.min(1, this.overtakeMeter + 0.16);
        const cash = (p.kind === 'fruit' ? 3 : p.kind === 'box' ? 2 : 1) + Math.min(3, Math.floor(this.smashCombo / 2));
        this.runCoins += cash;
        this.liveScore += (15 + Math.min(25, this.smashCombo * 4)) * this.styleMultiplier;
        if (!hasSmashArmor) {
          this.speed = Math.max(14, this.speed * 0.94);
          extraCargoJolt += (Math.random() - 0.5) * 5.5;
        }
        events.onSmash?.(p, this.smashCombo, cash);
      }
    }

    // Live Curved Multiplier Bars
    this.overtakeMeter = Math.max(0, this.overtakeMeter - 0.13 * dt);
    this.stuntMeter = Math.max(0, this.stuntMeter - 0.15 * dt);
    if (this.speed > baseTopSpeed * 0.85) this.speedMeter = Math.min(1, this.speedMeter + 0.26 * dt);
    else this.speedMeter = Math.max(0, this.speedMeter - 0.22 * dt);

    this.styleMultiplier =
      1 +
      (this.overtakeMeter >= 0.45 ? 1 : 0) +
      (this.stuntMeter >= 0.45 ? 2 : 0) +
      (this.speedMeter >= 0.45 ? 3 : 0);

    if (this.speed > 16) this.liveScore += this.speed * dt * 0.45 * this.styleMultiplier;

    // Clean, smooth centrifugal G-force (clamped turnJerk so micro-dt changes NEVER cause chassis vibration!)
    const rawTurnJerk = dt > 1e-4 ? (turnRate - this.prevTurnRate) / dt : 0;
    const turnJerk = THREE.MathUtils.clamp(rawTurnJerk, -6, 6);
    this.prevTurnRate = turnRate;
    // Normalize speed for steady cornering sway so boosts, nitro, and faster supercars
    // make the stack visibly lean without unfairly dropping boxes on clean turns with zero crashes.
    const effectiveCornerSpd = Math.min(this.speed, 28);
    const effectiveTurn = THREE.MathUtils.clamp(turnRate, -1.65, 1.65);
    const smoothLatG = -(effectiveTurn * effectiveCornerSpd * 0.34);
    const centrifugalG = smoothLatG * CARGO_STEADY_G - turnJerk * 0.22 + extraCargoJolt;

    // Silky, vibration-free body roll driven ONLY by smooth lateral cornering G (never noisy jerk/jolts!)
    this.bodyRoll = THREE.MathUtils.lerp(
      this.bodyRoll,
      THREE.MathUtils.clamp(-smoothLatG * 0.011, -0.15, 0.15),
      Math.min(1, dt * 7),
    );

    // Update Chaotic Coupled Multi-Link Cargo Pendulum!
    this.updateCargoChain(dt, centrifugalG, 0, cargo, strapStability, order, events, false);

    if (!track.closedLoop && this.trackS >= track.finishS) {
      this.finished = true;
      this.finishSlideTimer = 0;
      events.onFinish?.();
    }
  }

  private updateCargoChain(
    dt: number,
    latG: number,
    fwdG: number,
    cargo: CargoDef,
    strapStability: number,
    _order: OrderDef,
    events: PhysicsEvents,
    safeMode: boolean,
  ): void {
    const wobbleMult = cargo.wobble / strapStability;
    // The lean at the top is the sum of every box's lean, so share the push out over tall stacks.
    const stackShare = Math.min(1, 7 / Math.max(1, this.cargoLinks.length));
    let maxDanger = 0;
    let topIdx = -1;

    for (let i = 0; i < this.cargoLinks.length; i++) {
      const link = this.cargoLinks[i];
      if (!link.attached) continue;
      topIdx = i;

      const parentOx = i === 0 ? 0 : this.cargoLinks[i - 1].ox;
      const parentOz = i === 0 ? 0 : this.cargoLinks[i - 1].oz;

      // Tuned for a 7-high stack; taller stacks (the 10 pizzas) spread the same sway over more boxes
      // instead of the top ones being thrown much harder.
      const level = (i * 6) / Math.max(6, this.cargoLinks.length - 1);
      const heightFactor = 1 + level * 0.28;
      const springK = Math.max(12, 28 - level * 1.9) * (this.isDrifting ? 0.88 : 1.18);
      const damp = Math.max(2.6, 4.6 - level * 0.2);

      const relX = link.ox - parentOx;
      const relZ = link.oz - parentOz;
      const toppleX = relX * 4.4 * wobbleMult;
      const rattle = Math.sin(this.runTime * (6.5 + i * 1.4) + i) * Math.min(1, this.speed / 30) * 0.28;

      const accX = latG * 0.31 * heightFactor * wobbleMult * stackShare + rattle + (parentOx - link.ox) * springK + toppleX - link.vx * damp;
      const accZ = fwdG * 0.32 * heightFactor * wobbleMult + (parentOz - link.oz) * (springK * 1.15) - link.vz * (damp * 1.2);

      link.vx += accX * dt;
      link.vz += accZ * dt;
      link.ox += link.vx * dt;
      link.oz += link.vz * dt;
      link.oz = THREE.MathUtils.clamp(link.oz, -0.42, 0.3);

      link.rotZ = THREE.MathUtils.clamp(-relX * 0.68 - link.ox * 0.14, -0.82, 0.82);
      link.rotX = THREE.MathUtils.clamp(relZ * 0.5, -0.42, 0.42);

      const dropLimit = 1.5 + (i === 0 ? 0.45 : 0);
      const danger = Math.abs(link.ox) / dropLimit;
      if (danger > maxDanger) maxDanger = danger;
    }

    this.stability = THREE.MathUtils.clamp(1 - Math.max(0, maxDanger - 0.22) / 0.78, 0, 1);
    if (safeMode || topIdx < 0) return;

    const topLink = this.cargoLinks[topIdx];
    const dropLimit = 1.5 + (topIdx === 0 ? 0.45 : 0);
    // Only drop from sway overflow if an actual impact/scrape destabilized the stack (never on clean turns).
    if (Math.abs(topLink.ox) >= dropLimit && this.impactWobbleTimer > 0 && this.boxDropCooldown <= 0) {
      this.topDangerTimer += dt;
      this.wasInDanger = true;
      if (this.topDangerTimer >= CARGO_DROP_GRACE) {
        this.topDangerTimer = 0;
        this.dropTopBox(events);
      }
    } else {
      if (this.wasInDanger && this.stability > 0.48) {
        this.wasInDanger = false;
        this.runCoins += 15;
        this.stuntMeter = Math.min(1, this.stuntMeter + 0.35);
        events.onClutchSave?.();
      }
      this.topDangerTimer = Math.max(0, this.topDangerTimer - dt * 3.5);
    }
  }
}
