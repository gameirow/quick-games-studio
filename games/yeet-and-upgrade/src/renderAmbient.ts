/**
 * Ambient life: things happening in the background so every zone feels busy (TikTok-brain mode).
 * Purely decorative and never collides. Everything is plain rects/arcs, positions come from
 * time + index hashes (no allocation, no state), and counts halve in low-detail mode.
 *
 * - drawAmbientSky: helicopters, banner planes, balloons, kites, fireworks, blimps, UFOs... (behind the far layer)
 * - drawAmbientNear: commuters, joggers, dogs, cyclists, dancers, tumbleweeds... walking along the near layer
 * - drawTraffic: cars, taxis and buses on the road in front of the sidewalk (world space)
 */
import { ZONES, type Zone } from './config.ts';
import type { Camera } from './render.ts';
import { tr } from './i18n.ts';

type Style = Zone['style'];
const OUTLINE = '#1d1b2e';
let low = false;
/** Set by render.ts each frame (mirrors gfx.low without an import cycle). */
export function setAmbientLow(v: boolean): void {
  low = v;
}

function hash01(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function wrap(v: number, span: number): number {
  return ((v % span) + span) % span;
}

// ---------------------------------------------------------------- sky
function plane(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, text: string, col: string): void {
  text = tr(text);
  // Small prop plane towing a banner.
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(x, y - 5 * u, 30 * u, 9 * u);
  ctx.fillStyle = col;
  ctx.fillRect(x + 10 * u, y - 14 * u, 8 * u, 26 * u);
  ctx.fillRect(x - 3 * u, y - 12 * u, 6 * u, 10 * u);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(x + 30 * u, y - 9 * u, 2 * u, 17 * u);
  ctx.strokeStyle = 'rgba(60,60,80,0.6)';
  ctx.lineWidth = 1.2 * u;
  ctx.beginPath();
  ctx.moveTo(x - 3 * u, y);
  ctx.lineTo(x - 26 * u, y);
  ctx.stroke();
  const bw = (text.length * 9 + 16) * u;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - 26 * u - bw, y - 9 * u, bw, 18 * u);
  ctx.fillStyle = col;
  ctx.font = `bold ${12 * u}px sans-serif`;
  ctx.fillText(text, x - 18 * u - bw, y + 5 * u);
}

function heli(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, time: number, col: string): void {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.ellipse(x, y, 16 * u, 9 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 36 * u, y - 3 * u, 24 * u, 4 * u);
  ctx.fillStyle = 'rgba(180,225,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(x + 7 * u, y - 2 * u, 7 * u, 5 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#374151';
  const r = Math.abs(Math.sin(time * 40)) * 26 * u + 4 * u;
  ctx.fillRect(x - r, y - 13 * u, r * 2, 2.5 * u);
  ctx.fillRect(x - 2 * u, y - 13 * u, 4 * u, 5 * u);
  ctx.fillRect(x - 14 * u, y + 10 * u, 28 * u, 2 * u);
}

