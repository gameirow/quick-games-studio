/**
 * Gameplay physics for one launch. The player is a single point-mass "core" so outcomes stay
 * fair and tunable; the floppy ragdoll in ragdoll.ts is purely cosmetic and follows this core.
 * Units: meters, seconds, y up, ground at y = 0. No DOM access (headless-tunable).
 */
import { ROCKET_ANGLE, SMASH, ZONE_SMASH, gravityAt, zoneIndexAt, type SmashId, type Stats } from './config.ts';
import { makeRng } from './rng.ts';

export type PropKind =
  | 'trampoline'
  | 'coin'
  | 'mud'
  | 'umbrella'
  | 'fan'
  | 'grill'
  | 'gull'
  | 'balloon'
  | 'smash'
  | 'tnt'
  // Phase 2 ground items
  | 'ramp'
  | 'wetfloor'
  | 'meeting'
  | 'sprinkler'
  | 'hedge'
  | 'bouncy'
  | 'jet'
  | 'palm'
  | 'meteor'
  | 'critter'
  // A Mystery Gift floating on your path (cosmetics only)
  | 'gift';

/**
 * People and animals you can bump into. Slapstick only: people topple and get back up, animals
 * are never hurt (pigeons scatter, the dog and the cow happily bounce you along).
 */
export type CritterId = 'coworker' | 'pigeons' | 'dog' | 'jogger' | 'cow' | 'crab' | 'dancer' | 'tourist' | 'alien';

export interface Prop {
  kind: PropKind;
  x: number;
  y: number;
  w: number;
  h: number;
  used: boolean;
  value: number;
  phase: number;
  /** Run time when the prop was triggered (for wobble animations). */
  hitTime: number;
  /** Destructible type (kind 'smash'). */
  smash: SmashId;
  /** Rare 10x-value destructible: the surprise reward. */
  golden: boolean;
  /** TNT: run time it will detonate (lit by a nearby blast), -1 = unlit. */
  fuse: number;
  /** Who is standing there (kind 'critter'). */
  critter: CritterId;
}

export type SimEventType = PropKind | 'domino' | 'juggle' | 'zap' | 'surprise' | 'surpriseEnd' | 'impact' | 'stop' | 'zone' | 'fuelOut' | 'liftoff' | 'perfectBounce' | 'burst' | 'perfectBurst' | 'chute' | 'bubble' | 'rideOff' | 'roll';

/** Launch power inside this band is a PERFECT launch (just under max, so it takes aim). */
export const PERFECT_MIN = 0.86;
export const PERFECT_MAX = 0.95;
/** A press this soon before touching down turns a bounce into a PERFECT bounce. */
export const PERFECT_BOUNCE_WINDOW = 0.22;
/** A press shorter than this is a tap (Coffee Burst); holding longer opens the Golden Parachute. */
export const TAP_MAX = 0.2;
/** Bursting with almost no vertical speed (top of the arc) is a PERFECT BURST. */
export const PERFECT_BURST_VY = 4;
const BURST_ANGLE = 0.5;

export interface SimEvent {
  type: SimEventType;
  x: number;
  y: number;
  power: number;
  prop?: Prop;
}

/**
 * Rare mid-flight surprises. The game picks at most one per run (headless tools leave it off):
 * a goose flock carries you, a UFO beams you up and flings you, a golden cloud rains coins on your
 * path, a coffee drone delivers a refill. Every one of them helps: a surprise is never a penalty.
 */
export type SurpriseId = 'geese' | 'ufo' | 'jackpot' | 'drone';
export const SURPRISES: readonly SurpriseId[] = ['geese', 'ufo', 'jackpot', 'drone'];
/** Seconds each one lasts (the visitor then leaves; drawing follows it for ~2 s more). */
export const SURPRISE_LEN: Record<SurpriseId, number> = { geese: 3.4, ufo: 1.9, jackpot: 3.2, drone: 1.0 };

/**
 * Weather: picked per launch by the game (headless tools leave it clear) and re-rolled when you reach a
 * new day. Every kind helps in its own way: like the surprises, it is never a penalty.
 */
export type WeatherId = 'clear' | 'wind' | 'rain' | 'storm' | 'snow' | 'heat';
export const WEATHERS: readonly WeatherId[] = ['wind', 'rain', 'storm', 'snow', 'heat'];
/** Ground friction multiplier per weather (wet and icy ground slides further). */
const WEATHER_FRICTION: Record<WeatherId, number> = { clear: 1, wind: 1, rain: 0.55, storm: 0.55, snow: 0.4, heat: 1 };

/** A person sent flying: tumbles, bowls over other people, smashes things, lies there, gets back up. */
/** How fast joggers run (m/s). */
const JOG_SPEED = 3.4;

export interface Flung {
  who: CritterId | 'boss' | 'aide';
  /** The bystander's look seed (same person before and after the bump). */
  phase: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  /** Seconds lying on the floor (0 = still tumbling). */
  down: number;
  /** Seconds until the player can kick them again. */
  cool: number;
}
const PEOPLE_KINDS: readonly CritterId[] = ['coworker', 'jogger', 'dancer', 'tourist'];
/** Height of a tumbling person's middle above the ground. */
export const FLUNG_R = 0.35;
const LIE_TIME = 1.3;
export const GET_UP = 0.45;

