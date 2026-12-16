/**
 * Art for the mid-flight surprises (see Run.surprise in sim.ts): the goose flock, the UFO,
 * the jackpot cloud and the coffee drone. Plain Canvas paths, one visitor at a time, so the
 * cost stays tiny on weak laptops.
 */
import { SURPRISE_LEN, type Run } from './sim.ts';
import type { Camera } from './render.ts';

const OUTLINE = '#1d1b2e';
/** Seconds the visitor stays on screen after it is done (flying away). */
const EXIT = 2.4;

const toSX = (c: Camera, wx: number) => (wx - c.x) * c.ppm + c.W / 2;
const toSY = (c: Camera, wy: number) => c.H / 2 - (wy - c.y) * c.ppm;

function lw(ctx: CanvasRenderingContext2D, s: number, k = 0.06): void {
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1.5, k * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, rot = 0): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

/** One goose facing right. flap: -1..1. */
function goose(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, flap: number): void {
  lw(ctx, s, 0.05);
  // Far wing, tail, body, neck, head, near wing.
  ellipse(ctx, x - 0.05 * s, y - 0.2 * s - flap * 0.25 * s, 0.42 * s, 0.13 * s, '#6f604f', -0.5 - flap * 0.6);
  ellipse(ctx, x - 0.42 * s, y + 0.02 * s, 0.16 * s, 0.09 * s, '#f1ede4', 0.2);
  ellipse(ctx, x, y, 0.46 * s, 0.2 * s, '#8d7b68');
  ctx.fillStyle = '#f1ede4';
  ctx.beginPath();
  ctx.ellipse(x - 0.05 * s, y + 0.08 * s, 0.3 * s, 0.09 * s, 0, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = '#1f1f1f';
  ctx.lineWidth = Math.max(2, 0.1 * s);
  ctx.beginPath();
  ctx.moveTo(x + 0.35 * s, y - 0.05 * s);
  ctx.quadraticCurveTo(x + 0.6 * s, y - 0.12 * s, x + 0.72 * s, y - 0.2 * s);
  ctx.stroke();
  lw(ctx, s, 0.04);
  ellipse(ctx, x + 0.78 * s, y - 0.22 * s, 0.11 * s, 0.09 * s, '#1f1f1f');
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(x + 0.76 * s, y - 0.19 * s, 0.05 * s, 0.035 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(x + 0.86 * s, y - 0.25 * s);
  ctx.lineTo(x + 1.0 * s, y - 0.21 * s);
  ctx.lineTo(x + 0.86 * s, y - 0.18 * s);
  ctx.closePath();
  ctx.fill();
  lw(ctx, s, 0.05);
  ellipse(ctx, x - 0.02 * s, y - 0.16 * s + flap * 0.3 * s, 0.4 * s, 0.12 * s, '#7c6b59', -0.35 + flap * 0.7);
}

function drawGeese(ctx: CanvasRenderingContext2D, cam: Camera, run: Run, time: number, carrying: boolean): void {
  const s = cam.ppm;
  const ax = run.actorX;
  const ay = run.actorY;
  // A V pointing forward; the two in the middle hold the intern by the collar.
  const flock: [number, number][] = [
    [3.8, 1.6],
    [1.9, 0.8],
    [0, 0],
    [-1.6, 0.2],
    [-3.5, 1.2],
  ];
  if (carrying) {
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = Math.max(1.5, 0.06 * s);
    ctx.beginPath();
    for (const i of [2, 3]) {
      const [fx, fy] = flock[i];
      ctx.moveTo(toSX(cam, ax + fx), toSY(cam, ay + fy - 0.25));
      ctx.lineTo(toSX(cam, run.x + fx * 0.15), toSY(cam, run.y + 0.5));
    }
    ctx.stroke();
  }
  flock.forEach(([fx, fy], i) => goose(ctx, toSX(cam, ax + fx), toSY(cam, ay + fy), s * 1.5, Math.sin(time * 11 + i * 1.3)));
}

function drawUfo(ctx: CanvasRenderingContext2D, cam: Camera, run: Run, time: number, beam: boolean, low: boolean): void {
  const s = cam.ppm;
  const x = toSX(cam, run.actorX);
  const y = toSY(cam, run.actorY);
  if (beam) {
    const py = toSY(cam, run.y - 1.2);
    const px = toSX(cam, run.x);
    ctx.fillStyle = 'rgba(167, 243, 208, 0.32)';
    ctx.beginPath();
    ctx.moveTo(x - 0.8 * s, y + 0.3 * s);
    ctx.lineTo(x + 0.8 * s, y + 0.3 * s);
    ctx.lineTo(px + 1.6 * s, py);
    ctx.lineTo(px - 1.6 * s, py);
    ctx.closePath();
    ctx.fill();
    if (!low) {
      ctx.strokeStyle = 'rgba(236, 253, 245, 0.55)';
      ctx.lineWidth = Math.max(1, 0.05 * s);
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const f = (time * 1.6 + i / 4) % 1;
        const yy = py + (y + 0.3 * s - py) * f;
        const half = (1.6 - 0.8 * f) * s;
        const cx = px + (x - px) * f;
        ctx.moveTo(cx - half, yy);
        ctx.lineTo(cx + half, yy);
      }
      ctx.stroke();
    }
  }
  lw(ctx, s, 0.06);
  // Glass dome with a tiny pilot, then the saucer and its blinking lights.
  ctx.fillStyle = 'rgba(165, 243, 252, 0.75)';
  ctx.beginPath();
  ctx.ellipse(x, y - 0.25 * s, 1.0 * s, 0.85 * s, 0, Math.PI, 0);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#86efac';
  ctx.beginPath();
  ctx.arc(x, y - 0.55 * s, 0.3 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.ellipse(x - 0.11 * s, y - 0.6 * s, 0.06 * s, 0.1 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 0.11 * s, y - 0.6 * s, 0.06 * s, 0.1 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ellipse(ctx, x, y, 2.2 * s, 0.5 * s, '#cbd5e1');
  ellipse(ctx, x, y + 0.18 * s, 1.3 * s, 0.22 * s, '#94a3b8');
  const colors = ['#f43f5e', '#facc15', '#22d3ee', '#a3e635'];
  for (let i = 0; i < 6; i++) {
    const a = -0.85 + (i / 5) * 1.7;
    const on = Math.floor(time * 8 + i) % 2 === 0;
    ctx.fillStyle = on ? colors[i % colors.length] : '#64748b';
    ctx.beginPath();
    ctx.arc(x + Math.sin(a) * 1.75 * s, y + Math.cos(a) * 0.12 * s, 0.13 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawJackpotCloud(ctx: CanvasRenderingContext2D, cam: Camera, run: Run, time: number, raining: boolean): void {
  const s = cam.ppm;
  const x = toSX(cam, run.actorX);
  const y = toSY(cam, run.actorY);
  if (raining) {
    // Coins tumbling out of the cloud.
    lw(ctx, s, 0.03);
    for (let i = 0; i < 9; i++) {
      const f = (time * 1.4 + i * 0.37) % 1;
      const cx = x + (-2 + (i * 0.53) % 4) * s;
      const cy = y + (0.6 + f * 5) * s;
      ctx.globalAlpha = 1 - f;
      ellipse(ctx, cx, cy, 0.18 * s * Math.abs(Math.cos(time * 6 + i)) + 0.03 * s, 0.18 * s, '#ffcf33');
    }
    ctx.globalAlpha = 1;
  }
  lw(ctx, s, 0.06);
  ctx.fillStyle = '#ffe066';
  ctx.beginPath();
  const puffs: [number, number, number][] = [
    [-1.6, 0.2, 0.9],
    [-0.6, -0.35, 1.2],
    [0.7, -0.3, 1.1],
    [1.7, 0.2, 0.85],
    [0, 0.35, 1.0],
  ];
  for (const [px, py, r] of puffs) {
    ctx.moveTo(x + px * s + r * s, y + py * s);
    ctx.arc(x + px * s, y + py * s, r * s, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();
  // Paint over the inner outlines so it reads as one fluffy cloud, then a happy face.
  ctx.fillStyle = '#ffe066';
  for (const [px, py, r] of puffs) {
    ctx.beginPath();
    ctx.arc(x + px * s, y + py * s, r * s - Math.max(1.5, 0.06 * s), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.arc(x - 0.4 * s, y - 0.1 * s, 0.11 * s, 0, Math.PI * 2);
  ctx.arc(x + 0.4 * s, y - 0.1 * s, 0.11 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, 0.06 * s);
  ctx.beginPath();
  ctx.arc(x, y + 0.05 * s, 0.3 * s, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.fillStyle = '#fb7185';
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  ctx.arc(x - 0.75 * s, y + 0.12 * s, 0.14 * s, 0, Math.PI * 2);
  ctx.arc(x + 0.75 * s, y + 0.12 * s, 0.14 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawDrone(ctx: CanvasRenderingContext2D, cam: Camera, run: Run, time: number, hasCup: boolean): void {
  const s = cam.ppm;
  const x = toSX(cam, run.actorX);
  const y = toSY(cam, run.actorY);
  if (hasCup) {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = Math.max(1, 0.03 * s);
    ctx.beginPath();
    ctx.moveTo(x, y + 0.2 * s);
    ctx.lineTo(x, y + 0.9 * s);
    ctx.stroke();
    lw(ctx, s, 0.05);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x - 0.28 * s, y + 0.95 * s);
    ctx.lineTo(x + 0.28 * s, y + 0.95 * s);
    ctx.lineTo(x + 0.2 * s, y + 1.6 * s);
    ctx.lineTo(x - 0.2 * s, y + 1.6 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b45309';
    ctx.fillRect(x - 0.25 * s, y + 1.12 * s, 0.5 * s, 0.22 * s);
    ctx.fillStyle = '#7a4b2a';
    ctx.beginPath();
    ctx.rect(x - 0.32 * s, y + 0.85 * s, 0.64 * s, 0.12 * s);
    ctx.fill();
    ctx.stroke();
  }
  lw(ctx, s, 0.05);
  ctx.beginPath();
  ctx.moveTo(x - 0.9 * s, y - 0.1 * s);
  ctx.lineTo(x + 0.9 * s, y - 0.1 * s);
  ctx.stroke();
  ctx.fillStyle = '#374151';
  ctx.beginPath();
  ctx.rect(x - 0.45 * s, y - 0.18 * s, 0.9 * s, 0.38 * s);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = Math.floor(time * 5) % 2 ? '#22c55e' : '#bbf7d0';
  ctx.beginPath();
  ctx.arc(x + 0.25 * s, y, 0.07 * s, 0, Math.PI * 2);
  ctx.fill();
  // Spinning rotors: flat blurred discs.
  for (const side of [-1, 1]) {
    const rx = x + side * 0.9 * s;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.7)';
    ctx.beginPath();
    ctx.ellipse(rx, y - 0.22 * s, (0.45 + 0.1 * Math.sin(time * 40 + side)) * s, 0.07 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.beginPath();
    ctx.moveTo(rx, y - 0.1 * s);
    ctx.lineTo(rx, y - 0.22 * s);
    ctx.stroke();
  }
}

/** Draws this run's surprise visitor, if one is around. Call after the player (it holds or beams him). */
export function drawSurprise(ctx: CanvasRenderingContext2D, cam: Camera, run: Run, time: number, low: boolean): void {
  if (run.surpriseState === 0 || !run.surprise) return;
  const len = SURPRISE_LEN[run.surprise];
  const out = run.surpriseT - len;
  if (out > EXIT) return;
  const active = run.surpriseState === 1;
  ctx.save();
  if (out > EXIT - 0.6) ctx.globalAlpha = Math.max(0, (EXIT - out) / 0.6);
  switch (run.surprise) {
    case 'geese':
      drawGeese(ctx, cam, run, time, active && run.surpriseT >= 0.45);
      break;
    case 'ufo':
      drawUfo(ctx, cam, run, time, active && run.surpriseT >= 0.45, low);
      break;
    case 'jackpot':
      drawJackpotCloud(ctx, cam, run, time, active);
      break;
    case 'drone':
      drawDrone(ctx, cam, run, time, active);
      break;
  }
  ctx.restore();
}
