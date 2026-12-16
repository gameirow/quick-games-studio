/**
 * Weather drawn over the world: rain, snow, gusts, warm air and lightning.
 * Weak-laptop rules: one path per effect, no gradients or blur, about a third of the streaks in low mode.
 */
import type { WeatherId } from './sim.ts';

const h01 = (n: number): number => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Dims or warms the scene; drawn behind the player, right after the ground. */
export function drawWeatherTint(ctx: CanvasRenderingContext2D, W: number, H: number, w: WeatherId): void {
  const c = w === 'storm' ? 'rgba(24,22,58,0.34)' : w === 'rain' ? 'rgba(40,58,92,0.2)' : w === 'snow' ? 'rgba(214,232,255,0.16)' : w === 'heat' ? 'rgba(255,150,40,0.13)' : '';
  if (!c) return;
  ctx.fillStyle = c;
  ctx.fillRect(0, 0, W, H);
}

/** @param slant how far the drops lean back (0..1.4), from the flight speed */
export function drawWeather(ctx: CanvasRenderingContext2D, W: number, H: number, w: WeatherId, time: number, slant: number, gust: number, low: boolean): void {
  if (w === 'clear') return;
  const u = Math.min(W, H) / 720;
  ctx.lineCap = 'round';
  if (w === 'rain' || w === 'storm') {
    const n = (low ? 26 : 70) * (w === 'storm' ? 1.3 : 1);
    const len = 34 * u;
    const span = W + slant * H;
    ctx.strokeStyle = 'rgba(214,234,255,0.55)';
    ctx.lineWidth = Math.max(1.2, 2 * u);
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const p = time * (1.5 + h01(i * 3) * 0.7) + h01(i * 7);
      const k = p - Math.floor(p);
      // Drops always drift backwards relative to him: they fall down and to the left.
      const x = h01(i * 13 + Math.floor(p) * 5) * span - k * slant * H;
      const y = k * (H + len) - len;
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * slant * 0.8, y + len);
    }
    ctx.stroke();
  } else if (w === 'snow') {
    const n = low ? 24 : 60;
    const span = W + slant * H;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    for (let i = 0; i < n; i++) {
      const p = time * (0.16 + h01(i * 3) * 0.16) * (1 + slant) + h01(i * 7);
      const k = p - Math.floor(p);
      const sz = (3 + h01(i * 5) * 5) * u;
      ctx.fillRect(h01(i * 13 + Math.floor(p) * 5) * span - k * slant * H + Math.sin(time * 1.5 + i) * 10 * u, k * (H + 10) - 10, sz, sz);
    }
  } else if (w === 'wind') {
    // Curly cartoon gusts sweeping the way you fly.
    ctx.strokeStyle = `rgba(255,255,255,${0.25 + gust * 0.5})`;
    ctx.lineWidth = Math.max(2, 4 * u);
    ctx.beginPath();
    for (let i = 0; i < (low ? 3 : 6); i++) {
      const p = time * (0.55 + h01(i * 3) * 0.3) + h01(i * 7);
      const k = p - Math.floor(p);
      const x = k * (W + 500 * u) - 260 * u;
      const y = (0.12 + h01(i * 17 + Math.floor(p) * 3) * 0.6) * H;
      const r = (16 + h01(i) * 14) * u;
      ctx.moveTo(x - 190 * u, y);
      ctx.quadraticCurveTo(x - 90 * u, y - 18 * u, x, y);
      ctx.arc(x, y - r, r, Math.PI / 2, -Math.PI * 0.85, true);
    }
    ctx.stroke();
  } else if (w === 'heat') {
    ctx.strokeStyle = 'rgba(255,240,200,0.32)';
    ctx.lineWidth = Math.max(2, 4 * u);
    ctx.beginPath();
    for (let i = 0; i < (low ? 4 : 9); i++) {
      const p = time * 0.28 + h01(i * 7);
      const k = p - Math.floor(p);
      const x = h01(i * 13 + Math.floor(p) * 5) * W;
      const y = H * (1.05 - k);
      ctx.moveTo(x, y);
      for (let j = 1; j <= 4; j++) ctx.quadraticCurveTo(x + (j % 2 ? 12 : -12) * u, y - (j * 22 - 11) * u, x, y - j * 22 * u);
    }
    ctx.stroke();
  }
}

/** A jagged bolt from the top of the screen to (x, y). life 1 → 0. */
export function drawBolt(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, life: number, u: number): void {
  ctx.globalAlpha = Math.min(1, life * 2);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const x0 = x + 120 * u;
  ctx.moveTo(x0, -10);
  for (let i = 1; i < 8; i++) {
    const k = i / 8;
    ctx.lineTo(x0 + (x - x0) * k + (h01(seed + i * 3) - 0.5) * 90 * u, y * k);
  }
  ctx.lineTo(x, y);
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 14 * u;
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5 * u;
  ctx.stroke();
  ctx.globalAlpha = 1;
}
