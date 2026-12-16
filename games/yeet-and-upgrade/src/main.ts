import './ui.css';
import { LEARNED_AT, drawChips, drawPrompt, type Chip, type Learned, type PowerId } from './powerHud.ts';
import { drawRibbon, drawTrailPreview } from './renderTrails.ts';
import { portalSdk } from '../../../shared/portalSdk.ts';
import { loadSave, writeSave } from './save.ts';
import { audioJuice } from './yeetAudio.ts';
import { GameJuice } from '../../../shared/gameJuice.ts';
import { Scoreboard, type BoardKind, type BoardView } from '../../../shared/scoreboard.ts';
import {
  CHALLENGES,
  STAR_HATS,
  type Challenge,
  type ChallengeKind,
  CAPTIONS,
  GRAVITY,
  MILESTONES,
  ROCKET_ANGLE,
  UPGRADES,
  UPGRADE_UNLOCK_RUNS,
  UPGRADE_UNLOCK_RANK,
  RANKS,
  RANK_DRAG,
  PERKS,
  type PerkId,
  ZONE_EMAILS,
  ZERO_LEVELS,
  ZONES,
  computeStats,
  upgradeCost,
  MAX_LEVEL,
  HAT_NAMES,
  SMASH,
  OUTFITS,
  CHARS,
  RIDES,
  LAUNCHERS,
  clampAim,
  type LauncherId,
  type FeatKind,
  type Outfit,
  SKINS,
  HAIRS,
  HAIR_STYLES,
  type BodyId,
  type HairStyleId,
  hatUnlockDistance,
  type OutfitId,
  type CharId,
  type RideId,
  type HatId,
  type Levels,
  type UpgradeId,
  THINGS,
  GIFT_ODDS,
  GIFT_POOL,
  TRAILS,
  type GiftItem,
  type Rarity,
  type TrailId,
} from './config.ts';
import { drawTraffic } from './renderAmbient.ts';
import { pickLang, tf, tr } from './i18n.ts';
import { LAUNCH_ORIGIN, PERFECT_MAX, PERFECT_MIN, Run, SURPRISES, computePayout, season, type Payout, type SimEvent, type SurpriseId, WEATHERS, type WeatherId } from './sim.ts';
import { drawSurprise } from './renderSurprise.ts';
import { LooseChair, P, Ragdoll } from './ragdoll.ts';
import { drawDebris, drawRings, type Debris, type Ring } from './renderSmash.ts';
import { drawLauncher } from './renderGear.ts';
import { HYPE, PRAISE_TIME, PraiseMeter, rateFlight } from './praise.ts';
import { drawBolt, drawWeather, drawWeatherTint } from './renderWeather.ts';
import { drawFlung } from './renderProps2.ts';
const praise = new PraiseMeter();
/** One-off height/speed compliments already given this flight. */
let praisedHigh = false;
let praisedFast = false;
import {
  drawBackground,
  drawRide,
  drawGround,
  drawParticles,
  drawPlayer,
  drawProps,
  drawTrajectory,
  drawBestFlag,
  drawSpeedLines,
  drawLooseHat,
  drawParachute,
  drawWorldClouds,
  drawForeground,
  drawSnow,
  drawSnowCap,
  worldToScreen,
  type Camera,
  type Face,
  type Look,
  type Particle,
  gfx,
} from './render.ts';
import { UI, money, type ShopItem, type ShopTab, type TopData } from './ui.ts';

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
  /** Version of the MILESTONES list the `milestones` count refers to (2 added the $400 Bonus at 2,150 m and moved the $1.2K Bonus to 2,600 m). */
  msV: number;
  coffee: boolean;
  outfit: OutfitId;
  outfits: OutfitId[];
  ride: RideId;
  rides: RideId[];
  skin: number;
  hair: number;
  /** Hairstyle and guy/gal (wardrobe; free). */
  hairStyle: HairStyleId;
  body: BodyId;
  /** Local date key of the last Daily Paycheck. */
  daily: string;
  streak: number;
  perks: PerkId[];
  /** Job title index into RANKS (promotions). */
  rank: number;
  /** Best distance in the current lap (milestones and the promotion goal use this; `best` is all-time). */
  lapBest: number;
  launcher: LauncherId;
  launchers: LauncherId[];
  /** Lifetime counters for exclusive-costume feats. */
  feats: { bounces: number; smashes: number; tnt: number };
  streakBest: number;
  /** Music off (sound effects stay on). */
  musicOff: boolean;
  char: CharId;
  chars: CharId[];
  /** The three open challenges, challenge stars earned, Sick Days banked, last free swap. */
  challenges: Challenge[];
  stars: number;
  savers: number;
  swapDay: string;
  /** The first-launch "dream" (a taste of max power) has played. */
  dreamed: boolean;
  /** Mid-flight surprises seen (times each), and runs in a row without one (raises the odds). */
  surprises: Partial<Record<SurpriseId, number>>;
  surpriseMiss: number;
  /** Prop kinds already explained by a "what's this?" card ('?' = save from before the cards). */
  seenThings: string[];
  /** Mystery Gifts: unopened, found in total; trails owned and worn. */
  gifts: number;
  giftsFound: number;
  trails: TrailId[];
  trail: TrailId;
  /** Flights in which each power was used, for the button prompts (powerHud.ts). */
  learned: Learned;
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
  msV: 1,
  coffee: false,
  outfit: 'intern',
  outfits: ['intern'],
  ride: 'chair',
  rides: ['chair'],
  skin: 0,
  hair: 0,
  hairStyle: 'classic',
  body: 'guy',
  daily: '',
  streak: 0,
  perks: [],
  rank: 0,
  // -1 = missing (saves from before promotions); loadSave fills defaults, so the migration below needs a sentinel.
  lapBest: -1,
  launcher: 'sling',
  launchers: ['sling'],
  feats: { bounces: 0, smashes: 0, tnt: 0 },
  streakBest: 0,
  musicOff: false,
  char: 'dave',
  chars: ['dave'],
  challenges: [],
  stars: 0,
  savers: 0,
  swapDay: '',
  dreamed: false,
  surprises: {},
  surpriseMiss: 0,
  seenThings: ['?'],
  gifts: 0,
  giftsFound: 0,
  trails: ['none'],
  trail: 'none',
  learned: { rocket: 0, burst: 0, chute: 0, bounce: 0 },
});
// Players from before the dream never see it (it's an intro, not a reward).
if (save.runs > 0) save.dreamed = true;
if (!save.surprises || typeof save.surprises !== 'object') save.surprises = {};
if (!(save.surpriseMiss >= 0)) save.surpriseMiss = 0;
if (!(save.gifts >= 0)) save.gifts = 0;
if (!(save.giftsFound >= 0)) save.giftsFound = 0;
if (!Array.isArray(save.trails) || !save.trails.includes('none')) save.trails = ['none'];
if (!save.trails.includes(save.trail)) save.trail = 'none';
save.learned = Object.assign({ rocket: 0, burst: 0, chute: 0, bounce: 0 }, save.learned);
// Players from before the cards have met everything up to their best zone: no cards for those.
if (!Array.isArray(save.seenThings) || save.seenThings[0] === '?') save.seenThings = save.runs > 0 ? THINGS.filter((t) => t.zone <= save.bestZone).map((t) => t.kind) : [];
if (!Array.isArray(save.challenges)) save.challenges = [];
save.challenges = save.challenges.filter((c) => CHALLENGES.some((d) => d.kind === c?.kind) && c.n > 0).slice(0, 3);
if (!(save.stars >= 0)) save.stars = 0;
if (!(save.savers >= 0)) save.savers = 0;
if (!Array.isArray(save.perks)) save.perks = [];
// Saves from before promotions: Intern, and this lap is everything played so far (nothing is lost).
if (typeof save.rank !== 'number' || !(save.rank >= 0)) save.rank = 0;
save.rank = Math.min(RANKS.length - 1, Math.floor(save.rank));
if (typeof save.lapBest !== 'number' || !(save.lapBest >= 0)) save.lapBest = save.best || 0;
if (save.rank === 0 && save.lapBest < save.best) save.lapBest = save.best; // Intern lap = everything played so far
// Milestones v2 inserted the $400 Bonus (index 7, 2,150 m) between THURSDAY and the $1.2K Bonus. A save that already
// passed the $1.2K Bonus skips the new one; a save stopped at THURSDAY collects it on its next summary if it's past it.
if (save.msV !== 2) {
  if (save.milestones >= 8) save.milestones++;
  save.msV = 2;
}
save.levels = { ...ZERO_LEVELS, ...save.levels };
if (!Array.isArray(save.hats) || !save.hats.length) save.hats = ['none'];
if (!Array.isArray(save.outfits) || !save.outfits.includes('intern')) save.outfits = ['intern'];
if (!Array.isArray(save.rides) || !save.rides.includes('chair')) save.rides = ['chair'];
if (!save.outfits.includes(save.outfit)) save.outfit = 'intern';
if (!save.rides.includes(save.ride)) save.ride = 'chair';
if (!Array.isArray(save.launchers) || !save.launchers.includes('sling')) save.launchers = ['sling'];
if (!save.launchers.includes(save.launcher)) save.launcher = 'sling';
if (!Array.isArray(save.chars) || !save.chars.includes('dave')) save.chars = ['dave'];
if (!save.chars.includes(save.char)) save.char = 'dave';
save.feats = { bounces: 0, smashes: 0, tnt: 0, ...(save.feats as Partial<SaveData['feats']>) };
if (!(save.streakBest >= save.streak)) save.streakBest = save.streak || 0;
const persist = () => writeSave(SAVE_KEY, save);

// ---------------------------------------------------------------- December theme
// Snow, snowmen and a free Santa Hat from Dec 1 to Jan 6 (?xmas=1 / ?xmas=0 to force it on or off).
const xmasParam = new URLSearchParams(location.search).get('xmas');
const today = new Date();
const festive = xmasParam ? xmasParam === '1' : today.getMonth() === 11 || (today.getMonth() === 0 && today.getDate() <= 6);
gfx.festive = festive;
season.festive = festive;
if (festive && !save.hats.includes('santa')) {
  save.hats.push('santa');
  persist();
  // Not over the title or the very first flight: wait for the first quiet moment after a run.
  const tell = () => {
    if (save.runs > 0 && !dreaming && state === 'aim') ui.toast('🎄 Holiday gift: a Santa Hat! Wear it from Looks.');
    else window.setTimeout(tell, 1500);
  };
  window.setTimeout(tell, 1800);
}

// ---------------------------------------------------------------- canvas
const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d', { alpha: false })!;
let dpr = 1;
const cam: Camera = { x: 0, y: 0, ppm: 40, W: 1, H: 1, bx: 0, scroll: 0 };
// ---------------------------------------------------------------- promo clip mode (dev only)
// ?clip=16x9|2x3|9x16|1x1 renders the canvas at exactly a video size (2× these CSS sizes: 1920×1080, 1080×1620,
// 1080×1920, 1200×1200) with no HTML UI, no cursor and no HUD text, letterboxed in the window. __clip.take() then
// plays a scripted take and saves it frame by frame through the dev server (vite.config.ts → clips/<name>/).
// Production builds drop all of it.
const CLIP_SIZES: Record<string, [number, number]> = { '16x9': [960, 540], '2x3': [540, 810], '9x16': [540, 960], '1x1': [600, 600] };
const CLIP: [number, number] | null = import.meta.env.DEV ? (CLIP_SIZES[new URLSearchParams(location.search).get('clip') ?? ''] ?? null) : null;
/** Draw the cover title over the frame (and hide popups and banners): used for the cover stills. */
let clipTitle = false;
/** The scripted take forces the maxed-out "dream" flight on its next launch. */
let clipDream = false;
/** While a take renders, the normal frame loop stands still. */
let clipRendering = false;
/** During a take's big flight: the most world (metres tall) the camera may show, so the intern stays readable. */
let clipZoom = 0;
if (CLIP) {
  document.getElementById('ui')!.style.display = 'none';
  document.body.style.cursor = 'none';
  document.body.style.background = '#000';
}
// ---------------------------------------------------------------- weak-laptop mode
// ?q=low forces it, ?q=high disables it; otherwise it switches on by itself when frames run slow.
const qParam = new URLSearchParams(location.search).get('q');
gfx.low = qParam === 'low';
// The livelier character look (chibi proportions, shading, livelier face) is the default; ?look=classic shows the old one.
gfx.chibi = new URLSearchParams(location.search).get('look') !== 'classic';
let frameMsAvg = 16.7;
let slowFor = 0;
/** Measure real frame time while playing; after ~1.5 s under ~40 fps, drop to low quality (once, no flapping). */
function watchPerformance(rawSec: number, now: number): void {
  if (gfx.low || CLIP || qParam === 'high' || rawSec <= 0 || now - bootAt < 4000) return;
  frameMsAvg += (rawSec * 1000 - frameMsAvg) * 0.05;
  slowFor = frameMsAvg > 25 ? slowFor + rawSec : 0;
  if (slowFor > 1.5) {
    gfx.low = true;
    ui.setLowFx(true);
    resize();
    console.info('[yeet] slow frames (' + frameMsAvg.toFixed(1) + ' ms avg): switched to low-detail mode');
  }
}
const bootAt = performance.now();

let compact = false;
function resize(): void {
  if (CLIP) {
    dpr = 2;
    [cam.W, cam.H] = CLIP;
    canvas.width = cam.W * dpr;
    canvas.height = cam.H * dpr;
    const k = Math.min(window.innerWidth / cam.W, window.innerHeight / cam.H);
    canvas.style.inset = 'auto';
    canvas.style.width = `${cam.W * k}px`;
    canvas.style.height = `${cam.H * k}px`;
    canvas.style.left = `${(window.innerWidth - cam.W * k) / 2}px`;
    canvas.style.top = `${(window.innerHeight - cam.H * k) / 2}px`;
    return;
  }
  // Low mode renders at (at most) 1 CSS pixel per canvas pixel, or less on big screens: fill rate is
  // what weak integrated GPUs choke on first.
  // Measure the canvas itself: while a phone browser's bars slide in and out, innerWidth/innerHeight can lag behind it.
  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;
  dpr = gfx.low ? Math.min(1, 1280 / Math.max(1, w)) : Math.min(window.devicePixelRatio || 1, 2);
  cam.W = w;
  cam.H = h;
  // A phone held sideways: little height, so canvas texts shrink too (ui.css has the same breakpoint).
  compact = h < 500 && w > h;
  // Chrome on iPhone already keeps the page beside the notch, yet still reports the notch's size: don't leave the room
  // twice. Only a page as wide as the screen really runs under it (Safari, full screen).
  const across = w > h ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
  document.getElementById('ui')?.classList.toggle('besidenotch', w < across - 20);
  canvas.width = Math.round(cam.W * dpr);
  canvas.height = Math.round(cam.H * dpr);
}
window.addEventListener('resize', () => {
  resize();
  refreshRotateHint();
});
// Phone browsers can change the page size without a 'resize' (bars hiding, leaving full screen).
if (!CLIP && 'ResizeObserver' in window) {
  new ResizeObserver(() => {
    if (canvas.clientWidth !== cam.W || canvas.clientHeight !== cam.H) resize();
  }).observe(canvas);
}
resize();

/** Touch device held upright, on the launch screen, not skipped this session. */
function refreshRotateHint(): void {
  let skipped = false;
  try {
    skipped = sessionStorage.getItem('yeet-rotate-ok') === '1';
  } catch {
    /* ignore */
  }
  const portrait = window.innerHeight > window.innerWidth * 1.1;
  // CrazyGames asks games to use its device info, not touch detection (touchscreen laptops). Elsewhere, fall back
  // to a coarse pointer.
  // On a domain CrazyGames doesn't know, the SDK is "disabled" and merely reading SDK.user throws.
  let sdkDevice: string | undefined;
  try {
    sdkDevice = (window as unknown as { CrazyGames?: { SDK?: { user?: { systemInfo?: { device?: { type?: string } } } } } }).CrazyGames?.SDK?.user
      ?.systemInfo?.device?.type;
  } catch {
    /* SDK disabled on this domain */
  }
  const touch = sdkDevice ? sdkDevice !== 'desktop' : (window.matchMedia?.('(pointer: coarse)').matches ?? false);
  // ui/state are defined further down; this only runs after boot (resize events, newRun).
  ui.setRotateHint(portrait && touch && !skipped && state === 'aim' && !ui.shopOpen);
}

// ---------------------------------------------------------------- state
type State = 'aim' | 'fly' | 'landed' | 'summary';
const STEP = 1 / 120;
const launcherDef = () => LAUNCHERS.find((l) => l.id === save.launcher) ?? LAUNCHERS[0];
const aimMin = () => (launcherDef().minDeg * Math.PI) / 180;
const aimMax = () => (launcherDef().maxDeg * Math.PI) / 180;

