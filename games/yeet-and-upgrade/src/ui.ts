/** DOM overlay: HUD, run summary and upgrade shop. Pure view; game logic lives in main.ts. */
import { LANG_NAMES, LANGS, lang, tf, tr } from './i18n.ts';
import { type BodyId, HAIR_STYLES, type HairStyleId, DAY_REWARDS, GIFT_ODDS, RARITY_NAME, type GiftItem, type Rarity, HAIRS, HAT_NAMES, MAX_LEVEL, SKINS, type CharDef, type CharId, type HatId, type LauncherDef, type LauncherId, type Outfit, type OutfitId, type RideDef, type RideId, type UpgradeDef, type UpgradeId, type ZoneEmail, type PerkDef } from './config.ts';
import type { Payout } from './sim.ts';
import { audioJuice } from './yeetAudio.ts';

export interface SummaryData {
  distance: number;
  height: number;
  coins: number;
  payout: Payout;
  record: boolean;
  caption: string;
  unlocks: string[];
  /** "Come back tomorrow" paycheck line (once a session), or null. */
  teaser: string | null;
  victory: boolean;
  /** Zone name of the lap goal just reached (victory runs). */
  victoryZone: string;
  offerDouble: boolean;
  nearMiss: string;
  smashed: number;
  chain: number;
  /** Story beat for a newly reached zone. */
  email: ZoneEmail | null;
}

export interface ShopItem {
  def: UpgradeDef;
  level: number;
  cost: number;
  affordable: boolean;
  /** Launches still needed before this upgrade unlocks (0 = available). */
  lockedRuns: number;
  /** Job title needed before this upgrade unlocks ('' = none). */
  lockedTitle: string;
  /** Cash still missing to buy the next level (0 = affordable). */
  short: number;
}

export type ShopTab = 'upgrades' | 'gear' | 'wardrobe' | 'top';

/** Online leaderboard tab. null = no leaderboard in this build (the tab is hidden). */
export interface TopData {
  kind: 'week' | 'all';
  state: 'loading' | 'offline' | 'ready';
  rows: { rank: number; name: string; score: number; me: boolean }[];
  /** approx + top: far down a big board, shown as "Top 8%" instead of an exact rank. */
  me: { rank: number; best: number; approx?: boolean; top?: number } | null;
  total: number;
  resetsAt: number | null;
  /** Name this player appears under ('' before their first score is in). */
  myName: string;
  privacyUrl: string;
}

export interface RevealOptions {
  icon: string;
  title: string;
  /** Shown on the pop, e.g. "RARE!" ("" for none). */
  tier: string;
  tierClass: 'common' | 'rare' | 'jackpot';
  amount: number;
  /** Called on each anticipation tick while the box shakes (for rising SFX). */
  onTick(i: number): void;
  onPop(): void;
}

export interface WardrobeData {
  hats: { id: HatId; owned: boolean; lock: string }[];
  hat: HatId;
  outfits: { def: Outfit; owned: boolean; lock: string }[];
  outfit: OutfitId;
  /** Mystery Gift items (hats, outfits, trails), unopened gifts, and "no trail" (null until a trail is owned). */
  gifts: { item: GiftItem; owned: boolean; selected: boolean }[];
  giftsToOpen: number;
  noTrail: boolean | null;
  rides: { def: RideDef; owned: boolean }[];
  ride: RideId;
  chars: { def: CharDef; owned: boolean }[];
  char: CharId;
  launchers: { def: LauncherDef; owned: boolean }[];
  launcher: LauncherId;
  /** Job title index (gear above it is locked) and the job titles by index. */
  rank: number;
  rankTitles: string[];
  /** The item being previewed but not owned yet ("try before you buy"). */
  trying: string;
  skin: number;
  hair: number;
  hairStyle: HairStyleId;
  body: BodyId;
  cash: number;
}

export interface UIHandlers {
  onTab(tab: ShopTab): void;
  onBoardKind(kind: 'week' | 'all'): void;
  onOutfit(id: OutfitId): void;
  onChar(id: CharId): void;
  onRide(id: RideId): void;
  onLauncher(id: LauncherId): void;
  onSkin(i: number): void;
  onHair(i: number): void;
  onHairStyle(id: HairStyleId): void;
  onBody(b: BodyId): void;
  onMute(): void;
  onShop(): void;
  onCoffee(): void;
  /** Buy the Super Coffee with cash instead of an ad. */
  onCoffeeCash(): void;
  onClaim(double: boolean): void;
  onBuy(id: UpgradeId): void;
  onHat(id: HatId): void;
  onSwapChallenge(i: number): void;
  onSkipDream(): void;
  onCrate(): void;
  onCloseShop(): void;
  onPromote(): void;
  onBoard(): void;
  onLang(code: string): void;
  onGift(kind: GiftItem['kind'], id: string): void;
  onOpenGift(): void;
}

export interface PromotionData {
  fromIcon: string;
  fromTitle: string;
  toIcon: string;
  toTitle: string;
  /** New cash multiplier and total air-drag cut (0..1). */
  pay: number;
  dragCut: number;
  /** Next lap goal ('' at the top). */
  goalName: string;
  goalDist: number;
}

