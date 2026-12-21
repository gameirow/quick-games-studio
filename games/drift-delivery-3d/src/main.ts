/**
 * Drift Delivery Simulator 3D — V3 Main Entry & Three.js Game Loop!
 * - Multi-Zone Progressive Tokyo Circuits (Alley -> Suspension Bridge -> Hillside Switchbacks -> Plaza)
 * - Endless Tokyo Free-Drift Closed Loop Mode
 * - Mandatory 90°/Hairpin Drift Advantage + Manual SHIFT Nitro Tank + Collectible Nitro Canisters
 * - Truck Health (Smoke -> Fire -> Fireball Explosion) + Chaotic Multi-Link Cargo Pendulum
 * - 3D Garage Prep (Live Paint Swatches + Physical 3D Upgrade Parts) + Keyboard Intro + Curved Gauges
 * - Strict Bronze/Silver/Gold/S-Platinum Medals + Post-Run VIP Customer Tip Spinner Reel!
 */

import * as THREE from 'three';
import { GhostField, preloadLaps } from './ghosts';
import './ui.css';
import { portalSdk } from '../../../shared/portalSdk';
import { GameJuice } from '../../../shared/gameJuice';
import { OnlineLeaderboard } from '../../../shared/leaderboard';
import { claimDailyBonus } from '../../../shared/dailyBonus';
import {
  CARGOS,
  courseTheme,
  ENDLESS_ORDER,
  ENDLESS_UNLOCK_ORDER,
  ORDERS,
  PAINT_LIVERIES,
  UPGRADES,
  VEHICLES,
  computeMedal,
  getNextDeliveryOrderId,
  getUpgradeCost,
  getZoneAt,
  isOrderUnlocked,
  type MedalRank,
  type OrderDef,
} from './config';
import {
  bumpContracts,
  getContractMultiplier,
  loadGameSave,
  persistSave,
  upgradeOrderMedal,
  useCrazyGamesData,
  type SaveData,
} from './save';
import { TrackWorld, loadDistrictTextures, type DistrictTextures } from './track';
import { preloadTrafficModels, TrafficSystem } from './traffic';
import { DeliveryVehicleRig } from './vehicle';
import { DriftPhysics, type InputState } from './physics';
import { DriftVFX } from './vfx';
import { DriftAudio } from './audio';
import { GameUI, isTouchDevice, type GaragePreviewState, type RunSummary, type TutorialCueView } from './ui';

type GameMode = 'title' | 'garage' | 'tutorial' | 'playing' | 'paused' | 'summary';

const params = new URLSearchParams(window.location.search);
const clipMode = params.get('clip') === '1';
const forcedQuality = params.get('q');

function detectWeakHardware(): boolean {
  if (forcedQuality === 'low') return true;
  if (forcedQuality === 'high') return false;
  const cores = navigator.hardwareConcurrency || 8;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  const isIpad = /Macintosh/i.test(navigator.userAgent) && (navigator.maxTouchPoints || 0) > 1;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(navigator.userAgent) || isIpad;
  return cores <= 4 || mem <= 4 || mobileUa;
}

let lowDetail = detectWeakHardware();
let mode: GameMode = 'title';
let save: SaveData = loadGameSave();

const juice = new GameJuice();
const audio = new DriftAudio();
const ADS_ENABLED = import.meta.env.VITE_ADS !== 'off';
const ONLINE_LEADERBOARD_ENABLED = ADS_ENABLED && import.meta.env.VITE_LEADERBOARD !== 'off';

const leaderboard = new OnlineLeaderboard({
  gameSlug: 'drift-delivery-3d',
  skins: VEHICLES.map((v) => v.id),
  scoreScale: 3200,
  endpointUrl: ONLINE_LEADERBOARD_ENABLED ? import.meta.env.VITE_LEADERBOARD_URL : undefined,
});

/** Stack indexes of the cargo pieces still drawn on the truck (for throwing them all off at once). */
function shownCargoPieces(): number[] {
  const shown: number[] = [];
  vehicleRig.cargoPieces.forEach((p, i) => {
    if (p.mesh.visible) shown.push(i);
  });
  return shown;
}

let adMuted = false;
let portalSettingsMuted = false;
let tabHidden = document.hidden;
let pausedBySdk = false;
let adInFlight = false;
let lastHappyTimeMs = 0;
let uiRef: GameUI | null = null;

function syncEffectiveMute(): void {
  const forced = adMuted || portalSettingsMuted || tabHidden;
  audio.setMuted(forced || save.sfxMuted);
  audio.setMusicMuted(forced || save.musicMuted);
  uiRef?.updateAudioButtons(
    adMuted || portalSettingsMuted || save.sfxMuted,
    adMuted || portalSettingsMuted || save.musicMuted,
  );
}

function maybeHappyTime(): void {
  const now = performance.now();
  if (now - lastHappyTimeMs < 90_000) return;
  lastHappyTimeMs = now;
  portalSdk.happyTime();
}

const input: InputState = { left: false, right: false, drift: false, nitro: false, brake: false };

// Three.js Renderer + Software-WebGL Auto-Detection + Capped Pixel Ratio (1.0 low / <=1.5 normal)
const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !lowDetail,
  powerPreference: 'high-performance',
});

// Detect software WebGL renderers (SwiftShader / llvmpipe / Basic Render) and drop to lowDetail immediately!
if (!lowDetail && forcedQuality !== 'high') {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const gpuStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      if (/SwiftShader|llvmpipe|Software|Microsoft Basic Render/i.test(gpuStr)) {
        lowDetail = true;
      }
    }
  } catch {
    // Ignore restricted WebGL debug info
  }
}

renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setPixelRatio(lowDetail ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = !lowDetail;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const streetBgColor = new THREE.Color(0xee9c78);
const streetFog = new THREE.Fog(0xee9c78, lowDetail ? 95 : 130, lowDetail ? 250 : 320);
scene.background = streetBgColor;
scene.fog = streetFog;

const camera = new THREE.PerspectiveCamera(
  clipMode ? 62 : 56,
  window.innerWidth / window.innerHeight,
  0.5,
  lowDetail ? 300 : 440,
);

const hemi = new THREE.HemisphereLight(0xffe6c6, 0x6e5380, 1.24);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffc278, 1.48);
sun.castShadow = !lowDetail;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 160;
const shadowBounds = 40;
sun.shadow.camera.left = -shadowBounds;
sun.shadow.camera.right = shadowBounds;
sun.shadow.camera.top = shadowBounds;
sun.shadow.camera.bottom = -shadowBounds;
sun.shadow.bias = -0.0008;
scene.add(sun);
scene.add(sun.target);

const rim = new THREE.DirectionalLight(0xff8ca2, 0.62);
rim.position.set(-50, 35, 70);
scene.add(rim);

const resolveOrder = (id: number): OrderDef =>
  id === ENDLESS_ORDER.id ? ENDLESS_ORDER : ORDERS.find((o) => o.id === id) ?? ORDERS[0];

const getVehicleDef = () => VEHICLES.find((v) => v.id === save.selectedVehicle) ?? VEHICLES[0];
const getPaintDef = () => PAINT_LIVERIES.find((p) => p.id === save.selectedPaint) ?? PAINT_LIVERIES[0];
const getCargoDef = () => CARGOS[activeOrder.cargoId];

let textures: DistrictTextures = loadDistrictTextures(lowDetail);
let activeOrder: OrderDef = resolveOrder(save.currentOrder);
const ghosts = new GhostField();
scene.add(ghosts.group);
preloadLaps(activeOrder);
let track = new TrackWorld(activeOrder, textures, lowDetail);
scene.add(track.group);

let trafficModelsUnlocked = false;
let traffic = new TrafficSystem(track, activeOrder, activeOrder.trafficCount, activeOrder.pedestrianCount, activeOrder.id, lowDetail, true);
scene.add(traffic.group);

const vehicleRig = new DeliveryVehicleRig(getVehicleDef(), getPaintDef(), getCargoDef(), save.upgrades, lowDetail);
scene.add(vehicleRig.root);
scene.add(vehicleRig.flyingCargo);

const vfx = new DriftVFX(lowDetail);
scene.add(vfx.group);

// === REAL 3D NANO BANANA TOKYO GARAGE SHOWROOM STAGE (Lazy-loaded ONLY when Garage opens!) ===
const garageLoader = new THREE.TextureLoader();
let garageTex: THREE.Texture | null = null;

function ensureGarageBackdrop(): THREE.Texture {
  if (!garageTex) {
    garageTex = garageLoader.load(`./art/tokyo-garage${lowDetail ? '-low' : ''}.webp`, () => {
      updateGarageBackdropAspect();
    });
    garageTex.colorSpace = THREE.SRGBColorSpace;
    garageTex.minFilter = THREE.LinearFilter;
  }
  return garageTex;
}

function updateGarageBackdropAspect(): void {
  if (!garageTex) return;
  const img = garageTex.image as { width?: number; height?: number } | undefined;
  const imgAspect = img && img.width && img.height ? img.width / img.height : 16 / 9;
  const winAspect = window.innerWidth / Math.max(1, window.innerHeight);
  if (winAspect > imgAspect) {
    const scaleY = imgAspect / winAspect;
    garageTex.repeat.set(1, scaleY);
    garageTex.offset.set(0, (1 - scaleY) * 0.5);
  } else {
    const scaleX = winAspect / imgAspect;
    garageTex.repeat.set(scaleX, 1);
    garageTex.offset.set((1 - scaleX) * 0.5, 0);
  }
}

const garageStage = new THREE.Group();
garageStage.visible = false;

// Real dynamic shadow-catching concrete floor plane (blends seamlessly onto the Nano Banana workshop floor!)
const garageShadowFloor = new THREE.Mesh(
  new THREE.PlaneGeometry(24, 24),
  new THREE.ShadowMaterial({ opacity: 0.44 }),
);
garageShadowFloor.rotation.x = -Math.PI / 2;
garageShadowFloor.position.y = 0;
garageShadowFloor.receiveShadow = true;
garageStage.add(garageShadowFloor);

