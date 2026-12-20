import * as THREE from 'three';

/** Painted dust clouds that always face the player. */
export class Puffs {
  private n = 110; private m: THREE.InstancedMesh; private fade: THREE.InstancedBufferAttribute; private p: { at: THREE.Vector3; v: THREE.Vector3; t: number; life: number; s: number; spin: number }[] = []; private i = 0; private alive = false; private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private S = new THREE.Vector3();
  constructor(scene: THREE.Scene) {
    const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = c.height = 128;
    for (const [x, y, r] of [[64, 70, 40], [38, 74, 25], [90, 76, 24], [52, 46, 26], [80, 48, 24]]) { const q = g.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.6, 'rgba(238,232,226,.85)'); q.addColorStop(1, 'rgba(214,202,192,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    const map = new THREE.CanvasTexture(c), geo = new THREE.PlaneGeometry(2, 2), mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }); map.colorSpace = THREE.SRGBColorSpace; this.fade = new THREE.InstancedBufferAttribute(new Float32Array(this.n), 1); geo.setAttribute('fade', this.fade);
    mat.onBeforeCompile = (q) => { q.vertexShader = 'attribute float fade; varying float vFade;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFade = fade;'); q.fragmentShader = 'varying float vFade;\n' + q.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a *= vFade;'); };
    this.m = new THREE.InstancedMesh(geo, mat, this.n); this.m.frustumCulled = false; for (let i = 0; i < this.n; i++) { this.p.push({ at: new THREE.Vector3(), v: new THREE.Vector3(), t: 9, life: 1, s: 0, spin: 0 }); this.m.setMatrixAt(i, this.M.makeScale(0, 0, 0)); this.m.setColorAt(i, new THREE.Color(1, 1, 1)); } this.m.instanceMatrix.needsUpdate = true; scene.add(this.m);
  }
  burst(at: THREE.Vector3, n: number, color: number, size: number, speed: number): void {
    this.alive = true;
    const c = new THREE.Color(color); for (let k = 0; k < n; k++) { const j = (this.i = (this.i + 1) % this.n), q = this.p[j], a = Math.random() * 6.28; q.at.copy(at); q.v.set(Math.cos(a) * speed * (0.5 + Math.random()), Math.random() * speed * 0.7, Math.sin(a) * speed * (0.5 + Math.random())); q.t = 0; q.life = 0.45 + Math.random() * 0.5; q.s = size * (0.6 + Math.random() * 0.7); q.spin = Math.random() * 6.28; this.m.setColorAt(j, c); } this.m.instanceColor!.needsUpdate = true;
  }
  update(dt: number, cam: THREE.Camera): void {
    if (!this.alive) return;
    let any = false;
    for (let i = 0; i < this.n; i++) {
      const q = this.p[i]; if (q.t >= q.life) continue;
      q.t += dt; const k = Math.min(1, q.t / q.life);
      if (k < 1) { any = true; q.at.addScaledVector(q.v, dt); q.v.multiplyScalar(Math.max(0, 1 - 4 * dt)); this.fade.setX(i, (1 - k) * 0.9); this.Q.copy(cam.quaternion).multiply(ROLL.setFromAxisAngle(FWD, q.spin + k * 0.6)); this.m.setMatrixAt(i, this.M.compose(q.at, this.Q, this.S.setScalar(q.s * (0.35 + 0.9 * Math.sqrt(k))))); }
      else { this.fade.setX(i, 0); this.m.setMatrixAt(i, this.M.makeScale(0, 0, 0)); }
    }
    this.alive = any; this.m.instanceMatrix.needsUpdate = this.fade.needsUpdate = true;
  }
}
const ROLL = new THREE.Quaternion(), FWD = new THREE.Vector3(0, 0, 1);