export function money(n: number): string {
  if (n >= 1e6) return `$${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
  if (n >= 1e4) return `$${(n / 1e3).toFixed(n >= 1e5 ? 0 : 1)}K`;
  return `$${Math.round(n).toLocaleString('en-US')}`;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = tr(text);
  return e;
}

/** Modal shell: ribbon title over a beveled indigo panel. Returns the wrap (to mount) and the panel body. */
function shell(title: string, ribbon: 'gold' | 'red' | 'green' | 'blue' = 'gold', narrow = false): { wrap: HTMLDivElement; modal: HTMLDivElement; body: HTMLDivElement } {
  const wrap = el('div', 'panelwrap');
  const modal = el('div', narrow ? 'modal narrow enter' : 'modal enter');
  const body = el('div', 'panel');
  modal.append(el('div', `ribbon ${ribbon}`, title), body);
  wrap.append(modal);
  return { wrap, modal, body };
}

function prize(icon: string): { box: HTMLDivElement; icon: HTMLDivElement } {
  const box = el('div', 'prize');
  const ic = el('div', 'icon', icon);
  box.append(el('div', 'rays'), ic);
  return { box, icon: ic };
}

export class UI {
  private readonly h: UIHandlers;
  private readonly cashEl: HTMLSpanElement;
  private readonly cashPill: HTMLDivElement;
  private readonly weekendChip: HTMLSpanElement;
  private crateTimer = 0;
  private readonly coinEl: HTMLSpanElement;
  /** Tab shown last time the shop rendered (re-renders after a purchase skip the entrance animation). */
  private shopShownTab: ShopTab | null = null;
  /** Upgrade just bought: its card plays a "bought" pop on the next render. */
  private boughtId: UpgradeId | null = null;
  private readonly muteBtn: HTMLButtonElement;
  private readonly langBtn: HTMLButtonElement;
  private readonly shopBtn: HTMLButtonElement;
  private readonly shopBadge: HTMLSpanElement;
  private readonly bottom: HTMLDivElement;
  private readonly unlockLabel: HTMLSpanElement;
  private readonly unlockVal: HTMLSpanElement;
  private readonly unlockFill: HTMLDivElement;
  private readonly coffeeBtn: HTMLButtonElement;
  private readonly coffeeCashBtn: HTMLButtonElement;
  /**
   * Rewarded ads can't play this session (ads off in Basic Launch / Kids mode, or an ad blocker): every ▶ AD button
   * is hidden (CrazyGames rejects ad buttons without effect). Set by main.ts.
   */
  adsOff = false;
  /** Shown in the shop where the crate was, when ads are off because of an ad blocker. */
  adsOffNote = '';
  private readonly promoBtn: HTMLButtonElement;
  private readonly rankPill: HTMLDivElement;
  private readonly boardBtn: HTMLButtonElement;
  private readonly titleEl: HTMLDivElement;
  private readonly chal: HTMLDivElement;
  private readonly summaryWrap: HTMLDivElement;
  private readonly shopWrap: HTMLDivElement;
  private readonly root: HTMLElement;
  summaryOpen = false;
  shopOpen = false;
  /** Live character preview canvas while the wardrobe tab is open (main.ts draws into it). */
  preview: HTMLCanvasElement | null = null;
  /** Hairstyle tile canvases while the Looks tab is open (main.ts draws a head into each). */
  hairIcons = new Map<HairStyleId, HTMLCanvasElement>();

  constructor(root: HTMLElement, handlers: UIHandlers) {
    this.root = root;
    this.h = handlers;

    const top = el('div', 'topbar');
    this.cashPill = el('div', 'pill');
    this.cashEl = el('span', 'num ol', '$0');
    this.coinEl = el('span', 'coin', '$');
    this.cashPill.append(this.coinEl, this.cashEl);
    this.shopBtn = el('button', 'shopbtn', '🛒 SHOP');
    this.shopBadge = el('span', 'badge hidden', '!');
    this.shopBtn.appendChild(this.shopBadge);
    this.shopBtn.onclick = () => handlers.onShop();
    this.muteBtn = el('button', 'iconbtn blue', '🔊');
    this.muteBtn.setAttribute('aria-label', tr('Toggle sound'));
    this.muteBtn.onclick = () => handlers.onMute();
    this.langBtn = el('button', 'iconbtn blue langbtn', '🌐');
    this.langBtn.setAttribute('aria-label', tr('Language'));
    const code = el('span', 'code');
    code.textContent = lang.toUpperCase(); // a language code, never translated
    this.langBtn.append(code);
    this.langBtn.onclick = () => this.langMenu();
    this.rankPill = el('div', 'pill rankpill ol', '');
    this.boardBtn = el('button', 'boardbtn gold hidden', '🏆 TOP');
    this.boardBtn.setAttribute('aria-label', tr('Weekly leaderboard'));
    this.boardBtn.onclick = () => handlers.onBoard();
    top.append(this.cashPill, this.rankPill, el('div', 'spacer'), this.boardBtn, this.shopBtn, this.langBtn, this.muteBtn);

    this.bottom = el('div', 'bottombar slideup');
    const unlock = el('div', 'goal');
    const row = el('div', 'row');
    this.unlockLabel = el('span', 'lbl ol', 'Next unlock');
    this.unlockVal = el('span', 'val', '');
    this.weekendChip = el('span', 'chip', '');
    // The "% to THE WEEKEND" chip is left out: one goal on screen (the next reward) is easier to read.
    row.append(this.unlockLabel, this.unlockVal);
    const bar = el('div', 'bar');
    this.unlockFill = el('div');
    bar.appendChild(this.unlockFill);
    unlock.append(row, bar);
    this.coffeeBtn = el('button', 'coffee orange hidden');
    this.coffeeBtn.onclick = () => handlers.onCoffee();
    // The ad's alternative (CrazyGames: rewarded ads must have one): the same coffee for cash.
    this.coffeeCashBtn = el('button', 'coffee coffeecash hidden');
    this.coffeeCashBtn.onclick = () => handlers.onCoffeeCash();
    const coffeeRow = el('div', 'coffeerow');
    coffeeRow.append(this.coffeeBtn, this.coffeeCashBtn);
    this.promoBtn = el('button', 'promo gold hidden');
    this.promoBtn.onclick = () => handlers.onPromote();
    this.bottom.append(this.promoBtn, coffeeRow, unlock);

    this.titleEl = el('div', 'title');
    const h1 = el('h1');
    // One span per letter so the logo can drop in letter by letter, then idle in a wave.
    [...'YEET & UPGRADE'].forEach((ch, i) => {
      const sp = el('span', ch === ' ' ? 'gap' : 'ltr', ch === ' ' ? ' ' : ch);
      sp.style.setProperty('--i', String(i));
      h1.append(sp);
    });
    this.titleEl.append(h1, el('h2', '', 'Escape Monday!'));
    top.classList.add('slidedown');

    this.summaryWrap = el('div', 'panelwrap hidden');
    this.shopWrap = el('div', 'panelwrap hidden');
    this.shopWrap.addEventListener('pointerdown', (e) => {
      if (e.target === this.shopWrap) handlers.onCloseShop();
    });

    this.chal = el('div', 'chal hidden');
    root.append(top, this.bottom, this.titleEl, this.chal, this.summaryWrap, this.shopWrap);
  }

  setCash(n: number): void {
    const t = money(n);
    if (this.cashEl.textContent === t) return;
    const grew = n > Number(this.cashPill.dataset.v ?? 0);
    this.cashPill.dataset.v = String(n);
    this.cashEl.textContent = t;
    if (grew) {
      this.cashPill.classList.add('bump');
      window.setTimeout(() => this.cashPill.classList.remove('bump'), 140);
      this.coinEl.classList.remove('flip');
      void this.coinEl.offsetWidth; // restart the animation
      this.coinEl.classList.add('flip');
    }
  }

  private rotateEl: HTMLDivElement | null = null;
  /** Phones held upright: a friendly, skippable "turn sideways" card. Never blocks play. */
  setRotateHint(show: boolean): void {
    if (!show) {
      this.rotateEl?.remove();
      this.rotateEl = null;
      return;
    }
    if (this.rotateEl) return;
    const wrap = el('div', 'rotatehint');
    const card = el('div', 'rotcard');
    card.append(
      el('div', 'rotphone', '📱'),
      el('div', 'rottitle ol', 'Turn your phone sideways!'),
      el('div', 'rottext', 'You see way more of the flight ahead.'),
    );
    const ok = el('button', 'blue', 'Play anyway ▶');
    ok.onclick = () => {
      try {
        sessionStorage.setItem('yeet-rotate-ok', '1');
      } catch {
        /* private mode: just hide it */
      }
      this.setRotateHint(false);
    };
    card.append(ok);
    wrap.append(card);
    this.rotateEl = wrap;
    this.root.append(wrap);
  }

  /** Weak-laptop mode: stop looping UI animations. */
  setLowFx(on: boolean): void {
    this.root.classList.toggle('lowfx', on);
  }

  /** Leaderboard button: null hides it (no leaderboard in this build); text is e.g. "#12" or "TOP 10%". */
  setBoard(text: string | null, hot: boolean): void {
    this.boardBtn.classList.toggle('hidden', text === null);
    if (text === null) return;
    const t = `🏆 ${tr(text)}`;
    if (this.boardBtn.textContent !== t) this.boardBtn.textContent = t;
    this.boardBtn.classList.toggle('hot', hot);
  }

  /** Summary card: a big "you're #N this week" banner with a button to the board. */
  addSummaryRank(icon: string, text: string, onOpen: () => void): void {
    if (!this.summaryOpen) return;
    const p = this.summaryWrap.querySelector('.panel');
    const well = p?.querySelector('.well');
    if (!p || !well) return;
    const n = el('button', 'rankbanner gold pop-in');
    n.append(el('span', 'ni', icon), el('span', 'ol', text), el('span', 'go', 'SEE BOARD ▶'));
    n.onclick = onOpen;
    p.insertBefore(n, well);
  }

  setMuted(m: boolean, musicOff = false): void {
    this.muteBtn.textContent = m ? '🔇' : musicOff ? '🔈' : '🔊';
    this.muteBtn.setAttribute('aria-label', tr(m ? 'Sound off' : musicOff ? 'Music off, sound effects on' : 'Music and sound on'));
  }

  setAimHud(visible: boolean): void {
    this.root.classList.toggle('inflight', !visible);
    const was = !this.bottom.classList.contains('hidden');
    this.bottom.classList.toggle('hidden', !visible);
    this.shopBtn.classList.toggle('hidden', !visible);
    this.langBtn.classList.toggle('hidden', !visible);
    this.boardBtn.classList.toggle('offrun', !visible);
    this.chal.classList.toggle('offrun', !visible);
    if (visible && !was) {
      // Slide the bottom HUD back in each time a new run starts.
      this.bottom.classList.remove('slideup');
      void this.bottom.offsetWidth;
      this.bottom.classList.add('slideup');
    }
  }

  setShopBadge(count: number): void {
    this.shopBadge.classList.toggle('hidden', count <= 0);
    this.shopBtn.classList.toggle('alert', count > 0);
    this.shopBadge.textContent = String(count);
  }

  /** Job title pill next to the cash. */
  setTitle(icon: string, title: string): void {
    this.rankPill.textContent = `${icon} ${tr(title).toUpperCase()}`;
  }

  /** GET PROMOTED button on the aim screen (null hides it). */
  setPromo(nextTitle: string | null): void {
    this.promoBtn.classList.toggle('hidden', !nextTitle);
    if (nextTitle) this.promoBtn.textContent = tf('⬆️ GET PROMOTED: {title}', { title: tr(nextTitle).toUpperCase() });
  }

  /** Progress to the next milestone; the chip shows progress to this lap's goal zone. */
  setUnlock(label: string, best: number, target: number, prev: number, goalName = '', goalDist = 0): void {
    if (!target) {
      const ready = goalDist > 0 && best >= goalDist;
      this.unlockLabel.textContent = ready ? tr('🎯 Goal reached: get promoted!') : goalDist > 0 ? tf('🎯 Reach {zone}', { zone: tr(goalName) }) : tr('🏆 Top of the company!');
      this.weekendChip.textContent = goalDist ? tf('{pct}% to {zone}', { pct: Math.min(100, Math.floor((best / goalDist) * 100)), zone: tr(goalName) }) : tr('Beat your record');
      this.unlockVal.textContent = `${Math.round(best)} m`;
      this.unlockFill.style.width = '100%';
      return;
    }
    this.unlockLabel.innerHTML = '';
    this.unlockLabel.append(tr('NEXT: '), el('b', '', label));
    this.weekendChip.textContent = goalDist ? '🎯 ' + tf('{pct}% to {zone}', { pct: Math.min(100, Math.floor((best / goalDist) * 100)), zone: tr(goalName) }) : tr('Beat your record');
    this.unlockVal.textContent = `${Math.round(best)} / ${target} m`;
    const p = Math.max(0, Math.min(1, (best - prev) / (target - prev)));
    this.unlockFill.style.width = `${(p * 100).toFixed(1)}%`;
  }

  private dreamEl: HTMLDivElement | null = null;
  /** First-launch dream: a soft purple vignette, a banner and a skip button. */
  setDream(on: boolean): void {
    this.dreamEl?.remove();
    this.dreamEl = null;
    if (!on) return;
    const w = el('div', 'dream');
    const banner = el('div', 'dbanner ol', '💭 Dreaming of THE WEEKEND...');
    const skip = el('button', 'dskip', 'SKIP ⏭');
    skip.onclick = (e) => {
      e.stopPropagation();
      this.h.onSkipDream();
    };
    w.append(banner, skip);
    this.root.append(w);
    this.dreamEl = w;
  }

  /** Alarm-clock wake-up card: flashes in, holds, fades out. Resolves when gone. */
  wakeUp(): Promise<void> {
    return new Promise((resolve) => {
      const w = el('div', 'wake');
      const card = el('div', 'wcard');
      card.append(el('div', 'clock', '⏰'), el('div', 'wt ol', 'BEEP BEEP! WAKE UP!'), el('div', 'ws', 'Just a dream... It\'s Monday. Time to earn it for real!'));
      w.append(card);
      this.root.append(w);
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        w.classList.add('out');
        window.setTimeout(() => {
          w.remove();
          resolve();
        }, 400);
      };
      w.addEventListener('pointerdown', () => window.setTimeout(finish, 0));
      window.setTimeout(finish, 2300);
    });
  }

  /** The three open challenges (null hides the card), stars so far and the next star hat. */
  setChallenges(list: { icon: string; text: string }[] | null, stars: number, next: { name: string; stars: number } | null, canSwap: boolean): void {
    this.chal.classList.toggle('hidden', !list);
    if (!list) return;
    const key = JSON.stringify([list, stars, next, canSwap]);
    if (this.chal.dataset.k === key) return;
    this.chal.dataset.k = key;
    this.chal.innerHTML = '';
    const hd = el('div', 'hd');
    hd.append(el('span', 'ol', '🎯 CHALLENGES'), el('span', 'st', `⭐ ${stars}`));
    this.chal.append(hd);
    list.forEach((c, i) => {
      const row = el('div', 'ch');
      row.append(el('span', 'ic', c.icon), el('span', 'tx', c.text));
      if (canSwap) {
        const b = el('button', 'swap', '↻');
        b.title = tr('Swap this challenge (one free swap a day)');
        b.setAttribute('aria-label', tf('Swap challenge: {text}', { text: c.text }));
        b.onclick = (ev) => {
          ev.stopPropagation();
          this.h.onSwapChallenge(i);
        };
        row.append(b);
      }
      this.chal.append(row);
    });
    this.chal.append(el('div', 'ft', next ? tf('Next: {hat} at {n} ⭐', { hat: tr(next.name), n: next.stars }) : 'Every star hat collected! 🏆'));
  }

  /** `price`/`afford`: the cash alternative to the ad. */
  setCoffee(state: 'hidden' | 'offer' | 'active', price = 0, afford = false): void {
    const offer = state === 'offer';
    this.coffeeBtn.classList.toggle('hidden', state === 'hidden' || (offer && this.adsOff));
    this.coffeeBtn.disabled = state === 'active';
    this.coffeeBtn.innerHTML =
      state === 'active' ? tr('☕ SUPER COFFEE READY! (+20% launch, +50% fuel)') : `${tr('☕ Super Coffee: +20% launch')} <span class="adtag">▶ ${tr('AD')}</span>`;
    this.coffeeCashBtn.classList.toggle('hidden', !offer);
    this.coffeeCashBtn.disabled = !afford;
    this.coffeeCashBtn.textContent = this.adsOff ? `${tr('☕ Super Coffee: +20% launch')} · ${money(price)}` : tf('or {cash}', { cash: money(price) });
  }

  hideTitle(): void {
    this.titleEl.style.opacity = '0';
    window.setTimeout(() => this.titleEl.classList.add('hidden'), 450);
  }

  showSummary(d: SummaryData): void {
    this.summaryOpen = true;
    const w = this.summaryWrap;
    w.innerHTML = '';
    const title = d.victory ? `🎉 ${tr(d.victoryZone)}! 🎉` : d.record ? '⭐ NEW RECORD ⭐' : `${Math.round(d.distance)} m`;
    const { modal, body: p } = shell(title, d.victory ? 'green' : d.record ? 'red' : 'gold');
    const sub = d.victory ? 'Goal reached! Your promotion is ready.' : d.record ? `${Math.round(d.distance)} m!` : d.caption;
    if (sub) p.append(el('div', 'sub', sub));

    let seq = 0;
    const note = (icon: string, text: string, cls = '') => {
      const n = el('div', `note ol stagger ${cls}`);
      n.style.setProperty('--i', String(seq++));
      n.append(el('span', 'ni', icon), el('span', '', text));
      p.append(n);
    };
    for (const u of d.unlocks) note('🔓', u);
    if (d.teaser) note('📅', d.teaser);
    if (d.chain >= 2) note('💥', tf('Chain reaction ×{n}!', { n: d.chain }));
    if (d.nearMiss) note('🔥', d.nearMiss, 'hot');
    if (d.email) {
      const m = el('div', 'email');
      m.append(el('div', 'ehead', `📧 ${tr('NEW EMAIL')} · ${tr(d.email.from)}`), el('div', 'esubj', d.email.subject), el('div', 'ebody', d.email.body));
      if (d.email.next) m.append(el('div', 'enext', `➡️ ${tr(d.email.next)}`));
      p.append(m);
    }

    const well = el('div', 'well');
    const tiles = el('div', 'tiles');
    const tile = (icon: string, k: string, v: string) => {
      const t = el('div', 'tile stagger');
      t.style.setProperty('--i', String(seq++ + 1));
      t.append(el('div', 'ic', icon), el('div', 'k', k), el('div', 'v', v));
      tiles.append(t);
    };
    tile('📏', `${Math.round(d.distance)} m`, money(d.payout.distanceCash));
    tile('🎈', tf('{n} m high', { n: Math.round(d.height) }), money(d.payout.heightCash));
    tile('🪙', tf('{n} coins', { n: d.coins }), money(d.payout.coinCash));
    if (d.smashed > 0) tile('💥', tf('{n} smashed', { n: d.smashed }), money(d.payout.smashCash));
    const total = el('div', 'total', 'PAYDAY');
    const amt = el('span', 'amount', '+$0');
    total.append(amt);
    well.append(tiles, total);
    p.append(well);
    const t0 = performance.now();
    const count = () => {
      if (!amt.isConnected) return;
      const k = Math.min(1, (performance.now() - t0) / 600);
      amt.textContent = `+${money(d.payout.total * (1 - Math.pow(1 - k, 3)))}`;
      if (k < 1) requestAnimationFrame(count);
      else amt.classList.add('done');
    };
    requestAnimationFrame(count);

    const row = el('div', 'btnrow');
    const claim = el('button', 'big cta', tf('CLAIM {cash}', { cash: money(d.payout.total) }));
    claim.onclick = () => this.h.onClaim(false);
    row.append(claim);
    if (d.offerDouble && !this.adsOff) {
      const dbl = el('button', 'big gold');
      dbl.innerHTML = `2× ${money(d.payout.total * 2)} <span class="adtag">▶ ${tr('AD')}</span>`;
      dbl.onclick = () => {
        claim.disabled = true;
        dbl.disabled = true;
        this.h.onClaim(true);
      };
      row.append(dbl);
    }
    p.append(row, el('div', 'hint', 'Space / tap CLAIM to go again'));
    w.append(modal);
    w.classList.remove('hidden');
  }

  /** Adds a note to the open summary (above the payday well), e.g. the player's new rank. */
  addSummaryNote(icon: string, text: string): void {
    if (!this.summaryOpen) return;
    const p = this.summaryWrap.querySelector('.panel');
    const well = p?.querySelector('.well');
    if (!p || !well) return;
    const n = el('div', 'note ol rank pop-in');
    n.append(el('span', 'ni', icon), el('span', '', text));
    p.insertBefore(n, well);
  }

  hideSummary(): void {
    this.summaryOpen = false;
    this.summaryWrap.classList.add('hidden');
    this.summaryWrap.innerHTML = '';
  }

  renderShop(tab: ShopTab, items: ShopItem[], crateSeconds: number, crateReward: number, wd: WardrobeData, top: TopData | null): void {
    if (!this.shopOpen) {
      // Notices from outside don't cover the shop.
      this.toastQueue = [];
      this.endToast();
    }
    this.shopOpen = true;
    window.clearInterval(this.crateTimer);
    const w = this.shopWrap;
    const scrollTop = w.querySelector('.shopscroll')?.scrollTop ?? 0;
    w.innerHTML = '';
    this.preview = null;
    this.hairIcons.clear();
    if (tab === 'top' && !top) tab = 'upgrades';
    const { modal, body } = shell(tab === 'upgrades' ? '🛒 SHOP' : tab === 'gear' ? '🚀 GEAR' : tab === 'wardrobe' ? '👔 WARDROBE' : '🏆 LEADERBOARD', 'blue');
    const fresh = this.shopShownTab !== tab;
    this.shopShownTab = tab;
    // The title, tabs and back button stay put; only the list between them scrolls.
    modal.classList.add('shopmodal');
    const p = el('div', 'shopscroll');
    if (!fresh) modal.classList.remove('enter');
    let seq = 0;
    const close = el('button', 'closex red', '✕');
    close.setAttribute('aria-label', tr('Close shop'));
    close.onclick = () => this.h.onCloseShop();
    modal.append(close);
    const tabs = el('div', 'tabs');
    const tabList: [ShopTab, string][] = [
      ['upgrades', 'Upgrades'],
      ['gear', 'Gear'],
      ['wardrobe', 'Looks'],
    ];
    if (top) tabList.push(['top', '🏆 Top']);
    for (const [id, label] of tabList) {
      const t = el('button', id === tab ? 'sel' : '', label);
      t.onclick = () => this.h.onTab(id);
      tabs.append(t);
    }
    body.append(tabs, p);

    if (tab === 'upgrades') {
      const grid = el('div', 'shopgrid');
      for (const it of items) {
        if (it.lockedRuns > 0 || it.lockedTitle) {
          const c = el('div', 'card locked stagger');
          c.style.setProperty('--i', String(seq++));
          const when = it.lockedTitle ? tf("Unlocks when you're {title}", { title: tr(it.lockedTitle) }) : it.lockedRuns > 1 ? tf('Unlocks in {n} launches', { n: it.lockedRuns }) : tr('Unlocks in 1 launch');
          c.append(el('div', 'ic', '🔒'), el('div', 'nm ol', 'Coming soon'), el('div', 'ds', when));
          grid.append(c);
          continue;
        }
        const c = el('div', `card stagger${it.def.id === this.boughtId ? ' bought' : ''}`);
        c.style.setProperty('--i', String(seq++));
        const head = el('div', 'head');
        head.append(el('div', 'ic', it.def.icon));
        c.append(head, el('div', 'nm', it.def.name), el('div', 'ds', it.def.desc));
        const lvl = el('div', 'lvl', tf('Lv {n}', { n: it.level }));
        const pips = el('div', 'pips');
        for (let i = 0; i < MAX_LEVEL; i++) pips.append(el('span', i < it.level ? 'on' : ''));
        lvl.append(pips);
        c.append(lvl);
        const maxed = it.level >= MAX_LEVEL;
        const b = el('button', maxed ? 'gold' : '', maxed ? 'MAX' : money(it.cost));
        b.disabled = maxed || !it.affordable;
        b.onclick = () => {
          this.boughtId = it.def.id;
          this.h.onBuy(it.def.id);
          this.boughtId = null;
        };
        c.append(b);
        grid.append(c);
      }
      p.append(grid);
      if (this.adsOff) {
        if (this.adsOffNote) p.append(el('div', 'hint', this.adsOffNote));
      } else {
        // "Out of cash" moment (CrazyGames' best-converting rewarded placement): when an upgrade is only a little out
        // of reach and the crate is ready, say so. Only when the crate's smallest prize covers the gap, so it's true.
        const near = items
          .filter((it) => !it.lockedRuns && !it.lockedTitle && it.level < MAX_LEVEL && it.short > 0 && it.short <= crateReward * 0.6)
          .sort((a, b) => a.short - b.short)[0];
        if (near && crateSeconds <= 0) {
          p.append(el('div', 'hint crate-hint', `${near.def.icon} ${tf('Only {cash} short of {name}! Any crate covers it.', { cash: money(near.short), name: tr(near.def.name) })}`));
        }
        const crate = el('button', 'crate orange');
        const setCrate = (sec: number) => {
          if (sec <= 0) {
            crate.disabled = false;
            crate.innerHTML = `📦 ${tf('MYSTERY CRATE: {a} to {b}', { a: money(crateReward * 0.6), b: money(crateReward * 5) })} <span class="adtag">▶ ${tr('AD')}</span>`;
          } else {
            crate.disabled = true;
            crate.textContent = tf('📦 Next mystery crate in {n}s', { n: Math.ceil(sec) });
          }
        };
        setCrate(crateSeconds);
        if (crateSeconds > 0) {
          const end = performance.now() + crateSeconds * 1000;
          this.crateTimer = window.setInterval(() => {
            const left = (end - performance.now()) / 1000;
            setCrate(left);
            if (left <= 0) window.clearInterval(this.crateTimer);
          }, 1000);
        }
        crate.onclick = () => this.h.onCrate();
        p.append(crate);
      }
    } else if (tab === 'top' && top) {
      this.renderBoard(p, top);
    } else if (tab === 'gear') {
      this.renderGear(p, wd);
    } else {
      const top = el('div', 'wardtop');
      this.preview = el('canvas', 'preview slim');
      const swatches = el('div', 'swatchcol wardswatches');
      const row = (label: string, colors: string[], sel: number, on: (i: number) => void) => {
        const r = el('div', 'swatches');
        r.append(el('span', 'lbl ol', label));
        colors.forEach((c, i) => {
          const b = el('button', i === sel ? 'sw sel' : 'sw');
          b.style.background = c;
          b.setAttribute('aria-label', `${label} ${i + 1}`);
          b.onclick = () => on(i);
          r.append(b);
        });
        return r;
      };
      // Guy / Gal toggle.
      const bodyRow = el('div', 'swatches bodyrow');
      for (const [b, label] of [['guy', '🙋‍♂️ Guy'], ['gal', '🙋‍♀️ Gal']] as [BodyId, string][]) {
        const btn = el('button', wd.body === b ? 'bodybtn sel' : 'bodybtn', tr(label));
        btn.onclick = () => this.h.onBody(b);
        bodyRow.append(btn);
      }
      swatches.append(bodyRow, row('Skin', SKINS, wd.skin, (i) => this.h.onSkin(i)), row('Hair', HAIRS, wd.hair, (i) => this.h.onHair(i)));
      // Only the small preview stays pinned; the swatches scroll away with the rest.
      top.append(this.preview);
      p.append(top, swatches);

      // Hairstyles: a tile per style with the player's own head drawn in it (main.ts paints the canvases).
      p.append(el('div', 'sect ol', tr('💇 HAIRSTYLES · free, mix and match')));
      const hairGrid = el('div', 'hairgrid');
      this.hairIcons.clear();
      for (const hs of HAIR_STYLES) {
        const b = el('button', hs.id === wd.hairStyle ? 'hairtile sel' : 'hairtile');
        const c = el('canvas', 'hairicon');
        this.hairIcons.set(hs.id, c);
        b.append(c, el('span', 'hn', tr(hs.name)));
        b.setAttribute('aria-label', tr(hs.name));
        b.onclick = () => this.h.onHairStyle(hs.id);
        hairGrid.append(b);
      }
      p.append(hairGrid);

      const section = (title: string) => p.append(el('div', 'sect ol', title));
      section('🎁 MYSTERY GIFTS · found in flight, never sold');
      const pct = (r: Rarity) => Math.round(GIFT_ODDS[r] * 100);
      p.append(el('div', 'giftodds', tf('Odds: Common {a}% · Rare {b}% · Legendary {c}% · never a duplicate', { a: pct('common'), b: pct('rare'), c: pct('legendary') })));
      if (wd.giftsToOpen > 0) {
        const open = el('button', 'big gold cta giftopen', tf('🎁 OPEN GIFT ({n})', { n: wd.giftsToOpen }));
        open.onclick = () => this.h.onOpenGift();
        const r = el('div', 'btnrow');
        r.append(open);
        p.append(r);
      }
      const gg = el('div', 'wardgrid gear');
      if (wd.noTrail !== null) gg.append(this.gearItem(wd, 'none', tr('No trail'), '', wd.noTrail, true, 0, '', 'Using', () => this.h.onGift('trail', 'none')));
      for (const g of wd.gifts) {
        const kindLabel = g.item.kind === 'hat' ? 'Hat' : g.item.kind === 'outfit' ? 'Outfit' : 'Trail';
        const b = this.gearItem(wd, g.item.id, `${g.item.icon} ${tr(g.item.name)}`, tr(kindLabel), g.selected, g.owned, 0, `🎁 ${tr(RARITY_NAME[g.item.rarity])}`, g.item.kind === 'trail' ? 'Using' : 'Wearing', () => this.h.onGift(g.item.kind, g.item.id));
        b.classList.add(`rar-${g.item.rarity}`);
        gg.append(b);
      }
      p.append(gg);
      section('CHARACTERS · each has a small perk');
      const cg = el('div', 'wardgrid gear');
      for (const c of wd.chars) cg.append(this.gearItem(wd, c.def.id, c.def.name, c.def.desc, c.def.id === wd.char, c.owned, c.def.cost, wd.rank < c.def.rank ? `🔒 ${tr(wd.rankTitles[c.def.rank])}` : '', 'Playing', () => this.h.onChar(c.def.id)));
      p.append(cg);
      section('OUTFITS · tap to try on');
      const og = el('div', 'wardgrid');
      for (const o of wd.outfits.filter((x) => !x.def.feat && !x.def.gift)) og.append(this.gearItem(wd, o.def.id, o.def.name, '', o.def.id === wd.outfit, o.owned, o.def.cost, '', 'Wearing', () => this.h.onOutfit(o.def.id)));
      p.append(og);
      section('✨ EXCLUSIVE · only earned by crazy feats');
      const xg = el('div', 'wardgrid gear');
      for (const o of wd.outfits.filter((x) => x.def.feat)) {
        const b = this.gearItem(wd, o.def.id, o.def.name, '', o.def.id === wd.outfit, o.owned, 0, o.lock, 'Wearing', () => this.h.onOutfit(o.def.id));
        b.classList.add('excl');
        xg.append(b);
      }
      p.append(xg);
      section('HATS · earned by distance');
      const hg = el('div', 'wardgrid');
      for (const h of wd.hats) hg.append(this.gearItem(wd, h.id, HAT_NAMES[h.id], '', h.id === wd.hat, h.owned, 0, h.owned ? '' : h.lock, 'Wearing', () => this.h.onHat(h.id)));
      p.append(hg);
    }

    const launch = el('button', 'big blue cta', 'BACK TO YEETING ▶');
    launch.onclick = () => this.h.onCloseShop();
    const row = el('div', 'btnrow shopfoot');
    row.append(launch);
    body.append(row);
    w.append(modal);
    p.scrollTop = fresh ? 0 : scrollTop;
    w.classList.remove('hidden');
  }

  /**
   * One cosmetic/gear button. Not owned: the first tap previews it ("👀 Try"), the second buys it.
   * Locked items can still be previewed, never bought.
   */
  private gearItem(wd: WardrobeData, id: string, name: string, desc: string, selected: boolean, owned: boolean, price: number, lockText: string, usingLabel: string, on: () => void): HTMLButtonElement {
    const trying = !owned && wd.trying === id;
    const b = el('button', `ward${selected ? ' sel' : ''}${trying ? ' buy try' : ''}${!owned && !trying ? ' peek' : ''}`);
    b.append(el('div', 'nm', name));
    if (desc) b.append(el('div', 'ds', desc));
    if (owned) b.append(el('div', 'pr', selected ? `✔ ${tr(usingLabel)}` : 'Use'));
    else if (lockText) b.append(el('div', 'pr', trying ? `👀 ${lockText}` : lockText));
    else if (trying) {
      b.append(el('div', 'pr', price > wd.cash ? tf('Need {cash}', { cash: money(price) }) : tf('BUY {cash}', { cash: money(price) })));
      b.disabled = price > wd.cash;
    } else b.append(el('div', 'pr', tf('👀 Try · {cash}', { cash: money(price) })));
    b.onclick = on;
    return b;
  }

  private renderGear(p: HTMLElement, wd: WardrobeData): void {
    const top = el('div', 'wardtop');
    this.preview = el('canvas', 'preview wide');
    const t = wd.launchers.find((l) => l.def.id === wd.trying) ?? wd.rides.find((r) => r.def.id === wd.trying);
    const info = el('div', 'gearinfo ol', t ? tf('👀 Trying: {name}', { name: tr(t.def.name) }) : 'Tap any gear to try it before you buy');
    top.append(this.preview, info);
    p.append(top);
    const lockFor = (rank: number) => (wd.rank < rank ? `🔒 ${tr(wd.rankTitles[rank])}` : '');
    p.append(el('div', 'sect ol', 'LAUNCHERS · kept when promoted'));
    const lg = el('div', 'wardgrid gear');
    for (const l of wd.launchers) lg.append(this.gearItem(wd, l.def.id, `${l.def.icon} ${tr(l.def.name)}`, l.def.desc, l.def.id === wd.launcher, l.owned, l.def.cost, lockFor(l.def.rank), 'Using', () => this.h.onLauncher(l.def.id)));
    p.append(lg);
    p.append(el('div', 'sect ol', 'RIDES · bonuses work until a hard landing knocks you off'));
    const rg = el('div', 'wardgrid gear');
    for (const r of wd.rides) rg.append(this.gearItem(wd, r.def.id, r.def.name, r.def.desc, r.def.id === wd.ride, r.owned, r.def.cost, lockFor(r.def.rank), 'Riding', () => this.h.onRide(r.def.id)));
    p.append(rg);
  }

  private renderBoard(p: HTMLElement, t: TopData): void {
    const seg = el('div', 'seg');
    for (const [kind, label] of [
      ['week', 'This week'],
      ['all', 'All time'],
    ] as ['week' | 'all', string][]) {
      const b = el('button', kind === t.kind ? 'sel' : '', label);
      b.onclick = () => this.h.onBoardKind(kind);
      seg.append(b);
    }
    p.append(seg);

    let info = t.myName ? tf('You play as {name}', { name: t.myName }) : tr('Finish a run to get on the board!');
    if (t.kind === 'week' && t.resetsAt) {
      const h = Math.max(0, Math.round((t.resetsAt - Date.now()) / 3600_000));
      info += ' · ' + (h >= 48 ? tf('new week in {n} days', { n: Math.round(h / 24) }) : tf('new week in {n} h', { n: h }));
    }
    p.append(el('div', 'lbinfo', info));

    const list = el('div', 'lblist');
    if (t.state === 'loading') list.append(el('div', 'lbmsg', 'Loading…'));
    else if (t.state === 'offline') list.append(el('div', 'lbmsg', "The leaderboard can't be reached right now. Your best run is sent when it's back."));
    else if (t.rows.length === 0) list.append(el('div', 'lbmsg', 'Nobody on the board yet. Be the first!'));
    else {
      const medal = ['🥇', '🥈', '🥉'];
      const row = (rank: number, name: string, score: number, me: boolean, i: number, topPct = 0) => {
        const r = el('div', `lbrow${me ? ' me' : ''}${rank <= 3 ? ' podium' : ''}`);
        r.style.setProperty('--i', String(i));
        r.append(el('span', topPct ? 'rk pct' : 'rk', topPct ? (topPct <= 50 ? tf('Top {n}%', { n: topPct }) : `~#${rank >= 1000 ? `${(rank / 1000).toFixed(rank >= 10000 ? 0 : 1)}k` : rank}`) : rank <= 3 ? medal[rank - 1] : `#${rank}`), el('span', 'nm', me ? tf('{name} (you)', { name }) : name), el('span', 'sc', `${score.toLocaleString('en-US')} m`));
        return r;
      };
      t.rows.forEach((r, i) => list.append(row(r.rank, r.name, r.score, r.me, i)));
      if (t.me && !t.rows.some((r) => r.me)) {
        list.append(el('div', 'lbgap', '• • •'), row(t.me.rank, t.myName || tr('You'), t.me.best, true, t.rows.length, t.me.approx ? (t.me.top ?? 0) : 0));
      }
      list.append(el('div', 'lbtotal', tf(`{n} player${t.total === 1 ? '' : 's'} ${t.kind === 'week' ? 'this week' : 'all time'}`, { n: t.total.toLocaleString('en-US') })));
    }
    p.append(list);

    const priv = el('div', 'lbpriv', 'Your name and best distance are shown to other players. ');
    const a = el('a', '', 'Privacy');
    a.href = t.privacyUrl;
    a.target = '_blank';
    a.rel = 'noopener';
    priv.append(a);
    p.append(priv);
  }

  hideShop(): void {
    this.shopOpen = false;
    this.shopShownTab = null;
    window.clearInterval(this.crateTimer);
    this.preview = null;
    this.hairIcons.clear();
    this.shopWrap.classList.add('hidden');
    this.shopWrap.innerHTML = '';
  }

  /** Anticipation reveal: shake, pop, count-up, then wait for a tap. Resolves when collected. */
  reveal(o: RevealOptions): Promise<void> {
    return new Promise((resolve) => {
      const { wrap, body } = shell(o.title, o.tierClass === 'jackpot' ? 'red' : 'gold', true);
      wrap.classList.add('reveal');
      const pz = prize(o.icon);
      pz.icon.classList.add('shaking');
      const tier = el('div', `tier ol ${o.tierClass}`, '');
      const amt = el('div', 'amount', '?');
      const btn = el('button', 'big cta hidden', 'COLLECT');
      body.append(pz.box, tier, amt);
      const row = el('div', 'btnrow');
      row.append(btn);
      body.append(row);
      this.root.append(wrap);
      let ticks = 0;
      const tickTimer = window.setInterval(() => o.onTick(ticks++), 120);
      window.setTimeout(() => {
        window.clearInterval(tickTimer);
        pz.icon.classList.remove('shaking');
        pz.icon.classList.add('popped');
        pz.icon.textContent = o.tierClass === 'jackpot' ? '💰' : o.tierClass === 'rare' ? '💎' : '💵';
        tier.textContent = tr(o.tier);
        o.onPop();
        const t0 = performance.now();
        const count = () => {
          const k = Math.min(1, (performance.now() - t0) / 700);
          amt.textContent = `+${money(o.amount * (1 - Math.pow(1 - k, 3)))}`;
          if (k < 1) requestAnimationFrame(count);
          else {
            amt.classList.add('done');
            btn.classList.remove('hidden');
          }
        };
        count();
      }, 1050);
      btn.onclick = () => {
        wrap.remove();
        resolve();
      };
    });
  }

  /** Mystery Gift reveal: the box shakes (longer for rarer items), pops, and shows the item. Resolves true for "WEAR IT". */
  giftReveal(o: { icon: string; name: string; kind: GiftItem['kind']; rarity: Rarity; onTick(i: number): void; onPop(): void }): Promise<boolean> {
    return new Promise((resolve) => {
      const { wrap, body } = shell('🎁 MYSTERY GIFT', o.rarity === 'legendary' ? 'red' : o.rarity === 'rare' ? 'blue' : 'gold', true);
      wrap.classList.add('reveal');
      const pz = prize('🎁');
      pz.icon.classList.add('shaking');
      const tier = el('div', `tier ol ${o.rarity === 'legendary' ? 'jackpot' : o.rarity}`, '');
      const name = el('div', 'giftname ol', '?');
      const kind = el('div', 'sub', '');
      const row = el('div', 'btnrow hidden');
      const wear = el('button', 'big cta', 'WEAR IT!');
      const ok = el('button', 'big blue', 'NICE!');
      row.append(wear, ok);
      body.append(pz.box, tier, name, kind, row);
      this.root.append(wrap);
      let ticks = 0;
      const tickTimer = window.setInterval(() => o.onTick(ticks++), 120);
      window.setTimeout(() => {
        window.clearInterval(tickTimer);
        pz.icon.classList.remove('shaking');
        pz.icon.classList.add('popped');
        pz.icon.textContent = o.icon;
        tier.textContent = tr(o.rarity === 'legendary' ? 'LEGENDARY!!' : o.rarity === 'rare' ? 'RARE!' : 'COMMON');
        name.textContent = tr(o.name);
        kind.textContent = tr(o.kind === 'hat' ? 'New hat' : o.kind === 'outfit' ? 'New outfit' : 'New trail: it streams behind you in flight');
        o.onPop();
        row.classList.remove('hidden');
      }, o.rarity === 'legendary' ? 1700 : o.rarity === 'rare' ? 1350 : 1050);
      const done = (v: boolean) => {
        wrap.remove();
        resolve(v);
      };
      wear.onclick = () => done(true);
      ok.onclick = () => done(false);
    });
  }

  /** Summary banner: an unopened Mystery Gift, opened with a tap. */
  addSummaryGift(n: number, onOpen: () => void): void {
    if (!this.summaryOpen) return;
    const p = this.summaryWrap.querySelector('.panel');
    const well = p?.querySelector('.well');
    if (!p || !well) return;
    p.querySelector('.giftbanner')?.remove();
    const b = el('button', 'rankbanner giftbanner pop-in');
    b.append(el('span', 'ni', '🎁'), el('span', 'ol', n > 1 ? tf('{n} MYSTERY GIFTS!', { n }) : tr('You found a MYSTERY GIFT!')), el('span', 'go', 'OPEN ▶'));
    b.onclick = () => {
      b.remove();
      onOpen();
    };
    p.insertBefore(b, well);
  }

  /** Daily Paycheck envelope: shows the 7-day streak track, resolves on OPEN (a user gesture, so audio can play). */
  dailyOffer(day: number, streak: number, savers: number, saved: number): Promise<void> {
    return new Promise((resolve) => {
      const { wrap, body } = shell('🗓️ DAILY PAYCHECK', 'green', true);
      wrap.classList.add('reveal');
      body.append(prize('✉️').box);
      const track = el('div', 'streak cal');
      for (let i = 1; i <= 7; i++) {
        const r = DAY_REWARDS[i - 1];
        const d = el('span', i < day ? 'done' : i === day ? 'today' : '');
        d.append(el('b', '', tf('Day {n}', { n: i })), el('i', '', i < day ? '✔' : r.icon));
        track.append(d);
      }
      body.append(track, el('div', 'sub', tf('🔥 {n}-day streak · Today: {reward}', { n: streak, reward: tr(DAY_REWARDS[day - 1].text) })));
      if (saved) body.append(el('div', 'sub saver', saved === 1 ? tr('🤒 You missed a day, so a Sick Day saved your streak!') : tf('🤒 You missed {n} days, so Sick Days saved your streak!', { n: saved })));
      body.append(el('div', 'sub small', savers ? tf('🤒 Sick Days: {n} (they cover a missed day)', { n: savers }) : '🤒 Reach Day 7 to earn a Sick Day (covers a missed day)'));
      const btn = el('button', 'big gold cta', 'OPEN');
      btn.onclick = () => {
        audioJuice.unlock();
        wrap.remove();
        resolve();
      };
      const row = el('div', 'btnrow');
      row.append(btn);
      body.append(row);
      this.root.append(wrap);
    });
  }

  /** Build choice: two perk cards, resolves with the picked one. */
  perkChoice(zoneName: string, options: PerkDef[]): Promise<PerkDef> {
    return new Promise((resolve) => {
      const { wrap, body } = shell(`🎁 ${tr(zoneName)}!`, 'red');
      wrap.classList.add('reveal');
      body.append(el('div', 'sub', 'New zone bonus! Pick ONE perk. It lasts forever.'));
      const row = el('div', 'perks');
      for (const o of options) {
        const b = el('button', 'perk stagger');
        b.style.setProperty('--i', String(row.childElementCount + 1));
        b.append(el('div', 'ic', o.icon), el('div', 'nm', o.name), el('div', 'ds', o.desc));
        b.onclick = () => {
          wrap.remove();
          resolve(o);
        };
        row.append(b);
      }
      body.append(row);
      this.root.append(wrap);
    });
  }

  /** Promotion offer: what resets, what you keep, what you gain. Resolves true to accept. */
  promotionOffer(d: PromotionData): Promise<boolean> {
    return new Promise((resolve) => {
      const { wrap, body } = shell('PROMOTION!', 'green', true);
      wrap.classList.add('reveal');
      const pz = prize(d.toIcon);
      body.append(pz.box, el('div', 'tier ol rare', `${tr(d.fromTitle)} → ${tr(d.toTitle)}`));
      const list = el('div', 'promolist');
      const line = (icon: string, text: string, cls = '') => {
        const n = el('div', `note ol stagger ${cls}`);
        n.style.setProperty('--i', String(list.childElementCount + 1));
        n.append(el('span', 'ni', icon), el('span', '', text));
        list.append(n);
      };
      line('💰', tf('Salary ×{n} cash, forever', { n: d.pay }), 'hot');
      line('✈️', tf('Company Jet: {n}% less air drag', { n: Math.round(d.dragCut * 100) }), 'hot');
      if (d.goalName) line('🎯', tf('Next goal: {zone} ({d} m)', { zone: tr(d.goalName), d: d.goalDist.toLocaleString('en-US') }));
      line('🔄', 'Back to Monday: cash and upgrades reset');
      line('🎩', 'You keep hats, outfits, rides, perks and your record');
      body.append(list);
      const row = el('div', 'btnrow');
      const yes = el('button', 'big cta', 'PROMOTE ME!');
      const no = el('button', 'big blue', 'Not yet');
      yes.onclick = () => {
        wrap.remove();
        resolve(true);
      };
      no.onclick = () => {
        wrap.remove();
        resolve(false);
      };
      row.append(yes, no);
      body.append(row);
      this.root.append(wrap);
    });
  }

  /** Language picker: each language in its own words. Picking one saves it and reloads the game. */
  private langMenu(): void {
    const { wrap, body } = shell('🌐', 'blue', true);
    const list = el('div', 'langlist');
    for (const code of LANGS) {
      const b = el('button', code === lang ? 'gold' : 'blue');
      b.textContent = (code === lang ? '✔ ' : '') + LANG_NAMES[code];
      b.onclick = () => {
        wrap.remove();
        if (code !== lang) this.h.onLang(code);
      };
      list.append(b);
    }
    body.append(list);
    wrap.addEventListener('pointerdown', (e) => {
      if (e.target === wrap) wrap.remove();
    });
    this.root.append(wrap);
  }

  private thingEl: HTMLDivElement | null = null;
  /** Where the "what's this?" card is (px), null when there is none: the compliment banner keeps off it. */
  get thingBox(): DOMRect | null {
    return this.thingEl ? this.thingEl.getBoundingClientRect() : null;
  }
  /** "What's this?" corner card for something the player meets for the first time. Never blocks play. */
  thingCard(icon: string, name: string, desc: string, low: boolean): void {
    this.thingEl?.remove();
    const card = el('div', low ? 'thing still' : 'thing');
    const head = el('div', 'thead');
    const txt = el('div');
    txt.append(el('span', 'tag', 'New thing!'), el('div', 'tname ol', name));
    head.append(el('div', 'ticon', icon), txt);
    card.append(head, el('div', 'tdesc', desc));
    this.root.append(card);
    this.thingEl = card;
    window.setTimeout(() => {
      card.remove();
      if (this.thingEl === card) this.thingEl = null;
    }, 8000);
  }

  /** latest = only the newest of these matters (you're in TUESDAY now): it takes the place of older notices. */
  toast(text: string, latest = false): void {
    if (this.toastNow?.textContent === text || this.toastQueue.includes(text)) return;
    // Browsing the shop: show the latest tap at once. Otherwise they line up and each gets its reading time.
    if (this.shopOpen || latest) {
      this.toastQueue = [];
      this.endToast();
    }
    this.toastQueue.push(text);
    if (this.toastQueue.length > 3) this.toastQueue.shift();
    if (!this.toastNow) {
      window.clearTimeout(this.toastTimer);
      this.nextToast();
    }
  }

  private toastQueue: string[] = [];
  private toastNow: HTMLDivElement | null = null;
  private toastTimer = 0;
  private endToast(): void {
    window.clearTimeout(this.toastTimer);
    this.toastNow?.remove();
    this.toastNow = null;
  }
  private nextToast(): void {
    this.endToast();
    // A window the player has to answer (gift, crate, zone bonus) is open: wait until it's closed.
    const open = [...this.root.querySelectorAll(':scope > .panelwrap:not(.hidden)')].some((w) => w !== this.shopWrap && w !== this.summaryWrap);
    if (open && this.toastQueue.length) {
      this.toastTimer = window.setTimeout(() => this.nextToast(), 300);
      return;
    }
    const text = this.toastQueue.shift();
    if (!text) return;
    const t = el('div', 'toast', text);
    const ms = Math.max(2400, Math.min(4600, 1500 + text.length * 60));
    t.style.animationDuration = `${ms}ms`;
    this.root.append(t);
    this.toastNow = t;
    this.toastTimer = window.setTimeout(() => this.nextToast(), ms);
  }
}
