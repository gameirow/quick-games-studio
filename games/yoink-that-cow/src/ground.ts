import * as THREE from 'three';
import { FIELD } from './tuning.ts';

const { smoothstep } = THREE.MathUtils;
/** Height of the field: flat by the pen, gently rolling further out, with a low rim that hides its far edge. */
export function groundY(x: number, z: number): number {
  const r = Math.hypot(x, z), roll = smoothstep(-z, 26, 60) * (Math.sin(x * 0.07 + 1) * 0.7 + Math.sin(z * 0.06 + x * 0.03) * 0.9);
  return roll * (1 - smoothstep(r, 125, 150) * 0.6) + smoothstep(r, 112, FIELD.rim) * 2.6 - smoothstep(r, FIELD.rim + 8, 185) * 9;
}
const A = new THREE.Color(0x9ccf3e), B = new THREE.Color(0x6ba732), FAR = new THREE.Color(0xa1ca40);
/** The field's colour at a spot. Grass uses it too, so it grows out of the ground instead of standing on it. */
export function soil(x: number, z: number, out: THREE.Color): THREE.Color {
  return out.copy(A).lerp(B, 0.5 + 0.5 * Math.sin(x * 0.11 + Math.sin(z * 0.09) * 2)).lerp(FAR, smoothstep(Math.hypot(x, z), 95, 145) * 0.75);
}

/** Soft painted blades for the bare ground between the clumps: drawn once, repeats every 9 metres. */
function blades(): THREE.Texture {
  let s = 9; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, c = document.createElement('canvas'), n = (c.width = c.height = 512), g = c.getContext('2d')!; g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, n, n); g.lineCap = 'round';
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * n, y = rnd() * n, l = 7 + rnd() * 13, a = -1.57 + (rnd() - 0.5) * 1.5, k = Math.round(188 + rnd() * 67); g.strokeStyle = `rgba(${k},${k},${Math.round(k * 0.9)},.5)`; g.lineWidth = 1.4 + rnd() * 1.8;
    for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (x + ox < -24 || x + ox > n + 24 || y + oy < -24 || y + oy > n + 24) continue; g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** A seamless 45 m lake tile. Paint once on first visit, using the field's existing UVs. */
