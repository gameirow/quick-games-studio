/**
 * Lightweight 2D/3D arcade game feel helpers:
 * hit-stop freeze frames, trauma-based screen shake, and floating score/comedy popups.
 */

export interface FloatingPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  age: number;
  duration: number;
  scale: number;
}

export class GameJuice {
  private shakeTrauma = 0;
  private hitStopTimer = 0;
  public readonly popups: FloatingPopup[] = [];

  public addShake(amount: number): void {
    this.shakeTrauma = Math.min(1, this.shakeTrauma + amount);
  }

  public triggerHitStop(seconds = 0.05): void {
    this.hitStopTimer = Math.max(this.hitStopTimer, seconds);
  }

  public spawnPopup(
    x: number,
    y: number,
    text: string,
    color = '#fff46b',
    scale = 1,
    duration = 0.75,
  ): void {
    this.popups.push({ x, y, vy: -75, text, color, age: 0, duration, scale });
  }

  /** Returns effective simulation dt (0 while hit-stopped). */
  public step(rawDt: number): number {
    this.shakeTrauma = Math.max(0, this.shakeTrauma - rawDt * 2.6);

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.age += rawDt;
      p.y += p.vy * rawDt;
      p.vy *= Math.pow(0.25, rawDt);
      if (p.age >= p.duration) {
        this.popups.splice(i, 1);
      }
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      return 0;
    }
    return rawDt;
  }

  public getShakeOffset(maxPx = 14): { x: number; y: number } {
    if (this.shakeTrauma <= 0.001) return { x: 0, y: 0 };
    const mag = this.shakeTrauma * this.shakeTrauma * maxPx;
    return {
      x: (Math.random() * 2 - 1) * mag,
      y: (Math.random() * 2 - 1) * mag,
    };
  }
}
