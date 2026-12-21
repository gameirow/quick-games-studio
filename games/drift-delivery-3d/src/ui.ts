/**
 * Minimalist Swiss-Japanese Motorsport UI Controller:
 * - Calm obsidian floating title dock + top-left telemetry lockup (lets the 3D Tokyo truck shine!)
 * - Practical 3-Tab Animated Garage (PAINT | PARTS | TRUCKS) — zero scrolling wall of clutter!
 * - Non-blocking Progressive / Gradual Animated In-Drive Instruction Cues (learns-by-doing, 1 micro-step at a time!)
 * - Clean Telemetry HUD + Curved Arc Gauges + Strict Medals + VIP Tip Spinner Reel!
 */

import {
  CARGOS,
  courseTheme,
  ENDLESS_ORDER,
  ORDERS,
  PAINT_LIVERIES,
  UPGRADES,
  VEHICLES,
  getNextDeliveryOrderId,
  getUnlockRequirementLabel,
  getUpgradeCost,
  hasAffordableUpgradeOrVehicle,
  isOrderUnlocked,
  type CupId,
  type MedalRank,
  type OrderDef,
  type UpgradeDef,
} from './config';
import type { GhostField } from './ghosts';
import { GHOST_COLORS, type Pace } from './ghostLap';
import type { TrackSample } from './track';
import { getContractMultiplier, type SaveData } from './save';
import { DAILY_REWARD_LADDER, getDailyBonusStatus } from '../../../shared/dailyBonus';
import type { BoardKind, NextRivalInfo, OnlineLeaderboard } from '../../../shared/leaderboard';
import type { InputState } from './physics';

export interface RunSummary {
  won: boolean;
  isEndless: boolean;
  reason: 'delivered' | 'spilled' | 'exploded' | 'timeout' | 'cashed_out';
  order: OrderDef;
  medal: MedalRank;
  medalBonus: number;
  runTime: number;
  cargoRemaining: number;
  cargoTotal: number;
  baseCash: number;
  roadCoins: number;
  tipBonus: number;
  spinnerBonus: number;
  totalCash: number;
  score: number;
  driftMeters: number;
  smashes: number;
  nearMisses: number;
  canRevive: boolean;
  canDoubleAd: boolean;
  isNewBest: boolean;
  unlockedOrder: OrderDef | null;
  unlockedEndless: boolean;
  unlockedPlatinum?: boolean;
  unlockedCup2: boolean;
  completedContracts: { label: string; rewardCoins: number }[];
}

export interface TutorialCueView {
  step: number; // 1..4
  total: number;
  keys: { label: string; tone?: 'accent' | 'cyan' }[];
  title: string;
  desc: string;
  progress: number; // 0..1
  done: boolean;
}

export interface GaragePreviewState {
  tab: 'trucks' | 'parts' | 'paint';
  vehicleId: string;
  paintId: string;
  partId: UpgradeDef['id'] | null;
}

export interface UIHandlers {
  onPlay: (orderId: number) => void;
  onSelectOrder: (orderId: number) => void;
  onOpenGarage: () => void;
  onCloseGarage: () => void;
  onPreviewGarage: (preview: GaragePreviewState) => void;
  onOpenTutorial: () => void;
  onCloseTutorial: () => void;
  onPlayFromTutorial: () => void;
  onSeekTutorial: (chapterIdx: number) => void;
  onReplayTutorial: () => void;
  onReplayTips: () => void;
  onDismissCue: () => void;
  onRetry: () => void;
  onNextOrder: () => void;
  onCycleGhost: () => void;
  onCashOutEndless: () => void;
  onReviveAd: () => void;
  onDoubleAd: () => void;
  onSpinnerComplete: (bonusAmount: number) => void;
  onSpinnerTick: (progress: number) => void;
  onBuyUpgrade: (id: UpgradeDef['id']) => void;
  onSelectOrBuyVehicle: (vehicleId: string) => void;
  onSelectOrBuyPaint: (paintId: string) => void;
  onClaimDaily: () => void;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
  onPauseToggle: () => void;
  onGoTitle: () => void;
  onRefreshBoard: (board: BoardKind) => void;
}

type GarageTab = 'trucks' | 'parts' | 'paint';

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function medalBadge(m: MedalRank): { icon: string; name: string; jp: string; color: string } {
  if (m === 'platinum') return { icon: '💎', name: 'S-PLATINUM', jp: '特級 S', color: '#0ea5e9' };
  if (m === 'gold') return { icon: '🥇', name: 'GOLD MEDAL', jp: '金賞', color: '#d97706' };
  if (m === 'silver') return { icon: '🥈', name: 'SILVER MEDAL', jp: '銀賞', color: '#64748b' };
  if (m === 'bronze') return { icon: '🥉', name: 'BRONZE MEDAL', jp: '銅賞', color: '#c2410c' };
  return { icon: '💥', name: 'NO MEDAL', jp: '失敗', color: '#c91e32' };
}

const ARC_LEN = 165;

/** Speedometer dial: 0..SPEEDO_MAX km/h over a 240° sweep, red zone from SPEEDO_RED. */
const SPEEDO_MAX = 200;
const SPEEDO_RED = 160;
const SPEEDO_SWEEP = 240;

function speedoPoint(frac: number, r: number): [number, number] {
  const a = ((150 + SPEEDO_SWEEP * frac) * Math.PI) / 180;
  return [60 + r * Math.cos(a), 60 + r * Math.sin(a)];
}

function speedoArc(from: number, to: number, r: number): string {
  const [x0, y0] = speedoPoint(from, r);
  const [x1, y1] = speedoPoint(to, r);
  const large = SPEEDO_SWEEP * (to - from) > 180 ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

/** Static dial markup (ticks + labels built once); only the fill arc and needle change per frame. */
function buildSpeedoSvg(): string {
  let ticks = '';
  for (let v = 0; v <= SPEEDO_MAX; v += 10) {
    const f = v / SPEEDO_MAX;
    const major = v % 50 === 0;
    const [xa, ya] = speedoPoint(f, 41);
    const [xb, yb] = speedoPoint(f, major ? 34 : 37.5);
    ticks += `<line x1="${xa.toFixed(2)}" y1="${ya.toFixed(2)}" x2="${xb.toFixed(2)}" y2="${yb.toFixed(2)}" class="${major ? 'spd-tick major' : 'spd-tick'}${v >= SPEEDO_RED ? ' red' : ''}"/>`;
    if (major) {
      const [xl, yl] = speedoPoint(f, 26);
      ticks += `<text x="${xl.toFixed(2)}" y="${(yl + 3).toFixed(2)}" class="spd-label">${v}</text>`;
    }
  }
  return `
    <svg class="speedo-svg" viewBox="0 0 120 120">
      <circle cx="60" cy="60" r="56" class="spd-face"/>
      <path d="${speedoArc(0, 1, 48)}" class="spd-track"/>
      <path d="${speedoArc(SPEEDO_RED / SPEEDO_MAX, 1, 48)}" class="spd-redzone"/>
      <path d="${speedoArc(0, 1, 48)}" class="spd-fill" id="spd-fill" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
      ${ticks}
      <g class="spd-needle" id="spd-needle" style="transform: rotate(-120deg)">
        <line x1="60" y1="66" x2="60" y2="17"/>
      </g>
      <circle cx="60" cy="60" r="4.5" class="spd-hub"/>
    </svg>`;
}
const svgSilhouetteCache = new Map<string, string>();

interface ScreenRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * Phone or tablet? CrazyGames tells us (its rules say to use that, not touch detection or window size).
 * Elsewhere: a finger and no mouse or trackpad.
 */
export function isTouchDevice(): boolean {
  const w = window as unknown as { CrazyGames?: { SDK?: { user?: { systemInfo?: { device?: { type?: string } } } } } };
  try {
    const type = w.CrazyGames?.SDK?.user?.systemInfo?.device?.type;
    if (type) return type !== 'desktop';
  } catch {
    /* SDK not ready */
  }
  return window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;
}

function padOrderNum(id: number): string {
  return String(id).padStart(2, '0');
}

/** Fast closed-loop 2D Catmull-Rom sampler for crisp Map Select SVG circuit silhouettes! */
function sampleClosedSpline2D(pts: [number, number][], segsPerPt = 5): [number, number][] {
  const n = pts.length;
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < segsPerPt; s++) {
      const t = s / segsPerPt;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const z =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([x, z]);
    }
  }
  return out;
}

function buildTrackSilhouetteSvg(order: OrderDef, w: number, h: number, detailed: boolean): string {
  const key = `${order.id}:${w}x${h}:${detailed ? 1 : 0}`;
  const cached = svgSilhouetteCache.get(key);
  if (cached) return cached;

  const dense = sampleClosedSpline2D(order.points, detailed ? 6 : 4);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, z] of dense) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const pad = detailed ? 9 : 4.5;
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
  const offX = (w - spanX * scale) * 0.5 - minX * scale;
  const offY = (h - spanZ * scale) * 0.5 - minZ * scale;

  const mapPt = (x: number, z: number): [number, number] => [x * scale + offX, z * scale + offY];
  const d =
    dense
      .map(([x, z], idx) => {
        const [sx, sy] = mapPt(x, z);
        return `${idx === 0 ? 'M' : 'L'}${sx.toFixed(1)} ${sy.toFixed(1)}`;
      })
      .join(' ') + ' Z';

  // S/F gate position & tangent at index 0
  const [sfX, sfY] = mapPt(dense[0][0], dense[0][1]);
  const [nx, ny] = mapPt(dense[2][0], dense[2][1]);
  const tx = nx - sfX;
  const ty = ny - sfY;
  const tl = Math.hypot(tx, ty) || 1;
  const px = (-ty / tl) * (detailed ? 5.2 : 3.2);
  const py = (tx / tl) * (detailed ? 5.2 : 3.2);

  // Highlight sharp corner apexes on detailed blueprint SVG
  let apexHtml = '';
  if (detailed) {
    const step = 3;
    for (let i = 0; i < dense.length; i += step) {
      const a = dense[(i - step + dense.length) % dense.length];
      const b = dense[i];
      const c = dense[(i + step) % dense.length];
      const v1x = b[0] - a[0], v1z = b[1] - a[1];
      const v2x = c[0] - b[0], v2z = c[1] - b[1];
      const l1 = Math.hypot(v1x, v1z) || 1;
      const l2 = Math.hypot(v2x, v2z) || 1;
      const dot = (v1x * v2x + v1z * v2z) / (l1 * l2);
      if (dot < 0.86) {
        const [ax, ay] = mapPt(b[0], b[1]);
        apexHtml += `<circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="1.8" fill="#ef233c"/>`;
      }
    }
  }

  const svg = `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">
    <path d="${d}" fill="none" stroke="rgba(10,8,20,0.75)" stroke-width="${detailed ? 5.4 : 3.4}" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="${d}" fill="none" stroke="${order.accent}" stroke-width="${detailed ? 2.6 : 1.8}" stroke-linejoin="round" stroke-linecap="round"/>
    ${apexHtml}
    <line x1="${(sfX - px).toFixed(1)}" y1="${(sfY - py).toFixed(1)}" x2="${(sfX + px).toFixed(1)}" y2="${(sfY + py).toFixed(1)}" stroke="#ffd34e" stroke-width="${detailed ? 2.6 : 2.0}" stroke-linecap="round"/>
  </svg>`;
  svgSilhouetteCache.set(key, svg);
  return svg;
}