const juice = new GameJuice();
const rag = new Ragdoll();
const chair = new LooseChair();
let state: State = 'aim';
let seed = 1;
/** Stats for the current upgrades, perks and job title. */
function stats() {
  return computeStats(save.levels, save.perks, save.rank, save.ride, save.launcher, save.char);
}
/** Distance of this lap's promotion goal (0 for the top title). */
function goalDist(): number {
  const g = RANKS[save.rank].goal;
  return g < 0 ? 0 : ZONES[g].start;
}
function promotionReady(): boolean {
  return goalDist() > 0 && save.lapBest >= goalDist();
}
let run = makeRun();
// ---------------------------------------------------------------- first-launch dream
// Brand-new players' first launch is a dream: maxed-out gear, the rocket roaring, zones flying by.
// After a few seconds the alarm rings and the real (starter) run begins. Shows where the game goes.
const dreamParam = new URLSearchParams(location.search).get('dream') === '1';
const surpriseParam = new URLSearchParams(location.search).get('surprise');
const giftParam = new URLSearchParams(location.search).get('gift') === '1';
let dreaming = false;
let dreamT = 0;
const DREAM_SEC = 10;
/** Where the dream ends: a moment of fireworks inside THE WEEKEND. */
const DREAM_GOAL = ZONES[5].start + 250;
/** Dream autopilot: skim the rooftops (so every zone is seen) and arrive at THE WEEKEND on time. */
function dreamSteer(): void {
  if (dreamT < 1.1) return; // let the launch arc play first
  const left = Math.max(0.6, 8.2 - dreamT);
  const want = run.x < DREAM_GOAL ? Math.min(650, Math.max(90, (DREAM_GOAL - run.x) / left)) : 60;
  run.vx += (want - run.vx) * 0.04;
  const alt = 10 + 4 * Math.sin(dreamT * 1.7);
  run.vy += ((alt - run.y) * 1.6 - run.vy) * 0.05;
}
function dreamStats() {
  const max = { ...save.levels };
  for (const u of UPGRADES) max[u.id] = MAX_LEVEL;
  return computeStats(max as Levels, [], 0, save.ride, save.launcher, save.char);
}
async function wakeUp(): Promise<void> {
  if (!dreaming) return;
  dreaming = false;
  save.dreamed = true;
  persist();
  ui.setDream(false);
  audioJuice.setLoop(false);
  for (let i = 0; i < 3; i++) window.setTimeout(() => audioJuice.playBoing(900), i * 170);
  const shown = ui.wakeUp();
  // Swap to the real first run at once (the white flash hides the cut), so nothing from the dream counts.
  praise.reset();
  particles = [];
  newRun();
  modal = true;
  await shown;
  modal = false;
}
let particles: Particle[] = [];
let time = 0;
let acc = 0;
let landedTimer = 0;
let face: Face = 'nervous';
/** Short reaction face during flight (falls back to screaming). */
let reactT = 0;
function reactFace(f: Face, sec: number): void {
  if (state !== 'fly') return;
  face = f;
  reactT = sec;
}
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const sgn = () => (Math.random() < 0.5 ? -1 : 1);

/** Slapstick body reactions: every hit throws the limbs around differently. Cosmetic only. */
function bodyReact(e: SimEvent): void {
  switch (e.type) {
    case 'smash':
      rag.kick(sgn() * rnd(6, 14), rnd(5, 14), STEP);
      rag.spinKick(sgn() * rnd(2, 7), STEP);
      if (Math.random() < 0.3) reactFace('dizzy', 0.6);
      break;
    case 'trampoline':
    case 'umbrella':
    case 'bouncy':
    case 'meteor':
    case 'ramp':
      rag.spinKick(rnd(10, 16), STEP); // backflip
      reactFace('happy', 0.6);
      break;
    case 'perfectBounce':
      rag.spinKick(-rnd(14, 20), STEP); // front flip
      reactFace('happy', 0.7);
      break;
    case 'gull':
      rag.kick(-rnd(8, 14), rnd(4, 9), STEP);
      rag.spinKick(rnd(8, 14), STEP);
      reactFace('dizzy', 1);
      break;
    case 'balloon':
      rag.kick(0, -12, STEP);
      reactFace('happy', 0.8);
      break;
    case 'grill':
      rag.spinKick(-rnd(16, 22), STEP);
      reactFace('scream', 0.5);
      break;
    case 'mud':
      if (e.power > 0) reactFace('dizzy', 1.1);
      break;
    case 'impact':
      if (e.power > 11) reactFace('dizzy', 0.9);
      break;
    case 'burst':
    case 'perfectBurst':
      rag.kick(-12, -5, STEP);
      if (e.type === 'perfectBurst') rag.spinKick(-10, STEP);
      reactFace('happy', 0.5);
      break;
    case 'rideOff':
      rag.kick(sgn() * 8, 10, STEP);
      break;
    case 'palm':
      rag.spinKick(-rnd(16, 22), STEP);
      reactFace('happy', 0.6);
      break;
    case 'hedge':
    case 'meeting':
      rag.kick(-rnd(6, 10), rnd(6, 12), STEP);
      rag.spinKick(sgn() * rnd(5, 9), STEP);
      reactFace('dizzy', 1);
      break;
    case 'critter':
      rag.kick(sgn() * rnd(5, 10), rnd(5, 12), STEP);
      if (e.prop?.critter === 'dog' || e.prop?.critter === 'cow') {
        rag.spinKick(rnd(8, 14), STEP);
        reactFace('happy', 0.6);
      } else rag.spinKick(sgn() * rnd(3, 7), STEP);
      break;
    case 'sprinkler':
    case 'jet':
      rag.kick(-8, -6, STEP);
      reactFace('happy', 0.5);
      break;
  }
}
let visH = 10;
let victoryRun = false;
let lastPayout: Payout = { distanceCash: 0, heightCash: 0, coinCash: 0, smashCash: 0, total: 0 };
let flameTick = 0;
let skidTick = 0;
let crashLead = 0.2;
let snapT = 99;
let lastTensionStep = 0;
let bestAtLaunch = 0;
let recordAnnounced = false;
let lastHundred = 0;
let hudPulse = 0;
let debris: Debris[] = [];
let rings: Ring[] = [];
/** White screen flash after explosions (alpha). */
let flash = 0;
/** Seconds of slow motion left (big chain reactions). */
let slowMo = 0;
/** Her voice is higher than his. */
const myVoice = (): number => (save.body === 'gal' ? 1.38 : 0.88);
const hatBody = new LooseChair(0.2);
let hatOff = false;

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
/** A reward overlay is open: world input is ignored. */
let modal = false;
/** Zone reached for the first time during this run (-1 = none). */
let newZone = -1;

const sessionStart = performance.now();
let lastAdAt = sessionStart;
let lastCrateAt = sessionStart - 120_000;
let runsThisSession = 0;
let teasedTomorrow = false;
let coffeeActive = save.coffee;
let adBusy = false;
let adPaused = false;
let adMuted = false;
let tabHidden = false;
/** CrazyGames' own "mute audio" setting (SDK game.settings.muteAudio). It wins over the in-game sound button. */
let sdkMuted = false;
/**
 * A Basic Launch build (`VITE_ADS=off npm run package`): CrazyGames disables ads in Basic Launch, so no ▶ AD
 * button is shown at all (no button without effect) and no midgame ad is requested.
 */
const ADS_OFF = import.meta.env.VITE_ADS === 'off';
let celebratedThisRun = false;
let lastCelebrateAt = -Infinity;
/**
 * CrazyGames' happytime() confetti is for real achievements and should be used sparingly: at most once per run and
 * once every 2 minutes. A promotion (the biggest moment) always gets it.
 */
function celebrate(force = false): void {
  const now = performance.now();
  if (!force && (celebratedThisRun || now - lastCelebrateAt < 120_000)) return;
  celebratedThisRun = true;
  lastCelebrateAt = now;
  portalSdk.happyTime();
}

// ---------------------------------------------------------------- UI
const ui = new UI(document.getElementById('ui')!, {
  onMute: toggleMute,
  onShop: openShop,
  onCoffee: () => void buyCoffee(),
  onCoffeeCash: () => buyCoffeeCash(),
  onClaim: (double) => void claim(double),
  onBuy: buyUpgrade,
  onSwapChallenge: (i) => swapChallenge(i),
  onSkipDream: () => void wakeUp(),
  onHat: (id) => {
    if (!save.hats.includes(id)) {
      trying = id;
      audioJuice.playBoing(330);
      openShop();
      return;
    }
    trying = '';
    save.hat = id;
    persist();
    audioJuice.playBoing(300);
    openShop();
  },
  onTab: (tab) => {
    shopTab = tab;
    trying = '';
    if (tab === 'top') void loadBoard();
    else openShop();
  },
  onBoardKind: (kind) => {
    boardKind = kind;
    void loadBoard();
  },
  onOutfit: (id) => equip('outfit', id),
  onChar: (id) => equip('char', id),
  onRide: (id) => equip('ride', id),
  onLauncher: (id) => equip('launcher', id),
  onSkin: (i) => {
    save.skin = i;
    persist();
    openShop();
  },
  onHair: (i) => {
    save.hair = i;
    persist();
    openShop();
  },
  onHairStyle: (id) => {
    save.hairStyle = id;
    persist();
    openShop();
  },
  onBody: (b) => {
    // A gal with the classic short cut gets a ponytail to start with (any style can be picked after).
    if (b === 'gal' && save.body !== 'gal' && save.hairStyle === 'classic') save.hairStyle = 'ponytail';
    if (b === 'guy' && save.body === 'gal' && save.hairStyle === 'ponytail') save.hairStyle = 'classic';
    save.body = b;
    persist();
    openShop();
  },
  onCrate: () => void openCrate(),
  onCloseShop: closeShop,
  onPromote: () => void promote(),
  onBoard: () => void openBoard(),
  onGift: (kind, id) => {
    if (kind === 'outfit') return equip('outfit', id);
    // Hats and trails: tap an unowned one to preview it; owned ones are worn.
    const owned = kind === 'hat' ? save.hats.includes(id as HatId) : save.trails.includes(id as TrailId);
    if (!owned) {
      trying = id;
      audioJuice.playBoing(330);
    } else {
      trying = '';
      if (kind === 'hat') save.hat = id as HatId;
      else save.trail = id as TrailId;
      persist();
      audioJuice.playBoing(260);
    }
    openShop();
  },
  onOpenGift: () => void openGift(),
  onLang: (code) => {
    persist();
    pickLang(code);
  },
});
ui.setLowFx(gfx.low);
queueMicrotask(() => {
  refreshBoardBtn();
  // Returning players see their weekly rank on the trophy button right away.
  if (board.enabled && save.best > 0)
    void board.top('week', 1).then((v) => {
      if (v?.me) {
        myWeekRank = rankShort(v.me.rank, v.me.approx, v.me.top);
        refreshBoardBtn();
      }
    });
});

let shopTab: ShopTab = 'upgrades';

// ---------------------------------------------------------------- online leaderboard
// Hidden entirely when the build has no VITE_LEADERBOARD_URL (see server/leaderboard/README.md).
const board = new Scoreboard('yeet-and-upgrade', import.meta.env.VITE_LEADERBOARD_URL);
let boardKind: BoardKind = 'week';
let boardState: TopData['state'] = 'loading';
let boardView: BoardView | null = null;

function topData(): TopData | null {
  if (!board.enabled) return null;
  const v = boardState === 'ready' && boardView?.board === boardKind ? boardView : null;
  return {
    kind: boardKind,
    state: boardState,
    rows: v?.entries ?? [],
    me: v?.me ?? null,
    total: v?.total ?? 0,
    resetsAt: v?.resetsAt ?? null,
    myName: board.playerName,
    privacyUrl: board.privacyUrl,
  };
}

/** Weekly rank shown on the HUD trophy button (refreshed on load and after each submitted run). */
let myWeekRank = '';
function refreshBoardBtn(): void {
  ui.setBoard(board.enabled ? myWeekRank || 'TOP' : null, Boolean(myWeekRank));
}

async function openBoard(): Promise<void> {
  if (state === 'summary') await claim(false);
  if (state !== 'aim') return;
  shopTab = 'top';
  openShop();
  void loadBoard();
}

function rankShort(rank: number, approx?: boolean, topPct?: number): string {
  if (approx && topPct) return tf('TOP {n}%', { n: topPct });
  return `#${rank}`;
}

async function loadBoard(): Promise<void> {
  const kind = boardKind;
  boardState = 'loading';
  openShop();
  const v = await board.top(kind, 10);
  if (kind !== boardKind) return; // switched tabs meanwhile
  boardView = v;
  boardState = v ? 'ready' : 'offline';
  if (v && kind === 'week' && v.me) {
    myWeekRank = rankShort(v.me.rank, v.me.approx, v.me.top);
    refreshBoardBtn();
  }
  if (ui.shopOpen && shopTab === 'top') openShop();
}

function rankLine(rank: number, total: number, approx?: boolean, topPct?: number): string {
  if (approx && topPct) {
    if (topPct <= 50) return tf("You're in the top {n}% this week ({total} players)", { n: topPct, total: total.toLocaleString('en-US') });
    const beat = Math.floor(((total - rank) / total) * 100);
    return beat >= 1 ? tf('You beat {n}% of players this week. Keep climbing!', { n: beat }) : tr("You're on this week's board. Every metre climbs it!");
  }
  if (rank === 1) return tf('#1 in the world this week! ({total} players)', { total });
  if (rank <= 10) return tf("Top 10! You're #{n} this week", { n: rank });
  return tf("You're #{n} of {total} this week", { n: rank, total });
}
const previewRag = new Ragdoll();
const previewChair = new LooseChair();

function currentLook(): Look {
  const ch = CHARS.find((c) => c.id === (CHARS.some((c) => c.id === trying) ? trying : save.char)) ?? CHARS[0];
  return {
    feature: ch.feature,
    skin: ch.skin ?? SKINS[save.skin] ?? SKINS[0],
    hair: ch.hair ?? HAIRS[save.hair] ?? HAIRS[0],
    outfit: OUTFITS.find((o) => o.id === (OUTFITS.some((o) => o.id === trying) ? trying : save.outfit)) ?? OUTFITS[0],
    ride: RIDES.some((r) => r.id === trying) ? (trying as RideId) : save.ride,
    style: HAIR_STYLES.some((h) => h.id === save.hairStyle) ? save.hairStyle : 'classic',
    body: save.body === 'gal' ? 'gal' : 'guy',
  };
}

/** Item being previewed in the shop before buying ('' = none). */
let trying = '';

/** Wear/use an owned item. Not owned: first tap previews it, a second tap buys it (when allowed and affordable). */
function equip(kind: 'outfit' | 'ride' | 'launcher' | 'char', id: string): void {
  const list: { id: string; cost: number; name: string; rank?: number; feat?: unknown; gift?: unknown }[] = kind === 'outfit' ? OUTFITS : kind === 'ride' ? RIDES : kind === 'char' ? CHARS : LAUNCHERS;
  const owned: string[] = kind === 'outfit' ? save.outfits : kind === 'ride' ? save.rides : kind === 'char' ? save.chars : save.launchers;
  const def = list.find((d) => d.id === id);
  if (!def) return;
  if (!owned.includes(id)) {
    if (trying !== id || def.feat || def.gift || (def.rank ?? 0) > save.rank || def.cost > save.cash) {
      trying = id;
      audioJuice.playBoing(330);
      openShop();
      return;
    }
    trying = '';
    save.cash -= def.cost;
    owned.push(id);
    audioJuice.playCoin();
    audioJuice.playCombo(10);
    ui.toast(tf(kind === 'outfit' ? 'New look: {name}!' : kind === 'char' ? '{name} joins the team!' : 'New gear: {name}!', { name: tr(def.name) }));
    modal = false;
    ui.setCash(save.cash);
  } else audioJuice.playBoing(260);
  trying = '';
  if (kind === 'outfit') save.outfit = id as OutfitId;
  else if (kind === 'char') save.char = id as CharId;
  else if (kind === 'ride') save.ride = id as RideId;
  else {
    save.launcher = id as LauncherId;
    aimAngle = clampAim(save.launcher, aimAngle);
  }
  persist();
  openShop();
}

/** Hairstyle tiles in the wardrobe: the player's own head (skin, hair color, guy/gal) in each style. Drawn once per shop render. */
function drawHairIcons(): void {
  const base = currentLook();
  for (const [style, c] of ui.hairIcons) {
    const W = c.clientWidth;
    const H = c.clientHeight;
    if (!W || !H) continue;
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    const p = c.getContext('2d');
    if (!p) continue;
    p.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Framed on the head, with room above for crests and spikes (the chibi head is 1.4x bigger).
    const k = gfx.chibi ? 1.4 : 1;
    const cam: Camera = { x: previewRag.px[P.head] + 0.05 * k, y: previewRag.py[P.head] + 0.12 * k, ppm: H / (0.97 * k), W, H };
    drawPlayer(p, cam, {
      coreX: 0,
      coreY: 0,
      rag: previewRag,
      chair: previewChair,
      face: 'happy',
      hat: 'none',
      look: { ...base, outfit: OUTFITS[0], style, feature: base.feature === 'robot' ? 'none' : base.feature },
      hasRocket: false,
      thrusting: false,
      time: 0,
    });
  }
}

function drawPreview(): void {
  const c = ui.preview;
  if (!c) return;
  const px = Math.round(c.clientWidth * dpr);
  if (!px) return;
  if (c.width !== px) {
    c.width = px;
    c.height = Math.round(c.clientHeight * dpr);
  }
  const p = c.getContext('2d');
  if (!p) return;
  p.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = c.clientWidth;
  const H = c.clientHeight;
  p.clearRect(0, 0, W, H);
  const tryHat = (HAT_NAMES as Record<string, string>)[trying] && !save.hats.includes(trying as HatId) ? (trying as HatId) : save.hat;
  let pc: Camera = { x: 0.2, y: 0.55, ppm: H / 2.6, W, H };
  let cx = 0;
  let cy = 0;
  if (shopTab === 'gear') {
    // Launcher scene: ground strip, the launcher, the player loaded in it.
    const lid = LAUNCHERS.some((l) => l.id === trying) ? (trying as LauncherId) : save.launcher;
    const ld = LAUNCHERS.find((l) => l.id === lid)!;
    const ang = (((ld.minDeg + ld.maxDeg) / 2) * Math.PI) / 180;
    pc = { x: -1.3, y: 1.85, ppm: H / 5.4, W, H };
    p.fillStyle = '#7fc56b';
    p.fillRect(0, worldToScreen(pc, 0, 0)[1], W, H);
    cx = LAUNCH_ORIGIN.x - Math.cos(ang) * 0.6;
    cy = LAUNCH_ORIGIN.y - Math.sin(ang) * 0.6;
    drawLauncher(p, pc, lid, ang, cx, cy, true, 0, time);
  }
  const tid = TRAILS.some((t) => t.id === trying) ? trying : save.trail;
  const td = shopTab === 'wardrobe' ? TRAILS.find((t) => t.id === tid) : undefined;
  if (td) {
    pc = { ...pc, x: -0.75 };
    drawTrailPreview(p, pc, td, time);
  }
  drawPlayer(p, pc, {
    coreX: cx,
    coreY: cy,
    rag: previewRag,
    chair: previewChair,
    face: trying || Math.sin(time * 0.9) > 0.85 ? 'happy' : 'nervous',
    hat: tryHat,
    look: currentLook(),
    hasRocket: save.levels.fuel > 0,
    thrusting: false,
    time,
  });
}

