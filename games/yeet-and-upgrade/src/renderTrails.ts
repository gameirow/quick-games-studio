/**
 * Cosmetic trails. Every bit (leaf, sheet of paper, flame, lollipop...) is drawn once into a small sprite and then
 * stamped with drawImage, so a detailed leaf costs the same per frame as a plain square. Some trails also have a
 * ribbon that follows the flight path (rainbow, slime, cotton candy, galaxy, fire).
 */
import type { Camera } from './render.ts';
import type { TrailDef, TrailShape } from './config.ts';

const INK = '#1d1b2e';
const SIZE = 72;
const sprites = new Map<string, HTMLCanvasElement>();

/** Flat things tumble like a card in the wind instead of only spinning. */
const FLAT = new Set<TrailShape>(['maple', 'oak', 'leaf', 'sheet', 'note', 'flake', 'tri']);
/** Things that keep their right way up. */
const UPRIGHT = new Set<TrailShape>(['bubble', 'puff', 'smoke', 'flame', 'drop']);

function mix(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number): number => Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** Draw a shape centred on 0,0 inside a box of about -30..30. */
function paint(g: CanvasRenderingContext2D, shape: TrailShape, c: string): void {
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.fillStyle = c;
  const fs = (): void => {
    g.fill();
    g.stroke();
  };
  switch (shape) {
    case 'maple': {
      // Half outline of a maple leaf, mirrored: five pointed lobes and a stem.
      const half = [[0, -29], [5, -19], [10, -21], [9, -10], [17, -16], [19, -11], [28, -10], [23, -3], [26, 2], [12, 10], [14, 16], [2, 14]];
      g.beginPath();
      g.moveTo(0, -29);
      for (const [x, y] of half) g.lineTo(x, y);
      for (const [x, y] of [...half].reverse()) g.lineTo(-x, y);
      g.closePath();
      fs();
      g.save();
      g.clip();
      g.fillStyle = mix(c, 0.28);
      g.fillRect(0, -32, 32, 64);
      g.restore();
      g.strokeStyle = mix(c, -0.42);
      g.lineWidth = 2;
      g.beginPath();
      for (const [x, y] of [[0, -20], [19, -8], [-19, -8], [11, 10], [-11, 10]]) {
        g.moveTo(0, 11);
        g.lineTo(x, y);
      }
      g.stroke();
      g.strokeStyle = INK;
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(0, 13);
      g.quadraticCurveTo(1, 22, 6, 29);
      g.stroke();
      break;
    }
    case 'oak': {
      // Wavy rounded lobes down both sides.
      g.beginPath();
      g.moveTo(0, -28);
      for (const k of [1, -1]) {
        const ys = k === 1 ? [-28, -17, -5, 7, 19] : [19, 7, -5, -17, -28];
        const w = [0, 11, 16, 14, 2];
        for (let i = 1; i < 5; i++) {
          const a = k === 1 ? i : 4 - i;
          const b = k === 1 ? i - 1 : 5 - i;
          const out = Math.max(w[a], w[b]) + 7;
          g.quadraticCurveTo(k * out, (ys[i] + ys[i - 1]) / 2, k * w[a] * 0.62, ys[i]);
        }
      }
      g.closePath();
      fs();
      g.save();
      g.clip();
      g.fillStyle = mix(c, -0.16);
      g.fillRect(-32, -32, 32, 64);
      g.restore();
      g.strokeStyle = mix(c, -0.45);
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, -20);
      g.lineTo(0, 19);
      for (const y of [-9, 2, 12]) {
        g.moveTo(-9, y - 5);
        g.lineTo(0, y);
        g.lineTo(9, y - 5);
      }
      g.stroke();
      g.strokeStyle = INK;
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(0, 18);
      g.lineTo(-3, 29);
      g.stroke();
      break;
    }
    case 'leaf':
      // Simple pointed birch leaf.
      g.beginPath();
      g.moveTo(0, -27);
      g.bezierCurveTo(21, -14, 19, 10, 0, 20);
      g.bezierCurveTo(-19, 10, -21, -14, 0, -27);
      fs();
      g.fillStyle = mix(c, 0.3);
      g.beginPath();
      g.moveTo(1, -22);
      g.bezierCurveTo(16, -12, 15, 8, 1, 17);
      g.fill();
      g.strokeStyle = mix(c, -0.45);
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, -18);
      g.lineTo(0, 20);
      for (const y of [-6, 4, 13]) {
        g.moveTo(-10, y - 7);
        g.lineTo(0, y);
        g.lineTo(10, y - 7);
      }
      g.stroke();
      g.strokeStyle = INK;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, 20);
      g.lineTo(2, 29);
      g.stroke();
      break;
    case 'sheet':
      // A report: folded corner, red headline, text lines, a tiny chart.
      g.beginPath();
      g.moveTo(-20, -27);
      g.lineTo(10, -27);
      g.lineTo(20, -17);
      g.lineTo(20, 27);
      g.lineTo(-20, 27);
      g.closePath();
      fs();
      g.fillStyle = '#cbd5e1';
      g.beginPath();
      g.moveTo(10, -27);
      g.lineTo(10, -17);
      g.lineTo(20, -17);
      g.closePath();
      fs();
      g.fillStyle = '#e11d48';
      g.fillRect(-14, -20, 18, 5);
      g.fillStyle = '#94a3b8';
      for (const y of [-10, -4, 2]) g.fillRect(-14, y, y === 2 ? 17 : 28, 3);
      g.fillStyle = '#2f80ed';
      g.fillRect(-13, 14, 5, 8);
      g.fillStyle = '#34c46a';
      g.fillRect(-5, 10, 5, 12);
      g.fillStyle = '#ffb02e';
      g.fillRect(3, 17, 5, 5);
      break;
    case 'plane':
      // Paper plane.
      g.beginPath();
      g.moveTo(30, -3);
      g.lineTo(-27, -22);
      g.lineTo(-15, -1);
      g.lineTo(-24, 18);
      g.closePath();
      fs();
      g.fillStyle = mix(c, -0.2);
      g.beginPath();
      g.moveTo(30, -3);
      g.lineTo(-15, -1);
      g.lineTo(-9, 19);
      g.closePath();
      fs();
      break;
    case 'note':
      // Sticky note with a scribble.
      g.beginPath();
      g.moveTo(-21, -21);
      g.lineTo(21, -21);
      g.lineTo(21, 12);
      g.lineTo(12, 21);
      g.lineTo(-21, 21);
      g.closePath();
      fs();
      g.fillStyle = mix(c, -0.22);
      g.beginPath();
      g.moveTo(21, 12);
      g.lineTo(12, 12);
      g.lineTo(12, 21);
      g.closePath();
      fs();
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(-12, -8);
      for (let i = 0; i < 5; i++) g.lineTo(-8 + i * 5, i % 2 ? -8 : -13);
      g.moveTo(-12, 3);
      g.lineTo(6, 3);
      g.stroke();
      break;
    case 'bubble': {
      const r = g.createRadialGradient(-6, -8, 4, 0, 0, 28);
      r.addColorStop(0, 'rgba(255,255,255,0.05)');
      r.addColorStop(0.72, 'rgba(190,240,255,0.18)');
      r.addColorStop(0.88, c);
      r.addColorStop(1, 'rgba(255,255,255,0.95)');
      g.fillStyle = r;
      g.beginPath();
      g.arc(0, 0, 27, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(40,90,160,0.55)';
      g.lineWidth = 2;
      g.stroke();
      // Soap-film rainbow on the rim, and two window highlights.
      g.lineWidth = 3;
      for (const [col, a] of [['rgba(255,120,200,0.8)', 0.1], ['rgba(255,225,90,0.8)', 0.55], ['rgba(110,240,180,0.8)', 1]] as [string, number][]) {
        g.strokeStyle = col;
        g.beginPath();
        g.arc(0, 0, 21, a, a + 0.45);
        g.stroke();
      }
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(-11, -12, 8, 4.5, -0.75, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(-17, -1, 2.4, 0, Math.PI * 2);
      g.fill();
      break;
    }
    case 'pop':
      // A burst bubble: little dashes flying out.
      g.strokeStyle = '#ffffff';
      g.lineWidth = 4;
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.moveTo(Math.cos(a) * 17, Math.sin(a) * 17);
        g.lineTo(Math.cos(a) * 27, Math.sin(a) * 27);
      }
      g.stroke();
      break;
    case 'flame': {
      const tongue = (k: number, col: string): void => {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, 26);
        g.bezierCurveTo(-25 * k, 26, -24 * k, 2, -11 * k, 26 - 34 * k);
        g.quadraticCurveTo(-8 * k, 26 - 22 * k, -3 * k, 26 - 24 * k);
        g.quadraticCurveTo(-6 * k, 26 - 44 * k, 5 * k, 26 - 55 * k);
        g.quadraticCurveTo(4 * k, 26 - 38 * k, 14 * k, 26 - 30 * k);
        g.bezierCurveTo(26 * k, 26 - 16 * k, 22 * k, 26, 0, 26);
        g.fill();
      };
      tongue(1, c);
      tongue(0.72, mix(c, 0.35));
      tongue(0.45, '#fff3b0');
      break;
    }
    case 'ember':
      g.fillStyle = c;
      g.beginPath();
      g.arc(0, 0, 20, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff3b0';
      g.beginPath();
      g.arc(0, 0, 10, 0, Math.PI * 2);
      g.fill();
      break;
    case 'smoke':
    case 'puff': {
      const blobs = [[-13, 5, 14], [12, 6, 14], [0, -7, 17], [-2, 9, 14]];
      if (shape === 'puff') {
        g.fillStyle = mix(c, -0.28);
        g.beginPath();
        for (const [x, y, r] of blobs) {
          g.moveTo(x + r + 2.5, y);
          g.arc(x, y, r + 2.5, 0, Math.PI * 2);
        }
        g.fill();
      }
      g.fillStyle = c;
      g.beginPath();
      for (const [x, y, r] of blobs) {
        g.moveTo(x + r, y);
        g.arc(x, y, r, 0, Math.PI * 2);
      }
      g.fill();
      if (shape === 'puff') {
        g.fillStyle = mix(c, 0.6);
        g.beginPath();
        g.ellipse(-3, -13, 9, 5, -0.3, 0, Math.PI * 2);
        g.ellipse(13, 0, 5, 3, -0.3, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }
    case 'drop':
      // Slime glob with a tail and a fat highlight.
      g.beginPath();
      g.moveTo(0, -29);
      g.bezierCurveTo(5, -12, 21, -5, 21, 9);
      g.arc(0, 9, 21, 0, Math.PI);
      g.bezierCurveTo(-21, -5, -5, -12, 0, -29);
      g.strokeStyle = mix(c, -0.62);
      fs();
      g.fillStyle = mix(c, -0.2);
      g.beginPath();
      g.arc(0, 9, 18, 0.2, Math.PI - 0.5);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.9)';
      g.beginPath();
      g.ellipse(-8, 3, 4, 8, 0.35, 0, Math.PI * 2);
      g.fill();
      break;
    case 'bone':
      // Something that fell into the slime.
      g.fillStyle = '#f8fafc';
      g.lineWidth = 3;
      g.beginPath();
      for (const [x, y] of [[-19, -7], [-19, 7], [19, -7], [19, 7]]) {
        g.moveTo(x + 8, y);
        g.arc(x, y, 8, 0, Math.PI * 2);
      }
      g.rect(-19, -6, 38, 12);
      g.stroke();
      g.fill();
      break;
    case 'lolli':
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(0, 6);
      g.lineTo(0, 30);
      g.stroke();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 4;
      g.stroke();
      g.strokeStyle = INK;
      g.lineWidth = 3;
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(0, -9, 19, 0, Math.PI * 2);
      fs();
      // Swirl
      g.strokeStyle = c;
      g.lineWidth = 6;
      g.beginPath();
      for (let a = 0; a < Math.PI * 4.6; a += 0.25) g.lineTo(Math.cos(a) * a * 1.08, -9 + Math.sin(a) * a * 1.08);
      g.stroke();
      break;
    case 'sweet':
      // Wrapped candy.
      for (const k of [-1, 1]) {
        g.fillStyle = mix(c, 0.35);
        g.beginPath();
        g.moveTo(k * 12, 0);
        g.lineTo(k * 29, -13);
        g.lineTo(k * 24, 0);
        g.lineTo(k * 29, 13);
        g.closePath();
        fs();
      }
      g.fillStyle = c;
      g.beginPath();
      g.arc(0, 0, 15, 0, Math.PI * 2);
      fs();
      g.strokeStyle = '#ffffff';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(-13, 0, 13, -0.75, 0.75);
      g.moveTo(9.5, -8.9);
      g.arc(0, 0, 13, -0.75, 0.75);
      g.stroke();
      break;
    case 'flake':
      g.beginPath();
      g.rect(-22, -11, 44, 22);
      g.fill();
      g.fillStyle = mix(c, 0.4);
      g.fillRect(-22, -11, 44, 8);
      break;
    case 'tri':
      g.beginPath();
      g.moveTo(0, -22);
      g.lineTo(22, 16);
      g.lineTo(-22, 16);
      g.closePath();
      g.fill();
      break;
    case 'curl':
      // Paper streamer.
      g.lineWidth = 10;
      g.strokeStyle = mix(c, -0.25);
      g.beginPath();
      for (let x = -27; x <= 27; x += 3) g.lineTo(x, Math.sin(x * 0.24) * 11);
      g.stroke();
      g.lineWidth = 6;
      g.strokeStyle = c;
      g.stroke();
      break;
    case 'star': {
      // Fat cartoon star.
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 13 : 28;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      fs();
      g.fillStyle = mix(c, 0.6);
      g.beginPath();
      g.ellipse(-5, -8, 4, 7, 0.5, 0, Math.PI * 2);
      g.fill();
      break;
    }
    case 'twinkle': {
      // Four-point glint with a soft glow.
      const r = g.createRadialGradient(0, 0, 1, 0, 0, 30);
      r.addColorStop(0, mix(c, 0.5));
      r.addColorStop(0.35, mix(c, 0.1).replace('rgb', 'rgba').replace(')', ',0.45)'));
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.fillRect(-32, -32, 64, 64);
      g.fillStyle = '#ffffff';
      g.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        g.lineTo(Math.cos(a) * 30, Math.sin(a) * 30);
        g.lineTo(Math.cos(a + Math.PI / 4) * 5.5, Math.sin(a + Math.PI / 4) * 5.5);
      }
      g.closePath();
      g.fill();
      break;
    }
    case 'planet':
      g.beginPath();
      g.arc(0, 0, 17, 0, Math.PI * 2);
      fs();
      g.save();
      g.clip();
      g.fillStyle = mix(c, -0.25);
      g.fillRect(-20, 4, 40, 5);
      g.fillStyle = mix(c, 0.4);
      g.fillRect(-20, -9, 40, 5);
      g.restore();
      // The ring passes in front at the bottom only.
      g.lineWidth = 8;
      g.beginPath();
      g.ellipse(0, 0, 28, 8, -0.3, -0.15, Math.PI + 0.15);
      g.stroke();
      g.strokeStyle = '#fde68a';
      g.lineWidth = 4;
      g.stroke();
      break;
  }
}

