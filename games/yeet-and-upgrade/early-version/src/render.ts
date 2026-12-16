/** Procedural Canvas 2D renderer: zero image assets, everything is drawn from shapes. */
import { ROCKET_ANGLE, ZONES, zoneIndexAt, type HatId, type Zone } from './config.ts';
import { hash01 } from './rng.ts';
import { LAUNCH_ORIGIN, type Prop } from './sim.ts';
import { P, type LooseChair, type Ragdoll } from './ragdoll.ts';

export interface Camera {
  x: number;
  y: number;
  ppm: number;
  W: number;
  H: number;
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
}

export type Face = 'nervous' | 'scream' | 'ko' | 'happy';

const OUTLINE = '#1d1b2e';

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
function mix(a: string, b: string, t: number): string {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const A = rgb(a);
  const B = rgb(b);
  return `rgb(${Math.round(A[0] + (B[0] - A[0]) * t)},${Math.round(A[1] + (B[1] - A[1]) * t)},${Math.round(A[2] + (B[2] - A[2]) * t)})`;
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
export function drawBackground(ctx: CanvasRenderingContext2D, cam: Camera, time: number): void {
  const { W, H } = cam;
  const zb = zoneBlend(cam.x);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, mix(zb.a.skyTop, zb.b.skyTop, zb.t));
  g.addColorStop(1, mix(zb.a.skyBottom, zb.b.skyBottom, zb.t));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const u = Math.min(W, H) / 720;
  const night = (zb.a.style === 'city' ? 1 - zb.t : 0) + (zb.b.style === 'city' ? zb.t : 0);
  if (night > 0.01) {
    ctx.globalAlpha = night;
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 70; i++) {
      const x = ((hash01(i * 13) * W * 1.3 - cam.x * 0.5) % W + W) % W;
      const y = hash01(i * 7 + 3) * H * 0.6;
      const s = (1 + hash01(i) * 2) * u * (0.6 + 0.4 * Math.sin(time * 3 + i));
      ctx.fillRect(x, y, s, s);
    }
    ctx.globalAlpha = 1;
  }

  // Clouds (slow parallax, independent of zoom).
  ctx.fillStyle = night > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.85)';
  const cloudOff = cam.x * 4;
  const seg = 330 * u;
  const i0 = Math.floor(cloudOff / seg) - 1;
  for (let i = i0; i < i0 + W / seg + 3; i++) {
    if (hash01(i * 3 + 1) < 0.35) continue;
    const x = i * seg - cloudOff + hash01(i) * 120 * u;
    const y = (40 + hash01(i * 5) * 200) * u;
    const s = (0.7 + hash01(i * 9) * 0.8) * u;
    ctx.beginPath();
    ctx.ellipse(x, y, 60 * s, 22 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 40 * s, y - 14 * s, 42 * s, 26 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 38 * s, y - 6 * s, 34 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const groundY = toSY(cam, 0);
  drawLayer(ctx, cam, zb.a, 1 - zb.t, groundY, u, time);
  if (zb.t > 0) drawLayer(ctx, cam, zb.b, zb.t, groundY, u, time);
}

function drawLayer(ctx: CanvasRenderingContext2D, cam: Camera, z: Zone, alpha: number, groundY: number, u: number, time: number): void {
  if (alpha <= 0.01) return;
  ctx.globalAlpha = alpha;
  const W = cam.W;
  const layer = (factor: number, segW: number, fn: (i: number, x: number) => void) => {
    const off = cam.x * 22 * factor * u;
    const s = segW * u;
    const i0 = Math.floor(off / s) - 1;
    for (let i = i0; i < i0 + W / s + 3; i++) fn(i, i * s - off);
  };

  switch (z.style) {
    case 'office':
      layer(0.18, 120, (i, x) => {
        const h = (110 + hash01(i * 17) * 200) * u;
        const w = (70 + hash01(i * 23) * 40) * u;
        ctx.fillStyle = z.far;
        ctx.fillRect(x, groundY - h, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        for (let wy = groundY - h + 12 * u; wy < groundY - 16 * u; wy += 22 * u)
          for (let wx = x + 9 * u; wx < x + w - 14 * u; wx += 18 * u) ctx.fillRect(wx, wy, 9 * u, 11 * u);
      });
      layer(0.4, 260, (i, x) => {
        if (hash01(i * 41) < 0.5) return;
        ctx.fillStyle = z.near;
        const h = (60 + hash01(i * 7) * 50) * u;
        ctx.fillRect(x, groundY - h, 110 * u, h);
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${14 * u}px sans-serif`;
        ctx.fillText('MON', x + 34 * u, groundY - h + 22 * u);
      });
      break;
    case 'suburb':
      layer(0.18, 90, (i, x) => {
        ctx.fillStyle = z.far;
        const r = (30 + hash01(i * 3) * 30) * u;
        ctx.beginPath();
        ctx.arc(x, groundY - r * 0.6, r, 0, Math.PI * 2);
        ctx.fill();
      });
      layer(0.4, 170, (i, x) => {
        const w = 90 * u;
        const h = 60 * u;
        const hue = ['#f28b6b', '#f7c66b', '#8fb8f0', '#c79be8'][Math.floor(hash01(i * 5) * 4)];
        ctx.fillStyle = hue;
        ctx.fillRect(x, groundY - h, w, h);
        ctx.fillStyle = '#b5493a';
        ctx.beginPath();
        ctx.moveTo(x - 8 * u, groundY - h);
        ctx.lineTo(x + w / 2, groundY - h - 40 * u);
        ctx.lineTo(x + w + 8 * u, groundY - h);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + 14 * u, groundY - h + 14 * u, 18 * u, 18 * u);
        ctx.fillStyle = '#7a4b2a';
        ctx.fillRect(x + 54 * u, groundY - 32 * u, 18 * u, 32 * u);
      });
      break;
    case 'humps':
      layer(0.15, 260, (i, x) => {
        ctx.fillStyle = z.far;
        const h = (70 + hash01(i * 11) * 70) * u;
        ctx.beginPath();
        ctx.ellipse(x, groundY, 90 * u, h, 0, Math.PI, 0);
        ctx.ellipse(x + 120 * u, groundY, 80 * u, h * 0.85, 0, Math.PI, 0);
        ctx.fill();
      });
      layer(0.4, 210, (i, x) => {
        if (hash01(i * 19) < 0.45) return;
        // Cactus
        ctx.fillStyle = z.near === '#c98d4b' ? '#4f9a52' : z.near;
        ctx.fillRect(x, groundY - 70 * u, 16 * u, 70 * u);
        ctx.fillRect(x - 16 * u, groundY - 46 * u, 16 * u, 10 * u);
        ctx.fillRect(x - 16 * u, groundY - 62 * u, 8 * u, 24 * u);
        ctx.fillRect(x + 16 * u, groundY - 36 * u, 14 * u, 9 * u);
        ctx.fillRect(x + 24 * u, groundY - 52 * u, 8 * u, 24 * u);
      });
      break;
    case 'beach': {
      ctx.fillStyle = z.far;
      ctx.fillRect(0, groundY - 46 * u, W, 46 * u);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      for (let k = 0; k < 6; k++) {
        const wx = ((k * 220 * u - cam.x * 6 * u + Math.sin(time + k) * 10 * u) % (W + 200) + W + 200) % (W + 200) - 100;
        ctx.fillRect(wx, groundY - 30 * u + k * 3 * u, 60 * u, 3 * u);
      }
      layer(0.4, 230, (i, x) => {
        if (hash01(i * 29) < 0.4) return;
        ctx.strokeStyle = '#8a5a2b';
        ctx.lineWidth = 9 * u;
        ctx.beginPath();
        ctx.moveTo(x, groundY);
        ctx.quadraticCurveTo(x + 18 * u, groundY - 60 * u, x + 8 * u, groundY - 110 * u);
        ctx.stroke();
        ctx.fillStyle = z.near;
        for (let k = 0; k < 5; k++) {
          ctx.beginPath();
          ctx.ellipse(x + 8 * u, groundY - 110 * u, 46 * u, 11 * u, (k / 5) * Math.PI * 2, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      break;
    }
    case 'city':
      layer(0.15, 70, (i, x) => {
        const h = (160 + hash01(i * 13) * 240) * u;
        const w = 62 * u;
        ctx.fillStyle = z.far;
        ctx.fillRect(x, groundY - h, w, h);
        for (let wy = groundY - h + 10 * u; wy < groundY - 10 * u; wy += 18 * u)
          for (let wx = x + 7 * u; wx < x + w - 10 * u; wx += 14 * u) {
            if (hash01(Math.floor(wx * 7 + wy * 13)) < 0.55) continue;
            ctx.fillStyle = '#ffd86b';
            ctx.fillRect(wx, wy, 6 * u, 8 * u);
          }
      });
      layer(0.4, 150, (i, x) => {
        ctx.fillStyle = z.near;
        const h = (60 + hash01(i * 37) * 80) * u;
        ctx.fillRect(x, groundY - h, 120 * u, h);
        if (hash01(i * 3) > 0.6) {
          ctx.fillStyle = ['#ff5fa8', '#59f3ff', '#ffe066'][i & 1 ? 1 : hash01(i) > 0.5 ? 2 : 0];
          ctx.fillRect(x + 16 * u, groundY - h - 16 * u, 70 * u, 10 * u);
        }
      });
      break;
    case 'party':
      layer(0.15, 200, (_i, x) => {
        const cols = ['#ff5fa8', '#ffb35f', '#fff06b', '#7be07b', '#5fc8ff', '#b07bff'];
        for (let k = 0; k < 6; k++) {
          ctx.strokeStyle = cols[k];
          ctx.lineWidth = 9 * u;
          ctx.beginPath();
          ctx.arc(x + 100 * u, groundY, (150 - k * 9) * u, Math.PI, 0);
          ctx.stroke();
        }
      });
      layer(0.4, 140, (i, x) => {
        ctx.fillStyle = ['#ff5fa8', '#5fc8ff', '#fff06b'][Math.floor(hash01(i) * 3)];
        const by = groundY - (110 + Math.sin(time * 2 + i) * 10) * u;
        ctx.beginPath();
        ctx.ellipse(x, by, 16 * u, 20 * u, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 1.5 * u;
        ctx.beginPath();
        ctx.moveTo(x, by + 20 * u);
        ctx.lineTo(x, groundY);
        ctx.stroke();
      });
      break;
  }
  ctx.globalAlpha = 1;
}

// ---------- ground, markers, signs ----------
export function drawGround(ctx: CanvasRenderingContext2D, cam: Camera): void {
  const zb = zoneBlend(cam.x);
  const gy = toSY(cam, 0);
  ctx.fillStyle = mix(zb.a.ground, zb.b.ground, zb.t);
  ctx.fillRect(0, gy, cam.W, cam.H - gy + 2);
  ctx.fillStyle = mix(zb.a.groundEdge, zb.b.groundEdge, zb.t);
  ctx.fillRect(0, gy, cam.W, Math.max(3, 0.15 * cam.ppm));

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
    const s = Math.max(0.6, Math.min(2.2, cam.ppm / 30));
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(x - 4 * s, gy - 90 * s, 8 * s, 90 * s);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3 * s;
    const w = (z.name.length * 13 + 50) * s;
    roundRect(ctx, x - w / 2, gy - 130 * s, w, 44 * s, 8 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = OUTLINE;
    ctx.font = `bold ${22 * s}px sans-serif`;
    ctx.fillText(`${z.name} →`, x, gy - 100 * s);
  }
  ctx.textAlign = 'left';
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
export function drawSlingshot(ctx: CanvasRenderingContext2D, cam: Camera, pouchX: number, pouchY: number, loaded: boolean): void {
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
  // Back band, back prong, trunk, front prong, front band.
  ctx.strokeStyle = '#d9342b';
  ctx.lineWidth = 0.14 * s;
  ctx.beginPath();
  ctx.moveTo(tipBack.x, tipBack.y);
  ctx.lineTo(loaded ? px : tipFront.x, loaded ? py : tipFront.y);
  ctx.stroke();
  pole(fork.x, fork.y, tipBack.x, tipBack.y);
  pole(fork.x, gy, fork.x, fork.y);
  pole(fork.x, fork.y, tipFront.x, tipFront.y);
  if (loaded) {
    ctx.strokeStyle = '#d9342b';
    ctx.lineWidth = 0.14 * s;
    ctx.beginPath();
    ctx.moveTo(tipFront.x, tipFront.y);
    ctx.lineTo(px, py);
    ctx.stroke();
  }
}

// ---------- props ----------
export function drawProps(ctx: CanvasRenderingContext2D, cam: Camera, props: Prop[], time: number): void {
  const s = cam.ppm;
  const left = cam.x - cam.W / 2 / s - 6;
  const right = cam.x + cam.W / 2 / s + 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const p of props) {
    if (p.x + p.w < left || p.x > right) continue;
    const x = toSX(cam, p.x);
    const y = toSY(cam, p.y);
    switch (p.kind) {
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
        const sag = p.used ? Math.max(0, Math.sin(time * 20)) * 0.1 * s : 0;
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
        const top = toSY(cam, p.h);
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
export interface PlayerView {
  coreX: number;
  coreY: number;
  rag: Ragdoll;
  chair: LooseChair;
  face: Face;
  hat: HatId;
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

export function drawChair(ctx: CanvasRenderingContext2D, cx: number, cy: number, rot: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-rot);
  ctx.lineCap = 'round';
  const L = (pts: [number, number][], w: number, c: string) =>
    limb(ctx, pts.map(([a, b]) => [a * s, -b * s] as [number, number]), w * s, c);
  L([[0.03, -0.12], [0.03, -0.45]], 0.09, '#6b7280');
  L([[-0.3, -0.48], [0.36, -0.48]], 0.08, '#6b7280');
  L([[-0.28, 0.0], [0.34, -0.02]], 0.16, '#3b82f6');
  L([[-0.3, 0.02], [-0.24, 0.66]], 0.17, '#3b82f6');
  ctx.fillStyle = OUTLINE;
  for (const wx of [-0.3, 0.03, 0.36]) {
    ctx.beginPath();
    ctx.arc(wx * s, 0.55 * s, 0.07 * s, 0, Math.PI * 2);
    ctx.fill();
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

  if (v.chair.attached) drawChair(ctx, pel[0], pel[1] + 0.12 * s, lean, s);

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

  const W = (m: number) => m * s;
  limb(ctx, [pel, pt(P.rKnee), pt(P.rFoot)], W(0.17), '#2d3a5a');
  limb(ctx, [chest, pt(P.rElbow), pt(P.rHand)], W(0.14), '#e9eef5');
  limb(ctx, [pel, chest], W(0.36), '#ffffff');
  // Tie
  const tx = (t: number): [number, number] => [chest[0] + (pel[0] - chest[0]) * t, chest[1] + (pel[1] - chest[1]) * t];
  limb(ctx, [tx(0.05), tx(0.6)], W(0.09), '#e11d48');
  limb(ctx, [pel, pt(P.lKnee), pt(P.lFoot)], W(0.17), '#34446a');
  // Shoes
  for (const f of [P.lFoot, P.rFoot]) {
    const p = pt(f);
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(p[0] + 0.06 * s, p[1], 0.13 * s, 0.08 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head
  const hr = 0.24 * s;
  const headAng = Math.atan2(r.py[P.head] - r.py[P.chest], r.px[P.head] - r.px[P.chest]) - Math.PI / 2;
  ctx.save();
  ctx.translate(head[0], head[1]);
  ctx.rotate(-headAng);
  ctx.fillStyle = '#ffcf9e';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(2.5, 0.06 * s);
  ctx.beginPath();
  ctx.arc(0, 0, hr, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Hair
  ctx.fillStyle = '#5a3a1e';
  ctx.beginPath();
  ctx.arc(-0.03 * s, -0.04 * s, hr, Math.PI * 1.05, Math.PI * 1.85);
  ctx.closePath();
  ctx.fill();
  drawFace(ctx, v.face, s, v.time);
  drawHat(ctx, v.hat, s, hr, v.time);
  ctx.restore();

  limb(ctx, [chest, pt(P.lElbow), pt(P.lHand)], W(0.14), '#ffffff');
  for (const hnd of [P.lHand]) {
    const p = pt(hnd);
    ctx.fillStyle = '#ffcf9e';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = Math.max(1.5, 0.04 * s);
    ctx.beginPath();
    ctx.arc(p[0], p[1], 0.08 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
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
    case 'none':
      break;
  }
}

// ---------- particles & overlays ----------
export function drawParticles(ctx: CanvasRenderingContext2D, cam: Camera, parts: Particle[]): void {
  for (const p of parts) {
    const a = Math.max(0, p.life / p.max);
    ctx.globalAlpha = Math.min(1, a * 1.5);
    ctx.fillStyle = p.color;
    const x = toSX(cam, p.x);
    const y = toSY(cam, p.y);
    const sz = Math.max(2, p.size * cam.ppm);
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

export function worldToScreen(cam: Camera, wx: number, wy: number): [number, number] {
  return [toSX(cam, wx), toSY(cam, wy)];
}
