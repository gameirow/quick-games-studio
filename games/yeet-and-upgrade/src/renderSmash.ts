/** Destructible props, TNT, debris and blast rings (split from render.ts to keep files focused). */
import type { SmashId } from './config.ts';
import type { Prop } from './sim.ts';

const OUTLINE = '#1d1b2e';
const GOLD = '#ffcf33';

export interface Debris {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  w: number;
  h: number;
  color: string;
  life: number;
  max: number;
  /** Paper / straw / frosting: light pieces that drift and sway. */
  flutter: boolean;
  phase: number;
}

export interface Ring {
  x: number;
  y: number;
  r: number;
  max: number;
  life: number;
  color: string;
}

interface View {
  x: number;
  y: number;
  ppm: number;
  W: number;
  H: number;
}

const toSX = (c: View, wx: number) => (wx - c.x) * c.ppm + c.W / 2;
const toSY = (c: View, wy: number) => c.H / 2 - (wy - c.y) * c.ppm;

function hexMix(a: string, b: string, t: number): string {
  const A = parseInt(a.slice(1), 16);
  const B = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round(((A >> sh) & 255) + (((B >> sh) & 255) - ((A >> sh) & 255)) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, lw: number, r = 0): void {
  ctx.fillStyle = fill;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = lw;
  ctx.beginPath();
  if (r > 0 && ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.stroke();
}

/** Draws one standing destructible. x = left edge (screen px), gy = ground (screen px), s = px per meter. */
export function drawSmashProp(ctx: CanvasRenderingContext2D, p: Prop, x: number, gy: number, s: number, time: number): void {
  const c = (hex: string) => (p.golden ? hexMix(hex, GOLD, 0.72) : hex);
  const lw = Math.max(1.5, 0.06 * s);
  const w = p.w * s;
  const h = p.h * s;
  ctx.lineJoin = 'round';
  const id: SmashId = p.smash;
  switch (id) {
    case 'snowman': {
      const cx = x + w / 2;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = lw;
      for (const [r, yy] of [
        [0.5, 0.48],
        [0.36, 1.2],
        [0.26, 1.68],
      ] as const) {
        ctx.fillStyle = c('#ffffff');
        ctx.beginPath();
        ctx.arc(cx, gy - yy * s, r * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = OUTLINE;
      for (const yy of [1.1, 1.25]) {
        ctx.beginPath();
        ctx.arc(cx, gy - yy * s, 0.04 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(cx + 0.08 * s, gy - 1.73 * s, 0.035 * s, 0, Math.PI * 2);
      ctx.arc(cx - 0.06 * s, gy - 1.73 * s, 0.035 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c('#f97316');
      ctx.beginPath();
      ctx.moveTo(cx, gy - 1.66 * s);
      ctx.lineTo(cx + 0.3 * s, gy - 1.62 * s);
      ctx.lineTo(cx, gy - 1.6 * s);
      ctx.closePath();
      ctx.fill();
      // Red scarf
      ctx.fillStyle = c('#e11d48');
      ctx.fillRect(cx - 0.3 * s, gy - 1.48 * s, 0.6 * s, 0.1 * s);
      ctx.fillRect(cx + 0.12 * s, gy - 1.48 * s, 0.1 * s, 0.32 * s);
      break;
    }
    case 'cooler': {
      box(ctx, x + 0.05 * w, gy - 0.95 * s, 0.9 * w, 0.95 * s, c('#e5e7eb'), lw, 0.08 * s);
      ctx.fillStyle = c('#ef4444');
      ctx.fillRect(x + 0.25 * w, gy - 0.7 * s, 0.12 * s, 0.1 * s);
      ctx.fillStyle = c('#3b82f6');
      ctx.fillRect(x + 0.55 * w, gy - 0.7 * s, 0.12 * s, 0.1 * s);
      box(ctx, x + 0.12 * w, gy - h, 0.76 * w, 0.72 * s, c('#7fc8ff'), lw, 0.25 * s);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(x + 0.22 * w, gy - h + 0.12 * s, 0.08 * s, 0.4 * s);
      break;
    }
    case 'printer': {
      box(ctx, x + 0.15 * w, gy - 0.35 * s, 0.7 * w, 0.35 * s, c('#4b5563'), lw);
      box(ctx, x, gy - h, w, 0.75 * s, c('#d1d5db'), lw, 0.08 * s);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = lw * 0.6;
      ctx.beginPath();
      ctx.rect(x + 0.2 * w, gy - h - 0.18 * s, 0.6 * w, 0.22 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = Math.sin(time * 6 + p.phase) > 0 ? '#22c55e' : '#14532d';
      ctx.fillRect(x + 0.8 * w, gy - h + 0.2 * s, 0.1 * s, 0.1 * s);
      ctx.fillStyle = c('#111827');
      ctx.fillRect(x + 0.15 * w, gy - h + 0.45 * s, 0.55 * w, 0.06 * s);
      break;
    }
    case 'crates': {
      const b = 0.98 * s;
      const rows = [3, 2, 1];
      rows.forEach((n, row) => {
        const ox = x + ((3 - n) * b) / 2 + 0.05 * s;
        for (let i = 0; i < n; i++) {
          const bx = ox + i * (b + 0.04 * s);
          const by = gy - (row + 1) * b;
          box(ctx, bx, by, b, b, c('#c98d4b'), lw);
          ctx.strokeStyle = c('#8a5a2b');
          ctx.lineWidth = lw * 0.8;
          ctx.beginPath();
          ctx.moveTo(bx + 0.12 * b, by + 0.12 * b);
          ctx.lineTo(bx + 0.88 * b, by + 0.88 * b);
          ctx.moveTo(bx + 0.88 * b, by + 0.12 * b);
          ctx.lineTo(bx + 0.12 * b, by + 0.88 * b);
          ctx.stroke();
        }
      });
      break;
    }
    case 'gnome': {
      const cx = x + w / 2;
      ctx.fillStyle = c('#3b82f6');
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(cx, gy - 0.3 * s, 0.32 * s, 0.3 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c('#ffcf9e');
      ctx.beginPath();
      ctx.arc(cx, gy - 0.68 * s, 0.17 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx - 0.17 * s, gy - 0.64 * s);
      ctx.lineTo(cx, gy - 0.28 * s);
      ctx.lineTo(cx + 0.17 * s, gy - 0.64 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c('#ef4444');
      ctx.beginPath();
      ctx.moveTo(cx - 0.22 * s, gy - 0.76 * s);
      ctx.lineTo(cx + 0.05 * s, gy - h);
      ctx.lineTo(cx + 0.22 * s, gy - 0.76 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'mailbox': {
      const cx = x + w / 2;
      box(ctx, cx - 0.07 * s, gy - 1.1 * s, 0.14 * s, 1.1 * s, c('#6b4a2b'), lw);
      box(ctx, x, gy - h, w, 0.55 * s, c('#2563eb'), lw, 0.22 * s);
      ctx.fillStyle = c('#ef4444');
      ctx.fillRect(x + w - 0.05 * s, gy - h - 0.25 * s, 0.07 * s, 0.4 * s);
      ctx.fillRect(x + w - 0.05 * s, gy - h - 0.25 * s, 0.25 * s, 0.14 * s);
      break;
    }
    case 'hay': {
      box(ctx, x, gy - h, w, h, c('#e9c46a'), lw, 0.3 * s);
      ctx.strokeStyle = c('#b8860b');
      ctx.lineWidth = lw * 0.6;
      ctx.beginPath();
      for (let k = 1; k < 6; k++) {
        const yy = gy - h + (k / 6) * h;
        ctx.moveTo(x + 0.1 * w, yy);
        ctx.lineTo(x + 0.9 * w, yy + Math.sin(k * 3 + p.phase) * 0.05 * s);
      }
      ctx.stroke();
      ctx.fillStyle = c('#a16207');
      ctx.fillRect(x + 0.3 * w, gy - h, 0.06 * s, h);
      ctx.fillRect(x + 0.7 * w, gy - h, 0.06 * s, h);
      break;
    }
    case 'sandcastle': {
      ctx.fillStyle = c('#f2d58a');
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + 0.1 * w, gy - 0.7 * s);
      ctx.lineTo(x + 0.9 * w, gy - 0.7 * s);
      ctx.lineTo(x + w, gy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (const tx of [0.12, 0.62]) {
        const bx = x + tx * w;
        const bw = 0.26 * w;
        ctx.fillStyle = c('#e2be63');
        ctx.beginPath();
        ctx.moveTo(bx, gy - 0.7 * s);
        ctx.lineTo(bx, gy - 1.25 * s);
        for (let k = 0; k < 3; k++) {
          ctx.lineTo(bx + ((k + 0.33) * bw) / 3, gy - 1.25 * s);
          ctx.lineTo(bx + ((k + 0.33) * bw) / 3, gy - 1.12 * s);
          ctx.lineTo(bx + ((k + 0.66) * bw) / 3, gy - 1.12 * s);
          ctx.lineTo(bx + ((k + 0.66) * bw) / 3, gy - 1.25 * s);
        }
        ctx.lineTo(bx + bw, gy - 1.25 * s);
        ctx.lineTo(bx + bw, gy - 0.7 * s);
        ctx.fill();
        ctx.stroke();
      }
      ctx.strokeStyle = OUTLINE;
      ctx.beginPath();
      ctx.moveTo(x + 0.75 * w, gy - 1.25 * s);
      ctx.lineTo(x + 0.75 * w, gy - h);
      ctx.stroke();
      ctx.fillStyle = c('#ef4444');
      ctx.beginPath();
      ctx.moveTo(x + 0.75 * w, gy - h);
      ctx.lineTo(x + 0.75 * w + 0.3 * s + Math.sin(time * 5) * 0.04 * s, gy - h + 0.1 * s);
      ctx.lineTo(x + 0.75 * w, gy - h + 0.2 * s);
      ctx.fill();
      break;
    }
    case 'vending': {
      box(ctx, x, gy - h, w, h, c('#ef4444'), lw, 0.08 * s);
      box(ctx, x + 0.08 * w, gy - h + 0.15 * s, 0.6 * w, 1.5 * s, '#1f2937', lw * 0.7);
      const cols = ['#59f3ff', '#ffe066', '#7be07b', '#ff5fa8'];
      for (let r = 0; r < 4; r++)
        for (let k = 0; k < 3; k++) {
          ctx.fillStyle = cols[(r + k) % 4];
          ctx.fillRect(x + 0.13 * w + k * 0.17 * w, gy - h + (0.3 + r * 0.33) * s, 0.1 * w, 0.18 * s);
        }
      ctx.fillStyle = '#111827';
      ctx.fillRect(x + 0.15 * w, gy - 0.5 * s, 0.5 * w, 0.18 * s);
      ctx.fillStyle = c('#ffe066');
      ctx.fillRect(x + 0.76 * w, gy - h + 0.4 * s, 0.14 * w, 0.5 * s);
      break;
    }
    case 'cake': {
      const tiers = [
        [1.0, 0.55],
        [0.72, 0.45],
        [0.45, 0.35],
      ];
      let base = gy;
      for (const [tw, th] of tiers) {
        const bw = tw * w;
        const bx = x + (w - bw) / 2;
        box(ctx, bx, base - th * s, bw, th * s, c('#ffb0d6'), lw, 0.06 * s);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(bx, base - th * s);
        for (let k = 0; k <= 6; k++) ctx.lineTo(bx + (k / 6) * bw, base - th * s + (k % 2 ? 0.12 : 0.04) * s);
        ctx.lineTo(bx + bw, base - th * s);
        ctx.fill();
        base -= th * s;
      }
      for (const k of [-0.1, 0.1]) {
        const cx = x + w / 2 + k * w;
        ctx.fillStyle = '#5fc8ff';
        ctx.fillRect(cx - 0.03 * s, base - 0.2 * s, 0.06 * s, 0.2 * s);
        ctx.fillStyle = '#ffb02e';
        ctx.beginPath();
        ctx.ellipse(cx, base - 0.26 * s + Math.sin(time * 14 + k * 9) * 0.01 * s, 0.04 * s, 0.07 * s, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'suitcase': {
      // Three stacked suitcases with handles and a luggage tag.
      const bags: [number, number, string][] = [
        [1.0, 0.75, '#3b82f6'],
        [0.85, 0.6, '#e85d75'],
        [0.65, 0.5, '#f4b400'],
      ];
      let base = gy;
      for (const [bw0, bh, col] of bags) {
        const bw = bw0 * w;
        const bx = x + (w - bw) / 2;
        box(ctx, bx, base - bh * s, bw, bh * s, c(col), lw, 0.08 * s);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(bx + bw * 0.3, base - bh * s, 0.06 * s, bh * s);
        ctx.fillRect(bx + bw * 0.65, base - bh * s, 0.06 * s, bh * s);
        base -= bh * s;
      }
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(x + w / 2, base, 0.14 * s, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + w * 0.78, gy - 0.6 * s, 0.16 * s, 0.22 * s);
      break;
    }
    case 'kiosk': {
      box(ctx, x + 0.15 * w, gy - 1.2 * s, 0.7 * w, 1.2 * s, c('#e5e7eb'), lw, 0.05 * s);
      box(ctx, x, gy - h, w, 0.85 * s, c('#2563eb'), lw, 0.1 * s);
      ctx.fillStyle = Math.sin(time * 3 + p.phase) > -0.3 ? '#59f3ff' : '#1e3a8a';
      ctx.fillRect(x + 0.14 * w, gy - h + 0.14 * s, 0.72 * w, 0.5 * s);
      ctx.fillStyle = '#111827';
      ctx.fillRect(x + 0.3 * w, gy - 0.9 * s, 0.4 * w, 0.06 * s);
      break;
    }
    case 'beachbar': {
      // Little tiki-free bar: counter, striped awning, cocktail umbrella.
      box(ctx, x, gy - 1.0 * s, w, 1.0 * s, c('#c98d4b'), lw, 0.05 * s);
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      for (let k = 1; k < 5; k++) ctx.fillRect(x + (k / 5) * w, gy - 1.0 * s, 0.04 * s, 1.0 * s);
      ctx.fillStyle = c('#8a5a2b');
      ctx.fillRect(x + 0.08 * w, gy - h + 0.4 * s, 0.08 * s, h - 1.4 * s);
      ctx.fillRect(x + 0.88 * w, gy - h + 0.4 * s, 0.08 * s, h - 1.4 * s);
      for (let k = 0; k < 5; k++) box(ctx, x - 0.1 * s + (k / 5) * (w + 0.2 * s), gy - h, (w + 0.2 * s) / 5, 0.45 * s, c(k % 2 ? '#ffffff' : '#ff6b6b'), lw * 0.6);
      ctx.fillStyle = c('#4ade80');
      ctx.beginPath();
      ctx.moveTo(x + 0.55 * w, gy - 1.35 * s);
      ctx.lineTo(x + 0.75 * w, gy - 1.35 * s);
      ctx.lineTo(x + 0.65 * w, gy - 1.0 * s);
      ctx.fill();
      break;
    }
    case 'flamingo': {
      // Inflatable pool flamingo: ring body, long neck, head with a beak.
      ctx.fillStyle = c('#ff7eb6');
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(x + w * 0.45, gy - 0.35 * s, w * 0.45, 0.35 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 0.22 * s;
      ctx.strokeStyle = c('#ff7eb6');
      ctx.beginPath();
      ctx.moveTo(x + w * 0.75, gy - 0.5 * s);
      ctx.quadraticCurveTo(x + w * 1.0, gy - 1.1 * s, x + w * 0.78, gy - h + 0.2 * s);
      ctx.stroke();
      ctx.fillStyle = c('#ff7eb6');
      ctx.beginPath();
      ctx.arc(x + w * 0.78, gy - h + 0.2 * s, 0.18 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c('#ffcf33');
      ctx.beginPath();
      ctx.moveTo(x + w * 0.9, gy - h + 0.15 * s);
      ctx.lineTo(x + w * 1.08, gy - h + 0.3 * s);
      ctx.lineTo(x + w * 0.9, gy - h + 0.3 * s);
      ctx.fill();
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(x + w * 0.8, gy - h + 0.13 * s, 0.05 * s, 0.05 * s);
      break;
    }
    case 'satellite': {
      // Body with two solar panels and a dish.
      box(ctx, x + 0.35 * w, gy - h + 0.35 * s, 0.3 * w, 0.8 * s, c('#d1d5db'), lw, 0.05 * s);
      for (const sx of [x, x + 0.67 * w]) {
        box(ctx, sx, gy - h + 0.5 * s, 0.33 * w, 0.45 * s, c('#2563eb'), lw * 0.7);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(sx + 0.1 * w * 0.33, gy - h + 0.55 * s, 0.03 * s, 0.35 * s);
      }
      ctx.fillStyle = c('#ffcf33');
      ctx.beginPath();
      ctx.arc(x + 0.5 * w, gy - h + 0.3 * s, 0.25 * s, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = c('#6b7280');
      ctx.fillRect(x + 0.47 * w, gy - h + 1.15 * s, 0.06 * w, h - 1.15 * s);
      ctx.fillStyle = Math.sin(time * 5 + p.phase) > 0 ? '#ef4444' : '#7f1d1d';
      ctx.fillRect(x + 0.48 * w, gy - h + 0.6 * s, 0.08 * s, 0.08 * s);
      break;
    }
    case 'cargo': {
      box(ctx, x, gy - h, w, h, c('#e5e7eb'), lw, 0.06 * s);
      ctx.fillStyle = c('#f97316');
      ctx.fillRect(x + 0.06 * w, gy - h * 0.6, 0.88 * w, 0.2 * h);
      ctx.fillStyle = c('#4b5563');
      ctx.font = `bold ${0.28 * s}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('OOO', x + w / 2, gy - h * 0.2);
      ctx.textAlign = 'left';
      break;
    }
  }
  if (p.golden) {
    // Sparkles advertise the jackpot.
    ctx.fillStyle = '#fff7c2';
    for (let k = 0; k < 3; k++) {
      const t = (time * 1.3 + k / 3 + p.phase) % 1;
      const sx = x + (0.15 + 0.7 * ((k * 0.37 + p.phase) % 1)) * w;
      const sy = gy - h * (0.2 + 0.9 * t);
      const r = Math.sin(t * Math.PI) * 0.13 * s;
      ctx.beginPath();
      ctx.moveTo(sx, sy - r * 2);
      ctx.lineTo(sx + r * 0.5, sy - r * 0.5);
      ctx.lineTo(sx + r * 2, sy);
      ctx.lineTo(sx + r * 0.5, sy + r * 0.5);
      ctx.lineTo(sx, sy + r * 2);
      ctx.lineTo(sx - r * 0.5, sy + r * 0.5);
      ctx.lineTo(sx - r * 2, sy);
      ctx.lineTo(sx - r * 0.5, sy - r * 0.5);
      ctx.fill();
    }
  }
}

export function drawTnt(ctx: CanvasRenderingContext2D, p: Prop, x: number, gy: number, s: number, time: number, runTime: number): void {
  const w = p.w * s;
  const h = p.h * s;
  const lit = p.fuse >= 0;
  const shake = lit ? Math.sin(time * 70) * 0.04 * s : 0;
  const lw = Math.max(1.5, 0.06 * s);
  box(ctx, x + shake, gy - h, w, h, lit && Math.sin(runTime * 50) > 0 ? '#ffffff' : '#dc2626', lw, 0.06 * s);
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(x + shake + 0.08 * w, gy - h * 0.62, w * 0.84, h * 0.24);
  ctx.fillStyle = '#ffffff';
  ctx.font = `${Math.max(8, 0.34 * s)}px 'Lilita One', 'Arial Black', sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TNT', x + shake + w / 2, gy - h * 0.49);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // Fuse + spark
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1, 0.04 * s);
  ctx.beginPath();
  ctx.moveTo(x + w * 0.5, gy - h);
  ctx.quadraticCurveTo(x + w * 0.7, gy - h - 0.3 * s, x + w * 0.85, gy - h - 0.25 * s);
  ctx.stroke();
  if (lit || Math.sin(time * 9 + p.phase) > 0.6) {
    ctx.fillStyle = lit ? '#ffd34d' : 'rgba(255,211,77,0.7)';
    ctx.beginPath();
    ctx.arc(x + w * 0.85, gy - h - 0.25 * s, (lit ? 0.14 : 0.07) * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawDebris(ctx: CanvasRenderingContext2D, cam: View, list: Debris[]): void {
  ctx.lineJoin = 'round';
  for (const d of list) {
    const a = Math.min(1, d.life / 0.6);
    if (a <= 0) continue;
    ctx.globalAlpha = a;
    const x = toSX(cam, d.x);
    const y = toSY(cam, d.y);
    const w = Math.max(2, d.w * cam.ppm);
    const h = Math.max(2, d.h * cam.ppm);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-d.rot);
    if (d.flutter) {
      // Light pieces read as flat sheets that flip as they sway.
      const flip = Math.abs(Math.cos(d.phase + d.life * 6));
      ctx.fillStyle = d.color;
      ctx.fillRect(-w / 2, (-h / 2) * flip, w, Math.max(1, h * flip));
    } else {
      ctx.fillStyle = d.color;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = Math.max(1, Math.min(w, h) * 0.12);
      ctx.beginPath();
      ctx.rect(-w / 2, -h / 2, w, h);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function drawRings(ctx: CanvasRenderingContext2D, cam: View, rings: Ring[]): void {
  for (const r of rings) {
    const t = 1 - r.life / r.max;
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = Math.max(2, (1 - t) * 0.5 * cam.ppm);
    ctx.beginPath();
    ctx.arc(toSX(cam, r.x), toSY(cam, r.y), Math.max(1, r.r * t * cam.ppm), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