function applyMute(): void {
  audioJuice.setMuted(save.muted || adMuted || tabHidden || sdkMuted);
  audioJuice.setMusicMuted(save.musicOff);
  ui.setMuted(save.muted, save.musicOff);
}

/** Sound button cycles: everything on → music off → all off → everything on. */
function toggleMute(): void {
  if (!save.muted && !save.musicOff) {
    save.musicOff = true;
    ui.toast('🎵 Music off (sound effects on)');
  } else if (!save.muted) {
    save.muted = true;
    ui.toast('🔇 All sound off');
  } else {
    save.muted = false;
    save.musicOff = false;
    ui.toast('🔊 Music & sound on');
  }
  persist();
  applyMute();
}

// ---------------------------------------------------------------- adaptive music
/** Each zone shifts key and nudges the tempo, so a new zone sounds like a new level. */
const ZONE_KEY: [number, number][] = [
  [0, 1],
  [2, 1.03],
  [-3, 1.05],
  [5, 1.08],
  [-1, 1.12],
  [3, 1.12],
  [-5, 1.06],
  [7, 1.14],
  [-7, 0.88],
];
let musicStarted = false;
let musicZone = -1;
function setMusicZone(z: number): void {
  if (z === musicZone) return;
  musicZone = z;
  const [k, t] = ZONE_KEY[Math.min(ZONE_KEY.length - 1, z)];
  audioJuice.setMusicKey(k, t);
}

/** Called every frame: music opens up and layers in with speed, height and hype. */
function updateMusic(): void {
  if (!musicStarted) return;
  if (state === 'fly') {
    const sp = Math.hypot(run.vx, run.vy);
    const it = Math.min(1, (sp / 55) * 0.55 + (praise.hype / 18) * 0.45 + (run.thrusting ? 0.15 : 0));
    audioJuice.setMusicIntensity(it);
    audioJuice.setMusicFocus(it > 0.8 ? 'fever' : 'play');
    setMusicZone(run.zone);
  } else {
    audioJuice.setMusicIntensity(state === 'landed' ? 0.25 : 0.1);
    audioJuice.setMusicFocus(state === 'landed' ? 'play' : 'menu');
    if (state === 'aim') setMusicZone(0);
  }
}

function affordableCount(): number {
  return UPGRADES.filter((u) => unlockedUpgrade(u.id) && save.levels[u.id] < MAX_LEVEL && upgradeCost(u, save.levels[u.id]) <= save.cash).length;
}

function unlockedUpgrade(id: UpgradeId): boolean {
  return save.runs >= UPGRADE_UNLOCK_RUNS[id] && save.rank >= (UPGRADE_UNLOCK_RANK[id] ?? 0);
}

function refreshAimHud(): void {
  ui.setCash(save.cash);
  ui.setShopBadge(affordableCount());
  const idx = save.milestones;
  const m = MILESTONES[idx];
  const prev = idx > 0 ? MILESTONES[idx - 1].distance : 0;
  const g = RANKS[save.rank].goal;
  // A hat milestone whose hat you already own (later laps) shows its cash bonus instead.
  const lbl = m ? (m.hat && save.hats.includes(m.hat) && m.label === HAT_NAMES[m.hat] ? tf('{cash} Bonus', { cash: money(Math.round(m.bonus * RANKS[save.rank].pay)) }) : tr(m.label)) : '';
  ui.setUnlock(m ? `${lbl}${m.hat && !save.hats.includes(m.hat) ? ' 🎩' : ''}` : '', save.lapBest, m ? m.distance : 0, prev, g >= 0 ? ZONES[g].name : '', goalDist());
  ui.setTitle(RANKS[save.rank].icon, RANKS[save.rank].title);
  ui.setPromo(promotionReady() ? RANKS[save.rank + 1].title : null);
  ui.setCoffee(coffeeActive ? 'active' : save.runs >= 2 ? 'offer' : 'hidden', coffeePrice(), save.cash >= coffeePrice());
  if (challengesOn()) {
    if (ensureChallenges() || awardStarHats(null)) persist();
    const next = STAR_HATS.find((s) => !save.hats.includes(s.hat));
    ui.setChallenges(
      save.challenges.map((c) => ({ icon: chDef(c.kind).icon, text: chDef(c.kind).text(c.n) })),
      save.stars,
      next ? { name: HAT_NAMES[next.hat], stars: next.stars } : null,
      save.swapDay !== dayKey(new Date()),
    );
  } else ui.setChallenges(null, 0, null, false);
}

// ---------------------------------------------------------------- challenges
/** Critters that count as people (the rest are animals). */
const PEOPLE = new Set(['coworker', 'jogger', 'dancer', 'tourist', 'alien']);
const chRun = {} as Record<ChallengeKind, number>;
/** Challenges already finished during this flight (cheered on the spot, paid on the summary). */
let chDone = [false, false, false];
function resetChallengeRun(): void {
  for (const d of CHALLENGES) chRun[d.kind] = 0;
  chDone = [false, false, false];
}
resetChallengeRun();
/** Challenges start after the first two launches, so the opening stays simple. */
function challengesOn(): boolean {
  return save.runs >= 2;
}
function chDef(k: ChallengeKind) {
  return CHALLENGES.find((d) => d.kind === k) ?? CHALLENGES[0];
}
function newChallenge(exclude: ChallengeKind[]): Challenge {
  const c = { best: save.best, bestHeight: save.bestHeight, burst: stats().burstCharges };
  const pool = CHALLENGES.filter((d) => !exclude.includes(d.kind) && save.best >= d.minBest && (!d.ok || d.ok(c)));
  const d = pool.length ? pool[Math.floor(Math.random() * pool.length)] : CHALLENGES[0];
  return { kind: d.kind, n: Math.max(1, d.target(c, Math.random())) };
}
/** Tops the list up to three; true when it changed. */
function ensureChallenges(): boolean {
  let changed = false;
  while (save.challenges.length < 3) {
    save.challenges.push(newChallenge(save.challenges.map((c) => c.kind)));
    changed = true;
  }
  return changed;
}
function chValue(k: ChallengeKind): number {
  switch (k) {
    case 'dist':
      return run.maxX;
    case 'height':
      return run.maxY;
    case 'smash':
      return run.smashed;
    case 'tnt':
      return run.explosions;
    case 'pbounce':
      return run.perfectBounces;
    case 'plaunch':
      return run.perfectLaunch ? 1 : 0;
    case 'coins':
      return run.coinsCollected;
    case 'burst':
      return run.bursts;
    default:
      return chRun[k];
  }
}
function countChallenge(e: SimEvent): void {
  if (e.type === 'trampoline' || e.type === 'bouncy') chRun.tramp++;
  else if (e.type === 'critter') {
    if (PEOPLE.has(e.prop?.critter ?? '')) chRun.people++;
    else chRun.animals++;
  } else if (e.type === 'meeting') chRun.meeting++;
  else if (e.type === 'wetfloor') chRun.wetfloor++;
  chRun.combo = Math.max(chRun.combo, run.combo);
}
/** Mid-flight: the moment a challenge is done, celebrate it (instant feedback beats a summary line). */
function checkChallenges(): void {
  if (save.challenges.length < 3) return;
  save.challenges.forEach((c, i) => {
    if (chDone[i] || chValue(c.kind) < c.n) return;
    chDone[i] = true;
    ui.toast(tf('⭐ CHALLENGE DONE! {text}', { text: chDef(c.kind).text(c.n) }));
    audioJuice.playCombo(12);
    audioJuice.playCoin();
    popup(run.x, run.y + 2.6, '⭐ CHALLENGE!', '#ffd84a', 1.6);
    juice.addShake(0.2);
  });
}
function challengeReward(): number {
  return Math.max(50, Math.round(crateReward() * 1.2));
}
/** Summary: pay finished challenges, deal new ones, hand out star hats. */
function payChallenges(out: string[]): void {
  if (save.challenges.length < 3) return;
  const done = save.challenges.map((c, i) => chDone[i] || chValue(c.kind) >= c.n);
  if (!done.some(Boolean)) return;
  const keep = save.challenges.filter((_c, i) => !done[i]);
  for (let i = 0; i < 3; i++) {
    if (!done[i]) continue;
    const c = save.challenges[i];
    const pay = challengeReward();
    save.cash += pay;
    save.stars++;
    out.push(tf('⭐ Challenge done: {text}! +{cash}', { text: chDef(c.kind).text(c.n), cash: money(pay) }));
  }
  // Fresh ones replace the finished slots (never the same kind twice in a row).
  const used = save.challenges.map((c) => c.kind);
  save.challenges = save.challenges.map((c, i) => (done[i] ? newChallenge([...used, ...keep.map((k) => k.kind)]) : c));
  awardStarHats(out);
}
function awardStarHats(out: string[] | null): boolean {
  let got = false;
  for (const s of STAR_HATS) {
    if (save.stars < s.stars || save.hats.includes(s.hat)) continue;
    save.hats.push(s.hat);
    save.hat = s.hat;
    got = true;
    const t = tf('New hat for {n} ⭐: {hat}!', { n: s.stars, hat: tr(HAT_NAMES[s.hat]) });
    if (out) out.push(t);
    else ui.toast(`🎩 ${t}`);
  }
  return got;
}
function swapChallenge(i: number): void {
  const today = dayKey(new Date());
  if (state !== 'aim' || save.swapDay === today || !save.challenges[i]) return;
  save.challenges[i] = newChallenge(save.challenges.map((c) => c.kind));
  save.swapDay = today;
  persist();
  audioJuice.playBoing(300);
  ui.toast('↻ New challenge! (one free swap a day)');
  refreshAimHud();
}

// ---------------------------------------------------------------- run lifecycle
/** A new run; a brand-new player's first three launches get the hand-made starter course. */
function makeRun(): Run {
  const r = new Run(stats(), seed);
  if (save.runs < 3 && save.rank === 0) r.starterCourse(save.runs === 0);
  return r;
}

/**
 * Maybe a mid-flight surprise this run. Never in the first three launches; the very first one is
 * guaranteed soon after (a story to tell), then about 1 run in 7, more likely after a dry spell.
 * Unseen ones come first. ?surprise=geese|ufo|jackpot|drone forces one (testing and clips).
 */
function pickSurprise(r: Run): void {
  const forced = surpriseParam && (SURPRISES as readonly string[]).includes(surpriseParam) ? (surpriseParam as SurpriseId) : null;
  if (!forced) {
    if (save.runs < 3) return;
    const first = !Object.keys(save.surprises).length;
    if (!first && Math.random() > Math.min(0.5, 0.14 + 0.05 * save.surpriseMiss)) return;
  }
  const unseen = SURPRISES.filter((s) => !save.surprises[s]);
  const pool = unseen.length && Math.random() < 0.75 ? unseen : SURPRISES;
  r.surprise = forced ?? pool[Math.floor(Math.random() * pool.length)];
  // Somewhere in the first half of a typical flight, so most runs get to see it.
  r.surpriseAt = forced ? 20 : Math.max(25, Math.max(60, save.lapBest || save.best) * (0.2 + Math.random() * 0.3));
}

/**
 * Maybe a Mystery Gift floating on the path this run: from the 5th launch, the first one for sure,
 * then about 1 run in 5. You still have to fly into it. ?gift=1 forces one (testing).
 */
function pickGift(r: Run): void {
  if (!giftParam) {
    if (save.runs < 4) return;
    if (save.giftsFound > 0 && Math.random() > 0.2) return;
  }
  r.gift = true;
  r.giftAt = giftParam ? 20 : Math.max(25, Math.max(60, save.lapBest || save.best) * (0.15 + Math.random() * 0.35));
}

function giftOwned(g: GiftItem): boolean {
  return g.kind === 'hat' ? save.hats.includes(g.id as HatId) : g.kind === 'outfit' ? save.outfits.includes(g.id as OutfitId) : save.trails.includes(g.id as TrailId);
}

/** Roll a gift: rarity by the shown odds, then an item you don't own yet (no duplicates). null = you own them all. */
function rollGift(): GiftItem | null {
  const left = GIFT_POOL.filter((g) => !giftOwned(g));
  if (!left.length) return null;
  let r = Math.random();
  let tier: Rarity = 'common';
  for (const t of ['legendary', 'rare', 'common'] as Rarity[]) {
    r -= GIFT_ODDS[t];
    if (r <= 0) {
      tier = t;
      break;
    }
  }
  const pool = left.filter((g) => g.rarity === tier);
  const from = pool.length ? pool : left;
  return from[Math.floor(Math.random() * from.length)];
}

/** Open one Mystery Gift: shake, pop, show the item; "WEAR IT" puts it on. */
async function openGift(): Promise<void> {
  if (save.gifts <= 0 || modal) return;
  save.gifts--;
  const g = rollGift();
  modal = true;
  if (!g) {
    // Everything collected: the gift pays cash instead.
    const amount = Math.round(crateReward() * 2);
    save.cash += amount;
    persist();
    await ui.reveal({ icon: '🎁', title: 'MYSTERY GIFT', tier: 'You own every gift item! Bonus cash:', tierClass: 'rare', amount, onTick: (i) => audioJuice.playCombo(i), onPop: () => audioJuice.playCoin() });
    ui.setCash(save.cash);
  } else {
    if (g.kind === 'hat') save.hats.push(g.id as HatId);
    else if (g.kind === 'outfit') save.outfits.push(g.id as OutfitId);
    else save.trails.push(g.id as TrailId);
    persist();
    const wear = await ui.giftReveal({
      icon: g.icon,
      name: g.name,
      kind: g.kind,
      rarity: g.rarity,
      onTick: (i) => audioJuice.playCombo(Math.min(16, i + (g.rarity === 'legendary' ? 4 : 0))),
      onPop: () => {
        audioJuice.playBoing(g.rarity === 'legendary' ? 120 : 220);
        audioJuice.playChordFanfare();
        if (g.rarity !== 'common') audioJuice.playCombo(16);
      },
    });
    if (wear) {
      if (g.kind === 'hat') save.hat = g.id as HatId;
      else if (g.kind === 'outfit') save.outfit = g.id as OutfitId;
      else save.trail = g.id as TrailId;
      persist();
    }
  }
  modal = false;
  if (ui.shopOpen) openShop();
  if (state === 'summary' && save.gifts > 0) ui.addSummaryGift(save.gifts, () => void openGift());
}

let trailTick = 0;
/** Recent flight path, oldest first: the ribbon part of the worn trail follows it. */
const trailPath: { x: number; y: number }[] = [];
/** The worn trail: a few bits a second behind the flyer (fewer in low-detail mode), plus the path for its ribbon. */
function emitTrail(): void {
  if (save.trail === 'none' || dreaming) return;
  trailTick++;
  if (trailTick % 2 === 0) {
    trailPath.push({ x: run.x - 0.1, y: run.y + 0.15 });
    if (trailPath.length > 20) trailPath.shift();
  }
  if (run.onGround || trailTick % (gfx.low ? 10 : 4) !== 0) return;
  const t = TRAILS.find((d) => d.id === save.trail);
  if (!t) return;
  const bit = t.bits[(Math.random() * t.bits.length) | 0];
  const life = t.life * (0.8 + Math.random() * 0.4);
  particles.push({
    x: run.x - 0.5 + (Math.random() - 0.5) * 0.5,
    y: run.y + 0.2 + (Math.random() - 0.5) * 1.1,
    vx: run.vx * 0.3 + (Math.random() - 0.5) * 3,
    vy: run.vy * 0.15 + (Math.random() - 0.5) * 3,
    life,
    max: life,
    size: bit.size * (0.8 + Math.random() * 0.45),
    color: bit.colors[(Math.random() * bit.colors.length) | 0],
    gravity: t.gravity,
    spin: (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 2.5),
    rot: Math.random() * 6,
    shape: bit.shape,
  });
}

/** Keyboard or finger: decides which button the prompts show. Whatever was used last wins. */
let touchInput = window.matchMedia?.('(pointer: coarse)').matches ?? false;
window.addEventListener('pointerdown', (e) => (touchInput = e.pointerType === 'touch'), true);
window.addEventListener('keydown', () => (touchInput = false), true);

/** Counted once per flight, so a prompt needs a few flights to go away. */
const learnedNow = new Set<PowerId>();
function learn(id: PowerId): void {
  if (learnedNow.has(id) || dreaming) return;
  learnedNow.add(id);
  save.learned[id]++;
}
let prompted: PowerId | null = null;
/** The power worth prompting this instant, or null. */
function promptNow(): PowerId | null {
  if (state !== 'fly' || dreaming || CLIP || run.surpriseState === 1 || run.onGround) return null;
  const need = (id: PowerId): boolean => save.learned[id] < LEARNED_AT[id];
  const ground = run.vy < 0 ? run.y / -run.vy : 9;
  if (run.fuel > 0) return need('rocket') && !learnedNow.has('rocket') && run.time > 0.25 ? 'rocket' : null;
  if (run.chuteOpen) return null;
  if (ground < 0.75 && run.vy < -5) return need('bounce') ? 'bounce' : null;
  if (run.y < 5 || ground < 1) return null;
  const burst = run.burstsLeft > 0 && need('burst');
  const chute = run.chuteLeft > 0 && run.vy < 0 && need('chute');
  if (burst && (!chute || save.learned.burst <= save.learned.chute)) return 'burst';
  return chute ? 'chute' : null;
}

