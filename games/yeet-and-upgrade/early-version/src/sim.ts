/**
 * Gameplay physics for one launch. The player is a single point-mass "core" so outcomes stay
 * fair and tunable; the floppy ragdoll in ragdoll.ts is purely cosmetic and follows this core.
 * Units: meters, seconds, y up, ground at y = 0. No DOM access (headless-tunable).
 */
import { GRAVITY, ROCKET_ANGLE, zoneIndexAt, type Stats } from './config.ts';
import { makeRng } from './rng.ts';

export type PropKind = 'trampoline' | 'coin' | 'mud' | 'umbrella' | 'fan' | 'grill' | 'gull' | 'balloon';

export interface Prop {
  kind: PropKind;
  x: number;
  y: number;
  w: number;
  h: number;
  used: boolean;
  value: number;
  phase: number;
}

export type SimEventType = PropKind | 'impact' | 'stop' | 'zone' | 'fuelOut' | 'liftoff';

export interface SimEvent {
  type: SimEventType;
  x: number;
  y: number;
  power: number;
}

export const PLAYER_R = 0.55;
export const LAUNCH_ORIGIN = { x: 0, y: 1.9 };
const STOP_SPEED = 0.9;
const STOP_HOLD = 0.3;
const MAX_RUN_TIME = 150;

export class Run {
  readonly stats: Stats;
  x = LAUNCH_ORIGIN.x;
  y = LAUNCH_ORIGIN.y;
  vx = 0;
  vy = 0;
  /** Acceleration applied in the last step (felt by the ragdoll). */
  accX = 0;
  accY = 0;
  fuel = 0;
  fuelMax = 0;
  thrusting = false;
  launched = false;
  onGround = false;
  done = false;
  time = 0;
  maxX = 0;
  maxY = 0;
  coinCash = 0;
  coinsCollected = 0;
  combo = 0;
  zone = 0;
  impacts = 0;
  props: Prop[] = [];
  events: SimEvent[] = [];
  private comboTimer = 0;
  private stopTimer = 0;
  private genX = 14;
  private readonly rng: () => number;

  constructor(stats: Stats, seed: number) {
    this.stats = stats;
    this.rng = makeRng(seed);
    this.ensureProps();
  }

  launch(angle: number, power01: number, boost: number): void {
    const speed = this.stats.launchSpeed * (0.35 + 0.65 * power01) * boost;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.fuelMax = this.stats.fuel * (boost > 1 ? 1.5 : 1);
    this.fuel = this.fuelMax;
    this.launched = true;
    this.events.push({ type: 'liftoff', x: this.x, y: this.y, power: speed });
  }

  get distance(): number {
    return Math.max(0, this.x);
  }

