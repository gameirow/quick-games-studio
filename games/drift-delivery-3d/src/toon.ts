/**
 * Anime Cel-Shading & Procedural Ink-Detail Texture Library (Zero-Cost 60 FPS Art Upgrade!).
 * - Shared 4-band NearestFilter DataTexture gradient map for crisp Studio Ghibli / Auto Modellista cel shading.
 * - Multiplicative white-base ink-detail CanvasTextures for JDM cab doors, corrugated truck beds,
 *   multi-lens tail lights, 6-spoke alloy rims, Japanese kei plates, striped safety cones & glowing chevrons!
 */

import * as THREE from 'three';

let sharedToonGrad: THREE.DataTexture | null = null;

/** Shared 4-step luminous anime cel-shading ramp (warm readable shadows, crisp sunlit highlights). */
export function getToonGradient(): THREE.DataTexture {
  if (sharedToonGrad) return sharedToonGrad;
  const data = new Uint8Array([
    126, 126, 126, 255,
    178, 178, 178, 255,
    226, 226, 226, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedToonGrad = tex;
  return tex;
}

export function makeToonMat(params: THREE.MeshToonMaterialParameters): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    ...params,
    gradientMap: getToonGradient(),
  });
}

/** Multiplicative anime ink-detail texture for JDM truck cab doors & body panels (tints with ANY paint!). */
export function makeCabDoorTexture(): THREE.CanvasTexture {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d')!;

  // Clean sunlit anime vertical sheen (white base so material.color tints cleanly!)
  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.45, '#f7f4f2');
  g.addColorStop(0.85, '#e8e2e6');
  g.addColorStop(1, '#d8d0da');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  // Subtle horizontal beltline crease & specular highlight bar
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.fillRect(8, 108, S - 16, 10);
  ctx.strokeStyle = '#33243b';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, S - 28, S - 28);

  // Inner door seam line
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(46, 20);
  ctx.lineTo(46, S - 20);
  ctx.moveTo(S - 28, 20);
  ctx.lineTo(S - 28, S - 20);
  ctx.stroke();

  // Crisp recessed black door handle
  ctx.fillStyle = '#2a1f33';
  ctx.fillRect(62, 134, 34, 12);
  ctx.fillStyle = '#5c4c6b';
  ctx.fillRect(66, 136, 26, 4);

  // Side intake louver slits
  ctx.fillStyle = '#382a42';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(S - 68, 178 + i * 11, 28, 4);
  }

  // Lower rocker trim line
  ctx.fillStyle = 'rgba(42, 31, 51, 0.25)';
  ctx.fillRect(0, S - 24, S, 10);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Multiplicative corrugated Japanese Kei-Truck bed side & tailgate texture with hinges & clasps! */
export function makeCorrugatedBedTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 128;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Top rolled metal bed rail lip
  ctx.fillStyle = '#ece6ec';
  ctx.fillRect(0, 0, W, 16);
  ctx.fillStyle = '#2d2038';
  ctx.fillRect(0, 15, W, 3);

  // 3 crisp horizontal stamped corrugated metal ribs (classic Japanese Kei-Truck!)
  for (const ry of [36, 62, 88]) {
    ctx.fillStyle = '#d7cfd9';
    ctx.fillRect(10, ry, W - 20, 9);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, ry - 3, W - 20, 4);
    ctx.fillStyle = '#40304c';
    ctx.fillRect(10, ry + 8, W - 20, 2);
  }

  // Vertical side hinge clasps & rope tie-down hooks (matching reference art!)
  ctx.fillStyle = '#2c2036';
  for (const hx of [16, W * 0.5 - 5, W - 26]) {
    ctx.fillRect(hx, 8, 10, 26);
    ctx.fillStyle = '#5c4e69';
    ctx.fillRect(hx + 2, 11, 6, 8);
    ctx.fillStyle = '#2c2036';
    // Bottom hinge pin
    ctx.fillRect(hx, H - 22, 10, 18);
  }

  // Crisp outer panel ink border
  ctx.strokeStyle = '#2b1e36';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, W - 4, H - 4);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Detailed 6-Spoke JDM Alloy Wheel Rim Texture (shows spokes, brake disc & lug nuts!). */