/** Today's weather: rolled per launch, kept when launch() rebuilds the run. ?weather=rain forces one (testing and clips). */
const weatherParam = new URLSearchParams(location.search).get('weather');
let dayWeather: WeatherId = 'clear';
let bolt: { x: number; y: number; seed: number; life: number } | null = null;
const WEATHER_NAME: Record<WeatherId, string> = {
  clear: '',
  wind: '💨 WINDY: gusts push you on!',
  rain: '🌧️ RAIN: long, slippery slides!',
  storm: '⛈️ STORM: lightning gives a kick!',
  snow: '❄️ SNOW: icy ground, slide for miles!',
  heat: '🔥 HEATWAVE: warm air holds you up!',
};
const WEATHER_ICON: Record<WeatherId, string> = { clear: '', wind: '💨', rain: '🌧️', storm: '⛈️', snow: '❄️', heat: '🔥' };
function rollWeather(): WeatherId {
  if (weatherParam === 'clear') return 'clear';
  if (weatherParam && (WEATHERS as readonly string[]).includes(weatherParam)) return weatherParam as WeatherId;
  // Clear skies while the basics sink in, then weather for sure once, then about every other launch.
  if (CLIP || save.runs < 3 || (save.runs > 3 && Math.random() < 0.5)) return 'clear';
  const pool = WEATHERS.filter((w) => w !== dayWeather);
  return pool[Math.floor(Math.random() * pool.length)];
}

function newRun(): void {
  queueMicrotask(refreshRotateHint);
  celebratedThisRun = false;
  seed = (Math.floor(Math.random() * 1e9) ^ (save.runs * 7919)) >>> 0;
  run = makeRun();
  dayWeather = rollWeather();
  run.weather = dayWeather;
  if (dayWeather !== 'clear') ui.toast(WEATHER_NAME[dayWeather]);
  notes = [];
  bolt = null;
  people = 0;
  resetChallengeRun();
  rag.reset();
  chair.attached = true;
  hatOff = false;
  debris = [];
  rings = [];
  slowMo = 0;
  trailPath.length = 0;
  learnedNow.clear();
  prompted = null;
  state = 'aim';
  face = 'nervous';
  aimPower = 0;
  aiming = false;
  keyCharging = false;
  thrustPointer = thrustKey = false;
  victoryRun = false;
  acc = 0;
  aimAngle = clampAim(save.launcher, aimAngle);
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
  dreaming = !save.dreamed || dreamParam || clipDream;
  dreamT = 0;
  run = dreaming ? new Run(dreamStats(), seed) : makeRun();
  if (!dreaming) {
    pickSurprise(run);
    pickGift(run);
    run.weather = dayWeather;
    run.weatherShifts = !CLIP && !weatherParam && save.runs >= 3;
  }
  run.x = p.x;
  run.y = p.y;
  // In the dream even a lazy flick is a monster launch.
  run.launch(aimAngle, dreaming ? Math.max(aimPower, PERFECT_MIN + 0.02) : aimPower, dreaming ? 1.35 : boost);
  if (dreaming) ui.setDream(true);
  rag.kick(run.vx, run.vy, STEP);
  audioJuice.playWhoosh(0.4 + aimPower);
  // Each launcher has its own launch sound and a little extra flair.
  switch (save.launcher) {
    case 'cannon':
      audioJuice.playExplosion(0.35);
      burst(run.x + 1, run.y + 0.5, 18, ['#bfe6ff', '#7fc8ff', '#ffffff'], 10, 5);
      break;
    case 'trebuchet':
      audioJuice.playBonk();
      rag.spinKick(-10, STEP);
      break;
    case 'ramp':
      audioJuice.playWhoosh(1.3);
      break;
    case 'confetti':
      audioJuice.playChordFanfare();
      burst(run.x + 1, run.y + 0.5, 30, CONFETTI, 12, 5, 0.15);
      break;
    case 'catapult':
      audioJuice.playBonk();
      audioJuice.playBoing(200);
      rag.spinKick(-14, STEP);
      break;
    case 'spring':
      audioJuice.playBoing(110);
      audioJuice.playBoing(220);
      juice.addShake(0.15);
      break;
    case 'balloons':
      audioJuice.playWhoosh(0.6);
      burst(run.x, run.y + 1.5, 12, ['#f43f5e', '#facc15', '#60a5fa', '#34d399'], 6, 5);
      break;
    case 'mailtube':
      audioJuice.playWhoosh(1.6);
      audioJuice.playExplosion(0.3);
      juice.addShake(0.3);
      burst(run.x - 0.5, run.y, 18, ['#e5e7eb', '#ffffff', '#fde68a'], 10, 5);
      break;
    case 'elevator':
      audioJuice.playExplosion(0.6);
      juice.addShake(0.35);
      burst(run.x - 0.5, run.y - 0.5, 20, ['#ff7a1a', '#ffd34d', '#9ca3af'], 9, 5);
      break;
  }
  if (run.perfectLaunch) {
    audioJuice.playCombo(14);
    popup(run.x + 2, run.y + 3, 'PERFECT LAUNCH!', '#4ade80', 1.4);
    juice.addShake(0.25);
  }
  snapT = 0;
  praise.reset();
  praisedHigh = false;
  praisedFast = false;
  bestAtLaunch = save.best;
  recordAnnounced = false;
  lastHundred = 0;
  lastTensionStep = 0;
  newZone = -1;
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
  save.feats.bounces += run.perfectBounces;
  save.feats.smashes += run.smashed;
  save.feats.tnt += run.explosions;
  if (run.giftGot) {
    save.gifts++;
    save.giftsFound++;
  }
  if (run.surprise && run.surpriseState > 0) {
    save.surprises[run.surprise] = (save.surprises[run.surprise] ?? 0) + 1;
    save.surpriseMiss = 0;
  } else save.surpriseMiss++;

  const record = run.maxX > save.best && save.runs > 1;
  const wasReady = promotionReady();
  save.best = Math.max(save.best, run.maxX);
  save.lapBest = Math.max(save.lapBest, run.maxX);
  save.bestHeight = Math.max(save.bestHeight, run.maxY);
  const unlocks: string[] = [];
  for (const u of UPGRADES) if (UPGRADE_UNLOCK_RUNS[u.id] === save.runs && save.runs > 0) unlocks.push(tf('New upgrade in the shop: {icon} {name}!', { icon: u.icon, name: tr(u.name) }));
  // Milestone bonuses are paid again every lap, scaled by the title's salary.
  while (save.milestones < MILESTONES.length && save.lapBest >= MILESTONES[save.milestones].distance) {
    const m = MILESTONES[save.milestones];
    const bonus = Math.round(m.bonus * RANKS[save.rank].pay);
    save.cash += bonus;
    let text = tf('{label} reached! +{cash}', { label: tr(m.label), cash: money(bonus) });
    if (m.hat && !save.hats.includes(m.hat)) {
      save.hats.push(m.hat);
      save.hat = m.hat;
      text += ' · ' + tf('New hat: {hat}', { hat: tr(HAT_NAMES[m.hat]) });
    }
    unlocks.push(text);
    save.milestones++;
  }
  payChallenges(unlocks);
  if (!wasReady && promotionReady()) unlocks.push(tf('Promotion unlocked: {icon} {title}! Tap GET PROMOTED.', { icon: RANKS[save.rank + 1].icon, title: tr(RANKS[save.rank + 1].title) }));
  if (record || victoryRun) celebrate();
  if (portalSdk.portal === 'gamepix') void portalSdk.submitPortalScore(Math.round(run.maxX));
  persist();

  const caption = save.runs === 1 ? 'Monday: 1. You: 0. (Every run still pays!)' : CAPTIONS[Math.floor(Math.random() * CAPTIONS.length)];

  // Near-miss hook: "unfinished business" is what drives the next run.
  let nearMiss = '';
  const next = MILESTONES[save.milestones];
  if (next) {
    const prev = save.milestones > 0 ? MILESTONES[save.milestones - 1].distance : 0;
    const gap = next.distance - save.best;
    if (gap > 0 && gap <= (next.distance - prev) * 0.3 && run.maxX >= prev) nearMiss = tf('So close! Only {n} m to {label}', { n: Math.ceil(gap), label: tr(next.label) });
  }
  if (!nearMiss && !record && bestAtLaunch > 30 && run.maxX >= bestAtLaunch * 0.85) {
    nearMiss = tf('Just {n} m short of your best!', { n: Math.ceil(bestAtLaunch - run.maxX) });
  }

  ui.setCash(save.cash);
  ui.showSummary({
    distance: run.maxX,
    height: run.maxY,
    coins: run.coinsCollected,
    payout: pay,
    record,
    caption,
    unlocks,
    teaser: tomorrowTeaser(),
    victory: victoryRun,
    victoryZone: goalDist() ? ZONES[RANKS[save.rank].goal].name : '',
    offerDouble: pay.total >= 25,
    nearMiss,
    smashed: run.smashed,
    email: newZone > 0 ? ZONE_EMAILS[newZone] : null,
    chain: run.maxChain,
  });
  if (record) audioJuice.playCombo(10);
  if (save.runs > 1) {
    const rating = rateFlight(run.maxX, bestAtLaunch, run.perfectBounces + run.perfectBursts + (run.perfectLaunch ? 1 : 0));
    ui.addSummaryNote('⭐'.repeat(rating.stars), rating.text);
  }
  if (save.gifts > 0) ui.addSummaryGift(save.gifts, () => void openGift());
  checkFeats(true);
  const nf = closestFeat();
  if (nf) ui.addSummaryNote('🔒', tf('Almost yours: {feat}', { feat: nf }));
  // Only runs that beat this week's best make a request; the rank lands on the open summary.
  void board.submit(run.maxX).then((r) => {
    if (!r) return;
    myWeekRank = rankShort(r.week.rank, r.week.approx, r.week.top);
    refreshBoardBtn();
    if (state === 'summary') ui.addSummaryRank('🏆', rankLine(r.week.rank, r.week.total, r.week.approx, r.week.top), openBoard);
  });
}

/** Impatient players can skip the crash beat (keeps retry well under a second). */
function skipToSummary(): void {
  if (state === 'landed' && landedTimer > 0.15) openSummary();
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
      ui.toast(tf('2× CASH! +{cash}', { cash: money(lastPayout.total) }));
    } else rewardedFailed();
  }
  ui.hideSummary();
  runsThisSession++;
  if (!ADS_OFF && midgameDue(performance.now())) {
    adBusy = true;
    await portalSdk.showMidgameAd();
    adBusy = false;
    lastAdAt = performance.now();
  }
  newRun();
  void checkPerk();
}

// ---------------------------------------------------------------- shop & rewarded hooks
function crateReward(): number {
  const costs = UPGRADES.filter((u) => unlockedUpgrade(u.id) && save.levels[u.id] < MAX_LEVEL).map((u) => upgradeCost(u, save.levels[u.id]));
  const cheapest = costs.length ? Math.min(...costs) : 1000;
  return Math.max(40, Math.round(cheapest * 0.6));
}

function openShop(): void {
  if (state !== 'aim') return;
  portalSdk.gameplayStop(); // a menu; the next launch starts play again
  hideTitle();
  aiming = false;
  keyCharging = false;
  aimPower = 0;
  const items: ShopItem[] = UPGRADES.map((def) => {
    const level = save.levels[def.id];
    const cost = upgradeCost(def, level);
    const needRank = UPGRADE_UNLOCK_RANK[def.id] ?? 0;
    return {
      def,
      level,
      cost,
      affordable: cost <= save.cash,
      short: Math.max(0, cost - save.cash),
      lockedRuns: Math.max(0, UPGRADE_UNLOCK_RUNS[def.id] - save.runs),
      lockedTitle: save.rank < needRank ? RANKS[needRank].title : '',
    };
  });
  const crateIn = Math.max(0, 180 - (performance.now() - lastCrateAt) / 1000);
  const owned = new Set(save.hats);
  const hats = (['none', ...MILESTONES.filter((m) => m.hat).map((m) => m.hat!), ...STAR_HATS.map((s) => s.hat), ...(owned.has('santa') ? ['santa'] : [])] as HatId[]).map((id) => {
    const star = STAR_HATS.find((s) => s.hat === id);
    return {
      id,
      owned: owned.has(id),
      lock: star ? tf('⭐ {a}/{b} challenge stars', { a: Math.min(save.stars, star.stars), b: star.stars }) : tf('🔒 Reach {n} m', { n: hatUnlockDistance(id) }),
    };
  });
  ui.renderShop(shopTab, items, crateIn, crateReward(), {
    hats,
    hat: save.hat,
    outfits: OUTFITS.map((def) => ({ def, owned: save.outfits.includes(def.id), lock: def.feat && !save.outfits.includes(def.id) ? `🔒 ${featLine(def)}` : '' })),
    outfit: save.outfit,
    gifts: GIFT_POOL.map((item) => ({
      item,
      owned: giftOwned(item),
      selected: item.kind === 'hat' ? save.hat === item.id : item.kind === 'outfit' ? save.outfit === item.id : save.trail === item.id,
    })),
    giftsToOpen: save.gifts,
    noTrail: save.trails.length > 1 ? save.trail === 'none' : null,
    rides: RIDES.map((def) => ({ def, owned: save.rides.includes(def.id) })),
    chars: CHARS.map((def) => ({ def, owned: save.chars.includes(def.id) })),
    char: save.char,
    ride: save.ride,
    launchers: LAUNCHERS.map((def) => ({ def, owned: save.launchers.includes(def.id) })),
    launcher: save.launcher,
    rank: save.rank,
    rankTitles: RANKS.map((r) => r.title),
    trying,
    skin: save.skin,
    hair: save.hair,
    hairStyle: save.hairStyle,
    body: save.body,
    cash: save.cash,
  }, topData());
  drawHairIcons();
}

// ---------------------------------------------------------------- exclusive costumes
function featValue(k: FeatKind): number {
  switch (k) {
    case 'bounces':
      return save.feats.bounces;
    case 'smashes':
      return save.feats.smashes;
    case 'tnt':
      return save.feats.tnt;
    case 'streak':
      return save.streakBest;
    case 'best':
      return Math.floor(save.best);
    case 'rank':
      return save.rank;
  }
}

function featLine(o: Outfit): string {
  const f = o.feat!;
  if (f.kind === 'rank') return tr(f.text);
  if (f.kind === 'best') return tf('Fly {n} m (best {b})', { n: f.n.toLocaleString('en-US'), b: Math.min(f.n, featValue('best')).toLocaleString('en-US') });
  return `${Math.min(f.n, featValue(f.kind))}/${f.n} ${tr(f.text)}`;
}

/** Grants any exclusive costume whose feat is done; celebrates each one (on the summary card when it is open). */
function checkFeats(onSummary = false): void {
  for (const o of OUTFITS) {
    if (!o.feat || save.outfits.includes(o.id) || featValue(o.feat.kind) < o.feat.n) continue;
    save.outfits.push(o.id);
    persist();
    audioJuice.playMissionComplete();
    const msg = tf('EXCLUSIVE UNLOCKED: {name}! Wear it in Shop › Looks', { name: tr(o.name) });
    if (onSummary) ui.addSummaryNote('🎉', msg);
    else ui.toast(`🎉 ${msg}`);
  }
}

/** Goal-gradient nudge: the closest unearned exclusive costume, once it is at least 60% done. */
function closestFeat(): string {
  let best: Outfit | null = null;
  let bestP = 0.6;
  for (const o of OUTFITS) {
    if (!o.feat || save.outfits.includes(o.id) || o.feat.kind === 'rank') continue;
    const p = featValue(o.feat.kind) / o.feat.n;
    if (p >= bestP && p < 1) {
      best = o;
      bestP = p;
    }
  }
  return best ? `${tr(best.name)}: ${featLine(best)}` : '';
}

// ---------------------------------------------------------------- daily paycheck
function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** Once per calendar day a returning player gets a paycheck; consecutive days grow it (7-day cycle). */
/** Cash in the Daily Paycheck for streak day 1–7 (day 7 pays double). */
function paycheckAmount(day: number): number {
  return Math.round(Math.max(60, crateReward() * (0.8 + 0.2 * day)) * (day === 7 ? 2 : 1));
}

/**
 * Day-1 retention: once a session, a few runs in, the summary says what tomorrow's paycheck brings. Brand-new players
 * get no paycheck on day one, so they learn the first one is waiting tomorrow.
 */
function tomorrowTeaser(): string | null {
  if (teasedTomorrow || runsThisSession < 4 || save.daily !== dayKey(new Date())) return null;
  teasedTomorrow = true;
  const day = (save.streak % 7) + 1;
  const cash = money(paycheckAmount(day));
  return save.streak === 0 ? tf('Come back tomorrow for your first Paycheck: {cash}!', { cash }) : tf('Come back tomorrow: Day {day} Paycheck, {cash}!', { day, cash });
}

