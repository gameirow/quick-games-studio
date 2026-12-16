/** Procedural Canvas 2D renderer: everything is drawn from shapes, except the optional painted skyline strips (bgArt.ts). */
import { drawTrailBit } from './renderTrails.ts';
import type { TrailShape } from './config.ts';
import { type BodyId, type CharFeature, type Costume, type HairStyleId, ROCKET_ANGLE, ZONES, zoneIndexAt, type HatId, type Outfit, type RideId, type Zone } from './config.ts';
import { hash01 } from './rng.ts';
import { tr } from './i18n.ts';
import { LAUNCH_ORIGIN, type Prop } from './sim.ts';
import { P, type LooseChair, type Ragdoll } from './ragdoll.ts';
import { drawSmashProp, drawTnt } from './renderSmash.ts';
import { drawProp2, setPeopleLook } from './renderProps2.ts';
import { drawAmbientNear, drawAmbientSky, setAmbientLow } from './renderAmbient.ts';
import { farStrip, keepStrips, type FarStrip } from './bgArt.ts';
import { drawHairLayer, type HairOpts } from './renderHair.ts';

export interface Camera {
  x: number;
  y: number;
  ppm: number;
  W: number;
  H: number;
  /** Where the scenery thinks we are (m). Follows the player only, so zooming never scrolls the background backwards. */
  bx?: number;
  /** Metres travelled per drawn frame: repeating ground stripes fade out before they strobe backwards. */
  scroll?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  gravity: number;
  spin: number;
  rot: number;
  /** Draw as a dot instead of a square (bubbles, sparks). */
  round?: boolean;
  /** A trail bit (leaf, flame, bubble...) instead of a square. */
  shape?: TrailShape;
}

export type Face = 'nervous' | 'scream' | 'ko' | 'happy' | 'dizzy';

const OUTLINE = '#1d1b2e';

/** Scenery position: the player's own distance, not the zoom-dependent camera centre. */
const bgX = (c: Camera): number => c.bx ?? c.x;
/** Opacity for a pattern repeating every `every` metres: gone before it can alias (the wagon-wheel effect). */
const stripes = (c: Camera, every: number): number => Math.max(0, Math.min(1, (0.42 - (c.scroll ?? 0) / every) / 0.2));

const toSX = (c: Camera, wx: number) => (wx - c.x) * c.ppm + c.W / 2;
const toSY = (c: Camera, wy: number) => c.H / 2 - (wy - c.y) * c.ppm;

// ---------- color helpers ----------
const rgbCache = new Map<string, [number, number, number]>();
function rgb(hex: string): [number, number, number] {
  let v = rgbCache.get(hex);
  if (!v) {
    const n = parseInt(hex.slice(1), 16);
    v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    rgbCache.set(hex, v);
  }
  return v;
}
interface ZoneBlend {
  a: Zone;
  b: Zone;
  t: number;
}
function zoneBlend(x: number): ZoneBlend {
  const i = zoneIndexAt(x);
  const a = ZONES[i];
  const b = ZONES[i + 1] ?? a;
  const t = b === a ? 0 : Math.min(1, Math.max(0, (x - (b.start - 90)) / 90));
  return { a, b, t };
}

// ---------- background ----------
type RGB = [number, number, number];
const lerp3 = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: RGB, a = 1): string => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const DARK: RGB = [20, 16, 30];
const SPACE: RGB = [10, 16, 52];
type ZoneColor = 'skyTop' | 'skyBottom' | 'ground' | 'groundEdge' | 'far' | 'near';
const zmix = (zb: ZoneBlend, key: ZoneColor): RGB => lerp3(rgb(zb.a[key]), rgb(zb.b[key]), zb.t);

/** Screen y of the ground when the camera is at rest (mirrors main.ts); anchor for vertical parallax. */
function restGroundY(cam: Camera): number {
  return cam.H - Math.min(cam.H * 0.2, 170);
}

function wrapX(v: number, span: number): number {
  return ((v % span) + span) % span;
}

/** Graphics settings. low = weak-laptop mode: fewer decorative layers (main.ts also lowers resolution). */
export const gfx = { low: false, festive: false, chibi: false };

/** Night-sky zones: stars on, birds off, faint clouds. */
const darkOf = (st: Zone['style']): number => (st === 'city' || st === 'space' ? 1 : 0);
/** How much of the view is in space (no clouds there). */
const spaceOf = (zb: ZoneBlend): number => (zb.a.style === 'space' ? 1 - zb.t : 0) + (zb.b.style === 'space' ? zb.t : 0);

export function drawBackground(ctx: CanvasRenderingContext2D, cam: Camera, time: number): void {
  const { W, H } = cam;
  setAmbientLow(gfx.low);
  const zb = zoneBlend(cam.x);
  // Painted far strips: this zone, the next, and Monday (every run starts there). Loaded lazily.
  const zi = zoneIndexAt(cam.x);
  keepStrips([ZONES[0].style, ZONES[zi].style, (ZONES[zi + 1] ?? ZONES[zi]).style], gfx.low);
  const u = Math.min(W, H) / 720;
  const groundY = toSY(cam, 0);
  // The higher you fly, the deeper the blue, until stars come out.
  const alt = Math.max(0, Math.min(1, (cam.y - 20) / 160));
  const top = lerp3(zmix(zb, 'skyTop'), SPACE, alt);
  const bottom = lerp3(zmix(zb, 'skyBottom'), zmix(zb, 'skyTop'), alt * 0.8);
  const g = ctx.createLinearGradient(0, 0, 0, Math.max(H * 0.5, Math.min(H, groundY)));
  g.addColorStop(0, css(top));
  g.addColorStop(1, css(bottom));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const night = darkOf(zb.a.style) * (1 - zb.t) + darkOf(zb.b.style) * zb.t;
  const starA = Math.max(night, Math.max(0, alt - 0.35) / 0.65);
  if (starA > 0.01) {
    ctx.fillStyle = '#fff';
    for (let i = 0, n = gfx.low ? 30 : 90; i < n; i++) {
      const x = wrapX(hash01(i * 13) * W * 1.3 - bgX(cam) * 0.5 * u, W);
      const y = hash01(i * 7 + 3) * H * 0.7;
      const tw = 0.55 + 0.45 * Math.sin(time * 3 + i);
      ctx.globalAlpha = starA * tw;
      const sz = (1 + hash01(i) * 2) * u;
      ctx.fillRect(x, y, sz, sz);
    }
    ctx.globalAlpha = 1;
  }

  // Sun / moon sit at infinity: fixed on screen, cross-fading between zones.
  drawSun(ctx, zb.a, W, H, u, time, 1 - zb.t);
  if (zb.t > 0) drawSun(ctx, zb.b, W, H, u, time, zb.t);

  const rest = restGroundY(cam);
  const lay = (f: number): number => rest + (groundY - rest) * f;

  // Two bands of sky clouds (far = small and slow), drifting down slowly as you climb.
  const cloudDrop = (groundY - rest) * 0.12;
  const cloudCol = night > 0.5 ? 'rgba(220,200,255,0.12)' : 'rgba(255,255,255,';
  for (const band of spaceOf(zb) > 0.5 ? [] : gfx.low ? [1] : [0, 1]) {
    const k = band === 0 ? 1.5 : 4;
    const seg = (band === 0 ? 220 : 330) * u;
    const off = bgX(cam) * k * u + time * (band === 0 ? 4 : 9) * u;
    const i0 = Math.floor(off / seg) - 1;
    ctx.fillStyle = night > 0.5 ? cloudCol : `${cloudCol}${band === 0 ? 0.45 : 0.85})`;
    for (let i = i0; i < i0 + W / seg + 3; i++) {
      if (hash01(i * 3 + band * 101 + 1) < 0.35) continue;
      const x = i * seg - off + hash01(i + band * 50) * 120 * u;
      const y = (band === 0 ? 30 + hash01(i * 5 + 9) * 120 : 60 + hash01(i * 5) * 200) * u + cloudDrop * (band === 0 ? 0.5 : 1);
      const sc = (band === 0 ? 0.45 : 0.7 + hash01(i * 9) * 0.8) * u;
      cloudShape(ctx, x, y, sc * 60);
    }
  }

  if (!gfx.low && night < 0.5 && alt < 0.6) drawBirds(ctx, cam, u, time, cloudDrop);

  if (gfx.low) {
    // One opaque layer set instead of two cross-faded ones.
    drawLayers(ctx, cam, zb.t < 0.5 ? zb.a : zb.b, 1, lay, u, time);
    return;
  }
  drawLayers(ctx, cam, zb.a, 1 - zb.t, lay, u, time);
  if (zb.t > 0) drawLayers(ctx, cam, zb.b, zb.t, lay, u, time);
}

