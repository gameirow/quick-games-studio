import './ui.css';
import { portalSdk } from '../../../../shared/portalSdk.ts';
import { loadSave, writeSave } from '../../../../shared/storage.ts';
import { audioJuice } from '../../../../shared/audioJuice.ts';
import { GameJuice } from '../../../../shared/gameJuice.ts';
import {
  CAPTIONS,
  GRAVITY,
  MILESTONES,
  ROCKET_ANGLE,
  UPGRADES,
  WEEKEND_DISTANCE,
  ZERO_LEVELS,
  ZONES,
  computeStats,
  upgradeCost,
  MAX_LEVEL,
  HAT_NAMES,
  type HatId,
  type Levels,
  type UpgradeId,
} from './config.ts';
import { LAUNCH_ORIGIN, Run, computePayout, type Payout } from './sim.ts';
import { LooseChair, Ragdoll } from './ragdoll.ts';
import {
  drawBackground,
  drawChair,
  drawGround,
  drawParticles,
  drawPlayer,
  drawProps,
  drawSlingshot,
  drawTrajectory,
  worldToScreen,
  type Camera,
  type Face,
  type Particle,
} from './render.ts';
import { UI, money, type ShopItem } from './ui.ts';

// ---------------------------------------------------------------- persistence
interface SaveData {
  cash: number;
  levels: Levels;
  best: number;
  bestHeight: number;
  bestZone: number;
  runs: number;
  hats: HatId[];
  hat: HatId;
  muted: boolean;
  won: boolean;
  milestones: number;
  coffee: boolean;
}
const SAVE_KEY = 'yeet-and-upgrade:v1';
const save = loadSave<SaveData>(SAVE_KEY, {
  cash: 0,
  levels: { ...ZERO_LEVELS },
  best: 0,
  bestHeight: 0,
  bestZone: 0,
  runs: 0,
  hats: ['none'],
  hat: 'none',
  muted: false,
  won: false,
  milestones: 0,
  coffee: false,
});
save.levels = { ...ZERO_LEVELS, ...save.levels };
if (!Array.isArray(save.hats) || !save.hats.length) save.hats = ['none'];
const persist = () => writeSave(SAVE_KEY, save);

