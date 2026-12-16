/** The tuning bot (shared by tune.ts and maxdist.ts). */
import type { Run } from '../src/sim.ts';

/** One button, like the player: returns whether it is held this step. */
export function makeBot(skill: boolean) {
  let tap = 0;
  let bounce = 0;
  let chuting = false;
  return (run: Run): boolean => {
    if (run.fuel > 0) return true; // burn the rocket straight away
    if (tap > 0) return tap-- === 2; // one-frame tap, then a released frame
    if (bounce > 0) return bounce-- === 2;
    if (skill && run.vy < -8 && run.y < 2.5 && !chuting) {
      bounce = 2;
      return false;
    }
    if (chuting) {
      if (run.chuteLeft > 0 && run.y > 0.7) return true;
      chuting = false;
      return false;
    }
    if (run.burstsLeft > 0 && run.y > 6 && Math.abs(run.vy) < 2) {
      tap = 2;
      return false;
    }
    if (run.burstsLeft === 0 && run.chuteLeft > 0 && run.vy < -2 && run.y < 18) {
      chuting = true;
      return false; // press lands next frame (a fresh press after the rocket ran dry)
    }
    return false;
  };
}
