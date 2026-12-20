/** What a round was worth. */
export interface Tally { accuracy: number; times: number; stars: 0 | 1 | 2 | 3; total: number; right: number }
export const STARS = [8, 14, 20], STAR_PRIZE = [150, 300, 600];
/** Clean play pays up to half extra, sliding smoothly with accuracy: no cliff at 8 animals or at the first wrong one, so one unlucky round costs a little, not a third. */
export const timesFor = (accuracy: number): number => Math.round((1 + 0.5 * accuracy ** 2) * 100) / 100;
export function tally(r: { animals: number; orders: number; right: number; wrong: number; coins: number; payMult?: number }): Tally {
  const accuracy = r.right ? r.right / (r.right + r.wrong) : 0, times = timesFor(accuracy);
  const stars = r.right >= STARS[2] && r.wrong <= 1 ? 3 : r.right >= STARS[1] ? 2 : r.right >= STARS[0] ? 1 : 0;
  const payMult = r.payMult ?? 1;
  return { accuracy, times, stars, right: r.right, total: Math.round((r.animals + r.orders) * times * payMult + r.coins) };
}