// ---------------------------------------------------------------- canvas
const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d', { alpha: false })!;
let dpr = 1;
const cam: Camera = { x: 0, y: 0, ppm: 40, W: 1, H: 1 };
function resize(): void {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  cam.W = window.innerWidth;
  cam.H = window.innerHeight;
  canvas.width = Math.round(cam.W * dpr);
  canvas.height = Math.round(cam.H * dpr);
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- state
type State = 'aim' | 'fly' | 'landed' | 'summary';
const STEP = 1 / 120;
const AIM_MIN = (8 * Math.PI) / 180;
const AIM_MAX = (82 * Math.PI) / 180;

const juice = new GameJuice();
const rag = new Ragdoll();
const chair = new LooseChair();
let state: State = 'aim';
let seed = 1;
let run = new Run(computeStats(save.levels), seed);
let particles: Particle[] = [];
let time = 0;
let acc = 0;
let landedTimer = 0;
let face: Face = 'nervous';
let visH = 13;
let victoryRun = false;
let lastPayout: Payout = { distanceCash: 0, heightCash: 0, coinCash: 0, total: 0 };
let flameTick = 0;

let aimAngle = (40 * Math.PI) / 180;
let aimPower = 0;
let aiming = false;
let dragX = 0;
let dragY = 0;
let keyCharging = false;
let chargeT = 0;
let thrustPointer = false;
let thrustKey = false;
let titleVisible = true;

const sessionStart = performance.now();
let lastAdAt = sessionStart;
let lastCrateAt = sessionStart - 120_000;
let runsThisSession = 0;
let coffeeActive = save.coffee;
let adBusy = false;
let adPaused = false;
let adMuted = false;
let tabHidden = false;

// ---------------------------------------------------------------- UI
const ui = new UI(document.getElementById('ui')!, {
  onMute: toggleMute,
  onShop: openShop,
  onCoffee: () => void buyCoffee(),
  onClaim: (double) => void claim(double),
  onBuy: buyUpgrade,
  onHat: (id) => {
    save.hat = id;
    persist();
    openShop();
  },
  onCrate: () => void openCrate(),
  onCloseShop: closeShop,
});

function applyMute(): void {
  audioJuice.setMuted(save.muted || adMuted || tabHidden);
  ui.setMuted(save.muted);
}

function toggleMute(): void {
  save.muted = !save.muted;
  persist();
  applyMute();
}

function affordableCount(): number {
  return UPGRADES.filter((u) => save.levels[u.id] < MAX_LEVEL && upgradeCost(u, save.levels[u.id]) <= save.cash).length;
}

function refreshAimHud(): void {
  ui.setCash(save.cash);
  ui.setShopBadge(affordableCount());
  const idx = save.milestones;
  const m = MILESTONES[idx];
  const prev = idx > 0 ? MILESTONES[idx - 1].distance : 0;
  ui.setUnlock(m ? `${m.label}${m.hat ? ' 🎩' : ''}` : '', save.best, m ? m.distance : 0, prev);
  ui.setCoffee(coffeeActive ? 'active' : save.runs >= 2 ? 'offer' : 'hidden');
}

// ---------------------------------------------------------------- run lifecycle
function newRun(): void {
  seed = (Math.floor(Math.random() * 1e9) ^ (save.runs * 7919)) >>> 0;
  run = new Run(computeStats(save.levels), seed);
  rag.reset();
  chair.attached = true;
  state = 'aim';
  face = 'nervous';
  aimPower = 0;
  aiming = false;
  keyCharging = false;
  thrustPointer = thrustKey = false;
  victoryRun = false;
  acc = 0;
  ui.setAimHud(true);
  refreshAimHud();
  updateCamera(0, true);
}

function pouchPos(): { x: number; y: number } {
  const pull = aimPower * 1.4;
  return { x: LAUNCH_ORIGIN.x - Math.cos(aimAngle) * pull, y: LAUNCH_ORIGIN.y - Math.sin(aimAngle) * pull };
}

function launch(): void {
  if (state !== 'aim' || aimPower < 0.12) {
    aimPower = 0;
    return;
  }
  const boost = coffeeActive ? 1.2 : 1;
  if (coffeeActive) {
    coffeeActive = false;
    save.coffee = false;
  }
  const p = pouchPos();
  run = new Run(computeStats(save.levels), seed);
  run.x = p.x;
  run.y = p.y;
  run.launch(aimAngle, aimPower, boost);
  rag.kick(run.vx, run.vy, STEP);
  state = 'fly';
  face = 'scream';
  ui.setAimHud(false);
  hideTitle();
  portalSdk.gameplayStart();
  persist();
}

function hideTitle(): void {
  if (!titleVisible) return;
  titleVisible = false;
  ui.hideTitle();
}

function midgameDue(now: number): boolean {
  return runsThisSession >= 3 && now - sessionStart >= 180_000 && now - lastAdAt >= 150_000;
}

function openSummary(): void {
  state = 'summary';
  portalSdk.gameplayStop();
  save.runs++;
  const pay = computePayout(run);
  lastPayout = pay;
  save.cash += pay.total;

  const record = run.maxX > save.best && save.runs > 1;
  save.best = Math.max(save.best, run.maxX);
  save.bestHeight = Math.max(save.bestHeight, run.maxY);
  const unlocks: string[] = [];
  while (save.milestones < MILESTONES.length && save.best >= MILESTONES[save.milestones].distance) {
    const m = MILESTONES[save.milestones];
    save.cash += m.bonus;
    let text = `${m.label} reached! +${money(m.bonus)}`;
    if (m.hat && !save.hats.includes(m.hat)) {
      save.hats.push(m.hat);
      save.hat = m.hat;
      text += ` · New hat: ${HAT_NAMES[m.hat]}`;
    }
    unlocks.push(text);
    save.milestones++;
  }
  if (record || victoryRun) portalSdk.happyTime();
  persist();

  const caption = save.runs === 1 ? 'Monday: 1. You: 0. (Every run still pays!)' : CAPTIONS[Math.floor(Math.random() * CAPTIONS.length)];
  ui.setCash(save.cash);
  ui.showSummary({
    distance: run.maxX,
    height: run.maxY,
    coins: run.coinsCollected,
    payout: pay,
    record,
    caption,
    unlocks,
    victory: victoryRun,
    offerDouble: pay.total >= 25,
  });
  if (record) audioJuice.playCombo(10);
}

async function claim(double: boolean): Promise<void> {
  if (state !== 'summary' || adBusy) return;
  if (double) {
    adBusy = true;
    const ok = await portalSdk.showRewardedAd();
    adBusy = false;
    lastAdAt = performance.now();
    if (ok) {
      save.cash += lastPayout.total;
      persist();
      audioJuice.playCoin();
      ui.toast(`2× CASH! +${money(lastPayout.total)}`);
    }
  }
  ui.hideSummary();
  runsThisSession++;
  if (midgameDue(performance.now())) {
    adBusy = true;
    await portalSdk.showMidgameAd();
    adBusy = false;
    lastAdAt = performance.now();
  }
  newRun();
}

// ---------------------------------------------------------------- shop & rewarded hooks
function crateReward(): number {
  const costs = UPGRADES.filter((u) => save.levels[u.id] < MAX_LEVEL).map((u) => upgradeCost(u, save.levels[u.id]));
  const cheapest = costs.length ? Math.min(...costs) : 1000;
  return Math.max(40, Math.round(cheapest * 0.6));
}

function openShop(): void {
  if (state !== 'aim') return;
  hideTitle();
  aiming = false;
  keyCharging = false;
  aimPower = 0;
  const items: ShopItem[] = UPGRADES.map((def) => {
    const level = save.levels[def.id];
    const cost = upgradeCost(def, level);
    return { def, level, cost, affordable: cost <= save.cash };
  });
  const crateIn = Math.max(0, 180 - (performance.now() - lastCrateAt) / 1000);
  ui.renderShop(items, save.hats, save.hat, crateIn, crateReward());
}

function closeShop(): void {
  ui.hideShop();
  refreshAimHud();
}

function buyUpgrade(id: UpgradeId): void {
  const def = UPGRADES.find((u) => u.id === id)!;
  const lvl = save.levels[id];
  const cost = upgradeCost(def, lvl);
  if (lvl >= MAX_LEVEL || cost > save.cash) return;
  save.cash -= cost;
  save.levels[id] = lvl + 1;
  persist();
  audioJuice.playCoin();
  audioJuice.playCombo(lvl + 2);
  ui.setCash(save.cash);
  openShop();
}

async function openCrate(): Promise<void> {
  if (adBusy || performance.now() - lastCrateAt < 180_000) return;
  adBusy = true;
  const ok = await portalSdk.showRewardedAd();
  adBusy = false;
  lastAdAt = performance.now();
  if (ok) {
    const r = crateReward();
    save.cash += r;
    lastCrateAt = performance.now();
    persist();
    audioJuice.playCoin();
    ui.toast(`📦 Intern found ${money(r)}!`);
  }
  if (ui.shopOpen) openShop();
}

async function buyCoffee(): Promise<void> {
  if (adBusy || coffeeActive || state !== 'aim') return;
  adBusy = true;
  const ok = await portalSdk.showRewardedAd();
  adBusy = false;
  lastAdAt = performance.now();
  if (ok) {
    coffeeActive = true;
    save.coffee = true;
    persist();
    audioJuice.playCombo(8);
    ui.toast('☕ SUPER COFFEE! Next yeet is boosted');
  }
  refreshAimHud();
}

// ---------------------------------------------------------------- juice helpers
function burst(x: number, y: number, n: number, colors: string[], speed: number, gravity = GRAVITY, size = 0.18): void {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.9);
    const life = 0.5 + Math.random() * 0.7;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s + speed * 0.4,
      life,
      max: life,
      size: size * (0.6 + Math.random() * 0.8),
      color: colors[(Math.random() * colors.length) | 0],
      gravity,
      spin: (Math.random() - 0.5) * 14,
      rot: Math.random() * 6,
    });
  }
  if (particles.length > 600) particles.splice(0, particles.length - 600);
}

