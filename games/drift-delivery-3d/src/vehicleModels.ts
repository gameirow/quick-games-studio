/**
 * Cached GLB Vehicle Loader + Anime Cel-Shader & Livery Stylizer!
 * - Loads normalized GLB vehicles from `./models/*.glb` once and clones cleanly.
 * - Converts all PBR materials to crisp 4-band anime MeshToonMaterial (zero EffectComposer, 60 FPS!).
 * - Enhances flat untextured body panels with subtle anime ink-sheen detail so no vehicle looks flat.
 * - Supports live custom Paint Livery tinting on Hero Kei-Truck & all Garage JDM vehicles.
 * - Automatically detects wheel nodes for spinning & front-wheel drift steering!
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { getToonGradient } from './toon';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./draco/');
dracoLoader.setDecoderConfig({ type: 'wasm' });

const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);
const templateCache = new Map<string, Promise<THREE.Group>>();
const recoloredTexCache = new Map<string, THREE.CanvasTexture>();

/**
 * Cleanly repaints ONLY the body-paint & stripe pixels of textured JDM GLB atlases
 * (e.g. Tokyo Sushi Truck orange/green atlas or AE86 white panda atlas) while keeping
 * signage, black bumpers, windows, tires, and taillights 100% crisp and untouched!
 */
function getRecoloredTexture(
  srcTex: THREE.Texture,
  matName: string,
  bodyHex: number,
  accentHex: number,
): THREE.Texture {
  const img = srcTex.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap | undefined;
  if (!img || !('width' in img) || !img.width || !img.height) return srcTex;

  const key = `${srcTex.uuid}:${matName}:${bodyHex.toString(16)}:${accentHex.toString(16)}`;
  const cached = recoloredTexCache.get(key);
  if (cached) return cached;

  const w = img.width;
  const h = img.height;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  if (!ctx) return srcTex;

  ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;

  const bc = new THREE.Color(bodyHex);
  const ac = new THREE.Color(accentHex);
  const bR = Math.round(bc.r * 255);
  const bG = Math.round(bc.g * 255);
  const bB = Math.round(bc.b * 255);
  const aR = Math.round(ac.r * 255);
  const aG = Math.round(ac.g * 255);
  const aB = Math.round(ac.b * 255);

  const isSushiAtlas = matName.toLowerCase() === 'atlas';
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i];
    const g = px[i + 1];
    const b = px[i + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

    if (isSushiAtlas) {
      // Sushi Truck orange body paint (high R, medium G, low B) -> repaint cleanly to bodyColor!
      if (r > 135 && r > g * 1.32 && b < 105 && sat > 0.35) {
        const shade = Math.min(1.15, (r * 0.55 + g * 0.45) / 185);
        px[i] = Math.min(255, Math.round(bR * shade));
        px[i + 1] = Math.min(255, Math.round(bG * shade));
        px[i + 2] = Math.min(255, Math.round(bB * shade));
      } else if (g > 115 && g > r * 1.15 && b < 115 && sat > 0.3) {
        // Green lower skirt & side chevron stripe -> repaint cleanly to accentColor!
        const shade = Math.min(1.15, g / 180);
        px[i] = Math.min(255, Math.round(aR * shade));
        px[i + 1] = Math.min(255, Math.round(aG * shade));
        px[i + 2] = Math.min(255, Math.round(aB * shade));
      }
    } else {
      // AE86 / Panda white painted body panels (bright low-saturation white/silver, preserving black trim, glass & lights!)
      if (minC > 155 && sat < 0.22) {
        const shade = (r + g + b) / (3 * 228);
        px[i] = Math.min(255, Math.round(bR * shade));
        px[i + 1] = Math.min(255, Math.round(bG * shade));
        px[i + 2] = Math.min(255, Math.round(bB * shade));
      }
    }
  }

  ctx.putImageData(data, 0, 0);
  const out = new THREE.CanvasTexture(cv);
  out.colorSpace = THREE.SRGBColorSpace;
  out.flipY = srcTex.flipY;
  out.wrapS = srcTex.wrapS;
  out.wrapT = srcTex.wrapT;
  out.needsUpdate = true;
  recoloredTexCache.set(key, out);
  return out;
}