export class GameUI {
  private readonly root: HTMLElement;
  private readonly handlers: UIHandlers;
  private readonly leaderboard: OnlineLeaderboard;

  private readonly titleEl: HTMLElement;
  private readonly garageEl: HTMLElement;
  private readonly tutorialEl: HTMLElement;
  private readonly modalEl: HTMLElement;
  private lastTutChapter = -1;
  private readonly cueEl: HTMLElement;
  private readonly popupsEl: HTMLElement;
  private readonly toastEl: HTMLElement;

  // Live HUD refs
  private readonly stabFillEl: HTMLElement;
  private readonly timerEl: HTMLElement;
  private readonly speedValEl: HTMLElement;
  private readonly speedoEl: HTMLElement;
  private readonly speedoFillEl: SVGPathElement;
  private readonly speedoNeedleEl: SVGGElement;
  private readonly cashoutBtnEl: HTMLButtonElement;
  private readonly sfxBtn: HTMLButtonElement;
  private readonly musicBtn: HTMLButtonElement;
  private readonly touchWrap: HTMLElement;

  // Curved SVG paths
  private readonly arcNitro: SVGPathElement;
  private readonly arcHp: SVGPathElement;

  // Live Corner HUD Minimap (cached static SVG + 1 CSS-transformed arrow -> zero FPS cost!)
  private readonly minimapSvgEl: HTMLElement;
  private readonly minimapArrowEl: HTMLElement;
  private readonly ghostSplit: HTMLButtonElement;
  private readonly ghostDots: HTMLSpanElement[];
  private mmScale = 1;
  private mmOffX = 0;
  private mmOffY = 0;

  private activeBoard: BoardKind = 'global';
  private titleView: 'main' | 'maps' = 'main';
  private mapCup: CupId = 1;
  private garageTab: GarageTab = 'trucks';
  private previewVehicleId = 'kei';
  private previewPaintId = 'sunset';
  private previewPartId: UpgradeDef['id'] = 'engine';
  private toastTimer = 0;
  /** Only with the real online leaderboard: offline it would list made-up players. */
  public ranksEnabled = true;
  private popupSlot = 0;
  private playerRect: ScreenRect | null = null;
  private spinnerRaf = 0;
  private pendingSpinnerBonus = 0;
  private lastCueKey = '';