function popup(wx: number, wy: number, text: string, color: string, scale = 1): void {
  const [x, y] = worldToScreen(cam, wx, wy);
  juice.spawnPopup(x, Math.max(80, Math.min(cam.H - 80, y)), text, color, scale, 0.9);
}

const OOFS = ['OOF!', 'OUCH!', 'MY BACK!', 'BONK!', 'WHY!?', 'NOT THE TIE!'];
const CONFETTI = ['#ff5fa8', '#5fc8ff', '#ffe066', '#7be07b', '#b07bff', '#ffffff'];

function handleEvents(): void {
  for (const e of run.events) {
    switch (e.type) {
      case 'liftoff':
        audioJuice.playBoing(140);
        juice.addShake(0.35);
        popup(run.x, run.y + 2, 'YEET!', '#fff46b', 1.8);
        burst(run.x, 0.2, 14, ['#d6c8b0', '#bfb39b'], 6, 4);
        break;
      case 'trampoline':
      case 'umbrella':
        audioJuice.playBoing(e.type === 'umbrella' ? 260 : 200);
        juice.addShake(0.25);
        juice.triggerHitStop(0.035);
        popup(e.x, e.y + 2.5, e.type === 'umbrella' ? 'SPROING!' : 'BOING!', '#7fd3ff', 1.3);
        burst(e.x, e.y, 10, ['#2f80ed', '#ffffff'], 7);
        break;
      case 'coin':
        audioJuice.playCombo(run.combo);
        popup(e.x, e.y + 1, `+${money(e.power * run.stats.cashMult)}`, '#ffcf33', 0.9);
        burst(e.x, e.y, 5, ['#ffcf33', '#fff6b0'], 5, 2, 0.12);
        break;
      case 'mud':
        audioJuice.playBonk();
        juice.addShake(0.45);
        juice.triggerHitStop(0.05);
        popup(e.x, 3, 'SPLAT!', '#c58b52', 1.5);
        burst(e.x, 0.3, 22, ['#6b4423', '#8a5a30'], 9);
        break;
      case 'fan':
        audioJuice.playBoing(110);
        popup(e.x, e.y + 2, 'WHOOSH!', '#ffffff', 1.2);
        break;
      case 'grill':
        audioJuice.playBonk();
        audioJuice.playBoing(90);
        juice.addShake(0.9);
        juice.triggerHitStop(0.07);
        popup(e.x, e.y + 3, 'KABOOM!', '#ff7a1a', 1.8);
        burst(e.x, e.y, 34, ['#ff7a1a', '#ffd34d', '#ff3b1a', '#444444'], 16, 6, 0.3);
        break;
      case 'gull':
        audioJuice.playBonk();
        juice.addShake(0.3);
        popup(e.x, e.y + 1.5, 'SQUAWK!', '#ffffff', 1.2);
        burst(e.x, e.y, 14, ['#ffffff', '#e5e7eb'], 6, 3, 0.15);
        break;
      case 'balloon':
        audioJuice.playBoing(330);
        popup(e.x, e.y + 1.5, 'POP!', '#ff5fa8', 1.3);
        burst(e.x, e.y, 18, CONFETTI, 9, 6, 0.14);
        break;
      case 'impact': {
        const p = e.power;
        if (p > 7) audioJuice.playBonk();
        juice.addShake(Math.min(0.7, p / 35));
        if (p > 16) juice.triggerHitStop(0.05);
        if (chair.attached && p > 13) {
          chair.detach(run.x, run.y, run.vx, p);
          popup(run.x, 3.5, 'CHAIR!?', '#ffffff', 1.1);
        }
        if (p > 11) popup(e.x, 3, OOFS[(Math.random() * OOFS.length) | 0], '#ffffff', 1.3);
        burst(e.x, 0.2, Math.min(24, 4 + p), ['#d6c8b0', '#bfb39b', '#ffffff'], p * 0.4, 8);
        break;
      }
      case 'zone': {
        const z = e.power;
        audioJuice.playCombo(12);
        audioJuice.playCoin();
        ui.toast(`${ZONES[z].name}!`);
        if (z > save.bestZone) {
          save.bestZone = z;
          portalSdk.happyTime();
        }
        break;
      }
      case 'fuelOut':
        popup(run.x, run.y + 2, 'out of fuel...', '#d1d5db', 0.8);
        break;
      case 'stop':
        audioJuice.playFail();
        break;
    }
  }
  run.events.length = 0;
}

