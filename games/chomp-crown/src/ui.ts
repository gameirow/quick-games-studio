import { audioJuice } from '../../../shared/audioJuice';
import { DAILY_REWARD_LADDER, getDailyBonusStatus } from '../../../shared/dailyBonus';
import {
  getRankTier,
  getUtcDateKey,
  type BoardKind,
  type OnlineLeaderboard,
} from '../../../shared/leaderboard';
import {
  HAT_ACCESSORIES,
  MUTATORS,
  RANK_TIERS,
  TOY_SKINS,
  TRAIL_EFFECTS,
  TROPHY_ROAD,
  UPGRADES,
  WHEEL_SLICES,
  getCrownLevel,
  getMissionScoreMultiplier,
  getUpgradeCost,
  type ChompSave,
  type HatId,
  type MutatorId,
  type TrailId,
  type UpgradeKey,
} from './config';
import type { ChompEngine, RunSummary } from './engine';
import { renderSnakePreview } from './renderer';

export interface UiHandlers {
  onPlay: (board: BoardKind) => void;
  onRevive: () => void;
  onDoubleCoins: () => Promise<boolean>;
  onOpenChest: () => { coins: number; unlockedItem?: string };
  onClaimDaily: () => { claimed: boolean; day: number; amount: number };
  onClaimMilestone: (level: number) => { claimed: boolean; label: string };
  onSpinWheel: (useAd: boolean) => Promise<{ ok: boolean; sliceIndex: number; summary: string }>;
  onBuyUpgrade: (key: UpgradeKey) => boolean;
  onSelectOrBuySkin: (skinId: string) => boolean;
  onSelectOrBuyHat: (hatId: HatId) => boolean;
  onSelectOrBuyTrail: (trailId: TrailId) => boolean;
  onTriggerDash: () => void;
  onToggleMute: () => boolean;
  onTogglePause: () => void;
  onResume: () => void;
  onRestartFromPause: () => void;
  onQuitToLobby: () => void;
  onRename: (name: string) => void;
}

