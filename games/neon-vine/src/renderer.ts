import { ArtLoader } from '../../../shared/artLoader';
import { GRID_COLS, GRID_ROWS } from './config';
import type { GridItem, GridPt, NeonVineEngine } from './engine';

type NeonArtKey = 'head' | 'lotusFruit' | 'glitchPod' | 'arenaTile';

interface AmbientMote {
  x: number; // 0..1 normalized
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
  color: string;
}

export class NeonVineRenderer {
  private readonly art = new ArtLoader<NeonArtKey>({
    head: './art/snake-head.png',
    lotusFruit: './art/lotus-fruit.png',
    glitchPod: './art/glitch-pod.png',
    arenaTile: './art/arena-tile.png',
  });

  private tilePattern: CanvasPattern | null = null;
  private tilePatternBuilt = false;
  private readonly motes: AmbientMote[] = [];

  constructor() {
    const cols = ['#30ff9f', '#5bf7ff', '#ff5eb5', '#ffd84d'];
    for (let i = 0; i < 28; i++) {
      this.motes.push({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.015,
        vy: -0.008 - Math.random() * 0.014,
        r: 1.4 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2,
        color: cols[i % cols.length],
      });
    }
  }

  public render(ctx: CanvasRenderingContext2D, engine: NeonVineEngine, width: number, height: number): void {
    // Deep cyber-botanical twilight backdrop
    const bgGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      40,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.85,
    );
    bgGrad.addColorStop(0, '#0b212b');
    bgGrad.addColorStop(1, '#03080d');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Ambient drifting bioluminescent greenhouse fireflies (depth & atmosphere!)
    this.drawAmbientMotes(ctx, width, height, engine.elapsed);

    // Responsive board layout
    const isTouchOrPortrait =
      window.matchMedia('(pointer: coarse)').matches ||
      (navigator.maxTouchPoints > 0 && width <= 760) ||
      (width <= 680 && height > width);
    const padX = Math.max(12, width * 0.035);
    const padTop = height > width ? 112 : 78;
    const padBottom = isTouchOrPortrait ? 168 : 26;
    const availW = Math.max(160, width - padX * 2);
    const availH = Math.max(160, height - padTop - padBottom);
    const cell = Math.floor(Math.min(availW / GRID_COLS, availH / GRID_ROWS));
    const boardW = cell * GRID_COLS;
    const boardH = cell * GRID_ROWS;
    const ox = Math.floor((width - boardW) / 2);
    const oy = Math.floor(padTop + (availH - boardH) / 2);

    const shake = engine.juice.getShakeOffset(12);
    const punch = 1 + engine.zoomPunch;

    ctx.save();
    ctx.translate(ox + boardW / 2 + shake.x, oy + boardH / 2 + shake.y);
    ctx.scale(punch, punch);
    ctx.translate(-boardW / 2, -boardH / 2);

    // 1. Reactive Spring-Mass Neon Grid & glowing circuit border
    this.drawReactiveBoard(ctx, engine, boardW, boardH, cell);

    // 2. Quantum Warp Gates
    for (const p of engine.portals) {
      this.drawPortal(ctx, p.a, p.color, cell, engine.elapsed);
      this.drawPortal(ctx, p.b, p.color, cell, engine.elapsed + 1.5);
    }

    // 3. Laser-Thorn Buds
    for (const th of engine.thorns) {
      this.drawThorn(ctx, th.x, th.y, th.warmup, cell, engine.elapsed);
    }

    // 4. Golden Lotus anticipation telegraph
    if (engine.goldenTelegraph) {
      this.drawGoldenTelegraph(
        ctx,
        engine.goldenTelegraph.x,
        engine.goldenTelegraph.y,
        engine.goldenTelegraph.timer,
        cell,
        engine.elapsed,
      );
    }

