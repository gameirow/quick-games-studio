import { audioJuice } from '../../../shared/audioJuice';
import { claimDailyBonus, getDailyBonusStatus } from '../../../shared/dailyBonus';
import { OnlineLeaderboard, type BoardKind } from '../../../shared/leaderboard';
import { portalSdk } from '../../../shared/portalSdk';
import { loadSave, writeSave } from '../../../shared/storage';
import {
  DEFAULT_SAVE,
  HAT_ACCESSORIES,
  MUTATORS,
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
  type TrailId,
  type UpgradeKey,
} from './config';
import { advanceChompMissions, createInitialChompMissions, refillChompMissions } from './missions';
import { ChompEngine, type RunSummary } from './engine';
import { ChompRenderer } from './renderer';
import { ChompUI } from './ui';

const SAVE_KEY = 'qgs_chomp_crown_save_v1';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const uiRoot = document.getElementById('ui') as HTMLElement;

let save: ChompSave = loadSave<ChompSave>(SAVE_KEY, DEFAULT_SAVE);
save = {
  ...DEFAULT_SAVE,
  ...save,
  upgrades: { ...DEFAULT_SAVE.upgrades, ...(save.upgrades ?? {}) },
  unlockedSkins: Array.isArray(save.unlockedSkins) && save.unlockedSkins.length > 0 ? save.unlockedSkins : ['emerald-king'],
  unlockedHats: Array.isArray(save.unlockedHats) && save.unlockedHats.length > 0 ? save.unlockedHats : ['none'],
  selectedHat: save.selectedHat ?? 'none',
  unlockedTrails: Array.isArray(save.unlockedTrails) && save.unlockedTrails.length > 0 ? save.unlockedTrails : ['stars'],
  selectedTrail: save.selectedTrail ?? 'stars',
  missions: Array.isArray(save.missions) && save.missions.length === 3 ? save.missions : createInitialChompMissions(save.missionsCompleted ?? 0),
  missionsCompleted: save.missionsCompleted ?? 0,
  claimedMilestones: Array.isArray(save.claimedMilestones) ? save.claimedMilestones : [],
  xp: save.xp ?? 0,
  freeSpins: typeof save.freeSpins === 'number' ? save.freeSpins : 1,
  totalBossKills: save.totalBossKills ?? 0,
  totalFeverTriggers: save.totalFeverTriggers ?? 0,
  dailyStreak: save.dailyStreak ?? 0,
  lastDailyClaim: save.lastDailyClaim ?? '',
};

const leaderboard = new OnlineLeaderboard({
  gameSlug: 'chomp-crown',
  skins: TOY_SKINS.map((s) => s.id),
  scoreScale: 1600,
});

let portalPaused = false;
let userPaused = false;
let userMuted = false;
let sessionStartMs = performance.now();
let lastMidgameAdMs = 0;
let runsThisSession = 0;
let lastSummary: RunSummary | null = null;
let viewW = window.innerWidth;
let viewH = window.innerHeight;

function isPaused(): boolean {
  return portalPaused || userPaused;
}

function persist(): void {
  writeSave(SAVE_KEY, save);
  engine.updateSaveRef(save);
}

