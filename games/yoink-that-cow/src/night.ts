import * as THREE from 'three';
import { EYE } from './field.ts';

const { degToRad: rad } = THREE.MathUtils;

/** Farm at Night's torch: a warm beam from the gun along the crosshair, with no shadow-map cost. */
export class NightTorch {
  readonly light: THREE.SpotLight;
  private on = false;
  constructor(scene: THREE.Scene) {
    // decay = 0 keeps the beam evenly readable from 15 m chickens all the way to 110 m giraffes
    const s = new THREE.SpotLight(0xfff1cc, 3.6, 175, rad(10.5), 0.55, 0);
    s.castShadow = false;
    s.visible = false;
    s.position.copy(EYE).add(new THREE.Vector3(0.25, -0.25, -0.35));
    scene.add(s, s.target);
    this.light = s;
  }
  setOn(on: boolean): void {
    this.on = on;
    this.light.visible = on;
  }
  aim(ray: THREE.Ray): void {
    if (!this.on) return;
    this.light.target.position.copy(ray.origin).addScaledVector(ray.direction, 65);
    this.light.target.updateMatrixWorld();
  }
}
