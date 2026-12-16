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
  CYBER_SKINS,
  GRID_COLS,
  GRID_ROWS,
  POD_BUFFS,
  getMissionScoreMultiplier,
  type CyberSkin,
  type NeonSave,
  type PodBuffId,
} from './config';
import type { MissionMetric } from './missions';

export interface GridPt {
  x: number;
  y: number;
}

export interface GridItem {
  x: number;
  y: number;
  kind: 'lotus' | 'golden' | 'pod';
  age: number;
  ttl: number;
}

export interface WarpPair {
  a: GridPt;
  b: GridPt;
  color: string;
}

export interface ThornBud {
  x: number;
  y: number;
  warmup: number;
  life: number;
}

export interface PollenParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  age: number;
  life: number;
}

export interface BloomRing {
  x: number;
  y: number;
  color: string;
  age: number;
  life: number;
  maxRadius: number;
}

export interface GridPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  scale: number;
  age: number;
  duration: number;
}

export interface SpinePulse {
  pos: number;
  color: string;
  speed: number;
}

export interface Afterimage {
  x: number;
  y: number;
  angle: number;
  color: string;
  age: number;
  life: number;
}

/** Geometry Wars style spring-mass reactive grid vertex */
export interface ReactiveNode {
  ox: number; // rest grid x (0..GRID_COLS)
  oy: number; // rest grid y (0..GRID_ROWS)
  dx: number; // displacement in grid units
  dy: number;
  vx: number;
  vy: number;
}

export interface GoldenTelegraph {
  x: number;
  y: number;
  timer: number;
}

export interface NeonRunSummary {
  score: number;
  maxCombo: number;
  grazes: number;
  clutchSaves: number;
  length: number;
  stageReached: number;
  sporesEarned: number;
  board: BoardKind;
  rank: number;
  isNewBest: boolean;
  canRevive: boolean;
  podReady: boolean;
  deathReason: string;
}

export interface NeonEngineCallbacks {
  onRankUp: (newRank: number, passedName: string) => void;
  onBuff: (id: PodBuffId) => void;
  onStageShift: (stage: number, label: string) => void;
  onMissionEvent: (metric: MissionMetric, value: number, mode?: 'add' | 'set') => void;
  onGameOver: (summary: NeonRunSummary) => void;
}

const COYOTE_GRACE_SEC = 0.12;

export class NeonVineEngine {
  public readonly juice = new GameJuice();
  public readonly items: GridItem[] = [];
  public readonly portals: WarpPair[] = [];
  public readonly thorns: ThornBud[] = [];
  public readonly particles: PollenParticle[] = [];
  public readonly rings: BloomRing[] = [];
  public readonly popups: GridPopup[] = [];
  public readonly spinePulses: SpinePulse[] = [];
  public readonly afterimages: Afterimage[] = [];
  public readonly gridNodes: ReactiveNode[] = [];

  public mode: 'attract' | 'playing' | 'gameover' = 'attract';
  public board: BoardKind = 'global';
  public elapsed = 0;
  public zoomPunch = 0;
  public screenFlash = 0;
  public eatPulse = 0;

  // Snake grid state + interpolation
  public body: GridPt[] = [];
  public prevBody: GridPt[] = [];
  public dir: GridPt = { x: 1, y: 0 };
  public turnQueue: GridPt[] = [];
  public growPending = 0;
  public overclockHeld = false;
  public tickAccum = 0;
  public tickInterval = 0.125;

  // Celeste-grade Coyote Wall/Hazard Grace state
  public coyoteTimer = 0;
  public coyoteReason = '';
  public runClutchSaves = 0;
  public runGrazes = 0;
  private grazeCooldown = 0;

  // Score, combo, stages, VAV buffs
  public score = 0;
  public combo = 0;
  public maxCombo = 0;
  public comboTimer = 0;
  public comboDuration = 4.2;
  public stage = 1;
  public shieldsRemaining = 0;
  public shieldInvuln = 0;
  public activeBuff: { id: PodBuffId; remaining: number; duration: number } | null = null;
  public goldenTelegraph: GoldenTelegraph | null = null;
  public revivedThisRun = false;
  public lastPassedRank = 999;

  private goldenCooldown = 14;
  private podCooldown = 11;
  private thornCooldown = 8;
  private rng: () => number = Math.random;
  private save: NeonSave;
  private readonly leaderboard: OnlineLeaderboard;
  private readonly callbacks: NeonEngineCallbacks;

  constructor(save: NeonSave, leaderboard: OnlineLeaderboard, callbacks: NeonEngineCallbacks) {
    this.save = save;
    this.leaderboard = leaderboard;
    this.callbacks = callbacks;
    this.initReactiveGrid();
    this.setupAttract();
  }

  private initReactiveGrid(): void {
    this.gridNodes.length = 0;
    for (let y = 0; y <= GRID_ROWS; y++) {
      for (let x = 0; x <= GRID_COLS; x++) {
        this.gridNodes.push({ ox: x, oy: y, dx: 0, dy: 0, vx: 0, vy: 0 });
      }
    }
  }

