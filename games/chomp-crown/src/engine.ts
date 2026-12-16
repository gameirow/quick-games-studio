import { audioJuice } from '../../../shared/audioJuice';
import { GameJuice } from '../../../shared/gameJuice';
import {
  getDailySeed,
  mulberry32,
  type BoardKind,
  type OnlineLeaderboard,
} from '../../../shared/leaderboard';
import { portalSdk } from '../../../shared/portalSdk';
import {
  ARENA_RADIUS,
  BASE_SPEED,
  BOOST_SPEED,
  CANDY_COLORS,
  HAT_ACCESSORIES,
  MAX_RIVALS,
  MUTATORS,
  RIVAL_NAMES,
  TOY_SKINS,
  TRAIL_EFFECTS,
  getMissionScoreMultiplier,
  type ChompSave,
  type HatId,
  type MutatorId,
  type ToySkin,
  type TrailId,
} from './config';
import type { ChompMissionMetric } from './missions';

export interface Vec2 {
  x: number;
  y: number;
}

export type RivalArchetype = 'hunter' | 'goblin' | 'boss' | 'trickster';

export interface CandyOrb {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  radius: number;
  color: string;
  kind: 'candy' | 'loot' | 'golden' | 'egg' | 'coin' | 'pinata';
  pulse: number;
  age: number;
}

export interface BoostPad {
  x: number;
  y: number;
  angle: number;
  radius: number;
  cooldown: number;
}

export interface CrownZone {
  x: number;
  y: number;
  radius: number;
  remaining: number;
  duration: number;
  playerInside: boolean;
}

export interface KillFeedItem {
  id: number;
  text: string;
  accent: string;
  age: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  age: number;
  life: number;
  shape: 'circle' | 'star' | 'rect' | 'streak' | 'bubble' | 'diamond' | 'bolt';
  rot: number;
  vrot: number;
}

export interface Shockwave {
  x: number;
  y: number;
  color: string;
  age: number;
  life: number;
  maxRadius: number;
  lineWidth: number;
}

export interface SuctionBeam {
  x: number;
  y: number;
  tx: number;
  ty: number;
  color: string;
}

export interface GoldenBeacon {
  x: number;
  y: number;
  timer: number;
}

export interface Snake {
  id: string;
  name: string;
  isPlayer: boolean;
  skin: ToySkin;
  hat: HatId;
  trail: TrailId;
  archetype: RivalArchetype;
  isBoss: boolean;
  bountyCoins: number;
  x: number;
  y: number;
  angle: number;
  targetAngle: number;
  mass: number;
  score: number;
  boosting: boolean;
  alive: boolean;
  invulnTimer: number;
  chompTimer: number;
  padBoostTimer: number;
  dashTimer: number;
  boostDropAccum: number;
  segments: Vec2[];
  // AI fields
  aiTurnTimer: number;
  aiWanderAngle: number;
  aiBoostTimer: number;
  aiAggression: number;
  aiStartleTimer: number;
}

export interface RunSummary {
  score: number;
  length: number;
  cutoffs: number;
  bossKills: number;
  grazes: number;
  maxCombo: number;
  feversTriggered: number;
  coinsEarned: number;
  coinsCollectedInRun: number;
  xpEarned: number;
  board: BoardKind;
  rank: number;
  isNewBest: boolean;
  canRevive: boolean;
  chestReady: boolean;
  deathReason: string;
}

export interface EngineCallbacks {
  onRankUp: (newRank: number, passedName: string) => void;
  onMutator: (id: MutatorId, duration: number) => void;
  onMissionEvent: (metric: ChompMissionMetric, value: number, mode?: 'add' | 'set') => void;
  onCoinPickup: (amount: number) => void;
  onToast: (text: string) => void;
  onGameOver: (summary: RunSummary) => void;
}

export class ChompEngine {
  public readonly juice = new GameJuice();
  public readonly snakes: Snake[] = [];
  public readonly orbs: CandyOrb[] = [];
  public readonly particles: Particle[] = [];
  public readonly shockwaves: Shockwave[] = [];
  public readonly suctionBeams: SuctionBeam[] = [];
  public readonly boostPads: BoostPad[] = [];
  public readonly killFeed: KillFeedItem[] = [];

  public mode: 'attract' | 'playing' | 'gameover' = 'attract';
  public board: BoardKind = 'global';
  public player: Snake | null = null;
  public camera: Vec2 = { x: 0, y: 0 };
  public cameraZoom = 1;
  public zoomPunch = 0;
  public screenFlash = 0;
  public eatPulse = 0;
  public elapsed = 0;

  // Input state
  public pointerSteerAngle: number | null = null;
  public keyTurnDir = 0;
  public boostHeld = false;

  // Active Dash Skill & Hyper Fever Meter
  public dashCooldown = 0;
  public dashMaxCooldown = 6.5;
  public feverCharge = 0; // 0..100
  public feverTimer = 0; // > 0 when HYPER FEVER active
  public feverDuration = 8;
  public crownZone: CrownZone | null = null;

  // Run telemetry & VAV state
  public runCutoffs = 0;
  public runBossKills = 0;
  public runGrazes = 0;
  public runCoinsCollected = 0;
  public runFevers = 0;
  public maxCombo = 0;
  public comboStep = 0;
  public comboTimer = 0;
  public multiKoStreak = 0;
  public multiKoTimer = 0;
  public activeMutator: { id: MutatorId; remaining: number; duration: number } | null = null;
  public goldenBeacon: GoldenBeacon | null = null;
  public revivedThisRun = false;
  public lastPassedRank = 999;
  public leaderId = '';

  private orbSeq = 1;
  private feedSeq = 1;
  private goldenCooldown = 12;
  private eggCooldown = 10;
  private pinataCooldown = 16;
  private crownZoneCooldown = 14;
  private crownTickAccum = 0;
  private rivalRespawnTimer = 0;
  private grazeCooldown = 0;
  private boostMissionAccum = 0;
  private rng: () => number = Math.random;
  private save: ChompSave;
  private readonly leaderboard: OnlineLeaderboard;
  private readonly callbacks: EngineCallbacks;

  constructor(save: ChompSave, leaderboard: OnlineLeaderboard, callbacks: EngineCallbacks) {
    this.save = save;
    this.leaderboard = leaderboard;
    this.callbacks = callbacks;
    this.setupAttractArena();
  }

  public updateSaveRef(save: ChompSave): void {
    this.save = save;
    this.dashMaxCooldown = Math.max(3.2, 6.5 - (save.upgrades.dashCooldown ?? 0) * 0.55);
    if (this.player) {
      this.player.skin = this.getSelectedSkin();
      this.player.hat = save.selectedHat;
      this.player.trail = save.selectedTrail;
    }
  }

  private getSelectedSkin(): ToySkin {
    return TOY_SKINS.find((s) => s.id === this.save.selectedSkin) ?? TOY_SKINS[0];
  }

