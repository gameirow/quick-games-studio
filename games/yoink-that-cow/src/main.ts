import * as THREE from 'three';
import { portalSdk } from '../../../shared/portalSdk.ts';
import { Aim } from './aim.ts';
import { EYE, buildField } from './field.ts';
import { Gun } from './gun.ts';
import { Hud, portraits } from './hud.ts';
import { lookOf } from './look.ts';
import { placePicker } from './places.ts';
import { KEY, loadGame, store, useCrazyGamesData } from './rules/save.ts';
import { PickupsView } from './pickups3d.ts';
import { Puffs } from './puffs.ts';
import { Quality } from './quality.ts';
import { KINDS, alienRig, loadRig } from './rig.ts';
import { Game } from './round.ts';
import { heard, music, mute, setSfx, unlock } from './sound.ts';
import { QUALITY, VIEW } from './tuning.ts';
import { viewer } from './viewer.ts';
import { Workshop } from './workshop.ts';

/** CrazyGames' own "mute audio" setting, read at the start and whenever the player changes it. */
function portalMute(apply: (on: boolean) => void): void {
  if (portalSdk.portal !== 'crazygames') return;
  try {
    type Settings = { muteAudio?: boolean };
    const game = (window as unknown as { CrazyGames?: { SDK?: { game?: { settings?: Settings; addSettingsChangeListener?: (fn: (s: Settings) => void) => void } } } }).CrazyGames?.SDK?.game;
    apply(Boolean(game?.settings?.muteAudio)); game?.addSettingsChangeListener?.((s) => apply(Boolean(s?.muteAudio)));
  } catch { /* SDK switched off on this domain */ }
}

async function start(): Promise<void> {
  portalSdk.loadingStart(); let paused = false, adMuted = false, setMuted = false; const muting = () => mute(adMuted || setMuted);
  const portal = portalSdk.init({ onPause: () => { paused = true; }, onResume: () => { paused = false; last = performance.now(); }, onMute: (m) => { adMuted = m; muting(); } }).catch(() => 'standalone');
  const canvas = document.getElementById('c') as HTMLCanvasElement, renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(VIEW.fov, 1, 0.1, 700); camera.position.copy(EYE); camera.rotation.order = 'YXZ'; scene.add(camera);
  const [gunP, rigsP, picksP] = [Gun.load(scene, camera), Promise.all(KINDS.map(loadRig)), PickupsView.load(scene)];
  await portal; useCrazyGamesData([KEY]);
  const [land, gun, baseSrc, picks] = await Promise.all([buildField(scene, lookOf(loadGame().place)), gunP, rigsP, picksP]);
  const src = [...baseSrc, alienRig(baseSrc.find((q) => q.kind === 'cow')!)], hud = new Hud(portraits(renderer, src));
  portalMute((on) => { setMuted = on; muting(); });
  let sharp: number = QUALITY.sharp; function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio, sharp)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); } addEventListener('resize', resize); resize();
  const quality = new Quality([
    () => { const was = renderer.getPixelRatio(); sharp = 1; resize(); return renderer.getPixelRatio() < was; }, // sharpness: costs most on phones with dense screens
    () => { land.sun.castShadow = false; return true; },
    () => { land.thin(QUALITY.grass); land.low(); return true; },
  ]);
  const aim = new Aim(canvas, camera, unlock), game = new Game({ src, scene, camera, aim, gun, hud, puffs: new Puffs(scene), land, picks });
  const shop = new Workshop(game.save), places = placePicker(game, land, hud);
  let userPaused = false;
  const syncAudio = () => { setSfx(game.save.sound); hud.audioState(game.save.sound, game.save.music); };
  syncAudio();
  const setUserPause = (on: boolean) => {
    if (on === userPaused) return;
    if (on && (shop.isOpen || game.rules.state === 'over')) return;
    userPaused = on; hud.setPaused(on);
    if (on) { aim.cancel(); portalSdk.gameplayStop(); } else { last = performance.now(); if (game.rules.state !== 'over') portalSdk.gameplayStart(); }
  };
  hud.onPause = () => setUserPause(!userPaused);
  hud.onResume = () => setUserPause(false);
  hud.onRestart = () => { setUserPause(false); game.restart(); };
  hud.onToggleSfx = () => { unlock(); game.save.sound = !game.save.sound; store(game.save); syncAudio(); };
  hud.onToggleMus = () => { unlock(); game.save.music = !game.save.music; store(game.save); syncAudio(); };
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { if (shop.isOpen || game.rules.state === 'over') return; e.preventDefault(); setUserPause(!userPaused); }
    else if (e.code === 'Space' && userPaused) { e.preventDefault(); setUserPause(false); }
  });
  game.onShop = () => { setUserPause(false); shop.open(); }; game.onRestart = () => { setUserPause(false); shop.close(); }; shop.onPlay = () => game.again(); let time = 0, frames = 0, last = performance.now(), manual = false, was = game.rules.state;
  const draw = () => { renderer.shadowMap.needsUpdate = frames++ % 2 === 0; renderer.render(scene, camera); }; // shadows every second frame: nobody sees it, and it saves a millisecond
  const tick = (dt: number) => { time += dt; land.update(time); game.update(dt); };
  /** The portal hears when play starts and stops: the results card is a pause, Play again starts again. */
  const signal = () => { const s = game.rules.state; if (s === was) return; if (s === 'over') portalSdk.gameplayStop(); else if (was === 'over') portalSdk.gameplayStart(); was = s; };
  // a hidden tab draws no frames, and one frame never counts for more than 0.05 s: coming back costs the player nothing
  renderer.setAnimationLoop((now) => { const real = (now - last) / 1000; last = now; if (manual || paused || userPaused) { music(false, game.rules.clock); return; } quality.frame(real); tick(Math.min(0.05, real)); signal(); music(game.save.music && game.rules.state === 'run', game.rules.clock); if (shop.isOpen) { shop.update(Math.min(0.05, real)); shop.render(renderer); } else draw(); });
  // the gun is loaded from the first frame, so play starts now: CrazyGames counts load time up to here
  requestAnimationFrame(() => { portalSdk.loadingFinished(); portalSdk.gameplayStart(); });
  if (import.meta.env.DEV) Object.assign(window, { __t: {
    game, shop, places, camera, renderer, scene, land, heard, draw, quality, manual(on = true) { manual = on; }, info: () => game.info(), seen: () => game.seen(), restart: () => game.restart(), step(sec: number) { for (let t = 0; t < sec - 1e-6; t += 1 / 60) tick(1 / 60); },
    /** Real milliseconds a frame, waiting for the graphics chip. */ time(n = 60) { const gl = renderer.getContext(), px = new Uint8Array(4), t = performance.now(); for (let i = 0; i < n; i++) { tick(1 / 60); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t) / n; },
  } });
}
const ask = new URLSearchParams(location.search);
if (ask.has('view')) { document.getElementById('hud')!.remove(); void viewer(); }
else if (import.meta.env.DEV && ask.has('sounds')) void import('./soundboard.ts').then((m) => m.soundboard());
else void start();
