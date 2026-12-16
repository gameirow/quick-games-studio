/**
 * Art for the Phase 2 ground items and the people/animals you can bump into.
 * Plain Canvas paths, culled by drawProps like every other prop: cheap on weak laptops.
 * Slapstick only: people topple and get back up, animals hop away happily.
 */
import { FLUNG_R, GET_UP, type CritterId, type Flung, type Prop } from './sim.ts';
import type { HairStyleId } from './config.ts';
import { drawHairLayer, type HairOpts } from './renderHair.ts';

const OUTLINE = '#1d1b2e';

/** Chibi restyle (?look=new, gfx.chibi in render.ts) for the bystanders; low = skip the shading. */
const peopleStyle = { chibi: false, low: false };
export function setPeopleLook(chibi: boolean, low: boolean): void {
  peopleStyle.chibi = chibi;
  peopleStyle.low = low;
}

const shadeCache = new Map<string, string>();
/** Hex color mixed toward black (k < 0) or white (k > 0). */
function shade(hex: string, k: number): string {
  if (hex[0] !== '#' || hex.length !== 7) return hex;
  const key = hex + k;
  let v = shadeCache.get(key);
  if (!v) {
    const n = parseInt(hex.slice(1), 16);
    const t = k < 0 ? 0 : 255;
    const a = Math.abs(k);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => Math.round(x + (t - x) * a));
    v = `rgb(${c[0]},${c[1]},${c[2]})`;
    shadeCache.set(key, v);
  }
  return v;
}

