/** The round itself: clock, orders, streak and prices. No pictures, no sound: tested with Node. */
export type Kind = 'chicken' | 'pig' | 'cow' | 'giraffe' | 'skunk' | 'goat' | 'bull' | 'alien' | 'reindeer' | 'polar' | 'seal' | 'penguin' | 'yeti'
  | 'zebra' | 'ostrich' | 'elephant' | 'lion' | 'monkey' | 'babydino' | 'trike' | 'longneck' | 'trex' | 'pigeon' | 'keeper' | 'toad' | 'gator' | 'bat' | 'ghost';
export interface Item { kind: Kind; need: number; got: number; /** Right ones still flying. */ air: number }
export interface Landed { right: boolean; pay: number; orderDone: boolean; bonusTime: number; head?: boolean; fever?: boolean; feverStart?: boolean; speedOrder?: boolean; buzzer?: boolean }
export const CLOCK = { start: 60, max: 90, penalty: 5 };
export const FEVER = { streak: 5, sec: 8, mult: 2 };
export const SNOOT_BONUS = 0.5;
export const SPEED_ORDER = { sec: 8.5, bonus: 40 };
export const BUZZER_BONUS = 50;
/** Every filled order pays the same: a prize that grew with each order made a lucky round worth several unlucky ones. */
export const ORDER_PRIZE = 60;
const PRICE: Partial<Record<Kind, number>> = { chicken: 10, pig: 15, cow: 20, giraffe: 40, penguin: 10, seal: 20, reindeer: 40,
  ostrich: 10, zebra: 20, elephant: 40, babydino: 10, trike: 20, longneck: 40, toad: 10, bat: 20, gator: 40 };
/** What a place's board asks for: its kinds, smallest first (the last, the biggest, is never asked for more than twice), and its first three orders. */
export interface Want { kinds: Kind[]; first: [Kind, number][][] }
export const FARM_WANT: Want = { kinds: ['chicken', 'cow', 'pig', 'giraffe'], first: [[['cow', 1], ['chicken', 1]], [['pig', 2], ['cow', 1]], [['giraffe', 1], ['chicken', 2]]] };

export class Round {
  clock = CLOCK.start; level = 1; order: Item[] = []; state: 'ready' | 'run' | 'over' = 'ready';
  right = 0; wrong = 0; done = 0; streak = 0; maxStreak = 0; /** Seconds left in Yoink Fever (1-tap, 2x cash). */ fever = 0;
  /** Earned with animals and with filled orders. */ animals = 0; orders = 0; byKind: Partial<Record<Kind, number>> = {};
  private orderAge = 0; private caught: Kind[] = []; private rand: () => number; private want: Want;
  /** start: seconds on the clock, more with the pocket watch; the clock's cap still holds. */
  constructor(rand: () => number, start: number = CLOCK.start, want: Want = FARM_WANT) { this.rand = rand; this.want = want; this.clock = Math.min(CLOCK.max, start); this.next(); }
  start(): void { if (this.state === 'ready') this.state = 'run'; }
  tick(dt: number): void {
    if (this.state !== 'run') return;
    this.orderAge += dt;
    if (this.fever > 0) this.fever = Math.max(0, this.fever - dt);
    this.clock = Math.max(0, this.clock - dt);
    if (this.clock <= 0 && !this.order.some((o) => o.air > 0)) this.state = 'over';
  }
  wants(k: Kind): boolean { return this.order.some((o) => o.kind === k && o.got + o.air < o.need); }
  /** It leaves the ground. True if the board wants it; pass that on to landed(). */
  yoinked(k: Kind): boolean { const o = this.state === 'run' ? this.order.find((q) => q.kind === k && q.got + q.air < q.need) : undefined; if (o) o.air++; return !!o; }
  landed(k: Kind, wanted: boolean, opts?: { head?: boolean }): Landed {
    const l: Landed = { right: false, pay: 0, orderDone: false, bonusTime: 0 }; if (this.state !== 'run') return l;
    if (!wanted) { this.wrong++; this.streak = 0; this.fever = 0; this.clock = Math.max(0, this.clock - CLOCK.penalty); return l; }
    const o = this.order.find((q) => q.kind === k && q.air > 0); if (!o) return l;
    o.air--; o.got++; this.caught.push(k); this.right++; this.byKind[k] = (this.byKind[k] ?? 0) + 1; l.right = true;
    const base = (PRICE[k] ?? 10) * (1 + Math.min(this.streak, 5) * 0.1);
    const headMult = opts?.head ? 1 + SNOOT_BONUS : 1;
    const inFever = this.fever > 0;
    const feverMult = inFever ? FEVER.mult : 1;
    l.pay = Math.round(base * headMult * feverMult);
    if (opts?.head) l.head = true;
    if (inFever) l.fever = true;
    if (this.clock <= 0) { l.pay += BUZZER_BONUS; l.buzzer = true; }
    this.animals += l.pay; this.streak++; if (this.streak > this.maxStreak) this.maxStreak = this.streak;
    if (this.streak % FEVER.streak === 0) { this.fever = FEVER.sec; l.feverStart = true; }
    if (this.order.every((q) => q.got >= q.need)) {
      const total = this.order.reduce((s, q) => s + q.need, 0), before = this.clock;
      const fast = this.orderAge > 0 && this.orderAge <= SPEED_ORDER.sec;
      const prize = ORDER_PRIZE + (fast ? SPEED_ORDER.bonus : 0);
      this.addTime(Math.max(4, Math.round(2 + total * 2.3 - Math.min(5, this.level * 0.4))));
      l.orderDone = true; l.bonusTime = this.clock - before; l.speedOrder = fast; l.pay += prize; this.orders += prize; this.done++; this.level++; this.next();
    }
    return l;
  }
  /** Throws up to n catches of this order out of the pen, the latest first. The board wants them again. */
  knockOut(n: number): Kind[] { const gone = this.caught.splice(Math.max(0, this.caught.length - n)).reverse(); for (const k of gone) this.order.find((o) => o.kind === k && o.got > 0)!.got--; return gone; }
  missed(): void { this.streak = 0; this.fever = 0; }
  addTime(s: number): void { if (this.state !== 'over') this.clock = Math.min(CLOCK.max, this.clock + s); }

  private next(): void {
    const n = this.level, plan = new Map<Kind, number>(this.want.first[n - 1] ?? []), pick = <A>(a: A[]) => a[Math.min(a.length - 1, Math.floor(this.rand() * a.length))]; this.caught = []; this.orderAge = 0;
    if (!plan.size) {
      const total = Math.min(6, 2 + Math.floor(n / 2)), pool = [...this.want.kinds], kinds: Kind[] = [], many = this.rand() < 0.5 && total < 5 ? 2 : 3; while (kinds.length < many) kinds.push(...pool.splice(pool.indexOf(pick(pool)), 1));
      for (let i = 0; i < total; i++) { const k = i < kinds.length ? kinds[i] : pick(kinds.filter((q) => (plan.get(q) ?? 0) < (q === this.want.kinds[this.want.kinds.length - 1] ? 2 : 3))); plan.set(k, (plan.get(k) ?? 0) + 1); }
    }
    this.order = [...plan].map(([kind, need]) => ({ kind, need, got: 0, air: 0 }));
  }
}
