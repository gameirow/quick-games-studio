import * as THREE from 'three';
import { GUN, VIEW } from './tuning.ts';

export interface Look { yaw: number; pitch: number; fov: number; speed: number }
const { clamp, degToRad: rad } = THREE.MathUtils, DRAG = 14;
/** Where the player looks. Desktop: hold to zoom, let go to fire. Touch: tap directly to fire, drag to look around, zoom button to toggle scope. */
export class Aim {
  /** The crosshair on screen, -1 to 1. */ readonly ptr = { x: 0, y: 0 };
  touch = matchMedia('(pointer: coarse)').matches; yaw = 0; pitch = -0.1; fov = VIEW.fov;
  private id: number | null = null; private held = 0; private dragged = 0; private touchZoomed = false; private toYaw = 0; private toPitch = -0.1; private last = { x: 0, y: 0 }; private canvas: HTMLCanvasElement; private camera: THREE.PerspectiveCamera; private open = false;
  private fire: (ray: THREE.Ray) => void = () => {}; private pull: () => boolean = () => false; private ray = new THREE.Raycaster(); private at = new THREE.Vector2();
  constructor(canvas: HTMLCanvasElement, camera: THREE.PerspectiveCamera, wake: () => void) {
    this.canvas = canvas; this.camera = camera;
    canvas.addEventListener('pointerdown', (e) => {
      wake(); if (e.button !== 0) return;
      const mouse = e.pointerType === 'mouse'; if (this.touch === mouse) { this.touch = !mouse; this.toYaw = this.yaw; this.toPitch = this.pitch; if (mouse) this.touchZoomed = false; }
      if (mouse) this.point(e);
      if (this.pull()) return; // yoink always responds immediately, even if another finger brushes the screen
      if (this.id !== null) return; // only one finger pans/aims at a time
      this.id = e.pointerId; this.held = this.dragged = 0; this.last = { x: e.clientX, y: e.clientY }; this.sync(); try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ }
    });
    canvas.addEventListener('pointermove', (e) => {
      const mouse = e.pointerType === 'mouse'; if (mouse) this.point(e); if (e.pointerId !== this.id) return;
      const r = this.canvas.getBoundingClientRect(), h = r.height || innerHeight;
      if (mouse && (e.clientX < r.left || e.clientY < r.top || e.clientX >= r.right || e.clientY >= r.bottom)) { this.cancel(); return; }
      const dx = e.clientX - this.last.x, dy = e.clientY - this.last.y; this.last = { x: e.clientX, y: e.clientY }; this.dragged += Math.hypot(dx, dy);
      if (mouse) {
        const k = (rad(this.fov) / h) * 1.5;
        this.toYaw = clamp(this.toYaw - dx * k, -0.95, 0.95); this.toPitch = clamp(this.toPitch - dy * k, -0.36, 0.2);
      } else if (this.dragged >= 6) {
        // Natural touch pan: the world moves with your finger (no accidental zoom or fire)
        const k = (rad(this.fov) / h) * 1.45;
        this.toYaw = clamp(this.toYaw + dx * k, -0.95, 0.95); this.toPitch = clamp(this.toPitch + dy * k, -0.36, 0.2);
      }
    });
    canvas.addEventListener('pointerup', (e) => {
      if (e.pointerId !== this.id) return; this.id = null; if (!this.open) return;
      if (e.pointerType !== 'mouse') {
        // Touch: a drag only turns the camera; a clean tap fires straight where you tapped
        if (this.dragged >= DRAG) return;
        this.point(e);
      }
      this.fire(this.sight().clone());
    });
    for (const n of ['pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(n, (e) => { if (e.pointerId === this.id) this.cancel(); });
    addEventListener('blur', () => this.cancel()); document.addEventListener('visibilitychange', () => this.cancel()); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  onFire(cb: (ray: THREE.Ray) => void): void { this.fire = cb; }
  /** Return true when the press was a heave on the rope. */
  onPull(cb: () => boolean): void { this.pull = cb; }
  get zoomed(): boolean { return this.touch ? this.touchZoomed && this.open : this.id !== null && this.open && this.held > 0.15; }
  get isTouchZoomed(): boolean { return this.touchZoomed; }
  toggleTouchZoom(): boolean { this.touchZoomed = !this.touchZoomed; return this.touchZoomed; }
  setTouchZoom(on: boolean): void { this.touchZoomed = on; }
  /** Ends the zoom without a shot. */
  cancel(): void { this.id = null; }
  /** What the crosshair points along. */
  sight(): THREE.Ray { this.ray.setFromCamera(this.at.set(this.ptr.x, this.ptr.y), this.camera); return this.ray.ray; }

  private point(e: PointerEvent): void { const r = this.canvas.getBoundingClientRect(), w = r.width || innerWidth, h = r.height || innerHeight; this.ptr.x = ((e.clientX - r.left) / w) * 2 - 1; this.ptr.y = 1 - ((e.clientY - r.top) / h) * 2; }
  private offYaw(f: number): number { return Math.atan(this.ptr.x * Math.tan(rad(f) / 2) * this.camera.aspect); }
  private offPitch(f: number): number { return Math.atan(this.ptr.y * Math.tan(rad(f) / 2)); }
  private sync(): void { if (!this.touch) { this.toYaw = this.yaw - this.offYaw(this.fov); this.toPitch = this.pitch + this.offPitch(this.fov); } }

  /** open: the gun is loaded. look: the game wants the camera somewhere. still: don't turn. */
  update(dt: number, open: boolean, look: Look | null, still: boolean): void {
    if (open && !this.open && this.id !== null) { this.held = 0; this.sync(); } this.open = open; if (this.id !== null) this.held += dt;
    const wide = this.camera.aspect < 1 ? VIEW.portraitFov : VIEW.fov, hold = this.id !== null && open; let yaw: number, pitch: number, fov = wide, speed: number, zoom = 12;
    if (look) { ({ yaw, pitch, fov, speed } = look); if (speed < 10) zoom = 5; this.touchZoomed = false; }
    else if (this.touch) { this.ptr.x = this.ptr.y = 0; yaw = this.toYaw; pitch = this.toPitch; speed = 20; if (this.touchZoomed && open) fov = GUN.touchZoom; }
    else if (hold) { fov = this.held > 0.12 ? VIEW.zoom : wide; this.fov += (fov - this.fov) * Math.min(1, dt * 12); yaw = this.toYaw + this.offYaw(this.fov); pitch = this.toPitch - this.offPitch(this.fov); speed = 60; zoom = 0; }
    else { yaw = -this.ptr.x * 0.5; pitch = -0.11 + this.ptr.y * 0.16; speed = 10; }
    if (still) { fov = wide; speed = 0; }
    const k = Math.min(1, dt * speed); this.yaw += (yaw - this.yaw) * k; this.pitch += (pitch - this.pitch) * k; this.fov += (fov - this.fov) * Math.min(1, dt * zoom);
  }
}
