import * as THREE from 'three';
import './hud.css';
import { Animal } from './animal.ts';
import type { RigSource } from './rig.ts';
import type { Chore } from './rules/chores.ts';
import type { Item, Kind, Round } from './rules/orders.ts';
import { type Tally } from './rules/pay.ts';

export interface ResultsMeta {
  chores: Chore[];
  completed: { label: string; reward: number }[];
  chorePrize: number;
  choreMult: number;
  shopReady: boolean;
  /** The player's very first round: no chore yet, one thing at a time. */
  first?: boolean;
  /** Short "so close!" retention hook shown above PLAY AGAIN. */
  nudge?: string;
  /** Unique wanted species caught so far (out of total). */
  species?: { count: number; total: number };
}

const $ = (id: string) => document.getElementById(id)!, PAPER = 0xf7e7c0, money = (n: number) => '$' + n.toLocaleString('en-US');
/** Little portraits for the board, taken from the models themselves. */
export function portraits(renderer: THREE.WebGLRenderer, src: RigSource[]): Record<Kind, string> {
  // drawn with the game's own renderer: remember its size and put it back after, or the game shrinks to a 132-pixel blur
  const keepRatio = renderer.getPixelRatio(), keepSize = renderer.getSize(new THREE.Vector2());
  // plain faces whatever place is showing: no night eye-glow or moon helmet baked into the board pictures
  const keepGlow = Animal.glowing, keepHelmet = Animal.helmet; Animal.glowing = Animal.helmet = false;
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(26, 1, 0.1, 50), sun = new THREE.DirectionalLight(0xfff0d0, 2.2), n = 132, pic = document.createElement('canvas'), face = {} as Record<Kind, string>; sun.position.set(-3, 6, 7); s.add(sun, new THREE.HemisphereLight(0xffffff, 0xd8c8a0, 2.1)); s.background = new THREE.Color(PAPER); pic.width = pic.height = n; renderer.setPixelRatio(1); renderer.setSize(n, n, false);
  for (const q of src) {
    const a = new Animal(q.kind, q, s, () => {}); a.place(0, 0, 0.5); for (let i = 0; i < 40; i++) a.update(0.016, 1); a.rig.root.updateMatrixWorld(true);
    const h = a.rig.bone('head').getWorldPosition(new THREE.Vector3()), d = { chicken: 2.4, skunk: 3.1, pig: 4, goat: 4.3, cow: 4.8, giraffe: 5.2, bull: 6, alien: 4.8, reindeer: 5.4, polar: 6, seal: 3.6, penguin: 3, yeti: 6.4, zebra: 5.2, ostrich: 4.2, elephant: 7, lion: 5.4, monkey: 3.4, babydino: 3.4, trike: 5.6, longneck: 5.6, trex: 6.8, pigeon: 2.6, keeper: 4.6, toad: 2.8, gator: 4.6, bat: 2.8, ghost: 4.8 }[q.kind]; h.y += d * 0.03; c.position.set(h.x + d * 0.1, h.y + d * 0.06, h.z + d); c.lookAt(h); renderer.render(s, c); pic.getContext('2d')!.drawImage(renderer.domElement, 0, 0); face[q.kind] = pic.toDataURL('image/webp', 0.9); a.remove();
  }
  renderer.setPixelRatio(keepRatio); renderer.setSize(keepSize.x, keepSize.y, false);
  Animal.glowing = keepGlow; Animal.helmet = keepHelmet;
  return face;
}
/** Everything drawn over the field. */
export class Hud {
  onAgain: () => void = () => {}; onShop: () => void = () => {}; onPlace: (id: string) => void = () => {};
  onPause: () => void = () => {}; onResume: () => void = () => {}; onRestart: () => void = () => {}; onPauseShop: () => void = () => {};
  onToggleSfx: () => void = () => {}; onToggleMus: () => void = () => {}; onToggleZoom: () => void = () => {};
  private face: Record<Kind, string>; private shown: Record<string, string> = {};
  /** Portraits of animals that loaded later. */ addFaces(f: Partial<Record<Kind, string>>): void { Object.assign(this.face, f); }
  constructor(face: Record<Kind, string>) {
    this.face = face; $('again').addEventListener('click', () => this.onAgain()); $('toShop').addEventListener('click', (e) => { (e.currentTarget as HTMLElement).blur(); this.onShop(); }); $('placeRow').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; b.blur(); this.onPlace(b.dataset.id!); });
    $('playNew').addEventListener('click', (e) => { const b = e.currentTarget as HTMLButtonElement; b.blur(); if (b.dataset.id) this.onPlace(b.dataset.id); });
    // #over always fills the window, whatever the card's type size: refit whenever the window changes
    new ResizeObserver(() => this.fit()).observe($('over'));
    $('over').addEventListener('pointerdown', (e) => { if (!(e.target as HTMLElement).closest('#againRow,#placeRow')) this.skip(); });
    for (const id of ['btnSfx', 'btnMus', 'btnPause', 'btnZoom']) $(id).addEventListener('pointerdown', (e) => e.stopPropagation());
    $('btnZoom').addEventListener('click', (e) => { (e.currentTarget as HTMLElement).blur(); this.onToggleZoom(); });
    $('btnSfx').addEventListener('click', (e) => { (e.currentTarget as HTMLElement).blur(); this.onToggleSfx(); });
    $('btnMus').addEventListener('click', (e) => { (e.currentTarget as HTMLElement).blur(); this.onToggleMus(); });
    $('btnPause').addEventListener('click', (e) => { (e.currentTarget as HTMLElement).blur(); this.onPause(); });
    $('pSfx').addEventListener('click', (e) => { (e.currentTarget as HTMLElement).blur(); this.onToggleSfx(); });
    $('pMus').addEventListener('click', (e) => { (e.currentTarget as HTMLElement).blur(); this.onToggleMus(); });
    $('pResume').addEventListener('click', (e) => { (e.currentTarget as HTMLElement).blur(); this.onResume(); });
    $('pRestart').addEventListener('click', (e) => { (e.currentTarget as HTMLElement).blur(); this.onRestart(); });
    $('pShop').addEventListener('click', (e) => { (e.currentTarget as HTMLElement).blur(); this.onPauseShop(); });
    $('pauseMaps').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b || b.disabled) return; b.blur(); this.onPlace(b.dataset.id!); });
  }
  /** Syncs the HUD corner icons and Pause modal labels with saved audio toggles. */
  audioState(sound: boolean, music: boolean): void {
    const s = $('btnSfx'), m = $('btnMus');
    s.textContent = sound ? '🔊' : '🔇'; s.classList.toggle('off', !sound);
    m.textContent = music ? '🎵' : '🔇'; m.classList.toggle('off', !music);
    const ps = $('pSfx'), pm = $('pMus');
    ps.textContent = sound ? '🔊 Sound: ON' : '🔇 Sound: OFF'; ps.classList.toggle('off', !sound);
    pm.textContent = music ? '🎵 Music: ON' : '🔇 Music: OFF'; pm.classList.toggle('off', !music);
  }
  /** Syncs the touch zoom toggle button state. */
  zoomState(on: boolean, show: boolean): void { const z = $('btnZoom'); z.classList.toggle('on', on); z.classList.toggle('show', show); }
  /** Shows or hides the Pause modal. */
  setPaused(on: boolean): void { $('pause').classList.toggle('show', on); }
  private text(id: string, t: string): void { if (this.shown[id] !== t) $(id).textContent = this.shown[id] = t; }
  board(order: Item[], fresh = false): void {
    $('order').innerHTML = order.map((o) => `<div class="${o.got >= o.need ? 'ok' : ''}"><img src="${this.face[o.kind]}" alt="${o.kind}"><span>${o.got >= o.need ? '✓' : `${o.got}/${o.need}`}</span></div>`).join('');
    if (fresh) $('board').animate([{ transform: 'translateX(-50%) rotate(-3deg) scale(.7)' }, { transform: 'translateX(-50%) rotate(2deg) scale(1.08)' }, { transform: 'translateX(-50%)' }], { duration: 320 });
  }
  /** The results card's place picker: a small chip per place (here, locked, or a dot until first visited), next-unlock bar, and one line under it. */
  placeChips(
    chips: { id: string; label: string; here: boolean; locked: boolean; dot: boolean }[],
    busy: string,
    note: string,
    nextUnlock?: { label: string; have: number; need: number } | null,
  ): void {
    const html = chips.map((c) => `<button data-id="${c.id}" class="${c.id}${c.here ? ' here' : ''}${c.locked ? ' locked' : ''}${c.dot ? ' dot' : ''}"${busy ? ' disabled' : ''}>${busy === c.id ? 'Loading…' : c.label}</button>`).join('');
    if (this.shown.placeRow !== html) $('placeRow').innerHTML = this.shown.placeRow = html; this.text('placeNote', note);
    const progHtml = nextUnlock
      ? `<div class="progHead"><span>Next: ${nextUnlock.label}</span><b>${nextUnlock.have}/${nextUnlock.need}</b></div><div class="progBar"><i style="width:${Math.min(100, Math.round((nextUnlock.have / Math.max(1, nextUnlock.need)) * 100))}%"></i></div>`
      : '';
    if (this.shown.placeProg !== progHtml) { $('placeProg').innerHTML = this.shown.placeProg = progHtml; $('placeProg').style.display = progHtml ? 'block' : 'none'; }
    this.fit();
  }
  /** The pause menu's map row: all built places, open ones active and locked ones dimmed (tapping shows unlock count). */
  pauseMaps(chips: { id: string; label: string; here: boolean; locked: boolean; tip?: string }[], busy: string, note = ''): void {
    const html = chips.map((c) => `<button data-id="${c.id}" class="${c.id}${c.here ? ' here' : ''}${c.locked ? ' locked' : ''}"${busy ? ' disabled' : ''}${c.tip ? ` title="${c.tip}"` : ''}>${busy === c.id ? 'Loading…' : c.label}</button>`).join('');
    if (this.shown.pauseMaps !== html) $('pauseMaps').innerHTML = this.shown.pauseMaps = html;
    this.text('pauseNote', note);
  }
  nudgePlace(): void { for (const id of ['placeNote', 'pauseNote']) $(id).animate([{ transform: 'scale(1.08)' }, { transform: 'none' }], { duration: 220 }); }
  cash(n: number): void { this.text('cash', money(n)); }
  streak(n: number, feverSec = 0): void {
    const el = $('streak'), fv = $('fever');
    const inFever = feverSec > 0;
    fv.classList.toggle('on', inFever);
    if (inFever) {
      const label = `🔥 FEVER 2× · ${Math.ceil(feverSec)}s`;
      if (this.shown.streak !== label) { el.textContent = this.shown.streak = label; el.classList.add('show', 'fever'); }
    } else if (n >= 2) {
      const pct = Math.min(n, 5) * 10;
      const label = `🔥 ×${n} (+${pct}%)`;
      if (this.shown.streak !== label) {
        el.textContent = this.shown.streak = label;
        el.classList.add('show'); el.classList.remove('fever');
        el.animate([{ transform: 'scale(1.22)' }, { transform: 'scale(1)' }], { duration: 180 });
      }
    } else if (this.shown.streak) {
      this.shown.streak = '';
      el.classList.remove('show', 'fever');
    }
  }
  private bannerTimer = 0;
  /** Snappy center-top celebration pop under the WANTED board. */
  banner(text: string, tone: 'gold' | 'fever' | 'new' = 'gold', ms = 1450): void {
    const el = $('banner');
    clearTimeout(this.bannerTimer);
    el.textContent = text;
    el.className = `show ${tone}`;
    this.bannerTimer = window.setTimeout(() => { el.classList.remove('show'); }, ms);
  }
  /** Big glowing CTA on Results when a new map just unlocked. */
  setUnlockCta(place: { id: string; label: string } | null): void {
    const b = $('playNew') as HTMLButtonElement;
    if (place) { b.dataset.id = place.id; b.textContent = `PLAY ${place.label}!`; b.classList.add('show'); }
    else { delete b.dataset.id; b.textContent = ''; b.classList.remove('show'); }
    this.fit();
  }
  clock(s: number, hot: boolean): void { this.text('time', hot ? s.toFixed(1) : String(Math.ceil(s))); $('time').classList.toggle('hot', hot); }
  shakeClock(): void { $('time').animate([{ transform: 'translateX(-9px)' }, { transform: 'translateX(9px)' }, { transform: 'none' }], { duration: 90, iterations: 4 }); }
  say(t: string, loud = false): void { if (t) this.text('tip', t); const c = t ? (loud ? 'show loud' : 'show') : ''; if ($('tip').className !== c) $('tip').className = c; }
  float(t: string, good: boolean, cash = false): void { const d = document.createElement('div'); d.className = `float ${good ? 'good' : 'bad'}${cash ? ' cashy' : ''}`; d.textContent = t; $('hud').append(d); setTimeout(() => d.remove(), 1000); }
  cross(x: number, y: number, show: boolean, ready: boolean, on: boolean): void { const c = $('cross'); c.style.display = show ? 'block' : 'none'; c.style.left = `${(x + 1) * 50}%`; c.style.top = `${(1 - y) * 50}%`; c.style.opacity = ready ? '1' : '0.4'; c.classList.toggle('on', on); }
  mess(stink: number, panic: number, slime = 0, snow = 0, poop = 0, boo = 0): void {
    $('stink').style.opacity = String(Math.min(1, stink * 1.6)); $('vig').style.opacity = String(panic);
    const s = $('slime'); s.style.opacity = String(Math.min(1, slime * 1.7)); s.style.transform = slime > 0 ? `translateY(${((1 - slime) * 18).toFixed(1)}%)` : '';
    const drop = $('poop'), scare = $('boo');
    drop.style.opacity = String(Math.min(1, poop * 2));
    drop.style.transform = poop ? `translateY(${(1 - poop) * 24}%)` : '';
    scare.style.opacity = String(Math.min(1, boo * 1.6));
    scare.style.transform = boo ? `scale(${0.95 + 0.4 * boo ** 7})` : '';
    const w = $('snow'); w.style.opacity = String(Math.min(1, snow * 2.2)); w.style.transform = snow > 0 ? `translateY(${((1 - snow) * 12).toFixed(1)}%) scale(${(1 + Math.max(0, snow - 0.92) * 3).toFixed(3)})` : ''; // hits a little big, then slides down as it melts
  }
  /** The card adds itself up in front of you. A press anywhere on it skips to the end. */
  results(_r: Round, t: Tally, starPrize: number, record: boolean, _total: number, _coins: number, _coinPay: number, meta?: ResultsMeta): void {
    // short on purpose: the stars, what this round earned, and any one-off prize on its own line, so a round's pay can be compared with the last. The cash is on the HUD already.
    const chorePrize = meta?.chorePrize ?? 0, gifts = [starPrize ? `+${money(starPrize)} star prize` : '', chorePrize ? `+${money(chorePrize)} chore` : ''].filter(Boolean).join(' · ');
    $('card').innerHTML = `<h1>TIME!</h1><div class="stars">${'<i>★</i>'.repeat(3)}</div><h2><small>YOU EARN</small><span>$0</span></h2>${gifts ? `<p class="gift">${gifts}</p>` : ''}`;
    const earn = $('card').querySelector('h2 span') as HTMLElement, stars = $('card').querySelectorAll('.stars i'), gift = $('card').querySelector('.gift');
    // one chore, the one nearest done, from the second round on
    const near = meta?.first ? undefined : (meta?.chores ?? []).filter((c) => c.progress < c.target).sort((a, b) => b.progress / b.target - a.progress / a.target)[0], choresEl = $('chores');
    choresEl.innerHTML = near ? `<div class="choreTop"><span>Chore: ${near.label}</span><b>${near.progress}/${near.target}</b></div><div class="choreBar"><i style="width:${Math.min(100, Math.round((near.progress / Math.max(1, near.target)) * 100))}%"></i></div>` : '';
    choresEl.style.display = near ? 'block' : 'none';
    this.text('nudge', meta?.nudge ?? '');
    this.text('speciesTag', meta?.species && meta.species.count >= 2 ? `🐾 Species discovered: ${meta.species.count}/${meta.species.total}` : '');
    $('toShop').classList.toggle('ready', Boolean(meta?.shopReady));
    const plan: [number, () => void][] = []; let at = 350;
    plan.push([at, () => { earn.parentElement!.classList.add('in'); this.count(earn, 0, t.total, 650); this.onBeat('earn'); }]); at += 700;
    for (let n = 0; n < t.stars; n++) plan.push([at += 260, () => { stars[n].classList.add('got'); this.onBeat('star', n); }]);
    if (gift) { plan.push([at += 340, () => { gift.classList.add('in'); this.onBeat('prize'); }]); at += 300; }
    plan.push([at + 250, () => { $('card').classList.add('done'); if (record) { $('card').querySelector('h1')!.textContent = 'NEW RECORD!'; $('card').classList.add('record'); } this.onBeat('done', record ? 1 : 0); if (!t.stars) this.onBeat('nostars'); }]);
    $('card').classList.remove('done', 'record'); $('over').classList.add('show'); this.fit(); this.play(plan);
  }
  /** Shrinks the card's type until all of it fits: a short browser window, not only fullscreen. Everything on it is in em. */
  fit(): void {
    const o = $('over'), s = $('sheet'); if (!o.classList.contains('show')) return;
    o.style.fontSize = ''; let f = parseFloat(getComputedStyle(o).fontSize);
    // lines re-wrap as the type shrinks, so measure again after each try
    for (let i = 0; i < 4 && f > 9; i++) { const k = Math.min((innerHeight * 0.94) / s.offsetHeight, (innerWidth * 0.96) / s.offsetWidth); if (k >= 1) break; f = Math.max(9, f * k * 0.98); o.style.fontSize = `${f.toFixed(1)}px`; }
  }
  /** Sound hooks for the card: row, earn, star, prize, done. Silent while skipping. */
  onBeat: (what: string, n?: number) => void = () => {};
  /** The card is still adding up. */
  get counting(): boolean { return this.plan.length > 0 || this.runs.length > 0; }
  /** Jump to the finished card. */
  skip(): void { const b = this.onBeat; this.onBeat = () => {}; for (const [, go] of this.plan.splice(0)) go(); for (const c of this.runs.splice(0)) c.el.textContent = money(c.to); this.onBeat = b; }
  private plan: [number, () => void][] = []; private runs: { el: HTMLElement; from: number; to: number; t0: number; ms: number }[] = []; private t0 = 0; private raf = 0;
  private count(el: HTMLElement, from: number, to: number, ms: number): void { this.runs = this.runs.filter((c) => c.el !== el); this.runs.push({ el, from, to, t0: performance.now(), ms }); }
  private play(plan: [number, () => void][]): void { cancelAnimationFrame(this.raf); this.plan = plan; this.runs = []; this.t0 = performance.now(); this.raf = requestAnimationFrame(this.loop); }
  private loop = (now: number): void => {
    while (this.plan.length && this.plan[0][0] <= now - this.t0) this.plan.shift()![1]();
    this.runs = this.runs.filter((c) => { const u = Math.min(1, Math.max(0, now - c.t0) / c.ms); c.el.textContent = money(Math.round(c.from + (c.to - c.from) * (1 - (1 - u) ** 3))); return u < 1; });
    this.raf = this.counting ? requestAnimationFrame(this.loop) : 0;
  };
  showResults(): void { $('over').classList.add('show'); this.fit(); }
  hideResults(): void { cancelAnimationFrame(this.raf); clearTimeout(this.bannerTimer); $('banner').classList.remove('show'); $('fever').classList.remove('on'); this.setUnlockCta(null); this.plan = []; this.runs = []; $('over').classList.remove('show'); $('hud').querySelectorAll('.float').forEach((el) => el.remove()); }
}