    // 5. Expanding bloom ripples
    for (const r of engine.rings) {
      const t = r.age / r.life;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t) * 0.78;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(1.5, (1 - t) * 4.5);
      ctx.beginPath();
      ctx.arc(r.x * cell, r.y * cell, (0.35 + t * r.maxRadius) * cell, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Items
    for (const item of engine.items) {
      this.drawItem(ctx, item, cell, engine.elapsed);
    }

    // 6b. Overclock / Phase ghost afterimages
    for (const af of engine.afterimages) {
      const a = Math.max(0, 1 - af.age / af.life) * 0.42;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate((af.x + 0.5) * cell, (af.y + 0.5) * cell);
      ctx.rotate(af.angle);
      ctx.fillStyle = af.color;
      ctx.shadowColor = af.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.ellipse(0, 0, cell * 0.46, cell * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 7. Continuous Connected Tapered Bioluminescent Vine Serpent!
    this.drawContinuousVine(ctx, engine, cell);

    // 8. Velocity-streaked neon pollen sparks
    for (const p of engine.particles) {
      const alpha = Math.max(0, 1 - p.age / p.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = p.color;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      const spd = Math.hypot(p.vx, p.vy);
      if (spd > 2.2) {
        const ang = Math.atan2(p.vy, p.vx);
        const len = Math.min(cell * 0.55, spd * 0.06 * cell);
        ctx.lineWidth = Math.max(2, p.radius * cell * 1.15);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x * cell - Math.cos(ang) * len, p.y * cell - Math.sin(ang) * len);
        ctx.lineTo(p.x * cell, p.y * cell);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(p.x * cell, p.y * cell, Math.max(2, p.radius * cell), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 9. World-space popups
    for (const pop of engine.popups) {
      const t = pop.age / pop.duration;
      const alpha = Math.max(0, 1 - t * t);
      const px = Math.max(54, Math.min(boardW - 54, (pop.x + 0.5) * cell));
      const py = Math.max(18, (pop.y + 0.5) * cell);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(15 * pop.scale)}px "Orbitron", "Chakra Petch", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(4, 12, 18, 0.92)';
      ctx.strokeText(pop.text, px, py);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, px, py);
      ctx.restore();
    }

    ctx.restore();

    // 10. Peripheral Overbloom Fever / Overclock Glow & Impact Flash
    if (
      engine.mode === 'playing' &&
      (engine.combo >= 5 || engine.overclockHeld || engine.activeBuff?.id === 'overbloom3x')
    ) {
      ctx.save();
      const edgeCol =
        engine.overclockHeld || engine.activeBuff?.id === 'overbloom3x'
          ? 'rgba(255, 216, 77, 0.22)'
          : 'rgba(255, 79, 216, 0.18)';
      const vig = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        Math.min(width, height) * 0.36,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.68,
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, edgeCol);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
    if (engine.screenFlash > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(91, 247, 255, ${engine.screenFlash * 0.22})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  private drawAmbientMotes(ctx: CanvasRenderingContext2D, width: number, height: number, elapsed: number): void {
    ctx.save();
    for (const m of this.motes) {
      const mx = ((m.x + elapsed * m.vx) % 1 + 1) % 1;
      const my = ((m.y + elapsed * m.vy) % 1 + 1) % 1;
      const alpha = 0.14 + Math.sin(elapsed * 2.1 + m.phase) * 0.1;
      ctx.globalAlpha = Math.max(0.03, alpha);
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(mx * width, my * height, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawReactiveBoard(
    ctx: CanvasRenderingContext2D,
    engine: NeonVineEngine,
    boardW: number,
    boardH: number,
    cell: number,
  ): void {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, boardW, boardH, 14);
    ctx.clip();

    const tileImg = this.art.get('arenaTile');
    if (tileImg) {
      if (!this.tilePatternBuilt) {
        this.tilePattern = ctx.createPattern(tileImg, 'repeat');
        this.tilePatternBuilt = true;
      }
      if (this.tilePattern) {
        ctx.fillStyle = this.tilePattern;
        ctx.fillRect(0, 0, boardW, boardH);
      }
    } else {
      ctx.fillStyle = '#06121a';
      ctx.fillRect(0, 0, boardW, boardH);

      for (let x = 0; x < GRID_COLS; x++) {
        for (let y = 0; y < GRID_ROWS; y++) {
          if ((x + y) % 2 === 0) {
            ctx.fillStyle = 'rgba(26, 230, 138, 0.025)';
            ctx.fillRect(x * cell, y * cell, cell, cell);
          }
        }
      }
    }

    // Geometry Wars reactive warped grid lines!
    const stride = GRID_COLS + 1;
    const nodes = engine.gridNodes;
    ctx.strokeStyle = 'rgba(48, 255, 159, 0.11)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let y = 1; y < GRID_ROWS; y++) {
      for (let x = 0; x <= GRID_COLS; x++) {
        const n = nodes[y * stride + x];
        const px = (n.ox + n.dx) * cell;
        const py = (n.oy + n.dy) * cell;
        if (x === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    }
    for (let x = 1; x < GRID_COLS; x++) {
      for (let y = 0; y <= GRID_ROWS; y++) {
        const n = nodes[y * stride + x];
        const px = (n.ox + n.dx) * cell;
        const py = (n.oy + n.dy) * cell;
        if (y === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    }
    ctx.stroke();

    // Glowing intersection nodes brighten when displaced by impulses!
    for (let y = 2; y < GRID_ROWS; y += 2) {
      for (let x = 2; x < GRID_COLS; x += 2) {
        const n = nodes[y * stride + x];
        const disp = Math.hypot(n.dx, n.dy);
        if (disp > 0.04 || (x % 4 === 0 && y % 4 === 0)) {
          const px = (n.ox + n.dx) * cell;
          const py = (n.oy + n.dy) * cell;
          ctx.fillStyle = disp > 0.08 ? 'rgba(91, 247, 255, 0.65)' : 'rgba(91, 247, 255, 0.16)';
          ctx.beginPath();
          ctx.arc(px, py, Math.min(4.2, 2 + disp * 6), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();

    const isPhase = engine.activeBuff?.id === 'phase' || engine.shieldInvuln > 0;
    const rimColor =
      engine.coyoteTimer > 0
        ? '#ff3d6e'
        : isPhase
          ? '#c270ff'
          : engine.overclockHeld && engine.mode === 'playing'
            ? '#ffd84d'
            : '#30ff9f';

    ctx.save();
    ctx.strokeStyle = rimColor;
    ctx.shadowColor = rimColor;
    ctx.shadowBlur = engine.coyoteTimer > 0 ? 22 : 16;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-1.5, -1.5, boardW + 3, boardH + 3, 15);
    ctx.stroke();
    ctx.restore();
  }

  private drawPortal(
    ctx: CanvasRenderingContext2D,
    pt: GridPt,
    color: string,
    cell: number,
    elapsed: number,
  ): void {
    const cx = (pt.x + 0.5) * cell;
    const cy = (pt.y + 0.5) * cell;
    const r = cell * 0.44;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(elapsed * 2.6);
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.lineWidth = 3;
    ctx.setLineDash([r * 0.9, r * 0.45]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.28 + Math.sin(elapsed * 6) * 0.12;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawThorn(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    warmup: number,
    cell: number,
    elapsed: number,
  ): void {
    const cx = (gx + 0.5) * cell;
    const cy = (gy + 0.5) * cell;
    ctx.save();
    ctx.translate(cx, cy);

    if (warmup > 0) {
      const pulse = 0.4 + Math.sin(elapsed * 16) * 0.35;
      ctx.strokeStyle = `rgba(255, 61, 110, ${pulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, cell * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = `900 ${Math.max(10, Math.floor(cell * 0.44))}px sans-serif`;
      ctx.fillStyle = '#ff6b8f';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, 1);
    } else {
      ctx.rotate(elapsed * 1.4);
      ctx.fillStyle = '#ff2a63';
      ctx.strokeStyle = '#ff9bb7';
      ctx.shadowColor = '#ff2a63';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2;
      const outer = cell * 0.44;
      const inner = cell * 0.2;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const rad = i % 2 === 0 ? outer : inner;
        const a = (i * Math.PI) / 6;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawGoldenTelegraph(
    ctx: CanvasRenderingContext2D,
    gx: number,
    gy: number,
    timer: number,
    cell: number,
    elapsed: number,
  ): void {
    const cx = (gx + 0.5) * cell;
    const cy = (gy + 0.5) * cell;
    const prog = 1 - Math.max(0, timer / 2.4);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = '#ffd84d';
    ctx.shadowColor = '#ffd84d';
    ctx.shadowBlur = 14;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, cell * (0.48 + Math.sin(elapsed * 12) * 0.08), -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawItem(ctx: CanvasRenderingContext2D, item: GridItem, cell: number, elapsed: number): void {
    const cx = (item.x + 0.5) * cell;
    const cy = (item.y + 0.5) * cell;
    const pulse = 1 + Math.sin(elapsed * 6 + item.x + item.y) * 0.1;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);

    if (item.kind === 'pod') {
      const sprite = this.art.get('glitchPod');
      ctx.shadowColor = '#c270ff';
      ctx.shadowBlur = 18;
      if (sprite) {
        const s = cell * 1.18;
        ctx.drawImage(sprite, -s / 2, -s / 2, s, s);
      } else {
        ctx.rotate(elapsed * 2.2);
        ctx.fillStyle = '#c270ff';
        ctx.strokeStyle = '#5bf7ff';
        ctx.lineWidth = 2.5;
        const r = cell * 0.38;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    const isGolden = item.kind === 'golden';
    const sprite = this.art.get('lotusFruit');
    const primary = isGolden ? '#ffd84d' : '#ff4fd8';
    ctx.shadowColor = primary;
    ctx.shadowBlur = isGolden ? 22 : 16;

    if (sprite && !isGolden) {
      const s = cell * 1.15;
      ctx.drawImage(sprite, -s / 2, -s / 2, s, s);
    } else {
      const petalR = cell * (isGolden ? 0.32 : 0.25);
      ctx.fillStyle = primary;
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 + elapsed * (isGolden ? 1.8 : 0.7);
        ctx.beginPath();
        ctx.ellipse(
          Math.cos(a) * petalR * 0.75,
          Math.sin(a) * petalR * 0.75,
          petalR * 0.8,
          petalR * 0.42,
          a,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.fillStyle = isGolden ? '#ffffff' : '#70f8ff';
      ctx.beginPath();
      ctx.arc(0, 0, cell * (isGolden ? 0.18 : 0.14), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /**
   * Continuous smooth glowing cyber-botanical vine ribbon (replaces disconnected dots!).
   * Automatically splits across warp-portal / phase-wrap jumps so there are zero glitch lines.
   */
  private drawContinuousVine(ctx: CanvasRenderingContext2D, engine: NeonVineEngine, cell: number): void {
    const skin = engine.getSkin();
    const alpha = engine.getInterpolationAlpha();
    const isPhase = engine.activeBuff?.id === 'phase' || engine.shieldInvuln > 0;

    const pts: Array<{ x: number; y: number; segIdx: number }> = [];
    for (let i = 0; i < engine.body.length; i++) {
      const cur = engine.body[i];
      const prev = engine.prevBody[i] ?? cur;
      const jump = Math.abs(cur.x - prev.x) > 1.5 || Math.abs(cur.y - prev.y) > 1.5;
      const ix = jump ? cur.x : prev.x + (cur.x - prev.x) * alpha;
      const iy = jump ? cur.y : prev.y + (cur.y - prev.y) * alpha;
      pts.push({ x: (ix + 0.5) * cell, y: (iy + 0.5) * cell, segIdx: i });
    }
    if (pts.length === 0) return;

    ctx.save();
    if (isPhase) ctx.globalAlpha = 0.7;

    // 1. Continuous tapered vine ribbon segments (drawn tail -> head)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = pts.length - 1; i >= 1; i--) {
      const a = pts[i];
      const b = pts[i - 1];
      if (Math.hypot(b.x - a.x, b.y - a.y) > cell * 1.9) continue; // split across portal warp

      const t = i / Math.max(1, pts.length - 1);
      let pulseBoost = 0;
      let pulseColor: string | null = null;
      for (const sp of engine.spinePulses) {
        const d = Math.abs(i - sp.pos);
        if (d < 2.4) {
          const boost = 1 - d / 2.4;
          if (boost > pulseBoost) {
            pulseBoost = boost;
            pulseColor = sp.color;
          }
        }
      }

      const w = cell * (0.74 - t * 0.34) * (1 + pulseBoost * 0.28);

      // Pass A: Soft outer bioluminescent bloom halo
      ctx.strokeStyle = pulseColor ?? (isPhase ? '#c270ff' : skin.glow);
      ctx.lineWidth = w * 1.55;
      ctx.globalAlpha = (isPhase ? 0.22 : 0.28) + pulseBoost * 0.22;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Pass B: Solid tapered vine stem
      ctx.globalAlpha = isPhase ? 0.76 : 0.98;
      ctx.strokeStyle = pulseColor && pulseBoost > 0.4 ? pulseColor : i % 2 === 0 ? skin.bodyStart : skin.bodyEnd;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Pass C: Luminous inner circuit core vein
      ctx.strokeStyle = pulseBoost > 0.25 ? '#ffffff' : 'rgba(215, 255, 245, 0.55)';
      ctx.lineWidth = Math.max(2, w * 0.24);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Organic glowing side leaf-petals sprouting along alternating nodes
      if (i % 2 === 1) {
        const segAngle = Math.atan2(b.y - a.y, b.x - a.x);
        const side = i % 4 === 1 ? 1 : -1;
        ctx.save();
        ctx.translate((a.x + b.x) * 0.5, (a.y + b.y) * 0.5);
        ctx.rotate(segAngle + side * 1.08);
        ctx.fillStyle = skin.petal;
        ctx.shadowColor = skin.petal;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.ellipse(w * 0.62, 0, w * 0.42, w * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 2. Diegetic Combo Decay Ring RIGHT around the serpent head (eyes stay on the action!)
    const head = pts[0];
    if (engine.mode === 'playing' && engine.combo >= 2 && engine.comboTimer > 0) {
      const frac = Math.max(0, Math.min(1, engine.comboTimer / engine.comboDuration));
      const ringColor =
        frac < 0.25
          ? '#ff3d6e'
          : engine.combo >= 7
            ? '#ffd84d'
            : engine.combo >= 4
              ? '#ff4fd8'
              : '#5bf7ff';
      ctx.save();
      ctx.strokeStyle = ringColor;
      ctx.shadowColor = ringColor;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(head.x, head.y, cell * 0.68, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Cyber-Botanical Serpent Head (with squash-and-stretch eat spring)
    const headAngle = Math.atan2(engine.dir.y, engine.dir.x);
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(headAngle);
    if (engine.eatPulse > 0.02) {
      const sq = 1 + engine.eatPulse * 0.26;
      ctx.scale(sq, 1 / Math.sqrt(sq));
    }

    const headSprite = this.art.get('head');
    if (headSprite && skin.id === 'emerald-circuit') {
      const size = cell * 1.42;
      ctx.shadowColor = skin.glow;
      ctx.shadowBlur = 14;
      ctx.drawImage(headSprite, -size * 0.48, -size * 0.5, size, size);
    } else {
      const hr = cell * 0.52;
      ctx.shadowColor = isPhase ? '#c270ff' : skin.head;
      ctx.shadowBlur = 18;

      // Glowing cyber-petal crest
      ctx.fillStyle = skin.petal;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(-hr * 0.32, side * hr * 0.68, hr * 0.58, hr * 0.25, side * -0.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sleek tapered botanical head
      ctx.fillStyle = skin.head;
      ctx.strokeStyle = '#04121a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(hr * 0.1, 0, hr * 1.15, hr * 0.86, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bioluminescent visor eyes
      ctx.fillStyle = skin.visor;
      ctx.shadowColor = skin.visor;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.ellipse(hr * 0.4, -hr * 0.35, hr * 0.3, hr * 0.16, 0.25, 0, Math.PI * 2);
      ctx.ellipse(hr * 0.4, hr * 0.35, hr * 0.3, hr * 0.16, -0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Coyote Grace nose danger-spark warning!
    if (engine.coyoteTimer > 0) {
      ctx.fillStyle = '#ff3d6e';
      ctx.shadowColor = '#ff3d6e';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(cell * 0.6, 0, cell * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (engine.shieldsRemaining > 0 && engine.mode === 'playing') {
      ctx.save();
      ctx.strokeStyle = '#5bf7ff';
      ctx.shadowColor = '#5bf7ff';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(head.x, head.y, cell * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }
}
