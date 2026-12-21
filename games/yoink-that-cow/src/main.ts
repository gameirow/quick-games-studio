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
import { KINDS, alienRig, loadRig, type Kind } from './rig.ts';
import { kinds, openEvery, type PlaceId } from './rules/places.ts';
import { Game } from './round.ts';
import { ambience, heard, music, mute, setSfx, suspend, unlock } from './sound.ts';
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
  portalSdk.loadingStart(); let paused = false, tabHidden = document.hidden, adMuted = false, setMuted = false; const muting = () => mute(adMuted || setMuted);
  let syncGameplay = () => {};
  const portal = portalSdk.init({ onPause: () => { paused = true; syncGameplay(); }, onResume: () => { paused = false; last = performance.now(); syncGameplay(); }, onMute: (m) => { adMuted = m; muting(); } }).catch(() => 'standalone');
  const iPad = navigator.maxTouchPoints > 1 && /Macintosh/i.test(navigator.userAgent);
  const mobile = matchMedia('(pointer: coarse)').matches || iPad || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  const canvas = document.getElementById('c') as HTMLCanvasElement;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
  } catch {
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false }); } catch {
      const hint = document.getElementById('hint');
      if (hint) { hint.textContent = 'WebGL is disabled or unavailable in this browser.'; hint.style.bottom = '45%'; }
      document.getElementById('hud')?.remove();
      portalSdk.loadingFinished();
      return;
    }
  }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = mobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(VIEW.fov, 1, 0.1, 700); camera.position.copy(EYE); camera.rotation.order = 'YXZ'; scene.add(camera);
  const [gunP, rigsP, picksP] = [Gun.load(scene, camera), Promise.all([...new Set([...KINDS, ...kinds(loadGame().place as PlaceId)])].filter((k) => k !== 'alien').map(loadRig)), PickupsView.load(scene)];
  await portal; useCrazyGamesData([KEY]);
  const [land, gun, baseSrc, picks] = await Promise.all([buildField(scene, lookOf(loadGame().place), mobile), gunP, rigsP, picksP]);
  const src = [...baseSrc, alienRig(baseSrc.find((q) => q.kind === 'cow')!)], hud = new Hud(portraits(renderer, src));
  /** The farm's animals and the saved place's load first; another place's load when it is picked, or quietly once the game runs. */
  const loading = new Map<Kind, Promise<void>>(), load = (k: Kind) => { let p = loading.get(k); if (!p) { p = loadRig(k).then((q) => { src.push(q); hud.addFaces(portraits(renderer, [q])); }, (e) => { loading.delete(k); throw e; }); loading.set(k, p); } return p; };
  const need = (ks: Kind[]): Promise<void> => Promise.all(ks.filter((k) => !src.some((q) => q.kind === k)).map(load)).then(() => {});
  portalMute((on) => { setMuted = on; muting(); });
  let sharp: number = mobile ? QUALITY.mobileSharp : QUALITY.sharp, orientTimer = 0;
  function resize() { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, sharp)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); window.visualViewport?.addEventListener('resize', resize);
  addEventListener('orientationchange', () => { resize(); clearTimeout(orientTimer); orientTimer = window.setTimeout(resize, 250); });
  resize();
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); paused = true; syncGameplay(); });
  canvas.addEventListener('webglcontextrestored', () => { paused = false; last = performance.now(); resize(); syncGameplay(); });
  const quality = new Quality([
    () => { const was = renderer.getPixelRatio(); sharp = 1; resize(); return renderer.getPixelRatio() < was; }, // sharpness: costs most on phones with dense screens
    () => { land.sun.castShadow = false; return true; },
    () => { land.thin(mobile ? 0.18 : QUALITY.grass); if (!mobile) land.low(); return true; },
  ]);
  const aim = new Aim(canvas, camera, unlock), game = new Game({ src, scene, camera, aim, gun, hud, puffs: new Puffs(scene), land, picks });
  // ?playtest on the test site or this computer (never a portal): every place open and money for every gun
  if (new URLSearchParams(location.search).has('playtest') && /(^|\.)github\.io$|^localhost$|^127\.0\.0\.1$/.test(location.hostname)) { openEvery(); if (game.save.coins < 100000) { game.save.coins = 100000; store(game.save); } }
  const shop = new Workshop(game.save), places = placePicker(game, land, hud, need);
  let userPaused = false;
  syncGameplay = () => {
    const active = !paused && !userPaused && !tabHidden && !shop.isOpen && game.rules.state !== 'over';
    if (active) portalSdk.gameplayStart(); else portalSdk.gameplayStop();
  };
  document.addEventListener('visibilitychange', () => {
    tabHidden = document.hidden;
    suspend(tabHidden);
    if (tabHidden) aim.cancel(); else last = performance.now();
    syncGameplay();
  });
  addEventListener('pagehide', () => { suspend(true); aim.cancel(); });
  addEventListener('pageshow', () => { if (!document.hidden) { suspend(false); last = performance.now(); resize(); } });
  addEventListener('focus', () => { if (!document.hidden && !paused) suspend(false); });
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  window.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  const syncAudio = () => { setSfx(game.save.sound); hud.audioState(game.save.sound, game.save.music); };
  syncAudio();
  const setUserPause = (on: boolean) => {
    if (on === userPaused) return;
    if (on && (shop.isOpen || game.rules.state === 'over')) return;
    userPaused = on; hud.setPaused(on);
    if (on) aim.cancel(); else last = performance.now();
    syncGameplay();
  };
  hud.onPause = () => setUserPause(!userPaused);
  hud.onResume = () => setUserPause(false);
  hud.onRestart = () => { setUserPause(false); game.restart(); };
  hud.onPauseShop = () => { shop.open(); setUserPause(false); syncGameplay(); };
  hud.onToggleSfx = () => { unlock(); game.save.sound = !game.save.sound; store(game.save); syncAudio(); };
  hud.onToggleMus = () => { unlock(); game.save.music = !game.save.music; store(game.save); syncAudio(); };
  hud.onToggleZoom = () => { unlock(); aim.toggleTouchZoom(); };
  const SCROLL_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  addEventListener('keydown', (e) => {
    if (SCROLL_KEYS.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (shop.isOpen) { shop.close(); if (game.rules.state === 'over') hud.showResults(); else last = performance.now(); syncGameplay(); return; }
      if (game.rules.state === 'over') return;
      e.preventDefault(); setUserPause(!userPaused);
    } else if (e.code === 'Space') {
      if (userPaused) setUserPause(false);
      else if (!shop.isOpen && game.rules.state === 'over') { if (hud.counting) hud.skip(); else game.again(); }
    }
  });
  game.onShop = () => { setUserPause(false); shop.open(); syncGameplay(); }; game.onRestart = () => { setUserPause(false); shop.close(); syncGameplay(); }; shop.onPlay = () => game.restart(); let time = 0, frames = 0, last = performance.now(), manual = false, was = game.rules.state;
  const shadowStep = mobile ? 4 : 2;
  const draw = () => { renderer.shadowMap.needsUpdate = frames++ % shadowStep === 0; renderer.render(scene, camera); }; // shadows every few frames saves huge GPU time on mobile
  const tick = (dt: number) => { time += dt; land.update(time); if (!shop.isOpen) game.update(dt); signal(); }; // the field waits behind the workshop: no unseen animals digging and hissing
  /** The portal hears when play starts and stops: results, pause, workshop and hidden tabs are stops. */
  const signal = () => { const s = game.rules.state; if (s === was) return; was = s; syncGameplay(); };
  // a hidden tab draws no frames, and one frame never counts for more than 0.05 s: coming back costs the player nothing
  renderer.setAnimationLoop((now) => { const real = Math.max(0, (now - last) / 1000); last = now; if (manual || paused || userPaused || tabHidden) { music(false, game.rules.clock); ambience(!manual && !paused && !tabHidden && game.save.music); return; } quality.frame(real); tick(Math.min(0.05, real)); signal(); const run = game.rules.state === 'run'; music(game.save.music && run, game.rules.clock, game.rules.fever > 0); ambience(game.save.music && !run); if (shop.isOpen) { shop.update(Math.min(0.05, real)); shop.render(renderer); } else draw(); });
  // the gun is loaded from the first frame, so play starts now: CrazyGames counts load time up to here
  requestAnimationFrame(() => { portalSdk.loadingFinished(); syncGameplay(); });
  if (import.meta.env.DEV) Object.assign(window, { __t: {
    game, shop, places, camera, renderer, scene, land, heard, draw, quality, manual(on = true) { manual = on; }, info: () => game.info(), seen: () => game.seen(), restart: () => game.restart(), step(sec: number) { for (let t = 0; t < sec - 1e-6; t += 1 / 60) tick(1 / 60); },
    /** Real milliseconds a frame, waiting for the graphics chip. */ time(n = 60) { const gl = renderer.getContext(), px = new Uint8Array(4), t = performance.now(); for (let i = 0; i < n; i++) { tick(1 / 60); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t) / n; },
  } });
}
const ask = new URLSearchParams(location.search);
if (ask.has('view')) { document.getElementById('hud')!.remove(); void viewer(); }
else if (import.meta.env.DEV && ask.has('sounds')) void import('./soundboard.ts').then((m) => m.soundboard());
else void start();
