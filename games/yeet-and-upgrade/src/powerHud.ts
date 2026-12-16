/**
 * Shows what the one button does right now. Two parts:
 *  - chips under the distance counter: one per power you own, with its button (HOLD or TAP), lit while it works;
 *  - a big animated key prompt ("SPACE: HOLD = ROCKET") at the moment a power can be used, until you've used it
 *    a few times (main.ts counts that in save.learned).
 */
import { tr } from './i18n.ts';

export type PowerId = 'rocket' | 'burst' | 'chute' | 'bounce';
export type Learned = Record<PowerId, number>;
/** Uses after which the big prompt stops showing. */
export const LEARNED_AT: Learned = { rocket: 4, burst: 3, chute: 3, bounce: 3 };

const INFO: Record<PowerId, { icon: string; verb: 'HOLD' | 'TAP'; name: string }> = {
  rocket: { icon: '🚀', verb: 'HOLD', name: 'FLY THE ROCKET' },
  burst: { icon: '☕', verb: 'TAP', name: 'COFFEE KICK' },
  chute: { icon: '🪂', verb: 'HOLD', name: 'OPEN PARACHUTE' },
  bounce: { icon: '⭐', verb: 'TAP', name: 'PERFECT BOUNCE' },
};
const INK = '#1d1b2e';
const FONT = "'Lilita One', 'Arial Black', sans-serif";

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export interface Chip {
  id: 'rocket' | 'burst' | 'chute';
  /** 0..1 left in the meter. */
  left: number;
  /** Short text next to the icon ("×2", "3.1s"); empty for the rocket. */
  text: string;
  /** Pressing the button now would use it. */
  ready: boolean;
  /** In use this instant. */
  on: boolean;
}

/** Row of power chips centred on cx. Returns the height used. */
export function drawChips(ctx: CanvasRenderingContext2D, chips: Chip[], cx: number, y: number, k: number, time: number): number {
  if (!chips.length) return 0;
  const w = 112 * k;
  const h = 44 * k;
  const gap = 8 * k;
  let x = cx - (chips.length * w + (chips.length - 1) * gap) / 2;
  for (const c of chips) {
    const pulse = c.ready && !c.on ? 1 + Math.sin(time * 7) * 0.025 : 1;
    ctx.save();
    ctx.globalAlpha = c.left <= 0 ? 0.35 : c.ready || c.on ? 1 : 0.6;
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(pulse, pulse);
    rr(ctx, -w / 2, -h / 2, w, h, 12 * k);
    ctx.fillStyle = 'rgba(38,28,92,0.88)';
    ctx.fill();
    ctx.lineWidth = 3 * k;
    ctx.strokeStyle = c.on ? '#ffffff' : c.ready ? '#ffcf33' : INK;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${21 * k}px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(INFO[c.id].icon, -w / 2 + 21 * k, 1 * k);
    const tx = 17 * k;
    ctx.font = `${15 * k}px ${FONT}`;
    ctx.fillStyle = c.ready || c.on ? '#ffcf33' : '#d7d1ff';
    const verb = tr(INFO[c.id].verb);
    ctx.fillText(verb + (c.text ? ` ${c.text}` : ''), tx, -7 * k, w - 44 * k);
    // Meter
    const mw = 66 * k;
    rr(ctx, tx - mw / 2, 6 * k, mw, 9 * k, 4 * k);
    ctx.fillStyle = INK;
    ctx.fill();
    if (c.left > 0.02) {
      rr(ctx, tx - mw / 2 + 1.5 * k, 7.5 * k, Math.max(6 * k, (mw - 3 * k) * c.left), 6 * k, 3 * k);
      ctx.fillStyle = c.on ? '#ffd34d' : c.id === 'rocket' ? '#ff7a1a' : c.id === 'burst' ? '#c98d4b' : '#7fd3ff';
      ctx.fill();
    }
    ctx.restore();
    x += w + gap;
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  return h;
}

/** Big key prompt centred on cx, y. `touch` shows a fingertip instead of the space bar. */
export function drawPrompt(ctx: CanvasRenderingContext2D, id: PowerId, cx: number, y: number, size: number, maxW: number, touch: boolean, held: boolean, time: number): void {
  const p = INFO[id];
  const label = `${tr(p.verb)} = ${p.icon} ${tr(p.name)}`;
  let k = size;
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.font = `${26 * k}px ${FONT}`;
  const keyW0 = touch ? 54 : 112;
  let lw = ctx.measureText(label).width;
  const total = (keyW0 + 46) * k + lw;
  if (total > maxW) {
    const f = maxW / total;
    k *= f;
    lw *= f;
    ctx.font = `${26 * k}px ${FONT}`;
  }
  const keyW = keyW0 * k;
  const w = keyW + 46 * k + lw;
  const h = 66 * k;
  // Demo press: long for HOLD, a quick double dab for TAP. The real button wins when it is down.
  const cyc = time % 1.5;
  const down = held || (p.verb === 'HOLD' ? cyc > 0.35 : (cyc > 0.3 && cyc < 0.45) || (cyc > 0.95 && cyc < 1.1));
  ctx.translate(cx, y);
  rr(ctx, -w / 2, -h / 2, w, h, 20 * k);
  ctx.fillStyle = 'rgba(38,28,92,0.9)';
  ctx.fill();
  ctx.lineWidth = 4 * k;
  ctx.strokeStyle = '#ffcf33';
  ctx.stroke();

  const kx = -w / 2 + 14 * k;
  const dy = down ? 5 * k : 0;
  if (touch) {
    const tx = kx + keyW / 2;
    if (down) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3 * k;
      ctx.beginPath();
      ctx.arc(tx, -6 * k, (15 + ((time * 14) % 8)) * k, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.font = `${36 * k}px ${FONT}`;
    ctx.fillText('👆', tx, 6 * k + dy - 3 * k);
  } else {
    rr(ctx, kx, -16 * k, keyW, 40 * k, 9 * k);
    ctx.fillStyle = INK;
    ctx.fill();
    rr(ctx, kx + 2 * k, (-20 + (down ? 5 : 0)) * k, keyW - 4 * k, 36 * k, 8 * k);
    ctx.fillStyle = down ? '#ffcf33' : '#ffffff';
    ctx.fill();
    ctx.lineWidth = 3 * k;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `${20 * k}px ${FONT}`;
    ctx.fillStyle = INK;
    ctx.fillText(tr('SPACE'), kx + keyW / 2, (-1 + (down ? 5 : 0)) * k, keyW - 14 * k);
  }
  ctx.font = `${26 * k}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 5 * k;
  ctx.strokeStyle = INK;
  ctx.strokeText(label, kx + keyW + 16 * k, 1 * k);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, kx + keyW + 16 * k, 1 * k);
  ctx.restore();
}