function sprite(shape: TrailShape, color: string): HTMLCanvasElement {
  const key = shape + color;
  let c = sprites.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = SIZE;
    const g = c.getContext('2d');
    if (g) {
      g.translate(SIZE / 2, SIZE / 2);
      paint(g, shape, color);
    }
    sprites.set(key, c);
  }
  return c;
}

export interface TrailBit {
  shape: TrailShape;
  color: string;
  rot: number;
  /** 1 = just born, 0 = gone. */
  a: number;
}

/** One bit of trail at a screen position; px = its size on screen. */
export function drawTrailBit(ctx: CanvasRenderingContext2D, b: TrailBit, x: number, y: number, px: number): void {
  let shape = b.shape;
  let size = px;
  let alpha = Math.min(1, b.a * 3);
  if (shape === 'bubble') {
    // Bubbles swell, then pop.
    if (b.a < 0.12) shape = 'pop';
    else size *= 0.55 + (1 - b.a) * 0.6;
    alpha = 1;
  } else if (shape === 'flame' || shape === 'ember') size *= 0.35 + b.a * 0.75;
  else if (shape === 'smoke') {
    size *= 1.5 - b.a * 0.8;
    alpha = b.a * 0.45;
  } else if (shape === 'twinkle') size *= 0.55 + 0.45 * Math.abs(Math.sin(b.rot * 4));
  ctx.globalAlpha = alpha;
  ctx.save();
  ctx.translate(x, y);
  if (FLAT.has(shape)) {
    // Flutter: sway from side to side while turning over in the air.
    ctx.translate(Math.sin(b.rot * 1.7) * px * 0.35, 0);
    ctx.rotate(b.rot * 0.6);
    const f = Math.cos(b.rot * 2.1);
    ctx.scale(Math.sign(f || 1) * Math.max(0.2, Math.abs(f)), 1);
  } else if (UPRIGHT.has(shape)) ctx.rotate(Math.sin(b.rot) * 0.2);
  else ctx.rotate(b.rot);
  ctx.drawImage(sprite(shape, b.color), -size / 2, -size / 2, size, size);
  ctx.restore();
}

