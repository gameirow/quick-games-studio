import * as THREE from 'three';
import './hud.css';
import { Animal } from './animal.ts';
import type { RigSource } from './rig.ts';
import type { Chore } from './rules/chores.ts';
import type { Item, Kind, Round } from './rules/orders.ts';
import { STARS, type Tally } from './rules/pay.ts';

export interface ResultsMeta {
  chores: Chore[];
  completed: { label: string; reward: number }[];
  chorePrize: number;
  choreMult: number;
  shopReady: boolean;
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
  onToggleSfx: () => void = () => {}; onToggleMus: () => void = () => {};
  private face: Record<Kind, string>; private shown: Record<string, string> = {};
  /** Portraits of animals that loaded later. */ addFaces(f: Partial<Record<Kind, string>>): void { Object.assign(this.face, f); }
  constructor(face: Record<Kind, string>) {
    this.face = face; $('again').addEventListener('click', () => this.onAgain()); $('toShop').addEventListener('click', (e) => { (e.currentTarget as HTMLElement).blur(); this.onShop(); }); $('placeRow').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; b.blur(); this.onPlace(b.dataset.id!); });
    // #over always fills the window, whatever the card's type size: refit whenever the window changes
    new ResizeObserver(() => this.fit()).observe($('over'));
    $('over').addEventListener('pointerdown', (e) => { if (!(e.target as HTMLElement).closest('#againRow,#placeRow')) this.skip(); });
    for (const id of ['btnSfx', 'btnMus', 'btnPause']) $(id).addEventListener('pointerdown', (e) => e.stopPropagation());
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
  /** The pause menu's map row: open places only, the current one ringed. */
  pauseMaps(chips: { id: string; label: string; here: boolean; locked: boolean }[], busy: string): void {
    const html = chips.map((c) => `<button data-id="${c.id}" class="${c.id}${c.here ? ' here' : ''}${c.locked ? ' locked' : ''}"${busy || c.locked ? ' disabled' : ''}>${busy === c.id ? 'Loading…' : c.label}</button>`).join('');
    if (this.shown.pauseMaps !== html) $('pauseMaps').innerHTML = this.shown.pauseMaps = html;
  }
  nudgePlace(): void { $('placeNote').animate([{ transform: 'scale(1.15)' }, { transform: 'none' }], { duration: 250 }); }
  cash(n: number): void { this.text('cash', money(n)); }
  streak(n: number): void {
    const el = $('streak');
    if (n >= 2) {
      const pct = Math.min(n, 5) * 10;
      const label = `🔥 ×${n} (+${pct}%)`;
      if (this.shown.streak !== label) {
        el.textContent = this.shown.streak = label;
        el.classList.add('show');
        el.animate([{ transform: 'scale(1.22)' }, { transform: 'scale(1)' }], { duration: 180 });
      }
    } else if (this.shown.streak) {
      this.shown.streak = '';
      el.classList.remove('show');
    }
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
  /** The card adds itself up in front of you, line by line. A press anywhere on it skips to the end. */
  results(r: Round, t: Tally, starPrize: number, record: boolean, _total: number, _coins: number, coinPay: number, meta?: ResultsMeta): void {
    // short on purpose: three sums and one bonus, one goal, one chore. The cash is on the HUD already.
    const next = STARS[t.stars], row = (a: string, b: string | number, c = '', cls = '') => `<tr class="${cls}"><td>${a}<td>${b}<td>${c}`;
    const chorePrize = meta?.chorePrize ?? 0, bonus = coinPay + starPrize + chorePrize, base = t.total - coinPay, earned = t.total + starPrize + chorePrize;
    $('card').innerHTML = `<h1>TIME!</h1><div class="stars">${'<i>★</i>'.repeat(3)}</div><table>${row('Right animals', r.right, '$0')}${row('Orders', r.done, '$0')}${row('Accuracy', `${Math.round(t.accuracy * 100)}%`, `x${t.times}`, r.wrong ? 'bad' : '')}${row('Bonus', '', '$0', 'prize')}</table><h2><small>YOU EARN</small><span>$0</span></h2><p>${next ? `Next star: ${next} right animals${t.stars === 2 ? ', at most 1 wrong' : ''}` : 'All three stars!'}</p>`;
    const rows = [...$('card').querySelectorAll('tr')], cell = (i: number) => rows[i].lastElementChild as HTMLElement, earn = $('card').querySelector('h2 span') as HTMLElement, stars = $('card').querySelectorAll('.stars i');
    const bonusRow = rows[3]; if (!bonus) bonusRow.remove();
    // one chore, the one nearest done
    const near = (meta?.chores ?? []).filter((c) => c.progress < c.target).sort((a, b) => b.progress / b.target - a.progress / a.target)[0], choresEl = $('chores');
    choresEl.innerHTML = near ? `<div class="choreTop"><span>Chore: ${near.label}</span><b>${near.progress}/${near.target}</b></div><div class="choreBar"><i style="width:${Math.min(100, Math.round((near.progress / Math.max(1, near.target)) * 100))}%"></i></div>` : '';
    choresEl.style.display = near ? 'block' : 'none';
    $('toShop').classList.toggle('ready', Boolean(meta?.shopReady));
    const plan: [number, () => void][] = [], show = (i: number, to?: number) => () => { rows[i].classList.add('in'); if (to !== undefined) this.count(cell(i), 0, to, 250); this.onBeat('row', i); };
    let at = 350; for (const [i, to] of [[0, r.animals], [1, r.orders], [2]] as [number, number?][]) { plan.push([at, show(i, to)]); at += 280; }
    plan.push([at += 80, () => { earn.parentElement!.classList.add('in'); this.count(earn, 0, base, 650); this.onBeat('earn'); }]); at += 700;
    for (let n = 0; n < t.stars; n++) plan.push([at += 260, () => { stars[n].classList.add('got'); this.onBeat('star', n); }]);
    if (bonus) { plan.push([at += 340, () => { bonusRow.classList.add('in'); this.count(cell(3), 0, bonus, 250); this.count(earn, base, earned, 420); this.onBeat('prize'); }]); at += 420; }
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
  hideResults(): void { cancelAnimationFrame(this.raf); this.plan = []; this.runs = []; $('over').classList.remove('show'); }
}