function balloon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string): void {
  ctx.strokeStyle = 'rgba(60,60,80,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + r);
  ctx.quadraticCurveTo(x - r * 0.4, y + r * 2, x, y + r * 3);
  ctx.stroke();
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.85, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

function kite(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, time: number, col: string, ax: number, ay: number): void {
  ctx.strokeStyle = 'rgba(60,60,80,0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + 14 * u);
  ctx.quadraticCurveTo((x + ax) / 2, (y + ay) / 2 + 30 * u, ax, ay);
  ctx.stroke();
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x, y - 16 * u);
  ctx.lineTo(x + 11 * u, y);
  ctx.lineTo(x, y + 14 * u);
  ctx.lineTo(x - 11 * u, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  ctx.moveTo(x, y + 14 * u);
  for (let k = 1; k <= 4; k++) ctx.lineTo(x + Math.sin(time * 5 + k) * 5 * u, y + (14 + k * 8) * u);
  ctx.stroke();
}

const FW = ['#ff5fa8', '#ffe066', '#5fc8ff', '#7be07b', '#ff8a3d', '#c084fc'];
/** One firework every `period` seconds per slot: rocket trail, then a ring of sparks that fades. */
function firework(ctx: CanvasRenderingContext2D, W: number, topY: number, botY: number, u: number, time: number, slot: number): void {
  const period = 2.6;
  const t = time + slot * 0.97;
  const cycle = Math.floor(t / period);
  const p = (t % period) / period;
  const x = (0.1 + hash01(cycle * 7 + slot * 31) * 0.8) * W;
  const y = topY + hash01(cycle * 13 + slot) * (botY - topY) * 0.6;
  const col = FW[Math.floor(hash01(cycle * 3 + slot * 5) * FW.length)];
  const A = ctx.globalAlpha;
  if (p < 0.25) {
    const ry = botY + (y - botY) * (p / 0.25);
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(x - 1.5 * u, ry, 3 * u, 10 * u);
    return;
  }
  const q = (p - 0.25) / 0.75;
  const r = (30 + 75 * Math.sqrt(q)) * u;
  if (q < 0.12) {
    // Flash
    ctx.globalAlpha = A * (1 - q / 0.12);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 26 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = A * (1 - q);
  ctx.fillStyle = col;
  const n = low ? 12 : 22;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const sz = (6 - q * 3) * u;
    ctx.fillRect(x + Math.cos(a) * r - sz / 2, y + Math.sin(a) * r + q * q * 25 * u - sz / 2, sz, sz);
  }
  ctx.globalAlpha = A;
}

function blimp(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, text: string, body: string, lit: boolean): void {
  text = tr(text);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(x, y, 60 * u, 20 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 52 * u, y);
  ctx.lineTo(x - 72 * u, y - 18 * u);
  ctx.lineTo(x - 72 * u, y + 18 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#374151';
  ctx.fillRect(x - 10 * u, y + 18 * u, 22 * u, 7 * u);
  ctx.fillStyle = lit ? '#fff06b' : '#ffffff';
  ctx.font = `bold ${14 * u}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y + 5 * u);
  ctx.textAlign = 'left';
}

function bird(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, flap: number, col: string): void {
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(1.5, w * 0.22);
  ctx.beginPath();
  ctx.moveTo(x - w, y - flap);
  ctx.quadraticCurveTo(x - w * 0.4, y - w * 0.3, x, y + w * 0.2);
  ctx.quadraticCurveTo(x + w * 0.4, y - w * 0.3, x + w, y - flap);
  ctx.stroke();
}

function parrot(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, time: number, col: string): void {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.ellipse(x, y, 9 * u, 5 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 18 * u, y - 1 * u, 10 * u, 3 * u);
  const f = Math.sin(time * 14) * 8 * u;
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(x - 2 * u, y);
  ctx.lineTo(x - 6 * u, y - 10 * u - f);
  ctx.lineTo(x + 4 * u, y - 2 * u);
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(x + 8 * u, y - 2 * u, 4 * u, 3 * u);
}

function searchlight(ctx: CanvasRenderingContext2D, x: number, baseY: number, ang: number, H: number): void {
  const len = H;
  const A = ctx.globalAlpha;
  ctx.globalAlpha = A * 0.18;
  ctx.fillStyle = '#fff7c2';
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x + Math.sin(ang - 0.06) * len, baseY - Math.cos(ang - 0.06) * len);
  ctx.lineTo(x + Math.sin(ang + 0.06) * len, baseY - Math.cos(ang + 0.06) * len);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = A;
}

function jet(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, ang: number, tail: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-ang);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(0, 0, 34 * u, 6 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(-4 * u, 0);
  ctx.lineTo(-14 * u, 18 * u);
  ctx.lineTo(4 * u, 0);
  ctx.fill();
  ctx.fillStyle = tail;
  ctx.beginPath();
  ctx.moveTo(-26 * u, -2 * u);
  ctx.lineTo(-34 * u, -18 * u);
  ctx.lineTo(-24 * u, -18 * u);
  ctx.lineTo(-16 * u, -2 * u);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(-120 * u, -1.5 * u, 84 * u, 3 * u);
  ctx.restore();
}

function ufo(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, time: number): void {
  const A = ctx.globalAlpha;
  ctx.globalAlpha = A * (0.15 + 0.1 * Math.sin(time * 6));
  ctx.fillStyle = '#a7f3d0';
  ctx.beginPath();
  ctx.moveTo(x - 10 * u, y + 6 * u);
  ctx.lineTo(x - 40 * u, y + 120 * u);
  ctx.lineTo(x + 40 * u, y + 120 * u);
  ctx.lineTo(x + 10 * u, y + 6 * u);
  ctx.fill();
  ctx.globalAlpha = A;
  ctx.fillStyle = 'rgba(167,243,208,0.85)';
  ctx.beginPath();
  ctx.ellipse(x, y - 6 * u, 12 * u, 10 * u, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#9ca3af';
  ctx.beginPath();
  ctx.ellipse(x, y, 30 * u, 8 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let k = 0; k < 5; k++) {
    ctx.fillStyle = Math.sin(time * 8 + k) > 0 ? '#facc15' : '#f472b6';
    ctx.fillRect(x - 20 * u + k * 10 * u - 2 * u, y - 1 * u, 4 * u, 3 * u);
  }
}

/**
 * Sky life for one zone, drawn right after the distant ridge (behind the buildings).
 * `topY`..`botY` is the band of sky that stays visible near the ground.
 */
export function drawAmbientSky(ctx: CanvasRenderingContext2D, cam: Camera, style: Style, u: number, topY: number, botY: number, time: number): void {
  const W = cam.W;
  const span = W + 500 * u;
  const sx = (base: number, speed: number, par: number) => wrap(base * u + time * speed * u - (cam.bx ?? cam.x) * par * u, span) - 250 * u;
  ctx.lineCap = 'round';
  switch (style) {
    case 'office': {
      plane(ctx, sx(100, 40, 3), topY + 30 * u, u, 'HAPPY MONDAY :(', '#e0525a');
      heli(ctx, sx(700, -25, 4), topY + 90 * u + Math.sin(time * 1.3) * 8 * u, u, time, '#2f80ed');
      // Paper airplanes escaping the office.
      for (let k = 0; k < (low ? 2 : 4); k++) {
        const x = sx(200 + k * 330, 55 + k * 9, 6);
        const y = botY - 40 * u - k * 30 * u + Math.sin(time * 2 + k) * 14 * u;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(x + 12 * u, y);
        ctx.lineTo(x - 10 * u, y - 5 * u);
        ctx.lineTo(x - 6 * u, y + 5 * u);
        ctx.closePath();
        ctx.fill();
      }
      // A lost balloon drifting up.
      balloon(ctx, sx(450, 12, 2), botY - ((time * 18) % (botY - topY + 60 * u)), 13 * u, '#ff5fa8');
      break;
    }
    case 'suburb': {
      kite(ctx, sx(150, 6, 4), topY + 70 * u + Math.sin(time * 1.5) * 12 * u, u, time, '#ef4444', sx(150, 6, 4) - 40 * u, botY + 60 * u);
      kite(ctx, sx(620, 4, 4), topY + 40 * u + Math.sin(time * 1.2 + 2) * 10 * u, u, time, '#2563eb', sx(620, 4, 4) + 30 * u, botY + 60 * u);
      plane(ctx, sx(900, 35, 3), topY + 10 * u, u, 'GARAGE SALE!', '#16a34a');
      for (let k = 0; k < (low ? 2 : 5); k++) {
        const x = sx(300 + k * 47, 10, 2);
        balloon(ctx, x, botY - ((time * (16 + k * 3) + k * 40) % (botY - topY + 80 * u)), 12 * u, FW[k % FW.length]);
      }
      break;
    }
    case 'humps': {
      // Vultures circling and a crop-duster writing in the sky.
      for (let k = 0; k < 3; k++) {
        const a = time * 0.6 + (k * Math.PI * 2) / 3;
        const cx = sx(500, 0, 2) + Math.cos(a) * 60 * u;
        bird(ctx, cx, topY + 80 * u + Math.sin(a) * 20 * u, 14 * u, Math.sin(time * 3 + k) * 3 * u, '#3f2a14');
      }
      plane(ctx, sx(100, 45, 3), topY + 20 * u, u, 'HUMP DAY!', '#b45309');
      break;
    }
    case 'beach': {
      plane(ctx, sx(100, 40, 3), topY + 25 * u, u, "SURF'S UP!", '#0ea5e9');
      kite(ctx, sx(560, 5, 4), topY + 60 * u + Math.sin(time * 1.4) * 14 * u, u, time, '#f97316', sx(560, 5, 4) - 50 * u, botY + 80 * u);
      heli(ctx, sx(900, -20, 4), topY + 100 * u, u, time, '#ef4444');
      for (let k = 0; k < (low ? 2 : 4); k++) bird(ctx, sx(200 + k * 160, 30, 3), botY - 80 * u - k * 18 * u, 8 * u, Math.sin(time * 9 + k) * 4 * u, '#ffffff');
      break;
    }
    case 'city': {
      for (let k = 0; k < 3; k++) searchlight(ctx, ((k + 0.5) / 3) * W, botY + 40 * u, Math.sin(time * 0.5 + k * 2) * 0.5, cam.H);
      for (let k = 0; k < (low ? 2 : 4); k++) firework(ctx, W, topY, botY, u, time, k);
      blimp(ctx, sx(400, 10, 2), topY + 50 * u, u, 'TGIF!', '#3d2d6e', true);
      break;
    }
    case 'party': {
      for (let k = 0; k < (low ? 2 : 4); k++) firework(ctx, W, topY, botY, u, time, k + 7);
      blimp(ctx, sx(300, 12, 2), topY + 40 * u, u, 'WEEKEND!', '#ff5fa8', false);
      for (let k = 0; k < (low ? 4 : 10); k++) {
        const x = sx(80 + k * 91, 8, 2);
        balloon(ctx, x, botY - ((time * (20 + (k % 4) * 5) + k * 53) % (botY - topY + 80 * u)), 13 * u, FW[k % FW.length]);
      }
      break;
    }
    case 'airport': {
      // Jets taking off: they climb across the screen on a loop.
      for (let k = 0; k < 2; k++) {
        const p = ((time * 0.08 + k * 0.5) % 1);
        const x = -150 * u + p * (W + 300 * u);
        jet(ctx, x, botY - p * (botY - topY) * 0.9, u, 0.25, k ? '#ef4444' : '#2563eb');
      }
      heli(ctx, sx(600, -18, 4), topY + 60 * u, u, time, '#facc15');
      break;
    }
    case 'island': {
      for (let k = 0; k < (low ? 2 : 5); k++) parrot(ctx, sx(100 + k * 190, 45 + k * 6, 3), topY + 60 * u + k * 22 * u + Math.sin(time * 2 + k) * 10 * u, u, time + k, ['#ef4444', '#22c55e', '#3b82f6'][k % 3]);
      for (let k = 0; k < (low ? 1 : 2); k++) firework(ctx, W, topY, botY, u, time, k + 13);
      plane(ctx, sx(800, 30, 3), topY + 15 * u, u, 'ALOHA!', '#db2777');
      break;
    }
    case 'space': {
      ufo(ctx, sx(500, 20, 2) + Math.sin(time * 2) * 30 * u, topY + 70 * u + Math.sin(time * 3) * 10 * u, u, time);
      // Comet streaking across.
      const p = (time * 0.12) % 1;
      const cx = -100 * u + p * (W + 200 * u);
      const cy = topY + p * 120 * u;
      ctx.strokeStyle = 'rgba(186,230,253,0.6)';
      ctx.lineWidth = 4 * u;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - 90 * u, cy - 40 * u);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, 5 * u, 0, Math.PI * 2);
      ctx.fill();
      // Satellite with blinking panel.
      const sx2 = sx(900, -15, 3);
      ctx.fillStyle = '#d1d5db';
      ctx.fillRect(sx2 - 6 * u, topY + 140 * u, 12 * u, 12 * u);
      ctx.fillStyle = Math.sin(time * 4) > 0 ? '#3b82f6' : '#1e3a8a';
      ctx.fillRect(sx2 - 30 * u, topY + 143 * u, 22 * u, 6 * u);
      ctx.fillRect(sx2 + 8 * u, topY + 143 * u, 22 * u, 6 * u);
      break;
    }
  }
}

// ---------------------------------------------------------------- near layer: people and animals
interface Walker {
  shirt: string;
  pants: string;
  skin: string;
  item?: 'case' | 'bag' | 'board' | 'glow' | 'none';
  hop?: boolean;
  dance?: boolean;
}

function walker(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, time: number, w: Walker, dir: number, seed: number): void {
  const sc = u * 0.95;
  const ph = time * 9 + seed * 7;
  const hop = w.hop ? Math.abs(Math.sin(ph * 0.5)) * 14 * sc : w.dance ? Math.abs(Math.sin(ph * 0.8)) * 8 * sc : Math.abs(Math.sin(ph)) * 1.5 * sc;
  const by = y - hop;
  const sw = Math.sin(ph) * 6 * sc;
  ctx.strokeStyle = w.pants;
  ctx.lineWidth = 4 * sc;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, by - 16 * sc);
  ctx.lineTo(x + sw, by);
  ctx.moveTo(x, by - 16 * sc);
  ctx.lineTo(x - sw, by);
  ctx.stroke();
  ctx.fillStyle = w.shirt;
  ctx.fillRect(x - 5 * sc, by - 31 * sc, 10 * sc, 16 * sc);
  ctx.strokeStyle = w.shirt;
  ctx.lineWidth = 3.5 * sc;
  ctx.beginPath();
  if (w.dance) {
    ctx.moveTo(x - 4 * sc, by - 28 * sc);
    ctx.lineTo(x - 10 * sc, by - 40 * sc + Math.sin(ph) * 4 * sc);
    ctx.moveTo(x + 4 * sc, by - 28 * sc);
    ctx.lineTo(x + 10 * sc, by - 40 * sc - Math.sin(ph) * 4 * sc);
  } else {
    ctx.moveTo(x, by - 28 * sc);
    ctx.lineTo(x - sw * 0.7, by - 17 * sc);
    ctx.moveTo(x, by - 28 * sc);
    ctx.lineTo(x + sw * 0.7, by - 17 * sc);
  }
  ctx.stroke();
  ctx.fillStyle = w.skin;
  ctx.beginPath();
  ctx.arc(x, by - 36 * sc, 5.5 * sc, 0, Math.PI * 2);
  ctx.fill();
  switch (w.item) {
    case 'case':
      ctx.fillStyle = '#5b3a1e';
      ctx.fillRect(x + sw * 0.7 - 4 * sc, by - 18 * sc, 9 * sc, 7 * sc);
      break;
    case 'bag':
      ctx.fillStyle = '#7c3aed';
      ctx.fillRect(x + dir * 6 * sc, by - 6 * sc, 12 * sc * dir, 10 * sc);
      ctx.fillRect(x + dir * 6 * sc, by - 3 * sc, 2 * sc * dir, 3 * sc);
      break;
    case 'board':
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.ellipse(x - dir * 7 * sc, by - 22 * sc, 3.5 * sc, 16 * sc, 0.15 * dir, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'glow':
      ctx.fillStyle = FW[Math.floor(seed * 5) % FW.length];
      ctx.fillRect(x + 8 * sc, by - 46 * sc + Math.sin(ph) * 3 * sc, 3 * sc, 10 * sc);
      break;
  }
}

function dog(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, time: number, col: string, dir: number): void {
  const ph = time * 14;
  const b = Math.abs(Math.sin(ph)) * 2 * u;
  ctx.fillStyle = col;
  ctx.fillRect(x - 9 * u, y - 10 * u - b, 18 * u, 7 * u);
  ctx.beginPath();
  ctx.arc(x + dir * 10 * u, y - 13 * u - b, 4.5 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = col;
  ctx.lineWidth = 2.5 * u;
  ctx.beginPath();
  for (const lx of [-6, 6]) {
    ctx.moveTo(x + lx * u, y - 4 * u - b);
    ctx.lineTo(x + lx * u + Math.sin(ph + lx) * 3 * u, y);
  }
  ctx.moveTo(x - dir * 9 * u, y - 9 * u - b);
  ctx.lineTo(x - dir * 14 * u, y - 15 * u - b + Math.sin(time * 25) * 2 * u);
  ctx.stroke();
}

function cyclist(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, time: number, shirt: string): void {
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2 * u;
  for (const wx of [-10, 10]) {
    ctx.beginPath();
    ctx.arc(x + wx * u, y - 7 * u, 7 * u, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x - 10 * u, y - 7 * u);
  ctx.lineTo(x, y - 16 * u);
  ctx.lineTo(x + 10 * u, y - 7 * u);
  ctx.stroke();
  ctx.fillStyle = shirt;
  ctx.fillRect(x - 4 * u, y - 32 * u, 8 * u, 15 * u);
  ctx.fillStyle = '#ffdfc4';
  ctx.beginPath();
  ctx.arc(x + 2 * u, y - 37 * u, 5 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#374151';
  ctx.lineWidth = 3 * u;
  const a = time * 10;
  ctx.beginPath();
  ctx.moveTo(x, y - 18 * u);
  ctx.lineTo(x + Math.cos(a) * 5 * u, y - 9 * u + Math.sin(a) * 5 * u);
  ctx.stroke();
}

function tumbleweed(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, time: number, seed: number): void {
  const r = 9 * u;
  const by = y - r - Math.abs(Math.sin(time * 4 + seed)) * 10 * u;
  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = 1.5 * u;
  ctx.beginPath();
  ctx.arc(x, by, r, 0, Math.PI * 2);
  const a = time * 6;
  for (let k = 0; k < 3; k++) {
    ctx.moveTo(x + Math.cos(a + k * 2) * r, by + Math.sin(a + k * 2) * r);
    ctx.lineTo(x - Math.cos(a + k * 2) * r, by - Math.sin(a + k * 2) * r);
  }
  ctx.stroke();
}

function beachBall(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, time: number, seed: number): void {
  const by = y - 7 * u - Math.abs(Math.sin(time * 3 + seed)) * 40 * u;
  const cols = ['#ef4444', '#ffffff', '#3b82f6', '#facc15'];
  for (let k = 0; k < 4; k++) {
    ctx.fillStyle = cols[k];
    ctx.beginPath();
    ctx.moveTo(x, by);
    ctx.arc(x, by, 7 * u, time * 3 + (k * Math.PI) / 2, time * 3 + ((k + 1) * Math.PI) / 2);
    ctx.fill();
  }
}

const SKINS = ['#ffdfc4', '#f1c27d', '#c68642', '#8d5524', '#e0ac69'];
const SHIRTS = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6', '#ffffff'];
const PANTS = ['#1f2937', '#374151', '#1e3a8a', '#78350f', '#4b5563'];

/** People and animals walking along the near layer's ground line (`yN`), at the near layer's parallax. */
export function drawAmbientNear(ctx: CanvasRenderingContext2D, cam: Camera, style: Style, u: number, yN: number, time: number): void {
  const W = cam.W;
  const span = W + 200 * u;
  const n = low ? 4 : 9;
  for (let i = 0; i < n; i++) {
    const h = hash01(i * 19 + style.length * 7);
    const dir = h > 0.5 ? 1 : -1;
    const speed = (18 + h * 26) * dir;
    const x = wrap(i * (span / n) + h * 80 * u + time * speed * u - (cam.bx ?? cam.x) * 22 * 0.4 * u, span) - 100 * u;
    const y = yN - (hash01(i * 3) * 6) * u;
    const look: Walker = { shirt: SHIRTS[i % SHIRTS.length], pants: PANTS[i % PANTS.length], skin: SKINS[(i * 3) % SKINS.length], item: 'none' };
    const kind = Math.floor(hash01(i * 41 + 9) * 4);
    switch (style) {
      case 'office':
        if (kind === 0) dog(ctx, x + dir * 22 * u, y, u, time, '#c58a4a', dir);
        if (kind === 3) cyclist(ctx, x, y, u, time, look.shirt);
        else walker(ctx, x, y, u, time, { ...look, item: kind === 1 ? 'case' : 'bag', shirt: kind === 1 ? '#2f3542' : look.shirt }, dir, h);
        break;
      case 'suburb':
        if (kind === 0) {
          dog(ctx, x + dir * 22 * u, y, u, time, ['#c58a4a', '#ffffff', '#1d1b2e'][i % 3], dir);
          walker(ctx, x, y, u, time, look, dir, h);
        } else if (kind === 1) cyclist(ctx, x, y, u, time, look.shirt);
        else walker(ctx, x, y, u, time, { ...look, hop: kind === 2 }, dir, h);
        break;
      case 'humps':
        if (kind <= 1) tumbleweed(ctx, x, y, u, time, h * 10);
        else walker(ctx, x, y, u, time, { ...look, shirt: '#b45309' }, dir, h);
        break;
      case 'beach':
        if (kind === 0) beachBall(ctx, x, y, u, time, h * 10);
        else if (kind === 1) dog(ctx, x, y, u, time, '#f5deb3', dir);
        else walker(ctx, x, y, u, time, { ...look, item: kind === 2 ? 'board' : 'none' }, dir, h);
        break;
      case 'city':
        walker(ctx, x, y, u, time, { ...look, item: 'glow', dance: kind >= 2 }, dir, h);
        break;
      case 'party':
        walker(ctx, x, y, u, time, { ...look, dance: true, hop: kind === 0 }, dir, h);
        break;
      case 'airport':
        walker(ctx, x, y, u, time, { ...look, item: 'bag' }, dir, h);
        break;
      case 'island':
        if (kind === 0) beachBall(ctx, x, y, u, time, h * 10);
        else walker(ctx, x, y, u, time, { ...look, dance: kind === 1, item: kind === 2 ? 'board' : 'none' }, dir, h);
        break;
      case 'space':
        // Astronauts bouncing in low gravity.
        walker(ctx, x, y, u, time * 0.5, { shirt: '#f8fafc', pants: '#e5e7eb', skin: '#bfdbfe', hop: true }, dir, h);
        break;
    }
  }
}

// ---------------------------------------------------------------- road traffic (world space)
function car(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, dir: number, kind: number, col: string, night: boolean, time: number): void {
  // x = center, y = road surface (wheel bottom), s = pixels per meter. Kinds: 0 car, 1 taxi, 2 bus, 3 van.
  const len = (kind === 2 ? 7 : kind === 3 ? 4.6 : 3.8) * s;
  const hgt = (kind === 2 ? 2.4 : kind === 3 ? 1.9 : 1.2) * s;
  const body = kind === 1 ? '#facc15' : col;
  ctx.fillStyle = body;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1.5, 0.07 * s);
  ctx.lineJoin = 'round';
  const x0 = x - len / 2;
  if (kind === 0 || kind === 1) {
    // Cabin (behind the body so the outline reads as one shape)
    ctx.beginPath();
    ctx.roundRect(x0 + len * 0.2, y - hgt - 0.98 * s, len * 0.54, 0.8 * s, 0.25 * s);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(x0, y - hgt - 0.3 * s, len, hgt, 0.3 * s);
  ctx.fill();
  ctx.stroke();
  if (kind === 0 || kind === 1) {
    ctx.fillStyle = 'rgba(190,230,255,0.9)';
    ctx.fillRect(x0 + len * 0.27, y - hgt - 0.85 * s, len * 0.18, 0.5 * s);
    ctx.fillRect(x0 + len * 0.49, y - hgt - 0.85 * s, len * 0.18, 0.5 * s);
    if (kind === 1) {
      ctx.fillStyle = '#1d1b2e';
      ctx.fillRect(x0 + len * 0.42, y - hgt - 1.15 * s, len * 0.16, 0.2 * s);
    }
  } else {
    ctx.fillStyle = 'rgba(190,230,255,0.9)';
    const nw = kind === 2 ? 6 : 2;
    for (let k = 0; k < nw; k++) ctx.fillRect(x0 + (0.3 + k * 1.05) * s, y - hgt - 0.1 * s, 0.75 * s, 0.6 * s);
    if (kind === 3) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.max(8, 0.45 * s)}px sans-serif`;
      ctx.fillText('PIZZA', x0 + 0.4 * s, y - 0.7 * s);
    }
  }
  for (const wx of [0.2, 0.8]) {
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(x0 + len * wx, y - 0.3 * s, 0.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9ca3af';
    ctx.beginPath();
    ctx.arc(x0 + len * wx, y - 0.3 * s, 0.17 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Lights: always a little glow at the front; real beams at night.
  const fx = dir > 0 ? x0 + len : x0;
  ctx.fillStyle = '#fff7c2';
  ctx.fillRect(fx - (dir > 0 ? 0.2 * s : 0), y - 0.9 * s, 0.2 * s, 0.25 * s);
  if (night) {
    const A = ctx.globalAlpha;
    ctx.globalAlpha = A * 0.25;
    ctx.beginPath();
    ctx.moveTo(fx, y - 0.8 * s);
    ctx.lineTo(fx + dir * 5 * s, y - 1.4 * s);
    ctx.lineTo(fx + dir * 5 * s, y - 0.1 * s);
    ctx.fill();
    ctx.globalAlpha = A;
  }
  // Honk! now and then.
  if (Math.sin(time * 1.7 + x * 0.01) > 0.985) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.max(9, 0.5 * s)}px sans-serif`;
    ctx.fillText(tr('HONK!'), x - 0.8 * s, y - hgt - 1.3 * s);
  }
}

const CAR_COLS = ['#ef4444', '#3b82f6', '#22c55e', '#f97316', '#a855f7', '#e5e7eb', '#0ea5e9', '#ec4899'];

/** Cars, taxis, buses and pizza vans on the road below the sidewalk (Monday and Friday streets). */
export function drawTraffic(ctx: CanvasRenderingContext2D, cam: Camera, time: number): void {
  const s = cam.ppm;
  if (s < 6) return;
  const gy = cam.H / 2 - (0 - cam.y) * s;
  if (gy > cam.H + 2) return;
  const L = cam.x - cam.W / 2 / s - 10;
  const R = cam.x + cam.W / 2 / s + 10;
  // Only the zones with a street (Monday office road, Friday city road).
  const streets: [number, number, boolean][] = [];
  for (let i = 0; i < ZONES.length; i++) {
    const st = ZONES[i].style;
    if (st !== 'office' && st !== 'city') continue;
    // Monday's street also runs behind the slingshot, so cars drive in from the left edge of the screen.
    const a = i === 0 ? L : Math.max(L, ZONES[i].start);
    const b = Math.min(R, ZONES[i + 1]?.start ?? 1e9);
    if (a < b) streets.push([a, b, st === 'city']);
  }
  if (!streets.length) return;
  const lanes = low ? 1 : 2;
  for (let lane = 0; lane < lanes; lane++) {
    const dir = lane === 0 ? 1 : -1;
    const speed = (lane === 0 ? 11 : 8) * dir;
    const gap = lane === 0 ? 16 : 21;
    const roadY = gy + (lane === 0 ? 1.15 : 2.5) * s;
    const shift = time * speed;
    const k0 = Math.floor((L - shift) / gap);
    const k1 = Math.ceil((R - shift) / gap);
    for (let k = k0; k <= k1; k++) {
      const h = hash01(k * 17 + lane * 101);
      if (h < 0.25) continue; // gaps in traffic
      const wx = k * gap + shift + h * 5;
      const st = streets.find(([a, b]) => wx >= a - 4 && wx <= b + 4);
      if (!st) continue;
      const kind = h > 0.9 ? 2 : h > 0.8 ? 3 : h > 0.6 ? 1 : 0;
      car(ctx, (wx - cam.x) * s + cam.W / 2, roadY, s, dir, kind, CAR_COLS[Math.floor(h * 97) % CAR_COLS.length], st[2], time);
    }
  }
}