async function checkDaily(): Promise<void> {
  const now = new Date();
  const today = dayKey(now);
  if (save.daily === today) return;
  if (save.runs === 0) {
    // Brand-new player: no interruption today, first paycheck tomorrow.
    save.daily = today;
    save.streak = 0;
    persist();
    return;
  }
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  // Sick Days cover missed days so one busy day never wipes a streak.
  let saved = 0;
  if (save.daily === dayKey(y)) save.streak++;
  else {
    const missed = daysSince(save.daily, now) - 1;
    if (save.streak > 0 && missed >= 1 && missed <= save.savers) {
      save.savers -= missed;
      saved = missed;
      save.streak++;
    } else save.streak = 1;
  }
  save.streakBest = Math.max(save.streakBest, save.streak);
  save.daily = today;
  const day = ((save.streak - 1) % 7) + 1;
  const amount = paycheckAmount(day);
  save.cash += amount;
  // Item days: 3 = free Super Coffee, 5 = a challenge star, 7 = a Sick Day.
  if (day === 3) {
    coffeeActive = true;
    save.coffee = true;
  }
  if (day === 5) save.stars++;
  if (day === 4) save.gifts++;
  if (day === 7) save.savers = Math.min(3, save.savers + 1);
  persist();
  modal = true;
  await ui.dailyOffer(day, save.streak, save.savers, saved);
  await ui.reveal({
    icon: '✉️',
    title: 'Daily Paycheck',
    tier: day === 7 ? 'WEEK BONUS ×2!' : tf('Day {n} streak', { n: day }),
    tierClass: day === 7 ? 'jackpot' : day >= 4 ? 'rare' : 'common',
    amount,
    onTick: (i) => audioJuice.playCombo(i),
    onPop: () => {
      audioJuice.playBoing(180);
      audioJuice.playCoin();
    },
  });
  modal = false;
  if (day === 3) ui.toast('☕ Free Super Coffee loaded: next launch is boosted!');
  if (day === 5) {
    ui.toast('⭐ +1 challenge star!');
    awardStarHats(null);
    persist();
  }
  if (day === 7) ui.toast('🤒 +1 Sick Day: miss a day, keep your streak!');
  if (day === 4) await openGift();
  refreshAimHud();
}

/** Whole days between a saved day key and now (a big number when there is no key). */
function daysSince(key: string, now: Date): number {
  const p = key.split('-').map(Number);
  if (p.length !== 3 || p.some((v) => !Number.isFinite(v))) return 999;
  const then = new Date(p[0], p[1] - 1, p[2]);
  const d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((d0.getTime() - then.getTime()) / 86_400_000);
}

/** Offer the build choice for the lowest reached zone that has no perk picked yet. */
async function checkPerk(): Promise<void> {
  if (modal) return;
  for (let z = 1; z <= save.bestZone; z++) {
    const options = PERKS.filter((p) => p.zone === z);
    if (!options.length || options.some((o) => save.perks.includes(o.id))) continue;
    modal = true;
    audioJuice.playCombo(10);
    const pick = await ui.perkChoice(ZONES[z].name, options);
    save.perks.push(pick.id);
    persist();
    audioJuice.playCoin();
    audioJuice.playCombo(14);
    ui.toast(`${pick.icon} ${tr(pick.name)}!`);
    modal = false;
    run = makeRun();
  }
}

/** Back to Monday with a new job title: cash and upgrades reset, the title's bonus stays forever. */
async function promote(): Promise<void> {
  if (state !== 'aim' || modal || !promotionReady()) return;
  hideTitle();
  aiming = false;
  keyCharging = false;
  aimPower = 0;
  const from = RANKS[save.rank];
  const to = RANKS[save.rank + 1];
  const nextGoal = to.goal >= 0 ? ZONES[to.goal] : null;
  modal = true;
  audioJuice.playCombo(12);
  const ok = await ui.promotionOffer({
    fromIcon: from.icon,
    fromTitle: from.title,
    toIcon: to.icon,
    toTitle: to.title,
    pay: to.pay,
    dragCut: 1 - Math.pow(RANK_DRAG, save.rank + 1),
    goalName: nextGoal ? nextGoal.name : '',
    goalDist: nextGoal ? nextGoal.start : 0,
  });
  modal = false;
  if (!ok) return;
  save.rank++;
  save.cash = 0;
  save.levels = { ...ZERO_LEVELS };
  save.lapBest = 0;
  save.milestones = 0;
  persist();
  celebrate(true);
  audioJuice.playCoin();
  audioJuice.playCombo(16);
  juice.addShake(0.4);
  ui.toast(`${to.icon} ${tf('PROMOTED TO {title}!', { title: tr(to.title).toUpperCase() })} ${to.icon}`);
  burst(LAUNCH_ORIGIN.x + 2, LAUNCH_ORIGIN.y + 3, 60, CONFETTI, 14, 6, 0.2);
  newRun();
  checkFeats();
}

function closeShop(): void {
  trying = '';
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
  if (adBusy || modal || performance.now() - lastCrateAt < 180_000) return;
  adBusy = true;
  const ok = await portalSdk.showRewardedAd();
  adBusy = false;
  lastAdAt = performance.now();
  if (ok) {
    lastCrateAt = performance.now();
    // Random tier: most crates are modest, some are rare, a few are jackpots.
    const base = crateReward();
    const roll = Math.random();
    const [tier, tierClass, k] =
      roll < 0.06 ? (['JACKPOT!!', 'jackpot', 5] as const) : roll < 0.3 ? (['RARE!', 'rare', 1.6 + Math.random() * 0.6] as const) : (['', 'common', 0.6 + Math.random() * 0.5] as const);
    const r = Math.round(base * k);
    save.cash += r;
    persist();
    modal = true;
    await ui.reveal({
      icon: '📦',
      title: 'Mystery Intern Crate',
      tier,
      tierClass,
      amount: r,
      onTick: (i) => audioJuice.playCombo(i),
      onPop: () => {
        audioJuice.playBoing(tierClass === 'jackpot' ? 120 : 200);
        audioJuice.playCoin();
        if (tierClass !== 'common') audioJuice.playCombo(16);
      },
    });
    ui.setCash(save.cash);
  } else rewardedFailed();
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
  } else rewardedFailed();
  refreshAimHud();
}

/** The Super Coffee's price in cash: the alternative to its ad (about half the cheapest upgrade). */
function coffeePrice(): number {
  return Math.max(50, Math.round((crateReward() * 0.8) / 10) * 10);
}

function buyCoffeeCash(): void {
  if (adBusy || coffeeActive || state !== 'aim') return;
  const price = coffeePrice();
  if (save.cash < price) return;
  save.cash -= price;
  coffeeActive = true;
  save.coffee = true;
  persist();
  audioJuice.playCombo(8);
  ui.toast('☕ SUPER COFFEE! Next yeet is boosted');
  refreshAimHud();
}

/**
 * A rewarded ad didn't play: no reward (CrazyGames rule), and the player is told why. When ads can't work this
 * session (Basic Launch / Kids mode, or an ad blocker), every ▶ AD button is hidden instead of left without effect.
 */
function rewardedFailed(): void {
  const code = portalSdk.lastAdError;
  if (code === 'adsDisabled' || code === 'adblock') setAdsOff(code === 'adblock');
  else ui.toast(tr('No ad available right now. Try again in a bit!'));
}

function setAdsOff(adblock: boolean): void {
  if (ui.adsOff) return;
  ui.adsOff = true;
  ui.adsOffNote = adblock ? tr('Ad rewards are off while an ad blocker is on.') : '';
  ui.toast(adblock ? tr('Ad rewards are off while an ad blocker is on.') : tr('Ad rewards aren’t available right now.'));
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
  const maxParticles = gfx.low ? 200 : 600;
  if (particles.length > maxParticles) particles.splice(0, particles.length - maxParticles);
}

/** Power meter with the PERFECT band marked, so the sweet spot can be learned. */
function drawPowerBar(cx: number, y: number, w: number, h: number): void {
  const x = cx - w / 2;
  ctx.fillStyle = 'rgba(29,27,46,0.75)';
  ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.fillStyle = '#4ade80';
  ctx.fillRect(x + w * PERFECT_MIN, y, w * (PERFECT_MAX - PERFECT_MIN), h);
  ctx.fillStyle = aimPower >= PERFECT_MIN && aimPower <= PERFECT_MAX ? '#bbf7d0' : '#fff46b';
  ctx.fillRect(x, y + h * 0.25, w * aimPower, h * 0.5);
}

/** Short shouts over the action. At most three at once, never on top of each other. */
interface Note {
  x: number;
  y: number;
  w: number;
  h: number;
  size: number;
  text: string;
  color: string;
  age: number;
  life: number;
}
let notes: Note[] = [];

function popup(wx: number, wy: number, text: string, color: string, scale = 1): void {
  let [x0, y0] = worldToScreen(cam, wx, wy);
  const str = tr(text);
  if (CLIP && clipRendering && /^.{0,4}(KABOOM|CHAIN|PEOPLE BOWLING|JACKPOT|GOOSE|CHAIR|NICE MOVES)/.test(text)) {
    // Preview video: big words go ahead of him and above, never on top of him.
    const him = worldToScreen(cam, run.x, run.y);
    x0 = Math.max(x0, him[0] + (cam.W < 700 ? 130 : 190));
    y0 = Math.min(y0, him[1] - 80);
  }
  if (CLIP && clipRendering && /^(YEET|NEW PERSONAL|MY HAT|OOF|.{0,3}CHALLENGE|HONK HONK|COO COO)/.test(text)) return; // keep his face clear in the preview video
  // The same words again: keep the one on screen a little longer instead of printing it twice.
  const twin = notes.find((n) => n.text === str);
  if (twin) {
    twin.age = Math.min(twin.age, 0.3);
    return;
  }
  const portrait = cam.H > cam.W;
  const minor = scale < 1;
  const full = notes.length >= (portrait || compact ? 2 : 3);
  if (full) {
    // Busy moment: small stuff is skipped, big news replaces whatever has been up longest.
    const oldest = notes.reduce((a, b) => (b.age > a.age ? b : a));
    if (minor || (oldest.age < 0.8 && scale < 1.5)) return;
    notes.splice(notes.indexOf(oldest), 1);
  }
  const u = Math.min(cam.W, cam.H) / 720;
  const size = Math.max(compact ? 13 : 17, 32 * u * scale);
  ctx.font = `${size}px 'Lilita One', 'Arial Black', sans-serif`;
  const w = ctx.measureText(str).width + size * 0.4;
  const h = size * 1.25;
  const x = Math.max(w / 2 + 12, Math.min(cam.W - w / 2 - 12, x0));
  // Below the distance counter and the compliment banner, above the bottom edge.
  const top = cam.H * (CLIP && clipRendering ? 0.2 : 0.46) + h / 2;
  const bottom = cam.H * 0.78;
  const want = Math.max(top, Math.min(bottom, y0));
  // Keep clear of him: the camera holds him almost still on screen, so a word on top of him would stay there.
  const [hx, hy] = worldToScreen(cam, run.x, run.y);
  const hr = Math.max(compact ? 20 : 26, heroPpm() * 1.1);
  for (let k = 0; k < 21; k++) {
    const y = want + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * h * 0.6;
    if (y < top || y > bottom) continue;
    if (!CLIP && Math.abs(hx - x) < hr + w / 2 && Math.abs(hy - y) < hr + h / 2) continue;
    const pb = praise.current?.box;
    if (pb && Math.abs(pb.x - x) < (pb.w + w) / 2 && Math.abs(pb.y - y) < (pb.h + h) / 2) continue;
    if (notes.some((n) => Math.abs(n.x - x) < (n.w + w) / 2 && Math.abs(n.y - y) < (n.h + h) / 2)) continue;
    notes.push({ x, y, w, h, size, text: str, color, age: 0, life: Math.min(2.6, 1.2 + str.length * 0.04) });
    return;
  }
}

function spawnDebris(cx: number, baseX: number, w: number, h: number, power: number, colors: string[], n: number, sizeK: number, flutter: string | undefined): void {
  for (let i = 0; i < n; i++) {
    const sz = sizeK * (0.55 + Math.random() * 0.6);
    const life = 2.4 + Math.random() * 1.6;
    debris.push({
      x: baseX + Math.random() * w,
      y: 0.2 + Math.random() * h,
      vx: power * (0.3 + Math.random() * 0.6) + (Math.random() - 0.35) * 5,
      vy: 4 + Math.random() * power * 0.45,
      rot: Math.random() * 6,
      spin: (Math.random() - 0.5) * 18,
      w: sz,
      h: sz * (0.5 + Math.random() * 0.7),
      color: colors[i % colors.length],
      life,
      max: life,
      flutter: false,
      phase: Math.random() * 6,
    });
  }
  if (flutter) {
    for (let i = 0; i < 8; i++) {
      const life = 3 + Math.random() * 2;
      debris.push({
        x: cx + (Math.random() - 0.5) * w,
        y: h * 0.7 + Math.random(),
        vx: power * 0.3 * Math.random() + (Math.random() - 0.5) * 3,
        vy: 5 + Math.random() * 6,
        rot: Math.random() * 6,
        spin: (Math.random() - 0.5) * 6,
        w: 0.34,
        h: 0.24,
        color: flutter,
        life,
        max: life,
        flutter: true,
        phase: Math.random() * 6,
      });
    }
  }
  const maxDebris = gfx.low ? 80 : 220;
  if (debris.length > maxDebris) debris.splice(0, debris.length - maxDebris);
}

function smashFx(e: SimEvent): void {
  const p = e.prop!;
  const def = SMASH[p.smash];
  audioJuice.playSmash();
  const heavy = p.smash === 'crates' || p.smash === 'vending';
  juice.addShake(heavy ? 0.35 : 0.2);
  if (heavy || p.golden) juice.triggerHitStop(0.04);
  const cols = p.golden ? ['#ffcf33', '#f2b90f', '#fff6b0'] : def.colors;
  spawnDebris(e.x, p.x, p.w, p.h, e.power, cols, def.pieces, p.smash === 'crates' ? 0.75 : 0.28 * Math.sqrt(p.w * p.h), def.flutter);
  const cash = p.value * run.stats.cashMult;
  if (p.golden) {
    audioJuice.playCoin();
    audioJuice.playCombo(14);
    popup(e.x, p.h + 1.5, tf('JACKPOT! +{cash}', { cash: money(cash) }), '#ffcf33', 1.6);
    burst(e.x, p.h / 2, 26, ['#ffcf33', '#fff6b0', '#ffffff'], 10, 6, 0.16);
  } else {
    popup(e.x, p.h + 1.2, `+${money(cash)}`, '#ffffff', 0.9);
  }
}

function blastFx(e: SimEvent): void {
  const k = e.power;
  const chain = run.chain;
  audioJuice.playExplosion(1 + Math.min(1, (chain - 1) * 0.3));
  juice.addShake(0.6 + Math.min(0.5, chain * 0.12));
  juice.triggerHitStop(0.06);
  // One flash for the first blast, only a faint glow for the rest of a chain: no strobing.
  flash = chain > 1 ? Math.max(flash, 0.1) : 0.4;
  rings.push({ x: e.x, y: e.y, r: 9, max: 0.45, life: 0.45, color: '#ffffff' }, { x: e.x, y: e.y, r: 6, max: 0.32, life: 0.32, color: '#ffd34d' });
  burst(e.x, e.y + 0.4, 30, ['#ff7a1a', '#ffd34d', '#ff3b1a'], 18, 4, 0.35);
  for (let i = 0; i < 12; i++) {
    const life = 1.1 + Math.random() * 0.9;
    particles.push({
      x: e.x + (Math.random() - 0.5) * 2,
      y: e.y + Math.random() * 1.5,
      vx: (Math.random() - 0.5) * 5,
      vy: 2 + Math.random() * 4,
      life,
      max: life,
      size: 0.5 + Math.random() * 0.6,
      color: Math.random() < 0.5 ? '#4b5563' : '#6b7280',
      gravity: -2.5,
      spin: (Math.random() - 0.5) * 3,
      rot: Math.random() * 6,
    });
  }
  spawnDebris(e.x, e.x - 0.5, 1, 1, 16, ['#dc2626', '#7f1d1d', '#a86d33'], 6, 0.4, undefined);
  if (chain >= 2) popup(e.x, e.y + 4, tf('CHAIN x{n}!', { n: chain }), '#ffd34d', 1.3 + Math.min(0.8, chain * 0.15));
  else popup(e.x, e.y + 3.5, 'KABOOM!', '#ff7a1a', 1.8);
  if (chain === 3) {
    slowMo = 0.55;
    audioJuice.playWhoosh(1.2);
  }
  if (k > 0) {
    // Cartwheel through the air, and maybe lose the hat.
    rag.spinKick((Math.random() < 0.5 ? -1 : 1) * (8 + 8 * k), STEP);
    face = 'scream';
    if (k > 0.5) knockHat();
  }
}

function knockHat(): void {
  if (hatOff || save.hat === 'none' || state !== 'fly') return;
  hatOff = true;
  hatBody.detach(run.x + rag.px[P.head], run.y + rag.py[P.head] + 0.3, run.vx * 0.7, Math.max(6, run.vy));
  popup(run.x, run.y + 3, 'MY HAT!', '#ffffff', 1.1);
}

const OOFS = ['OOF!', 'OUCH!', 'MY BACK!', 'BONK!', 'WHY!?', 'NOT THE TIE!'];
const CONFETTI = ['#ff5fa8', '#5fc8ff', '#ffe066', '#7be07b', '#b07bff', '#ffffff'];

function praiseSfx(tier: number): void {
  if (tier < 0) return;
  if (tier >= 2) audioJuice.playChordFanfare();
  else audioJuice.playCombo(9 + tier * 3);
  if (tier >= 3) juice.addShake(0.35);
}

