/**
 * Hairstyles (wardrobe "Style" row), drawn in head-local space: head centre at (0, 0), radius R, face
 * toward +x, up is -y. Each style has up to three layers:
 *   back  - behind the head (long hair, ponytails, the afro, the mullet's tail)
 *   front - on the scalp, after the head and before the face
 *   over  - after the face (an emo fringe over one eye, a pigtail or locs hanging by the cheek)
 * `covered` = a hat, cap or hood sits on top: tall parts (crests, spikes, quiffs, buns) are left out.
 * Plain paths only: a style costs a handful of fills per frame.
 */
import type { HairStyleId } from './config.ts';

const OUTLINE = '#1d1b2e';
const T = Math.PI;

export type HairLayer = 'back' | 'front' | 'over';

export interface HairOpts {
  R: number;
  color: string;
  /** Outline width. */
  lw: number;
  time: number;
  covered: boolean;
  /** Hairline height at the forehead (in R, negative = up): the chibi face sits lower than the classic one. */
  hairline: number;
  /** Keep the hair inside a circle of this radius (in R) round the head: the space helmet's glass. */
  clipR?: number;
}

const polar = (a: number, r: number): [number, number] => [Math.cos(a * T) * r, Math.sin(a * T) * r];

function paint(ctx: CanvasRenderingContext2D, o: HairOpts): void {
  ctx.fillStyle = o.color;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = o.lw;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.fill();
  ctx.stroke();
}

interface Spike {
  /** Centre angle (in π), half-width of its base (in π), tip distance (in R), tip lean (in π). */
  a: number;
  w: number;
  len: number;
  lean: number;
}

/**
 * Scalp cap from angle a0 (low at the back) over the top to a1 (front), with optional spikes on the
 * way, closed by a curve along the forehead hairline back to the start.
 */
function capPath(ctx: CanvasRenderingContext2D, o: HairOpts, a0: number, a1: number, spikes: Spike[] = [], rr = 1.03, ctrlX = 0.1): void {
  const R = o.R;
  const [sx, sy] = polar(a0, R * rr);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  let cur = a0;
  for (const s of spikes) {
    ctx.arc(0, 0, R * rr, cur * T, (s.a - s.w) * T);
    const [tx, ty] = polar(s.a + s.lean, R * s.len);
    ctx.lineTo(tx, ty);
    cur = s.a + s.w;
  }
  ctx.arc(0, 0, R * rr, cur * T, a1 * T);
  ctx.quadraticCurveTo(ctrlX * R, o.hairline * R, sx, sy);
  ctx.closePath();
}

/** Bumpy closed blob around (cx, cy): radius r, `n` bumps of depth `d` (all in px). */
function bumpy(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, n: number, d: number): void {
  ctx.beginPath();
  for (let k = 0; k <= 64; k++) {
    const a = (k / 64) * T * 2;
    const rad = r + d * Math.abs(Math.cos((a * n) / 2));
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (k) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
}

/** A stroked strand (lock, pigtail) with an outline: polyline through pts, width w. */
function strand(ctx: CanvasRenderingContext2D, o: HairOpts, pts: [number, number][], w: number): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last[0], last[1]);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = w + o.lw * 2;
  ctx.stroke();
  ctx.strokeStyle = o.color;
  ctx.lineWidth = w;
  ctx.stroke();
}

function tie(ctx: CanvasRenderingContext2D, o: HairOpts, x: number, y: number): void {
  ctx.fillStyle = '#ff5fa8';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = o.lw;
  ctx.beginPath();
  ctx.ellipse(x, y, o.R * 0.13, o.R * 0.17, 0.4, 0, T * 2);
  ctx.fill();
  ctx.stroke();
}

/** Thin white shine arc on the top of the hair. */
function shine(ctx: CanvasRenderingContext2D, o: HairOpts, r = 0.82, a0 = 1.4, a1 = 1.65): void {
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = Math.max(1, o.lw * 0.8);
  ctx.beginPath();
  ctx.arc(0, 0, o.R * r, a0 * T, a1 * T);
  ctx.stroke();
}

/** A ponytail-shaped lock: starts at (x, y), swings back and down to `len` (in R). */
function tail(ctx: CanvasRenderingContext2D, o: HairOpts, x: number, y: number, len: number, width: number, sway: number): void {
  const R = o.R;
  ctx.beginPath();
  ctx.moveTo(x + 0.05 * R, y - width * R * 0.5);
  ctx.bezierCurveTo(x - 0.8 * R, y - 0.35 * R, x - (0.95 + sway) * R, y + len * 0.55 * R, x - (0.55 + sway) * R, y + len * R);
  ctx.bezierCurveTo(x - (0.6 + sway * 0.5) * R, y + len * 0.5 * R, x - 0.35 * R, y + 0.25 * R, x + 0.05 * R, y + width * R * 0.5);
  ctx.closePath();
  paint(ctx, o);
}

