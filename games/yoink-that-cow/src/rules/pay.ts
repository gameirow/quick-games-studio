/** What a round was worth. */
export interface Tally { accuracy: number; times: 1 | 1.1 | 1.25 | 1.5; stars: 0 | 1 | 2 | 3; total: number; right: number }
export const STARS = [8, 14, 20], STAR_PRIZE = [200, 400, 800];
export function tally(r: { animals: number; orders: number; right: number; wrong: number; coins: number; payMult?: number }): Tally {
  const accuracy = r.right ? r.right / (r.right + r.wrong) : 0, times = r.right < STARS[0] ? 1 : !r.wrong ? 1.5 : accuracy >= 0.9 ? 1.25 : accuracy >= 0.75 ? 1.1 : 1;
  const stars = r.right >= STARS[2] && r.wrong <= 1 ? 3 : r.right >= STARS[1] ? 2 : r.right >= STARS[0] ? 1 : 0;
  const payMult = r.payMult ?? 1;
  return { accuracy, times, stars, right: r.right, total: Math.round((r.animals + r.orders) * times * payMult + r.coins) };
}