// Subtle minimalist architectural showroom turntable rings
const turntableGroup = new THREE.Group();
const padMesh = new THREE.Mesh(
  new THREE.CircleGeometry(2.75, 48),
  new THREE.MeshBasicMaterial({ color: 0x0e1017, transparent: true, opacity: 0.3, depthWrite: false }),
);
padMesh.rotation.x = -Math.PI / 2;
padMesh.position.y = 0.014;
turntableGroup.add(padMesh);

const outerRing = new THREE.Mesh(
  new THREE.RingGeometry(2.68, 2.75, 56),
  new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }),
);
outerRing.rotation.x = -Math.PI / 2;
outerRing.position.y = 0.018;
turntableGroup.add(outerRing);

const accentRing = new THREE.Mesh(
  new THREE.RingGeometry(2.44, 2.5, 56, 1, 0, Math.PI * 1.15),
  new THREE.MeshBasicMaterial({ color: 0xff4d3d, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }),
);
accentRing.rotation.x = -Math.PI / 2;
accentRing.position.y = 0.02;
turntableGroup.add(accentRing);

garageStage.add(turntableGroup);
scene.add(garageStage);

let garageYaw = 0.65;
let garageTargetYaw = 0.65;
let garageAutoSpin = true;
let garageZoomDist = 9.2;
let garagePop = 0;
let garageDragging = false;
let garageDragStartX = 0;

canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'garage') return;
  garageDragging = true;
  garageAutoSpin = false;
  garageDragStartX = e.clientX;
  canvas.setPointerCapture?.(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!garageDragging || mode !== 'garage') return;
  const dx = e.clientX - garageDragStartX;
  garageDragStartX = e.clientX;
  garageTargetYaw += dx * 0.011;
});
const stopGarageDrag = () => {
  garageDragging = false;
};
canvas.addEventListener('pointerup', stopGarageDrag);
canvas.addEventListener('pointercancel', stopGarageDrag);

function applyGaragePreview(preview: GaragePreviewState): void {
  const veh = VEHICLES.find((v) => v.id === preview.vehicleId) ?? getVehicleDef();
  const paint = PAINT_LIVERIES.find((p) => p.id === preview.paintId) ?? getPaintDef();
  const previewUpgrades = { ...save.upgrades };
  // Mount the hovered/selected 3D part LIVE on the truck even at Lv.0 so player can review it in 3D!
  if (preview.partId) {
    previewUpgrades[preview.partId] = Math.max(1, previewUpgrades[preview.partId]);
  }
  const forcePaint = preview.tab === 'paint' || preview.paintId !== 'sunset';
  vehicleRig.rebuild(veh, paint, getCargoDef(), previewUpgrades, lowDetail, forcePaint);
  garagePop = 0.34;

  // Smoothly rotate turntable to showcase the exact 3D part being reviewed!
  if (preview.tab === 'parts' && preview.partId) {
    garageAutoSpin = false;
    garageZoomDist = 8.3;
    if (preview.partId === 'engine') garageTargetYaw = 2.52; // Rear 3/4 -> Twin Chrome Exhaust Cannons!
    else if (preview.partId === 'tires') garageTargetYaw = 1.98; // Side-rear -> GT Drift Wing + Gold Wide Rims!
    else if (preview.partId === 'straps') garageTargetYaw = 2.28; // Rear-side -> Reinforced Steel Cargo Cage!
    else if (preview.partId === 'armor') garageTargetYaw = 0.52; // Front 3/4 -> Front Steel Bullbar + Fog Lamps!
  } else {
    garageAutoSpin = true;
    garageZoomDist = 9.2;
  }
}

function enterGarageShowroom(): void {
  clearInput();
  audio.silenceVehicle();
  audio.setFocus('menu');
  portalSdk.gameplayStop();
  mode = 'garage';
  track.group.visible = false;
  traffic.group.visible = false;
  vfx.group.visible = false;
  garageStage.visible = true;
  // Warm studio lighting inside the 3D Showroom Garage regardless of selected outdoor weather!
  sun.color.setHex(0xffc278);
  sun.intensity = 1.48;
  hemi.color.setHex(0xffe6c6);
  hemi.groundColor.setHex(0x6e5380);
  hemi.intensity = 1.24;
  rim.color.setHex(0xff8ca2);
  rim.intensity = 0.62;
  scene.background = ensureGarageBackdrop();
  scene.fog = null;
  updateGarageBackdropAspect();
  garageYaw = 0.65;
  garageTargetYaw = 0.65;
  garageAutoSpin = true;
  garageZoomDist = 9.2;
  garagePop = 0.28;
  ui.openGarage(save, true);
  applyGaragePreview({
    tab: 'trucks',
    vehicleId: save.selectedVehicle,
    paintId: save.selectedPaint,
    partId: null,
  });
}

const TUTORIAL_DURATION = 18.5;
const TUTORIAL_CHAPTER_STARTS = [0, 4.6, 9.4, 14.0];
let tutorialTime = 0;
let tutorialReturnOrder = save.currentOrder;
const tutorialDemoInput: InputState = { left: false, right: false, drift: false, nitro: false, brake: false };

function startTutorialShowcase(startChapter = 0): void {
  clearInput();
  audio.silenceVehicle();
  audio.setFocus('play');
  portalSdk.gameplayStop();
  if (mode !== 'tutorial') tutorialReturnOrder = save.currentOrder;
  mode = 'tutorial';
  garageStage.visible = false;
  track.group.visible = true;
  traffic.group.visible = true;
  vfx.group.visible = true;
  scene.background = streetBgColor;
  scene.fog = streetFog;

  // Load the sweeping closed-loop Tokyo circuit with our hero Stanced Widebody Kei-Truck in full drift trim
  // without overwriting save.currentOrder!
  loadOrderWorld(ENDLESS_ORDER.id, false);
  const demoVeh = VEHICLES[0];
  const demoPaint = PAINT_LIVERIES[0];
  const demoUpgrades = { engine: 4, tires: 3, straps: 2, armor: 2 };
  vehicleRig.rebuild(demoVeh, demoPaint, CARGOS.ramen, demoUpgrades, lowDetail, false);
  physics.reset(track, demoVeh, CARGOS.ramen, demoUpgrades);
  physics.speed = 26;
  physics.nitro = 85;
  tutorialTime = TUTORIAL_CHAPTER_STARTS[Math.max(0, Math.min(3, startChapter))] ?? 0;
  snapCameraToVehicle();
  ui.showTutorialShowcase();
}

function exitTutorialShowcase(startPlaying = false): void {
  if (mode !== 'tutorial') return;
  save.sawIntroShowcase = true;
  save.currentOrder = tutorialReturnOrder;
  persistSave(save);
  ui.hideTutorialShowcase();
  audio.silenceVehicle();
  if (startPlaying) {
    startOrder(save.currentOrder);
    return;
  }
  audio.setFocus('menu');
  mode = 'title';
  loadOrderWorld(save.currentOrder);
  vehicleRig.rebuild(getVehicleDef(), getPaintDef(), getCargoDef(), save.upgrades, lowDetail, save.selectedPaint !== 'sunset');
  snapCameraToVehicle();
  ui.showTitle(save, 'main');
}

function computeTutorialAutopilot(t: number): { chapter: number; input: InputState } {
  const chapter = t < 4.6 ? 0 : t < 9.4 ? 1 : t < 14.0 ? 2 : 3;
  const ahead = track.sampleAtS(physics.trackS + 26);
  const farAhead = track.sampleAtS(physics.trackS + 44);
  // Subtle stylish lane weaving in Ch.1, apex-hugging drift line in Ch.2-4!
  const desiredLat = chapter === 0 ? Math.sin(t * 2.1) * 3.4 : Math.sign(farAhead.curvature || 1) * 1.4;
  const tx = ahead.pos.x + ahead.right.x * desiredLat;
  const tz = ahead.pos.z + ahead.right.z * desiredLat;
  const desiredYaw = Math.atan2(tx - physics.x, tz - physics.z);
  let yawErr = desiredYaw - physics.travelYaw;
  while (yawErr > Math.PI) yawErr -= Math.PI * 2;
  while (yawErr < -Math.PI) yawErr += Math.PI * 2;

  const wantDrift =
    (chapter === 1 && t < 8.55) ||
    (chapter === 3 && t < 17.6) ||
    Math.abs(farAhead.curvature) > 0.011;
  const wantNitro = chapter === 2 && t >= 9.9 && t <= 13.4;

  // During Chapter 2 drift showcase, guarantee a clean expressive sideways drift even on mild bends!
  let left = yawErr > 0.06;
  let right = yawErr < -0.06;
  if (wantDrift && !physics.isDrifting && !left && !right) {
    if (farAhead.curvature >= 0) right = true;
    else left = true;
  }

  tutorialDemoInput.left = left;
  tutorialDemoInput.right = right;
  tutorialDemoInput.drift = wantDrift;
  tutorialDemoInput.nitro = wantNitro;
  tutorialDemoInput.brake = false;
  return { chapter, input: tutorialDemoInput };
}

function exitGarageShowroom(): void {
  if (mode === 'garage') {
    garageStage.visible = false;
    track.group.visible = true;
    traffic.group.visible = true;
    vfx.group.visible = true;
    scene.background = streetBgColor;
    scene.fog = streetFog;
  }
  mode = 'title';
  pausedBySdk = false;
  finishSummaryTimer = -1;
  spillSummaryTimer = -1;
  uiRef?.cancelSpinner(true);
  audio.silenceVehicle();
  audio.setFocus('menu');
  portalSdk.gameplayStop();
  loadOrderWorld(save.currentOrder);
  ui.showTitle(save);
}

const physics = new DriftPhysics();
physics.reset(track, getVehicleDef(), getCargoDef(), save.upgrades);

let usedReviveThisRun = false;
let doubledThisRun = false;
let lastSummary: RunSummary | null = null;
let finishSummaryTimer = -1;
let spillSummaryTimer = -1;
let lastOvertakePopupAt = -1e9;
let midgameRunsSinceAd = 0;

// Progressive / Gradual Non-Blocking In-Drive Instruction Cue State (0 = inactive, 1..4 = active steps)
let tutStep: 0 | 1 | 2 | 3 | 4 = 0;
let tutTimer = 0;
let tutDoneTimer = 0;
let tutSteerAccum = 0;
let tutDriftAccum = 0;

