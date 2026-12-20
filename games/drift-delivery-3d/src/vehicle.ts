/**
 * V3 Detailed 3D Vehicles + Custom Paint Liveries + Visible Physical 3D Upgrade Parts!
 * - Engine Lv >= 1: Twin Chrome Turbo Exhaust Stacks
 * - Tires Lv >= 1:  Sporty Rear Drift Wing / Spoiler + Beefier Tires
 * - Straps Lv >= 1: Reinforced Steel Roof Cargo Cage
 * - Armor Lv >= 1:  Heavy-Duty Front Steel Bullbar
 * - Plus chaotic multi-link textured cargo stack, stretching bungee straps & bobbing driver!
 */

import * as THREE from 'three';
import type { CargoDef, PaintLivery, VehicleDef } from './config';
import type { CargoLinkState, UpgradeLevels } from './physics';
import {
  makeAlloyRimTexture,
  makeCabDoorTexture,
  makeCorrugatedBedTexture,
  makeTailLightTexture,
  makeToonMat,
} from './toon';
import { instantiateStylizedVehicle, loadVehicleTemplate } from './vehicleModels';

export interface CargoPieceVisual {
  mesh: THREE.Object3D;
  baseY: number;
  tierIndex: number;
}

/** A copy of a real cargo piece tumbling off the truck (so what falls looks like what you carry). */
interface FlyingCargoPiece {
  obj: THREE.Object3D;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  restY: number;
  age: number;
}

/** Seconds a fallen piece stays on the road before it shrinks away. */
const FLYING_CARGO_LIFE = 3.2;

function attachInkOutline(
  mesh: THREE.Mesh,
  thickness: number,
  outlineMat: THREE.MeshBasicMaterial,
  outlines: THREE.Mesh[],
): void {
  const out = new THREE.Mesh(mesh.geometry, outlineMat);
  out.scale.set(1 + thickness, 1 + thickness, 1 + thickness);
  mesh.add(out);
  outlines.push(out);
}

