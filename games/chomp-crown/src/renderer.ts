import { ArtLoader } from '../../../shared/artLoader';
import { ARENA_RADIUS, type HatId, type ToySkin, type TrailId } from './config';
import type { BoostPad, CandyOrb, ChompEngine, CrownZone, Snake } from './engine';

type ArtKey = 'goldenFruit' | 'mysteryEgg' | 'arenaTile';

/**
 * Draw any head accessory/hat in head-local coordinates (head faces +X, radius = hr).
 */
export function drawSnakeHat(
  ctx: CanvasRenderingContext2D,
  hat: HatId,
  hr: number,
  elapsed: number,
  isMovingFast = false,
): void {
  if (hat === 'none') return;
  ctx.save();

  switch (hat) {
    case 'crown': {
      ctx.translate(-hr * 0.22, 0);
      ctx.rotate(-0.12 + Math.sin(elapsed * 6) * 0.06);
      ctx.fillStyle = '#ffd83d';
      ctx.strokeStyle = '#6b3a00';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-hr * 0.55, hr * 0.42);
      ctx.lineTo(-hr * 0.68, -hr * 0.36);
      ctx.lineTo(-hr * 0.2, -hr * 0.04);
      ctx.lineTo(0, -hr * 0.58);
      ctx.lineTo(hr * 0.2, -hr * 0.04);
      ctx.lineTo(hr * 0.68, -hr * 0.36);
      ctx.lineTo(hr * 0.55, hr * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff3b6b';
      ctx.beginPath();
      ctx.arc(0, hr * 0.14, hr * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'shades': {
      const ex = hr * 0.28;
      ctx.fillStyle = '#111a26';
      ctx.strokeStyle = '#38f2ff';
      ctx.lineWidth = 1.8;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.roundRect(ex - hr * 0.24, side * hr * 0.45 - hr * 0.34, hr * 0.5, hr * 0.68, hr * 0.15);
        ctx.fill();
        ctx.stroke();
        // Cool white sheen slash
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ex - hr * 0.1, side * hr * 0.45 - hr * 0.2);
        ctx.lineTo(ex + hr * 0.14, side * hr * 0.45 + hr * 0.14);
        ctx.stroke();
        ctx.strokeStyle = '#38f2ff';
        ctx.lineWidth = 1.8;
      }
      // Bridge
      ctx.strokeStyle = '#111a26';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ex, -hr * 0.12);
      ctx.lineTo(ex, hr * 0.12);
      ctx.stroke();
      break;
    }

    case 'viking': {
      // Iron band
      ctx.fillStyle = '#6c7a89';
      ctx.strokeStyle = '#1a242f';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(-hr * 0.25, 0, hr * 0.45, hr * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Curved cream horns
      ctx.fillStyle = '#fff5db';
      ctx.strokeStyle = '#4a3720';
      ctx.lineWidth = 2.4;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-hr * 0.2, side * hr * 0.72);
        ctx.quadraticCurveTo(hr * 0.15, side * hr * 1.48, hr * 0.62, side * hr * 1.24);
        ctx.quadraticCurveTo(hr * 0.2, side * hr * 1.05, -hr * 0.48, side * hr * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'propeller': {
      // Colorful beanie cap
      const colors = ['#ff5978', '#38c7ff', '#ffd83d', '#2ce082'];
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = colors[i];
        ctx.beginPath();
        ctx.moveTo(-hr * 0.25, 0);
        ctx.arc(-hr * 0.25, 0, hr * 0.62, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#162923';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(-hr * 0.25, 0, hr * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      // Spinning propeller blade!
      ctx.save();
      ctx.translate(-hr * 0.25, 0);
      ctx.rotate(elapsed * (isMovingFast ? 26 : 14));
      ctx.fillStyle = '#ffe95c';
      ctx.strokeStyle = '#162923';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, hr * 0.88, hr * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff3b6b';
      ctx.beginPath();
      ctx.arc(0, 0, hr * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    case 'ninja': {
      // Crimson headband
      ctx.strokeStyle = '#d91e43';
      ctx.lineWidth = hr * 0.34;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, hr * 0.92, Math.PI * 0.62, Math.PI * 1.38);
      ctx.stroke();
      // Silver forehead plate
      ctx.fillStyle = '#dce7f0';
      ctx.strokeStyle = '#1d2d44';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-hr * 0.3, -hr * 0.34, hr * 0.3, hr * 0.68, 4);
      ctx.fill();
      ctx.stroke();
      // Animated fluttering rear ribbons!
      const wag = Math.sin(elapsed * (isMovingFast ? 22 : 12)) * hr * 0.28;
      ctx.strokeStyle = '#ff2e55';
      ctx.lineWidth = hr * 0.2;
      ctx.beginPath();
      ctx.moveTo(-hr * 0.85, -hr * 0.16);
      ctx.quadraticCurveTo(-hr * 1.45, -hr * 0.4 + wag, -hr * 1.95, -hr * 0.18 - wag);
      ctx.moveTo(-hr * 0.85, hr * 0.16);
      ctx.quadraticCurveTo(-hr * 1.45, hr * 0.4 + wag, -hr * 1.85, hr * 0.28 - wag);
      ctx.stroke();
      break;
    }

    case 'chef': {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#2c3e50';
      ctx.lineWidth = 2.4;
      const puffs: Array<[number, number, number]> = [
        [-hr * 0.5, -hr * 0.42, hr * 0.38],
        [-hr * 0.5, hr * 0.42, hr * 0.38],
        [-hr * 0.72, 0, hr * 0.44],
        [-hr * 0.28, 0, hr * 0.46],
      ];
      for (const [px, py, pr] of puffs) {
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-hr * 0.45, 0, hr * 0.44, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'wizard': {
      // Brim
      ctx.fillStyle = '#6c22db';
      ctx.strokeStyle = '#1f0b47';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(-hr * 0.3, 0, hr * 0.72, hr * 0.96, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Pointed cone sweeping back
      ctx.fillStyle = '#8b3dff';
      ctx.beginPath();
      ctx.moveTo(-hr * 0.1, -hr * 0.55);
      ctx.lineTo(-hr * 1.45, Math.sin(elapsed * 5) * hr * 0.14);
      ctx.lineTo(-hr * 0.1, hr * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Gold star accent
      ctx.fillStyle = '#ffd83d';
      ctx.beginPath();
      ctx.arc(-hr * 0.58, 0, hr * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'halo': {
      const floatOff = Math.sin(elapsed * 5.5) * 2.5;
      ctx.save();
      ctx.translate(-hr * 0.28 + floatOff * 0.3, 0);
      ctx.strokeStyle = '#fff58c';
      ctx.shadowColor = '#ffd83d';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, hr * 0.52, hr * 0.82, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'demon': {
      ctx.fillStyle = '#ff2a4b';
      ctx.strokeStyle = '#4a0613';
      ctx.lineWidth = 2.4;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-hr * 0.12, side * hr * 0.62);
        ctx.quadraticCurveTo(hr * 0.36, side * hr * 1.42, hr * 0.78, side * hr * 1.04);
        ctx.quadraticCurveTo(hr * 0.24, side * hr * 0.92, -hr * 0.45, side * hr * 0.46);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'party': {
      ctx.fillStyle = '#ff5c93';
      ctx.strokeStyle = '#2b124d';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-hr * 0.08, -hr * 0.56);
      ctx.lineTo(-hr * 1.25, 0);
      ctx.lineTo(-hr * 0.08, hr * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Stripes
      ctx.strokeStyle = '#ffd83d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-hr * 0.45, -hr * 0.34);
      ctx.lineTo(-hr * 0.45, hr * 0.34);
      ctx.stroke();
      // Pom-pom
      ctx.fillStyle = '#38f2ff';
      ctx.strokeStyle = '#2b124d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-hr * 1.28, 0, hr * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

/**
 * Draw a single styled body bead for any of the 10 ToySkin archetypes.
 */
function drawStyledSegment(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  idx: number,
  skin: ToySkin,
  elapsed: number,
  angle: number,
): void {
  let fill = idx % 3 === 0 ? skin.bodyB : skin.bodyA;
  if (skin.style === 'rainbow') {
    const hue = (idx * 22 - elapsed * 140) % 360;
    fill = `hsl(${(hue + 360) % 360}, 92%, 62%)`;
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Dragon dorsal ridge fins / Frost ice spikes sticking out!
  if ((skin.style === 'dragon' || skin.style === 'frost') && idx % 2 === 0) {
    ctx.fillStyle = skin.accent;
    ctx.strokeStyle = skin.outline;
    ctx.lineWidth = 2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, side * r * 0.75);
      ctx.lineTo(-r * 0.72, side * r * 1.24);
      ctx.lineTo(r * 0.28, side * r * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.fillStyle = fill;
  ctx.strokeStyle = skin.outline;
  ctx.lineWidth = 3.1;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Archetype-specific surface patterns
  if (skin.style === 'tiger' && idx % 2 === 0) {
    ctx.fillStyle = skin.accent;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.52, r * 0.3, r * 0.42, 0.2, 0, Math.PI * 2);
    ctx.ellipse(0, r * 0.52, r * 0.3, r * 0.42, -0.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin.style === 'cyber' && idx % 2 === 0) {
    ctx.strokeStyle = skin.accent;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.32, -r * 0.46);
    ctx.lineTo(r * 0.28, 0);
    ctx.lineTo(-r * 0.32, r * 0.46);
    ctx.stroke();
  } else if (skin.style === 'lava') {
    ctx.strokeStyle = idx % 2 === 0 ? '#ff6a1a' : '#ffd83d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, -r * 0.25);
    ctx.lineTo(0, r * 0.12);
    ctx.lineTo(r * 0.45, -r * 0.3);
    ctx.stroke();
  } else if (skin.style === 'galaxy' && idx % 2 === 0) {
    ctx.fillStyle = skin.accent;
    ctx.beginPath();
    ctx.arc(-r * 0.25, -r * 0.2, r * 0.16, 0, Math.PI * 2);
    ctx.arc(r * 0.3, r * 0.26, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin.style === 'mecha') {
    ctx.fillStyle = '#573303';
    ctx.beginPath();
    ctx.arc(0, -r * 0.55, r * 0.12, 0, Math.PI * 2);
    ctx.arc(0, r * 0.55, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
    if (idx % 3 === 0) {
      ctx.fillStyle = skin.accent;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skin.style === 'gummy' && idx % 2 === 0) {
    ctx.fillStyle = skin.belly;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin.style === 'dragon' && idx % 2 === 1) {
    ctx.fillStyle = skin.belly;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.28, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy vinyl highlight crescent
  ctx.fillStyle = skin.style === 'gummy' ? 'rgba(255,255,255,0.62)' : 'rgba(255,255,255,0.38)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.24, -r * 0.3, r * 0.35, r * 0.19, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Renders a live animated mini-snake preview inside the Customize modal!
 */
export function renderSnakePreview(
  ctx: CanvasRenderingContext2D,
  skin: ToySkin,
  hat: HatId,
  trail: TrailId,
  elapsed: number,
  w: number,
  h: number,
): void {
  ctx.clearRect(0, 0, w, h);

  // Soft sunlit playmat backdrop
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#d9f8e7');
  bg.addColorStop(1, '#eefcf4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle checker tiles
  ctx.fillStyle = 'rgba(34, 217, 123, 0.08)';
  for (let gx = 0; gx < w; gx += 32) {
    for (let gy = 0; gy < h; gy += 32) {
      if (((gx / 32 + gy / 32) & 1) === 0) ctx.fillRect(gx + 2, gy + 2, 28, 28);
    }
  }

  // Trail sparkles streaming left behind the tail
  const trailColors: Record<TrailId, [string, string]> = {
    stars: ['#ffd83d', '#ff9f1c'],
    rainbow: ['#ff5c93', '#38c7ff'],
    fire: ['#ff7b1c', '#ff2e4c'],
    frost: ['#8cf4ff', '#25a6f0'],
    bubbles: ['#8cf4ff', '#ff9ee0'],
    electric: ['#38f2ff', '#b47bff'],
  };
  const [tcA, tcB] = trailColors[trail];
  for (let i = 0; i < 8; i++) {
    const p = ((elapsed * 1.4 + i * 0.13) % 1);
    const tx = w * 0.28 - p * 82;
    const ty = h * 0.54 + Math.sin(elapsed * 4 + i * 1.7) * 14;
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.fillStyle = i % 2 === 0 ? tcA : tcB;
    ctx.strokeStyle = tcB;
    if (trail === 'bubbles') {
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tx, ty, 5 + p * 4, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(tx, ty, 4.5 * (1 - p * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Sine-wave coiled preview body
  const segCount = 11;
  const baseR = 17;
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < segCount; i++) {
    const px = w * 0.68 - i * 13.5;
    const py = h * 0.54 + Math.sin(elapsed * 4.5 - i * 0.52) * 10;
    pts.push({ x: px, y: py });
  }

  for (let i = segCount - 1; i >= 1; i--) {
    const r = baseR * (1 - (i / segCount) * 0.38);
    const ang = Math.atan2(pts[i - 1].y - pts[i].y, pts[i - 1].x - pts[i].x);
    drawStyledSegment(ctx, pts[i].x, pts[i].y, r, i, skin, elapsed, ang);
  }

  // Head
  const head = pts[0];
  const headAng = Math.atan2(pts[0].y - pts[1].y, pts[0].x - pts[1].x) * 0.35;
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(headAng);
  const hr = baseR * 1.15;
  ctx.fillStyle = skin.style === 'rainbow' ? `hsl(${(elapsed * 140) % 360}, 92%, 62%)` : skin.bodyA;
  ctx.strokeStyle = skin.outline;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, hr * 1.08, hr * 0.98, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Eyes
  const eyeX = hr * 0.26;
  const eyeY = hr * 0.45;
  const eyeR = hr * 0.34;
  for (const side of [-1, 1]) {
    ctx.fillStyle = skin.style === 'cyber' ? '#38f2ff' : skin.style === 'mecha' ? '#ff3b5c' : '#ffffff';
    ctx.strokeStyle = skin.outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(eyeX, side * eyeY, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (skin.style !== 'cyber' && skin.style !== 'mecha') {
      ctx.fillStyle = '#18222e';
      ctx.beginPath();
      ctx.arc(eyeX + eyeR * 0.25, side * eyeY, eyeR * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(eyeX + eyeR * 0.38, side * eyeY - eyeR * 0.24, eyeR * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawSnakeHat(ctx, hat, hr, elapsed, true);
  ctx.restore();
}

export class ChompRenderer {
  private readonly art = new ArtLoader<ArtKey>({
    goldenFruit: './art/golden-fruit.png',
    mysteryEgg: './art/mystery-egg.png',
    arenaTile: './art/arena-tile.png',
  });

  private tilePattern: CanvasPattern | null = null;
  private tilePatternBuilt = false;

  public render(ctx: CanvasRenderingContext2D, engine: ChompEngine, width: number, height: number): void {
    ctx.save();

    ctx.fillStyle = '#c8f0dc';
    ctx.fillRect(0, 0, width, height);

    const shake = engine.juice.getShakeOffset(16);
    const zoom = engine.cameraZoom * (1 + engine.zoomPunch);

    ctx.translate(width / 2 + shake.x, height / 2 + shake.y);
    ctx.scale(zoom, zoom);
    ctx.translate(-engine.camera.x, -engine.camera.y);

    // 1. Arena playmat floor
    this.drawArenaFloor(ctx, engine, width / zoom, height / zoom);

    // 1b. Turbo Boost Pads & King-of-the-Hill Crown Zone
    for (const pad of engine.boostPads) {
      this.drawBoostPad(ctx, pad, engine.elapsed);
    }
    if (engine.crownZone) {
      this.drawCrownZone(ctx, engine.crownZone, engine.elapsed);
    }

    // 2. Golden Apple anticipation beacon & impact shockwaves
    if (engine.goldenBeacon) {
      this.drawGoldenBeacon(ctx, engine.goldenBeacon.x, engine.goldenBeacon.y, engine.goldenBeacon.timer, engine.elapsed);
    }
    for (const sw of engine.shockwaves) {
      const t = sw.age / sw.life;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t) * 0.85;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(1.5, sw.lineWidth * (1 - t));
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, 16 + t * sw.maxRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 2b. Candy Magnet suction beams
    if (engine.suctionBeams.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      for (const b of engine.suctionBeams) {
        ctx.strokeStyle = b.color;
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(b.tx, b.ty);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Candies, loot, coins, piñatas, golden apples, mystery eggs
    const viewHalfW = (width / zoom) * 0.56 + 110;
    const viewHalfH = (height / zoom) * 0.56 + 110;
    for (let i = 0; i < engine.orbs.length; i++) {
      const o = engine.orbs[i];
      if (Math.abs(o.x - engine.camera.x) > viewHalfW || Math.abs(o.y - engine.camera.y) > viewHalfH) {
        continue;
      }
      this.drawOrb(ctx, o, engine.elapsed);
    }

    // 4. Snakes (rivals first, player on top)
    for (const s of engine.snakes) {
      if (!s.isPlayer && s.alive) this.drawSnake(ctx, engine, s);
    }
    if (engine.player?.alive) {
      this.drawSnake(ctx, engine, engine.player);
    }

    // 5. Particles & trail effects
    this.drawParticles(ctx, engine);

    // 6. Floating juice popups
    for (const p of engine.juice.popups) {
      const t = p.age / p.duration;
      const alpha = Math.max(0, 1 - Math.pow(t, 2));
      const popScale = p.scale * (t < 0.15 ? 0.7 + (t / 0.15) * 0.45 : 1.15 - t * 0.15);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.scale(popScale, popScale);
      ctx.font = '900 24px "Fredoka", "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#1b2b34';
      ctx.lineJoin = 'round';
      ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();

    // 6b. Peripheral Fever / Dash / Boost Glow & Flash
    if (engine.mode === 'playing' && engine.player?.alive) {
      const isFever =
        engine.feverTimer > 0 ||
        engine.activeMutator?.id === 'frenzy3x' ||
        engine.activeMutator?.id === 'candyRain';
      const isDash = engine.player.dashTimer > 0 || engine.player.padBoostTimer > 0;
      if (isFever || isDash || engine.player.boosting) {
        ctx.save();
        const edgeColor = isFever
          ? 'rgba(255, 198, 36, 0.28)'
          : isDash
            ? 'rgba(56, 242, 255, 0.26)'
            : 'rgba(56, 199, 255, 0.16)';
        const vig = ctx.createRadialGradient(
          width * 0.5,
          height * 0.5,
          Math.min(width, height) * 0.34,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.65,
        );
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, edgeColor);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
    }
    if (engine.screenFlash > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 248, 210, ${engine.screenFlash * 0.32})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // 7. Directional compass pointers (Golden Apple, Crown Zone, Bounty Boss) + Minimap
    if (engine.mode === 'playing' && engine.player?.alive) {
      const goldenTarget =
        engine.orbs.find((o) => o.kind === 'golden') ??
        (engine.goldenBeacon ? { x: engine.goldenBeacon.x, y: engine.goldenBeacon.y } : null);
      if (goldenTarget) {
        this.drawOffscreenIndicator(ctx, engine, goldenTarget.x, goldenTarget.y, width, height, '#ffd83d', '#7a4500');
      }
      if (engine.crownZone && !engine.crownZone.playerInside) {
        this.drawOffscreenIndicator(ctx, engine, engine.crownZone.x, engine.crownZone.y, width, height, '#ff5c93', '#5c0c2c');
      }
      this.drawMinimap(ctx, engine, width, height);
    }
  }

  private drawBoostPad(ctx: CanvasRenderingContext2D, pad: BoostPad, elapsed: number): void {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    const pulse = 1 + Math.sin(elapsed * 6) * 0.06;
    ctx.scale(pulse, pulse);

    // Outer cyan glow ring
    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, pad.radius * 1.45);
    g.addColorStop(0, 'rgba(56, 242, 255, 0.45)');
    g.addColorStop(1, 'rgba(56, 242, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, pad.radius * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Base pad disc
    ctx.fillStyle = pad.cooldown > 0 ? '#57d4ff' : '#122e3d';
    ctx.strokeStyle = '#38f2ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, pad.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Animated turbo chevrons
    ctx.rotate(pad.angle);
    ctx.strokeStyle = '#fff57a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const shift = ((elapsed * 42) % 24) - 12;
    for (let i = -1; i <= 1; i++) {
      const cx = i * 16 + shift * 0.5;
      ctx.globalAlpha = 0.85 - Math.abs(i) * 0.2;
      ctx.beginPath();
      ctx.moveTo(cx - 10, -16);
      ctx.lineTo(cx + 8, 0);
      ctx.lineTo(cx - 10, 16);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawCrownZone(ctx: CanvasRenderingContext2D, zone: CrownZone, elapsed: number): void {
    ctx.save();
    ctx.translate(zone.x, zone.y);

    // Golden spotlight fill
    const fill = ctx.createRadialGradient(0, 0, 15, 0, 0, zone.radius);
    fill.addColorStop(0, zone.playerInside ? 'rgba(255, 224, 77, 0.34)' : 'rgba(255, 210, 50, 0.2)');
    fill.addColorStop(1, 'rgba(255, 168, 30, 0.04)');
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, 0, zone.radius, 0, Math.PI * 2);
    ctx.fill();

    // Rotating dashed golden rim
    ctx.save();
    ctx.rotate(elapsed * 0.45);
    ctx.strokeStyle = zone.playerInside ? '#2ce082' : '#ffb703';
    ctx.lineWidth = 7;
    ctx.setLineDash([24, 14]);
    ctx.beginPath();
    ctx.arc(0, 0, zone.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Countdown arc
    const frac = Math.max(0, zone.remaining / zone.duration);
    ctx.strokeStyle = '#ff5c93';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, zone.radius - 10, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();

    // Center watermark label
    ctx.font = '900 22px "Fredoka", "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = zone.playerInside ? 'rgba(18, 128, 72, 0.72)' : 'rgba(150, 88, 0, 0.58)';
    ctx.fillText(`2× CROWN ZONE · ${Math.ceil(zone.remaining)}s`, 0, 0);

    ctx.restore();
  }

  private drawArenaFloor(
    ctx: CanvasRenderingContext2D,
    engine: ChompEngine,
    viewW: number,
    viewH: number,
  ): void {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 16, ARENA_RADIUS + 26, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(18, 72, 52, 0.14)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, ARENA_RADIUS, 0, Math.PI * 2);
    ctx.clip();

    const tileImg = this.art.get('arenaTile');
    if (tileImg) {
      if (!this.tilePatternBuilt) {
        this.tilePattern = ctx.createPattern(tileImg, 'repeat');
        this.tilePatternBuilt = true;
      }
      if (this.tilePattern) {
        ctx.fillStyle = this.tilePattern;
        ctx.fillRect(engine.camera.x - viewW * 0.65, engine.camera.y - viewH * 0.65, viewW * 1.3, viewH * 1.3);
      }
    } else {
      ctx.fillStyle = '#eefcf3';
      ctx.fillRect(engine.camera.x - viewW * 0.65, engine.camera.y - viewH * 0.65, viewW * 1.3, viewH * 1.3);

      const tile = 96;
      const startX = Math.floor((engine.camera.x - viewW * 0.6) / tile) * tile;
      const endX = engine.camera.x + viewW * 0.6 + tile;
      const startY = Math.floor((engine.camera.y - viewH * 0.6) / tile) * tile;
      const endY = engine.camera.y + viewH * 0.6 + tile;

      for (let gx = startX; gx <= endX; gx += tile) {
        for (let gy = startY; gy <= endY; gy += tile) {
          const checker = (Math.floor(gx / tile) + Math.floor(gy / tile)) & 1;
          ctx.fillStyle = checker ? '#e2f7ea' : '#f4fff7';
          ctx.beginPath();
          ctx.roundRect(gx + 4, gy + 4, tile - 8, tile - 8, 16);
          ctx.fill();
          if (((gx * 7 + gy * 13) & 3) === 0) {
            ctx.fillStyle = 'rgba(42, 199, 128, 0.14)';
            ctx.beginPath();
            ctx.arc(gx + tile * 0.5, gy + tile * 0.5, 5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // Center crown arena emblem
    ctx.fillStyle = 'rgba(255, 196, 36, 0.12)';
    ctx.beginPath();
    ctx.arc(0, 0, 150, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 196, 36, 0.28)';
    ctx.lineWidth = 6;
    ctx.setLineDash([18, 14]);
    ctx.stroke();
    ctx.setLineDash([]);

    const warnGrad = ctx.createRadialGradient(0, 0, ARENA_RADIUS - 180, 0, 0, ARENA_RADIUS);
    warnGrad.addColorStop(0, 'rgba(255, 89, 120, 0)');
    warnGrad.addColorStop(1, 'rgba(255, 89, 120, 0.24)');
    ctx.fillStyle = warnGrad;
    ctx.fillRect(-ARENA_RADIUS, -ARENA_RADIUS, ARENA_RADIUS * 2, ARENA_RADIUS * 2);
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, ARENA_RADIUS + 10, 0, Math.PI * 2);
    ctx.lineWidth = 22;
    ctx.strokeStyle = '#ff5978';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, ARENA_RADIUS + 10, 0, Math.PI * 2);
    ctx.lineWidth = 22;
    ctx.strokeStyle = '#ffffff';
    ctx.setLineDash([34, 34]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(0, 0, ARENA_RADIUS + 21, 0, Math.PI * 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#751c33';
    ctx.stroke();
    ctx.restore();
  }

  private drawGoldenBeacon(ctx: CanvasRenderingContext2D, x: number, y: number, timer: number, elapsed: number): void {
    const progress = 1 - Math.max(0, timer / 3);
    ctx.save();
    ctx.translate(x, y);
    for (let i = 0; i < 2; i++) {
      const wave = (elapsed * 1.4 + i * 0.5) % 1;
      ctx.beginPath();
      ctx.arc(0, 0, 22 + wave * 64, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 200, 30, ${(1 - wave) * 0.85})`;
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 28, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    ctx.strokeStyle = '#ff9f1c';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.font = '900 18px "Fredoka", "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#7a4500';
    ctx.fillText(`${Math.ceil(timer)}`, 0, 1);
    ctx.restore();
  }

  private drawOrb(ctx: CanvasRenderingContext2D, o: CandyOrb, elapsed: number): void {
    const bob = Math.sin(o.pulse) * 2.4;
    ctx.save();
    ctx.translate(o.x, o.y + bob);

    if (o.kind === 'coin') {
      const spinX = 0.62 + Math.abs(Math.cos(elapsed * 5 + o.id)) * 0.38;
      ctx.scale(spinX, 1);
      ctx.fillStyle = '#ffb703';
      ctx.strokeStyle = '#6b3a00';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, o.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe966';
      ctx.beginPath();
      ctx.arc(0, 0, o.radius * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8f4d00';
      ctx.font = '900 12px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 1);
      ctx.restore();
      return;
    }

    if (o.kind === 'pinata') {
      const wobble = Math.sin(elapsed * 8 + o.id) * 0.14;
      ctx.rotate(wobble);
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, o.radius * 2);
      g.addColorStop(0, 'rgba(255, 92, 147, 0.55)');
      g.addColorStop(1, 'rgba(255, 92, 147, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, o.radius * 2, 0, Math.PI * 2);
      ctx.fill();

      // Chunky festive 6-point candy star piñata
      ctx.fillStyle = '#ff5c93';
      ctx.strokeStyle = '#4a0b2c';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const rad = i % 2 === 0 ? o.radius * 1.15 : o.radius * 0.62;
        const a = (i * Math.PI) / 6;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd83d';
      ctx.beginPath();
      ctx.arc(0, 0, o.radius * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4a0b2c';
      ctx.font = '900 13px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', 0, 1);
      ctx.restore();
      return;
    }

    if (o.kind === 'golden') {
      const sprite = this.art.get('goldenFruit');
      const glowR = o.radius * 2.15 + Math.sin(elapsed * 8) * 4;
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, glowR);
      g.addColorStop(0, 'rgba(255, 228, 77, 0.85)');
      g.addColorStop(1, 'rgba(255, 210, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, glowR, 0, Math.PI * 2);
      ctx.fill();

      if (sprite) {
        const size = o.radius * 3.1;
        ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      } else {
        ctx.fillStyle = '#ffd633';
        ctx.strokeStyle = '#7a4700';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 2, o.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (o.kind === 'egg') {
      const wobble = Math.sin(elapsed * 7 + o.id) * 0.16;
      ctx.rotate(wobble);
      const sprite = this.art.get('mysteryEgg');
      const g = ctx.createRadialGradient(0, 0, 5, 0, 0, o.radius * 1.9);
      g.addColorStop(0, 'rgba(199, 125, 255, 0.55)');
      g.addColorStop(1, 'rgba(199, 125, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, o.radius * 1.9, 0, Math.PI * 2);
      ctx.fill();

      if (sprite) {
        const size = o.radius * 2.9;
        ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      } else {
        ctx.fillStyle = '#fff5fb';
        ctx.strokeStyle = '#5a2185';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, o.radius * 0.82, o.radius * 1.05, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    const r = o.radius + Math.sin(o.pulse) * 0.9;
    if (o.kind === 'loot') {
      ctx.fillStyle = 'rgba(255, 240, 130, 0.38)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = o.color;
    ctx.strokeStyle = 'rgba(24, 34, 46, 0.72)';
    ctx.lineWidth = o.kind === 'loot' ? 2.6 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.beginPath();
    ctx.arc(-r * 0.32, -r * 0.32, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawSnake(ctx: CanvasRenderingContext2D, engine: ChompEngine, s: Snake): void {
    const baseR = engine.massToRadius(s.mass);
    const isGhost = s.isPlayer && engine.activeMutator?.id === 'ghost';
    const isFever = s.isPlayer && engine.feverTimer > 0;
    const invulnBlink = s.invulnTimer > 0 && Math.floor(engine.elapsed * 14) % 2 === 0;

    ctx.save();
    if (isGhost) ctx.globalAlpha = 0.62;
    else if (invulnBlink) ctx.globalAlpha = 0.78;

    // 1. Ground shadow
    ctx.fillStyle = 'rgba(15, 58, 42, 0.15)';
    for (let i = s.segments.length - 1; i >= 0; i -= 2) {
      const seg = s.segments[i];
      const t = i / Math.max(1, s.segments.length - 1);
      const r = baseR * (1 - t * 0.35);
      ctx.beginPath();
      ctx.arc(seg.x, seg.y + 7, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Aura along body (Boss fiery aura, Fever rainbow-gold aura, Dash cyan aura, Boost glow)
    if (s.boosting || s.isBoss || isFever) {
      ctx.save();
      ctx.strokeStyle =
        s.dashTimer > 0
          ? 'rgba(56, 242, 255, 0.65)'
          : isFever
            ? `hsla(${(engine.elapsed * 260) % 360}, 95%, 62%, 0.55)`
            : s.isBoss
              ? 'rgba(255, 66, 98, 0.38)'
              : 'rgba(255, 232, 94, 0.48)';
      ctx.lineCap = 'round';
      ctx.lineWidth = baseR * (s.dashTimer > 0 || isFever ? 2.8 : 2.5);
      ctx.beginPath();
      for (let i = 0; i < s.segments.length; i += 2) {
        const seg = s.segments[i];
        if (i === 0) ctx.moveTo(seg.x, seg.y);
        else ctx.lineTo(seg.x, seg.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 3. Styled Body Segments
    for (let i = s.segments.length - 1; i >= 1; i--) {
      const seg = s.segments[i];
      const prev = s.segments[i - 1];
      const t = i / Math.max(1, s.segments.length - 1);
      const r = baseR * (1 - t * 0.38);
      const ang = Math.atan2(prev.y - seg.y, prev.x - seg.x);
      drawStyledSegment(ctx, seg.x, seg.y, r, i, s.skin, engine.elapsed, ang);
    }

    // 4. Expressive Head + Equippable Hat Accessory!
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    if (s.isPlayer && engine.eatPulse > 0.02) {
      const sq = 1 + engine.eatPulse * 0.22;
      ctx.scale(sq, 1 / Math.sqrt(sq));
    }

    const hr = baseR * 1.15;
    const chompOpen = s.chompTimer > 0 ? Math.sin((s.chompTimer / 0.22) * Math.PI) : 0;

    if (chompOpen > 0.08) {
      ctx.fillStyle = '#7a1936';
      ctx.strokeStyle = s.skin.outline;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(hr * 0.62, 0, hr * 0.45 * chompOpen, hr * 0.58 * chompOpen, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff7fa3';
      ctx.beginPath();
      ctx.ellipse(hr * 0.55, 0, hr * 0.22 * chompOpen, hr * 0.26 * chompOpen, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const headFill =
      s.skin.style === 'rainbow' ? `hsl(${(engine.elapsed * 140) % 360}, 92%, 62%)` : s.skin.bodyA;
    ctx.fillStyle = headFill;
    ctx.strokeStyle = s.skin.outline;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, hr * 1.08, hr * 0.98, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Forehead highlight
    ctx.fillStyle = 'rgba(255,255,255,0.44)';
    ctx.beginPath();
    ctx.ellipse(-hr * 0.1, -hr * 0.42, hr * 0.42, hr * 0.2, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Rosy cheeks
    ctx.fillStyle = s.skin.cheek;
    ctx.globalAlpha *= 0.65;
    ctx.beginPath();
    ctx.arc(hr * 0.36, -hr * 0.58, hr * 0.2, 0, Math.PI * 2);
    ctx.arc(hr * 0.36, hr * 0.58, hr * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = isGhost ? 0.62 : invulnBlink ? 0.78 : 1;

    // Expressive eyes (widen on boost/dash, glowing visor on Cyber/Mecha!)
    const eyeX = hr * 0.26;
    const eyeY = hr * 0.46;
    const eyeR = hr * (s.boosting ? 0.39 : 0.35);
    for (const side of [-1, 1]) {
      ctx.fillStyle =
        s.skin.style === 'cyber'
          ? '#38f2ff'
          : s.skin.style === 'mecha' || s.skin.style === 'lava'
            ? '#ff4d2e'
            : '#ffffff';
      ctx.strokeStyle = s.skin.outline;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(eyeX, side * eyeY, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (s.skin.style !== 'cyber') {
        ctx.fillStyle = '#18222e';
        ctx.beginPath();
        ctx.arc(eyeX + eyeR * 0.28, side * eyeY, eyeR * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(eyeX + eyeR * 0.42, side * eyeY - eyeR * 0.24, eyeR * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Fierce eyebrows on Boss or aggressive Hunter rivals
    if (s.isBoss || s.archetype === 'hunter') {
      ctx.strokeStyle = s.skin.outline;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(eyeX + eyeR * 0.4, -eyeY + eyeR * 0.5);
      ctx.lineTo(eyeX - eyeR * 0.4, -eyeY - eyeR * 0.7);
      ctx.moveTo(eyeX + eyeR * 0.4, eyeY - eyeR * 0.5);
      ctx.lineTo(eyeX - eyeR * 0.4, eyeY + eyeR * 0.7);
      ctx.stroke();
    }

    // Render equipped Hat Accessory (or automatic #1 Leader Crown if wearing 'none'!)
    const effectiveHat: HatId = s.hat !== 'none' ? s.hat : s.id === engine.leaderId ? 'crown' : 'none';
    drawSnakeHat(ctx, effectiveHat, hr, engine.elapsed, s.boosting);

    ctx.restore();

    // 5. Crisp Nameplate + Boss Bounty Pill
    ctx.font = '800 13px "Fredoka", "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(22, 34, 46, 0.88)';
    const label = s.isBoss
      ? `BOUNTY +${s.bountyCoins}c · ${s.name}`
      : s.id === engine.leaderId
        ? `#1 ${s.name}`
        : s.name;
    ctx.strokeText(label, s.x, s.y - baseR - 12);
    ctx.fillStyle = s.isBoss ? '#ff6b8b' : s.isPlayer ? '#fff46b' : '#ffffff';
    ctx.fillText(label, s.x, s.y - baseR - 12);

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, engine: ChompEngine): void {
    for (const p of engine.particles) {
      const alpha = Math.max(0, 1 - p.age / p.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      if (p.shape === 'streak') {
        const spd = Math.hypot(p.vx, p.vy);
        ctx.rotate(Math.atan2(p.vy, p.vx) - p.rot);
        ctx.fillRect(-Math.min(18, spd * 0.055), -p.radius * 0.35, Math.min(36, spd * 0.11 + 6), p.radius * 0.7);
      } else if (p.shape === 'bubble') {
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(-p.radius * 0.3, -p.radius * 0.3, p.radius * 0.26, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'diamond') {
        ctx.beginPath();
        ctx.moveTo(0, -p.radius * 1.3);
        ctx.lineTo(p.radius * 0.9, 0);
        ctx.lineTo(0, p.radius * 1.3);
        ctx.lineTo(-p.radius * 0.9, 0);
        ctx.closePath();
        ctx.fill();
      } else if (p.shape === 'bolt') {
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-p.radius, -p.radius * 0.6);
        ctx.lineTo(0, -p.radius * 0.1);
        ctx.lineTo(-p.radius * 0.25, p.radius * 0.2);
        ctx.lineTo(p.radius, p.radius * 0.7);
        ctx.stroke();
      } else if (p.shape === 'rect') {
        ctx.fillRect(-p.radius, -p.radius * 0.6, p.radius * 2, p.radius * 1.2);
      } else if (p.shape === 'star') {
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 === 0 ? p.radius * 1.3 : p.radius * 0.5;
          const a = (i * Math.PI) / 4;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawOffscreenIndicator(
    ctx: CanvasRenderingContext2D,
    engine: ChompEngine,
    tx: number,
    ty: number,
    width: number,
    height: number,
    fill: string,
    stroke: string,
  ): void {
    const sx = (tx - engine.camera.x) * engine.cameraZoom + width / 2;
    const sy = (ty - engine.camera.y) * engine.cameraZoom + height / 2;
    if (sx > 44 && sx < width - 44 && sy > 44 && sy < height - 44) return;

    const angle = Math.atan2(ty - engine.camera.y, tx - engine.camera.x);
    const pad = 46;
    const rx = width / 2 - pad;
    const ry = height / 2 - pad;
    const ix = width / 2 + Math.cos(angle) * Math.min(rx, ry * 1.25);
    const iy = height / 2 + Math.sin(angle) * Math.min(ry, rx * 0.85);

    ctx.save();
    ctx.translate(Math.max(pad, Math.min(width - pad, ix)), Math.max(96, Math.min(height - pad, iy)));
    ctx.rotate(angle);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawMinimap(ctx: CanvasRenderingContext2D, engine: ChompEngine, width: number, height: number): void {
    const r = Math.min(58, Math.max(42, Math.min(width, height) * 0.085));
    const cx = width - r - 18;
    const cy = height - r - 18;
    const scale = (r - 6) / ARENA_RADIUS;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20, 44, 38, 0.58)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.stroke();

    // Crown Zone on minimap
    if (engine.crownZone) {
      ctx.strokeStyle = '#ffd83d';
      ctx.fillStyle = 'rgba(255, 216, 61, 0.25)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx + engine.crownZone.x * scale, cy + engine.crownZone.y * scale, engine.crownZone.radius * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Boost pads
    ctx.fillStyle = 'rgba(56, 242, 255, 0.65)';
    for (const pad of engine.boostPads) {
      ctx.beginPath();
      ctx.arc(cx + pad.x * scale, cy + pad.y * scale, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Golden Apple, Eggs, Piñatas
    for (const o of engine.orbs) {
      if (o.kind !== 'golden' && o.kind !== 'egg' && o.kind !== 'pinata') continue;
      ctx.fillStyle = o.kind === 'golden' ? '#ffd83d' : o.kind === 'pinata' ? '#ff5c93' : '#d68fff';
      ctx.beginPath();
      ctx.arc(cx + o.x * scale, cy + o.y * scale, o.kind === 'golden' ? 4.2 : 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Snakes (Player = bright green, Boss = pulsing red-gold, Leader = gold)
    for (const s of engine.snakes) {
      if (!s.alive) continue;
      ctx.fillStyle = s.isPlayer
        ? '#38ff9c'
        : s.isBoss
          ? '#ff3b6b'
          : s.id === engine.leaderId
            ? '#ffd83d'
            : 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(cx + s.x * scale, cy + s.y * scale, s.isPlayer || s.isBoss ? 4.4 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