/** Sounds, shouts and sparkle for the mid-flight surprises (the visitors are drawn by renderSurprise.ts). */
function surpriseFx(e: SimEvent): void {
  const id = SURPRISES[e.power];
  const start = e.type === 'surprise';
  if (start) {
    const firstTime = !save.surprises[id];
    const names: Record<SurpriseId, string> = { geese: 'GOOSE EXPRESS!', ufo: 'ABDUCTED!', jackpot: 'JACKPOT CLOUD!', drone: 'COFFEE DELIVERY!' };
    audioJuice.playChordFanfare();
    juice.addShake(0.3);
    popup(e.x, e.y - 3, names[id], '#fff46b', 1.6);
    if (firstTime) {
      const seen = SURPRISES.filter((s) => save.surprises[s]).length + 1;
      ui.toast(tf('✨ NEW SURPRISE! {n}/{total}', { n: seen, total: SURPRISES.length }));
    }
    reactFace('happy', 2.5);
    switch (id) {
      case 'geese':
        audioJuice.playWhoosh(0.9);
        popup(e.x - 2, e.y + 2.4, 'HONK HONK!', '#ffffff', 1.1);
        break;
      case 'ufo':
        audioJuice.playBoing(520);
        audioJuice.playBoing(780);
        popup(e.x, e.y + 2.4, 'BEEP BOOP!', '#86efac', 1.1);
        break;
      case 'jackpot':
        audioJuice.playCoin();
        audioJuice.playCombo(14);
        flash = 0.35;
        burst(e.x + 5, e.y + 6, 24, ['#ffcf33', '#fff6b0', '#ffffff'], 7, 3, 0.16);
        break;
      case 'drone':
        audioJuice.playWhoosh(1.4);
        popup(e.x + 3, e.y + 2.4, 'BZZZZ!', '#e5e7eb', 1);
        break;
    }
    return;
  }
  switch (id) {
    case 'geese':
      audioJuice.playBoing(180);
      popup(e.x, e.y + 2.5, 'HONK! (good luck)', '#ffffff', 1);
      break;
    case 'ufo':
      audioJuice.playWhoosh(1.6);
      audioJuice.playBoing(300);
      juice.addShake(0.4);
      popup(e.x, e.y + 2.5, 'YEET FROM SPACE!', '#86efac', 1.4);
      burst(e.x, e.y, 18, ['#a7f3d0', '#86efac', '#ffffff'], 9, 4, 0.16);
      rag.spinKick(-10, STEP);
      break;
    case 'drone':
      audioJuice.playCombo(13);
      audioJuice.playWhoosh(1);
      popup(e.x, e.y + 2.5, run.fuelMax > 0 ? 'FREE REFILL! HOLD to fly' : 'FREE REFILL!', '#ffcf9e', 1.3);
      burst(e.x, e.y + 0.5, 16, ['#7a4b2a', '#c98d4b', '#ffffff'], 8, 4, 0.16);
      break;
  }
}

/** Seconds until another "what's this?" card may show. */
let thingCooldown = 0;
/** The first time a new kind of thing comes into view ahead, explain it in a corner card (game slows briefly). */
function checkNewThing(): void {
  if (dreaming || thingCooldown > 0 || ui.shopOpen) return;
  const right = cam.x + cam.W / 2 / cam.ppm - 1;
  for (const p of run.props) {
    if (p.used || p.x < run.x + 3 || p.x > right) continue;
    if (save.seenThings.includes(p.kind)) continue;
    const def = THINGS.find((t) => t.kind === p.kind);
    if (!def) continue;
    save.seenThings.push(def.kind);
    persist();
    thingCooldown = 10;
    slowMo = Math.max(slowMo, 0.9);
    audioJuice.playCombo(10);
    ui.thingCard(def.icon, def.name, def.desc, gfx.low);
    return;
  }
}

/** People bowled over by other people this run. */
let people = 0;

function handleEvents(): void {
  for (const e of run.events) {
    countChallenge(e);
    bodyReact(e);
    const hp = HYPE[e.type];
    if (hp && state === 'fly') praiseSfx(praise.add(hp));
    switch (e.type) {
      case 'liftoff':
        audioJuice.playBoing(140);
        audioJuice.playVoice('wah', 0.65, myVoice());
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
      case 'ramp':
        audioJuice.playWhoosh(1);
        audioJuice.playBoing(240);
        popup(e.x, e.y + 2.5, 'KICKER!', '#f59e0b', 1.2);
        burst(e.x, e.y + 0.3, 10, ['#f59e0b', '#ffffff'], 7);
        break;
      case 'wetfloor':
        audioJuice.playWhoosh(0.7);
        audioJuice.playVoice('whee', 0.5, myVoice());
        popup(e.x, 2.5, 'WHEEE! WET FLOOR!', '#93dcff', 1.1);
        burst(e.x, 0.2, 14, ['#bfe6ff', '#93dcff', '#ffffff'], 6);
        break;
      case 'meeting': {
        audioJuice.playSmash();
        audioJuice.playCoin();
        juice.addShake(0.35);
        juice.triggerHitStop(0.06);
        const lines = ["WE'RE IN A MEETING!", 'THIS COULD HAVE BEEN AN EMAIL!', 'MEETING ADJOURNED!', "LET'S TAKE THIS OFFLINE!"];
        popup(e.x, e.y + 3, lines[(Math.random() * lines.length) | 0], '#ffffff', 1.1);
        popup(e.x, e.y + 1.6, `+${money(e.power * run.stats.cashMult)}`, '#ffcf33', 1);
        burst(e.x, e.y, 16, ['#ffffff', '#e5e7eb', '#8b5a2b'], 9);
        break;
      }
      case 'sprinkler':
        audioJuice.playWhoosh(0.9);
        popup(e.x, e.y + 2, 'SPLOOSH!', '#7fc8ff', 1.2);
        burst(e.x, e.y, 18, ['#bfe6ff', '#7fc8ff', '#ffffff'], 10);
        break;
      case 'hedge':
        audioJuice.playBonk();
        popup(e.x, e.y + 2.2, 'HEDGED!', '#4caf50', 1.1);
        burst(e.x, e.y, 22, ['#4caf50', '#3f7d3a', '#86efac', '#ff7aa2'], 9);
        break;
      case 'bouncy':
        audioJuice.playBoing(170);
        juice.addShake(0.2);
        popup(e.x, e.y + 2.5, 'BOUNCY CASTLE!', '#f472b6', 1.2);
        break;
      case 'jet':
        audioJuice.playWhoosh(1.5);
        popup(e.x, e.y + 2, 'JET BLAST!', '#e5e7eb', 1.2);
        break;
      case 'palm':
        audioJuice.playBoing(300);
        juice.addShake(0.2);
        popup(e.x, e.y + 2.5, 'PALM SLINGSHOT!', '#16a34a', 1.2);
        burst(e.x, e.y, 12, ['#16a34a', '#a16207'], 8);
        break;
      case 'meteor':
        audioJuice.playBonk();
        audioJuice.playBoing(150);
        popup(e.x, e.y + 2.5, 'SPACE ROCK!', '#a5b4fc', 1.2);
        burst(e.x, e.y + 0.5, 12, ['#78716c', '#a5b4fc'], 8);
        break;
      case 'critter': {
        const c = e.prop?.critter ?? 'pigeons';
        const shouts: Record<string, string[]> = {
          coworker: ['HEY!', 'MY LATTE!', 'RUDE!', 'SEE YOU AT STANDUP!'],
          jogger: ['WHOA!', 'NEW PERSONAL BEST!', 'I WAS IN THE ZONE!'],
          dancer: ['NICE MOVES!', 'PARTY FOUL!', 'WOOO!'],
          tourist: ['PHOTO BOMB!', 'MY SELFIE!', 'IS THIS THE GATE?'],
          pigeons: ['COO COO!', 'FLAP FLAP!'],
          dog: ['WOOF! BOOST!', 'GOOD BOY!', 'ARF ARF!'],
          cow: ['MOOOO!', 'COW BOUNCE!'],
          crab: ['PINCH!', 'SNIP SNAP!'],
          alien: ['BEEP BOOP!', 'TAKE ME TO YOUR BOSS!', 'GREETINGS!'],
        };
        const list = shouts[c] ?? ['HEY!'];
        popup(e.x, e.y + 2.2, list[(Math.random() * list.length) | 0], '#ffffff', 1.1);
        if (c === 'pigeons') {
          audioJuice.playWhoosh(0.5);
          burst(e.x, 0.5, 12, ['#9ca3af', '#e5e7eb'], 7);
        } else if (c === 'dog' || c === 'cow' || c === 'alien') {
          audioJuice.playBoing(c === 'cow' ? 120 : 280);
        } else {
          audioJuice.playBonk();
          audioJuice.playVoice(Math.random() < 0.5 ? 'hey' : 'whoa', 0.6, 0.85 + Math.random() * 0.5);
          juice.addShake(0.3);
          juice.triggerHitStop(0.04);
          burst(e.x, 1.2, 10, ['#ffffff', '#ffe066', '#ff9ad5'], 9, 4);
        }
        audioJuice.playCombo(Math.min(14, run.combo));
        break;
      }
      case 'rideOff':
        if (chair.attached) {
          chair.detach(run.x, run.y, run.vx, e.power);
          popup(run.x, 3.5, save.ride === 'chair' ? 'CHAIR!?' : 'MY RIDE!?', '#ffffff', 1.1);
        }
        break;
      case 'roll':
        audioJuice.playWhoosh(1.3);
        popup(e.x, 2.5, 'ROCKET SKATES!', '#c084fc', 1.2);
        break;
      case 'mud':
        if (e.power === 0) {
          // Mud-proof ride: just a splash.
          audioJuice.playWhoosh(0.6);
          popup(e.x, 3, 'MUD-PROOF!', '#a5f3fc', 1.2);
          burst(e.x, 0.3, 12, ['#6b4423', '#8a5a30'], 7);
          break;
        }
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
        audioJuice.playPop();
        popup(e.x, e.y + 1.5, 'POP!', '#ff5fa8', 1.3);
        burst(e.x, e.y, 18, CONFETTI, 9, 6, 0.14);
        break;
      case 'perfectBounce': {
        learn('bounce');
        audioJuice.playBoing(520);
        audioJuice.playCombo(Math.min(16, 8 + run.perfectBounces * 2));
        popup(e.x, 3, tf('PERFECT BOUNCE! +{cash}', { cash: money(e.power * run.stats.cashMult) }), '#4ade80', 1.3);
        juice.addShake(0.3);
        burst(e.x, 0.2, 20, ['#4ade80', '#bbf7d0', '#ffffff'], 10, 8);
        break;
      }
      case 'impact': {
        const p = e.power;
        if (p > 7) audioJuice.playBonk();
        juice.addShake(Math.min(0.7, p / 35));
        if (p > 16) juice.triggerHitStop(0.05);

        if (p > 9) audioJuice.playVoice('oof', Math.min(0.8, 0.35 + p * 0.02), myVoice());
        if (p > 11) popup(e.x, 3, OOFS[(Math.random() * OOFS.length) | 0], '#ffffff', 1.3);
        // Hard hits send him tumbling head over heels (forward = clockwise).
        if (p > 13) rag.spinKick(-Math.min(14, p * 0.5), STEP);
        if (p > 17) knockHat();
        burst(e.x, 0.2, Math.min(24, 4 + p), ['#d6c8b0', '#bfb39b', '#ffffff'], p * 0.4, 8);
        break;
      }
      case 'zone': {
        const z = e.power;
        audioJuice.playCombo(12);
        audioJuice.playCoin();
        ui.toast(`${tr(ZONES[z].name)}!${run.weather === 'clear' ? '' : '  ' + WEATHER_ICON[run.weather]}`, true);
        if (z > save.bestZone && !dreaming) {
          save.bestZone = z;
          newZone = z;
          celebrate();
        }
        break;
      }
      case 'fuelOut':
        popup(run.x, run.y + 2, 'out of fuel...', '#d1d5db', 0.8);
        break;
      case 'burst':
      case 'perfectBurst': {
        const perfect = e.type === 'perfectBurst';
        learn('burst');
        audioJuice.playWhoosh(perfect ? 1.2 : 0.8);
        audioJuice.playCombo(perfect ? 14 : 9);
        juice.addShake(perfect ? 0.35 : 0.2);
        popup(e.x, e.y + 2, perfect ? tf('PERFECT BURST! +{cash}', { cash: money(e.power * run.stats.cashMult) }) : 'COFFEE BURST!', perfect ? '#4ade80' : '#ffcf9e', perfect ? 1.3 : 1.1);
        burst(e.x - 0.6, e.y, perfect ? 22 : 14, ['#7a4b2a', '#c98d4b', '#ffffff', '#ffe066'], perfect ? 11 : 8, 4, 0.16);
        rag.kick(run.vx * 0.2, run.vy * 0.2, STEP);
        break;
      }
      case 'chute':
        learn('chute');
        audioJuice.playBoing(160);
        popup(e.x, e.y + 2.5, 'GOLDEN PARACHUTE!', '#ffcf33', 1.1);
        break;
      case 'bubble':
        audioJuice.playBonk();
        audioJuice.playBoing(420);
        juice.addShake(0.55);
        juice.triggerHitStop(0.04);
        popup(e.x, 4.5, 'BUBBLE WRAP BOOM!', '#a5f3fc', 1.3);
        burst(e.x, 0.4, 26, ['#e0f7ff', '#a5f3fc', '#ffffff'], 12, 6, 0.22);
        rings.push({ x: e.x, y: 0.4, r: e.power, max: 0.35, life: 0.35, color: '#a5f3fc' });
        break;
      case 'surprise':
      case 'surpriseEnd':
        surpriseFx(e);
        break;
      case 'gift':
        audioJuice.playChordFanfare();
        audioJuice.playCoin();
        juice.addShake(0.3);
        juice.triggerHitStop(0.06);
        popup(e.x, e.y + 2.5, 'MYSTERY GIFT!', '#e9d5ff', 1.5);
        burst(e.x, e.y, 26, ['#a855f7', '#facc15', '#ffffff', '#c084fc'], 10, 4, 0.16);
        reactFace('happy', 2);
        break;
      case 'stop':
        audioJuice.playFail();
        break;
      case 'domino':
        people++;
        popup(e.x, e.y + 2, tf('PEOPLE BOWLING x{n}!', { n: people + 1 }), '#ff9ad5', 1.3);
        audioJuice.playBonk();
        audioJuice.playVoice('whoa', 0.45, 0.8 + Math.random() * 0.7);
        audioJuice.playCombo(Math.min(14, 3 + people));
        burst(e.x, 1, 8, ['#ffffff', '#ffe066'], 7, 4);
        break;
      case 'juggle':
        popup(e.x, e.y + 2, 'AGAIN?!', '#ffffff', 1.2);
        audioJuice.playBonk();
        break;
      case 'zap':
        flash = 0.3; // gentle: full-screen strobing is unpleasant
        bolt = { x: e.x, y: e.y, seed: Math.random() * 1000, life: 1 };
        juice.addShake(0.5);
        audioJuice.playExplosion(1.2);
        popup(e.x, e.y + 2, 'ZAP! LIGHTNING BOOST!', '#ffe066', 1.5);
        burst(e.x, e.y, 18, ['#ffe066', '#ffffff', '#7fd3ff'], 12, 3);
        break;
      case 'smash':
        smashFx(e);
        break;
      case 'tnt':
        blastFx(e);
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
  // After the crash, punch in on the KO'd ragdoll: the clippable moment.
  const crashed = state === 'landed' || state === 'summary';
  const target = Math.min(crashed ? 7 : Math.min(170, 10 + fy * 1.6 + speed * (dreaming ? 0.015 : 0.08)), clipZoom > 0 ? clipZoom : Infinity);
  // Zoom out quickly (never lose the player on a big boost), zoom back in gently.
  // Coming down, zoom in gently: faster than this and the ground ahead seems to slide backwards.
  const viewNow = cam.W / cam.ppm;
  const rate = target > visH ? 6 : crashed ? 2.5 : Math.min(1.8, 0.45 + (1.6 * Math.max(0, run.vx)) / Math.max(1, viewNow));
  visH += (target - visH) * (snap ? 1 : 1 - Math.exp(-rate * raw));
  // Portrait phones: at least 12 m of world across, so the launch screen shows what's ahead
  // (high flights are already wide enough; shrinking further would turn him into a dot).
  const portrait = cam.H > cam.W * 1.1;
  cam.ppm = Math.min(cam.H / visH, cam.W / Math.max(visH * 0.65, portrait && !clipZoom ? 12 : 0));
  const viewW = cam.W / cam.ppm;
  const viewH = cam.H / cam.ppm;
  crashLead += ((crashed ? 0.04 : portrait && flying ? 0.28 : 0.2) - crashLead) * (snap ? 1 : 1 - Math.exp(-4 * raw));
  cam.x = fx + viewW * crashLead;
  // The scenery follows the player, never the zoom, and never runs backwards in flight.
  const bx0 = cam.bx ?? fx;
  cam.bx = snap || !flying ? fx : Math.max(bx0, fx);
  const moved = snap || !flying ? 0 : cam.bx - bx0;
  cam.scroll = snap ? 0 : (cam.scroll ?? 0) * 0.85 + moved * 0.15;
  // Ground sits above the bottom HUD (unlock bar + coffee button) on every aspect ratio.
  const groundMarginPx = clipZoom && portrait ? cam.H * 0.27 : Math.max(2.2 * cam.ppm, Math.min(cam.H * 0.2, 170));
  cam.y = viewH / 2 - groundMarginPx / cam.ppm;
  // Keep the player below the distance HUD (top ~28% of the screen).
  const topLimit = cam.y + viewH / 2 - Math.max(2.5, viewH * (clipZoom > 0 ? 0.5 : 0.28)); // takes: keep him mid-frame
  if (fy > topLimit) cam.y += fy - topLimit;
}

function update(raw: number): void {
  let dt = juice.step(raw);
  if (slowMo > 0) {
    slowMo -= raw;
    dt *= 0.35;
  }
  if (thingCooldown > 0) thingCooldown -= raw;
  flash = Math.max(0, flash - raw * 3.5);
  for (let i = notes.length - 1; i >= 0; i--) {
    notes[i].age += raw;
    if (notes[i].age >= notes[i].life) notes.splice(i, 1);
  }
  if (bolt) {
    bolt.life -= raw * 2.2;
    if (bolt.life <= 0) bolt = null;
  }
  time += raw;

  snapT += raw;
  hudPulse = Math.max(0, hudPulse - raw * 3);
  updateMusic();
  if (reactT > 0) {
    reactT -= raw;
    if (reactT <= 0 && state === 'fly') face = 'scream';
  }

  if (state === 'aim') {
    if (keyCharging || (aiming && launcherDef().meter)) {
      chargeT += raw;
      const ph = (chargeT / 1.1) % 2;
      aimPower = ph < 1 ? ph : 2 - ph;
    }
    // Tension: limbs strain away from the pull, nerves jitter, face panics near full power.
    const n = Math.min(4, Math.round(raw / STEP));
    const pull = aimPower * 26;
    for (let i = 0; i < n; i++) {
      rag.step(STEP, Math.cos(aimAngle) * pull, -GRAVITY + Math.sin(aimAngle) * pull, 0, 0, pouchPos().y, 0.08 + aimPower * 0.45);
      rag.relaxToPose(0.06);
    }
    face = aimPower > 0.75 ? 'scream' : 'nervous';
    const tension = Math.floor(aimPower * 8);
    if (tension > lastTensionStep && tension > 0) audioJuice.playCombo(tension);
    lastTensionStep = tension;
  }

  if (state === 'fly' || state === 'landed' || state === 'summary') {
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 12) {
      const pvx = run.vx;
      const pvy = run.vy;
      if (dreaming && state === 'fly') dreamSteer();
      run.step(STEP, state === 'fly' && (thrustPointer || thrustKey || dreaming));
      if (run.thrusting) learn('rocket');
      const ask = promptNow();
      // The very first chance to use a power runs in slow motion, so there is time to read the prompt.
      if (ask && ask !== prompted && save.learned[ask] === 0 && ask !== 'bounce') slowMo = Math.max(slowMo, 1.6);
      prompted = ask;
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
      hatBody.step(STEP);
      if (state === 'fly') emitTrail();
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
      // Skid dust while scraping along the ground.
      if (run.onGround && Math.abs(run.vx) > 3 && skidTick++ % 5 === 0) {
        const life = 0.4 + Math.random() * 0.3;
        particles.push({
          x: run.x - 0.3,
          y: 0.15,
          vx: -run.vx * 0.12 + (Math.random() - 0.5) * 2,
          vy: 1 + Math.random() * 2.5,
          life,
          max: life,
          size: 0.2 + Math.min(0.25, Math.abs(run.vx) * 0.01),
          color: Math.random() < 0.5 ? '#d6c8b0' : '#bfb39b',
          gravity: 5,
          spin: 3,
          rot: 0,
        });
      }
      handleEvents();
      if (state === 'fly') {
        checkChallenges();
        checkNewThing();
      }
      acc -= STEP;
      steps++;
    }
    if (acc > STEP * 12) acc = 0;

    if (state === 'fly') {
      praise.update(dt);
      const h = run.y - 0.55;
      // Only at the top of a flight that clearly beats his highest one: the same shout at the same height gets old.
      const band = h > 150 ? 3 : h > 80 ? 2 : h > 40 ? 1 : 0;
      if (band && !praisedHigh && run.vy <= 0 && run.maxY > save.bestHeight * 1.15) {
        praisedHigh = true;
        praiseSfx(praise.high(band, tf('{n} m up!', { n: Math.floor(run.maxY) })));
      }
      if (!praisedFast && Math.hypot(run.vx, run.vy) > 70) {
        praisedFast = true;
        if (Math.random() < 0.35) praiseSfx(praise.fast());
      }
    }
    // "Almost beat my record!" → the moment you pass the BEST flag.
    if (state === 'fly' && !recordAnnounced && bestAtLaunch >= 15 && run.maxX > bestAtLaunch) {
      recordAnnounced = true;
      audioJuice.playCombo(14);
      audioJuice.playCoin();
      juice.addShake(0.3);
      popup(run.x, run.y + 2.5, 'NEW RECORD!', '#7be07b', 1.6);
      burst(run.x, run.y + 1, 26, CONFETTI, 10, 6, 0.16);
    }
    const hundreds = Math.floor(run.distance / 100);
    if (state === 'fly' && hundreds > lastHundred) {
      lastHundred = hundreds;
      hudPulse = 1;
    }

    const gd = goalDist();
    if (dreaming && state === 'fly') {
      dreamT += raw;
      if (clipDream) {
        if (run.x > DREAM_GOAL && dreamT > 8.6) dreaming = false;
      } else if (dreamT > DREAM_SEC || (run.x > DREAM_GOAL && dreamT > 8.6)) void wakeUp();
    }
    if (!dreaming && !victoryRun && gd > 0 && save.lapBest < gd && run.maxX >= gd) {
      if (save.rank === 0) save.won = true;
      victoryRun = true;
      persist();
      celebrate();
      ui.toast(`🎉 ${tf('{zone}! PROMOTION READY!', { zone: tr(ZONES[RANKS[save.rank].goal].name) })} 🎉`);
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
      if (dreaming) {
        if (landedTimer > 0.5) void wakeUp();
      } else if (landedTimer > 0.8 && !CLIP) openSummary();
    }
  }

  // Rocket rumble follows the thrust exactly; silenced on pause, hidden tab, ads, and mute.
  audioJuice.setLoop(state === 'fly' && run.thrusting && !adPaused && !tabHidden);

  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i];
    d.life -= dt;
    if (d.life <= 0) {
      debris.splice(i, 1);
      continue;
    }
    if (d.flutter) {
      d.vy -= GRAVITY * 0.12 * dt;
      const drag = Math.exp(-1.6 * dt);
      d.vx = d.vx * drag + Math.sin(time * 3 + d.phase) * 4 * dt;
      d.vy *= drag;
    } else {
      d.vy -= GRAVITY * dt;
    }
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.rot += d.spin * dt;
    const floor = Math.min(d.w, d.h) / 2;
    if (d.y < floor) {
      d.y = floor;
      if (d.vy < -2.5 && !d.flutter) {
        d.vy = -d.vy * 0.35;
        d.spin *= -0.6;
        d.vx *= 0.75;
      } else {
        d.vy = 0;
        const fr = Math.exp(-7 * dt);
        d.vx *= fr;
        d.spin *= fr;
      }
    }
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    rings[i].life -= dt;
    if (rings[i].life <= 0) rings.splice(i, 1);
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
  ctx.font = `${size}px 'Lilita One', 'Arial Black', sans-serif`;
  ctx.textAlign = align;
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size * 0.16);
  ctx.strokeStyle = '#1d1b2e';
  text = tr(text);
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}

