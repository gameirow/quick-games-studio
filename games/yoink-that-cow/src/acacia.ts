import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Savanna: a flat-topped umbrella acacia, like the ones in the painting. One vertex-coloured mesh, about 6.5 m tall at scale 1. */
export function acaciaGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, hex: number, shade = 0) => {
    const c = new THREE.Color(hex), pos = g.attributes.position, rgb = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { const k = 1 - shade * (1 - Math.min(1, Math.max(0, (pos.getY(i) - 5.2) / 0.9))); rgb.set([c.r * k, c.g * k, c.b * k], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3)); parts.push(g.toNonIndexed());
  };
  const bark = 0x6e4c30, leaf = 0x7f9a32, leafTop = 0x9bb043;
  // trunk, leaning a little, forking into two limbs that spread under the crown
  add(new THREE.CylinderGeometry(0.2, 0.36, 3.3, 7).translate(0, 1.65, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(0.06)), bark);
  for (const [dx, dz, lean] of [[1, 0.2, -0.62], [-1, -0.3, 0.55]] as const) {
    const limb = new THREE.CylinderGeometry(0.1, 0.19, 2.6, 6).translate(0, 1.3, 0);
    limb.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(dz * 0.5, 0, lean)));
    add(limb.translate(-0.1 + dx * 0.05, 3.05, dz * 0.1), bark);
  }
  // the crown: a few squashed puffs side by side, wide and flat, darker underneath
  for (const [x, y, z, r] of [[0, 5.75, 0, 2.4], [1.75, 5.55, 0.35, 1.7], [-1.8, 5.6, -0.25, 1.8], [0.35, 5.65, -1.45, 1.6], [-0.4, 5.6, 1.45, 1.55], [0.6, 6.05, 0.2, 1.3]] as const) {
    add(new THREE.SphereGeometry(r, 14, 7).scale(1, 0.32, 1).translate(x, y, z), y > 5.9 ? leafTop : leaf, 0.35);
  }
  return mergeGeometries(parts);
}

/** True if p (relative to an acacia at scale 1) is inside its trunk or crown: plungers stop there. */
export function insideAcacia(dx: number, y: number, dz: number): boolean {
  const r = Math.hypot(dx, dz);
  if (y < 5.3) return r < 0.45;
  return (r / 3.4) ** 2 + ((y - 5.75) / 0.85) ** 2 < 1;
}