function startGradualTutorial(): void {
  if (clipMode || save.sawGradualTips) {
    tutStep = 0;
    ui.setTutorialCue(null);
    return;
  }
  tutStep = 1;
  tutTimer = 0;
  tutDoneTimer = 0;
  tutSteerAccum = 0;
  tutDriftAccum = 0;
}

function stepGradualTutorial(dt: number): void {
  if (tutStep === 0 || physics.finished || physics.cargoSpilled || physics.truckExploded) {
    ui.setTutorialCue(null);
    return;
  }

  tutTimer += dt;
  const durations: Record<1 | 2 | 3 | 4, number> = { 1: 4.4, 2: 7.2, 3: 5.5, 4: 5.5 };
  const maxDur = durations[tutStep];

  if (tutStep === 1 && (input.left || input.right)) tutSteerAccum += dt;
  if (tutStep === 2 && physics.isDrifting) tutDriftAccum += dt;

  let isDone = tutDoneTimer > 0;
  if (!isDone) {
    if (tutStep === 1 && tutSteerAccum >= 0.45 && tutTimer >= 1.4) isDone = true;
    else if (tutStep === 2 && tutDriftAccum >= 0.3) isDone = true;
    else if (tutStep === 4 && physics.isUsingNitro) isDone = true;
  }

  if (isDone) {
    tutDoneTimer += dt;
    if (tutDoneTimer >= 0.85) {
      advanceTutorialStep();
      return;
    }
  } else if (tutTimer >= maxDur) {
    advanceTutorialStep();
    return;
  }

  const touch = isTouchDevice();
  const driftKey = touch ? 'DRIFT' : 'SPACE';
  const nitroKey = touch ? 'NITRO' : 'SHIFT';
  const views: Record<1 | 2 | 3 | 4, Omit<TutorialCueView, 'progress' | 'done'>> = {
    1: {
      step: 1,
      total: 4,
      keys: touch ? [{ label: '◀' }, { label: '▶' }] : [{ label: 'A' }, { label: 'D' }],
      title: `Deliver all ${physics.cargoTotal} boxes`,
      desc: 'Steer to the finish. Crashes knock boxes off.',
    },
    2: {
      step: 2,
      total: 4,
      keys: [{ label: driftKey, tone: 'accent' }, { label: touch ? '◀ ▶' : 'A/D' }],
      title: 'Drift Big Curves',
      desc: `Tight turns need ${driftKey} + steer or ${touch ? 'BRAKE' : 'S / ↓ to brake'}. Release drift to boost.`,
    },
    3: {
      step: 3,
      total: 4,
      keys: [{ label: '◀', tone: 'cyan' }, { label: '▶', tone: 'cyan' }],
      title: 'Counter-Steer',
      desc: 'Steer the other way to widen the drift.',
    },
    4: {
      step: 4,
      total: 4,
      keys: [{ label: nitroKey, tone: 'cyan' }],
      title: 'Nitro',
      desc: `Hold ${nitroKey}.`,
    },
  };

  const v = views[tutStep];
  ui.setTutorialCue({
    ...v,
    progress: isDone ? 1 : Math.min(1, tutTimer / maxDur),
    done: isDone,
  });
}

function advanceTutorialStep(): void {
  tutTimer = 0;
  tutDoneTimer = 0;
  if (tutStep >= 4) {
    tutStep = 0;
    save.sawGradualTips = true;
    save.sawWelcomeGuide = true;
    save.sawControlsIntro = true;
    persistSave(save);
    ui.setTutorialCue(null);
  } else {
    tutStep = (tutStep + 1) as 1 | 2 | 3 | 4;
  }
}

const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const desiredCamPos = new THREE.Vector3();
const desiredCamLook = new THREE.Vector3();
const projVec = new THREE.Vector3();

function clearInput(): void {
  input.left = false;
  input.right = false;
  input.drift = false;
  input.nitro = false;
  input.brake = false;
}

function projectToScreen(wx: number, wy: number, wz: number): { x: number; y: number } {
  projVec.set(wx, wy, wz).project(camera);
  // If behind camera plane (z > 1), anchor cleanly in upper-center so feedback popups NEVER invert off-screen!
  if (projVec.z > 1) {
    return { x: window.innerWidth * 0.5, y: Math.max(96, window.innerHeight * 0.34) };
  }
  const rawX = (projVec.x * 0.5 + 0.5) * window.innerWidth;
  const rawY = (-projVec.y * 0.5 + 0.5) * window.innerHeight;
  return {
    x: THREE.MathUtils.clamp(rawX, 95, Math.max(95, window.innerWidth - 95)),
    y: THREE.MathUtils.clamp(rawY, 85, Math.max(85, window.innerHeight - 110)),
  };
}

function rebuildTruckRig(): void {
  vehicleRig.rebuild(getVehicleDef(), getPaintDef(), getCargoDef(), save.upgrades, lowDetail);
}

function applyDistrictAtmosphere(order: OrderDef): void {
  const th = courseTheme(order);
  streetBgColor.setHex(th.skyColor);
  streetFog.color.setHex(th.fogColor);
  // Tighten fog for closed-loop circuits so far-side road legs cull cleanly with minimal overdraw!
  streetFog.near = Math.min(th.fogNear, lowDetail ? 95 : 130);
  streetFog.far = Math.min(th.fogFar, lowDetail ? 250 : 320);
  sun.color.setHex(th.sunColor);
  sun.intensity = th.sunIntensity;
  hemi.color.setHex(th.hemiSky);
  hemi.groundColor.setHex(th.hemiGround);
  hemi.intensity = th.hemiIntensity;
  rim.color.setHex(th.rimColor);
  rim.intensity = th.rimIntensity;
  vfx.setWeather(th.weather);
  if (mode !== 'garage') {
    scene.background = streetBgColor;
    scene.fog = streetFog;
  }
}

function loadOrderWorld(orderId: number, persistOrder = true) {
  const next = resolveOrder(orderId);
  const orderChanged = next.id !== activeOrder.id;
  activeOrder = next;
  preloadLaps(next);
  if (persistOrder && !next.isEndless) {
    save.currentOrder = next.id;
    persistSave(save);
  }

  const song = audio.setOrderKey(activeOrder.id);
  applyDistrictAtmosphere(activeOrder);

  if (orderChanged) {
    scene.remove(track.group);
    track.dispose();
    track = new TrackWorld(activeOrder, textures, lowDetail);
    scene.add(track.group);
  } else {
    track.resetCollectibles();
  }

  scene.remove(traffic.group);
  traffic.dispose();
  traffic = new TrafficSystem(
    track,
    activeOrder,
    activeOrder.trafficCount,
    activeOrder.pedestrianCount,
    activeOrder.id,
    lowDetail,
    !trafficModelsUnlocked,
  );
  scene.add(traffic.group);
  traffic.update(0.016, 0, 0, false);

  rebuildTruckRig();
  vfx.reset();
  physics.reset(track, getVehicleDef(), getCargoDef(), save.upgrades);
  ui.setMinimapTrack(activeOrder, track.samples);
  usedReviveThisRun = false;
  doubledThisRun = false;
  finishSummaryTimer = -1;
  spillSummaryTimer = -1;
  snapCameraToVehicle();
  return song;
}

function snapCameraToVehicle(): void {
  const sinH = Math.sin(physics.heading);
  const cosH = Math.cos(physics.heading);
  const back = clipMode ? 9.2 : 11.4;
  const up = clipMode ? 4.6 : 5.5;
  camPos.set(physics.x - sinH * back, physics.y + up, physics.z - cosH * back);
  camLook.set(physics.x + sinH * 10, physics.y + 1.9, physics.z + cosH * 10);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
}

/**
 * For filming preview videos (?clip=1&auto=1, no UI): the test drive's autopilot. It aims at the
 * road ahead, drifts when a bend needs more turn than grip gives, and uses nitro on the straights.
 */
const clipAutopilot = clipMode && params.get('auto') === '1';
function driveClipAutopilot(): void {
  const lookM = 10 + physics.speed * 0.6;
  const target = track.sampleAtS(physics.trackS + lookM).pos;
  let ang = Math.atan2(target.x - physics.x, target.z - physics.z) - physics.travelYaw;
  while (ang > Math.PI) ang -= Math.PI * 2;
  while (ang < -Math.PI) ang += Math.PI * 2;
  const req = (2 * physics.speed * Math.sin(ang)) / lookM;
  if (Math.abs(req) > 0.52) input.drift = true;
  else if (Math.abs(req) < 0.34) input.drift = false;
  if (input.drift && physics.isDrifting) {
    const into = req * physics.driftDir;
    input.left = physics.driftDir > 0 ? into > 0.75 : into < 0.3;
    input.right = physics.driftDir < 0 ? into > 0.75 : into < 0.3;
  } else {
    input.left = req > 0.15;
    input.right = req < -0.15;
  }
  input.nitro = !input.drift && Math.abs(req) < 0.2 && physics.nitro > 30;
}

function beginActiveDrive(): void {
  clearInput();
  if (!trafficModelsUnlocked) {
    trafficModelsUnlocked = true;
    traffic.enableModelLoading();
  }
  ui.setMinimapTrack(activeOrder, track.samples);
  ui.showGameplay(activeOrder);
  void ghosts.start(activeOrder,track,physics,save);
  mode = 'playing';
  audio.setFocus('play');
  portalSdk.gameplayStart();
  startGradualTutorial();
  // New players drive at once; the goal is one short line, not a card to click away.
  if (!clipMode && tutStep === 0 && save.runsCompleted < 2 && !activeOrder.isEndless) {
    ui.showGoal(`Deliver all ${getCargoDef().pieces} boxes to the finish!`);
  }
}

function startOrder(orderId: number): void {
  ui.cancelSpinner(true);
  pausedBySdk = false;
  const target = resolveOrder(orderId);
  const safeId = isOrderUnlocked(target, save.highestOrder) ? target.id : 1;
  audio.unlockAndStartMusic();
  audio.playClick();
  loadOrderWorld(safeId);
  beginActiveDrive();
}

