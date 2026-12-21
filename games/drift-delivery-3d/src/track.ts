/**
 * V3 Multi-Zone 3D Tokyo City & Circuit Generator!
 * - 4 distinct scenery zones along every course:
 *   1. 'alley'    — Dense 2-row Tokyo shops (8 painted facades × 5 3D silhouettes + illustrated billboards & lanterns!)
 *   2. 'bridge'   — Coral-red Tokyo Bay Suspension Bridge (tall steel towers, cables, open shimmering water vista!)
 *   3. 'hillside' — Initial-D Sakura Mountain Switchbacks (volcanic rock cliffs + Torii gates on one side, bay overlook on the other!)
 *   4. 'plaza'    — Bustling sandstone Downtown Market Plaza & Finish Courtyard (street continues 120m past finish — ZERO void!)
 * - Supports both point-to-point Delivery Circuits and seamless closed-loop Endless Tokyo Free-Drift!
 * - Collectible on-road Nitro Boost Canisters, ramps, boost pads, smashable crates, and shaded 3D coins!
 */

import * as THREE from 'three';
import { buildCourseScenery, mountainSky, roadDetail } from './courseScenery';
import { makeBridgeJump, jumpHeight, RAMP_LENGTH, RAMP_HEIGHT } from './bridgeJump';
import { courseTheme, getZoneAt, type DistrictId, type OrderDef } from './config';
import { makeHoloChevronTexture, makeToonMat, makeTrafficConeTexture } from './toon';

export interface TrackSample {
  s: number;
  t: number;
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  curvature: number;
}

export interface SmashProp {
  id: number;
  kind: 'box' | 'cone' | 'fruit';
  x: number;
  z: number;
  s: number;
  radius: number;
  alive: boolean;
  instIdx: number;
  rotY: number;
}

export interface TrackCoin {
  id: number;
  x: number;
  y: number;
  z: number;
  s: number;
  alive: boolean;
  instIdx: number;
}

export interface NitroPickup {
  id: number;
  x: number;
  y: number;
  z: number;
  s: number;
  alive: boolean;
  respawnTimer: number;
  instIdx: number;
}

export interface BoostPad {
  s: number;
  lateralOffset: number;
  halfWidth: number;
  length: number;
  cooldown: number;
}

export interface DistrictTextures {
  vending: THREE.Texture;
  crate: THREE.Texture;
  signs: THREE.Texture;
  road: THREE.Texture;
  skyline: THREE.Texture;
  water: THREE.Texture;
  grass: THREE.Texture;
  plaza: THREE.Texture;
  getDistrictFacades: (district: DistrictId) => { a: THREE.Texture; b: THREE.Texture; c: THREE.Texture };
  dispose: () => void;
}

export function loadDistrictTextures(lowDetail: boolean): DistrictTextures {
  const loader = new THREE.TextureLoader();
  const sfx = lowDetail ? '-low' : '';
  const allLoaded: THREE.Texture[] = [];
  const facadeCache = new Map<string, THREE.Texture>();

  const load = (name: string, repeatX = 1, repeatY = 1, aniso = 4): THREE.Texture => {
    const tex = loader.load(`./art/${name}${sfx}.webp`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    if (repeatX > 1 || repeatY > 1) tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = lowDetail ? 1 : aniso;
    allLoaded.push(tex);
    return tex;
  };

  const getFacade = (name: string): THREE.Texture => {
    let t = facadeCache.get(name);
    if (!t) {
      t = load(name, 1, 1, 4);
      facadeCache.set(name, t);
    }
    return t;
  };

  // Core shared textures only — district facades are lazy-loaded strictly for the active map!
  const vending = load('tokyo-vending', 1, 1, 4);
  const crate = load('tokyo-crate', 1, 1, 4);
  const signs = load('tokyo-signs', 1, 1, 4);
  const road = load('tokyo-road', 1, 2, 8);
  road.wrapS = THREE.ClampToEdgeWrapping;
  road.wrapT = THREE.RepeatWrapping;
  road.repeat.set(1, 1);
  const skyline = load('tokyo-skyline', 1, 1, 2);
  skyline.wrapS = THREE.RepeatWrapping;

  const water = load('tokyo-water', 65, 65, 2);
  const grass = load('tokyo-grass', 1, 1, 2);
  grass.wrapS = THREE.RepeatWrapping;
  grass.wrapT = THREE.RepeatWrapping;
  const plaza = load('tokyo-plaza', 1, 1, 2);
  plaza.wrapS = THREE.RepeatWrapping;
  plaza.wrapT = THREE.RepeatWrapping;

  return {
    vending,
    crate,
    signs,
    road,
    skyline,
    water,
    grass,
    plaza,
    getDistrictFacades: (district: DistrictId) => {
      if (district === 'akihabara') {
        const f = getFacade('akihabara-facades');
        return { a: f, b: f, c: f };
      }
      if (district === 'kyoto') {
        const f = getFacade('kyoto-facades');
        return { a: f, b: f, c: f };
      }
      if (district === 'shibuya') {
        const f = getFacade('shibuya-facades');
        return { a: f, b: f, c: f };
      }
      // 'tokyo' and 'odaiba' share the sunlit Tokyo street facade set (on lowDetail, skip second atlas to save VRAM & bytes!)
      const f1 = getFacade('tokyo-facades');
      const f2 = lowDetail ? f1 : getFacade('tokyo-facades-2');
      const machiya = getFacade('tokyo-machiya');
      return { a: f1, b: f2, c: machiya };
    },
    dispose: () => {
      for (const t of allLoaded) t.dispose();
      allLoaded.length = 0;
      facadeCache.clear();
    },
  };
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Map a box's front/back faces to quadrant (qx, qy) of a 2x2 atlas cleanly. */
function buildQuadrantBox(w: number, h: number, d: number, qx: number, qy: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const u0 = qx * 0.5 + 0.008;
  const u1 = (qx + 1) * 0.5 - 0.008;
  const v0 = qy * 0.5 + 0.008;
  const v1 = (qy + 1) * 0.5 - 0.008;
  const setFace = (start: number, a0: number, a1: number, b0: number, b1: number) => {
    uv.setXY(start + 0, a0, b1);
    uv.setXY(start + 1, a1, b1);
    uv.setXY(start + 2, a0, b0);
    uv.setXY(start + 3, a1, b0);
  };
  setFace(16, u0, u1, v0, v1); // +z front
  setFace(20, u0, u1, v0, v1); // -z back
  setFace(0, u0 + 0.02, u0 + 0.14, v0 + 0.08, v1 - 0.1);
  setFace(4, u1 - 0.14, u1 - 0.02, v0 + 0.08, v1 - 0.1);
  setFace(8, u0 + 0.1, u0 + 0.2, v1 - 0.06, v1 - 0.01);
  setFace(12, u0, u0 + 0.05, v0, v0 + 0.05);
  uv.needsUpdate = true;
  return geo;
}

/** Map a signboard/billboard box so BOTH wide faces display quadrant (qx, qy) of tokyo-signs.webp! */
function buildSignQuadBox(w: number, h: number, d: number, qx: number, qy: number): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const u0 = qx * 0.5 + 0.012;
  const u1 = (qx + 1) * 0.5 - 0.012;
  const v0 = qy * 0.5 + 0.012;
  const v1 = (qy + 1) * 0.5 - 0.012;
  const setFace = (start: number) => {
    uv.setXY(start + 0, u0, v1);
    uv.setXY(start + 1, u1, v1);
    uv.setXY(start + 2, u0, v0);
    uv.setXY(start + 3, u1, v0);
  };
  setFace(0);
  setFace(4);
  setFace(16);
  setFace(20);
  uv.needsUpdate = true;
  return geo;
}

function mergeSimpleGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geos) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    const count = pos.count;
    for (let i = 0; i < count; i++) {
      positions[(vOffset + i) * 3 + 0] = pos.getX(i);
      positions[(vOffset + i) * 3 + 1] = pos.getY(i);
      positions[(vOffset + i) * 3 + 2] = pos.getZ(i);
      if (norm) {
        normals[(vOffset + i) * 3 + 0] = norm.getX(i);
        normals[(vOffset + i) * 3 + 1] = norm.getY(i);
        normals[(vOffset + i) * 3 + 2] = norm.getZ(i);
      }
      if (uv) {
        uvs[(vOffset + i) * 2 + 0] = uv.getX(i);
        uvs[(vOffset + i) * 2 + 1] = uv.getY(i);
      }
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) indices[iOffset + i] = g.index.getX(i) + vOffset;
      iOffset += g.index.count;
    } else {
      for (let i = 0; i < count; i++) indices[iOffset + i] = vOffset + i;
      iOffset += count;
    }
    vOffset += count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  return out;
}