  constructor(
    root: HTMLElement,
    handlers: UIHandlers,
    leaderboard: OnlineLeaderboard,
    input: InputState,
    clipMode: boolean,
  ) {
    this.root = root;
    this.handlers = handlers;
    this.leaderboard = leaderboard;
    if (clipMode) root.classList.add('clip-mode');

    root.innerHTML = `
      <div id="popups"></div>
      <div class="toast hidden" id="toast"></div>

      <div class="hud-top hidden" id="hud-top">
        <div class="hud-left-col">
          <div class="hud-group">
            <div class="pill" id="hud-timer">0.0s</div>
            <button id="ghost-split" class="hidden" title="Compare pace at this point. Minus means ahead. Click to change rival."></button>
            <button class="gold hidden" id="btn-hud-cashout" style="padding:6px 11px;font-size:12px">CASH OUT</button>
          </div>
        </div>
        <div class="hud-group">
          <button class="icon-btn" id="btn-sfx" title="Toggle SFX">🔊</button>
          <button class="icon-btn" id="btn-music" title="Toggle Music">🎵</button>
          <button class="icon-btn" id="btn-pause" title="Pause">⏸</button>
        </div>
      </div>

      <div class="hud-center hidden" id="hud-center">
        <div class="stab-row ol">
          <span id="cargo-icon">🍜 7/7</span>
          <div class="stab-track"><div class="stab-fill" id="stab-fill"></div></div>
        </div>
      </div>

      <!-- Minimal Curved Arc Gauges -->
      <div class="arc-hud hidden" id="arc-hud">
        <div class="arc-side">
          <svg class="arc-svg" viewBox="0 0 110 185">
            <path d="M 38 170 Q 12 92 44 16" fill="none" stroke="rgba(14,16,23,0.6)" stroke-width="8" stroke-linecap="round"/>
            <path id="arc-nitro" d="M 38 170 Q 12 92 44 16" fill="none" stroke="#38e0ff" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${ARC_LEN}" stroke-dashoffset="50"/>
            <path d="M 56 170 Q 32 92 62 18" fill="none" stroke="rgba(14,16,23,0.6)" stroke-width="8" stroke-linecap="round"/>
            <path id="arc-hp" d="M 56 170 Q 32 92 62 18" fill="none" stroke="#ff4d5e" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${ARC_LEN}" stroke-dashoffset="0"/>
          </svg>
          <div class="arc-label ol" style="left:16px">NITRO · HP</div>
        </div>
      </div>


      <div class="hud-bottom-left hidden" id="hud-bl">
        <div class="speedo" id="hud-speedo">
          ${buildSpeedoSvg()}
          <div class="speedo-readout">
            <span class="speed-val" id="hud-speed-val">0</span>
            <span class="speed-unit">KM/H</span>
          </div>
        </div>
      </div>

      <!-- Zero-Cost Live Corner HUD Minimap (Cached Static SVG + 1 CSS-Transformed Arrow) -->
      <div class="hud-minimap hidden" id="hud-minimap">
        <div class="hud-mm-canvas">
          <div class="hud-mm-svg" id="hud-mm-svg"></div>
          <div class="hud-mm-arrow" id="hud-mm-arrow"></div>
        </div>
      </div>

      <!-- Non-blocking Gradual Animated Tutorial Cue -->
      <div class="cue-ribbon hidden" id="cue-ribbon"></div>

      <div class="touch-controls" id="touch-controls">
        <div class="touch-steer">
          <button class="touch-btn" id="t-left" aria-label="Steer Left">◀</button>
          <button class="touch-btn" id="t-right" aria-label="Steer Right">▶</button>
        </div>
        <div class="touch-right">
          <button class="touch-nitro" id="t-nitro" aria-label="Nitro Boost">⚡ NITRO</button>
          <button class="touch-brake" id="t-brake" aria-label="Brake">BRAKE</button>
          <button class="touch-drift primary" id="t-drift" aria-label="Drift">DRIFT</button>
        </div>
      </div>

      <div class="title-screen" id="title-screen"></div>
      <div class="garage-screen hidden" id="garage-screen"></div>
      <div class="tut-screen hidden" id="tut-screen"></div>
      <div class="modal-backdrop hidden" id="modal-backdrop"></div>
    `;

    this.popupsEl = root.querySelector('#popups')!;
    this.toastEl = root.querySelector('#toast')!;
    this.titleEl = root.querySelector('#title-screen')!;
    this.garageEl = root.querySelector('#garage-screen')!;
    this.tutorialEl = root.querySelector('#tut-screen')!;
    this.modalEl = root.querySelector('#modal-backdrop')!;
    this.cueEl = root.querySelector('#cue-ribbon')!;

    this.stabFillEl = root.querySelector('#stab-fill')!;
    this.timerEl = root.querySelector('#hud-timer')!;
    this.speedValEl = root.querySelector('#hud-speed-val')!;
    this.speedoEl = root.querySelector('#hud-speedo')!;
    this.speedoFillEl = root.querySelector('#spd-fill') as unknown as SVGPathElement;
    this.speedoNeedleEl = root.querySelector('#spd-needle') as unknown as SVGGElement;
    this.cashoutBtnEl = root.querySelector('#btn-hud-cashout')!;
    this.sfxBtn = root.querySelector('#btn-sfx')!;
    this.musicBtn = root.querySelector('#btn-music')!;
    this.touchWrap = root.querySelector('#touch-controls')!;

    this.arcNitro = root.querySelector('#arc-nitro') as unknown as SVGPathElement;
    this.arcHp = root.querySelector('#arc-hp') as unknown as SVGPathElement;

    this.minimapSvgEl = root.querySelector('#hud-mm-svg')!;
    this.minimapArrowEl = root.querySelector('#hud-mm-arrow')!;
    this.ghostSplit = root.querySelector('#ghost-split')!;
    this.ghostSplit.addEventListener('click', handlers.onCycleGhost);
    this.ghostDots = Object.values(GHOST_COLORS).map(color => {
      const dot = document.createElement('span');
      dot.className = 'ghost-dot hidden';
      dot.style.backgroundColor = color;
      this.minimapArrowEl.before(dot);
      return dot;
    });

    this.sfxBtn.addEventListener('click', () => this.handlers.onToggleSfx());
    this.musicBtn.addEventListener('click', () => this.handlers.onToggleMusic());
    root.querySelector('#btn-pause')!.addEventListener('click', () => this.handlers.onPauseToggle());
    this.cashoutBtnEl.addEventListener('click', () => this.handlers.onCashOutEndless());

    const bindHold = (id: string, key: keyof InputState) => {
      const btn = root.querySelector(id) as HTMLButtonElement;
      const set = (v: boolean) => { input[key] = v; };
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.setPointerCapture?.(e.pointerId);
        set(true);
      });
      btn.addEventListener('pointerup', () => set(false));
      btn.addEventListener('pointercancel', () => set(false));
      btn.addEventListener('lostpointercapture', () => set(false));
    };
    bindHold('#t-left', 'left');
    bindHold('#t-right', 'right');
    bindHold('#t-brake', 'brake');
    bindHold('#t-drift', 'drift');
    bindHold('#t-nitro', 'nitro');
  }

  public setLowFx(low: boolean): void {
    this.root.classList.toggle('lowfx', low);
  }

  public updateAudioButtons(sfxMuted: boolean, musicMuted: boolean): void {
    this.sfxBtn.textContent = sfxMuted ? '🔇' : '🔊';
    this.musicBtn.textContent = musicMuted ? '✕🎵' : '🎵';
  }

  public isModalOpen(): boolean {
    return !this.modalEl.classList.contains('hidden');
  }

  public isMapSelectOpen(): boolean {
    return !this.titleEl.classList.contains('hidden') && this.titleView === 'maps';
  }

  /** Render or hide the progressive non-blocking in-drive animated instruction cue! */
  public setTutorialCue(cue: TutorialCueView | null): void {
    if (!cue) {
      if (!this.cueEl.classList.contains('hidden')) {
        this.cueEl.classList.add('hidden');
        this.lastCueKey = '';
      }
      return;
    }

    const key = `${cue.step}:${cue.done ? '1' : '0'}`;
    if (key !== this.lastCueKey) {
      this.lastCueKey = key;
      this.cueEl.classList.remove('hidden');
      this.cueEl.classList.toggle('done', cue.done);

      // Re-trigger smooth enter animation cleanly on new step
      const keyCaps = cue.keys
        .map(
          (k, idx) =>
            `<span class="cue-key ${k.tone ?? ''} ${idx > 0 ? 'delay' : ''}">${esc(k.label)}</span>`,
        )
        .join('');

      this.cueEl.innerHTML = `
        <div class="cue-keys">${keyCaps}</div>
        <div class="cue-body">
          <div class="cue-head">
            <span class="cue-step">${cue.step}/${cue.total}</span>
            <span class="cue-title">${cue.done ? '✓ ' : ''}${esc(cue.title)}</span>
          </div>
          <div class="cue-desc">${esc(cue.desc)}</div>
        </div>
        <button class="cue-dismiss" id="cue-x" title="Hide tips">✕</button>
        <div class="cue-bar"><div class="cue-bar-fill" id="cue-fill" style="width:${Math.round(cue.progress * 100)}%"></div></div>
      `;
      this.cueEl.querySelector('#cue-x')!.addEventListener('click', () => this.handlers.onDismissCue());
    } else {
      const fill = this.cueEl.querySelector('#cue-fill') as HTMLElement | null;
      if (fill) fill.style.width = `${Math.round(Math.max(0, Math.min(1, cue.progress)) * 100)}%`;
    }
  }

  public cancelSpinner(flushBonus: boolean): void {
    if (this.spinnerRaf) {
      cancelAnimationFrame(this.spinnerRaf);
      this.spinnerRaf = 0;
    }
    if (flushBonus && this.pendingSpinnerBonus > 0) {
      const bonus = this.pendingSpinnerBonus;
      this.pendingSpinnerBonus = 0;
      this.handlers.onSpinnerComplete(bonus);
    } else {
      this.pendingSpinnerBonus = 0;
    }
  }

  public showTitle(save: SaveData, view?: 'main' | 'maps'): void {
    this.hideModal();
    this.clearGoalBanner();
    this.garageEl.classList.add('hidden');
    this.tutorialEl.classList.add('hidden');
    this.setTutorialCue(null);
    this.setHudVisible(false);
    this.titleEl.classList.remove('hidden');
    const prevView = this.titleView;
    if (view) this.titleView = view;

    const order = ORDERS.find((o) => o.id === save.currentOrder) ?? ORDERS[0];
    const endlessUnlocked = isOrderUnlocked(ENDLESS_ORDER, save.highestOrder);
    const cargo = CARGOS[order.cargoId];
    const theme = courseTheme(order);
    const daily = getDailyBonusStatus({ dailyStreak: save.dailyStreak, lastDailyClaim: save.lastDailyClaim });
    const veh = VEHICLES.find((v) => v.id === save.selectedVehicle) ?? VEHICLES[0];

    if (view === 'maps' && prevView !== 'maps') {
      this.mapCup = order.cup;
    }

    const deliveryOrders = ORDERS.filter((o) => !o.isEndless);
    const totalCleared = deliveryOrders.filter((o) => (save.orderMedals[o.id] ?? 'none') !== 'none').length;
    const cup1Cleared = deliveryOrders.filter((o) => o.cup === 1 && (save.orderMedals[o.id] ?? 'none') !== 'none').length;
    const cup2Cleared = deliveryOrders.filter((o) => o.cup === 2 && (save.orderMedals[o.id] ?? 'none') !== 'none').length;
    const cup2Unlocked = save.highestOrder >= 7;
    const shopReady = hasAffordableUpgradeOrVehicle(save.coins, save.unlockedVehicles, save.upgrades);
    // Before the first run, the menu is just the logo and PLAY.
    const newcomer = save.runsCompleted === 0;
    this.titleEl.classList.toggle('newcomer', newcomer);

    let rightPanelHtml = '';
    if (this.titleView === 'main') {
      const stageShort = `${padOrderNum(order.id)} · ${order.name.split(' ')[0].toUpperCase()}`;
      rightPanelHtml = `
        <div class="jp-menu-stack">
          <button class="jp-ribbon active" id="btn-play-now">
            <span class="jp-ribbon-in">
              <span class="jp-r-left">
                <span class="jp-r-icon">▶</span>
                <span class="jp-r-label">PLAY</span>
              </span>
              <span class="jp-r-sub">${esc(stageShort)}</span>
            </span>
          </button>
          ${newcomer ? '' : `<button class="jp-ribbon" id="btn-maps">
            <span class="jp-ribbon-in">
              <span class="jp-r-left">
                <span class="jp-r-icon">🗾</span>
                <span class="jp-r-label">MAP SELECT</span>
              </span>
              <span class="jp-r-sub">${totalCleared}/${deliveryOrders.length} CLEARED</span>
            </span>
          </button>
          <button class="jp-ribbon ${shopReady.any ? 'upgrade-ready' : ''}" id="btn-garage">
            <span class="jp-ribbon-in">
              <span class="jp-r-left">
                <span class="jp-r-icon">🔧</span>
                <span class="jp-r-label">GARAGE</span>
              </span>
              <span class="jp-r-sub">${shopReady.vehicle ? '<span class="jp-ready-tag">NEW RIDE!</span>' : shopReady.part ? '<span class="jp-ready-tag">UPGRADE!</span>' : ''}</span>
            </span>
          </button>
          <button class="jp-ribbon" id="btn-endless" ${endlessUnlocked ? '' : 'disabled'}>
            <span class="jp-ribbon-in">
              <span class="jp-r-left"><span class="jp-r-icon">∞</span><span class="jp-r-label">ENDLESS</span></span>
              <span class="jp-r-sub">${endlessUnlocked ? 'FREE DRIVE' : 'CLEAR 02'}</span>
            </span>
          </button>
          <button class="jp-ribbon" id="btn-tutorial">
            <span class="jp-ribbon-in">
              <span class="jp-r-left">
                <span class="jp-r-icon">🎬</span>
                <span class="jp-r-label">TUTORIAL</span>
              </span>
            </span>
          </button>`}
        </div>
      `;
    } else {
      const cupStages = ORDERS.filter((o) => o.cup === this.mapCup);
      const cardsHtml = cupStages
        .map((o) => {
          const unlocked = isOrderUnlocked(o, save.highestOrder);
          const medal = save.orderMedals[o.id] ?? 'none';
          const isSel = o.id === save.currentOrder;
          const c = CARGOS[o.cargoId];
          const badge = !unlocked ? '🔒' : medal !== 'none' ? medalBadge(medal).icon : c.icon;
          const miniSvg = buildTrackSilhouetteSvg(o, 46, 32, false);
          const subText = unlocked ? o.jpLabel : `🔒 ${getUnlockRequirementLabel(o)}`;
          return `
            <button class="jp-map-card ${isSel ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-pick-order="${o.id}" ${unlocked ? '' : 'disabled'}>
              <span class="jp-map-in">
                <span class="jp-map-num">${padOrderNum(o.id)}</span>
                <span class="jp-map-thumb">${miniSvg}</span>
                <span class="jp-map-meta">
                  <span class="jp-map-title">${esc(o.name)}</span>
                  <span class="jp-map-jp">${esc(subText)}</span>
                </span>
                <span class="jp-map-badge">${badge}</span>
              </span>
            </button>
          `;
        })
        .join('');

      rightPanelHtml = `
        <div class="jp-panel-head">
          <b>MAP SELECT</b>
          <span>${this.mapCup === 1 ? `CUP 1 · ${cup1Cleared}/6 CLEARED` : cup2Unlocked ? `CUP 2 · ${cup2Cleared}/6 CLEARED` : 'CUP 2 · LOCKED'}</span>
        </div>
        <div class="jp-cup-bar">
          <button class="jp-cup-btn ${this.mapCup === 1 ? 'active' : ''}" data-cup="1">
            <span>CUP 1 · TOKYO (${cup1Cleared}/6)</span>
          </button>
          <button class="jp-cup-btn ${this.mapCup === 2 ? 'active' : ''}" data-cup="2">
            <span>${cup2Unlocked ? `CUP 2 · JAPAN GP (${cup2Cleared}/6)` : '🔒 CUP 2 · JAPAN GP'}</span>
          </button>
        </div>
        <div class="jp-map-list">${cardsHtml}</div>
        <div class="jp-map-actions">
          <button class="jp-back-btn" id="btn-maps-back"><span>◀ BACK</span></button>
          <button class="jp-cta" id="btn-play-now">
            <span>▶ DRIVE ${padOrderNum(order.id)}</span>
          </button>
        </div>
      `;
    }

    const previewSvg = buildTrackSilhouetteSvg(order, 124, 86, true);

    this.titleEl.innerHTML = `
      <div class="jp-hero-left">
        <div class="title-brand">
          <div class="jp-eyebrow-ribbon"><span>ドリフト配達 · ${esc(theme.weatherLabel)}</span></div>
          <h1 class="title-logo">DRIFT DELIVERY<span>3D</span></h1>
          ${newcomer ? '' : `<div class="jp-status-strip">
            <div class="jp-skew-pill gold"><span>🪙 ${save.coins.toLocaleString()}</span></div>
            <div class="jp-skew-pill"><span>${esc(veh.name)}</span></div>
          </div>`}
        </div>

        ${newcomer ? '' : `<div class="jp-stage-nameplate">
          <div class="jp-stage-nameplate-inner jp-stage-row">
            <div class="jp-stage-preview">${previewSvg}</div>
            <div class="jp-stage-copy">
              <small>CUP ${order.cup} · ${esc(order.jpLabel)}</small>
              <strong>${cargo.icon} ${padOrderNum(order.id)} · ${esc(order.name)}</strong>
            </div>
          </div>
        </div>`}
      </div>

      <div class="jp-slant-panel">
        <div class="jp-slant-bg"></div>
        <div class="jp-slant-watermark">ドリフト</div>
        <div class="jp-slant-content">
          ${rightPanelHtml}
        </div>
      </div>

      <div class="jp-bottom-bar">
        <div class="jp-prompts">
          <span class="jp-prompt"><span class="jp-keycap">A / D</span> STEER</span>
          <span class="jp-prompt"><span class="jp-keycap">SPACE</span> DRIFT</span>
          <span class="jp-prompt"><span class="jp-keycap">SHIFT</span> NITRO</span>
        </div>
        ${newcomer ? '' : `<div class="jp-bottom-links">
          <button class="jp-foot-btn" id="btn-contracts"><span>Missions</span></button>
          <button class="jp-foot-btn ${daily.canClaim ? 'notify' : ''}" id="btn-daily"><span>Daily${daily.canClaim ? ' •' : ''}</span></button>
          ${this.ranksEnabled ? `<button class="jp-foot-btn" id="btn-lb"><span>Ranks</span></button>` : ''}
        </div>`}
      </div>
    `;

    this.titleEl.querySelector('#btn-play-now')?.addEventListener('click', () => {
      this.titleView = 'main';
      this.handlers.onPlay(save.currentOrder);
    });
    this.titleEl.querySelector('#btn-endless')?.addEventListener('click', () => this.handlers.onPlay(ENDLESS_ORDER.id));
    this.titleEl.querySelector('#btn-maps')?.addEventListener('click', () => {
      this.showTitle(save, 'maps');
    });
    this.titleEl.querySelector('#btn-maps-back')?.addEventListener('click', () => {
      this.showTitle(save, 'main');
    });
    this.titleEl.querySelectorAll('[data-cup]').forEach((el) => {
      el.addEventListener('click', () => {
        const cup = Number((el as HTMLElement).dataset.cup) as CupId;
        if (cup !== this.mapCup) {
          this.mapCup = cup;
          this.showTitle(save, 'maps');
        }
      });
    });
    this.titleEl.querySelector('#btn-garage')?.addEventListener('click', () => {
      this.titleView = 'main';
      this.handlers.onOpenGarage();
    });
    this.titleEl.querySelector('#btn-tutorial')?.addEventListener('click', () => {
      this.titleView = 'main';
      this.handlers.onOpenTutorial();
    });
    this.titleEl.querySelector('#btn-contracts')?.addEventListener('click', () => this.openContracts(save));
    this.titleEl.querySelector('#btn-daily')?.addEventListener('click', () => this.openDaily(save));
    this.titleEl.querySelector('#btn-lb')?.addEventListener('click', () => this.openLeaderboard());

    this.titleEl.querySelectorAll('[data-pick-order]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = Number((el as HTMLElement).dataset.pickOrder);
        const picked = ORDERS.find((o) => o.id === id);
        if (picked && isOrderUnlocked(picked, save.highestOrder)) {
          save.currentOrder = id;
          this.handlers.onSelectOrder(id);
          this.showTitle(save, 'maps');
        }
      });
    });
  }

  public showTutorialShowcase(): void {
    this.titleEl.classList.add('hidden');
    this.garageEl.classList.add('hidden');
    this.hideModal();
    this.setTutorialCue(null);
    this.setHudVisible(false);
    this.tutorialEl.classList.remove('hidden');
    this.lastTutChapter = -1;

    this.tutorialEl.innerHTML = `
      <div class="tut-top-bar">
        <div class="tut-live-badge">
          <span class="tut-live-badge-in">
            <span class="tut-rec-dot"></span>
            LIVE PRO DRIFT DEMO · チュートリアル
          </span>
        </div>
        <div class="tut-chapters">
          <button class="tut-chap-pill active" data-tut-ch="0"><span>01 · STEER</span></button>
          <button class="tut-chap-pill" data-tut-ch="1"><span>02 · DRIFT</span></button>
          <button class="tut-chap-pill" data-tut-ch="2"><span>03 · NITRO</span></button>
          <button class="tut-chap-pill" data-tut-ch="3"><span>04 · GARAGE</span></button>
        </div>
      </div>

      <div class="tut-bottom-wrap">
        <div class="tut-caption-row">
          <div class="tut-card" id="tut-card">
            <div class="tut-card-in">
              <div class="tut-eyebrow" id="tut-eyebrow">01 / 04 · 操作</div>
              <div class="tut-title" id="tut-title">STEER & SMASH FOR TIPS</div>
              <div class="tut-desc" id="tut-desc">Weave through Tokyo streets with A / D, collect coins, and smash roadside crates to build combo bonuses!</div>
              <div class="tut-live-keys">
                <span class="tut-key" id="tk-left">A</span>
                <span class="tut-key" id="tk-right">D</span>
                <span class="tut-key drift" id="tk-drift">SPACE · DRIFT</span>
                <span class="tut-key nitro" id="tk-nitro">SHIFT · NITRO</span>
              </div>
            </div>
          </div>
        </div>

        <div class="tut-progress-rail"><div class="tut-progress-fill" id="tut-prog-fill"></div></div>
      </div>

      <div class="jp-bottom-bar">
        <div class="jp-bottom-links">
          <button class="jp-foot-btn" id="tut-back"><span>◀ MENU</span></button>
          <button class="jp-foot-btn" id="tut-replay"><span>↻ REPLAY</span></button>
        </div>
        <div class="jp-prompts">
          <span class="jp-prompt"><span class="jp-keycap">ESC</span> BACK</span>
        </div>
        <div class="jp-bottom-links">
          <button class="jp-foot-btn notify" id="tut-play"><span>PLAY NOW ▶</span></button>
        </div>
      </div>
    `;

    this.tutorialEl.querySelector('#tut-back')!.addEventListener('click', () => this.handlers.onCloseTutorial());
    this.tutorialEl.querySelector('#tut-play')!.addEventListener('click', () => this.handlers.onPlayFromTutorial());
    this.tutorialEl.querySelector('#tut-replay')!.addEventListener('click', () => this.handlers.onReplayTutorial());
    this.tutorialEl.querySelectorAll('[data-tut-ch]').forEach((el) => {
      el.addEventListener('click', () => {
        const ch = Number((el as HTMLElement).dataset.tutCh);
        this.handlers.onSeekTutorial(ch);
      });
    });
  }

  public hideTutorialShowcase(): void {
    this.tutorialEl.classList.add('hidden');
  }

  public updateTutorialShowcase(chapterIdx: number, progressFrac: number, demoInput: InputState): void {
    const fill = this.tutorialEl.querySelector('#tut-prog-fill') as HTMLElement | null;
    if (fill) fill.style.width = `${Math.round(Math.max(0, Math.min(1, progressFrac)) * 100)}%`;

    this.tutorialEl.querySelector('#tk-left')?.classList.toggle('lit', demoInput.left);
    this.tutorialEl.querySelector('#tk-right')?.classList.toggle('lit', demoInput.right);
    this.tutorialEl.querySelector('#tk-drift')?.classList.toggle('lit', demoInput.drift);
    this.tutorialEl.querySelector('#tk-nitro')?.classList.toggle('lit', demoInput.nitro);

    if (chapterIdx !== this.lastTutChapter) {
      this.lastTutChapter = chapterIdx;
      const chapters = [
        {
          eyebrow: '01 / 04 · STEER & SMASH · 操作',
          title: 'WEAVE & SMASH FOR BONUS CASH',
          desc: 'Use A / D (or Arrow Keys) to carve through Japanese traffic, grab gold coins, and smash roadside crates to stack tip multipliers!',
        },
        {
          eyebrow: '02 / 04 · ARCADE DRIFT · ドリフト',
          title: 'HOLD SPACE TO DRIFT CORNERS',
          desc: 'Tight turns need a drift or early braking (S / ↓). Steer and hold SPACE to drift, then release for a Turbo Boost!',
        },
        {
          eyebrow: '03 / 04 · NITRO & CARGO · ニトロ',
          title: 'BLAST NITRO & BALANCE YOUR LOAD',
          desc: 'Drifting refills your Blue Nitro tank — press SHIFT to rocket down straights while keeping your swaying cargo stack balanced!',
        },
        {
          eyebrow: '04 / 04 · GARAGE & JAPAN GP · 改造',
          title: 'MASTER 12 CIRCUITS & 6 JDM RIDES',
          desc: 'Spend tips in the 3D Garage on widebody trucks, JDM legends, aero upgrades & liveries, then conquer all 12 circuits across Cup 1 & Cup 2!',
        },
      ];
      const ch = chapters[Math.max(0, Math.min(chapters.length - 1, chapterIdx))];
      const ey = this.tutorialEl.querySelector('#tut-eyebrow');
      const ti = this.tutorialEl.querySelector('#tut-title');
      const de = this.tutorialEl.querySelector('#tut-desc');
      if (ey) ey.textContent = ch.eyebrow;
      if (ti) ti.textContent = ch.title;
      if (de) de.textContent = ch.desc;

      this.tutorialEl.querySelectorAll('[data-tut-ch]').forEach((el) => {
        el.classList.toggle('active', Number((el as HTMLElement).dataset.tutCh) === chapterIdx);
      });
    }
  }

  /** Pre-render static SVG track path + corner apex ticks + S/F bar once per track load! */
  public setMinimapTrack(order: OrderDef, samples: TrackSample[]): void {
    const W = 128;
    const H = 96;
    const pad = 10;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const step = Math.max(1, Math.floor(samples.length / 180));
    for (let i = 0; i < samples.length; i += step) {
      const p = samples[i].pos;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    this.mmScale = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanZ);
    this.mmOffX = (W - spanX * this.mmScale) * 0.5 - minX * this.mmScale;
    this.mmOffY = (H - spanZ * this.mmScale) * 0.5 - minZ * this.mmScale;

    const toSvg = (x: number, z: number): [number, number] => [
      x * this.mmScale + this.mmOffX,
      z * this.mmScale + this.mmOffY,
    ];

    const parts: string[] = [];
    const apexParts: string[] = [];
    for (let i = 0; i < samples.length; i += step) {
      const s = samples[i];
      const [sx, sy] = toSvg(s.pos.x, s.pos.z);
      parts.push(`${i === 0 ? 'M' : 'L'}${sx.toFixed(1)} ${sy.toFixed(1)}`);
      if (Math.abs(s.curvature) > 0.011 && i + step < samples.length) {
        const nxt = samples[i + step];
        const [nx, ny] = toSvg(nxt.pos.x, nxt.pos.z);
        apexParts.push(`M${sx.toFixed(1)} ${sy.toFixed(1)} L${nx.toFixed(1)} ${ny.toFixed(1)}`);
      }
    }
    const d = parts.join(' ') + (order.closedLoop ? ' Z' : '');

    // Start/Finish perpendicular gold bar at s = 0
    const s0 = samples[0];
    const [sfX, sfY] = toSvg(s0.pos.x, s0.pos.z);
    const rx = s0.right.x * 5.2;
    const ry = s0.right.z * 5.2;

    this.minimapSvgEl.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      <path d="${d}" fill="none" stroke="rgba(6,8,16,0.9)" stroke-width="6.4" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="${d}" fill="none" stroke="rgba(226,232,240,0.72)" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/>
      ${apexParts.length ? `<path d="${apexParts.join(' ')}" fill="none" stroke="#ef233c" stroke-width="2.4" stroke-linecap="round"/>` : ''}
      <line x1="${(sfX - rx).toFixed(1)}" y1="${(sfY - ry).toFixed(1)}" x2="${(sfX + rx).toFixed(1)}" y2="${(sfY + ry).toFixed(1)}" stroke="#ffd34e" stroke-width="2.8" stroke-linecap="round"/>
    </svg>`;
  }

  public showGameplay(order: OrderDef): void {
    this.titleEl.classList.add('hidden');
    this.tutorialEl.classList.add('hidden');
    this.hideModal();
    this.setHudVisible(true);
    this.ghostSplit.classList.add('hidden');
    for (const dot of this.ghostDots) dot.classList.add('hidden');
    const cargo = CARGOS[order.cargoId];
    this.root.querySelector('#cargo-icon')!.textContent = `${cargo.icon} ${cargo.pieces}/${cargo.pieces}`;
    this.refreshTouchVisibility();
  }

  public updateGhostHud(field: GhostField, split?: {pace: Pace; delta: number}): void {
    this.ghostSplit.classList.toggle('hidden', !split);
    if (split) {
      const {pace,delta} = split;
      const name = pace === 'pb' ? 'BEST' : pace.toUpperCase();
      const value = name + ' ' + (delta < -0.005 ? '−' : '+') + Math.abs(delta).toFixed(2) + 's';
      if (this.ghostSplit.textContent !== value) {
        this.ghostSplit.textContent = value;
        this.ghostSplit.style.color = GHOST_COLORS[pace];
      }
    }
    field.rivals.forEach(({car,racing},i) => {
      const dot = this.ghostDots[i];
      dot.classList.toggle('hidden',!racing);
      if (racing) {
        const x = car.position.x * this.mmScale + this.mmOffX;
        const y = car.position.z * this.mmScale + this.mmOffY;
        dot.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
      }
    });
  }

  public refreshTouchVisibility(): void {
    const hudVisible = !this.root.querySelector('#hud-top')!.classList.contains('hidden');
    const showTouch = hudVisible && isTouchDevice();
    this.touchWrap.classList.toggle('show', showTouch);
    this.root.classList.toggle('has-touch', showTouch);
  }

  private setHudVisible(v: boolean): void {
    const ids = ['#hud-top', '#hud-center', '#hud-bl', '#arc-hud', '#hud-minimap'];
    for (const id of ids) {
      this.root.querySelector(id)!.classList.toggle('hidden', !v);
    }
    if (!v) {
      this.touchWrap.classList.remove('show');
      this.root.classList.remove('has-touch');
      this.cashoutBtnEl.classList.add('hidden');
      this.setTutorialCue(null);
    }
  }

  public updateHud(params: {
    coins: number;
    progress: number;
    isEndless: boolean;
    laps: number;
    stability: number;
    cargoIcon: string;
    cargoRemaining: number;
    cargoTotal: number;
    nitro: number;
    hpRatio: number;
    overtakeMeter: number;
    stuntMeter: number;
    speedMeter: number;
    styleMultiplier: number;
    timeLeft: number;
    runTime: number;
    speedKmh: number;
    driftTier: 0 | 1 | 2 | 3;
    smashCombo: number;
    boostTimer: number;
    isUsingNitro: boolean;
    upcomingTurn: -1 | 0 | 1;
    rival: NextRivalInfo;
    playerX: number;
    playerZ: number;
    playerYaw: number;
  }): void {
    // Update single GPU-composited player arrow on static minimap (zero redraws!)
    const mmX = params.playerX * this.mmScale + this.mmOffX;
    const mmY = params.playerZ * this.mmScale + this.mmOffY;
    const mmDeg = (Math.PI - params.playerYaw) * (180 / Math.PI);
    this.minimapArrowEl.style.transform = `translate3d(${mmX.toFixed(1)}px, ${mmY.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${mmDeg.toFixed(1)}deg)`;
    this.root.querySelector('#cargo-icon')!.textContent = `${params.cargoIcon} ${params.cargoRemaining}/${params.cargoTotal}`;

    const stabPct = Math.round(params.stability * 100);
    this.stabFillEl.style.width = `${stabPct}%`;
    this.stabFillEl.style.background = stabPct > 55 ? '#34d399' : stabPct > 28 ? '#f5b82e' : '#ff4d5e';

    if (params.isEndless) {
      this.timerEl.textContent = `LAP ${params.laps + 1} · ${params.runTime.toFixed(0)}s`;
      this.timerEl.style.color = '#f5b82e';
      this.cashoutBtnEl.classList.toggle('hidden', params.runTime < 6);
    } else {
      this.timerEl.textContent = `${Math.max(0, params.timeLeft).toFixed(1)}s`;
      this.timerEl.style.color = params.timeLeft < 12 ? '#ff6b6b' : '#f4f6fa';
      this.cashoutBtnEl.classList.add('hidden');
    }

    this.speedValEl.textContent = `${Math.round(params.speedKmh)}`;
    const spdFrac = Math.max(0, Math.min(1, params.speedKmh / SPEEDO_MAX));
    this.speedoFillEl.style.strokeDashoffset = `${(100 * (1 - spdFrac)).toFixed(1)}`;
    this.speedoNeedleEl.style.transform = `rotate(${(-SPEEDO_SWEEP / 2 + SPEEDO_SWEEP * spdFrac).toFixed(1)}deg)`;
    this.speedoEl.classList.toggle('boosting', params.isUsingNitro || params.boostTimer > 0);

    const setArc = (el: SVGPathElement, frac: number) => {
      const clamped = Math.max(0, Math.min(1, frac));
      el.style.strokeDashoffset = `${(ARC_LEN * (1 - clamped)).toFixed(1)}`;
    };
    setArc(this.arcNitro, params.nitro / 100);
    setArc(this.arcHp, params.hpRatio);
    this.arcHp.classList.toggle('hp-danger', params.hpRatio < 0.3);

  }

  /** The truck and its stack on screen; pop-ups never land inside it. */
  public setPlayerScreenRect(rect: ScreenRect | null): void {
    this.playerRect = rect;
  }

  public spawnPopup(text: string, screenX: number, screenY: number, color = '#f5b82e'): void {
    const el = document.createElement('div');
    el.className = 'popup-word';
    el.textContent = text;
    const slot = this.popupSlot;
    this.popupSlot = (this.popupSlot + 1) % 3;
    const halfW = Math.max(18, text.length * 5.5);
    let x = screenX + (Math.random() * 2 - 1) * 14;
    let y = screenY - slot * 26;

    // Never over the truck: slide out to the nearer side (alternating when dead centre).
    const r = this.playerRect;
    if (r && x + halfW > r.left && x - halfW < r.right && y + 14 > r.top && y - 14 < r.bottom) {
      const mid = (r.left + r.right) / 2;
      const goLeft = Math.abs(x - mid) < 12 ? slot % 2 === 0 : x < mid;
      x = goLeft ? r.left - halfW - 12 : r.right + halfW + 12;
      y = Math.min(Math.max(y, r.top + 18), r.top + (r.bottom - r.top) * 0.55);
      const minX = halfW + 8;
      const maxX = window.innerWidth - halfW - 8;
      if (x < minX || x > maxX) {
        // No room beside it (narrow phone): go above the stack instead.
        x = Math.min(Math.max(mid, minX), maxX);
        y = r.top - 22 - slot * 24;
      }
    }

    el.style.left = `${Math.round(x)}px`;
    el.style.top = `${Math.round(y)}px`;
    el.style.color = color;
    this.popupsEl.appendChild(el);
    window.setTimeout(() => el.remove(), 860);
  }

  public clearGoalBanner(): void {
    if (this.toastEl.classList.contains('goal')) {
      this.toastEl.classList.add('hidden');
      this.toastEl.classList.remove('goal');
      this.toastTimer = 0;
    }
  }

  public showToast(msg: string): void {
    this.toastEl.classList.remove('goal');
    this.toastEl.textContent = msg;
    this.toastEl.classList.remove('hidden');
    this.toastTimer = 2.6;
  }

  public tickToast(dt: number): void {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastEl.classList.add('hidden');
    }
  }

  /** Japanese Arcade Summary with Hanko Medal Stamp + Animated Pachinko VIP Tip Reel */
  public showSummary(sum: RunSummary, save: SaveData): void {
    this.setHudVisible(false);
    this.modalEl.classList.remove('hidden');

    const badge = medalBadge(sum.medal);
    const isFailTone = sum.reason === 'exploded' || sum.reason === 'spilled' || sum.reason === 'timeout';
    const titleText =
      sum.reason === 'exploded'
        ? 'TRUCK EXPLODED'
        : sum.reason === 'spilled'
          ? 'CARGO LOST'
          : sum.reason === 'timeout'
            ? 'OUT OF TIME'
            : sum.isEndless
              ? 'ENDLESS CASH-OUT'
              : 'DELIVERY COMPLETE';

    const eyebrowText =
      sum.reason === 'exploded'
        ? '車両爆発 · RUN ENDED'
        : sum.reason === 'spilled'
          ? '貨物落下 · CARGO SPILLED'
          : sum.reason === 'timeout'
            ? '時間切れ · TIME OVER'
            : sum.isEndless
              ? '無限グランプリ · ENDLESS GP'
              : '配達完了 · STAGE CLEAR';

    const watermarkText =
      sum.reason === 'exploded'
        ? '爆発'
        : sum.reason === 'spilled'
          ? '落下'
          : sum.reason === 'timeout'
            ? '時間切れ'
            : sum.isEndless
              ? '無限'
              : '完走';

    // One plain-language line telling the player why the run ended and what to do next.
    const failHint =
      sum.reason === 'exploded'
        ? 'Your truck took too much damage. Steer clear of walls and traffic.'
        : sum.reason === 'spilled'
          ? 'All your boxes fell off! Crashes and hard hits knock them loose.'
          : sum.reason === 'timeout'
            ? 'Reach the 🏁 finish gate before the timer runs out.'
            : '';

    const shopReady = hasAffordableUpgradeOrVehicle(save.coins, save.unlockedVehicles, save.upgrades);

    let stageUnlockHtml = '';
    if (sum.unlockedCup2 && sum.unlockedOrder) {
      stageUnlockHtml = `
        <div class="stage-unlock-banner cup2">
          <div class="stage-unlock-in">
            <span>🏆 CUP 2: JAPAN GP UNLOCKED!</span>
            <b>${padOrderNum(sum.unlockedOrder.id)} · ${esc(sum.unlockedOrder.name)}</b>
          </div>
        </div>
      `;
    } else if (sum.unlockedOrder) {
      const extraEndless = sum.unlockedEndless ? ' + ∞ ENDLESS GP' : '';
      stageUnlockHtml = `
        <div class="stage-unlock-banner">
          <div class="stage-unlock-in">
            <span>🗾 NEW CIRCUIT UNLOCKED${extraEndless}!</span>
            <b>${padOrderNum(sum.unlockedOrder.id)} · ${esc(sum.unlockedOrder.name)}</b>
          </div>
        </div>
      `;
    }

    // Only mention contracts when one was actually finished this run.
    const contractsStripHtml =
      sum.completedContracts.length > 0
        ? `<div class="sum-contract-done">📋 ${sum.completedContracts.map((c) => `${esc(c.label)} (+${c.rewardCoins} 🪙)`).join(' · ')}</div>`
        : '';

    const hasNext = !sum.isEndless && sum.won && getNextDeliveryOrderId(sum.order.id) !== null;
    const showReel = sum.won && sum.spinnerBonus > 0;

    const tierScale =
      sum.medal === 'platinum' ? 2.0 : sum.medal === 'gold' ? 1.5 : sum.medal === 'silver' ? 1.25 : 1.0;
    const basePool = [20, 25, 40, 65, 100, 35, 30, 55];
    const targetIdx = 17;
    const tiles: { val: number; kind: string }[] = [];
    for (let i = 0; i < 24; i++) {
      const val = i === targetIdx ? sum.spinnerBonus : Math.round(basePool[i % basePool.length] * tierScale);
      const kind = val >= Math.round(85 * tierScale) ? 'jackpot' : val >= Math.round(50 * tierScale) ? 'rare' : '';
      tiles.push({ val, kind });
    }

    const reelHtml = showReel
      ? `
      <div class="reel-wrap">
        <div class="reel-title"><span>★</span> VIP TIP BONUS · 報酬リール · ${sum.medal.toUpperCase()} TIER <span>★</span></div>
        <div class="reel-viewport" id="reel-vp">
          <div class="reel-needle"></div>
          <div class="reel-track" id="reel-track">
            ${tiles
              .map(
                (t) => `<div class="reel-tile ${t.kind}"><b>+${t.val}</b><small>${t.kind === 'jackpot' ? 'JACKPOT' : 'TIP'}</small></div>`,
              )
              .join('')}
          </div>
        </div>
      </div>
    `
      : '';

    const medalSubText = sum.isEndless
      ? `∞ ENDLESS GP · ${sum.runTime.toFixed(1)}s`
      : `${sum.runTime.toFixed(1)}s · ${sum.cargoRemaining}/${sum.cargoTotal} boxes delivered`;

    this.modalEl.innerHTML = `
      <div class="modal-panel ${isFailTone ? 'jp-modal-fail' : ''}">
        <div class="jp-modal-watermark">${watermarkText}</div>
        <div class="jp-modal-body">
          <div class="modal-head ${isFailTone ? 'fail' : ''}">
            <div class="modal-head-left">
              ${isFailTone ? '' : `<div class="modal-eyebrow">${eyebrowText}</div>`}
              <div class="modal-title ${isFailTone ? 'fail' : 'win'}">${titleText}</div>
            </div>
            <div class="modal-head-right">
              <div class="jp-coin-tag">🪙 ${save.coins.toLocaleString()}</div>
            </div>
          </div>

          ${failHint ? `<div class="sum-fail-hint">${failHint}</div>` : ''}

          ${
            sum.won
              ? `<div class="medal-banner" style="border-left-color:${badge.color}">
            <div class="medal-banner-in">
              <div class="medal-left">
                <div class="medal-icon">${badge.icon}</div>
                <div class="medal-text">
                  <b style="color:${badge.color}">${badge.name}${sum.medalBonus > 0 ? ` <span class="medal-promo-pill">NEW BEST +${sum.medalBonus} 🪙</span>` : ''}</b>
                  <small>${medalSubText}${sum.unlockedPlatinum ? ' · PLATINUM GHOST UNLOCKED' : ''}</small>
                </div>
              </div>
              <div class="jp-hanko">${badge.jp}</div>
            </div>
          </div>`
              : ''
          }

          ${stageUnlockHtml}

          ${reelHtml}

          <div class="stat-grid two">
            <div class="stat-tile"><div class="stat-tile-in"><small>EARNED</small><b id="rollup-cash" style="color:#ffd34e">+${(sum.totalCash - (showReel ? sum.spinnerBonus : 0)).toLocaleString()}</b></div></div>
            <div class="stat-tile"><div class="stat-tile-in"><small>SCORE${sum.isNewBest ? `<span class="stat-new-tag">NEW</span>` : ''}</small><b>${sum.score.toLocaleString()}</b></div></div>
          </div>

          ${contractsStripHtml}

          <div class="modal-buttons">
            <button class="jp-m-btn" id="sum-home"><span>MENU</span></button>
            <button class="jp-m-btn ${shopReady.any ? 'upgrade-ready' : ''}" id="sum-garage"><span>GARAGE${shopReady.any ? ' ★' : ''}</span></button>
            ${!sum.won && sum.canRevive ? `<button class="jp-m-btn washi" id="sum-revive"><span>REPAIR <span class="ad-badge">AD</span></span></button>` : ''}
            ${sum.won && sum.canDoubleAd && sum.totalCash >= 90 ? `<button class="jp-m-btn washi" id="sum-double"><span>2× CASH <span class="ad-badge">AD</span></span></button>` : ''}
            <button class="${hasNext ? 'jp-m-btn' : 'jp-m-cta'}" id="sum-retry"><span>${sum.won ? '↻ REPLAY' : '↻ RETRY'}</span></button>
            ${hasNext ? `<button class="jp-m-cta" id="sum-next"><span>NEXT CIRCUIT ▶</span></button>` : ''}
          </div>
        </div>
      </div>
    `;

    this.cancelSpinner(false);
    if (showReel) {
      this.pendingSpinnerBonus = sum.spinnerBonus;
      const vp = this.modalEl.querySelector('#reel-vp') as HTMLElement;
      const trackEl = this.modalEl.querySelector('#reel-track') as HTMLElement;
      const cashEl = this.modalEl.querySelector('#rollup-cash')!;
      const tilePitch = 112;
      const vpWidth = vp.clientWidth || 440;
      const targetX = -(targetIdx * tilePitch + 52 - vpWidth * 0.5);
      const dur = 2100;
      const start = performance.now();
      let lastTickIdx = -1;

      const spin = (now: number) => {
        const u = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - u, 4);
        const x = targetX * eased;
        trackEl.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;

        const curIdx = Math.floor((-x + vpWidth * 0.5) / tilePitch);
        if (curIdx !== lastTickIdx && u < 0.99) {
          lastTickIdx = curIdx;
          this.handlers.onSpinnerTick(u);
        }

        if (u < 1) {
          this.spinnerRaf = requestAnimationFrame(spin);
        } else {
          this.spinnerRaf = 0;
          cashEl.textContent = `+${sum.totalCash.toLocaleString()}`;
          const bonus = this.pendingSpinnerBonus;
          this.pendingSpinnerBonus = 0;
          if (bonus > 0) this.handlers.onSpinnerComplete(bonus);
        }
      };
      this.spinnerRaf = requestAnimationFrame(spin);
    }

    this.modalEl.querySelector('#sum-next')?.addEventListener('click', () => {
      this.cancelSpinner(true);
      this.handlers.onNextOrder();
    });
    this.modalEl.querySelector('#sum-retry')?.addEventListener('click', () => {
      this.cancelSpinner(true);
      this.handlers.onRetry();
    });
    this.modalEl.querySelector('#sum-revive')?.addEventListener('click', () => {
      this.cancelSpinner(false);
      this.handlers.onReviveAd();
    });
    this.modalEl.querySelector('#sum-double')?.addEventListener('click', () => {
      this.cancelSpinner(true);
      this.handlers.onDoubleAd();
    });
    this.modalEl.querySelector('#sum-garage')?.addEventListener('click', () => {
      this.cancelSpinner(true);
      this.handlers.onOpenGarage();
    });
    this.modalEl.querySelector('#sum-home')?.addEventListener('click', () => {
      this.cancelSpinner(true);
      this.handlers.onGoTitle();
    });
  }

  /** Open the Real 3D Tokyo Showroom Garage — live interactive vehicle/part/paint preview! */
  public openGarage(save: SaveData, resetPreview = false): void {
    this.titleEl.classList.add('hidden');
    this.hideModal();
    this.clearGoalBanner();
    this.setHudVisible(false);
    this.garageEl.classList.remove('hidden');

    if (resetPreview) {
      this.previewVehicleId = save.selectedVehicle;
      this.previewPaintId = save.selectedPaint;
      this.previewPartId = 'engine';
    }

    const emitPreview = () => {
      this.handlers.onPreviewGarage({
        tab: this.garageTab,
        vehicleId: this.previewVehicleId,
        paintId: this.previewPaintId,
        partId: this.garageTab === 'parts' ? this.previewPartId : null,
      });
    };

    const previewVeh = VEHICLES.find((v) => v.id === this.previewVehicleId) ?? VEHICLES[0];
    const previewPaint = PAINT_LIVERIES.find((p) => p.id === this.previewPaintId) ?? PAINT_LIVERIES[0];
    const previewPart = UPGRADES.find((u) => u.id === this.previewPartId) ?? UPGRADES[0];

    let listHtml = '';
    let footerTitle = '';
    let footerSub = '';
    let footerBtnHtml = '';
    let previewLabel = '';

    const segBar = (filled: number, isGold = false) =>
      Array.from({ length: 7 }, (_, i) => `<span class="g-seg ${i < filled ? (isGold ? 'on hi' : 'on') : ''}"></span>`).join('');

    const spdSegs = Math.min(7, Math.max(2, Math.round(((previewVeh.topSpeed - 26) / 16) * 7)));
    const drfSegs = Math.min(7, Math.max(2, Math.round(((previewVeh.handling - 0.9) / 0.42) * 7)));
    const hpSegs = Math.min(7, Math.max(2, Math.round((previewVeh.maxHp / 165) * 7)));

    if (this.garageTab === 'trucks') {
      const owned = save.unlockedVehicles.includes(previewVeh.id);
      const equipped = save.selectedVehicle === previewVeh.id;
      const canBuy = !owned && save.coins >= previewVeh.cost;
      previewLabel = equipped ? `${previewVeh.name} · EQUIPPED` : owned ? `${previewVeh.name} · OWNED` : `PREVIEW · ${previewVeh.name}`;
      footerTitle = previewVeh.name;
      footerSub = `${previewVeh.tagline} · ×${previewVeh.tipBonus.toFixed(1)} Tips`;
      footerBtnHtml = equipped
        ? `<button class="jp-cta" disabled><span>EQUIPPED ✓</span></button>`
        : owned
          ? `<button class="jp-cta" id="g-cta"><span>▶ EQUIP TRUCK</span></button>`
          : `<button class="jp-cta" id="g-cta" ${canBuy ? '' : 'disabled'}><span>${canBuy ? `BUY & EQUIP · 🪙 ${previewVeh.cost.toLocaleString()}` : `NEED 🪙 ${previewVeh.cost.toLocaleString()}`}</span></button>`;

      listHtml = VEHICLES.map((v) => {
        const isOwned = save.unlockedVehicles.includes(v.id);
        const isEq = save.selectedVehicle === v.id;
        const isSel = v.id === this.previewVehicleId;
        return `
          <button class="g-item ${isSel ? 'selected' : ''}" data-prev-veh="${v.id}">
            <span class="g-item-in">
              <div class="g-item-main">
                <span class="g-item-name">${esc(v.name)}</span>
                <span class="g-item-sub">${esc(v.tagline)}</span>
              </div>
              <span class="g-item-badge ${isEq ? 'owned' : isOwned ? 'muted' : ''}">${isEq ? 'ACTIVE' : isOwned ? 'OWNED' : `🪙 ${v.cost}`}</span>
            </span>
          </button>
        `;
      }).join('');
    } else if (this.garageTab === 'parts') {
      const lvl = save.upgrades[previewPart.id];
      const maxed = lvl >= previewPart.maxLevel;
      const cost = getUpgradeCost(previewPart, lvl);
      const canBuy = !maxed && save.coins >= cost;
      previewLabel = lvl === 0 ? `PREVIEW · ${previewPart.partLabel}` : `${previewPart.partLabel} · LV.${lvl}/${previewPart.maxLevel}`;
      footerTitle = `${previewPart.name} · ${previewPart.partLabel}`;
      footerSub = previewPart.desc;
      footerBtnHtml = maxed
        ? `<button class="jp-cta" disabled><span>MAXED OUT ✓</span></button>`
        : `<button class="jp-cta" id="g-cta" ${canBuy ? '' : 'disabled'}><span>${lvl === 0 ? `MOUNT PART · 🪙 ${cost}` : `UPGRADE LV.${lvl + 1} · 🪙 ${cost}`}</span></button>`;

      listHtml = UPGRADES.map((u) => {
        const uLvl = save.upgrades[u.id];
        const uMax = uLvl >= u.maxLevel;
        const uCost = getUpgradeCost(u, uLvl);
        const isSel = u.id === this.previewPartId;
        const pips = Array.from({ length: u.maxLevel }, (_, i) => `<span class="pip ${i < uLvl ? 'on' : ''}"></span>`).join('');
        return `
          <button class="g-item ${isSel ? 'selected' : ''}" data-prev-part="${u.id}">
            <span class="g-item-in">
              <div class="g-item-main">
                <span class="g-item-name">${esc(u.name)}</span>
                <span class="g-item-sub">${esc(u.partLabel)}</span>
                <div class="pips">${pips}</div>
              </div>
              <span class="g-item-badge ${uMax ? 'owned' : ''}">${uMax ? 'MAX' : `🪙 ${uCost}`}</span>
            </span>
          </button>
        `;
      }).join('');
    } else {
      const owned = save.unlockedPaints.includes(previewPaint.id);
      const equipped = save.selectedPaint === previewPaint.id;
      const canBuy = !owned && save.coins >= previewPaint.cost;
      previewLabel = equipped ? `${previewPaint.name} · APPLIED` : `PREVIEW · ${previewPaint.name}`;
      footerTitle = previewPaint.name;
      footerSub = owned ? 'Custom Japanese street livery' : 'Previewing live on your vehicle';
      footerBtnHtml = equipped
        ? `<button class="jp-cta" disabled><span>APPLIED ✓</span></button>`
        : owned
          ? `<button class="jp-cta" id="g-cta"><span>▶ APPLY PAINT</span></button>`
          : `<button class="jp-cta" id="g-cta" ${canBuy ? '' : 'disabled'}><span>${canBuy ? `BUY PAINT · 🪙 ${previewPaint.cost}` : `NEED 🪙 ${previewPaint.cost}`}</span></button>`;

      listHtml = PAINT_LIVERIES.map((p) => {
        const isOwned = save.unlockedPaints.includes(p.id);
        const isEq = save.selectedPaint === p.id;
        const isSel = p.id === this.previewPaintId;
        return `
          <button class="g-item ${isSel ? 'selected' : ''}" data-prev-paint="${p.id}">
            <span class="g-item-in">
              <span class="paint-dot" style="background:${p.swatch};width:22px;height:22px;flex-shrink:0"></span>
              <div class="g-item-main">
                <span class="g-item-name">${esc(p.name)}</span>
                <span class="g-item-sub">${isEq ? 'Currently equipped' : isOwned ? 'In your collection' : 'Tap to preview live'}</span>
              </div>
              <span class="g-item-badge ${isEq ? 'owned' : isOwned ? 'muted' : ''}">${isEq ? 'ACTIVE' : isOwned ? 'OWNED' : `🪙 ${p.cost}`}</span>
            </span>
          </button>
        `;
      }).join('');
    }

    this.garageEl.innerHTML = `
      <div class="garage-left">
        <div class="g-badge-wrap">
          <div class="g-badge-head">
            <div class="g-badge-head-in">
              <span>ガレージ · TOKYO WORKSHOP · 🪙 ${save.coins.toLocaleString()}</span>
              <strong>${esc(previewVeh.name)}</strong>
            </div>
          </div>
          <div class="g-stat-card">
            <div class="g-stat-row"><span>SPEED</span><div class="g-seg-bar">${segBar(spdSegs)}</div></div>
            <div class="g-stat-row"><span>DRIFT</span><div class="g-seg-bar">${segBar(drfSegs, true)}</div></div>
            <div class="g-stat-row"><span>ARMOR</span><div class="g-seg-bar">${segBar(hpSegs)}</div></div>
          </div>
        </div>
      </div>

      <div class="garage-drawer">
        <div class="jp-slant-bg"></div>
        <div class="jp-slant-watermark">ガレージ</div>
        <div class="garage-drawer-inner">
          <div class="jp-panel-head">
            <b>GARAGE</b>
            <span>ガレージ</span>
          </div>
          <div class="jp-tab-bar">
            <button class="jp-tab-btn ${this.garageTab === 'trucks' ? 'active' : ''}" data-tab="trucks"><span>TRUCKS</span></button>
            <button class="jp-tab-btn ${this.garageTab === 'parts' ? 'active' : ''}" data-tab="parts"><span>3D PARTS</span></button>
            <button class="jp-tab-btn ${this.garageTab === 'paint' ? 'active' : ''}" data-tab="paint"><span>PAINT</span></button>
          </div>

          <div class="garage-list tab-body">
            ${listHtml}
          </div>

          <div class="garage-footer">
            <div class="garage-footer-meta">
              <b>${esc(footerTitle)}</b>
            </div>
            <small style="color:rgba(255,244,238,0.8);font-size:11px;line-height:1.35">${esc(footerSub)}</small>
            ${footerBtnHtml}
          </div>
        </div>
      </div>

      <div class="jp-bottom-bar">
        <div class="jp-bottom-links">
          <button class="jp-foot-btn" id="g-back"><span>◀ BACK</span></button>
        </div>
        <div class="jp-prompts">
          <span class="jp-prompt"><span class="jp-keycap">DRAG</span> SPIN 360°</span>
          <span class="jp-prompt" style="color:#c91e32">${esc(previewLabel)}</span>
        </div>
      </div>
    `;

    this.garageEl.querySelector('#g-back')!.addEventListener('click', () => this.handlers.onCloseGarage());

    this.garageEl.querySelectorAll('[data-tab]').forEach((el) => {
      el.addEventListener('click', () => {
        this.garageTab = (el as HTMLElement).dataset.tab as GarageTab;
        if (this.garageTab === 'parts') {
          // Ensure previewed truck matches equipped when inspecting parts on your active rig
          this.previewVehicleId = save.selectedVehicle;
          this.previewPaintId = save.selectedPaint;
        }
        emitPreview();
        this.openGarage(save, false);
      });
    });

    this.garageEl.querySelectorAll('[data-prev-veh]').forEach((el) => {
      el.addEventListener('click', () => {
        this.previewVehicleId = (el as HTMLElement).dataset.prevVeh!;
        emitPreview();
        this.openGarage(save, false);
      });
    });

    this.garageEl.querySelectorAll('[data-prev-part]').forEach((el) => {
      el.addEventListener('click', () => {
        this.previewPartId = (el as HTMLElement).dataset.prevPart as UpgradeDef['id'];
        emitPreview();
        this.openGarage(save, false);
      });
    });

    this.garageEl.querySelectorAll('[data-prev-paint]').forEach((el) => {
      el.addEventListener('click', () => {
        this.previewPaintId = (el as HTMLElement).dataset.prevPaint!;
        emitPreview();
        this.openGarage(save, false);
      });
    });

    this.garageEl.querySelector('#g-cta')?.addEventListener('click', () => {
      if (this.garageTab === 'trucks') this.handlers.onSelectOrBuyVehicle(this.previewVehicleId);
      else if (this.garageTab === 'parts') this.handlers.onBuyUpgrade(this.previewPartId);
      else this.handlers.onSelectOrBuyPaint(this.previewPaintId);
    });
  }

  public openContracts(save: SaveData): void {
    this.modalEl.classList.remove('hidden');
    const mult = getContractMultiplier(save);
    const rows = save.contracts
      .map((c) => {
        const pct = Math.min(100, Math.round((c.progress / c.target) * 100));
        return `
          <div class="unlock-bar-box">
            <div class="unlock-bar-in">
              <div class="unlock-bar-row">
                <b>${esc(c.label)}</b>
                <span style="color:#c91e32;font-weight:900;font-variant-numeric:tabular-nums">+${c.rewardCoins} 🪙</span>
              </div>
              <div class="unlock-bar-track"><div class="unlock-bar-fill" style="width:${pct}%"></div></div>
              <small style="color:#4b415e;font-weight:800;display:block;margin-top:4px;font-variant-numeric:tabular-nums">${Math.floor(c.progress)} / ${c.target}</small>
            </div>
          </div>
        `;
      })
      .join('');

    this.modalEl.innerHTML = `
      <div class="modal-panel">
        <div class="jp-modal-watermark">任務</div>
        <div class="jp-modal-body">
          <div class="modal-head">
            <div class="modal-head-left">
              <div class="modal-eyebrow">ミッション · DELIVERY CONTRACTS</div>
              <div class="modal-title">MISSIONS</div>
            </div>
            <div class="modal-head-right">
              <button class="modal-close" id="c-close">✕</button>
            </div>
          </div>
          <div class="jp-mission-meta">
            <span>COMPLETED: <b style="color:#fffaf0">${save.contractsDone}</b> &nbsp;·&nbsp; TIP BONUS: <b style="color:#ffd34e">×${mult.toFixed(2)}</b></span>
          </div>
          ${rows}
        </div>
      </div>
    `;
    this.modalEl.querySelector('#c-close')!.addEventListener('click', () => this.hideModal());
  }

  public openDaily(save: SaveData): void {
    this.modalEl.classList.remove('hidden');
    const status = getDailyBonusStatus({ dailyStreak: save.dailyStreak, lastDailyClaim: save.lastDailyClaim });
    const cells = DAILY_REWARD_LADDER.map((tier) => {
      const done = tier.day <= status.completedDays;
      const active = status.canClaim && tier.day === status.activeDay;
      return `
        <div class="daily-cell ${tier.day === 7 ? 'day7' : ''} ${active ? 'active' : done ? 'done' : ''}">
          <div class="daily-cell-in">
            <div style="font-size:10px;font-weight:900;letter-spacing:0.1em;text-transform:uppercase;opacity:${active ? 0.85 : 0.65}">${tier.label}</div>
            <div style="font-size:16px;font-weight:900;font-style:italic;margin-top:3px">🪙 ${tier.amount}</div>
          </div>
        </div>
      `;
    }).join('');

    this.modalEl.innerHTML = `
      <div class="modal-panel">
        <div class="jp-modal-watermark">報酬</div>
        <div class="jp-modal-body">
          <div class="modal-head">
            <div class="modal-head-left">
              <div class="modal-eyebrow">毎日ボーナス · DAILY STREAK</div>
              <div class="modal-title">7-DAY PAYCHECK</div>
            </div>
            <div class="modal-head-right">
              <button class="modal-close" id="d-close">✕</button>
            </div>
          </div>
          <div class="daily-grid">${cells}</div>
          <div class="modal-buttons">
            ${status.canClaim ? `<button class="jp-m-cta" id="d-claim"><span>★ CLAIM +${status.todayReward.amount} 🪙</span></button>` : `<span class="jp-mission-meta" style="margin:0"><span>CLAIMED TODAY · COME BACK TOMORROW</span></span>`}
          </div>
        </div>
      </div>
    `;
    this.modalEl.querySelector('#d-claim')?.addEventListener('click', () => this.handlers.onClaimDaily());
    this.modalEl.querySelector('#d-close')!.addEventListener('click', () => this.hideModal());
  }

  public openLeaderboard(): void {
    this.modalEl.classList.remove('hidden');
    const entries = this.leaderboard.getEntries(this.activeBoard).slice(0, 10);
    const rows = entries
      .map(
        (e, i) => `
        <div class="lb-row ${i < 3 ? 'top3' : ''} ${e.isPlayer ? 'me' : ''}">
          <div class="lb-row-in">
            <span><span class="lb-rank">#${i + 1}</span>${esc(e.name)}</span>
            <span class="lb-score">${e.score.toLocaleString()}</span>
          </div>
        </div>
      `,
      )
      .join('');

    this.modalEl.innerHTML = `
      <div class="modal-panel">
        <div class="jp-modal-watermark">順位</div>
        <div class="jp-modal-body">
          <div class="modal-head">
            <div class="modal-head-left">
              <div class="modal-eyebrow">ランキング · DRIFT RANKS</div>
              <div class="modal-title">LEADERBOARD</div>
            </div>
            <div class="modal-head-right">
              <button class="modal-close" id="lb-close">✕</button>
            </div>
          </div>
          <div class="tab-bar" style="grid-template-columns:1fr 1fr">
            <button class="tab-btn ${this.activeBoard === 'global' ? 'active' : ''}" id="lb-global"><span>GLOBAL</span></button>
            <button class="tab-btn ${this.activeBoard === 'daily' ? 'active' : ''}" id="lb-daily"><span>DAILY SEED</span></button>
          </div>
          <div class="tab-body">${rows}</div>
        </div>
      </div>
    `;
    this.modalEl.querySelector('#lb-global')!.addEventListener('click', () => {
      this.activeBoard = 'global';
      this.handlers.onRefreshBoard('global');
      this.openLeaderboard();
    });
    this.modalEl.querySelector('#lb-daily')!.addEventListener('click', () => {
      this.activeBoard = 'daily';
      this.handlers.onRefreshBoard('daily');
      this.openLeaderboard();
    });
    this.modalEl.querySelector('#lb-close')!.addEventListener('click', () => this.hideModal());
  }

  public openPause(isEndless: boolean): void {
    this.modalEl.classList.remove('hidden');
    this.modalEl.innerHTML = `
      <div class="modal-panel jp-modal-compact">
        <div class="jp-modal-watermark">停止</div>
        <div class="jp-modal-body">
          <div class="modal-head">
            <div class="modal-head-left">
              <div class="modal-eyebrow">一時停止 · BREAK TIME</div>
              <div class="modal-title">PAUSED</div>
            </div>
            <div class="modal-head-right">
              <button class="modal-close" id="p-resume-x">✕</button>
            </div>
          </div>
          <div class="jp-pause-stack">
            <button class="jp-m-cta" id="p-resume"><span>▶ RESUME DRIVE</span></button>
            ${isEndless ? `<button class="jp-m-btn washi" id="p-cashout"><span>★ CASH OUT &amp; SPIN TIP REEL</span></button>` : ''}
            <button class="jp-m-btn" id="p-retry"><span>↻ RESTART RUN</span></button>
            <button class="jp-m-btn" id="p-menu"><span>◀ BACK TO MENU</span></button>
          </div>
        </div>
      </div>
    `;
    this.modalEl.querySelector('#p-resume')!.addEventListener('click', () => this.handlers.onPauseToggle());
    this.modalEl.querySelector('#p-resume-x')!.addEventListener('click', () => this.handlers.onPauseToggle());
    this.modalEl.querySelector('#p-cashout')?.addEventListener('click', () => this.handlers.onCashOutEndless());
    this.modalEl.querySelector('#p-retry')!.addEventListener('click', () => this.handlers.onRetry());
    this.modalEl.querySelector('#p-menu')!.addEventListener('click', () => this.handlers.onGoTitle());
  }

  /**
   * Pre-drive mission card: says plainly what the goal is (get the boxes to the finish) before the
   * truck moves. The run waits behind it until the player presses GO (or Space / Enter).
   */
  /** One short goal line under the top HUD while a new player's first runs start. */
  public showGoal(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('goal');
    this.toastEl.classList.remove('hidden');
    this.toastTimer = 3.6;
  }

  public hideModal(): void {
    this.cancelSpinner(true);
    this.modalEl.classList.add('hidden');
  }
}
