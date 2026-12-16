import { audioJuice } from '../../../shared/audioJuice';
import { claimDailyBonus, getDailyBonusStatus } from '../../../shared/dailyBonus';
import { OnlineLeaderboard, type BoardKind } from '../../../shared/leaderboard';
import { portalSdk } from '../../../shared/portalSdk';
import { loadSave, writeSave } from '../../../shared/storage';
import {
  BIO_UPGRADES,
  CYBER_SKINS,
  DEFAULT_NEON_SAVE,
  POD_BUFFS,
  getBioUpgradeCost,
  getMissionScoreMultiplier,
  type BioUpgradeKey,
  type NeonSave,
} from './config';
import { advanceMissions, createInitialMissions, refillMissions } from './missions';
import { NeonVineEngine, type NeonRunSummary } from './engine';
import { NeonVineRenderer } from './renderer';
import { NeonVineUI } from './ui';

const SAVE_KEY = 'qgs_neon_vine_save_v1';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const uiRoot = document.getElementById('ui') as HTMLElement;

let save: NeonSave = loadSave<NeonSave>(SAVE_KEY, DEFAULT_NEON_SAVE);
save = {
  ...DEFAULT_NEON_SAVE,
  ...save,
  upgrades: { ...DEFAULT_NEON_SAVE.upgrades, ...(save.upgrades ?? {}) },
  unlockedSkins: Array.isArray(save.unlockedSkins) && save.unlockedSkins.length > 0 ? save.unlockedSkins : ['emerald-circuit'],
  missions: Array.isArray(save.missions) && save.missions.length === 3 ? save.missions : createInitialMissions(save.missionsCompleted ?? 0),
  missionsCompleted: save.missionsCompleted ?? 0,
  dailyStreak: save.dailyStreak ?? 0,
  lastDailyClaim: save.lastDailyClaim ?? '',
};

const leaderboard = new OnlineLeaderboard({
  gameSlug: 'neon-vine',
  skins: CYBER_SKINS.map((s) => s.id),
  scoreScale: 1650,
});

let portalPaused = false;
let userPaused = false;
let userMuted = false;
const sessionStartMs = performance.now();
let lastMidgameAdMs = 0;
let runsThisSession = 0;
let lastSummary: NeonRunSummary | null = null;
let viewW = window.innerWidth;
let viewH = window.innerHeight;

function isPaused(): boolean {
  return portalPaused || userPaused;
}

function setUserPaused(next: boolean): void {
  if (next && engine.mode !== 'playing') return;
  if (userPaused === next) return;
  userPaused = next;
  if (userPaused) {
    engine.overclockHeld = false;
    audioJuice.setLoop(false);
    audioJuice.setMusicFocus('menu');
    portalSdk.gameplayStop();
    ui.showPause(save);
  } else {
    ui.hideOverlay();
    audioJuice.setMusicFocus('play');
    if (engine.mode === 'playing') portalSdk.gameplayStart();
  }
}

function persist(): void {
  writeSave(SAVE_KEY, save);
  engine.updateSaveRef(save);
}

const renderer = new NeonVineRenderer();

const engine = new NeonVineEngine(save, leaderboard, {
  onRankUp: (newRank, passedName) => {
    ui.showToast(`RANK #${newRank} // OVERTOOK ${passedName.toUpperCase()}`);
  },
  onBuff: (id) => {
    ui.showToast(`${POD_BUFFS[id].label} // ${POD_BUFFS[id].tagline}`);
  },
  onStageShift: (_stage, label) => {
    ui.showToast(label);
  },
  onMissionEvent: (metric, value, mode = 'add') => {
    const done = advanceMissions(save.missions, metric, value, mode);
    if (done.length > 0) {
      const prevMult = getMissionScoreMultiplier(save.missionsCompleted);
      let bonusSpores = 0;
      for (const m of done) {
        bonusSpores += m.reward;
        save.missionsCompleted++;
      }
      save.spores += bonusSpores;
      save.missions = refillMissions(
        save.missions.filter((m) => !done.includes(m)),
        save.missionsCompleted,
      );
      persist();
      const newMult = getMissionScoreMultiplier(save.missionsCompleted);
      audioJuice.playMissionComplete();
      ui.showToast(
        newMult > prevMult
          ? `CONTRACT DONE! +${bonusSpores} SPORES · SCORE ×${newMult.toFixed(1)}!`
          : `CONTRACT DONE: ${done[0].label.toUpperCase()} (+${bonusSpores} SPORES)`,
      );
    }
  },
  onGameOver: (summary) => {
    userPaused = false;
    lastSummary = summary;
    save.spores += summary.sporesEarned;
    save.totalRuns++;
    if (summary.score > save.bestScore) save.bestScore = summary.score;
    if (summary.maxCombo > save.bestCombo) save.bestCombo = summary.maxCombo;
    const gain = Math.min(60, 26 + Math.floor(summary.score / 28) + save.upgrades.podLuck * 4);
    save.podCharge = Math.min(100, save.podCharge + gain);
    persist();
    ui.showGameOver(summary, save);
  },
});

