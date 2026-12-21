/**
 * Stylized Cel-Shaded 3D VFX Pool (Zero-Allocation Ring Buffers + InstancedMesh).
 * - Dual dark tire skid marks on asphalt during drifts
 * - Puffy cel-shaded tire smoke & tier-colored drift sparks (Blue -> Orange -> Gold)
 * - Tumbling smash debris (cardboard boxes, flying oranges, knocked-over cones, spilled cargo!)
 * - Drifting pink cherry blossom petals across Sunset Tokyo (scaled down in weak-laptop mode)
 */

import * as THREE from 'three';
import type { WeatherKind } from './config';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  scale: number;
  grow: number;
  age: number;
  life: number;
  gravity: number;
  bounce: boolean;
  color: THREE.Color;
}

export class DriftVFX {
  public readonly group = new THREE.Group();

  // Instanced cel-shaded smoke puffs
  private readonly smokeMesh: THREE.InstancedMesh;
  private readonly smokes: Particle[] = [];
  private smokeCursor = 0;

  // Instanced golden/tier sparks & flying debris cubes
  private readonly debrisMesh: THREE.InstancedMesh;
  private readonly debris: Particle[] = [];
  private debrisCursor = 0;

  // Instanced tire skid marks laid flat on the road
  private readonly skidMesh: THREE.InstancedMesh;
  private skidCursor = 0;
  private readonly maxSkids = 180;

  // Ambient weather particle pool (Sakura Petals / Rain Streaks / Autumn Leaves / Sun Glints / Neon Motes!)
  private readonly petalMesh: THREE.InstancedMesh;
  private readonly petalMat: THREE.MeshBasicMaterial;
  private readonly petals: { x: number; y: number; z: number; phase: number; speed: number }[] = [];
  private weather: WeatherKind = 'sakura';
  private lowDetail = false;

  private readonly dummy = new THREE.Object3D();
  private readonly disposables: { dispose: () => void }[] = [];

  constructor(lowDetail: boolean) {
    this.lowDetail = lowDetail;

    // 1. Billowy Anime Cel-Shaded Smoke Clouds (warm sunlit cream!)
    const maxSmoke = 110;
    const smokeGeo = new THREE.IcosahedronGeometry(0.42, 1);
    const smokeMat = new THREE.MeshLambertMaterial({ color: 0xfff5e8, emissive: 0x70625a, transparent: true, opacity: 0.7, depthWrite: false });
    this.smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, maxSmoke);
    this.smokeMesh.frustumCulled = false;
    this.group.add(this.smokeMesh);
    this.disposables.push(smokeGeo, smokeMat);

    for (let i = 0; i < maxSmoke; i++) {
      this.smokes.push(this.emptyParticle());
      this.hideInstance(this.smokeMesh, i);
    }

    // 2. Sparks + Smash Debris + Spilled Cargo Cubes (per-instance colored!)
    const maxDebris = 120;
    const debGeo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
    const debMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.debrisMesh = new THREE.InstancedMesh(debGeo, debMat, maxDebris);
    this.debrisMesh.frustumCulled = false;
    this.group.add(this.debrisMesh);
    this.disposables.push(debGeo, debMat);

    for (let i = 0; i < maxDebris; i++) {
      this.debris.push(this.emptyParticle());
      this.hideInstance(this.debrisMesh, i);
      this.debrisMesh.setColorAt(i, new THREE.Color(0xffe047));
    }
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;