// ---------------------------------------------------------------- update
function updateCamera(raw: number, snap = false): void {
  const flying = state !== 'aim';
  const fx = flying ? run.x : LAUNCH_ORIGIN.x;
  const fy = flying ? run.y : LAUNCH_ORIGIN.y;
  const speed = flying ? Math.hypot(run.vx, run.vy) : 0;
  const target = Math.min(170, 10 + fy * 1.3 + speed * 0.08);
  // Zoom out quickly (never lose the player on a big boost), zoom back in gently.
  const rate = target > visH ? 6 : 1.8;
  visH += (target - visH) * (snap ? 1 : 1 - Math.exp(-rate * raw));
  cam.ppm = Math.min(cam.H / visH, cam.W / (visH * 0.65));
  const viewW = cam.W / cam.ppm;
  const viewH = cam.H / cam.ppm;
  cam.x = fx + viewW * 0.2;
  // Ground sits above the bottom HUD (unlock bar + coffee button) on every aspect ratio.
  const groundMarginPx = Math.max(2.2 * cam.ppm, Math.min(cam.H * 0.2, 170));
  cam.y = viewH / 2 - groundMarginPx / cam.ppm;
  // Keep the player below the distance HUD (top ~28% of the screen).
  const topLimit = cam.y + viewH / 2 - Math.max(2.5, viewH * 0.28);
  if (fy > topLimit) cam.y += fy - topLimit;
}