export function makeAlloyRimTexture(rimHex = '#e8e2da'): THREE.CanvasTexture {
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d')!;
  const c = S * 0.5;

  // Dark inner brake well
  ctx.fillStyle = '#241c2e';
  ctx.fillRect(0, 0, S, S);

  // Subtle metallic brake rotor ring inside
  ctx.beginPath();
  ctx.arc(c, c, 44, 0, Math.PI * 2);
  ctx.fillStyle = '#433b52';
  ctx.fill();

  // Outer alloy lip
  ctx.beginPath();
  ctx.arc(c, c, 58, 0, Math.PI * 2);
  ctx.strokeStyle = rimHex;
  ctx.lineWidth = 10;
  ctx.stroke();

  // 6 bold JDM drift spokes
  ctx.save();
  ctx.translate(c, c);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.fillStyle = rimHex;
    ctx.fillRect(-7, -54, 14, 48);
    ctx.strokeStyle = '#241a2e';
    ctx.lineWidth = 2;
    ctx.strokeRect(-7, -54, 14, 48);
  }
  ctx.restore();

  // Center hub cap + 4 lug nuts
  ctx.beginPath();
  ctx.arc(c, c, 15, 0, Math.PI * 2);
  ctx.fillStyle = rimHex;
  ctx.fill();
  ctx.strokeStyle = '#241a2e';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#2a2036';
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    ctx.beginPath();
    ctx.arc(c + Math.cos(a) * 8, c + Math.sin(a) * 8, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Multi-chamber JDM rear tail-light cluster (Red Brake + Amber Blinker + White Reverse!). */
export function makeTailLightTexture(): THREE.CanvasTexture {
  const W = 128;
  const H = 64;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d')!;

  ctx.fillStyle = '#24192e';
  ctx.fillRect(0, 0, W, H);

  // Outer amber turn signal
  ctx.fillStyle = '#ff9f1c';
  ctx.fillRect(6, 8, 34, H - 16);
  // Center bright crimson brake light
  ctx.fillStyle = '#ff384c';
  ctx.fillRect(45, 8, 46, H - 16);
  // Inner crisp white reverse lens
  ctx.fillStyle = '#fff5e4';
  ctx.fillRect(96, 8, 26, H - 16);

  // Glass highlight bar across all 3 chambers
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.fillRect(6, 12, W - 12, 10);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Striped reflective Japanese road traffic cone texture (orange + crisp twin white bands!). */
export function makeTrafficConeTexture(): THREE.CanvasTexture {
  const W = 64;
  const H = 128;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d')!;

  ctx.fillStyle = '#f25724';
  ctx.fillRect(0, 0, W, H);

  // Twin bright reflective white safety bands
  ctx.fillStyle = '#fff9f0';
  ctx.fillRect(0, 32, W, 18);
  ctx.fillRect(0, 64, W, 15);

  // Crisp anime dark ink dividing lines
  ctx.fillStyle = '#2d1c2e';
  ctx.fillRect(0, 31, W, 2);
  ctx.fillRect(0, 50, W, 2);
  ctx.fillRect(0, 63, W, 2);
  ctx.fillRect(0, 79, W, 2);
  ctx.fillRect(0, H - 14, W, 14);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Luminous floating golden-amber anime triple-chevron texture (matching reference photo!). */
export function makeHoloChevronTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 128;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d')!;

  ctx.clearRect(0, 0, W, H);

  const drawChev = (ox: number, alpha: number) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = '#ffaa22';
    ctx.shadowBlur = 18;

    const grad = ctx.createLinearGradient(ox, 16, ox + 70, H - 16);
    grad.addColorStop(0, '#fff7c2');
    grad.addColorStop(0.5, '#ffd24c');
    grad.addColorStop(1, '#ff7d24');

    ctx.beginPath();
    ctx.moveTo(ox, 18);
    ctx.lineTo(ox + 34, 18);
    ctx.lineTo(ox + 78, H * 0.5);
    ctx.lineTo(ox + 34, H - 18);
    ctx.lineTo(ox, H - 18);
    ctx.lineTo(ox + 44, H * 0.5);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Hot white core
    ctx.beginPath();
    ctx.moveTo(ox + 12, 28);
    ctx.lineTo(ox + 26, 28);
    ctx.lineTo(ox + 62, H * 0.5);
    ctx.lineTo(ox + 26, H - 28);
    ctx.lineTo(ox + 12, H - 28);
    ctx.lineTo(ox + 48, H * 0.5);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  };

  drawChev(12, 0.55);
  drawChev(84, 0.85);
  drawChev(156, 1.0);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