/** Smooth cap that covers the scalp (used under most styles). */
function plainCap(ctx: CanvasRenderingContext2D, o: HairOpts): void {
  capPath(ctx, o, 0.92, 1.86);
  paint(ctx, o);
}

export function drawHairLayer(ctx: CanvasRenderingContext2D, style: HairStyleId, layer: HairLayer, o: HairOpts): void {
  if (style === 'classic' || style === 'bald' || style === 'buzz') {
    drawLayer(ctx, style, layer, o);
    return;
  }
  if (o.clipR) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, o.R * o.clipR, 0, T * 2);
    ctx.clip();
    drawLayer(ctx, style, layer, o);
    ctx.restore();
  } else drawLayer(ctx, style, layer, o);
}

function drawLayer(ctx: CanvasRenderingContext2D, style: HairStyleId, layer: HairLayer, o: HairOpts): void {
  const R = o.R;
  const sway = Math.sin(o.time * 3.2) * 0.08;
  switch (style) {
    case 'classic':
      return; // drawn by the renderer (it predates the styles)
    case 'bald':
      if (layer === 'front') shine(ctx, o, 0.78, 1.45, 1.7);
      return;
    case 'buzz':
      if (layer !== 'front') return;
      ctx.globalAlpha *= 0.8;
      capPath(ctx, o, 0.95, 1.83, [], 1.0);
      paint(ctx, o);
      ctx.globalAlpha /= 0.8;
      return;
    case 'spiky': {
      if (layer !== 'front') return;
      const spikes: Spike[] = o.covered
        ? []
        : [1.05, 1.18, 1.31, 1.44, 1.57, 1.7, 1.82].map((a, i) => ({ a, w: 0.055, len: 1.42 + (i % 2) * 0.16, lean: -0.04 }));
      capPath(ctx, o, 0.92, 1.88, spikes);
      paint(ctx, o);
      shine(ctx, o);
      return;
    }
    case 'mohawk': {
      if (layer !== 'front') return;
      // Shaved sides: stubble-thin cap.
      ctx.globalAlpha *= 0.35;
      capPath(ctx, o, 0.95, 1.83, [], 1.0);
      ctx.fillStyle = o.color;
      ctx.fill();
      ctx.globalAlpha /= 0.35;
      if (o.covered) return;
      const spikes: Spike[] = [1.22, 1.32, 1.42, 1.52, 1.62, 1.72].map((a, i) => ({ a, w: 0.045, len: 1.75 + Math.sin(i * 1.7) * 0.1, lean: -0.05 }));
      capPath(ctx, o, 1.16, 1.78, spikes, 1.02, -0.05);
      // close the crest along the scalp rather than the forehead
      paint(ctx, o);
      return;
    }
    case 'punk': {
      if (layer !== 'front') return;
      const spikes: Spike[] = o.covered ? [] : [1.12, 1.3, 1.48, 1.66, 1.82].map((a) => ({ a, w: 0.04, len: 2.05, lean: 0 }));
      capPath(ctx, o, 0.92, 1.88, spikes);
      paint(ctx, o);
      return;
    }
    case 'quiff': {
      if (layer !== 'front') return;
      if (o.covered) {
        plainCap(ctx, o);
        return;
      }
      const [sx, sy] = polar(0.92, R * 1.03);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.arc(0, 0, R * 1.03, 0.92 * T, 1.3 * T);
      ctx.bezierCurveTo(-0.25 * R, -1.75 * R, 0.95 * R, -1.8 * R, 1.12 * R, -1.0 * R);
      ctx.quadraticCurveTo(1.2 * R, -0.62 * R, 0.9 * R, -0.5 * R);
      ctx.quadraticCurveTo(0.1 * R, o.hairline * R, sx, sy);
      ctx.closePath();
      paint(ctx, o);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = Math.max(1, o.lw);
      ctx.beginPath();
      ctx.moveTo(-0.15 * R, -1.25 * R);
      ctx.quadraticCurveTo(0.45 * R, -1.6 * R, 0.85 * R, -1.15 * R);
      ctx.stroke();
      return;
    }
    case 'mullet':
      if (layer === 'back') {
        ctx.beginPath();
        ctx.moveTo(-0.55 * R, -0.75 * R);
        ctx.bezierCurveTo(-1.35 * R, -0.3 * R, -1.25 * R, 0.6 * R, (-1.15 - sway) * R, 1.45 * R);
        ctx.lineTo((-0.85 - sway) * R, 1.25 * R);
        ctx.lineTo((-0.65 - sway) * R, 1.5 * R);
        ctx.lineTo((-0.45 - sway * 0.5) * R, 1.2 * R);
        ctx.quadraticCurveTo(-0.15 * R, 0.6 * R, -0.1 * R, 0.2 * R);
        ctx.closePath();
        paint(ctx, o);
      } else if (layer === 'front') {
        const spikes: Spike[] = o.covered ? [] : [1.45, 1.6, 1.74].map((a) => ({ a, w: 0.05, len: 1.25, lean: -0.03 }));
        capPath(ctx, o, 0.9, 1.86, spikes);
        paint(ctx, o);
      }
      return;
    case 'afro':
      if (layer === 'back') {
        bumpy(ctx, -0.12 * R, (o.covered ? -0.1 : -0.32) * R, (o.covered ? 1.25 : 1.5) * R, 14, 0.1 * R);
        paint(ctx, o);
      } else if (layer === 'front') {
        capPath(ctx, o, 0.9, 1.86, [], 1.04);
        ctx.fillStyle = o.color;
        ctx.fill();
        // a few curl marks
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = Math.max(1, o.lw * 0.8);
        for (const [x, y] of [[-0.9, -0.9], [-0.3, -1.3], [0.4, -1.25], [-1.2, -0.1]]) {
          ctx.beginPath();
          ctx.arc(x * R, y * R, 0.12 * R, 0.2 * T, 1.4 * T);
          ctx.stroke();
        }
      }
      return;
    case 'curly': {
      if (layer !== 'front') return;
      const [sx, sy] = polar(0.9, R * 1.05);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      for (let k = 0; k <= 40; k++) {
        const a = 0.9 + (k / 40) * 0.98;
        const rad = R * (1.08 + 0.1 * Math.abs(Math.sin(k * 0.62 * T)) + (o.covered ? 0 : 0.12 * Math.sin(((a - 0.9) / 0.98) * T)));
        const [x, y] = polar(a, rad);
        ctx.lineTo(x, y);
      }
      ctx.quadraticCurveTo(0.1 * R, o.hairline * R, sx, sy);
      ctx.closePath();
      paint(ctx, o);
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = Math.max(1, o.lw * 0.8);
      for (const [x, y] of [[-0.7, -0.6], [-0.15, -0.85], [0.45, -0.8], [-0.85, 0.05]]) {
        ctx.beginPath();
        ctx.arc(x * R, y * R, 0.12 * R, 0, 1.5 * T);
        ctx.stroke();
      }
      return;
    }
    case 'long':
      if (layer === 'back') {
        ctx.beginPath();
        ctx.moveTo(0.3 * R, -1.0 * R);
        ctx.bezierCurveTo(-1.0 * R, -1.25 * R, -1.3 * R, -0.2 * R, (-1.2 - sway) * R, 1.75 * R);
        ctx.quadraticCurveTo((-0.6 - sway) * R, 1.95 * R, (0.25 - sway * 0.5) * R, 1.7 * R);
        ctx.quadraticCurveTo(0.55 * R, 0.5 * R, 0.75 * R, -0.4 * R);
        ctx.closePath();
        paint(ctx, o);
      } else if (layer === 'front') {
        capPath(ctx, o, 0.85, 1.9, [], 1.05, 0.25);
        paint(ctx, o);
        shine(ctx, o);
      } else {
        // A lock falling past the cheek.
        strand(ctx, o, [[-0.3 * R, -0.75 * R], [-0.65 * R, 0.2 * R], [(-0.55 - sway) * R, 1.35 * R]], 0.32 * R);
      }
      return;
    case 'ponytail':
      if (layer === 'back') {
        tail(ctx, o, -0.85 * R, (o.covered ? -0.35 : -0.6) * R, 1.6, 0.42, 0.35 + sway);
        tie(ctx, o, -0.88 * R, (o.covered ? -0.35 : -0.6) * R);
      } else if (layer === 'front') {
        capPath(ctx, o, 0.9, 1.86, [], 1.03, 0.2);
        paint(ctx, o);
        shine(ctx, o);
      }
      return;
    case 'pigtails':
      if (layer === 'back') {
        tail(ctx, o, -0.9 * R, -0.25 * R, 1.25, 0.36, 0.2 + sway);
        tie(ctx, o, -0.92 * R, -0.25 * R);
      } else if (layer === 'front') {
        plainCap(ctx, o);
      } else {
        // Near-side pigtail hanging by the cheek.
        strand(ctx, o, [[-0.5 * R, 0.1 * R], [(-0.75 - sway) * R, 0.75 * R], [(-0.6 - sway * 1.5) * R, 1.35 * R]], 0.34 * R);
        tie(ctx, o, -0.52 * R, 0.12 * R);
      }
      return;
    case 'bob':
      if (layer === 'back') {
        ctx.beginPath();
        ctx.arc(0, -0.05 * R, R * 1.16, 1.82 * T, 0.58 * T, true);
        ctx.lineTo(0.35 * R, 0.85 * R);
        ctx.closePath();
        paint(ctx, o);
      } else if (layer === 'front') {
        // Straight bangs across the forehead.
        const [sx, sy] = polar(0.88, R * 1.08);
        const y = (o.hairline - 0.07) * R;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.arc(0, 0, R * 1.08, 0.88 * T, 1.9 * T);
        ctx.lineTo(1.0 * R, y);
        ctx.lineTo(-0.25 * R, y);
        ctx.quadraticCurveTo(-0.7 * R, y + 0.2 * R, sx, sy);
        ctx.closePath();
        paint(ctx, o);
        shine(ctx, o);
      }
      return;
    case 'buns':
      if (layer !== 'front') return;
      if (!o.covered) {
        for (const a of [1.28, 1.7]) {
          const [x, y] = polar(a, R * 1.02);
          ctx.beginPath();
          ctx.arc(x, y, R * 0.42, 0, T * 2);
          paint(ctx, o);
          ctx.strokeStyle = 'rgba(0,0,0,0.25)';
          ctx.lineWidth = Math.max(1, o.lw * 0.8);
          ctx.beginPath();
          ctx.arc(x, y, R * 0.22, 0.3 * T, 1.7 * T);
          ctx.stroke();
        }
      }
      plainCap(ctx, o);
      shine(ctx, o);
      return;
    case 'locs':
      if (layer === 'back') {
        for (let i = 0; i < 6; i++) {
          const a = 0.78 + i * 0.12;
          const [x, y] = polar(a, R * 0.85);
          const sw = Math.sin(o.time * 3 + i) * 0.08;
          strand(ctx, o, [[x, y], [x - 0.3 * R, y + 0.7 * R], [x - (0.2 + sw) * R, 1.45 * R + i * 0.03 * R]], 0.2 * R);
        }
      } else if (layer === 'front') {
        capPath(ctx, o, 0.9, 1.86, [], 1.05);
        paint(ctx, o);
        // Lines between the locs on the scalp.
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = Math.max(1, o.lw * 0.8);
        for (const a of [1.15, 1.35, 1.55, 1.72]) {
          const [x1, y1] = polar(a, R * 1.02);
          const [x2, y2] = polar(a - 0.12, R * 0.55);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      } else {
        strand(ctx, o, [[-0.25 * R, -0.7 * R], [-0.55 * R, 0.2 * R], [(-0.45 - sway) * R, 1.25 * R]], 0.2 * R);
      }
      return;
    case 'emo':
      if (layer === 'back') {
        ctx.beginPath();
        ctx.moveTo(-0.2 * R, -0.9 * R);
        ctx.quadraticCurveTo(-1.35 * R, -0.6 * R, (-1.05 - sway) * R, 0.75 * R);
        ctx.lineTo(-0.2 * R, 0.3 * R);
        ctx.closePath();
        paint(ctx, o);
      } else if (layer === 'front') {
        plainCap(ctx, o);
      } else {
        // Swooping fringe over the front eye.
        ctx.beginPath();
        ctx.moveTo(-0.55 * R, -0.85 * R);
        ctx.bezierCurveTo(0.35 * R, -1.3 * R, 1.25 * R, -0.8 * R, 1.0 * R, 0.5 * R);
        ctx.quadraticCurveTo(0.62 * R, 0.3 * R, 0.42 * R, -0.12 * R);
        ctx.quadraticCurveTo(0.12 * R, -0.42 * R, -0.3 * R, -0.42 * R);
        ctx.closePath();
        paint(ctx, o);
        shine(ctx, o, 0.85, 1.55, 1.8);
      }
      return;
  }
}
