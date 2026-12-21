import { MEDAL_GRACE, type OrderDef } from './config';
import type { DriftPhysics } from './physics';

export const MEDALS = ['bronze', 'silver', 'gold', 'platinum'] as const;
export type Pace = typeof MEDALS[number] | 'pb';
export const GHOST_COLORS = {
  bronze: '#ff904c', silver: '#d8e6fa', gold: '#ffd32e', platinum: '#56f4ff', pb: '#d49aff',
};

export function targets(order: OrderDef) {
  return {
    bronze: order.timeLimit, silver: order.parTime + MEDAL_GRACE.silver,
    gold: order.parTime + MEDAL_GRACE.gold, platinum: order.parTime,
  };
}

export interface Pose {
  s: number;
  lateral: number;
  heading: number;
  boost: boolean;
}

export function pose(p: DriftPhysics, length: number): Pose {
  return {
    s: p.finished ? length : p.trackS, lateral: p.lateral,
    heading: p.heading, boost: p.boostTimer > 0 || p.isUsingNitro,
  };
}

export function mix(a: Pose, b: Pose, t: number): Pose {
  const angle = b.heading - a.heading;
  return {
    s: a.s + (b.s - a.s)*t,
    lateral: a.lateral + (b.lateral - a.lateral)*t,
    heading: a.heading + Math.atan2(Math.sin(angle), Math.cos(angle))*t,
    boost: t < 0.5 ? a.boost : b.boost,
  };
}

// Eight samples a second, six bytes per pose. Road coordinates also preserve the jump arc.
export const HZ = 8;
const STRIDE = 6;
export const replaySize = (duration: number) => (Math.ceil(duration*HZ)+1)*STRIDE;
export function encode(lap: Pose[]): Uint8Array {
  const bytes = new Uint8Array(lap.length * STRIDE);
  const view = new DataView(bytes.buffer);
  lap.forEach((p, i) => {
    const at = STRIDE*i;
    view.setUint16(at, Math.round(p.s*16), true);
    view.setInt8(at+2, Math.round(p.lateral*15));
    view.setInt16(at+3, Math.round(Math.atan2(Math.sin(p.heading),Math.cos(p.heading))*10000), true);
    view.setUint8(at+5, +p.boost);
  });
  return bytes;
}

export class GhostLap {
  readonly duration: number;
  readonly frames: Pose[];
  constructor(bytes: Uint8Array, duration: number, length: number) {
    this.duration = duration;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    this.frames = [];
    if (bytes.length !== replaySize(duration)) throw new Error('Invalid ghost duration');
    for (let at=0; at<bytes.length; at+=STRIDE) {
      this.frames.push({
        s: view.getUint16(at,true)/16, lateral: view.getInt8(at+2)/15,
        heading: view.getInt16(at+3,true)/10000, boost: !!view.getUint8(at+5),
      });
    }
    if (Math.abs(this.frames[this.frames.length-1].s-length) > 0.1) throw new Error('Ghost route changed');
  }

  at(seconds: number): Pose {
    const i = Math.min(this.frames.length-2, Math.floor(Math.max(0, seconds)*HZ));
    const dt = Math.min((i+1)/HZ, this.duration) - i/HZ;
    return mix(this.frames[i], this.frames[i+1], Math.max(0,Math.min(1,(seconds-i/HZ)/dt)));
  }

  // Compare at the same point on the course, even after the ghost has finished.
  timeAt(s: number): number {
    let a = 0, b = this.frames.length-1;
    if (s >= this.frames[b].s) return this.duration;
    while (b-a > 1) {
      const m = (a+b) >> 1;
      if (this.frames[m].s < s) a = m;
      else b = m;
    }
    const u = Math.max(0,(s-this.frames[a].s)/Math.max(0.001,this.frames[b].s-this.frames[a].s));
    return a/HZ + u * (Math.min(b/HZ,this.duration)-a/HZ);
  }
}

export class Recorder {
  frames: Pose[] = [];
  private prev?: Pose;
  private lastTime = 0;

  capture(p: DriftPhysics, length: number) {
    if (this.prev && p.runTime <= this.lastTime) return;
    const next = pose(p,length);
    if (!this.prev) this.frames.push(next);
    else {
      while (this.frames.length/HZ < p.runTime) {
        this.frames.push(mix(this.prev,next,(this.frames.length/HZ-this.lastTime)/(p.runTime-this.lastTime)));
      }
      if (p.finished) this.frames.push(next);
    }
    this.prev = next;
    this.lastTime = p.runTime;
  }
}