export function loadVehicleTemplate(url: string): Promise<THREE.Group> {
  let promise = templateCache.get(url);
  if (!promise) {
    promise = new Promise<THREE.Group>((resolve, reject) => {
      loader.load(
        url,
        (gltf) => {
          resolve(gltf.scene);
        },
        undefined,
        (err) => {
          templateCache.delete(url);
          reject(err);
        },
      );
    });
    templateCache.set(url, promise);
  }
  return promise;
}

export interface StylizedVehicleResult {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  tailLights: THREE.MeshBasicMaterial[];
  outlines: THREE.Mesh[];
  disposables: { dispose: () => void }[];
}

function isProtectedMaterialName(name: string): boolean {
  const n = name.toLowerCase();
  return (
    n.includes('glass') ||
    n.includes('window') ||
    n.includes('windshield') ||
    n.includes('tire') ||
    n.includes('tyre') ||
    n.includes('rubber') ||
    n.includes('wheel') ||
    n.includes('rim') ||
    n.includes('spoke') ||
    n.includes('chrome') ||
    n.includes('metal') ||
    n.includes('carbon') ||
    n.includes('black') ||
    n.includes('dark') ||
    n.includes('trim') ||
    n.includes('interior') ||
    n.includes('brake') ||
    n.includes('rotor') ||
    n.includes('caliper') ||
    n.includes('exhaust') ||
    n.includes('titanium') ||
    n.includes('plate') ||
    n.includes('light') ||
    n.includes('lamp') ||
    n.includes('halo') ||
    n.includes('amber') ||
    n.includes('ambar') ||
    n.includes('tail') ||
    n.includes('red') ||
    n.includes('logo') ||
    n.includes('grille') ||
    n.includes('rack') ||
    n.includes('wood') ||
    n.includes('slat') ||
    n.includes('seam') ||
    n.includes('seat') ||
    n.includes('nuts') ||
    n.includes('vents') ||
    n.includes('grey') ||
    n === 'front' ||
    n === 'rear'
  );
}

function isLightMaterial(name: string, mat: THREE.Material): 'head' | 'tail' | 'amber' | null {
  const n = name.toLowerCase();
  if (n.includes('tail') || n.includes('brake')) return 'tail';
  if (n.includes('amber') || n.includes('turn') || n.includes('indicator')) return 'amber';
  if (n.includes('halo') || n.includes('headlight') || n.includes('lamp') || n.includes('emissive')) return 'head';
  if (mat instanceof THREE.MeshStandardMaterial) {
    const em = mat.emissive;
    if (em && em.r + em.g + em.b > 0.6) {
      if (em.r > 0.6 && em.g < 0.35 && em.b < 0.35) return 'tail';
      if (em.r > 0.7 && em.g > 0.35 && em.b < 0.25) return 'amber';
      return 'head';
    }
  }
  return null;
}