  step(dt: number, thrustHeld: boolean): void {
    if (!this.launched || this.done) return;
    const s = this.stats;
    this.time += dt;
    this.ensureProps();

    let ax = 0;
    let ay = -GRAVITY;

    this.thrusting = thrustHeld && this.fuel > 0;
    if (this.thrusting) {
      ax += Math.cos(ROCKET_ANGLE) * s.thrust;
      ay += Math.sin(ROCKET_ANGLE) * s.thrust;
      this.fuel -= dt;
      if (this.fuel <= 0) {
        this.fuel = 0;
        this.events.push({ type: 'fuelOut', x: this.x, y: this.y, power: 0 });
      }
    }

    // Tie wings: cancel part of gravity while falling fast enough, and trade descent for forward speed.
    if (!this.onGround && this.vy < 0 && s.lift > 0) {
      const f = Math.min(1, Math.max(0, this.vx / 25));
      ay += GRAVITY * s.lift * f;
      ax += -this.vy * s.lift * 0.22 * f;
    }

    const sp = Math.hypot(this.vx, this.vy);
    ax -= s.drag * sp * this.vx;
    ay -= s.drag * sp * this.vy;

    ay += this.interactProps(dt);

    this.vx += ax * dt;
    this.vy += ay * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.accX = ax;
    this.accY = ay;

    // Ground contact: bounce while falling hard, otherwise skid with friction.
    if (this.y <= PLAYER_R) {
      this.y = PLAYER_R;
      if (this.vy < -5) {
        this.impacts++;
        this.events.push({ type: 'impact', x: this.x, y: 0, power: -this.vy });
        this.vy = -this.vy * s.restitution;
        this.vx *= 0.9;
        if (this.vy < 3) this.vy = 0;
      } else {
        this.vy = 0;
      }
    }
    this.onGround = this.y <= PLAYER_R + 1e-4 && this.vy <= 0;
    if (this.onGround) {
      const decel = s.friction * GRAVITY * dt;
      this.vx = Math.abs(this.vx) <= decel ? 0 : this.vx - Math.sign(this.vx) * decel;
    }

    this.maxX = Math.max(this.maxX, this.x);
    this.maxY = Math.max(this.maxY, this.y);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    const z = zoneIndexAt(this.x);
    if (z > this.zone) {
      this.zone = z;
      this.events.push({ type: 'zone', x: this.x, y: this.y, power: z });
    }

    if (this.onGround && Math.abs(this.vx) < STOP_SPEED && !this.thrusting) {
      this.stopTimer += dt;
      if (this.stopTimer >= STOP_HOLD) this.finish();
    } else {
      this.stopTimer = 0;
    }
    if (this.time > MAX_RUN_TIME) this.finish();
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    this.vx = 0;
    this.events.push({ type: 'stop', x: this.x, y: this.y, power: 0 });
  }

  /** Applies prop effects; returns any extra vertical acceleration (fans). */
  private interactProps(dt: number): number {
    let extraAy = 0;
    const px = this.x;
    const py = this.y;
    for (const p of this.props) {
      if (p.kind === 'gull') p.x -= 3 * dt;
      if (p.used && p.kind !== 'fan') continue;
      if (p.x > px + 4 || p.x + p.w < px - 4) continue;

      switch (p.kind) {
        case 'coin':
        case 'gull':
        case 'balloon': {
          const r = p.kind === 'coin' ? 0.75 : p.kind === 'gull' ? 0.9 : 1.3;
          const cx = p.x + p.w / 2;
          const cy = p.y;
          if (Math.hypot(px - cx, py - cy) > r + PLAYER_R) break;
          p.used = true;
          if (p.kind === 'coin') {
            this.combo++;
            this.comboTimer = 1.6;
            const value = p.value * Math.min(5, 1 + Math.floor(this.combo / 4));
            this.coinCash += value;
            this.coinsCollected++;
            this.events.push({ type: 'coin', x: cx, y: cy, power: value });
          } else if (p.kind === 'gull') {
            this.vx *= 0.6;
            this.vy = Math.min(this.vy, 0) - 4;
            this.events.push({ type: 'gull', x: cx, y: cy, power: 1 });
          } else {
            this.vy = Math.max(this.vy, 0) + 18;
            this.vx += 2;
            this.events.push({ type: 'balloon', x: cx, y: cy, power: 1 });
          }
          break;
        }
        case 'trampoline':
        case 'umbrella': {
          const top = p.h;
          const inX = px > p.x - 0.2 && px < p.x + p.w + 0.2;
          if (!inX || this.vy >= 0) break;
          if (py - PLAYER_R > top || py < top - 1.2) break;
          p.used = true;
          const mult = p.kind === 'umbrella' ? 1.2 : 1.05;
          const min = p.kind === 'umbrella' ? 20 : 15;
          this.vy = Math.max(-this.vy * mult, min);
          this.vx = this.vx * 1.02 + (p.kind === 'umbrella' ? 5 : 3);
          this.y = top + PLAYER_R;
          this.events.push({ type: p.kind, x: px, y: top, power: this.vy });
          break;
        }
        case 'mud': {
          if (px < p.x || px > p.x + p.w || py > PLAYER_R + 0.35) break;
          p.used = true;
          this.vx *= 0.3;
          this.vy = 0;
          this.events.push({ type: 'mud', x: px, y: 0, power: 1 });
          break;
        }
        case 'fan': {
          if (px < p.x - 0.5 || px > p.x + p.w + 0.5 || py > p.h) break;
          extraAy += 60 * (1 - py / p.h) + 10;
          if (!p.used) {
            p.used = true;
            this.events.push({ type: 'fan', x: px, y: py, power: 1 });
          }
          break;
        }
        case 'grill': {
          if (px < p.x - PLAYER_R || px > p.x + p.w + PLAYER_R || py - PLAYER_R > p.h) break;
          p.used = true;
          this.vx += 16;
          this.vy = Math.max(this.vy, 0) + 20;
          this.events.push({ type: 'grill', x: p.x + p.w / 2, y: p.h, power: 1 });
          break;
        }
      }
    }
    return extraAy;
  }