const SVG = {
  crown: `<svg viewBox="0 0 36 28" width="24" height="19" fill="none"><path d="M4 22L2 7l9 6 7-10 7 10 9-6-2 15H4z" fill="url(#ccG)" stroke="#162923" stroke-width="3" stroke-linejoin="round"/><rect x="4" y="21" width="28" height="5" rx="2.5" fill="#ff9f1c" stroke="#162923" stroke-width="2.5"/><circle cx="18" cy="15" r="2.6" fill="#ff477e"/><circle cx="10" cy="17" r="2" fill="#38d4ff"/><circle cx="26" cy="17" r="2" fill="#38d4ff"/><defs><linearGradient id="ccG" x1="18" y1="3" x2="18" y2="22" gradientUnits="userSpaceOnUse"><stop stop-color="#fff07c"/><stop offset="1" stop-color="#ffb703"/></linearGradient></defs></svg>`,
  coin: `<svg viewBox="0 0 28 28" width="20" height="20" fill="none"><circle cx="14" cy="14" r="11.5" fill="#ffb703" stroke="#162923" stroke-width="3"/><circle cx="14" cy="14" r="7.5" fill="#ffe156" stroke="#c97b00" stroke-width="1.8"/><path d="M14 9.5v9M11.8 11.8h4.4" stroke="#9e5a00" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  trophy: `<svg viewBox="0 0 28 28" width="20" height="20" fill="none"><path d="M8 5h12v7a6 6 0 01-12 0V5z" fill="#ffd83d" stroke="#162923" stroke-width="2.6" stroke-linejoin="round"/><path d="M8 7H4.5a2.5 2.5 0 002.5 4.5H8M20 7h3.5A2.5 2.5 0 0121 11.5H20" stroke="#162923" stroke-width="2.6" stroke-linecap="round"/><path d="M14 18v4M10 23h8" stroke="#162923" stroke-width="2.8" stroke-linecap="round"/></svg>`,
  chest: `<svg viewBox="0 0 36 32" width="24" height="21" fill="none"><rect x="3" y="10" width="30" height="19" rx="5" fill="#8b3dff" stroke="#162923" stroke-width="3"/><path d="M3 14C3 8 8 4 18 4s15 4 15 10H3z" fill="#a966ff" stroke="#162923" stroke-width="3" stroke-linejoin="round"/><rect x="3" y="14" width="30" height="4.5" fill="#ffd83d" stroke="#162923" stroke-width="2.4"/><rect x="14.5" y="12.5" width="7" height="8" rx="2.5" fill="#ffe970" stroke="#162923" stroke-width="2.4"/></svg>`,
  palette: `<svg viewBox="0 0 28 28" width="20" height="20" fill="none"><path d="M14 3.5C7.9 3.5 3.5 8 3.5 14s4.3 10.5 10 10.5c2 0 3.3-1.2 3.3-2.7 0-.8-.3-1.4-.7-2-.4-.6-.1-1.3.7-1.3h2.1c3.1 0 5.6-2.3 5.6-5.5C24.5 7.4 19.9 3.5 14 3.5z" fill="#ffdf6b" stroke="#162923" stroke-width="2.6"/><circle cx="9.5" cy="12" r="2" fill="#ff4d8d"/><circle cx="13.5" cy="8.5" r="2" fill="#38c7ff"/><circle cx="18.5" cy="10.5" r="2" fill="#22d97b"/></svg>`,
  wheel: `<svg viewBox="0 0 28 28" width="22" height="22" fill="none"><circle cx="14" cy="14" r="11" fill="#ff5c93" stroke="#162923" stroke-width="2.6"/><path d="M14 3v22M3 14h22M6.2 6.2l15.6 15.6M21.8 6.2L6.2 21.8" stroke="#ffd83d" stroke-width="2.2"/><circle cx="14" cy="14" r="4" fill="#fff59d" stroke="#162923" stroke-width="2.2"/></svg>`,
  play: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none"><path d="M6.5 4.2l13.2 7.8-13.2 7.8V4.2z" fill="#ffffff" stroke="#162923" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none"><path d="M13.5 2L4.5 13.5h6.5L9.5 22l10-12h-6.5L13.5 2z" fill="#fff275" stroke="#162923" stroke-width="2.3" stroke-linejoin="round"/></svg>`,
  dash: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none"><path d="M4 12h11M11 6l7 6-7 6" stroke="#162923" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 7h5M3 17h5" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none"><path d="M4 9.5h4.2L13.5 5v14l-5.3-4.5H4V9.5z" fill="#162923"/><path d="M17 8.5a5 5 0 010 7M19.5 6a8.5 8.5 0 010 12" stroke="#162923" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none"><path d="M4 9.5h4.2L13.5 5v14l-5.3-4.5H4V9.5z" fill="#7c968d"/><path d="M17 9l5 6M22 9l-5 6" stroke="#e83878" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  shield: `<svg viewBox="0 0 24 26" width="20" height="22" fill="none"><path d="M12 2l9 3.6v6.8c0 5.5-3.8 9.8-9 11.6-5.2-1.8-9-6.1-9-11.6V5.6L12 2z" fill="currentColor" stroke="#162923" stroke-width="2.6" stroke-linejoin="round"/><path d="M12 6.5l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L12 6.5z" fill="#fff"/></svg>`,
  close: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/></svg>`,
  globe: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2.4"/><path d="M3.5 12h17M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9s1.3-6.3 3.8-9z" stroke="currentColor" stroke-width="2"/></svg>`,
  calendar: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none"><rect x="3" y="5" width="18" height="16" rx="3" stroke="currentColor" stroke-width="2.4"/><path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M12 20.5s-7.5-4.7-9.2-9.2C1.6 8 3.8 4.8 7.2 4.8c2 0 3.7 1.1 4.8 2.8 1.1-1.7 2.8-2.8 4.8-2.8 3.4 0 5.6 3.2 4.4 6.5-1.7 4.5-9.2 9.2-9.2 9.2z" fill="#fff" stroke="#162923" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" width="19" height="19" fill="none"><rect x="6" y="4.5" width="4.5" height="15" rx="1.8" fill="#162923"/><rect x="13.5" y="4.5" width="4.5" height="15" rx="1.8" fill="#162923"/></svg>`,
  gift: `<svg viewBox="0 0 28 28" width="20" height="20" fill="none"><rect x="4" y="12" width="20" height="13" rx="3" fill="#ff5c93" stroke="#162923" stroke-width="2.6"/><rect x="3" y="8" width="22" height="5" rx="2" fill="#ffd83d" stroke="#162923" stroke-width="2.5"/><path d="M14 8v17" stroke="#ffd83d" stroke-width="3.2"/><path d="M14 8c-2-3.5-6-3.5-6-1s3.5 1 6 1zm0 0c2-3.5 6-3.5 6-1s-3.5 1-6 1z" fill="#ff85b3" stroke="#162923" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
  restart: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M4.5 12a7.5 7.5 0 102.2-5.3L4.5 9" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M4.5 4.5V9H9" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  home: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M4 11l8-6.5L20 11v8.5a1.5 1.5 0 01-1.5 1.5h-4.5v-5.5h-4V21H5.5A1.5 1.5 0 014 19.5V11z" fill="#fff" stroke="#162923" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
};

export class ChompUI {
  private readonly root: HTMLElement;
  private readonly leaderboard: OnlineLeaderboard;
  private readonly handlers: UiHandlers;

  private selectedBoard: BoardKind = 'global';
  private activeModal: 'none' | 'leaderboard' | 'shop' | 'daily' | 'pass' | 'wheel' | 'pause' = 'none';
  private shopTab: 'skins' | 'hats' | 'trails' | 'upgrades' = 'skins';
  private lbTab: BoardKind = 'global';
  private lastSummary: RunSummary | null = null;
  private coinsDoubledThisSummary = false;
  private chestOpenedThisSummary = false;
  private chestShaking = false;
  private chestRewardText = '';
  private wheelSpinning = false;
  private wheelAngle = 0;
  private wheelResultText = '';
  private toastTimer = 0;
  private mutedState = false;
  private displayScore = 0;
  private scorePunch = 0;
  private summaryTallyRaf = 0;
  private previewRaf = 0;

  private hudWrap!: HTMLElement;
  private scoreEl!: HTMLElement;
  private coinsEl!: HTMLElement;
  private rivalTextEl!: HTMLElement;
  private rivalFillEl!: HTMLElement;
  private rivalRankEl!: HTMLElement;
  private feverLabelEl!: HTMLElement;
  private feverFillEl!: HTMLElement;
  private mutatorEl!: HTMLElement;
  private miniBoardEl!: HTMLElement;
  private killFeedEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private overlayWrap!: HTMLElement;
  private muteBtn!: HTMLButtonElement;
  private pauseBtn!: HTMLButtonElement;
  private boostBtn!: HTMLButtonElement;
  private dashBtn!: HTMLButtonElement;
  private dashSubEl!: HTMLElement;

  constructor(root: HTMLElement, leaderboard: OnlineLeaderboard, handlers: UiHandlers) {
    this.root = root;
    this.leaderboard = leaderboard;
    this.handlers = handlers;
    this.injectStyles();
    this.buildShell();
  }

  private injectStyles(): void {
    const style = document.createElement('style');
    style.textContent = `
      :root {
        --cc-ink: #162923;
        --cc-font-disp: 'Lilita One', 'Fredoka', Impact, sans-serif;
        --cc-font-ui: 'Fredoka', 'Trebuchet MS', system-ui, sans-serif;
      }
      .cc-disp {
        font-family: var(--cc-font-disp);
        letter-spacing: 0.03em;
        -webkit-text-stroke: 1.5px var(--cc-ink);
        paint-order: stroke fill;
        text-shadow: 0 3px 0 var(--cc-ink);
      }

      /* === SUPERCELL 3D GLOSSY BUTTON SYSTEM === */
      .cc-3d {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        border: 3.5px solid var(--cc-ink);
        border-radius: 18px;
        font-family: var(--cc-font-disp);
        letter-spacing: 0.04em;
        text-transform: uppercase;
        cursor: pointer;
        overflow: hidden;
        transition: transform 0.08s cubic-bezier(.2,.9,.3,1), box-shadow 0.08s ease;
        user-select: none;
      }
      .cc-3d::before {
        content: '';
        position: absolute;
        left: 6px;
        right: 6px;
        top: 4px;
        height: 38%;
        border-radius: 12px 12px 50% 50%;
        background: linear-gradient(180deg, rgba(255,255,255,0.6), rgba(255,255,255,0.05));
        pointer-events: none;
      }
      .cc-3d:hover:not(:disabled) { transform: translateY(-2px) scale(1.02); }
      .cc-3d:active:not(:disabled) { transform: translateY(4px) scale(0.97); }
      .cc-3d:disabled { opacity: 0.48; filter: grayscale(0.4); cursor: default; }

      .cc-3d-gold {
        background: linear-gradient(180deg, #ffe95c 0%, #ffb703 55%, #f48c06 100%);
        color: #ffffff;
        box-shadow: 0 7px 0 #b85c00, 0 10px 0 var(--cc-ink), inset 0 -4px 0 rgba(168,78,0,0.45);
      }
      .cc-3d-gold:active:not(:disabled) { box-shadow: 0 2px 0 #b85c00, 0 5px 0 var(--cc-ink); }
      .cc-3d-green {
        background: linear-gradient(180deg, #57f7a3 0%, #1dd974 58%, #0fb35a 100%);
        color: #ffffff;
        box-shadow: 0 6px 0 #09753a, 0 9px 0 var(--cc-ink), inset 0 -3px 0 rgba(9,117,58,0.45);
      }
      .cc-3d-green:active:not(:disabled) { box-shadow: 0 2px 0 #09753a, 0 4px 0 var(--cc-ink); }
      .cc-3d-blue {
        background: linear-gradient(180deg, #6be1ff 0%, #24b0ff 58%, #0e82e8 100%);
        color: #ffffff;
        box-shadow: 0 6px 0 #0b519c, 0 9px 0 var(--cc-ink), inset 0 -3px 0 rgba(11,81,156,0.4);
      }
      .cc-3d-blue:active:not(:disabled) { box-shadow: 0 2px 0 #0b519c, 0 4px 0 var(--cc-ink); }
      .cc-3d-purple {
        background: linear-gradient(180deg, #c680ff 0%, #9240ff 58%, #6c22db 100%);
        color: #ffffff;
        box-shadow: 0 6px 0 #441294, 0 9px 0 var(--cc-ink), inset 0 -3px 0 rgba(68,18,148,0.4);
      }
      .cc-3d-purple:active:not(:disabled) { box-shadow: 0 2px 0 #441294, 0 4px 0 var(--cc-ink); }
      .cc-3d-pink {
        background: linear-gradient(180deg, #ff85b3 0%, #ff3f86 58%, #db1f67 100%);
        color: #ffffff;
        box-shadow: 0 6px 0 #8f0f42, 0 9px 0 var(--cc-ink), inset 0 -3px 0 rgba(143,15,66,0.4);
      }
      .cc-3d-pink:active:not(:disabled) { box-shadow: 0 2px 0 #8f0f42, 0 4px 0 var(--cc-ink); }
      .cc-3d-cream {
        background: linear-gradient(180deg, #ffffff 0%, #e8f8ef 100%);
        color: var(--cc-ink);
        box-shadow: 0 5px 0 #9ccbb2, 0 8px 0 var(--cc-ink);
      }
      .cc-sheen::after {
        content: '';
        position: absolute;
        top: -20%;
        left: -60%;
        width: 42%;
        height: 150%;
        background: linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent);
        transform: skewX(-24deg);
        animation: ccSheen 3.2s infinite ease-in-out;
        pointer-events: none;
      }
      @keyframes ccSheen {
        0%, 62% { left: -60%; }
        100% { left: 135%; }
      }

      /* === LIVE GAMEPLAY HUD === */
      .cc-hud {
        position: fixed;
        inset: 0;
        pointer-events: none;
        padding: 14px 16px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .cc-hud-top {
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: start;
        gap: 12px;
      }
      .cc-hud-left { display: flex; align-items: center; gap: 8px; }
      .cc-hud-center { display: flex; flex-direction: column; align-items: center; gap: 6px; }
      .cc-hud-right { justify-self: end; display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }

      .cc-score-chip {
        pointer-events: auto;
        display: inline-flex;
        align-items: center;
        gap: 9px;
        background: linear-gradient(180deg, #ffffff, #e6faf0);
        border: 3.5px solid var(--cc-ink);
        border-radius: 18px;
        padding: 6px 14px;
        box-shadow: 0 5px 0 var(--cc-ink);
        transform: skewX(-6deg);
      }
      .cc-score-chip > * { transform: skewX(6deg); }
      .cc-score-num {
        font-family: var(--cc-font-disp);
        font-size: 24px;
        line-height: 1;
        color: #16b864;
        font-variant-numeric: tabular-nums;
        display: inline-block;
        transform-origin: left center;
      }
      .cc-coin-chip {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        background: linear-gradient(180deg, #fff9d6, #ffe98a);
        border: 3px solid var(--cc-ink);
        border-radius: 14px;
        padding: 3px 9px;
        box-shadow: 0 3px 0 var(--cc-ink);
        font-weight: 700;
        font-size: 13px;
        color: #6b3d00;
      }
      .cc-icon-btn {
        pointer-events: auto;
        width: 42px;
        height: 42px;
        border-radius: 14px;
        border: 3px solid var(--cc-ink);
        background: linear-gradient(180deg, #ffffff, #def5e9);
        box-shadow: 0 4px 0 var(--cc-ink);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }
      .cc-icon-btn:active { transform: translateY(3px); box-shadow: 0 1px 0 var(--cc-ink); }
      .cc-hud-btns { display: inline-flex; align-items: center; gap: 6px; }

      .cc-rival-ribbon {
        min-width: 260px;
        max-width: 350px;
        background: linear-gradient(180deg, #1b3830, #122620);
        border: 3.5px solid var(--cc-ink);
        border-radius: 18px;
        padding: 6px 13px 8px;
        box-shadow: 0 5px 0 rgba(22,41,35,0.65);
        color: #ffffff;
      }
      .cc-rival-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        font-size: 12px;
        font-weight: 700;
        margin-bottom: 4px;
      }
      .cc-rival-rank {
        background: #ffd83d;
        color: var(--cc-ink);
        padding: 1px 7px;
        border-radius: 99px;
        font-family: var(--cc-font-disp);
        font-size: 12px;
      }
      .cc-candy-track {
        height: 10px;
        background: #0d1c17;
        border-radius: 99px;
        border: 2px solid #2e594d;
        overflow: hidden;
      }
      .cc-candy-fill {
        height: 100%;
        border-radius: 99px;
        background: repeating-linear-gradient(-45deg, #2ee686 0 10px, #ffd83d 10px 20px);
        transition: width 0.14s ease;
      }

      /* Fever Meter strip right under Rival bar */
      .cc-fever-bar {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 5px;
      }
      .cc-fever-lbl {
        font-family: var(--cc-font-disp);
        font-size: 11px;
        letter-spacing: 0.06em;
        color: #ff94c2;
        white-space: nowrap;
      }
      .cc-fever-track {
        flex: 1;
        height: 8px;
        background: #0d1c17;
        border-radius: 99px;
        border: 1.5px solid #4e2d5e;
        overflow: hidden;
      }
      .cc-fever-fill {
        height: 100%;
        border-radius: 99px;
        background: linear-gradient(90deg, #ff5c93, #ffd83d, #38f2ff);
        transition: width 0.12s ease;
      }
      .cc-fever-hot .cc-fever-lbl { color: #ffd83d; animation: ccPulseDot 0.55s infinite; }

      .cc-standings {
        background: rgba(18, 38, 32, 0.84);
        border: 3px solid var(--cc-ink);
        border-radius: 16px;
        padding: 8px 11px;
        min-width: 174px;
        color: #e9fff5;
        font-size: 12px;
        font-weight: 700;
        box-shadow: 0 5px 0 rgba(22,41,35,0.55);
      }
      .cc-standings-title {
        font-family: var(--cc-font-disp);
        font-size: 11px;
        letter-spacing: 0.08em;
        color: #ffe156;
        margin-bottom: 4px;
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .cc-st-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 2px 4px; border-radius: 6px; }
      .cc-st-row.me { background: rgba(255, 225, 86, 0.22); color: #ffe96b; }
      .cc-st-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; margin-right: 5px; border: 1.5px solid #fff; }

      .cc-killfeed {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 4px;
        max-width: 240px;
      }
      .cc-kf-item {
        background: rgba(18, 38, 32, 0.84);
        border: 2px solid var(--cc-ink);
        border-radius: 10px;
        padding: 3px 9px;
        font-size: 11px;
        font-weight: 700;
        color: #ffffff;
        box-shadow: 0 3px 0 rgba(22,41,35,0.45);
      }

      .cc-mutator-banner {
        align-self: center;
        margin-top: 6px;
        padding: 6px 18px;
        border-radius: 16px;
        border: 3.5px solid var(--cc-ink);
        box-shadow: 0 5px 0 var(--cc-ink);
        font-family: var(--cc-font-disp);
        font-size: 15px;
        color: #fff;
        -webkit-text-stroke: 1.4px var(--cc-ink);
        paint-order: stroke fill;
        transform: skewX(-8deg);
        display: none;
      }
      .cc-toast {
        position: fixed;
        top: 106px;
        left: 50%;
        transform: translateX(-50%) scale(0.86) rotate(-1deg);
        background: linear-gradient(180deg, #ffe95c, #ffb703);
        color: var(--cc-ink);
        border: 3.5px solid var(--cc-ink);
        border-radius: 16px;
        padding: 8px 20px;
        font-family: var(--cc-font-disp);
        font-size: 16px;
        box-shadow: 0 6px 0 var(--cc-ink);
        opacity: 0;
        transition: all 0.2s cubic-bezier(.2,1.2,.4,1);
        pointer-events: none;
        z-index: 50;
      }
      .cc-toast.show { opacity: 1; transform: translateX(-50%) scale(1) rotate(-1deg); }

      /* Bottom-left action cluster: BOOST + CHOMP DASH! */
      .cc-action-cluster {
        pointer-events: none;
        position: fixed;
        left: 18px;
        bottom: 18px;
        display: none;
        align-items: flex-end;
        gap: 12px;
        z-index: 15;
      }
      .cc-boost-btn {
        pointer-events: auto;
        width: 80px;
        height: 80px;
        border-radius: 50%;
        border: 4px solid var(--cc-ink);
        background: radial-gradient(circle at 32% 26%, #fff38a, #ffb703 55%, #f47c00 100%);
        box-shadow: 0 6px 0 #a34d00, 0 9px 0 var(--cc-ink);
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-direction: column;
        gap: 1px;
        font-family: var(--cc-font-disp);
        font-size: 12px;
        color: var(--cc-ink);
        touch-action: none;
      }
      .cc-boost-btn:active { transform: translateY(4px); box-shadow: 0 2px 0 #a34d00, 0 4px 0 var(--cc-ink); }

      .cc-dash-btn {
        pointer-events: auto;
        width: 68px;
        height: 68px;
        border-radius: 50%;
        border: 4px solid var(--cc-ink);
        background: radial-gradient(circle at 32% 26%, #a8f9ff, #24c8ff 58%, #0e82e8 100%);
        box-shadow: 0 5px 0 #0b4f94, 0 8px 0 var(--cc-ink);
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-direction: column;
        gap: 1px;
        font-family: var(--cc-font-disp);
        font-size: 11px;
        color: var(--cc-ink);
        touch-action: none;
      }
      .cc-dash-btn.cooling {
        background: linear-gradient(180deg, #88a39c, #59736c);
        box-shadow: 0 4px 0 #2e423d, 0 7px 0 var(--cc-ink);
        color: #ffffff;
      }
      .cc-dash-btn:active:not(.cooling) { transform: translateY(4px); box-shadow: 0 2px 0 #0b4f94, 0 4px 0 var(--cc-ink); }
      .cc-dash-sub { font-size: 10px; font-family: var(--cc-font-ui); font-weight: 700; opacity: 0.9; }

      /* === OPEN PERIMETER LOBBY === */
      .cc-lobby {
        position: fixed;
        inset: 0;
        pointer-events: none;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 14px 18px 18px;
        background: radial-gradient(circle at 50% 45%, rgba(255,255,255,0) 30%, rgba(16, 48, 38, 0.34) 100%);
        z-index: 20;
      }
      .cc-lobby-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 10px;
      }
      .cc-profile-pill {
        pointer-events: auto;
        display: flex;
        align-items: center;
        gap: 9px;
        background: linear-gradient(180deg, #ffffff, #e8faf0);
        border: 3.5px solid var(--cc-ink);
        border-radius: 20px;
        padding: 6px 12px 6px 8px;
        box-shadow: 0 5px 0 var(--cc-ink);
      }
      .cc-tier-badge {
        width: 38px;
        height: 38px;
        border-radius: 12px;
        border: 3px solid var(--cc-ink);
        background: #162923;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-direction: column;
        flex-shrink: 0;
        color: #ffd83d;
        font-family: var(--cc-font-disp);
        font-size: 13px;
        line-height: 1;
      }
      .cc-name-edit {
        border: none;
        background: transparent;
        font-family: var(--cc-font-disp);
        font-size: 16px;
        color: var(--cc-ink);
        width: 126px;
        outline: none;
      }
      .cc-name-edit:focus { border-bottom: 2px dashed #18b864; }
      .cc-tier-sub { font-size: 11px; font-weight: 700; color: #3a6b5b; text-transform: uppercase; letter-spacing: 0.04em; }
      .cc-xp-mini { width: 115px; height: 6px; background: #cbe8d7; border-radius: 99px; border: 1.5px solid var(--cc-ink); overflow: hidden; margin-top: 3px; }
      .cc-xp-mini > div { height: 100%; background: linear-gradient(90deg, #2ee686, #ffb703); }

      .cc-currency-row { pointer-events: auto; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
      .cc-res-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: linear-gradient(180deg, #1b3830, #122620);
        color: #ffffff;
        border: 3.5px solid var(--cc-ink);
        border-radius: 16px;
        padding: 5px 12px;
        box-shadow: 0 5px 0 var(--cc-ink);
        font-family: var(--cc-font-disp);
        font-size: 17px;
      }
      .cc-top-pill-btn {
        position: relative;
        pointer-events: auto;
        padding: 6px 11px;
        font-size: 12px;
        border-radius: 14px;
        overflow: visible;
      }

      .cc-contracts {
        pointer-events: auto;
        margin-top: 8px;
        background: rgba(18, 38, 32, 0.88);
        border: 3px solid var(--cc-ink);
        border-radius: 18px;
        padding: 7px 11px;
        max-width: 264px;
        box-shadow: 0 5px 0 rgba(22,41,35,0.55);
        color: #e9fff5;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .cc-contract-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        font-family: var(--cc-font-disp);
        font-size: 11px;
        letter-spacing: 0.06em;
        color: #b7f2d8;
      }
      .cc-mult-pill {
        background: #ffd83d;
        color: var(--cc-ink);
        border: 2px solid var(--cc-ink);
        border-radius: 99px;
        padding: 1px 8px;
        font-family: var(--cc-font-disp);
        font-size: 11px;
      }
      .cc-contract-row { display: flex; flex-direction: column; gap: 2px; font-size: 11px; font-weight: 700; }
      .cc-contract-top { display: flex; justify-content: space-between; gap: 8px; }
      .cc-contract-bar { height: 5px; background: #0d1c17; border-radius: 99px; border: 1.5px solid #2e594d; overflow: hidden; }
      .cc-contract-bar > div { height: 100%; background: linear-gradient(90deg, #2ee686, #ffd83d); border-radius: 99px; }

      .cc-badge-dot {
        position: absolute;
        top: -6px;
        right: -6px;
        min-width: 19px;
        height: 19px;
        padding: 0 4px;
        box-sizing: border-box;
        border-radius: 99px;
        background: #ff3b6b;
        color: #fff;
        border: 2.5px solid var(--cc-ink);
        font-family: var(--cc-font-disp);
        font-size: 11px;
        display: flex;
        align-items: center;
        justify-content: center;
        animation: ccPulseDot 1.1s infinite ease-in-out;
        z-index: 3;
      }
      @keyframes ccPulseDot {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.18); }
      }

      .cc-hero {
        align-self: center;
        text-align: center;
        pointer-events: none;
        margin-top: -12px;
      }
      .cc-hero-crown {
        display: inline-block;
        transform: rotate(-10deg) translateY(8px);
        filter: drop-shadow(0 5px 0 rgba(22,41,35,0.45));
        animation: ccFloat 2.4s ease-in-out infinite;
      }
      @keyframes ccFloat {
        0%, 100% { transform: rotate(-10deg) translateY(8px); }
        50% { transform: rotate(-6deg) translateY(2px); }
      }
      .cc-logo {
        margin: 0;
        font-family: var(--cc-font-disp);
        font-size: clamp(44px, 7.6vw, 74px);
        line-height: 0.92;
        color: #ffea54;
        -webkit-text-stroke: 4px var(--cc-ink);
        paint-order: stroke fill;
        text-shadow: 0 7px 0 var(--cc-ink), 0 14px 24px rgba(15, 45, 34, 0.35);
        transform: rotate(-2.5deg);
      }
      .cc-logo span { color: #3df593; }
      .cc-ribbon {
        display: inline-block;
        margin-top: 8px;
        background: linear-gradient(180deg, #ff5e96, #e0246b);
        color: #ffffff;
        border: 3px solid var(--cc-ink);
        border-radius: 12px;
        padding: 4px 15px;
        box-shadow: 0 4px 0 var(--cc-ink);
        font-family: var(--cc-font-disp);
        font-size: 13px;
        letter-spacing: 0.08em;
        transform: rotate(-1.5deg);
      }

      .cc-lobby-bottom {
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        gap: 14px;
        flex-wrap: wrap;
      }
      .cc-dock-left {
        pointer-events: auto;
        display: flex;
        align-items: flex-end;
        gap: 10px;
      }
      .cc-dock-btn {
        padding: 10px 14px;
        font-size: 14px;
        flex-direction: column;
        gap: 4px;
        min-width: 88px;
        overflow: visible;
      }
      .cc-dock-right {
        pointer-events: auto;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 9px;
      }
      .cc-mode-pills {
        display: inline-flex;
        gap: 6px;
        background: rgba(22, 41, 35, 0.86);
        padding: 5px;
        border-radius: 16px;
        border: 3px solid var(--cc-ink);
        box-shadow: 0 4px 0 rgba(22,41,35,0.5);
      }
      .cc-mode-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        border: 2px solid transparent;
        border-radius: 11px;
        padding: 6px 11px;
        font-family: var(--cc-font-disp);
        font-size: 12.5px;
        letter-spacing: 0.04em;
        color: #b7e5d2;
        background: transparent;
        cursor: pointer;
      }
      .cc-mode-pill.active {
        background: linear-gradient(180deg, #57f7a3, #17c468);
        color: var(--cc-ink);
        border-color: var(--cc-ink);
      }
      .cc-play-hero {
        padding: 15px 42px;
        font-size: 27px;
        border-radius: 22px;
        min-width: 228px;
      }

      /* === LAYERED ARCADE MODALS === */
      .cc-modal-bg {
        position: fixed;
        inset: 0;
        pointer-events: auto;
        background: rgba(14, 34, 28, 0.65);
        backdrop-filter: blur(4px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 36px 14px 16px;
        box-sizing: border-box;
        z-index: 30;
      }
      .cc-tray {
        position: relative;
        width: min(490px, 95vw);
        max-height: calc(100vh - 82px);
        margin-top: 14px;
        box-sizing: border-box;
        background: linear-gradient(180deg, #275e4d 0%, #183d32 100%);
        border: 4px solid var(--cc-ink);
        border-radius: 28px;
        box-shadow: 0 10px 0 var(--cc-ink), 0 22px 45px rgba(0,0,0,0.45);
        padding: 34px 16px 16px;
        display: flex;
        flex-direction: column;
      }
      .cc-tray-ribbon {
        position: absolute;
        top: -22px;
        left: 50%;
        transform: translateX(-50%) rotate(-1.5deg);
        background: linear-gradient(180deg, #ffe95c, #ff9f1c);
        border: 3.5px solid var(--cc-ink);
        border-radius: 16px;
        padding: 5px 22px;
        box-shadow: 0 5px 0 var(--cc-ink);
        font-family: var(--cc-font-disp);
        font-size: 21px;
        color: #ffffff;
        -webkit-text-stroke: 1.8px var(--cc-ink);
        paint-order: stroke fill;
        white-space: nowrap;
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }
      .cc-tray-close {
        position: absolute;
        top: -14px;
        right: -10px;
        width: 40px;
        height: 40px;
        border-radius: 14px;
        border: 3.5px solid var(--cc-ink);
        background: linear-gradient(180deg, #ff6b98, #e0245e);
        box-shadow: 0 4px 0 var(--cc-ink);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }
      .cc-tray-inner {
        background: linear-gradient(180deg, #f3fff8, #ddf5e8);
        border: 3px solid var(--cc-ink);
        border-radius: 20px;
        padding: 14px;
        min-height: 0;
        flex: 1 1 auto;
        overflow-y: auto;
        overflow-x: hidden;
        color: var(--cc-ink);
      }

      .cc-stat-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 8px 0 10px; }
      .cc-stat-tile {
        background: #ffffff;
        border: 3px solid var(--cc-ink);
        border-radius: 16px;
        padding: 8px 6px;
        box-shadow: 0 4px 0 #b8dec9;
        text-align: center;
      }
      .cc-stat-tile b { display: block; font-family: var(--cc-font-disp); font-size: 23px; color: #162923; }
      .cc-stat-tile span { font-size: 10.5px; font-weight: 700; color: #477867; text-transform: uppercase; }

      .cc-chest-panel {
        background: linear-gradient(135deg, #f3e6ff, #e4ccff);
        border: 3px solid #591fa8;
        border-radius: 18px;
        padding: 10px 12px;
        margin: 8px 0 10px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      }
      .cc-shake { animation: ccShake 0.14s infinite; }
      @keyframes ccShake {
        0% { transform: rotate(-10deg) scale(1.06); }
        50% { transform: rotate(10deg) scale(1.18); }
        100% { transform: rotate(-10deg) scale(1.06); }
      }

      .cc-preview-box {
        width: 100%;
        height: 104px;
        border-radius: 16px;
        border: 3px solid var(--cc-ink);
        overflow: hidden;
        margin-bottom: 10px;
        box-shadow: inset 0 0 0 2px rgba(255,255,255,0.5);
        position: relative;
      }
      .cc-preview-box canvas { width: 100%; height: 100%; display: block; }
      .cc-preview-cap {
        position: absolute;
        bottom: 6px;
        right: 8px;
        background: rgba(22, 41, 35, 0.82);
        color: #ffe96b;
        font-family: var(--cc-font-disp);
        font-size: 11px;
        padding: 2px 8px;
        border-radius: 99px;
      }

      .cc-shop-tabs {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 5px;
        background: #162923;
        padding: 4px;
        border-radius: 14px;
        margin-bottom: 10px;
      }
      .cc-shop-tab {
        border: none;
        border-radius: 10px;
        padding: 6px 4px;
        font-family: var(--cc-font-disp);
        font-size: 12px;
        letter-spacing: 0.03em;
        color: #a8dec7;
        background: transparent;
        cursor: pointer;
      }
      .cc-shop-tab.active { background: linear-gradient(180deg, #ffe95c, #ffb703); color: var(--cc-ink); }

      .cc-shop-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
      .cc-shop-item {
        background: #ffffff;
        border: 3px solid var(--cc-ink);
        border-radius: 16px;
        padding: 9px;
        box-shadow: 0 4px 0 #c3e6d3;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 7px;
      }
      .cc-swatch {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        border: 3px solid var(--cc-ink);
        flex-shrink: 0;
        box-shadow: inset -3px -3px 0 rgba(0,0,0,0.18), inset 3px 3px 0 rgba(255,255,255,0.45);
      }

      /* Trophy Road Pass rows */
      .cc-pass-list { display: flex; flex-direction: column; gap: 7px; margin-top: 8px; }
      .cc-pass-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        background: #ffffff;
        border: 3px solid var(--cc-ink);
        border-radius: 15px;
        padding: 8px 11px;
        box-shadow: 0 3px 0 #c3e6d3;
      }
      .cc-pass-row.ready { background: linear-gradient(90deg, #fff8c4, #ffe66b); border-color: #b85c00; }
      .cc-pass-row.claimed { opacity: 0.62; background: #e3f7eb; }
      .cc-lv-badge {
        min-width: 44px;
        height: 32px;
        border-radius: 10px;
        background: #162923;
        color: #ffd83d;
        font-family: var(--cc-font-disp);
        font-size: 14px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      /* Lucky Spin Wheel */
      .cc-wheel-stage {
        position: relative;
        width: 236px;
        height: 236px;
        margin: 10px auto 14px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .cc-wheel-pointer {
        position: absolute;
        top: -10px;
        left: 50%;
        transform: translateX(-50%);
        width: 0;
        height: 0;
        border-left: 14px solid transparent;
        border-right: 14px solid transparent;
        border-top: 24px solid #ff3b6b;
        filter: drop-shadow(0 3px 0 var(--cc-ink));
        z-index: 5;
      }
      .cc-wheel-rotor {
        width: 228px;
        height: 228px;
        border-radius: 50%;
        border: 5px solid var(--cc-ink);
        box-shadow: 0 7px 0 var(--cc-ink);
        transition: transform 3.4s cubic-bezier(0.12, 0.85, 0.16, 1);
      }

      .cc-daily-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 10px 0 14px; }
      .cc-day-card {
        background: #ffffff;
        border: 3px solid var(--cc-ink);
        border-radius: 14px;
        padding: 8px 4px;
        text-align: center;
        box-shadow: 0 3px 0 #c3e6d3;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 3px;
      }
      .cc-day-card.day7 { grid-column: span 2; background: linear-gradient(135deg, #fff6b8, #ffe066); }
      .cc-day-card.claimed { opacity: 0.62; background: #dff5e8; }
      .cc-day-card.today {
        border-color: #d96b00;
        background: linear-gradient(180deg, #fff7c2, #ffde59);
        box-shadow: 0 4px 0 #b85c00;
        transform: scale(1.03);
      }
      .cc-day-lbl { font-size: 10px; font-weight: 700; color: #3d6b5b; text-transform: uppercase; }
      .cc-day-amt { font-family: var(--cc-font-disp); font-size: 16px; color: var(--cc-ink); }
      .cc-day-tag { font-size: 10px; font-weight: 700; color: #16a34a; }

      .cc-lb-rows { max-height: 290px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; margin-top: 10px; }
      .cc-lb-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: #ffffff;
        border: 2.5px solid var(--cc-ink);
        border-radius: 14px;
        padding: 8px 12px;
        font-weight: 700;
        font-size: 14px;
        box-shadow: 0 3px 0 #c6e6d5;
      }
      .cc-lb-row.me { background: linear-gradient(90deg, #fff6b3, #ffe566); border-color: #9e5a00; }
      .cc-rank-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 30px;
        height: 26px;
        padding: 0 6px;
        border-radius: 9px;
        background: #162923;
        color: #fff;
        font-family: var(--cc-font-disp);
        font-size: 13px;
        margin-right: 8px;
      }
      .cc-lb-row.top1 .cc-rank-pill { background: #ffb703; color: #162923; }
      .cc-lb-row.top2 .cc-rank-pill { background: #a8c2d6; color: #162923; }
      .cc-lb-row.top3 .cc-rank-pill { background: #e08b4f; color: #162923; }
      .cc-live-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-size: 11px;
        font-weight: 700;
        color: #168a4c;
        background: #d8f8e5;
        border: 2px solid var(--cc-ink);
        border-radius: 99px;
        padding: 2px 9px;
      }
      .cc-live-dot { width: 7px; height: 7px; border-radius: 50%; background: #19c364; }

      @media (max-width: 680px) {
        .cc-hud { padding: max(10px, env(safe-area-inset-top)) 10px max(12px, env(safe-area-inset-bottom)); }
        .cc-standings, .cc-killfeed { display: none; }
        .cc-hud-top { grid-template-columns: 1fr auto; gap: 7px; }
        .cc-hud-left { justify-content: space-between; width: 100%; grid-column: 1 / -1; }
        .cc-hud-center { grid-column: 1 / -1; width: 100%; }
        .cc-rival-ribbon { min-width: 0; max-width: none; width: 100%; box-sizing: border-box; padding: 5px 11px 7px; }
        .cc-score-chip { padding: 4px 10px; gap: 7px; }
        .cc-score-num { font-size: 20px; }
        .cc-coin-chip { padding: 3px 8px; font-size: 12px; }
        .cc-icon-btn { width: 38px; height: 38px; border-radius: 12px; }
        .cc-action-cluster { left: 12px; bottom: max(14px, env(safe-area-inset-bottom)); gap: 9px; }
        .cc-boost-btn { width: 70px; height: 70px; font-size: 11px; }
        .cc-dash-btn { width: 60px; height: 60px; font-size: 10px; }

        .cc-lobby { padding: max(10px, env(safe-area-inset-top)) 12px max(14px, env(safe-area-inset-bottom)); gap: 6px; }
        .cc-profile-pill { padding: 4px 8px 4px 6px; gap: 6px; }
        .cc-tier-badge { width: 32px; height: 32px; font-size: 11px; }
        .cc-name-edit { width: 92px; font-size: 14px; }
        .cc-tier-sub { font-size: 9.5px; }
        .cc-xp-mini { width: 88px; }
        .cc-res-pill { padding: 4px 9px; font-size: 14px; gap: 4px; }
        .cc-top-pill-btn { padding: 5px 8px; font-size: 11px; }
        .cc-contracts { max-width: 100%; padding: 6px 10px; gap: 3px; margin-top: 6px; }
        .cc-contract-row { font-size: 10.5px; }
        .cc-hero { margin-top: 0; }
        .cc-hero-crown svg { width: 42px; height: 32px; }
        .cc-logo { font-size: clamp(34px, 9.6vw, 50px); -webkit-text-stroke: 3px var(--cc-ink); }
        .cc-ribbon { font-size: 10.5px; padding: 3px 11px; margin-top: 5px; }
        .cc-lobby-bottom { flex-direction: column-reverse; align-items: stretch; gap: 9px; }
        .cc-dock-left { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
        .cc-dock-btn { min-width: 0; padding: 8px 4px; font-size: 11px; border-radius: 14px; }
        .cc-dock-right { align-items: stretch; gap: 8px; }
        .cc-mode-pills { width: 100%; box-sizing: border-box; }
        .cc-mode-pill { flex: 1; justify-content: center; font-size: 12px; padding: 6px 8px; }
        .cc-play-hero { width: 100%; padding: 13px 20px; font-size: 24px; min-width: 0; }
        .cc-daily-grid { grid-template-columns: repeat(3, 1fr); }
        .cc-day-card.day7 { grid-column: span 3; }
        .cc-toast { top: 146px; font-size: 14px; padding: 7px 14px; max-width: 90vw; text-align: center; }
      }
    `;
    document.head.appendChild(style);
  }

  private buildShell(): void {
    this.hudWrap = document.createElement('div');
    this.hudWrap.className = 'cc-hud';
    this.hudWrap.style.display = 'none';
    this.hudWrap.innerHTML = `
      <div class="cc-hud-top">
        <div class="cc-hud-left">
          <div class="cc-score-chip">
            <span id="cc-score" class="cc-score-num">0</span>
            <span id="cc-coins" class="cc-coin-chip">${SVG.coin}<span>0</span></span>
          </div>
          <div class="cc-hud-btns">
            <button id="cc-pause" class="cc-icon-btn" title="Pause (Esc / P)" aria-label="Pause">${SVG.pause}</button>
            <button id="cc-mute" class="cc-icon-btn" title="Toggle Sound" aria-label="Toggle Sound">${SVG.soundOn}</button>
          </div>
        </div>

        <div class="cc-hud-center">
          <div class="cc-rival-ribbon">
            <div class="cc-rival-head">
              <span id="cc-rival-text">Climbing Leaderboard...</span>
              <span id="cc-rival-rank" class="cc-rival-rank">#25</span>
            </div>
            <div class="cc-candy-track"><div id="cc-rival-fill" class="cc-candy-fill" style="width:0%"></div></div>
            <div id="cc-fever-row" class="cc-fever-bar">
              <span id="cc-fever-lbl" class="cc-fever-lbl">FEVER 0%</span>
              <div class="cc-fever-track"><div id="cc-fever-fill" class="cc-fever-fill" style="width:0%"></div></div>
            </div>
          </div>
        </div>

        <div class="cc-hud-right">
          <div class="cc-standings">
            <div class="cc-standings-title">${SVG.crown} ARENA LEADERS</div>
            <div id="cc-mini-lb"></div>
          </div>
          <div id="cc-killfeed" class="cc-killfeed"></div>
        </div>
      </div>

      <div id="cc-mutator" class="cc-mutator-banner"></div>
      <div style="height:1px"></div>
    `;

    this.toastEl = document.createElement('div');
    this.toastEl.className = 'cc-toast';

    const cluster = document.createElement('div');
    cluster.className = 'cc-action-cluster';
    cluster.id = 'cc-action-cluster';

    this.boostBtn = document.createElement('button');
    this.boostBtn.className = 'cc-boost-btn';
    this.boostBtn.innerHTML = `${SVG.bolt}<span>BOOST</span>`;

    this.dashBtn = document.createElement('button');
    this.dashBtn.className = 'cc-dash-btn';
    this.dashBtn.innerHTML = `${SVG.dash}<span>DASH</span><span id="cc-dash-sub" class="cc-dash-sub">E / R-CLK</span>`;
    cluster.append(this.boostBtn, this.dashBtn);

    this.overlayWrap = document.createElement('div');
    this.root.append(this.hudWrap, this.toastEl, cluster, this.overlayWrap);

    this.scoreEl = this.hudWrap.querySelector('#cc-score')!;
    this.coinsEl = this.hudWrap.querySelector('#cc-coins span')!;
    this.rivalTextEl = this.hudWrap.querySelector('#cc-rival-text')!;
    this.rivalFillEl = this.hudWrap.querySelector('#cc-rival-fill')!;
    this.rivalRankEl = this.hudWrap.querySelector('#cc-rival-rank')!;
    this.feverLabelEl = this.hudWrap.querySelector('#cc-fever-lbl')!;
    this.feverFillEl = this.hudWrap.querySelector('#cc-fever-fill')!;
    this.mutatorEl = this.hudWrap.querySelector('#cc-mutator')!;
    this.miniBoardEl = this.hudWrap.querySelector('#cc-mini-lb')!;
    this.killFeedEl = this.hudWrap.querySelector('#cc-killfeed')!;
    this.muteBtn = this.hudWrap.querySelector('#cc-mute')!;
    this.pauseBtn = this.hudWrap.querySelector('#cc-pause')!;
    this.dashSubEl = this.dashBtn.querySelector('#cc-dash-sub')!;

    this.pauseBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.pauseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.handlers.onTogglePause();
    });
    this.muteBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.muteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.mutedState = this.handlers.onToggleMute();
      this.muteBtn.innerHTML = this.mutedState ? SVG.soundOff : SVG.soundOn;
    });
    this.dashBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      audioJuice.unlock();
      this.handlers.onTriggerDash();
    });
  }

  public getBoostButton(): HTMLButtonElement {
    return this.boostBtn;
  }

  public getSelectedBoard(): BoardKind {
    return this.selectedBoard;
  }

  public showToast(text: string): void {
    this.toastTimer = 2.2;
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
  }

  public tickToast(dt: number): void {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastEl.classList.remove('show');
    }
    if (this.scorePunch > 0.005) {
      this.scorePunch *= Math.pow(0.0005, dt);
      this.scoreEl.style.transform = `scale(${(1 + this.scorePunch * 0.32).toFixed(3)})`;
    } else if (this.scorePunch !== 0) {
      this.scorePunch = 0;
      this.scoreEl.style.transform = 'scale(1)';
    }
  }

  public syncLiveHud(engine: ChompEngine, save: ChompSave): void {
    const playing = engine.mode === 'playing';
    this.hudWrap.style.display = playing ? 'flex' : 'none';
    const cluster = this.root.querySelector<HTMLElement>('#cc-action-cluster');
    if (cluster) cluster.style.display = playing ? 'flex' : 'none';
    if (!playing || !engine.player) {
      this.displayScore = 0;
      return;
    }

    if (engine.player.score < this.displayScore) {
      this.displayScore = engine.player.score;
    } else if (engine.player.score > this.displayScore) {
      const delta = engine.player.score - this.displayScore;
      this.displayScore = Math.min(engine.player.score, this.displayScore + Math.max(1, Math.ceil(delta * 0.38)));
      if (delta >= 22) this.scorePunch = Math.min(1, this.scorePunch + 0.65);
    }
    this.scoreEl.textContent = String(Math.floor(this.displayScore));
    this.coinsEl.textContent = String(save.coins);

    const next = this.leaderboard.getNextRival(engine.board, engine.player.score);
    this.rivalRankEl.textContent = `#${next.currentRank}`;
    if (next.rival) {
      this.rivalTextEl.textContent = `${next.pointsNeeded} pts to pass ${next.rival.name}`;
      this.rivalFillEl.style.width = `${Math.round(next.progressToRival * 100)}%`;
    } else {
      this.rivalTextEl.textContent = `CROWN LEADER (#1 ${engine.board.toUpperCase()})`;
      this.rivalFillEl.style.width = '100%';
    }

    // Fever bar
    const feverRow = this.hudWrap.querySelector('#cc-fever-row');
    if (engine.feverTimer > 0) {
      feverRow?.classList.add('cc-fever-hot');
      this.feverLabelEl.textContent = `HYPER FEVER 2× ${engine.feverTimer.toFixed(1)}s`;
      this.feverFillEl.style.width = `${Math.round((engine.feverTimer / engine.feverDuration) * 100)}%`;
    } else {
      feverRow?.classList.remove('cc-fever-hot');
      this.feverLabelEl.textContent = `FEVER ${Math.round(engine.feverCharge)}%`;
      this.feverFillEl.style.width = `${Math.round(engine.feverCharge)}%`;
    }

    // Dash button cooldown
    if (engine.dashCooldown > 0.05) {
      this.dashBtn.classList.add('cooling');
      this.dashSubEl.textContent = `${engine.dashCooldown.toFixed(1)}s`;
    } else {
      this.dashBtn.classList.remove('cooling');
      this.dashSubEl.textContent = 'READY!';
    }

    if (engine.activeMutator) {
      const def = MUTATORS[engine.activeMutator.id];
      this.mutatorEl.style.display = 'inline-block';
      this.mutatorEl.style.background = def.color;
      this.mutatorEl.textContent = `${def.label}  ${engine.activeMutator.remaining.toFixed(1)}s`;
    } else if (engine.crownZone?.playerInside) {
      this.mutatorEl.style.display = 'inline-block';
      this.mutatorEl.style.background = '#ffb703';
      this.mutatorEl.textContent = `2× CROWN ZONE  ${Math.ceil(engine.crownZone.remaining)}s`;
    } else {
      this.mutatorEl.style.display = 'none';
    }

    const sorted = [...engine.snakes].filter((s) => s.alive).sort((a, b) => b.score - a.score).slice(0, 5);
    this.miniBoardEl.innerHTML = sorted
      .map(
        (s, idx) =>
          `<div class="cc-st-row ${s.isPlayer ? 'me' : ''}">
            <span><span class="cc-st-dot" style="background:${s.isBoss ? '#ff3b6b' : s.skin.bodyA}"></span>${idx + 1}. ${this.esc(s.name)}</span>
            <span>${s.score}</span>
          </div>`,
      )
      .join('');

    this.killFeedEl.innerHTML = engine.killFeed
      .slice(0, 3)
      .map((kf) => `<div class="cc-kf-item" style="border-left:4px solid ${kf.accent}">${this.esc(kf.text)}</div>`)
      .join('');
  }

  private stopPreviewLoop(): void {
    if (this.previewRaf) {
      cancelAnimationFrame(this.previewRaf);
      this.previewRaf = 0;
    }
  }

  public showTitle(save: ChompSave): void {
    this.lastSummary = null;
    this.activeModal = 'none';
    this.overlayWrap.style.display = 'block';
    this.renderOverlay(save);
  }

  public showGameOver(summary: RunSummary, save: ChompSave): void {
    this.lastSummary = summary;
    this.coinsDoubledThisSummary = false;
    this.chestOpenedThisSummary = false;
    this.chestShaking = false;
    this.chestRewardText = '';
    this.activeModal = 'none';
    this.overlayWrap.style.display = 'block';
    this.renderOverlay(save);
  }

  public showPause(save: ChompSave): void {
    this.activeModal = 'pause';
    this.overlayWrap.style.display = 'block';
    this.renderOverlay(save);
  }

  public closeSubModal(save: ChompSave): boolean {
    if (this.activeModal !== 'none' && this.activeModal !== 'pause') {
      this.activeModal = 'none';
      this.renderOverlay(save);
      return true;
    }
    return false;
  }

  public isPausedModalOpen(): boolean {
    return this.activeModal === 'pause' && this.isOverlayOpen();
  }

  public hideOverlay(): void {
    this.stopPreviewLoop();
    if (this.summaryTallyRaf) {
      cancelAnimationFrame(this.summaryTallyRaf);
      this.summaryTallyRaf = 0;
    }
    if (this.activeModal === 'pause') this.activeModal = 'none';
    this.overlayWrap.style.display = 'none';
  }

  public isOverlayOpen(): boolean {
    return this.overlayWrap.style.display !== 'none';
  }

  private countClaimableMilestones(save: ChompSave): number {
    return TROPHY_ROAD.filter((m) => save.xp >= m.xpRequired && !save.claimedMilestones.includes(m.level)).length;
  }

  public renderOverlay(save: ChompSave): void {
    this.stopPreviewLoop();
    if (this.activeModal === 'pause') {
      this.renderPauseModal(save);
      return;
    }
    if (this.activeModal === 'daily') {
      this.renderDailyModal(save);
      return;
    }
    if (this.activeModal === 'pass') {
      this.renderPassModal(save);
      return;
    }
    if (this.activeModal === 'wheel') {
      this.renderWheelModal(save);
      return;
    }
    if (this.activeModal === 'leaderboard') {
      this.renderLeaderboardModal(save);
      return;
    }
    if (this.activeModal === 'shop') {
      this.renderShopModal(save);
      return;
    }
    if (this.lastSummary) {
      this.renderSummaryModal(this.lastSummary, save);
    } else {
      this.renderPerimeterLobby(save);
    }
  }

  private renderPerimeterLobby(save: ChompSave): void {
    const tier = getRankTier(save.bestScore, RANK_TIERS);
    const crown = getCrownLevel(save.xp);
    const chestPct = Math.min(100, Math.round(save.chestCharge));
    const chestReady = chestPct >= 100;
    const mult = getMissionScoreMultiplier(save.missionsCompleted).toFixed(1);
    const daily = getDailyBonusStatus(save);
    const passReadyCount = this.countClaimableMilestones(save);

    this.overlayWrap.innerHTML = `
      <div class="cc-lobby">
        <div>
          <div class="cc-lobby-top">
            <div class="cc-profile-pill">
              <div class="cc-tier-badge" style="border-color:${tier.color}">
                <span style="font-size:9px;color:#b7f2d8">LV</span>
                <span>${crown.level}</span>
              </div>
              <div>
                <input id="cc-name-input" class="cc-name-edit" maxlength="16" value="${this.esc(this.leaderboard.playerName)}" aria-label="Player Name" />
                <div class="cc-tier-sub" style="color:${tier.color}">${tier.label} · Best ${save.bestScore}</div>
                <div class="cc-xp-mini"><div style="width:${Math.round(crown.progress * 100)}%"></div></div>
              </div>
            </div>

            <div class="cc-currency-row">
              <button id="cc-open-daily" class="cc-3d ${daily.canClaim ? 'cc-3d-green cc-sheen' : 'cc-3d-cream'} cc-top-pill-btn">
                ${daily.canClaim ? '<span class="cc-badge-dot">!</span>' : ''}
                ${SVG.gift}
                <span class="${daily.canClaim ? 'cc-disp' : ''}">${daily.canClaim ? `DAY ${daily.activeDay}!` : `D${daily.activeDay} ✓`}</span>
              </button>
              <button id="cc-lobby-chest" class="cc-3d ${chestReady ? 'cc-3d-pink cc-sheen' : 'cc-3d-cream'} cc-top-pill-btn">
                ${chestReady ? '<span class="cc-badge-dot">!</span>' : ''}
                <span class="${chestReady ? 'cc-shake' : ''}" style="display:inline-flex">${SVG.chest}</span>
                <span class="${chestReady ? 'cc-disp' : ''}">${chestReady ? 'OPEN!' : `${chestPct}%`}</span>
              </button>
              <div class="cc-res-pill">${SVG.coin}<span>${save.coins}</span></div>
              <button id="cc-lobby-mute" class="cc-icon-btn" title="Toggle Sound" aria-label="Toggle Sound">${this.mutedState ? SVG.soundOff : SVG.soundOn}</button>
            </div>
          </div>

          <div class="cc-contracts">
            <div class="cc-contract-head">
              <span>ACTIVE CONTRACTS</span>
              <span class="cc-mult-pill">SCORE ×${mult}</span>
            </div>
            ${save.missions
              .slice(0, 3)
              .map((m) => {
                const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
                return `<div class="cc-contract-row">
                  <div class="cc-contract-top"><span>${this.esc(m.label)}</span><span style="color:#ffd83d">${m.progress}/${m.target}</span></div>
                  <div class="cc-contract-bar"><div style="width:${pct}%"></div></div>
                </div>`;
              })
              .join('')}
          </div>
        </div>

        <div class="cc-hero">
          <div class="cc-hero-crown">${SVG.crown.replace('width="24"', 'width="64"').replace('height="19"', 'height="48"')}</div>
          <h1 class="cc-logo">CHOMP <span>CROWN</span></h1>
          <div class="cc-ribbon">DASH · FEVER · BOSS BOUNTIES · ROYALE</div>
        </div>

        <div class="cc-lobby-bottom">
          <div class="cc-dock-left">
            <button id="cc-open-pass" class="cc-3d ${passReadyCount > 0 ? 'cc-3d-gold cc-sheen' : 'cc-3d-green'} cc-dock-btn">
              ${passReadyCount > 0 ? `<span class="cc-badge-dot">${passReadyCount}</span>` : ''}
              ${SVG.crown}
              <span class="cc-disp" style="font-size:12px">PASS</span>
            </button>
            <button id="cc-open-wheel" class="cc-3d ${save.freeSpins > 0 ? 'cc-3d-pink cc-sheen' : 'cc-3d-purple'} cc-dock-btn">
              ${save.freeSpins > 0 ? `<span class="cc-badge-dot">${save.freeSpins}</span>` : ''}
              <span class="${save.freeSpins > 0 ? 'cc-shake' : ''}" style="display:inline-flex">${SVG.wheel}</span>
              <span class="cc-disp" style="font-size:12px">SPIN</span>
            </button>
            <button id="cc-open-shop" class="cc-3d cc-3d-blue cc-dock-btn">
              ${SVG.palette}
              <span class="cc-disp" style="font-size:12px">STYLE</span>
            </button>
            <button id="cc-open-lb" class="cc-3d cc-3d-purple cc-dock-btn">
              ${SVG.trophy}
              <span class="cc-disp" style="font-size:12px">RANKS</span>
            </button>
          </div>

          <div class="cc-dock-right">
            <div class="cc-mode-pills">
              <button data-board="global" class="cc-mode-pill ${this.selectedBoard === 'global' ? 'active' : ''}">${SVG.globe} GLOBAL</button>
              <button data-board="daily" class="cc-mode-pill ${this.selectedBoard === 'daily' ? 'active' : ''}">${SVG.calendar} DAILY ${getUtcDateKey().slice(5)}</button>
            </div>
            <button id="cc-play-btn" class="cc-3d cc-3d-gold cc-sheen cc-play-hero">
              ${SVG.play}
              <span class="cc-disp">PLAY!</span>
            </button>
          </div>
        </div>
      </div>
    `;

    const nameInput = this.overlayWrap.querySelector<HTMLInputElement>('#cc-name-input')!;
    nameInput.addEventListener('change', () => this.handlers.onRename(nameInput.value));

    this.overlayWrap.querySelector('#cc-lobby-mute')!.addEventListener('click', () => {
      this.mutedState = this.handlers.onToggleMute();
      this.muteBtn.innerHTML = this.mutedState ? SVG.soundOff : SVG.soundOn;
      this.renderOverlay(save);
    });
    this.overlayWrap.querySelectorAll<HTMLButtonElement>('[data-board]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedBoard = (btn.dataset.board as BoardKind) || 'global';
        this.renderOverlay(save);
      });
    });
    this.overlayWrap.querySelector('#cc-play-btn')!.addEventListener('click', () => {
      this.handlers.onRename(nameInput.value);
      this.handlers.onPlay(this.selectedBoard);
    });
    this.overlayWrap.querySelector('#cc-open-daily')!.addEventListener('click', () => {
      this.activeModal = 'daily';
      this.renderOverlay(save);
    });
    this.overlayWrap.querySelector('#cc-open-pass')!.addEventListener('click', () => {
      this.activeModal = 'pass';
      this.renderOverlay(save);
    });
    this.overlayWrap.querySelector('#cc-open-wheel')!.addEventListener('click', () => {
      this.wheelResultText = '';
      this.activeModal = 'wheel';
      this.renderOverlay(save);
    });
    this.overlayWrap.querySelector('#cc-open-lb')!.addEventListener('click', () => {
      this.lbTab = this.selectedBoard;
      this.activeModal = 'leaderboard';
      this.renderOverlay(save);
    });
    this.overlayWrap.querySelector('#cc-open-shop')!.addEventListener('click', () => {
      this.activeModal = 'shop';
      this.renderOverlay(save);
    });
    this.overlayWrap.querySelector('#cc-lobby-chest')!.addEventListener('click', () => {
      if (save.chestCharge < 100) {
        this.showToast(`Play runs to fill Mystery Chest (${chestPct}%)`);
        return;
      }
      const reward = this.handlers.onOpenChest();
      audioJuice.playChordFanfare('majorPent', 60);
      this.showToast(
        reward.unlockedItem
          ? `UNLOCKED ${reward.unlockedItem.toUpperCase()} + ${reward.coins} COINS!`
          : `CHEST JACKPOT: +${reward.coins} COINS!`,
      );
      this.renderOverlay(save);
    });
  }

  private renderPassModal(save: ChompSave): void {
    const crown = getCrownLevel(save.xp);
    this.overlayWrap.innerHTML = `
      <div class="cc-modal-bg">
        <div class="cc-tray">
          <div class="cc-tray-ribbon">${SVG.crown} CROWN PASS · LV.${crown.level}</div>
          <button id="cc-back" class="cc-tray-close" aria-label="Close">${SVG.close}</button>
          <div class="cc-tray-inner">
            <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:#2f6151;margin-bottom:4px;">
              <span>CROWN XP: ${save.xp}</span>
              <span>NEXT: ${crown.nextXp} XP</span>
            </div>
            <div class="cc-candy-track"><div class="cc-candy-fill" style="width:${Math.round(crown.progress * 100)}%"></div></div>

            <div class="cc-pass-list">
              ${TROPHY_ROAD.map((m) => {
                const unlocked = save.xp >= m.xpRequired;
                const claimed = save.claimedMilestones.includes(m.level);
                return `<div class="cc-pass-row ${claimed ? 'claimed' : unlocked ? 'ready' : ''}">
                  <div style="display:flex;align-items:center;gap:10px;">
                    <span class="cc-lv-badge">LV.${m.level}</span>
                    <div>
                      <div style="font-family:var(--cc-font-disp);font-size:15px;">${this.esc(m.label)}</div>
                      <div style="font-size:11px;font-weight:700;color:#4a7365;">${m.xpRequired} XP required</div>
                    </div>
                  </div>
                  <button data-claim-lv="${m.level}" class="cc-3d ${claimed ? 'cc-3d-cream' : unlocked ? 'cc-3d-gold' : 'cc-3d-cream'}" style="padding:6px 12px;font-size:12px;" ${claimed || !unlocked ? 'disabled' : ''}>
                    <span class="${!claimed && unlocked ? 'cc-disp' : ''}">${claimed ? 'CLAIMED' : unlocked ? 'CLAIM!' : 'LOCKED'}</span>
                  </button>
                </div>`;
              }).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    this.overlayWrap.querySelectorAll<HTMLButtonElement>('[data-claim-lv]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lv = Number(btn.dataset.claimLv);
        const res = this.handlers.onClaimMilestone(lv);
        if (res.claimed) {
          audioJuice.playChordFanfare('majorPent', 64);
          this.showToast(`CROWN LV.${lv} REWARD: ${res.label.toUpperCase()}!`);
          this.renderOverlay(save);
        }
      });
    });
    this.overlayWrap.querySelector('#cc-back')!.addEventListener('click', () => {
      this.activeModal = 'none';
      this.renderOverlay(save);
    });
  }

  private renderWheelModal(save: ChompSave): void {
    const sliceDeg = 360 / WHEEL_SLICES.length;
    const wheelSvg = `
      <svg viewBox="-100 -100 200 200" width="228" height="228">
        ${WHEEL_SLICES.map((s, i) => {
          const a0 = ((i * sliceDeg - 90 - sliceDeg / 2) * Math.PI) / 180;
          const a1 = (((i + 1) * sliceDeg - 90 - sliceDeg / 2) * Math.PI) / 180;
          const x0 = Math.cos(a0) * 98;
          const y0 = Math.sin(a0) * 98;
          const x1 = Math.cos(a1) * 98;
          const y1 = Math.sin(a1) * 98;
          const mid = i * sliceDeg;
          return `
            <path d="M0,0 L${x0.toFixed(1)},${y0.toFixed(1)} A98,98 0 0,1 ${x1.toFixed(1)},${y1.toFixed(1)} Z" fill="${s.color}" stroke="#162923" stroke-width="2.5"/>
            <g transform="rotate(${mid}) translate(0,-66)">
              <text text-anchor="middle" dominant-baseline="middle" fill="#162923" font-family="Fredoka,sans-serif" font-weight="800" font-size="8.2">${this.esc(s.label)}</text>
            </g>
          `;
        }).join('')}
        <circle cx="0" cy="0" r="18" fill="#ffe95c" stroke="#162923" stroke-width="4"/>
      </svg>
    `;

    this.overlayWrap.innerHTML = `
      <div class="cc-modal-bg">
        <div class="cc-tray">
          <div class="cc-tray-ribbon">${SVG.wheel} LUCKY PRIZE WHEEL</div>
          <button id="cc-back" class="cc-tray-close" aria-label="Close" ${this.wheelSpinning ? 'disabled' : ''}>${SVG.close}</button>
          <div class="cc-tray-inner" style="text-align:center;">
            <div style="font-size:12.5px;font-weight:700;color:#2f6151;">
              Win Coins, XP, Mystery Chest Charge, or Free Skins & Hats! (Free Spin every 3 runs)
            </div>
            <div class="cc-wheel-stage">
              <div class="cc-wheel-pointer"></div>
              <div id="cc-wheel-rotor" class="cc-wheel-rotor" style="transform:rotate(${this.wheelAngle}deg)">
                ${wheelSvg}
              </div>
            </div>
            ${
              this.wheelResultText
                ? `<div style="margin-bottom:10px;padding:8px;background:#fff6b3;border:3px solid var(--cc-ink);border-radius:14px;font-family:var(--cc-font-disp);font-size:16px;color:#8f4d00;">${this.esc(this.wheelResultText)}</div>`
                : ''
            }
            ${
              save.freeSpins > 0
                ? `<button id="cc-spin-free" class="cc-3d cc-3d-gold cc-sheen" style="width:100%;padding:13px;font-size:20px;" ${this.wheelSpinning ? 'disabled' : ''}>
                    ${SVG.wheel} <span class="cc-disp">${this.wheelSpinning ? 'SPINNING...' : `FREE SPIN (${save.freeSpins} LEFT)`}</span>
                  </button>`
                : `<button id="cc-spin-ad" class="cc-3d cc-3d-pink cc-sheen" style="width:100%;padding:13px;font-size:18px;" ${this.wheelSpinning ? 'disabled' : ''}>
                    ${SVG.wheel} <span class="cc-disp">${this.wheelSpinning ? 'SPINNING...' : 'BONUS SPIN [AD]'}</span>
                  </button>`
            }
          </div>
        </div>
      </div>
    `;

    const doSpin = async (useAd: boolean) => {
      if (this.wheelSpinning) return;
      this.wheelSpinning = true;
      this.wheelResultText = '';
      const res = await this.handlers.onSpinWheel(useAd);
      if (!res.ok) {
        this.wheelSpinning = false;
        this.renderOverlay(save);
        return;
      }
      const sliceDegLocal = 360 / WHEEL_SLICES.length;
      const targetMod = (360 - res.sliceIndex * sliceDegLocal) % 360;
      const currentMod = ((this.wheelAngle % 360) + 360) % 360;
      const delta = ((targetMod - currentMod + 360) % 360) + 360 * 5;
      this.wheelAngle += delta;

      const rotor = this.overlayWrap.querySelector<HTMLElement>('#cc-wheel-rotor');
      const freeBtn = this.overlayWrap.querySelector<HTMLButtonElement>('#cc-spin-free, #cc-spin-ad');
      if (freeBtn) freeBtn.disabled = true;
      if (rotor) rotor.style.transform = `rotate(${this.wheelAngle}deg)`;

      // Mechanical wheel peg clicks during spin!
      for (let t = 0; t < 16; t++) {
        const delay = Math.round(Math.pow(t / 16, 1.8) * 3200);
        window.setTimeout(() => audioJuice.playTallyTick(t / 16), delay);
      }
      window.setTimeout(() => {
        this.wheelSpinning = false;
        this.wheelResultText = res.summary;
        audioJuice.playChordFanfare('majorPent', 67);
        this.showToast(res.summary);
        this.renderOverlay(save);
      }, 3480);
    };

    this.overlayWrap.querySelector('#cc-spin-free')?.addEventListener('click', () => void doSpin(false));
    this.overlayWrap.querySelector('#cc-spin-ad')?.addEventListener('click', () => void doSpin(true));
    this.overlayWrap.querySelector('#cc-back')!.addEventListener('click', () => {
      if (this.wheelSpinning) return;
      this.activeModal = 'none';
      this.renderOverlay(save);
    });
  }

  private renderPauseModal(save: ChompSave): void {
    const mult = getMissionScoreMultiplier(save.missionsCompleted).toFixed(1);
    this.overlayWrap.innerHTML = `
      <div class="cc-modal-bg">
        <div class="cc-tray">
          <div class="cc-tray-ribbon">${SVG.pause} PAUSED</div>
          <div class="cc-tray-inner">
            <div style="margin-bottom:12px;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <span style="font-family:var(--cc-font-disp);font-size:13px;color:#396354;">ACTIVE CONTRACTS</span>
                <span class="cc-mult-pill">SCORE ×${mult}</span>
              </div>
              ${save.missions
                .slice(0, 3)
                .map((m) => {
                  const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
                  return `<div style="margin-bottom:6px;font-size:12px;font-weight:700;">
                    <div style="display:flex;justify-content:space-between;margin-bottom:2px;">
                      <span>${this.esc(m.label)}</span><span style="color:#16a34a">${m.progress}/${m.target}</span>
                    </div>
                    <div class="cc-candy-track" style="height:7px;"><div class="cc-candy-fill" style="width:${pct}%"></div></div>
                  </div>`;
                })
                .join('')}
            </div>

            <button id="cc-resume-btn" class="cc-3d cc-3d-gold cc-sheen" style="width:100%;padding:13px;font-size:21px;">
              ${SVG.play} <span class="cc-disp">RESUME (ESC)</span>
            </button>
            <div style="display:flex;gap:8px;margin-top:10px;">
              <button id="cc-pause-restart" class="cc-3d cc-3d-green" style="flex:1;padding:10px;font-size:14px;">
                ${SVG.restart} <span class="cc-disp">RESTART</span>
              </button>
              <button id="cc-pause-mute" class="cc-3d cc-3d-cream" style="flex:1;padding:10px;font-size:14px;">
                ${this.mutedState ? SVG.soundOff : SVG.soundOn} <span>${this.mutedState ? 'SOUND OFF' : 'SOUND ON'}</span>
              </button>
            </div>
            <button id="cc-pause-lobby" class="cc-3d cc-3d-purple" style="width:100%;padding:10px;font-size:15px;margin-top:10px;">
              ${SVG.home} <span class="cc-disp">MAIN LOBBY</span>
            </button>
          </div>
        </div>
      </div>
    `;
    this.overlayWrap.querySelector('#cc-resume-btn')!.addEventListener('click', () => this.handlers.onResume());
    this.overlayWrap.querySelector('#cc-pause-restart')!.addEventListener('click', () => this.handlers.onRestartFromPause());
    this.overlayWrap.querySelector('#cc-pause-mute')!.addEventListener('click', () => {
      this.mutedState = this.handlers.onToggleMute();
      this.muteBtn.innerHTML = this.mutedState ? SVG.soundOff : SVG.soundOn;
      this.renderOverlay(save);
    });
    this.overlayWrap.querySelector('#cc-pause-lobby')!.addEventListener('click', () => this.handlers.onQuitToLobby());
  }

  private renderDailyModal(save: ChompSave): void {
    const daily = getDailyBonusStatus(save);
    this.overlayWrap.innerHTML = `
      <div class="cc-modal-bg">
        <div class="cc-tray">
          <div class="cc-tray-ribbon">${SVG.gift} DAILY LOGIN BONUS</div>
          <button id="cc-back" class="cc-tray-close" aria-label="Close">${SVG.close}</button>
          <div class="cc-tray-inner">
            <div style="text-align:center;font-size:13px;font-weight:700;color:#2f6151;">
              Come back every day to climb your 7-day Coin Streak!
            </div>
            <div class="cc-daily-grid">
              ${DAILY_REWARD_LADDER.map((tier) => {
                const isClaimed = tier.day <= daily.completedDays;
                const isToday = daily.canClaim && tier.day === daily.activeDay;
                return `<div class="cc-day-card ${tier.jackpot ? 'day7' : ''} ${isClaimed ? 'claimed' : ''} ${isToday ? 'today' : ''}">
                  <span class="cc-day-lbl">${tier.label}${tier.jackpot ? ' ★' : ''}</span>
                  <span class="cc-day-amt">+${tier.amount}</span>
                  <span class="cc-day-tag">${isClaimed ? 'CLAIMED ✓' : isToday ? 'READY!' : 'COINS'}</span>
                </div>`;
              }).join('')}
            </div>
            ${
              daily.canClaim
                ? `<button id="cc-claim-daily" class="cc-3d cc-3d-gold cc-sheen" style="width:100%;padding:13px;font-size:20px;">
                    ${SVG.coin} <span class="cc-disp">CLAIM +${daily.todayReward.amount} COINS</span>
                  </button>`
                : `<div style="text-align:center;padding:10px;background:#dff5e8;border:2.5px solid var(--cc-ink);border-radius:14px;font-weight:700;font-size:13px;color:#1b543c;">
                    DAY ${daily.activeDay} CLAIMED! Come back tomorrow for Day ${daily.activeDay >= 7 ? 1 : daily.activeDay + 1}.
                  </div>`
            }
          </div>
        </div>
      </div>
    `;
    this.overlayWrap.querySelector('#cc-claim-daily')?.addEventListener('click', () => {
      const res = this.handlers.onClaimDaily();
      if (res.claimed) {
        audioJuice.playChordFanfare('majorPent', 60);
        this.showToast(`DAY ${res.day} STREAK! +${res.amount} COINS!`);
        this.renderOverlay(save);
      }
    });
    this.overlayWrap.querySelector('#cc-back')!.addEventListener('click', () => {
      this.activeModal = 'none';
      this.renderOverlay(save);
    });
  }

  private renderSummaryModal(summary: RunSummary, save: ChompSave): void {
    const tier = getRankTier(summary.score, RANK_TIERS);
    const crown = getCrownLevel(save.xp);
    const chestReady = save.chestCharge >= 100 && !this.chestOpenedThisSummary;
    const passReady = this.countClaimableMilestones(save);

    this.overlayWrap.innerHTML = `
      <div class="cc-modal-bg">
        <div class="cc-tray">
          <div class="cc-tray-ribbon">${SVG.crown} ${summary.isNewBest ? 'NEW RECORD!' : `RANK #${summary.rank}`}</div>
          <div class="cc-tray-inner">
            <div style="text-align:center;font-weight:700;font-size:12.5px;color:#d62865;text-transform:uppercase;letter-spacing:0.05em;">
              ${this.esc(summary.deathReason)}
            </div>

            <div class="cc-stat-grid">
              <div class="cc-stat-tile"><b id="cc-sum-score">${summary.score}</b><span>Score</span></div>
              <div class="cc-stat-tile"><b>${summary.cutoffs}${summary.bossKills > 0 ? ` (${summary.bossKills}★)` : ''}</b><span>Cut-Offs</span></div>
              <div class="cc-stat-tile"><b id="cc-sum-coins" style="color:#d48200">+${summary.coinsEarned * (this.coinsDoubledThisSummary ? 2 : 1) + summary.coinsCollectedInRun}</b><span>Total Coins</span></div>
            </div>

            <div style="display:flex;justify-content:center;align-items:center;gap:6px;font-weight:700;font-size:12px;color:${tier.color};margin-bottom:8px;flex-wrap:wrap;">
              ${SVG.shield} <span style="color:#162923">${tier.label} · #${summary.rank} · +${summary.xpEarned} XP (Lv.${crown.level})</span>
              <span class="cc-mult-pill">×${getMissionScoreMultiplier(save.missionsCompleted).toFixed(1)}</span>
            </div>

            ${
              chestReady
                ? `<div class="cc-chest-panel">
                    <div style="display:flex;align-items:center;gap:10px;">
                      <span class="${this.chestShaking ? 'cc-shake' : ''}" style="display:inline-flex">${SVG.chest}</span>
                      <div style="text-align:left"><b style="display:block;color:#591fa8;font-size:14px;">MYSTERY CHEST READY!</b><span style="font-size:11.5px;color:#6c42a8;">Skins, Hats, Trails & Coins</span></div>
                    </div>
                    <button id="cc-chest-btn" class="cc-3d cc-3d-purple" style="padding:8px 14px;font-size:13px;" ${this.chestShaking ? 'disabled' : ''}>
                      <span class="cc-disp">${this.chestShaking ? '...' : 'OPEN'}</span>
                    </button>
                  </div>`
                : this.chestRewardText
                  ? `<div class="cc-chest-panel" style="justify-content:center;"><b style="color:#591fa8;font-size:13px;">${this.esc(this.chestRewardText)}</b></div>`
                  : `<div style="margin:4px 0 10px;">
                      <div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:700;color:#396354;margin-bottom:3px;">
                        <span>MYSTERY CHEST</span><span>${Math.min(100, Math.round(save.chestCharge))}%</span>
                      </div>
                      <div class="cc-candy-track"><div class="cc-candy-fill" style="width:${Math.min(100, Math.round(save.chestCharge))}%"></div></div>
                    </div>`
            }

            <button id="cc-retry-btn" class="cc-3d cc-3d-gold cc-sheen" style="width:100%;padding:13px;font-size:21px;">
              ${SVG.play} <span class="cc-disp">PLAY AGAIN</span>
            </button>

            <div style="display:flex;gap:8px;margin-top:9px;">
              ${summary.canRevive ? `<button id="cc-revive-btn" class="cc-3d cc-3d-pink" style="flex:1;padding:9px;font-size:13px;">${SVG.heart}<span class="cc-disp">REVIVE [AD]</span></button>` : ''}
              ${!this.coinsDoubledThisSummary ? `<button id="cc-double-btn" class="cc-3d cc-3d-green" style="flex:1;padding:9px;font-size:13px;">${SVG.coin}<span class="cc-disp">2× COINS [AD]</span></button>` : ''}
            </div>

            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:9px;">
              <button id="cc-open-wheel" class="cc-3d ${save.freeSpins > 0 ? 'cc-3d-pink' : 'cc-3d-purple'}" style="padding:8px 4px;font-size:12px;">${SVG.wheel}<span class="cc-disp">${save.freeSpins > 0 ? `SPIN (${save.freeSpins})` : 'SPIN'}</span></button>
              <button id="cc-open-pass" class="cc-3d ${passReady > 0 ? 'cc-3d-gold' : 'cc-3d-green'}" style="padding:8px 4px;font-size:12px;">${SVG.crown}<span class="cc-disp">${passReady > 0 ? `PASS (${passReady})` : 'PASS'}</span></button>
              <button id="cc-open-shop" class="cc-3d cc-3d-blue" style="padding:8px 4px;font-size:12px;">${SVG.palette}<span class="cc-disp">STYLE</span></button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.overlayWrap.querySelector('#cc-retry-btn')!.addEventListener('click', () => this.handlers.onPlay(summary.board));
    this.overlayWrap.querySelector('#cc-revive-btn')?.addEventListener('click', () => this.handlers.onRevive());
    this.overlayWrap.querySelector('#cc-double-btn')?.addEventListener('click', async () => {
      const ok = await this.handlers.onDoubleCoins();
      if (ok) {
        this.coinsDoubledThisSummary = true;
        this.showToast(`DOUBLED! +${summary.coinsEarned} BONUS COINS`);
        this.renderOverlay(save);
      }
    });
    this.overlayWrap.querySelector('#cc-chest-btn')?.addEventListener('click', () => {
      if (this.chestShaking) return;
      this.chestShaking = true;
      audioJuice.playAnticipationRiser(0.85);
      this.renderOverlay(save);
      window.setTimeout(() => {
        const reward = this.handlers.onOpenChest();
        this.chestShaking = false;
        this.chestOpenedThisSummary = true;
        this.chestRewardText = reward.unlockedItem
          ? `UNLOCKED: ${reward.unlockedItem.toUpperCase()} + ${reward.coins} COINS!`
          : `JACKPOT: +${reward.coins} COINS!`;
        audioJuice.playChordFanfare('majorPent', 60);
        this.renderOverlay(save);
      }, 850);
    });
    this.overlayWrap.querySelector('#cc-open-wheel')!.addEventListener('click', () => {
      this.wheelResultText = '';
      this.activeModal = 'wheel';
      this.renderOverlay(save);
    });
    this.overlayWrap.querySelector('#cc-open-pass')!.addEventListener('click', () => {
      this.activeModal = 'pass';
      this.renderOverlay(save);
    });
    this.overlayWrap.querySelector('#cc-open-shop')!.addEventListener('click', () => {
      this.activeModal = 'shop';
      this.renderOverlay(save);
    });

    if (!this.coinsDoubledThisSummary && !this.chestOpenedThisSummary && summary.score > 0) {
      const scoreNode = this.overlayWrap.querySelector<HTMLElement>('#cc-sum-score');
      const coinNode = this.overlayWrap.querySelector<HTMLElement>('#cc-sum-coins');
      const totalCoins = summary.coinsEarned + summary.coinsCollectedInRun;
      if (scoreNode && coinNode) {
        if (this.summaryTallyRaf) cancelAnimationFrame(this.summaryTallyRaf);
        const start = performance.now();
        const dur = Math.min(700, Math.max(260, summary.score * 0.4));
        let lastTick = 0;
        const tick = (now: number) => {
          const p = Math.min(1, (now - start) / dur);
          const eased = 1 - Math.pow(1 - p, 3);
          scoreNode.textContent = String(Math.round(summary.score * eased));
          coinNode.textContent = `+${Math.round(totalCoins * eased)}`;
          if (p < 1) {
            if (now - lastTick > 70) {
              lastTick = now;
              audioJuice.playTallyTick(p);
            }
            this.summaryTallyRaf = requestAnimationFrame(tick);
          } else {
            this.summaryTallyRaf = 0;
          }
        };
        this.summaryTallyRaf = requestAnimationFrame(tick);
      }
    }
  }

  private renderLeaderboardModal(save: ChompSave): void {
    const entries = this.leaderboard.getEntries(this.lbTab).slice(0, 20);
    this.overlayWrap.innerHTML = `
      <div class="cc-modal-bg">
        <div class="cc-tray">
          <div class="cc-tray-ribbon">${SVG.trophy} LEADERBOARD ${this.leaderboard.isOnlineConnected ? '<span class="cc-live-pill"><span class="cc-live-dot"></span>LIVE</span>' : ''}</div>
          <button id="cc-back" class="cc-tray-close" aria-label="Close">${SVG.close}</button>
          <div class="cc-tray-inner">
            <div class="cc-mode-pills" style="display:flex;width:100%;box-sizing:border-box;">
              <button data-lbtab="global" class="cc-mode-pill ${this.lbTab === 'global' ? 'active' : ''}" style="flex:1;justify-content:center;">${SVG.globe} ALL-TIME TOP 20</button>
              <button data-lbtab="daily" class="cc-mode-pill ${this.lbTab === 'daily' ? 'active' : ''}" style="flex:1;justify-content:center;">${SVG.calendar} DAILY ${getUtcDateKey().slice(5)}</button>
            </div>
            <div class="cc-lb-rows">
              ${entries
                .map((e, i) => {
                  const tier = getRankTier(e.score, RANK_TIERS);
                  const cls = i === 0 ? 'top1' : i === 1 ? 'top2' : i === 2 ? 'top3' : '';
                  return `<div class="cc-lb-row ${cls} ${e.isPlayer ? 'me' : ''}">
                    <span style="display:flex;align-items:center;">
                      <span class="cc-rank-pill">#${i + 1}</span>
                      <span>${this.esc(e.name)} <small style="color:${tier.color};margin-left:4px;font-weight:700;">${tier.label}</small></span>
                    </span>
                    <span style="font-family:var(--cc-font-disp);font-size:17px;">${e.score}</span>
                  </div>`;
                })
                .join('')}
            </div>
            ${this.leaderboard.privacyUrl ? `<div style="margin-top:8px;text-align:center;font-size:11px;font-weight:600;color:#396354;">Scores & nicknames are stored for global rankings · <a href="${this.esc(this.leaderboard.privacyUrl)}" target="_blank" rel="noopener" style="color:#0e82e8;">Privacy Notice</a></div>` : ''}
          </div>
        </div>
      </div>
    `;
    this.overlayWrap.querySelectorAll<HTMLButtonElement>('[data-lbtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.lbTab = (btn.dataset.lbtab as BoardKind) || 'global';
        void this.leaderboard.refresh(this.lbTab).then(() => this.renderOverlay(save));
        this.renderOverlay(save);
      });
    });
    this.overlayWrap.querySelector('#cc-back')!.addEventListener('click', () => {
      this.activeModal = 'none';
      this.renderOverlay(save);
    });
  }

  private renderShopModal(save: ChompSave): void {
    const activeSkin = TOY_SKINS.find((s) => s.id === save.selectedSkin) ?? TOY_SKINS[0];
    const activeHat = HAT_ACCESSORIES.find((h) => h.id === save.selectedHat) ?? HAT_ACCESSORIES[0];
    const activeTrail = TRAIL_EFFECTS.find((t) => t.id === save.selectedTrail) ?? TRAIL_EFFECTS[0];

    let tabBody = '';
    if (this.shopTab === 'skins') {
      tabBody = `<div class="cc-shop-grid">
        ${TOY_SKINS.map((sk) => {
          const owned = save.unlockedSkins.includes(sk.id);
          const equipped = save.selectedSkin === sk.id;
          const canBuy = owned || save.coins >= sk.cost;
          return `<div class="cc-shop-item">
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="cc-swatch" style="background:linear-gradient(135deg,${sk.bodyA},${sk.bodyB})"></span>
              <div>
                <div style="font-family:var(--cc-font-disp);font-size:13.5px;">${sk.name}</div>
                <div style="font-size:10.5px;color:#4a7365;">${sk.tagline}</div>
              </div>
            </div>
            <button data-skin="${sk.id}" class="cc-3d ${equipped ? 'cc-3d-green' : owned ? 'cc-3d-blue' : canBuy ? 'cc-3d-gold' : 'cc-3d-cream'}" style="padding:6px;font-size:12.5px;" ${!canBuy && !owned ? 'disabled' : ''}>
              <span class="${equipped || owned || canBuy ? 'cc-disp' : ''}">${equipped ? 'EQUIPPED' : owned ? 'EQUIP' : `${sk.cost} COINS`}</span>
            </button>
          </div>`;
        }).join('')}
      </div>`;
    } else if (this.shopTab === 'hats') {
      tabBody = `<div class="cc-shop-grid">
        ${HAT_ACCESSORIES.map((hat) => {
          const owned = save.unlockedHats.includes(hat.id);
          const equipped = save.selectedHat === hat.id;
          const canBuy = owned || save.coins >= hat.cost;
          return `<div class="cc-shop-item">
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="cc-swatch" style="background:${hat.swatch}"></span>
              <div>
                <div style="font-family:var(--cc-font-disp);font-size:13.5px;">${hat.name}</div>
                <div style="font-size:10.5px;color:#4a7365;">${hat.desc}</div>
              </div>
            </div>
            <button data-hat="${hat.id}" class="cc-3d ${equipped ? 'cc-3d-green' : owned ? 'cc-3d-blue' : canBuy ? 'cc-3d-gold' : 'cc-3d-cream'}" style="padding:6px;font-size:12.5px;" ${!canBuy && !owned ? 'disabled' : ''}>
              <span class="${equipped || owned || canBuy ? 'cc-disp' : ''}">${equipped ? 'WEARING' : owned ? 'WEAR' : `${hat.cost} COINS`}</span>
            </button>
          </div>`;
        }).join('')}
      </div>`;
    } else if (this.shopTab === 'trails') {
      tabBody = `<div class="cc-shop-grid">
        ${TRAIL_EFFECTS.map((tr) => {
          const owned = save.unlockedTrails.includes(tr.id);
          const equipped = save.selectedTrail === tr.id;
          const canBuy = owned || save.coins >= tr.cost;
          return `<div class="cc-shop-item">
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="cc-swatch" style="background:linear-gradient(135deg,${tr.colorA},${tr.colorB})"></span>
              <div>
                <div style="font-family:var(--cc-font-disp);font-size:13.5px;">${tr.name}</div>
                <div style="font-size:10.5px;color:#4a7365;">${tr.desc}</div>
              </div>
            </div>
            <button data-trail="${tr.id}" class="cc-3d ${equipped ? 'cc-3d-green' : owned ? 'cc-3d-blue' : canBuy ? 'cc-3d-gold' : 'cc-3d-cream'}" style="padding:6px;font-size:12.5px;" ${!canBuy && !owned ? 'disabled' : ''}>
              <span class="${equipped || owned || canBuy ? 'cc-disp' : ''}">${equipped ? 'ACTIVE' : owned ? 'EQUIP' : `${tr.cost} COINS`}</span>
            </button>
          </div>`;
        }).join('')}
      </div>`;
    } else {
      tabBody = `<div class="cc-shop-grid">
        ${UPGRADES.map((u) => {
          const lvl = save.upgrades[u.key] ?? 0;
          const maxed = lvl >= u.maxLevel;
          const cost = getUpgradeCost(u, lvl);
          const canBuy = !maxed && save.coins >= cost;
          return `<div class="cc-shop-item">
            <div>
              <div style="font-family:var(--cc-font-disp);font-size:13.5px;">${u.name} <span style="color:#16b864">Lv.${lvl}</span></div>
              <div style="font-size:10.5px;color:#4a7365;">${u.desc}</div>
            </div>
            <button data-upg="${u.key}" class="cc-3d ${canBuy ? 'cc-3d-gold' : 'cc-3d-cream'}" style="padding:6px;font-size:12.5px;" ${!canBuy ? 'disabled' : ''}>
              <span class="${canBuy ? 'cc-disp' : ''}">${maxed ? 'MAXED' : `${cost} COINS`}</span>
            </button>
          </div>`;
        }).join('')}
      </div>`;
    }

    this.overlayWrap.innerHTML = `
      <div class="cc-modal-bg">
        <div class="cc-tray">
          <div class="cc-tray-ribbon">${SVG.palette} SNAKE GARAGE</div>
          <button id="cc-back" class="cc-tray-close" aria-label="Close">${SVG.close}</button>
          <div class="cc-tray-inner">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <span style="font-family:var(--cc-font-disp);font-size:13px;color:#396354;">LIVE PREVIEW</span>
              <span class="cc-coin-chip">${SVG.coin} ${save.coins}</span>
            </div>
            <div class="cc-preview-box">
              <canvas id="cc-preview-canvas" width="420" height="104"></canvas>
              <span class="cc-preview-cap">${this.esc(activeSkin.name)} · ${this.esc(activeHat.name)} · ${this.esc(activeTrail.name)}</span>
            </div>

            <div class="cc-shop-tabs">
              <button data-shoptab="skins" class="cc-shop-tab ${this.shopTab === 'skins' ? 'active' : ''}">SKINS (${TOY_SKINS.length})</button>
              <button data-shoptab="hats" class="cc-shop-tab ${this.shopTab === 'hats' ? 'active' : ''}">HATS (${HAT_ACCESSORIES.length - 1})</button>
              <button data-shoptab="trails" class="cc-shop-tab ${this.shopTab === 'trails' ? 'active' : ''}">TRAILS (${TRAIL_EFFECTS.length})</button>
              <button data-shoptab="upgrades" class="cc-shop-tab ${this.shopTab === 'upgrades' ? 'active' : ''}">POWER</button>
            </div>
            ${tabBody}
          </div>
        </div>
      </div>
    `;

    const prevCanvas = this.overlayWrap.querySelector<HTMLCanvasElement>('#cc-preview-canvas');
    if (prevCanvas) {
      const pctx = prevCanvas.getContext('2d')!;
      const start = performance.now();
      const loop = (now: number) => {
        renderSnakePreview(pctx, activeSkin, activeHat.id, activeTrail.id, (now - start) / 1000, prevCanvas.width, prevCanvas.height);
        this.previewRaf = requestAnimationFrame(loop);
      };
      this.previewRaf = requestAnimationFrame(loop);
    }

    this.overlayWrap.querySelectorAll<HTMLButtonElement>('[data-shoptab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.shopTab = btn.dataset.shoptab as typeof this.shopTab;
        this.renderOverlay(save);
      });
    });
    this.overlayWrap.querySelectorAll<HTMLButtonElement>('[data-upg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.handlers.onBuyUpgrade(btn.dataset.upg as UpgradeKey)) {
          audioJuice.playCoin();
          this.renderOverlay(save);
        }
      });
    });
    this.overlayWrap.querySelectorAll<HTMLButtonElement>('[data-skin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.handlers.onSelectOrBuySkin(btn.dataset.skin!)) {
          audioJuice.playCoin();
          this.renderOverlay(save);
        }
      });
    });
    this.overlayWrap.querySelectorAll<HTMLButtonElement>('[data-hat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.handlers.onSelectOrBuyHat(btn.dataset.hat as HatId)) {
          audioJuice.playCoin();
          this.renderOverlay(save);
        }
      });
    });
    this.overlayWrap.querySelectorAll<HTMLButtonElement>('[data-trail]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.handlers.onSelectOrBuyTrail(btn.dataset.trail as TrailId)) {
          audioJuice.playCoin();
          this.renderOverlay(save);
        }
      });
    });
    this.overlayWrap.querySelector('#cc-back')!.addEventListener('click', () => {
      this.activeModal = 'none';
      this.renderOverlay(save);
    });
  }

  private esc(s: string): string {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
  }
}

export type { MutatorId };