function makeCargoBoxTexture(kind: 'ramen' | 'pizza' | 'ducks', bgHex: string, accentHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = bgHex;
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#24152e';
  g.lineWidth = 6;
  g.strokeRect(4, 4, 120, 120);

  g.fillStyle = accentHex;
  if (kind === 'ramen') {
    g.fillRect(0, 96, 128, 28);
    g.fillStyle = '#fff9ea';
    g.beginPath();
    g.arc(64, 58, 28, 0, Math.PI);
    g.fill();
    g.strokeStyle = '#fff9ea';
    g.lineWidth = 5;
    for (const sx of [48, 64, 80]) {
      g.beginPath();
      g.moveTo(sx, 48);
      g.quadraticCurveTo(sx + 6, 36, sx, 24);
      g.stroke();
    }
  } else if (kind === 'pizza') {
    for (let x = 8; x < 120; x += 16) {
      g.fillStyle = (x / 16) % 2 === 0 ? '#e63946' : '#fff7e6';
      g.fillRect(x, 8, 16, 14);
      g.fillRect(x, 106, 16, 14);
    }
    g.fillStyle = '#e63946';
    g.beginPath();
    g.moveTo(64, 30);
    g.lineTo(94, 92);
    g.lineTo(34, 92);
    g.closePath();
    g.fill();
    g.fillStyle = '#ffe047';
    g.beginPath();
    g.arc(64, 62, 6, 0, Math.PI * 2);
    g.arc(54, 78, 5, 0, Math.PI * 2);
    g.arc(74, 78, 5, 0, Math.PI * 2);
    g.fill();
  } else {
    g.fillStyle = '#a8692c';
    g.fillRect(8, 34, 112, 10);
    g.fillRect(8, 84, 112, 10);
    g.fillStyle = '#ffe033';
    g.beginPath();
    g.arc(64, 64, 18, 0, Math.PI * 2);
    g.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class DeliveryVehicleRig {
  public readonly root = new THREE.Group();
  public readonly chassis = new THREE.Group();
  public readonly cargoAnchor = new THREE.Group();
  public readonly wheels: THREE.Object3D[] = [];
  public readonly frontWheelPivots: THREE.Object3D[] = [];
  public readonly cargoPieces: CargoPieceVisual[] = [];
  /** World-space group for cargo knocked off the truck; add it to the scene once. */
  public readonly flyingCargo = new THREE.Group();
  private readonly flyingPieces: FlyingCargoPiece[] = [];

  private readonly outlineMeshes: THREE.Mesh[] = [];
  private readonly flameLeft: THREE.Mesh;
  private readonly flameRight: THREE.Mesh;
  private readonly flameMat: THREE.MeshBasicMaterial;
  private readonly stabilityBg: THREE.Mesh;
  private readonly stabilityBar: THREE.Mesh;
  private readonly stabilityMat: THREE.MeshBasicMaterial;
  private readonly shadowMesh: THREE.Mesh;
  private readonly underglowMesh: THREE.Mesh;
  private readonly underglowMat: THREE.MeshBasicMaterial;
  private readonly outlineMat: THREE.MeshBasicMaterial;
  private readonly bungeeLines: THREE.Line[] = [];
  private readonly tailLights: THREE.MeshBasicMaterial[] = [];
  private driverHead: THREE.Object3D | null = null;
  private readonly disposables: { dispose: () => void }[] = [];
  private readonly partDisposables: { dispose: () => void }[] = [];
  private buildGeneration = 0;
  private currentLowDetail = false;
  private readonly bedTex: THREE.Texture;
  private readonly crateTex: THREE.Texture;
  private readonly cabDoorTex: THREE.CanvasTexture;
  private readonly fallbackBedTex: THREE.CanvasTexture;
  private readonly tailTex: THREE.CanvasTexture;
  private readonly alloySilverTex: THREE.CanvasTexture;
  private readonly alloyGoldTex: THREE.CanvasTexture;

  private cargoBaseHeight = 1.15;

  constructor(vehicle: VehicleDef, paint: PaintLivery, cargo: CargoDef, upgrades: UpgradeLevels, lowDetail: boolean) {
    const loader = new THREE.TextureLoader();
    const sfx = lowDetail ? '-low' : '';
    this.bedTex = loader.load(`./art/tokyo-truck-bed${sfx}.webp`);
    this.bedTex.colorSpace = THREE.SRGBColorSpace;
    this.crateTex = loader.load(`./art/tokyo-crate${sfx}.webp`);
    this.crateTex.colorSpace = THREE.SRGBColorSpace;
    this.cabDoorTex = makeCabDoorTexture();
    this.fallbackBedTex = makeCorrugatedBedTexture();
    this.tailTex = makeTailLightTexture();
    this.alloySilverTex = makeAlloyRimTexture('#ebe5dc');
    this.alloyGoldTex = makeAlloyRimTexture('#f5be3b');
    this.disposables.push(
      this.bedTex,
      this.crateTex,
      this.cabDoorTex,
      this.fallbackBedTex,
      this.tailTex,
      this.alloySilverTex,
      this.alloyGoldTex,
    );

    this.outlineMat = new THREE.MeshBasicMaterial({ color: 0x21152b, side: THREE.BackSide });
    this.disposables.push(this.outlineMat);

    const shadowGeo = new THREE.CircleGeometry(2.25, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x221329,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowMesh.scale.set(0.88, 1, 1.38);
    this.shadowMesh.position.y = 0.05;
    this.root.add(this.shadowMesh);
    this.disposables.push(shadowGeo, shadowMat);

    // Diegetic ground-level Drift Charge / Nitro Underglow Ring!
    const glowGeo = new THREE.RingGeometry(1.55, 2.25, 24);
    glowGeo.rotateX(-Math.PI / 2);
    this.underglowMat = new THREE.MeshBasicMaterial({
      color: 0x36e8ff,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.underglowMesh = new THREE.Mesh(glowGeo, this.underglowMat);
    this.underglowMesh.scale.set(0.88, 1, 1.32);
    this.underglowMesh.position.y = 0.065;
    this.underglowMesh.visible = false;
    this.root.add(this.underglowMesh);
    this.disposables.push(glowGeo, this.underglowMat);

    this.root.add(this.chassis);

    const flameGeo = new THREE.ConeGeometry(0.32, 1.65, 8);
    flameGeo.rotateX(-Math.PI / 2);
    this.flameMat = new THREE.MeshBasicMaterial({ color: 0x48e5ff, transparent: true, opacity: 0.94 });
    this.flameLeft = new THREE.Mesh(flameGeo, this.flameMat);
    this.flameRight = new THREE.Mesh(flameGeo, this.flameMat);
    this.flameLeft.position.set(-0.56, 0.48, -2.42);
    this.flameRight.position.set(0.56, 0.48, -2.42);
    this.flameLeft.visible = false;
    this.flameRight.visible = false;
    this.chassis.add(this.flameLeft, this.flameRight);
    this.disposables.push(flameGeo, this.flameMat);

    const stabBgGeo = new THREE.PlaneGeometry(1.72, 0.22);
    const stabBgMat = new THREE.MeshBasicMaterial({ color: 0x1d1226, side: THREE.DoubleSide });
    this.stabilityBg = new THREE.Mesh(stabBgGeo, stabBgMat);
    this.stabilityBg.position.set(0, 0.85, -2.06);
    this.chassis.add(this.stabilityBg);

    const stabGeo = new THREE.PlaneGeometry(1.58, 0.13);
    this.stabilityMat = new THREE.MeshBasicMaterial({ color: 0x5df28f, side: THREE.DoubleSide });
    this.stabilityBar = new THREE.Mesh(stabGeo, this.stabilityMat);
    this.stabilityBar.position.set(0, 0.85, -2.08);
    this.chassis.add(this.stabilityBar);
    this.disposables.push(stabBgGeo, stabBgMat, stabGeo, this.stabilityMat);

    this.chassis.add(this.cargoAnchor);

    const cordMat = new THREE.LineBasicMaterial({ color: 0x2d2038 });
    this.disposables.push(cordMat);
    for (let b = 0; b < 2; b++) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-0.9, 0, 0),
        new THREE.Vector3(0, 2, 0),
        new THREE.Vector3(0.9, 0, 0),
      ]);
      const line = new THREE.Line(geo, cordMat);
      this.cargoAnchor.add(line);
      this.bungeeLines.push(line);
      this.disposables.push(geo);
    }

    this.rebuild(vehicle, paint, cargo, upgrades, lowDetail);
  }

  public rebuild(
    vehicle: VehicleDef,
    paint: PaintLivery,
    cargo: CargoDef,
    upgrades: UpgradeLevels,
    lowDetail: boolean,
    forcePaint = false,
  ): void {
    this.buildGeneration++;
    const gen = this.buildGeneration;
    this.currentLowDetail = lowDetail;
    this.clearFlyingCargo();

    for (let i = this.chassis.children.length - 1; i >= 0; i--) {
      const child = this.chassis.children[i];
      if (child.userData.vehiclePart) this.chassis.remove(child);
    }
    for (let i = this.cargoAnchor.children.length - 1; i >= 0; i--) {
      const child = this.cargoAnchor.children[i];
      if (!this.bungeeLines.includes(child as THREE.Line)) {
        this.cargoAnchor.remove(child);
      }
    }
    for (const d of this.partDisposables) d.dispose();
    this.partDisposables.length = 0;

    this.wheels.length = 0;
    this.frontWheelPivots.length = 0;
    this.cargoPieces.length = 0;
    this.outlineMeshes.length = 0;
    this.tailLights.length = 0;
    this.driverHead = null;

    this.cargoBaseHeight = vehicle.cargoAnchorY;
    this.cargoAnchor.position.set(0, vehicle.cargoAnchorY, vehicle.cargoAnchorZ);
    // Keep the entire cargo tower (including its top!) comfortably visible inside the camera frame,
    // especially on tall roof-mounted vehicles like the Tokyo Sushi Truck!
    const stackScaleY = vehicle.cargoAnchorY > 1.6 ? 0.56 : vehicle.cargoAnchorY > 1.15 ? 0.74 : 0.84;
    this.cargoAnchor.scale.set(0.92, stackScaleY, 0.92);

    this.buildUpgradeParts(vehicle, paint, upgrades, forcePaint);
    this.buildCargoStack(cargo);
    this.setLowDetail(lowDetail);

    // Load & stylize the real 3D GLB vehicle (Hero Nano Banana Kei-Truck or JDM Garage GLB!)
    const applyPaintTint = forcePaint || paint.id !== 'sunset';
    void loadVehicleTemplate(vehicle.modelUrl)
      .then((template) => {
        if (this.buildGeneration !== gen) return;
        const res = instantiateStylizedVehicle(template, {
          isHeroKei: vehicle.id === 'kei' || vehicle.id === 'scooter',
          applyPaintTint,
          paintId: paint.id,
          bodyTintHex: paint.bodyColor,
          accentTintHex: paint.accentColor,
          outlineMat: this.outlineMat,
          addInkOutlines: vehicle.id === 'kei' || vehicle.id === 'scooter',
          lowDetail: this.currentLowDetail,
        });
        res.group.userData.vehiclePart = true;
        this.chassis.add(res.group);
        for (const w of res.wheels) {
          w.rotation.order = 'YXZ';
          this.wheels.push(w);
        }
        for (const fp of res.frontWheelPivots) {
          fp.rotation.order = 'YXZ';
          this.frontWheelPivots.push(fp);
        }
        for (const tl of res.tailLights) this.tailLights.push(tl);
        for (const out of res.outlines) this.outlineMeshes.push(out);
        for (const d of res.disposables) this.partDisposables.push(d);
        this.setLowDetail(this.currentLowDetail);
      })
      .catch((err) => {
        console.warn('[vehicle] GLB load failed, using procedural fallback:', vehicle.modelUrl, err);
        if (this.buildGeneration !== gen) return;
        this.buildVehicleBody(vehicle, paint, upgrades, forcePaint);
        this.setLowDetail(this.currentLowDetail);
      });
  }

  private buildUpgradeParts(v: VehicleDef, paint: PaintLivery, upgrades: UpgradeLevels, forcePaint = false): void {
    const usePaint = forcePaint || paint.id !== 'sunset' || v.id === 'kei';
    const accentCol = usePaint ? paint.accentColor : v.accentColor;

    const accentMat = makeToonMat({ color: accentCol, map: this.cabDoorTex });
    const darkMat = makeToonMat({ color: 0x261f30 });
    const rubberMat = makeToonMat({ color: 0x1b1623 });
    const chromeMat = makeToonMat({ color: 0xe6eff8 });
    this.partDisposables.push(accentMat, darkMat, rubberMat, chromeMat);

    const makeOutlined = (geo: THREE.BufferGeometry, mat: THREE.Material, thick = 0.04): THREE.Mesh => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      attachInkOutline(m, thick, this.outlineMat, this.outlineMeshes);
      this.partDisposables.push(geo);
      return m;
    };

    // 1. Engine >= 1: Sleek JDM Twin Angled Titanium-Tipped Turbo Exhausts!
    if (upgrades.engine >= 1) {
      const pipeGeo = new THREE.CylinderGeometry(0.08, 0.095, 0.52, 12);
      pipeGeo.rotateX(Math.PI / 2 - 0.14);
      const tipGeo = new THREE.CylinderGeometry(0.09, 0.085, 0.14, 12);
      tipGeo.rotateX(Math.PI / 2 - 0.14);
      const boreGeo = new THREE.CylinderGeometry(0.064, 0.064, 0.04, 10);
      boreGeo.rotateX(Math.PI / 2 - 0.14);
      const tipMat = makeToonMat({ color: 0x4ca6e8 });
      this.partDisposables.push(pipeGeo, tipGeo, boreGeo, tipMat);
      for (const side of [-1, 1]) {
        const pipe = makeOutlined(pipeGeo, chromeMat, 0.03);
        pipe.position.set(side * 0.56, 0.34, -2.08);
        this.addPart(pipe);
        const tip = new THREE.Mesh(tipGeo, tipMat);
        tip.position.set(side * 0.56, 0.37, -2.34);
        this.addPart(tip);
        const bore = new THREE.Mesh(boreGeo, rubberMat);
        bore.position.set(side * 0.56, 0.38, -2.40);
        this.addPart(bore);
      }
    }

    // 2. Tires >= 1: Carbon GT Rear Drift Wing (or Front Carbon Aero Canards + Side Winglets if vehicle already has a wing!)
    if (upgrades.tires >= 1) {
      if (v.hasBuiltInWing) {
        // Vehicle already has a built-in wing (R34 GT-R, Endurance GT): mount aggressive front bumper dive-plane canards + side aero fins!
        const canardGeo = new THREE.BoxGeometry(0.18, 0.04, 0.28);
        const sideFinGeo = new THREE.BoxGeometry(0.12, 0.14, 0.42);
        this.partDisposables.push(canardGeo, sideFinGeo);
        for (const side of [-1, 1]) {
          for (const cy of [0.34, 0.48]) {
            const canard = makeOutlined(canardGeo, darkMat, 0.03);
            canard.position.set(side * 0.96, cy, 1.88);
            canard.rotation.z = side * 0.24;
            canard.rotation.x = 0.14;
            this.addPart(canard);
          }
          const fin = makeOutlined(sideFinGeo, accentMat, 0.03);
          fin.position.set(side * 0.96, 0.24, -0.82);
          this.addPart(fin);
        }
      } else {
        const strutH = 0.38;
        const strutGeo = new THREE.BoxGeometry(0.08, strutH, 0.18);
        const wingGeo = new THREE.BoxGeometry(2.08, 0.075, 0.42);
        const endGeo = new THREE.BoxGeometry(0.06, 0.25, 0.48);
        this.partDisposables.push(strutGeo, wingGeo, endGeo);
        const wingY = v.wingY;
        const wingZ = v.wingZ;
        for (const side of [-1, 1]) {
          const strut = new THREE.Mesh(strutGeo, darkMat);
          strut.position.set(side * 0.58, wingY - strutH * 0.46, wingZ);
          this.addPart(strut);
          const endplate = makeOutlined(endGeo, accentMat, 0.035);
          endplate.position.set(side * 1.05, wingY + 0.04, wingZ - 0.03);
          this.addPart(endplate);
        }
        const blade = makeOutlined(wingGeo, darkMat, 0.035);
        blade.position.set(0, wingY + 0.05, wingZ - 0.04);
        blade.rotation.x = 0.16;
        this.addPart(blade);
      }
    }

    // 3. Straps >= 1: Open Tubular Steel Cargo Cage Frame (4 corner posts + side rails + crossbars!)
    if (upgrades.straps >= 1) {
      const cageW = 1.62;
      const cageL = 1.66;
      const cageH = 0.72;
      const postGeo = new THREE.CylinderGeometry(0.032, 0.032, cageH, 8);
      const sideBarGeo = new THREE.CylinderGeometry(0.028, 0.028, cageL, 8);
      sideBarGeo.rotateX(Math.PI / 2);
      const crossBarGeo = new THREE.CylinderGeometry(0.028, 0.028, cageW, 8);
      crossBarGeo.rotateZ(Math.PI / 2);
      this.partDisposables.push(postGeo, sideBarGeo, crossBarGeo);

      const baseY = this.cargoBaseHeight + 0.02;
      const cz = v.cargoAnchorZ;
      for (const sx of [-cageW * 0.5, cageW * 0.5]) {
        for (const sz of [-cageL * 0.5, cageL * 0.5]) {
          const post = new THREE.Mesh(postGeo, chromeMat);
          post.position.set(sx, baseY + cageH * 0.5, cz + sz);
          post.castShadow = true;
          this.addPart(post);
        }
        // Top & mid horizontal side rails
        for (const ry of [baseY + cageH * 0.48, baseY + cageH]) {
          const bar = new THREE.Mesh(sideBarGeo, chromeMat);
          bar.position.set(sx, ry, cz);
          this.addPart(bar);
        }
      }
      // Front & rear top crossbars
      for (const sz of [-cageL * 0.5, cageL * 0.5]) {
        const cross = new THREE.Mesh(crossBarGeo, chromeMat);
        cross.position.set(0, baseY + cageH, cz + sz);
        this.addPart(cross);
      }
    }

    // 4. Armor >= 1: Heavy-Duty Tubular Front Steel Bullbar + Amber Fog Lamps!
    if (upgrades.armor >= 1) {
      const barTopGeo = new THREE.BoxGeometry(2.02, 0.11, 0.13);
      const barBotGeo = new THREE.BoxGeometry(2.02, 0.11, 0.13);
      const uprightGeo = new THREE.BoxGeometry(0.11, 0.62, 0.14);
      const fogGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.10, 10);
      fogGeo.rotateX(Math.PI / 2);
      const fogMat = new THREE.MeshBasicMaterial({ color: 0xffb830 });
      this.partDisposables.push(barTopGeo, barBotGeo, uprightGeo, fogGeo, fogMat);

      const topB = makeOutlined(barTopGeo, chromeMat, 0.035);
      topB.position.set(0, 0.86, 2.16);
      const botB = makeOutlined(barBotGeo, chromeMat, 0.035);
      botB.position.set(0, 0.48, 2.16);
      this.addPart(topB);
      this.addPart(botB);
      for (const side of [-1, 1]) {
        const up = makeOutlined(uprightGeo, chromeMat, 0.035);
        up.position.set(side * 0.54, 0.67, 2.16);
        this.addPart(up);
        const fog = new THREE.Mesh(fogGeo, fogMat);
        fog.position.set(side * 0.34, 0.72, 2.24);
        this.addPart(fog);
      }
    }
  }

  private addPart(obj: THREE.Object3D): void {
    obj.userData.vehiclePart = true;
    this.chassis.add(obj);
  }

  private buildVehicleBody(v: VehicleDef, paint: PaintLivery, upgrades: UpgradeLevels, forcePaint = false): void {
    // Use selected custom Paint Livery when explicitly previewing/customizing or on the Kei-Truck!
    const usePaint = forcePaint || paint.id !== 'sunset' || v.id === 'kei';
    const bodyCol = usePaint ? paint.bodyColor : v.bodyColor;
    const accentCol = usePaint ? paint.accentColor : v.accentColor;
    const cabCol = usePaint ? paint.cabColor : v.cabColor;

    // Anime Cel-Shaded Materials with Nano Banana corrugated bed & ink-lined cab door panels!
    const bodyMat = makeToonMat({ color: bodyCol, map: this.bedTex });
    const cabMat = makeToonMat({ color: cabCol, map: this.cabDoorTex });
    const accentMat = makeToonMat({ color: accentCol, map: this.cabDoorTex });
    const plainBodyMat = makeToonMat({ color: bodyCol });
    const darkMat = makeToonMat({ color: 0x2a2136 });
    const rubberMat = makeToonMat({ color: 0x1e1826 });
    const chromeMat = makeToonMat({ color: 0xe6eff8 });
    const glassMat = makeToonMat({ color: 0x3b5878 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff5c0 });
    const amberMat = new THREE.MeshBasicMaterial({ color: 0xffa629 });
    const tailMat = new THREE.MeshBasicMaterial({ map: this.tailTex, color: 0xffffff });
    const plateMat = new THREE.MeshBasicMaterial({ color: 0xf7f2e6 });
    const capMat = makeToonMat({ color: 0xe64539 });
    const skinMat = makeToonMat({ color: 0xffd5b8 });
    this.tailLights.push(tailMat);
    this.disposables.push(
      bodyMat,
      cabMat,
      accentMat,
      plainBodyMat,
      darkMat,
      rubberMat,
      chromeMat,
      glassMat,
      lampMat,
      amberMat,
      tailMat,
      plateMat,
      capMat,
      skinMat,
    );

    const makeOutlined = (geo: THREE.BufferGeometry, mat: THREE.Material, thick = 0.045): THREE.Mesh => {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      attachInkOutline(m, thick, this.outlineMat, this.outlineMeshes);
      this.disposables.push(geo);
      return m;
    };

    // Lower two-tone coral/accent body skirt + dark under-chassis frame & differential!
    const base = makeOutlined(new THREE.BoxGeometry(1.94, 0.48, 3.92), accentMat, 0.04);
    base.position.set(0, 0.62, 0);
    this.addPart(base);

    // Underside axle, rear differential & realistic steel muffler pipe (visible behind rear bumper!)
    const axleGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.72, 8);
    axleGeo.rotateZ(Math.PI / 2);
    const axle = new THREE.Mesh(axleGeo, rubberMat);
    axle.position.set(0, 0.36, -1.18);
    const diff = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 8), darkMat);
    diff.position.set(0, 0.36, -1.18);
    const stockPipeGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.72, 8);
    stockPipeGeo.rotateX(Math.PI / 2);
    const stockPipe = new THREE.Mesh(stockPipeGeo, chromeMat);
    stockPipe.position.set(0.46, 0.36, -1.96);
    this.addPart(axle);
    this.addPart(diff);
    this.addPart(stockPipe);
    this.disposables.push(axleGeo, stockPipeGeo);

    // Sculpted Front & Rear Bumpers + Recessed Japanese Kei License Plate + Rear Rubber Mudflaps!
    const fBumper = makeOutlined(new THREE.BoxGeometry(2.04, 0.28, 0.28), darkMat, 0.035);
    fBumper.position.set(0, 0.45, 2.02);
    const rBumper = makeOutlined(new THREE.BoxGeometry(2.04, 0.24, 0.24), darkMat, 0.035);
    rBumper.position.set(0, 0.43, -2.0);
    const rPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.06), plateMat);
    rPlate.position.set(0, 0.56, -2.03);
    const plateRim = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.33, 0.04), darkMat);
    plateRim.position.set(0, 0.56, -2.01);
    const fGrill = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 0.08), darkMat);
    fGrill.position.set(0, 0.86, 1.98);
    this.addPart(fBumper);
    this.addPart(rBumper);
    this.addPart(plateRim);
    this.addPart(rPlate);
    this.addPart(fGrill);

    // 4 Rubber mudflaps behind front & rear tires (straight from the reference art!)
    const flapGeo = new THREE.BoxGeometry(0.36, 0.34, 0.05);
    this.disposables.push(flapGeo);
    for (const side of [-1, 1]) {
      const rFlap = new THREE.Mesh(flapGeo, rubberMat);
      rFlap.position.set(side * 0.88, 0.32, -1.64);
      rFlap.rotation.x = 0.14;
      this.addPart(rFlap);
    }

    if (v.style === 'van' || v.style === 'icecream') {
      const hull = makeOutlined(new THREE.BoxGeometry(1.96, 1.4, 3.72), bodyMat, 0.045);
      hull.position.set(0, 1.5, -0.05);
      this.addPart(hull);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.34, 3.76), accentMat);
      stripe.position.set(0, 1.08, -0.05);
      this.addPart(stripe);
      const wind = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.62, 0.08), glassMat);
      wind.position.set(0, 1.66, 1.82);
      this.addPart(wind);
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.14, 2.65), darkMat);
      rack.position.set(0, 2.25, -0.25);
      this.addPart(rack);

      if (v.style === 'icecream') {
        // Iconic Rocket Gelato Van: Giant 3D rooftop Gelato Cone mascot + side rocket pods!
        const coneMat = new THREE.MeshLambertMaterial({ color: 0xe6a55c });
        const scoopMat = new THREE.MeshLambertMaterial({ color: 0xff70a6 });
        const podMat = new THREE.MeshLambertMaterial({ color: 0x36e8ff });
        this.disposables.push(coneMat, scoopMat, podMat);

        const cone = makeOutlined(new THREE.ConeGeometry(0.32, 0.72, 10), coneMat, 0.04);
        cone.rotation.x = Math.PI;
        cone.position.set(0, 2.62, 1.15);
        const scoop = makeOutlined(new THREE.SphereGeometry(0.36, 10, 10), scoopMat, 0.04);
        scoop.position.set(0, 3.05, 1.15);
        this.addPart(cone);
        this.addPart(scoop);

        const podGeo = new THREE.CylinderGeometry(0.24, 0.28, 1.6, 10);
        podGeo.rotateX(Math.PI / 2);
        this.disposables.push(podGeo);
        for (const side of [-1, 1]) {
          const pod = makeOutlined(podGeo, podMat, 0.04);
          pod.position.set(side * 1.16, 0.96, -0.8);
          this.addPart(pod);
        }
      }

      this.cargoBaseHeight = 2.34;
      this.cargoAnchor.position.set(0, this.cargoBaseHeight, -0.25);
    } else if (v.style === 'scooter') {
      const cab = makeOutlined(new THREE.BoxGeometry(1.5, 1.38, 1.44), cabMat, 0.052);
      cab.position.set(0, 1.44, 0.86);
      this.addPart(cab);
      const canopy = makeOutlined(new THREE.BoxGeometry(1.62, 0.14, 1.72), accentMat, 0.04);
      canopy.position.set(0, 2.18, 0.78);
      this.addPart(canopy);
      const bed = makeOutlined(new THREE.BoxGeometry(1.78, 0.58, 2.08), bodyMat, 0.05);
      bed.position.set(0, 1.0, -0.82);
      this.addPart(bed);
      const wind = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.58, 0.08), glassMat);
      wind.position.set(0, 1.64, 1.59);
      this.addPart(wind);
      this.cargoBaseHeight = 1.24;
      this.cargoAnchor.position.set(0, this.cargoBaseHeight, -0.82);
    } else if (v.style === 'pickup') {
      // Sleek Initial-D Sakura Drift Ute: Proper long sloped front hood, low cab, wide rear fenders!
      const hood = makeOutlined(new THREE.BoxGeometry(1.94, 0.62, 1.35), bodyMat, 0.045);
      hood.position.set(0, 1.02, 1.32);
      this.addPart(hood);
      const cab = makeOutlined(new THREE.BoxGeometry(1.86, 0.92, 1.25), cabMat, 0.045);
      cab.position.set(0, 1.52, 0.28);
      this.addPart(cab);
      const wind = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.58, 0.08), glassMat);
      wind.position.set(0, 1.58, 0.96);
      wind.rotation.x = -0.34;
      this.addPart(wind);

      const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.24, 1.75), bodyMat);
      bedFloor.position.set(0, 0.96, -1.08);
      this.addPart(bedFloor);
      for (const side of [-1, 1]) {
        const wall = makeOutlined(new THREE.BoxGeometry(0.18, 0.54, 1.78), accentMat, 0.045);
        wall.position.set(side * 0.94, 1.2, -1.08);
        this.addPart(wall);
      }
      const tailGate = makeOutlined(new THREE.BoxGeometry(1.98, 0.54, 0.14), bodyMat, 0.045);
      tailGate.position.set(0, 1.2, -1.94);
      this.addPart(tailGate);

      this.cargoBaseHeight = 1.08;
      this.cargoAnchor.position.set(0, this.cargoBaseHeight, -1.08);
    } else if (v.style === 'buggy') {
      // Aggressive Turbo Crate Buggy: Exposed tubular roll-cage, roof rally lightbar & armored hood!
      const nose = makeOutlined(new THREE.BoxGeometry(1.72, 0.52, 1.35), bodyMat, 0.045);
      nose.position.set(0, 1.0, 1.25);
      nose.rotation.x = 0.12;
      this.addPart(nose);

      // Tubular exposed roll-cage frame
      const barGeo = new THREE.CylinderGeometry(0.065, 0.065, 1.35, 8);
      this.disposables.push(barGeo);
      for (const side of [-1, 1]) {
        const aPillar = new THREE.Mesh(barGeo, darkMat);
        aPillar.position.set(side * 0.78, 1.56, 0.85);
        aPillar.rotation.x = -0.35;
        const bPillar = new THREE.Mesh(barGeo, darkMat);
        bPillar.position.set(side * 0.78, 1.56, -0.15);
        const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.55), darkMat);
        sideRail.position.set(side * 0.78, 2.18, 0.25);
        this.addPart(aPillar);
        this.addPart(bPillar);
        this.addPart(sideRail);
      }
      const roofBar = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.12, 0.14), accentMat);
      roofBar.position.set(0, 2.22, 0.72);
      this.addPart(roofBar);
      // 4 glowing rally roof floodlights
      const spotGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.12, 8);
      spotGeo.rotateX(Math.PI / 2);
      this.disposables.push(spotGeo);
      for (const sx of [-0.52, -0.18, 0.18, 0.52]) {
        const sp = new THREE.Mesh(spotGeo, lampMat);
        sp.position.set(sx, 2.34, 0.78);
        this.addPart(sp);
      }

      const bed = makeOutlined(new THREE.BoxGeometry(1.92, 0.42, 1.75), bodyMat, 0.045);
      bed.position.set(0, 1.04, -1.04);
      this.addPart(bed);

      this.cargoBaseHeight = 1.24;
      this.cargoAnchor.position.set(0, this.cargoBaseHeight, -1.04);
    } else {
      const cab = makeOutlined(new THREE.BoxGeometry(1.9, 1.3, 1.48), cabMat, 0.048);
      cab.position.set(0, 1.46, 1.1);
      this.addPart(cab);

      const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.62, 0.08), glassMat);
      frontGlass.position.set(0, 1.64, 1.85);
      // Side window glass panes + crisp rubber frame!
      const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.93, 0.54, 0.88), glassMat);
      sideGlass.position.set(0, 1.66, 1.15);
      const rearFrame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.56, 0.06), darkMat);
      rearFrame.position.set(0, 1.66, 0.35);
      const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.46, 0.09), glassMat);
      rearGlass.position.set(0, 1.66, 0.35);
      this.addPart(frontGlass);
      this.addPart(sideGlass);
      this.addPart(rearFrame);
      this.addPart(rearGlass);

      // Twin windshield wiper blades + roof rain drip-rail trim!
      const wiperGeo = new THREE.BoxGeometry(0.42, 0.04, 0.04);
      const roofCap = makeOutlined(new THREE.BoxGeometry(1.94, 0.09, 1.54), plainBodyMat, 0.03);
      roofCap.position.set(0, 2.13, 1.1);
      this.addPart(roofCap);
      this.disposables.push(wiperGeo);
      for (const wx of [-0.36, 0.36]) {
        const wiper = new THREE.Mesh(wiperGeo, rubberMat);
        wiper.position.set(wx, 1.38, 1.9);
        wiper.rotation.z = 0.26;
        this.addPart(wiper);
      }

      // Side mirrors mounted on real angled steel stalks!
      const mirGeo = new THREE.BoxGeometry(0.22, 0.34, 0.12);
      const stalkGeo = new THREE.BoxGeometry(0.22, 0.05, 0.05);
      this.disposables.push(mirGeo, stalkGeo);
      for (const side of [-1, 1]) {
        const stalk = new THREE.Mesh(stalkGeo, darkMat);
        stalk.position.set(side * 1.02, 1.48, 1.68);
        const mir = makeOutlined(mirGeo, darkMat, 0.03);
        mir.position.set(side * 1.14, 1.56, 1.68);
        this.addPart(stalk);
        this.addPart(mir);
      }

      const drv = new THREE.Group();
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), skinMat);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.14, 10), capMat);
      cap.position.y = 0.16;
      drv.add(head, cap);
      drv.position.set(0.36, 1.62, 1.02);
      this.addPart(drv);
      this.driverHead = drv;

      // Corrugated Kei-Truck cargo bed with Nano Banana ribbed metal walls, latches & 3-bar safety rack!
      const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.22, 2.28), plainBodyMat);
      bedFloor.position.set(0, 0.92, -0.78);
      this.addPart(bedFloor);

      for (const side of [-1, 1]) {
        const wall = makeOutlined(new THREE.BoxGeometry(0.14, 0.52, 2.26), bodyMat, 0.04);
        wall.position.set(side * 0.92, 1.2, -0.78);
        this.addPart(wall);
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.15, 6), darkMat);
        bar.position.set(side * 0.84, 1.68, 0.26);
        this.addPart(bar);
      }
      // Iconic 3 vertical rear cab window steel protector bars (just like the reference photo!)
      for (const bx of [-0.42, 0, 0.42]) {
        const vBar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6), darkMat);
        vBar.position.set(bx, 1.84, 0.26);
        this.addPart(vBar);
      }
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.09, 0.09), darkMat);
      topBar.position.set(0, 2.22, 0.26);
      this.addPart(topBar);

      // Corrugated Nano Banana Tailgate with black latches & tie-down rail!
      const tailGate = makeOutlined(new THREE.BoxGeometry(1.94, 0.52, 0.14), bodyMat, 0.04);
      tailGate.position.set(0, 1.2, -1.89);
      this.addPart(tailGate);

      this.cargoBaseHeight = 1.04;
      this.cargoAnchor.position.set(0, this.cargoBaseHeight, -0.78);
    }

    // === VISIBLE PHYSICAL 3D UPGRADE PARTS (Instantly previewable in 3D Showroom Garage!) ===
    // 1. Engine >= 1: Sleek JDM Twin Angled Titanium-Tipped Turbo Exhausts with Hollow Bore!
    if (upgrades.engine >= 1) {
      const pipeGeo = new THREE.CylinderGeometry(0.085, 0.1, 0.56, 12);
      pipeGeo.rotateX(Math.PI / 2 - 0.14);
      const tipGeo = new THREE.CylinderGeometry(0.095, 0.09, 0.14, 12);
      tipGeo.rotateX(Math.PI / 2 - 0.14);
      const boreGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.04, 10);
      boreGeo.rotateX(Math.PI / 2 - 0.14);
      const tipMat = makeToonMat({ color: 0x4ca6e8 });
      this.disposables.push(pipeGeo, tipGeo, boreGeo, tipMat);
      for (const side of [-1, 1]) {
        const pipe = makeOutlined(pipeGeo, chromeMat, 0.035);
        pipe.position.set(side * 0.56, 0.42, -2.14);
        this.addPart(pipe);
        const tip = new THREE.Mesh(tipGeo, tipMat);
        tip.position.set(side * 0.56, 0.45, -2.42);
        this.addPart(tip);
        const bore = new THREE.Mesh(boreGeo, rubberMat);
        bore.position.set(side * 0.56, 0.46, -2.48);
        this.addPart(bore);
      }
    }

    // 2. Tires >= 1: Sleek Carbon GT Rear Drift Wing with Endplates!
    if (upgrades.tires >= 1) {
      const strutH = v.style === 'pickup' ? 0.56 : 0.36;
      const strutGeo = new THREE.BoxGeometry(0.1, strutH, 0.2);
      const wingGeo = new THREE.BoxGeometry(2.18, 0.09, 0.46);
      const endGeo = new THREE.BoxGeometry(0.07, 0.28, 0.52);
      this.disposables.push(strutGeo, wingGeo, endGeo);
      const wingY = v.style === 'van' || v.style === 'icecream' ? 2.48 : v.style === 'pickup' ? 1.88 : 2.34;
      const wingZ = v.style === 'van' || v.style === 'icecream' ? -1.65 : v.style === 'pickup' ? -1.76 : 0.62;
      for (const side of [-1, 1]) {
        const strut = new THREE.Mesh(strutGeo, darkMat);
        strut.position.set(side * 0.66, wingY - strutH * 0.46, wingZ);
        this.addPart(strut);
        const endplate = makeOutlined(endGeo, accentMat, 0.04);
        endplate.position.set(side * 1.1, wingY + 0.04, wingZ - 0.03);
        this.addPart(endplate);
      }
      const blade = makeOutlined(wingGeo, darkMat, 0.04);
      blade.position.set(0, wingY + 0.05, wingZ - 0.04);
      blade.rotation.x = 0.16;
      this.addPart(blade);
    }

    // 3. Straps >= 1: Reinforced Tubular Steel Cargo Cage Frame!
    if (upgrades.straps >= 1) {
      const railGeo = new THREE.BoxGeometry(0.11, 0.85, 2.25);
      const crossGeo = new THREE.BoxGeometry(1.96, 0.1, 0.1);
      this.disposables.push(railGeo, crossGeo);
      for (const side of [-1, 1]) {
        const rail = makeOutlined(railGeo, chromeMat, 0.04);
        rail.position.set(side * 0.96, this.cargoBaseHeight + 0.5, -0.82);
        this.addPart(rail);
      }
      const cross1 = new THREE.Mesh(crossGeo, chromeMat);
      cross1.position.set(0, this.cargoBaseHeight + 0.92, -0.1);
      const cross2 = new THREE.Mesh(crossGeo, chromeMat);
      cross2.position.set(0, this.cargoBaseHeight + 0.92, -1.55);
      this.addPart(cross1);
      this.addPart(cross2);
    }

    // 4. Armor >= 1: Heavy-Duty Tubular Front Steel Bullbar + Amber Fog Lamps!
    if (upgrades.armor >= 1) {
      const barTopGeo = new THREE.BoxGeometry(2.2, 0.14, 0.16);
      const barBotGeo = new THREE.BoxGeometry(2.2, 0.14, 0.16);
      const uprightGeo = new THREE.BoxGeometry(0.14, 0.72, 0.18);
      const fogGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.12, 10);
      fogGeo.rotateX(Math.PI / 2);
      const fogMat = new THREE.MeshBasicMaterial({ color: 0xffb830 });
      this.disposables.push(barTopGeo, barBotGeo, uprightGeo, fogGeo, fogMat);

      const topB = makeOutlined(barTopGeo, chromeMat, 0.04);
      topB.position.set(0, 1.0, 2.24);
      const botB = makeOutlined(barBotGeo, chromeMat, 0.04);
      botB.position.set(0, 0.56, 2.24);
      this.addPart(topB);
      this.addPart(botB);
      for (const side of [-1, 1]) {
        const up = makeOutlined(uprightGeo, chromeMat, 0.04);
        up.position.set(side * 0.58, 0.78, 2.24);
        this.addPart(up);
        const fog = new THREE.Mesh(fogGeo, fogMat);
        fog.position.set(side * 0.36, 0.84, 2.34);
        this.addPart(fog);
      }
    }

    // Detailed Multi-Lens Headlights (+ Amber Turn Signals) & Multi-Chamber JDM Tail-Lights!
    const lampGeo = new THREE.BoxGeometry(0.36, 0.26, 0.1);
    const turnGeo = new THREE.BoxGeometry(0.14, 0.22, 0.11);
    const tailGeo = new THREE.BoxGeometry(0.48, 0.22, 0.1);
    this.disposables.push(lampGeo, turnGeo, tailGeo);
    for (const side of [-1, 1]) {
      const hl = new THREE.Mesh(lampGeo, lampMat);
      hl.position.set(side * 0.62, 0.88, 1.98);
      const turn = new THREE.Mesh(turnGeo, amberMat);
      turn.position.set(side * 0.88, 0.88, 1.97);
      this.addPart(hl);
      this.addPart(turn);
      const tl = new THREE.Mesh(tailGeo, tailMat);
      tl.position.set(side * 0.68, 0.66, -1.99);
      this.addPart(tl);
    }

    // Detailed 6-Spoke JDM Alloy Wheels + Sculpted Fender Wheel-Well Arches!
    const wheelR = v.style === 'buggy' ? 0.54 : 0.44;
    const wheelW = v.style === 'buggy' ? 0.48 : upgrades.tires >= 1 ? 0.46 : 0.36;
    const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, wheelW, 18);
    wheelGeo.rotateZ(Math.PI / 2);
    const hubCapGeo = new THREE.CircleGeometry(wheelR * 0.66, 16);
    const archGeo = new THREE.BoxGeometry(0.16, 0.24, wheelR * 2.25);
    const activeRimMat = new THREE.MeshBasicMaterial({
      map: upgrades.tires >= 1 ? this.alloyGoldTex : this.alloySilverTex,
    });
    this.disposables.push(wheelGeo, hubCapGeo, archGeo, activeRimMat);

    const wheelCoords: [number, number, boolean][] =
      v.style === 'scooter'
        ? [
            [0, 1.4, true],
            [-0.96, -1.18, false],
            [0.96, -1.18, false],
          ]
        : [
            [-0.98, 1.26, true],
            [0.98, 1.26, true],
            [-0.98, -1.18, false],
            [0.98, -1.18, false],
          ];

    for (const [wx, wz, isFront] of wheelCoords) {
      if (wx !== 0) {
        const arch = new THREE.Mesh(archGeo, rubberMat);
        arch.position.set(Math.sign(wx) * 0.98, 0.82, wz);
        this.addPart(arch);
      }
      const pivot = new THREE.Group();
      pivot.position.set(wx, wheelR, wz);
      const wMesh = new THREE.Group();
      const tire = new THREE.Mesh(wheelGeo, rubberMat);
      tire.castShadow = true;
      // 6-Spoke JDM alloy rim face on BOTH sides of the wheel!
      const rimOut = new THREE.Mesh(hubCapGeo, activeRimMat);
      rimOut.rotation.y = Math.PI / 2;
      rimOut.position.x = wheelW * 0.5 + 0.008;
      const rimIn = new THREE.Mesh(hubCapGeo, activeRimMat);
      rimIn.rotation.y = -Math.PI / 2;
      rimIn.position.x = -wheelW * 0.5 - 0.008;
      wMesh.add(tire, rimOut, rimIn);
      pivot.add(wMesh);
      this.addPart(pivot);
      this.wheels.push(wMesh);
      if (isFront) this.frontWheelPivots.push(pivot);
    }
  }

  private buildCargoStack(cargo: CargoDef): void {
    const addPiece = (mesh: THREE.Object3D, baseY: number, tierIndex: number) => {
      mesh.position.set(0, baseY, 0);
      this.cargoAnchor.add(mesh);
      this.cargoPieces.push({ mesh, baseY, tierIndex });
    };

    if (cargo.kind === 'ramen') {
      const texes = [
        makeCargoBoxTexture('ramen', '#e8483c', '#2b182e'),
        makeCargoBoxTexture('ramen', '#f6c343', '#d64538'),
        makeCargoBoxTexture('ramen', '#3da8a6', '#21152b'),
      ];
      texes.forEach((t) => this.disposables.push(t));
      const mats = [
        ...texes.map((t) => makeToonMat({ map: t })),
        makeToonMat({ map: this.crateTex }), // Mix in authentic Nano Banana taped kraft cardboard boxes!
      ];
      mats.forEach((m) => this.disposables.push(m));
      // Staggered organic twin-feel Japanese delivery stack (matching reference photo!)
      for (let i = 0; i < cargo.pieces; i++) {
        const w = 1.5 - (i % 3) * 0.1;
        const h = i % 2 === 0 ? 0.46 : 0.4;
        const d = 1.32 - (i % 2) * 0.14;
        const geo = new THREE.BoxGeometry(w, h, d);
        const box = new THREE.Mesh(geo, mats[i % mats.length]);
        box.castShadow = true;
        attachInkOutline(box, 0.045, this.outlineMat, this.outlineMeshes);
        this.disposables.push(geo);
        box.rotation.y = ((i % 3) - 1) * 0.12;
        addPiece(box, 0.24 + i * 0.45, i);
      }
    } else if (cargo.kind === 'pizza') {
      const t1 = makeCargoBoxTexture('pizza', '#f8d358', '#e63946');
      const t2 = makeCargoBoxTexture('pizza', '#f3bc38', '#e63946');
      const m1 = makeToonMat({ map: t1 });
      const m2 = makeToonMat({ map: t2 });
      this.disposables.push(t1, t2, m1, m2);
      for (let i = 0; i < cargo.pieces; i++) {
        const geo = new THREE.BoxGeometry(1.48, 0.25, 1.48);
        const box = new THREE.Mesh(geo, i % 2 === 0 ? m1 : m2);
        box.castShadow = true;
        attachInkOutline(box, 0.05, this.outlineMat, this.outlineMeshes);
        this.disposables.push(geo);
        box.rotation.y = ((i % 3) - 1) * 0.08;
        addPiece(box, 0.13 + i * 0.26, i);
      }
    } else if (cargo.kind === 'cake') {
      const tiers = [
        { r: 0.88, c: 0xfff5ec },
        { r: 0.74, c: 0xffb3c6 },
        { r: 0.6, c: 0xfff5ec },
        { r: 0.46, c: 0xff8fab },
        { r: 0.32, c: 0xffe066 },
      ];
      let y = 0;
      tiers.forEach((t, i) => {
        const h = 0.46;
        const geo = new THREE.CylinderGeometry(t.r, t.r * 1.04, h, 14);
        const mat = new THREE.MeshLambertMaterial({ color: t.c });
        const cyl = new THREE.Mesh(geo, mat);
        cyl.castShadow = true;
        attachInkOutline(cyl, 0.055, this.outlineMat, this.outlineMeshes);
        this.disposables.push(geo, mat);
        addPiece(cyl, y + h * 0.5, i);
        y += h;
      });
    } else if (cargo.kind === 'ducks') {
      const cTex = makeCargoBoxTexture('ducks', '#d99b4e', '#a8692c');
      const crateMat = new THREE.MeshLambertMaterial({ map: cTex });
      const duckMat = new THREE.MeshLambertMaterial({ color: 0xffe033 });
      const beakMat = new THREE.MeshLambertMaterial({ color: 0xff6b26 });
      this.disposables.push(cTex, crateMat, duckMat, beakMat);
      for (let i = 0; i < cargo.pieces; i++) {
        const g = new THREE.Group();
        const cGeo = new THREE.BoxGeometry(1.38, 0.45, 1.28);
        const crate = new THREE.Mesh(cGeo, crateMat);
        crate.castShadow = true;
        attachInkOutline(crate, 0.05, this.outlineMat, this.outlineMeshes);
        g.add(crate);
        const dGeo = new THREE.SphereGeometry(0.25, 8, 8);
        const duck = new THREE.Mesh(dGeo, duckMat);
        duck.position.set(i % 2 === 0 ? 0.45 : -0.45, 0.3, 0.3);
        const bGeo = new THREE.ConeGeometry(0.11, 0.22, 6);
        bGeo.rotateX(Math.PI / 2);
        const beak = new THREE.Mesh(bGeo, beakMat);
        beak.position.set(0, 0, 0.23);
        duck.add(beak);
        g.add(duck);
        this.disposables.push(cGeo, dGeo, bGeo);
        addPiece(g, 0.24 + i * 0.47, i);
      }
    } else {
      const blackMat = new THREE.MeshLambertMaterial({ color: 0x221c2c });
      const whiteMat = new THREE.MeshLambertMaterial({ color: 0xfffaf0 });
      const goldMat = new THREE.MeshBasicMaterial({ color: 0xffe047 });
      this.disposables.push(blackMat, whiteMat, goldMat);

      const bodyGeo = new THREE.BoxGeometry(1.58, 0.88, 1.78);
      const body = new THREE.Mesh(bodyGeo, blackMat);
      body.castShadow = true;
      attachInkOutline(body, 0.05, this.outlineMat, this.outlineMeshes);
      this.disposables.push(bodyGeo);
      addPiece(body, 0.48, 0);

      const keysGeo = new THREE.BoxGeometry(1.44, 0.18, 0.46);
      const keys = new THREE.Mesh(keysGeo, whiteMat);
      this.disposables.push(keysGeo);
      addPiece(keys, 0.56, 1);

      const lidGeo = new THREE.BoxGeometry(1.52, 0.14, 1.56);
      const lid = new THREE.Mesh(lidGeo, blackMat);
      lid.rotation.z = 0.24;
      attachInkOutline(lid, 0.05, this.outlineMat, this.outlineMeshes);
      this.disposables.push(lidGeo);
      addPiece(lid, 1.24, 2);

      const crestGeo = new THREE.SphereGeometry(0.3, 8, 8);
      const crest = new THREE.Mesh(crestGeo, goldMat);
      this.disposables.push(crestGeo);
      addPiece(crest, 1.72, 3);
    }
  }

  /**
   * Throw copies of cargo pieces off the truck, in the look of the cargo being carried.
   * Pass the stack indexes that just came loose; truckVx/Vz is the truck's world velocity.
   */
  public launchCargoPieces(indexes: number[], truckVx: number, truckVz: number): void {
    this.root.updateMatrixWorld(true);
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();
    for (const index of indexes) {
      const piece = this.cargoPieces[index];
      if (!piece) continue;
      piece.mesh.matrixWorld.decompose(pos, quat, scl);
      const copy = piece.mesh.clone(true);
      copy.visible = true;
      copy.traverse((o) => (o.visible = true));
      copy.position.copy(pos);
      copy.quaternion.copy(quat);
      copy.scale.copy(scl);
      this.flyingCargo.add(copy);
      // Off to one side of the truck and up, keeping some of the truck's speed.
      const side = Math.random() < 0.5 ? -1 : 1;
      const sideX = Math.cos(this.root.rotation.y) * side;
      const sideZ = -Math.sin(this.root.rotation.y) * side;
      const kick = 4 + Math.random() * 4;
      this.flyingPieces.push({
        obj: copy,
        vx: truckVx * 0.55 + sideX * kick + (Math.random() - 0.5) * 2,
        vy: 5.5 + Math.random() * 3.5,
        vz: truckVz * 0.55 + sideZ * kick + (Math.random() - 0.5) * 2,
        spinX: (Math.random() - 0.5) * 9,
        spinY: (Math.random() - 0.5) * 6,
        spinZ: (Math.random() - 0.5) * 9,
        restY: 0.25,
        age: 0,
      });
    }
  }

  private updateFlyingCargo(dt: number): void {
    for (let i = this.flyingPieces.length - 1; i >= 0; i--) {
      const f = this.flyingPieces[i];
      f.age += dt;
      f.vy -= 22 * dt;
      f.obj.position.x += f.vx * dt;
      f.obj.position.y += f.vy * dt;
      f.obj.position.z += f.vz * dt;
      if (f.obj.position.y <= f.restY && f.vy < 0) {
        // Bounce, lose energy, slide to a stop.
        f.obj.position.y = f.restY;
        f.vy = Math.abs(f.vy) < 2.5 ? 0 : -f.vy * 0.35;
        f.vx *= 0.55;
        f.vz *= 0.55;
        f.spinX *= 0.45;
        f.spinY *= 0.6;
        f.spinZ *= 0.45;
      }
      f.obj.rotation.x += f.spinX * dt;
      f.obj.rotation.y += f.spinY * dt;
      f.obj.rotation.z += f.spinZ * dt;
      const fade = f.age - (FLYING_CARGO_LIFE - 0.5);
      if (fade > 0) f.obj.scale.setScalar(Math.max(0.001, 1 - fade / 0.5));
      if (f.age >= FLYING_CARGO_LIFE) {
        this.flyingCargo.remove(f.obj);
        this.flyingPieces.splice(i, 1);
      }
    }
  }

  private clearFlyingCargo(): void {
    for (const f of this.flyingPieces) this.flyingCargo.remove(f.obj);
    this.flyingPieces.length = 0;
  }

  public setLowDetail(low: boolean): void {
    for (const m of this.outlineMeshes) m.visible = !low;
    this.shadowMesh.visible = low;
  }

  public updateVisuals(params: {
    x: number;
    y: number;
    z: number;
    heading: number;
    slipAngle: number;
    bodyRoll: number;
    steer: number;
    speed: number;
    cargoLinks: CargoLinkState[];
    stability: number;
    boostTimer: number;
    isUsingNitro: boolean;
    driftTier: 0 | 1 | 2 | 3;
    isDrifting: boolean;
    isBraking: boolean;
    squash: number;
    hopVisualY: number;
    cargoSpilled: boolean;
    truckExploded: boolean;
    hideCargo?: boolean;
    dt: number;
    elapsed: number;
  }): void {
    this.updateFlyingCargo(params.dt);
    this.root.position.set(params.x, params.y, params.z);
    this.root.rotation.y = params.heading;

    this.shadowMesh.position.y = 0.05 - params.y;
    const shadowScale = Math.max(0.45, 1 - params.y * 0.12);
    this.shadowMesh.scale.set(0.88 * shadowScale, 1, 1.38 * shadowScale);
    this.shadowMesh.visible = this.currentLowDetail && params.y < 1.1;

    // heading already includes travelYaw + slipAngle; keep chassis yaw crisp and add smooth hop without shaking camera!
    this.chassis.rotation.y = 0;
    this.chassis.rotation.z = params.truckExploded ? 0.42 : params.bodyRoll;
    // Keep chassis rock-steady when parked (no distracting idle jitter on Title or Garage!)
    this.chassis.position.y = params.hopVisualY;

    const sy = 1 - params.squash * 0.22;
    const sxz = 1 + params.squash * 0.14;
    this.chassis.scale.set(sxz, sy, sxz);

    if (this.driverHead) {
      this.driverHead.rotation.z = THREE.MathUtils.clamp(params.bodyRoll * 1.4, -0.35, 0.35);
      this.driverHead.position.y = 1.62 + Math.abs(Math.sin(params.elapsed * 16)) * 0.03;
    }

    for (const tl of this.tailLights) {
      tl.color.setHex(params.isBraking || params.isDrifting ? 0xffd0d6 : 0xffffff);
    }

    // Diegetic Drift-Tier & Nitro Underglow beneath the truck (hidden while airborne over bridge gaps)
    const showUnderglow =
      (params.driftTier > 0 || params.isUsingNitro || params.boostTimer > 0) && !params.truckExploded && params.y < 0.35;
    this.underglowMesh.visible = showUnderglow;
    if (showUnderglow) {
      this.underglowMesh.position.y = 0.065 - params.y;
      const pulse = 0.94 + Math.sin(params.elapsed * 18) * 0.09;
      this.underglowMesh.scale.set(0.88 * pulse, 1, 1.32 * pulse);
      if (params.isUsingNitro) {
        this.underglowMat.color.setHex(0x36e8ff);
        this.underglowMat.opacity = 0.78;
      } else if (params.boostTimer > 0 || params.driftTier === 3) {
        this.underglowMat.color.setHex(0xffe45c);
        this.underglowMat.opacity = 0.82;
      } else if (params.driftTier === 2) {
        this.underglowMat.color.setHex(0xff8a24);
        this.underglowMat.opacity = 0.72;
      } else {
        this.underglowMat.color.setHex(0x48e5ff);
        this.underglowMat.opacity = 0.62;
      }
    }

    const wheelSpin = params.speed * params.dt * 2.2;
    for (const w of this.wheels) w.rotation.x += wheelSpin;
    const steerVis = THREE.MathUtils.clamp(params.steer * 0.48 - params.slipAngle * 0.55, -0.58, 0.58);
    for (const p of this.frontWheelPivots) p.rotation.y = steerVis;

    this.cargoAnchor.visible = !params.cargoSpilled && !params.truckExploded && !params.hideCargo;
    this.stabilityBar.visible = !params.hideCargo;
    this.stabilityBg.visible = !params.hideCargo;
    let highestAttachedY = 0;
    let highestAttachedX = 0;
    for (let i = 0; i < this.cargoPieces.length; i++) {
      const cp = this.cargoPieces[i];
      const link = params.cargoLinks[i];
      if (!link || !link.attached) {
        cp.mesh.visible = false;
        continue;
      }
      cp.mesh.visible = true;
      cp.mesh.position.set(link.ox, cp.baseY - Math.abs(link.ox) * 0.05, link.oz);
      cp.mesh.rotation.z = link.rotZ;
      cp.mesh.rotation.x = link.rotX;
      highestAttachedY = cp.baseY + 0.28;
      highestAttachedX = link.ox;
    }

    for (let b = 0; b < this.bungeeLines.length; b++) {
      const line = this.bungeeLines[b];
      if (highestAttachedY <= 0.1 || params.cargoSpilled || params.truckExploded) {
        line.visible = false;
        continue;
      }
      line.visible = true;
      const zOff = b === 0 ? 0.35 : -0.35;
      const pos = line.geometry.attributes.position as THREE.BufferAttribute;
      pos.setXYZ(0, -0.88, 0.08, zOff);
      pos.setXYZ(1, highestAttachedX, highestAttachedY, zOff);
      pos.setXYZ(2, 0.88, 0.08, zOff);
      pos.needsUpdate = true;
    }

    const stab = THREE.MathUtils.clamp(params.stability, 0, 1);
    this.stabilityBar.scale.x = Math.max(0.01, stab);
    this.stabilityBar.position.x = -(1 - stab) * 0.79;
    if (stab > 0.55) this.stabilityMat.color.setHex(0x5df28f);
    else if (stab > 0.28) this.stabilityMat.color.setHex(0xffd24c);
    else this.stabilityMat.color.setHex(0xff4455);

    const showFlame = (params.boostTimer > 0 || params.isUsingNitro || params.driftTier > 0) && !params.truckExploded;
    this.flameLeft.visible = showFlame;
    this.flameRight.visible = showFlame;
    if (showFlame) {
      const flicker = 0.82 + Math.sin(params.elapsed * 55) * 0.26;
      const len = params.isUsingNitro || params.boostTimer > 0 ? 1.65 * flicker : (0.55 + params.driftTier * 0.28) * flicker;
      this.flameLeft.scale.set(1, 1, len);
      this.flameRight.scale.set(1, 1, len);
      if (params.isUsingNitro) this.flameMat.color.setHex(0x36e8ff);
      else if (params.boostTimer > 0 || params.driftTier === 3) this.flameMat.color.setHex(0xffe047);
      else if (params.driftTier === 2) this.flameMat.color.setHex(0xff7d29);
      else this.flameMat.color.setHex(0x4be3ff);
    }
  }

  public dispose(): void {
    this.buildGeneration++;
    for (const d of this.partDisposables) d.dispose();
    this.partDisposables.length = 0;
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
  }
}