function update(raw: number): void {
  const dt = juice.step(raw);
  time += raw;

  if (state === 'aim' && keyCharging) {
    chargeT += raw;
    const ph = (chargeT / 1.1) % 2;
    aimPower = ph < 1 ? ph : 2 - ph;
  }

  if (state === 'fly' || state === 'landed' || state === 'summary') {
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 12) {
      const pvx = run.vx;
      const pvy = run.vy;
      run.step(STEP, state === 'fly' && (thrustPointer || thrustKey));
      // The ragdoll feels the core's real velocity change (includes ground contact and friction);
      // sudden impulses (bounces, explosions) are applied as a kick so limbs whip around.
      let ax = (run.vx - pvx) / STEP;
      let ay = (run.vy - pvy) / STEP;
      if (Math.hypot(ax, ay) > 90) {
        rag.kick(run.vx - pvx, run.vy - pvy, STEP);
        ax = 0;
        ay = -GRAVITY;
      }
      const flail = state === 'fly' && !run.onGround ? 1 : 0;
      rag.step(STEP, ax, ay, run.vx, run.vy, run.y, flail);
      chair.step(STEP);
      if (run.thrusting && (flameTick++ & 1) === 0) {
        const bx = -Math.cos(ROCKET_ANGLE);
        const by = -Math.sin(ROCKET_ANGLE);
        const life = 0.25 + Math.random() * 0.2;
        particles.push({
          x: run.x + bx * 0.7,
          y: run.y + 0.4 + by * 0.7,
          vx: run.vx * 0.4 + bx * 12 + (Math.random() - 0.5) * 4,
          vy: run.vy * 0.4 + by * 12 + (Math.random() - 0.5) * 4,
          life,
          max: life,
          size: 0.22,
          color: Math.random() < 0.5 ? '#ffd34d' : '#ff7a1a',
          gravity: -4,
          spin: 6,
          rot: 0,
        });
      }
      handleEvents();
      acc -= STEP;
      steps++;
    }
    if (acc > STEP * 12) acc = 0;

    if (!save.won && run.maxX >= WEEKEND_DISTANCE) {
      save.won = true;
      victoryRun = true;
      persist();
      portalSdk.happyTime();
      ui.toast('🎉 YOU ESCAPED TO THE WEEKEND! 🎉');
      burst(run.x, run.y + 2, 60, CONFETTI, 18, 6, 0.2);
      face = 'happy';
    }

    if (state === 'fly' && run.done) {
      state = 'landed';
      landedTimer = 0;
      face = victoryRun ? 'happy' : 'ko';
    }
    if (state === 'landed') {
      landedTimer += raw;
      if (landedTimer > 0.8) openSummary();
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.vy -= p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.spin * dt;
    if (p.y < 0.05 && p.gravity > 0) {
      p.y = 0.05;
      p.vy *= -0.3;
      p.vx *= 0.6;
    }
  }

  updateCamera(raw);
}

// ---------------------------------------------------------------- render
function outlinedText(text: string, x: number, y: number, size: number, fill: string, align: CanvasTextAlign = 'center'): void {
  ctx.font = `900 ${size}px 'Trebuchet MS', 'Segoe UI', sans-serif`;
  ctx.textAlign = align;
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size * 0.16);
  ctx.strokeStyle = '#1d1b2e';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}