function finalizeRun(won: boolean, reason: RunSummary['reason']): void {
  clearInput();
  mode = 'summary';
  portalSdk.gameplayStop();
  save.runsCompleted += 1;
  midgameRunsSinceAd += 1;

  const isEndless = Boolean(activeOrder.isEndless);
  const veh = getVehicleDef();
  const cargo = getCargoDef();
  const contractMult = getContractMultiplier(save);
  const strapTipMult = 1 + save.upgrades.straps * 0.1;
  const cargoIntactRatio = Math.max(0, physics.cargoRemaining / Math.max(1, physics.cargoTotal));

  const score = Math.round(
    physics.liveScore +
      (won && !isEndless ? 750 : 120) +
      physics.runDriftMeters * 2.0 +
      physics.runSmashes * 40 +
      physics.runNearMisses * 75 +
      (won && !isEndless ? Math.max(0, activeOrder.timeLimit - physics.runTime) * 16 : 0),
  );

  const medal: MedalRank = isEndless
    ? score >= 4500
      ? 'platinum'
      : score >= 2600
        ? 'gold'
        : score >= 1300
          ? 'silver'
          : 'bronze'
    : computeMedal({
        won,
        runTime: physics.runTime,
        parTime: activeOrder.parTime,
        cargoRemaining: physics.cargoRemaining,
        cargoTotal: physics.cargoTotal,
        score,
      });

  // Strict punishment for losing luggage: intact cargo directly scales base cash!
  const baseCash = isEndless
    ? Math.round(score * 0.035)
    : won
      ? Math.round(activeOrder.baseCash * cargo.rewardMult * (0.35 + 0.65 * cargoIntactRatio))
      : Math.round(activeOrder.baseCash * 0.15);

  const roadCoinsEarned = won ? physics.runCoins : Math.round(physics.runCoins * 0.45);
  const speedBonus = !isEndless && won ? Math.round(Math.max(0, activeOrder.timeLimit - physics.runTime) * 0.9) : 0;
  const tipBonus = won
    ? Math.round((speedBonus + physics.runDriftMeters * 0.05 + physics.runNearMisses * 5) * veh.tipBonus * strapTipMult * contractMult)
    : 0;

  // VIP Customer Tip Spinner bonus (scaled by Medal Rank — higher medal = bigger jackpot!)
  let spinnerBonus = 0;
  if (won) {
    const tierScale = medal === 'platinum' ? 2.0 : medal === 'gold' ? 1.5 : medal === 'silver' ? 1.25 : 1.0;
    const rolls = [25, 40, 65, 100];
    const picked = rolls[Math.floor(Math.random() * rolls.length)];
    spinnerBonus = Math.round(picked * tierScale);
  }

  let medalBonus = 0;
  let unlockedOrder: OrderDef | null = null;
  const priorMedal = save.orderMedals[activeOrder.id];
  let unlockedEndless = false;
  let unlockedCup2 = false;

  if (won && !isEndless) {
    const medalRes = upgradeOrderMedal(save, activeOrder.id, medal);
    medalBonus = medalRes.bonusCoins;
    const prevBest = save.orderBestTime[activeOrder.id];
    if (!prevBest || physics.runTime < prevBest) {
      save.orderBestTime[activeOrder.id] = physics.runTime;
      ghosts.saveBest(activeOrder,physics.runTime);
    }

    const prevHighest = save.highestOrder;
    const nextId = getNextDeliveryOrderId(activeOrder.id);
    if (nextId !== null && nextId > save.highestOrder) {
      save.highestOrder = nextId;
      unlockedOrder = ORDERS.find((o) => o.id === nextId) ?? null;
      if (prevHighest < ENDLESS_UNLOCK_ORDER && save.highestOrder >= ENDLESS_UNLOCK_ORDER) {
        unlockedEndless = true;
      }
      if (prevHighest < 7 && save.highestOrder >= 7) {
        unlockedCup2 = true;
      }
    }
    if (medalBonus > 0 || unlockedOrder !== null) {
      maybeHappyTime();
    }
  }

  const preSpinnerCash = Math.max(25, baseCash + roadCoinsEarned + tipBonus + medalBonus);
  const totalCash = preSpinnerCash + spinnerBonus;

  // Credit pre-spinner cash immediately; spinnerBonus credits as the reel lands!
  save.coins += preSpinnerCash;
  save.totalEarned += preSpinnerCash;

  const isNewBest = isEndless ? score > save.bestEndlessScore : score > save.bestScore;
  if (isEndless && score > save.bestEndlessScore) save.bestEndlessScore = score;
  if (!isEndless && score > save.bestScore) save.bestScore = score;

  const doneContracts = bumpContracts(save, {
    driftMeters: Math.round(physics.runDriftMeters),
    smashes: physics.runSmashes,
    goldBoosts: physics.runGoldBoosts,
    deliveries: won && !isEndless ? 1 : 0,
    coins: physics.runCoinsCollected,
  });
  if (doneContracts.length > 0) {
    audio.playContractDone();
    ui.showToast(`📋 Contract Done! +${doneContracts[0].rewardCoins} 🪙`);
  }

  persistSave(save);
  if (ONLINE_LEADERBOARD_ENABLED) {
    void leaderboard.submitScore('global', score, save.selectedVehicle);
    void leaderboard.submitScore('daily', score, save.selectedVehicle);
  }

  const adsAllowed = ADS_ENABLED && portalSdk.lastAdError !== 'adsDisabled';
  lastSummary = {
    won,
    isEndless,
    reason,
    order: activeOrder,
    medal,
    medalBonus,
    runTime: physics.runTime,
    cargoRemaining: physics.cargoRemaining,
    cargoTotal: physics.cargoTotal,
    baseCash,
    roadCoins: roadCoinsEarned,
    tipBonus,
    spinnerBonus,
    totalCash,
    score,
    driftMeters: physics.runDriftMeters,
    smashes: physics.runSmashes,
    nearMisses: physics.runNearMisses,
    canRevive: !won && (reason === 'spilled' || reason === 'exploded') && !usedReviveThisRun && adsAllowed,
    canDoubleAd: won && !doubledThisRun && adsAllowed,
    isNewBest,
    unlockedOrder,
    unlockedEndless,
    unlockedPlatinum: !isEndless && (medal === 'gold' || medal === 'platinum') &&
      priorMedal !== 'gold' && priorMedal !== 'platinum',
    unlockedCup2,
    completedContracts: doneContracts,
  };

  ui.showSummary(lastSummary, save);
}