function setUserPaused(next: boolean): void {
  if (next && engine.mode !== 'playing') return;
  if (userPaused === next) return;
  userPaused = next;
  if (userPaused) {
    engine.boostHeld = false;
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

function grantRandomCosmetic(): string | undefined {
  const lockedHats = HAT_ACCESSORIES.filter((h) => !save.unlockedHats.includes(h.id));
  const lockedTrails = TRAIL_EFFECTS.filter((t) => !save.unlockedTrails.includes(t.id));
  const lockedSkins = TOY_SKINS.filter((s) => !save.unlockedSkins.includes(s.id));
  const buckets: Array<() => string> = [];
  if (lockedHats.length > 0) {
    buckets.push(() => {
      const h = lockedHats[Math.floor(Math.random() * lockedHats.length)];
      save.unlockedHats.push(h.id);
      save.selectedHat = h.id;
      return `${h.name} Hat`;
    });
  }
  if (lockedTrails.length > 0) {
    buckets.push(() => {
      const t = lockedTrails[Math.floor(Math.random() * lockedTrails.length)];
      save.unlockedTrails.push(t.id);
      save.selectedTrail = t.id;
      return `${t.name} Trail`;
    });
  }
  if (lockedSkins.length > 0) {
    buckets.push(() => {
      const s = lockedSkins[Math.floor(Math.random() * lockedSkins.length)];
      save.unlockedSkins.push(s.id);
      save.selectedSkin = s.id;
      return `${s.name} Skin`;
    });
  }
  if (buckets.length === 0) return undefined;
  return buckets[Math.floor(Math.random() * buckets.length)]();
}

const renderer = new ChompRenderer();

const engine = new ChompEngine(save, leaderboard, {
  onRankUp: (newRank, passedName) => {
    ui.showToast(`RANK #${newRank}! PASSED ${passedName.toUpperCase()}`);
  },
  onMutator: (id) => {
    ui.showToast(`${MUTATORS[id].label} — ${MUTATORS[id].tagline}`);
  },
  onToast: (text) => {
    ui.showToast(text);
  },
  onCoinPickup: (amount) => {
    save.coins += amount;
    writeSave(SAVE_KEY, save);
  },
  onMissionEvent: (metric, value, mode = 'add') => {
    const done = advanceChompMissions(save.missions, metric, value, mode);
    if (done.length > 0) {
      const prevMult = getMissionScoreMultiplier(save.missionsCompleted);
      let bonusCoins = 0;
      for (const m of done) {
        bonusCoins += m.reward;
        save.missionsCompleted++;
      }
      save.coins += bonusCoins;
      save.xp += done.length * 40;
      save.missions = refillChompMissions(
        save.missions.filter((m) => !done.includes(m)),
        save.missionsCompleted,
      );
      persist();
      const newMult = getMissionScoreMultiplier(save.missionsCompleted);
      audioJuice.playMissionComplete();
      ui.showToast(
        newMult > prevMult
          ? `CONTRACT DONE! +${bonusCoins} COINS · SCORE ×${newMult.toFixed(1)}!`
          : `CONTRACT DONE: ${done[0].label.toUpperCase()} (+${bonusCoins}c)`,
      );
    }
  },
  onGameOver: (summary) => {
    userPaused = false;
    lastSummary = summary;
    const prevLevel = getCrownLevel(save.xp).level;
    save.coins += summary.coinsEarned;
    save.xp += summary.xpEarned;
    save.totalRuns++;
    save.totalCutoffs += summary.cutoffs;
    save.totalBossKills += summary.bossKills;
    save.totalFeverTriggers += summary.feversTriggered;
    if (summary.score > save.bestScore) save.bestScore = summary.score;
    const chargeGain = Math.min(65, 26 + Math.floor(summary.score / 24) + summary.cutoffs * 12 + summary.bossKills * 25);
    save.chestCharge = Math.min(100, save.chestCharge + chargeGain);
    if (save.totalRuns % 3 === 0) {
      save.freeSpins++;
      ui.showToast('EARNED +1 FREE LUCKY SPIN!');
    } else if (getCrownLevel(save.xp).level > prevLevel) {
      ui.showToast(`CROWN PASS LEVEL ${getCrownLevel(save.xp).level}! CLAIM REWARD!`);
    }
    persist();
    ui.showGameOver(summary, save);
  },
});

const ui = new ChompUI(uiRoot, leaderboard, {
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
      engine.revivePlayer();
    }
  },
  onDoubleCoins: async () => {
    audioJuice.unlock();
    if (!lastSummary) return false;
    const ok = await portalSdk.showRewardedAd();
    if (ok) {
      save.coins += lastSummary.coinsEarned;
      persist();
      return true;
    }
    return false;
  },
  onOpenChest: () => {
    save.chestCharge = 0;
    const luck = save.upgrades.eggLuck;
    let unlockedItem: string | undefined;
    if (Math.random() < 0.52 + luck * 0.05) {
      unlockedItem = grantRandomCosmetic();
    }
    const coins = Math.round((85 + Math.random() * 95) * (1 + luck * 0.14));
    save.coins += coins;
    persist();
    return { coins, unlockedItem };
  },
  onClaimDaily: () => {
    const res = claimDailyBonus(save);
    if (res.claimed) {
      save.coins += res.amount;
      save.dailyStreak = res.dailyStreak;
      save.lastDailyClaim = res.lastDailyClaim;
      persist();
    }
    return { claimed: res.claimed, day: res.day, amount: res.amount };
  },
  onClaimMilestone: (level: number) => {
    const m = TROPHY_ROAD.find((r) => r.level === level);
    if (!m || save.xp < m.xpRequired || save.claimedMilestones.includes(level)) {
      return { claimed: false, label: '' };
    }
    save.claimedMilestones.push(level);
    if (m.rewardType === 'coins') {
      save.coins += Number(m.rewardValue);
    } else if (m.rewardType === 'spin') {
      save.freeSpins += Number(m.rewardValue);
    } else if (m.rewardType === 'hat') {
      const hid = m.rewardValue as HatId;
      if (!save.unlockedHats.includes(hid)) save.unlockedHats.push(hid);
      save.selectedHat = hid;
    } else if (m.rewardType === 'trail') {
      const tid = m.rewardValue as TrailId;
      if (!save.unlockedTrails.includes(tid)) save.unlockedTrails.push(tid);
      save.selectedTrail = tid;
    } else if (m.rewardType === 'skin') {
      const sid = String(m.rewardValue);
      if (!save.unlockedSkins.includes(sid)) save.unlockedSkins.push(sid);
      save.selectedSkin = sid;
    }
    persist();
    return { claimed: true, label: m.label };
  },
  onSpinWheel: async (useAd: boolean) => {
    audioJuice.unlock();
    if (useAd) {
      const ok = await portalSdk.showRewardedAd();
      if (!ok) return { ok: false, sliceIndex: 0, summary: '' };
    } else {
      if (save.freeSpins <= 0) return { ok: false, sliceIndex: 0, summary: '' };
      save.freeSpins--;
    }
    const sliceIndex = Math.floor(Math.random() * WHEEL_SLICES.length);
    const slice = WHEEL_SLICES[sliceIndex];
    let summary = `WON ${slice.label}!`;
    if (slice.type === 'coins') {
      save.coins += slice.amount;
    } else if (slice.type === 'xp') {
      save.xp += slice.amount;
    } else if (slice.type === 'chest') {
      save.chestCharge = Math.min(100, save.chestCharge + slice.amount);
    } else if (slice.type === 'cosmetic') {
      const item = grantRandomCosmetic();
      if (item) {
        summary = `UNLOCKED ${item.toUpperCase()}!`;
      } else {
        save.coins += slice.amount;
        summary = `WON +${slice.amount} COINS!`;
      }
    }
    persist();
    return { ok: true, sliceIndex, summary };
  },
  onBuyUpgrade: (key: UpgradeKey) => {
    const def = UPGRADES.find((u) => u.key === key);
    if (!def) return false;
    const lvl = save.upgrades[key] ?? 0;
    if (lvl >= def.maxLevel) return false;
    const cost = getUpgradeCost(def, lvl);
    if (save.coins < cost) return false;
    save.coins -= cost;
    save.upgrades[key] = lvl + 1;
    persist();
    return true;
  },
  onSelectOrBuySkin: (skinId: string) => {
    const sk = TOY_SKINS.find((s) => s.id === skinId);
    if (!sk) return false;
    if (!save.unlockedSkins.includes(sk.id)) {
      if (save.coins < sk.cost) return false;
      save.coins -= sk.cost;
      save.unlockedSkins.push(sk.id);
    }
    save.selectedSkin = sk.id;
    persist();
    return true;
  },
  onSelectOrBuyHat: (hatId: HatId) => {
    const hat = HAT_ACCESSORIES.find((h) => h.id === hatId);
    if (!hat) return false;
    if (!save.unlockedHats.includes(hat.id)) {
      if (save.coins < hat.cost) return false;
      save.coins -= hat.cost;
      save.unlockedHats.push(hat.id);
    }
    save.selectedHat = hat.id;
    persist();
    return true;
  },
  onSelectOrBuyTrail: (trailId: TrailId) => {
    const tr = TRAIL_EFFECTS.find((t) => t.id === trailId);
    if (!tr) return false;
    if (!save.unlockedTrails.includes(tr.id)) {
      if (save.coins < tr.cost) return false;
      save.coins -= tr.cost;
      save.unlockedTrails.push(tr.id);
    }
    save.selectedTrail = tr.id;
    persist();
    return true;
  },
  onTriggerDash: () => {
    if (!userPaused) engine.triggerDash();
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
    engine.boostHeld = false;
    audioJuice.setLoop(false);
    audioJuice.setMusicFocus('menu');
    portalSdk.gameplayStop();
    engine.setupAttractArena();
    ui.showTitle(save);
  },
  onRename: (name: string) => {
    leaderboard.setPlayerName(name);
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

// --- Controls: Mouse, Right-Click Dash, Touch, Keyboard ---
const keysDown = new Set<string>();
function syncKeySteering(): void {
  const left = keysDown.has('ArrowLeft') || keysDown.has('KeyA');
  const right = keysDown.has('ArrowRight') || keysDown.has('KeyD');
  engine.keyTurnDir = (right ? 1 : 0) - (left ? 1 : 0);
}

window.addEventListener('keydown', (e) => {
  const target = e.target as HTMLElement | null;
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
  audioJuice.unlock();
  keysDown.add(e.code);
  syncKeySteering();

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

  if (e.code === 'KeyE' || e.code === 'KeyQ') {
    if (engine.mode === 'playing') {
      e.preventDefault();
      engine.triggerDash();
    }
  } else if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    if (engine.mode === 'playing') {
      e.preventDefault();
      engine.boostHeld = true;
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
  keysDown.delete(e.code);
  syncKeySteering();
  if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    engine.boostHeld = false;
  }
});

function updatePointerAngle(clientX: number, clientY: number): void {
  const dx = clientX - viewW / 2;
  const dy = clientY - viewH / 2;
  if (dx * dx + dy * dy > 16) {
    engine.pointerSteerAngle = Math.atan2(dy, dx);
  }
}

let boostPointerId: number | null = null;
let mouseBoostDown = false;

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId === boostPointerId) return;
  updatePointerAngle(e.clientX, e.clientY);
});