  private initBoostPads(): void {
    this.boostPads.length = 0;
    const dist = 780;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      this.boostPads.push({
        x: Math.cos(a) * dist,
        y: Math.sin(a) * dist,
        angle: a + Math.PI / 2,
        radius: 52,
        cooldown: 0,
      });
    }
  }

  public setupAttractArena(): void {
    this.mode = 'attract';
    this.rng = Math.random;
    this.resetWorldObjects();
    this.player = null;
    for (let i = 0; i < MAX_RIVALS; i++) {
      this.spawnRival(i, i === 0 ? 175 : 34 + this.rng() * 130, i === 0);
    }
    this.camera.x = 0;
    this.camera.y = 0;
    this.cameraZoom = 0.85;
  }

  public startRun(board: BoardKind): void {
    this.board = board;
    this.mode = 'playing';
    this.rng = board === 'daily' ? mulberry32(getDailySeed('chomp-crown')) : Math.random;
    this.resetWorldObjects();
    this.runCutoffs = 0;
    this.runBossKills = 0;
    this.runGrazes = 0;
    this.runCoinsCollected = 0;
    this.runFevers = 0;
    this.maxCombo = 0;
    this.boostMissionAccum = 0;
    this.comboStep = 0;
    this.comboTimer = 0;
    this.multiKoStreak = 0;
    this.multiKoTimer = 0;
    this.feverCharge = 0;
    this.feverTimer = 0;
    this.feverDuration = 8 + (this.save.upgrades.eggLuck ?? 0) * 0.7;
    this.dashCooldown = 0;
    this.dashMaxCooldown = Math.max(3.2, 6.5 - (this.save.upgrades.dashCooldown ?? 0) * 0.55);
    this.activeMutator = null;
    this.goldenBeacon = null;
    this.crownZone = null;
    this.goldenCooldown = 11;
    this.eggCooldown = 8;
    this.pinataCooldown = 12;
    this.crownZoneCooldown = 10;
    this.revivedThisRun = false;

    const startMass = 34 + this.save.upgrades.startMass * 10;
    this.player = this.createSnake({
      id: this.leaderboard.playerId,
      name: this.leaderboard.playerName,
      isPlayer: true,
      skin: this.getSelectedSkin(),
      hat: this.save.selectedHat,
      trail: this.save.selectedTrail,
      archetype: 'hunter',
      isBoss: false,
      bountyCoins: 0,
      x: 0,
      y: 0,
      angle: -Math.PI / 4,
      mass: startMass,
    });
    this.player.invulnTimer = 2.4;
    this.snakes.push(this.player);

    const startInfo = this.leaderboard.getNextRival(this.board, 0);
    this.lastPassedRank = startInfo.currentRank;

    for (let i = 0; i < MAX_RIVALS; i++) {
      const makeBoss = i === 0;
      this.spawnRival(i, makeBoss ? 185 : 28 + this.rng() * 125, makeBoss);
    }

    this.camera.x = this.player.x;
    this.camera.y = this.player.y;
    this.cameraZoom = 1;
    this.zoomPunch = 0.065;
    audioJuice.startMusic('toy-arcade');
    audioJuice.setMusicFocus('play');
    audioJuice.setMusicIntensity(0.28);
    audioJuice.playBoing(260);
    portalSdk.gameplayStart();
  }

  public triggerDash(): boolean {
    if (this.mode !== 'playing' || !this.player?.alive) return false;
    if (this.dashCooldown > 0) return false;

    const p = this.player;
    const lvl = this.save.upgrades.dashCooldown ?? 0;
    this.dashCooldown = this.dashMaxCooldown;
    p.dashTimer = 0.44 + lvl * 0.035;
    p.invulnTimer = Math.max(p.invulnTimer, 0.34);
    this.zoomPunch = 0.075;
    this.juice.addShake(0.35);
    this.spawnShockwave(p.x, p.y, '#38f2ff', 175 + lvl * 18, 8);
    this.spawnConfetti(p.x, p.y, '#38f2ff', 18);
    this.juice.spawnPopup(p.x, p.y - 34, 'CHOMP DASH!', '#38f2ff', 1.25, 0.8);
    audioJuice.playBoing(420);
    audioJuice.playGraze();
    this.callbacks.onMissionEvent('useDash', 1, 'add');

    // Vacuum nearby candy & startle nearby AI rivals!
    const pulseR = 230 + lvl * 22;
    for (const o of this.orbs) {
      const dx = p.x - o.x;
      const dy = p.y - o.y;
      const d = Math.hypot(dx, dy);
      if (d > 1 && d < pulseR) {
        o.vx += (dx / d) * 420;
        o.vy += (dy / d) * 420;
      }
    }
    for (const other of this.snakes) {
      if (!other.alive || other.isPlayer) continue;
      const d = Math.hypot(other.x - p.x, other.y - p.y);
      if (d < 220) {
        other.aiStartleTimer = 0.55;
        other.aiWanderAngle = Math.atan2(other.y - p.y, other.x - p.x);
      }
    }
    return true;
  }

  public revivePlayer(): void {
    if (this.mode !== 'gameover' || this.revivedThisRun) return;
    this.revivedThisRun = true;
    const keepScore = Math.max(40, Math.floor((this.player?.score ?? 100) * 0.72));
    const keepMass = Math.max(38, Math.floor((this.player?.mass ?? 40) * 0.72));

    let sx = 0;
    let sy = 0;
    for (let attempt = 0; attempt < 12; attempt++) {
      const a = Math.random() * Math.PI * 2;
      const d = 150 + Math.random() * 550;
      const cx = Math.cos(a) * d;
      const cy = Math.sin(a) * d;
      let safe = true;
      for (const s of this.snakes) {
        if (s.alive && Math.hypot(s.x - cx, s.y - cy) < 240) safe = false;
      }
      if (safe) {
        sx = cx;
        sy = cy;
        break;
      }
    }

    this.player = this.createSnake({
      id: this.leaderboard.playerId,
      name: this.leaderboard.playerName,
      isPlayer: true,
      skin: this.getSelectedSkin(),
      hat: this.save.selectedHat,
      trail: this.save.selectedTrail,
      archetype: 'hunter',
      isBoss: false,
      bountyCoins: 0,
      x: sx,
      y: sy,
      angle: Math.random() * Math.PI * 2,
      mass: keepMass,
    });
    this.player.score = keepScore;
    this.player.invulnTimer = 3.2;
    this.dashCooldown = 0;
    this.snakes.push(this.player);
    this.mode = 'playing';
    this.spawnConfetti(sx, sy, '#ffd633', 32);
    this.spawnShockwave(sx, sy, '#ffd633', 180, 9);
    this.juice.spawnPopup(sx, sy - 30, 'SECOND CHANCE!', '#ffd633', 1.35, 1.1);
    audioJuice.playCoin();
    portalSdk.gameplayStart();
  }

  private resetWorldObjects(): void {
    this.snakes.length = 0;
    this.orbs.length = 0;
    this.particles.length = 0;
    this.shockwaves.length = 0;
    this.suctionBeams.length = 0;
    this.killFeed.length = 0;
    this.juice.popups.length = 0;
    this.zoomPunch = 0;
    this.screenFlash = 0;
    this.eatPulse = 0;
    this.elapsed = 0;
    this.initBoostPads();
    for (let i = 0; i < 245; i++) {
      this.spawnCandyOrb('candy');
    }
    for (let i = 0; i < 3; i++) {
      this.spawnCandyOrb('egg');
    }
    for (let i = 0; i < 2; i++) {
      this.spawnCandyOrb('pinata');
    }
    for (let i = 0; i < 5; i++) {
      this.spawnCandyOrb('coin');
    }
  }

  private createSnake(opts: {
    id: string;
    name: string;
    isPlayer: boolean;
    skin: ToySkin;
    hat: HatId;
    trail: TrailId;
    archetype: RivalArchetype;
    isBoss: boolean;
    bountyCoins: number;
    x: number;
    y: number;
    angle: number;
    mass: number;
  }): Snake {
    const segCount = this.massToSegmentCount(opts.mass);
    const spacing = 10;
    const segments: Vec2[] = [];
    for (let i = 0; i < segCount; i++) {
      segments.push({
        x: opts.x - Math.cos(opts.angle) * i * spacing,
        y: opts.y - Math.sin(opts.angle) * i * spacing,
      });
    }
    return {
      id: opts.id,
      name: opts.name,
      isPlayer: opts.isPlayer,
      skin: opts.skin,
      hat: opts.hat,
      trail: opts.trail,
      archetype: opts.archetype,
      isBoss: opts.isBoss,
      bountyCoins: opts.bountyCoins,
      x: opts.x,
      y: opts.y,
      angle: opts.angle,
      targetAngle: opts.angle,
      mass: opts.mass,
      score: Math.floor((opts.mass - 24) * 3),
      boosting: false,
      alive: true,
      invulnTimer: 1.4,
      chompTimer: 0,
      padBoostTimer: 0,
      dashTimer: 0,
      boostDropAccum: 0,
      segments,
      aiTurnTimer: 0.35 + this.rng() * 0.9,
      aiWanderAngle: opts.angle,
      aiBoostTimer: 0,
      aiAggression: opts.archetype === 'hunter' ? 0.82 : opts.isBoss ? 0.65 : 0.3 + this.rng() * 0.45,
      aiStartleTimer: 0,
    };
  }

  private spawnRival(slotIndex: number, initialMass: number, forceBoss = false): void {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 14; tries++) {
      const a = this.rng() * Math.PI * 2;
      const r = 380 + this.rng() * (ARENA_RADIUS - 560);
      x = Math.cos(a) * r;
      y = Math.sin(a) * r;
      if (!this.player || Math.hypot(x - this.player.x, y - this.player.y) > 450) break;
    }

    const archetypes: RivalArchetype[] = ['hunter', 'goblin', 'trickster', 'hunter', 'goblin'];
    const isBoss = forceBoss;
    const archetype: RivalArchetype = isBoss ? 'boss' : archetypes[slotIndex % archetypes.length];
    const baseName = RIVAL_NAMES[(slotIndex + Math.floor(this.rng() * RIVAL_NAMES.length)) % RIVAL_NAMES.length];
    const name = isBoss ? `BOSS ${baseName}` : baseName;

    const skin = isBoss
      ? TOY_SKINS[TOY_SKINS.length - 1 - (slotIndex % 3)]
      : TOY_SKINS[Math.floor(this.rng() * TOY_SKINS.length)];
    const funHats = HAT_ACCESSORIES.filter((h) => h.id !== 'none');
    const hat: HatId = isBoss
      ? (this.rng() > 0.5 ? 'demon' : 'viking')
      : this.rng() < 0.72
        ? funHats[Math.floor(this.rng() * funHats.length)].id
        : 'none';
    const trail = TRAIL_EFFECTS[Math.floor(this.rng() * TRAIL_EFFECTS.length)].id;

    const snake = this.createSnake({
      id: `ai_${slotIndex}_${Math.floor(this.rng() * 1e6)}`,
      name,
      isPlayer: false,
      skin,
      hat,
      trail,
      archetype,
      isBoss,
      bountyCoins: isBoss ? 80 : 0,
      x,
      y,
      angle: this.rng() * Math.PI * 2,
      mass: isBoss ? Math.max(175, initialMass) : initialMass,
    });
    this.snakes.push(snake);
  }

  public massToRadius(mass: number): number {
    return Math.min(32, 13.5 + Math.pow(Math.max(0, mass - 20), 0.42) * 1.58);
  }

  public massToSegmentCount(mass: number): number {
    return Math.max(10, Math.min(265, Math.floor(10 + mass * 0.44)));
  }

  private spawnCandyOrb(kind: CandyOrb['kind'], x?: number, y?: number, valueOverride?: number): void {
    let ox = x;
    let oy = y;
    if (ox === undefined || oy === undefined) {
      const a = this.rng() * Math.PI * 2;
      const maxR =
        kind === 'egg' || kind === 'golden' || kind === 'pinata'
          ? ARENA_RADIUS - 280
          : ARENA_RADIUS - 95;
      const dist = Math.sqrt(this.rng()) * maxR;
      ox = Math.cos(a) * dist;
      oy = Math.sin(a) * dist;
    }

    const isLoot = kind === 'loot';
    const isGolden = kind === 'golden';
    const isEgg = kind === 'egg';
    const isCoin = kind === 'coin';
    const isPinata = kind === 'pinata';

    const value =
      valueOverride ??
      (isGolden ? 52 : isPinata ? 30 : isCoin ? 5 : isEgg ? 18 : isLoot ? 12 : 4 + Math.floor(this.rng() * 4));
    const radius = isPinata ? 22 : isGolden ? 20 : isEgg ? 18 : isCoin ? 12.5 : isLoot ? 11.5 : 7 + (value > 6 ? 2.5 : 0);
    const color = isGolden || isCoin
      ? '#ffd83d'
      : isPinata
        ? '#ff5c93'
        : isEgg
          ? '#c77dff'
          : CANDY_COLORS[Math.floor(this.rng() * CANDY_COLORS.length)];

    this.orbs.push({
      id: this.orbSeq++,
      x: ox,
      y: oy,
      vx: isLoot || isCoin ? (this.rng() - 0.5) * 140 : 0,
      vy: isLoot || isCoin ? (this.rng() - 0.5) * 140 : 0,
      value,
      radius,
      color,
      kind,
      pulse: this.rng() * Math.PI * 2,
      age: 0,
    });
  }

  private addFeed(text: string, accent: string): void {
    this.killFeed.unshift({ id: this.feedSeq++, text, accent, age: 0 });
    if (this.killFeed.length > 4) this.killFeed.length = 4;
  }

  private addFever(amount: number): void {
    if (this.mode !== 'playing' || !this.player?.alive) return;
    if (this.feverTimer > 0) {
      this.feverTimer = Math.min(this.feverDuration, this.feverTimer + amount * 0.025);
      return;
    }
    this.feverCharge = Math.min(100, this.feverCharge + amount);
    if (this.feverCharge >= 100) {
      this.feverCharge = 0;
      this.feverTimer = this.feverDuration;
      this.runFevers++;
      this.zoomPunch = 0.095;
      this.screenFlash = 0.48;
      this.juice.addShake(0.45);
      this.spawnShockwave(this.player.x, this.player.y, '#ffd83d', 230, 11);
      this.spawnConfetti(this.player.x, this.player.y, '#ff5c93', 36);
      this.juice.spawnPopup(this.player.x, this.player.y - 42, 'HYPER FEVER! 2×', '#ffd83d', 1.48, 1.3);
      audioJuice.playChordFanfare('majorPent', 64);
      portalSdk.happyTime();
      this.callbacks.onMissionEvent('triggerFever', 1, 'add');
      this.callbacks.onToast('HYPER FEVER! 2× SCORE & MEGA MAGNET!');
    }
  }

  public step(rawDt: number): void {
    const dt = this.juice.step(rawDt);
    if (dt <= 0) return;

    this.elapsed += dt;
    if (this.grazeCooldown > 0) this.grazeCooldown = Math.max(0, this.grazeCooldown - dt);
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.multiKoTimer > 0) {
      this.multiKoTimer = Math.max(0, this.multiKoTimer - dt);
      if (this.multiKoTimer === 0) this.multiKoStreak = 0;
    }

    if (this.feverTimer > 0) {
      this.feverTimer = Math.max(0, this.feverTimer - dt);
    } else if (this.feverCharge > 0) {
      this.feverCharge = Math.max(0, this.feverCharge - dt * 2.2);
    }

    for (let i = this.killFeed.length - 1; i >= 0; i--) {
      this.killFeed[i].age += dt;
      if (this.killFeed[i].age > 5.2) this.killFeed.splice(i, 1);
    }

    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.comboStep = 0;
    }

    if (this.activeMutator) {
      this.activeMutator.remaining -= dt;
      if (this.activeMutator.id === 'candyRain' && this.player?.alive && Math.random() < dt * 16) {
        const a = Math.random() * Math.PI * 2;
        const d = 70 + Math.random() * 195;
        const dropCoin = Math.random() < 0.22;
        this.spawnCandyOrb(
          dropCoin ? 'coin' : 'loot',
          this.player.x + Math.cos(a) * d,
          this.player.y + Math.sin(a) * d,
          dropCoin ? 5 : 10,
        );
      }
      if (this.activeMutator.remaining <= 0) {
        this.activeMutator = null;
      }
    }

    // Dynamic King-of-the-Hill Crown Zone event
    if (this.crownZone) {
      this.crownZone.remaining -= dt;
      const inZone =
        this.mode === 'playing' &&
        Boolean(this.player?.alive) &&
        Math.hypot(this.player!.x - this.crownZone.x, this.player!.y - this.crownZone.y) <= this.crownZone.radius;
      this.crownZone.playerInside = inZone;
      if (inZone && this.player) {
        this.addFever(dt * 12);
        this.crownTickAccum += dt;
        if (this.crownTickAccum >= 0.65) {
          this.crownTickAccum = 0;
          const bonus = Math.round(14 * getMissionScoreMultiplier(this.save.missionsCompleted) * (this.feverTimer > 0 ? 2 : 1));
          this.player.score += bonus;
          this.juice.spawnPopup(this.player.x, this.player.y - 30, `+${bonus} ZONE`, '#ffd83d', 0.95, 0.55);
          this.callbacks.onMissionEvent('reachScore', this.player.score, 'set');
          this.checkLiveRankOvertake(this.player);
        }
      }
      if (this.crownZone.remaining <= 0) {
        this.crownZone = null;
        this.crownZoneCooldown = 18;
      }
    } else if (this.mode === 'playing') {
      this.crownZoneCooldown -= dt;
      if (this.crownZoneCooldown <= 0) {
        const a = this.rng() * Math.PI * 2;
        const d = 220 + this.rng() * (ARENA_RADIUS - 650);
        this.crownZone = {
          x: Math.cos(a) * d,
          y: Math.sin(a) * d,
          radius: 230,
          remaining: 15,
          duration: 15,
          playerInside: false,
        };
        this.callbacks.onToast('CROWN ZONE OPEN! 2× SCORE INSIDE RING!');
        audioJuice.playChordFanfare('majorPent', 67);
      }
    }

    // Golden Crown Apple anticipation beacon cycle
    if (this.goldenBeacon) {
      this.goldenBeacon.timer -= dt;
      if (this.goldenBeacon.timer <= 0) {
        const { x, y } = this.goldenBeacon;
        this.goldenBeacon = null;
        this.spawnCandyOrb('golden', x, y, 56);
        this.spawnConfetti(x, y, '#ffd83d', 22);
        if (this.mode === 'playing') {
          audioJuice.playBoing(330);
          this.juice.spawnPopup(x, y - 24, 'GOLDEN APPLE!', '#ffd83d', 1.25, 1.1);
        }
      }
    } else {
      const hasGolden = this.orbs.some((o) => o.kind === 'golden');
      if (!hasGolden) {
        this.goldenCooldown -= dt;
        if (this.goldenCooldown <= 0) {
          this.goldenCooldown = 20;
          const a = this.rng() * Math.PI * 2;
          const dist = 160 + this.rng() * (ARENA_RADIUS - 480);
          this.goldenBeacon = {
            x: Math.cos(a) * dist,
            y: Math.sin(a) * dist,
            timer: 3.0,
          };
        }
      }
    }

    // Keep Mystery Eggs, Candy Piñatas, Coins & Candies populated
    this.eggCooldown -= dt;
    if (this.eggCooldown <= 0) {
      this.eggCooldown = 10;
      if (this.orbs.filter((o) => o.kind === 'egg').length < 4) this.spawnCandyOrb('egg');
    }
    this.pinataCooldown -= dt;
    if (this.pinataCooldown <= 0) {
      this.pinataCooldown = 14;
      if (this.orbs.filter((o) => o.kind === 'pinata').length < 2) this.spawnCandyOrb('pinata');
    }
    if (this.orbs.length < 240) {
      this.spawnCandyOrb('candy');
    }

    // Maintain rivals + ensure 1 Bounty Boss is always prowling the arena!
    const aliveRivals = this.snakes.filter((s) => !s.isPlayer && s.alive);
    const hasBoss = aliveRivals.some((s) => s.isBoss);
    if (aliveRivals.length < MAX_RIVALS) {
      this.rivalRespawnTimer += dt;
      if (this.rivalRespawnTimer >= 1.2) {
        this.rivalRespawnTimer = 0;
        const playerScale = this.player ? Math.min(185, this.player.mass * 0.72) : 65;
        this.spawnRival(
          Math.floor(this.rng() * RIVAL_NAMES.length),
          hasBoss ? 28 + this.rng() * playerScale : Math.max(170, playerScale * 1.35),
          !hasBoss,
        );
      }
    }

    // Update Turbo Boost Pads
    for (const pad of this.boostPads) {
      if (pad.cooldown > 0) pad.cooldown = Math.max(0, pad.cooldown - dt);
      for (const s of this.snakes) {
        if (!s.alive || s.padBoostTimer > 0.6) continue;
        if (Math.hypot(s.x - pad.x, s.y - pad.y) < pad.radius + this.massToRadius(s.mass) * 0.6) {
          s.padBoostTimer = 1.65;
          pad.cooldown = 1.0;
          this.spawnShockwave(pad.x, pad.y, '#38f2ff', 135, 7);
          this.spawnConfetti(pad.x, pad.y, '#38f2ff', 12);
          if (s.isPlayer && this.mode === 'playing') {
            this.zoomPunch = 0.06;
            this.juice.spawnPopup(s.x, s.y - 30, 'TURBO PAD!', '#38f2ff', 1.15, 0.75);
            audioJuice.playBoing(480);
          }
        }
      }
    }

    // Update snakes
    for (const s of this.snakes) {
      if (!s.alive) continue;
      if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);
      if (s.chompTimer > 0) s.chompTimer = Math.max(0, s.chompTimer - dt);
      if (s.padBoostTimer > 0) s.padBoostTimer = Math.max(0, s.padBoostTimer - dt);
      if (s.dashTimer > 0) s.dashTimer = Math.max(0, s.dashTimer - dt);
      if (s.aiStartleTimer > 0) s.aiStartleTimer = Math.max(0, s.aiStartleTimer - dt);

      if (s.isPlayer) {
        this.updatePlayerControls(s, dt);
      } else {
        this.updateAiControls(s, dt);
      }
      this.advanceSnake(s, dt);
    }

    this.updateOrbs(dt);
    this.resolveCollisions();

    for (let i = this.snakes.length - 1; i >= 0; i--) {
      if (!this.snakes[i].alive) this.snakes.splice(i, 1);
    }

    // Determine #1 arena leader
    let topScore = -1;
    let topId = '';
    for (const s of this.snakes) {
      if (s.alive && s.score > topScore) {
        topScore = s.score;
        topId = s.id;
      }
    }
    this.leaderId = topId;

    // Update springs, shockwaves, particles
    this.zoomPunch *= Math.pow(0.002, dt);
    this.screenFlash = Math.max(0, this.screenFlash - dt * 6.5);
    this.eatPulse *= Math.pow(0.0008, dt);

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      if (sw.age >= sw.life) this.shockwaves.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.08, dt);
      p.vy *= Math.pow(0.08, dt);
      p.rot += p.vrot * dt;
      if (p.age >= p.life) this.particles.splice(i, 1);
    }

    // Adaptive music intensity
    if (this.mode === 'playing' && this.player?.alive) {
      const isFever =
        this.feverTimer > 0 ||
        this.activeMutator?.id === 'frenzy3x' ||
        this.activeMutator?.id === 'candyRain' ||
        Boolean(this.crownZone?.playerInside);
      let nearRivals = 0;
      for (const s of this.snakes) {
        if (!s.isPlayer && s.alive && Math.hypot(s.x - this.player.x, s.y - this.player.y) < 400) {
          nearRivals++;
        }
      }
      const heat = Math.min(
        1,
        0.26 +
          Math.min(0.28, this.comboStep * 0.03) +
          (this.player.boosting || this.player.padBoostTimer > 0 || this.player.dashTimer > 0 ? 0.24 : 0) +
          Math.min(0.24, nearRivals * 0.12) +
          (isFever ? 0.45 : this.activeMutator ? 0.2 : 0),
      );
      audioJuice.setMusicIntensity(heat);
      audioJuice.setMusicFocus(isFever ? 'fever' : 'play');
    } else {
      audioJuice.setMusicIntensity(0.1);
      audioJuice.setMusicFocus('menu');
    }

    // Camera follow & zoom
    if (this.mode === 'playing' && this.player?.alive) {
      const lead = this.player.dashTimer > 0 ? 74 : 46;
      const leadX = this.player.x + Math.cos(this.player.angle) * lead;
      const leadY = this.player.y + Math.sin(this.player.angle) * lead;
      const lerp = 1 - Math.pow(0.0004, dt);
      this.camera.x += (leadX - this.camera.x) * lerp;
      this.camera.y += (leadY - this.camera.y) * lerp;
      const targetZoom = Math.max(0.66, Math.min(1.06, 1.07 - (this.massToRadius(this.player.mass) - 14) * 0.021));
      this.cameraZoom += (targetZoom - this.cameraZoom) * (1 - Math.pow(0.05, dt));
      audioJuice.setLoop(this.player.boosting || this.player.padBoostTimer > 0, 980);
    } else {
      audioJuice.setLoop(false);
      if (this.mode === 'attract') {
        const orbitAngle = this.elapsed * 0.16;
        this.camera.x = Math.cos(orbitAngle) * 340;
        this.camera.y = Math.sin(orbitAngle * 0.8) * 260;
        this.cameraZoom = 0.82;
      }
    }
  }

  private updatePlayerControls(s: Snake, dt: number): void {
    if (this.keyTurnDir !== 0) {
      s.targetAngle = s.angle + this.keyTurnDir * 4.8 * dt;
    } else if (this.pointerSteerAngle !== null) {
      s.targetAngle = this.pointerSteerAngle;
    }

    const freeBoost = this.activeMutator?.id === 'freeBoost' || this.feverTimer > 0 || s.padBoostTimer > 0;
    const canBoost = freeBoost || s.mass > 22;
    s.boosting = (this.boostHeld && canBoost) || s.padBoostTimer > 0 || s.dashTimer > 0;
  }

  private updateAiControls(s: Snake, dt: number): void {
    s.aiTurnTimer -= dt;
    if (s.aiBoostTimer > 0) s.aiBoostTimer = Math.max(0, s.aiBoostTimer - dt);

    // 0. If startled by player's Chomp Dash, veer away briefly
    if (s.aiStartleTimer > 0) {
      s.targetAngle = s.aiWanderAngle;
      s.boosting = false;
      return;
    }

    // 1. Avoid arena wall first
    if (Math.hypot(s.x, s.y) > ARENA_RADIUS - 250) {
      s.targetAngle = Math.atan2(-s.y, -s.x);
      s.boosting = false;
      return;
    }

    // 2. Dodge nearby snake bodies ahead
    const lookDist = 120 + this.massToRadius(s.mass) * 2.1;
    const fx = s.x + Math.cos(s.angle) * lookDist;
    const fy = s.y + Math.sin(s.angle) * lookDist;
    let dangerX = 0;
    let dangerY = 0;
    let dangerFound = false;

    for (const other of this.snakes) {
      if (!other.alive || other.id === s.id) continue;
      for (let i = 0; i < other.segments.length; i += 2) {
        const seg = other.segments[i];
        const dx = fx - seg.x;
        const dy = fy - seg.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 110 * 110) {
          dangerX += dx;
          dangerY += dy;
          dangerFound = true;
          break;
        }
      }
    }

    if (dangerFound) {
      s.targetAngle = Math.atan2(dangerY, dangerX);
      s.boosting = s.mass > 40 && s.aiAggression > 0.5;
      return;
    }

    // 3. Competitive Archetype Decisions
    if (s.aiTurnTimer <= 0) {
      s.aiTurnTimer = s.archetype === 'hunter' ? 0.18 + this.rng() * 0.28 : 0.24 + this.rng() * 0.42;

      // HUNTER: Actively try to intercept & cut off a nearby snake!
      if (s.archetype === 'hunter' && s.mass > 34) {
        let prey: Snake | null = null;
        let preyDist = 390;
        for (const other of this.snakes) {
          if (!other.alive || other.id === s.id || other.invulnTimer > 0) continue;
          const d = Math.hypot(other.x - s.x, other.y - s.y);
          if (d > 110 && d < preyDist) {
            preyDist = d;
            prey = other;
          }
        }
        if (prey) {
          // Aim 125px AHEAD of prey's nose to pull off a real cut-off!
          const tx = prey.x + Math.cos(prey.angle) * 125;
          const ty = prey.y + Math.sin(prey.angle) * 125;
          s.aiWanderAngle = Math.atan2(ty - s.y, tx - s.x);
          if (preyDist < 280 && this.rng() < 0.72) {
            s.aiBoostTimer = 0.75;
          }
          s.targetAngle = s.aiWanderAngle;
          s.boosting = s.aiBoostTimer > 0 && s.mass > 28;
          return;
        }
      }

      // GOBLIN / BOSS: Contest the active Crown Zone if nearby!
      if (this.crownZone && (s.archetype === 'goblin' || s.isBoss)) {
        const dz = Math.hypot(this.crownZone.x - s.x, this.crownZone.y - s.y);
        if (dz > this.crownZone.radius * 0.7 && dz < 780) {
          s.aiWanderAngle = Math.atan2(this.crownZone.y - s.y, this.crownZone.x - s.x);
          if (this.rng() < 0.45 && s.mass > 42) s.aiBoostTimer = 0.6;
          s.targetAngle = s.aiWanderAngle;
          s.boosting = s.aiBoostTimer > 0 && s.mass > 28;
          return;
        }
      }

      // Seek high-value orbs (Golden Apple, Piñata, Loot, Coins, Egg, Candy)
      let bestOrb: CandyOrb | null = null;
      let bestWeight = -1;
      for (let i = 0; i < this.orbs.length; i++) {
        const o = this.orbs[i];
        const d = Math.hypot(o.x - s.x, o.y - s.y);
        if (d > 540) continue;
        const baseW =
          o.kind === 'golden'
            ? 280
            : o.kind === 'pinata'
              ? 180
              : o.kind === 'coin'
                ? 85
                : o.kind === 'loot'
                  ? 55
                  : o.kind === 'egg'
                    ? 60
                    : o.value;
        const weight = baseW / (d + 35);
        if (weight > bestWeight) {
          bestWeight = weight;
          bestOrb = o;
        }
      }
      if (bestOrb) {
        s.aiWanderAngle = Math.atan2(bestOrb.y - s.y, bestOrb.x - s.x);
        if (
          (bestOrb.kind === 'golden' || bestOrb.kind === 'pinata' || bestOrb.kind === 'loot') &&
          s.mass > 36 &&
          this.rng() < s.aiAggression
        ) {
          s.aiBoostTimer = 0.7;
        }
      } else {
        s.aiWanderAngle += (this.rng() - 0.5) * (s.archetype === 'trickster' ? 2.1 : 1.3);
      }
    }

    s.targetAngle = s.aiWanderAngle;
    s.boosting = s.aiBoostTimer > 0 && s.mass > 28;
  }

  private emitTrailParticle(s: Snake): void {
    const tail = s.segments[s.segments.length - 1] ?? { x: s.x, y: s.y };
    const trail = s.trail;
    const vx = -Math.cos(s.angle) * 68 + (Math.random() - 0.5) * 52;
    const vy = -Math.sin(s.angle) * 68 + (Math.random() - 0.5) * 52;

    if (trail === 'rainbow') {
      const hue = (this.elapsed * 320 + Math.random() * 90) % 360;
      this.particles.push({
        x: tail.x + (Math.random() - 0.5) * 12,
        y: tail.y + (Math.random() - 0.5) * 12,
        vx,
        vy,
        radius: 5 + Math.random() * 3,
        color: `hsl(${hue}, 95%, 64%)`,
        age: 0,
        life: 0.38,
        shape: 'streak',
        rot: Math.random() * Math.PI,
        vrot: 4,
      });
    } else if (trail === 'fire') {
      this.particles.push({
        x: tail.x + (Math.random() - 0.5) * 12,
        y: tail.y + (Math.random() - 0.5) * 12,
        vx: vx * 1.1,
        vy: vy * 1.1,
        radius: 5 + Math.random() * 4,
        color: Math.random() > 0.45 ? '#ff7b1c' : '#ff2e4c',
        age: 0,
        life: 0.34,
        shape: 'circle',
        rot: 0,
        vrot: 0,
      });
    } else if (trail === 'frost') {
      this.particles.push({
        x: tail.x + (Math.random() - 0.5) * 14,
        y: tail.y + (Math.random() - 0.5) * 14,
        vx: vx * 0.7,
        vy: vy * 0.7,
        radius: 4.5 + Math.random() * 3.5,
        color: Math.random() > 0.4 ? '#8cf4ff' : '#ffffff',
        age: 0,
        life: 0.44,
        shape: 'diamond',
        rot: Math.random() * Math.PI,
        vrot: 5,
      });
    } else if (trail === 'bubbles') {
      this.particles.push({
        x: tail.x + (Math.random() - 0.5) * 16,
        y: tail.y + (Math.random() - 0.5) * 16,
        vx: vx * 0.5,
        vy: vy * 0.5 - 20,
        radius: 5.5 + Math.random() * 4.5,
        color: Math.random() > 0.5 ? '#8cf4ff' : '#ffb8ec',
        age: 0,
        life: 0.52,
        shape: 'bubble',
        rot: 0,
        vrot: 0,
      });
    } else if (trail === 'electric') {
      this.particles.push({
        x: tail.x + (Math.random() - 0.5) * 14,
        y: tail.y + (Math.random() - 0.5) * 14,
        vx: vx * 1.25,
        vy: vy * 1.25,
        radius: 5 + Math.random() * 3,
        color: Math.random() > 0.35 ? '#38f2ff' : '#c680ff',
        age: 0,
        life: 0.28,
        shape: 'bolt',
        rot: Math.random() * Math.PI * 2,
        vrot: 10,
      });
    } else {
      this.particles.push({
        x: tail.x + (Math.random() - 0.5) * 10,
        y: tail.y + (Math.random() - 0.5) * 10,
        vx,
        vy,
        radius: 4 + Math.random() * 3.2,
        color: '#fff275',
        age: 0,
        life: 0.34,
        shape: 'star',
        rot: Math.random() * Math.PI,
        vrot: 6,
      });
    }
  }

  private advanceSnake(s: Snake, dt: number): void {
    const turnRate = s.dashTimer > 0 ? 5.6 : s.boosting ? 4.6 : 5.4;
    let diff = s.targetAngle - s.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const maxTurn = turnRate * dt;
    s.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));

    let speed = s.boosting ? BOOST_SPEED : BASE_SPEED;
    if (s.padBoostTimer > 0) speed = BOOST_SPEED * 1.24;
    if (s.dashTimer > 0) speed = BOOST_SPEED * 1.48;
    if (s.isPlayer && this.feverTimer > 0) speed *= 1.1;

    s.x += Math.cos(s.angle) * speed * dt;
    s.y += Math.sin(s.angle) * speed * dt;

    if (s.boosting) {
      if (s.isPlayer && this.mode === 'playing') {
        this.boostMissionAccum += dt;
        if (this.boostMissionAccum >= 1) {
          const secs = Math.floor(this.boostMissionAccum);
          this.boostMissionAccum -= secs;
          this.callbacks.onMissionEvent('boostSec', secs, 'add');
        }
      }
      const free =
        s.padBoostTimer > 0 ||
        s.dashTimer > 0 ||
        (s.isPlayer && (this.activeMutator?.id === 'freeBoost' || this.feverTimer > 0));
      if (!free) {
        const ecoMult = s.isPlayer ? Math.max(0.42, 1 - this.save.upgrades.boostEco * 0.09) : 1;
        const drain = 7.2 * ecoMult * dt;
        s.mass = Math.max(20, s.mass - drain);
        s.boostDropAccum += drain;
        if (s.boostDropAccum >= 3.6) {
          s.boostDropAccum -= 3.6;
          const tail = s.segments[s.segments.length - 1] ?? { x: s.x, y: s.y };
          this.spawnCandyOrb('candy', tail.x, tail.y, 4);
        }
      }
      if (Math.random() < dt * (s.isPlayer ? 28 : 14)) {
        this.emitTrailParticle(s);
      }
    } else if (s.isPlayer && s.trail !== 'stars' && Math.random() < dt * 8) {
      // Subtle ambient shimmer for equipped custom trails even when cruising!
      this.emitTrailParticle(s);
    }

    const desiredCount = this.massToSegmentCount(s.mass);
    const segSpacing = Math.max(8.5, this.massToRadius(s.mass) * 0.56);

    if (s.segments.length === 0) {
      s.segments.push({ x: s.x, y: s.y });
    } else {
      s.segments[0].x = s.x;
      s.segments[0].y = s.y;
    }

    for (let i = 1; i < s.segments.length; i++) {
      const prev = s.segments[i - 1];
      const cur = s.segments[i];
      const dx = prev.x - cur.x;
      const dy = prev.y - cur.y;
      const dist = Math.hypot(dx, dy);
      if (dist > segSpacing) {
        const ratio = (dist - segSpacing) / dist;
        cur.x += dx * ratio;
        cur.y += dy * ratio;
      }
    }

    while (s.segments.length < desiredCount) {
      const last = s.segments[s.segments.length - 1];
      s.segments.push({ x: last.x, y: last.y });
    }
    if (s.segments.length > desiredCount) {
      s.segments.length = desiredCount;
    }
  }

  private updateOrbs(dt: number): void {
    this.suctionBeams.length = 0;
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.age += dt;
      o.pulse += dt * 4.5;
      if (o.vx !== 0 || o.vy !== 0) {
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        const damp = Math.pow(0.05, dt);
        o.vx *= damp;
        o.vy *= damp;
      }

      let eatenBy: Snake | null = null;
      for (const s of this.snakes) {
        if (!s.alive) continue;
        // Only the player picks up arena gold coins directly (rivals don't steal your coins!)
        if (o.kind === 'coin' && !s.isPlayer) continue;
        const headR = this.massToRadius(s.mass);
        let pullR = headR + o.radius + 36;
        if (s.isPlayer) {
          pullR += this.save.upgrades.magnet * 20;
          if (this.activeMutator?.id === 'magnet') pullR += 165;
          if (this.feverTimer > 0) pullR += 110;
        }
        const dx = s.x - o.x;
        const dy = s.y - o.y;
        const d2 = dx * dx + dy * dy;
        const eatR = headR + o.radius + 7;

        if (d2 < eatR * eatR) {
          eatenBy = s;
          break;
        }
        if (d2 < pullR * pullR) {
          const d = Math.max(1, Math.sqrt(d2));
          const pullStrength =
            s.isPlayer && (this.activeMutator?.id === 'magnet' || this.feverTimer > 0) ? 590 : 350;
          o.x += (dx / d) * pullStrength * dt;
          o.y += (dy / d) * pullStrength * dt;
          if (d < headR + 50) s.chompTimer = 0.18;
          if (s.isPlayer && this.suctionBeams.length < 20 && d > headR + 12) {
            this.suctionBeams.push({ x: o.x, y: o.y, tx: s.x, ty: s.y, color: o.color });
          }
        }
      }

      if (eatenBy) {
        this.handleOrbEaten(eatenBy, o);
        this.orbs.splice(i, 1);
      }
    }
  }

  private handleOrbEaten(s: Snake, o: CandyOrb): void {
    const isFrenzy = s.isPlayer && this.activeMutator?.id === 'frenzy3x';
    const isFever = s.isPlayer && this.feverTimer > 0;
    const inCrownZone = s.isPlayer && Boolean(this.crownZone?.playerInside);
    const contractMult = s.isPlayer ? getMissionScoreMultiplier(this.save.missionsCompleted) : 1;
    const mult = (isFrenzy ? 3 : 1) * (isFever ? 2 : 1) * (inCrownZone ? 1.5 : 1) * contractMult;

    const gainMass = o.kind === 'coin' ? 1.4 : o.value * 0.45;
    const gainScore = Math.round(o.value * 3 * mult);
    s.mass += gainMass;
    s.score += gainScore;
    s.chompTimer = 0.22;

    if (s.isPlayer && this.mode === 'playing') {
      this.comboStep = Math.min(15, this.comboStep + 1);
      if (this.comboStep > this.maxCombo) this.maxCombo = this.comboStep;
      this.comboTimer = 1.95;
      this.eatPulse = Math.min(1, this.eatPulse + 0.58);
      this.callbacks.onMissionEvent('eatCandy', 1, 'add');
      this.callbacks.onMissionEvent('maxCombo', this.comboStep, 'set');
      this.callbacks.onMissionEvent('reachScore', s.score, 'set');

      if (o.kind === 'coin') {
        const coinVal = Math.max(5, Math.round(o.value));
        this.runCoinsCollected += coinVal;
        this.callbacks.onCoinPickup(coinVal);
        this.callbacks.onMissionEvent('collectCoin', 1, 'add');
        this.addFever(8);
        audioJuice.playCoin();
        this.spawnConfetti(o.x, o.y, '#ffd83d', 8);
        this.juice.spawnPopup(o.x, o.y - 18, `+${coinVal} COINS!`, '#ffd83d', 1.12, 0.78);
      } else if (o.kind === 'pinata') {
        this.juice.triggerHitStop(0.055);
        this.juice.addShake(0.6);
        this.zoomPunch = 0.08;
        this.screenFlash = 0.35;
        this.addFever(28);
        this.spawnShockwave(o.x, o.y, '#ff5c93', 180, 9);
        this.spawnConfetti(o.x, o.y, '#ff5c93', 34);
        this.juice.spawnPopup(o.x, o.y - 26, 'PIÑATA POP!', '#ff5c93', 1.42, 1.1);
        audioJuice.playSmash();
        audioJuice.playChordFanfare('majorPent', 62);
        // Burst into shiny Gold Coins + Loot Gems!
        for (let k = 0; k < 5; k++) this.spawnCandyOrb('coin', o.x, o.y, 5);
        for (let k = 0; k < 10; k++) this.spawnCandyOrb('loot', o.x, o.y, 12);
      } else if (o.kind === 'golden') {
        this.juice.triggerHitStop(0.06);
        this.juice.addShake(0.58);
        this.zoomPunch = 0.09;
        this.screenFlash = 0.45;
        this.addFever(40);
        this.spawnShockwave(o.x, o.y, '#ffd83d', 175, 9);
        this.spawnConfetti(o.x, o.y, '#ffd83d', 32);
        this.juice.spawnPopup(o.x, o.y - 24, `+${gainScore} GOLDEN!`, '#ffd83d', 1.42, 1.15);
        audioJuice.playChordFanfare('majorPent', 60);
        this.activateMutator('frenzy3x');
        this.callbacks.onMissionEvent('eatGolden', 1, 'add');
        portalSdk.happyTime();
      } else if (o.kind === 'egg') {
        this.juice.triggerHitStop(0.045);
        this.juice.addShake(0.42);
        this.zoomPunch = 0.065;
        this.addFever(18);
        this.spawnShockwave(o.x, o.y, '#c77dff', 145, 7);
        this.spawnConfetti(o.x, o.y, '#d68fff', 26);
        audioJuice.playChordFanfare('majorPent', 64);
        const ids: MutatorId[] = ['magnet', 'ghost', 'freeBoost', 'frenzy3x', 'candyRain'];
        const chosen = ids[Math.floor(this.rng() * ids.length)];
        this.activateMutator(chosen);
        this.callbacks.onMissionEvent('eatEgg', 1, 'add');
      } else if (o.kind === 'loot') {
        this.addFever(5.5);
        this.callbacks.onMissionEvent('eatLoot', 1, 'add');
        audioJuice.playHarmonicPickup(this.comboStep, 'majorPent', 60);
        this.spawnConfetti(o.x, o.y, o.color, 6);
        if (gainScore >= 25) {
          this.juice.spawnPopup(o.x, o.y - 16, `+${gainScore}`, o.color, 1.05, 0.65);
        }
      } else {
        this.addFever(2.6);
        audioJuice.playHarmonicPickup(Math.floor(this.comboStep * 0.7), 'majorPent', 60);
        this.spawnConfetti(o.x, o.y, o.color, 3);
      }

      this.checkLiveRankOvertake(s);
    } else if (o.kind === 'pinata') {
      // Even if a rival pops a Piñata, it showers the arena in loot & coins!
      this.spawnShockwave(o.x, o.y, '#ff5c93', 150, 7);
      for (let k = 0; k < 3; k++) this.spawnCandyOrb('coin', o.x, o.y, 5);
      for (let k = 0; k < 8; k++) this.spawnCandyOrb('loot', o.x, o.y, 11);
    }
  }

  private activateMutator(id: MutatorId): void {
    const def = MUTATORS[id];
    const luckBonus = 1 + this.save.upgrades.eggLuck * 0.12;
    const duration = def.duration * luckBonus;
    this.activeMutator = { id, remaining: duration, duration };
    if (this.player) {
      this.juice.spawnPopup(this.player.x, this.player.y - 34, `${def.label}!`, def.color, 1.3, 1.2);
    }
    this.callbacks.onMutator(id, duration);
  }

  private checkLiveRankOvertake(player: Snake): void {
    const info = this.leaderboard.getNextRival(this.board, player.score);
    if (info.currentRank < this.lastPassedRank) {
      const entries = this.leaderboard.getEntries(this.board).filter((e) => e.id !== this.leaderboard.playerId);
      const passedIdx = Math.min(entries.length - 1, Math.max(0, info.currentRank));
      const passedName = entries[passedIdx]?.name ?? 'Rival';
      this.lastPassedRank = info.currentRank;
      this.juice.spawnPopup(player.x, player.y - 46, `RANK #${info.currentRank}!`, '#fff46b', 1.35, 1.1);
      this.spawnShockwave(player.x, player.y, '#ffd83d', 120, 6);
      audioJuice.playChordFanfare('majorPent', 67);
      if (info.currentRank <= 3) portalSdk.happyTime();
      this.callbacks.onRankUp(info.currentRank, passedName);
    }
  }

  private resolveCollisions(): void {
    for (const s of this.snakes) {
      if (!s.alive) continue;
      const headR = this.massToRadius(s.mass);

      if (Math.hypot(s.x, s.y) > ARENA_RADIUS - headR * 0.4) {
        this.killSnake(s, null, 'Bonked the Playmat Wall!');
        continue;
      }

      if (s.invulnTimer > 0) continue;
      if (s.isPlayer && this.activeMutator?.id === 'ghost') continue;

      for (const other of this.snakes) {
        if (!other.alive || other.id === s.id) continue;
        if (other.isPlayer && this.activeMutator?.id === 'ghost') continue;

        const otherR = this.massToRadius(other.mass);
        const hitDist = (s.isPlayer ? headR * 0.76 : headR * 0.94) + otherR * 0.85;
        const hitDist2 = hitDist * hitDist;

        const grazeDist = hitDist + 28;
        const grazeDist2 = grazeDist * grazeDist;
        let grazedSeg: Vec2 | null = null;
        for (let i = 1; i < other.segments.length; i++) {
          const seg = other.segments[i];
          const dx = s.x - seg.x;
          const dy = s.y - seg.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < hitDist2) {
            this.killSnake(s, other, `Cut off by ${other.name}!`);
            break;
          }
          if (s.isPlayer && this.mode === 'playing' && this.grazeCooldown <= 0 && d2 < grazeDist2) {
            grazedSeg = seg;
          }
        }
        if (s.alive && grazedSeg && s.isPlayer && this.mode === 'playing' && this.grazeCooldown <= 0) {
          this.grazeCooldown = 0.82;
          this.runGrazes++;
          this.addFever(16);
          const contractMult = getMissionScoreMultiplier(this.save.missionsCompleted) * (this.feverTimer > 0 ? 2 : 1);
          const bonus = Math.round((s.boosting ? 40 : 24) * contractMult);
          s.score += bonus;
          this.comboTimer = Math.max(this.comboTimer, 1.9);
          this.spawnConfetti((s.x + grazedSeg.x) * 0.5, (s.y + grazedSeg.y) * 0.5, '#38c7ff', 9);
          this.juice.spawnPopup(s.x, s.y - 28, `CLOSE SHAVE! +${bonus}`, '#38c7ff', 1.08, 0.85);
          audioJuice.playGraze();
          this.callbacks.onMissionEvent('graze', 1, 'add');
          this.callbacks.onMissionEvent('reachScore', s.score, 'set');
          this.checkLiveRankOvertake(s);
        }
        if (!s.alive) break;
      }
    }
  }

  private killSnake(victim: Snake, killer: Snake | null, reason: string): void {
    if (!victim.alive) return;
    victim.alive = false;

    // Explode body into loot gems + shiny Gold Coins!
    const step = Math.max(1, Math.floor(victim.segments.length / 26));
    for (let i = 0; i < victim.segments.length; i += step) {
      const seg = victim.segments[i];
      this.spawnCandyOrb(
        'loot',
        seg.x + (Math.random() - 0.5) * 20,
        seg.y + (Math.random() - 0.5) * 20,
        Math.min(20, 10 + Math.floor(victim.mass * 0.045)),
      );
    }
    if (!victim.isPlayer && killer?.isPlayer) {
      const coinDrops = victim.isBoss ? 8 : 3;
      for (let c = 0; c < coinDrops; c++) {
        this.spawnCandyOrb(
          'coin',
          victim.x + (Math.random() - 0.5) * 50,
          victim.y + (Math.random() - 0.5) * 50,
          victim.isBoss ? 10 : 5,
        );
      }
    }
    this.spawnConfetti(victim.x, victim.y, victim.skin.bodyA, victim.isBoss ? 44 : 28);

    if (killer && !victim.isPlayer && !killer.isPlayer && this.mode === 'playing') {
      this.addFeed(`${killer.name} KO'd ${victim.name}`, '#b7f2d8');
    }

    if (killer?.isPlayer && this.mode === 'playing') {
      this.runCutoffs++;
      this.multiKoStreak++;
      this.multiKoTimer = 8.5;
      this.addFever(victim.isBoss ? 55 : 32);

      const contractMult = getMissionScoreMultiplier(this.save.missionsCompleted) * (this.feverTimer > 0 ? 2 : 1);
      const baseBonus = victim.isBoss ? 320 + Math.floor(victim.mass * 1.4) : 115 + Math.floor(victim.mass * 1.25);
      const streakMult = this.multiKoStreak >= 3 ? 1.5 : this.multiKoStreak === 2 ? 1.25 : 1;
      const bonus = Math.round(baseBonus * streakMult * contractMult);
      killer.score += bonus;

      this.juice.triggerHitStop(victim.isBoss ? 0.085 : 0.06);
      this.juice.addShake(victim.isBoss ? 0.9 : 0.68);
      this.zoomPunch = victim.isBoss ? 0.11 : 0.088;
      this.screenFlash = victim.isBoss ? 0.5 : 0.36;
      this.spawnShockwave(victim.x, victim.y, victim.isBoss ? '#ffd83d' : '#ff5c93', victim.isBoss ? 250 : 195, 11);

      let label = `CUT-OFF! +${bonus}`;
      if (victim.isBoss) {
        this.runBossKills++;
        this.runCoinsCollected += victim.bountyCoins;
        this.callbacks.onCoinPickup(victim.bountyCoins);
        this.callbacks.onMissionEvent('bossKill', 1, 'add');
        label = `BOSS SLAYER! +${victim.bountyCoins} COINS!`;
        this.callbacks.onToast(`BOSS BOUNTY CLAIMED! +${victim.bountyCoins} COINS!`);
        this.addFeed(`YOU SLAIN ${victim.name}! (+${victim.bountyCoins}c)`, '#ffd83d');
        portalSdk.happyTime();
      } else if (this.multiKoStreak >= 3) {
        label = `RAMPAGE ×${this.multiKoStreak}! +${bonus}`;
        this.callbacks.onToast(`RAMPAGE ×${this.multiKoStreak}! UNSTOPPABLE!`);
        this.addFeed(`YOU ×${this.multiKoStreak} KO'd ${victim.name}!`, '#ff5c93');
        portalSdk.happyTime();
      } else if (this.multiKoStreak === 2) {
        label = `DOUBLE KO! +${bonus}`;
        this.callbacks.onToast(`DOUBLE KO! +${bonus} PTS!`);
        this.addFeed(`YOU DOUBLE-KO'd ${victim.name}!`, '#ffd83d');
      } else {
        this.addFeed(`YOU cut off ${victim.name} (+${bonus})`, '#57f7a3');
      }

      this.juice.spawnPopup(victim.x, victim.y - 28, label, victim.isBoss ? '#ffd83d' : '#ff5c93', 1.45, 1.25);
      audioJuice.playSmash();
      audioJuice.playChordFanfare('majorPent', victim.isBoss ? 67 : 60);
      this.callbacks.onMissionEvent('cutoff', 1, 'add');
      this.callbacks.onMissionEvent('reachScore', killer.score, 'set');
      this.checkLiveRankOvertake(killer);
    }

    if (victim.isPlayer && this.mode === 'playing') {
      this.mode = 'gameover';
      audioJuice.setLoop(false);
      audioJuice.playBonk();
      audioJuice.playFail();
      this.juice.triggerHitStop(0.08);
      this.juice.addShake(0.85);
      portalSdk.gameplayStop();

      const luckMult = 1 + this.save.upgrades.eggLuck * 0.1;
      const coinsEarned = Math.max(
        15,
        Math.round((victim.score * 0.18 + this.runCutoffs * 28 + this.runBossKills * 60) * luckMult),
      );
      const xpEarned = Math.max(
        25,
        Math.round(victim.score * 0.22 + this.runCutoffs * 45 + this.runBossKills * 110 + this.runGrazes * 12),
      );
      const length = victim.segments.length;

      void this.leaderboard.submitScore(this.board, victim.score, victim.skin.id).then((res) => {
        if (res.isNewBest && victim.score > 100) portalSdk.happyTime();
        const chestChargeGain = Math.min(65, 26 + Math.floor(victim.score / 24) + this.runCutoffs * 12 + this.runBossKills * 25);
        const willBeReady = this.save.chestCharge + chestChargeGain >= 100;
        this.callbacks.onGameOver({
          score: victim.score,
          length,
          cutoffs: this.runCutoffs,
          bossKills: this.runBossKills,
          grazes: this.runGrazes,
          maxCombo: this.maxCombo,
          feversTriggered: this.runFevers,
          coinsEarned,
          coinsCollectedInRun: this.runCoinsCollected,
          xpEarned,
          board: this.board,
          rank: res.rank,
          isNewBest: res.isNewBest,
          canRevive: !this.revivedThisRun && victim.score >= 100,
          chestReady: willBeReady,
          deathReason: reason,
        });
      });
    }
  }

  public spawnShockwave(x: number, y: number, color: string, maxRadius = 140, lineWidth = 7): void {
    this.shockwaves.push({ x, y, color, age: 0, life: 0.44, maxRadius, lineWidth });
  }

  public spawnConfetti(x: number, y: number, primaryColor: string, count: number): void {
    const shapes: Particle['shape'][] = ['circle', 'star', 'rect', 'streak'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 80 + Math.random() * 310;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: 4 + Math.random() * 5,
        color: i % 3 === 0 ? primaryColor : CANDY_COLORS[i % CANDY_COLORS.length],
        age: 0,
        life: 0.42 + Math.random() * 0.36,
        shape: shapes[i % shapes.length],
        rot: a,
        vrot: (Math.random() - 0.5) * 14,
      });
    }
  }
}
