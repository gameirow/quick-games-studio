/**
 * Cosmetic Verlet ragdoll simulated in the core body's local frame (pelvis pinned at origin).
 * Each limb feels gravity minus the core's acceleration plus airflow, so limbs trail and flail
 * when launched, and sprawl on the ground on landing. It never affects gameplay.
 */
import { GRAVITY } from './config.ts';

export const P = {
  pelvis: 0,
  chest: 1,
  head: 2,
  lElbow: 3,
  lHand: 4,
  rElbow: 5,
  rHand: 6,
  lKnee: 7,
  lFoot: 8,
  rKnee: 9,
  rFoot: 10,
} as const;

/** Sitting-in-chair pose, meters, local frame (x forward, y up). */
const SIT_POSE: [number, number][] = [
  [0, 0],
  [-0.04, 0.55],
  [-0.02, 0.93],
  [0.16, 0.3],
  [0.38, 0.4],
  [0.1, 0.28],
  [0.33, 0.36],
  [0.42, 0.06],
  [0.44, -0.38],
  [0.38, 0.02],
  [0.4, -0.4],
];

interface Stick {
  a: number;
  b: number;
  len: number;
  k: number;
}

const STICKS: Stick[] = [
  { a: P.pelvis, b: P.chest, len: 0.55, k: 1 },
  { a: P.chest, b: P.head, len: 0.38, k: 1 },
  { a: P.chest, b: P.lElbow, len: 0.3, k: 1 },
  { a: P.lElbow, b: P.lHand, len: 0.28, k: 1 },
  { a: P.chest, b: P.rElbow, len: 0.3, k: 1 },
  { a: P.rElbow, b: P.rHand, len: 0.28, k: 1 },
  { a: P.pelvis, b: P.lKnee, len: 0.42, k: 1 },
  { a: P.lKnee, b: P.lFoot, len: 0.44, k: 1 },
  { a: P.pelvis, b: P.rKnee, len: 0.42, k: 1 },
  { a: P.rKnee, b: P.rFoot, len: 0.44, k: 1 },
  // Soft spine brace so the torso folds but doesn't collapse.
  { a: P.pelvis, b: P.head, len: 0.9, k: 0.25 },
];

export class Ragdoll {
  readonly px = new Float32Array(11);
  readonly py = new Float32Array(11);
  private readonly ox = new Float32Array(11);
  private readonly oy = new Float32Array(11);
  private t = 0;

  constructor() {
    this.reset();
  }

  reset(): void {
    for (let i = 0; i < SIT_POSE.length; i++) {
      this.px[i] = this.ox[i] = SIT_POSE[i][0];
      this.py[i] = this.oy[i] = SIT_POSE[i][1];
    }
  }

  /** Soft spring back toward the sitting pose (used while aiming so he stays seated). */
  relaxToPose(k: number): void {
    for (let i = 1; i < SIT_POSE.length; i++) {
      this.px[i] += (SIT_POSE[i][0] - this.px[i]) * k;
      this.py[i] += (SIT_POSE[i][1] - this.py[i]) * k;
    }
  }

  /** React to an instant velocity change of the core (launch, bounce): limbs lag behind it. */
  kick(dvx: number, dvy: number, dt: number): void {
    for (let i = 1; i < 11; i++) {
      this.ox[i] += dvx * dt * 0.35;
      this.oy[i] += dvy * dt * 0.35;
    }
  }

  /** Spin the whole body around the pelvis (cartwheels after blasts and hard tumbles). omega in rad/s, + = counter-clockwise. */
  spinKick(omega: number, dt: number): void {
    for (let i = 1; i < 11; i++) {
      this.ox[i] += this.py[i] * omega * dt;
      this.oy[i] -= this.px[i] * omega * dt;
    }
  }

  /**
   * @param coreY world height of the pelvis (for ground collision)
   * @param flail 0..1 comedic arm/leg flapping intensity
   */
  step(dt: number, accX: number, accY: number, vx: number, vy: number, coreY: number, flail: number): void {
    this.t += dt;
    const sp = Math.hypot(vx, vy);
    let airX = -vx * Math.min(sp * 0.02, 1);
    let airY = -vy * Math.min(sp * 0.02, 1);
    const airMag = Math.hypot(airX, airY);
    if (airMag > 30) {
      airX *= 30 / airMag;
      airY *= 30 / airMag;
    }
    const baseAx = -accX + airX;
    const baseAy = -GRAVITY - accY + airY;
    const dt2 = dt * dt;

    for (let i = 1; i < 11; i++) {
      let ax = baseAx;
      let ay = baseAy;
      if (flail > 0 && (i === P.lHand || i === P.rHand || i === P.lFoot || i === P.rFoot)) {
        const ph = this.t * 17 + i * 1.7;
        ax += Math.sin(ph) * 40 * flail;
        ay += Math.cos(ph * 1.3) * 40 * flail;
      }
      const x = this.px[i];
      const y = this.py[i];
      const nx = x + (x - this.ox[i]) * 0.985 + ax * dt2;
      const ny = y + (y - this.oy[i]) * 0.985 + ay * dt2;
      this.ox[i] = x;
      this.oy[i] = y;
      this.px[i] = nx;
      this.py[i] = ny;
    }

    for (let iter = 0; iter < 5; iter++) {
      for (const s of STICKS) {
        const dx = this.px[s.b] - this.px[s.a];
        const dy = this.py[s.b] - this.py[s.a];
        const d = Math.hypot(dx, dy) || 1e-6;
        const diff = ((d - s.len) / d) * s.k;
        if (s.a === P.pelvis) {
          this.px[s.b] -= dx * diff;
          this.py[s.b] -= dy * diff;
        } else {
          this.px[s.a] += dx * diff * 0.5;
          this.py[s.a] += dy * diff * 0.5;
          this.px[s.b] -= dx * diff * 0.5;
          this.py[s.b] -= dy * diff * 0.5;
        }
      }
      // Ground: keep every joint above world y = 0.06 with sliding friction.
      const floor = -coreY + 0.06;
      for (let i = 1; i < 11; i++) {
        if (this.py[i] < floor) {
          this.py[i] = floor;
          this.ox[i] = this.px[i] - (this.px[i] - this.ox[i]) * 0.6;
        }
      }
    }
    this.px[0] = this.py[0] = 0;
  }
}

/** Loose prop (the ride, the hat) that detaches on a hard hit and tumbles on its own. */
export class LooseChair {
  /** Resting height of the body's center above the ground. */
  readonly ground: number;
  constructor(ground = 0.45) {
    this.ground = ground;
  }
  x = 0;
  y = 0;
  vx = 0;
  vy = 0;
  rot = 0;
  spin = 0;
  attached = true;

  detach(x: number, y: number, vx: number, vy: number): void {
    this.attached = false;
    this.x = x;
    this.y = y;
    this.vx = vx * 0.8 + 3;
    this.vy = Math.abs(vy) * 0.6 + 6;
    this.spin = 9 + Math.random() * 6;
  }

  step(dt: number): void {
    if (this.attached) return;
    this.vy -= GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.rot -= this.spin * dt;
    if (this.y < this.ground) {
      this.y = this.ground;
      if (this.vy < -3) {
        this.vy = -this.vy * 0.45;
        this.spin *= 0.7;
      } else {
        this.vy = 0;
        this.spin *= Math.pow(0.02, dt);
      }
      this.vx *= Math.pow(0.15, dt);
    }
  }
}
