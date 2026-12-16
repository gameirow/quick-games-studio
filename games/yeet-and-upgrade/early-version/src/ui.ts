/** DOM overlay: HUD, run summary and upgrade shop. Pure view; game logic lives in main.ts. */
import { HAT_NAMES, MAX_LEVEL, type HatId, type UpgradeDef, type UpgradeId } from './config.ts';
import type { Payout } from './sim.ts';

export interface SummaryData {
  distance: number;
  height: number;
  coins: number;
  payout: Payout;
  record: boolean;
  caption: string;
  unlocks: string[];
  victory: boolean;
  offerDouble: boolean;
}

export interface ShopItem {
  def: UpgradeDef;
  level: number;
  cost: number;
  affordable: boolean;
}

export interface UIHandlers {
  onMute(): void;
  onShop(): void;
  onCoffee(): void;
  onClaim(double: boolean): void;
  onBuy(id: UpgradeId): void;
  onHat(id: HatId): void;
  onCrate(): void;
  onCloseShop(): void;
}

export function money(n: number): string {
  if (n >= 1e6) return `$${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
  if (n >= 1e4) return `$${(n / 1e3).toFixed(n >= 1e5 ? 0 : 1)}K`;
  return `$${Math.round(n).toLocaleString('en-US')}`;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

export class UI {
  private readonly h: UIHandlers;
  private readonly cashEl: HTMLDivElement;
  private readonly muteBtn: HTMLButtonElement;
  private readonly shopBtn: HTMLButtonElement;
  private readonly shopBadge: HTMLSpanElement;
  private readonly bottom: HTMLDivElement;
  private readonly unlockLabel: HTMLSpanElement;
  private readonly unlockVal: HTMLSpanElement;
  private readonly unlockFill: HTMLDivElement;
  private readonly coffeeBtn: HTMLButtonElement;
  private readonly titleEl: HTMLDivElement;
  private readonly summaryWrap: HTMLDivElement;
  private readonly shopWrap: HTMLDivElement;
  private readonly root: HTMLElement;
  summaryOpen = false;
  shopOpen = false;

  constructor(root: HTMLElement, handlers: UIHandlers) {
    this.root = root;
    this.h = handlers;

    const top = el('div', 'topbar');
    this.cashEl = el('div', 'cash', '$0');
    this.shopBtn = el('button', 'shopbtn', '🛒 UPGRADES');
    this.shopBadge = el('span', 'badge hidden', '!');
    this.shopBtn.appendChild(this.shopBadge);
    this.shopBtn.onclick = () => handlers.onShop();
    this.muteBtn = el('button', 'iconbtn', '🔊');
    this.muteBtn.setAttribute('aria-label', 'Toggle sound');
    this.muteBtn.onclick = () => handlers.onMute();
    top.append(this.cashEl, el('div', 'spacer'), this.shopBtn, this.muteBtn);

    this.bottom = el('div', 'bottombar');
    const unlock = el('div', 'unlock');
    const row = el('div', 'row');
    this.unlockLabel = el('span', '', 'Next unlock');
    this.unlockVal = el('span', '', '');
    row.append(this.unlockLabel, this.unlockVal);
    const bar = el('div', 'bar');
    this.unlockFill = el('div');
    bar.appendChild(this.unlockFill);
    unlock.append(row, bar);
    this.coffeeBtn = el('button', 'coffee hidden');
    this.coffeeBtn.onclick = () => handlers.onCoffee();
    this.bottom.append(this.coffeeBtn, unlock);

    this.titleEl = el('div', 'title');
    this.titleEl.append(el('h1', '', 'YEET & UPGRADE'), el('h2', '', 'Escape Monday!'));

    this.summaryWrap = el('div', 'panelwrap hidden');
    this.shopWrap = el('div', 'panelwrap hidden');
    this.shopWrap.addEventListener('pointerdown', (e) => {
      if (e.target === this.shopWrap) handlers.onCloseShop();
    });

    root.append(top, this.bottom, this.titleEl, this.summaryWrap, this.shopWrap);
  }

  setCash(n: number): void {
    this.cashEl.textContent = money(n);
  }

  setMuted(m: boolean): void {
    this.muteBtn.textContent = m ? '🔇' : '🔊';
  }

  setAimHud(visible: boolean): void {
    this.bottom.classList.toggle('hidden', !visible);
    this.shopBtn.classList.toggle('hidden', !visible);
  }

  setShopBadge(count: number): void {
    this.shopBadge.classList.toggle('hidden', count <= 0);
    this.shopBadge.textContent = String(count);
  }

  setUnlock(label: string, best: number, target: number, prev: number): void {
    if (!target) {
      this.unlockLabel.textContent = '🏆 You escaped Monday! Beat your record';
      this.unlockVal.textContent = `${Math.round(best)} m`;
      this.unlockFill.style.width = '100%';
      return;
    }
    this.unlockLabel.textContent = `Next: ${label}`;
    this.unlockVal.textContent = `${Math.round(best)} / ${target} m`;
    const p = Math.max(0, Math.min(1, (best - prev) / (target - prev)));
    this.unlockFill.style.width = `${(p * 100).toFixed(1)}%`;
  }

  setCoffee(state: 'hidden' | 'offer' | 'active'): void {
    this.coffeeBtn.classList.toggle('hidden', state === 'hidden');
    this.coffeeBtn.disabled = state === 'active';
    this.coffeeBtn.innerHTML =
      state === 'active' ? '☕ SUPER COFFEE READY! (+20% launch, +50% fuel)' : '☕ Super Coffee: +20% launch <span class="adtag">▶ AD</span>';
  }

  hideTitle(): void {
    this.titleEl.style.opacity = '0';
    window.setTimeout(() => this.titleEl.classList.add('hidden'), 450);
  }

  showSummary(d: SummaryData): void {
    this.summaryOpen = true;
    const w = this.summaryWrap;
    w.innerHTML = '';
    const p = el('div', 'panel');
    p.append(el('h3', '', d.victory ? '🎉 YOU REACHED THE WEEKEND! 🎉' : `${Math.round(d.distance)} m`));
    p.append(el('div', 'caption', d.victory ? 'Monday is officially cancelled.' : d.caption));
    if (d.record) p.append(el('div', 'record', '⭐ NEW RECORD! ⭐'));
    for (const u of d.unlocks) p.append(el('div', 'unlocked', `🔓 ${u}`));

    const stats = el('div', 'stats');
    const add = (k: string, v: string, cls = '') => {
      stats.append(el('span', cls, k), el('span', `v ${cls}`, v));
    };
    add(`Distance (${Math.round(d.distance)} m)`, money(d.payout.distanceCash));
    add(`Max height (${Math.round(d.height)} m)`, money(d.payout.heightCash));
    add(`Coins (${d.coins})`, money(d.payout.coinCash));
    add('Payday', money(d.payout.total), 'total');
    p.append(stats);

    const row = el('div', 'btnrow');
    const claim = el('button', 'btn-claim', `CLAIM ${money(d.payout.total)}`);
    claim.onclick = () => this.h.onClaim(false);
    row.append(claim);
    if (d.offerDouble) {
      const dbl = el('button', 'btn-double');
      dbl.innerHTML = `2× ${money(d.payout.total * 2)} <span class="adtag">▶ AD</span>`;
      dbl.onclick = () => {
        claim.disabled = true;
        dbl.disabled = true;
        this.h.onClaim(true);
      };
      row.append(dbl);
    }
    p.append(row, el('div', 'hint', 'Space / tap CLAIM to go again'));
    w.append(p);
    w.classList.remove('hidden');
  }

  hideSummary(): void {
    this.summaryOpen = false;
    this.summaryWrap.classList.add('hidden');
    this.summaryWrap.innerHTML = '';
  }

  renderShop(items: ShopItem[], hats: HatId[], currentHat: HatId, crateSeconds: number, crateReward: number): void {
    this.shopOpen = true;
    const w = this.shopWrap;
    const scrollTop = w.firstElementChild?.scrollTop ?? 0;
    w.innerHTML = '';
    const p = el('div', 'panel');
    p.append(el('h3', '', '🛒 Upgrades'));
    const grid = el('div', 'shopgrid');
    for (const it of items) {
      const c = el('div', 'card');
      c.append(el('div', 'ic', it.def.icon), el('div', 'nm', it.def.name), el('div', 'ds', it.def.desc));
      const pips = el('div', 'pips');
      for (let i = 0; i < MAX_LEVEL; i++) pips.append(el('span', i < it.level ? 'on' : ''));
      c.append(pips);
      const maxed = it.level >= MAX_LEVEL;
      const b = el('button', '', maxed ? 'MAX' : `Buy ${money(it.cost)}`);
      b.disabled = maxed || !it.affordable;
      b.onclick = () => this.h.onBuy(it.def.id);
      c.append(b);
      grid.append(c);
    }
    p.append(grid);

    const crate = el('button', 'crate');
    if (crateSeconds <= 0) {
      crate.innerHTML = `📦 Free Intern Crate: ${money(crateReward)} <span class="adtag">▶ AD</span>`;
    } else {
      crate.textContent = `📦 Next crate in ${Math.ceil(crateSeconds)}s`;
      crate.disabled = true;
    }
    crate.onclick = () => this.h.onCrate();
    p.append(crate);

    if (hats.length > 1) {
      p.append(el('div', 'hint', 'HATS'));
      const hr = el('div', 'hats');
      for (const id of hats) {
        const b = el('button', id === currentHat ? 'sel' : '', HAT_NAMES[id]);
        b.onclick = () => this.h.onHat(id);
        hr.append(b);
      }
      p.append(hr);
    }

    const launch = el('button', 'launch', 'BACK TO YEETING ▶');
    launch.onclick = () => this.h.onCloseShop();
    const row = el('div', 'btnrow');
    row.append(launch);
    p.append(row);
    w.append(p);
    p.scrollTop = scrollTop;
    w.classList.remove('hidden');
  }

  hideShop(): void {
    this.shopOpen = false;
    this.shopWrap.classList.add('hidden');
    this.shopWrap.innerHTML = '';
  }

  toast(text: string): void {
    const t = el('div', 'toast', text);
    this.root.append(t);
    window.setTimeout(() => t.remove(), 1900);
  }
}