/** Merge solid untextured opaque MeshToonMaterial meshes into ONE vertex-colored BufferGeometry (= 1 draw call!). */
function mergeSolidToonMeshes(
  meshes: THREE.Mesh[],
  rootWorldInverse: THREE.Matrix4,
  grad: THREE.DataTexture,
  doubleSided = false,
): THREE.Mesh | null {
  if (meshes.length < 2) return null;
  let totalVerts = 0;
  let totalIdx = 0;
  const entries: { geo: THREE.BufferGeometry; mat4: THREE.Matrix4; normalMat: THREE.Matrix3; color: THREE.Color }[] = [];

  for (const m of meshes) {
    const geo = m.geometry;
    const pos = geo.attributes.position;
    if (!pos) continue;
    const mat = m.material as THREE.MeshToonMaterial;
    const mat4 = new THREE.Matrix4().multiplyMatrices(rootWorldInverse, m.matrixWorld);
    const normalMat = new THREE.Matrix3().getNormalMatrix(mat4);
    entries.push({ geo, mat4, normalMat, color: mat.color.clone() });
    totalVerts += pos.count;
    totalIdx += geo.index ? geo.index.count : pos.count;
  }
  if (entries.length < 2 || totalVerts === 0) return null;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const indices = new Uint32Array(totalIdx);

  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  let vOff = 0;
  let iOff = 0;

  for (const e of entries) {
    const pos = e.geo.attributes.position;
    const norm = e.geo.attributes.normal;
    const count = pos.count;
    const r = e.color.r;
    const g = e.color.g;
    const b = e.color.b;

    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(e.mat4);
      const o3 = (vOff + i) * 3;
      positions[o3] = v.x;
      positions[o3 + 1] = v.y;
      positions[o3 + 2] = v.z;
      if (norm) {
        n.fromBufferAttribute(norm, i).applyMatrix3(e.normalMat).normalize();
        normals[o3] = n.x;
        normals[o3 + 1] = n.y;
        normals[o3 + 2] = n.z;
      } else {
        normals[o3 + 1] = 1;
      }
      colors[o3] = r;
      colors[o3 + 1] = g;
      colors[o3 + 2] = b;
    }

    if (e.geo.index) {
      for (let i = 0; i < e.geo.index.count; i++) indices[iOff + i] = e.geo.index.getX(i) + vOff;
      iOff += e.geo.index.count;
    } else {
      for (let i = 0; i < count; i++) indices[iOff + i] = vOff + i;
      iOff += count;
    }
    vOff += count;
  }

  const mergedGeo = new THREE.BufferGeometry();
  mergedGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  mergedGeo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  mergedGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  mergedGeo.setIndex(new THREE.BufferAttribute(indices, 1));

  const mergedMat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    vertexColors: true,
    gradientMap: grad,
    side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
  });
  const mergedMesh = new THREE.Mesh(mergedGeo, mergedMat);
  mergedMesh.castShadow = true;
  mergedMesh.receiveShadow = false;
  return mergedMesh;
}