canvas.addEventListener('pointerdown', (e) => {
  audioJuice.unlock();
  if (e.pointerId === boostPointerId) return;
  updatePointerAngle(e.clientX, e.clientY);
  if (e.pointerType === 'mouse' && engine.mode === 'playing' && !userPaused) {
    if (e.button === 2) {
      engine.triggerDash();
    } else if (e.button === 0) {
      mouseBoostDown = true;
      engine.boostHeld = true;
    }
  }
});

window.addEventListener('pointerup', (e) => {
  if (e.pointerId === boostPointerId) {
    boostPointerId = null;
    if (!mouseBoostDown) engine.boostHeld = false;
  } else if (e.pointerType === 'mouse' && mouseBoostDown) {
    mouseBoostDown = false;
    if (boostPointerId === null) engine.boostHeld = false;
  }
});

window.addEventListener('pointercancel', (e) => {
  if (e.pointerId === boostPointerId) {
    boostPointerId = null;
    if (!mouseBoostDown) engine.boostHeld = false;
  }
});

const boostBtn = ui.getBoostButton();
boostBtn.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  e.preventDefault();
  audioJuice.unlock();
  boostPointerId = e.pointerId;
  engine.boostHeld = true;
});
boostBtn.addEventListener('pointerup', (e) => {
  e.stopPropagation();
  if (e.pointerId === boostPointerId) {
    boostPointerId = null;
    if (!mouseBoostDown) engine.boostHeld = false;
  }
});
boostBtn.addEventListener('pointercancel', (e) => {
  if (e.pointerId === boostPointerId) {
    boostPointerId = null;
    if (!mouseBoostDown) engine.boostHeld = false;
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    portalPaused = true;
    audioJuice.setMuted(true);
    engine.boostHeld = false;
    boostPointerId = null;
    mouseBoostDown = false;
  } else {
    portalPaused = false;
    audioJuice.setMuted(userMuted);
  }
});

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
      ui.showToast(`DAY ${daily.activeDay} BONUS READY! +${daily.todayReward.amount} COINS`);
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
      ui.syncLiveHud(engine, save);
    }
  }

  renderer.render(ctx, engine, viewW, viewH);
}

requestAnimationFrame(frame);
