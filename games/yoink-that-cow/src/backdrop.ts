import * as THREE from 'three';
import { BACKDROP, FIELD } from './tuning.ts';

/** The painted far background: a curved screen round the player. You never move, so it never looks flat. Null if it can't load. */
export async function addBackdrop(scene: THREE.Scene, url: string): Promise<THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial> | null> {
  let map: THREE.Texture;
  try { map = await new THREE.TextureLoader().loadAsync(url); } catch { return null; }
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.MirroredRepeatWrapping; // every other copy is flipped, so the ends always meet
  map.anisotropy = 4;
  const { radius, degrees, foot } = BACKDROP, img = map.image as HTMLImageElement, arc = THREE.MathUtils.degToRad(degrees * 2.5), h = (THREE.MathUtils.degToRad(degrees) * radius * img.height) / img.width * BACKDROP.height;
  const g = new THREE.CylinderGeometry(radius, radius, h, 72, 1, true, Math.PI - arc / 2, arc); map.repeat.x = -2.5; map.offset.x = 1.75; // seen from inside, so left and right swap
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, transparent: true, depthWrite: false, fog: false }));
  m.position.set(FIELD.eye[0], FIELD.eye[1] + Math.tan(THREE.MathUtils.degToRad(foot)) * radius + h / 2, FIELD.eye[2]); m.renderOrder = -1; scene.add(m); return m;
}