const ui = new GameUI(
  document.getElementById('ui')!,
  {
    onCycleGhost: () => ghosts.cycle(),
    onPlay: (orderId) => startOrder(orderId),
    onSelectOrder: (orderId) => {
      audio.unlockAndStartMusic();
      audio.playClick();
      const song = loadOrderWorld(orderId);
      ui.showToast(`♪ ${song.title} · ${song.jpTitle}`);
    },
    onOpenGarage: () => {
      audio.unlockAndStartMusic();
      audio.playClick();
      enterGarageShowroom();
    },
    onCloseGarage: () => {
      audio.playClick();
      exitGarageShowroom();
    },
    onPreviewGarage: (preview) => {
      audio.playClick();
      applyGaragePreview(preview);
    },
    onOpenTutorial: () => {
      audio.unlockAndStartMusic();
      audio.playClick();
      startTutorialShowcase(0);
    },
    onCloseTutorial: () => {
      audio.playClick();
      exitTutorialShowcase(false);
    },
    onPlayFromTutorial: () => {
      audio.playClick();
      exitTutorialShowcase(true);
    },
    onSeekTutorial: (ch) => {
      audio.playClick();
      tutorialTime = TUTORIAL_CHAPTER_STARTS[Math.max(0, Math.min(3, ch))] ?? 0;
    },
    onReplayTutorial: () => {
      audio.playClick();
      startTutorialShowcase(0);
    },
    onReplayTips: () => {
      audio.playClick();
      save.sawGradualTips = false;
      persistSave(save);
      ui.showToast('Gradual tips enabled — hit DRIVE!');
    },
    onDismissCue: () => {
      tutStep = 0;
      save.sawGradualTips = true;
      save.sawWelcomeGuide = true;
      save.sawControlsIntro = true;
      persistSave(save);
      ui.setTutorialCue(null);
    },
    onRetry: () => {
      if (ADS_ENABLED && midgameRunsSinceAd >= 3 && save.runsCompleted >= 3) {
        midgameRunsSinceAd = 0;
        void portalSdk.showMidgameAd().finally(() => startOrder(activeOrder.id));
      } else {
        startOrder(activeOrder.id);
      }
    },
    onNextOrder: () => {
      const nextId = getNextDeliveryOrderId(activeOrder.id) ?? activeOrder.id;
      if (ADS_ENABLED && midgameRunsSinceAd >= 3 && save.runsCompleted >= 3) {
        midgameRunsSinceAd = 0;
        void portalSdk.showMidgameAd().finally(() => startOrder(nextId));
      } else {
        startOrder(nextId);
      }
    },
    onCashOutEndless: () => {
      audio.playFinish();
      finalizeRun(true, 'cashed_out');
    },
    onReviveAd: () => {
      if (adInFlight || usedReviveThisRun) return;
      adInFlight = true;
      void portalSdk
        .showRewardedAd()
        .then((ok) => {
          if (!ok) {
            ui.showToast('Ad unavailable right now');
            if (lastSummary) {
              lastSummary.canRevive = false;
              ui.showSummary(lastSummary, save);
            }
            return;
          }
          usedReviveThisRun = true;
          physics.reviveTruckAndCargo(track);
          traffic.clearNear(physics.x, physics.z, 28);
          mode = 'playing';
          pausedBySdk = false;
          audio.setFocus('play');
          portalSdk.gameplayStart();
          ui.showGameplay(activeOrder);
          ui.showToast('🛠️ REPAIRED & CARGO RESTORED!');
        })
        .finally(() => {
          adInFlight = false;
        });
    },
    onDoubleAd: () => {
      if (adInFlight || !lastSummary || doubledThisRun) return;
      adInFlight = true;
      void portalSdk
        .showRewardedAd()
        .then((ok) => {
          if (!ok || !lastSummary) {
            ui.showToast('Ad unavailable right now');
            if (lastSummary) {
              lastSummary.canDoubleAd = false;
              ui.showSummary(lastSummary, save);
            }
            return;
          }
          doubledThisRun = true;
          save.coins += lastSummary.totalCash;
          save.totalEarned += lastSummary.totalCash;
          persistSave(save);
          audio.playUpgrade();
          lastSummary.totalCash *= 2;
          lastSummary.spinnerBonus = 0; // Don't respin reel
          lastSummary.canDoubleAd = false;
          ui.showToast('💰 2× CASH CLAIMED!');
          ui.showSummary(lastSummary, save);
        })
        .finally(() => {
          adInFlight = false;
        });
    },
    onSpinnerTick: (p) => audio.playSpinnerTick(p),
    onSpinnerComplete: (bonus) => {
      if (bonus > 0) {
        save.coins += bonus;
        save.totalEarned += bonus;
        persistSave(save);
        audio.playUpgrade();
        ui.showToast(`🎰 VIP TIP BONUS: +$${bonus}!`);
      }
    },
    onBuyUpgrade: (id) => {
      const def = UPGRADES.find((u) => u.id === id);
      if (!def) return;
      const lvl = save.upgrades[id];
      const cost = getUpgradeCost(def, lvl);
      if (lvl >= def.maxLevel || save.coins < cost) return;
      save.coins -= cost;
      save.upgrades[id] = lvl + 1;
      persistSave(save);
      audio.unlockAndStartMusic();
      audio.playUpgrade();
      ui.showToast(`Mounted ${def.partLabel} Lv.${lvl + 1}`);
      applyGaragePreview({ tab: 'parts', vehicleId: save.selectedVehicle, paintId: save.selectedPaint, partId: id });
      ui.openGarage(save, false);
    },
    onSelectOrBuyVehicle: (vehicleId) => {
      const veh = VEHICLES.find((v) => v.id === vehicleId);
      if (!veh) return;
      audio.unlockAndStartMusic();
      if (!save.unlockedVehicles.includes(veh.id)) {
        if (save.coins < veh.cost) return;
        save.coins -= veh.cost;
        save.unlockedVehicles.push(veh.id);
        audio.playUpgrade();
        ui.showToast(`Unlocked ${veh.name}`);
      } else {
        audio.playClick();
      }
      save.selectedVehicle = veh.id;
      persistSave(save);
      applyGaragePreview({ tab: 'trucks', vehicleId: veh.id, paintId: save.selectedPaint, partId: null });
      ui.openGarage(save, false);
    },
    onSelectOrBuyPaint: (paintId) => {
      const p = PAINT_LIVERIES.find((x) => x.id === paintId);
      if (!p) return;
      audio.unlockAndStartMusic();
      if (!save.unlockedPaints.includes(p.id)) {
        if (save.coins < p.cost) {
          ui.showToast(`Need 🪙 ${p.cost} for ${p.name}`);
          return;
        }
        save.coins -= p.cost;
        save.unlockedPaints.push(p.id);
        audio.playUpgrade();
        ui.showToast(`Unlocked ${p.name}`);
      } else {
        audio.playClick();
      }
      save.selectedPaint = p.id;
      persistSave(save);
      applyGaragePreview({ tab: 'paint', vehicleId: save.selectedVehicle, paintId: p.id, partId: null });
      ui.openGarage(save, false);
    },
    onClaimDaily: () => {
      const res = claimDailyBonus({ dailyStreak: save.dailyStreak, lastDailyClaim: save.lastDailyClaim });
      if (!res.claimed) return;
      save.coins += res.amount;
      save.totalEarned += res.amount;
      save.dailyStreak = res.dailyStreak;
      save.lastDailyClaim = res.lastDailyClaim;
      persistSave(save);
      audio.unlockAndStartMusic();
      audio.playUpgrade();
      ui.showToast(`🎁 Day ${res.day} Bonus: +${res.amount} 🪙!`);
      ui.openDaily(save);
    },
    onToggleSfx: () => {
      save.sfxMuted = !save.sfxMuted;
      syncEffectiveMute();
      persistSave(save);
    },
    onToggleMusic: () => {
      save.musicMuted = !save.musicMuted;
      syncEffectiveMute();
      persistSave(save);
    },
    onPauseToggle: () => {
      if (mode === 'playing') {
        clearInput();
        mode = 'paused';
        audio.silenceVehicle();
        audio.setFocus('menu');
        portalSdk.gameplayStop();
        ui.openPause(Boolean(activeOrder.isEndless));
      } else if (mode === 'paused') {
        clearInput();
        mode = 'playing';
        audio.setFocus('play');
        portalSdk.gameplayStart();
        ui.hideModal();
      }
    },
    onGoTitle: () => {
      clearInput();
      exitGarageShowroom();
    },
    onRefreshBoard: (board) => {
      void leaderboard.refresh(board).then(() => {
        if (mode === 'title') ui.openLeaderboard();
      });
    },
  },
  leaderboard,
  input,
  clipMode,
);
uiRef = ui;
ui.ranksEnabled = ONLINE_LEADERBOARD_ENABLED;

audio.init(save.sfxMuted, save.musicMuted);
audio.setOrderKey(activeOrder.id);
syncEffectiveMute();
ui.setLowFx(lowDetail);

// Keyboard Bindings (SHIFT = Nitro, SPACE = Drift, WASD/Arrows = Steer, R = Instant Retry)
const setKey = (code: string, down: boolean) => {
  if (code === 'ArrowLeft' || code === 'KeyA') input.left = down;
  if (code === 'ArrowRight' || code === 'KeyD') input.right = down;
  if (code === 'Space') input.drift = down;
  if (code === 'ShiftLeft' || code === 'ShiftRight') input.nitro = down;
  if (code === 'ArrowDown' || code === 'KeyS') input.brake = down;
};

window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  setKey(e.code, true);
  if (e.repeat) return;

  if (mode === 'tutorial') {
    if (e.code === 'Escape' || e.code === 'Enter') exitTutorialShowcase();
    return;
  }
  if (mode === 'garage') {
    if (e.code === 'Escape') exitGarageShowroom();
    return;
  }
  if (mode === 'title') {
    if (ui.isModalOpen()) {
      if (e.code === 'Escape') ui.hideModal();
      return;
    }
    if (e.code === 'Escape' && ui.isMapSelectOpen()) {
      ui.showTitle(save, 'main');
      return;
    }
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      startOrder(save.currentOrder);
    }
    return;
  }
  if ((mode === 'playing' || mode === 'summary') && e.code === 'KeyR') {
    startOrder(activeOrder.id);
    return;
  }
  if ((mode === 'playing' || mode === 'paused') && (e.code === 'Escape' || e.code === 'KeyP')) {
    if (mode === 'playing') {
      clearInput();
      mode = 'paused';
      audio.silenceVehicle();
      audio.setFocus('menu');
      portalSdk.gameplayStop();
      ui.openPause(Boolean(activeOrder.isEndless));
    } else {
      clearInput();
      mode = 'playing';
      audio.setFocus('play');
      portalSdk.gameplayStart();
      ui.hideModal();
    }
  }
});

// Browsers only allow sound after the player touches something: start the song on the first click, tap or key.
window.addEventListener('pointerdown', () => audio.unlockAndStartMusic(), { once: true });
window.addEventListener('keydown', () => audio.unlockAndStartMusic(), { once: true });
// iOS only lets audio resume from touchend/click, and can suspend it again after a call or app switch.
for (const type of ['touchend', 'click'] as const) {
  window.addEventListener(type, () => audio.resumeIfNeeded(), { passive: true });
}
window.addEventListener('keyup', (e) => setKey(e.code, false));
window.addEventListener('blur', () => clearInput());
window.addEventListener('contextmenu', (e) => e.preventDefault());

const handleResize = () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  updateGarageBackdropAspect();
  ui.refreshTouchVisibility();
};
window.addEventListener('resize', handleResize);
window.visualViewport?.addEventListener('resize', handleResize);
window.addEventListener('orientationchange', () => {
  handleResize();
  window.setTimeout(handleResize, 160);
});

document.addEventListener('visibilitychange', () => {
  tabHidden = document.hidden;
  if (tabHidden) {
    clearInput();
    audio.silenceVehicle();
    syncEffectiveMute();
    if (mode === 'playing') {
      mode = 'paused';
      portalSdk.gameplayStop();
      ui.openPause(Boolean(activeOrder.isEndless));
    }
  } else {
    syncEffectiveMute();
  }
});

// Weak-Device Runtime 2-Second Rolling FPS Watchdog (< 45 FPS -> silently step down to lowDetail!)
let fpsWindowFrames = 0;
let fpsWindowSec = 0;
let currentAvgFps = 60;
let perfSwitched = lowDetail || forcedQuality === 'high';

function applyLowDetailMode(): void {
  if (lowDetail) return;
  lowDetail = true;
  perfSwitched = true;
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = false;
  sun.castShadow = false;
  camera.far = 300;
  camera.updateProjectionMatrix();
  applyDistrictAtmosphere(activeOrder);
  track.setLowDetail(true);
  ui.setLowFx(true);
  vfx.setLowDetail(true);
  vehicleRig.setLowDetail(true);
  traffic.setLowDetail(true);
}