function mergeColoredGeometries(groups: { geos: THREE.BufferGeometry[]; hex: number }[]): THREE.BufferGeometry | null {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const grp of groups) {
    for (const g of grp.geos) {
      totalVerts += g.attributes.position.count;
      totalIndices += g.index ? g.index.count : g.attributes.position.count;
    }
  }
  if (totalVerts === 0) return null;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const indices = new Uint32Array(totalIndices);
  const tmpCol = new THREE.Color();

  let vOffset = 0;
  let iOffset = 0;
  for (const grp of groups) {
    tmpCol.setHex(grp.hex);
    const cr = tmpCol.r, cg = tmpCol.g, cb = tmpCol.b;
    for (const g of grp.geos) {
      const pos = g.attributes.position;
      const norm = g.attributes.normal;
      const count = pos.count;
      for (let i = 0; i < count; i++) {
        const o3 = (vOffset + i) * 3;
        positions[o3] = pos.getX(i);
        positions[o3 + 1] = pos.getY(i);
        positions[o3 + 2] = pos.getZ(i);
        if (norm) {
          normals[o3] = norm.getX(i);
          normals[o3 + 1] = norm.getY(i);
          normals[o3 + 2] = norm.getZ(i);
        } else {
          normals[o3 + 1] = 1;
        }
        colors[o3] = cr;
        colors[o3 + 1] = cg;
        colors[o3 + 2] = cb;
      }
      if (g.index) {
        for (let i = 0; i < g.index.count; i++) indices[iOffset + i] = g.index.getX(i) + vOffset;
        iOffset += g.index.count;
      } else {
        for (let i = 0; i < count; i++) indices[iOffset + i] = vOffset + i;
        iOffset += count;
      }
      vOffset += count;
      g.dispose();
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  return out;
}

export class TrackWorld {
  public readonly group = new THREE.Group();
  public readonly samples: TrackSample[] = [];
  public readonly totalLength: number;
  public readonly halfWidth: number;
  public readonly finishS: number;
  public readonly closedLoop: boolean;

  public readonly smashes: SmashProp[] = [];
  public readonly coins: TrackCoin[] = [];
  public readonly nitroPickups: NitroPickup[] = [];
  public readonly bridgeJump: ReturnType<typeof makeBridgeJump>;
  public readonly boostPads: BoostPad[] = [];

  private chevronInst: THREE.InstancedMesh | null = null;
  private readonly chevronData: { x: number; y: number; z: number; rotY: number; rotZ: number }[] = [];
  private coinInst: THREE.InstancedMesh | null = null;
  private boxInst: THREE.InstancedMesh | null = null;
  private coneBaseInst: THREE.InstancedMesh | null = null;
  private coneBodyInst: THREE.InstancedMesh | null = null;
  private fruitCrateInst: THREE.InstancedMesh | null = null;
  private fruitOrangeInst: THREE.InstancedMesh | null = null;
  private nitroBottleInst: THREE.InstancedMesh | null = null;
  private nitroChromeInst: THREE.InstancedMesh | null = null;
  private nitroValveInst: THREE.InstancedMesh | null = null;
  private nitroRingAInst: THREE.InstancedMesh | null = null;
  private nitroRingBInst: THREE.InstancedMesh | null = null;
  private nitroHaloInst: THREE.InstancedMesh | null = null;

  private readonly dummy = new THREE.Object3D();
  private readonly finishRings: THREE.Mesh[] = [];
  private readonly skyCylinder: THREE.Mesh;
  private readonly scenery: ReturnType<typeof buildCourseScenery>;
  private readonly waterTex: THREE.Texture;
  private ferrisWheelRotor: THREE.Group | null = null;
  private boostPadTex: THREE.CanvasTexture | null = null;
  private readonly disposables: { dispose: () => void }[] = [];
  private readonly instancedMeshes: THREE.InstancedMesh[] = [];

  constructor(order: OrderDef, textures: DistrictTextures, lowDetail: boolean) {
    this.halfWidth = order.roadHalfWidth;
    this.closedLoop = Boolean(order.closedLoop);
    this.waterTex = textures.water;
    const rng = makeRng(order.id * 9973 + 1337);

    // 1. Uniform arc-length CatmullRom spline LUT (all 12 approved circuits are seamless closed loops!)
    const pts = order.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(pts, this.closedLoop, 'catmullrom', 0.42);
    this.totalLength = curve.getLength();
    this.finishS = this.closedLoop ? this.totalLength : Math.max(120, this.totalLength - 115);

    const stepCount = Math.max(160, Math.round(this.totalLength / 2.6));
    this.bridgeJump = makeBridgeJump(order.bridgeJump, this.totalLength, stepCount);
    for (let i = 0; i <= stepCount; i++) {
      const t = i / stepCount;
      const u = this.closedLoop ? (i === stepCount ? 0 : t) : t;
      const pos = curve.getPointAt(u);
      const tan = curve.getTangentAt(u);
      tan.y = 0;
      tan.normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      this.samples.push({ s: t * this.totalLength, t, pos, tangent: tan, right, curvature: 0 });
    }
    const maxIdx = this.samples.length - 1;
    for (let i = 0; i <= maxIdx; i++) {
      if (!this.closedLoop && (i === 0 || i === maxIdx)) continue;
      const prev = i === 0 ? this.samples[maxIdx - 1] : this.samples[i - 1];
      const next = i === maxIdx ? this.samples[1] : this.samples[i + 1];
      const ds = Math.max(0.1, (this.totalLength / stepCount) * 2);
      const crossY = prev.tangent.x * next.tangent.z - prev.tangent.z * next.tangent.x;
      const dot = THREE.MathUtils.clamp(prev.tangent.dot(next.tangent), -1, 1);
      this.samples[i].curvature = Math.atan2(crossY, dot) / ds;
    }

    // 2. Vast Shimmering Bay Water tinted to each Japanese District's weather & time of day!
    const theme = courseTheme(order);
    const waterGeo = new THREE.PlaneGeometry(4200, 4200);
    const waterMat = new THREE.MeshLambertMaterial({ map: order.id === 12 ? null : textures.water, color: theme.waterTint });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = -4.5; // Bridges soar 4.5m above the shimmering bay!
    this.group.add(waterMesh);
    this.disposables.push(waterGeo, waterMat);

    // 3. 360° Painted Horizon Panorama Cylinder sized cleanly inside camera.far (never clips on lowDetail!)
    const skyRadius = 385;
    const skyGeo = new THREE.CylinderGeometry(skyRadius, skyRadius, 230, 40, 1, true);
    const peaks = order.id === 9 || order.id === 12 ? mountainSky(order.id === 12) : null;
    if (peaks) this.disposables.push(peaks);
    const skyMat = new THREE.MeshBasicMaterial({
      map: peaks ?? textures.skyline,
      color: peaks ? 0xffffff : theme.skyTint,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.skyCylinder = new THREE.Mesh(skyGeo, skyMat);
    this.skyCylinder.position.y = lowDetail ? 84 * 0.68 : 84;
    if (peaks) {
      const start = this.samples[0].tangent;
      this.skyCylinder.rotation.y = Math.atan2(-start.x, -start.z);
    }
    this.skyCylinder.renderOrder = -10;
    this.group.add(this.skyCylinder);
    this.disposables.push(skyGeo, skyMat);

    const capGeo = new THREE.CircleGeometry(skyRadius + 5, 32);
    const capMat = new THREE.MeshBasicMaterial({ color: theme.skyCapColor, fog: false, depthWrite: false });
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.y = 114;
    cap.renderOrder = -10;
    this.skyCylinder.add(cap);
    this.disposables.push(capGeo, capMat);
    if (lowDetail) this.skyCylinder.scale.setScalar(0.68);

    // 4. Road, 3D Red-and-White Apex Curbs (1 draw call!), Land/Water Decking, Crosswalks, Guardrails & Chevrons
    this.buildRoadAndLandMasses(order, textures);
    this.buildApexCurbs();
    if (![6, 8, 9, 10, 12].includes(order.id)) this.buildCrosswalks(order);
    this.buildGuardrailsAndChevrons(order);

    // 5. Multi-Zone City Architecture + Iconic District Landmarks
    if (![6, 8, 9, 12].includes(order.id)) {
      this.buildMultiZoneWorld(order, textures, rng, lowDetail);
      this.buildDistrictLandmarks(order, rng, lowDetail);
    }
    this.scenery = buildCourseScenery(this, order, lowDetail, makeRng(397 * order.id));
    this.disposables.push(this.scenery);

    // 6. Ramps, Boost Pads, Collectible Nitro Canisters, Crates/Cones, Coins & Start/Finish Gantry!
    this.buildRampsAndBoosts(order);
    this.buildPropsCoinsAndNitro(order, textures, rng);
    this.buildFinishZone();
  }

  public setLowDetail(low: boolean): void {
    this.skyCylinder.scale.setScalar(low ? 0.68 : 1.0);
    this.skyCylinder.position.y = 84 * this.skyCylinder.scale.y;
  }

  /**
   * 3D Red-and-White Painted Apex Racing Curbs along EVERY corner apex (|curvature| > 0.010).
   * Built as 1 SINGLE merged BufferGeometry with vertex colors = 1 draw call total, zero extra textures!
   */
  private buildApexCurbs(): void {
    const n = this.samples.length;
    if (n < 4) return;
    const hw = this.halfWidth;

    // Mark samples near corner apexes (+2 sample entry/exit taper for crisp motorsport lead-in!)
    const sideMask = new Int8Array(n);
    for (let i = 0; i < n; i++) {
      const c = this.samples[i].curvature;
      if (Math.abs(c) > 0.010) {
        const innerSide: 1 | -1 = c > 0 ? 1 : -1;
        for (let off = -2; off <= 2; off++) {
          const idx = this.closedLoop ? ((i + off) % (n - 1) + (n - 1)) % (n - 1) : i + off;
          if (idx >= 0 && idx < n && sideMask[idx] === 0) {
            sideMask[idx] = innerSide;
          }
        }
      }
    }

    const posArr: number[] = [];
    const normArr: number[] = [];
    const colArr: number[] = [];
    const idxArr: number[] = [];
    let vCount = 0;

    // Crimson #ef233c and crisp white #ffffff
    const redR = 0.937, redG = 0.137, redB = 0.235;
    const whtR = 0.99, whtG = 0.99, whtB = 0.99;

    const pushQuad = (
      ax: number, ay: number, az: number,
      bx: number, by: number, bz: number,
      cx: number, cy: number, cz: number,
      dx: number, dy: number, dz: number,
      nx: number, ny: number, nz: number,
      r: number, g: number, b: number,
    ) => {
      const base = vCount;
      posArr.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
      normArr.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
      colArr.push(r, g, b, r, g, b, r, g, b, r, g, b);
      idxArr.push(base, base + 1, base + 2, base, base + 2, base + 3);
      vCount += 4;
    };

    for (let i = 0; i < n - 1; i++) {
      if (this.bridgeJump && i >= this.bridgeJump.start && i < this.bridgeJump.end) continue;
      const side = sideMask[i];
      if (side === 0 || sideMask[i + 1] !== side) continue;

      const s0 = this.samples[i];
      const s1 = this.samples[i + 1];
      const isRed = i % 2 === 0;
      const r = isRed ? redR : whtR;
      const g = isRed ? redG : whtG;
      const b = isRed ? redB : whtB;

      // Cross-section along inner asphalt edge: road-facing bevel -> flat top -> outer lip
      const lat0 = side * (hw - 0.85);
      const lat1 = side * (hw - 0.56);
      const lat2 = side * (hw + 0.18);
      const yLow = 0.03;
      const yTop = 0.15;

      const p0aX = s0.pos.x + s0.right.x * lat0;
      const p0aZ = s0.pos.z + s0.right.z * lat0;
      const p0bX = s0.pos.x + s0.right.x * lat1;
      const p0bZ = s0.pos.z + s0.right.z * lat1;
      const p0cX = s0.pos.x + s0.right.x * lat2;
      const p0cZ = s0.pos.z + s0.right.z * lat2;

      const p1aX = s1.pos.x + s1.right.x * lat0;
      const p1aZ = s1.pos.z + s1.right.z * lat0;
      const p1bX = s1.pos.x + s1.right.x * lat1;
      const p1bZ = s1.pos.z + s1.right.z * lat1;
      const p1cX = s1.pos.x + s1.right.x * lat2;
      const p1cZ = s1.pos.z + s1.right.z * lat2;

      // Ensure upward-facing winding for both left (-1) and right (+1) curbs
      const bevelNx = -s0.right.x * side * 0.42;
      const bevelNz = -s0.right.z * side * 0.42;
      if (side > 0) {
        // Road-side sloped bevel face
        pushQuad(p0aX, yLow, p0aZ, p0bX, yTop, p0bZ, p1bX, yTop, p1bZ, p1aX, yLow, p1aZ, bevelNx, 0.91, bevelNz, r, g, b);
        // Flat top racing rumble strip
        pushQuad(p0bX, yTop, p0bZ, p0cX, yTop, p0cZ, p1cX, yTop, p1cZ, p1bX, yTop, p1bZ, 0, 1, 0, r, g, b);
      } else {
        pushQuad(p0bX, yTop, p0bZ, p0aX, yLow, p0aZ, p1aX, yLow, p1aZ, p1bX, yTop, p1bZ, bevelNx, 0.91, bevelNz, r, g, b);
        pushQuad(p0cX, yTop, p0cZ, p0bX, yTop, p0bZ, p1bX, yTop, p1bZ, p1cX, yTop, p1cZ, 0, 1, 0, r, g, b);
      }
    }

    if (vCount === 0) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colArr, 3));
    geo.setIndex(idxArr);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.disposables.push(geo, mat);
  }

  private buildRoadAndLandMasses(order: OrderDef, textures: DistrictTextures): void {
    const n = this.samples.length;
    const hw = this.halfWidth;
    const roadVerts = new Float32Array(n * 2 * 3);
    const roadNorms = new Float32Array(n * 2 * 3);
    const roadUvs = new Float32Array(n * 2 * 2);
    const roadIdx: number[] = [];
    const jump = this.bridgeJump;

    for (let i = 0; i < n; i++) {
      const smp = this.samples[i];
      roadVerts[i * 6 + 0] = smp.pos.x - smp.right.x * hw;
      roadVerts[i * 6 + 1] = 0.02;
      roadVerts[i * 6 + 2] = smp.pos.z - smp.right.z * hw;
      roadVerts[i * 6 + 3] = smp.pos.x + smp.right.x * hw;
      roadVerts[i * 6 + 4] = 0.02;
      roadVerts[i * 6 + 5] = smp.pos.z + smp.right.z * hw;
      roadNorms[i * 6 + 1] = 1;
      roadNorms[i * 6 + 4] = 1;

      const v = smp.s / 15;
      roadUvs[i * 4 + 0] = 0;
      roadUvs[i * 4 + 1] = v;
      roadUvs[i * 4 + 2] = 1;
      roadUvs[i * 4 + 3] = v;

      if (i < n - 1 && !(jump && i >= jump.start && i < jump.end)) {
        const a = i * 2;
        roadIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.BufferAttribute(roadVerts, 3));
    roadGeo.setAttribute('normal', new THREE.BufferAttribute(roadNorms, 3));
    roadGeo.setAttribute('uv', new THREE.BufferAttribute(roadUvs, 2));
    roadGeo.setIndex(roadIdx);

    const theme = courseTheme(order);
    const roadMat = new THREE.MeshLambertMaterial({ map: textures.road, color: theme.roadTint });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = true;
    this.group.add(roadMesh);
    this.disposables.push(roadGeo, roadMat);
    const detail = roadDetail(order.id);
    if (detail) {
      const paint = new THREE.MeshBasicMaterial({
        map: detail, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      });
      this.group.add(new THREE.Mesh(roadGeo, paint));
      this.disposables.push(detail, paint);
    }

    // 1. Raised narrow stone sidewalks — both sides merged into 1 single draw call!
    const swWidth = 5.0;
    const swHeight = 0.24;
    const swMat = new THREE.MeshLambertMaterial({ color: theme.sidewalkColor });
    const swSideGeos: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      const swVerts = new Float32Array(n * 2 * 3);
      const swNorms = new Float32Array(n * 2 * 3);
      const swIdx: number[] = [];
      for (let i = 0; i < n; i++) {
        const smp = this.samples[i];
        const isBridge = getZoneAt(order, smp.t) === 'bridge';
        const outer = hw + (isBridge ? 1.8 : swWidth);
        swVerts[i * 6 + 0] = smp.pos.x + smp.right.x * side * hw;
        swVerts[i * 6 + 1] = swHeight;
        swVerts[i * 6 + 2] = smp.pos.z + smp.right.z * side * hw;
        swVerts[i * 6 + 3] = smp.pos.x + smp.right.x * side * outer;
        swVerts[i * 6 + 4] = swHeight;
        swVerts[i * 6 + 5] = smp.pos.z + smp.right.z * side * outer;
        swNorms[i * 6 + 1] = 1;
        swNorms[i * 6 + 4] = 1;
        if (i < n - 1 && !(jump && i >= jump.start && i < jump.end)) {
          const a = i * 2;
          if (side > 0) swIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
          else swIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
      const swGeo = new THREE.BufferGeometry();
      swGeo.setAttribute('position', new THREE.BufferAttribute(swVerts, 3));
      swGeo.setAttribute('normal', new THREE.BufferAttribute(swNorms, 3));
      swGeo.setIndex(swIdx);
      swSideGeos.push(swGeo);
    }
    const mergedSwGeo = mergeSimpleGeometries(swSideGeos);
    const swMesh = new THREE.Mesh(mergedSwGeo, swMat);
    swMesh.receiveShadow = true;
    this.group.add(swMesh);
    this.disposables.push(mergedSwGeo, swMat);

    // 2. Wide Zone-Aware Land Embankments positioned STRICTLY BELOW road surface (top = -0.10m < road +0.02m)
    //    so they NEVER cover or z-fight with the asphalt even on sharp 90°/180° turns!
    const plazaGeos: THREE.BufferGeometry[] = [];
    const grassGeos: THREE.BufferGeometry[] = [];
    const bridgeDeckGeos: THREE.BufferGeometry[] = [];

    for (let i = 0; i < n - 1; i += 2) {
      const s0 = this.samples[i];
      const s1 = this.samples[Math.min(n - 1, i + 2)];
      const segLen = s0.pos.distanceTo(s1.pos) + 0.8;
      const midX = (s0.pos.x + s1.pos.x) * 0.5;
      const midZ = (s0.pos.z + s1.pos.z) * 0.5;
      const yaw = Math.atan2(s1.pos.x - s0.pos.x, s1.pos.z - s0.pos.z);
      const zone = getZoneAt(order, s0.t);

      if (zone === 'bridge') {
        if (jump && i >= jump.start && i < jump.end) continue;
        const deck = new THREE.BoxGeometry(hw * 2 + 4.4, 1.1, segLen);
        deck.rotateY(yaw);
        deck.translate(midX, -0.62, midZ);
        bridgeDeckGeos.push(deck);
      } else {
        const leftW = zone === 'hillside' ? 36 : 44;
        const rightW = zone === 'hillside' ? 5 : 44;

        const makeSlab = (side: -1 | 1, w: number, target: THREE.BufferGeometry[]) => {
          // Height 4.6 centered at y=-2.40 => top is strictly y = -0.10m (safely below road y = +0.02m!)
          const slab = new THREE.BoxGeometry(w, 4.6, segLen);
          const uv = slab.attributes.uv as THREE.BufferAttribute;
          for (let k = 0; k < uv.count; k++) {
            uv.setXY(k, uv.getX(k) * (w / 10), uv.getY(k) * (segLen / 10));
          }
          slab.rotateY(yaw);
          slab.translate(
            midX + s0.right.x * side * (hw + w * 0.5),
            -2.4,
            midZ + s0.right.z * side * (hw + w * 0.5),
          );
          target.push(slab);
        };

        if (zone === 'plaza' || zone === 'alley') {
          makeSlab(-1, leftW, plazaGeos);
          makeSlab(1, rightW, plazaGeos);
        } else {
          makeSlab(-1, leftW, grassGeos);
          makeSlab(1, rightW, plazaGeos);
        }
      }
    }

    const addSlabMesh = (geos: THREE.BufferGeometry[], mat: THREE.Material) => {
      if (geos.length === 0) return;
      const m = new THREE.Mesh(mergeSimpleGeometries(geos), mat);
      m.receiveShadow = true;
      this.group.add(m);
      this.disposables.push(m.geometry, mat);
    };

    const snow = order.id === 12;
    addSlabMesh(plazaGeos, new THREE.MeshLambertMaterial({
      map: snow ? null : order.id === 9 ? textures.grass : textures.plaza,
      color: snow ? 0xe9f6ff : order.id === 8 ? 0x999fa6 : 0xffffff,
    }));
    addSlabMesh(grassGeos, new THREE.MeshLambertMaterial({ map: snow ? null : textures.grass }));
    addSlabMesh(bridgeDeckGeos, new THREE.MeshLambertMaterial({ color: 0x5b5868 }));
  }

  private buildCrosswalks(order: OrderDef): void {
    const stripeGeos: THREE.BufferGeometry[] = [];
    const isShibuya = order.id === 5;
    const startS = isShibuya ? 28 : 48;
    const stepS = isShibuya ? 85 : 115;

    for (let s = startS; s < this.totalLength - 35; s += stepS) {
      const smp = this.sampleAtS(s);
      if (getZoneAt(order, smp.t) === 'bridge') continue;
      const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);

      // Standard perpendicular zebra stripes
      const count = isShibuya ? 8 : 7;
      for (let k = 0; k < count; k++) {
        const lat = -this.halfWidth + 1.3 + (k / (count - 1)) * (this.halfWidth * 2 - 2.6);
        const cx = smp.pos.x + smp.right.x * lat;
        const cz = smp.pos.z + smp.right.z * lat;
        const g = new THREE.BoxGeometry(0.95, 0.04, 3.6);
        g.rotateY(yaw);
        g.translate(cx, 0.045, cz);
        stripeGeos.push(g);
      }

      // Iconic Shibuya Scramble Diagonal X-Pattern Crosswalks!
      if (isShibuya) {
        const diagHalf = this.halfWidth * 0.9;
        for (const diagSign of [-1, 1]) {
          const diagYaw = yaw + diagSign * (Math.PI / 4);
          for (let k = -4; k <= 4; k++) {
            const u = k / 4.2;
            const along = u * diagHalf * 1.05;
            const across = diagSign * u * diagHalf * 0.85;
            const cx = smp.pos.x + smp.tangent.x * along + smp.right.x * across;
            const cz = smp.pos.z + smp.tangent.z * along + smp.right.z * across;
            const g = new THREE.BoxGeometry(0.72, 0.045, 2.75);
            g.rotateY(diagYaw);
            g.translate(cx, 0.052, cz);
            stripeGeos.push(g);
          }
        }
      }
    }
    if (stripeGeos.length > 0) {
      const merged = mergeSimpleGeometries(stripeGeos);
      const mat = isShibuya
        ? new THREE.MeshBasicMaterial({ color: 0xf4f9ff })
        : new THREE.MeshLambertMaterial({ color: 0xf6efe6 });
      const mesh = new THREE.Mesh(merged, mat);
      mesh.receiveShadow = !isShibuya;
      this.group.add(mesh);
      this.disposables.push(merged, mat);
    }
  }

  private buildGuardrailsAndChevrons(order: OrderDef): void {
    const railGeos: THREE.BufferGeometry[] = [];
    const bridgeRailGeos: THREE.BufferGeometry[] = [];
    const postGeos: THREE.BufferGeometry[] = [];
    const hw = this.halfWidth + 0.42;

    // Luminous Floating Golden-Amber Anime Triple-Chevron Ribbons (matching reference art!)
    const holoChevTex = makeHoloChevronTexture();
    const chevMat = new THREE.MeshBasicMaterial({
      map: holoChevTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const chevGeo = new THREE.PlaneGeometry(3.4, 1.7);
    this.disposables.push(holoChevTex, chevMat, chevGeo);

    let lastChevS = -20;

    for (let i = 0; i < this.samples.length - 1; i += 2) {
      if (this.bridgeJump && i >= this.bridgeJump.start && i < this.bridgeJump.end) continue;
      const s0 = this.samples[i];
      const s1 = this.samples[Math.min(this.samples.length - 1, i + 2)];
      const segLen = s0.pos.distanceTo(s1.pos);
      if (segLen < 0.2) continue;

      const midX = (s0.pos.x + s1.pos.x) * 0.5;
      const midZ = (s0.pos.z + s1.pos.z) * 0.5;
      const yaw = Math.atan2(s1.pos.x - s0.pos.x, s1.pos.z - s0.pos.z);
      const isBridge = getZoneAt(order, s0.t) === 'bridge';

      for (const side of [-1, 1]) {
        const rx = midX + s0.right.x * side * hw;
        const rz = midZ + s0.right.z * side * hw;

        if (isBridge) {
          const beam = new THREE.BoxGeometry(0.26, 0.55, segLen + 0.16);
          beam.rotateY(yaw);
          beam.translate(rx, 0.96, rz);
          bridgeRailGeos.push(beam);
        } else {
          // Double-corrugated Japanese steel W-beam highway guardrail!
          const topBeam = new THREE.BoxGeometry(0.22, 0.17, segLen + 0.16);
          topBeam.rotateY(yaw);
          topBeam.translate(rx, 0.84, rz);
          const botBeam = new THREE.BoxGeometry(0.22, 0.16, segLen + 0.16);
          botBeam.rotateY(yaw);
          botBeam.translate(rx, 0.58, rz);
          railGeos.push(topBeam, botBeam);
        }

        if (i % 4 === 0) {
          const post = new THREE.BoxGeometry(0.16, isBridge ? 1.25 : 0.96, 0.16);
          post.translate(rx, isBridge ? 0.62 : 0.48, rz);
          postGeos.push(post);
        }
      }

      const absCurv = Math.abs(s0.curvature);
      if (absCurv > 0.0085 && s0.s - lastChevS > 11.5 && s0.s < this.totalLength - 20) {
        lastChevS = s0.s;
        const outerSide = s0.curvature > 0 ? -1 : 1;
        const cx = s0.pos.x + s0.right.x * outerSide * (hw + 0.25);
        const cz = s0.pos.z + s0.right.z * outerSide * (hw + 0.25);
        const faceYaw = Math.atan2(-s0.tangent.x, -s0.tangent.z) + (outerSide > 0 ? -0.32 : 0.32);
        this.chevronData.push({
          x: cx,
          y: 2.05,
          z: cz,
          rotY: faceYaw,
          rotZ: s0.curvature < 0 ? Math.PI : 0,
        });
      }
    }

    if (this.chevronData.length > 0) {
      const inst = new THREE.InstancedMesh(chevGeo, chevMat, this.chevronData.length);
      inst.frustumCulled = false;
      for (let i = 0; i < this.chevronData.length; i++) {
        const d = this.chevronData[i];
        this.dummy.position.set(d.x, d.y, d.z);
        this.dummy.rotation.set(0, d.rotY, d.rotZ);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        inst.setMatrixAt(i, this.dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      this.group.add(inst);
      this.instancedMeshes.push(inst);
      this.chevronInst = inst;
    }

    const railColor: Record<number, number> = {
      2: 0x8895bd, 3: 0x46bad2, 4: 0x8e4230, 5: 0xa656cc, 6: 0x2251ab, 7: 0xff83ce,
      8: 0xe8a126, 9: 0x665542, 10: 0x1bbace, 11: 0xfff1cb, 12: 0x508ed2,
    };
    const railMerged = mergeColoredGeometries([
      { geos: railGeos, hex: railColor[order.id] ?? 0xd4ccd6 },
      { geos: bridgeRailGeos, hex: railColor[order.id] ?? 0xe0483e },
      { geos: postGeos, hex: 0x52495c },
    ]);
    if (railMerged) {
      const m = makeToonMat({ color: 0xffffff, vertexColors: true });
      this.group.add(new THREE.Mesh(railMerged, m));
      this.disposables.push(railMerged, m);
    }
  }

  private buildMultiZoneWorld(
    order: OrderDef,
    textures: DistrictTextures,
    rng: () => number,
    lowDetail: boolean,
  ): void {
    const shop1Geos: THREE.BufferGeometry[] = [];
    const shop2Geos: THREE.BufferGeometry[] = [];
    const machiyaGeos: THREE.BufferGeometry[] = [];
    const signGeos: THREE.BufferGeometry[] = [];
    const roofGeos: THREE.BufferGeometry[] = [];
    const awningGeos: THREE.BufferGeometry[] = [];
    const bridgeSteelGeos: THREE.BufferGeometry[] = [];
    const cliffGeos: THREE.BufferGeometry[] = [];
    const hillGrassGeos: THREE.BufferGeometry[] = [];
    const pineCrownGeos: THREE.BufferGeometry[] = [];
    const vendingGeos: THREE.BufferGeometry[] = [];
    const vendingFrontGeos: THREE.BufferGeometry[] = [];
    const woodPropGeos: THREE.BufferGeometry[] = [];
    const binPropGeos: THREE.BufferGeometry[] = [];
    const powerWireGeos: THREE.BufferGeometry[] = [];
    const fallenPetalGeos: THREE.BufferGeometry[] = [];
    const poleGeos: THREE.BufferGeometry[] = [];
    const waterTankGeos: THREE.BufferGeometry[] = [];
    const lanternPositions: THREE.Vector3[] = [];
    const redLanternPositions: THREE.Vector3[] = [];
    const treePositions: THREE.Vector3[] = [];

    const sidewalkEdge = this.halfWidth + 5.0;

    const isClearOfRoad = (x: number, z: number, halfDepth: number): boolean => {
      const minDist = this.halfWidth + 5.2 + halfDepth;
      const minSq = minDist * minDist;
      for (let k = 0; k < this.samples.length; k += 2) {
        const dx = this.samples[k].pos.x - x;
        const dz = this.samples[k].pos.z - z;
        if (dx * dx + dz * dz < minSq) return false;
      }
      return true;
    };

    const placedCenters: [number, number, number][] = [];
    const isClearOfBuildings = (x: number, z: number, r: number): boolean => {
      for (const [bx, bz, br] of placedCenters) {
        const dx = bx - x;
        const dz = bz - z;
        const minD = (r + br) * 0.84;
        if (dx * dx + dz * dz < minD * minD) return false;
      }
      return true;
    };

    // 1. Coral-Red Suspension Bridge Towers & Cables across all 'bridge' zones!
    let lastBridgeTowerS = -999;
    for (let s = 20; s < this.totalLength - 20; s += 26) {
      const smp = this.sampleAtS(s);
      if (getZoneAt(order, smp.t) !== 'bridge') continue;
      if (this.bridgeJump && s >= this.bridgeJump.lip - 1 && s <= this.bridgeJump.gapEnd + 1) continue;
      const roadYaw = Math.atan2(smp.tangent.x, smp.tangent.z);
      const span = this.halfWidth + 1.4;

      // Iconic tall twin suspension bridge tower every ~90m!
      if (![2, 4, 7, 10, 11].includes(order.id) && s - lastBridgeTowerS >= 88) {
        lastBridgeTowerS = s;
        for (const side of [-1, 1]) {
          const px = smp.pos.x + smp.right.x * side * span;
          const pz = smp.pos.z + smp.right.z * side * span;
          const leg = new THREE.BoxGeometry(1.4, 28, 1.4);
          leg.rotateY(roadYaw);
          leg.translate(px, 11.5, pz);
          bridgeSteelGeos.push(leg);

          // Diagonal suspension cables reaching forward and backward!
          for (const dir of [-1, 1]) {
            const cable = new THREE.BoxGeometry(0.16, 0.16, 36);
            cable.rotateX(dir * 0.44);
            cable.rotateY(roadYaw);
            cable.translate(
              px + smp.tangent.x * dir * 15,
              14.5,
              pz + smp.tangent.z * dir * 15,
            );
            poleGeos.push(cable);
          }
        }
        // Upper horizontal crossbars connecting the giant bridge tower
        for (const barY of [13.5, 22.5]) {
          const cross = new THREE.BoxGeometry(span * 2 + 1.2, 1.35, 1.2);
          cross.rotateY(roadYaw);
          cross.translate(smp.pos.x, barY, smp.pos.z);
          bridgeSteelGeos.push(cross);
        }
      }

      // Bridge lights along both railings
      for (const side of [-1, 1]) {
        const lx = smp.pos.x + smp.right.x * side * (span + 0.2);
        const lz = smp.pos.z + smp.right.z * side * (span + 0.2);
        const pole = new THREE.CylinderGeometry(0.1, 0.12, 5.2, 6);
        pole.translate(lx, 2.6, lz);
        poleGeos.push(pole);
        lanternPositions.push(new THREE.Vector3(lx, 5.3, lz));
      }
    }

    // 2. Overhead Festival Paper-Lantern Garlands in Alley & Plaza zones!
    for (let s = 34; s < this.totalLength - 28; s += 62) {
      const smp = this.sampleAtS(s);
      const z = getZoneAt(order, smp.t);
      if (z === 'bridge' || z === 'hillside') continue;
      const span = this.halfWidth + 3.4;
      const roadYaw = Math.atan2(smp.tangent.x, smp.tangent.z);
      for (const side of [-1, 1]) {
        const px = smp.pos.x + smp.right.x * side * span;
        const pz = smp.pos.z + smp.right.z * side * span;
        const pole = new THREE.CylinderGeometry(0.14, 0.18, 9.2, 6);
        pole.translate(px, 4.6, pz);
        poleGeos.push(pole);
      }
      const wire = new THREE.BoxGeometry(span * 2, 0.08, 0.08);
      wire.rotateY(roadYaw);
      wire.translate(smp.pos.x, 8.6, smp.pos.z);
      poleGeos.push(wire);

      const count = lowDetail ? 5 : 9;
      for (let k = 0; k < count; k++) {
        const u = k / (count - 1);
        const lat = (u * 2 - 1) * (span - 1.2);
        const sag = Math.sin(u * Math.PI) * 0.55;
        const lx = smp.pos.x + smp.right.x * lat;
        const lz = smp.pos.z + smp.right.z * lat;
        const ly = 8.2 - sag;
        if (k % 2 === 0) redLanternPositions.push(new THREE.Vector3(lx, ly, lz));
        else lanternPositions.push(new THREE.Vector3(lx, ly, lz));
      }
    }

    // 2B. Iconic Japanese Wooden Utility Power Poles + Transformers + Overhead Power Lines!
    const prevPolePos: Record<number, THREE.Vector3 | null> = { [-1]: null, [1]: null };
    for (let s = 18; s < this.totalLength - 22; s += 38) {
      const smp = this.sampleAtS(s);
      const z = getZoneAt(order, smp.t);
      if (z === 'bridge') {
        prevPolePos[-1] = null;
        prevPolePos[1] = null;
        continue;
      }
      const roadYaw = Math.atan2(smp.tangent.x, smp.tangent.z);
      for (const side of [-1, 1]) {
        if (z === 'hillside' && side === 1) {
          prevPolePos[side] = null;
          continue;
        }
        const px = smp.pos.x + smp.right.x * side * (this.halfWidth + 4.35);
        const pz = smp.pos.z + smp.right.z * side * (this.halfWidth + 4.35);
        if (!isClearOfRoad(px, pz, 0.5)) {
          prevPolePos[side] = null;
          continue;
        }

        const pole = new THREE.CylinderGeometry(0.14, 0.21, 11.4, 7);
        pole.translate(px, 5.7, pz);
        poleGeos.push(pole);

        for (const cy of [9.6, 10.75]) {
          const arm = new THREE.BoxGeometry(2.4, 0.14, 0.14);
          arm.rotateY(roadYaw + Math.PI / 2);
          arm.translate(px, cy, pz);
          poleGeos.push(arm);
        }

        if (Math.floor(s) % 76 < 38) {
          const xf = new THREE.CylinderGeometry(0.32, 0.32, 0.95, 8);
          xf.translate(px - smp.right.x * side * 0.45, 8.65, pz - smp.right.z * side * 0.45);
          binPropGeos.push(xf);
        }

        const curTop = new THREE.Vector3(px, 10.65, pz);
        const prev = prevPolePos[side];
        if (prev && prev.distanceTo(curTop) < 55) {
          const dist = prev.distanceTo(curTop);
          const mid = prev.clone().add(curTop).multiplyScalar(0.5);
          const wireYaw = Math.atan2(curTop.x - prev.x, curTop.z - prev.z);
          for (const wy of [9.55, 10.68]) {
            const wGeo = new THREE.BoxGeometry(0.055, 0.055, dist);
            wGeo.rotateY(wireYaw);
            wGeo.translate(mid.x, wy, mid.z);
            powerWireGeos.push(wGeo);
          }
        }
        prevPolePos[side] = curTop;
      }
    }

    // 3. Walk along entire circuit placing zone-specific architecture, cliffs, Torii gates & billboards!
    for (let s = 6; s < this.totalLength - 4; s += 12) {
      const smp = this.sampleAtS(s);
      const roadYaw = Math.atan2(smp.tangent.x, smp.tangent.z);
      const zone = getZoneAt(order, smp.t);

      if (zone === 'bridge') continue;

      if (zone === 'hillside') {
        // Left side (-1): Organic sculpted sloped rocky-green hillside mounds + Sakura & Pine groves (NO blocky cubes!)
        const cliffX = smp.pos.x - smp.right.x * (this.halfWidth + 16);
        const cliffZ = smp.pos.z - smp.right.z * (this.halfWidth + 16);
        if (isClearOfRoad(cliffX, cliffZ, 5.5)) {
          const ch = 7.5 + rng() * 6.5;
          const rBot = 11 + rng() * 4;
          const rTop = 3.5 + rng() * 3;
          // Tapered organic rocky hill base (7-sided faceted hill, never a Minecraft cube!)
          const mound = new THREE.CylinderGeometry(rTop, rBot, ch, 7);
          mound.rotateY(rng() * Math.PI);
          mound.translate(cliffX, ch * 0.42, cliffZ);
          cliffGeos.push(mound);

          // Lush rounded sage-grass hilltop cap sitting organically on top!
          const cap = new THREE.DodecahedronGeometry(rTop * 1.45, 1);
          cap.scale(1.25, 0.55, 1.25);
          cap.translate(cliffX, ch * 0.85, cliffZ);
          hillGrassGeos.push(cap);

          // Stylized tiered Japanese pine tree on the hilltop!
          const pine = new THREE.ConeGeometry(2.6, 5.8, 7);
          pine.translate(cliffX + (rng() - 0.5) * 3, ch + 2.4, cliffZ + (rng() - 0.5) * 3);
          pineCrownGeos.push(pine);
        }

        // Lush pink sakura trees hugging the hillside roadside
        const tx = smp.pos.x - smp.right.x * (this.halfWidth + 4.4);
        const tz = smp.pos.z - smp.right.z * (this.halfWidth + 4.4);
        if (isClearOfRoad(tx, tz, 0.8)) treePositions.push(new THREE.Vector3(tx, 0, tz));

        // Properly oriented Red Shinto Torii Gate facing the street cleanly (with double crossbeams)!
        if (order.id !== 11 && Math.floor(s) % 84 < 12) {
          const gx = smp.pos.x - smp.right.x * (this.halfWidth + 6.2);
          const gz = smp.pos.z - smp.right.z * (this.halfWidth + 6.2);
          if (isClearOfRoad(gx, gz, 1.8)) {
            const p1 = new THREE.CylinderGeometry(0.24, 0.3, 6.2, 8);
            p1.translate(gx + smp.tangent.x * 2.2, 3.1, gz + smp.tangent.z * 2.2);
            const p2 = new THREE.CylinderGeometry(0.24, 0.3, 6.2, 8);
            p2.translate(gx - smp.tangent.x * 2.2, 3.1, gz - smp.tangent.z * 2.2);
            const topBeam = new THREE.BoxGeometry(0.9, 0.58, 6.6);
            topBeam.rotateY(roadYaw);
            topBeam.translate(gx, 6.1, gz);
            const midBeam = new THREE.BoxGeometry(0.55, 0.38, 5.4);
            midBeam.rotateY(roadYaw);
            midBeam.translate(gx, 4.95, gz);
            bridgeSteelGeos.push(p1, p2, topBeam, midBeam);
          }
        }
        // Right side (+1): Open bay promenade with warm lanterns!
        if (Math.floor(s) % 24 < 12) {
          const lx = smp.pos.x + smp.right.x * (this.halfWidth + 2.4);
          const lz = smp.pos.z + smp.right.z * (this.halfWidth + 2.4);
          const pole = new THREE.CylinderGeometry(0.11, 0.14, 4.4, 6);
          pole.translate(lx, 2.2, lz);
          poleGeos.push(pole);
          lanternPositions.push(new THREE.Vector3(lx, 4.3, lz));
        }
        continue;
      }

      // 'alley' & 'plaza' — 8 Painted Facades × 5 Distinct 3D Silhouettes + Illustrated Billboards!
      const absCurv = Math.abs(smp.curvature);
      const innerSide = smp.curvature > 0 ? 1 : -1;
      for (const side of [-1, 1]) {
        const isTightInnerApex = absCurv > 0.013 && side === innerSide;
        // Keep camera sightlines wide open around tight 180° hairpins (push inside buildings back & skip skyscrapers!)
        const silhouette = isTightInnerApex
          ? (rng() < 0.5 ? 0 : 3)
          : Math.floor(rng() * 5); // 0:classic shop, 1:tall pencil tower, 2:stepped apt, 3:double-eave shrine, 4:wide market
        const w = silhouette === 1 ? 6.8 + rng() * 2.2 : silhouette === 4 ? 11.2 + rng() * 2.5 : 8.8 + rng() * 3.0;
        const h =
          silhouette === 1
            ? (zone === 'plaza' ? 18 : 15) + rng() * 8
            : silhouette === 2
              ? 12 + rng() * 5
              : (isTightInnerApex ? 6.8 : 8.5) + rng() * (isTightInnerApex ? 2.6 : 4.5);
        const d = 7.8 + rng() * 2.4;
        const apexPush = isTightInnerApex ? 6.5 : 0;
        const offset = sidewalkEdge + d * 0.5 + (zone === 'plaza' ? 2.5 : 0.4) + apexPush;
        const bx = smp.pos.x + smp.right.x * side * offset;
        const bz = smp.pos.z + smp.right.z * side * offset;

        if (isClearOfRoad(bx, bz, d * 0.5) && isClearOfBuildings(bx, bz, Math.max(w, d) * 0.44)) {
          placedCenters.push([bx, bz, Math.max(w, d) * 0.44]);

          const styleRoll = rng();
          const hasSingleMachiya = order.district === 'tokyo' || order.district === 'odaiba';
          const useMachiya = hasSingleMachiya && styleRoll < 0.34;
          const useAtlas2 = !useMachiya && styleRoll < 0.67;
          const qIdx = Math.floor(rng() * 4);
          const qx = qIdx % 2;
          const qy = Math.floor(qIdx / 2);
          const faceYaw = roadYaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
          const targetShops = useMachiya ? machiyaGeos : useAtlas2 ? shop2Geos : shop1Geos;

          const shopGeo = useMachiya ? new THREE.BoxGeometry(w, h, d) : buildQuadrantBox(w, h, d, qx, qy);
          shopGeo.rotateY(faceYaw);
          shopGeo.translate(bx, h * 0.5, bz);
          targetShops.push(shopGeo);

          // Distinct Silhouette Roof / Top Details!
          if (silhouette === 1) {
            // Tall Pencil-Tower: flat parapet + cylindrical rooftop water tank + HUGE illustrated rooftop billboard!
            const tank = new THREE.CylinderGeometry(1.1, 1.1, 2.4, 10);
            tank.translate(bx, h + 1.2, bz);
            waterTankGeos.push(tank);

            const sq = Math.floor(rng() * 4);
            const bb = buildSignQuadBox(w * 0.85, 4.2, 0.45, sq % 2, Math.floor(sq / 2));
            bb.rotateY(faceYaw);
            bb.translate(bx, h + 2.5, bz);
            signGeos.push(bb);
          } else if (silhouette === 2) {
            // Stepped Modern Apartment: narrower penthouse upper block!
            const upper = buildQuadrantBox(w * 0.72, 4.4, d * 0.75, (qx + 1) % 2, qy);
            upper.rotateY(faceYaw);
            upper.translate(bx, h + 2.2, bz);
            targetShops.push(upper);
            const rCap = new THREE.BoxGeometry(w * 0.78, 0.55, d * 0.82);
            rCap.rotateY(faceYaw);
            rCap.translate(bx, h + 4.5, bz);
            roofGeos.push(rCap);
          } else if (silhouette === 3) {
            // Double-Eave Traditional Machiya: mid-story tile overhang + pitched top roof!
            const midEave = new THREE.BoxGeometry(w + 1.4, 0.5, d + 1.4);
            midEave.rotateY(faceYaw);
            midEave.translate(bx, 4.2, bz);
            roofGeos.push(midEave);
            const roofH = 2.4 + rng() * 1.0;
            const roof = new THREE.ConeGeometry(Math.max(w, d) * 0.78, roofH, 4);
            roof.rotateY(Math.PI / 4 + faceYaw);
            roof.scale((w / Math.max(w, d)) * 1.08, 1, (d / Math.max(w, d)) * 1.08);
            roof.translate(bx, h + roofH * 0.45, bz);
            roofGeos.push(roof);
          } else {
            // Classic Shop / Wide Market: Pitched tiled roof (shop facades already have crisp painted awnings!)
            const roofH = 2.0 + rng() * 1.2;
            const roof = new THREE.ConeGeometry(Math.max(w, d) * 0.78, roofH, 4);
            roof.rotateY(Math.PI / 4 + faceYaw);
            roof.scale((w / Math.max(w, d)) * 1.06, 1, (d / Math.max(w, d)) * 1.06);
            roof.translate(bx, h + roofH * 0.45, bz);
            roofGeos.push(roof);
          }

          // Illustrated Hanging Shop Signboard (Ramen Bowl, Lucky Cat, Pizza Slice, Flaming Tire!)
          if (rng() < 0.7) {
            const sq = Math.floor(rng() * 4);
            const sx = smp.pos.x + smp.right.x * side * (offset - d * 0.5 - 1.35);
            const sz = smp.pos.z + smp.right.z * side * (offset - d * 0.5 - 1.35);
            const signBox = buildSignQuadBox(0.32, 2.5, 2.2, sq % 2, Math.floor(sq / 2));
            signBox.rotateY(faceYaw);
            signBox.translate(sx, 5.6, sz);
            signGeos.push(signBox);
          }

          // Rich Real-World Tokyo Sidewalk Props (Vending Machines, Benches, Trash Bins, AC Units, Eave Lanterns & Fallen Petals!)
          const shopFrontOff = offset - d * 0.5 - 0.65;
          if (rng() < 0.42) {
            const vx = smp.pos.x + smp.right.x * side * shopFrontOff + smp.tangent.x * 2.8;
            const vz = smp.pos.z + smp.right.z * side * shopFrontOff + smp.tangent.z * 2.8;
            const vm = new THREE.BoxGeometry(1.32, 2.22, 0.92);
            vm.rotateY(faceYaw);
            vm.translate(vx, 1.32, vz);
            vendingGeos.push(vm);
            // Put Nano Banana soda display cleanly on the outward street-facing face (+Z before faceYaw!)
            const vFront = new THREE.PlaneGeometry(1.26, 2.12);
            vFront.translate(0, 0, 0.48);
            vFront.rotateY(faceYaw);
            vFront.translate(vx, 1.32, vz);
            vendingFrontGeos.push(vFront);
          } else if (rng() < 0.65) {
            const bx2 = smp.pos.x + smp.right.x * side * (shopFrontOff - 0.15) - smp.tangent.x * 2.1;
            const bz2 = smp.pos.z + smp.right.z * side * (shopFrontOff - 0.15) - smp.tangent.z * 2.1;
            const seat = new THREE.BoxGeometry(1.85, 0.16, 0.58);
            seat.rotateY(faceYaw);
            seat.translate(bx2, 0.68, bz2);
            const leg1 = new THREE.BoxGeometry(0.14, 0.48, 0.5);
            leg1.rotateY(faceYaw);
            leg1.translate(bx2 + smp.tangent.x * 0.72, 0.44, bz2 + smp.tangent.z * 0.72);
            const leg2 = new THREE.BoxGeometry(0.14, 0.48, 0.5);
            leg2.rotateY(faceYaw);
            leg2.translate(bx2 - smp.tangent.x * 0.72, 0.44, bz2 - smp.tangent.z * 0.72);
            woodPropGeos.push(seat, leg1, leg2);

            const bin = new THREE.BoxGeometry(0.62, 0.92, 0.55);
            bin.rotateY(faceYaw);
            bin.translate(bx2 + smp.tangent.x * 1.45, 0.68, bz2 + smp.tangent.z * 1.45);
            binPropGeos.push(bin);
          }

          if (!lowDetail && rng() < 0.55) {
            const ac = new THREE.BoxGeometry(0.95, 0.65, 0.48);
            ac.rotateY(faceYaw);
            ac.translate(
              smp.pos.x + smp.right.x * side * (shopFrontOff + 0.3) - smp.tangent.x * 1.8,
              4.35,
              smp.pos.z + smp.right.z * side * (shopFrontOff + 0.3) - smp.tangent.z * 1.8,
            );
            binPropGeos.push(ac);
          }

          if (rng() < 0.6) {
            lanternPositions.push(
              new THREE.Vector3(
                smp.pos.x + smp.right.x * side * (shopFrontOff - 0.1) + smp.tangent.x * 1.2,
                3.35,
                smp.pos.z + smp.right.z * side * (shopFrontOff - 0.1) + smp.tangent.z * 1.2,
              ),
            );
          }

          if (!lowDetail && rng() < 0.5) {
            for (let p = 0; p < 3; p++) {
              const pet = new THREE.PlaneGeometry(0.32, 0.22);
              pet.rotateX(-Math.PI / 2);
              pet.rotateY(rng() * Math.PI);
              pet.translate(
                smp.pos.x + smp.right.x * side * (this.halfWidth + 1.4 + rng() * 2.2) + (rng() - 0.5) * 4,
                0.24,
                smp.pos.z + smp.right.z * side * (this.halfWidth + 1.4 + rng() * 2.2) + (rng() - 0.5) * 4,
              );
              fallenPetalGeos.push(pet);
            }
          }

          // Second background skyline row behind street row!
          if (!lowDetail && rng() < 0.68) {
            const bw = 11 + rng() * 5;
            const bh = 18 + rng() * 14;
            const bd = 10 + rng() * 4;
            const bOff = offset + d * 0.5 + bd * 0.5 + 4.0;
            const bbx = smp.pos.x + smp.right.x * side * bOff;
            const bbz = smp.pos.z + smp.right.z * side * bOff;
            if (isClearOfRoad(bbx, bbz, bd * 0.55) && isClearOfBuildings(bbx, bbz, Math.max(bw, bd) * 0.44)) {
              placedCenters.push([bbx, bbz, Math.max(bw, bd) * 0.44]);
              const bq = Math.floor(rng() * 4);
              const bgShop = buildQuadrantBox(bw, bh, bd, bq % 2, Math.floor(bq / 2));
              bgShop.rotateY(faceYaw);
              bgShop.translate(bbx, bh * 0.5, bbz);
              (rng() < 0.5 ? shop2Geos : shop1Geos).push(bgShop);
              const bgRoof = new THREE.BoxGeometry(bw + 0.6, 0.8, bd + 0.6);
              bgRoof.rotateY(faceYaw);
              bgRoof.translate(bbx, bh + 0.4, bbz);
              roofGeos.push(bgRoof);
            }
          }
        } else {
          // Fill tight inner corners with sakura trees!
          const tx = smp.pos.x + smp.right.x * side * (this.halfWidth + 4.3);
          const tz = smp.pos.z + smp.right.z * side * (this.halfWidth + 4.3);
          if (isClearOfRoad(tx, tz, 0.7)) treePositions.push(new THREE.Vector3(tx, 0, tz));
        }
      }

      // Roadside sakura trees for bursts of pink blossom!
      if (!lowDetail && Math.floor(s) % 24 < 12) {
        const side = rng() < 0.5 ? -1 : 1;
        const tx = smp.pos.x + smp.right.x * side * (this.halfWidth + 3.6);
        const tz = smp.pos.z + smp.right.z * side * (this.halfWidth + 3.6);
        if (isClearOfRoad(tx, tz, 0.5)) treePositions.push(new THREE.Vector3(tx, 0, tz));
      }
    }

    const addMerged = (geos: THREE.BufferGeometry[], mat: THREE.Material, castShadow = false) => {
      if (geos.length === 0) return;
      const merged = mergeSimpleGeometries(geos);
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = castShadow;
      this.group.add(mesh);
      this.disposables.push(merged, mat);
    };

    const theme = courseTheme(order);
    const makeFacadeMat = (tex: THREE.Texture): THREE.Material =>
      theme.nightGlow ? new THREE.MeshBasicMaterial({ map: tex }) : makeToonMat({ map: tex });

    const { a: facadeA, b: facadeB, c: facadeC } = textures.getDistrictFacades(order.district);

    if (facadeA === facadeB && facadeB === facadeC) {
      addMerged([...shop1Geos, ...shop2Geos, ...machiyaGeos], makeFacadeMat(facadeA), false);
    } else if (facadeA === facadeB) {
      addMerged([...shop1Geos, ...shop2Geos], makeFacadeMat(facadeA), false);
      addMerged(machiyaGeos, makeFacadeMat(facadeC), false);
    } else {
      addMerged(shop1Geos, makeFacadeMat(facadeA), false);
      addMerged(shop2Geos, makeFacadeMat(facadeB), false);
      addMerged(machiyaGeos, makeFacadeMat(facadeC), false);
    }
    addMerged(signGeos, new THREE.MeshBasicMaterial({ map: textures.signs }), false);
    addMerged(hillGrassGeos, makeToonMat({ map: textures.grass }), false);
    addMerged(vendingFrontGeos, new THREE.MeshBasicMaterial({ map: textures.vending, side: THREE.DoubleSide }), false);

    // Batch ALL solid untextured toon city props/structures into ONE vertex-colored draw call (saves 9 draw calls!)
    const solidToonMerged = mergeColoredGeometries([
      { geos: cliffGeos, hex: order.district === 'kyoto' ? 0x625a52 : 0x7c6a64 },
      { geos: pineCrownGeos, hex: order.district === 'kyoto' ? 0x2f7d4c : 0x3b6e52 },
      { geos: roofGeos, hex: theme.nightGlow ? 0x201d35 : 0x3a3047 },
      { geos: awningGeos, hex: 0xe65b4c },
      { geos: bridgeSteelGeos, hex: order.district === 'odaiba' ? 0xf2f6ff : 0xe0483e },
      { geos: waterTankGeos, hex: 0xc8d3dc },
      { geos: vendingGeos, hex: 0xd93a32 },
      { geos: woodPropGeos, hex: 0x8f5b3a },
      { geos: binPropGeos, hex: 0x798699 },
      { geos: poleGeos, hex: 0x453b4a },
    ]);
    if (solidToonMerged) {
      const m = makeToonMat({ color: 0xffffff, vertexColors: true });
      const mesh = new THREE.Mesh(solidToonMerged, m);
      this.group.add(mesh);
      this.disposables.push(solidToonMerged, m);
    }

    const petalColor =
      order.district === 'kyoto'
        ? 0xe85a2a
        : order.district === 'akihabara' || order.district === 'shibuya'
          ? 0x4df2ff
          : 0xffb7cc;
    const basicSolid = mergeColoredGeometries([
      { geos: powerWireGeos, hex: 0x261c2e },
      { geos: fallenPetalGeos, hex: petalColor },
    ]);
    if (basicSolid) {
      const m = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
      this.group.add(new THREE.Mesh(basicSolid, m));
      this.disposables.push(basicSolid, m);
    }

    // Instanced Shaded 3D Paper Lanterns
    const addLanternInst = (pts: THREE.Vector3[], hex: number, emissiveHex: number) => {
      if (pts.length === 0) return;
      const geo = new THREE.SphereGeometry(0.46, 10, 8);
      geo.scale(0.84, 1.28, 0.84);
      const mat = new THREE.MeshLambertMaterial({ color: hex, emissive: emissiveHex });
      const inst = new THREE.InstancedMesh(geo, mat, pts.length);
      const m = new THREE.Matrix4();
      pts.forEach((p, idx) => {
        m.makeTranslation(p.x, p.y, p.z);
        inst.setMatrixAt(idx, m);
      });
      inst.instanceMatrix.needsUpdate = true;
      this.group.add(inst);
      this.instancedMeshes.push(inst);
      this.disposables.push(geo, mat);
    };
    addLanternInst(lanternPositions, 0xffe49e, 0xd48b28);
    addLanternInst(redLanternPositions, 0xff6b57, 0xb82b20);

    // Instanced Sculpted 3-Puff Cherry Blossom Trees!
    if (treePositions.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 3.2, 6);
      const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5c3e36 });
      const crownGeo = new THREE.DodecahedronGeometry(1.65, 1);
      const crownColor =
        order.district === 'kyoto'
          ? 0xd94e2a // vibrant Kyoto autumn momiji maple crimson!
          : order.district === 'odaiba'
            ? 0x45b864 // sunny coastal green foliage!
            : order.district === 'akihabara' || order.district === 'shibuya'
              ? 0xdc78c8 // neon-kissed night sakura!
              : 0xffb3c6;
      const crownMat = new THREE.MeshLambertMaterial({ color: crownColor });
      const puffsPerTree = 3;
      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
      const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length * puffsPerTree);
      trunks.castShadow = true;
      crowns.castShadow = true;
      const dummy = new THREE.Object3D();
      const puffOffsets: [number, number, number, number][] = [
        [0, 4.4, 0, 1.15],
        [-1.15, 3.7, 0.65, 0.85],
        [1.1, 3.85, -0.55, 0.82],
      ];
      treePositions.forEach((p, idx) => {
        const scale = 0.85 + (idx % 5) * 0.1;
        dummy.position.set(p.x, 1.5 * scale, p.z);
        dummy.scale.set(scale, scale, scale);
        dummy.rotation.set(0, idx * 1.1, 0);
        dummy.updateMatrix();
        trunks.setMatrixAt(idx, dummy.matrix);

        const yaw = idx * 1.7;
        const cy = Math.cos(yaw);
        const sy = Math.sin(yaw);
        for (let k = 0; k < puffsPerTree; k++) {
          const [ox, oy, oz, ps] = puffOffsets[k];
          const rx = (ox * cy - oz * sy) * scale;
          const rz = (ox * sy + oz * cy) * scale;
          dummy.position.set(p.x + rx, oy * scale, p.z + rz);
          dummy.scale.set(scale * ps * 1.12, scale * ps * 0.78, scale * ps * 1.12);
          dummy.rotation.set(k * 0.6, yaw + k, 0);
          dummy.updateMatrix();
          crowns.setMatrixAt(idx * puffsPerTree + k, dummy.matrix);
        }
      });
      trunks.instanceMatrix.needsUpdate = true;
      crowns.instanceMatrix.needsUpdate = true;
      this.group.add(trunks, crowns);
      this.instancedMeshes.push(trunks, crowns);
      this.disposables.push(trunkGeo, trunkMat, crownGeo, crownMat);
    }
  }

  /**
   * Signature 3D Landmarks per Japanese District (1–4 draw calls each -> locked 60 FPS):
   * - Odaiba:    Giant Rotating 3D Waterfront Ferris Wheel overlooking the bay!
   * - Kyoto:     Towering Instanced Emerald Bamboo Forest + Vermilion Fushimi Inari Senbon Torii Gate Tunnels!
   * - Akihabara: Electric Cyan/Magenta/Gold Arcade Alley Neon Columns & Overhead Neon Arches!
   * - Shibuya:   Midnight Neon Skyway Gantries + Vertical LED Light Towers!
   */
  private buildDistrictLandmarks(order: OrderDef, rng: () => number, lowDetail: boolean): void {
    const isClearOfAllRoad = (x: number, z: number, minDist: number): boolean => {
      const minSq = minDist * minDist;
      for (let k = 0; k < this.samples.length; k += 2) {
        const dx = this.samples[k].pos.x - x;
        const dz = this.samples[k].pos.z - z;
        if (dx * dx + dz * dz < minSq) return false;
      }
      return true;
    };

    if (order.district === 'odaiba') {
      // Giant Rotating 3D Odaiba Waterfront Ferris Wheel positioned prominently in the bay horizon vista!
      // Find the start of the bridge zone so the wheel towers straight ahead over the turquoise water!
      let bridgeStartS = 0.14 * this.finishS;
      for (const smp of this.samples) {
        if (getZoneAt(order, smp.t) === 'bridge') {
          bridgeStartS = smp.s;
          break;
        }
      }
      const bSmp = this.sampleAtS(bridgeStartS + 18);
      let wheelX = bSmp.pos.x + bSmp.tangent.x * 110 + bSmp.right.x * 26;
      let wheelZ = bSmp.pos.z + bSmp.tangent.z * 110 + bSmp.right.z * 26;
      let wheelYaw = Math.atan2(bSmp.tangent.x, bSmp.tangent.z) + 0.28;

      // Ensure zero road overlap while staying right in the open bay sightline!
      const candidateOffsets: [number, number][] = [
        [115, 22],
        [115, -28],
        [95, 42],
        [135, 38],
        [105, -48],
        [150, 55],
      ];
      for (const [fwd, lat] of candidateOffsets) {
        const cx = bSmp.pos.x + bSmp.tangent.x * fwd + bSmp.right.x * lat;
        const cz = bSmp.pos.z + bSmp.tangent.z * fwd + bSmp.right.z * lat;
        if (isClearOfAllRoad(cx, cz, 28)) {
          wheelX = cx;
          wheelZ = cz;
          break;
        }
      }

      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(wheelX, -4.5, wheelZ);
      wheelGroup.rotation.y = wheelYaw;

      const R = 52;
      const hubY = 62;
      const baseMat = makeToonMat({ color: 0xeef3fa });
      const pierGeo = new THREE.CylinderGeometry(18, 22, 6, 12);
      const pierMat = makeToonMat({ color: 0xd0d9e6 });
      const pier = new THREE.Mesh(pierGeo, pierMat);
      pier.position.set(0, 3, 0);
      wheelGroup.add(pier);

      // 4 A-frame steel support legs merged into 1 draw call
      const legGeos: THREE.BufferGeometry[] = [];
      for (const sideZ of [-5.2, 5.2]) {
        for (const tilt of [-1, 1]) {
          const leg = new THREE.CylinderGeometry(1.1, 1.85, hubY + 4, 8);
          leg.rotateZ(tilt * 0.46);
          leg.translate(tilt * 13.5, hubY * 0.5, sideZ);
          legGeos.push(leg);
        }
      }
      const mergedLegs = mergeSimpleGeometries(legGeos);
      wheelGroup.add(new THREE.Mesh(mergedLegs, baseMat));

      const rotor = new THREE.Group();
      rotor.position.set(0, hubY, 0);

      const rimFrontGeo = new THREE.TorusGeometry(R, 1.05, 8, 36);
      rimFrontGeo.translate(0, 0, 2.4);
      const rimBackGeo = new THREE.TorusGeometry(R, 1.05, 8, 36);
      rimBackGeo.translate(0, 0, -2.4);
      const outerRimGeo = mergeSimpleGeometries([rimFrontGeo, rimBackGeo]);
      const innerRimGeo = new THREE.TorusGeometry(R * 0.72, 0.72, 8, 32);
      const hubGeo = new THREE.CylinderGeometry(3.6, 3.6, 9, 14);
      hubGeo.rotateX(Math.PI / 2);

      const spokeGeos: THREE.BufferGeometry[] = [];
      const spokeCount = 8;
      for (let i = 0; i < spokeCount; i++) {
        const sp = new THREE.CylinderGeometry(0.32, 0.32, R * 2, 6);
        sp.rotateZ((i / spokeCount) * Math.PI);
        spokeGeos.push(sp);
      }
      const mergedSpokes = mergeSimpleGeometries(spokeGeos);

      const coralNeon = new THREE.MeshBasicMaterial({ color: 0xff5a7a });
      const cyanNeon = new THREE.MeshBasicMaterial({ color: 0x38f2ff });
      const goldNeon = new THREE.MeshBasicMaterial({ color: 0xffe04d });
      const spokeMat = new THREE.MeshBasicMaterial({ color: 0xf4f8ff });

      rotor.add(
        new THREE.Mesh(outerRimGeo, coralNeon),
        new THREE.Mesh(innerRimGeo, cyanNeon),
        new THREE.Mesh(hubGeo, goldNeon),
        new THREE.Mesh(mergedSpokes, spokeMat),
      );

      // 16 colorful gondolas in 1 InstancedMesh!
      const gondolaGeo = new THREE.BoxGeometry(3.4, 3.2, 2.8);
      const gondolaMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const gondolaColors = [0xff6b8b, 0x45e8ff, 0xffe45e, 0x6dffb3];
      const gondolaCount = 16;
      const gonInst = new THREE.InstancedMesh(gondolaGeo, gondolaMat, gondolaCount);
      const gonCol = new THREE.Color();
      for (let i = 0; i < gondolaCount; i++) {
        const ang = (i / gondolaCount) * Math.PI * 2;
        this.dummy.position.set(Math.cos(ang) * R, Math.sin(ang) * R, 0);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        gonInst.setMatrixAt(i, this.dummy.matrix);
        gonCol.setHex(gondolaColors[i % gondolaColors.length]);
        gonInst.setColorAt(i, gonCol);
      }
      gonInst.instanceMatrix.needsUpdate = true;
      if (gonInst.instanceColor) gonInst.instanceColor.needsUpdate = true;
      rotor.add(gonInst);

      wheelGroup.add(rotor);
      this.group.add(wheelGroup);
      this.ferrisWheelRotor = rotor;
      this.instancedMeshes.push(gonInst);
      this.disposables.push(
        mergedLegs,
        pierGeo,
        outerRimGeo,
        innerRimGeo,
        hubGeo,
        mergedSpokes,
        gondolaGeo,
        baseMat,
        pierMat,
        coralNeon,
        cyanNeon,
        goldNeon,
        spokeMat,
        gondolaMat,
      );
      return;
    }

    if (order.district === 'kyoto') {
      // 1. Fushimi Inari Vermilion Senbon Torii Gate Tunnels arching right OVER the road!
      const toriiRedGeos: THREE.BufferGeometry[] = [];
      const toriiBlackGeos: THREE.BufferGeometry[] = [];
      const tunnelSpans: [number, number][] = [
        [0.05, 0.11],
        [0.34, 0.42],
        [0.72, 0.8],
      ];
      const gateHalfSpan = this.halfWidth + 1.05;

      for (const [f0, f1] of tunnelSpans) {
        const sStart = f0 * this.finishS;
        const sEnd = f1 * this.finishS;
        for (let s = sStart; s <= sEnd; s += 7.4) {
          const smp = this.sampleAtS(s);
          if (getZoneAt(order, smp.t) === 'bridge') continue;
          const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);

          for (const side of [-1, 1]) {
            const px = smp.pos.x + smp.right.x * side * gateHalfSpan;
            const pz = smp.pos.z + smp.right.z * side * gateHalfSpan;
            const pillar = new THREE.CylinderGeometry(0.32, 0.42, 7.6, 8);
            pillar.translate(px, 3.8, pz);
            toriiRedGeos.push(pillar);

            const pedestal = new THREE.CylinderGeometry(0.48, 0.54, 0.95, 8);
            pedestal.translate(px, 0.48, pz);
            toriiBlackGeos.push(pedestal);
          }

          // Lower horizontal nuki beam + upper vermilion lintel
          const nuki = new THREE.BoxGeometry(gateHalfSpan * 2 + 2.4, 0.48, 0.46);
          nuki.rotateY(yaw);
          nuki.translate(smp.pos.x, 6.45, smp.pos.z);
          toriiRedGeos.push(nuki);

          const kasagiUnder = new THREE.BoxGeometry(gateHalfSpan * 2 + 3.6, 0.56, 0.72);
          kasagiUnder.rotateY(yaw);
          kasagiUnder.translate(smp.pos.x, 7.65, smp.pos.z);
          toriiRedGeos.push(kasagiUnder);

          // Black lacquered kasagi top cap
          const kasagiCap = new THREE.BoxGeometry(gateHalfSpan * 2 + 4.2, 0.34, 0.92);
          kasagiCap.rotateY(yaw);
          kasagiCap.translate(smp.pos.x, 8.05, smp.pos.z);
          toriiBlackGeos.push(kasagiCap);
        }
      }

      const toriiMerged = mergeColoredGeometries([
        { geos: toriiRedGeos, hex: 0xe03224 },
        { geos: toriiBlackGeos, hex: 0x221d24 },
      ]);
      if (toriiMerged) {
        const m = makeToonMat({ color: 0xffffff, vertexColors: true });
        this.group.add(new THREE.Mesh(toriiMerged, m));
        this.disposables.push(toriiMerged, m);
      }

      // 2. Towering Instanced Emerald Bamboo Forest Groves lining both roadsides!
      const stalkData: { x: number; z: number; h: number; leanX: number; leanZ: number; scaleR: number }[] = [];
      const stepS = lowDetail ? 8.5 : 5.2;
      for (let s = 8; s < this.totalLength - 8; s += stepS) {
        const smp = this.sampleAtS(s);
        if (getZoneAt(order, smp.t) === 'bridge') continue;
        for (const side of [-1, 1]) {
          const clusterCount = lowDetail ? 2 : 3;
          for (let c = 0; c < clusterCount; c++) {
            const dist = this.halfWidth + 5.2 + rng() * 9.5;
            const bx = smp.pos.x + smp.right.x * side * dist + (rng() - 0.5) * 3.8;
            const bz = smp.pos.z + smp.right.z * side * dist + (rng() - 0.5) * 3.8;
            if (!isClearOfAllRoad(bx, bz, this.halfWidth + 3.6)) continue;
            stalkData.push({
              x: bx,
              z: bz,
              h: 11 + rng() * 9.5,
              leanX: (rng() - 0.5) * 0.14,
              leanZ: (rng() - 0.5) * 0.14,
              scaleR: 0.78 + rng() * 0.55,
            });
          }
        }
      }

      if (stalkData.length > 0) {
        const stalkGeo = new THREE.CylinderGeometry(0.14, 0.22, 1, 6);
        const stalkMat = makeToonMat({ color: 0x4ca654 });
        const leafGeo = new THREE.DodecahedronGeometry(1.5, 0);
        const leafMat = makeToonMat({ color: 0x2f7c3c });

        const stalks = new THREE.InstancedMesh(stalkGeo, stalkMat, stalkData.length);
        const leaves = new THREE.InstancedMesh(leafGeo, leafMat, stalkData.length);
        const dummy = new THREE.Object3D();

        stalkData.forEach((b, idx) => {
          dummy.position.set(b.x, b.h * 0.5, b.z);
          dummy.rotation.set(b.leanX, idx * 0.7, b.leanZ);
          dummy.scale.set(b.scaleR, b.h, b.scaleR);
          dummy.updateMatrix();
          stalks.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(b.x + b.leanZ * b.h * 0.3, b.h * 0.94, b.z + b.leanX * b.h * 0.3);
          dummy.rotation.set(0, idx * 1.3, 0);
          dummy.scale.set(1.5, 0.65, 1.5);
          dummy.updateMatrix();
          leaves.setMatrixAt(idx, dummy.matrix);
        });
        stalks.instanceMatrix.needsUpdate = true;
        leaves.instanceMatrix.needsUpdate = true;
        this.group.add(stalks, leaves);
        this.instancedMeshes.push(stalks, leaves);
        this.disposables.push(stalkGeo, stalkMat, leafGeo, leafMat);
      }
      return;
    }

    if (order.id === 2 || order.id === 5) {
      // Electric Vertical Street-Side Neon Columns + Overhead Neon District Arches!
      const cyanGeos: THREE.BufferGeometry[] = [];
      const magentaGeos: THREE.BufferGeometry[] = [];
      const goldGeos: THREE.BufferGeometry[] = [];
      const gantryFrameGeos: THREE.BufferGeometry[] = [];
      const isShibuya = order.id === 5;

      for (let s = 18; s < this.totalLength - 24; s += 26) {
        const smp = this.sampleAtS(s);
        if (getZoneAt(order, smp.t) === 'bridge') continue;
        const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);

        for (const side of [-1, 1]) {
          const nx = smp.pos.x + smp.right.x * side * (this.halfWidth + 4.8);
          const nz = smp.pos.z + smp.right.z * side * (this.halfWidth + 4.8);
          if (!isClearOfAllRoad(nx, nz, this.halfWidth + 3.2)) continue;

          const barH = 7.5 + rng() * 6.5;
          const bar = new THREE.BoxGeometry(0.42, barH, 0.42);
          bar.rotateY(yaw);
          bar.translate(nx, 2.2 + barH * 0.5, nz);
          const pick = Math.floor(rng() * 3);
          if (pick === 0) cyanGeos.push(bar);
          else if (pick === 1) magentaGeos.push(bar);
          else goldGeos.push(bar);
        }
      }

      // Dramatic Overhead Neon Gantry Arches spanning the avenue!
      const archStart = isShibuya ? 42 : 46;
      const archStep = isShibuya ? 125 : 135;
      const span = this.halfWidth + 2.2;
      for (let s = archStart; s < this.totalLength - 60; s += archStep) {
        const smp = this.sampleAtS(s);
        if (getZoneAt(order, smp.t) === 'bridge') continue;
        const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);

        for (const side of [-1, 1]) {
          const px = smp.pos.x + smp.right.x * side * span;
          const pz = smp.pos.z + smp.right.z * side * span;
          const post = new THREE.BoxGeometry(0.75, 9.8, 0.75);
          post.rotateY(yaw);
          post.translate(px, 4.9, pz);
          gantryFrameGeos.push(post);
        }

        const truss = new THREE.BoxGeometry(span * 2 + 1.2, 1.35, 0.9);
        truss.rotateY(yaw);
        truss.translate(smp.pos.x, 9.2, smp.pos.z);
        gantryFrameGeos.push(truss);

        // Glowing neon top & bottom LED strips across the gantry
        const topStrip = new THREE.BoxGeometry(span * 2 + 0.6, 0.28, 1.06);
        topStrip.rotateY(yaw);
        topStrip.translate(smp.pos.x, 9.95, smp.pos.z);
        (isShibuya ? cyanGeos : magentaGeos).push(topStrip);

        const botStrip = new THREE.BoxGeometry(span * 2 + 0.6, 0.28, 1.06);
        botStrip.rotateY(yaw);
        botStrip.translate(smp.pos.x, 8.45, smp.pos.z);
        (isShibuya ? magentaGeos : goldGeos).push(botStrip);
      }

      const addNeon = (geos: THREE.BufferGeometry[], hex: number, basic = true) => {
        if (geos.length === 0) return;
        const g = mergeSimpleGeometries(geos);
        const m = basic ? new THREE.MeshBasicMaterial({ color: hex }) : makeToonMat({ color: hex });
        this.group.add(new THREE.Mesh(g, m));
        this.disposables.push(g, m);
      };
      addNeon(gantryFrameGeos, 0x1e2138, false);
      addNeon(cyanGeos, 0x38f2ff, true);
      addNeon(magentaGeos, 0xff4ad8, true);
      addNeon(goldGeos, 0xffd24c, true);
    }
  }

  /** High-res animated Mario-Kart / F-Zero style chevron deck texture for Floor Boost Pads! */
  private createBoostPadTexture(): THREE.CanvasTexture {
    const W = 256;
    const H = 512;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d')!;

    // Deep dark-indigo metallic deck base
    const bg = ctx.createLinearGradient(0, 0, W, 0);
    bg.addColorStop(0, '#0c1328');
    bg.addColorStop(0.5, '#132142');
    bg.addColorStop(1, '#0c1328');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle high-tech horizontal scan/grid slats
    ctx.fillStyle = 'rgba(72, 235, 255, 0.08)';
    for (let y = 0; y < H; y += 16) {
      ctx.fillRect(14, y, W - 28, 3);
    }

    // Glowing electric cyan inner track rail strips
    const leftGlow = ctx.createLinearGradient(0, 0, 28, 0);
    leftGlow.addColorStop(0, '#44ffff');
    leftGlow.addColorStop(0.5, 'rgba(30, 220, 255, 0.55)');
    leftGlow.addColorStop(1, 'rgba(30, 220, 255, 0)');
    ctx.fillStyle = leftGlow;
    ctx.fillRect(0, 0, 28, H);

    const rightGlow = ctx.createLinearGradient(W, 0, W - 28, 0);
    rightGlow.addColorStop(0, '#44ffff');
    rightGlow.addColorStop(0.5, 'rgba(30, 220, 255, 0.55)');
    rightGlow.addColorStop(1, 'rgba(30, 220, 255, 0)');
    ctx.fillStyle = rightGlow;
    ctx.fillRect(W - 28, 0, 28, H);

    // Draw 3 bold layered chevrons pointing DOWN on canvas (= local +Z forward along the road!)
    const drawChevron = (cy: number) => {
      const topY = cy - 52;
      const tipY = cy + 36;
      const thick = 34;

      // Outer electric cyan glow pass
      ctx.save();
      ctx.shadowColor = '#00f2ff';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(26, topY);
      ctx.lineTo(W * 0.5, tipY);
      ctx.lineTo(W - 26, topY);
      ctx.lineTo(W - 26, topY + thick);
      ctx.lineTo(W * 0.5, tipY + thick);
      ctx.lineTo(26, topY + thick);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, topY, 0, tipY + thick);
      grad.addColorStop(0, '#00e5ff');
      grad.addColorStop(0.45, '#58ffea');
      grad.addColorStop(0.78, '#ffe756');
      grad.addColorStop(1, '#ff981a');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();

      // Inner bright hot-white speed core chevron
      ctx.beginPath();
      ctx.moveTo(48, topY + 8);
      ctx.lineTo(W * 0.5, tipY + 4);
      ctx.lineTo(W - 48, topY + 8);
      ctx.lineTo(W - 48, topY + 20);
      ctx.lineTo(W * 0.5, tipY + 18);
      ctx.lineTo(48, topY + 20);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    };

    const step = H / 3;
    for (let i = -1; i <= 3; i++) {
      drawChevron(i * step + step * 0.5);
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 1.35);
    tex.anisotropy = 4;
    return tex;
  }

  /** High-res anodized metallic cobalt-blue NOS racing bottle label texture! */
  private createNitroBottleTexture(): THREE.CanvasTexture {
    const W = 256;
    const H = 256;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d')!;

    // Anodized metallic blue-cyan cylindrical sheen
    const bodyGrad = ctx.createLinearGradient(0, 0, W, 0);
    bodyGrad.addColorStop(0.0, '#0049b8');
    bodyGrad.addColorStop(0.22, '#00a8ff');
    bodyGrad.addColorStop(0.32, '#9bf2ff'); // crisp specular streak
    bodyGrad.addColorStop(0.46, '#0088ee');
    bodyGrad.addColorStop(0.75, '#004ec4');
    bodyGrad.addColorStop(0.86, '#5be8ff');
    bodyGrad.addColorStop(1.0, '#0049b8');
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(0, 0, W, H);

    // Metallic dark-steel top collar & bottom base bands
    ctx.fillStyle = '#18243a';
    ctx.fillRect(0, 0, W, 38);
    ctx.fillRect(0, H - 30, W, 30);

    // Crisp white & gold racing trim stripes around tank
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 56, W, 10);
    ctx.fillRect(0, H - 56, W, 10);
    ctx.fillStyle = '#ffe14d';
    ctx.fillRect(0, 68, W, 5);
    ctx.fillRect(0, H - 63, W, 5);

    // Dark high-contrast emblem band across center
    ctx.fillStyle = 'rgba(11, 18, 38, 0.86)';
    ctx.fillRect(0, 82, W, 92);

    // Repeat glowing lightning bolt + bold NOS emblem twice around cylinder (front & back!)
    for (const cx of [64, 192]) {
      // Yellow-gold lightning bolt icon
      ctx.save();
      ctx.fillStyle = '#ffe84d';
      ctx.strokeStyle = '#ff6a00';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 26, 94);
      ctx.lineTo(cx - 10, 94);
      ctx.lineTo(cx - 18, 122);
      ctx.lineTo(cx - 5, 122);
      ctx.lineTo(cx - 28, 162);
      ctx.lineTo(cx - 21, 132);
      ctx.lineTo(cx - 33, 132);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bold crisp "NOS" lettering
      ctx.font = '900 32px Impact, Arial Black, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('NOS', cx - 2, 129);
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  private buildRampsAndBoosts(order: OrderDef): void {
    const rampMat = new THREE.MeshLambertMaterial({ color: 0xe89b48 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xffe14d });
    const rampGeos: THREE.BufferGeometry[] = [];
    const lipGeos: THREE.BufferGeometry[] = [];

    const jump = this.bridgeJump;
    if (jump) {
      const len = RAMP_LENGTH;
      const w = 2 * this.halfWidth;
      const h = RAMP_HEIGHT;
      const smp = this.sampleAtS(jump.lip - len / 2);
      const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);

      const shape = new THREE.Shape();
      shape.moveTo(-len * 0.5, 0);
      shape.lineTo(len * 0.5, 0);
      shape.lineTo(len * 0.5, h);
      shape.closePath();
      const wedgeGeo = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false });
      wedgeGeo.translate(0, 0, -w * 0.5);
      wedgeGeo.rotateY(-Math.PI / 2 + yaw);
      wedgeGeo.translate(smp.pos.x, smp.pos.y, smp.pos.z);
      rampGeos.push(wedgeGeo);

      const lipGeo = new THREE.BoxGeometry(w - 0.4, 0.14, 0.65);
      lipGeo.rotateX(-Math.atan2(h, len));
      lipGeo.translate(0, h - 0.15, len * 0.36);
      lipGeo.rotateY(yaw);
      lipGeo.translate(smp.pos.x, smp.pos.y, smp.pos.z);
      lipGeos.push(lipGeo);

      // Repeat the arrows across the pad so every lane reads as a launch lane.
      for (const column of [-1, 0, 1]) {
        for (const side of [-1, 1]) {
          for (const z of [-2.4, 0.3]) {
            const arrow = new THREE.BoxGeometry(0.44, 0.08, 2.25);
            arrow.rotateY(-side * 0.97);
            arrow.translate(column * w / 3 + side * 0.9, 0.07, 0);
            arrow.rotateX(-Math.atan2(h, len));
            arrow.translate(0, h * (0.5 + z / len), z);
            arrow.rotateY(yaw);
            arrow.translate(smp.pos.x, 0, smp.pos.z);
            lipGeos.push(arrow);
          }
        }
      }
      // Uneven snapped steel stringers protrude from both exposed deck faces.
      for (const dir of [-1, 1]) {
        const edge = this.sampleAtS(dir > 0 ? jump.lip : jump.gapEnd);
        for (let i = -7; i <= 7; i++) {
          const length = 1.1 + ((i + 7) * 7 % 5) * 0.34;
          const girder = new THREE.BoxGeometry(0.27, 0.35, length);
          girder.translate(0, 0, dir * length * 0.4);
          girder.rotateX(dir * (0.32 + Math.abs(i) * 0.12));
          girder.translate(i * w / 15, -0.5, 0);
          girder.rotateY(Math.atan2(edge.tangent.x, edge.tangent.z));
          girder.translate(edge.pos.x, 0, edge.pos.z);
          rampGeos.push(girder);
        }
      }
      for (const s of [jump.gapEnd + 0.4, jump.landing - 1, jump.landing]) {
        const mark = this.sampleAtS(s);
        const line = new THREE.BoxGeometry(w, 0.06, 0.38);
        line.rotateY(Math.atan2(mark.tangent.x, mark.tangent.z));
        line.translate(mark.pos.x, 0.04, mark.pos.z);
        lipGeos.push(line);
      }
    }

    if (rampGeos.length > 0) {
      const mRamp = mergeSimpleGeometries(rampGeos);
      const mesh = new THREE.Mesh(mRamp, rampMat);
      mesh.castShadow = true;
      this.group.add(mesh);
      this.disposables.push(mRamp, rampMat);
    } else {
      rampMat.dispose();
    }
    if (lipGeos.length > 0) {
      const mLip = mergeSimpleGeometries(lipGeos);
      this.group.add(new THREE.Mesh(mLip, stripeMat));
      this.disposables.push(mLip, stripeMat);
    } else {
      stripeMat.dispose();
    }

    // AAA Recessed Metallic Arcade Boost Pads — merged into 3 draw calls total!
    this.boostPadTex = this.createBoostPadTexture();
    const deckMat = new THREE.MeshBasicMaterial({ map: this.boostPadTex });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0x42f8ff });

    const deckGeos: THREE.BufferGeometry[] = [];
    const frameGeos: THREE.BufferGeometry[] = [];
    const ledGeos: THREE.BufferGeometry[] = [];
    const bumperGeos: THREE.BufferGeometry[] = [];
    const padLipGeos: THREE.BufferGeometry[] = [];

    for (const frac of order.boosts) {
      const s = frac * this.finishS;
      const smp = this.sampleAtS(s);
      const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);
      const px = smp.pos.x;
      const pz = smp.pos.z;

      const pushBox = (
        target: THREE.BufferGeometry[],
        bw: number, bh: number, bl: number,
        lx: number, ly: number, lz: number,
        rx = 0,
      ) => {
        const g = new THREE.BoxGeometry(bw, bh, bl);
        if (rx !== 0) g.rotateX(rx);
        g.translate(lx, ly, lz);
        g.rotateY(yaw);
        g.translate(px, 0.02, pz);
        target.push(g);
      };

      pushBox(frameGeos, 4.7, 0.08, 6.7, 0, 0.04, 0);
      const dGeo = new THREE.PlaneGeometry(4.0, 6.2);
      dGeo.rotateX(-Math.PI / 2);
      dGeo.translate(0, 0.095, 0);
      dGeo.rotateY(yaw);
      dGeo.translate(px, 0.02, pz);
      deckGeos.push(dGeo);

      for (const side of [-1, 1]) {
        pushBox(frameGeos, 0.32, 0.17, 6.7, side * 2.22, 0.095, 0);
        pushBox(ledGeos, 0.11, 0.19, 6.3, side * 2.02, 0.105, 0);
        for (const end of [-1, 1]) {
          pushBox(bumperGeos, 0.42, 0.21, 0.52, side * 2.24, 0.115, end * 3.16);
        }
      }
      for (const end of [-1, 1]) {
        pushBox(padLipGeos, 4.4, 0.07, 0.36, 0, 0.055, end * 3.44, end * 0.22);
      }

      this.boostPads.push({ s, lateralOffset: 0, halfWidth: 2.55, length: 6.8, cooldown: 0 });
    }

    this.disposables.push(this.boostPadTex);
    const padMetalMerged = mergeColoredGeometries([
      { geos: frameGeos, hex: 0x242a3b },
      { geos: bumperGeos, hex: 0xffc824 },
      { geos: padLipGeos, hex: 0x414c66 },
    ]);
    if (padMetalMerged) {
      const m = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
      this.group.add(new THREE.Mesh(padMetalMerged, m));
      this.disposables.push(padMetalMerged, m);
    }
    if (deckGeos.length > 0) {
      const m = mergeSimpleGeometries(deckGeos);
      this.group.add(new THREE.Mesh(m, deckMat));
      this.disposables.push(m, deckMat);
    } else {
      deckMat.dispose();
    }
    if (ledGeos.length > 0) {
      const m = mergeSimpleGeometries(ledGeos);
      this.group.add(new THREE.Mesh(m, ledMat));
      this.disposables.push(m, ledMat);
    } else {
      ledMat.dispose();
    }
  }

  private buildPropsCoinsAndNitro(order: OrderDef, textures: DistrictTextures, rng: () => number): void {
    const boxGeo = new THREE.BoxGeometry(1.18, 1.08, 1.18);
    const boxMat = makeToonMat({ map: textures.crate });
    const coneGeo = new THREE.ConeGeometry(0.42, 1.12, 10);
    const coneBaseGeo = new THREE.BoxGeometry(0.92, 0.12, 0.92);
    const coneTex = makeTrafficConeTexture();
    const coneMat = makeToonMat({ map: coneTex });
    const coneBaseMat = makeToonMat({ color: 0x261d2e });
    const fruitGeo = new THREE.BoxGeometry(1.2, 0.85, 1.2);
    const fruitMat = makeToonMat({ map: textures.crate, color: 0xe6c89c });
    const orangeGeo = new THREE.SphereGeometry(0.24, 8, 8);
    const orangeMat = makeToonMat({ color: 0xff8c1a });

    const coinGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.16, 12);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshLambertMaterial({ color: 0xffd23f, emissive: 0x5a3600 });

    // AAA Sculpted 3D Pressurized NOS Racing Bottle Pickup — Instanced across all canisters (= 6 draw calls total!)
    const nitroTex = this.createNitroBottleTexture();
    const lathePts = [
      new THREE.Vector2(0.0, -0.72),
      new THREE.Vector2(0.28, -0.7),
      new THREE.Vector2(0.44, -0.6),
      new THREE.Vector2(0.48, -0.45),
      new THREE.Vector2(0.48, 0.3),
      new THREE.Vector2(0.45, 0.46),
      new THREE.Vector2(0.32, 0.62),
      new THREE.Vector2(0.18, 0.72),
      new THREE.Vector2(0.13, 0.76),
      new THREE.Vector2(0.13, 0.92),
      new THREE.Vector2(0.0, 0.92),
    ];
    const bottleGeo = new THREE.LatheGeometry(lathePts, 16);
    bottleGeo.rotateZ(-0.36);
    const bottleMat = new THREE.MeshPhongMaterial({
      map: nitroTex,
      specular: 0x99f6ff,
      shininess: 90,
      emissive: 0x063566,
    });

    const collarRaw = new THREE.CylinderGeometry(0.19, 0.21, 0.14, 10);
    collarRaw.translate(0, 0.8, 0);
    const strap1Raw = new THREE.TorusGeometry(0.485, 0.036, 6, 16);
    strap1Raw.rotateX(Math.PI / 2);
    strap1Raw.translate(0, 0.28, 0);
    const strap2Raw = new THREE.TorusGeometry(0.485, 0.036, 6, 16);
    strap2Raw.rotateX(Math.PI / 2);
    strap2Raw.translate(0, -0.38, 0);
    const chromeGeo = mergeSimpleGeometries([collarRaw, strap1Raw, strap2Raw]);
    chromeGeo.rotateZ(-0.36);
    const chromeMat = new THREE.MeshPhongMaterial({ color: 0xe6f2ff, specular: 0xffffff, shininess: 110 });

    const wheelRaw = new THREE.TorusGeometry(0.21, 0.048, 6, 12);
    wheelRaw.rotateX(Math.PI / 2);
    wheelRaw.translate(0, 0.99, 0);
    const sp1Raw = new THREE.BoxGeometry(0.38, 0.05, 0.055);
    sp1Raw.translate(0, 0.99, 0);
    const sp2Raw = new THREE.BoxGeometry(0.055, 0.05, 0.38);
    sp2Raw.translate(0, 0.99, 0);
    const valveGeo = mergeSimpleGeometries([wheelRaw, sp1Raw, sp2Raw]);
    valveGeo.rotateZ(-0.36);
    const valveRedMat = new THREE.MeshLambertMaterial({ color: 0xff2b45, emissive: 0x550814 });

    const orbitRingAGeo = new THREE.TorusGeometry(0.88, 0.042, 6, 20);
    const orbitRingBGeo = new THREE.TorusGeometry(0.76, 0.032, 6, 18);
    const orbitCyanMat = new THREE.MeshBasicMaterial({ color: 0x3ef8ff });
    const orbitGoldMat = new THREE.MeshBasicMaterial({ color: 0xffe45c });

    const groundHaloGeo = new THREE.RingGeometry(0.72, 1.15, 20);
    groundHaloGeo.rotateX(-Math.PI / 2);
    const groundHaloMat = new THREE.MeshBasicMaterial({
      color: 0x36f0ff,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    this.disposables.push(
      boxGeo, boxMat, coneGeo, coneMat, coneTex, coneBaseGeo, coneBaseMat,
      fruitGeo, fruitMat, orangeGeo, orangeMat, coinGeo, coinMat,
      nitroTex, bottleGeo, bottleMat, chromeGeo, chromeMat, valveGeo, valveRedMat,
      orbitRingAGeo, orbitRingBGeo, orbitCyanMat, orbitGoldMat, groundHaloGeo, groundHaloMat,
    );

    // 1. Collectible NOS Nitro Canisters (Instanced!)
    let nitroId = 0;
    for (const frac of order.nitroPickups) {
      const s = frac * this.finishS;
      const smp = this.sampleAtS(s);
      const lat = (Math.abs(smp.curvature) > 0.006 ? Math.sign(smp.curvature) * 0.42 : (rng() - 0.5) * 0.65) * (this.halfWidth - 2.4);
      const nx = smp.pos.x + smp.right.x * lat;
      const nz = smp.pos.z + smp.right.z * lat;
      this.nitroPickups.push({
        id: nitroId,
        x: nx,
        y: 1.48,
        z: nz,
        s,
        alive: true,
        respawnTimer: 0,
        instIdx: nitroId,
      });
      nitroId++;
    }
    if (this.nitroPickups.length > 0) {
      const cnt = this.nitroPickups.length;
      this.nitroBottleInst = new THREE.InstancedMesh(bottleGeo, bottleMat, cnt);
      this.nitroChromeInst = new THREE.InstancedMesh(chromeGeo, chromeMat, cnt);
      this.nitroValveInst = new THREE.InstancedMesh(valveGeo, valveRedMat, cnt);
      this.nitroRingAInst = new THREE.InstancedMesh(orbitRingAGeo, orbitCyanMat, cnt);
      this.nitroRingBInst = new THREE.InstancedMesh(orbitRingBGeo, orbitGoldMat, cnt);
      this.nitroHaloInst = new THREE.InstancedMesh(groundHaloGeo, groundHaloMat, cnt);
      for (const inst of [
        this.nitroBottleInst, this.nitroChromeInst, this.nitroValveInst,
        this.nitroRingAInst, this.nitroRingBInst, this.nitroHaloInst,
      ]) {
        inst.frustumCulled = false;
        this.group.add(inst);
        this.instancedMeshes.push(inst);
      }
    }

    // 2. Shaded 3D Gold Coin Arcs (1 SINGLE InstancedMesh!)
    let coinId = 0;
    const jump = this.bridgeJump;
    if (jump) {
      for (let cs = jump.lip - 20; cs <= jump.landing; cs += 4) {
        const { x, z } = this.sampleAtS(cs).pos;
        const y = 1.05 + jumpHeight(cs - jump.lip);
        this.coins.push({ id: coinId, x, y, z, s: cs, alive: true, instIdx: coinId++ });
      }
    }
    for (let s = 38; s < this.finishS - 28; s += 48) {
      const smp = this.sampleAtS(s);
      const apexSide = Math.abs(smp.curvature) > 0.006 ? Math.sign(smp.curvature) * 0.46 : (rng() - 0.5) * 0.7;
      for (let k = 0; k < 5; k++) {
        const cs = s + k * 4.5;
        if (cs >= this.finishS - 18) break;
        if (jump && cs >= jump.lip - 25 && cs <= jump.landing + 3) continue;
        const csmp = this.sampleAtS(cs);
        const lat = apexSide * (this.halfWidth - 2.2);
        const cx = csmp.pos.x + csmp.right.x * lat;
        const cz = csmp.pos.z + csmp.right.z * lat;
        this.coins.push({ id: coinId, x: cx, y: 1.05, z: cz, s: cs, alive: true, instIdx: coinId });
        coinId++;
      }
    }
    if (this.coins.length > 0) {
      this.coinInst = new THREE.InstancedMesh(coinGeo, coinMat, this.coins.length);
      this.coinInst.frustumCulled = false;
      for (let i = 0; i < this.coins.length; i++) {
        const c = this.coins[i];
        this.dummy.position.set(c.x, c.y, c.z);
        this.dummy.rotation.set(0, i * 0.35, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        this.coinInst.setMatrixAt(i, this.dummy.matrix);
      }
      this.coinInst.instanceMatrix.needsUpdate = true;
      this.group.add(this.coinInst);
      this.instancedMeshes.push(this.coinInst);
    }

    // 3. Destructible crates, fruit stalls & traffic cones (6 InstancedMeshes total!)
    const spacing = Math.max(18, 32 / order.smashDensity);
    const boxes: SmashProp[] = [];
    const cones: SmashProp[] = [];
    const fruits: SmashProp[] = [];
    let propId = 0;

    for (let s = 42; s < this.finishS - 24; s += spacing) {
      const smp = this.sampleAtS(s);
      if (jump && s > jump.lip - 22 && s < jump.landing + 20) continue;
      const count = order.isSmashRush ? 3 : rng() < 0.5 ? 2 : 1;
      for (let c = 0; c < count; c++) {
        const side = rng() < 0.5 ? -1 : 1;
        const latFactor = order.isSmashRush ? (rng() - 0.5) * 1.45 : side * (0.5 + rng() * 0.32);
        const lat = latFactor * (this.halfWidth - 1.5);
        const px = smp.pos.x + smp.right.x * lat + (rng() - 0.5) * 1.6;
        const pz = smp.pos.z + smp.right.z * lat + (rng() - 0.5) * 1.6;
        const r = rng();
        const kind: SmashProp['kind'] = r < 0.38 ? 'box' : r < 0.7 ? 'cone' : 'fruit';
        const rotY = rng() * Math.PI;
        const prop: SmashProp = { id: propId++, kind, x: px, z: pz, s, radius: 1.45, alive: true, instIdx: 0, rotY };
        if (kind === 'box') {
          prop.instIdx = boxes.length;
          boxes.push(prop);
        } else if (kind === 'cone') {
          prop.instIdx = cones.length;
          cones.push(prop);
        } else {
          prop.instIdx = fruits.length;
          fruits.push(prop);
        }
        this.smashes.push(prop);
      }
    }

    if (boxes.length > 0) {
      this.boxInst = new THREE.InstancedMesh(boxGeo, boxMat, boxes.length * 2);
      this.boxInst.castShadow = true;
      this.boxInst.frustumCulled = false;
      this.group.add(this.boxInst);
      this.instancedMeshes.push(this.boxInst);
    }
    if (cones.length > 0) {
      this.coneBaseInst = new THREE.InstancedMesh(coneBaseGeo, coneBaseMat, cones.length);
      this.coneBodyInst = new THREE.InstancedMesh(coneGeo, coneMat, cones.length);
      this.coneBodyInst.castShadow = true;
      this.coneBaseInst.frustumCulled = false;
      this.coneBodyInst.frustumCulled = false;
      this.group.add(this.coneBaseInst, this.coneBodyInst);
      this.instancedMeshes.push(this.coneBaseInst, this.coneBodyInst);
    }
    if (fruits.length > 0) {
      this.fruitCrateInst = new THREE.InstancedMesh(fruitGeo, fruitMat, fruits.length);
      this.fruitOrangeInst = new THREE.InstancedMesh(orangeGeo, orangeMat, fruits.length * 3);
      this.fruitCrateInst.castShadow = true;
      this.fruitCrateInst.frustumCulled = false;
      this.fruitOrangeInst.frustumCulled = false;
      this.group.add(this.fruitCrateInst, this.fruitOrangeInst);
      this.instancedMeshes.push(this.fruitCrateInst, this.fruitOrangeInst);
    }

    this.syncAllSmashInstances();
  }

  private setSmashInstance(p: SmashProp, visible: boolean): void {
    const idx = p.instIdx;
    if (!visible) {
      this.dummy.position.set(0, -999, 0);
      this.dummy.scale.set(0, 0, 0);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.updateMatrix();
      if (p.kind === 'box') {
        this.boxInst?.setMatrixAt(idx * 2, this.dummy.matrix);
        this.boxInst?.setMatrixAt(idx * 2 + 1, this.dummy.matrix);
      } else if (p.kind === 'cone') {
        this.coneBaseInst?.setMatrixAt(idx, this.dummy.matrix);
        this.coneBodyInst?.setMatrixAt(idx, this.dummy.matrix);
      } else {
        this.fruitCrateInst?.setMatrixAt(idx, this.dummy.matrix);
        for (let f = 0; f < 3; f++) this.fruitOrangeInst?.setMatrixAt(idx * 3 + f, this.dummy.matrix);
      }
      return;
    }

    if (p.kind === 'box') {
      this.dummy.position.set(p.x, 0.54, p.z);
      this.dummy.rotation.set(0, p.rotY, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.boxInst?.setMatrixAt(idx * 2, this.dummy.matrix);

      this.dummy.position.set(p.x + 0.06, 1.48, p.z - 0.04);
      this.dummy.rotation.set(0, p.rotY + 0.28, 0);
      this.dummy.scale.setScalar(0.82);
      this.dummy.updateMatrix();
      this.boxInst?.setMatrixAt(idx * 2 + 1, this.dummy.matrix);
    } else if (p.kind === 'cone') {
      this.dummy.position.set(p.x, 0.06, p.z);
      this.dummy.rotation.set(0, p.rotY, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.coneBaseInst?.setMatrixAt(idx, this.dummy.matrix);

      this.dummy.position.set(p.x, 0.62, p.z);
      this.dummy.updateMatrix();
      this.coneBodyInst?.setMatrixAt(idx, this.dummy.matrix);
    } else {
      this.dummy.position.set(p.x, 0.44, p.z);
      this.dummy.rotation.set(0, p.rotY, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.fruitCrateInst?.setMatrixAt(idx, this.dummy.matrix);

      const cy = Math.cos(p.rotY);
      const sy = Math.sin(p.rotY);
      for (let f = 0; f < 3; f++) {
        const lx = (f - 1) * 0.3;
        const lz = ((f % 2) - 0.5) * 0.25;
        this.dummy.position.set(p.x + lx * cy + lz * sy, 0.96, p.z - lx * sy + lz * cy);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        this.fruitOrangeInst?.setMatrixAt(idx * 3 + f, this.dummy.matrix);
      }
    }
  }

  private syncAllSmashInstances(): void {
    for (const p of this.smashes) this.setSmashInstance(p, p.alive);
    if (this.boxInst) this.boxInst.instanceMatrix.needsUpdate = true;
    if (this.coneBaseInst) this.coneBaseInst.instanceMatrix.needsUpdate = true;
    if (this.coneBodyInst) this.coneBodyInst.instanceMatrix.needsUpdate = true;
    if (this.fruitCrateInst) this.fruitCrateInst.instanceMatrix.needsUpdate = true;
    if (this.fruitOrangeInst) this.fruitOrangeInst.instanceMatrix.needsUpdate = true;
  }

  public collectCoin(c: TrackCoin): void {
    c.alive = false;
    if (!this.coinInst) return;
    this.dummy.position.set(0, -999, 0);
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    this.coinInst.setMatrixAt(c.instIdx, this.dummy.matrix);
    this.coinInst.instanceMatrix.needsUpdate = true;
  }

  public smashProp(p: SmashProp): void {
    p.alive = false;
    this.setSmashInstance(p, false);
    if (p.kind === 'box') {
      if (this.boxInst) this.boxInst.instanceMatrix.needsUpdate = true;
    } else if (p.kind === 'cone') {
      if (this.coneBaseInst) this.coneBaseInst.instanceMatrix.needsUpdate = true;
      if (this.coneBodyInst) this.coneBodyInst.instanceMatrix.needsUpdate = true;
    } else {
      if (this.fruitCrateInst) this.fruitCrateInst.instanceMatrix.needsUpdate = true;
      if (this.fruitOrangeInst) this.fruitOrangeInst.instanceMatrix.needsUpdate = true;
    }
  }

  public collectNitro(np: NitroPickup): void {
    np.alive = false;
    np.respawnTimer = 14;
    this.dummy.position.set(0, -999, 0);
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    for (const inst of [
      this.nitroBottleInst, this.nitroChromeInst, this.nitroValveInst,
      this.nitroRingAInst, this.nitroRingBInst, this.nitroHaloInst,
    ]) {
      if (inst) {
        inst.setMatrixAt(np.instIdx, this.dummy.matrix);
        inst.instanceMatrix.needsUpdate = true;
      }
    }
  }

  private buildFinishZone(): void {
    // On closed-loop circuits, place the Start/Finish Gantry + Checkered Line right at s = 0!
    const gantryS = this.closedLoop ? 0 : this.finishS;
    const smp = this.sampleAtS(gantryS);
    const yaw = Math.atan2(smp.tangent.x, smp.tangent.z);

    const holder = new THREE.Group();
    holder.position.copy(smp.pos);
    holder.rotation.y = yaw;

    // Checkered Start/Finish Asphalt Strip (1 draw call!)
    const checkerCv = document.createElement('canvas');
    checkerCv.width = 256;
    checkerCv.height = 64;
    const cctx = checkerCv.getContext('2d')!;
    const sq = 32;
    for (let y = 0; y < 64; y += sq) {
      for (let x = 0; x < 256; x += sq) {
        cctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#ffffff' : '#141226';
        cctx.fillRect(x, y, sq, sq);
      }
    }
    const checkerTex = new THREE.CanvasTexture(checkerCv);
    checkerTex.colorSpace = THREE.SRGBColorSpace;
    const lineGeo = new THREE.PlaneGeometry(this.halfWidth * 1.92, 3.6);
    lineGeo.rotateX(-Math.PI / 2);
    const lineMat = new THREE.MeshBasicMaterial({ map: checkerTex });
    const lineMesh = new THREE.Mesh(lineGeo, lineMat);
    lineMesh.position.y = 0.06;
    holder.add(lineMesh);

    const padGeo = new THREE.RingGeometry(1.8, 5.4, 24);
    padGeo.rotateX(-Math.PI / 2);
    const padMat = new THREE.MeshBasicMaterial({ color: 0xffe45c, side: THREE.DoubleSide });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.y = 0.085;
    holder.add(pad);
    this.finishRings.push(pad);

    const beaconGeo = new THREE.CylinderGeometry(4.0, 4.8, 26, 16, 1, true);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0xffdc5e,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.y = 13;
    holder.add(beacon);
    this.finishRings.push(beacon);

    // Grand Red-and-Gold Torii Start/Finish Arch (merged into 2 draw calls!)
    const archMat = new THREE.MeshLambertMaterial({ color: 0xf45642 });
    const goldMat = new THREE.MeshBasicMaterial({ color: 0xffe047 });
    const span = this.halfWidth + 0.6;
    const redParts: THREE.BufferGeometry[] = [];
    for (const side of [-1, 1]) {
      const p = new THREE.CylinderGeometry(0.5, 0.62, 9.2, 10);
      p.translate(side * span, 4.6, 0);
      redParts.push(p);
    }
    const beam = new THREE.BoxGeometry(span * 2 + 3.6, 1.0, 1.0);
    beam.translate(0, 8.6, 0);
    redParts.push(beam);
    const archGeo = mergeSimpleGeometries(redParts);
    holder.add(new THREE.Mesh(archGeo, archMat));

    const trimGeo = new THREE.BoxGeometry(span * 2 + 2.0, 0.38, 1.15);
    trimGeo.translate(0, 7.3, 0);
    holder.add(new THREE.Mesh(trimGeo, goldMat));

    this.group.add(holder);
    this.disposables.push(
      checkerTex, lineGeo, lineMat, padGeo, padMat, beaconGeo, beaconMat,
      archGeo, archMat, trimGeo, goldMat,
    );
  }

  public sampleAtS(s: number): TrackSample {
    let clamped = s;
    if (this.closedLoop) {
      clamped = ((s % this.totalLength) + this.totalLength) % this.totalLength;
    } else {
      clamped = THREE.MathUtils.clamp(s, 0, this.totalLength);
    }
    const maxIdx = this.samples.length - 1;
    const fIdx = (clamped / this.totalLength) * maxIdx;
    const i0 = Math.floor(fIdx);
    const i1 = Math.min(maxIdx, i0 + 1);
    const a = fIdx - i0;
    const s0 = this.samples[i0];
    const s1 = this.samples[i1];
    return {
      s: clamped,
      t: clamped / this.totalLength,
      pos: s0.pos.clone().lerp(s1.pos, a),
      tangent: s0.tangent.clone().lerp(s1.tangent, a).normalize(),
      right: s0.right.clone().lerp(s1.right, a).normalize(),
      curvature: THREE.MathUtils.lerp(s0.curvature, s1.curvature, a),
    };
  }

  /** Exact monotonic segment projection (handles closed loops cleanly!). */
  public project(x: number, z: number, hintS: number): { sample: TrackSample; lateral: number; distSq: number } {
    const maxIdx = this.samples.length - 1;
    const normHint = this.closedLoop
      ? (((hintS % this.totalLength) + this.totalLength) % this.totalLength) / this.totalLength
      : THREE.MathUtils.clamp(hintS / this.totalLength, 0, 1);
    const centerIdx = Math.round(normHint * maxIdx);

    let bestS = hintS;
    let bestD2 = Infinity;

    for (let offset = -8; offset <= 14; offset++) {
      let i = centerIdx + offset;
      if (this.closedLoop) {
        i = ((i % maxIdx) + maxIdx) % maxIdx;
      } else if (i < 0 || i >= maxIdx) {
        continue;
      }
      const a = this.samples[i].pos;
      const b = this.samples[i + 1].pos;
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const lenSq = abx * abx + abz * abz;
      const u = lenSq > 1e-6 ? THREE.MathUtils.clamp(((x - a.x) * abx + (z - a.z) * abz) / lenSq, 0, 1) : 0;
      const px = a.x + abx * u;
      const pz = a.z + abz * u;
      const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
      if (d2 < bestD2) {
        bestD2 = d2;
        bestS = THREE.MathUtils.lerp(this.samples[i].s, this.samples[i + 1].s, u);
      }
    }

    const smp = this.sampleAtS(bestS);
    const rdx = x - smp.pos.x;
    const rdz = z - smp.pos.z;
    const lateral = rdx * smp.right.x + rdz * smp.right.z;
    return { sample: smp, lateral, distSq: rdx * rdx + rdz * rdz };
  }

  public update(dt: number, elapsed: number, camX: number, camZ: number): void {
    this.scenery.update(elapsed);
    this.skyCylinder.position.x = camX;
    this.skyCylinder.position.z = camZ;

    // Gentle bay water shimmer scroll & Odaiba Giant Ferris Wheel rotation!
    this.waterTex.offset.x = (elapsed * 0.012) % 1;
    this.waterTex.offset.y = (elapsed * 0.008) % 1;
    if (this.ferrisWheelRotor) {
      this.ferrisWheelRotor.rotation.z += dt * 0.16;
    }

    // Live forward-scrolling neon chevrons on every Floor Boost Pad!
    if (this.boostPadTex) {
      this.boostPadTex.offset.y = (this.boostPadTex.offset.y + dt * 2.15) % 1;
    }

    if (this.chevronInst) {
      for (let i = 0; i < this.chevronData.length; i++) {
        const d = this.chevronData[i];
        const pulse = 0.85 + 0.22 * Math.sin(elapsed * 8 - i * 0.9);
        this.dummy.position.set(d.x, d.y, d.z);
        this.dummy.rotation.set(0, d.rotY, d.rotZ);
        this.dummy.scale.setScalar(pulse);
        this.dummy.updateMatrix();
        this.chevronInst.setMatrixAt(i, this.dummy.matrix);
      }
      this.chevronInst.instanceMatrix.needsUpdate = true;
    }

    if (this.coinInst) {
      let anyCoin = false;
      for (let i = 0; i < this.coins.length; i++) {
        const c = this.coins[i];
        if (!c.alive) continue;
        anyCoin = true;
        this.dummy.position.set(c.x, c.y + Math.sin(elapsed * 4 + c.id) * 0.16, c.z);
        this.dummy.rotation.set(0, elapsed * 3.4 + c.id * 0.35, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        this.coinInst.setMatrixAt(i, this.dummy.matrix);
      }
      if (anyCoin) this.coinInst.instanceMatrix.needsUpdate = true;
    }

    if (this.nitroBottleInst) {
      for (let i = 0; i < this.nitroPickups.length; i++) {
        const np = this.nitroPickups[i];
        if (!np.alive) {
          if (this.closedLoop) {
            np.respawnTimer -= dt;
            if (np.respawnTimer <= 0) {
              np.alive = true;
            }
          }
          continue;
        }
        const bobY = np.y + Math.sin(elapsed * 4.5 + np.id) * 0.22;
        const spinY = elapsed * 2.6 + np.id;
        this.dummy.position.set(np.x, bobY, np.z);
        this.dummy.rotation.set(0, spinY, 0);
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        this.nitroBottleInst.setMatrixAt(i, this.dummy.matrix);
        this.nitroChromeInst?.setMatrixAt(i, this.dummy.matrix);
        this.nitroValveInst?.setMatrixAt(i, this.dummy.matrix);

        this.dummy.rotation.set(Math.PI * 0.38, spinY + 0.2, elapsed * 3.2);
        this.dummy.updateMatrix();
        this.nitroRingAInst?.setMatrixAt(i, this.dummy.matrix);

        this.dummy.rotation.set(-Math.PI * 0.34, spinY + 0.6, -elapsed * 2.7);
        this.dummy.updateMatrix();
        this.nitroRingBInst?.setMatrixAt(i, this.dummy.matrix);

        const haloScale = 0.92 + 0.16 * Math.sin(elapsed * 5.2 + np.id);
        this.dummy.position.set(np.x, 0.11, np.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(haloScale, 1, haloScale);
        this.dummy.updateMatrix();
        this.nitroHaloInst?.setMatrixAt(i, this.dummy.matrix);
      }
      this.nitroBottleInst.instanceMatrix.needsUpdate = true;
      if (this.nitroChromeInst) this.nitroChromeInst.instanceMatrix.needsUpdate = true;
      if (this.nitroValveInst) this.nitroValveInst.instanceMatrix.needsUpdate = true;
      if (this.nitroRingAInst) this.nitroRingAInst.instanceMatrix.needsUpdate = true;
      if (this.nitroRingBInst) this.nitroRingBInst.instanceMatrix.needsUpdate = true;
      if (this.nitroHaloInst) this.nitroHaloInst.instanceMatrix.needsUpdate = true;
    }

    if (this.finishRings.length >= 2) {
      const s = 1 + 0.08 * Math.sin(elapsed * 5);
      this.finishRings[0].scale.set(s, s, 1);
      this.finishRings[1].rotation.y += dt * 0.8;
    }

    for (const bp of this.boostPads) {
      if (bp.cooldown > 0) bp.cooldown = Math.max(0, bp.cooldown - dt);
    }
  }

  public resetCollectibles(): void {
    for (const p of this.smashes) p.alive = true;
    this.syncAllSmashInstances();
    for (const c of this.coins) c.alive = true;
    for (const np of this.nitroPickups) {
      np.alive = true;
      np.respawnTimer = 0;
    }
    for (const bp of this.boostPads) bp.cooldown = 0;
  }

  public dispose(): void {
    for (const inst of this.instancedMeshes) inst.dispose();
    this.instancedMeshes.length = 0;
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
    this.group.clear();
  }
}