function cloudShape(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.37, 0, 0, Math.PI * 2);
  ctx.ellipse(x + r * 0.66, y - r * 0.23, r * 0.7, r * 0.43, 0, 0, Math.PI * 2);
  ctx.ellipse(x - r * 0.63, y - r * 0.1, r * 0.57, r * 0.3, 0, 0, Math.PI * 2);
  ctx.ellipse(x + r * 0.1, y - r * 0.42, r * 0.5, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSun(ctx: CanvasRenderingContext2D, z: Zone, W: number, H: number, u: number, time: number, alpha: number): void {
  if (alpha <= 0.01) return;
  const spec: Record<Zone['style'], [number, number, number, string]> = {
    office: [0.8, 0.2, 34, '#fff3b0'],
    suburb: [0.74, 0.15, 38, '#fff59d'],
    humps: [0.72, 0.3, 62, '#ffb347'],
    beach: [0.82, 0.13, 40, '#fffde7'],
    city: [0.8, 0.17, 30, '#f5f3ff'],
    party: [0.76, 0.19, 42, '#fff176'],
    airport: [0.78, 0.16, 36, '#fff7cc'],
    island: [0.7, 0.4, 70, '#ff9a3c'],
    space: [0.78, 0.24, 52, '#3b82f6'],
  };
  const [fx, fy, rr, col] = spec[z.style];
  const x = W * fx;
  const y = H * fy;
  const r = rr * u;
  ctx.globalAlpha = alpha;
  const glow = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 4);
  glow.addColorStop(0, z.style === 'city' ? 'rgba(220,210,255,0.35)' : z.style === 'space' ? 'rgba(120,180,255,0.4)' : 'rgba(255,240,170,0.55)');
  glow.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
  if (z.style === 'party') {
    // Rotating cartoon rays
    ctx.fillStyle = 'rgba(255,241,118,0.55)';
    for (let k = 0; k < 10; k++) {
      const a = time * 0.4 + (k * Math.PI) / 5;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a - 0.12) * r * 1.2, y + Math.sin(a - 0.12) * r * 1.2);
      ctx.lineTo(x + Math.cos(a) * r * 2.3, y + Math.sin(a) * r * 2.3);
      ctx.lineTo(x + Math.cos(a + 0.12) * r * 1.2, y + Math.sin(a + 0.12) * r * 1.2);
      ctx.fill();
    }
  }
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  if (z.style === 'space') {
    // Earth seen from the Out of Office: green continents and a cloud swirl.
    ctx.fillStyle = '#4ade80';
    for (const [dx, dy, ex, ey] of [
      [-0.35, -0.2, 0.35, 0.25],
      [0.3, 0.25, 0.3, 0.35],
      [0.05, -0.55, 0.25, 0.12],
    ]) {
      ctx.beginPath();
      ctx.ellipse(x + dx * r, y + dy * r, ex * r, ey * r, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 0.08 * r;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.62, time * 0.1, time * 0.1 + 2.2);
    ctx.stroke();
  }
  if (z.style === 'city') {
    ctx.fillStyle = 'rgba(160,150,200,0.45)';
    for (const [dx, dy, cr] of [
      [-0.3, -0.2, 0.22],
      [0.25, 0.1, 0.16],
      [-0.05, 0.4, 0.12],
    ]) {
      ctx.beginPath();
      ctx.arc(x + dx * r, y + dy * r, cr * r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawBirds(ctx: CanvasRenderingContext2D, cam: Camera, u: number, time: number, drop: number): void {
  ctx.strokeStyle = 'rgba(40,40,60,0.55)';
  ctx.lineWidth = 2 * u;
  ctx.lineCap = 'round';
  const span = cam.W + 300 * u;
  for (let i = 0; i < 5; i++) {
    const x = wrapX(i * 290 * u + time * (26 + i * 5) * u - bgX(cam) * 2 * u, span) - 150 * u;
    const y = (0.18 + 0.07 * i) * cam.H + Math.sin(time * 1.3 + i * 2) * 8 * u + drop * 0.6;
    const flap = Math.sin(time * 9 + i * 1.7) * 5 * u;
    const w = (9 + (i % 3) * 2) * u;
    ctx.beginPath();
    ctx.moveTo(x - w, y - flap);
    ctx.quadraticCurveTo(x - w * 0.4, y - 3 * u, x, y + 2 * u);
    ctx.quadraticCurveTo(x + w * 0.4, y - 3 * u, x + w, y - flap);
    ctx.stroke();
  }
}

/** Distant ridge silhouette (mountains, mesas, skyline) in hazy air color. */
function drawRidge(ctx: CanvasRenderingContext2D, cam: Camera, z: Zone, baseY: number, u: number, color: string): void {
  const W = cam.W;
  const off = bgX(cam) * 22 * 0.06 * u;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-10, cam.H + 10);
  const stepPx = 6 * u;
  for (let sx = -10; sx <= W + 10; sx += stepPx) {
    const wx = (sx + off) / u;
    let h: number;
    switch (z.style) {
      case 'office':
      case 'city': {
        const cell = Math.floor(wx / 46);
        h = 70 + hash01(cell * 31 + (z.style === 'city' ? 7 : 0)) * (z.style === 'city' ? 190 : 120);
        break;
      }
      case 'humps':
        h = Math.min(120, 60 + Math.sin(wx * 0.006) * 70 + Math.sin(wx * 0.017 + 1) * 30);
        break;
      case 'beach':
        h = Math.max(0, Math.sin(wx * 0.004 + 2) * 60 - 20);
        break;
      case 'island': {
        // Volcano cones on the horizon.
        const cell = Math.floor(wx / 520);
        const local = wx - cell * 520;
        h = hash01(cell * 17) > 0.45 ? Math.max(0, 170 - Math.abs(local - 260) * 0.95) : Math.max(0, Math.sin(wx * 0.005) * 35);
        if (h > 150) h = 150; // flat crater top
        break;
      }
      case 'space':
        h = 40 + Math.abs(Math.sin(wx * 0.0031)) * 70 + Math.abs(Math.sin(wx * 0.013 + 1)) * 18;
        break;
      default:
        h = 80 + Math.sin(wx * 0.004) * 40 + Math.sin(wx * 0.011 + 1) * 22 + Math.sin(wx * 0.027 + 2) * 9;
    }
    ctx.lineTo(sx, baseY - h * u);
  }
  ctx.lineTo(W + 10, cam.H + 10);
  ctx.closePath();
  ctx.fill();
}

/** Painted far strip: its bottom edge sits on the far-layer line; it scrolls at the far layer's 0.18. */
function drawStrip(ctx: CanvasRenderingContext2D, cam: Camera, s: FarStrip, yF: number, u: number, fallback: string): void {
  const h = Math.round(s.h * u);
  const w = Math.round((s.img.naturalWidth * h) / s.img.naturalHeight);
  const top = Math.round(yF) - h;
  // Whole pixels, so neighbouring tiles meet without a hairline gap.
  for (let x = -Math.round(wrapX(bgX(cam) * 22 * 0.18 * u, w)); x < cam.W; x += w) ctx.drawImage(s.img, x, top, w, h);
  ctx.fillStyle = s.base || fallback;
  ctx.fillRect(0, top + h - 1, cam.W, cam.H - top - h + 11);
}

/** A palm with drooping, notched fronds (beach and island foreground). */
function drawPalm(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, sway: number, trunk: string, leaf: string, dark: string, nuts: boolean): void {
  const tx = x + 10 * u;
  const ty = y - 118 * u;
  ctx.fillStyle = trunk;
  ctx.beginPath();
  ctx.moveTo(x - 7 * u, y + 4 * u);
  ctx.quadraticCurveTo(x + 16 * u, y - 60 * u, tx - 3 * u, ty);
  ctx.lineTo(tx + 4 * u, ty);
  ctx.quadraticCurveTo(x + 27 * u, y - 58 * u, x + 7 * u, y + 4 * u);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 2 * u;
  ctx.beginPath();
  for (let k = 1; k < 7; k++) {
    const f = k / 7;
    const cx = (1 - f) * (1 - f) * x + 2 * f * (1 - f) * (x + 21 * u) + f * f * tx;
    const w = (7 - 3.5 * f) * u;
    ctx.moveTo(cx - w, y - 118 * f * u);
    ctx.quadraticCurveTo(cx, y - (118 * f - 4) * u, cx + w, y - 118 * f * u);
  }
  ctx.stroke();
  // Back fronds darker, front ones lighter; each is an arc with a toothed lower edge.
  const fronds: [number, number, string][] = [
    [-2.75, 50, dark], [-0.4, 50, dark], [-1.95, 44, dark], [-1.1, 46, dark],
    [-3.05, 56, leaf], [-0.08, 56, leaf], [-2.35, 54, leaf], [-0.8, 54, leaf],
  ];
  for (const [ang, len, c] of fronds) {
    const a = ang + sway;
    const L = len * u;
    const ex = tx + Math.cos(a) * L * 1.05;
    const ey = ty + Math.sin(a) * L * 0.72 + L * 0.5;
    const mx = tx + Math.cos(a) * L * 0.62;
    const my = ty + Math.sin(a) * L * 0.95 - L * 0.12;
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(tx, ty - 3 * u);
    ctx.quadraticCurveTo(mx, my - 5 * u, ex, ey);
    for (let k = 4; k >= 0; k--) {
      const f = k / 5;
      const px = (1 - f) * (1 - f) * tx + 2 * f * (1 - f) * mx + f * f * ex;
      const py = (1 - f) * (1 - f) * ty + 2 * f * (1 - f) * my + f * f * ey;
      const d = (k ? 13 - Math.abs(k - 2.2) * 2 : 2) * u;
      ctx.lineTo(px + Math.cos(a) * 5 * u, py + d);
      if (k) ctx.lineTo(px - Math.cos(a) * 1.5 * u, py + 3.5 * u);
    }
    ctx.closePath();
    ctx.fill();
  }
  if (nuts) {
    ctx.fillStyle = '#6b4423';
    for (const [dx, dy] of [[-5, 3], [5, 4], [0, 7]]) {
      ctx.beginPath();
      ctx.arc(tx + dx * u, ty + dy * u, 4.5 * u, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** A rounded saguaro: trunk and two bent arms, a lit side, ribs, maybe a flower. */
function drawCactus(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, dir: number, flower: boolean): void {
  const path = (): void => {
    ctx.beginPath();
    ctx.moveTo(x, y + 6 * u);
    ctx.lineTo(x, y - 70 * u);
    ctx.moveTo(x, y - 26 * u);
    ctx.lineTo(x + dir * 12 * u, y - 26 * u);
    ctx.quadraticCurveTo(x + dir * 23 * u, y - 26 * u, x + dir * 23 * u, y - 38 * u);
    ctx.lineTo(x + dir * 23 * u, y - 50 * u);
  };
  const arm2 = (): void => {
    ctx.moveTo(x, y - 36 * u);
    ctx.lineTo(x - dir * 10 * u, y - 36 * u);
    ctx.quadraticCurveTo(x - dir * 20 * u, y - 36 * u, x - dir * 20 * u, y - 46 * u);
    ctx.lineTo(x - dir * 20 * u, y - 54 * u);
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [c, w, off] of [['#2f6b45', 17, 0], ['#4f9a5f', 12.5, 1], ['#7cbf7a', 3, 3.5]] as [string, number, number][]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w * u;
    ctx.save();
    ctx.translate(off * u, 0);
    path();
    ctx.stroke();
    ctx.lineWidth = w * 0.8 * u;
    ctx.beginPath();
    arm2();
    ctx.stroke();
    ctx.restore();
  }
  if (flower) {
    ctx.fillStyle = '#ff7aa8';
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 4.5 * u, y - 80 * u + Math.sin(a) * 4 * u, 3.6 * u, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(x, y - 80 * u, 3 * u, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLayers(ctx: CanvasRenderingContext2D, cam: Camera, z: Zone, alpha: number, lay: (f: number) => number, u: number, time: number): void {
  if (alpha <= 0.01) return;
  ctx.globalAlpha = alpha;
  const W = cam.W;
  const H = cam.H;
  const sky = rgb(z.skyBottom);
  const yR = lay(0.25);
  const yF = lay(0.5);
  const yN = lay(0.75);
  const layer = (factor: number, segW: number, fn: (i: number, x: number) => void): void => {
    const off = bgX(cam) * 22 * factor * u;
    const s = segW * u;
    const i0 = Math.floor(off / s) - 1;
    for (let i = i0; i < i0 + W / s + 3; i++) fn(i, i * s - off);
  };

  drawRidge(ctx, cam, z, yR, u, css(lerp3(rgb(z.far), sky, 0.62)));
  drawAmbientSky(ctx, cam, z.style, u, yR - 230 * u, yN - 60 * u, time);

  if (z.style === 'suburb') {
    // Hot-air balloon drifting behind the far layer (kept with the painted strip too).
    const bx = wrapX(time * 14 * u - bgX(cam) * 3 * u + 300 * u, W + 300 * u) - 150 * u;
    const by = yR - 150 * u + Math.sin(time * 0.6) * 10 * u;
    ctx.fillStyle = '#ff8f6b';
    ctx.beginPath();
    ctx.arc(bx, by, 26 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffcf33';
    ctx.fillRect(bx - 8 * u, by - 25 * u, 16 * u, 50 * u);
    ctx.strokeStyle = '#7a4b2a';
    ctx.lineWidth = 1.5 * u;
    ctx.beginPath();
    ctx.moveTo(bx - 18 * u, by + 18 * u);
    ctx.lineTo(bx - 6 * u, by + 40 * u);
    ctx.moveTo(bx + 18 * u, by + 18 * u);
    ctx.lineTo(bx + 6 * u, by + 40 * u);
    ctx.stroke();
    ctx.fillStyle = '#a0764a';
    ctx.fillRect(bx - 7 * u, by + 39 * u, 14 * u, 10 * u);
  }

  // ----- far layer: painted strip (bgArt.ts) when loaded, else procedural; the strip fades in over it -----
  const strip = farStrip(z.style);
  const fade = strip ? strip.fade : 0;
  if (fade < 1) {
    ctx.globalAlpha = alpha * (1 - fade);
    switch (z.style) {
      case 'office':
        ctx.fillStyle = z.far;
        ctx.fillRect(0, yF, W, H - yF + 10);
        layer(0.18, 120, (i, x) => {
          const h = (110 + hash01(i * 17) * 200) * u;
          const w = (70 + hash01(i * 23) * 40) * u;
          ctx.fillStyle = z.far;
          ctx.fillRect(x, yF - h, w, h + 2);
          if (hash01(i * 3) > 0.6) ctx.fillRect(x + w * 0.45, yF - h - 26 * u, 3 * u, 26 * u);
          if (hash01(i * 53) > 0.86) {
            // Construction crane on the roof, swinging slowly.
            const cx = x + w * 0.3;
            ctx.fillRect(cx, yF - h - 90 * u, 6 * u, 90 * u);
            ctx.save();
            ctx.translate(cx + 3 * u, yF - h - 90 * u);
            ctx.rotate(Math.sin(time * 0.3 + i) * 0.08);
            ctx.fillRect(-30 * u, -4 * u, 110 * u, 5 * u);
            ctx.fillRect(70 * u, 0, 1.5 * u, 30 * u);
            ctx.restore();
          }
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          for (let wy = yF - h + 12 * u; wy < yF - 16 * u; wy += 22 * u)
            for (let wx = x + 9 * u; wx < x + w - 14 * u; wx += 18 * u) ctx.fillRect(wx, wy, 9 * u, 11 * u);
        });
        break;
      case 'suburb':
        ctx.fillStyle = z.far;
        ctx.fillRect(0, yF - 10 * u, W, H - yF + 20);
        layer(0.18, 90, (i, x) => {
          const r = (30 + hash01(i * 3) * 30) * u;
          ctx.fillStyle = hash01(i * 7) > 0.5 ? z.far : css(lerp3(rgb(z.far), DARK, 0.12));
          ctx.beginPath();
          ctx.arc(x, yF - r * 0.6, r, 0, Math.PI * 2);
          ctx.fill();
        });
        break;
      case 'humps':
        ctx.fillStyle = z.far;
        ctx.fillRect(0, yF, W, H - yF + 10);
        layer(0.15, 260, (i, x) => {
          const h = (70 + hash01(i * 11) * 70) * u;
          ctx.beginPath();
          ctx.ellipse(x, yF, 90 * u, h, 0, Math.PI, 0);
          ctx.ellipse(x + 120 * u, yF, 80 * u, h * 0.85, 0, Math.PI, 0);
          ctx.fill();
        });
        break;
      case 'beach': {
        const seaTop = yF - 46 * u;
        const sea = ctx.createLinearGradient(0, seaTop, 0, seaTop + 120 * u);
        sea.addColorStop(0, z.far);
        sea.addColorStop(1, css(lerp3(rgb(z.far), [10, 60, 120], 0.45)));
        ctx.fillStyle = sea;
        ctx.fillRect(0, seaTop, W, H - seaTop + 10);
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        for (let k = 0; k < 7; k++) {
          const wx = wrapX(k * 220 * u - bgX(cam) * 6 * u + Math.sin(time + k) * 10 * u, W + 200) - 100;
          ctx.fillRect(wx, seaTop + 14 * u + k * 3 * u, 60 * u, 3 * u);
        }
        // A sailboat bobbing on the horizon
        const bx = wrapX(500 * u - bgX(cam) * 3 * u + time * 6 * u, W + 400) - 200;
        const by = seaTop + 4 * u + Math.sin(time * 1.5) * 2 * u;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(bx, by - 2 * u);
        ctx.lineTo(bx, by - 40 * u);
        ctx.lineTo(bx + 24 * u, by - 4 * u);
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(bx - 16 * u, by - 3 * u, 42 * u, 7 * u);
        break;
      }
      case 'city':
        ctx.fillStyle = z.far;
        ctx.fillRect(0, yF, W, H - yF + 10);
        layer(0.15, 70, (i, x) => {
          const h = (160 + hash01(i * 13) * 240) * u;
          const w = 62 * u;
          ctx.fillStyle = z.far;
          ctx.fillRect(x, yF - h, w, h + 2);
          for (let wy = yF - h + 10 * u; wy < yF - 10 * u; wy += 18 * u)
            for (let wx = x + 7 * u; wx < x + w - 10 * u; wx += 14 * u) {
              if (hash01(Math.floor(wx * 7 + wy * 13)) < 0.55) continue;
              ctx.fillStyle = '#ffd86b';
              ctx.fillRect(wx, wy, 6 * u, 8 * u);
            }
        });
        break;
      case 'party':
        ctx.fillStyle = css(lerp3(rgb(z.far), sky, 0.3));
        ctx.fillRect(0, yF, W, H - yF + 10);
        layer(0.15, 200, (_i, x) => {
          const cols = ['#ff5fa8', '#ffb35f', '#fff06b', '#7be07b', '#5fc8ff', '#b07bff'];
          for (let k = 0; k < 6; k++) {
            ctx.strokeStyle = cols[k];
            ctx.lineWidth = 9 * u;
            ctx.beginPath();
            ctx.arc(x + 100 * u, yF, (150 - k * 9) * u, Math.PI, 0);
            ctx.stroke();
          }
        });
        break;
    }

    if (z.style === 'airport') {
      ctx.fillStyle = z.far;
      ctx.fillRect(0, yF, W, H - yF + 10);
      layer(0.18, 300, (i, x) => {
        // Long low terminal with a glass strip; every third cell a control tower.
        const tw = 240 * u;
        ctx.fillStyle = z.far;
        ctx.fillRect(x, yF - 55 * u, tw, 57 * u);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillRect(x + 8 * u, yF - 44 * u, tw - 16 * u, 14 * u);
        if (i % 3 === 0) {
          ctx.fillStyle = z.far;
          ctx.fillRect(x + tw * 0.75, yF - 170 * u, 18 * u, 120 * u);
          ctx.beginPath();
          ctx.moveTo(x + tw * 0.75 - 18 * u, yF - 170 * u);
          ctx.lineTo(x + tw * 0.75 + 36 * u, yF - 170 * u);
          ctx.lineTo(x + tw * 0.75 + 26 * u, yF - 200 * u);
          ctx.lineTo(x + tw * 0.75 - 8 * u, yF - 200 * u);
          ctx.fill();
          ctx.fillStyle = 'rgba(150,220,255,0.8)';
          ctx.fillRect(x + tw * 0.75 - 6 * u, yF - 196 * u, 30 * u, 14 * u);
        }
      });
      // A plane crossing the sky (one per screen, cheap).
      const px = wrapX(time * 60 * u - bgX(cam) * 2 * u, W + 400 * u) - 200 * u;
      const py = yR - 140 * u - 40 * u * Math.sin(time * 0.2);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(px, py, 44 * u, 7 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(px - 10 * u, py);
      ctx.lineTo(px - 24 * u, py + 22 * u);
      ctx.lineTo(px - 2 * u, py);
      ctx.moveTo(px - 36 * u, py);
      ctx.lineTo(px - 46 * u, py - 18 * u);
      ctx.lineTo(px - 30 * u, py);
      ctx.fill();
    } else if (z.style === 'island') {
      const seaTop = yF - 40 * u;
      const sea = ctx.createLinearGradient(0, seaTop, 0, seaTop + 120 * u);
      sea.addColorStop(0, '#ff9f7a');
      sea.addColorStop(1, '#3a2a6e');
      ctx.fillStyle = sea;
      ctx.fillRect(0, seaTop, W, H - seaTop + 10);
      // Sun glitter on the water, under the low sunset sun.
      ctx.fillStyle = 'rgba(255,220,140,0.7)';
      for (let k = 0; k < 6; k++) {
        const gw = (70 - k * 9) * u;
        ctx.fillRect(W * 0.7 - gw / 2 + Math.sin(time * 1.5 + k) * 6 * u, seaTop + (6 + k * 9) * u, gw, 3 * u);
      }
    } else if (z.style === 'space') {
      ctx.fillStyle = z.far;
      ctx.fillRect(0, yF, W, H - yF + 10);
      layer(0.15, 160, (i, x) => {
        if (hash01(i * 13) < 0.4) return;
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.ellipse(x, yF + 14 * u, (30 + hash01(i) * 40) * u, 7 * u, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }
  if (strip) {
    ctx.globalAlpha = alpha * fade;
    drawStrip(ctx, cam, strip, yF, u, z.far);
  }
  ctx.globalAlpha = alpha;

  // Atmospheric haze between far and near layers sells the depth.
  const hz = ctx.createLinearGradient(0, yN - 180 * u, 0, yN + 10 * u);
  hz.addColorStop(0, css(sky, 0));
  hz.addColorStop(1, css(sky, 0.5));
  ctx.fillStyle = hz;
  ctx.fillRect(0, yN - 180 * u, W, 190 * u);

  // ----- near layer -----
  switch (z.style) {
    case 'office':
      layer(0.4, 200, (i, x) => {
        const kind = hash01(i * 41);
        if (kind < 0.2) {
          // Coffee shop: striped awning, big window, cup sign with steam.
          const w = 120 * u;
          const h = 72 * u;
          ctx.fillStyle = '#c98d6b';
          ctx.fillRect(x, yN - h, w, h + H);
          const sw = (w + 12 * u) / 6;
          for (let k = 0; k < 6; k++) {
            ctx.fillStyle = k % 2 ? '#ffffff' : '#e0525a';
            ctx.fillRect(x - 6 * u + k * sw, yN - h + 16 * u, sw + 1, 14 * u);
          }
          ctx.fillStyle = 'rgba(255,240,200,0.75)';
          ctx.fillRect(x + 10 * u, yN - h + 38 * u, w - 20 * u, 28 * u);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x + w / 2 - 10 * u, yN - h - 24 * u, 20 * u, 22 * u);
          ctx.fillStyle = '#8b5a2b';
          ctx.fillRect(x + w / 2 - 8 * u, yN - h - 20 * u, 16 * u, 5 * u);
          ctx.fillStyle = 'rgba(255,255,255,0.7)';
          const st = (time * 0.8 + i) % 1;
          ctx.beginPath();
          ctx.arc(x + w / 2 + Math.sin(time * 3 + i) * 3 * u, yN - h - (30 + st * 22) * u, (4 + st * 4) * u, 0, Math.PI * 2);
          ctx.fill();
        } else if (kind < 0.55) {
          // Office block with a lit window grid and the dreaded MON sign.
          ctx.fillStyle = z.near;
          const h = (70 + hash01(i * 7) * 70) * u;
          const w = 110 * u;
          ctx.fillRect(x, yN - h, w, h + H);
          for (let wy = yN - h + 32 * u; wy < yN - 14 * u; wy += 26 * u)
            for (let k = 0; k < 4; k++) {
              ctx.fillStyle = hash01(i * 31 + k * 7 + Math.floor(wy)) > 0.7 ? 'rgba(255,230,140,0.8)' : 'rgba(255,255,255,0.28)';
              ctx.fillRect(x + (10 + k * 25) * u, wy, 16 * u, 18 * u);
            }
          ctx.fillStyle = '#e0525a';
          ctx.fillRect(x + 26 * u, yN - h + 6 * u, 58 * u, 20 * u);
          ctx.fillStyle = '#ffffff';
          ctx.font = `bold ${14 * u}px sans-serif`;
          ctx.fillText('MON', x + 38 * u, yN - h + 21 * u);
        } else if (kind < 0.68) {
          // Billboard on stilts.
          const bw = 130 * u;
          const top = yN - 120 * u;
          ctx.fillStyle = '#5b6b7d';
          ctx.fillRect(x + 25 * u, top + 50 * u, 7 * u, 72 * u + H);
          ctx.fillRect(x + bw - 32 * u, top + 50 * u, 7 * u, 72 * u + H);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, top, bw, 54 * u);
          ctx.fillStyle = ['#ffcf33', '#7fd3ff', '#ff8fc5'][Math.floor(hash01(i * 3) * 3)];
          ctx.fillRect(x + 4 * u, top + 4 * u, bw - 8 * u, 46 * u);
          ctx.fillStyle = '#1d1b2e';
          ctx.font = `bold ${13 * u}px sans-serif`;
          const lines = ['MONDAY AGAIN?', 'COFFEE: 2 FOR 1', 'WEEKEND: 4 DAYS', 'YEET RESPONSIBLY'];
          ctx.fillText(tr(lines[Math.floor(hash01(i * 9) * lines.length)]), x + 10 * u, top + 32 * u, bw - 20 * u);
        } else if (kind < 0.8) {
          // Bus stop: shelter and bench.
          ctx.fillStyle = 'rgba(180,220,255,0.55)';
          ctx.fillRect(x, yN - 52 * u, 70 * u, 52 * u);
          ctx.fillStyle = '#5b6b7d';
          ctx.fillRect(x - 4 * u, yN - 56 * u, 78 * u, 6 * u);
          ctx.fillRect(x, yN - 52 * u, 4 * u, 52 * u + H);
          ctx.fillRect(x + 66 * u, yN - 52 * u, 4 * u, 52 * u + H);
          ctx.fillStyle = '#8b5a2b';
          ctx.fillRect(x + 10 * u, yN - 18 * u, 50 * u, 5 * u);
          ctx.fillStyle = '#2f80ed';
          ctx.beginPath();
          ctx.arc(x + 90 * u, yN - 66 * u, 10 * u, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#5b6b7d';
          ctx.fillRect(x + 88 * u, yN - 58 * u, 4 * u, 58 * u + H);
        }
      });
      // Street lamps along the sidewalk.
      layer(0.4, 150, (i, x) => {
        if (hash01(i * 7 + 3) < 0.35) return;
        ctx.fillStyle = '#3d4756';
        ctx.fillRect(x, yN - 80 * u, 4 * u, 80 * u + H);
        ctx.fillRect(x, yN - 80 * u, 18 * u, 4 * u);
        ctx.fillStyle = '#fff4b8';
        ctx.fillRect(x + 12 * u, yN - 77 * u, 10 * u, 5 * u);
      });
      break;
    case 'suburb':
      layer(0.4, 170, (i, x) => {
        const w = 90 * u;
        const h = 60 * u;
        if (hash01(i * 13) < 0.3) {
          // Tree instead of a house
          ctx.fillStyle = '#7a4b2a';
          ctx.fillRect(x + 40 * u, yN - 50 * u, 10 * u, 50 * u);
          ctx.fillStyle = '#4f9a40';
          ctx.beginPath();
          ctx.arc(x + 45 * u, yN - 62 * u, 30 * u, 0, Math.PI * 2);
          ctx.arc(x + 25 * u, yN - 48 * u, 20 * u, 0, Math.PI * 2);
          ctx.arc(x + 66 * u, yN - 50 * u, 22 * u, 0, Math.PI * 2);
          ctx.fill();
          return;
        }
        const kind = hash01(i * 29 + 5);
        if (kind < 0.16) {
          // Swing set with a gently swinging seat.
          ctx.strokeStyle = '#d9534f';
          ctx.lineWidth = 5 * u;
          ctx.beginPath();
          ctx.moveTo(x + 10 * u, yN);
          ctx.lineTo(x + 25 * u, yN - 60 * u);
          ctx.lineTo(x + 40 * u, yN);
          ctx.moveTo(x + 70 * u, yN);
          ctx.lineTo(x + 85 * u, yN - 60 * u);
          ctx.lineTo(x + 100 * u, yN);
          ctx.moveTo(x + 25 * u, yN - 60 * u);
          ctx.lineTo(x + 85 * u, yN - 60 * u);
          ctx.stroke();
          const a = Math.sin(time * 1.8 + i) * 0.35;
          const sx = x + 55 * u + Math.sin(a) * 40 * u;
          const sy = yN - 60 * u + Math.cos(a) * 40 * u;
          ctx.strokeStyle = '#555';
          ctx.lineWidth = 2 * u;
          ctx.beginPath();
          ctx.moveTo(x + 50 * u, yN - 60 * u);
          ctx.lineTo(sx - 6 * u, sy);
          ctx.moveTo(x + 60 * u, yN - 60 * u);
          ctx.lineTo(sx + 6 * u, sy);
          ctx.stroke();
          ctx.fillStyle = '#ffcf33';
          ctx.fillRect(sx - 10 * u, sy, 20 * u, 5 * u);
          return;
        }
        if (kind < 0.28) {
          // Ice cream van parked by the curb.
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, yN - 50 * u, 100 * u, 38 * u);
          ctx.fillRect(x + 70 * u, yN - 38 * u, 30 * u, 26 * u);
          ctx.fillStyle = '#ff8fc5';
          ctx.fillRect(x, yN - 30 * u, 100 * u, 6 * u);
          ctx.fillStyle = '#7fd3ff';
          ctx.fillRect(x + 12 * u, yN - 44 * u, 40 * u, 12 * u);
          ctx.fillStyle = '#f7c66b';
          ctx.beginPath();
          ctx.moveTo(x + 30 * u, yN - 52 * u);
          ctx.lineTo(x + 38 * u, yN - 78 * u);
          ctx.lineTo(x + 46 * u, yN - 52 * u);
          ctx.fill();
          ctx.fillStyle = '#ff8fc5';
          ctx.beginPath();
          ctx.arc(x + 38 * u, yN - 80 * u, 9 * u, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1d1b2e';
          ctx.beginPath();
          ctx.arc(x + 22 * u, yN - 10 * u, 9 * u, 0, Math.PI * 2);
          ctx.arc(x + 80 * u, yN - 10 * u, 9 * u, 0, Math.PI * 2);
          ctx.fill();
          return;
        }
        const hue = ['#f28b6b', '#f7c66b', '#8fb8f0', '#c79be8'][Math.floor(hash01(i * 5) * 4)];
        ctx.fillStyle = hue;
        ctx.fillRect(x, yN - h, w, h + H);
        ctx.fillStyle = '#b5493a';
        ctx.beginPath();
        ctx.moveTo(x - 8 * u, yN - h);
        ctx.lineTo(x + w / 2, yN - h - 40 * u);
        ctx.lineTo(x + w + 8 * u, yN - h);
        ctx.fill();
        ctx.fillRect(x + w * 0.68, yN - h - 34 * u, 10 * u, 22 * u);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 14 * u, yN - h + 14 * u, 18 * u, 18 * u);
        ctx.fillStyle = hue === '#8fb8f0' ? '#f28b6b' : '#8fb8f0';
        ctx.fillRect(x + 15 * u, yN - h + 15 * u, 16 * u, 6 * u);
        ctx.fillStyle = '#4f9a40';
        ctx.fillRect(x + 12 * u, yN - h + 32 * u, 22 * u, 5 * u);
        ctx.fillStyle = '#ff5fa8';
        ctx.fillRect(x + 15 * u, yN - h + 30 * u, 3 * u, 3 * u);
        ctx.fillRect(x + 27 * u, yN - h + 30 * u, 3 * u, 3 * u);
        ctx.fillStyle = '#7a4b2a';
        ctx.fillRect(x + 54 * u, yN - 32 * u, 18 * u, 32 * u);
        ctx.fillStyle = '#ffcf33';
        ctx.fillRect(x + 67 * u, yN - 17 * u, 3 * u, 3 * u);
        // Mailbox by the fence
        ctx.fillStyle = '#5b6b7d';
        ctx.fillRect(x + w + 14 * u, yN - 26 * u, 3 * u, 26 * u);
        ctx.fillStyle = '#2f80ed';
        ctx.fillRect(x + w + 8 * u, yN - 34 * u, 15 * u, 10 * u);
        ctx.fillStyle = '#e0525a';
        ctx.fillRect(x + w + 21 * u, yN - 40 * u, 2 * u, 8 * u);
      });
      // Picket fence along the yards
      ctx.fillStyle = '#ffffff';
      layer(0.4, 14, (_i, x) => {
        ctx.fillRect(x, yN - 18 * u, 6 * u, 18 * u + H);
      });
      ctx.fillRect(0, yN - 13 * u, W, 3 * u);
      break;
    case 'humps':
      layer(0.4, 210, (i, x) => {
        const r = hash01(i * 19);
        if (r < 0.45) {
          if (hash01(i * 23) < 0.5) {
            // A boulder with a lit top.
            ctx.fillStyle = '#9a6a42';
            ctx.beginPath();
            ctx.ellipse(x, yN, 28 * u, 15 * u, 0, Math.PI, 0);
            ctx.fill();
            ctx.fillStyle = '#b98556';
            ctx.beginPath();
            ctx.ellipse(x + 4 * u, yN - 3 * u, 19 * u, 9 * u, 0, Math.PI, 0);
            ctx.fill();
          }
          return;
        }
        drawCactus(ctx, x, yN, u * (0.85 + hash01(i * 7) * 0.35), hash01(i * 11) > 0.5 ? 1 : -1, hash01(i * 13) > 0.5);
      });
      break;
    case 'beach':
      layer(0.4, 230, (i, x) => {
        if (hash01(i * 29) < 0.4) return;
        drawPalm(ctx, x, yN, u * (0.9 + hash01(i * 3) * 0.25), Math.sin(time * 1.2 + i) * 0.06, '#9a6b3f', '#3fa67e', '#2b7f60', true);
      });
      break;
    case 'city':
      // Street-level shops and bars: lit windows, a door, an awning, sometimes a neon sign.
      layer(0.4, 170, (i, x) => {
        if (hash01(i * 17) < 0.25) return;
        const w = (104 + hash01(i * 5) * 46) * u;
        const h = (56 + hash01(i * 37) * 62) * u;
        ctx.fillStyle = ['#2a2056', '#33265f', '#251c4a'][Math.floor(hash01(i * 9) * 3)];
        ctx.fillRect(x, yN - h, w, h + H);
        ctx.fillStyle = '#453579';
        ctx.fillRect(x - 3 * u, yN - h, w + 6 * u, 5 * u);
        for (let wy = yN - h + 13 * u, r = 0; wy < yN - 44 * u; wy += 19 * u, r++)
          for (let wx = x + 11 * u, c = 0; wx < x + w - 18 * u; wx += 22 * u, c++) {
            ctx.fillStyle = hash01(i * 31 + c * 7 + r * 13) > 0.45 ? '#ffcf7a' : '#1b1440';
            ctx.fillRect(wx, wy, 12 * u, 11 * u);
          }
        // Shop front
        ctx.fillStyle = '#ffd98f';
        ctx.fillRect(x + 8 * u, yN - 26 * u, w - 46 * u, 18 * u);
        ctx.fillStyle = '#140f30';
        ctx.fillRect(x + w - 30 * u, yN - 27 * u, 17 * u, 27 * u + H);
        const neon = ['#ff5fa8', '#59f3ff', '#ffe066'][Math.floor(hash01(i * 3) * 3)];
        const n = 6;
        const aw = (w - 38 * u) / n;
        for (let k = 0; k < n; k++) {
          ctx.fillStyle = k % 2 ? '#efe9ff' : neon;
          ctx.fillRect(x + 4 * u + k * aw, yN - 35 * u, aw + 1, 10 * u);
        }
        if (hash01(i * 3 + 1) > 0.5) {
          // Neon cocktail glass on the roof, flickering now and then.
          ctx.globalAlpha = alpha * (Math.sin(time * 4 + i * 3) > -0.85 ? 1 : 0.35);
          ctx.strokeStyle = neon;
          ctx.lineWidth = 3 * u;
          const gx = x + w * 0.4;
          const gy = yN - h - 6 * u;
          ctx.beginPath();
          ctx.moveTo(gx - 13 * u, gy - 28 * u);
          ctx.lineTo(gx + 13 * u, gy - 28 * u);
          ctx.lineTo(gx, gy - 12 * u);
          ctx.closePath();
          ctx.moveTo(gx, gy - 12 * u);
          ctx.lineTo(gx, gy);
          ctx.moveTo(gx - 8 * u, gy);
          ctx.lineTo(gx + 8 * u, gy);
          ctx.stroke();
          ctx.globalAlpha = alpha;
        }
      });
      break;
    case 'party':
      // String lights
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1.5 * u;
      layer(0.4, 120, (i, x) => {
        const sag = 22 * u;
        const y0 = yN - 150 * u;
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.quadraticCurveTo(x + 60 * u, y0 + sag * 2, x + 120 * u, y0);
        ctx.stroke();
        for (let k = 1; k < 6; k++) {
          const t = k / 6;
          const ly = y0 + sag * 4 * t * (1 - t);
          ctx.fillStyle = ['#ff5fa8', '#5fc8ff', '#fff06b', '#7be07b'][(i + k) & 3];
          ctx.globalAlpha = alpha * (0.6 + 0.4 * Math.sin(time * 5 + i + k));
          ctx.beginPath();
          ctx.arc(x + t * 120 * u, ly + 4 * u, 4 * u, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = alpha;
      });
      layer(0.4, 140, (i, x) => {
        ctx.fillStyle = ['#ff5fa8', '#5fc8ff', '#fff06b'][Math.floor(hash01(i) * 3)];
        const by = yN - (110 + Math.sin(time * 2 + i) * 10) * u;
        ctx.beginPath();
        ctx.ellipse(x, by, 16 * u, 20 * u, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 1.5 * u;
        ctx.beginPath();
        ctx.moveTo(x, by + 20 * u);
        ctx.lineTo(x, yN);
        ctx.stroke();
      });
      break;
  }
  if (z.style === 'airport') {
    layer(0.4, 260, (i, x) => {
      const r = hash01(i * 31);
      if (r < 0.3) return;
      if (r < 0.7) {
        // Baggage train: a little tug and two carts full of suitcases.
        const wheel = (wx: number): void => {
          ctx.fillStyle = '#2b3140';
          ctx.beginPath();
          ctx.arc(wx, yN - 4 * u, 5 * u, 0, Math.PI * 2);
          ctx.fill();
        };
        for (let k = 0; k < 2; k++) {
          const cx = x + k * 44 * u;
          ctx.fillStyle = '#5d6b80';
          ctx.fillRect(cx, yN - 12 * u, 38 * u, 5 * u);
          ['#e0525a', '#2f80ed', '#f2a65a', '#34a77a'].forEach((c, q) => {
            if (hash01(i * 7 + k * 5 + q) < 0.3) return;
            ctx.fillStyle = c;
            ctx.fillRect(cx + 2 * u + q * 9 * u, yN - (q % 2 ? 24 : 21) * u, 8 * u, (q % 2 ? 12 : 9) * u);
          });
          wheel(cx + 7 * u);
          wheel(cx + 31 * u);
        }
        const tx = x + 90 * u;
        ctx.fillStyle = '#f5b83d';
        ctx.fillRect(tx, yN - 19 * u, 36 * u, 13 * u);
        ctx.fillRect(tx + 2 * u, yN - 37 * u, 20 * u, 4 * u);
        ctx.fillRect(tx + 3 * u, yN - 37 * u, 3 * u, 20 * u);
        ctx.fillRect(tx + 18 * u, yN - 37 * u, 3 * u, 20 * u);
        wheel(tx + 8 * u);
        wheel(tx + 28 * u);
      } else {
        // Windsock on a pole.
        ctx.fillStyle = '#8a97ab';
        ctx.fillRect(x, yN - 88 * u, 4 * u, 88 * u + H);
        const sway = Math.sin(time * 3 + i) * 4 * u;
        for (let k = 0; k < 4; k++) {
          ctx.fillStyle = k % 2 ? '#ffffff' : '#f97316';
          ctx.beginPath();
          const a = 8 - k * 1.3;
          ctx.moveTo(x + (4 + k * 11) * u, yN - (80 + a) * u + (sway * k) / 4);
          ctx.lineTo(x + (15 + k * 11) * u, yN - (80 + a - 1.3) * u + (sway * (k + 1)) / 4);
          ctx.lineTo(x + (15 + k * 11) * u, yN - (80 - a + 1.3) * u + (sway * (k + 1)) / 4);
          ctx.lineTo(x + (4 + k * 11) * u, yN - (80 - a) * u + (sway * k) / 4);
          ctx.fill();
        }
      }
    });
  } else if (z.style === 'island') {
    layer(0.4, 200, (i, x) => {
      if (hash01(i * 29) < 0.3) {
        // Torch with a flickering flame.
        ctx.fillStyle = '#3b2414';
        ctx.fillRect(x, yN - 60 * u, 6 * u, 60 * u + H);
        ctx.fillStyle = '#ffb02e';
        ctx.beginPath();
        ctx.ellipse(x + 3 * u, yN - 68 * u, (6 + Math.sin(time * 12 + i) * 1.5) * u, 11 * u, 0, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      drawPalm(ctx, x, yN, u * (1.05 + hash01(i * 3) * 0.25), Math.sin(time * 1.1 + i) * 0.07, '#4a2a2e', '#2b6b5c', '#1b4a47', false);
    });
  } else if (z.style === 'space') {
    layer(0.4, 240, (i, x) => {
      const r = hash01(i * 7);
      ctx.fillStyle = z.near;
      ctx.beginPath();
      ctx.ellipse(x, yN, (30 + r * 50) * u, (16 + r * 26) * u, 0, Math.PI, 0);
      ctx.fill();
      if (hash01(i * 43) > 0.8) {
        // A little flag: someone left an out-of-office note on the moon.
        ctx.fillStyle = '#e5e7eb';
        ctx.fillRect(x + 60 * u, yN - 70 * u, 3 * u, 70 * u);
        ctx.fillStyle = '#ff5fa8';
        ctx.fillRect(x + 63 * u, yN - 70 * u, 34 * u, 20 * u);
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${10 * u}px sans-serif`;
        ctx.fillText('OOO', x + 67 * u, yN - 56 * u);
      }
    });
  }
  drawAmbientNear(ctx, cam, z.style, u, yN, time);
  ctx.globalAlpha = 1;
}

/** Big world-space clouds between 20 m and 150 m: you fly past (and through) them. */
export function drawWorldClouds(ctx: CanvasRenderingContext2D, cam: Camera, front: boolean): void {
  if (front && gfx.low) return;
  const s = cam.ppm;
  const viewH = cam.H / s;
  if (cam.y + viewH / 2 < 16) return;
  const zb = zoneBlend(cam.x);
  if (spaceOf(zb) > 0.5) return;
  const night = darkOf(zb.a.style) * (1 - zb.t) + darkOf(zb.b.style) * zb.t;
  const CELL = 48;
  const L = cam.x - cam.W / 2 / s - 20;
  const R = cam.x + cam.W / 2 / s + 20;
  for (let i = Math.floor(L / CELL); i <= Math.floor(R / CELL); i++) {
    for (let j = 0; j < 3; j++) {
      const h = hash01(i * 7 + j * 131 + 1);
      if (h < 0.4) continue;
      const isFront = hash01(i * 5 + j * 17) < 0.3;
      if (isFront !== front) continue;
      const wx = i * CELL + hash01(i * 3 + j * 11) * CELL;
      const wy = 22 + j * 45 + hash01(i * 11 + j) * 35;
      const r = (5 + hash01(i * 13 + j * 3) * 7) * s;
      const x = toSX(cam, wx);
      const y = toSY(cam, wy);
      if (x < -r * 2 || x > cam.W + r * 2 || y < -r || y > cam.H + r) continue;
      ctx.fillStyle = night > 0.5 ? `rgba(190,170,240,${front ? 0.18 : 0.25})` : `rgba(255,255,255,${front ? 0.5 : 0.85})`;
      cloudShape(ctx, x, y, r);
    }
  }
}

// ---------- ground, markers, signs ----------
function floorSegment(ctx: CanvasRenderingContext2D, cam: Camera, z: Zone, a: number, b: number, gy: number): void {
  const s = cam.ppm;
  const x0 = toSX(cam, a);
  const x1 = toSX(cam, b);
  const H = cam.H;
  const groundRGB = rgb(z.ground);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, gy, x1 - x0, H - gy + 4);
  ctx.clip();
  const depth = ctx.createLinearGradient(0, gy, 0, gy + Math.max(80, 4 * s));
  depth.addColorStop(0, z.ground);
  depth.addColorStop(1, css(lerp3(groundRGB, DARK, 0.35)));
  ctx.fillStyle = depth;
  ctx.fillRect(x0, gy, x1 - x0, H - gy + 4);

  const detail = s >= 7 && !gfx.low;
  const m0 = Math.floor(a);
  const m1 = Math.ceil(b);
  const band = (y0m: number, hM: number) => ctx.fillRect(x0, gy + y0m * s, x1 - x0, hM * s);
  switch (z.style) {
    case 'office': {
      // Sidewalk slabs on top, curb, then road.
      ctx.fillStyle = css(lerp3(groundRGB, [255, 255, 255], 0.28));
      band(0, 0.45);
      ctx.fillStyle = css(lerp3(groundRGB, DARK, 0.25));
      band(0.45, 0.12);
      ctx.fillStyle = css(lerp3(groundRGB, DARK, 0.18));
      band(0.57, 4);
      const slab = stripes(cam, 2);
      if (slab > 0) {
        ctx.fillStyle = `rgba(29,27,46,${0.35 * slab})`;
        for (let m = Math.floor(m0 / 2) * 2; m <= m1; m += 2) ctx.fillRect(toSX(cam, m), gy, Math.max(1, 0.05 * s), 0.45 * s);
      }
      if (detail) {
        ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.75 * stripes(cam, 6)})`;
        for (let m = Math.floor(m0 / 6) * 6; m <= m1; m += 6) ctx.fillRect(toSX(cam, m), gy + 1.3 * s, 2.5 * s, 0.12 * s);
        ctx.fillStyle = 'rgba(29,27,46,0.25)';
        for (let m = m0; m <= m1; m++) {
          if (hash01(m * 17 + 3) < 0.85) continue;
          ctx.beginPath();
          ctx.ellipse(toSX(cam, m + 0.4), gy + 0.25 * s, 0.1 * s, 0.05 * s, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'suburb': {
      ctx.fillStyle = '#8b5a2b';
      ctx.beginPath();
      ctx.moveTo(x0, H + 4);
      // Sampled at fixed places in the world, not from the screen edge: otherwise the grass edge wobbles as you fly.
      const wave = detail ? 0.5 : 4;
      for (let m = Math.floor(m0 / wave) * wave; m <= m1 + wave; m += wave) ctx.lineTo(toSX(cam, m), gy + (0.5 + Math.sin(m * 1.7) * 0.08) * s);
      ctx.lineTo(x1 + wave * s, H + 4);
      ctx.fill();
      if (detail) {
        ctx.fillStyle = '#6e4420';
        for (let m = m0; m <= m1; m++) {
          if (hash01(m * 29) < 0.6) continue;
          ctx.beginPath();
          ctx.ellipse(toSX(cam, m + hash01(m)), gy + (0.9 + hash01(m * 3) * 1.4) * s, 0.12 * s, 0.07 * s, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'humps': {
      if (detail) {
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = Math.max(1, 0.05 * s);
        ctx.beginPath();
        for (let m = Math.floor(m0 / 1.5) * 1.5; m <= m1; m += 1.5) {
          const yy = gy + (0.35 + hash01(Math.round(m * 2)) * 1.6) * s;
          ctx.moveTo(toSX(cam, m), yy);
          ctx.quadraticCurveTo(toSX(cam, m + 0.5), yy - 0.12 * s, toSX(cam, m + 1), yy);
        }
        ctx.stroke();
        ctx.fillStyle = 'rgba(120,80,40,0.45)';
        for (let m = m0; m <= m1; m++) {
          if (hash01(m * 41 + 5) < 0.7) continue;
          ctx.beginPath();
          ctx.ellipse(toSX(cam, m + hash01(m)), gy + (0.3 + hash01(m * 7) * 2) * s, 0.09 * s, 0.06 * s, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'airport': {
      // Runway: shoulder, yellow taxi line, white centre dashes, edge lights.
      ctx.fillStyle = css(lerp3(groundRGB, [255, 255, 255], 0.15));
      band(0, 0.35);
      ctx.fillStyle = '#ffd23f';
      band(0.6, 0.1);
      ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.75 * stripes(cam, 8)})`;
      for (let m = Math.floor(m0 / 8) * 8; m <= m1; m += 8) ctx.fillRect(toSX(cam, m), gy + 1.4 * s, 4 * s, Math.max(2, 0.18 * s));
      if (detail) {
        for (let m = Math.floor(m0 / 5) * 5; m <= m1; m += 5) {
          ctx.fillStyle = (m / 5) % 2 ? '#59f3ff' : '#ffffff';
          ctx.beginPath();
          ctx.arc(toSX(cam, m), gy + 0.18 * s, 0.09 * s, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'space': {
      ctx.fillStyle = css(lerp3(groundRGB, DARK, 0.25));
      band(1.6, 6);
      if (detail) {
        for (let m = m0; m <= m1; m++) {
          const h = hash01(m * 71 + 5);
          if (h < 0.78) continue;
          const sx = toSX(cam, m + hash01(m));
          const sy = gy + (0.3 + hash01(m * 3) * 1.1) * s;
          const rr = (0.15 + h * 0.35) * s;
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.beginPath();
          ctx.ellipse(sx, sy, rr, rr * 0.35, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          ctx.beginPath();
          ctx.ellipse(sx, sy + rr * 0.12, rr * 0.8, rr * 0.2, 0, 0, Math.PI);
          ctx.fill();
        }
      }
      break;
    }
    case 'island':
    case 'beach': {
      ctx.fillStyle = css(lerp3(groundRGB, [150, 110, 60], 0.35));
      band(1.3, 5);
      if (detail) {
        for (let m = m0; m <= m1; m++) {
          const h = hash01(m * 53 + 9);
          if (h < 0.86) continue;
          const sx = toSX(cam, m + hash01(m));
          const sy = gy + (0.3 + hash01(m * 5) * 0.8) * s;
          if (h > 0.95) {
            // Starfish
            ctx.fillStyle = '#ff8a65';
            ctx.beginPath();
            for (let k = 0; k < 10; k++) {
              const ang = (k * Math.PI) / 5 + m;
              const rr = (k % 2 ? 0.07 : 0.18) * s;
              ctx.lineTo(sx + Math.cos(ang) * rr, sy + Math.sin(ang) * rr);
            }
            ctx.fill();
          } else {
            ctx.fillStyle = '#fff1e6';
            ctx.beginPath();
            ctx.arc(sx, sy, 0.12 * s, Math.PI, 0);
            ctx.fill();
          }
        }
      }
      break;
    }
    case 'city': {
      ctx.fillStyle = css(lerp3(groundRGB, [255, 255, 255], 0.12));
      band(0, 0.4);
      ctx.fillStyle = `rgba(255,224,102,${0.2 + 0.8 * stripes(cam, 4)})`;
      for (let m = Math.floor(m0 / 4) * 4; m <= m1; m += 4) ctx.fillRect(toSX(cam, m), gy + 1.1 * s, 2 * s, Math.max(2, 0.12 * s));
      if (detail) {
        for (let m = Math.floor(m0 / 23) * 23; m <= m1; m += 23) {
          const sx = toSX(cam, m + 7);
          ctx.fillStyle = '#26223a';
          ctx.beginPath();
          ctx.ellipse(sx, gy + 2 * s, 0.6 * s, 0.16 * s, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'party': {
      ctx.fillStyle = `rgba(255,255,255,${0.12 * stripes(cam, 6)})`;
      for (let m = Math.floor(m0 / 6) * 6; m <= m1; m += 6) ctx.fillRect(toSX(cam, m), gy, 3 * s, H - gy + 4);
      if (detail) {
        const cols = ['#ff5fa8', '#5fc8ff', '#fff06b', '#b07bff', '#ffffff'];
        for (let m = m0; m <= m1; m += 0.5) {
          const h = hash01(Math.round(m * 2) * 37 + 1);
          if (h < 0.55) continue;
          ctx.fillStyle = cols[Math.floor(h * 97) % cols.length];
          ctx.fillRect(toSX(cam, m + hash01(m * 3)), gy + (0.2 + hash01(m * 9) * 2.2) * s, 0.12 * s, 0.07 * s);
        }
      }
      break;
    }
  }
  ctx.restore();

  // Grass blades / dry tufts poke above the ground line.
  if (detail && (z.style === 'suburb' || z.style === 'party' || z.style === 'humps')) {
    ctx.fillStyle = z.style === 'humps' ? '#b8913a' : css(lerp3(groundRGB, DARK, 0.18));
    ctx.beginPath();
    const stepM = z.style === 'humps' ? 1 : 0.3;
    for (let m = Math.floor(a / stepM) * stepM; m <= b; m += stepM) {
      const k = Math.round(m / stepM);
      if (z.style === 'humps' && hash01(k * 7) < 0.75) continue;
      const bx = toSX(cam, m + hash01(k) * stepM * 0.6);
      const bh = (0.12 + hash01(k * 3 + 1) * 0.22) * s;
      ctx.moveTo(bx - 0.05 * s, gy + 1);
      ctx.lineTo(bx + hash01(k * 5) * 0.08 * s, gy - bh);
      ctx.lineTo(bx + 0.05 * s, gy + 1);
    }
    ctx.fill();
    if (z.style === 'suburb') {
      const cols = ['#ff5fa8', '#ffe066', '#ffffff', '#b07bff'];
      for (let m = Math.floor(a); m <= b; m++) {
        if (hash01(m * 61 + 7) < 0.8) continue;
        const fx = toSX(cam, m + 0.5);
        ctx.fillStyle = '#3f7a33';
        ctx.fillRect(fx - 0.02 * s, gy - 0.3 * s, 0.04 * s, 0.3 * s);
        ctx.fillStyle = cols[m & 3];
        ctx.beginPath();
        ctx.arc(fx, gy - 0.32 * s, 0.08 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.fillStyle = z.groundEdge;
  ctx.fillRect(x0, gy, x1 - x0, Math.max(3, 0.12 * s));
}

export function drawGround(ctx: CanvasRenderingContext2D, cam: Camera): void {
  const gy = toSY(cam, 0);
  const s = cam.ppm;
  const L = cam.x - cam.W / 2 / s - 1;
  const R = cam.x + cam.W / 2 / s + 1;
  if (gy < cam.H + 2) {
    for (let i = 0; i < ZONES.length; i++) {
      const a = Math.max(L, i === 0 ? -1e9 : ZONES[i].start);
      const b = Math.min(R, ZONES[i + 1]?.start ?? 1e9);
      if (a < b) floorSegment(ctx, cam, ZONES[i], a, b, gy);
    }
  }

  const viewHalf = cam.W / 2 / cam.ppm;
  const step = cam.ppm < 8 ? 100 : 25;
  const x0 = Math.floor((cam.x - viewHalf) / step) * step;
  ctx.textAlign = 'center';
  for (let m = Math.max(step, x0); m < cam.x + viewHalf + step; m += step) {
    const x = toSX(cam, m);
    const big = m % 100 === 0;
    const h = (big ? 1.4 : 0.7) * cam.ppm;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x - 1.5, gy - h, 3, h);
    if (big) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      const fs = Math.max(11, Math.min(22, 0.6 * cam.ppm));
      ctx.font = `bold ${fs}px sans-serif`;
      ctx.fillText(`${m} m`, x, gy - h - 4);
    }
  }

  // Zone welcome signs
  for (const z of ZONES) {
    if (z.start === 0) continue;
    const x = toSX(cam, z.start);
    if (x < -300 || x > cam.W + 300) continue;
    const sc = Math.max(0.6, Math.min(2.2, cam.ppm / 30));
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(x - 4 * sc, gy - 90 * sc, 8 * sc, 90 * sc);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3 * sc;
    const label = `${tr(z.name)} →`;
    ctx.font = `bold ${22 * sc}px sans-serif`;
    const w = ctx.measureText(label).width + 30 * sc;
    roundRect(ctx, x - w / 2, gy - 130 * sc, w, 44 * sc, 8 * sc);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = OUTLINE;
    ctx.fillText(label, x, gy - 100 * sc);
  }
  ctx.textAlign = 'left';
}

/** December: a band of snow along the ground's top edge (drawn right after the ground). */
export function drawSnowCap(ctx: CanvasRenderingContext2D, cam: Camera): void {
  const gy = toSY(cam, 0);
  if (gy > cam.H + 10) return;
  const s = cam.ppm;
  ctx.fillStyle = '#f8fbff';
  ctx.fillRect(0, gy - 0.06 * s, cam.W, 0.16 * s);
  // Soft lumps, scrolling with the world.
  const lumps = stripes(cam, 2.2);
  if (lumps <= 0) return;
  ctx.globalAlpha = lumps;
  const step = 2.2 * s;
  ctx.beginPath();
  // From a fixed place in the world, so they stay put while the camera zooms.
  for (let x = toSX(cam, Math.floor((cam.x - cam.W / 2 / s) / 2.2) * 2.2); x < cam.W + step; x += step) {
    ctx.moveTo(x + 0.7 * s, gy - 0.05 * s);
    ctx.ellipse(x, gy - 0.05 * s, 0.7 * s, 0.14 * s, 0, Math.PI, 0);
  }
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** December: screen-space snowfall drifting with a little parallax. Few flakes, plain rects: cheap. */
export function drawSnow(ctx: CanvasRenderingContext2D, cam: Camera, time: number): void {
  const n = gfx.low ? 22 : 55;
  const W = cam.W;
  const H = cam.H;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < n; i++) {
    const seed = hash01(i * 97 + 13);
    const speed = 30 + seed * 50;
    const size = 2 + seed * 3;
    const x = wrapX(hash01(i * 31 + 7) * W * 1.3 - bgX(cam) * (3 + seed * 6) + Math.sin(time * (0.8 + seed) + i) * 18, W + 20) - 10;
    const y = (((hash01(i * 53 + 3) * H + time * speed) % (H + 20)) + H + 20) % (H + 20) - 10;
    ctx.fillRect(x, y, size, size);
  }
}

/** Dark silhouettes close to the camera (moving faster than the world) for depth. Drawn last. */
export function drawForeground(ctx: CanvasRenderingContext2D, cam: Camera): void {
  if (gfx.low) return;
  const s = cam.ppm;
  const gy = toSY(cam, 0);
  const room = cam.H - gy;
  if (s < 10 || room < 50) return;
  const K = 1.45;
  const CELL = 13;
  const halfW = cam.W / 2 / (s * K);
  ctx.fillStyle = 'rgba(20,16,30,0.82)';
  for (let i = Math.floor((cam.x - halfW - CELL) / CELL); i <= Math.floor((cam.x + halfW + CELL) / CELL); i++) {
    if (hash01(i * 19 + 3) < 0.45) continue;
    const wx = i * CELL + hash01(i * 5) * CELL * 0.6;
    const x = cam.W / 2 + (wx - cam.x) * s * K;
    const sz = Math.min(s * K, (room - 14) / 1.1);
    const by = cam.H + 0.15 * sz;
    const style = ZONES[zoneIndexAt(wx)].style;
    const kind = Math.floor(hash01(i * 7 + 1) * 2);
    ctx.beginPath();
    switch (style) {
      case 'office':
      case 'city':
      case 'airport':
        if (kind === 0) {
          // Traffic cone / hydrant
          ctx.moveTo(x - 0.35 * sz, by);
          ctx.lineTo(x - 0.08 * sz, by - 0.95 * sz);
          ctx.lineTo(x + 0.08 * sz, by - 0.95 * sz);
          ctx.lineTo(x + 0.35 * sz, by);
        } else {
          ctx.rect(x - 0.3 * sz, by - 0.9 * sz, 0.6 * sz, 0.9 * sz);
          ctx.rect(x - 0.36 * sz, by - 0.98 * sz, 0.72 * sz, 0.12 * sz);
        }
        break;
      case 'suburb':
      case 'party':
      case 'island':
        ctx.arc(x, by - 0.3 * sz, 0.55 * sz, 0, Math.PI * 2);
        ctx.arc(x + 0.5 * sz, by - 0.2 * sz, 0.42 * sz, 0, Math.PI * 2);
        ctx.arc(x - 0.5 * sz, by - 0.15 * sz, 0.4 * sz, 0, Math.PI * 2);
        break;
      default:
        ctx.ellipse(x, by, 0.8 * sz, 0.55 * sz, 0, Math.PI, 0);
    }
    ctx.fill();
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------- slingshot ----------
export function drawSlingshot(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  pouchX: number,
  pouchY: number,
  loaded: boolean,
  snapWobble: number,
): void {
  const s = cam.ppm;
  const gy = toSY(cam, 0);
  const tipBack = { x: toSX(cam, LAUNCH_ORIGIN.x - 0.85), y: toSY(cam, LAUNCH_ORIGIN.y + 1.0) };
  const tipFront = { x: toSX(cam, LAUNCH_ORIGIN.x + 0.85), y: toSY(cam, LAUNCH_ORIGIN.y + 1.0) };
  const fork = { x: toSX(cam, LAUNCH_ORIGIN.x), y: toSY(cam, 0.75) };
  ctx.lineCap = 'round';
  const pole = (ax: number, ay: number, bx: number, by: number) => {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 0.32 * s;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = '#a0662f';
    ctx.lineWidth = 0.2 * s;
    ctx.stroke();
  };
  const px = toSX(cam, pouchX);
  const py = toSY(cam, pouchY);
  // Band thins out as it stretches (tension read), and twangs after release.
  const stretch = loaded ? Math.hypot(px - (tipBack.x + tipFront.x) / 2, py - tipBack.y) / s : 0;
  const bandW = Math.max(0.05, 0.16 - stretch * 0.05) * s;
  // Back band, back prong, trunk, front prong, front band.
  ctx.strokeStyle = '#d9342b';
  ctx.lineWidth = bandW;
  ctx.beginPath();
  ctx.moveTo(tipBack.x, tipBack.y);
  if (loaded) ctx.lineTo(px, py);
  else ctx.quadraticCurveTo((tipBack.x + tipFront.x) / 2 - snapWobble * 0.6 * s, tipBack.y + snapWobble * 0.25 * s, tipFront.x, tipFront.y);
  ctx.stroke();
  pole(fork.x, fork.y, tipBack.x, tipBack.y);
  pole(fork.x, gy, fork.x, fork.y);
  pole(fork.x, fork.y, tipFront.x, tipFront.y);
  if (loaded) {
    ctx.strokeStyle = '#d9342b';
    ctx.lineWidth = bandW;
    ctx.beginPath();
    ctx.moveTo(tipFront.x, tipFront.y);
    ctx.lineTo(px, py);
    ctx.stroke();
  }
}

// ---------- props ----------
/** Damped spring wobble (0 → peaks → settles) for props that were just hit. */
function wobble(p: Prop, runTime: number): number {
  if (p.hitTime < 0) return 0;
  const t = runTime - p.hitTime;
  return t > 1.2 ? 0 : Math.exp(-t * 5) * Math.sin(t * 38);
}

export function drawProps(ctx: CanvasRenderingContext2D, cam: Camera, props: Prop[], time: number, runTime: number): void {
  const s = cam.ppm;
  setPeopleLook(gfx.chibi, gfx.low);
  const left = cam.x - cam.W / 2 / s - 6;
  const right = cam.x + cam.W / 2 / s + 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const p of props) {
    if (p.x + p.w < left || p.x > right) continue;
    const x = toSX(cam, p.x);
    const y = toSY(cam, p.y);
    if (drawProp2(ctx, p, x, y, s, time, runTime)) continue;
    switch (p.kind) {
      case 'smash':
        if (!p.used) drawSmashProp(ctx, p, x, y, s, time);
        break;
      case 'tnt':
        if (p.used) {
          // Scorch mark where it went off.
          ctx.fillStyle = 'rgba(20,16,30,0.45)';
          ctx.beginPath();
          ctx.ellipse(x + (p.w * s) / 2, y, 1.6 * s, 0.18 * s, 0, 0, Math.PI * 2);
          ctx.fill();
        } else drawTnt(ctx, p, x, y, s, time, runTime);
        break;
      case 'coin': {
        if (p.used) break;
        const r = 0.5 * s;
        const squash = Math.abs(Math.cos(time * 4 + p.phase));
        ctx.fillStyle = '#ffcf33';
        ctx.strokeStyle = '#b07a00';
        ctx.lineWidth = Math.max(1.5, 0.08 * s);
        ctx.beginPath();
        ctx.ellipse(x, y, r * (0.35 + 0.65 * squash), r, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (squash > 0.5 && r > 7) {
          ctx.fillStyle = '#b07a00';
          ctx.font = `bold ${r * 1.2}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('$', x, y + 1);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
        }
        break;
      }
      case 'trampoline': {
        const w = p.w * s;
        const top = toSY(cam, p.h);
        const sag = wobble(p, runTime) * 0.4 * s;
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = Math.max(2, 0.12 * s);
        ctx.beginPath();
        ctx.moveTo(x + 0.3 * s, y);
        ctx.lineTo(x + 0.4 * s, top);
        ctx.moveTo(x + w - 0.3 * s, y);
        ctx.lineTo(x + w - 0.4 * s, top);
        ctx.stroke();
        ctx.fillStyle = '#2f80ed';
        ctx.fillRect(x, top - 0.12 * s, w, 0.24 * s);
        ctx.fillStyle = '#20203a';
        ctx.fillRect(x + 0.2 * s, top - 0.08 * s + sag, w - 0.4 * s, 0.14 * s);
        break;
      }
      case 'umbrella': {
        const cx = x + (p.w * s) / 2;
        const top = toSY(cam, p.h) + wobble(p, runTime) * 0.5 * s;
        ctx.strokeStyle = '#6b6b6b';
        ctx.lineWidth = Math.max(2, 0.1 * s);
        ctx.beginPath();
        ctx.moveTo(cx, y);
        ctx.lineTo(cx, top);
        ctx.stroke();
        const r = (p.w / 2) * s;
        for (let k = 0; k < 6; k++) {
          ctx.fillStyle = k % 2 ? '#ffffff' : '#ef3b3b';
          ctx.beginPath();
          ctx.moveTo(cx, top - 0.5 * s);
          ctx.arc(cx, top + 0.1 * s, r, Math.PI + (k * Math.PI) / 6, Math.PI + ((k + 1) * Math.PI) / 6);
          ctx.closePath();
          ctx.fill();
        }
        break;
      }
      case 'mud': {
        ctx.fillStyle = '#6b4423';
        ctx.beginPath();
        ctx.ellipse(x + (p.w * s) / 2, y, (p.w * s) / 2, 0.3 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8a5a30';
        ctx.beginPath();
        ctx.ellipse(x + (p.w * s) / 2.4, y - 0.05 * s, (p.w * s) / 5, 0.1 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'fan': {
        const w = p.w * s;
        const cx = x + w / 2;
        // Wind streaks
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = Math.max(1.5, 0.06 * s);
        for (let k = 0; k < 5; k++) {
          const ph = (time * 2.2 + k * 0.37 + p.phase) % 1;
          const yy = toSY(cam, 1.5 + ph * p.h * 0.6);
          const xx = cx + Math.sin(time * 5 + k * 2) * 0.5 * s + (k - 2) * 0.35 * s;
          ctx.beginPath();
          ctx.moveTo(xx, yy);
          ctx.lineTo(xx, yy + 1.3 * s);
          ctx.stroke();
        }
        ctx.fillStyle = '#4a5568';
        ctx.fillRect(x, y - 1.2 * s, w, 1.2 * s);
        ctx.fillStyle = '#cbd5e0';
        const blade = Math.sin(time * 30) * w * 0.4;
        ctx.fillRect(cx - Math.abs(blade), y - 1.3 * s, Math.abs(blade) * 2, 0.18 * s);
        break;
      }
      case 'grill': {
        const w = p.w * s;
        if (p.used) {
          ctx.fillStyle = '#2b2b2b';
          ctx.fillRect(x, y - 0.25 * s, w, 0.25 * s);
          break;
        }
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = Math.max(2, 0.08 * s);
        ctx.beginPath();
        ctx.moveTo(x + 0.2 * w, y);
        ctx.lineTo(x + 0.35 * w, y - 0.6 * s);
        ctx.moveTo(x + 0.8 * w, y);
        ctx.lineTo(x + 0.65 * w, y - 0.6 * s);
        ctx.stroke();
        ctx.fillStyle = '#222';
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y - 0.75 * s, w / 2, 0.38 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff7a1a';
        ctx.fillRect(x + w * 0.15, y - 0.82 * s, w * 0.7, 0.06 * s);
        // Smoke puffs warning
        ctx.fillStyle = 'rgba(80,80,80,0.35)';
        const ph = (time + p.phase) % 1.5;
        ctx.beginPath();
        ctx.arc(x + w / 2, y - (1.3 + ph) * s, (0.25 + ph * 0.2) * s, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'gull': {
        if (p.used) break;
        const flap = Math.sin(time * 10 + p.phase) * 0.35 * s;
        ctx.strokeStyle = OUTLINE;
        ctx.fillStyle = '#ffffff';
        ctx.lineWidth = Math.max(2, 0.1 * s);
        ctx.beginPath();
        ctx.ellipse(x, y, 0.45 * s, 0.22 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - 0.1 * s, y);
        ctx.quadraticCurveTo(x + 0.2 * s, y - 0.5 * s - flap, x + 0.7 * s, y - 0.2 * s - flap);
        ctx.stroke();
        ctx.fillStyle = '#ffb02e';
        ctx.beginPath();
        ctx.moveTo(x - 0.45 * s, y);
        ctx.lineTo(x - 0.7 * s, y + 0.05 * s);
        ctx.lineTo(x - 0.45 * s, y + 0.1 * s);
        ctx.fill();
        break;
      }
      case 'balloon': {
        if (p.used) break;
        const cols = ['#ff5fa8', '#5fc8ff', '#ffe066'];
        const bob = Math.sin(time * 2 + p.phase) * 0.15 * s;
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 1;
        for (let k = 0; k < 3; k++) {
          const bx = x + (k - 1) * 0.55 * s;
          const by = y - 0.4 * s + bob - (k === 1 ? 0.35 * s : 0);
          ctx.beginPath();
          ctx.moveTo(bx, by + 0.45 * s);
          ctx.lineTo(x, y + 1.1 * s);
          ctx.stroke();
          ctx.fillStyle = cols[k];
          ctx.beginPath();
          ctx.ellipse(bx, by, 0.38 * s, 0.48 * s, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
    }
  }
}

// ---------- player ----------
export interface Look {
  skin: string;
  hair: string;
  outfit: Outfit;
  ride: RideId;
  feature: CharFeature;
  /** Hairstyle ('classic' = the original hair) and guy/gal (gals get eyelashes). */
  style: HairStyleId;
  body: BodyId;
}
export interface PlayerView {
  coreX: number;
  coreY: number;
  rag: Ragdoll;
  chair: LooseChair;
  face: Face;
  hat: HatId;
  look: Look;
  hasRocket: boolean;
  thrusting: boolean;
  time: number;
}

function limb(ctx: CanvasRenderingContext2D, pts: [number, number][], width: number, color: string): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = width + Math.max(2.5, width * 0.35);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

// ---------- chibi look (gfx.chibi): two-tone shading, light from the top right ----------
const shadeCache = new Map<string, string>();
/** Hex color mixed toward black (k < 0) or white (k > 0). Non-hex colors come back unchanged. */
function shade(hex: string, k: number): string {
  if (hex[0] !== '#' || hex.length !== 7) return hex;
  const key = hex + k;
  let v = shadeCache.get(key);
  if (!v) {
    const [r, g, b] = rgb(hex);
    const t = k < 0 ? 0 : 255;
    const a = Math.abs(k);
    v = css([r + (t - r) * a, g + (t - g) * a, b + (t - b) * a]);
    shadeCache.set(key, v);
  }
  return v;
}
/** limb() plus a shadow band (lower left) and a highlight band (upper right), both kept inside the outline. */
function limbShaded(ctx: CanvasRenderingContext2D, pts: [number, number][], width: number, color: string): void {
  limb(ctx, pts, width, color);
  if (!gfx.chibi || gfx.low) return; // low detail keeps the chibi shapes but skips the shading
  const band = (dx: number, dy: number, w: number, c: string): void => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0] + dx, pts[0][1] + dy);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] + dx, pts[i][1] + dy);
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.stroke();
  };
  band(-0.2 * width, 0.2 * width, 0.36 * width, shade(color, -0.16));
  band(0.17 * width, -0.17 * width, 0.22 * width, shade(color, 0.4));
}

/** The ride under him (chair, cart, tub, duck). cx, cy = seat point on screen; rot = lean. */
export function drawRide(ctx: CanvasRenderingContext2D, ride: RideId, cx: number, cy: number, rot: number, s: number, time = 0): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-rot);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Local meters, y up.
  const L = (pts: [number, number][], w: number, c: string) =>
    limb(ctx, pts.map(([a, b]) => [a * s, -b * s] as [number, number]), w * s, c);
  const wheel = (x: number, y: number, r: number) => {
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(x * s, -y * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  };
  const lw = Math.max(2, 0.05 * s);
  switch (ride) {
    case 'chair':
      L([[0.03, -0.12], [0.03, -0.45]], 0.09, '#6b7280');
      L([[-0.3, -0.48], [0.36, -0.48]], 0.08, '#6b7280');
      L([[-0.28, 0.0], [0.34, -0.02]], 0.16, '#3b82f6');
      L([[-0.3, 0.02], [-0.24, 0.66]], 0.17, '#3b82f6');
      for (const wx of [-0.3, 0.03, 0.36]) wheel(wx, -0.55, 0.07);
      break;
    case 'cart': {
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = lw;
      ctx.fillStyle = 'rgba(190,200,215,0.55)';
      ctx.beginPath();
      ctx.moveTo(-0.45 * s, 0.05 * s);
      ctx.lineTo(0.55 * s, 0.05 * s);
      ctx.lineTo(0.65 * s, -0.5 * s);
      ctx.lineTo(-0.5 * s, -0.5 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#9ca3af';
      ctx.lineWidth = Math.max(1, 0.025 * s);
      ctx.beginPath();
      for (let k = 1; k < 6; k++) {
        const t = k / 6;
        ctx.moveTo((-0.45 + t * 1.0) * s, 0.05 * s);
        ctx.lineTo((-0.5 + t * 1.15) * s, -0.5 * s);
      }
      ctx.moveTo(-0.48 * s, -0.22 * s);
      ctx.lineTo(0.6 * s, -0.22 * s);
      ctx.stroke();
      L([[-0.5, 0.5], [-0.75, 0.62]], 0.07, '#ef4444');
      L([[-0.48, 0.5], [-0.5, 0.0]], 0.05, '#9ca3af');
      L([[-0.4, -0.1], [-0.4, -0.5], [0.5, -0.5], [0.5, -0.1]], 0.04, '#9ca3af');
      wheel(-0.38, -0.56, 0.09);
      wheel(0.48, -0.56, 0.09);
      break;
    }
    case 'tub': {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-0.6 * s, -0.15 * s);
      ctx.lineTo(0.65 * s, -0.15 * s);
      ctx.quadraticCurveTo(0.6 * s, 0.45 * s, 0.05 * s, 0.45 * s);
      ctx.quadraticCurveTo(-0.55 * s, 0.45 * s, -0.6 * s, -0.15 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      L([[-0.4, -0.45], [-0.45, -0.58]], 0.08, '#ffcf33');
      L([[0.45, -0.45], [0.5, -0.58]], 0.08, '#ffcf33');
      ctx.fillStyle = 'rgba(127,200,255,0.9)';
      for (let k = 0; k < 4; k++) {
        const bx = (-0.45 + k * 0.32) * s;
        const by = (-0.18 - Math.abs(Math.sin(time * 3 + k)) * 0.08) * s;
        ctx.beginPath();
        ctx.arc(bx, by, (0.09 + (k % 2) * 0.04) * s, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'duck': {
      ctx.fillStyle = '#ffd43b';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.ellipse(0, 0.32 * s, 0.7 * s, 0.24 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7fc8ff';
      ctx.beginPath();
      ctx.ellipse(0, 0.27 * s, 0.38 * s, 0.09 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      // Head and beak up front
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.arc(0.68 * s, -0.12 * s, 0.22 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff8a3d';
      ctx.beginPath();
      ctx.moveTo(0.86 * s, -0.14 * s);
      ctx.lineTo(1.08 * s, -0.08 * s);
      ctx.lineTo(0.86 * s, -0.02 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.arc(0.74 * s, -0.18 * s, 0.035 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'skate':
      L([[-0.62, -0.32], [-0.5, -0.44], [0.5, -0.44], [0.64, -0.32]], 0.1, '#f97316');
      L([[-0.2, -0.44], [0.2, -0.44]], 0.11, '#1d4ed8');
      for (const wx of [-0.36, 0.36]) {
        wheel(wx, -0.56, 0.08);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(wx * s, 0.56 * s, 0.04 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'sled':
      L([[-0.62, -0.46], [0.45, -0.46], [0.72, -0.2]], 0.2, '#c8955a');
      L([[-0.62, -0.3], [-0.6, -0.46]], 0.14, '#b5823f');
      L([[-0.1, -0.46], [0.1, -0.46]], 0.21, '#e8d8a8');
      break;
    case 'bumper': {
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = lw;
      roundRect(ctx, -0.75 * s, -0.08 * s, 1.55 * s, 0.5 * s, 0.18 * s);
      ctx.fill();
      ctx.stroke();
      L([[-0.86, -0.5], [0.92, -0.5]], 0.14, '#1f2937');
      L([[-0.4, 0.08], [0.45, 0.08]], 0.06, '#fde047');
      L([[-0.6, 0.1], [-0.72, 1.45]], 0.035, '#9ca3af');
      if (((time * 12) | 0) % 3 === 0) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(-0.72 * s, -1.47 * s, 0.07 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'skates': {
      L([[-0.48, -0.45], [0.52, -0.45]], 0.12, '#a855f7');
      for (const wx of [-0.38, -0.12, 0.16, 0.42]) wheel(wx, -0.56, 0.06);
      L([[-0.78, -0.3], [-0.36, -0.3]], 0.17, '#e5e7eb');
      L([[-0.4, -0.3], [-0.36, -0.3]], 0.17, '#ef4444');
      const fl = 0.18 + 0.1 * Math.sin(time * 37);
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.moveTo(-0.8 * s, 0.22 * s);
      ctx.lineTo((-0.8 - fl) * s, 0.3 * s);
      ctx.lineTo(-0.8 * s, 0.38 * s);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

export function drawPlayer(ctx: CanvasRenderingContext2D, cam: Camera, v: PlayerView): void {
  const s = cam.ppm;
  const r = v.rag;
  const pt = (i: number): [number, number] => [toSX(cam, v.coreX + r.px[i]), toSY(cam, v.coreY + r.py[i])];
  const pel = pt(P.pelvis);
  const chest = pt(P.chest);
  const head = pt(P.head);
  // Torso angle in world (radians, counter-clockwise from +x).
  const torsoAng = Math.atan2(r.py[P.chest] - r.py[P.pelvis], r.px[P.chest] - r.px[P.pelvis]);
  const lean = torsoAng - Math.PI / 2;

  if (v.chair.attached) drawRide(ctx, v.look.ride, pel[0], pel[1] + 0.12 * s, lean, s, v.time);
  const o = v.look.outfit;
  const tank = o.id === 'gym';
  if (o.costume) drawCostumeTail(ctx, o.costume, pel, lean, s, v.time);

  // Rocket strapped to the back.
  if (v.hasRocket) {
    ctx.save();
    ctx.translate((pel[0] + chest[0]) / 2, (pel[1] + chest[1]) / 2);
    ctx.rotate(-lean);
    ctx.translate(-0.32 * s, 0);
    if (v.thrusting) {
      const f = 0.6 + Math.random() * 0.5;
      ctx.save();
      ctx.rotate(lean - ROCKET_ANGLE + Math.PI / 2);
      ctx.fillStyle = '#ffd34d';
      ctx.beginPath();
      ctx.moveTo(-0.12 * s, 0.3 * s);
      ctx.lineTo(0, (0.3 + 1.1 * f) * s);
      ctx.lineTo(0.12 * s, 0.3 * s);
      ctx.fill();
      ctx.fillStyle = '#ff6a00';
      ctx.beginPath();
      ctx.moveTo(-0.07 * s, 0.3 * s);
      ctx.lineTo(0, (0.3 + 0.6 * f) * s);
      ctx.lineTo(0.07 * s, 0.3 * s);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#e53935';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = Math.max(2, 0.05 * s);
    roundRect(ctx, -0.13 * s, -0.35 * s, 0.26 * s, 0.65 * s, 0.1 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-0.13 * s, -0.05 * s, 0.26 * s, 0.08 * s);
    ctx.restore();
  }

  // Chibi look: chunkier limbs and body, bigger head, hands and shoes.
  const ck = gfx.chibi ? 1.22 : 1;
  const W = (m: number) => m * s * ck;
  // Her: slimmer waist and, with everyday outfits, a flared skirt over bare legs. Him: broad, square shoulders.
  const gal = v.look.body === 'gal' && !o.costume && v.look.feature !== 'robot';
  const guy = v.look.body === 'guy' && !o.costume && v.look.feature !== 'robot';
  const skirt = gal ? SKIRTS[o.id] : undefined;
  limbShaded(ctx, [pel, pt(P.rKnee), pt(P.rFoot)], W(skirt ? 0.13 : 0.17), skirt ? shade(v.look.skin, -0.1) : o.pantsBack);
  limbShaded(ctx, [chest, pt(P.rElbow), pt(P.rHand)], W(0.14), tank ? v.look.skin : o.sleeve);
  if (gal) {
    const waist: [number, number] = [chest[0] + (pel[0] - chest[0]) * 0.55, chest[1] + (pel[1] - chest[1]) * 0.55];
    limbShaded(ctx, [pel, waist], W(0.25), o.shirt);
    limbShaded(ctx, [waist, chest], W(0.31), o.shirt);
  } else {
    limbShaded(ctx, [pel, chest], W(guy ? 0.34 : 0.37), o.shirt);
    // V shape: the chest is wider than the hips, with no outline between the two.
    if (guy) {
      const rib: [number, number] = [chest[0] + (pel[0] - chest[0]) * 0.28, chest[1] + (pel[1] - chest[1]) * 0.28];
      limbShaded(ctx, [rib, chest], W(0.46), o.shirt);
      ctx.strokeStyle = o.shirt;
      ctx.lineWidth = W(0.33);
      ctx.beginPath();
      ctx.moveTo(pel[0], pel[1]);
      ctx.lineTo(rib[0], rib[1]);
      ctx.stroke();
    }
  }
  // Tie
  const tx = (t: number): [number, number] => [chest[0] + (pel[0] - chest[0]) * t, chest[1] + (pel[1] - chest[1]) * t];
  if (o.tie && !gal) limb(ctx, [tx(0.05), tx(0.6)], W(0.09), o.tie);
  limbShaded(ctx, [pel, pt(P.lKnee), pt(P.lFoot)], W(skirt ? 0.13 : 0.17), skirt ? v.look.skin : o.pants);
  if (skirt) drawSkirt(ctx, pel, chest, pt(P.lKnee), pt(P.rKnee), s * ck, skirt);
  if (gal && o.tie) drawNeckBow(ctx, tx(0.12), lean, s * ck, o.tie);
  // Shoes
  for (const f of [P.lFoot, P.rFoot]) {
    const p = pt(f);
    ctx.fillStyle = o.shoes;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = Math.max(1, 0.03 * s);
    ctx.beginPath();
    ctx.ellipse(p[0] + 0.06 * s * ck, p[1], 0.13 * s * ck, 0.08 * s * ck, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (gfx.chibi) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(p[0] + 0.1 * s * ck, p[1] - 0.03 * s * ck, 0.06 * s * ck, 0.025 * s * ck, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Head
  const hr = 0.24 * s;
  const headAng = Math.atan2(r.py[P.head] - r.py[P.chest], r.px[P.head] - r.px[P.chest]) - Math.PI / 2;
  ctx.save();
  ctx.translate(head[0], head[1]);
  ctx.rotate(-headAng);
  if (gfx.chibi) {
    // 40% bigger head, pushed out along the neck so it sits on the shoulders instead of swallowing them.
    ctx.translate(0, -0.1 * s);
    ctx.scale(1.4, 1.4);
  }
  if (o.costume) drawHoodBack(ctx, o.costume, s, hr);
  const feat = o.costume ? 'none' : v.look.feature;
  const style = !o.costume && feat !== 'robot' ? v.look.style : 'classic';
  const hairOpts: HairOpts = {
    R: hr,
    color: v.look.hair,
    lw: Math.max(1.5, 0.035 * s) / (gfx.chibi ? 1.4 : 1),
    time: v.time,
    // Headphones, halo and UFO don't sit on the crown, so crests and spikes stay up under them.
    covered: (v.hat !== 'none' && !OPEN_TOP_HATS.has(v.hat)) || feat === 'cap',
    hairline: gfx.chibi ? -0.35 : -0.55,
    clipR: v.hat === 'astro' ? 1.38 : undefined,
  };
  drawHairLayer(ctx, style, 'back', hairOpts);
  if (feat === 'bun' && style === 'classic') {
    ctx.fillStyle = v.look.hair;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = Math.max(2, 0.05 * s);
    ctx.beginPath();
    ctx.arc(-0.17 * s, -0.17 * s, hr * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = v.look.skin;
  ctx.strokeStyle = OUTLINE;
  // The chibi head is drawn scaled up by 1.4: keep its outline the same weight as the body's.
  ctx.lineWidth = Math.max(2.5, 0.06 * s) / (gfx.chibi ? 1.4 : 1);
  ctx.beginPath();
  if (feat === 'robot') {
    ctx.rect(-hr, -hr, hr * 2, hr * 2);
  } else ctx.arc(0, 0, o.costume ? hr * 0.86 : hr, 0, Math.PI * 2);
  ctx.fill();
  if (gfx.chibi && !gfx.low && feat !== 'robot' && !o.costume) headShade(ctx, hr, v.look.skin);
  ctx.stroke();
  if (feat === 'robot') drawRobotBits(ctx, s, hr, v.time);
  else if (style !== 'classic') drawHairLayer(ctx, style, 'front', hairOpts);
  else if (!o.costume) {
    if (gfx.chibi) drawHairChibi(ctx, s, hr, v.look.hair, v.hat === 'none' && feat === 'none');
    else {
      // Hair
      ctx.fillStyle = v.look.hair;
      ctx.beginPath();
      ctx.arc(-0.03 * s, -0.04 * s, hr, Math.PI * 1.05, Math.PI * 1.85);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (gfx.chibi && feat !== 'robot') drawFaceChibi(ctx, v.face, s, v.time);
  else drawFace(ctx, v.face, s, v.time);
  if (v.look.body === 'gal' && feat !== 'robot') {
    drawLashes(ctx, v.face, s, gfx.chibi);
    if (!o.costume) drawGalFace(ctx, v.face, s);
  } else if (guy) drawGuyFace(ctx, v.face, s, hr, v.look.hair);
  drawHairLayer(ctx, style, 'over', hairOpts);
  if (feat !== 'none' && feat !== 'robot') drawCharFeature(ctx, feat, s, hr, v.look.hair, v.hat);
  if (o.costume) drawHoodFront(ctx, o.costume, s, hr, v.time);
  else drawHat(ctx, v.hat, s, hr, v.time);
  ctx.restore();

  limbShaded(ctx, [chest, pt(P.lElbow), pt(P.lHand)], W(0.14), tank ? v.look.skin : o.shirt);
  for (const hnd of [P.lHand]) {
    const p = pt(hnd);
    ctx.fillStyle = v.look.skin;
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = Math.max(1.5, 0.04 * s);
    ctx.beginPath();
    ctx.arc(p[0], p[1], 0.08 * s * ck, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

// ---------- exclusive costumes ----------
const HOOD: Record<Costume, string> = {
  chicken: '#ffffff',
  goldchicken: '#ffd700',
  banana: '#ffe14d',
  dino: '#4ade80',
  hotdog: '#e0a458',
  shark: '#7c9cb8',
};

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, s: number): void {
  ctx.fillStyle = fill;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(2, 0.045 * s);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function tri(ctx: CanvasRenderingContext2D, pts: number[], fill: string, s: number): void {
  ctx.fillStyle = fill;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(2, 0.04 * s);
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** Hood shell behind the face (head frame: +x forward, +y down). */
function drawHoodBack(ctx: CanvasRenderingContext2D, c: Costume, s: number, hr: number): void {
  const col = HOOD[c];
  if (c === 'banana') {
    // Tall peel point with a brown tip.
    tri(ctx, [-hr * 1.05, hr * 0.3, 0, -hr * 2.6, hr * 1.05, hr * 0.3], col, s);
    blob(ctx, 0, -hr * 2.55, 0.06 * s, '#6b4423', s);
  }
  if (c === 'shark') tri(ctx, [-hr * 0.7, -hr * 0.9, -hr * 0.2, -hr * 2.1, hr * 0.35, -hr * 0.95], col, s);
  if (c === 'dino') {
    for (let k = 0; k < 4; k++) {
      const a = Math.PI * (1.05 + k * 0.2);
      const bx = Math.cos(a) * hr * 1.25;
      const by = Math.sin(a) * hr * 1.25;
      const ox = Math.cos(a) * hr * 0.55;
      const oy = Math.sin(a) * hr * 0.55;
      tri(ctx, [bx - oy * 0.35, by + ox * 0.35, bx + ox, by + oy, bx + oy * 0.35, by - ox * 0.35], '#facc15', s);
    }
  }
  if (c === 'hotdog') {
    // Bun halves either side of the sausage hood.
    ctx.fillStyle = '#e0a458';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = Math.max(2, 0.045 * s);
    ctx.beginPath();
    ctx.ellipse(0, -hr * 0.2, hr * 0.85, hr * 1.75, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    blob(ctx, 0, -hr * 0.1, hr * 1.18, '#e2553f', s);
    return;
  }
  blob(ctx, -0.02 * s, -0.02 * s, hr * 1.25, col, s);
  if (c === 'chicken' || c === 'goldchicken') {
    // Comb on top.
    for (let k = 0; k < 3; k++) blob(ctx, (-0.1 + k * 0.1) * s, -hr * 1.22 - (k === 1 ? 0.05 * s : 0), 0.075 * s, '#ef4444', s);
  }
}

/** Hood details over the face: beak and eyes for the chicken, teeth for the shark, mustard for the hot dog. */
function drawHoodFront(ctx: CanvasRenderingContext2D, c: Costume, s: number, hr: number, time: number): void {
  if (c === 'chicken' || c === 'goldchicken') {
    // Hood face: big googly eyes and a beak on the brow, wattle below.
    blob(ctx, hr * 0.62, -hr * 0.42, 0.06 * s, '#ef4444', s);
    tri(ctx, [hr * 0.55, -hr * 1.0, hr * 1.55, -hr * 0.72, hr * 0.55, -hr * 0.5], '#ff9f1c', s);
    for (const ex of [-hr * 0.05, hr * 0.38]) {
      blob(ctx, ex, -hr * 1.02, 0.055 * s, '#ffffff', s);
      blob(ctx, ex + 0.015 * s, -hr * 1.02, 0.022 * s, '#1d1b2e', s);
    }
    if (c === 'goldchicken' && ((time * 4) | 0) % 2 === 0) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-hr * 0.7, -hr * 1.1, 0.04 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (c === 'shark') {
    // Jaw rim with a row of white teeth around the face opening, plus a little eye on the hood.
    ctx.fillStyle = '#ffffff';
    for (let k = 0; k < 6; k++) {
      const a = Math.PI * (1.12 + k * 0.15);
      const a1 = a - 0.11;
      const a2 = a + 0.11;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a1) * hr * 0.98, Math.sin(a1) * hr * 0.98);
      ctx.lineTo(Math.cos(a) * hr * 0.66, Math.sin(a) * hr * 0.66);
      ctx.lineTo(Math.cos(a2) * hr * 0.98, Math.sin(a2) * hr * 0.98);
      ctx.closePath();
      ctx.fill();
    }
    blob(ctx, hr * 0.55, -hr * 1.08, 0.04 * s, '#1d1b2e', s);
  } else if (c === 'dino') {
    for (const [ex, ey] of [[hr * 0.2, -hr * 1.05], [hr * 0.6, -hr * 0.92]]) {
      blob(ctx, ex, ey, 0.05 * s, '#ffffff', s);
      blob(ctx, ex + 0.015 * s, ey, 0.022 * s, '#1d1b2e', s);
    }
  } else if (c === 'hotdog') {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = Math.max(2, 0.05 * s);
    ctx.beginPath();
    for (let k = 0; k <= 8; k++) {
      const x = (-0.22 + k * 0.055) * s;
      const y = -hr * 1.0 + Math.sin(k * 1.6) * 0.04 * s;
      if (k) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
}

/** Tails stick out behind the pelvis and wag. */
function drawCostumeTail(ctx: CanvasRenderingContext2D, c: Costume, pel: [number, number], lean: number, s: number, time: number): void {
  if (c === 'banana' || c === 'hotdog') return;
  ctx.save();
  ctx.translate(pel[0], pel[1]);
  ctx.rotate(-lean + Math.sin(time * 6) * 0.15);
  const col = HOOD[c];
  if (c === 'chicken' || c === 'goldchicken') {
    for (let k = 0; k < 3; k++) {
      const a = -0.5 - k * 0.35;
      tri(ctx, [-0.12 * s, 0, (-0.12 + Math.cos(Math.PI + a) * 0.42) * s, Math.sin(Math.PI + a) * 0.42 * s, -0.12 * s, -0.12 * s], k === 1 && c === 'chicken' ? '#f1f1f1' : col, s);
    }
  } else if (c === 'dino') {
    tri(ctx, [-0.1 * s, -0.12 * s, -0.75 * s, 0.12 * s, -0.1 * s, 0.12 * s], col, s);
    tri(ctx, [-0.4 * s, -0.02 * s, -0.33 * s, -0.16 * s, -0.26 * s, -0.04 * s], '#facc15', s);
  } else if (c === 'shark') {
    tri(ctx, [-0.1 * s, 0, -0.62 * s, -0.3 * s, -0.5 * s, 0.05 * s, -0.62 * s, 0.3 * s], col, s);
  }
  ctx.restore();
}

/** Robot head details: antenna with a blinking light, bolt "ears", a visor line. */
function drawRobotBits(ctx: CanvasRenderingContext2D, s: number, hr: number, time: number): void {
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(2, 0.04 * s);
  ctx.beginPath();
  ctx.moveTo(0, -hr);
  ctx.lineTo(0, -hr - 0.14 * s);
  ctx.stroke();
  ctx.fillStyle = Math.sin(time * 6) > 0 ? '#ff5f5f' : '#7a2020';
  ctx.beginPath();
  ctx.arc(0, -hr - 0.16 * s, 0.045 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8a96a3';
  ctx.fillRect(-hr - 0.05 * s, -0.05 * s, 0.05 * s, 0.1 * s);
  ctx.fillStyle = 'rgba(127, 211, 255, 0.45)';
  ctx.fillRect(-hr * 0.2, -0.11 * s, hr * 1.15, 0.13 * s);
}

/** Character-specific face/head accessories (drawn over the face, under hats). */
function drawCharFeature(ctx: CanvasRenderingContext2D, feat: CharFeature, s: number, hr: number, hair: string, hat: HatId): void {
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1.5, 0.03 * s);
  switch (feat) {
    case 'glasses':
      ctx.beginPath();
      ctx.arc(0.06 * s, -0.04 * s, 0.055 * s, 0, Math.PI * 2);
      ctx.moveTo(0.225 * s, -0.04 * s);
      ctx.arc(0.17 * s, -0.04 * s, 0.055 * s, 0, Math.PI * 2);
      ctx.moveTo(0.115 * s, -0.04 * s);
      ctx.lineTo(0.115 * s, -0.04 * s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0.005 * s, -0.04 * s);
      ctx.lineTo(-0.12 * s, -0.06 * s);
      ctx.stroke();
      break;
    case 'beard':
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.arc(0.02 * s, 0.02 * s, hr * 0.98, 0.05 * Math.PI, 0.75 * Math.PI);
      ctx.quadraticCurveTo(0.08 * s, 0.06 * s, 0.22 * s, 0.03 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'cap':
      if (hat !== 'none') break;
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.arc(0, -0.04 * s, hr * 1.02, Math.PI * 1.02, Math.PI * 1.98);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(0.05 * s, -0.1 * s, hr * 1.05, 0.045 * s);
      ctx.strokeRect(0.05 * s, -0.1 * s, hr * 1.05, 0.045 * s);
      // Freckles
      ctx.fillStyle = 'rgba(160, 90, 50, 0.6)';
      for (const fx of [0.03, 0.08, 0.16, 0.21]) ctx.fillRect(fx * s, 0.03 * s, 0.018 * s, 0.018 * s);
      break;
  }
}

/** Chibi head shading: a soft crescent on the lower left (light comes from the top right) and a cheek shine. */
function headShade(ctx: CanvasRenderingContext2D, hr: number, skin: string): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, hr, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = shade(skin, -0.14);
  ctx.beginPath();
  ctx.rect(-hr * 1.2, -hr * 1.2, hr * 2.4, hr * 2.4);
  ctx.arc(hr * 0.16, -hr * 0.16, hr * 0.98, 0, Math.PI * 2);
  ctx.fill('evenodd');
  ctx.restore();
  // The caller strokes the head outline next: give it the circle back as the current path.
  ctx.beginPath();
  ctx.arc(0, 0, hr, 0, Math.PI * 2);
}

/** Chibi hair: a fuller cap with a fringe swept toward the face (kept above the eyes), a cowlick when no hat
 * covers it, and a shine. Line widths are divided by the head's 1.4 scale. */
function drawHairChibi(ctx: CanvasRenderingContext2D, s: number, hr: number, hair: string, cowlick: boolean): void {
  const lw = Math.max(1.5, 0.035 * s) / 1.4;
  ctx.fillStyle = hair;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.arc(-0.02 * s, -0.02 * s, hr * 1.04, Math.PI * 0.96, Math.PI * 1.83);
  ctx.quadraticCurveTo(hr * 0.5, -hr * 0.42, hr * 0.12, -hr * 0.58);
  ctx.quadraticCurveTo(-hr * 0.3, -hr * 0.36, -hr * 0.72, hr * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (cowlick) {
    ctx.beginPath();
    ctx.moveTo(-hr * 0.1, -hr * 1.0);
    ctx.quadraticCurveTo(-hr * 0.05, -hr * 1.45, hr * 0.3, -hr * 1.32);
    ctx.lineCap = 'round';
    ctx.lineWidth = lw + 0.05 * s;
    ctx.stroke();
    ctx.strokeStyle = hair;
    ctx.lineWidth = 0.05 * s;
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = Math.max(1, 0.03 * s) / 1.4;
  ctx.beginPath();
  ctx.arc(-0.02 * s, -0.02 * s, hr * 0.8, Math.PI * 1.4, Math.PI * 1.65);
  ctx.stroke();
}

const OPEN_TOP_HATS = new Set<HatId>(['headphones', 'halo', 'ufo']);

/** Skirt colour per everyday outfit (sportswear and onesies keep their trousers). */
const SKIRTS: Partial<Record<string, string>> = { intern: '#e11d74', casual: '#2563eb', boss: '#1f232b', disco: '#f9a8d4', gold: '#e6b422', clover: '#15803d', diamond: '#f0abfc', hero: '#2563eb' };

/** A flared skirt from the waist to just above the knees; it follows the legs, so it whirls with the tumbling. */
function drawSkirt(ctx: CanvasRenderingContext2D, pel: [number, number], chest: [number, number], lk: [number, number], rk: [number, number], s: number, color: string): void {
  const ux = chest[0] - pel[0];
  const uy = chest[1] - pel[1];
  const ul = Math.hypot(ux, uy) || 1;
  const wx = (-uy / ul) * 0.14 * s;
  const wy = (ux / ul) * 0.14 * s;
  const top: [number, number] = [pel[0] + (ux / ul) * 0.08 * s, pel[1] + (uy / ul) * 0.08 * s];
  // Hem: 85% of the way to the knees, pushed apart so it flares.
  const mx = (lk[0] + rk[0]) / 2 - pel[0];
  const my = (lk[1] + rk[1]) / 2 - pel[1];
  const ml = Math.hypot(mx, my) || 1;
  const hx = (-my / ml) * 0.3 * s;
  const hy = (mx / ml) * 0.3 * s;
  const cx = pel[0] + (mx / ml) * 0.36 * s;
  const cy = pel[1] + (my / ml) * 0.36 * s;
  const side = wx * hx + wy * hy >= 0 ? 1 : -1;
  ctx.beginPath();
  ctx.moveTo(top[0] - wx, top[1] - wy);
  ctx.lineTo(top[0] + wx, top[1] + wy);
  ctx.lineTo(cx + hx * side, cy + hy * side);
  ctx.quadraticCurveTo(cx + (mx / ml) * 0.09 * s, cy + (my / ml) * 0.09 * s, cx - hx * side, cy - hy * side);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.strokeStyle = OUTLINE;
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1.5, 0.045 * s);
  ctx.fill();
  ctx.stroke();
  // Two pleats
  ctx.strokeStyle = shade(color, -0.25);
  ctx.lineWidth = Math.max(1, 0.03 * s);
  ctx.beginPath();
  for (const k of [-0.35, 0.35]) {
    ctx.moveTo(top[0] + wx * k, top[1] + wy * k);
    ctx.lineTo(cx + hx * side * k, cy + hy * side * k);
  }
  ctx.stroke();
}

function drawNeckBow(ctx: CanvasRenderingContext2D, at: [number, number], lean: number, s: number, color: string): void {
  ctx.save();
  ctx.translate(at[0], at[1]);
  ctx.rotate(-lean);
  ctx.fillStyle = color;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1, 0.03 * s);
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(k * 0.12 * s, -0.12 * s, k * 0.16 * s, 0);
    ctx.quadraticCurveTo(k * 0.12 * s, 0.11 * s, 0, 0);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Her: eyeshadow, lipstick and a hoop earring. */
function drawGalFace(ctx: CanvasRenderingContext2D, face: Face, s: number): void {
  ctx.strokeStyle = '#ffcf33';
  ctx.lineWidth = Math.max(1, 0.022 * s);
  ctx.beginPath();
  ctx.arc(-0.165 * s, 0.125 * s, 0.042 * s, 0, Math.PI * 2);
  ctx.stroke();
  if (face === 'ko' || face === 'dizzy' || face === 'scream') return;
  ctx.fillStyle = '#e11d48';
  ctx.beginPath();
  ctx.ellipse(0.115 * s, 0.128 * s, 0.05 * s, 0.024 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Him: big bushy eyebrows and a five o'clock shadow. */
function drawGuyFace(ctx: CanvasRenderingContext2D, face: Face, s: number, hr: number, hair: string): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, hr * 0.96, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = hair;
  ctx.globalAlpha *= 0.2;
  ctx.beginPath();
  ctx.moveTo(-0.13 * s, 0.07 * s);
  ctx.quadraticCurveTo(0.03 * s, 0.1 * s, 0.11 * s, 0.075 * s);
  ctx.quadraticCurveTo(0.2 * s, 0.07 * s, 0.25 * s, 0.05 * s);
  ctx.lineTo(0.25 * s, 0.3 * s);
  ctx.lineTo(-0.15 * s, 0.3 * s);
  ctx.fill();
  ctx.restore();
  if (face === 'ko' || face === 'dizzy') return;
  ctx.strokeStyle = OUTLINE;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(2, 0.042 * s);
  const y = (face === 'scream' ? -0.125 : -0.09) * s;
  ctx.beginPath();
  ctx.moveTo(0.0 * s, y + 0.012 * s);
  ctx.lineTo(0.075 * s, y);
  ctx.moveTo(0.14 * s, y);
  ctx.lineTo(0.21 * s, y + 0.012 * s);
  ctx.stroke();
}

/** Eyelashes for gals: two flicks on the back-top of each eye (matches both face styles). */
function drawLashes(ctx: CanvasRenderingContext2D, face: Face, s: number, chibi: boolean): void {
  if (face === 'ko' || face === 'dizzy') return;
  const eyes: [number, number][] = chibi ? [[0.05, 0.005], [0.17, 0.005]] : [[0.06, -0.04], [0.17, -0.04]];
  const r = (chibi ? (face === 'scream' ? 0.062 : 0.052) : face === 'scream' ? 0.075 : face === 'nervous' ? 0.055 : 0.05) * s;
  const rx = chibi ? r * 0.85 : r;
  ctx.strokeStyle = OUTLINE;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.5, 0.028 * s) / (chibi ? 1.4 : 1);
  ctx.beginPath();
  for (const [ex, ey] of eyes) {
    const x = ex * s;
    const y = ey * s;
    ctx.moveTo(x - rx * 0.25, y - r * 0.97);
    ctx.lineTo(x - rx * 0.45, y - r * 1.45);
    ctx.moveTo(x - rx * 0.7, y - r * 0.72);
    ctx.lineTo(x - rx * 1.1, y - r * 1.12);
    ctx.moveTo(x - rx * 0.92, y - r * 0.38);
    ctx.lineTo(x - rx * 1.38, y - r * 0.6);
  }
  ctx.stroke();
}

/** Chibi faces: bigger eyes with shines, eyebrows, blush and fuller mouths; KO and dizzy keep the classic faces. */
function drawFaceChibi(ctx: CanvasRenderingContext2D, face: Face, s: number, time: number): void {
  if (face === 'ko' || face === 'dizzy') {
    drawFace(ctx, face, s, time);
    return;
  }
  const ex1 = 0.05 * s;
  const ex2 = 0.17 * s;
  const ey = 0.005 * s;
  const er = (face === 'scream' ? 0.062 : 0.052) * s;
  const lw = Math.max(1.5, 0.03 * s) / 1.4;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = lw;
  // Blush
  ctx.fillStyle = 'rgba(255,110,130,0.35)';
  for (const bx of [0.0, 0.21]) {
    ctx.beginPath();
    ctx.ellipse(bx * s, 0.07 * s, 0.04 * s, 0.022 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const jitter = face === 'scream' ? Math.sin(time * 40) * 0.008 * s : 0;
  for (const ex of [ex1, ex2]) {
    // Tall oval eyes: dark iris filling most of the eye, two shines.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, ey, er * 0.85, er, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = OUTLINE;
    const ir = face === 'scream' ? er * 0.38 : er * 0.62;
    ctx.beginPath();
    ctx.ellipse(ex + 0.018 * s + jitter, ey + 0.006 * s, ir * 0.85, ir, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + 0.028 * s + jitter, ey - ir * 0.4, ir * 0.34, 0, Math.PI * 2);
    ctx.arc(ex + 0.006 * s + jitter, ey + ir * 0.45, ir * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  // Eyebrows
  ctx.lineWidth = lw * 1.2;
  ctx.beginPath();
  const by = ey - er - 0.022 * s;
  if (face === 'nervous') {
    // worried: inner ends up
    ctx.moveTo(ex1 - 0.04 * s, by + 0.015 * s);
    ctx.lineTo(ex1 + 0.035 * s, by - 0.012 * s);
    ctx.moveTo(ex2 - 0.035 * s, by - 0.012 * s);
    ctx.lineTo(ex2 + 0.04 * s, by + 0.015 * s);
  } else if (face === 'scream') {
    ctx.moveTo(ex1 - 0.04 * s, by - 0.01 * s);
    ctx.quadraticCurveTo(ex1, by - 0.05 * s, ex1 + 0.04 * s, by - 0.01 * s);
    ctx.moveTo(ex2 - 0.04 * s, by - 0.01 * s);
    ctx.quadraticCurveTo(ex2, by - 0.05 * s, ex2 + 0.04 * s, by - 0.01 * s);
  } else {
    ctx.moveTo(ex1 - 0.035 * s, by);
    ctx.quadraticCurveTo(ex1, by - 0.025 * s, ex1 + 0.035 * s, by);
    ctx.moveTo(ex2 - 0.035 * s, by);
    ctx.quadraticCurveTo(ex2, by - 0.025 * s, ex2 + 0.035 * s, by);
  }
  ctx.stroke();
  ctx.lineWidth = lw;
  if (face === 'scream') {
    const mh = 0.075 * s + Math.sin(time * 30) * 0.01 * s;
    ctx.fillStyle = '#7a1f2b';
    ctx.beginPath();
    ctx.ellipse(0.12 * s, 0.13 * s, 0.065 * s, mh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ff7aa2';
    ctx.beginPath();
    ctx.ellipse(0.12 * s, 0.13 * s + mh, 0.05 * s, 0.04 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0.07 * s, 0.13 * s - mh, 0.1 * s, 0.025 * s);
    ctx.restore();
    ctx.beginPath();
    ctx.ellipse(0.12 * s, 0.13 * s, 0.065 * s, mh, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (face === 'happy') {
    ctx.fillStyle = '#7a1f2b';
    ctx.beginPath();
    ctx.moveTo(0.05 * s, 0.08 * s);
    ctx.quadraticCurveTo(0.12 * s, 0.2 * s, 0.19 * s, 0.08 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Nervous: small wobbly grimace + sweat drop
    ctx.beginPath();
    ctx.moveTo(0.06 * s, 0.11 * s);
    for (let k = 1; k <= 4; k++) ctx.lineTo((0.06 + k * 0.03) * s, (0.11 + (k % 2 ? -0.015 : 0.015)) * s);
    ctx.stroke();
    // Sweat drop sliding down beside the face.
    ctx.fillStyle = '#7fd3ff';
    const dy = ((time * 0.8) % 1) * 0.08 * s;
    ctx.beginPath();
    ctx.ellipse(0.25 * s, -0.1 * s + dy, 0.028 * s, 0.045 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(0.258 * s, -0.11 * s + dy, 0.009 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFace(ctx: CanvasRenderingContext2D, face: Face, s: number, time: number): void {
  const ex1 = 0.06 * s;
  const ex2 = 0.17 * s;
  const ey = -0.04 * s;
  ctx.strokeStyle = OUTLINE;
  ctx.fillStyle = OUTLINE;
  ctx.lineWidth = Math.max(1.5, 0.035 * s);
  if (face === 'ko') {
    for (const ex of [ex1, ex2]) {
      const d = 0.045 * s;
      ctx.beginPath();
      ctx.moveTo(ex - d, ey - d);
      ctx.lineTo(ex + d, ey + d);
      ctx.moveTo(ex + d, ey - d);
      ctx.lineTo(ex - d, ey + d);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0.04 * s, 0.11 * s);
    ctx.quadraticCurveTo(0.12 * s, 0.06 * s, 0.2 * s, 0.11 * s);
    ctx.stroke();
    ctx.fillStyle = '#ff7aa2';
    ctx.beginPath();
    ctx.ellipse(0.15 * s, 0.13 * s, 0.035 * s, 0.05 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (face === 'dizzy') {
    // Spiral eyes, wobbly tongue-out grin and stars circling the head.
    for (const ex of [ex1, ex2]) {
      ctx.beginPath();
      for (let k = 0; k <= 14; k++) {
        const a = k * 0.9 + time * 14;
        const r = (k / 14) * 0.055 * s;
        const x = ex + Math.cos(a) * r;
        const y = ey + Math.sin(a) * r;
        if (k) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0.04 * s, 0.1 * s);
    ctx.quadraticCurveTo(0.12 * s, 0.16 * s, 0.2 * s, 0.09 * s);
    ctx.stroke();
    ctx.fillStyle = '#ff7aa2';
    ctx.beginPath();
    ctx.ellipse(0.1 * s, 0.15 * s, 0.03 * s, 0.045 * s, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe066';
    for (let k = 0; k < 3; k++) {
      const a = time * 5 + (k * Math.PI * 2) / 3;
      const x = Math.cos(a) * 0.28 * s;
      const y = -0.3 * s + Math.sin(a) * 0.07 * s;
      const r = 0.045 * s;
      ctx.beginPath();
      for (let p = 0; p < 10; p++) {
        const rr = p % 2 ? r * 0.45 : r;
        const pa = (p * Math.PI) / 5 - Math.PI / 2;
        ctx.lineTo(x + Math.cos(pa) * rr, y + Math.sin(pa) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    return;
  }
  const big = face === 'scream' ? 0.075 : face === 'nervous' ? 0.055 : 0.05;
  for (const ex of [ex1, ex2]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex, ey, big * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = OUTLINE;
    const jitter = face === 'scream' ? Math.sin(time * 40) * 0.01 * s : 0;
    ctx.beginPath();
    ctx.arc(ex + 0.02 * s + jitter, ey, big * 0.45 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  if (face === 'scream') {
    ctx.fillStyle = '#7a1f2b';
    ctx.beginPath();
    ctx.ellipse(0.13 * s, 0.12 * s, 0.07 * s, 0.09 * s + Math.sin(time * 30) * 0.01 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (face === 'happy') {
    ctx.beginPath();
    ctx.arc(0.12 * s, 0.06 * s, 0.08 * s, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else {
    // Nervous wobbly mouth + sweat drop
    ctx.beginPath();
    ctx.moveTo(0.05 * s, 0.1 * s);
    for (let k = 1; k <= 4; k++) ctx.lineTo((0.05 + k * 0.04) * s, (0.1 + (k % 2 ? -0.02 : 0.02)) * s);
    ctx.stroke();
    ctx.fillStyle = '#7fd3ff';
    const dy = ((time * 0.8) % 1) * 0.1 * s;
    ctx.beginPath();
    ctx.ellipse(-0.17 * s, -0.08 * s + dy, 0.035 * s, 0.055 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHat(ctx: CanvasRenderingContext2D, hat: HatId, s: number, hr: number, time: number): void {
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(2, 0.045 * s);
  switch (hat) {
    case 'chef':
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-hr * 0.7, -hr * 1.2, hr * 1.4, hr * 0.55);
      ctx.strokeRect(-hr * 0.7, -hr * 1.2, hr * 1.4, hr * 0.55);
      ctx.beginPath();
      ctx.arc(-hr * 0.45, -hr * 1.35, hr * 0.42, 0, Math.PI * 2);
      ctx.arc(hr * 0.45, -hr * 1.35, hr * 0.42, 0, Math.PI * 2);
      ctx.arc(0, -hr * 1.6, hr * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-hr * 0.66, -hr * 1.3, hr * 1.32, hr * 0.3);
      break;
    case 'cowboy':
      ctx.fillStyle = '#a16207';
      ctx.beginPath();
      ctx.ellipse(0, -hr * 0.72, hr * 1.55, hr * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-hr * 0.7, -hr * 0.75);
      ctx.quadraticCurveTo(-hr * 0.8, -hr * 1.75, -hr * 0.2, -hr * 1.55);
      ctx.quadraticCurveTo(0, -hr * 1.4, hr * 0.2, -hr * 1.55);
      ctx.quadraticCurveTo(hr * 0.8, -hr * 1.75, hr * 0.7, -hr * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(-hr * 0.7, -hr * 1.0, hr * 1.4, hr * 0.18);
      break;
    case 'wizard':
      ctx.fillStyle = '#6d28d9';
      ctx.beginPath();
      ctx.ellipse(0, -hr * 0.72, hr * 1.3, hr * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-hr * 0.75, -hr * 0.75);
      ctx.quadraticCurveTo(-hr * 0.1, -hr * 1.8, hr * 0.6, -hr * 2.7);
      ctx.lineTo(hr * 0.75, -hr * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      for (const [sx, sy] of [
        [-hr * 0.2, -hr * 1.2],
        [hr * 0.3, -hr * 1.7],
        [hr * 0.1, -hr * 0.95],
      ]) {
        ctx.beginPath();
        ctx.arc(sx, sy, hr * 0.1 + Math.abs(Math.sin(time * 3 + sx)) * hr * 0.05, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'headphones':
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = hr * 0.32;
      ctx.beginPath();
      ctx.arc(0, -hr * 0.1, hr * 1.08, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.strokeStyle = '#ec4899';
      ctx.lineWidth = hr * 0.18;
      ctx.stroke();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = Math.max(2, 0.045 * s);
      for (const d of [-1, 1]) {
        ctx.fillStyle = '#ec4899';
        ctx.beginPath();
        ctx.ellipse(d * hr * 1.0, -hr * 0.05, hr * 0.28, hr * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    case 'unicorn': {
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.moveTo(-hr * 0.28, -hr * 0.85);
      ctx.lineTo(hr * 0.15, -hr * 2.3);
      ctx.lineTo(hr * 0.32, -hr * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = Math.max(1.5, 0.03 * s);
      for (let k = 1; k <= 3; k++) {
        const t = k / 4;
        ctx.beginPath();
        ctx.moveTo(-hr * 0.28 * (1 - t) + hr * 0.15 * t - hr * 0.05, -hr * 0.85 - hr * 1.45 * t + hr * 0.1);
        ctx.lineTo(hr * 0.32 * (1 - t) + hr * 0.15 * t + hr * 0.05, -hr * 0.85 - hr * 1.45 * t - hr * 0.1);
        ctx.stroke();
      }
      ctx.strokeStyle = OUTLINE;
      break;
    }
    case 'beanie': {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -hr * 0.55, hr * 0.92, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(-hr * 0.98, -hr * 0.72, hr * 1.96, hr * 0.3);
      ctx.strokeRect(-hr * 0.98, -hr * 0.72, hr * 1.96, hr * 0.3);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -hr * 1.5, hr * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'bunny': {
      for (const d of [-1, 1]) {
        const tilt = d * 0.25 + Math.sin(time * 4 + d) * 0.06;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(d * hr * 0.42, -hr * 1.55, hr * 0.26, hr * 0.75, tilt, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f9a8d4';
        ctx.beginPath();
        ctx.ellipse(d * hr * 0.42, -hr * 1.55, hr * 0.12, hr * 0.5, tilt, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -hr * 0.95, hr * 0.85, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      break;
    }
    case 'tophat': {
      ctx.fillStyle = '#1f2937';
      ctx.beginPath();
      ctx.ellipse(0, -hr * 0.78, hr * 1.25, hr * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-hr * 0.68, -hr * 2.05, hr * 1.36, hr * 1.3);
      ctx.strokeRect(-hr * 0.68, -hr * 2.05, hr * 1.36, hr * 1.3);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-hr * 0.68, -hr * 1.08, hr * 1.36, hr * 0.24);
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.25;
      ctx.fillRect(-hr * 0.5, -hr * 1.95, hr * 0.18, hr * 0.8);
      ctx.globalAlpha = 1;
      break;
    }
    case 'ufo': {
      // A tiny saucer hovering above the head, with a little tractor beam.
      const bob = Math.sin(time * 3) * hr * 0.12;
      const y = -hr * 1.9 + bob;
      ctx.fillStyle = 'rgba(167, 243, 208, 0.35)';
      ctx.beginPath();
      ctx.moveTo(-hr * 0.25, y + hr * 0.2);
      ctx.lineTo(hr * 0.25, y + hr * 0.2);
      ctx.lineTo(hr * 0.6, -hr * 0.9);
      ctx.lineTo(-hr * 0.6, -hr * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(165, 243, 252, 0.85)';
      ctx.beginPath();
      ctx.ellipse(0, y - hr * 0.08, hr * 0.42, hr * 0.36, 0, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#86efac';
      ctx.beginPath();
      ctx.arc(0, y - hr * 0.2, hr * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(0, y, hr * 0.95, hr * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const lights = ['#f43f5e', '#facc15', '#22d3ee'];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = Math.floor(time * 6 + i) % 2 ? lights[i] : '#64748b';
        ctx.beginPath();
        ctx.arc((i - 1) * hr * 0.5, y + hr * 0.04, hr * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'halo': {
      const bob = Math.sin(time * 2.5) * hr * 0.08;
      ctx.strokeStyle = 'rgba(255, 215, 0, 0.35)';
      ctx.lineWidth = hr * 0.35;
      ctx.beginPath();
      ctx.ellipse(0, -hr * 1.5 + bob, hr * 0.85, hr * 0.25, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = hr * 0.14;
      ctx.stroke();
      ctx.strokeStyle = OUTLINE;
      break;
    }
    case 'santa': {
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.moveTo(-hr * 0.9, -hr * 0.6);
      ctx.quadraticCurveTo(-hr * 0.2, -hr * 2.1, hr * 1.25, -hr * 1.25);
      ctx.lineTo(hr * 0.9, -hr * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, -hr * 0.62, hr * 1.0, hr * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hr * 1.25, -hr * 1.25 + Math.sin(time * 4) * hr * 0.05, hr * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'party':
      ctx.fillStyle = '#b07bff';
      ctx.beginPath();
      ctx.moveTo(-0.17 * s, -hr * 0.75);
      ctx.lineTo(0.02 * s, -hr - 0.42 * s);
      ctx.lineTo(0.17 * s, -hr * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(0.02 * s, -hr - 0.42 * s, 0.06 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'cone':
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.moveTo(-0.22 * s, -hr * 0.6);
      ctx.lineTo(0, -hr - 0.5 * s);
      ctx.lineTo(0.22 * s, -hr * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-0.12 * s, -hr - 0.2 * s, 0.24 * s, 0.07 * s);
      break;
    case 'propeller': {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -hr * 0.55, hr * 0.85, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3b82f6';
      const b = Math.cos(time * 25) * 0.3 * s;
      ctx.fillRect(-Math.abs(b), -hr * 1.45 - 0.02 * s, Math.abs(b) * 2, 0.05 * s);
      ctx.fillRect(-0.015 * s, -hr * 1.42, 0.03 * s, 0.12 * s);
      break;
    }
    case 'bucket':
      ctx.fillStyle = '#f2d58a';
      ctx.beginPath();
      ctx.ellipse(0, -hr * 0.62, hr * 1.25, 0.06 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-hr * 0.7, -hr * 0.65);
      ctx.lineTo(-hr * 0.55, -hr * 1.25);
      ctx.lineTo(hr * 0.55, -hr * 1.25);
      ctx.lineTo(hr * 0.7, -hr * 0.65);
      ctx.fill();
      ctx.stroke();
      break;
    case 'viking':
      ctx.fillStyle = '#9ca3af';
      ctx.beginPath();
      ctx.arc(0, -hr * 0.45, hr * 0.9, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff7e0';
      for (const d of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(d * hr * 0.75, -hr * 0.7);
        ctx.quadraticCurveTo(d * hr * 1.5, -hr * 0.9, d * hr * 1.3, -hr * 1.7);
        ctx.lineTo(d * hr * 0.9, -hr * 1.0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    case 'crown':
      ctx.fillStyle = '#ffcf33';
      ctx.beginPath();
      ctx.moveTo(-hr * 0.8, -hr * 0.7);
      ctx.lineTo(-hr * 0.85, -hr * 1.5);
      ctx.lineTo(-hr * 0.4, -hr * 1.1);
      ctx.lineTo(0, -hr * 1.6);
      ctx.lineTo(hr * 0.4, -hr * 1.1);
      ctx.lineTo(hr * 0.85, -hr * 1.5);
      ctx.lineTo(hr * 0.8, -hr * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'pilot':
      ctx.fillStyle = '#1f2a44';
      ctx.beginPath();
      ctx.ellipse(0, -hr * 0.95, hr * 1.0, hr * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.ellipse(hr * 0.35, -hr * 0.62, hr * 0.75, hr * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffcf33';
      ctx.fillRect(-hr * 0.25, -hr * 1.05, hr * 0.5, hr * 0.18);
      break;
    case 'straw':
      ctx.fillStyle = '#f2d58a';
      ctx.beginPath();
      ctx.ellipse(0, -hr * 0.65, hr * 1.6, hr * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, -hr * 0.85, hr * 0.75, hr * 0.5, 0, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff6b6b';
      ctx.fillRect(-hr * 0.75, -hr * 0.9, hr * 1.5, hr * 0.18);
      break;
    case 'astro':
      // Bubble helmet around the whole head.
      ctx.fillStyle = 'rgba(190,230,255,0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, hr * 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.ellipse(-hr * 0.6, -hr * 0.7, hr * 0.25, hr * 0.12, -0.7, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'none':
      break;
  }
}

/** Golden Parachute canopy over the player while it is open. */
export function drawParachute(ctx: CanvasRenderingContext2D, cam: Camera, wx: number, wy: number, time: number): void {
  const s = cam.ppm;
  const x = toSX(cam, wx);
  const y = toSY(cam, wy);
  const cx = x - 0.3 * s;
  const cy = y - 2.6 * s + Math.sin(time * 4) * 0.06 * s;
  const R = 1.7 * s;
  ctx.strokeStyle = 'rgba(29,27,46,0.7)';
  ctx.lineWidth = Math.max(1, 0.04 * s);
  ctx.beginPath();
  for (const k of [-1, -0.35, 0.35, 1]) {
    ctx.moveTo(cx + k * R * 0.95, cy);
    ctx.lineTo(x, y - 0.4 * s);
  }
  ctx.stroke();
  ctx.lineWidth = Math.max(2, 0.06 * s);
  ctx.strokeStyle = OUTLINE;
  for (let k = 0; k < 4; k++) {
    ctx.fillStyle = k % 2 ? '#ffffff' : '#ffcf33';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R, Math.PI + (k * Math.PI) / 4, Math.PI + ((k + 1) * Math.PI) / 4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, R, Math.PI, 0);
  ctx.closePath();
  ctx.stroke();
}

/** A hat knocked off the head, tumbling on its own (x, y = screen px). */
export function drawLooseHat(ctx: CanvasRenderingContext2D, hat: HatId, x: number, y: number, rot: number, s: number, time: number): void {
  if (hat === 'none') return;
  const hr = 0.24 * s;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-rot);
  ctx.translate(0, hr * 1.05);
  drawHat(ctx, hat, s, hr, time);
  ctx.restore();
}

// ---------- particles & overlays ----------
export function drawParticles(ctx: CanvasRenderingContext2D, cam: Camera, parts: Particle[]): void {
  for (const p of parts) {
    const a = Math.max(0, p.life / p.max);
    ctx.globalAlpha = Math.min(1, a * 1.5);
    ctx.fillStyle = p.color;
    const x = toSX(cam, p.x);
    const y = toSY(cam, p.y);
    if (p.shape) {
      if (x > -40 && x < cam.W + 40) drawTrailBit(ctx, { shape: p.shape, color: p.color, rot: p.rot, a }, x, y, Math.max(14, p.size * cam.ppm));
      continue;
    }
    const sz = Math.max(2, p.size * cam.ppm);
    if (p.round) {
      ctx.beginPath();
      ctx.arc(x, y, sz / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(p.rot);
    ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

export function drawTrajectory(ctx: CanvasRenderingContext2D, cam: Camera, ox: number, oy: number, vx: number, vy: number, g: number): void {
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 1; i <= 14; i++) {
    const t = i * 0.07;
    const x = ox + vx * t;
    const y = oy + vy * t - 0.5 * g * t * t;
    if (y < 0) break;
    ctx.beginPath();
    ctx.arc(toSX(cam, x), toSY(cam, y), Math.max(2, (0.13 - i * 0.006) * cam.ppm), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Checkered "BEST" flag planted at the player's record distance: the "almost!" target. */
export function drawBestFlag(ctx: CanvasRenderingContext2D, cam: Camera, bestX: number, time: number, beaten: boolean): void {
  if (bestX < 15) return;
  const x = toSX(cam, bestX);
  if (x < -120 || x > cam.W + 120) return;
  const gy = toSY(cam, 0);
  const s = Math.max(0.7, Math.min(2, cam.ppm / 30));
  const poleH = 110 * s;
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - 3 * s, gy - poleH, 6 * s, poleH);
  const fw = 64 * s;
  const fh = 40 * s;
  const top = gy - poleH;
  // Waving checkered cloth
  const cells = 6;
  for (let i = 0; i < cells; i++) {
    for (let j = 0; j < 4; j++) {
      const cx = x + 3 * s + (i * fw) / cells;
      const wave = Math.sin(time * 6 - i * 0.9) * 4 * s * (i / cells);
      ctx.fillStyle = (i + j) % 2 ? '#ffffff' : beaten ? '#16a34a' : '#ef4444';
      ctx.fillRect(cx, top + (j * fh) / 4 + wave, fw / cells + 0.5, fh / 4 + 0.5);
    }
  }
  ctx.font = `${16 * s}px 'Lilita One', 'Arial Black', sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 4 * s;
  ctx.strokeStyle = OUTLINE;
  const bestLbl = tr(beaten ? 'NEW BEST!' : 'BEST');
  ctx.strokeText(bestLbl, x + fw / 2, top - 8 * s);
  ctx.fillStyle = beaten ? '#7be07b' : '#fff46b';
  ctx.fillText(bestLbl, x + fw / 2, top - 8 * s);
  ctx.textAlign = 'left';
}

/** Screen-space wind streaks that intensify with speed (sense of velocity without moving the camera). */
export function drawSpeedLines(ctx: CanvasRenderingContext2D, cam: Camera, vx: number, vy: number, time: number): void {
  const speed = Math.hypot(vx, vy);
  if (speed < 22) return;
  const k = Math.min(1, (speed - 22) / 60);
  const dx = -vx / speed;
  const dy = vy / speed; // screen y is down
  const len = (60 + 160 * k) * Math.min(cam.W, cam.H) / 720;
  ctx.strokeStyle = `rgba(255,255,255,${0.15 + 0.35 * k})`;
  ctx.lineWidth = 2 + 2 * k;
  ctx.lineCap = 'round';
  ctx.beginPath();
  const n = Math.round(8 + 14 * k);
  for (let i = 0; i < n; i++) {
    // Each streak lives one cycle, then respawns at a new hashed spot.
    const phase = time * 3 + hash01(i * 97);
    const cycle = Math.floor(phase);
    const life = phase - cycle;
    const sx0 = hash01(i * 131 + cycle * 7919) * cam.W;
    const sy0 = hash01(i * 173 + cycle * 104729 + 7) * cam.H;
    const x = sx0 + dx * life * cam.W * 0.5;
    const y = sy0 + dy * life * cam.H * 0.5;
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx * len, y + dy * len);
  }
  ctx.stroke();
}

export function worldToScreen(cam: Camera, wx: number, wy: number): [number, number] {
  return [toSX(cam, wx), toSY(cam, wy)];
}