// Physics Events
const physEvents = {
  onDriftHop: () => {
    audio.playDriftHop();
  },
  onDriftTierUp: (tier: 1 | 2 | 3) => {
    audio.playDriftTier(tier);
  },
  onTurboRelease: (tier: 1 | 2 | 3) => {
    audio.playTurboRelease(tier);
    juice.addShake(0.24 + tier * 0.14);
  },
  onNitroPickup: (np: { x: number; y: number; z: number }) => {
    audio.playNitroPickup();
    juice.addShake(0.28);
    vfx.emitNitroPickup(np.x, np.y, np.z);
  },
  onRampLaunch: () => {
    audio.playRampLaunch();
  },
  onLand: (impact: number) => {
    audio.playLand(impact);
    juice.addShake(Math.min(0.45, impact * 0.032));
  },
  onSmash: (prop: { x: number; z: number; kind: 'box' | 'cone' | 'fruit' }, combo: number, cash: number) => {
    audio.playSmash(combo, prop.kind);
    juice.addShake(0.08);
    vfx.emitSmashBurst(prop.x, 0.2, prop.z, prop.kind, physics.vx, physics.vz);
    if (combo === 3 || (combo > 3 && combo % 5 === 0)) {
      const p = projectToScreen(prop.x, 2.3, prop.z);
      ui.spawnPopup(`SMASH ×${combo} +$${cash}`, p.x, p.y, '#ffbe55');
    }
  },
  onCoin: (x: number, y: number, z: number, streak: number) => {
    audio.playCoin(streak);
    vfx.emitCoinPop(x, y, z);
  },
  onWallScrape: (x: number, y: number, z: number, intensity: number) => {
    audio.playWallScrape(intensity);
    juice.addShake(intensity * 0.14);
    vfx.emitSmashBurst(x, y, z, 'cone', 0, 0);
  },
  onTrafficNearMiss: (x: number, y: number, z: number, bonus: number) => {
    // Stereo pan relative to player's travel direction: -1 = left window, +1 = right window!
    const rx = -Math.cos(physics.travelYaw);
    const rz = Math.sin(physics.travelYaw);
    const sideDot = (x - physics.x) * rx + (z - physics.z) * rz;
    const pan = THREE.MathUtils.clamp(sideDot / 5.5, -0.85, 0.85);
    audio.playTrafficPassBy(pan, true);
    const now = performance.now();
    if (now - lastOvertakePopupAt > 4000) {
      lastOvertakePopupAt = now;
      const p = projectToScreen(x, y + 1.6, z);
      ui.spawnPopup(`OVERTAKE +$${bonus}`, p.x, p.y, '#b8ff3b');
    }
  },
  onTrafficHit: (x: number, y: number, z: number) => {
    audio.playTrafficCrash();
    juice.triggerHitStop(0.045);
    juice.addShake(0.68);
    vfx.emitSmashBurst(x, y, z, 'box', physics.vx * 0.4, physics.vz * 0.4);
    const p = projectToScreen(x, y + 2.0, z);
    ui.spawnPopup('CRASH', p.x, p.y, '#ff5e6c');
  },
  onLowHp: () => {
    const p = projectToScreen(physics.x, physics.y + 3.2, physics.z);
    ui.spawnPopup('ENGINE CRITICAL!', p.x, p.y, '#ff4d1a');
  },
  onPedestrianStartle: (_x: number, _y: number, _z: number) => {
    audio.playPedestrianStartle();
  },
  onClutchSave: () => {
    audio.playClutchSave();
    const p = projectToScreen(physics.x, physics.y + 3.8, physics.z);
    ui.spawnPopup('CLUTCH SAVE +$15', p.x, p.y, '#62f5a8');
  },
  onBoxDropped: (x: number, y: number, z: number, remaining: number, _total: number) => {
    audio.playBoxDrop(getCargoDef().kind);
    juice.addShake(0.38);
    // The piece that fell is the one just above the boxes still on the truck.
    vehicleRig.launchCargoPieces([remaining], physics.vx, physics.vz);
    vfx.emitDroppedBox(x, y, z, physics.vx, physics.vz);
    const p = projectToScreen(x, y + 1.2, z);
    ui.spawnPopup('BOX LOST', p.x, p.y, '#ff7a64');
  },
  onCargoSpill: (x: number, y: number, z: number) => {
    audio.playCargoSpill(getCargoDef().kind);
    juice.triggerHitStop(0.06);
    juice.addShake(0.82);
    vehicleRig.launchCargoPieces(shownCargoPieces(), physics.vx, physics.vz);
    vfx.emitCargoSpill(x, y, z, physics.vx, physics.vz);
    const p = projectToScreen(x, y + 1.8, z);
    ui.spawnPopup('CARGO LOST', p.x, p.y, '#ff5e6c');
    spillSummaryTimer = 1.15;
  },
  onTruckExplode: (x: number, y: number, z: number) => {
    vehicleRig.launchCargoPieces(shownCargoPieces(), physics.vx, physics.vz);
    audio.playExplosion();
    juice.triggerHitStop(0.08);
    juice.addShake(1.1);
    vfx.emitExplosion(x, y, z);
    const p = projectToScreen(x, y + 2.0, z);
    ui.spawnPopup('WRECKED', p.x, p.y, '#ff4d1a');
    spillSummaryTimer = 1.35;
  },
  onLapComplete: (lap: number) => {
    audio.playFinish();
    vfx.emitConfetti(physics.x, physics.y, physics.z);
    const p = projectToScreen(physics.x, physics.y + 3.6, physics.z);
    ui.spawnPopup(`LAP ${lap + 1} +$60`, p.x, p.y, '#62f5a8');
  },
  onFinish: () => {
    audio.playFinish();
    juice.addShake(0.35);
    vfx.emitConfetti(physics.x, physics.y, physics.z);
    const p = projectToScreen(physics.x, physics.y + 3.6, physics.z);
    ui.spawnPopup('DELIVERED!', p.x, p.y, '#62f5a8');
    finishSummaryTimer = 1.15;
  },
};

void portalSdk
  .init({
    onPause: () => {
      adMuted = true;
      syncEffectiveMute();
      if (mode === 'playing') {
        pausedBySdk = true;
        mode = 'paused';
        portalSdk.gameplayStop();
      }
    },
    onResume: () => {
      adMuted = false;
      syncEffectiveMute();
      if (mode === 'paused' && pausedBySdk) {
        pausedBySdk = false;
        mode = 'playing';
        portalSdk.gameplayStart();
      }
    },
    onMute: (m) => {
      adMuted = m;
      syncEffectiveMute();
    },
  })
  .then(() => {
    portalSdk.loadingStart();
    if (useCrazyGamesData()) {
      const cloudSave = loadGameSave();
      Object.assign(save, cloudSave);
      syncEffectiveMute();
      ui.updateAudioButtons(save.sfxMuted, save.musicMuted);
      if (mode === 'title') {
        loadOrderWorld(save.currentOrder);
        ui.showTitle(save);
      }
    }
    if (portalSdk.portal === 'crazygames') {
      try {
        type CgSettings = { muteAudio?: boolean };
        const cgGame = (
          window as unknown as {
            CrazyGames?: {
              SDK?: {
                game?: {
                  settings?: CgSettings;
                  addSettingsChangeListener?: (fn: (s: CgSettings) => void) => void;
                };
              };
            };
          }
        ).CrazyGames?.SDK?.game;
        const applyPortalMute = (on: boolean) => {
          portalSettingsMuted = on;
          syncEffectiveMute();
        };
        applyPortalMute(Boolean(cgGame?.settings?.muteAudio));
        cgGame?.addSettingsChangeListener?.((s) => applyPortalMute(Boolean(s?.muteAudio)));
      } catch {
        /* SDK settings unavailable on this host */
      }
    }
    ui.refreshTouchVisibility();
    portalSdk.loadingFinished();
    if (ONLINE_LEADERBOARD_ENABLED) void leaderboard.syncPortalIdentity();
  });

traffic.update(0.016, physics.x, physics.z, true);
applyDistrictAtmosphere(activeOrder);
ui.setMinimapTrack(activeOrder, track.samples);
snapCameraToVehicle();
if (clipMode) {
  startOrder(save.currentOrder);
} else {
  // No auto-playing intro video: the mission brief explains the goal when the first run starts.
  // The video showcase is still available from the TUTORIAL button.
  ui.showTitle(save);
}

// Expose read-only perf diagnostics handle in dev only (never ships in production zip)
if (import.meta.env.DEV) {
(window as unknown as Record<string, unknown>).__DRIFT_PERF__ = {
  getStats: () => ({
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    lowDetail,
    fps: Math.round(currentAvgFps),
    orderId: activeOrder.id,
    orderName: activeOrder.name,
    lapLengthM: Math.round(track.totalLength),
    mode,
    song: audio.getCurrentSong(),
  }),
  selectOrder: (id: number) => {
    loadOrderWorld(id);
    if (mode === 'title') ui.showTitle(save);
  },
  startOrder: (id: number) => startOrder(id),
  /** Dev test-driving: live physics, track and the input the game reads each frame. */
  getPhysics: () => physics,
  getTrack: () => track,
  getTraffic: () => traffic,
  input,
  /** Filming: put the truck on the racing line at speed, `leadSec` short of a point on the lap (cargo untouched). */
  placeAt: (frac: number, leadSec: number, speed = 27) => {
    const s = Math.max(12, frac * track.totalLength - speed * leadSec);
    const at = track.sampleAtS(s);
    const yaw = Math.atan2(at.tangent.x, at.tangent.z);
    physics.x = at.pos.x;
    physics.z = at.pos.z;
    physics.y = 0;
    physics.travelYaw = yaw;
    physics.heading = yaw;
    physics.speed = speed;
    physics.vx = Math.sin(yaw) * speed;
    physics.vz = Math.cos(yaw) * speed;
    physics.trackS = s;
    physics.lateral = 0;
    for (let i = 0; i < 30; i++) traffic.update(1 / 60, physics.x, physics.z, true);
    snapCameraToVehicle();
    return { trackS: s, total: track.totalLength };
  },
  /** Filming: where on the lap (0–1) the tightest bend between two points is. */
  sharpestBend: (from: number, to: number) => {
    let best = from;
    let bestK = 0;
    for (let f = from; f <= to; f += 0.002) {
      const k = Math.abs(track.sampleAtS(f * track.totalLength).curvature);
      if (k > bestK) {
        bestK = k;
        best = f;
      }
    }
    return best;
  },
  testAudio: () => {
    audio.unlockAndStartMusic();
    const songs = [];
    for (let id = 1; id <= 12; id++) {
      songs.push(audio.setOrderKey(id));
    }
    audio.setOrderKey(activeOrder.id);
    audio.playSmash(1, 'cone');
    audio.playSmash(2, 'fruit');
    audio.playSmash(3, 'box');
    audio.playPedestrianStartle();
    audio.playHorn(0.3);
    audio.playBoxDrop('ducks');
    audio.playBoxDrop('piano');
    audio.playBoxDrop('cake');
    audio.playBoxDrop('ramen');
    audio.playCargoSpill('ducks');
    audio.playDriftHop();
    audio.playRampLaunch();
    audio.playLand(14);
    audio.playCoin(3);
    audio.playDriftTier(3);
    audio.playWallScrape(0.9);
    audio.playTrafficCrash();
    audio.playClutchSave();
    audio.playFinish();
    return { songsCount: songs.length, songs };
  },
  previewSummary: (kind: 'exploded' | 'win') => {
    const isExploded = kind === 'exploded';
    ui.showSummary(
      {
        won: true,
        isEndless: isExploded,
        reason: isExploded ? 'exploded' : 'delivered',
        order: activeOrder,
        medal: isExploded ? 'platinum' : 'gold',
        medalBonus: isExploded ? 0 : 300,
        runTime: 46.8,
        cargoRemaining: 5,
        cargoTotal: 5,
        baseCash: 1650,
        roadCoins: 644,
        tipBonus: 550,
        spinnerBonus: 450,
        totalCash: 3294,
        score: 10173,
        driftMeters: 422,
        smashes: 6,
        nearMisses: 4,
        canRevive: false,
        canDoubleAd: true,
        isNewBest: true,
        unlockedOrder: isExploded ? null : ORDERS[1],
        unlockedEndless: false,
        unlockedCup2: false,
        completedContracts: [],
      },
      { ...save, coins: 3064 },
    );
  },
};
}

