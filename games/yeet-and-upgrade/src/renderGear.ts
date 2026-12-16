/** Launcher art (everything but the default slingshot, which lives in render.ts). Plain paths only: cheap on weak laptops. */
import type { LauncherId } from './config.ts';
import { LAUNCH_ORIGIN } from './sim.ts';
import { drawSlingshot, worldToScreen, type Camera } from './render.ts';

const OUTLINE = '#1d1b2e';

/**
 * @param aim launch angle (rad); the player sits at (pouchX, pouchY) while loaded
 * @param wobble post-launch twang (0 when still)
 */
export function drawLauncher(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  id: LauncherId,
  aim: number,
  pouchX: number,
  pouchY: number,
  loaded: boolean,
  wobble: number,
  time: number,
): void {
  if (id === 'sling') {
    drawSlingshot(ctx, cam, pouchX, pouchY, loaded, wobble);
    return;
  }
  const s = cam.ppm;
  const P = (x: number, y: number) => worldToScreen(cam, x, y);
  const O = LAUNCH_ORIGIN;
  const dx = Math.cos(aim);
  const dy = Math.sin(aim);
  // Perpendicular (left of the aim direction).
  const nx = -dy;
  const ny = dx;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const bar = (ax: number, ay: number, bx: number, by: number, w: number, c: string) => {
    const [x1, y1] = P(ax, ay);
    const [x2, y2] = P(bx, by);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = (w + 0.1) * s;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = c;
    ctx.lineWidth = w * s;
    ctx.stroke();
  };
  const poly = (pts: [number, number][], fill: string) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const [sx, sy] = P(x, y);
      if (i) ctx.lineTo(sx, sy);
      else ctx.moveTo(sx, sy);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = Math.max(2, 0.06 * s);
    ctx.stroke();
  };
  const disc = (x: number, y: number, r: number, fill: string) => {
    const [sx, sy] = P(x, y);
    ctx.beginPath();
    ctx.arc(sx, sy, r * s, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = Math.max(2, 0.06 * s);
    ctx.stroke();
  };
  // Recoil: the whole thing shudders right after the shot.
  const rk = wobble * 0.15;

  switch (id) {
    case 'cannon': {
      // Water-cooler jug on a wheeled carriage, aimed along the launch line.
      const bx = O.x - dx * (0.4 - rk);
      const by = O.y - dy * (0.4 - rk);
      bar(-0.9, 0.5, bx, by - 0.2, 0.22, '#6b7280');
      bar(0.3, 0.5, bx, by - 0.2, 0.22, '#6b7280');
      const back = 1.9;
      const front = 0.9;
      const hw = 0.55;
      poly(
        [
          [bx - dx * back + nx * hw, by - dy * back + ny * hw],
          [bx + dx * front + nx * hw * 0.8, by + dy * front + ny * hw * 0.8],
          [bx + dx * front - nx * hw * 0.8, by + dy * front - ny * hw * 0.8],
          [bx - dx * back - nx * hw, by - dy * back - ny * hw],
        ],
        'rgba(127, 200, 255, 0.85)',
      );
      // Label band and the white tap housing at the back.
      bar(bx - dx * 0.5 + nx * hw, by - dy * 0.5 + ny * hw, bx - dx * 0.5 - nx * hw, by - dy * 0.5 - ny * hw, 0.2, '#ffffff');
      disc(bx - dx * back, by - dy * back, 0.35, '#e5e7eb');
      disc(-0.9, 0.38, 0.36, '#374151');
      disc(0.3, 0.38, 0.36, '#374151');
      if (!loaded && wobble > 0.05) {
        // Splash from the muzzle.
        ctx.fillStyle = '#bfe6ff';
        for (let k = 0; k < 6; k++) {
          const [sx, sy] = P(bx + dx * (front + 0.3 + k * 0.25) + Math.sin(k * 7) * 0.3, by + dy * (front + 0.3 + k * 0.25) + Math.cos(k * 5) * 0.3);
          ctx.beginPath();
          ctx.arc(sx, sy, 0.1 * s * wobble, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'trebuchet': {
      const pv = { x: -0.9, y: 3.2 };
      bar(-2.2, 0, pv.x, pv.y, 0.2, '#a0662f');
      bar(0.4, 0, pv.x, pv.y, 0.2, '#a0662f');
      bar(-2.6, 0.1, 0.8, 0.1, 0.2, '#7c4a1e');
      // Arm: loaded it points back down to the seat, fired it swings forward over the top.
      let tx = pouchX;
      let ty = pouchY;
      if (!loaded) {
        const a = 1.15 + wobble * 0.3;
        tx = pv.x + Math.cos(a) * 2.4;
        ty = pv.y + Math.sin(a) * 2.4;
      }
      const cwx = pv.x + (pv.x - tx) * 0.45;
      const cwy = pv.y + (pv.y - ty) * 0.45;
      bar(cwx, cwy, tx, ty, 0.16, '#c58a4a');
      // Counterweight: a filing cabinet.
      poly(
        [
          [cwx - 0.45, cwy + 0.1],
          [cwx + 0.45, cwy + 0.1],
          [cwx + 0.45, cwy - 0.95],
          [cwx - 0.45, cwy - 0.95],
        ],
        '#9ca3af',
      );
      bar(cwx - 0.25, cwy - 0.3, cwx + 0.25, cwy - 0.3, 0.06, '#4b5563');
      bar(cwx - 0.25, cwy - 0.65, cwx + 0.25, cwy - 0.65, 0.06, '#4b5563');
      disc(pv.x, pv.y, 0.16, '#ffcf33');
      break;
    }
    case 'ramp': {
      // Office stairs leading up to a plank ramp along the aim line.
      const steps = 6;
      const top = O.y - 0.4;
      const pts: [number, number][] = [[-5.2, 0]];
      for (let k = 0; k < steps; k++) {
        const x = -5.2 + (k * 3.6) / steps;
        pts.push([x, ((k + 1) * top) / steps], [x + 3.6 / steps, ((k + 1) * top) / steps]);
      }
      pts.push([-1.6, 0]);
      poly(pts, '#d4b483');
      const a = { x: O.x - dx * 2.3, y: O.y - dy * 2.3 - 0.35 };
      const b = { x: O.x + dx * 0.9, y: O.y + dy * 0.9 - 0.35 };
      bar(a.x, a.y, b.x, b.y, 0.18, '#e07b39');
      bar(b.x - 0.1, 0, b.x - 0.1, b.y - 0.1, 0.14, '#7c4a1e');
      bar(O.x - dx * 0.8, 0, O.x - dx * 0.8, O.y - dy * 0.8 - 0.4, 0.14, '#7c4a1e');
      break;
    }
    case 'confetti': {
      // Fat striped party cannon, wide mouth forward.
      const bx = O.x - dx * (0.2 - rk);
      const by = O.y - dy * (0.2 - rk);
      bar(-0.6, 0, bx - dx * 0.6, by - dy * 0.6 - 0.2, 0.26, '#7c3aed');
      const back = 2;
      const front = 1;
      poly(
        [
          [bx - dx * back + nx * 0.35, by - dy * back + ny * 0.35],
          [bx + dx * front + nx * 0.75, by + dy * front + ny * 0.75],
          [bx + dx * front - nx * 0.75, by + dy * front - ny * 0.75],
          [bx - dx * back - nx * 0.35, by - dy * back - ny * 0.35],
        ],
        '#f472b6',
      );
      for (let k = 0; k < 3; k++) {
        const t = -1.4 + k * 0.85;
        const w = 0.35 + ((t + back) / (back + front)) * 0.4;
        bar(bx + dx * t + nx * w, by + dy * t + ny * w, bx + dx * t - nx * w, by + dy * t - ny * w, 0.14, k % 2 ? '#fde047' : '#60a5fa');
      }
      // Confetti drifting out of the mouth.
      const cols = ['#f43f5e', '#facc15', '#34d399', '#60a5fa', '#c084fc'];
      const n = loaded ? 5 : 14;
      for (let k = 0; k < n; k++) {
        const t = (time * (loaded ? 0.35 : 1.2) + k * 0.37) % 1;
        const [sx, sy] = P(bx + dx * (front + t * 2.2) + nx * Math.sin(k * 9.1) * 0.7, by + dy * (front + t * 2.2) + ny * Math.sin(k * 9.1) * 0.7 - t * t);
        ctx.fillStyle = cols[k % cols.length];
        ctx.fillRect(sx - 0.05 * s, sy - 0.05 * s, 0.1 * s, 0.07 * s);
      }
      break;
    }
    case 'catapult': {
      // Wooden base on wheels with a big spoon arm. Loaded: arm cranked back to the rider.
      const pv = { x: -0.7, y: 0.75 };
      poly(
        [
          [-2.3, 0.35],
          [0.7, 0.35],
          [0.5, 0.95],
          [-2.1, 0.95],
        ],
        '#a0662f',
      );
      bar(0.2, 0.95, 0.2, 2.2, 0.16, '#7c4a1e');
      bar(-0.1, 2.2, 0.5, 2.2, 0.22, '#c58a4a');
      let tx = pouchX;
      let ty = pouchY - 0.35;
      if (!loaded) {
        const a = 1.25 - wobble * 0.25;
        tx = pv.x + Math.cos(a) * 2.6;
        ty = pv.y + Math.sin(a) * 2.6;
      }
      // Winch at the back with a rope holding the arm down while loaded.
      disc(-1.9, 1.35, 0.38, '#c58a4a');
      bar(-1.9, 0.95, -1.9, 1.35, 0.12, '#7c4a1e');
      bar(-2.15, 1.35, -1.65, 1.35, 0.07, '#7c4a1e');
      bar(-1.9, 1.1, -1.9, 1.6, 0.07, '#7c4a1e');
      if (loaded) {
        const [r1x, r1y] = P(-1.9, 1.35);
        const [r2x, r2y] = P(pv.x + (tx - pv.x) * 0.55, pv.y + (ty - pv.y) * 0.55);
        ctx.strokeStyle = '#e5d3a1';
        ctx.lineWidth = Math.max(1.5, 0.05 * s);
        ctx.beginPath();
        ctx.moveTo(r1x, r1y);
        ctx.lineTo(r2x, r2y);
        ctx.stroke();
      }
      bar(pv.x, pv.y, tx, ty, 0.24, '#c58a4a');
      // Spoon cup
      const [cx, cy] = P(tx, ty);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 0.5 * s, 0.22 * s, -Math.atan2(ty - pv.y, tx - pv.x), 0, Math.PI * 2);
      ctx.fillStyle = '#8b5a2b';
      ctx.fill();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = Math.max(2, 0.06 * s);
      ctx.stroke();
      disc(pv.x, pv.y, 0.14, '#ffcf33');
      disc(-1.7, 0.32, 0.32, '#374151');
      disc(0.2, 0.32, 0.32, '#374151');
      break;
    }
    case 'spring': {
      // A giant coil spring under a platform: squashed while loaded, boinging after the shot.
      const top = loaded ? Math.max(0.6, pouchY - 0.55) : O.y - 0.4 + Math.sin(time * 30) * wobble * 0.5;
      const coils = 7;
      const cx = loaded ? pouchX : O.x - 0.2;
      bar(cx - 0.9, 0.08, cx + 0.9, 0.08, 0.16, '#4b5563');
      for (let k = 0; k < coils; k++) {
        const y1 = 0.15 + ((top - 0.15) * k) / coils;
        const y2 = 0.15 + ((top - 0.15) * (k + 1)) / coils;
        bar(cx + (k % 2 ? 0.6 : -0.6), y1, cx + (k % 2 ? -0.6 : 0.6), y2, 0.1, '#cbd5e1');
      }
      bar(cx - 0.8, top, cx + 0.8, top, 0.18, '#ef4444');
      break;
    }
    case 'balloons': {
      // A crate tied to a bunch of party balloons; they lift the rider off when launched.
      const bx = loaded ? pouchX : O.x;
      const by = loaded ? pouchY - 0.5 : O.y - 0.5;
      poly(
        [
          [bx - 0.6, 0],
          [bx + 0.6, 0],
          [bx + 0.6, Math.max(0.5, by)],
          [bx - 0.6, Math.max(0.5, by)],
        ],
        '#c58a4a',
      );
      const cols = ['#f43f5e', '#facc15', '#60a5fa', '#34d399', '#c084fc'];
      for (let k = 0; k < 5; k++) {
        const ox = (k - 2) * 0.55 + Math.sin(time * 1.6 + k) * 0.12;
        const oy = by + 2.6 + (k % 2) * 0.5 + Math.sin(time * 2 + k * 1.3) * 0.1;
        const [x1, y1] = P(bx, Math.max(0.5, by));
        const [x2, y2] = P(bx + ox, oy - 0.45);
        ctx.strokeStyle = '#4b5563';
        ctx.lineWidth = Math.max(1, 0.03 * s);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        const [sx, sy] = P(bx + ox, oy);
        ctx.beginPath();
        ctx.ellipse(sx, sy, 0.38 * s, 0.46 * s, 0, 0, Math.PI * 2);
        ctx.fillStyle = cols[k];
        ctx.fill();
        ctx.strokeStyle = OUTLINE;
        ctx.lineWidth = Math.max(1.5, 0.05 * s);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        ctx.arc(sx - 0.12 * s, sy - 0.15 * s, 0.08 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'mailtube': {
      // Big brass pneumatic tube along the aim line; the rider sits in the mouth.
      const back = 3.2;
      const front = 0.7;
      const r = 0.7;
      const bx = O.x - dx * rk;
      const by = O.y - dy * rk;
      bar(bx - dx * back * 0.6, 0, bx - dx * back * 0.6, by - dy * back * 0.6 - 0.4, 0.22, '#4b5563');
      bar(bx + dx * 0.2, 0, bx + dx * 0.2, by + dy * 0.2 - 0.5, 0.22, '#4b5563');
      poly(
        [
          [bx - dx * back + nx * r, by - dy * back + ny * r],
          [bx + dx * front + nx * r, by + dy * front + ny * r],
          [bx + dx * front - nx * r, by + dy * front - ny * r],
          [bx - dx * back - nx * r, by - dy * back - ny * r],
        ],
        'rgba(186, 230, 253, 0.55)',
      );
      for (const t of [-back + 0.2, -1.4, front - 0.1]) bar(bx + dx * t + nx * (r + 0.05), by + dy * t + ny * (r + 0.05), bx + dx * t - nx * (r + 0.05), by + dy * t - ny * (r + 0.05), 0.2, '#d4a017');
      if (!loaded && wobble > 0.05) {
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        for (let k = 0; k < 5; k++) {
          const [sx, sy] = P(bx + dx * (front + 0.4 + k * 0.3), by + dy * (front + 0.4 + k * 0.3) + Math.sin(k * 3) * 0.3);
          ctx.beginPath();
          ctx.arc(sx, sy, 0.18 * s * wobble, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'elevator': {
      // Tilted elevator shaft with a rocket under the platform.
      const back = 2.6;
      const front = 1.6;
      for (const side of [1, -1]) {
        const ox = nx * 0.75 * side;
        const oy = ny * 0.75 * side;
        bar(O.x - dx * back + ox, O.y - dy * back + oy, O.x + dx * front + ox, O.y + dy * front + oy, 0.14, '#9ca3af');
      }
      for (let k = 0; k < 4; k++) {
        const t = -back + (k * (back + front)) / 3;
        bar(O.x + dx * t + nx * 0.75, O.y + dy * t + ny * 0.75, O.x + dx * t - nx * 0.75, O.y + dy * t - ny * 0.75, 0.08, '#6b7280');
      }
      bar(O.x - dx * back, 0, O.x - dx * back, O.y - dy * back, 0.18, '#4b5563');
      if (loaded) {
        // Platform and rocket under the rider, flame flickering.
        const px = pouchX - dx * 0.55;
        const py = pouchY - dy * 0.55;
        bar(px + nx * 0.6, py + ny * 0.6, px - nx * 0.6, py - ny * 0.6, 0.14, '#facc15');
        const fl = 0.4 + 0.25 * Math.sin(time * 40);
        poly(
          [
            [px - dx * 0.1 + nx * 0.25, py - dy * 0.1 + ny * 0.25],
            [px - dx * (0.1 + fl), py - dy * (0.1 + fl)],
            [px - dx * 0.1 - nx * 0.25, py - dy * 0.1 - ny * 0.25],
          ],
          '#ff7a1a',
        );
      }
      break;
    }
  }
}