/** Seasonal switches set by the game at boot (headless tools leave them off). */
export const season = { festive: false };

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
  smashCash = 0;
  smashed = 0;
  perfectBounces = 0;
  perfectLaunch = false;
  /** The ride is still under you (its bonuses apply). A hard non-perfect landing knocks it off. */
  rideOn = true;
  private rollLeft = 0;
  /** Seconds left on a WET FLOOR (no ground friction while > 0). */
  private slick = 0;
  /** People bumped and animals met this run (for feats/stats). */
  critters = 0;
  /** Seconds since the thrust input was last pressed (rising edge). */
  private pressAge = 99;
  private prevHeld = false;
  /** How long the current press has been held, whether it began after the rocket ran dry, and whether we touched down since. */
  private holdTime = 0;
  private pressAfterFuel = false;
  private touchedSincePress = false;
  burstsLeft = 0;
  bursts = 0;
  perfectBursts = 0;
  chuteLeft = 0;
  chuteOpen = false;
  /** Seconds the parachute has been open in total (for stats). */
  chuteUsed = 0;
  explosions = 0;
  /** Explosions in the current chain reaction (resets after a quiet moment). */
  chain = 0;
  maxChain = 0;
  private chainTimer = 0;
  props: Prop[] = [];
  events: SimEvent[] = [];
  /** This run's surprise (set by the game before launch) and the distance it waits for. */
  surprise: SurpriseId | null = null;
  surpriseAt = Infinity;
  /** 0 = waiting, 1 = happening, 2 = over. */
  surpriseState = 0;
  surpriseT = 0;
  /** Where the visitor (geese, UFO, cloud, drone) is, for drawing. */
  actorX = 0;
  actorY = 0;
  private carryVx = 0;
  private carryY = 0;
  /** This run has a Mystery Gift (set by the game), placed once you pass giftAt; giftGot = grabbed. */
  gift = false;
  giftAt = Infinity;
  private giftSpawned = false;
  giftGot = false;
  private comboTimer = 0;
  private stopTimer = 0;
  private genX = 14;
  private readonly rng: () => number;
  /** Separate dice for tumbling people and weather, so they never change which props appear. */
  private readonly dice: () => number;
  /** People currently flying, lying around or back on their feet. */
  flung: Flung[] = [];
  /** People knocked over by other people this run. */
  dominoes = 0;
  weather: WeatherId = 'clear';
  /** Set by the game: the weather may change when a new day starts. */
  weatherShifts = false;
  /** 0..1 strength of the current gust (weather 'wind'), for drawing. */
  gust = 0;
  private zapIn = 3;

  constructor(stats: Stats, seed: number) {
    this.stats = stats;
    this.rng = makeRng(seed);
    this.dice = makeRng((seed ^ 0x5bd1e995) >>> 0);
    this.ensureProps();
  }

  launch(angle: number, power01: number, boost: number): void {
    this.perfectLaunch = power01 >= PERFECT_MIN && power01 <= PERFECT_MAX;
    const speed = this.stats.launchSpeed * (0.35 + 0.65 * power01) * boost * (this.perfectLaunch ? this.stats.perfectMult : 1);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.fuelMax = this.stats.fuel * (boost > 1 ? 1.5 : 1);
    this.fuel = this.fuelMax;
    this.burstsLeft = this.stats.burstCharges;
    this.chuteLeft = this.stats.chuteTime;
    this.rollLeft = this.stats.rideRollTime;
    this.launched = true;
    this.events.push({ type: 'liftoff', x: this.x, y: this.y, power: speed });
  }

  get distance(): number {
    return Math.max(0, this.x);
  }

  step(dt: number, thrustHeld: boolean): void {
    if (this.flung.length) this.stepFlung(dt);
    // Joggers on screen really jog along.
    for (const p of this.props) if (p.kind === 'critter' && p.critter === 'jogger' && !p.used && Math.abs(p.x - this.x) < 90) p.x += JOG_SPEED * dt;
    if (!this.launched || this.done) return;
    const s = this.stats;
    this.time += dt;
    this.ensureProps();

    const g = gravityAt(this.x);
    let ax = 0;
    let ay = -g;

    const pressed = thrustHeld && !this.prevHeld;
    const released = !thrustHeld && this.prevHeld;
    if (pressed) {
      this.pressAge = 0;
      this.holdTime = 0;
      this.pressAfterFuel = this.fuel <= 0;
      this.touchedSincePress = false;
    } else this.pressAge += dt;
    if (thrustHeld) this.holdTime += dt;
    this.prevHeld = thrustHeld;

    // Coffee Burst: a short tap in open air once the rocket is dry. Near the ground a press is a bounce, not a burst.
    if (released && this.pressAfterFuel && this.holdTime < TAP_MAX && !this.touchedSincePress && this.burstsLeft > 0 && this.y > 4 && (this.vy > 0 || this.y / -this.vy > 0.35)) {
      this.burstsLeft--;
      this.bursts++;
      const perfect = Math.abs(this.vy) < PERFECT_BURST_VY;
      const k = s.burstPower * (perfect ? 1.4 : 1);
      this.vx += Math.cos(BURST_ANGLE) * k;
      this.vy = Math.max(this.vy, 0) + Math.sin(BURST_ANGLE) * k;
      let bonus = 0;
      if (perfect) {
        this.perfectBursts++;
        bonus = 3 + Math.floor(this.x / 80);
        this.coinCash += bonus;
      }
      this.events.push({ type: perfect ? 'perfectBurst' : 'burst', x: this.x, y: this.y, power: bonus });
    }

    // Golden Parachute: a fresh press held past a tap, while airborne and with canopy time left.
    const wasOpen = this.chuteOpen;
    this.chuteOpen = thrustHeld && this.pressAfterFuel && this.holdTime >= TAP_MAX && this.chuteLeft > 0 && !this.onGround && (wasOpen || this.vy < 0);
    if (this.chuteOpen) {
      if (!wasOpen) this.events.push({ type: 'chute', x: this.x, y: this.y, power: 1 });
      this.chuteLeft = Math.max(0, this.chuteLeft - dt);
      this.chuteUsed += dt;
      ay += g * 0.8;
      if (this.vy < -3.5) ay += (-3.5 - this.vy) * 5;
      ax += s.chuteSail;
    }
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
    if (!this.onGround && !this.chuteOpen && this.vy < 0 && s.lift > 0) {
      const f = Math.min(1, Math.max(0, this.vx / 25));
      ay += g * s.lift * f;
      ax += -this.vy * s.lift * 0.22 * f;
    }

    // Weather. Wind: tailwind gusts. Heat: warm air slows the fall. Storm: lightning kicks you onward.
    this.gust = 0;
    if (this.weather === 'wind' && !this.onGround) {
      this.gust = Math.max(0, Math.sin(this.time * 1.1 + 0.4));
      ax += this.gust * 6;
      ay += this.gust * 2;
    } else if (this.weather === 'heat' && !this.onGround && this.vy < 0) {
      ay += g * 0.22;
    } else if (this.weather === 'storm' && !this.onGround && this.y > 6) {
      this.zapIn -= dt;
      if (this.zapIn <= 0) {
        this.zapIn = 5 + this.dice() * 5;
        this.vx += 9;
        this.vy = Math.max(this.vy, 0) + 12;
        this.events.push({ type: 'zap', x: this.x, y: this.y, power: 1 });
      }
    }

    const sp = Math.hypot(this.vx, this.vy);
    ax -= s.drag * sp * this.vx;
    ay -= s.drag * sp * this.vy;

    ay += this.interactProps(dt);

    // Surprise: waits until you're well into the flight and coming down, then takes over for a moment.
    if (this.surpriseState === 0 && this.surprise && this.x >= this.surpriseAt && !this.onGround && this.y > 4 && this.vy < 0) this.startSurprise();
    if (this.surpriseState > 0) [ax, ay] = this.surpriseStep(dt, ax, ay);
    if (this.gift && !this.giftSpawned && this.x >= this.giftAt && !this.onGround && this.y > 2) this.spawnGift(g);

    this.vx += ax * dt;
    this.vy += ay * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.accX = ax;
    this.accY = ay;

    // Ground contact: bounce while falling hard, otherwise skid with friction.
    if (this.y <= PLAYER_R) {
      this.y = PLAYER_R;
      this.touchedSincePress = true;
      if (this.vy < -5) {
        this.impacts++;
        if (this.pressAge < PERFECT_BOUNCE_WINDOW && this.vy < -8) {
          // Skill bounce: timed tap keeps all forward speed and springs much higher.
          this.pressAge = 99;
          this.perfectBounces++;
          const bonus = 4 + Math.floor(this.x / 60);
          this.coinCash += bonus;
          this.events.push({ type: 'perfectBounce', x: this.x, y: 0, power: bonus });
          this.vy = -this.vy * Math.min(0.92, s.restitution * 1.35 + 0.1);
          if (this.rideOn && s.rideKick > 0) this.vx += s.rideKick;
          if (s.bubble > 0) this.bubbleBlast();
        } else {
          this.events.push({ type: 'impact', x: this.x, y: 0, power: -this.vy });
          if (this.rideOn && -this.vy > s.rideBreak) {
            this.rideOn = false;
            this.events.push({ type: 'rideOff', x: this.x, y: 0, power: -this.vy });
          }
          this.vy = -this.vy * s.restitution;
          this.vx *= 0.9;
        }
        if (this.vy < 3) this.vy = 0;
      } else {
        this.vy = 0;
      }
    }
    this.onGround = this.y <= PLAYER_R + 1e-4 && this.vy <= 0;
    if (this.onGround) {
      if (this.rideOn && this.rollLeft > 0 && this.vx > 1) {
        if (this.rollLeft === s.rideRollTime) this.events.push({ type: 'roll', x: this.x, y: 0, power: 1 });
        this.rollLeft = Math.max(0, this.rollLeft - dt);
        this.vx += s.rideRoll * dt;
      }
      const decel = s.friction * (this.rideOn ? s.rideSlide : 1) * (this.slick > 0 ? 0.08 : 1) * WEATHER_FRICTION[this.weather] * g * dt;
      this.vx = Math.abs(this.vx) <= decel ? 0 : this.vx - Math.sign(this.vx) * decel;
    }

    if (this.slick > 0) this.slick -= dt;
    this.maxX = Math.max(this.maxX, this.x);
    this.maxY = Math.max(this.maxY, this.y);

    if (this.chainTimer > 0) {
      this.chainTimer -= dt;
      if (this.chainTimer <= 0) this.chain = 0;
    }
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    const z = zoneIndexAt(this.x);
    if (z > this.zone) {
      this.zone = z;
      if (this.weatherShifts) this.weather = z >= 8 || this.dice() < 0.4 ? 'clear' : WEATHERS[Math.floor(this.dice() * WEATHERS.length)];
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

  /** Floats the gift about a second ahead on your path, a little off it: reachable, but you have to go for it. */
  private spawnGift(g: number): void {
    this.giftSpawned = true;
    const t = 1;
    const gy = this.y + this.vy * t - 0.5 * g * t * t + (this.rng() * 4 - 1.2);
    this.props.push({ kind: 'gift', x: this.x + Math.max(this.vx, 10) * t, y: Math.min(this.y + 10, Math.max(1.8, gy)), w: 0, h: 0, used: false, value: 0, phase: 0, hitTime: -1, smash: 'crates', golden: false, fuse: -1, critter: 'pigeons' });
  }

  private startSurprise(): void {
    const id = this.surprise as SurpriseId;
    this.surpriseState = 1;
    this.surpriseT = 0;
    this.carryVx = Math.max(this.vx * 1.3, 30);
    this.carryY = Math.max(this.y + 3, 14);
    this.actorX = this.x;
    this.actorY = this.y;
    this.events.push({ type: 'surprise', x: this.x, y: this.y, power: SURPRISES.indexOf(id) });
    // The jackpot cloud gives a little lift as it arrives.
    if (id === 'jackpot') this.vy = Math.max(this.vy, 5);
    this.rainAcc = 0;
  }

  private rainAcc = 0;
  /** Jackpot: drop a coin right onto the path just ahead (the combo multiplier makes the stream pay big). */
  private rainCoin(dt: number): void {
    this.rainAcc += dt;
    if (this.rainAcc < 0.15) return;
    this.rainAcc -= 0.15;
    const t = 0.3;
    const value = 2 + Math.floor(this.x / 120);
    const y = Math.max(1.4, this.y + this.vy * t - 0.5 * gravityAt(this.x) * t * t);
    this.props.push({ kind: 'coin', x: this.x + this.vx * t, y, w: 0, h: 0, used: false, value, phase: this.surpriseT * 9, hitTime: -1, smash: 'crates', golden: false, fuse: -1, critter: 'pigeons' });
  }

  /** Runs the current surprise; returns the (possibly replaced) acceleration. */
  private surpriseStep(dt: number, ax: number, ay: number): [number, number] {
    const id = this.surprise as SurpriseId;
    const t = (this.surpriseT += dt);
    const len = SURPRISE_LEN[id];
    const active = this.surpriseState === 1;
    if (active && t >= len) {
      this.surpriseState = 2;
      if (id === 'geese') this.vy = Math.max(this.vy, 0) + 7;
      else if (id === 'ufo') {
        this.vx = this.carryVx * 1.2 + 10;
        this.vy = 17;
      } else if (id === 'drone') {
        // The delivery: a big coffee. Rocket refilled (if you have one), a burst back, and a jolt.
        if (this.fuelMax > 0) this.fuel = Math.max(this.fuel, this.fuelMax * 0.6);
        if (this.stats.burstCharges > 0) this.burstsLeft++;
        this.vx += 6;
        this.vy = Math.max(this.vy, 0) + 12;
      }
      this.events.push({ type: 'surpriseEnd', x: this.x, y: this.y, power: SURPRISES.indexOf(id) });
    }
    const k = Math.min(1, t / 0.45);
    const out = Math.max(0, t - len);
    switch (id) {
      case 'geese':
        if (active) {
          this.actorX = this.x - (1 - k) * 14;
          this.actorY = this.y + 1.6 + (1 - k) * 6;
          if (t >= 0.45) {
            // Held by the flock: a steady glide, gently climbing.
            ax = (this.carryVx - this.vx) * 3;
            ay = (this.carryY + (t - 0.45) * 2 - this.y) * 3 - this.vy * 2.4;
          }
        } else {
          this.actorX += 34 * dt;
          this.actorY += 9 * dt;
        }
        break;
      case 'ufo':
        if (active) {
          this.actorX = this.x + 0.2;
          this.actorY = this.y + 3.8 + (1 - k) * 12;
          if (t >= 0.45) {
            // Tractor beam: slow down and float up into it.
            ax = (this.carryVx * 0.5 - this.vx) * 3;
            ay = (3 - this.vy) * 4;
          }
        } else {
          this.actorX += (20 + out * 40) * dt;
          this.actorY += (6 + out * 30) * dt;
        }
        break;
      case 'jackpot':
        if (active && t > 0.2) this.rainCoin(dt);
        this.actorX = this.x + 5 + out * 6;
        this.actorY = this.y + 7 + out * 4;
        break;
      case 'drone':
        if (active) {
          this.actorX = this.x + 0.4 + (1 - k) * 16;
          this.actorY = this.y + 2.6 + (1 - k) * 8;
        } else {
          this.actorX += (this.vx * 0.5 + 6) * dt;
          this.actorY += 12 * dt;
        }
        break;
    }
    return [ax, ay];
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
    const reach = 4 + this.stats.magnet;
    for (const p of this.props) {
      if (p.kind === 'gull') p.x -= 3 * dt;
      if (p.kind === 'tnt' && !p.used && p.fuse >= 0 && this.time >= p.fuse) {
        this.explode(p);
        continue;
      }
      if (p.used && p.kind !== 'fan') continue;
      if (p.x > px + reach || p.x + p.w < px - reach) continue;

      switch (p.kind) {
        case 'gift': {
          if (Math.hypot(px - p.x, py - p.y) > 1.5 + PLAYER_R) break;
          p.used = true;
          p.hitTime = this.time;
          this.giftGot = true;
          this.events.push({ type: 'gift', x: p.x, y: p.y, power: 1 });
          break;
        }
        case 'coin':
        case 'gull':
        case 'balloon': {
          const r = p.kind === 'coin' ? 0.75 + this.stats.magnet : p.kind === 'gull' ? 0.9 : 1.3;
          const cx = p.x + p.w / 2;
          const cy = p.y;
          if (Math.hypot(px - cx, py - cy) > r + PLAYER_R) break;
          p.used = true;
          p.hitTime = this.time;
          if (p.kind === 'coin') {
            this.combo++;
            this.comboTimer = 1.6;
            const boost = cx < this.stats.coinBoostUntil ? this.stats.coinBoostMult : 1;
            const value = Math.round(p.value * Math.min(5, 1 + Math.floor(this.combo / 4)) * this.stats.coinMult * boost);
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
          p.hitTime = this.time;
          const tr = (this.rideOn ? this.stats.rideTramp : 1) * this.stats.springs;
          const mult = (p.kind === 'umbrella' ? 1.2 : 1.05) * tr;
          const min = (p.kind === 'umbrella' ? 20 : 15) * tr;
          this.vy = Math.max(-this.vy * mult, min);
          this.vx = this.vx * 1.02 + (p.kind === 'umbrella' ? 5 : 3);
          this.y = top + PLAYER_R;
          this.events.push({ type: p.kind, x: px, y: top, power: this.vy });
          break;
        }
        case 'mud': {
          if (px < p.x || px > p.x + p.w || py > PLAYER_R + 0.35) break;
          p.used = true;
          p.hitTime = this.time;
          this.vx *= this.rideOn && this.stats.rideMud ? 0.85 : 0.3;
          this.vy = 0;
          this.events.push({ type: 'mud', x: px, y: 0, power: this.rideOn && this.stats.rideMud ? 0 : 1 });
          break;
        }
        case 'fan': {
          if (px < p.x - 0.5 || px > p.x + p.w + 0.5 || py > p.h) break;
          extraAy += 60 * (1 - py / p.h) + 10;
          if (!p.used) {
            p.used = true;
            p.hitTime = this.time;
            this.events.push({ type: 'fan', x: px, y: py, power: 1 });
          }
          break;
        }
        case 'smash': {
          if (px + PLAYER_R < p.x || px - PLAYER_R > p.x + p.w || py - PLAYER_R > p.h) break;
          const speed = Math.hypot(this.vx, this.vy);
          // Crash straight through: a little speed lost, a small hop if landing on top of it.
          if (!(this.rideOn && this.stats.rideSmash)) this.vx *= 0.92;
          if (this.vy < -4 && py > p.h * 0.6) this.vy = -this.vy * 0.35;
          this.combo++;
          this.comboTimer = 1.6;
          this.breakProp(p, Math.min(5, 1 + Math.floor(this.combo / 4)), speed);
          break;
        }
        case 'tnt': {
          if (p.fuse >= 0) break;
          if (px + PLAYER_R < p.x || px - PLAYER_R > p.x + p.w || py - PLAYER_R > p.h) break;
          this.explode(p);
          break;
        }
        case 'ramp': {
          // Kicker ramp: roll or skim into it low and it flicks you up.
          if (p.used || px < p.x || px > p.x + p.w || py > p.h + PLAYER_R + 0.3) break;
          p.used = true;
          p.hitTime = this.time;
          const sp = Math.abs(this.vx);
          this.vy = Math.max(this.vy, 7 + sp * 0.5);
          this.vx *= 1.06;
          this.y = Math.max(this.y, p.h + PLAYER_R);
          this.events.push({ type: 'ramp', x: px, y: p.h, power: this.vy });
          break;
        }
        case 'wetfloor': {
          // Mopped floor: no friction while sliding across it.
          if (px < p.x || px > p.x + p.w || py > PLAYER_R + 0.3) break;
          this.slick = 0.25;
          if (!p.used) {
            p.used = true;
            p.hitTime = this.time;
            this.events.push({ type: 'wetfloor', x: px, y: 0, power: 1 });
          }
          break;
        }
        case 'meeting': {
          // Crash the boss's meeting: everyone scatters, you lose speed but they pay you to leave.
          if (p.used || px + PLAYER_R < p.x || px - PLAYER_R > p.x + p.w || py - PLAYER_R > p.h) break;
          p.used = true;
          p.hitTime = this.time;
          this.fling('boss', p.phase, p.x - 0.2, this.vx, Math.hypot(this.vx, this.vy));
          this.fling('aide', p.phase, p.x + p.w + 0.25, this.vx * 0.8, Math.hypot(this.vx, this.vy));
          this.vx *= 0.55;
          if (this.vy < 0) this.vy = Math.max(-this.vy * 0.3, 3);
          const value = Math.round((15 + Math.floor(px / 20)) * this.stats.smashMult);
          this.smashCash += value;
          this.events.push({ type: 'meeting', x: p.x + p.w / 2, y: p.h, power: value, prop: p });
          break;
        }
        case 'sprinkler': {
          // Garden sprinkler / geyser: a one-time pop straight up.
          if (p.used || px < p.x - 0.4 || px > p.x + p.w + 0.4 || py > p.h) break;
          p.used = true;
          p.hitTime = this.time;
          this.vy = Math.max(this.vy, 0) + 13;
          this.vx += 1.5;
          this.events.push({ type: 'sprinkler', x: p.x + p.w / 2, y: py, power: 1 });
          break;
        }
        case 'hedge': {
          // Bushy hedge: you crash through, leaves everywhere, a real slowdown.
          if (p.used || px + PLAYER_R < p.x || px - PLAYER_R > p.x + p.w || py - PLAYER_R > p.h) break;
          p.used = true;
          p.hitTime = this.time;
          this.vx *= 0.72;
          if (this.vy < 0) this.vy *= 0.5;
          this.events.push({ type: 'hedge', x: p.x + p.w / 2, y: p.h / 2, power: 1 });
          break;
        }
        case 'bouncy': {
          // Bouncy castle: works every time you land on it, and bounces harder than a trampoline.
          const inX = px > p.x && px < p.x + p.w;
          if (!inX || this.vy >= 0 || py - PLAYER_R > p.h || py < p.h - 1.4) break;
          p.used = true;
          p.hitTime = this.time;
          this.vy = Math.max(-this.vy * 1.15, 18) * (this.rideOn ? this.stats.rideTramp : 1) * this.stats.springs;
          this.vx = this.vx * 1.03 + 3;
          this.y = p.h + PLAYER_R;
          this.events.push({ type: 'bouncy', x: px, y: p.h, power: this.vy });
          break;
        }
        case 'jet': {
          // Parked jet's exhaust: a horizontal shove while you're in the blast.
          if (px < p.x || px > p.x + p.w || py > p.h) break;
          this.vx += 38 * dt;
          extraAy += 6;
          if (!p.used) {
            p.used = true;
            p.hitTime = this.time;
            this.events.push({ type: 'jet', x: px, y: py, power: 1 });
          }
          break;
        }
        case 'palm': {
          // Bent palm tree: springs back and flings you forward and up.
          if (p.used || px + PLAYER_R < p.x || px - PLAYER_R > p.x + p.w || py - PLAYER_R > p.h) break;
          p.used = true;
          p.hitTime = this.time;
          this.vx += 9;
          this.vy = Math.max(this.vy, 0) + 16;
          this.events.push({ type: 'palm', x: p.x + p.w / 2, y: p.h, power: 1 });
          break;
        }
        case 'meteor': {
          // Floating space rock: bounce off the top (any number of times).
          const cx = p.x + p.w / 2;
          if (Math.abs(px - cx) > p.w / 2 + PLAYER_R * 0.5 || this.vy >= 0) break;
          if (py - PLAYER_R > p.y + 0.6 || py < p.y - 0.8) break;
          p.used = true;
          p.hitTime = this.time;
          this.vy = Math.max(-this.vy * 1.1, 14) * this.stats.springs;
          this.vx += 2;
          this.y = p.y + 0.6 + PLAYER_R;
          this.events.push({ type: 'meteor', x: px, y: p.y, power: this.vy });
          break;
        }
        case 'critter': {
          if (p.used || px + PLAYER_R < p.x || px - PLAYER_R > p.x + p.w || py - PLAYER_R > p.h) break;
          p.used = true;
          p.hitTime = this.time;
          this.critters++;
          this.combo++;
          this.comboTimer = 1.6;
          let value = Math.round((2 + Math.floor(px / 80)) * this.stats.smashMult);
          switch (p.critter) {
            case 'pigeons':
              value = Math.round(value * 0.5); // they scatter, no slowdown
              break;
            case 'dog':
              // Happy dog jumps up to meet you: a bounce.
              this.vy = Math.max(this.vy, 0) + 11;
              this.vx += 3;
              break;
            case 'cow':
              this.vy = Math.max(-this.vy * 1.05, 15);
              this.vx += 2;
              break;
            case 'crab':
              this.vx += 7; // PINCH! forward
              this.vy = Math.max(this.vy, 4);
              break;
            case 'alien':
              this.vy = Math.max(this.vy, 0) + 9;
              value *= 3;
              break;
            default:
              // People get bowled over (and always get back up). Bumping them costs a bit of speed.
              // They go flying; you bounce off them and keep most of your speed.
              this.fling(p.critter, p.phase, p.x + p.w / 2, this.vx, Math.hypot(this.vx, this.vy));
              this.vx *= 0.93;
              if (this.vy < 0) this.vy = Math.max(-this.vy * 0.45, 4);
          }
          this.smashCash += value;
          this.events.push({ type: 'critter', x: p.x + p.w / 2, y: p.h, power: value, prop: p });
          break;
        }
        case 'grill': {
          if (px < p.x - PLAYER_R || px > p.x + p.w + PLAYER_R || py - PLAYER_R > p.h) break;
          p.used = true;
          p.hitTime = this.time;
          this.vx += 16;
          this.vy = Math.max(this.vy, 0) + 20;
          this.events.push({ type: 'grill', x: p.x + p.w / 2, y: p.h, power: 1 });
          break;
        }
      }
    }
    return extraAy;
  }

  private breakProp(p: Prop, mult: number, power: number): void {
    p.used = true;
    p.hitTime = this.time;
    const value = Math.round(p.value * mult * (p.golden ? 10 : 1) * this.stats.smashMult);
    this.smashCash += value;
    this.smashed++;
    this.events.push({ type: 'smash', x: p.x + p.w / 2, y: p.h / 2, power: Math.max(8, power), prop: { ...p, value } });
  }

  /** Bubble Wrap: a perfect bounce pops like TNT. Smashes props in reach, lights TNT, kicks you forward. */
  private bubbleBlast(): void {
    const s = this.stats;
    this.vx += s.bubble;
    this.events.push({ type: 'bubble', x: this.x, y: 0, power: s.bubbleR });
    for (const q of this.props) {
      if (q.used) continue;
      const dq = Math.abs(q.x + q.w / 2 - this.x);
      if (dq > s.bubbleR) continue;
      if (q.kind === 'tnt' && q.fuse < 0) q.fuse = this.time + 0.1 + dq * 0.012;
      else if (q.kind === 'smash') this.breakProp(q, 1, 20);
    }
  }

  /** TNT blast: launches the player if close, smashes nearby props and lights nearby TNT (chain reaction). */
  private explode(p: Prop): void {
    p.used = true;
    p.hitTime = this.time;
    const cx = p.x + p.w / 2;
    const cy = p.h / 2;
    const d = Math.hypot(this.x - cx, this.y - cy);
    const R = 7;
    let k = 0;
    if (d < R) {
      k = 1 - (d / R) * 0.6;
      if (this.vx < 50) this.vx = Math.min(50, Math.max(this.vx, 4) + 12 * k);
      this.vy = Math.max(this.vy, 0) * 0.3 + 19 * k;
      this.y = Math.max(this.y, PLAYER_R + 0.05);
      this.onGround = false;
      this.stopTimer = 0;
    }
    this.explosions++;
    this.chain++;
    this.chainTimer = 0.6;
    this.maxChain = Math.max(this.maxChain, this.chain);
    this.events.push({ type: 'tnt', x: cx, y: cy, power: k, prop: p });
    for (const q of this.props) {
      if (q.used || q === p) continue;
      const qx = q.x + q.w / 2;
      const dq = Math.abs(qx - cx);
      if (dq > 8.5) continue;
      if (q.kind === 'tnt' && q.fuse < 0) q.fuse = this.time + 0.12 + dq * 0.012;
      else if (q.kind === 'smash' && dq < 6) this.breakProp(q, 1, 22);
      else if (q.kind === 'critter' && PEOPLE_KINDS.includes(q.critter)) this.knockOver(q, Math.sign(qx - cx || 1) * 14, 34 - dq * 2);
    }
    // People already tumbling get thrown again by the blast.
    for (const f of this.flung) {
      const dx = f.x - cx;
      if (Math.abs(dx) > 8 || f.y > 8) continue;
      f.vx += Math.sign(dx || 1) * (16 - Math.abs(dx));
      f.vy = 12 + this.dice() * 8;
      f.spin = (this.dice() - 0.5) * 34;
      f.down = 0;
    }
  }

  /** Send someone flying: `push` = forward speed of whatever hit them, `speed` = how hard. */
  private fling(who: Flung['who'], phase: number, x: number, push: number, speed: number): void {
    const r = this.dice;
    if (this.flung.length >= 14) this.flung.shift();
    const dir = Math.sign(push || 1);
    this.flung.push({
      who,
      phase,
      x,
      y: 0.95,
      vx: dir * Math.min(48, Math.abs(push) * (0.75 + r() * 0.5) + 3),
      vy: Math.min(24, 5 + speed * (0.18 + r() * 0.2)),
      rot: 0,
      spin: -dir * (5 + r() * 6 + Math.min(14, speed * 0.25)),
      down: 0,
      cool: 0.5,
    });
  }

  /** Someone (or a blast) bowls over a bystander: same person, small bonus. */
  private knockOver(p: Prop, push: number, speed: number): void {
    p.used = true;
    p.hitTime = this.time;
    this.fling(p.critter, p.phase, p.x + p.w / 2, push, speed);
    this.dominoes++;
    const value = Math.round((3 + Math.floor(p.x / 40)) * this.stats.smashMult);
    this.smashCash += value;
    this.events.push({ type: 'domino', x: p.x + p.w / 2, y: p.h, power: value, prop: p });
  }

  /** Tumbling people: bounce, bowl over others, smash what they hit, then lie there and get back up. */
  private stepFlung(dt: number): void {
    const g = gravityAt(this.x);
    for (let i = this.flung.length - 1; i >= 0; i--) {
      const f = this.flung[i];
      if (f.x < this.x - 160) {
        this.flung.splice(i, 1);
        continue;
      }
      f.cool -= dt;
      if (f.down > 0) f.down += dt;
      else {
        f.vy -= g * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.rot += f.spin * dt;
        if (f.y < FLUNG_R) {
          f.y = FLUNG_R;
          if (f.vy < -4) {
            f.vy *= -0.5;
            f.vx *= 0.78;
            f.spin = -Math.sign(f.vx || 1) * Math.min(16, Math.abs(f.vx) * 0.7 + 2);
          } else {
            f.vy = 0;
            f.vx *= Math.exp(-3.2 * dt);
            f.spin = -f.vx / 0.8;
            if (Math.abs(f.vx) < 1.6) {
              // Settle flat on the back, whichever way round is nearest.
              f.down = 1e-3;
              f.vx = 0;
              f.rot = Math.round((f.rot - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2;
            }
          }
        }
      }
      if (this.done) continue;
      const speed = Math.hypot(f.vx, f.vy);
      // The player ploughs into them again: up they go (unless they're already back on their feet).
      if (f.cool <= 0 && f.down < LIE_TIME && Math.abs(f.x - this.x) < 1.1 && Math.abs(f.y - this.y) < 1.2 && Math.hypot(this.vx, this.vy) > 7) {
        f.cool = 0.6;
        f.down = 0;
        f.vx = this.vx * (0.9 + this.dice() * 0.5) + 2;
        f.vy = 6 + this.dice() * 9;
        f.spin = (this.dice() - 0.5) * 30;
        this.events.push({ type: 'juggle', x: f.x, y: f.y, power: 1 });
      }
      if (speed < 5 || f.y > 3) continue;
      for (const q of this.props) {
        if (q.used || q.x > f.x + 0.6 || q.x + q.w < f.x - 0.6 || f.y - FLUNG_R > q.h) continue;
        if (q.kind === 'critter' && PEOPLE_KINDS.includes(q.critter)) {
          this.knockOver(q, f.vx * 0.9, speed);
          f.vx *= 0.8;
        } else if (q.kind === 'smash' && speed > 9) {
          this.breakProp(q, 1, speed);
          f.vx *= 0.75;
        } else if (q.kind === 'tnt' && q.fuse < 0) {
          this.explode(q);
        } else if (q.kind === 'trampoline' && f.vy < 0) {
          f.vy = Math.max(13, -f.vy * 1.05);
          f.spin *= -1.3;
        }
      }
    }
  }

  /**
   * First-day course for a brand-new player's first launches: coins right off the slingshot,
   * trampolines where weak first drags land, a crate stack, a coworker, pigeons, and on the very
   * first launch a golden (10x) printer as a jackpot surprise.
   */
  starterCourse(jackpot: boolean): void {
    this.props = this.props.filter((p) => p.x > 64);
    const base: Prop = { kind: 'coin', x: 0, y: 0, w: 0, h: 0, used: false, value: 0, phase: 0, hitTime: -1, smash: 'crates', golden: false, fuse: -1, critter: 'pigeons' };
    const add = (p: Partial<Prop>) => this.props.push({ ...base, ...p });
    for (let i = 0; i < 6; i++) add({ kind: 'coin', x: 5 + i * 2.2, y: 4 + Math.sin((i / 5) * Math.PI) * 2.5, value: 2, phase: i });
    add({ kind: 'trampoline', x: 11, w: 3, h: 0.75 });
    add({ kind: 'trampoline', x: 18.5, w: 3, h: 0.75 });
    add({ kind: 'smash', x: 27, w: SMASH.crates.w, h: SMASH.crates.h, smash: 'crates', value: 12 });
    add({ kind: 'critter', critter: 'coworker', x: 35, w: 0.9, h: 1.8 });
    add({ kind: 'trampoline', x: 42, w: 3, h: 0.75 });
    add({ kind: 'critter', critter: 'pigeons', x: 50, w: 1.8, h: 0.6 });
    add({ kind: 'smash', x: 57, w: SMASH.printer.w, h: SMASH.printer.h, smash: 'printer', value: 8, golden: jackpot });
    this.props.sort((a, b) => a.x - b.x);
  }

  private ensureProps(): void {
    // Drop props far behind to keep the per-step loop short.
    if (this.props.length > 80) {
      const cutoff = this.x - 120;
      this.props = this.props.filter((p) => p.x + p.w > cutoff);
    }
    while (this.genX < this.x + 400) {
      this.spawnAt(this.genX);
      // Gaps widen a little with distance (you fly faster there) but stop at a size that still feels busy.
      this.genX += 7 + this.rng() * 11 + Math.min(8, this.genX * 0.006);
    }
  }

  private spawnAt(x: number): void {
    const z = zoneIndexAt(x);
    const r = this.rng;
    const table: [PropKind, number][] = [
      ['trampoline', 3],
      ['coin', 3],
    ];
    if (x >= 18) table.push(['smash', 4]);
    if (x >= 100) table.push(['tnt', 1.3]);
    if (z >= 1) table.push(['mud', 1.2], ['umbrella', 2]);
    if (z >= 2) table.push(['fan', 2]);
    if (z >= 3) table.push(['grill', 2], ['gull', 2]);
    if (z >= 4) table.push(['balloon', 2.5]);
    // Phase 2 ground items, themed per zone.
    if (x >= 40 && z <= 5) table.push(['ramp', 1.4]);
    if (x >= 30) table.push(['critter', 2.2]);
    if (z === 0 && x >= 30) table.push(['wetfloor', 1.4]);
    if (z <= 1 && x >= 60) table.push(['meeting', 0.8]);
    if (z === 1 || z === 3 || z === 5) table.push(['sprinkler', 1.4]);
    if (z === 1 || z === 2) table.push(['hedge', 1.2]);
    if (z === 4 || z === 5) table.push(['bouncy', 1.4]);
    if (z === 6) table.push(['jet', 2]);
    if (z === 7) table.push(['palm', 2]);
    if (z === 8) table.push(['meteor', 2.5]);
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

    const base = { used: false, value: 0, phase: r() * Math.PI * 2, hitTime: -1, smash: 'crates' as SmashId, golden: false, fuse: -1, critter: 'pigeons' as CritterId };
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
      case 'smash': {
        const pool = ZONE_SMASH[z];
        let id = pool[Math.floor(r() * pool.length)];
        if (season.festive && z <= 7 && r() < 0.3) id = 'snowman';
        const def = SMASH[id];
        const value = (3 + Math.floor(x / 70)) * (id === 'crates' ? 2 : 1);
        this.props.push({ ...base, kind, x, y: 0, w: def.w, h: def.h, smash: id, value, golden: r() < this.stats.golden });
        break;
      }
      case 'tnt': {
        // Rows of TNT: hit the first and the blast rolls forward with you.
        const n = 1 + Math.floor(r() * (z >= 2 ? 4 : 3));
        const gap = 3.6 + r() * 1.4;
        for (let i = 0; i < n; i++) this.props.push({ ...base, kind, x: x + i * gap, y: 0, w: 1.1, h: 1.1 });
        break;
      }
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
      case 'ramp':
        this.props.push({ ...base, kind, x, y: 0, w: 2.6, h: 1.1 });
        break;
      case 'wetfloor':
        this.props.push({ ...base, kind, x, y: 0, w: 9, h: 0.1 });
        break;
      case 'meeting':
        this.props.push({ ...base, kind, x, y: 0, w: 3.6, h: 1.7 });
        break;
      case 'sprinkler':
        this.props.push({ ...base, kind, x, y: 0, w: 0.8, h: 7 });
        break;
      case 'hedge':
        this.props.push({ ...base, kind, x, y: 0, w: 1.6, h: 1.5 });
        break;
      case 'bouncy':
        this.props.push({ ...base, kind, x, y: 0, w: 4.4, h: 2.2 });
        break;
      case 'jet':
        this.props.push({ ...base, kind, x, y: 0, w: 14, h: 5 });
        break;
      case 'palm':
        this.props.push({ ...base, kind, x, y: 0, w: 1.4, h: 3.2 });
        break;
      case 'meteor':
        this.props.push({ ...base, kind, x, y: 3 + r() * Math.min(30, 6 + x * 0.002), w: 2.2, h: 0 });
        break;
      case 'critter': {
        const pool: CritterId[][] = [
          ['coworker', 'coworker', 'pigeons'],
          ['jogger', 'dog', 'pigeons'],
          ['cow', 'pigeons', 'jogger'],
          ['crab', 'tourist', 'pigeons'],
          ['dancer', 'pigeons'],
          ['dancer', 'dog'],
          ['tourist', 'tourist', 'pigeons'],
          ['tourist', 'crab'],
          ['alien'],
        ];
        const zz = pool[Math.min(pool.length - 1, z)];
        const c = zz[Math.floor(r() * zz.length)];
        const big = c === 'cow';
        // People stand around in little groups: perfect for bowling.
        const n = PEOPLE_KINDS.includes(c) ? 1 + Math.floor(r() * 4) : 1;
        for (let i = 0; i < n; i++) this.props.push({ ...base, kind, critter: c, phase: (base.phase + i * 1.9) % (Math.PI * 2), x: x + i * 1.5, y: 0, w: big ? 2.2 : c === 'pigeons' ? 1.8 : 0.9, h: big ? 1.6 : c === 'pigeons' || c === 'crab' ? 0.6 : c === 'dog' ? 0.9 : 1.8 });
        break;
      }
    }
  }
}

export interface Payout {
  distanceCash: number;
  heightCash: number;
  coinCash: number;
  smashCash: number;
  total: number;
}

export function computePayout(run: Run): Payout {
  const m = run.stats.cashMult;
  const distanceCash = Math.round(run.maxX * 0.46 * m);
  const heightCash = Math.round(run.maxY * 0.2 * m);
  const coinCash = Math.round(run.coinCash * m);
  const smashCash = Math.round(run.smashCash * m);
  return { distanceCash, heightCash, coinCash, smashCash, total: distanceCash + heightCash + coinCash + smashCash };
}
