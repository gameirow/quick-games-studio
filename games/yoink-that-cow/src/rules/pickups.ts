/** Coins and power-ups: when they come, how long they stay, what they give. No pictures: tested with Node. */
import { PICKUP as P } from '../tuning.ts';

export type Power = 'clock' | 'bell' | 'hay' | 'gold';
export interface Spawn { id: number; kind: 'coin' | Power; /** Coins: which line, and the place in it, 0 to 4. */ line: number; slot: number; /** Seconds left. */ life: number }
export type Effect = { kind: 'coin'; pay: number } | { kind: 'clock'; seconds: number } | { kind: 'bell'; seconds: number } | { kind: 'hay'; radius: number } | { kind: 'gold'; times: number };

export interface PickupOpts { goldBonus?: number; lifeBonus?: number; coinMult?: number }
export class Pickups {
  /** Everything in the field now. */ readonly live: Spawn[] = [];
  /** Money from coins, and how many were grabbed. */ coins = 0; grabbed = 0;
  private t = 0; private id = 0; private nextPower: number = P.first; private nextLine: number = P.coinFirst; private lines = 0; private taken: number[] = [];
  private last: Power | null = null; private clocks = 0; private slot = 0; private goldSlot: number; private rand: () => number; private lifeBonus: number; private coinMult: number;
  /** Golden animals come in about one round of three, as the 2nd or 3rd power-up (boosted by Lucky Shoe). */
  constructor(rand: () => number, opts: PickupOpts = {}) {
    this.rand = rand;
    this.lifeBonus = Math.max(0, opts.lifeBonus ?? 0);
    this.coinMult = Math.max(1, opts.coinMult ?? 1);
    const goldChance = Math.min(0.85, P.gold + Math.max(0, opts.goldBonus ?? 0));
    this.goldSlot = rand() < goldChance ? 1 + Math.floor(rand() * 2) : -1;
  }
  tick(dt: number): Spawn[] {
    this.t += dt; const out: Spawn[] = [], t = this.t + 1e-9;
    for (let i = this.live.length - 1; i >= 0; i--) if ((this.live[i].life -= dt) <= 1e-9) this.live.splice(i, 1);
    if (t >= this.nextLine) { const line = this.lines++; this.taken[line] = 0; for (let slot = 0; slot < P.line; slot++) out.push({ id: ++this.id, kind: 'coin', line, slot, life: P.coinLife }); this.nextLine += P.coinEvery; }
    if (t >= this.nextPower) { const kind = this.pick(); this.last = kind; if (kind === 'clock') this.clocks++; out.push({ id: ++this.id, kind, line: -1, slot: 0, life: P.life + this.lifeBonus }); this.nextPower += P.gap[0] + this.rand() * (P.gap[1] - P.gap[0]); }
    this.live.push(...out); return out;
  }
  private pick(): Power {
    if (this.slot++ === this.goldSlot) return 'gold';
    const pool = (['clock', 'bell', 'hay'] as const).filter((k) => k !== this.last && (k !== 'clock' || this.clocks < P.clocks)); return pool[Math.min(pool.length - 1, Math.floor(this.rand() * pool.length))];
  }
  /** It was hit. null: it was gone already. */
  take(id: number): Effect | null {
    const i = this.live.findIndex((s) => s.id === id); if (i < 0) return null; const s = this.live.splice(i, 1)[0];
    switch (s.kind) {
      case 'coin': { const raw = P.coin + (++this.taken[s.line] === P.line ? P.lineBonus : 0), pay = Math.round(raw * this.coinMult); this.coins += pay; this.grabbed++; return { kind: 'coin', pay }; }
      case 'clock': return { kind: 'clock', seconds: P.clock };
      case 'bell': return { kind: 'bell', seconds: P.bell };
      case 'hay': return { kind: 'hay', radius: P.hay };
      default: return { kind: 'gold', times: P.goldTimes };
    }
  }
}