/** His smallest size, as a share of the screen height per metre. Small enough to kick in only high up: bigger looks like a giant next to the cacti. */
const HERO_MIN = 0.027;
/** Pixels per metre he is drawn at: the camera's, but never so few that he turns into a dot on high flights. */
function heroPpm(): number {
  return state === 'aim' ? cam.ppm : Math.max(cam.ppm, Math.min(28, Math.max(12, Math.min(cam.H * HERO_MIN, cam.W * 0.042))));
}

/**
 * The camera for him and everything he wears, rides or trails. Same spot on screen, just closer when the real one is far
 * out; near the ground he's lifted a little so the bigger drawing stands on it. Only the drawing: physics don't change.
 */
function heroCam(): Camera {
  const ppm = heroPpm();
  if (ppm <= cam.ppm) return cam;
  const [sx, sy] = worldToScreen(cam, run.x, run.y);
  const lift = Math.max(0, (0.55 + 0.35 * (1 - cam.ppm / ppm)) * ppm - run.y * cam.ppm);
  return { ...cam, ppm, x: run.x - (sx - cam.W / 2) / ppm, y: run.y + (sy - lift - cam.H / 2) / ppm };
}

let weatherSlant = 0.2;
function render(): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBackground(ctx, cam, time);

  const shake = juice.getShakeOffset(16);
  ctx.save();
  ctx.translate(shake.x, shake.y);
  drawWorldClouds(ctx, cam, false);
  drawWeatherTint(ctx, cam.W, cam.H, run.weather);
  drawGround(ctx, cam);
  if (gfx.festive) drawSnowCap(ctx, cam);
  drawTraffic(ctx, cam, time);
  drawBestFlag(ctx, cam, state === 'aim' ? save.best : bestAtLaunch, time, state !== 'aim' && recordAnnounced);
  drawProps(ctx, cam, run.props, time, run.time);
  for (const f of run.flung) {
    const [px, py] = worldToScreen(cam, f.x, f.y);
    if (px > -200 && px < cam.W + 200 && cam.ppm > 3) drawFlung(ctx, f, px, py, cam.ppm, time);
  }
  drawDebris(ctx, cam, debris);

  const inAim = state === 'aim';
  const pouch = inAim ? pouchPos() : null;
  const near = heroCam();
  if (cam.x - cam.W / 2 / cam.ppm < 6) drawLauncher(ctx, cam, save.launcher, aimAngle, pouch ? pouch.x : 0, pouch ? pouch.y : 0, inAim, snapT < 0.8 ? Math.exp(-snapT * 6) * Math.sin(snapT * 48) * 1.3 : 0, time);
  if (!chair.attached) {
    const [cx, cy] = worldToScreen(cam, chair.x, chair.y);
    drawRide(ctx, save.ride, cx, cy, chair.rot, near.ppm, time);
  }
  if (state === 'fly' && save.trail !== 'none' && !dreaming) drawRibbon(ctx, near, save.trail, trailPath, time);
  if (state === 'fly' && run.chuteOpen) drawParachute(ctx, near, run.x, run.y, time);
  drawPlayer(ctx, near, {
    coreX: pouch ? pouch.x : run.x,
    coreY: pouch ? pouch.y : run.y,
    rag,
    chair,
    face,
    hat: hatOff ? 'none' : save.hat,
    look: currentLook(),
    hasRocket: save.levels.fuel > 0,
    thrusting: run.thrusting && state === 'fly',
    time,
  });
  if (state === 'fly') drawSurprise(ctx, near, run, time, gfx.low);
  if (hatOff) {
    const [hx, hy] = worldToScreen(cam, hatBody.x, hatBody.y);
    drawLooseHat(ctx, save.hat, hx, hy, hatBody.rot, near.ppm, time);
  }
  drawParticles(ctx, cam, particles);
  drawRings(ctx, cam, rings);
  drawWorldClouds(ctx, cam, true);
  drawForeground(ctx, cam);
  if (gfx.festive && run.weather === 'clear') drawSnow(ctx, cam, time);
  if (bolt) {
    const [bx, by] = worldToScreen(cam, bolt.x, bolt.y);
    drawBolt(ctx, bx, by, bolt.seed, bolt.life, Math.min(cam.W, cam.H) / 720);
  }
  weatherSlant += ((state === 'fly' ? Math.min(1.3, 0.2 + Math.max(0, run.vx) / 55) : 0.2) - weatherSlant) * 0.05;
  drawWeather(ctx, cam.W, cam.H, run.weather, time, weatherSlant, run.gust, gfx.low);

  if (inAim && aimPower > 0.05 && pouch) {
    const speed = run.stats.launchSpeed * (0.35 + 0.65 * aimPower) * (coffeeActive ? 1.2 : 1);
    drawTrajectory(ctx, cam, pouch.x, pouch.y, Math.cos(aimAngle) * speed, Math.sin(aimAngle) * speed, GRAVITY);
  }
  ctx.restore();

  if (state === 'fly') drawSpeedLines(ctx, cam, run.vx, run.vy, time);
  if (flash > 0.01) {
    ctx.fillStyle = `rgba(255,246,220,${flash.toFixed(3)})`;
    ctx.fillRect(0, 0, cam.W, cam.H);
  }

  const u = Math.min(cam.W, cam.H) / 720;
  // Tutorial hand
  if (!CLIP && inAim && !aiming && !keyCharging && save.runs < 3 && !ui.shopOpen) {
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
    if (!touchInput) outlinedText('(or hold SPACE, ↑↓ to aim)', cam.W / 2, cam.H * 0.62 + 30 * u + 8, Math.max(13, 18 * u), '#e5e7eb');
  }
  if (!CLIP && inAim && (aiming || keyCharging)) {
    const perfect = aimPower >= PERFECT_MIN && aimPower <= PERFECT_MAX;
    outlinedText(`${perfect ? tr('PERFECT') + '  ' : ''}${Math.round(aimPower * 100)}%  ·  ${Math.round((aimAngle * 180) / Math.PI)}°`, cam.W / 2, cam.H * 0.2, Math.max(20, 30 * u) * (perfect ? 1.15 : 1), perfect ? '#4ade80' : '#fff46b');
    drawPowerBar(cam.W / 2, cam.H * 0.2 + Math.max(22, 30 * u), Math.max(160, 260 * u), Math.max(10, 14 * u));
  }

  // On narrow screens the flight HUD sits below the cash and job badges instead of between them.
  // On a phone held sideways it sits at the very top, level with them: there's room between, and height is precious.
  const hudY = compact ? 4 : 64 * u + (cam.W < 640 ? 34 : 0);
  const chipsY = hudY + (compact ? 62 : 72);
  const chipK = compact ? 0.68 : Math.max(0.8, u);
  // Compliment banner (screen space, pops in with an overshoot, then fades).
  const pr = praise.current;
  if (pr && state !== 'summary' && !clipTitle && !(CLIP && clipRendering)) {
    const a = pr.age;
    const t = Math.min(1, a / 0.28);
    const back = 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; // overshoots a little, then settles
    const size = Math.max(compact ? 17 : 22, 36 * u) * (1 + pr.tier * 0.07);
    const subSize = pr.sub ? Math.max(compact ? 11 : 13, 18 * u) : 0;
    const font = (px: number): string => `${px}px 'Lilita One', 'Arial Black', sans-serif`;
    ctx.font = font(size);
    let w = ctx.measureText(tr(pr.text)).width;
    if (subSize) {
      ctx.font = font(subSize);
      w = Math.max(w, ctx.measureText(tr(pr.sub)).width);
    }
    // All of it to his right, wherever he flies, in a free spot that is not the same every time.
    const left = worldToScreen(cam, run.x, run.y)[0] + Math.max(24, heroPpm() * 1.3);
    const fit = Math.min(1, Math.max(0.6, (cam.W - 14 - left) / (w + size * 0.6)));
    const bw = (w + size * 0.6) * fit;
    const bh = (size * 1.3 + subSize * 1.3) * fit + bw * Math.abs(pr.tilt);
    const card = ui.thingBox;
    const top = Math.max(cam.H * 0.3, run.fuelMax > 0 || run.stats.burstCharges > 0 ? chipsY + 44 * chipK + 6 : 0) + bh / 2;
    const bottom = Math.max(top, cam.H * 0.74 - bh / 2);
    const px = Math.min(cam.W - 14 - bw / 2, left + bw / 2 + pr.across * Math.max(0, cam.W - 14 - left - bw));
    const onCard = (y: number): boolean => !!card && px + bw / 2 > card.left - 6 && y - bh / 2 < card.bottom + 6 && y + bh / 2 > card.top - 6;
    if (!pr.box) {
      const spots = [0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => top + (bottom - top) * k);
      const free = spots.filter((y) => !onCard(y) && !notes.some((n) => Math.abs(n.x - px) < (n.w + bw) / 2 && Math.abs(n.y - y) < (n.h + bh) / 2));
      const from = free.length ? free : spots;
      pr.box = { x: px, y: from[Math.floor(Math.random() * from.length)], w: bw, h: bh };
    }
    const box = pr.box;
    if (card && onCard(box.y)) box.y = card.bottom + 6 + bh / 2;
    box.x = px;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, a / 0.08, (PRAISE_TIME - a) / 0.3));
    ctx.translate(box.x + (pr.enter === 1 ? (1 - back) * 90 * u : 0), box.y + (pr.enter === 2 ? (1 - back) * 60 * u : 0));
    ctx.rotate(pr.tilt);
    const k = fit * (pr.enter === 0 ? 0.4 + 0.6 * back : 1);
    ctx.scale(k, k);
    outlinedText(pr.text, 0, subSize ? -subSize * 0.35 + size * 0.2 : size * 0.35, size, pr.color);
    if (subSize) outlinedText(pr.sub, 0, size * 0.2 + subSize * 1.0, subSize, '#ffffff');
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // Flight HUD
  if (!CLIP && !inAim && state !== 'summary') {
    // Every 100 m the counter punches up and flashes yellow.
    const pulse = 1 + hudPulse * 0.35;
    outlinedText(`${Math.floor(run.distance)} m`, cam.W / 2, hudY + 30, Math.max(compact ? 27 : 30, 56 * u) * pulse, hudPulse > 0.3 ? '#fff46b' : '#ffffff');
    outlinedText(`▲ ${Math.floor(Math.max(0, run.y - 0.55))} m   ${tf('best {n} m', { n: Math.floor(save.best) })}${run.smashed ? '   ' + tf('{n} smashed', { n: run.smashed }) : ''}${run.weather === 'clear' ? '' : '   ' + WEATHER_ICON[run.weather]}`, cam.W / 2, hudY + (compact ? 51 : 58), Math.max(compact ? 12 : 13, 20 * u), '#fff46b');
    // Powers you own, with the button each one uses; lit while pressing would work.
    const flying = state === 'fly' && !run.onGround;
    const chips: Chip[] = [];
    if (run.fuelMax > 0) chips.push({ id: 'rocket', left: run.fuel / run.fuelMax, text: '', ready: flying && run.fuel > 0, on: run.thrusting });
    if (run.stats.burstCharges > 0) chips.push({ id: 'burst', left: run.burstsLeft / run.stats.burstCharges, text: `×${run.burstsLeft}`, ready: flying && run.fuel <= 0 && run.burstsLeft > 0 && run.y > 4, on: false });
    if (run.stats.chuteTime > 0) chips.push({ id: 'chute', left: run.chuteLeft / run.stats.chuteTime, text: `${run.chuteLeft.toFixed(1)}s`, ready: flying && run.fuel <= 0 && run.chuteLeft > 0 && run.vy < 0, on: run.chuteOpen });
    drawChips(ctx, chips, cam.W / 2, chipsY, chipK, time);
  }

  // Floating popups (screen space)
  for (const p of clipTitle || state === 'summary' ? [] : notes) {
    ctx.globalAlpha = Math.max(0, Math.min(1, (p.life - p.age) / 0.3));
    const pop = p.age < 0.1 ? 0.6 + (p.age / 0.1) * 0.5 : 1.1 - Math.min(0.1, (p.age - 0.1) * 0.6);
    outlinedText(p.text, p.x, p.y + p.size * 0.35, p.size * pop, p.color);
  }
  ctx.globalAlpha = 1;
  if (prompted && state === 'fly' && !CLIP) drawPrompt(ctx, prompted, cam.W / 2, cam.H * 0.87, compact ? 0.6 : Math.max(0.85, u), cam.W * (compact ? 0.6 : 0.94), touchInput, thrustKey || !!thrustPointer, time);
  if (clipTitle) drawClipTitle();
}