let elapsed = 0;
let lastTime = performance.now();
let driftTrailAccum = 0;
let damageFxAccum = 0;
let firstFrameRendered = false;

function animate(now: number): void {
  requestAnimationFrame(animate);
  const rawDt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  // Rolling 2-second FPS watchdog (steps down silently if avg FPS < 45 while playing)
  fpsWindowFrames += 1;
  fpsWindowSec += rawDt;
  if (fpsWindowSec >= 2.0) {
    currentAvgFps = fpsWindowFrames / fpsWindowSec;
    if (!perfSwitched && mode === 'playing' && currentAvgFps < 45) {
      applyLowDetailMode();
    }
    fpsWindowFrames = 0;
    fpsWindowSec = 0;
  }

  const dt = juice.step(rawDt);
  elapsed += dt;
  ui.tickToast(rawDt);

  if (mode !== 'paused' && mode !== 'garage') {
    traffic.update(dt, physics.x, physics.z, true);
  }

  if (mode === 'playing') {
    if (clipAutopilot) driveClipAutopilot();
    // Frame-exact smooth sub-stepping (ZERO 0-step/2-step stutter or car vibration on 60/120/144Hz monitors!)
    const subSteps = dt > 0.024 ? 2 : 1;
    const stepDt = dt / subSteps;
    for (let s = 0; s < subSteps; s++) {
      if (stepDt <= 0) break;
      physics.step(
        stepDt,
        input,
        track,
        traffic,
        getVehicleDef(),
        getCargoDef(),
        save.upgrades,
        activeOrder,
        physEvents,
      );
      ghosts.record(physics,track.totalLength);

      if (!activeOrder.isEndless && !physics.finished && !physics.cargoSpilled && !physics.truckExploded && physics.runTime >= activeOrder.timeLimit) {
        audio.playCargoSpill(getCargoDef().kind);
        finalizeRun(false, 'timeout');
        break;
      }
    }

    if ((physics.isDrifting || Math.abs(physics.slipAngle) > 0.2 || physics.finished) && !physics.airborn && physics.speed > 10) {
      driftTrailAccum += dt;
      if (driftTrailAccum >= 0.028) {
        driftTrailAccum = 0;
        vfx.emitDriftTrail(physics.x, physics.y, physics.z, physics.heading, physics.travelYaw, physics.driftTier);
      }
    }

    // Emit dark hood smoke (<50% HP) or crackling engine flames (<25% HP / exploded)!
    const hpRatio = physics.hp / Math.max(1, physics.maxHp);
    if (hpRatio < 0.52 || physics.truckExploded) {
      damageFxAccum += dt;
      const rate = hpRatio < 0.28 || physics.truckExploded ? 0.045 : 0.09;
      if (damageFxAccum >= rate) {
        damageFxAccum = 0;
        vfx.emitHoodDamage(physics.x, physics.y, physics.z, physics.heading, hpRatio < 0.28 || physics.truckExploded);
      }
    }

    if (finishSummaryTimer > 0) {
      finishSummaryTimer -= rawDt;
      if (finishSummaryTimer <= 0) finalizeRun(true, 'delivered');
    }
    if (spillSummaryTimer > 0) {
      spillSummaryTimer -= rawDt;
      if (spillSummaryTimer <= 0) {
        if (activeOrder.isEndless) {
          finalizeRun(true, physics.truckExploded ? 'exploded' : 'spilled');
        } else {
          finalizeRun(false, physics.truckExploded ? 'exploded' : 'spilled');
        }
      }
    }

    const curZone = getZoneAt(activeOrder, physics.progress);
    const curBaseTop = getVehicleDef().topSpeed * (1 + save.upgrades.engine * 0.03);
    audio.updateDriving({
      speed: physics.speed,
      baseTopSpeed: curBaseTop,
      isDrifting: physics.isDrifting || Math.abs(physics.slipAngle) > 0.22,
      slipMagnitude: Math.abs(physics.slipAngle),
      driftTier: physics.driftTier,
      boostTimer: physics.boostTimer,
      isUsingNitro: physics.isUsingNitro,
      isBraking: input.brake,
      airborn: physics.airborn,
      zone: curZone,
      active: !physics.finished && !physics.cargoSpilled && !physics.truckExploded,
      inStreetMenu: false,
      dt: rawDt,
    });

    stepGradualTutorial(rawDt);

    // Look ahead 55m–90m on the spline to warn players BEFORE big Tokyo drift curves!
    const ahead1 = track.sampleAtS(physics.trackS + 55);
    const ahead2 = track.sampleAtS(physics.trackS + 85);
    const peakCurv = Math.abs(ahead1.curvature) >= Math.abs(ahead2.curvature) ? ahead1.curvature : ahead2.curvature;
    // In track.ts, positive curvature (crossY = prev.x*next.z - prev.z*next.x > 0) turns RIGHT (CW in XZ, -yaw)
    const upcomingTurn: -1 | 0 | 1 = Math.abs(peakCurv) > 0.009 && !physics.finished ? (peakCurv > 0 ? -1 : 1) : 0;

    const hudScore = Math.round(physics.liveScore + physics.progress * 700);
    ui.updateGhostHud(ghosts, ghosts.update(physics,track));
    ui.updateHud({
      coins: save.coins + physics.runCoins,
      progress: physics.progress,
      isEndless: Boolean(activeOrder.isEndless),
      laps: physics.lapsCompleted,
      stability: physics.stability,
      cargoIcon: getCargoDef().icon,
      cargoRemaining: physics.cargoRemaining,
      cargoTotal: physics.cargoTotal,
      nitro: physics.nitro,
      hpRatio,
      overtakeMeter: physics.overtakeMeter,
      stuntMeter: physics.stuntMeter,
      speedMeter: physics.speedMeter,
      styleMultiplier: physics.styleMultiplier,
      timeLeft: activeOrder.timeLimit - physics.runTime,
      runTime: physics.runTime,
      speedKmh: physics.speed * 2.6,
      driftTier: physics.driftTier,
      smashCombo: physics.smashCombo,
      boostTimer: physics.boostTimer,
      isUsingNitro: physics.isUsingNitro,
      upcomingTurn,
      rival: leaderboard.getNextRival('global', hudScore),
      playerX: physics.x,
      playerZ: physics.z,
      playerYaw: physics.travelYaw,
    });

    // Screen box around the truck and its stack: pop-ups are kept out of it.
    const truckBase = projectToScreen(physics.x, physics.y, physics.z);
    const stackTopY = physics.y + getVehicleDef().cargoAnchorY + physics.cargoRemaining * 0.42 + 0.6;
    const truckTop = projectToScreen(physics.x, stackTopY, physics.z);
    const truckH = Math.max(60, truckBase.y - truckTop.y);
    const truckHalfW = Math.max(70, truckH * 0.36);
    ui.setPlayerScreenRect({ left: truckBase.x - truckHalfW, right: truckBase.x + truckHalfW, top: truckTop.y - 24, bottom: truckBase.y + 30 });

    const portraitFactor = clipMode ? 0 : THREE.MathUtils.clamp((1 - camera.aspect) / 0.55, 0, 1);
    const targetFov =
      (clipMode ? 62 : 56) +
      portraitFactor * 16 +
      (physics.isUsingNitro ? 12 : physics.boostTimer > 0 ? 9 : physics.isDrifting ? 3.5 : 0);
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, rawDt * 6));
    camera.updateProjectionMatrix();

    // Zero-allocation silky chase camera tracking travelYaw + subtle look-ahead apex anticipation!
    const camYaw = physics.travelYaw;
    const sinC = Math.sin(camYaw);
    const cosC = Math.cos(camYaw);
    const roofLift = Math.max(0, getVehicleDef().cargoAnchorY - 1.0) * 0.72;
    // Rise before the ramp so even a tall stack leaves the broken deck and landing visible.
    const jump = track.bridgeJump;
    const jumpView = jump
      ? THREE.MathUtils.smoothstep(physics.trackS, jump.lip - 60, jump.lip - 12) *
        (1 - THREE.MathUtils.smoothstep(physics.trackS, jump.lip + 4, jump.landing + 28))
      : 0;
    const back = (clipMode ? 9.2 : 11.8) + portraitFactor * 2.4 + roofLift * 1.4 + jumpView * 4;
    const up = (clipMode ? 4.8 : 6.0) + portraitFactor * 1.4 + roofLift + jumpView * 5;
    const lookDistance = 14 - jumpView * 6;
    const lookLeadX = (ahead1.pos.x - physics.x) * 0.08;
    const lookLeadZ = (ahead1.pos.z - physics.z) * 0.08;
    desiredCamPos.set(physics.x - sinC * back, physics.y + up, physics.z - cosC * back);
    desiredCamLook.set(physics.x + sinC * lookDistance + lookLeadX, physics.y + 1.8 + roofLift * 0.45, physics.z + cosC * lookDistance + lookLeadZ);

    camPos.lerp(desiredCamPos, Math.min(1, rawDt * 10));
    camLook.lerp(desiredCamLook, Math.min(1, rawDt * 14));

    const shake = juice.getShakeOffset(0.45);
    camera.position.set(camPos.x + shake.x, camPos.y + shake.y, camPos.z);
    camera.lookAt(camLook);
  } else if (mode === 'tutorial') {
    // Live 3D Pro-Drift Autopilot Cinema Tutorial Showcase!
    tutorialTime += rawDt;
    if (tutorialTime >= TUTORIAL_DURATION) {
      exitTutorialShowcase();
    } else {
      const { chapter, input: demoIn } = computeTutorialAutopilot(tutorialTime);
      const demoVeh = VEHICLES[0];
      const demoUpgrades = { engine: 4, tires: 3, straps: 2, armor: 2 };
      const subSteps = dt > 0.024 ? 2 : 1;
      const stepDt = dt / subSteps;
      const silentDemoEvents = {
        onSmash: (prop: { x: number; z: number; kind: 'box' | 'cone' | 'fruit' }) => {
          vfx.emitSmashBurst(prop.x, 0.2, prop.z, prop.kind, physics.vx, physics.vz);
        },
        onCoin: (x: number, y: number, z: number) => {
          vfx.emitCoinPop(x, y, z);
        },
        onDriftTierUp: () => {
          vfx.emitDriftTrail(physics.x, physics.y, physics.z, physics.heading, physics.travelYaw, 3);
        },
        onTurboRelease: (tier: 1 | 2 | 3) => {
          vfx.emitDriftTrail(physics.x, physics.y, physics.z, physics.heading, physics.travelYaw, tier);
        },
      };
      for (let s = 0; s < subSteps; s++) {
        if (stepDt <= 0) break;
        physics.step(stepDt, demoIn, track, traffic, demoVeh, CARGOS.ramen, demoUpgrades, ENDLESS_ORDER, silentDemoEvents);
        // Keep demo invincible, topped up on Nitro & cargo steady so the showcase performance is always flawless!
        physics.hp = physics.maxHp;
        physics.nitro = Math.max(55, physics.nitro);
        physics.cargoSpilled = false;
        physics.truckExploded = false;
      }

      if ((physics.isDrifting || Math.abs(physics.slipAngle) > 0.16) && !physics.airborn && physics.speed > 10) {
        driftTrailAccum += dt;
        if (driftTrailAccum >= 0.026) {
          driftTrailAccum = 0;
          vfx.emitDriftTrail(physics.x, physics.y, physics.z, physics.heading, physics.travelYaw, physics.driftTier);
        }
      }

      ui.updateTutorialShowcase(chapter, tutorialTime / TUTORIAL_DURATION, demoIn);

      // Dynamic Cinematic Showcase Camera (low dramatic rear-3/4 chase in Ch.1-3, sweeping hero orbit in Ch.4!)
      const camYaw = physics.travelYaw;
      if (chapter < 3) {
        const angleBias = physics.isDrifting ? -physics.driftDir * 0.26 : Math.sin(tutorialTime * 0.7) * 0.16;
        const cYaw = camYaw + angleBias;
        const back = chapter === 2 ? 10.2 : 9.0;
        const up = chapter === 2 ? 4.2 : 3.7;
        desiredCamPos.set(physics.x - Math.sin(cYaw) * back, physics.y + up, physics.z - Math.cos(cYaw) * back);
        desiredCamLook.set(physics.x + Math.sin(camYaw) * 10, physics.y + 1.55, physics.z + Math.cos(camYaw) * 10);
      } else {
        const orbit = camYaw + Math.PI + (tutorialTime - 14.0) * 0.65;
        desiredCamPos.set(physics.x + Math.sin(orbit) * 7.8, physics.y + 2.8, physics.z + Math.cos(orbit) * 7.8);
        desiredCamLook.set(physics.x, physics.y + 1.4, physics.z);
      }
      const portraitFactor = clipMode ? 0 : THREE.MathUtils.clamp((1 - camera.aspect) / 0.55, 0, 1);
      const targetFov = (demoIn.nitro ? 66 : physics.isDrifting ? 60 : 56) + portraitFactor * 14;
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, rawDt * 6));
      camera.updateProjectionMatrix();
      camPos.lerp(desiredCamPos, Math.min(1, rawDt * 7));
      camLook.lerp(desiredCamLook, Math.min(1, rawDt * 10));
      camera.position.copy(camPos);
      camera.lookAt(camLook);
    }
  } else if (mode === 'garage') {
    // Real 3D Tokyo Showroom Garage Bay! Perspective-matched to Nano Banana workshop floor!
    audio.updateDriving({
      speed: 0,
      baseTopSpeed: 30,
      isDrifting: false,
      slipMagnitude: 0,
      driftTier: 0,
      boostTimer: 0,
      isUsingNitro: false,
      isBraking: false,
      airborn: false,
      zone: 'alley',
      active: false,
      inStreetMenu: false,
      menuMusic: true,
      dt: rawDt,
    });
    if (garageAutoSpin && !garageDragging) {
      garageTargetYaw += rawDt * 0.34;
    }
    garageYaw = THREE.MathUtils.lerp(garageYaw, garageTargetYaw, Math.min(1, rawDt * 8.5));
    garagePop = Math.max(0, garagePop - rawDt * 2.6);
    turntableGroup.rotation.y = garageYaw;

    const isPortrait = window.innerWidth <= 860 && window.innerHeight > window.innerWidth;
    const isCompactLandscape = !isPortrait && (window.innerWidth <= 920 || window.innerHeight <= 500);
    // Frame the vehicle in the open viewport region (left of right-side drawer in landscape, above bottom drawer in portrait)
    const xOffset = isPortrait ? 0 : isCompactLandscape ? 1.25 : 1.55;
    const targetFov = isPortrait ? 48 : isCompactLandscape ? 44 : 40;
    const camDist = isPortrait ? garageZoomDist + 2.5 : isCompactLandscape ? garageZoomDist + 0.9 : garageZoomDist + 0.35;
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, rawDt * 7));
    camera.updateProjectionMatrix();

    desiredCamPos.set(xOffset, isPortrait ? 2.2 : 2.38, camDist);
    desiredCamLook.set(xOffset, isPortrait ? -0.35 : 1.02, 0);
    camera.position.lerp(desiredCamPos, Math.min(1, rawDt * 8));
    camera.lookAt(desiredCamLook);
  } else if (mode === 'title' || mode === 'summary') {
    // Live Street Showcase Orbit right around the customized Kei-Truck!
    audio.updateDriving({
      speed: 0,
      baseTopSpeed: 30,
      isDrifting: false,
      slipMagnitude: 0,
      driftTier: 0,
      boostTimer: 0,
      isUsingNitro: false,
      isBraking: false,
      airborn: false,
      zone: 'alley',
      active: false,
      inStreetMenu: true,
      menuMusic: true,
      dt: rawDt,
    });
    const portraitFactor = clipMode ? 0 : THREE.MathUtils.clamp((1 - camera.aspect) / 0.55, 0, 1);
    camera.fov = THREE.MathUtils.lerp(camera.fov, (clipMode ? 62 : 56) + portraitFactor * 12, Math.min(1, rawDt * 6));
    camera.updateProjectionMatrix();
    const orbitAngle = physics.heading + Math.PI + Math.sin(elapsed * 0.46) * 0.72;
    const roofLift = Math.max(0, getVehicleDef().cargoAnchorY - 1.0) * 0.75;
    const dist = 8.8 + portraitFactor * 2.4 + roofLift * 2.2;
    camera.position.set(
      physics.x + Math.sin(orbitAngle) * dist,
      physics.y + 3.6 + roofLift * 1.1,
      physics.z + Math.cos(orbitAngle) * dist,
    );
    camera.lookAt(physics.x, physics.y + 1.7 + roofLift * 0.65, physics.z);
  }

  ghosts.group.visible = (mode === 'playing' || mode === 'paused') && !activeOrder.isEndless && !clipMode;
  const focusX = mode === 'garage' ? 0 : physics.x;
  const focusY = mode === 'garage' ? 0 : physics.y;
  const focusZ = mode === 'garage' ? 0 : physics.z;

  if (!lowDetail) {
    sun.position.set(focusX + (mode === 'garage' ? 6 : 28), focusY + (mode === 'garage' ? 18 : 48), focusZ + (mode === 'garage' ? -14 : -22));
    sun.target.position.set(focusX, focusY, focusZ);
    sun.target.updateMatrixWorld();
  }

  vehicleRig.updateVisuals({
    x: focusX,
    y: focusY,
    z: focusZ,
    heading: mode === 'garage' ? garageYaw : physics.heading,
    slipAngle: mode === 'garage' ? 0 : physics.slipAngle,
    bodyRoll: mode === 'garage' ? 0 : physics.bodyRoll,
    steer: mode === 'garage' ? 0.25 : physics.steerSmooth,
    speed: mode === 'playing' || mode === 'tutorial' ? physics.speed : 0,
    cargoLinks: physics.cargoLinks,
    stability: physics.stability,
    boostTimer: mode === 'garage' ? 0 : physics.boostTimer,
    isUsingNitro: mode === 'garage' ? false : physics.isUsingNitro,
    driftTier: mode === 'garage' ? 0 : physics.driftTier,
    isDrifting: mode === 'garage' ? false : physics.isDrifting,
    isBraking: mode === 'garage' ? false : input.brake,
    squash: mode === 'garage' ? garagePop : physics.squash,
    hopVisualY: mode === 'garage' ? 0 : physics.hopVisualY,
    cargoSpilled: mode === 'garage' ? false : physics.cargoSpilled,
    truckExploded: mode === 'garage' ? false : physics.truckExploded,
    hideCargo: mode === 'garage',
    dt,
    elapsed,
  });

  if (mode !== 'garage') {
    track.update(dt, elapsed, camera.position.x, camera.position.z);
    vfx.update(dt, elapsed, physics.x, physics.z);
  }

  renderer.render(scene, camera);

  // Unlock lazy traffic GLB loading right AFTER the first playable frame renders!
  if (!firstFrameRendered) {
    firstFrameRendered = true;
    // Download traffic cars while the player is still on the menu, so none pop in late.
    window.setTimeout(preloadTrafficModels, 1200);
    if (!trafficModelsUnlocked && (mode === 'playing' || mode === 'tutorial')) {
      trafficModelsUnlocked = true;
      window.setTimeout(() => traffic.enableModelLoading(), 250);
    }
  }
}

requestAnimationFrame(animate);