export function lakeIce(): THREE.Texture {
  const c = document.createElement('canvas'), n = (c.width = c.height = 512), g = c.getContext('2d')!;
  let seed = 127;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  // Silver-blue lake tones from the painted shore, before the bay's cool lighting.
  g.fillStyle = '#b8d2df'; g.fillRect(0, 0, n, n);
  // Repeat marks that cross a tile edge, including the corners.
  function stamp(x: number, y: number, radius: number, paint: () => void) {
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
      if (x + dx < -radius || x + dx > n + radius || y + dy < -radius || y + dy > n + radius) continue;
      g.save(); g.translate(x + dx, y + dy); paint(); g.restore();
    }
  }
  for (let i = 0; i < 48; i++) {
    const r = 50 + rnd() * 105;
    stamp(rnd() * n, rnd() * n, r, () => {
      const shade = g.createRadialGradient(0, 0, 0, 0, 0, r);
      shade.addColorStop(0, i % 2 ? '#f6fbff72' : '#5c829d58');
      shade.addColorStop(1, i % 2 ? '#f6fbff00' : '#5c829d00');
      g.fillStyle = shade; g.fillRect(-r, -r, 2 * r, 2 * r);
    });
  }
  // Faceted blue ice under thin rims of frost.
  for (let i = 0; i < 9; i++) {
    const r = 52 + rnd() * 53, angle = rnd() * Math.PI, floe = new Path2D();
    for (let j = 0; j < 9; j++) {
      const a = j * Math.PI * 2 / 9, d = r * (0.6 + rnd() * 0.4);
      floe.lineTo(Math.cos(a) * d, Math.sin(a) * d * 0.68);
    }
    floe.closePath();
    stamp((i % 3 + rnd() * 0.7) * n / 3, (Math.floor(i / 3) + rnd() * 0.7) * n / 3, r + 4, () => {
      g.rotate(angle);
      const shine = g.createLinearGradient(-r, 0, r, 0);
      shine.addColorStop(0, '#eaf5ffaa'); shine.addColorStop(0.45, '#81a8be66'); shine.addColorStop(1, '#62869d00');
      g.fillStyle = shine; g.fill(floe);
      const frost = g.createLinearGradient(-r, 0, r * 0.35, 0);
      frost.addColorStop(0, '#fbfdffee'); frost.addColorStop(1, '#fbfdff00');
      g.strokeStyle = frost; g.lineWidth = 1.8; g.stroke(floe);
      g.globalAlpha = 0.22; g.lineWidth = 6; g.stroke(floe);
    });
  }
  const crack = new Path2D('M-74 -9 L-19 -5 -12 2 4 0 15 7 30 4 66 13 M4 0 L9 -10 23 -18 28 -33 M-19 -5 L-22 8 -49 22');
  for (let i = 0; i < 12; i++) {
    const angle = rnd() * Math.PI * 2, scale = 0.5 + rnd() * 0.65;
    stamp(rnd() * n, rnd() * n, 90, () => {
      g.rotate(angle); g.scale(scale, i % 2 ? -scale : scale);
      const frost = g.createRadialGradient(0, 0, 0, 0, 0, 66);
      frost.addColorStop(0, '#ffffffdd'); frost.addColorStop(1, '#ffffff00');
      g.strokeStyle = frost; g.lineWidth = 1.5; g.stroke(crack);
    });
  }
  // Parallel glints across the surface.
  g.fillStyle = '#f8fcff88';
  for (let i = 0; i < 120; i++) {
    const w = 3 + rnd() ** 3 * 43, h = 0.6 + rnd() * 1.5;
    stamp(rnd() * n, rnd() * n, w, () => {
      g.beginPath(); g.moveTo(-w, 0); g.lineTo(0, -h); g.lineTo(w, 0); g.lineTo(0, h); g.fill();
    });
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(1 / 5);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** Soft-edged snow or earth with shallow hoof prints inside the fence. */
export function penFloor(aspect: number, snowy = false): THREE.Texture {
  let s = 21;
  const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  const c = document.createElement('canvas'), h = 512, w = Math.round(h * aspect), scale = snowy ? 0.5 : 1;
  c.width = w * scale; c.height = h * scale;
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  g.fillStyle = snowy ? '#ecf5fb' : '#b07f48'; g.fillRect(0, 0, w, h);
  const patches = snowy ? ['156,188,213', '255,255,255'] : ['122,80,42', '205,158,98'];
  for (let i = 0; i < 260; i++) {
    const x = rnd() * w, y = rnd() * h, r = 18 + rnd() * 70, q = g.createRadialGradient(x, y, 0, x, y, r);
    const k = patches[rnd() < 0.5 ? 0 : 1];
    q.addColorStop(0, `rgba(${k},.22)`); q.addColorStop(1, `rgba(${k},0)`);
    g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 46; i++) {
    const x = 30 + rnd() * (w - 60), y = 30 + rnd() * (h - 60), a = rnd() * 6.28;
    g.save(); g.translate(x, y); g.rotate(a);
    for (const o of [-4.5, 4.5]) {
      g.fillStyle = snowy ? '#87aac45c' : 'rgba(96,60,30,.5)';
      g.beginPath(); g.ellipse(o, 0, 3.6, 9, 0, 0, 7); g.fill();
      g.fillStyle = snowy ? '#ffffffcc' : 'rgba(222,178,118,.35)';
      g.beginPath(); g.ellipse(o, 8, 3.2, 2.2, 0, 0, 7); g.fill();
    }
    g.restore();
  }
  if (!snowy) for (let i = 0; i < 150; i++) {
    const x = rnd() * w, y = rnd() * h, r = 1.5 + rnd() * 3;
    g.fillStyle = 'rgba(80,50,26,.35)'; g.beginPath(); g.ellipse(x + 1, y + 1.5, r, r * 0.7, 0, 0, 7); g.fill();
    g.fillStyle = rnd() < 0.5 ? '#cfae82' : '#9c7a55'; g.beginPath(); g.ellipse(x, y, r, r * 0.7, 0, 0, 7); g.fill();
  }
  g.globalCompositeOperation = 'destination-out';
  if (snowy) {
    // Let the ice show through the thin snow just beyond the fence posts.
    for (const [dx, dy] of [[w, 0], [0, h]]) {
      const fade = g.createLinearGradient(0, 0, dx, dy), edge = 34 / (dx + dy);
      fade.addColorStop(0, '#fff'); fade.addColorStop(edge, '#fff0');
      fade.addColorStop(1 - edge, '#fff0'); fade.addColorStop(1, '#fff');
      g.fillStyle = fade; g.fillRect(0, 0, w, h);
    }
  } else {
    for (let i = 0; i < 520; i++) {
      const t = rnd(), e = Math.floor(rnd() * 4), x = e < 2 ? t * w : e === 2 ? 0 : w, y = e < 2 ? (e ? h : 0) : t * h, r = 8 + rnd() * 16;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function buildGround(): THREE.Mesh {
  // a fan round the player: fine close by, coarse far off
  const rings = 46, spokes = 72, arc = Math.PI * 1.3, P: number[] = [], C: number[] = [], U: number[] = [], I: number[] = [], c = new THREE.Color();
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= spokes; j++) { const r = 188 * (i / rings) ** 1.25, a = (j / spokes - 0.5) * arc, x = Math.sin(a) * r, z = 6 - Math.cos(a) * r; P.push(x, groundY(x, z), z); soil(x, z, c); C.push(c.r, c.g, c.b); U.push(x / 9, z / 9); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < spokes; j++) { const a = i * (spokes + 1) + j, b = a + spokes + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, map: blades(), color: new THREE.Color(1.38, 1.38, 1.38) })); m.receiveShadow = true; return m;
}