    // 3. Dark Tire Skid Mark Patches
    const skidGeo = new THREE.PlaneGeometry(0.42, 1.35);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x221b26,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, this.maxSkids);
    this.skidMesh.frustumCulled = false;
    this.group.add(this.skidMesh);
    this.disposables.push(skidGeo, skidMat);
    for (let i = 0; i < this.maxSkids; i++) this.hideInstance(this.skidMesh, i);

    // 4. Multi-Weather Ambient Particle Pool (Sakura / Anime Rain / Sunny Breeze / Autumn Leaves / Neon Night)
    const maxPetals = 85;
    const petalGeo = new THREE.PlaneGeometry(0.28, 0.22);
    this.petalMat = new THREE.MeshBasicMaterial({
      color: 0xffb7cc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.petalMesh = new THREE.InstancedMesh(petalGeo, this.petalMat, maxPetals);
    this.petalMesh.frustumCulled = false;
    this.group.add(this.petalMesh);
    this.disposables.push(petalGeo, this.petalMat);

    for (let i = 0; i < maxPetals; i++) {
      this.petals.push({
        x: (Math.random() - 0.5) * 48,
        y: 1 + Math.random() * 14,
        z: (Math.random() - 0.5) * 48,
        phase: Math.random() * Math.PI * 2,
        speed: 0.8 + Math.random() * 1.2,
      });
    }
    this.setLowDetail(lowDetail);
  }

  private emptyParticle(): Particle {
    return {
      active: false,
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
      scale: 0,
      grow: 0,
      age: 0,
      life: 1,
      gravity: 0,
      bounce: false,
      color: new THREE.Color(0xffffff),
    };
  }

  private hideInstance(mesh: THREE.InstancedMesh, i: number): void {
    this.dummy.position.set(0, -999, 0);
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    mesh.setMatrixAt(i, this.dummy.matrix);
  }

  public setLowDetail(low: boolean): void {
    this.lowDetail = low;
    this.petalMesh.visible = !low || this.weather === 'rain' || this.weather === 'snow';
  }

  public setWeather(weather: WeatherKind): void {
    this.weather = weather;
    this.petalMesh.visible = !this.lowDetail || weather === 'rain' || weather === 'snow';
    if (weather === 'snow') {
      this.petalMat.color.setHex(0xffffff);
      this.petalMat.opacity = 0.98;
    } else if (weather === 'sakura') {
      this.petalMat.color.setHex(0xffb7cc);
      this.petalMat.opacity = 0.92;
    } else if (weather === 'rain') {
      this.petalMat.color.setHex(0x9ce8ff);
      this.petalMat.opacity = 0.58;
    } else if (weather === 'sunny') {
      this.petalMat.color.setHex(0xfff7cf);
      this.petalMat.opacity = 0.55;
    } else if (weather === 'leaves') {
      this.petalMat.color.setHex(0xff6b2b);
      this.petalMat.opacity = 0.95;
    } else {
      // neon_night (Shibuya midnight light motes!)
      this.petalMat.color.setHex(0x5ef2ff);
      this.petalMat.opacity = 0.72;
    }
  }

  public reset(): void {
    for (let i = 0; i < this.smokes.length; i++) {
      this.smokes[i].active = false;
      this.hideInstance(this.smokeMesh, i);
    }
    for (let i = 0; i < this.debris.length; i++) {
      this.debris[i].active = false;
      this.hideInstance(this.debrisMesh, i);
    }
    for (let i = 0; i < this.maxSkids; i++) {
      this.hideInstance(this.skidMesh, i);
    }
    this.smokeMesh.instanceMatrix.needsUpdate = true;
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  public emitDriftTrail(
    x: number,
    y: number,
    z: number,
    heading: number,
    travelYaw: number,
    tier: 0 | 1 | 2 | 3,
  ): void {
    // Exact rear wheel world positions from vehicle heading (no double-counted slipAngle!)
    const sinH = Math.sin(heading);
    const cosH = Math.cos(heading);
    const sinT = Math.sin(travelYaw);
    const cosT = Math.cos(travelYaw);
    // Rear left & rear right wheel offsets in local truck coords: (±0.92, 0.2, -1.18)
    for (const side of [-1, 1]) {
      const lx = side * 0.92;
      const lz = -1.18;
      const wx = x + lx * cosH + lz * sinH;
      const wz = z - lx * sinH + lz * cosH;

      // Skid ribbon stamp aligned along ACTUAL travel direction for sleek continuous drift arcs!
      this.dummy.position.set(wx, y + 0.055, wz);
      this.dummy.rotation.set(0, travelYaw, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.skidMesh.setMatrixAt(this.skidCursor, this.dummy.matrix);
      this.skidCursor = (this.skidCursor + 1) % this.maxSkids;

      // Billowy warm-cream tire smoke clouds (matching reference art!)
      if (!this.lowDetail || Math.random() < 0.5) {
        const p = this.smokes[this.smokeCursor];
        this.smokeCursor = (this.smokeCursor + 1) % this.smokes.length;
        p.active = true;
        p.x = wx + (Math.random() - 0.5) * 0.45;
        p.y = y + 0.36;
        p.z = wz + (Math.random() - 0.5) * 0.45;
        p.vx = -sinT * (2.5 + Math.random() * 2.5) + (Math.random() - 0.5) * 2.2;
        p.vy = 1.4 + Math.random() * 1.5;
        p.vz = -cosT * (2.5 + Math.random() * 2.5) + (Math.random() - 0.5) * 2.2;
        p.scale = 0.4 + Math.random() * 0.24;
        p.grow = 1.5;
        p.age = 0;
        p.life = 0.44 + Math.random() * 0.22;
        p.gravity = -0.4;
      }

      // Luminous Golden-Orange Drift Spark Bursts shooting off the rear tires!
      const sparkBurst = tier > 0 ? 2 : Math.random() < 0.45 ? 1 : 0;
      for (let sp = 0; sp < sparkBurst; sp++) {
        const sparkColor = tier === 3 ? 0xffe85c : tier === 2 ? 0xff8a24 : tier === 1 ? 0x5be8ff : 0xffd266;
        this.spawnDebris(
          wx + (Math.random() - 0.5) * 0.25,
          y + 0.22,
          wz + (Math.random() - 0.5) * 0.25,
          -sinT * (11 + Math.random() * 8) + (Math.random() - 0.5) * 7,
          2.2 + Math.random() * 4.5,
          -cosT * (11 + Math.random() * 8) + (Math.random() - 0.5) * 7,
          0.22 + tier * 0.05,
          0.28 + Math.random() * 0.14,
          18,
          false,
          sparkColor,
        );
      }
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  public emitSmashBurst(x: number, y: number, z: number, kind: 'box' | 'cone' | 'fruit', truckVx: number, truckVz: number): void {
    const palette =
      kind === 'fruit'
        ? [0xff8c1a, 0xffaa22, 0xc27d38, 0xffe047]
        : kind === 'cone'
          ? [0xff5a26, 0xffffff, 0xff9b38]
          : [0xd99b52, 0xf4e4c1, 0xffe047];
    const count = this.lowDetail ? 4 : 8;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 9;
      this.spawnDebris(
        x + (Math.random() - 0.5) * 0.8,
        y + 0.6 + Math.random() * 0.6,
        z + (Math.random() - 0.5) * 0.8,
        truckVx * 0.45 + Math.cos(a) * spd,
        5 + Math.random() * 8,
        truckVz * 0.45 + Math.sin(a) * spd,
        0.3 + Math.random() * 0.35,
        0.95 + Math.random() * 0.45,
        24,
        true,
        palette[i % palette.length],
      );
    }
  }

  /** Crumbs and bits around a piece knocked off the truck (the piece itself is thrown by the vehicle rig). */
  public emitDroppedBox(x: number, y: number, z: number, truckVx: number, truckVz: number): void {
    const crumbs = [0xf6c343, 0xfff4eb, 0xff8c1a, 0xff5e6c];
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      this.spawnDebris(
        x,
        y,
        z,
        truckVx * 0.4 + Math.cos(a) * 7,
        5 + Math.random() * 6,
        truckVz * 0.4 + Math.sin(a) * 7,
        0.35,
        1.1,
        22,
        true,
        crumbs[i % crumbs.length],
      );
    }
  }

  public emitCargoSpill(x: number, y: number, z: number, truckVx: number, truckVz: number): void {
    const palette = [0xe8483c, 0xf6c343, 0xfff4eb, 0xff8fab, 0x3da8a6];
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 3 + Math.random() * 10;
      this.spawnDebris(
        x + (Math.random() - 0.5) * 1.2,
        y + 0.8 + i * 0.14,
        z + (Math.random() - 0.5) * 1.2,
        truckVx * 0.65 + Math.cos(a) * spd,
        6 + Math.random() * 9,
        truckVz * 0.65 + Math.sin(a) * spd,
        0.45 + Math.random() * 0.3, // crumbs only: the real cargo pieces are thrown by the vehicle rig
        1.9,
        24,
        true,
        palette[i % palette.length],
      );
    }
  }

  public emitConfetti(x: number, y: number, z: number): void {
    const palette = [0xffe047, 0xff5e7e, 0x4be3ff, 0x62f5a8, 0xff9f1c];
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 11;
      this.spawnDebris(
        x,
        y + 2.2,
        z,
        Math.cos(a) * spd,
        9 + Math.random() * 10,
        Math.sin(a) * spd,
        0.48,
        1.8,
        14,
        false,
        palette[i % palette.length],
      );
    }
  }

  public emitNitroPickup(x: number, y: number, z: number): void {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      this.spawnDebris(
        x,
        y,
        z,
        Math.cos(a) * 8,
        5 + Math.random() * 4,
        Math.sin(a) * 8,
        0.42,
        0.48,
        10,
        false,
        i % 2 === 0 ? 0x36e8ff : 0xffe45c,
      );
    }
  }

  /** Emit dark hood smoke (<50% HP) or crackling orange-yellow engine flames (<25% HP)! */
  public emitHoodDamage(x: number, y: number, z: number, heading: number, isOnFire: boolean): void {
    const hx = x + Math.sin(heading) * 1.45;
    const hz = z + Math.cos(heading) * 1.45;
    // Dark smoke puff from hood
    this.spawnDebris(
      hx + (Math.random() - 0.5) * 0.5,
      y + 1.35,
      hz + (Math.random() - 0.5) * 0.5,
      (Math.random() - 0.5) * 2.2,
      3.8 + Math.random() * 2.5,
      (Math.random() - 0.5) * 2.2,
      0.58 + Math.random() * 0.3,
      0.65,
      -2.0,
      false,
      0x342c3c,
    );
    if (isOnFire) {
      this.spawnDebris(
        hx + (Math.random() - 0.5) * 0.6,
        y + 1.45,
        hz + (Math.random() - 0.5) * 0.6,
        (Math.random() - 0.5) * 3.0,
        4.8 + Math.random() * 3.5,
        (Math.random() - 0.5) * 3.0,
        0.48 + Math.random() * 0.35,
        0.38,
        -4.0,
        false,
        Math.random() < 0.5 ? 0xff5a1f : 0xffe047,
      );
    }
  }

  /** Dramatic fireball explosion when Truck HP hits 0! */
  public emitExplosion(x: number, y: number, z: number): void {
    const firePalette = [0xff4d1a, 0xff9f1c, 0xffe45c, 0x2b2134, 0xe8483c];
    for (let i = 0; i < 36; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 14;
      this.spawnDebris(
        x + (Math.random() - 0.5) * 1.4,
        y + 0.8 + Math.random() * 1.2,
        z + (Math.random() - 0.5) * 1.4,
        Math.cos(a) * spd,
        7 + Math.random() * 13,
        Math.sin(a) * spd,
        0.9 + Math.random() * 1.1,
        1.65,
        20,
        true,
        firePalette[i % firePalette.length],
      );
    }
  }

  public emitCoinPop(x: number, y: number, z: number): void {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      this.spawnDebris(x, y, z, Math.cos(a) * 5, 4 + Math.random() * 3, Math.sin(a) * 5, 0.34, 0.38, 12, false, 0xffe45c);
    }
  }

  private spawnDebris(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    scale: number,
    life: number,
    gravity: number,
    bounce: boolean,
    hexColor: number,
  ): void {
    const idx = this.debrisCursor;
    this.debrisCursor = (this.debrisCursor + 1) % this.debris.length;
    const p = this.debris[idx];
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.rx = Math.random() * 6;
    p.ry = Math.random() * 6;
    p.rz = Math.random() * 6;
    p.vrx = (Math.random() - 0.5) * 14;
    p.vry = (Math.random() - 0.5) * 14;
    p.scale = scale;
    p.grow = 0;
    p.age = 0;
    p.life = life;
    p.gravity = gravity;
    p.bounce = bounce;
    p.color.setHex(hexColor);
    this.debrisMesh.setColorAt(idx, p.color);
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
  }

  public update(dt: number, elapsed: number, focusX: number, focusZ: number): void {
    // Update smoke puffs
    let smokeDirty = false;
    for (let i = 0; i < this.smokes.length; i++) {
      const p = this.smokes[i];
      if (!p.active) continue;
      smokeDirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.hideInstance(this.smokeMesh, i);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const u = p.age / p.life;
      const s = p.scale * (1 + u * p.grow) * (1 - u * u);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(u * 2, u * 3, 0);
      this.dummy.scale.setScalar(Math.max(0.01, s));
      this.dummy.updateMatrix();
      this.smokeMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (smokeDirty) this.smokeMesh.instanceMatrix.needsUpdate = true;

    // Update sparks & debris
    let debDirty = false;
    for (let i = 0; i < this.debris.length; i++) {
      const p = this.debris[i];
      if (!p.active) continue;
      debDirty = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.hideInstance(this.debrisMesh, i);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.bounce && p.y < 0.25) {
        p.y = 0.25;
        p.vy = Math.abs(p.vy) * 0.45;
        p.vx *= 0.78;
        p.vz *= 0.78;
      }
      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;
      const u = p.age / p.life;
      const s = p.scale * (1 - u * u * 0.85);
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.rotation.set(p.rx, p.ry, p.rz);
      this.dummy.scale.setScalar(Math.max(0.01, s));
      this.dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (debDirty) this.debrisMesh.instanceMatrix.needsUpdate = true;

    // Update multi-weather ambient particles (Sakura / Rain / Sunny Glints / Kyoto Autumn Leaves / Shibuya Neon Motes)
    if (this.petalMesh.visible) {
      const isRain = this.weather === 'rain';
      const isLeaves = this.weather === 'leaves';
      const isNeon = this.weather === 'neon_night';
      const isSunny = this.weather === 'sunny';
      const count = this.lowDetail ? Math.min(36, this.petals.length) : this.petals.length;

      for (let i = 0; i < this.petals.length; i++) {
        if (i >= count) {
          this.hideInstance(this.petalMesh, i);
          continue;
        }
        const pt = this.petals[i];
        if (isRain) {
          // Fast diagonal anime rain streaks!
          pt.y -= dt * (26 * pt.speed);
          pt.x += dt * 4.5;
          if (pt.y < 0.2 || Math.abs(pt.x - focusX) > 32 || Math.abs(pt.z - focusZ) > 32) {
            pt.x = focusX + (Math.random() - 0.5) * 44;
            pt.z = focusZ + (Math.random() - 0.5) * 44;
            pt.y = 14 + Math.random() * 14;
          }
          this.dummy.position.set(pt.x, pt.y, pt.z);
          this.dummy.rotation.set(0, elapsed * 0.4 + pt.phase, 0.16);
          this.dummy.scale.set(0.16, 7.2, 1);
        } else if (isNeon) {
          // Floating atmospheric Shibuya midnight neon bokeh sparks!
          pt.y += dt * (0.7 * pt.speed);
          pt.x += Math.sin(elapsed * 0.9 + pt.phase) * dt * 1.4;
          if (pt.y > 16 || Math.abs(pt.x - focusX) > 34 || Math.abs(pt.z - focusZ) > 34) {
            pt.x = focusX + (Math.random() - 0.5) * 46;
            pt.z = focusZ + (Math.random() - 0.5) * 46;
            pt.y = 0.8 + Math.random() * 4;
          }
          this.dummy.position.set(pt.x, pt.y, pt.z);
          this.dummy.rotation.set(0, elapsed + pt.phase, 0);
          this.dummy.scale.setScalar(0.65 + 0.35 * Math.sin(elapsed * 4 + pt.phase));
        } else {
          // Sakura petals, Kyoto autumn maple leaves, or sunny coastal sparkles
          const fallSpd = this.weather === 'snow' ? 2.7 : isLeaves ? 1.85 : isSunny ? 0.55 : 1.25;
          const sway = isLeaves ? 3.8 : isSunny ? 1.5 : 2.4;
          pt.y -= dt * (fallSpd * pt.speed);
          pt.x += Math.sin(elapsed * 1.4 + pt.phase) * dt * sway;
          pt.z += Math.cos(elapsed * 1.1 + pt.phase) * dt * (sway * 0.75);
          if (pt.y < 0.4 || Math.abs(pt.x - focusX) > 34 || Math.abs(pt.z - focusZ) > 34) {
            pt.x = focusX + (Math.random() - 0.5) * 44;
            pt.z = focusZ + (Math.random() - 0.5) * 44;
            pt.y = 7 + Math.random() * 11;
          }
          this.dummy.position.set(pt.x, pt.y, pt.z);
          this.dummy.rotation.set(elapsed * 2.2 + pt.phase, elapsed * 1.6, pt.phase);
          this.dummy.scale.setScalar(this.weather === 'snow' ? 0.72 : isLeaves ? 1.35 : isSunny ? 0.65 : 1.0);
        }
        this.dummy.updateMatrix();
        this.petalMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.petalMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
  }
}