function lw(ctx: CanvasRenderingContext2D, s: number, k = 0.06): void {
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1.5, k * s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

interface PersonLook {
  shirt: string;
  pants: string;
  skin: string;
  hair: string;
  /** Extra prop in hand. */
  item?: 'coffee' | 'camera' | 'none';
  armsUp?: boolean;
  /** Chibi look only: hairstyle (default classic) and eyelashes. */
  style?: HairStyleId;
  gal?: boolean;
}

/** Chibi bystander head: bigger, shaded, with a fringe, oval eyes with shines, brows, blush and a smile. */
function personHeadChibi(ctx: CanvasRenderingContext2D, s: number, look: PersonLook, knocked: boolean, time: number): void {
  const cy = -1.7 * s;
  const r = 0.3 * s;
  const hairOpts: HairOpts = { R: r, color: look.hair, lw: Math.max(1.5, 0.05 * s), time, covered: false, hairline: -0.35 };
  if (look.style && look.style !== 'classic') {
    ctx.save();
    ctx.translate(0, cy);
    drawHairLayer(ctx, look.style, 'back', hairOpts);
    ctx.restore();
  }
  lw(ctx, s, 0.05);
  ctx.fillStyle = look.skin;
  ctx.beginPath();
  ctx.arc(0, cy, r, 0, Math.PI * 2);
  ctx.fill();
  if (!peopleStyle.low) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = shade(look.skin, -0.14);
    ctx.beginPath();
    ctx.rect(-r * 1.2, cy - r * 1.2, r * 2.4, r * 2.4);
    ctx.arc(r * 0.16, cy - r * 0.16, r * 0.98, 0, Math.PI * 2);
    ctx.fill('evenodd');
    ctx.restore();
    ctx.beginPath();
    ctx.arc(0, cy, r, 0, Math.PI * 2);
  }
  ctx.stroke();
  const style = look.style ?? 'classic';
  if (style !== 'classic') {
    ctx.save();
    ctx.translate(0, cy);
    drawHairLayer(ctx, style, 'front', hairOpts);
    ctx.restore();
  } else {
    // Hair: cap with a fringe swept toward the face.
    ctx.fillStyle = look.hair;
    ctx.beginPath();
    ctx.arc(-0.01 * s, cy - 0.01 * s, r * 1.04, Math.PI * 0.96, Math.PI * 1.83);
    ctx.quadraticCurveTo(r * 0.5, cy - r * 0.42, r * 0.12, cy - r * 0.58);
    ctx.quadraticCurveTo(-r * 0.3, cy - r * 0.36, -r * 0.72, cy + r * 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!peopleStyle.low) {
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = Math.max(1, 0.025 * s);
      ctx.beginPath();
      ctx.arc(-0.01 * s, cy - 0.01 * s, r * 0.8, Math.PI * 1.4, Math.PI * 1.65);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = OUTLINE;
  ctx.fillStyle = OUTLINE;
  ctx.lineWidth = Math.max(1, 0.025 * s);
  const ey = cy + 0.01 * s;
  const exs = [0.06 * s, 0.19 * s];
  if (knocked) {
    for (const ex of exs) {
      const d = 0.035 * s;
      ctx.beginPath();
      ctx.moveTo(ex - d, ey - d);
      ctx.lineTo(ex + d, ey + d);
      ctx.moveTo(ex + d, ey - d);
      ctx.lineTo(ex - d, ey + d);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(0.13 * s, cy + 0.15 * s, 0.035 * s, 0.025 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Blush
  ctx.fillStyle = 'rgba(255,110,130,0.35)';
  for (const bx of [0.0, 0.23]) {
    ctx.beginPath();
    ctx.ellipse(bx * s, cy + 0.09 * s, 0.045 * s, 0.025 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const er = 0.05 * s;
  for (const ex of exs) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, ey, er * 0.85, er, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(ex + 0.016 * s, ey + 0.005 * s, er * 0.52, er * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + 0.026 * s, ey - er * 0.25, er * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  // Brows and a smile
  ctx.beginPath();
  for (const ex of exs) {
    ctx.moveTo(ex - 0.035 * s, ey - er - 0.02 * s);
    ctx.quadraticCurveTo(ex, ey - er - 0.045 * s, ex + 0.035 * s, ey - er - 0.02 * s);
  }
  ctx.moveTo(0.08 * s, cy + 0.12 * s);
  ctx.quadraticCurveTo(0.135 * s, cy + 0.18 * s, 0.19 * s, cy + 0.12 * s);
  if (look.gal) {
    for (const ex of exs) {
      ctx.moveTo(ex - er * 0.2, ey - er * 0.97);
      ctx.lineTo(ex - er * 0.4, ey - er * 1.45);
      ctx.moveTo(ex - er * 0.6, ey - er * 0.72);
      ctx.lineTo(ex - er * 0.95, ey - er * 1.1);
    }
  }
  ctx.stroke();
  if (look.style && look.style !== 'classic') {
    ctx.save();
    ctx.translate(0, cy);
    drawHairLayer(ctx, look.style, 'over', hairOpts);
    ctx.restore();
  }
}

/**
 * Cartoon bystander standing at (x, ground y), 1.8 m tall. `tip` = fall angle (0 upright,
 * π/2 flat on the back), `run` animates the legs, `bob` bounces (dancers).
 */
function person(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, look: PersonLook, tip: number, run: number, bob: number, time: number, ko = false): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tip);
  ctx.translate(0, -bob * s);
  lw(ctx, s, 0.05);
  const ck = peopleStyle.chibi ? 1.25 : 1;
  const shaded = peopleStyle.chibi && !peopleStyle.low;
  /** Light band along the right/top side of a stroked limb (chibi look). */
  const shine = (x0: number, y0: number, x1: number, y1: number, w: number, color: string): void => {
    if (!shaded) return;
    ctx.strokeStyle = shade(color, 0.4);
    ctx.lineWidth = w * 0.25;
    ctx.beginPath();
    ctx.moveTo(x0 + w * 0.18, y0 - w * 0.12);
    ctx.lineTo(x1 + w * 0.18, y1 - w * 0.12);
    ctx.stroke();
  };
  const leg = (dx: number, sw: number) => {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = (0.07 + 0.13 * ck) * s;
    ctx.beginPath();
    ctx.moveTo(dx * s, -0.75 * s);
    ctx.lineTo((dx + sw) * s, 0);
    ctx.stroke();
    ctx.strokeStyle = look.pants;
    ctx.lineWidth = 0.13 * ck * s;
    ctx.stroke();
    shine(dx * s, -0.75 * s, (dx + sw) * s, 0, 0.13 * ck * s, look.pants);
  };
  const sw = run ? Math.sin(time * 10) * 0.25 : 0;
  if (run) {
    // A proper stride: thigh swings, the knee folds on the way forward, shoes on the end.
    for (const k of [1, 0]) {
      const ph = time * 10 + k * Math.PI;
      const hipA = Math.sin(ph) * 0.75;
      const kneeA = hipA - 0.25 - Math.max(0, Math.cos(ph)) * 1.25;
      const kx = Math.sin(hipA) * 0.38 * s;
      const ky = (-0.75 + Math.cos(hipA) * 0.38) * s;
      const fx = kx + Math.sin(kneeA) * 0.38 * s;
      const fy = ky + Math.cos(kneeA) * 0.38 * s;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const path = (): void => {
        ctx.beginPath();
        ctx.moveTo(0, -0.75 * s);
        ctx.lineTo(kx, ky);
        ctx.lineTo(fx, fy);
      };
      path();
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = (0.07 + 0.13 * ck) * s;
      ctx.stroke();
      ctx.strokeStyle = k ? shade(look.pants, -0.2) : look.pants;
      ctx.lineWidth = 0.13 * ck * s;
      ctx.stroke();
      lw(ctx, s, 0.04);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(fx + 0.05 * s, fy, 0.13 * s, 0.07 * s, -kneeA * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    leg(-0.08, 0);
    leg(0.08, 0);
  }
  // Body
  lw(ctx, s, 0.05);
  if (peopleStyle.chibi) {
    rrect(ctx, -0.25 * s, -1.4 * s, 0.5 * s, 0.7 * s, 0.18 * s, look.shirt);
    if (shaded) {
      // Shadow on the left, shine on the right, clipped to the body; then the outline again on top.
      ctx.save();
      ctx.clip();
      ctx.fillStyle = shade(look.shirt, -0.16);
      ctx.fillRect(-0.3 * s, -1.45 * s, 0.17 * s, 0.8 * s);
      ctx.fillStyle = shade(look.shirt, 0.35);
      ctx.fillRect(0.11 * s, -1.33 * s, 0.06 * s, 0.4 * s);
      ctx.restore();
      ctx.stroke();
    }
  } else rrect(ctx, -0.22 * s, -1.42 * s, 0.44 * s, 0.72 * s, 0.12 * s, look.shirt);
  // Arms
  const arm = (side: number) => {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 0.15 * s;
    ctx.beginPath();
    ctx.moveTo(side * 0.18 * s, -1.3 * s);
    if (look.armsUp) ctx.lineTo(side * 0.38 * s, (-1.85 + Math.sin(time * 8 + side) * 0.08) * s);
    else ctx.lineTo((side * 0.32 + (run ? -side * sw * 0.6 : 0)) * s, -0.85 * s);
    ctx.stroke();
    ctx.strokeStyle = look.shirt;
    ctx.lineWidth = 0.09 * s;
    ctx.stroke();
  };
  if (peopleStyle.chibi) {
    // Chunkier arms with a hand at the end and a shine band.
    const arm2 = (side: number) => {
      const x0 = side * 0.2 * s;
      const y0 = -1.28 * s;
      const x1 = look.armsUp ? side * 0.4 * s : (side * 0.34 + (run ? -side * sw * 0.6 : 0)) * s;
      const y1 = look.armsUp ? (-1.85 + Math.sin(time * 8 + side) * 0.08) * s : -0.86 * s;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 0.18 * s;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.strokeStyle = look.shirt;
      ctx.lineWidth = 0.115 * s;
      ctx.stroke();
      shine(x0, y0, x1, y1, 0.115 * s, look.shirt);
      lw(ctx, s, 0.035);
      circle(ctx, x1, y1, 0.065 * s, look.skin);
    };
    arm2(-1);
    arm2(1);
  } else {
  arm(-1);
  arm(1);
  }
  if (look.item === 'coffee') {
    lw(ctx, s, 0.04);
    rrect(ctx, 0.3 * s, -1.02 * s, 0.16 * s, 0.2 * s, 0.03 * s, '#ffffff');
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(0.31 * s, -1.0 * s, 0.14 * s, 0.05 * s);
  } else if (look.item === 'camera') {
    lw(ctx, s, 0.04);
    rrect(ctx, 0.2 * s, -1.25 * s, 0.26 * s, 0.17 * s, 0.03 * s, '#374151');
    circle(ctx, 0.33 * s, -1.165 * s, 0.05 * s, '#9ca3af');
  }
  if (peopleStyle.chibi) {
    personHeadChibi(ctx, s, look, ko || tip > 0.6, time);
    ctx.restore();
    return;
  }
  // Head
  lw(ctx, s, 0.05);
  circle(ctx, 0, -1.62 * s, 0.22 * s, look.skin);
  ctx.fillStyle = look.hair;
  ctx.beginPath();
  ctx.arc(0, -1.66 * s, 0.22 * s, Math.PI * 1.05, Math.PI * 1.95);
  ctx.closePath();
  ctx.fill();
  // Face: dizzy X eyes when knocked over, dots otherwise.
  ctx.fillStyle = OUTLINE;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = Math.max(1, 0.03 * s);
  if (tip > 0.6) {
    for (const ex of [0.04, 0.13]) {
      const d = 0.03 * s;
      ctx.beginPath();
      ctx.moveTo(ex * s - d, -1.62 * s - d);
      ctx.lineTo(ex * s + d, -1.62 * s + d);
      ctx.moveTo(ex * s + d, -1.62 * s - d);
      ctx.lineTo(ex * s - d, -1.62 * s + d);
      ctx.stroke();
    }
  } else {
    for (const ex of [0.04, 0.13]) {
      ctx.beginPath();
      ctx.arc(ex * s, -1.63 * s, 0.025 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0.09 * s, -1.55 * s, 0.05 * s, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}

const PEOPLE: Partial<Record<CritterId, PersonLook>> = {
  coworker: { shirt: '#93c5fd', pants: '#374151', skin: '#f1c27d', hair: '#3f2a14', item: 'coffee' },
  jogger: { shirt: '#f43f5e', pants: '#1f2937', skin: '#a86b45', hair: '#1d1b2e', style: 'ponytail', gal: true },
  dancer: { shirt: '#e879f9', pants: '#1e1b4b', skin: '#ffdfc4', hair: '#facc15', armsUp: true, style: 'afro' },
  tourist: { shirt: '#fb923c', pants: '#fef3c7', skin: '#ffdfc4', hair: '#9ca3af', item: 'camera', style: 'bald' },
};
/** Coworkers vary per prop (by phase): hairstyle, hair color, guy/gal, so a row of them doesn't look cloned. */
const COWORKER_VARIANTS: { style: HairStyleId; hair: string; skin: string; gal?: boolean }[] = [
  { style: 'classic', hair: '#3f2a14', skin: '#f1c27d' },
  { style: 'bob', hair: '#1d1b2e', skin: '#d39a6a', gal: true },
  { style: 'spiky', hair: '#c2452d', skin: '#ffdfc4' },
  { style: 'long', hair: '#e8c15a', skin: '#ffdfc4', gal: true },
  { style: 'mohawk', hair: '#22c55e', skin: '#a86b45' },
  { style: 'buns', hair: '#ff5fa8', skin: '#f1c27d', gal: true },
  { style: 'mullet', hair: '#5a3a1e', skin: '#f1c27d' },
  { style: 'curly', hair: '#1d1b2e', skin: '#6b4226', gal: true },
  { style: 'locs', hair: '#1d1b2e', skin: '#a86b45' },
  { style: 'pigtails', hair: '#8b5cf6', skin: '#ffdfc4', gal: true },
];

const BOSS: PersonLook = { shirt: '#2f3542', pants: '#1f232b', skin: '#f1c27d', hair: '#9ca3af', style: 'quiff' };
const AIDE: PersonLook = { shirt: '#86efac', pants: '#374151', skin: '#d39a6a', hair: '#1d1b2e', style: 'ponytail', gal: true };

function lookOf(who: Flung['who'], phase: number): PersonLook | null {
  if (who === 'boss') return BOSS;
  if (who === 'aide') return AIDE;
  const look = PEOPLE[who];
  if (!look || who !== 'coworker') return look ?? null;
  // Coworkers alternate shirts so a row doesn't look cloned.
  const vary = COWORKER_VARIANTS[Math.floor((phase / (Math.PI * 2)) * COWORKER_VARIANTS.length * 7) % COWORKER_VARIANTS.length];
  return { ...look, ...vary, shirt: phase > Math.PI ? '#fca5a5' : look.shirt };
}

/** People tumbling through the air (arms and legs flailing), lying dizzy, or getting back up. (x, y) = their middle on screen. */
export function drawFlung(ctx: CanvasRenderingContext2D, f: Flung, x: number, y: number, s: number, time: number): void {
  const look = lookOf(f.who, f.phase);
  if (!look) return;
  const up = f.down > 1.3 ? Math.min(1, (f.down - 1.3) / GET_UP) : 0;
  const air = f.down === 0;
  // Canvas angles run clockwise. Getting up: turn to the nearest upright angle.
  const a = -f.rot;
  const rot = a + (Math.round(a / (Math.PI * 2)) * Math.PI * 2 - a) * up;
  // Turn around the body's middle (0.9 m up); on the feet again the middle is back at standing height.
  ctx.save();
  ctx.translate(x, y - (0.9 - FLUNG_R) * s * up);
  ctx.rotate(rot);
  person(ctx, 0, 0.9 * s, s, air ? { ...look, item: 'none', armsUp: true } : { ...look, item: 'none' }, 0, air ? 1 : 0, 0, time * (air ? 2.2 : 1) + f.phase, up < 0.5);
  ctx.restore();
  if (!air && up === 0) {
    // Dizzy stars while they're down.
    ctx.fillStyle = '#ffe066';
    const hx = x + Math.sin(rot) * 0.8 * s;
    for (let k = 0; k < 3; k++) {
      const q = time * 5 + (k * Math.PI * 2) / 3;
      ctx.fillRect(hx + Math.cos(q) * 0.35 * s - 0.05 * s, y - 0.55 * s + Math.sin(q) * 0.1 * s, 0.1 * s, 0.1 * s);
    }
  }
}

function drawCritter(ctx: CanvasRenderingContext2D, p: Prop, x: number, y: number, s: number, time: number, runTime: number): void {
  const t = p.hitTime < 0 ? -1 : runTime - p.hitTime;
  const cx = x + (p.w * s) / 2;
  const look = lookOf(p.critter, p.phase);
  if (look) {
    if (t >= 0) return; // sent flying: drawFlung has them now
    person(ctx, cx, y, s, look, 0, p.critter === 'jogger' ? 1 : 0, p.critter === 'dancer' ? Math.abs(Math.sin(time * 6 + p.phase)) * 0.15 : p.critter === 'jogger' ? Math.abs(Math.sin((time + p.phase) * 10)) * 0.1 : 0, p.critter === 'jogger' ? time + p.phase : time);
    return;
  }
  lw(ctx, s, 0.05);
  switch (p.critter) {
    case 'pigeons': {
      // Pecking on the ground; once hit they flap up and away.
      for (let k = 0; k < 3; k++) {
        const bx = cx + (k - 1) * 0.55 * s;
        let by = y - 0.22 * s - Math.max(0, Math.sin(time * 9 + k * 2 + p.phase)) * 0.06 * s;
        let fx = bx;
        if (t >= 0) {
          if (t > 2.5) continue;
          fx = bx + t * (2 + k) * s;
          by = y - 0.22 * s - t * (4 + k * 1.5) * s;
        }
        ctx.fillStyle = '#9ca3af';
        ctx.beginPath();
        ctx.ellipse(fx, by, 0.22 * s, 0.15 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        circle(ctx, fx + 0.18 * s, by - 0.12 * s, 0.09 * s, '#6b7280');
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(fx + 0.26 * s, by - 0.13 * s, 0.07 * s, 0.03 * s);
        if (t >= 0) {
          // Flapping wings.
          const f = Math.sin(time * 30 + k) * 0.18 * s;
          ctx.strokeStyle = '#6b7280';
          ctx.lineWidth = 0.07 * s;
          ctx.beginPath();
          ctx.moveTo(fx - 0.05 * s, by);
          ctx.lineTo(fx - 0.2 * s, by - 0.15 * s - f);
          ctx.stroke();
          lw(ctx, s, 0.05);
        }
      }
      break;
    }
    case 'dog': {
      // Happy dog; when bumped it jumps up to meet you and wags like mad.
      const hop = t >= 0 && t < 0.8 ? Math.sin((t / 0.8) * Math.PI) * 1.2 * s : 0;
      const dy = y - hop;
      const wag = Math.sin(time * (t >= 0 ? 30 : 12)) * 0.15 * s;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 0.12 * s;
      for (const lx of [-0.25, -0.1, 0.15, 0.3]) {
        ctx.beginPath();
        ctx.moveTo(cx + lx * s, dy - 0.35 * s);
        ctx.lineTo(cx + lx * s, dy);
        ctx.stroke();
      }
      lw(ctx, s, 0.05);
      ctx.fillStyle = '#c58a4a';
      ctx.beginPath();
      ctx.ellipse(cx, dy - 0.45 * s, 0.42 * s, 0.2 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#c58a4a';
      ctx.lineWidth = 0.08 * s;
      ctx.beginPath();
      ctx.moveTo(cx - 0.4 * s, dy - 0.5 * s);
      ctx.lineTo(cx - 0.6 * s + wag, dy - 0.75 * s);
      ctx.stroke();
      lw(ctx, s, 0.05);
      circle(ctx, cx + 0.42 * s, dy - 0.68 * s, 0.2 * s, '#c58a4a');
      ctx.fillStyle = '#8b5a2b';
      ctx.beginPath();
      ctx.ellipse(cx + 0.32 * s, dy - 0.72 * s, 0.07 * s, 0.14 * s, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.arc(cx + 0.5 * s, dy - 0.72 * s, 0.03 * s, 0, Math.PI * 2);
      ctx.arc(cx + 0.62 * s, dy - 0.64 * s, 0.04 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff7aa2';
      ctx.fillRect(cx + 0.5 * s, dy - 0.57 * s, 0.07 * s, 0.1 * s);
      break;
    }
    case 'cow': {
      const hop = t >= 0 && t < 1 ? Math.sin(t * Math.PI) * 1.5 * s : 0;
      const dy = y - hop;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 0.16 * s;
      for (const lx of [-0.75, -0.45, 0.45, 0.75]) {
        ctx.beginPath();
        ctx.moveTo(cx + lx * s, dy - 0.6 * s);
        ctx.lineTo(cx + lx * s, dy);
        ctx.stroke();
      }
      lw(ctx, s, 0.05);
      rrect(ctx, cx - 1.0 * s, dy - 1.4 * s, 1.9 * s, 0.85 * s, 0.3 * s, '#ffffff');
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.ellipse(cx - 0.4 * s, dy - 1.1 * s, 0.22 * s, 0.16 * s, 0.3, 0, Math.PI * 2);
      ctx.ellipse(cx + 0.35 * s, dy - 0.9 * s, 0.18 * s, 0.13 * s, -0.4, 0, Math.PI * 2);
      ctx.fill();
      rrect(ctx, cx + 0.75 * s, dy - 1.75 * s, 0.6 * s, 0.6 * s, 0.2 * s, '#ffffff');
      rrect(ctx, cx + 0.95 * s, dy - 1.38 * s, 0.45 * s, 0.28 * s, 0.12 * s, '#ffb3c6');
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.arc(cx + 0.92 * s, dy - 1.55 * s, 0.04 * s, 0, Math.PI * 2);
      ctx.arc(cx + 1.15 * s, dy - 1.55 * s, 0.04 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'crab': {
      const scuttle = t >= 0 ? t * 3 * s : Math.sin(time * 3 + p.phase) * 0.15 * s;
      const bx = cx + scuttle;
      const snap = Math.abs(Math.sin(time * 7)) * 0.12 * s;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 0.06 * s;
      for (const lx of [-0.3, -0.15, 0.15, 0.3]) {
        ctx.beginPath();
        ctx.moveTo(bx + lx * s, y - 0.2 * s);
        ctx.lineTo(bx + lx * 1.6 * s, y);
        ctx.stroke();
      }
      lw(ctx, s, 0.05);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.ellipse(bx, y - 0.28 * s, 0.38 * s, 0.22 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      circle(ctx, bx - 0.48 * s, y - 0.5 * s - snap, 0.13 * s, '#ef4444');
      circle(ctx, bx + 0.48 * s, y - 0.5 * s - snap, 0.13 * s, '#ef4444');
      circle(ctx, bx - 0.1 * s, y - 0.55 * s, 0.06 * s, '#ffffff');
      circle(ctx, bx + 0.1 * s, y - 0.55 * s, 0.06 * s, '#ffffff');
      break;
    }
    case 'alien': {
      // Little green visitor who waves, then jumps for joy when you boop it.
      const hop = t >= 0 && t < 1 ? Math.sin(t * Math.PI) * 1.2 * s : Math.abs(Math.sin(time * 2 + p.phase)) * 0.1 * s;
      const dy = y - hop;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 0.12 * s;
      ctx.beginPath();
      ctx.moveTo(cx - 0.12 * s, dy - 0.5 * s);
      ctx.lineTo(cx - 0.15 * s, dy);
      ctx.moveTo(cx + 0.12 * s, dy - 0.5 * s);
      ctx.lineTo(cx + 0.15 * s, dy);
      ctx.moveTo(cx + 0.2 * s, dy - 0.9 * s);
      ctx.lineTo(cx + 0.5 * s, dy - (1.25 + Math.sin(time * 9) * 0.12) * s);
      ctx.stroke();
      lw(ctx, s, 0.05);
      rrect(ctx, cx - 0.25 * s, dy - 1.1 * s, 0.5 * s, 0.65 * s, 0.2 * s, '#4ade80');
      circle(ctx, cx, dy - 1.4 * s, 0.32 * s, '#4ade80');
      ctx.beginPath();
      ctx.moveTo(cx, dy - 1.7 * s);
      ctx.lineTo(cx, dy - 2.0 * s);
      ctx.stroke();
      circle(ctx, cx, dy - 2.02 * s, 0.07 * s, '#facc15');
      circle(ctx, cx + 0.12 * s, dy - 1.44 * s, 0.11 * s, '#1d1b2e');
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx + 0.15 * s, dy - 1.47 * s, 0.035 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
}

/** Draws a Phase 2 prop. Returns false for kinds it doesn't own. */
export function drawProp2(ctx: CanvasRenderingContext2D, p: Prop, x: number, y: number, s: number, time: number, runTime: number): boolean {
  const t = p.hitTime < 0 ? -1 : runTime - p.hitTime;
  const w = p.w * s;
  const h = p.h * s;
  lw(ctx, s, 0.06);
  switch (p.kind) {
    case 'ramp': {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + w * 0.75, y - h * 0.1, x + w, y - h);
      ctx.lineTo(x + w, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Chevrons
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.08 * s;
      for (let k = 0; k < 3; k++) {
        const cx = x + w * (0.45 + k * 0.17);
        ctx.beginPath();
        ctx.moveTo(cx - 0.12 * s, y - h * 0.15);
        ctx.lineTo(cx, y - h * 0.3);
        ctx.lineTo(cx - 0.12 * s, y - h * 0.45);
        ctx.stroke();
      }
      return true;
    }
    case 'wetfloor': {
      ctx.fillStyle = 'rgba(147, 220, 255, 0.55)';
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y - 0.03 * s, w / 2, 0.16 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      // Shine streaks
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 0.05 * s;
      const sh = ((time * 0.6 + p.phase) % 1) * w * 0.6;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.15 + sh, y - 0.06 * s);
      ctx.lineTo(x + w * 0.25 + sh, y - 0.06 * s);
      ctx.stroke();
      // Yellow A-frame "WET FLOOR" sign
      const sx = x + 0.3 * s;
      lw(ctx, s, 0.05);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(sx - 0.35 * s, y);
      ctx.lineTo(sx, y - 1.1 * s);
      ctx.lineTo(sx + 0.35 * s, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = OUTLINE;
      ctx.font = `bold ${Math.max(6, 0.36 * s)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('!', sx, y - 0.3 * s);
      ctx.textAlign = 'left';
      return true;
    }
    case 'meeting': {
      // Conference table with the boss and two coworkers; crashing it flips the table.
      const cx = x + w / 2;
      const flip = t >= 0 ? Math.min(1, t / 0.35) : 0;
      ctx.save();
      ctx.translate(cx, y);
      ctx.rotate(flip * 1.2);
      lw(ctx, s, 0.06);
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 0.12 * s;
      ctx.beginPath();
      ctx.moveTo(-w * 0.35, 0);
      ctx.lineTo(-w * 0.35, -0.95 * s);
      ctx.moveTo(w * 0.35, 0);
      ctx.lineTo(w * 0.35, -0.95 * s);
      ctx.stroke();
      lw(ctx, s, 0.06);
      rrect(ctx, -w / 2, -1.08 * s, w, 0.18 * s, 0.05 * s, '#8b5a2b');
      // Papers and a coffee mug on top
      if (flip < 0.2) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-0.6 * s, -1.14 * s, 0.4 * s, 0.06 * s);
        rrect(ctx, 0.3 * s, -1.3 * s, 0.16 * s, 0.2 * s, 0.03 * s, '#ef4444');
      }
      ctx.restore();
      if (t < 0) {
        person(ctx, x - 0.2 * s, y, s, BOSS, 0, 0, 0, time);
        person(ctx, x + w + 0.25 * s, y, s, AIDE, 0, 0, 0, time);
      }
      // Flying papers right after the crash
      if (t >= 0 && t < 1.2) {
        ctx.fillStyle = '#ffffff';
        for (let k = 0; k < 5; k++) {
          const px = cx + (k - 2) * 0.5 * s + t * (k - 2) * 1.2 * s;
          const py = y - 1.2 * s - t * (3 - k * 0.3) * s + t * t * 3 * s;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(t * 8 + k);
          ctx.fillRect(-0.15 * s, -0.1 * s, 0.3 * s, 0.2 * s);
          ctx.restore();
        }
      }
      return true;
    }
    case 'sprinkler': {
      const cx = x + w / 2;
      lw(ctx, s, 0.05);
      rrect(ctx, cx - 0.18 * s, y - 0.3 * s, 0.36 * s, 0.3 * s, 0.06 * s, '#16a34a');
      ctx.strokeStyle = 'rgba(147, 220, 255, 0.85)';
      ctx.lineWidth = 0.07 * s;
      if (t >= 0 && t < 1.4) {
        // Big geyser after triggering
        const hh = Math.min(1, t * 4) * h * (1 - Math.max(0, t - 0.8) / 0.6);
        ctx.fillStyle = 'rgba(147, 220, 255, 0.6)';
        ctx.fillRect(cx - 0.25 * s, y - 0.3 * s - hh, 0.5 * s, hh);
      } else {
        // Idle rotating spray arcs
        const a = Math.sin(time * 2 + p.phase) * 0.8;
        ctx.beginPath();
        ctx.moveTo(cx, y - 0.3 * s);
        ctx.quadraticCurveTo(cx + Math.sin(a) * 0.8 * s, y - 1.6 * s, cx + Math.sin(a) * 1.6 * s, y - 0.2 * s);
        ctx.stroke();
      }
      return true;
    }
    case 'hedge': {
      if (p.used) {
        lw(ctx, s, 0.05);
        rrect(ctx, x + w * 0.2, y - 0.35 * s, w * 0.6, 0.35 * s, 0.1 * s, '#3f7d3a');
        return true;
      }
      lw(ctx, s, 0.06);
      ctx.fillStyle = '#4caf50';
      ctx.beginPath();
      ctx.arc(x + w * 0.28, y - h * 0.45, w * 0.32, 0, Math.PI * 2);
      ctx.arc(x + w * 0.72, y - h * 0.45, w * 0.32, 0, Math.PI * 2);
      ctx.arc(x + w * 0.5, y - h * 0.72, w * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4caf50';
      ctx.fillRect(x + w * 0.05, y - h * 0.55, w * 0.9, h * 0.55);
      ctx.fillStyle = '#ff7aa2';
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.arc(x + w * (0.2 + k * 0.2), y - h * (0.4 + (k % 2) * 0.3), 0.07 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      return true;
    }
    case 'bouncy': {
      const sq = t >= 0 && t < 0.6 ? Math.sin(t * 20) * Math.exp(-t * 6) * 0.15 : 0;
      ctx.save();
      ctx.translate(x + w / 2, y);
      ctx.scale(1 + sq, 1 - sq);
      lw(ctx, s, 0.06);
      rrect(ctx, -w / 2, -h * 0.55, w, h * 0.55, 0.2 * s, '#f472b6');
      for (let k = 0; k < 4; k++) {
        const tx = -w / 2 + w * (0.1 + k * 0.8 / 3);
        rrect(ctx, tx - 0.28 * s, -h, 0.56 * s, h * 0.5, 0.15 * s, k % 2 ? '#facc15' : '#60a5fa');
        circle(ctx, tx, -h - 0.05 * s, 0.25 * s, k % 2 ? '#60a5fa' : '#facc15');
      }
      rrect(ctx, -0.5 * s, -h * 0.5, 1.0 * s, h * 0.45, 0.4 * s, '#fde68a');
      ctx.restore();
      return true;
    }
    case 'jet': {
      // Parked jet facing away; its exhaust blasts across the region.
      const px = x - 0.5 * s;
      lw(ctx, s, 0.06);
      rrect(ctx, px - 7 * s, y - 2.6 * s, 7 * s, 1.3 * s, 0.6 * s, '#f8fafc');
      ctx.fillStyle = '#93c5fd';
      for (let k = 0; k < 6; k++) ctx.fillRect(px - (6.2 - k * 0.8) * s, y - 2.3 * s, 0.35 * s, 0.3 * s);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(px - 1.2 * s, y - 2.5 * s);
      ctx.lineTo(px - 0.2 * s, y - 4.4 * s);
      ctx.lineTo(px + 0.1 * s, y - 4.4 * s);
      ctx.lineTo(px - 0.1 * s, y - 2.5 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      rrect(ctx, px - 1.6 * s, y - 1.5 * s, 1.6 * s, 0.6 * s, 0.25 * s, '#9ca3af');
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 0.1 * s;
      ctx.beginPath();
      ctx.moveTo(px - 4 * s, y - 1.3 * s);
      ctx.lineTo(px - 4 * s, y);
      ctx.stroke();
      // Heat-haze streaks
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 0.08 * s;
      for (let k = 0; k < 4; k++) {
        const ph = ((time * 1.5 + k * 0.25) % 1) * w;
        const yy = y - (0.6 + k * 0.4) * s;
        ctx.beginPath();
        ctx.moveTo(x + ph, yy);
        ctx.quadraticCurveTo(x + ph + 0.6 * s, yy - 0.15 * s, x + ph + 1.2 * s, yy);
        ctx.stroke();
      }
      return true;
    }
    case 'palm': {
      const bend = t >= 0 && t < 1 ? Math.sin(t * 14) * Math.exp(-t * 4) * 0.5 : 0;
      const bx = x + w * 0.3;
      const tx = bx - (1.2 - bend * 2) * s;
      const ty = y - h;
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 0.34 * s;
      ctx.beginPath();
      ctx.moveTo(bx, y);
      ctx.quadraticCurveTo(bx + 0.2 * s, y - h * 0.6, tx, ty);
      ctx.stroke();
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 0.24 * s;
      ctx.stroke();
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = 0.18 * s;
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI * (0.1 + k * 0.2);
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(tx + Math.cos(a) * 0.9 * s, ty + Math.sin(a) * 0.9 * s - 0.3 * s, tx + Math.cos(a) * 1.5 * s, ty + Math.sin(a) * 1.2 * s + 0.5 * s);
        ctx.stroke();
      }
      lw(ctx, s, 0.04);
      circle(ctx, tx + 0.1 * s, ty + 0.15 * s, 0.14 * s, '#7c4a1e');
      return true;
    }
    case 'meteor': {
      const cx = x + w / 2;
      const cy = y + Math.sin(time * 1.5 + p.phase) * 0.15 * s;
      ctx.fillStyle = 'rgba(165, 180, 252, 0.25)';
      ctx.beginPath();
      ctx.arc(cx, cy, w * 0.75, 0, Math.PI * 2);
      ctx.fill();
      lw(ctx, s, 0.06);
      ctx.fillStyle = '#78716c';
      ctx.beginPath();
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2;
        const r = w * 0.5 * (0.85 + 0.15 * Math.sin(k * 2.7 + p.phase));
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.75);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#57534e';
      ctx.beginPath();
      ctx.arc(cx - w * 0.15, cy - w * 0.05, w * 0.1, 0, Math.PI * 2);
      ctx.arc(cx + w * 0.18, cy + w * 0.12, w * 0.07, 0, Math.PI * 2);
      ctx.fill();
      return true;
    }
    case 'critter':
      drawCritter(ctx, p, x, y, s, time, runTime);
      return true;
    case 'gift': {
      if (p.used) return true;
      // A glowing gift box with a big "?", bobbing and twinkling so it reads at a glance.
      const by = y + Math.sin(time * 3) * 0.15 * s;
      const r = 0.7 * s;
      ctx.fillStyle = 'rgba(255, 230, 120, 0.3)';
      ctx.beginPath();
      ctx.arc(x, by, r * (1.7 + 0.15 * Math.sin(time * 6)), 0, Math.PI * 2);
      ctx.fill();
      lw(ctx, s, 0.06);
      rrect(ctx, x - r, by - r * 0.7, r * 2, r * 1.6, r * 0.15, '#a855f7');
      rrect(ctx, x - r * 1.1, by - r * 1.05, r * 2.2, r * 0.45, r * 0.12, '#c084fc');
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x - r * 0.16, by - r * 1.05, r * 0.32, r * 1.95);
      ctx.beginPath();
      ctx.ellipse(x - r * 0.35, by - r * 1.25, r * 0.35, r * 0.2, -0.5, 0, Math.PI * 2);
      ctx.ellipse(x + r * 0.35, by - r * 1.25, r * 0.35, r * 0.2, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(r * 1.1)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(2, 0.08 * s);
      ctx.strokeText('?', x + r * 0.5, by + r * 0.15);
      ctx.fillText('?', x + r * 0.5, by + r * 0.15);
      for (let i = 0; i < 3; i++) {
        const a = time * 2 + i * 2.1;
        const k = 0.5 + 0.5 * Math.sin(time * 5 + i * 1.7);
        ctx.fillStyle = '#fff7b0';
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * r * 1.6, by + Math.sin(a) * r * 1.3, 0.08 * s * (0.5 + k), 0, Math.PI * 2);
        ctx.fill();
      }
      return true;
    }
  }
  return false;
}