  public applyGridImpulse(gx: number, gy: number, strength: number, radius = 4.2): void {
    const r2 = radius * radius;
    const cx = gx + 0.5;
    const cy = gy + 0.5;
    for (let i = 0; i < this.gridNodes.length; i++) {
      const n = this.gridNodes[i];
      // Pin outer border vertices so the greenhouse frame stays crisp!
      if (n.ox === 0 || n.oy === 0 || n.ox === GRID_COLS || n.oy === GRID_ROWS) continue;
      const dx = n.ox - cx;
      const dy = n.oy - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0.001 && d2 < r2) {
        const d = Math.sqrt(d2);
        const falloff = 1 - d / radius;
        const push = strength * falloff * falloff;
        n.vx += (dx / d) * push;
        n.vy += (dy / d) * push;
      }
    }
  }

  public updateSaveRef(save: NeonSave): void {
    this.save = save;
  }

  public getSkin(): CyberSkin {
    return CYBER_SKINS.find((s) => s.id === this.save.selectedSkin) ?? CYBER_SKINS[0];
  }

  public getInterpolationAlpha(): number {
    if (this.coyoteTimer > 0) return 0.96; // Hold tense right at the edge during grace!
    return Math.max(0, Math.min(1, this.tickAccum / Math.max(0.01, this.tickInterval)));
  }

  public setupAttract(): void {
    this.mode = 'attract';
    this.rng = Math.random;
    this.resetBoard();
    this.portals.push({
      a: { x: 5, y: 5 },
      b: { x: GRID_COLS - 6, y: GRID_ROWS - 6 },
      color: '#5bf7ff',
    });
  }

  public startRun(board: BoardKind): void {
    this.board = board;
    this.mode = 'playing';
    this.rng = board === 'daily' ? mulberry32(getDailySeed('neon-vine')) : Math.random;
    this.resetBoard();
    this.shieldsRemaining = this.save.upgrades.startShield;
    this.comboDuration = 4.2 + this.save.upgrades.comboWindow * 0.55;
    this.revivedThisRun = false;
    const startInfo = this.leaderboard.getNextRival(this.board, 0);
    this.lastPassedRank = startInfo.currentRank;
    this.zoomPunch = 0.05;
    this.applyGridImpulse(GRID_COLS / 2, GRID_ROWS / 2, 11, 6);
    audioJuice.startMusic('cyber-botanical');
    audioJuice.setMusicFocus('play');
    audioJuice.setMusicIntensity(0.22);
    audioJuice.playBoing(290);
    portalSdk.gameplayStart();
  }

  public reviveRun(): void {
    if (this.mode !== 'gameover' || this.revivedThisRun) return;
    this.revivedThisRun = true;
    this.thorns.length = 0;
    const keepLen = Math.max(4, Math.min(10, Math.floor(this.body.length * 0.55)));
    const cx = Math.floor(GRID_COLS / 2);
    const cy = Math.floor(GRID_ROWS / 2);
    this.body = [];
    for (let i = 0; i < keepLen; i++) {
      this.body.push({ x: cx - i, y: cy });
    }
    this.prevBody = this.body.map((p) => ({ ...p }));
    this.dir = { x: 1, y: 0 };
    this.turnQueue = [];
    this.coyoteTimer = 0;
    this.shieldInvuln = 3.5;
    this.tickAccum = 0;
    this.mode = 'playing';
    this.applyGridImpulse(cx, cy, 16, 6.5);
    this.spawnRing(cx, cy, '#5bf7ff', 4.5);
    this.spawnPollen(cx, cy, '#5bf7ff', 24);
    this.spawnGridPopup(cx, cy - 0.6, 'PHASE REVIVE!', '#5bf7ff', 1.3, 1.1);
    audioJuice.playChordFanfare('minorPent', 62);
    portalSdk.gameplayStart();
  }

  private resetBoard(): void {
    this.items.length = 0;
    this.portals.length = 0;
    this.thorns.length = 0;
    this.particles.length = 0;
    this.rings.length = 0;
    this.popups.length = 0;
    this.spinePulses.length = 0;
    this.afterimages.length = 0;
    this.juice.popups.length = 0;
    this.zoomPunch = 0;
    this.screenFlash = 0;
    this.eatPulse = 0;
    this.coyoteTimer = 0;
    this.coyoteReason = '';
    this.runClutchSaves = 0;
    this.runGrazes = 0;
    this.grazeCooldown = 0;

    for (const n of this.gridNodes) {
      n.dx = 0;
      n.dy = 0;
      n.vx = 0;
      n.vy = 0;
    }

    const cx = Math.floor(GRID_COLS / 2) - 2;
    const cy = Math.floor(GRID_ROWS / 2);
    this.body = [
      { x: cx, y: cy },
      { x: cx - 1, y: cy },
      { x: cx - 2, y: cy },
      { x: cx - 3, y: cy },
    ];
    this.prevBody = this.body.map((p) => ({ ...p }));
    this.dir = { x: 1, y: 0 };
    this.turnQueue = [];
    this.growPending = 0;
    this.tickAccum = 0;
    this.elapsed = 0;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.stage = 1;
    this.shieldInvuln = 0;
    this.activeBuff = null;
    this.goldenTelegraph = null;
    this.goldenCooldown = 12;
    this.podCooldown = 9;
    this.thornCooldown = 7;

    this.spawnItem('lotus');
    this.spawnItem('lotus');
  }

  public queueDirection(dx: number, dy: number): void {
    if (this.mode !== 'playing') return;

    // CELESTE COYOTE RESCUE: If paused in the 120ms danger grace window, check if this turn saves us!
    if (this.coyoteTimer > 0) {
      if (dx === -this.dir.x && dy === -this.dir.y) return;
      if (dx === this.dir.x && dy === this.dir.y) return;
      const head = this.body[0];
      const test = this.checkCellFate(head.x + dx, head.y + dy);
      if (!test.fatal) {
        this.coyoteTimer = 0;
        this.dir = { x: dx, y: dy };
        this.turnQueue = [];
        this.runClutchSaves++;
        const bonus = Math.round(45 * getMissionScoreMultiplier(this.save.missionsCompleted));
        this.score += bonus;
        this.zoomPunch = 0.05;
        this.applyGridImpulse(head.x, head.y, 12, 4.5);
        this.spawnRing(head.x, head.y, '#5bf7ff', 3.0);
        this.spawnPollen(head.x, head.y, '#5bf7ff', 14);
        this.spawnGridPopup(head.x, head.y - 0.5, `CLUTCH SAVE! +${bonus}`, '#5bf7ff', 1.22, 1.0);
        audioJuice.playClutchSave();
        this.callbacks.onMissionEvent('clutchSave', 1, 'add');
        this.checkLiveRankOvertake();
        this.stepGridTick();
        return;
      }
    }

    const last = this.turnQueue.length > 0 ? this.turnQueue[this.turnQueue.length - 1] : this.dir;
    if ((dx === last.x && dy === last.y) || (dx === -last.x && dy === -last.y)) return;
    if (this.turnQueue.length < 2) {
      this.turnQueue.push({ x: dx, y: dy });
    } else {
      this.turnQueue[1] = { x: dx, y: dy };
    }
    audioJuice.playTurnTick();
  }

  public step(rawDt: number): void {
    const dt = this.juice.step(rawDt);
    if (dt <= 0) return;
    this.elapsed += dt;

    if (this.shieldInvuln > 0) this.shieldInvuln = Math.max(0, this.shieldInvuln - dt);
    if (this.grazeCooldown > 0) this.grazeCooldown = Math.max(0, this.grazeCooldown - dt);

    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.combo = 0;
    }

    if (this.activeBuff) {
      this.activeBuff.remaining -= dt;
      if (this.activeBuff.remaining <= 0) this.activeBuff = null;
    }

    // Update spring-mass reactive neon grid (Geometry Wars elastic physics!)
    const stiffness = 135;
    const damping = Math.pow(0.015, dt);
    for (let i = 0; i < this.gridNodes.length; i++) {
      const n = this.gridNodes[i];
      if (n.dx === 0 && n.dy === 0 && n.vx === 0 && n.vy === 0) continue;
      n.vx += -n.dx * stiffness * dt;
      n.vy += -n.dy * stiffness * dt;
      n.vx *= damping;
      n.vy *= damping;
      n.dx += n.vx * dt;
      n.dy += n.vy * dt;
      if (Math.abs(n.dx) < 0.0005 && Math.abs(n.dy) < 0.0005 && Math.abs(n.vx) < 0.005 && Math.abs(n.vy) < 0.005) {
        n.dx = 0;
        n.dy = 0;
        n.vx = 0;
        n.vy = 0;
      }
    }

    // Update VFX springs, pulses, afterimages, particles, rings, popups
    this.zoomPunch *= Math.pow(0.002, dt);
    this.screenFlash = Math.max(0, this.screenFlash - dt * 6.5);
    this.eatPulse *= Math.pow(0.0008, dt);

    for (let i = this.spinePulses.length - 1; i >= 0; i--) {
      const sp = this.spinePulses[i];
      sp.pos += sp.speed * dt;
      if (sp.pos > this.body.length + 2) this.spinePulses.splice(i, 1);
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const af = this.afterimages[i];
      af.age += dt;
      if (af.age >= af.life) this.afterimages.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.08, dt);
      p.vy *= Math.pow(0.08, dt);
      if (p.age >= p.life) this.particles.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      if (r.age >= r.life) this.rings.splice(i, 1);
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.age += dt;
      pop.y -= 1.35 * dt;
      if (pop.age >= pop.duration) this.popups.splice(i, 1);
    }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.age += dt;
      if (it.ttl > 0 && it.age >= it.ttl) this.items.splice(i, 1);
    }

    if (this.mode === 'playing') {
      if (this.goldenTelegraph) {
        this.goldenTelegraph.timer -= dt;
        if (this.goldenTelegraph.timer <= 0) {
          const { x, y } = this.goldenTelegraph;
          this.goldenTelegraph = null;
          this.items.push({ x, y, kind: 'golden', age: 0, ttl: 10.5 });
          this.applyGridImpulse(x, y, 11, 4.5);
          this.spawnRing(x, y, '#ffd84d', 3.4);
          this.spawnPollen(x, y, '#ffd84d', 16);
          audioJuice.playBoing(380);
        }
      } else if (!this.items.some((i) => i.kind === 'golden')) {
        this.goldenCooldown -= dt;
        if (this.goldenCooldown <= 0) {
          this.goldenCooldown = this.stage >= 4 ? 11 : 17;
          const pt = this.findFreeCell(2);
          if (pt) this.goldenTelegraph = { x: pt.x, y: pt.y, timer: 2.4 };
        }
      }

      if (!this.items.some((i) => i.kind === 'pod')) {
        this.podCooldown -= dt;
        if (this.podCooldown <= 0) {
          this.podCooldown = Math.max(8, 13 - this.save.upgrades.podLuck * 0.6);
          this.spawnItem('pod');
        }
      }

      for (let i = this.thorns.length - 1; i >= 0; i--) {
        const th = this.thorns[i];
        if (th.warmup > 0) th.warmup -= dt;
        else {
          th.life -= dt;
          if (th.life <= 0) this.thorns.splice(i, 1);
        }
      }
      if (this.stage >= 3) {
        this.thornCooldown -= dt;
        const maxThorns = this.stage >= 4 ? 6 : 4;
        if (this.thornCooldown <= 0 && this.thorns.length < maxThorns) {
          this.thornCooldown = 5.5;
          const pt = this.findFreeCell(3);
          if (pt) {
            this.thorns.push({ x: pt.x, y: pt.y, warmup: 2.5, life: 18 });
            this.spawnRing(pt.x, pt.y, '#ff3d6e', 2.2);
          }
        }
      }
    }

    if (this.mode === 'gameover') {
      audioJuice.setLoop(false);
      audioJuice.setMusicIntensity(0.08);
      audioJuice.setMusicFocus('menu');
      return;
    }

    // Drive adaptive Cyber-Botanical music intensity
    if (this.mode === 'playing') {
      const isFever =
        this.combo >= 6 ||
        this.overclockHeld ||
        this.activeBuff?.id === 'overbloom3x' ||
        this.stage >= 4;
      const heat = Math.min(
        1,
        0.18 +
          (this.stage - 1) * 0.14 +
          Math.min(0.36, this.combo * 0.045) +
          (this.overclockHeld ? 0.25 : 0) +
          (this.activeBuff ? 0.18 : 0),
      );
      audioJuice.setMusicIntensity(heat);
      audioJuice.setMusicFocus(isFever ? 'fever' : 'play');
    } else {
      audioJuice.setMusicIntensity(0.08);
      audioJuice.setMusicFocus('menu');
    }

    // Count down Celeste Coyote Grace if currently poised on a fatal cell
    if (this.coyoteTimer > 0) {
      this.coyoteTimer -= dt;
      if (this.coyoteTimer <= 0) {
        this.coyoteTimer = 0;
        this.triggerGameOver(this.coyoteReason || 'Shattered on Impact!');
      }
      return;
    }

    const baseInterval = Math.max(0.072, 0.128 - Math.min(this.score, 2200) * 0.000022);
    let mult = 1;
    if (this.activeBuff?.id === 'chrono') mult *= 1.48;
    if (this.mode === 'playing' && this.overclockHeld) mult *= 0.65;
    this.tickInterval = baseInterval * mult;

    audioJuice.setLoop(this.mode === 'playing' && this.overclockHeld, 1150);

    this.tickAccum += dt;
    while (this.tickAccum >= this.tickInterval) {
      this.tickAccum -= this.tickInterval;
      if (this.mode === 'attract') {
        this.chooseAttractDirection();
      }
      this.stepGridTick();
      if (this.mode !== 'playing' && this.mode !== 'attract') break;
      if (this.coyoteTimer > 0) break;
    }
  }

  private checkCellFate(
    tx: number,
    ty: number,
  ): { fatal: boolean; reason: string; wrappedX: number; wrappedY: number; hitThorn?: ThornBud } {
    const isPhase = this.activeBuff?.id === 'phase' || this.shieldInvuln > 0;
    let nx = tx;
    let ny = ty;

    if (nx < 0 || ny < 0 || nx >= GRID_COLS || ny >= GRID_ROWS) {
      if (isPhase) {
        nx = (nx + GRID_COLS) % GRID_COLS;
        ny = (ny + GRID_ROWS) % GRID_ROWS;
      } else {
        return { fatal: true, reason: 'Shattered on the Greenhouse Wall!', wrappedX: (nx + GRID_COLS) % GRID_COLS, wrappedY: (ny + GRID_ROWS) % GRID_ROWS };
      }
    }

    const thorn = this.thorns.find((t) => t.warmup <= 0 && t.x === nx && t.y === ny);
    if (thorn && !isPhase) {
      return { fatal: true, reason: 'Zapped by a Laser-Thorn Bud!', wrappedX: nx, wrappedY: ny, hitThorn: thorn };
    }

    const checkLen = this.growPending > 0 ? this.body.length : this.body.length - 1;
    for (let i = 0; i < checkLen; i++) {
      if (this.body[i].x === nx && this.body[i].y === ny && !isPhase) {
        return { fatal: true, reason: 'Tangled in your own Neon Vine!', wrappedX: nx, wrappedY: ny };
      }
    }

    return { fatal: false, reason: '', wrappedX: nx, wrappedY: ny };
  }

  private chooseAttractDirection(): void {
    const head = this.body[0];
    const target = this.items[0] ?? { x: GRID_COLS / 2, y: GRID_ROWS / 2 };
    const candidates: GridPt[] = [
      { x: 1, y: 0 },
      { x: -1, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: -1 },
    ].filter((d) => !(d.x === -this.dir.x && d.y === -this.dir.y));

    let best = this.dir;
    let bestScore = -1e9;
    for (const c of candidates) {
      const nx = head.x + c.x;
      const ny = head.y + c.y;
      if (nx < 0 || ny < 0 || nx >= GRID_COLS || ny >= GRID_ROWS) continue;
      if (this.body.some((seg) => seg.x === nx && seg.y === ny)) continue;
      const dist = Math.abs(nx - target.x) + Math.abs(ny - target.y);
      const s = -dist + (c.x === this.dir.x && c.y === this.dir.y ? 0.4 : 0);
      if (s > bestScore) {
        bestScore = s;
        best = c;
      }
    }
    this.dir = best;
  }

  private stepGridTick(): void {
    if (this.turnQueue.length > 0) {
      this.dir = this.turnQueue.shift()!;
    }

    const head = this.body[0];
    const fate = this.checkCellFate(head.x + this.dir.x, head.y + this.dir.y);

    if (fate.fatal) {
      if (this.mode === 'playing' && this.tryConsumeBioBarrier(head.x, head.y)) {
        if (fate.hitThorn) {
          this.thorns.splice(this.thorns.indexOf(fate.hitThorn), 1);
        }
      } else if (this.mode === 'playing') {
        // Enter 120ms Celeste Coyote Grace window!
        this.coyoteTimer = COYOTE_GRACE_SEC;
        this.coyoteReason = fate.reason;
        this.tickAccum = 0;
        this.spawnPollen(head.x + this.dir.x * 0.4, head.y + this.dir.y * 0.4, '#ff3d6e', 6);
        return;
      } else {
        this.setupAttract();
        return;
      }
    }

    this.prevBody = this.body.map((p) => ({ ...p }));
    let nx = fate.wrappedX;
    let ny = fate.wrappedY;

    // Subtle bioluminescent grid wake under the serpent head!
    this.applyGridImpulse(nx, ny, this.overclockHeld ? 4.5 : 2.1, 2.4);

    if (this.mode === 'playing' && (this.overclockHeld || this.activeBuff?.id === 'phase')) {
      const skin = this.getSkin();
      this.afterimages.push({
        x: head.x,
        y: head.y,
        angle: Math.atan2(this.dir.y, this.dir.x),
        color: this.activeBuff?.id === 'phase' ? '#c270ff' : skin.head,
        age: 0,
        life: 0.28,
      });
    }

    // Quantum Warp Gate check
    for (const portal of this.portals) {
      if (nx === portal.a.x && ny === portal.a.y) {
        nx = portal.b.x;
        ny = portal.b.y;
        this.applyGridImpulse(portal.a.x, portal.a.y, 13, 4.5);
        this.applyGridImpulse(portal.b.x, portal.b.y, 13, 4.5);
        this.spawnRing(portal.a.x, portal.a.y, portal.color, 2.5);
        this.spawnRing(portal.b.x, portal.b.y, portal.color, 2.8);
        if (this.mode === 'playing') {
          this.zoomPunch = 0.045;
          audioJuice.playPortalWarp();
          this.callbacks.onMissionEvent('portalWarp', 1, 'add');
        }
        break;
      } else if (nx === portal.b.x && ny === portal.b.y) {
        nx = portal.a.x;
        ny = portal.a.y;
        this.applyGridImpulse(portal.b.x, portal.b.y, 13, 4.5);
        this.applyGridImpulse(portal.a.x, portal.a.y, 13, 4.5);
        this.spawnRing(portal.b.x, portal.b.y, portal.color, 2.5);
        this.spawnRing(portal.a.x, portal.a.y, portal.color, 2.8);
        if (this.mode === 'playing') {
          this.zoomPunch = 0.045;
          audioJuice.playPortalWarp();
          this.callbacks.onMissionEvent('portalWarp', 1, 'add');
        }
        break;
      }
    }

    // Advance snake body
    this.body.unshift({ x: nx, y: ny });
    if (this.growPending > 0) {
      this.growPending--;
      this.prevBody.push({ ...this.prevBody[this.prevBody.length - 1] });
    } else {
      this.body.pop();
    }

    // Pac-Man CE Near-Miss / Graze Check!
    if (this.mode === 'playing' && this.grazeCooldown <= 0) {
      this.checkNearMissGraze(nx, ny);
    }

    // Item pickups
    const idx = this.items.findIndex((it) => it.x === nx && it.y === ny);
    if (idx >= 0) {
      const eaten = this.items.splice(idx, 1)[0];
      this.handleItemEaten(eaten);
    }

    const lotusCount = this.items.filter((it) => it.kind === 'lotus').length;
    if (lotusCount < 2) {
      this.spawnItem('lotus');
    }
  }

  private checkNearMissGraze(hx: number, hy: number): void {
    // Check perpendicular sides (left & right of travel direction) for thorns or coiled body
    const perpA = { x: hx - this.dir.y, y: hy + this.dir.x };
    const perpB = { x: hx + this.dir.y, y: hy - this.dir.x };
    const sides = [perpA, perpB];

    let grazedPt: GridPt | null = null;
    let isThornGraze = false;

    for (const s of sides) {
      const nearThorn = this.thorns.find((t) => t.warmup <= 0 && t.x === s.x && t.y === s.y);
      if (nearThorn) {
        grazedPt = s;
        isThornGraze = true;
        break;
      }
      // Skimming beside own coiled body (index >= 4 so turns don't false-trigger!)
      for (let i = 4; i < this.body.length; i++) {
        if (this.body[i].x === s.x && this.body[i].y === s.y) {
          grazedPt = s;
          break;
        }
      }
      if (grazedPt) break;
    }

    if (grazedPt) {
      this.grazeCooldown = 0.55;
      this.runGrazes++;
      const mult = getMissionScoreMultiplier(this.save.missionsCompleted) * (this.overclockHeld ? 1.5 : 1);
      const pts = Math.round((isThornGraze ? 30 : 18) * mult);
      this.score += pts;
      if (this.combo >= 1) {
        this.comboTimer = Math.min(this.comboDuration, this.comboTimer + 1.1);
      }
      const mx = (hx + grazedPt.x) * 0.5;
      const my = (hy + grazedPt.y) * 0.5;
      this.applyGridImpulse(mx, my, 8.5, 3.2);
      this.spawnPollen(mx, my, '#5bf7ff', 9);
      this.spawnGridPopup(hx, hy - 0.45, `GRAZE +${pts}`, '#5bf7ff', 0.98, 0.72);
      audioJuice.playGraze();
      this.callbacks.onMissionEvent('graze', 1, 'add');
      this.checkLiveRankOvertake();
    }
  }

  private tryConsumeBioBarrier(x: number, y: number): boolean {
    if (this.mode !== 'playing' || this.shieldsRemaining <= 0) return false;
    this.shieldsRemaining--;
    this.shieldInvuln = 2.4;
    this.juice.triggerHitStop(0.05);
    this.juice.addShake(0.5);
    this.zoomPunch = 0.06;
    this.applyGridImpulse(x, y, 16, 5.5);
    this.spawnRing(x, y, '#5bf7ff', 3.8);
    this.spawnPollen(x, y, '#5bf7ff', 22);
    this.spawnGridPopup(x, y - 0.5, 'BIO BARRIER SAVED!', '#5bf7ff', 1.25, 1.1);
    audioJuice.playSmash();
    return true;
  }

  private handleItemEaten(item: GridItem): void {
    if (this.mode === 'attract') {
      if (this.body.length < 12) this.growPending += 1;
      this.applyGridImpulse(item.x, item.y, 10, 4);
      this.spawnRing(item.x, item.y, '#30ff9f', 2.4);
      this.spawnPollen(item.x, item.y, '#ff5eb5', 10);
      return;
    }

    this.combo = Math.min(10, this.combo + 1);
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboTimer = this.comboDuration;
    this.eatPulse = 0.9;
    this.callbacks.onMissionEvent('maxCombo', this.combo, 'set');

    const missionMult = getMissionScoreMultiplier(this.save.missionsCompleted);
    const overclockMult = this.overclockHeld ? 1.5 : 1;
    const buffMult =
      this.activeBuff?.id === 'overbloom3x' ? 3 : this.activeBuff?.id === 'chrono' ? 2 : 1;
    const comboMult = 1 + (this.combo - 1) * 0.25;

    if (item.kind === 'lotus') {
      const pts = Math.round(25 * comboMult * overclockMult * buffMult * missionMult);
      this.score += pts;
      this.growPending += 1;
      this.applyGridImpulse(item.x, item.y, 12 + this.combo * 0.9, 4.4);
      this.spinePulses.push({ pos: 0, color: this.combo >= 5 ? '#ffd84d' : '#ff5eb5', speed: 22 });
      this.spawnRing(item.x, item.y, '#ff5eb5', 2.5);
      this.spawnPollen(item.x, item.y, '#ff5eb5', 13);
      this.juice.addShake(0.15);
      audioJuice.playHarmonicPickup(this.combo - 1, 'minorPent', 62);
      if (this.combo === 10) {
        this.zoomPunch = 0.06;
        audioJuice.playChordFanfare('minorPent', 62);
      }
      this.spawnGridPopup(
        item.x,
        item.y - 0.35,
        this.combo >= 3 ? `+${pts} ×${this.combo}` : `+${pts}`,
        this.combo >= 5 ? '#ffd84d' : '#5bf7ff',
        this.combo >= 5 ? 1.18 : 1,
        0.75,
      );
      this.callbacks.onMissionEvent('eatLotus', 1, 'add');
      if (this.overclockHeld) this.callbacks.onMissionEvent('overclockEat', 1, 'add');
    } else if (item.kind === 'golden') {
      const pts = Math.round(140 * comboMult * overclockMult * buffMult * missionMult);
      this.score += pts;
      this.growPending += 2;
      this.juice.triggerHitStop(0.055);
      this.juice.addShake(0.58);
      this.zoomPunch = 0.085;
      this.screenFlash = 0.45;
      this.applyGridImpulse(item.x, item.y, 20, 6.5);
      this.spinePulses.push({ pos: 0, color: '#ffd84d', speed: 26 });
      this.spawnRing(item.x, item.y, '#ffd84d', 4.6);
      this.spawnPollen(item.x, item.y, '#ffd84d', 28);
      this.spawnGridPopup(item.x, item.y - 0.5, `+${pts} GOLDEN LOTUS!`, '#ffd84d', 1.35, 1.15);
      audioJuice.playChordFanfare('minorPent', 62);
      this.callbacks.onMissionEvent('eatGolden', 1, 'add');
      portalSdk.happyTime();
    } else if (item.kind === 'pod') {
      const pts = Math.round(60 * comboMult * overclockMult * missionMult);
      this.score += pts;
      this.juice.triggerHitStop(0.045);
      this.juice.addShake(0.42);
      this.zoomPunch = 0.06;
      this.applyGridImpulse(item.x, item.y, 17, 5.5);
      this.spinePulses.push({ pos: 0, color: '#c270ff', speed: 24 });
      this.spawnRing(item.x, item.y, '#c270ff', 4.0);
      this.spawnPollen(item.x, item.y, '#c270ff', 24);
      audioJuice.playChordFanfare('minorPent', 65);
      this.callbacks.onMissionEvent('eatPod', 1, 'add');
      this.triggerRandomPodBuff(item.x, item.y);
    }

    this.checkStageProgression();
    this.checkLiveRankOvertake();
  }

  private triggerRandomPodBuff(x: number, y: number): void {
    const ids: PodBuffId[] = ['phase', 'chrono', 'trimCash', 'hyperBloom', 'overbloom3x'];
    const chosen = ids[Math.floor(this.rng() * ids.length)];
    const def = POD_BUFFS[chosen];
    const luckMult = 1 + this.save.upgrades.podLuck * 0.12;
    this.activeBuff = { id: chosen, remaining: def.duration * luckMult, duration: def.duration * luckMult };

    if (chosen === 'trimCash') {
      const trimCount = Math.min(5, Math.max(0, this.body.length - 4));
      for (let i = 0; i < trimCount; i++) {
        const tail = this.body.pop();
        if (tail) this.spawnPollen(tail.x, tail.y, '#30ff9f', 8);
      }
      this.prevBody = this.body.map((p) => ({ ...p }));
      const bonus = 80 + trimCount * 20;
      this.score += bonus;
      this.spawnGridPopup(x, y - 0.6, `TRIMMED! +${bonus}`, '#30ff9f', 1.3, 1.15);
    } else if (chosen === 'hyperBloom') {
      for (let i = 0; i < 5; i++) this.spawnItem('lotus');
      this.spawnGridPopup(x, y - 0.6, 'HYPER BLOOM! +5', '#ff5eb5', 1.3, 1.15);
    } else {
      this.spawnGridPopup(x, y - 0.6, `${def.label}!`, def.color, 1.3, 1.15);
    }
    this.callbacks.onBuff(chosen);
  }

  private checkStageProgression(): void {
    if (this.stage === 1 && this.score >= 180) {
      this.stage = 2;
      this.spawnWarpPair('#5bf7ff');
      this.zoomPunch = 0.055;
      this.callbacks.onStageShift(2, 'STAGE 2 // QUANTUM WARP GATES ONLINE');
      this.callbacks.onMissionEvent('reachStage', 2, 'set');
      audioJuice.playChordFanfare('minorPent', 62);
    } else if (this.stage === 2 && this.score >= 420) {
      this.stage = 3;
      this.zoomPunch = 0.055;
      this.callbacks.onStageShift(3, 'STAGE 3 // LASER-THORN BUDS DETECTED');
      this.callbacks.onMissionEvent('reachStage', 3, 'set');
      audioJuice.playChordFanfare('minorPent', 65);
    } else if (this.stage === 3 && this.score >= 780) {
      this.stage = 4;
      this.spawnWarpPair('#ff5eb5');
      this.zoomPunch = 0.07;
      this.callbacks.onStageShift(4, 'STAGE 4 // SOLAR GREENHOUSE OVERDRIVE');
      this.callbacks.onMissionEvent('reachStage', 4, 'set');
      portalSdk.happyTime();
      audioJuice.playChordFanfare('minorPent', 69);
    }
  }

  private spawnWarpPair(color: string): void {
    const a = this.findFreeCell(2);
    const b = this.findFreeCell(2, a ? [a] : []);
    if (a && b) {
      this.portals.push({ a, b, color });
      this.applyGridImpulse(a.x, a.y, 12, 4);
      this.applyGridImpulse(b.x, b.y, 12, 4);
      this.spawnRing(a.x, a.y, color, 3.2);
      this.spawnRing(b.x, b.y, color, 3.2);
    }
  }

  private checkLiveRankOvertake(): void {
    const info = this.leaderboard.getNextRival(this.board, this.score);
    if (info.currentRank < this.lastPassedRank) {
      const entries = this.leaderboard.getEntries(this.board).filter((e) => e.id !== this.leaderboard.playerId);
      const passedIdx = Math.min(entries.length - 1, Math.max(0, info.currentRank));
      const passedName = entries[passedIdx]?.name ?? 'Rival';
      this.lastPassedRank = info.currentRank;
      const head = this.body[0];
      this.spawnGridPopup(head.x, head.y - 0.7, `RANK #${info.currentRank}!`, '#ffd84d', 1.35, 1.1);
      this.spawnRing(head.x, head.y, '#ffd84d', 3.5);
      audioJuice.playChordFanfare('minorPent', 69);
      if (info.currentRank <= 3) portalSdk.happyTime();
      this.callbacks.onRankUp(info.currentRank, passedName);
    }
  }

  private triggerGameOver(reason: string): void {
    if (this.mode === 'attract') {
      this.setupAttract();
      return;
    }
    this.mode = 'gameover';
    audioJuice.setLoop(false);
    audioJuice.playBonk();
    audioJuice.playFail();
    this.juice.triggerHitStop(0.08);
    this.juice.addShake(0.85);
    portalSdk.gameplayStop();

    const head = this.body[0];
    this.applyGridImpulse(head.x, head.y, 24, 7.5);
    this.spawnRing(head.x, head.y, '#ff3d6e', 5.0);
    this.spawnPollen(head.x, head.y, '#ff3d6e', 30);

    const yieldMult = 1 + this.save.upgrades.sporeYield * 0.14;
    const sporesEarned = Math.max(
      12,
      Math.round((this.score * 0.16 + this.maxCombo * 8 + this.runGrazes * 3 + this.runClutchSaves * 10) * yieldMult),
    );
    const finalScore = this.score;
    const finalLen = this.body.length;
    const finalCombo = this.maxCombo;
    const finalGrazes = this.runGrazes;
    const finalSaves = this.runClutchSaves;
    const stageReached = this.stage;

    void this.leaderboard.submitScore(this.board, finalScore, this.getSkin().id).then((res) => {
      if (res.isNewBest && finalScore > 120) portalSdk.happyTime();
      const podGain = Math.min(60, 26 + Math.floor(finalScore / 28) + this.save.upgrades.podLuck * 4);
      this.callbacks.onGameOver({
        score: finalScore,
        maxCombo: finalCombo,
        grazes: finalGrazes,
        clutchSaves: finalSaves,
        length: finalLen,
        stageReached,
        sporesEarned,
        board: this.board,
        rank: res.rank,
        isNewBest: res.isNewBest,
        canRevive: !this.revivedThisRun && finalScore >= 140,
        podReady: this.save.podCharge + podGain >= 100,
        deathReason: reason,
      });
    });
  }

  private findFreeCell(minHeadDist = 2, extraAvoid: GridPt[] = []): GridPt | null {
    const head = this.body[0];
    for (let tries = 0; tries < 80; tries++) {
      const x = Math.floor(this.rng() * GRID_COLS);
      const y = Math.floor(this.rng() * GRID_ROWS);
      if (head && Math.abs(x - head.x) + Math.abs(y - head.y) < minHeadDist) continue;
      if (this.body.some((s) => s.x === x && s.y === y)) continue;
      if (this.items.some((i) => i.x === x && i.y === y)) continue;
      if (this.thorns.some((t) => t.x === x && t.y === y)) continue;
      if (this.portals.some((p) => (p.a.x === x && p.a.y === y) || (p.b.x === x && p.b.y === y))) continue;
      if (extraAvoid.some((e) => e.x === x && e.y === y)) continue;
      return { x, y };
    }
    return null;
  }

  private spawnItem(kind: GridItem['kind']): void {
    const pt = this.findFreeCell(2);
    if (!pt) return;
    this.items.push({ x: pt.x, y: pt.y, kind, age: 0, ttl: kind === 'pod' ? 12 : 0 });
    if (kind === 'pod') {
      this.applyGridImpulse(pt.x, pt.y, 10, 4);
      this.spawnRing(pt.x, pt.y, '#c270ff', 2.8);
    }
  }

  private spawnPollen(gx: number, gy: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 6.5;
      this.particles.push({
        x: gx + 0.5,
        y: gy + 0.5,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        radius: 0.08 + Math.random() * 0.12,
        color,
        age: 0,
        life: 0.4 + Math.random() * 0.35,
      });
    }
  }

  private spawnRing(gx: number, gy: number, color: string, maxRadius: number): void {
    this.rings.push({ x: gx + 0.5, y: gy + 0.5, color, age: 0, life: 0.55, maxRadius });
  }

  private spawnGridPopup(
    gx: number,
    gy: number,
    text: string,
    color: string,
    scale = 1,
    duration = 0.85,
  ): void {
    this.popups.push({ x: gx, y: gy, text, color, scale, age: 0, duration });
  }
}