const ui = new NeonVineUI(uiRoot, leaderboard, {
  onPlay: async (board: BoardKind) => {
    audioJuice.unlock();
    runsThisSession++;
    const now = performance.now();
    if (runsThisSession >= 4 && now - sessionStartMs > 180_000 && now - lastMidgameAdMs > 150_000) {
      lastMidgameAdMs = now;
      await portalSdk.showMidgameAd();
    }
    userPaused = false;
    ui.hideOverlay();
    engine.startRun(board);
  },
  onRevive: async () => {
    audioJuice.unlock();
    const ok = await portalSdk.showRewardedAd();
    if (ok) {
      userPaused = false;
      ui.hideOverlay();
      engine.reviveRun();
    }
  },
  onDoubleSpores: async () => {
    audioJuice.unlock();
    if (!lastSummary) return false;
    const ok = await portalSdk.showRewardedAd();
    if (ok) {
      save.spores += lastSummary.sporesEarned;
      persist();
      return true;
    }
    return false;
  },
  onOpenPod: () => {
    save.podCharge = 0;
    const luck = save.upgrades.podLuck;
    const locked = CYBER_SKINS.filter((s) => !save.unlockedSkins.includes(s.id));
    let unlockedSkin: string | undefined;
    if (locked.length > 0 && Math.random() < 0.38 + luck * 0.05) {
      const picked = locked[Math.floor(Math.random() * locked.length)];
      save.unlockedSkins.push(picked.id);
      save.selectedSkin = picked.id;
      unlockedSkin = picked.name;
    }
    const spores = Math.round((80 + Math.random() * 90) * (1 + luck * 0.14));
    save.spores += spores;
    persist();
    return { spores, unlockedSkin };
  },
  onClaimDaily: () => {
    const res = claimDailyBonus(save);
    if (res.claimed) {
      save.spores += res.amount;
      save.dailyStreak = res.dailyStreak;
      save.lastDailyClaim = res.lastDailyClaim;
      persist();
    }
    return { claimed: res.claimed, day: res.day, amount: res.amount };
  },
  onBuyUpgrade: (key: BioUpgradeKey) => {
    const def = BIO_UPGRADES.find((u) => u.key === key);
    if (!def) return false;
    const lvl = save.upgrades[key];
    if (lvl >= def.maxLevel) return false;
    const cost = getBioUpgradeCost(def, lvl);
    if (save.spores < cost) return false;
    save.spores -= cost;
    save.upgrades[key] = lvl + 1;
    persist();
    return true;
  },
  onSelectOrBuySkin: (skinId: string) => {
    const sk = CYBER_SKINS.find((s) => s.id === skinId);
    if (!sk) return false;
    if (!save.unlockedSkins.includes(sk.id)) {
      if (save.spores < sk.cost) return false;
      save.spores -= sk.cost;
      save.unlockedSkins.push(sk.id);
    }
    save.selectedSkin = sk.id;
    persist();
    return true;
  },
  onToggleMute: () => {
    userMuted = !userMuted;
    audioJuice.setMuted(userMuted);
    return userMuted;
  },
  onTogglePause: () => {
    setUserPaused(!userPaused);
  },
  onResume: () => {
    setUserPaused(false);
  },
  onRestartFromPause: () => {
    userPaused = false;
    ui.hideOverlay();
    engine.startRun(engine.board);
  },
  onQuitToLobby: () => {
    userPaused = false;
    engine.overclockHeld = false;
    audioJuice.setLoop(false);
    audioJuice.setMusicFocus('menu');
    portalSdk.gameplayStop();
    engine.setupAttract();
    ui.showTitle(save);
  },
  onRename: (name: string) => {
    leaderboard.setPlayerName(name);
  },
  onDpadDir: (dx, dy) => {
    engine.queueDirection(dx, dy);
  },
});