interface Band {
  /** Offset from the flight path and width, in meters. */
  o: number;
  w: number;
  c: string;
  /** Wave: size (m) and waves per second. */
  wave?: number;
  hz?: number;
  ph?: number;
}
const RIBBONS: Partial<Record<TrailDef['id'], Band[]>> = {
  rainbow: [
    { o: 0, w: 1.14, c: INK },
    ...['#ff4d5e', '#ff9a3c', '#ffe14d', '#4ade80', '#38bdf8', '#a78bfa'].map((c, i) => ({ o: 0.43 - i * 0.172, w: 0.18, c })),
  ],
  candy: [
    { o: 0, w: 0.34, c: '#f472b6', wave: 0.28, hz: 1.4 },
    { o: 0, w: 0.34, c: '#93c5fd', wave: 0.28, hz: 1.4, ph: Math.PI },
    { o: 0, w: 0.12, c: '#ffffff', wave: 0.28, hz: 1.4, ph: Math.PI * 0.5 },
  ],
  slime: [
    { o: 0, w: 0.8, c: '#3f6212', wave: 0.06, hz: 1 },
    { o: 0, w: 0.62, c: '#84cc16', wave: 0.06, hz: 1 },
    { o: 0.13, w: 0.14, c: '#ecfccb', wave: 0.06, hz: 1 },
  ],
  fire: [
    { o: 0, w: 0.9, c: 'rgba(239,68,28,0.55)', wave: 0.12, hz: 5 },
    { o: 0, w: 0.56, c: 'rgba(255,154,46,0.8)', wave: 0.14, hz: 6, ph: 1 },
    { o: 0, w: 0.24, c: '#fff3b0', wave: 0.1, hz: 7, ph: 2 },
  ],
  galaxy: [
    { o: 0, w: 1.5, c: 'rgba(76,29,149,0.45)', wave: 0.12, hz: 0.7 },
    { o: 0.1, w: 0.9, c: 'rgba(168,85,247,0.5)', wave: 0.16, hz: 0.9, ph: 2 },
    { o: -0.1, w: 0.4, c: 'rgba(240,171,252,0.65)', wave: 0.2, hz: 1.1, ph: 4 },
  ],
};

