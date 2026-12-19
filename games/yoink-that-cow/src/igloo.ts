import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const IGLOO_RADIUS = 3.2;
const spring = 0.35, front = 4.35, arch = 1.24, sill = 0.83;
// Keep the low domes separated from the lookout. Each row gives x, z, scale and doorway yaw.
export const IGLOOS = [
  [-22, -66, 1.15, 0.87], [17, -72, 1.2, -0.89], [-6, -90, 1.35, -0.31],
  [31, -94, 1.02, -0.12], [-19, -94, 0.96, -0.49], [9, -104, 1.15, 0.39],
] as const;
const footprint = IGLOOS.map(([x, z, s, yaw]) => {
  const offset = (front - IGLOO_RADIUS) * s / 2;
  return { x: x + offset * Math.sin(yaw), z: z + offset * Math.cos(yaw), radius: IGLOO_RADIUS * s + offset + 0.8 };
});

/** Leave room for sliding animals around both the dome and the projecting entrance. */
export function clearIgloos(p: THREE.Vector3): boolean {
  for (const { x, z, radius } of footprint) {
    const dx = p.x - x, dz = p.z - z, d2 = dx * dx + dz * dz;
    if (d2 >= radius * radius) continue;
    const scale = (radius + 0.01) / Math.sqrt(d2 || 1);
    p.x = x + (d2 ? dx : 1) * scale;
    p.z = z + dz * scale;
    return true;
  }
  return false;
}

/** Coordinates relative to the centre of the igloo, before instance scaling. */
export function insideIgloo(x: number, y: number, z: number, i: number): boolean {
  if (Math.hypot(x, y - spring, z) <= IGLOO_RADIUS) return true;
  const c = Math.cos(IGLOOS[i][3]), s = Math.sin(IGLOOS[i][3]), depth = x * s + z * c;
  return depth > 0 && depth <= front && Math.hypot(x * c - z * s, Math.max(0, y - sill)) < arch;
}

/** One vertex-coloured mesh shared by all the snow houses. */
export function iglooGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  function add(g: THREE.BufferGeometry, hex: number) {
    const color = new THREE.Color(hex), rgb = new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3);
    for (let i = 0; i < rgb.count; i++) rgb.setXYZ(i, color.r, color.g, color.b);
    g.setAttribute('color', rgb); parts.push(g);
  }
  // Stagger the snow blocks over a blue shell visible only through the joints.
  const rows = [1, 6, 10, 14, 16, 18, 18], step = 1.84 / rows.length;
  const snow = [0xffffff, 0xeffaff, 0xdceeff, 0xf6fdff];
  add(new THREE.SphereGeometry(IGLOO_RADIUS - 0.045, 36, 14, 0, Math.PI * 2, 0, 1.84).translate(0, spring, 0), 0x94bbd4);
  rows.forEach((count, row) => {
    const arc = 2 * Math.PI / count;
    for (let j = 0; j < count; j++) {
      const start = (j + (row % 2) * 0.5) * arc;
      const block = new THREE.SphereGeometry(IGLOO_RADIUS, Math.max(3, 36 / count), 2, start, count === 1 ? arc : arc - 0.03, row * step, step - 0.024);
      add(block.translate(0, spring, 0), snow[(j + row * 3) % 4]);
    }
  });
  // Projecting tunnel with a recessed blue doorway and a white arch.
  const inner = 0.85, back = 1.95;
  add(new THREE.CylinderGeometry(arch, arch, front - back, 16, 1, true, -Math.PI / 2, Math.PI)
    .rotateX(-Math.PI / 2).translate(0, sill, (back + front) / 2), 0xebf7ff);
  for (const sign of [-1, 1]) {
    add(new THREE.BoxGeometry(arch - inner, 1.4, front - back).translate(sign * (arch + inner) / 2, sill - 0.7, (back + front) / 2), 0xf4fbff);
  }
  add(new THREE.RingGeometry(inner, arch, 16, 1, 0, Math.PI).translate(0, sill, front), 0xffffff);
  add(new THREE.CircleGeometry(arch, 16, 0, Math.PI).translate(0, sill, front - 0.23), 0x193959);
  add(new THREE.PlaneGeometry(inner * 2, 1.4).translate(0, sill - 0.7, front - 0.23), 0x193959);
  return mergeGeometries(parts);
}