/** The cover title: big gold Lilita One letters with a thick ink outline, tilted like the in-game title. */
function drawClipTitle(): void {
  const portrait = cam.H > cam.W * 1.1;
  const size = Math.min(cam.W * (portrait ? 0.15 : 0.1), cam.H * 0.2);
  const lines = cam.W / cam.H < 1.4 ? ['YEET &', 'UPGRADE'] : ['YEET & UPGRADE'];
  ctx.save();
  ctx.translate(cam.W / 2, cam.H * (portrait ? 0.13 : 0.17));
  ctx.rotate(-0.05);
  ctx.font = `${size}px 'Lilita One', 'Arial Black', sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  lines.forEach((line, i) => {
    const y = i * size * 0.98;
    ctx.lineWidth = size * 0.2;
    ctx.strokeStyle = '#1d1b2e';
    ctx.strokeText(line, 0, y + size * 0.07);
    ctx.strokeText(line, 0, y);
    const g = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2);
    g.addColorStop(0, '#fff6a6');
    g.addColorStop(0.45, '#ffd23f');
    g.addColorStop(1, '#ff9f1c');
    ctx.fillStyle = g;
    ctx.fillText(line, 0, y);
  });
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
}

// ---------------------------------------------------------------- input
function onFirstGesture(): void {
  audioJuice.unlock();
  if (!musicStarted) {
    musicStarted = true;
    applyMute();
    audioJuice.startMusic('office-funk');
  }
}

// iOS suspends audio when the app is interrupted and only lets a touchend/click resume it (CrazyGames technical
// requirements). Taps on menu buttons count too, not just the canvas.
document.addEventListener('touchend', () => audioJuice.unlock(), { passive: true });
document.addEventListener('click', () => audioJuice.unlock());

canvas.addEventListener('pointerdown', (e) => {
  onFirstGesture();
  if (adBusy || modal) return;
  if (state === 'aim' && !ui.shopOpen) {
    aiming = true;
    dragX = e.clientX;
    dragY = e.clientY;
    aimPower = 0;
    chargeT = 0;
    hideTitle();
    canvas.setPointerCapture(e.pointerId);
  } else if (state === 'landed') {
    skipToSummary();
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
    if (!launcherDef().meter) aimPower = 0;
    return;
  }
  let ang = Math.atan2(dyUp, dx);
  if (ang < -Math.PI / 2) ang = aimMax(); // pulled up-forward: steepest
  aimAngle = clampAim(save.launcher, ang);
  // Meter launchers: dragging only aims, the power swings on its own while held.
  if (!launcherDef().meter) aimPower = Math.min(1, len / (0.28 * Math.min(cam.W, cam.H)));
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
  if (adBusy || modal) return;
  if (ui.shopOpen) {
    if (k === 'Escape' || k === 'u' || k === 'U' || k === 'Enter') closeShop();
    return;
  }
  switch (state) {
    case 'aim':
      if (k === 'ArrowUp' || k === 'w' || k === 'W') aimAngle = Math.min(aimMax(), aimAngle + 0.035);
      else if (k === 'ArrowDown' || k === 's' || k === 'S') aimAngle = Math.max(aimMin(), aimAngle - 0.035);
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
      if (!e.repeat && (k === ' ' || k === 'Enter' || k === 'r' || k === 'R')) skipToSummary();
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
let devFreeze = false;
function frame(now: number): void {
  let raw = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (clipRendering) {
    requestAnimationFrame(frame);
    return;
  }
  if (adPaused || tabHidden || devFreeze) raw = 0;
  watchPerformance(raw, now);
  update(raw);
  render();
  if (ui.shopOpen) drawPreview();
  requestAnimationFrame(frame);
}

async function boot(): Promise<void> {
  portalSdk.loadingStart();
  // Canvas text (popups, HUD) uses the display font too: start loading it before the first frame.
  void document.fonts?.load("40px 'Lilita One'").catch(() => undefined);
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
  // CrazyGames' "mute audio" setting must be respected from the start and whenever the player changes it; the in-game
  // sound button can't turn sound back on while it's set.
  if (portalSdk.portal === 'crazygames') {
    try {
      type CgSettings = { muteAudio?: boolean };
      const game = (
        window as unknown as {
          CrazyGames?: { SDK?: { game?: { settings?: CgSettings; addSettingsChangeListener?: (fn: (s: CgSettings) => void) => void } } };
        }
      ).CrazyGames?.SDK?.game;
      sdkMuted = Boolean(game?.settings?.muteAudio);
      game?.addSettingsChangeListener?.((s) => {
        sdkMuted = Boolean(s?.muteAudio);
        applyMute();
      });
    } catch {
      /* SDK disabled on this domain */
    }
  }
  if (ADS_OFF || !portalSdk.hasRewardedAds) ui.adsOff = true; // Basic Launch / itch / banner-only portals: hide ▶ AD buttons cleanly
  applyMute();
  // CrazyGames: ad-blocked players play normally, but ad buttons that can't work are hidden (with a note).
  try {
    void (window as unknown as { CrazyGames?: { SDK?: { ad?: { hasAdblock?: () => Promise<boolean> } } } }).CrazyGames?.SDK?.ad
      ?.hasAdblock?.()
      .then((blocked) => {
        if (blocked) setAdsOff(true);
      })
      .catch(() => undefined);
  } catch {
    /* SDK disabled on this domain: reading SDK.ad throws, and must never stop the game from starting */
  }
  newRun();
  if (save.runs > 0) {
    // Returning player: skip the big title so the world reads instantly.
    titleVisible = false;
    ui.hideTitle();
  }
  void checkDaily().then(() => {
    checkFeats();
    return checkPerk();
  });
  requestAnimationFrame((t) => {
    last = t;
    frame(t);
    portalSdk.loadingFinished();
    // CrazyGames measures load time up to the first gameplayStart: the slingshot is ready to pull right now, so say so
    // now, not at the first launch. (With the daily paycheck window open, the launch sends it.)
    if (!modal) portalSdk.gameplayStart();
  });
}

// Dev-only inspection hook (tree-shaken out of production builds).
if (import.meta.env.DEV) {
  /**
   * Promo take for the CrazyGames preview videos (load with ?clip=16x9 or ?clip=2x3, plus &xmas=0 outside the season):
   * a weak first flop, a hard cut, then a maxed-out flight from Monday into THE WEEKEND, ending on the crash.
   * Each frame is stepped at `fps` (so the video is smooth however slow the browser is) and saved as
   * clips/<name>/f00000.jpg … by the dev server. With `stillAt` (seconds into the take) it saves only that one frame,
   * with the cover title, as clips/<name>/cover.png. Changes the in-memory save: reload afterwards.
   */
  const clipTake = async (name: string, stillAt = -1, fps = 30, zoom = 22): Promise<string> => {
    if (!CLIP) return 'load the page with ?clip=16x9|2x3|9x16|1x1 first';
    await document.fonts?.load("80px 'Lilita One'");
    clipRendering = true;
    save.muted = true;
    applyMute();
    save.runs = Math.max(save.runs, 60);
    save.dreamed = true;
    save.hat = 'party';
    coffeeActive = false;
    const setLevels = (lv: number) => {
      for (const u of UPGRADES) save.levels[u.id] = lv;
    };
    const dt = 1 / fps;
    let frames = 0;
    let done = false;
    const post = async (file: string, type: string, quality?: number) => {
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, quality));
      if (!blob) throw new Error('toBlob failed');
      const res = await fetch(`/__clip?name=${encodeURIComponent(name)}&file=${file}`, { method: 'POST', body: blob });
      if (!res.ok) throw new Error(`saving ${file} failed: ${res.status}`);
    };
    /** Play `dur` seconds; `each` steers before every step and may return true to end early. */
    const phase = async (dur: number, each: (t: number) => boolean | void = () => undefined, capture = true) => {
      const n = Math.round(dur * fps);
      for (let i = 0; i < n && !done; i++) {
        const stop = each(i / fps);
        update(dt);
        render();
        if (capture) {
          if (stillAt >= 0 && frames * dt >= stillAt) {
            clipTitle = true;
            render();
            await post('cover.png', 'image/png');
            clipTitle = false;
            done = true;
          } else if (stillAt < 0) await post(`f${String(frames).padStart(5, '0')}.jpg`, 'image/jpeg', 0.92);
          frames++;
        }
        if (stop) break;
      }
    };
    try {
      // Shot 1: a brand-new intern's weak flop.
      setLevels(0);
      newRun();
      await phase(0.5, undefined, false);
      aimAngle = (38 * Math.PI) / 180;
      await phase(1.2, (t) => {
        aiming = true;
        aimPower = 0.5 * Math.min(1, t / 1.0);
      });
      aiming = false;
      launch();
      await phase(2.2);
      // Shot 2: fully upgraded, rocket roaring, every zone flying by, crash-landing in THE WEEKEND.
      setLevels(MAX_LEVEL);
      newRun();
      await phase(0.4, undefined, false);
      aimAngle = (40 * Math.PI) / 180;
      await phase(1.2, (t) => {
        aiming = true;
        aimPower = 0.9 * Math.min(1, t / 1.0);
      });
      aiming = false;
      clipDream = true;
      clipZoom = zoom;
      launch();
      let landedFor = 0;
      await phase(14, () => {
        if (state === 'landed') landedFor += dt;
        return landedFor > 2.4;
      });
    } finally {
      clipRendering = false;
      clipDream = false;
      clipZoom = 0;
      dreaming = false;
    }
    return stillAt >= 0 ? `cover.png at ${stillAt}s` : `${frames} frames (${(frames / fps).toFixed(1)} s) in clips/${name}/`;
  };
  type Hold = [number, number];
  interface Cue {
    seed?: number;
    levels?: number;
    look?: Partial<SaveData>;
    /** Start in flight here; without it the shot starts on the launcher. */
    place?: { x: number; y: number; vx: number; vy: number };
    surprise?: SurpriseId;
    zoom?: number;
  }
  const clipFps = 60;
  /** Sets up one shot of the preview video (see scripts/preview.py). */
  const cue = (o: Cue): string => {
    if (!CLIP) return 'load the page with ?clip=16x9|2x3|9x16|1x1 first';
    clipRendering = true;
    save.muted = true;
    applyMute();
    save.runs = Math.max(save.runs, 60);
    save.dreamed = true;
    save.won = true;
    save.bestZone = 8;
    save.best = save.lapBest = 99999;
    Object.assign(save, o.look ?? {});
    for (const u of UPGRADES) save.levels[u.id] = o.levels ?? MAX_LEVEL;
    coffeeActive = false;
    clipZoom = o.zoom ?? 12;
    newRun();
    if (o.seed !== undefined) seed = o.seed;
    particles.length = 0;
    if (o.place) {
      aimPower = 0.8;
      launch();
      Object.assign(run, o.place);
      run.surprise = null;
      particles.length = 0;
      } else run = makeRun();
    if (o.surprise) {
      run.surprise = o.surprise;
      run.surpriseAt = o.place ? o.place.x : 20;
    }
    newZone = -1;
    notes = [];
    recordAnnounced = true;
    lastHundred = Math.floor(run.x / 100);
    updateCamera(0, true);
    return state;
  };
  /** Plays `secs` of the shot, holding the power button during `holds`; saves the frames unless `name` is empty. */
  const play = async (name: string, from: number, secs: number, holds: Hold[] = [], pull?: { to: number; angle: number; at: number }): Promise<object[]> => {
    const log: object[] = [];
    const n = Math.round(secs * clipFps);
    for (let i = 0; i < n; i++) {
      const at = i / clipFps;
      if (pull && state === 'aim') {
        aimAngle = (pull.angle * Math.PI) / 180;
        aiming = true;
        aimPower = pull.to * Math.min(1, 1 - Math.pow(1 - Math.min(1, at / (pull.at * 0.8)), 2));
        if (at >= pull.at) {
          aiming = false;
          launch();
          run.surprise = null;
        }
      }
      thrustKey = holds.some(([a, b]) => at >= a && at < b);
      update(1 / clipFps);
      render();
      if (i % 12 === 0) log.push({ t: +at.toFixed(1), x: Math.round(run.x), y: +run.y.toFixed(1), vx: Math.round(run.vx), smashed: run.smashed, state });
      if (!name) continue;
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.95));
      await fetch(`/__clip?name=${encodeURIComponent(name)}&file=f${String(from + i).padStart(5, '0')}.jpg`, { method: 'POST', body: blob });
    }
    thrustKey = false;
    return log;
  };
  /** Tries many seeds without drawing and returns the ones where the most happens. */
  const scout = (o: Cue, secs: number, holds: Hold[], seeds: number, land = false): object[] => {
    cue(o);
    const res: { seed: number; score: number; ev: string }[] = [];
    for (let sd = 1; sd <= seeds; sd++) {
      const r = new Run(stats(), sd);
      r.launch(0.7, 0.8, 1);
      Object.assign(r, o.place);
      let score = 0;
      let last = -1;
      const ev: string[] = [];
      for (let i = 0; i < secs / STEP && !r.done; i++) {
        const at = i * STEP;
        r.step(STEP, holds.some(([a, b]) => at >= a && at < b));
        for (const e of r.events) {
          const w = ({ smash: 4, tnt: 5, critter: 4, trampoline: 3, umbrella: 3, fan: 2, kicker: 3, grill: 3, perfectBounce: 4, coin: 0.2, domino: 1, plane: 3, car: 4, mud: -8, stop: -8 } as Record<string, number>)[e.type] ?? 0;
          if (!w) continue;
          // Spread out beats a single pile-up.
          score += w * (at - last > 0.25 ? 1 : 0.35);
          if (w >= 2) {
            last = at;
            ev.push(`${at.toFixed(1)}${e.type}@${Math.round(e.x)},${e.y.toFixed(1)}`);
          }
        }
        r.events.length = 0;
      }
      if (land && !r.done) score -= 8;
      res.push({ seed: sd, score: +score.toFixed(1), ev: ev.join(' ') });
    }
    return res.sort((p, q) => q.score - p.score).slice(0, 4);
  };
  (window as unknown as Record<string, unknown>).__clip = { take: clipTake, cue, play, scout };
  (window as unknown as Record<string, unknown>).__yeet = {
    info: () => ({ sdkMuted, adsOff: ui.adsOff, low: gfx.low, frameMs: +frameMsAvg.toFixed(1), state, x: run.x, y: run.y, vx: run.vx, vy: run.vy, props: run.props.length, particles: particles.length, bursts: run.bursts, perfectBursts: run.perfectBursts, burstsLeft: run.burstsLeft, chuteLeft: +run.chuteLeft.toFixed(2), chuteOpen: run.chuteOpen, rank: save.rank, surprise: run.surprise, sState: run.surpriseState, sT: +run.surpriseT.toFixed(2), sAt: run.surpriseAt, coins: run.coinsCollected, coinCash: run.coinCash }),
    /** Step the game synchronously at 60 Hz (works even when the tab isn't painting). */
    advance: (seconds: number) => {
      for (let t = 0; t < seconds; t += 1 / 60) update(1 / 60);
      render();
      return { state, x: Math.round(run.x * 10) / 10, visH: Math.round(visH * 10) / 10, recordAnnounced, hudPulse };
    },
    /** Freeze real time so scripted checks control every step. */
    freeze: (on: boolean) => {
      devFreeze = on;
      return on;
    },
    /** Get into flight from any state, then place the player. */
    stage: (x: number, y: number, vx = 0.5, vy = 4) => {
      if (state === 'summary' || state === 'landed') {
        ui.hideSummary();
        newRun();
      }
      if (state === 'aim') {
        aimPower = 1;
        launch();
      }
      run.x = x;
      run.y = y;
      run.vx = vx;
      run.vy = vy;
      return state;
    },
    /** Next prop of a kind ahead of the player (for staging test shots). */
    find: (kind: string) => run.props.filter((p) => p.kind === kind && !p.used && p.x > run.x).map((p) => ({ x: p.x, y: p.y, smash: p.smash, golden: p.golden }))[0] ?? null,
    /** Everything that can float over a flight, all at once (worst case), for layout checks (scripts/screens.py). */
    ui,
    crowd: () => {
      ui.toast('⭐ CHALLENGE DONE! Fly 70 m');
      ui.thingCard('⚠️', 'Wet Floor', tr('Slide across it with zero friction. Wheee!'), true);
      popup(run.x, run.y, 'PEOPLE BOWLING x2!', '#f9a8d4', 1.1);
      popup(run.x, run.y, 'MY LATTE!', '#ffffff', 0.8);
      prompted = 'bounce';
      praise.reset();
      praise.high(2, tf('{n} m up!', { n: 80 }));
      praise.current!.age = 0.5;
      render();
      const [x, y] = worldToScreen(cam, run.x, run.y);
      return { x, y, r: heroPpm(), ppm: cam.ppm, praise: praise.current?.box, notes: notes.map((n) => ({ l: n.x - n.w / 2, r: n.x + n.w / 2, t: n.y - n.h / 2, b: n.y + n.h / 2, text: n.text })) };
    },
    /** The compliment banner on screen right now, if any. */
    praise: () => praise.current,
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
