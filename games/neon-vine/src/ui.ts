import { audioJuice } from '../../../shared/audioJuice';
import {
  DAILY_REWARD_LADDER,
  getDailyBonusStatus,
} from '../../../shared/dailyBonus';
import {
  getRankTier,
  getUtcDateKey,
  type BoardKind,
  type OnlineLeaderboard,
} from '../../../shared/leaderboard';
import {
  BIO_UPGRADES,
  CYBER_SKINS,
  NEON_TIERS,
  POD_BUFFS,
  getBioUpgradeCost,
  getMissionScoreMultiplier,
  type BioUpgradeKey,
  type NeonSave,
} from './config';
import type { NeonRunSummary, NeonVineEngine } from './engine';

export interface NeonUiHandlers {
  onPlay: (board: BoardKind) => void;
  onRevive: () => void;
  onDoubleSpores: () => Promise<boolean>;
  onOpenPod: () => { spores: number; unlockedSkin?: string };
  onClaimDaily: () => { claimed: boolean; day: number; amount: number };
  onBuyUpgrade: (key: BioUpgradeKey) => boolean;
  onSelectOrBuySkin: (skinId: string) => boolean;
  onToggleMute: () => boolean;
  onTogglePause: () => void;
  onResume: () => void;
  onRestartFromPause: () => void;
  onQuitToLobby: () => void;
  onRename: (name: string) => void;
  onDpadDir: (dx: number, dy: number) => void;
}

const NV_SVG = {
  lotus: `<svg viewBox="0 0 64 48" width="60" height="44" fill="none"><path d="M32 5L40 23L32 39L24 23L32 5Z" fill="url(#nvL1)" stroke="#70f8ff" stroke-width="1.6"/><path d="M32 39L14 14L20 34L32 39Z" fill="url(#nvL2)" stroke="#30ff9f" stroke-width="1.4"/><path d="M32 39L50 14L44 34L32 39Z" fill="url(#nvL2)" stroke="#30ff9f" stroke-width="1.4"/><path d="M32 39L5 25L16 40L32 39Z" fill="rgba(48,255,159,0.28)" stroke="#30ff9f" stroke-width="1.2"/><path d="M32 39L59 25L48 40L32 39Z" fill="rgba(48,255,159,0.28)" stroke="#30ff9f" stroke-width="1.2"/><circle cx="32" cy="24" r="4" fill="#ffffff"/><defs><linearGradient id="nvL1" x1="32" y1="5" x2="32" y2="39" gradientUnits="userSpaceOnUse"><stop stop-color="#ff5eb5"/><stop offset="1" stop-color="#5bf7ff"/></linearGradient><linearGradient id="nvL2" x1="32" y1="14" x2="32" y2="39" gradientUnits="userSpaceOnUse"><stop stop-color="#30ff9f" stop-opacity="0.9"/><stop offset="1" stop-color="#0b6b5c" stop-opacity="0.5"/></linearGradient></defs></svg>`,
  spore: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><polygon points="12,2 20,7 20,17 12,22 4,17 4,7" fill="rgba(48,255,159,0.2)" stroke="#30ff9f" stroke-width="2"/><polygon points="12,6.5 16,9.5 16,14.5 12,17.5 8,14.5 8,9.5" fill="#30ff9f"/></svg>`,
  hexRank: `<svg viewBox="0 0 28 28" width="24" height="24" fill="none"><polygon points="14,2 25,8 25,20 14,26 3,20 3,8" fill="rgba(4,16,24,0.9)" stroke="currentColor" stroke-width="2.2"/><polygon points="14,7.5 19.5,11 19.5,17 14,20.5 8.5,17 8.5,11" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1.4"/></svg>`,
  trophy: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M7 4h10v6a5 5 0 01-10 0V4z" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.2"/><path d="M7 6H4v3a3 3 0 003 3M17 6h3v3a3 3 0 01-3 3M12 15v5M8 20h8" stroke="currentColor" stroke-width="2" stroke-linecap="square"/></svg>`,
  helix: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M6 3c0 5 12 5 12 10s-12 5-12 8M18 3c0 5-12 5-12 10s12 5 12 8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M8 7h8M8 17h8" stroke="#5bf7ff" stroke-width="1.8"/></svg>`,
  pod: `<svg viewBox="0 0 28 28" width="22" height="22" fill="none"><polygon points="14,2 24,8 24,20 14,26 4,20 4,8" fill="rgba(194,112,255,0.22)" stroke="#c270ff" stroke-width="2"/><circle cx="14" cy="14" r="4.5" fill="#5bf7ff"/></svg>`,
  play: `<svg viewBox="0 0 20 20" width="18" height="18" fill="none"><polygon points="5,3 17,10 5,17" fill="currentColor"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><polygon points="13,2 4,14 11,14 10,22 20,10 13,10" fill="currentColor"/></svg>`,
  shield: `<svg viewBox="0 0 20 20" width="14" height="14" fill="none"><polygon points="10,2 18,6 16,15 10,19 4,15 2,6" fill="#5bf7ff" fill-opacity="0.35" stroke="#5bf7ff" stroke-width="1.8"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M4 9h4l5-4v14l-5-4H4V9z" fill="#30ff9f"/><path d="M16.5 8.5a4.5 4.5 0 010 7M19 6a8 8 0 010 12" stroke="#5bf7ff" stroke-width="2"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M4 9h4l5-4v14l-5-4H4V9z" fill="#5a7a84"/><path d="M16 9l5 6M21 9l-5 6" stroke="#ff3d6e" stroke-width="2.2"/></svg>`,
  close: `<svg viewBox="0 0 20 20" width="16" height="16" fill="none"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" stroke-width="2.4"/></svg>`,
  pause: `<svg viewBox="0 0 20 20" width="16" height="16" fill="none"><rect x="4.5" y="3.5" width="3.8" height="13" fill="#5bf7ff"/><rect x="11.7" y="3.5" width="3.8" height="13" fill="#5bf7ff"/></svg>`,
  gift: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><rect x="3" y="10" width="18" height="11" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.16"/><rect x="2" y="6.5" width="20" height="4" stroke="currentColor" stroke-width="2"/><path d="M12 6.5V21" stroke="#ffd84d" stroke-width="2"/><path d="M12 6.5c-1.8-3-5-3-5-1s3 1 5 1zm0 0c1.8-3 5-3 5-1s-3 1-5 1z" stroke="#ff4fd8" stroke-width="1.8"/></svg>`,
  restart: `<svg viewBox="0 0 20 20" width="16" height="16" fill="none"><path d="M3.5 10a6.5 6.5 0 102-4.6L3.5 7.5" stroke="currentColor" stroke-width="2" stroke-linecap="square"/><path d="M3.5 3.5V7.5H7.5" stroke="currentColor" stroke-width="2"/></svg>`,
  home: `<svg viewBox="0 0 20 20" width="16" height="16" fill="none"><path d="M3 9.5L10 3.5l7 6V17h-4.5v-4.5h-5V17H3V9.5z" stroke="currentColor" stroke-width="2" fill="currentColor" fill-opacity="0.15"/></svg>`,
};

export class NeonVineUI {
  private readonly root: HTMLElement;
  private readonly leaderboard: OnlineLeaderboard;
  private readonly handlers: NeonUiHandlers;

  private selectedBoard: BoardKind = 'global';
  private activeModal: 'none' | 'leaderboard' | 'shop' | 'daily' | 'pause' = 'none';
  private lbTab: BoardKind = 'global';
  private lastSummary: NeonRunSummary | null = null;
  private sporesDoubled = false;
  private podOpened = false;
  private podShaking = false;
  private podRewardText = '';
  private toastTimer = 0;
  private mutedState = false;
  private displayScore = 0;
  private scorePunch = 0;
  private summaryTallyRaf = 0;

