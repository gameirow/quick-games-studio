/**
 * Performance compliments. Skilful play fills a "hype" meter that drains over time; crossing each
 * tier shows a short banner. Praise is earned (tied to what the player just did), never random.
 * Kept fresh on purpose: few per flight, no quick repeats, and a new colour, spot, tilt and entrance each time.
 */
export interface Praise {
  text: string;
  sub: string;
  tier: number;
  color: string;
  age: number;
  /** How it comes in: pops, slides in from the right, or rises. */
  enter: 0 | 1 | 2;
  /** Resting angle (rad). */
  tilt: number;
  /** Where it sits: random 0..1 across the free space, and (once drawn) its box on screen. */
  across: number;
  box?: { x: number; y: number; w: number; h: number };
}

const WORDS: string[][] = [
  ['NICE!', 'SWEET!', 'COOL!', 'GREAT!', 'NEAT!', 'SMOOTH!'],
  ['AWESOME!', 'AMAZING!', 'SUPERB!', 'FANTASTIC!', 'BRILLIANT!', 'WICKED!'],
  ['INCREDIBLE!', 'OUTSTANDING!', 'SPECTACULAR!', 'PHENOMENAL!', 'MIND-BLOWING!'],
  ['LEGENDARY!', 'UNSTOPPABLE!', 'GODLIKE YEET!', 'CEO MATERIAL!', 'HALL OF FAME!'],
];

const SUBS: string[][] = [
  ['Keep it up!', 'Good hustle!', 'Nailed it!'],
  ['The boss is watching...', 'Coworkers are cheering!', "That's a raise!"],
  ['HR wants your autograph!', "You're in the newsletter!", 'Promotion incoming?'],
  ['Monday never stood a chance!', 'Frame this one!', 'Office legend status!'],
];

/** Said at the top of a flight that beats his highest so far: over 40 m, 80 m, 150 m. */
const HIGH: string[][] = [
  ['SKY HIGH!', 'UP WE GO!', 'NICE VIEW!', 'BYE, OFFICE!'],
  ['TOUCHING CLOUDS!', 'HI, BIRDS!', 'NO ELEVATOR NEEDED!', 'ABOVE IT ALL!'],
  ['HELLO, SPACE?!', 'WHO NEEDS A PLANE?', 'I CAN SEE MY DESK!', "MOM, I'M FLYING!"],
];
const FAST = ['ZOOOOM!', 'SPEEDY!', 'TOO FAST!', 'LATE FOR LUNCH!'];

const COLORS = ['#7fd3ff', '#7be07b', '#ffcf33', '#ff8fc4', '#c9a6ff', '#ff9d5c', '#6ff0d8', '#ffffff'];
/** Seconds a banner stays up. */
export const PRAISE_TIME = 1.8;
/** Quiet time after a banner, and the most banners in one flight: they should feel like a treat. */
const REST = 5;
const MAX_PER_FLIGHT = 3;
/** Hype needed for each tier within one flight. */
const TIERS = [5, 11, 19, 30];

/** Hype points per event type (coins are small, skill moves are big). */
export const HYPE: Record<string, number> = {
  coin: 0.25,
  smash: 0.9,
  tnt: 1.8,
  perfectBounce: 3,
  perfectBurst: 3,
  burst: 0.8,
  trampoline: 1,
  umbrella: 1.2,
  grill: 1.5,
  balloon: 1,
  fan: 0.8,
  bubble: 2,
  ramp: 1,
  bouncy: 1.2,
  palm: 1.5,
  meteor: 1.2,
  critter: 0.6,
  meeting: 1.5,
  sprinkler: 0.8,
  jet: 0.8,
  surprise: 3,
};

const pick = <T>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

/** What was used lately (it carries over from flight to flight), so nothing comes back too soon. */
const recent: string[] = [];
function fresh(a: string[]): string {
  const unused = a.filter((t) => !recent.includes(t));
  const t = unused.length ? pick(unused) : a.reduce((x, y) => (recent.lastIndexOf(y) < recent.lastIndexOf(x) ? y : x));
  recent.push(t);
  if (recent.length > 24) recent.shift();
  return t;
}
let lastEnter = 0;
let lastColors: string[] = [];

export class PraiseMeter {
  hype = 0;
  private next = 0;
  private cool = 0;
  private shown = 0;
  current: Praise | null = null;

  reset(): void {
    this.hype = 0;
    this.next = 0;
    this.cool = 0;
    this.shown = 0;
    this.current = null;
  }

  /** Returns the tier shown (0..3), or -1. */
  add(points: number): number {
    this.hype += points;
    if (this.next >= TIERS.length || this.hype < TIERS[this.next] || this.cool > 0 || this.shown >= MAX_PER_FLIGHT) return -1;
    const tier = this.next++;
    this.show(fresh(WORDS[tier]), tier >= 2 ? fresh(SUBS[tier]) : '', tier);
    return tier;
  }

  /** At the top of his highest flight yet; `band` 1..3 by height. */
  high(band: number, sub: string): number {
    return this.show(fresh(HIGH[band - 1]), sub, band) ? band : -1;
  }

  fast(): number {
    return this.show(fresh(FAST), '', 1) ? 1 : -1;
  }

  /** False when it would be one too many: this flight has had enough, or another one is up or was just there. */
  show(text: string, sub: string, tier: number): boolean {
    if (this.current || this.shown >= MAX_PER_FLIGHT || this.cool > REST - 1.5) return false;
    const color = pick(COLORS.filter((c) => !lastColors.includes(c)));
    lastColors = [color, ...lastColors].slice(0, 3);
    lastEnter = (lastEnter + 1 + Math.floor(Math.random() * 2)) % 3;
    this.current = {
      text,
      sub,
      tier,
      color,
      age: 0,
      enter: lastEnter as 0 | 1 | 2,
      tilt: (Math.random() < 0.5 ? -1 : 1) * (0.02 + Math.random() * 0.05),
      across: Math.random(),
    };
    this.shown++;
    this.cool = PRAISE_TIME + REST;
    return true;
  }

  update(dt: number): void {
    // Hype drains slowly, so praise needs a streak of good moves, not one lucky bump.
    this.hype = Math.max(0, this.hype - dt * 0.8);
    this.cool = Math.max(0, this.cool - dt);
    if (this.current) {
      this.current.age += dt;
      if (this.current.age > PRAISE_TIME) this.current = null;
    }
  }
}

/** Star rating for the summary card, from how far this flight went compared to the best before it. */
export function rateFlight(dist: number, bestBefore: number, skillMoves: number): { stars: number; text: string } {
  const r = bestBefore > 20 ? dist / bestBefore : 1;
  let stars = r >= 1 ? 5 : r >= 0.85 ? 4 : r >= 0.6 ? 3 : r >= 0.35 ? 2 : 1;
  if (skillMoves >= 4 && stars < 5) stars++;
  const text = [
    '',
    pick(['Warm-up done!', 'Shake it off!', 'Practice run!']),
    pick(['Nice try!', 'Getting there!', 'Solid effort!']),
    pick(['Great flight!', 'Looking good!', 'Strong yeet!']),
    pick(['Amazing flight!', 'Superb yeet!', 'So close to greatness!']),
    pick(['LEGENDARY FLIGHT!', 'PERFECT YEET!', 'OFFICE HERO!']),
  ][stars];
  return { stars, text };
}