  private ensureProps(): void {
    // Drop props far behind to keep the per-step loop short.
    if (this.props.length > 80) {
      const cutoff = this.x - 120;
      this.props = this.props.filter((p) => p.x + p.w > cutoff);
    }
    while (this.genX < this.x + 400) {
      this.spawnAt(this.genX);
      this.genX += 9 + this.rng() * 16 + this.genX * 0.012;
    }
  }

  private spawnAt(x: number): void {
    const z = zoneIndexAt(x);
    const r = this.rng;
    const table: [PropKind, number][] = [
      ['trampoline', 3],
      ['coin', 4],
    ];
    if (z >= 1) table.push(['mud', 1.2], ['umbrella', 2]);
    if (z >= 2) table.push(['fan', 2]);
    if (z >= 3) table.push(['grill', 2], ['gull', 2]);
    if (z >= 4) table.push(['balloon', 2.5]);
    const total = table.reduce((a, [, w]) => a + w, 0);
    let pick = r() * total;
    let kind: PropKind = 'coin';
    for (const [k, w] of table) {
      pick -= w;
      if (pick <= 0) {
        kind = k;
        break;
      }
    }

    const base = { used: false, value: 0, phase: r() * Math.PI * 2 };
    const coinValue = 2 + Math.floor(x / 120);
    switch (kind) {
      case 'coin': {
        const h = 2.5 + r() * Math.min(70, 6 + x * 0.03);
        const n = 4 + Math.floor(r() * 3);
        const arc = r() * 3;
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1) - 0.5;
          this.props.push({ ...base, kind: 'coin', x: x + i * 2.6, y: h + arc * (1 - 4 * t * t), w: 0, h: 0, value: coinValue });
        }
        break;
      }
      case 'trampoline':
        this.props.push({ ...base, kind, x, y: 0, w: 3, h: 0.75 });
        break;
      case 'umbrella':
        this.props.push({ ...base, kind, x, y: 0, w: 3.4, h: 2.7 });
        break;
      case 'mud':
        this.props.push({ ...base, kind, x, y: 0, w: 7, h: 0.2 });
        break;
      case 'fan':
        this.props.push({ ...base, kind, x, y: 0, w: 2.4, h: 32 });
        break;
      case 'grill':
        this.props.push({ ...base, kind, x, y: 0, w: 1.6, h: 1.1 });
        break;
      case 'gull':
        this.props.push({ ...base, kind, x, y: 4 + r() * Math.min(40, 8 + x * 0.015), w: 0, h: 0 });
        break;
      case 'balloon':
        this.props.push({ ...base, kind, x, y: 3 + r() * Math.min(40, 8 + x * 0.012), w: 0, h: 0 });
        break;
    }
  }
}

export interface Payout {
  distanceCash: number;
  heightCash: number;
  coinCash: number;
  total: number;
}

export function computePayout(run: Run): Payout {
  const m = run.stats.cashMult;
  const distanceCash = Math.round(run.maxX * 0.35 * m);
  const heightCash = Math.round(run.maxY * 0.2 * m);
  const coinCash = Math.round(run.coinCash * m);
  return { distanceCash, heightCash, coinCash, total: distanceCash + heightCash + coinCash };
}