function resize(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.max(1, Math.floor(viewW * dpr));
  canvas.height = Math.max(1, Math.floor(viewH * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// --- Controls: Keyboard + Touch Swipe + Mobile D-Pad ---
window.addEventListener('keydown', (e) => {
  const target = e.target as HTMLElement | null;
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
  audioJuice.unlock();

  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (engine.mode === 'playing') {
      e.preventDefault();
      setUserPaused(!userPaused);
      return;
    }
    if (e.code === 'Escape' && ui.isOverlayOpen()) {
      if (ui.closeSubModal(save)) {
        e.preventDefault();
        return;
      }
    }
  }

  if (userPaused) return;

  if (e.code === 'ArrowUp' || e.code === 'KeyW') {
    e.preventDefault();
    engine.queueDirection(0, -1);
  } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
    e.preventDefault();
    engine.queueDirection(0, 1);
  } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    e.preventDefault();
    engine.queueDirection(-1, 0);
  } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    e.preventDefault();
    engine.queueDirection(1, 0);
  } else if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    if (engine.mode === 'playing') {
      e.preventDefault();
      engine.overclockHeld = true;
    } else if (e.code === 'Space' && ui.isOverlayOpen() && !ui.isPausedModalOpen()) {
      e.preventDefault();
      ui.hideOverlay();
      engine.startRun(lastSummary?.board ?? ui.getSelectedBoard());
    }
  } else if (e.code === 'KeyR' && engine.mode === 'gameover') {
    ui.hideOverlay();
    engine.startRun(lastSummary?.board ?? ui.getSelectedBoard());
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    engine.overclockHeld = false;
  }
});

// Touch / Pointer swipe anywhere on canvas
let swipeStart: { x: number; y: number; id: number } | null = null;
let ocPointerId: number | null = null;

canvas.addEventListener('pointerdown', (e) => {
  audioJuice.unlock();
  if (e.pointerId === ocPointerId || userPaused) return;
  swipeStart = { x: e.clientX, y: e.clientY, id: e.pointerId };
});
canvas.addEventListener('pointermove', (e) => {
  if (!swipeStart || e.pointerId !== swipeStart.id || engine.mode !== 'playing' || userPaused) return;
  const dx = e.clientX - swipeStart.x;
  const dy = e.clientY - swipeStart.y;
  if (Math.hypot(dx, dy) >= 22) {
    if (Math.abs(dx) > Math.abs(dy)) {
      engine.queueDirection(dx > 0 ? 1 : -1, 0);
    } else {
      engine.queueDirection(0, dy > 0 ? 1 : -1);
    }
    swipeStart = { x: e.clientX, y: e.clientY, id: e.pointerId };
  }
});
window.addEventListener('pointerup', (e) => {
  if (swipeStart && e.pointerId === swipeStart.id) swipeStart = null;
  if (e.pointerId === ocPointerId) {
    ocPointerId = null;
    engine.overclockHeld = false;
  }
});
window.addEventListener('pointercancel', (e) => {
  if (swipeStart && e.pointerId === swipeStart.id) swipeStart = null;
  if (e.pointerId === ocPointerId) {
    ocPointerId = null;
    engine.overclockHeld = false;
  }
});

const ocBtn = ui.getOverclockButton();
ocBtn.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  e.preventDefault();
  audioJuice.unlock();
  ocPointerId = e.pointerId;
  engine.overclockHeld = true;
});
ocBtn.addEventListener('pointerup', (e) => {
  e.stopPropagation();
  if (e.pointerId === ocPointerId) {
    ocPointerId = null;
    engine.overclockHeld = false;
  }
});
ocBtn.addEventListener('pointercancel', (e) => {
  if (e.pointerId === ocPointerId) {
    ocPointerId = null;
    engine.overclockHeld = false;
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    portalPaused = true;
    audioJuice.setMuted(true);
    engine.overclockHeld = false;
    ocPointerId = null;
    swipeStart = null;
  } else {
    portalPaused = false;
    audioJuice.setMuted(userMuted);
  }
});

// --- Portal Init & Fixed-Step Render Loop ---
portalSdk.loadingStart();
void portalSdk
  .init({
    onPause: () => {
      portalPaused = true;
    },
    onResume: () => {
      portalPaused = false;
    },
    onMute: (m) => {
      audioJuice.setMuted(m || userMuted);
    },
  })
  .then(async () => {
    await leaderboard.syncPortalIdentity();
    void leaderboard.refresh('global');
    void leaderboard.refresh('daily');
    ui.showTitle(save);
    const daily = getDailyBonusStatus(save);
    if (save.totalRuns > 0 && daily.canClaim) {
      ui.showToast(`DAY ${daily.activeDay} SPORE DROP READY // +${daily.todayReward.amount}`);
    }
    portalSdk.loadingFinished();
  });

const FIXED_DT = 1 / 60;
let accum = 0;
let lastTime = performance.now();
let hudAccum = 0;

function frame(now: number): void {
  requestAnimationFrame(frame);
  const rawDt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  if (!isPaused()) {
    accum += rawDt;
    while (accum >= FIXED_DT) {
      engine.step(FIXED_DT);
      accum -= FIXED_DT;
    }
    ui.tickToast(rawDt);
    hudAccum += rawDt;
    if (hudAccum >= 0.08) {
      hudAccum = 0;
      ui.syncLiveHud(engine);
    }
  }

  renderer.render(ctx, engine, viewW, viewH);
}

requestAnimationFrame(frame);