function render(): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBackground(ctx, cam, time);

  const shake = juice.getShakeOffset(16);
  ctx.save();
  ctx.translate(shake.x, shake.y);
  drawGround(ctx, cam);
  drawProps(ctx, cam, run.props, time);

  const inAim = state === 'aim';
  const pouch = inAim ? pouchPos() : null;
  if (cam.x - cam.W / 2 / cam.ppm < 4) drawSlingshot(ctx, cam, pouch ? pouch.x : 0, pouch ? pouch.y : 0, inAim);
  if (!chair.attached) {
    const [cx, cy] = worldToScreen(cam, chair.x, chair.y);
    drawChair(ctx, cx, cy, chair.rot, cam.ppm);
  }
  drawPlayer(ctx, cam, {
    coreX: pouch ? pouch.x : run.x,
    coreY: pouch ? pouch.y : run.y,
    rag,
    chair,
    face,
    hat: save.hat,
    hasRocket: save.levels.fuel > 0,
    thrusting: run.thrusting && state === 'fly',
    time,
  });
  drawParticles(ctx, cam, particles);

  if (inAim && aimPower > 0.05 && pouch) {
    const speed = run.stats.launchSpeed * (0.35 + 0.65 * aimPower) * (coffeeActive ? 1.2 : 1);
    drawTrajectory(ctx, cam, pouch.x, pouch.y, Math.cos(aimAngle) * speed, Math.sin(aimAngle) * speed, GRAVITY);
  }
  ctx.restore();

  const u = Math.min(cam.W, cam.H) / 720;
  // Tutorial hand
  if (inAim && !aiming && !keyCharging && save.runs < 3 && !ui.shopOpen) {
    const [px, py] = worldToScreen(cam, LAUNCH_ORIGIN.x, LAUNCH_ORIGIN.y);
    const t = (time % 1.6) / 1.6;
    const e = t < 0.7 ? t / 0.7 : 1;
    const hx = px - e * 110 * u;
    const hy = py + e * 70 * u;
    ctx.globalAlpha = t < 0.85 ? 1 : (1 - t) / 0.15;
    ctx.font = `${56 * u}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('👆', hx, hy + 30 * u);
    ctx.globalAlpha = 1;
    outlinedText('DRAG BACK & LET GO!', cam.W / 2, cam.H * 0.62, Math.max(22, 34 * u), '#ffffff');
    outlinedText('(or hold SPACE, ↑↓ to aim)', cam.W / 2, cam.H * 0.62 + 30 * u + 8, Math.max(13, 18 * u), '#e5e7eb');
  }
  if (inAim && (aiming || keyCharging)) {
    outlinedText(`${Math.round(aimPower * 100)}%  ·  ${Math.round((aimAngle * 180) / Math.PI)}°`, cam.W / 2, cam.H * 0.2, Math.max(20, 30 * u), '#fff46b');
  }

  // Flight HUD
  if (!inAim) {
    outlinedText(`${Math.floor(run.distance)} m`, cam.W / 2, 64 * u + 30, Math.max(30, 56 * u), '#ffffff');
    outlinedText(`▲ ${Math.floor(Math.max(0, run.y - 0.55))} m   best ${Math.floor(save.best)} m`, cam.W / 2, 64 * u + 58, Math.max(13, 20 * u), '#fff46b');
    if (run.fuelMax > 0) {
      const w = 180 * Math.max(0.8, u);
      const x = cam.W / 2 - w / 2;
      const y = 64 * u + 72;
      ctx.fillStyle = '#1d1b2e';
      ctx.fillRect(x - 3, y - 3, w + 6, 18);
      ctx.fillStyle = '#374151';
      ctx.fillRect(x, y, w, 12);
      ctx.fillStyle = run.thrusting ? '#ffd34d' : '#ff7a1a';
      ctx.fillRect(x, y, (w * run.fuel) / run.fuelMax, 12);
      if (state === 'fly' && run.time < 2.5 && run.fuel > 0 && save.runs < 12) {
        outlinedText('HOLD to fire rocket! 🚀', cam.W / 2, y + 44, Math.max(18, 26 * u), '#ffffff');
      }
    }
  }

  // Floating popups (screen space)
  for (const p of juice.popups) {
    const a = 1 - p.age / p.duration;
    ctx.globalAlpha = Math.max(0, Math.min(1, a * 2));
    const pop = p.age < 0.1 ? 0.6 + (p.age / 0.1) * 0.6 : 1.2 - Math.min(0.2, (p.age - 0.1) * 0.6);
    outlinedText(p.text, p.x, p.y, Math.max(16, 30 * u * p.scale * pop), p.color);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- input
function onFirstGesture(): void {
  audioJuice.unlock();
}

canvas.addEventListener('pointerdown', (e) => {
  onFirstGesture();
  if (adBusy) return;
  if (state === 'aim' && !ui.shopOpen) {
    aiming = true;
    dragX = e.clientX;
    dragY = e.clientY;
    aimPower = 0;
    hideTitle();
    canvas.setPointerCapture(e.pointerId);
  } else if (state === 'fly') {
    thrustPointer = true;
    canvas.setPointerCapture(e.pointerId);
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!aiming) return;
  const dx = dragX - e.clientX;
  const dyUp = e.clientY - dragY;
  const len = Math.hypot(dx, dyUp);
  if (len < 6) {
    aimPower = 0;
    return;
  }
  let ang = Math.atan2(dyUp, dx);
  if (ang < -Math.PI / 2) ang = AIM_MAX; // pulled up-forward: steepest
  aimAngle = Math.max(AIM_MIN, Math.min(AIM_MAX, ang));
  aimPower = Math.min(1, len / (0.28 * Math.min(cam.W, cam.H)));
});

const endPointer = () => {
  if (aiming) {
    aiming = false;
    launch();
  }
  thrustPointer = false;
};
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', () => {
  aiming = false;
  aimPower = 0;
  thrustPointer = false;
});

const isThrustKey = (k: string) => k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W';

window.addEventListener('keydown', (e) => {
  onFirstGesture();
  const k = e.key;
  if (k === ' ' || k.startsWith('Arrow')) e.preventDefault();
  if (k === 'm' || k === 'M') {
    toggleMute();
    return;
  }
  if (adBusy) return;
  if (ui.shopOpen) {
    if (k === 'Escape' || k === 'u' || k === 'U' || k === 'Enter') closeShop();
    return;
  }
  switch (state) {
    case 'aim':
      if (k === 'ArrowUp' || k === 'w' || k === 'W') aimAngle = Math.min(AIM_MAX, aimAngle + 0.035);
      else if (k === 'ArrowDown' || k === 's' || k === 'S') aimAngle = Math.max(AIM_MIN, aimAngle - 0.035);
      else if (k === 'u' || k === 'U') openShop();
      else if (k === ' ' && !e.repeat && !keyCharging) {
        keyCharging = true;
        chargeT = 0;
        hideTitle();
      }
      break;
    case 'fly':
      if (isThrustKey(k)) thrustKey = true;
      break;
    case 'summary':
      if (!e.repeat && (k === ' ' || k === 'Enter' || k === 'r' || k === 'R')) void claim(false);
      break;
    case 'landed':
      break;
  }
});

window.addEventListener('keyup', (e) => {
  const k = e.key;
  if (k === ' ' && keyCharging) {
    keyCharging = false;
    launch();
  }
  if (isThrustKey(k)) thrustKey = false;
});

document.addEventListener('visibilitychange', () => {
  tabHidden = document.hidden;
  thrustPointer = thrustKey = false;
  applyMute();
});
window.addEventListener('blur', () => {
  thrustPointer = thrustKey = false;
});
window.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------------------------------------------------------------- boot
let last = performance.now();
function frame(now: number): void {
  let raw = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (adPaused || tabHidden) raw = 0;
  update(raw);
  render();
  requestAnimationFrame(frame);
}

async function boot(): Promise<void> {
  portalSdk.loadingStart();
  await portalSdk.init({
    onPause: () => {
      adPaused = true;
      thrustPointer = thrustKey = false;
    },
    onResume: () => {
      adPaused = false;
      last = performance.now();
    },
    onMute: (m) => {
      adMuted = m;
      applyMute();
    },
  });
  applyMute();
  newRun();
  if (save.runs > 0) {
    // Returning player: skip the big title so the world reads instantly.
    titleVisible = false;
    ui.hideTitle();
  }
  requestAnimationFrame((t) => {
    last = t;
    frame(t);
    portalSdk.loadingFinished();
  });
}

// Dev-only inspection hook (tree-shaken out of production builds).
if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__yeet = {
    info: () => ({ state, x: run.x, y: run.y, vx: run.vx, vy: run.vy, props: run.props.length, particles: particles.length }),
    teleport: (x: number, y: number, vx = 30, vy = 0) => {
      if (state !== 'fly') return 'launch first';
      run.x = x;
      run.y = y;
      run.vx = vx;
      run.vy = vy;
      return 'ok';
    },
  };
}

void boot();