export function instantiateStylizedVehicle(
  template: THREE.Group,
  options: {
    isHeroKei?: boolean;
    applyPaintTint?: boolean;
    paintId?: string;
    bodyTintHex?: number;
    accentTintHex?: number;
    outlineMat?: THREE.MeshBasicMaterial;
    addInkOutlines?: boolean;
    lowDetail?: boolean;
    mergeStaticToon?: boolean;
    mergeAllForTraffic?: boolean;
  },
): StylizedVehicleResult {
  const clone = template.clone(true);
  const wheels: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Object3D[] = [];
  const tailLights: THREE.MeshBasicMaterial[] = [];
  const outlines: THREE.Mesh[] = [];
  const disposables: { dispose: () => void }[] = [];
  const grad = getToonGradient();

  const convertMat = (srcMat: THREE.Material): THREE.Material => {
    const matName = srcMat.name || '';
    const lightKind = isLightMaterial(matName, srcMat);
    if (lightKind) {
      const col =
        lightKind === 'tail'
          ? 0xff3b47
          : lightKind === 'amber'
            ? 0xffa629
            : 0xe6fbff;
      const m = new THREE.MeshBasicMaterial({ color: col });
      if (lightKind === 'tail') tailLights.push(m);
      disposables.push(m);
      return m;
    }

    const std = srcMat as THREE.MeshStandardMaterial;
    const baseColor = std.color ? std.color.clone() : new THREE.Color(0xffffff);
    const isTransparent = Boolean(std.transparent || (std.opacity !== undefined && std.opacity < 0.96));

    // Apply custom Paint Livery cleanly across ALL 6 Garage vehicles (body + accent stripes, never racks/tires/glass!)
    let mapToUse: THREE.Texture | null = std.map ?? null;
    let paintedAsBody = false;
    const lowerName = matName.toLowerCase();
    if (options.applyPaintTint && !isTransparent && !isProtectedMaterialName(matName)) {
      const isAccentMat =
        matName === 'Car_AccentPaint' ||
        lowerName.startsWith('livery');
      const isBodyMat =
        matName === 'Car_BodyPaint' ||
        matName === 'Kei_Body_UV' ||
        matName === 'Kei_Body_Plain' ||
        lowerName === 'body' ||
        lowerName === 'atlas' ||
        lowerName.startsWith('chasis') ||
        lowerName.startsWith('chassis');

      if (isAccentMat && options.accentTintHex !== undefined) {
        baseColor.setHex(options.accentTintHex);
      } else if ((isBodyMat || !options.isHeroKei) && options.bodyTintHex !== undefined) {
        paintedAsBody = true;
        if (mapToUse) {
          // Smart pixel-level hue repaint so textured cars (Sushi Truck, AE86) repaint cleanly to ANY color!
          mapToUse = getRecoloredTexture(
            mapToUse,
            matName,
            options.bodyTintHex,
            options.accentTintHex ?? options.bodyTintHex,
          );
          baseColor.setHex(0xffffff);
        } else {
          baseColor.setHex(options.bodyTintHex);
        }
      }
    }

    // Champion Gold gets true gleaming trophy-gold specular sheen (MeshPhong works brilliantly without an HDR envMap!)
    if (paintedAsBody && options.paintId === 'gold') {
      const goldMat = new THREE.MeshPhongMaterial({
        color: mapToUse ? 0xffe89c : 0xffc629,
        map: mapToUse,
        specular: new THREE.Color(0xfff7cc),
        shininess: 110,
        emissive: new THREE.Color(0x4d2f00),
        emissiveIntensity: 0.25,
      });
      disposables.push(goldMat);
      return goldMat;
    }

    const toon = new THREE.MeshToonMaterial({
      color: baseColor,
      map: mapToUse,
      gradientMap: grad,
      transparent: isTransparent,
      opacity: std.opacity ?? 1,
      side: isTransparent ? THREE.DoubleSide : std.side ?? THREE.FrontSide,
    });
    disposables.push(toon);
    return toon;
  };

  // Detect wheel containers first (named Wheel_FL, Wheel_FR, Wheel_RL, Wheel_RR, etc.)
  const wheelNodeNames = new Set<string>();
  clone.traverse((obj) => {
    const n = obj.name.toLowerCase();
    const isNamedWheel =
      n === 'wheel_fl' ||
      n === 'wheel_fr' ||
      n === 'wheel_rl' ||
      n === 'wheel_rr' ||
      n.startsWith('frontwheel') ||
      n === 'backwheels' ||
      n.startsWith('wheel1') ||
      n.startsWith('wheel2') ||
      n.startsWith('wheel3') ||
      n.startsWith('wheel4') ||
      n.includes('_wheel') ||
      n.includes('frontleftwheel') ||
      n.includes('frontrightwheel') ||
      n.includes('backwheels');

    if (isNamedWheel && !wheelNodeNames.has(obj.name)) {
      wheelNodeNames.add(obj.name);
      // Only spin/steer wheel nodes whose geometry is centered around their own local hub pivot
      // (prevents downloaded GLBs with baked origin-(0,0,0) wheel meshes from orbiting over the roof!).
      const parentIsWheel = obj.parent && wheelNodeNames.has(obj.parent.name);
      if (!parentIsWheel) {
        let hubCentered = true;
        if (obj instanceof THREE.Mesh && obj.geometry) {
          obj.geometry.computeBoundingBox();
          const bb = obj.geometry.boundingBox;
          if (bb) {
            const center = new THREE.Vector3();
            bb.getCenter(center);
            if (Math.abs(center.y) > 0.18 || Math.abs(center.z) > 0.18) {
              hubCentered = false;
            }
          }
        }
        if (hubCentered) {
          wheels.push(obj);
          if (n.includes('fl') || n.includes('fr') || n.includes('front')) {
            frontWheelPivots.push(obj);
          }
        }
      }
    }
  });

  // Convert materials & enable shadow casting
  const outlineTargets: THREE.Mesh[] = [];
  clone.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.castShadow = true;
    obj.receiveShadow = false;
    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map(convertMat);
    } else if (obj.material) {
      obj.material = convertMat(obj.material);
    }
    if (options.addInkOutlines && options.outlineMat && (obj.name === 'Kei_Body' || obj.name === 'Hilux_Body')) {
      outlineTargets.push(obj);
    }
  });

  for (const target of outlineTargets) {
    if (!options.outlineMat) continue;
    const out = new THREE.Mesh(target.geometry, options.outlineMat);
    out.scale.set(1.018, 1.018, 1.014);
    out.visible = !options.lowDetail;
    target.add(out);
    outlines.push(out);
  }

  // Batch static untextured opaque MeshToonMaterial sub-meshes into 1 single vertex-colored draw call!
  // Also batches sub-meshes INSIDE each wheel node so 4 detailed wheels = 4 draw calls instead of 28!
  if (options.mergeStaticToon !== false) {
    clone.updateMatrixWorld(true);
    const wheelSet = new Set<THREE.Object3D>(wheels);
    const outlineSet = new Set<THREE.Object3D>(outlineTargets);
    const isInsideWheel = (o: THREE.Object3D): boolean => {
      let cur: THREE.Object3D | null = o;
      while (cur) {
        if (wheelSet.has(cur)) return true;
        cur = cur.parent;
      }
      return false;
    };

    const isMergeableSolidToon = (obj: THREE.Object3D): obj is THREE.Mesh => {
      if (!(obj instanceof THREE.Mesh)) return false;
      if (outlineSet.has(obj) || Array.isArray(obj.material)) return false;
      const mat = obj.material;
      return (
        mat instanceof THREE.MeshToonMaterial &&
        !mat.map &&
        !mat.transparent
      );
    };

    // 1. Merge solid sub-meshes inside each wheel container (keeps spinning & steering 100% intact!)
    if (!options.mergeAllForTraffic) {
      for (const wNode of wheels) {
        const wMeshes: THREE.Mesh[] = [];
        wNode.traverse((obj) => {
          if (isMergeableSolidToon(obj)) wMeshes.push(obj);
        });
        if (wMeshes.length >= 2) {
          const invWheel = wNode.matrixWorld.clone().invert();
          const anyDouble = wMeshes.some((m) => (m.material as THREE.Material).side === THREE.DoubleSide);
          const mergedWheel = mergeSolidToonMeshes(wMeshes, invWheel, grad, anyDouble);
          if (mergedWheel) {
            for (const m of wMeshes) m.parent?.remove(m);
            wNode.add(mergedWheel);
            disposables.push(mergedWheel.geometry, mergedWheel.material as THREE.Material);
          }
        }
      }
    }

    // 2. Merge body/trim static meshes (for traffic, includes wheels so each traffic car is 1–2 draw calls total!)
    const mergeCandidates: THREE.Mesh[] = [];
    clone.traverse((obj) => {
      if (!isMergeableSolidToon(obj)) return;
      if (!options.mergeAllForTraffic && isInsideWheel(obj)) return;
      mergeCandidates.push(obj);
    });

    if (mergeCandidates.length >= 2) {
      const invRoot = clone.matrixWorld.clone().invert();
      const anyDouble = mergeCandidates.some((m) => (m.material as THREE.Material).side === THREE.DoubleSide);
      const merged = mergeSolidToonMeshes(mergeCandidates, invRoot, grad, anyDouble);
      if (merged) {
        for (const m of mergeCandidates) {
          m.parent?.remove(m);
        }
        clone.add(merged);
        disposables.push(merged.geometry, merged.material as THREE.Material);
        if (options.mergeAllForTraffic) {
          wheels.length = 0;
          frontWheelPivots.length = 0;
        }
      }
    }
  }

  return {
    group: clone,
    wheels,
    frontWheelPivots,
    tailLights,
    outlines,
    disposables,
  };
}