  private hudWrap!: HTMLElement;
  private scoreEl!: HTMLElement;
  private comboEl!: HTMLElement;
  private comboPipsEl!: HTMLElement;
  private stageEl!: HTMLElement;
  private shieldsEl!: HTMLElement;
  private rivalTextEl!: HTMLElement;
  private rivalRankEl!: HTMLElement;
  private rivalFillEl!: HTMLElement;
  private buffEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private overlayWrap!: HTMLElement;
  private muteBtn!: HTMLButtonElement;
  private pauseBtn!: HTMLButtonElement;
  private overclockBtn!: HTMLButtonElement;
  private dpadWrap!: HTMLElement;

  constructor(root: HTMLElement, leaderboard: OnlineLeaderboard, handlers: NeonUiHandlers) {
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
        --nv-disp: 'Orbitron', 'Chakra Petch', sans-serif;
        --nv-ui: 'Chakra Petch', 'Segoe UI', system-ui, sans-serif;
        --nv-em: #30ff9f;
        --nv-cy: #5bf7ff;
        --nv-mg: #ff4fd8;
        --nv-gd: #ffd84d;
        --nv-bg: rgba(5, 16, 24, 0.9);
      }

      /* === CHAMFERED HARD-SURFACE FUI FRAMES === */
      .nv-cut {
        clip-path: polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px);
      }
      .nv-cut-sm {
        clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px);
      }
      .nv-frame {
        position: relative;
        padding: 1.5px;
        background: linear-gradient(135deg, var(--nv-em), rgba(91,247,255,0.45) 55%, var(--nv-mg));
        clip-path: polygon(13px 0, 100% 0, 100% calc(100% - 13px), calc(100% - 13px) 100%, 0 100%, 0 13px);
        filter: drop-shadow(0 0 14px rgba(48, 255, 159, 0.16));
      }
      .nv-frame-inner {
        background:
          repeating-linear-gradient(-45deg, rgba(48,255,159,0.028) 0 2px, transparent 2px 9px),
          linear-gradient(165deg, rgba(8, 24, 34, 0.94), rgba(4, 12, 19, 0.96));
        clip-path: polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px);
        color: #e9fff7;
      }

      /* === CHAMFERED CYBER BUTTONS === */
      .nv-fui-btn {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        border: none;
        padding: 11px 18px;
        font-family: var(--nv-disp);
        font-weight: 700;
        font-size: 13px;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        cursor: pointer;
        color: #e9fff7;
        background: linear-gradient(135deg, rgba(16, 46, 58, 0.94), rgba(7, 22, 32, 0.96));
        clip-path: polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px);
        box-shadow: inset 0 0 0 1.5px rgba(91, 247, 255, 0.55);
        transition: transform 0.1s ease, filter 0.14s ease;
        overflow: hidden;
      }
      .nv-fui-btn:hover:not(:disabled) {
        filter: brightness(1.18) drop-shadow(0 0 12px rgba(91, 247, 255, 0.45));
        transform: translateY(-1px);
      }
      .nv-fui-btn:active:not(:disabled) { transform: scale(0.97); }
      .nv-fui-btn:disabled { opacity: 0.38; cursor: default; }

      .nv-fui-primary {
        background: linear-gradient(120deg, #27f296 0%, #3be8f5 100%);
        color: #03151c;
        box-shadow: none;
        filter: drop-shadow(0 0 20px rgba(48, 255, 159, 0.45));
      }
      .nv-fui-primary::after {
        content: '';
        position: absolute;
        top: -10%;
        left: -60%;
        width: 40%;
        height: 120%;
        background: linear-gradient(90deg, transparent, rgba(255,255,255,0.65), transparent);
        transform: skewX(-24deg);
        animation: nvScan 3s infinite ease-in-out;
      }
      @keyframes nvScan {
        0%, 60% { left: -60%; }
        100% { left: 135%; }
      }
      .nv-fui-mag {
        background: linear-gradient(125deg, #c235d9, #7538f5);
        color: #ffffff;
        box-shadow: inset 0 0 0 1.5px rgba(255, 158, 236, 0.65);
      }
      .nv-fui-gold {
        background: linear-gradient(125deg, #ffb703, #ffe05c);
        color: #171000;
        box-shadow: none;
      }

      /* === TACTICAL LIVE HUD === */
      .nv-hud {
        position: fixed;
        inset: 0;
        pointer-events: none;
        padding: 12px 16px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
      }
      .nv-hud-top {
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        align-items: start;
        gap: 12px;
      }
      .nv-hud-left { display: flex; align-items: stretch; gap: 8px; }
      .nv-hud-right { justify-self: end; display: flex; align-items: center; gap: 8px; }

      .nv-score-mod {
        pointer-events: auto;
        padding: 6px 14px 7px;
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 144px;
      }
      .nv-score-row { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
      .nv-score-val {
        font-family: var(--nv-disp);
        font-size: 22px;
        font-weight: 900;
        color: #ffffff;
        font-variant-numeric: tabular-nums;
        text-shadow: 0 0 12px rgba(48,255,159,0.5);
        display: inline-block;
        transform-origin: left center;
      }
      .nv-contracts-frame {
        margin-top: 8px;
        max-width: 270px;
      }
      .nv-contracts {
        pointer-events: auto;
        padding: 8px 11px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .nv-contract-row {
        display: flex;
        flex-direction: column;
        gap: 3px;
        font-size: 11px;
        font-weight: 700;
        color: #c8fff0;
      }
      .nv-contract-top {
        display: flex;
        justify-content: space-between;
        gap: 8px;
      }
      .nv-mult-pill {
        font-family: var(--nv-disp);
        font-size: 10px;
        color: #03151c;
        background: var(--nv-gd);
        padding: 2px 6px;
        clip-path: polygon(4px 0, 100% 0, calc(100% - 4px) 100%, 0 100%);
      }
      .nv-combo-tag {
        font-family: var(--nv-disp);
        font-size: 12px;
        font-weight: 900;
        color: var(--nv-mg);
        letter-spacing: 0.08em;
      }
      .nv-pips { display: grid; grid-template-columns: repeat(10, 1fr); gap: 3px; }
      .nv-pip {
        height: 5px;
        background: rgba(255, 255, 255, 0.1);
        transform: skewX(-18deg);
        transition: background 0.12s ease, box-shadow 0.12s ease;
      }
      .nv-pip.on { background: var(--nv-em); box-shadow: 0 0 6px var(--nv-em); }
      .nv-pip.hot { background: var(--nv-mg); box-shadow: 0 0 8px var(--nv-mg); }
      .nv-pip.max { background: var(--nv-gd); box-shadow: 0 0 8px var(--nv-gd); }

      .nv-intercept {
        min-width: 245px;
        max-width: 340px;
        padding: 7px 14px 8px;
      }
      .nv-int-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #a8f8ff;
        margin-bottom: 5px;
      }
      .nv-rank-chip {
        font-family: var(--nv-disp);
        font-size: 11px;
        color: #04151e;
        background: var(--nv-cy);
        padding: 1px 7px;
        clip-path: polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%);
      }
      .nv-seg-track {
        height: 7px;
        background: rgba(255,255,255,0.07);
        border: 1px solid rgba(91, 247, 255, 0.35);
        overflow: hidden;
      }
      .nv-seg-fill {
        height: 100%;
        background: repeating-linear-gradient(-55deg, #30ff9f 0 9px, #5bf7ff 9px 18px);
        box-shadow: 0 0 12px rgba(48,255,159,0.5);
        transition: width 0.15s ease;
      }

      .nv-stage-mod {
        pointer-events: auto;
        padding: 7px 13px;
        display: flex;
        align-items: center;
        gap: 9px;
        font-family: var(--nv-disp);
        font-size: 12px;
        letter-spacing: 0.1em;
        color: var(--nv-em);
      }
      .nv-icon-sq {
        pointer-events: auto;
        width: 38px;
        height: 38px;
        border: none;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: rgba(7, 22, 32, 0.92);
        box-shadow: inset 0 0 0 1.5px rgba(48, 255, 159, 0.5);
      }

      .nv-buff-bar {
        align-self: center;
        margin-top: 6px;
        padding: 6px 18px;
        background: rgba(6, 16, 26, 0.94);
        border-left: 4px solid var(--nv-mg);
        border-right: 4px solid var(--nv-mg);
        color: #ffffff;
        font-family: var(--nv-disp);
        font-size: 12px;
        letter-spacing: 0.12em;
        box-shadow: 0 0 22px rgba(194, 112, 255, 0.35);
        display: none;
      }

      .nv-toast {
        position: fixed;
        top: 84px;
        left: 50%;
        transform: translateX(-50%) translateY(-8px);
        background: rgba(5, 18, 28, 0.96);
        color: var(--nv-cy);
        border-top: 2px solid var(--nv-em);
        border-bottom: 2px solid var(--nv-em);
        padding: 8px 22px;
        font-family: var(--nv-disp);
        font-size: 13px;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        box-shadow: 0 0 26px rgba(48, 255, 159, 0.35);
        opacity: 0;
        transition: all 0.2s ease;
        pointer-events: none;
        z-index: 50;
      }
      .nv-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

      /* Touch-only mobile controls */
      .nv-mobile-bar {
        position: fixed;
        bottom: 14px;
        left: 16px;
        right: 16px;
        display: none;
        justify-content: space-between;
        align-items: flex-end;
        pointer-events: none;
        z-index: 15;
      }
      .nv-oc-btn {
        pointer-events: auto;
        width: 74px;
        height: 74px;
        border: 2px solid var(--nv-gd);
        background: radial-gradient(circle, rgba(255,216,77,0.22), rgba(5,16,24,0.92));
        color: var(--nv-gd);
        font-family: var(--nv-disp);
        font-size: 10px;
        letter-spacing: 0.08em;
        cursor: pointer;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 3px;
      }
      .nv-dpad { pointer-events: auto; display: grid; grid-template-columns: repeat(3, 44px); grid-template-rows: repeat(3, 44px); gap: 5px; }
      .nv-dpad button {
        border: 1.5px solid rgba(48,255,159,0.55);
        background: rgba(6, 20, 28, 0.88);
        color: var(--nv-em);
        font-size: 16px;
        font-weight: 700;
        cursor: pointer;
      }

      /* === OPEN PERIMETER CYBER-BOTANICAL LOBBY === */
      .nv-lobby {
        position: fixed;
        inset: 0;
        pointer-events: none;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 16px 20px 20px;
        background: radial-gradient(circle at 50% 45%, rgba(4, 14, 22, 0.12) 25%, rgba(2, 8, 14, 0.72) 100%);
        z-index: 20;
      }
      .nv-lobby-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 12px;
      }
      .nv-op-box {
        pointer-events: auto;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 7px 14px 7px 10px;
      }
      .nv-handle-input {
        border: none;
        background: transparent;
        color: #ffffff;
        font-family: var(--nv-disp);
        font-size: 14px;
        letter-spacing: 0.08em;
        width: 140px;
        outline: none;
      }
      .nv-handle-input:focus { border-bottom: 1.5px solid var(--nv-cy); }
      .nv-micro {
        font-size: 10px;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: #79cfbe;
      }
      .nv-res-row { pointer-events: auto; display: flex; align-items: center; gap: 10px; }
      .nv-spore-readout {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 8px 14px;
        font-family: var(--nv-disp);
        font-size: 15px;
        color: var(--nv-em);
      }

      .nv-hero {
        align-self: center;
        text-align: center;
        pointer-events: none;
        display: flex;
        flex-direction: column;
        align-items: center;
      }
      .nv-hero-crest {
        filter: drop-shadow(0 0 18px rgba(48, 255, 159, 0.55));
        margin-bottom: 4px;
      }
      .nv-wordmark {
        margin: 0;
        font-family: var(--nv-disp);
        font-weight: 900;
        font-size: clamp(40px, 7.2vw, 68px);
        line-height: 0.96;
        letter-spacing: 0.12em;
        color: #ffffff;
        text-shadow: 0 0 28px rgba(48, 255, 159, 0.45), 0 0 6px rgba(91, 247, 255, 0.55);
      }
      .nv-wordmark span {
        color: var(--nv-em);
        text-shadow: 0 0 28px rgba(48, 255, 159, 0.75);
      }
      .nv-tagline {
        margin-top: 8px;
        padding: 4px 16px;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.24em;
        text-transform: uppercase;
        color: var(--nv-cy);
        border-left: 2px solid var(--nv-mg);
        border-right: 2px solid var(--nv-mg);
        background: rgba(5, 16, 24, 0.72);
      }

      .nv-lobby-bottom {
        display: flex;
        justify-content: space-between;
        align-items: flex-end;
        gap: 16px;
        flex-wrap: wrap;
      }
      .nv-dock-left {
        pointer-events: auto;
        display: flex;
        align-items: flex-end;
        gap: 10px;
        flex-wrap: wrap;
      }
      .nv-dock-tile {
        padding: 10px 15px;
        min-width: 108px;
        flex-direction: column;
        gap: 4px;
        font-size: 11px;
      }
      .nv-pod-dock {
        min-width: 132px;
        padding: 10px 14px;
        flex-direction: column;
        gap: 5px;
        font-size: 11px;
      }
      .nv-dock-right {
        pointer-events: auto;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 10px;
      }
      .nv-proto-switch {
        display: inline-flex;
        gap: 4px;
        padding: 4px;
        background: rgba(5, 16, 24, 0.9);
        border: 1.5px solid rgba(91, 247, 255, 0.45);
      }
      .nv-proto-btn {
        border: none;
        padding: 7px 14px;
        font-family: var(--nv-disp);
        font-size: 11px;
        letter-spacing: 0.1em;
        color: #7cc9c4;
        background: transparent;
        cursor: pointer;
      }
      .nv-proto-btn.active {
        background: linear-gradient(90deg, var(--nv-em), var(--nv-cy));
        color: #03151c;
        font-weight: 900;
      }
      .nv-deploy-cta {
        padding: 16px 38px;
        font-size: 18px;
        letter-spacing: 0.14em;
        min-width: 248px;
      }

      /* === CHAMFERED MODALS (SUMMARY / LEADERBOARD / BIO-LAB) === */
      .nv-modal-bg {
        position: fixed;
        inset: 0;
        pointer-events: auto;
        background: rgba(2, 8, 14, 0.76);
        backdrop-filter: blur(6px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        z-index: 30;
      }
      .nv-modal-frame { width: min(470px, 95vw); max-height: 90vh; }
      .nv-modal-body { padding: 18px 20px 20px; max-height: 86vh; overflow-y: auto; }
      .nv-modal-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding-bottom: 12px;
        margin-bottom: 12px;
        border-bottom: 1px solid rgba(48, 255, 159, 0.25);
      }
      .nv-modal-title {
        display: inline-flex;
        align-items: center;
        gap: 9px;
        font-family: var(--nv-disp);
        font-size: 17px;
        letter-spacing: 0.12em;
        color: var(--nv-cy);
      }
      .nv-stat-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 12px 0; }
      .nv-stat-cell {
        background: rgba(3, 12, 18, 0.85);
        border: 1px solid rgba(48, 255, 159, 0.32);
        padding: 9px 6px;
        text-align: center;
      }
      .nv-stat-cell b { display: block; font-family: var(--nv-disp); font-size: 20px; color: #ffffff; }
      .nv-stat-cell span { font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; color: #7ac9bd; }

      .nv-pod-card {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 14px;
        margin: 10px 0 12px;
        background: linear-gradient(120deg, rgba(130, 44, 210, 0.25), rgba(10, 26, 38, 0.9));
        border-left: 3px solid var(--nv-mg);
        border-right: 3px solid var(--nv-cy);
      }
      .nv-shake { animation: nvPulse 0.14s infinite; }
      @keyframes nvPulse {
        0% { transform: rotate(-10deg) scale(1.06); }
        50% { transform: rotate(10deg) scale(1.2); }
        100% { transform: rotate(-10deg) scale(1.06); }
      }

      .nv-lb-list { max-height: 295px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; margin-top: 10px; }
      .nv-lb-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 8px 12px;
        background: rgba(4, 15, 22, 0.88);
        border-left: 3px solid rgba(91, 247, 255, 0.45);
        font-size: 13px;
        font-weight: 700;
      }
      .nv-lb-row.top1 { border-left-color: var(--nv-gd); background: rgba(255, 216, 77, 0.08); }
      .nv-lb-row.me { border-left-color: var(--nv-em); background: rgba(48, 255, 159, 0.15); color: #fff6a6; }
      .nv-lb-rank {
        font-family: var(--nv-disp);
        font-size: 12px;
        color: var(--nv-cy);
        min-width: 34px;
        display: inline-block;
      }
      .nv-lab-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 8px; }
      .nv-lab-card {
        background: rgba(4, 15, 22, 0.88);
        border: 1px solid rgba(91, 247, 255, 0.28);
        padding: 10px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 8px;
      }
      .nv-swatch {
        width: 22px;
        height: 22px;
        clip-path: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%);
        display: inline-block;
        flex-shrink: 0;
      }

      .nv-hud-btns { display: inline-flex; align-items: center; gap: 6px; }
      .nv-daily-dot {
        position: absolute;
        top: 3px;
        right: 5px;
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background: var(--nv-gd);
        box-shadow: 0 0 10px var(--nv-gd);
        animation: nvBlink 1.1s infinite ease-in-out;
      }
      @keyframes nvBlink {
        0%, 100% { transform: scale(1); opacity: 1; }
        50% { transform: scale(1.35); opacity: 0.7; }
      }
      .nv-daily-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 8px;
        margin: 12px 0 14px;
      }
      .nv-day-cell {
        background: rgba(4, 15, 22, 0.9);
        border: 1px solid rgba(91, 247, 255, 0.3);
        padding: 8px 4px;
        text-align: center;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 3px;
      }
      .nv-day-cell.day7 { grid-column: span 2; border-color: var(--nv-gd); background: rgba(255, 216, 77, 0.1); }
      .nv-day-cell.claimed { opacity: 0.55; border-color: rgba(48, 255, 159, 0.35); }
      .nv-day-cell.today {
        border: 1.5px solid var(--nv-em);
        background: rgba(48, 255, 159, 0.16);
        box-shadow: 0 0 14px rgba(48, 255, 159, 0.25);
      }
      .nv-day-amt { font-family: var(--nv-disp); font-size: 14px; color: #ffffff; }
      .nv-day-st { font-size: 9px; letter-spacing: 0.1em; color: var(--nv-em); font-weight: 700; }

      .nv-dpad button, .nv-oc-btn { touch-action: none; user-select: none; -webkit-user-select: none; }

      @media (max-width: 680px) {
        .nv-hud { padding: max(8px, env(safe-area-inset-top)) 10px max(12px, env(safe-area-inset-bottom)); }
        .nv-hud-top { grid-template-columns: 1fr auto; gap: 6px; align-items: center; }
        .nv-hud-left { grid-column: 1; grid-row: 1; }
        .nv-hud-right { grid-column: 2; grid-row: 1; justify-self: end; gap: 5px; }
        .nv-intercept-wrap { grid-column: 1 / -1; grid-row: 2; width: 100%; }
        .nv-intercept { min-width: 0; max-width: none; width: 100%; box-sizing: border-box; padding: 5px 10px 6px; }
        .nv-score-mod { min-width: 112px; padding: 4px 10px 5px; }
        .nv-score-val { font-size: 18px; }
        .nv-stage-mod { padding: 5px 8px; font-size: 10px; gap: 5px; }
        .nv-icon-sq { width: 34px; height: 34px; }
        .nv-mobile-bar { bottom: max(12px, env(safe-area-inset-bottom)); left: 12px; right: 12px; }
        .nv-oc-btn { width: 68px; height: 68px; }
        .nv-dpad { grid-template-columns: repeat(3, 46px); grid-template-rows: repeat(3, 46px); gap: 6px; }

        .nv-lobby { padding: max(10px, env(safe-area-inset-top)) 12px max(14px, env(safe-area-inset-bottom)); gap: 6px; }
        .nv-lobby-top { gap: 8px; align-items: flex-start; }
        .nv-op-box { padding: 5px 9px 5px 7px; gap: 7px; }
        .nv-handle-input { width: 96px; font-size: 12px; }
        .nv-spore-readout { padding: 6px 10px; font-size: 13px; gap: 5px; }
        .nv-contracts-frame { max-width: 100%; margin-top: 6px; }
        .nv-contracts { max-width: 100%; padding: 6px 10px; gap: 4px; }
        .nv-contract-row { font-size: 10px; }
        .nv-hero-crest svg { width: 42px; height: 30px; }
        .nv-wordmark { font-size: clamp(32px, 9.5vw, 48px); }
        .nv-tagline { font-size: 9.5px; letter-spacing: 0.16em; padding: 3px 10px; margin-top: 5px; }
        .nv-lobby-bottom { flex-direction: column-reverse; align-items: stretch; gap: 10px; }
        .nv-dock-left { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
        .nv-dock-tile, .nv-pod-dock { min-width: 0; padding: 8px 4px; font-size: 9.5px; letter-spacing: 0.05em; }
        .nv-dock-right { align-items: stretch; gap: 8px; }
        .nv-proto-switch { width: 100%; box-sizing: border-box; }
        .nv-proto-btn { flex: 1; padding: 6px 8px; font-size: 10.5px; }
        .nv-deploy-cta { width: 100%; padding: 13px 20px; font-size: 16px; min-width: 0; }
        .nv-daily-grid { grid-template-columns: repeat(3, 1fr); }
        .nv-day-cell.day7 { grid-column: span 3; }
        .nv-toast { top: 118px; font-size: 11px; padding: 6px 12px; max-width: 90vw; text-align: center; }
      }
    `;
    document.head.appendChild(style);
  }

  private buildShell(): void {
    this.hudWrap = document.createElement('div');
    this.hudWrap.className = 'nv-hud';
    this.hudWrap.style.display = 'none';
    this.hudWrap.innerHTML = `
      <div class="nv-hud-top">
        <div class="nv-hud-left">
          <div class="nv-frame">
            <div class="nv-frame-inner nv-score-mod">
              <div class="nv-score-row">
                <span id="nv-score" class="nv-score-val">0</span>
                <span id="nv-combo" class="nv-combo-tag">×1 CHAIN</span>
              </div>
              <div id="nv-pips" class="nv-pips">${Array.from({ length: 10 }, () => '<div class="nv-pip"></div>').join('')}</div>
            </div>
          </div>
        </div>

        <div class="nv-frame nv-intercept-wrap">
          <div class="nv-frame-inner nv-intercept">
            <div class="nv-int-row">
              <span id="nv-rival-text">INTERCEPT TARGET LOADING</span>
              <span id="nv-rival-rank" class="nv-rank-chip">#25</span>
            </div>
            <div class="nv-seg-track"><div id="nv-rival-fill" class="nv-seg-fill" style="width:0%"></div></div>
          </div>
        </div>

        <div class="nv-hud-right">
          <div class="nv-frame">
            <div class="nv-frame-inner nv-stage-mod">
              <span id="nv-stage">STG 01</span>
              <span id="nv-shields" style="display:inline-flex;gap:3px;"></span>
            </div>
          </div>
          <div class="nv-hud-btns">
            <button id="nv-pause" class="nv-icon-sq nv-cut-sm" title="Pause (Esc / P)" aria-label="Pause">${NV_SVG.pause}</button>
            <button id="nv-mute" class="nv-icon-sq nv-cut-sm" title="Toggle Sound" aria-label="Toggle Sound">${NV_SVG.soundOn}</button>
          </div>
        </div>
      </div>

      <div id="nv-buff" class="nv-buff-bar"></div>
      <div style="height:1px"></div>
    `;

    this.toastEl = document.createElement('div');
    this.toastEl.className = 'nv-toast';

    this.dpadWrap = document.createElement('div');
    this.dpadWrap.className = 'nv-mobile-bar';
    this.dpadWrap.innerHTML = `
      <button id="nv-oc" class="nv-oc-btn nv-cut-sm">${NV_SVG.bolt}<span>BOOST</span></button>
      <div class="nv-dpad">
        <div></div><button class="nv-cut-sm" data-dir="0,-1">▲</button><div></div>
        <button class="nv-cut-sm" data-dir="-1,0">◀</button><div></div><button class="nv-cut-sm" data-dir="1,0">▶</button>
        <div></div><button class="nv-cut-sm" data-dir="0,1">▼</button><div></div>
      </div>
    `;

    this.overlayWrap = document.createElement('div');

    this.root.append(this.hudWrap, this.toastEl, this.dpadWrap, this.overlayWrap);

    this.scoreEl = this.hudWrap.querySelector('#nv-score')!;
    this.comboEl = this.hudWrap.querySelector('#nv-combo')!;
    this.comboPipsEl = this.hudWrap.querySelector('#nv-pips')!;
    this.stageEl = this.hudWrap.querySelector('#nv-stage')!;
    this.shieldsEl = this.hudWrap.querySelector('#nv-shields')!;
    this.rivalTextEl = this.hudWrap.querySelector('#nv-rival-text')!;
    this.rivalRankEl = this.hudWrap.querySelector('#nv-rival-rank')!;
    this.rivalFillEl = this.hudWrap.querySelector('#nv-rival-fill')!;
    this.buffEl = this.hudWrap.querySelector('#nv-buff')!;
    this.muteBtn = this.hudWrap.querySelector('#nv-mute')!;
    this.pauseBtn = this.hudWrap.querySelector('#nv-pause')!;
    this.overclockBtn = this.dpadWrap.querySelector('#nv-oc')!;

    this.pauseBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.pauseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.handlers.onTogglePause();
    });
    this.muteBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.muteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.mutedState = this.handlers.onToggleMute();
      this.muteBtn.innerHTML = this.mutedState ? NV_SVG.soundOff : NV_SVG.soundOn;
    });

    this.dpadWrap.querySelectorAll<HTMLButtonElement>('[data-dir]').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        audioJuice.unlock();
        const [dx, dy] = btn.dataset.dir!.split(',').map(Number);
        this.handlers.onDpadDir(dx, dy);
      });
    });
  }

  public getOverclockButton(): HTMLButtonElement {
    return this.overclockBtn;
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
      this.scoreEl.style.transform = `scale(${(1 + this.scorePunch * 0.34).toFixed(3)})`;
    } else if (this.scorePunch !== 0) {
      this.scorePunch = 0;
      this.scoreEl.style.transform = 'scale(1)';
    }
  }

  public syncLiveHud(engine: NeonVineEngine): void {
    const playing = engine.mode === 'playing';
    this.hudWrap.style.display = playing ? 'flex' : 'none';
    const isTouchOrPortrait =
      window.matchMedia('(pointer: coarse)').matches ||
      (navigator.maxTouchPoints > 0 && window.innerWidth <= 760) ||
      (window.innerWidth <= 680 && window.innerHeight > window.innerWidth);
    this.dpadWrap.style.display = playing && isTouchOrPortrait ? 'flex' : 'none';
    if (!playing) {
      this.displayScore = 0;
      return;
    }

    // Balatro-style asymptotic rolling score + scale punch on score jumps!
    if (engine.score < this.displayScore) {
      this.displayScore = engine.score;
    } else if (engine.score > this.displayScore) {
      const delta = engine.score - this.displayScore;
      this.displayScore = Math.min(engine.score, this.displayScore + Math.max(1, Math.ceil(delta * 0.38)));
      if (delta >= 20) this.scorePunch = Math.min(1, this.scorePunch + 0.65);
    }
    this.scoreEl.textContent = String(Math.floor(this.displayScore));
    this.comboEl.textContent = engine.combo >= 2 ? `×${engine.combo} CHAIN` : '×1';
    this.comboEl.style.color = engine.combo >= 7 ? '#ffd84d' : engine.combo >= 4 ? '#ff4fd8' : '#5bf7ff';

    const pips = this.comboPipsEl.children;
    for (let i = 0; i < pips.length; i++) {
      const lit = i < engine.combo;
      pips[i].className = lit ? (i >= 7 ? 'nv-pip max' : i >= 4 ? 'nv-pip hot' : 'nv-pip on') : 'nv-pip';
    }

    this.stageEl.textContent = `STG 0${engine.stage}`;
    this.shieldsEl.innerHTML = Array.from({ length: engine.shieldsRemaining }, () => NV_SVG.shield).join('');

    const next = this.leaderboard.getNextRival(engine.board, engine.score);
    this.rivalRankEl.textContent = `#${next.currentRank}`;
    if (next.rival) {
      this.rivalTextEl.textContent = `${next.pointsNeeded} PTS TO PASS ${next.rival.name}`;
      this.rivalFillEl.style.width = `${Math.round(next.progressToRival * 100)}%`;
    } else {
      this.rivalTextEl.textContent = `APEX LEADER // #1 ${engine.board.toUpperCase()}`;
      this.rivalFillEl.style.width = '100%';
    }

    if (engine.activeBuff) {
      const def = POD_BUFFS[engine.activeBuff.id];
      this.buffEl.style.display = 'inline-block';
      this.buffEl.style.borderColor = def.color;
      this.buffEl.textContent = `${def.label} // ${engine.activeBuff.remaining.toFixed(1)}S`;
    } else if (engine.overclockHeld) {
      this.buffEl.style.display = 'inline-block';
      this.buffEl.style.borderColor = '#ffd84d';
      this.buffEl.textContent = 'OVERCLOCK ACTIVE // 1.5× SCORE';
    } else {
      this.buffEl.style.display = 'none';
    }
  }

  public showTitle(save: NeonSave): void {
    this.lastSummary = null;
    this.activeModal = 'none';
    this.overlayWrap.style.display = 'block';
    this.renderOverlay(save);
  }

  public showGameOver(summary: NeonRunSummary, save: NeonSave): void {
    this.lastSummary = summary;
    this.sporesDoubled = false;
    this.podOpened = false;
    this.podShaking = false;
    this.podRewardText = '';
    this.activeModal = 'none';
    this.overlayWrap.style.display = 'block';
    this.renderOverlay(save);
  }

  public showPause(save: NeonSave): void {
    this.activeModal = 'pause';
    this.overlayWrap.style.display = 'block';
    this.renderOverlay(save);
  }

  public closeSubModal(save: NeonSave): boolean {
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

  public renderOverlay(save: NeonSave): void {
    if (this.activeModal === 'pause') {
      this.renderPauseModal(save);
      return;
    }
    if (this.activeModal === 'daily') {
      this.renderDailyModal(save);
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
      this.renderCommandLobby(save);
    }
  }

  private renderCommandLobby(save: NeonSave): void {
    const tier = getRankTier(save.bestScore, NEON_TIERS);
    const podPct = Math.min(100, Math.round(save.podCharge));
    const podReady = podPct >= 100;
    const mult = getMissionScoreMultiplier(save.missionsCompleted).toFixed(1);
    const daily = getDailyBonusStatus(save);

    this.overlayWrap.innerHTML = `
      <div class="nv-lobby">
        <div>
          <div class="nv-lobby-top">
            <div class="nv-frame">
              <div class="nv-frame-inner nv-op-box">
                <div style="color:${tier.color};display:inline-flex">${NV_SVG.hexRank}</div>
                <div>
                  <input id="nv-name" class="nv-handle-input" maxlength="16" value="${this.esc(this.leaderboard.playerName)}" aria-label="Operator Handle" />
                  <div class="nv-micro" style="color:${tier.color}">${tier.label} // PEAK ${save.bestScore}</div>
                </div>
              </div>
            </div>

            <div class="nv-res-row" style="align-self:flex-start;">
              <div class="nv-frame">
                <div class="nv-frame-inner nv-spore-readout">${NV_SVG.spore}<span>${save.spores}</span></div>
              </div>
              <button id="nv-lobby-mute" class="nv-icon-sq nv-cut-sm" title="Toggle Sound" aria-label="Toggle Sound">${this.mutedState ? NV_SVG.soundOff : NV_SVG.soundOn}</button>
            </div>
          </div>

          <div class="nv-frame nv-contracts-frame">
            <div class="nv-frame-inner nv-contracts">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span class="nv-micro">ACTIVE CONTRACTS</span>
                <span class="nv-mult-pill">SCORE ×${mult}</span>
              </div>
              ${save.missions
                .slice(0, 3)
                .map((m) => {
                  const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
                  return `<div class="nv-contract-row">
                    <div class="nv-contract-top"><span>${this.esc(m.label)}</span><span style="color:var(--nv-em)">${m.progress}/${m.target}</span></div>
                    <div class="nv-seg-track" style="height:4px;"><div class="nv-seg-fill" style="width:${pct}%"></div></div>
                  </div>`;
                })
                .join('')}
            </div>
          </div>
        </div>

        <div class="nv-hero">
          <div class="nv-hero-crest">${NV_SVG.lotus}</div>
          <h1 class="nv-wordmark">NEON <span>VINE</span></h1>
          <div class="nv-tagline">CYBER-BOTANICAL GRID // ONLINE RANKS</div>
        </div>

        <div class="nv-lobby-bottom">
          <div class="nv-dock-left">
            <button id="nv-daily" class="nv-fui-btn ${daily.canClaim ? 'nv-fui-gold' : ''} nv-dock-tile">
              ${daily.canClaim ? '<span class="nv-daily-dot"></span>' : ''}
              <span class="${daily.canClaim ? 'nv-shake' : ''}" style="color:${daily.canClaim ? '#171000' : 'var(--nv-em)'};display:inline-flex">${NV_SVG.gift}</span>
              <span>${daily.canClaim ? `DAY ${daily.activeDay}!` : `DAY ${daily.activeDay} ✓`}</span>
            </button>
            <button id="nv-lb" class="nv-fui-btn nv-dock-tile">
              <span style="color:var(--nv-cy)">${NV_SVG.trophy}</span>
              <span>RANKS</span>
            </button>
            <button id="nv-shop" class="nv-fui-btn nv-dock-tile">
              <span style="color:var(--nv-mg)">${NV_SVG.helix}</span>
              <span>BIO-LAB</span>
            </button>
            <button id="nv-lobby-pod" class="nv-fui-btn ${podReady ? 'nv-fui-mag' : ''} nv-pod-dock">
              <span class="${podReady ? 'nv-shake' : ''}" style="display:inline-flex">${NV_SVG.pod}</span>
              <span>${podReady ? 'DECODE!' : `POD ${podPct}%`}</span>
              <div class="nv-seg-track" style="width:100%"><div class="nv-seg-fill" style="width:${podPct}%"></div></div>
            </button>
          </div>

          <div class="nv-dock-right">
            <div class="nv-proto-switch nv-cut-sm">
              <button data-board="global" class="nv-proto-btn ${this.selectedBoard === 'global' ? 'active' : ''}">GLOBAL GRID</button>
              <button data-board="daily" class="nv-proto-btn ${this.selectedBoard === 'daily' ? 'active' : ''}">DAILY ${getUtcDateKey().slice(5)}</button>
            </div>
            <button id="nv-play" class="nv-fui-btn nv-fui-primary nv-deploy-cta">
              ${NV_SVG.play}
              <span>DEPLOY VINE</span>
            </button>
          </div>
        </div>
      </div>
    `;

    const nameInput = this.overlayWrap.querySelector<HTMLInputElement>('#nv-name')!;
    nameInput.addEventListener('change', () => this.handlers.onRename(nameInput.value));

    this.overlayWrap.querySelector('#nv-lobby-mute')!.addEventListener('click', () => {
      this.mutedState = this.handlers.onToggleMute();
      this.muteBtn.innerHTML = this.mutedState ? NV_SVG.soundOff : NV_SVG.soundOn;
      this.renderOverlay(save);
    });
    this.overlayWrap.querySelectorAll<HTMLButtonElement>('[data-board]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedBoard = (btn.dataset.board as BoardKind) || 'global';
        this.renderOverlay(save);
      });
    });
    this.overlayWrap.querySelector('#nv-play')!.addEventListener('click', () => {
      this.handlers.onRename(nameInput.value);
      this.handlers.onPlay(this.selectedBoard);
    });
    this.overlayWrap.querySelector('#nv-daily')!.addEventListener('click', () => {
      this.activeModal = 'daily';
      this.renderOverlay(save);
    });
    this.overlayWrap.querySelector('#nv-lb')!.addEventListener('click', () => {
      this.lbTab = this.selectedBoard;
      this.activeModal = 'leaderboard';
      this.renderOverlay(save);
    });
    this.overlayWrap.querySelector('#nv-shop')!.addEventListener('click', () => {
      this.activeModal = 'shop';
      this.renderOverlay(save);
    });
    this.overlayWrap.querySelector('#nv-lobby-pod')!.addEventListener('click', () => {
      if (save.podCharge < 100) {
        this.showToast(`CHARGE BIO-POD BY PLAYING (${podPct}%)`);
        return;
      }
      const res = this.handlers.onOpenPod();
      audioJuice.playCoin();
      this.showToast(
        res.unlockedSkin
          ? `UNLOCKED ${res.unlockedSkin} + ${res.spores} SPORES`
          : `HARVESTED +${res.spores} BONUS SPORES`,
      );
      this.renderOverlay(save);
    });
  }

  private renderPauseModal(save: NeonSave): void {
    const mult = getMissionScoreMultiplier(save.missionsCompleted).toFixed(1);
    this.overlayWrap.innerHTML = `
      <div class="nv-modal-bg">
        <div class="nv-frame nv-modal-frame">
          <div class="nv-frame-inner nv-modal-body">
            <div class="nv-modal-head">
              <div class="nv-modal-title">${NV_SVG.pause} <span>SYSTEM PAUSED</span></div>
              <span class="nv-mult-pill">SCORE ×${mult}</span>
            </div>

            <div style="margin-bottom:14px;">
              <div class="nv-micro" style="margin-bottom:6px;">ACTIVE CONTRACTS</div>
              ${save.missions
                .slice(0, 3)
                .map((m) => {
                  const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
                  return `<div class="nv-contract-row" style="margin-bottom:6px;">
                    <div class="nv-contract-top"><span>${this.esc(m.label)}</span><span style="color:var(--nv-em)">${m.progress}/${m.target}</span></div>
                    <div class="nv-seg-track" style="height:5px;"><div class="nv-seg-fill" style="width:${pct}%"></div></div>
                  </div>`;
                })
                .join('')}
            </div>

            <button id="nv-resume" class="nv-fui-btn nv-fui-primary" style="width:100%;padding:14px;font-size:15px;">
              ${NV_SVG.play} <span>RESUME (ESC)</span>
            </button>

            <div style="display:flex;gap:8px;margin-top:10px;">
              <button id="nv-pause-restart" class="nv-fui-btn nv-fui-gold" style="flex:1;font-size:11px;">
                ${NV_SVG.restart} RESTART
              </button>
              <button id="nv-pause-mute" class="nv-fui-btn" style="flex:1;font-size:11px;">
                ${this.mutedState ? NV_SVG.soundOff : NV_SVG.soundOn} ${this.mutedState ? 'AUDIO OFF' : 'AUDIO ON'}
              </button>
            </div>

            <button id="nv-pause-lobby" class="nv-fui-btn nv-fui-mag" style="width:100%;margin-top:10px;font-size:12px;">
              ${NV_SVG.home} RETURN TO LOBBY
            </button>
          </div>
        </div>
      </div>
    `;

    this.overlayWrap.querySelector('#nv-resume')!.addEventListener('click', () => {
      this.handlers.onResume();
    });
    this.overlayWrap.querySelector('#nv-pause-restart')!.addEventListener('click', () => {
      this.handlers.onRestartFromPause();
    });
    this.overlayWrap.querySelector('#nv-pause-mute')!.addEventListener('click', () => {
      this.mutedState = this.handlers.onToggleMute();
      this.muteBtn.innerHTML = this.mutedState ? NV_SVG.soundOff : NV_SVG.soundOn;
      this.renderOverlay(save);
    });
    this.overlayWrap.querySelector('#nv-pause-lobby')!.addEventListener('click', () => {
      this.handlers.onQuitToLobby();
    });
  }

  private renderDailyModal(save: NeonSave): void {
    const daily = getDailyBonusStatus(save);
    this.overlayWrap.innerHTML = `
      <div class="nv-modal-bg">
        <div class="nv-frame nv-modal-frame">
          <div class="nv-frame-inner nv-modal-body">
            <div class="nv-modal-head">
              <div class="nv-modal-title">${NV_SVG.gift} <span>DAILY SPORE DROP</span></div>
              <button id="nv-back" class="nv-icon-sq nv-cut-sm" style="color:#ff6b8f" aria-label="Close">${NV_SVG.close}</button>
            </div>
            <div class="nv-micro" style="text-align:center;">LOG IN DAILY TO ESCALATE YOUR 7-DAY SPORE STREAK</div>
            <div class="nv-daily-grid">
              ${DAILY_REWARD_LADDER.map((tier) => {
                const isClaimed = tier.day <= daily.completedDays;
                const isToday = daily.canClaim && tier.day === daily.activeDay;
                return `<div class="nv-day-cell nv-cut-sm ${tier.jackpot ? 'day7' : ''} ${isClaimed ? 'claimed' : ''} ${isToday ? 'today' : ''}">
                  <span class="nv-micro">${tier.label}${tier.jackpot ? ' ★' : ''}</span>
                  <span class="nv-day-amt">+${tier.amount}</span>
                  <span class="nv-day-st">${isClaimed ? 'CLAIMED ✓' : isToday ? 'READY' : 'SPORES'}</span>
                </div>`;
              }).join('')}
            </div>
            ${
              daily.canClaim
                ? `<button id="nv-claim-daily" class="nv-fui-btn nv-fui-primary" style="width:100%;padding:13px;font-size:15px;">
                    ${NV_SVG.spore} <span>CLAIM +${daily.todayReward.amount} SPORES</span>
                  </button>`
                : `<div style="text-align:center;padding:10px;background:rgba(48,255,159,0.1);border:1px solid rgba(48,255,159,0.4);font-size:12px;color:#b8fff0;">
                    DAY ${daily.activeDay} HARVESTED // RETURN TOMORROW FOR DAY ${daily.activeDay >= 7 ? 1 : daily.activeDay + 1}
                  </div>`
            }
          </div>
        </div>
      </div>
    `;

    this.overlayWrap.querySelector('#nv-claim-daily')?.addEventListener('click', () => {
      const res = this.handlers.onClaimDaily();
      if (res.claimed) {
        audioJuice.playChordFanfare('minorPent', 62);
        this.showToast(`DAY ${res.day} STREAK // +${res.amount} SPORES`);
        this.renderOverlay(save);
      }
    });
    this.overlayWrap.querySelector('#nv-back')!.addEventListener('click', () => {
      this.activeModal = 'none';
      this.renderOverlay(save);
    });
  }

  private renderSummaryModal(summary: NeonRunSummary, save: NeonSave): void {
    const tier = getRankTier(summary.score, NEON_TIERS);
    const podReady = save.podCharge >= 100 && !this.podOpened;

    this.overlayWrap.innerHTML = `
      <div class="nv-modal-bg">
        <div class="nv-frame nv-modal-frame">
          <div class="nv-frame-inner nv-modal-body">
            <div class="nv-modal-head">
              <div class="nv-modal-title">
                <span style="color:${tier.color}">${NV_SVG.hexRank}</span>
                <span>${summary.isNewBest ? 'NEW APEX RECORD' : `RUN COMPLETE // #${summary.rank}`}</span>
              </div>
              <span class="nv-micro" style="color:#ff6b8f">STG 0${summary.stageReached}</span>
            </div>

            <div style="font-size:12px;letter-spacing:0.1em;text-transform:uppercase;color:#ff6b8f;text-align:center;">
              ${this.esc(summary.deathReason)}
            </div>

            <div class="nv-stat-grid">
              <div class="nv-stat-cell nv-cut-sm"><b id="nv-sum-score">${summary.score}</b><span>Score</span></div>
              <div class="nv-stat-cell nv-cut-sm"><b style="color:var(--nv-mg)">×${summary.maxCombo}</b><span>Peak Chain</span></div>
              <div class="nv-stat-cell nv-cut-sm"><b id="nv-sum-spores" style="color:var(--nv-em)">+${summary.sporesEarned * (this.sporesDoubled ? 2 : 1)}</b><span>Spores</span></div>
            </div>
            ${
              summary.grazes > 0 || summary.clutchSaves > 0
                ? `<div style="display:flex;justify-content:center;gap:14px;font-size:11px;font-weight:700;color:var(--nv-cy);letter-spacing:0.08em;margin-bottom:8px;">
                    ${summary.grazes > 0 ? `<span>GRAZES: ${summary.grazes}</span>` : ''}
                    ${summary.clutchSaves > 0 ? `<span>CLUTCH SAVES: ${summary.clutchSaves}</span>` : ''}
                  </div>`
                : ''
            }

            ${
              podReady
                ? `<div class="nv-pod-card nv-cut-sm">
                    <div style="display:flex;align-items:center;gap:10px;">
                      <span class="${this.podShaking ? 'nv-shake' : ''}" style="display:inline-flex">${NV_SVG.pod}</span>
                      <div><b style="display:block;font-family:var(--nv-disp);font-size:12px;color:#e3b3ff;">BIO-POD CHARGED</b><span class="nv-micro">Decode for rare skin or spores</span></div>
                    </div>
                    <button id="nv-pod-btn" class="nv-fui-btn nv-fui-mag" style="padding:8px 14px;font-size:11px;" ${this.podShaking ? 'disabled' : ''}>
                      ${this.podShaking ? 'DECODING...' : 'DECODE'}
                    </button>
                  </div>`
                : this.podRewardText
                  ? `<div class="nv-pod-card nv-cut-sm" style="justify-content:center;"><b style="color:var(--nv-cy);font-family:var(--nv-disp);font-size:12px;">${this.esc(this.podRewardText)}</b></div>`
                  : `<div style="margin:6px 0 12px;">
                      <div style="display:flex;justify-content:space-between;margin-bottom:4px;" class="nv-micro">
                        <span>BIO-POD CHARGE</span><span>${Math.min(100, Math.round(save.podCharge))}%</span>
                      </div>
                      <div class="nv-seg-track"><div class="nv-seg-fill" style="width:${Math.min(100, Math.round(save.podCharge))}%"></div></div>
                    </div>`
            }

            <button id="nv-retry" class="nv-fui-btn nv-fui-primary" style="width:100%;padding:14px;font-size:16px;">
              ${NV_SVG.play} <span>REDEPLOY (SPACE)</span>
            </button>

            <div style="display:flex;gap:8px;margin-top:10px;">
              ${summary.canRevive ? `<button id="nv-revive" class="nv-fui-btn nv-fui-mag" style="flex:1;font-size:11px;">${NV_SVG.shield} PHASE REVIVE [AD]</button>` : ''}
              ${!this.sporesDoubled ? `<button id="nv-double" class="nv-fui-btn nv-fui-gold" style="flex:1;font-size:11px;">${NV_SVG.spore} 2× SPORES [AD]</button>` : ''}
            </div>

            <div style="display:flex;gap:8px;margin-top:10px;">
              <button id="nv-lb" class="nv-fui-btn" style="flex:1;font-size:11px;">${NV_SVG.trophy} RANKS</button>
              <button id="nv-shop" class="nv-fui-btn" style="flex:1;font-size:11px;">${NV_SVG.helix} BIO-LAB (${save.spores})</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.overlayWrap.querySelector('#nv-retry')!.addEventListener('click', () => {
      this.handlers.onPlay(summary.board);
    });
    this.overlayWrap.querySelector('#nv-revive')?.addEventListener('click', () => {
      this.handlers.onRevive();
    });
    this.overlayWrap.querySelector('#nv-double')?.addEventListener('click', async () => {
      const ok = await this.handlers.onDoubleSpores();
      if (ok) {
        this.sporesDoubled = true;
        this.showToast(`2× SPORES CLAIMED // +${summary.sporesEarned}`);
        this.renderOverlay(save);
      }
    });
    this.overlayWrap.querySelector('#nv-pod-btn')?.addEventListener('click', () => {
      if (this.podShaking) return;
      this.podShaking = true;
      audioJuice.playAnticipationRiser(0.85);
      this.renderOverlay(save);
      window.setTimeout(() => {
        const res = this.handlers.onOpenPod();
        this.podShaking = false;
        this.podOpened = true;
        this.podRewardText = res.unlockedSkin
          ? `UNLOCKED VINE: ${res.unlockedSkin} + ${res.spores} SPORES`
          : `HARVESTED +${res.spores} BONUS SPORES`;
        audioJuice.playChordFanfare('minorPent', 62);
        this.renderOverlay(save);
      }, 850);
    });
    this.overlayWrap.querySelector('#nv-lb')!.addEventListener('click', () => {
      this.lbTab = summary.board;
      this.activeModal = 'leaderboard';
      this.renderOverlay(save);
    });
    this.overlayWrap.querySelector('#nv-shop')!.addEventListener('click', () => {
      this.activeModal = 'shop';
      this.renderOverlay(save);
    });

    // Balatro-style rapid score & spore count-up animation on summary open!
    if (!this.sporesDoubled && !this.podOpened && summary.score > 0) {
      const scoreNode = this.overlayWrap.querySelector<HTMLElement>('#nv-sum-score');
      const sporeNode = this.overlayWrap.querySelector<HTMLElement>('#nv-sum-spores');
      if (scoreNode && sporeNode) {
        if (this.summaryTallyRaf) cancelAnimationFrame(this.summaryTallyRaf);
        const start = performance.now();
        const dur = Math.min(720, Math.max(260, summary.score * 0.45));
        let lastTick = 0;
        const tick = (now: number) => {
          const p = Math.min(1, (now - start) / dur);
          const eased = 1 - Math.pow(1 - p, 3);
          scoreNode.textContent = String(Math.round(summary.score * eased));
          sporeNode.textContent = `+${Math.round(summary.sporesEarned * eased)}`;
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

  private renderLeaderboardModal(save: NeonSave): void {
    const entries = this.leaderboard.getEntries(this.lbTab).slice(0, 20);
    this.overlayWrap.innerHTML = `
      <div class="nv-modal-bg">
        <div class="nv-frame nv-modal-frame">
          <div class="nv-frame-inner nv-modal-body">
            <div class="nv-modal-head">
              <div class="nv-modal-title">${NV_SVG.trophy} ONLINE LEADERBOARD ${this.leaderboard.isOnlineConnected ? '<span style="font-size:10px;padding:2px 6px;background:#30ff9f;color:#03151c;">LIVE</span>' : ''}</div>
              <button id="nv-back" class="nv-icon-sq nv-cut-sm" style="color:#ff6b8f" aria-label="Close">${NV_SVG.close}</button>
            </div>
            <div class="nv-proto-switch nv-cut-sm" style="display:flex;width:100%;box-sizing:border-box;">
              <button data-lbtab="global" class="nv-proto-btn ${this.lbTab === 'global' ? 'active' : ''}" style="flex:1">ALL-TIME TOP 20</button>
              <button data-lbtab="daily" class="nv-proto-btn ${this.lbTab === 'daily' ? 'active' : ''}" style="flex:1">DAILY ${getUtcDateKey().slice(5)}</button>
            </div>
            <div class="nv-lb-list">
              ${entries
                .map((e, i) => {
                  const tier = getRankTier(e.score, NEON_TIERS);
                  return `<div class="nv-lb-row ${i === 0 ? 'top1' : ''} ${e.isPlayer ? 'me' : ''}">
                    <span><span class="nv-lb-rank">#${i + 1}</span>${this.esc(e.name)} <small style="color:${tier.color};margin-left:5px;">${tier.label}</small></span>
                    <span style="font-family:var(--nv-disp);color:#ffffff;">${e.score}</span>
                  </div>`;
                })
                .join('')}
            </div>
            ${this.leaderboard.privacyUrl ? `<div style="margin-top:8px;text-align:center;font-size:10px;color:#7cc9c4;">Scores & nicknames are stored for global rankings · <a href="${this.esc(this.leaderboard.privacyUrl)}" target="_blank" rel="noopener" style="color:var(--nv-cy);">Privacy Notice</a></div>` : ''}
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
    this.overlayWrap.querySelector('#nv-back')!.addEventListener('click', () => {
      this.activeModal = 'none';
      this.renderOverlay(save);
    });
  }

  private renderShopModal(save: NeonSave): void {
    this.overlayWrap.innerHTML = `
      <div class="nv-modal-bg">
        <div class="nv-frame nv-modal-frame">
          <div class="nv-frame-inner nv-modal-body">
            <div class="nv-modal-head">
              <div class="nv-modal-title">${NV_SVG.helix} BIO-LAB & SKINS</div>
              <div style="display:flex;align-items:center;gap:10px;">
                <span style="display:inline-flex;align-items:center;gap:5px;font-family:var(--nv-disp);color:var(--nv-em);font-size:14px;">${NV_SVG.spore}${save.spores}</span>
                <button id="nv-back" class="nv-icon-sq nv-cut-sm" style="color:#ff6b8f" aria-label="Close">${NV_SVG.close}</button>
              </div>
            </div>

            <div class="nv-micro">PERMANENT BIO-UPGRADES</div>
            <div class="nv-lab-grid">
              ${BIO_UPGRADES.map((u) => {
                const lvl = save.upgrades[u.key];
                const maxed = lvl >= u.maxLevel;
                const cost = getBioUpgradeCost(u, lvl);
                const canBuy = !maxed && save.spores >= cost;
                return `<div class="nv-lab-card nv-cut-sm">
                  <div>
                    <div style="font-family:var(--nv-disp);font-size:12px;">${u.name} <span style="color:var(--nv-em)">L${lvl}</span></div>
                    <div style="font-size:11px;color:#8adbc4;margin-top:2px;">${u.desc}</div>
                  </div>
                  <button data-upg="${u.key}" class="nv-fui-btn ${canBuy ? 'nv-fui-gold' : ''}" style="padding:6px;font-size:11px;" ${!canBuy ? 'disabled' : ''}>
                    ${maxed ? 'MAXED' : `${cost} SPORES`}
                  </button>
                </div>`;
              }).join('')}
            </div>

            <div class="nv-micro" style="margin-top:14px;">CYBER-BOTANICAL SKINS</div>
            <div class="nv-lab-grid">
              ${CYBER_SKINS.map((sk) => {
                const owned = save.unlockedSkins.includes(sk.id);
                const equipped = save.selectedSkin === sk.id;
                const canBuy = owned || save.spores >= sk.cost;
                return `<div class="nv-lab-card nv-cut-sm">
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span class="nv-swatch" style="background:linear-gradient(135deg,${sk.head},${sk.petal})"></span>
                    <span style="font-family:var(--nv-disp);font-size:11px;">${sk.name}</span>
                  </div>
                  <button data-skin="${sk.id}" class="nv-fui-btn ${equipped ? 'nv-fui-primary' : owned ? 'nv-fui-mag' : canBuy ? 'nv-fui-gold' : ''}" style="padding:6px;font-size:11px;" ${!canBuy && !owned ? 'disabled' : ''}>
                    ${equipped ? 'ACTIVE' : owned ? 'EQUIP' : `${sk.cost} SPORES`}
                  </button>
                </div>`;
              }).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    this.overlayWrap.querySelectorAll<HTMLButtonElement>('[data-upg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.handlers.onBuyUpgrade(btn.dataset.upg as BioUpgradeKey)) {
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
    this.overlayWrap.querySelector('#nv-back')!.addEventListener('click', () => {
      this.activeModal = 'none';
      this.renderOverlay(save);
    });
  }

  private esc(s: string): string {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));
  }
}