/**
 * The ribbon along the recent flight path (pts: oldest first, world meters). Each band is one filled shape that
 * tapers to a point at the tail.
 */
export function drawRibbon(ctx: CanvasRenderingContext2D, cam: Camera, id: TrailDef['id'], pts: readonly { x: number; y: number }[], time: number): void {
  const bands = RIBBONS[id];
  const n = pts.length;
  if (!bands || n < 3) return;
  const sx = (i: number): number => (pts[i].x - cam.x) * cam.ppm + cam.W / 2;
  const sy = (i: number): number => cam.H / 2 - (pts[i].y - cam.y) * cam.ppm;
  ctx.globalAlpha = 1;
  const nx: number[] = [];
  const ny: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1);
    const b = Math.min(n - 1, i + 1);
    const dx = sx(b) - sx(a);
    const dy = sy(b) - sy(a);
    const l = Math.hypot(dx, dy) || 1;
    nx.push(dy / l);
    ny.push(-dx / l);
  }
  for (const b of bands) {
    ctx.fillStyle = b.c;
    ctx.beginPath();
    const edge = (i: number, side: number): void => {
      const t = i / (n - 1);
      const k = Math.min(1, t * 1.6) * cam.ppm;
      const off = (b.o + (b.wave ? Math.sin(i * 0.55 - time * (b.hz ?? 1) * 6 + (b.ph ?? 0)) * b.wave : 0) + (side * b.w) / 2) * k;
      ctx.lineTo(sx(i) + nx[i] * off, sy(i) + ny[i] * off);
    };
    for (let i = 0; i < n; i++) edge(i, 1);
    for (let i = n - 1; i >= 0; i--) edge(i, -1);
    ctx.fill();
  }
}

/** Wardrobe preview: a short stretch of the trail flowing out behind the player. */
export function drawTrailPreview(ctx: CanvasRenderingContext2D, cam: Camera, def: TrailDef, time: number): void {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= 16; i++) pts.push({ x: -3.1 + i * 0.19, y: 0.5 + Math.sin(i * 0.4 - time * 2.4) * 0.12 * (1 - i / 16) });
  drawRibbon(ctx, cam, def.id, pts, time);
  const n = 11;
  for (let i = 0; i < n; i++) {
    const f = (time * 0.45 + i / n) % 1;
    const bit = def.bits[i % def.bits.length];
    const h = Math.abs(Math.sin(i * 78.233) * 43758.5) % 1;
    const x = -0.3 - f * 2.7;
    const y = 0.5 + (h - 0.5) * 1.5 - def.gravity * 0.06 * f;
    const px = Math.max(12, bit.size * cam.ppm);
    drawTrailBit(ctx, { shape: bit.shape, color: bit.colors[i % bit.colors.length], rot: time * 1.6 + i * 2, a: 1 - f }, (x - cam.x) * cam.ppm + cam.W / 2, cam.H / 2 - (y - cam.y) * cam.ppm, px);
  }
  ctx.globalAlpha = 1;
}
