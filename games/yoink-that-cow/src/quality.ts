import { QUALITY } from './tuning.ts';

/**
 * Watches how long frames really take, and when the slow ones are too slow gives up looks one step at a time:
 * sharpness, then shadows, then grass and the painted background. It never steps back up: a game that changes
 * its look back and forth is worse than one that is a little plainer.
 */
export class Quality {
  /** How many steps it has taken. */ level = 0;
  private times: number[] = []; private wait: number = QUALITY.settle; private steps: (() => boolean)[];
  /** Each step returns false if it had nothing to give up (a screen that is already at 1x), and the next one is taken at once. */
  constructor(steps: (() => boolean)[]) { this.steps = steps; }
  /** dt: real seconds since the last frame, before any cap. */
  frame(dt: number): void {
    if (dt > 0.25 || this.level >= this.steps.length) return; // a hidden tab, an ad or a debugger pause is not the device's fault
    if ((this.wait -= dt) > 0) return; // loading, shaders compiling, or the last step settling in
    this.times.push(dt); if (this.times.length < QUALITY.frames) return;
    const slow = [...this.times].sort((a, b) => a - b)[Math.floor(this.times.length * 0.9)]; this.times.length = 0;
    if (slow > QUALITY.slowFrame) this.down();
  }
  /** Give up the next look. */
  down(): void { while (this.level < this.steps.length && !this.steps[this.level++]()) { /* nothing to give up there: take the next */ } this.wait = QUALITY.settle; }
}
