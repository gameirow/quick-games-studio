import * as THREE from 'three';
import { getZoneAt, type OrderDef } from './config';
import type { TrackWorld } from './track';

// The panorama follows the camera, with the horizon at 86% of the cylinder height.
export function mountainSky(snow: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4096;
  canvas.height = 512;
  const c = canvas.getContext('2d')!;
  const sky = c.createLinearGradient(0, 0, 0, 440);
  sky.addColorStop(0, snow ? '#579ae7' : '#5caea9');
  sky.addColorStop(0.8, snow ? '#c1e6ff' : '#c8e5d8');
  sky.addColorStop(1, snow ? '#fff4dc' : '#edf8e0');
  c.fillStyle = sky;
  c.fillRect(0, 0, 4096, 512);
  const shape = (color: string, ...points: number[]) => {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.closePath();
    c.fill();
  };
  if (snow) {
    c.save();
    c.translate(0, 32);
    // Wide skirt, flat crater and a broken snowline.
    shape('#7094c7', 1400,450, 1720,363, 1910,261, 2024,156, 2072,156, 2190,278, 2360,370, 2660,450);
    shape('#4e74ac', 2072,156, 2190,278, 2360,370, 2550,450, 2110,419);
    shape('#f4fbff', 1820,310, 1910,261, 2024,156, 2072,156, 2190,278, 2270,322,
      2155,272, 2180,310, 2090,234, 2096,293, 2049,213, 1987,324, 2004,246, 1953,292, 1962,259);
    shape('#b9d8fa', 2072,156, 2190,278, 2270,322, 2155,272, 2180,310, 2090,234);
    c.restore();
  }
  const layers = snow ? ['#93b8e0','#b4d4f2','#c5e3ff'] : ['#659795','#8dbdb2','#b3dcd2'];
  layers.forEach((color, i) => {
    const points = [0,512];
    for (let x = 0; x <= 4096; x += 16) {
      const t = x * Math.PI / 2048;
      points.push(x, (snow ? 362 : 298) + i * (snow ? 32 : 58) +
        32 * Math.sin(8*t+i*5) + 17 * Math.cos(21*t+i) + 5 * Math.sin(78*t+i));
    }
    shape(color, ...points, 4096,512);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

// Local x points left, z follows the road. Batch repeated silhouettes by primitive.
export function buildCourseScenery(track: TrackWorld, order: OrderDef, low: boolean, random: () => number) {
  const id = order.isEndless ? 6 : order.id;
  const snow = id === 12;
  const forest = snow || id === 9;
  const half = track.halfWidth;
  const shapes = {
    box: new THREE.BoxGeometry(),
    pine: new THREE.ConeGeometry(1, 1, 7),
    stone: new THREE.DodecahedronGeometry(1),
    round: new THREE.CylinderGeometry(1, 1, 10),
  };
  type Shape = keyof typeof shapes;
  const batches = new Map<Shape, { matrix: THREE.Matrix4; color: number }[]>();
  const moving: { kind: Shape; index: number; phase: number; spray: boolean }[] = [];
  let motion: 'spray' | 'boat' | undefined;
  const frame = new THREE.Matrix4();
  const obj = new THREE.Object3D();
  const anchor = (s: number) => {
    const p = track.sampleAtS(s);
    frame.makeRotationY(Math.atan2(p.tangent.x, p.tangent.z)).setPosition(p.pos);
    return getZoneAt(order, p.t);
  };
  const clear = (x: number, radius: number) => {
    const p = new THREE.Vector3(x, 0, 0).applyMatrix4(frame);
    const limit = (half + radius + 1.3) ** 2;
    return !track.samples.some(q => q.pos.distanceToSquared(p) < limit);
  };
  function part(kind: Shape, color: number, x: number, y: number, z: number,
                w: number, h: number, d: number, tilt = 0) {
    obj.position.set(x,y,z);
    obj.scale.set(w,h,d);
    obj.rotation.z = tilt;
    obj.updateMatrix();
    if (!batches.has(kind)) batches.set(kind, []);
    if (motion) moving.push({ kind, index: batches.get(kind)!.length, phase: motion === 'spray' ? z * 3 : frame.elements[12], spray: motion === 'spray' });
    batches.get(kind)!.push({ matrix: obj.matrix.clone().premultiply(frame), color });
  }
  const box = (color: number, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) =>
    part('box', color,x,y,z,w,h,d,tilt);

  const length = track.totalLength;
  const white = 0xf0faff;
  const steel = 0x263b53;
  const orange = 0xff7625;
  if (forest) {
    for (let s = 0; s < length; s += low ? 10 : 6) {
      const zone = anchor(s);
      if (zone === 'bridge') continue;
      for (const side of [-1, 1]) {
        const cliff = side === 1;
        const x = side * (half + 5 + random() * (cliff ? 9 : 2));
        if (snow) part('stone', white, side * (half+2.5), 0, 0, 1.8, 0.6+random(), low ? 7 : 4.6);
        if (cliff && clear(half+23, 11)) {
          const h = 8 + random()*13;
          part('stone', snow ? 0x7588a6 : 0x35585a, half+23, 0, 0, 13,h,11);
          part('stone', snow ? white : 0x528647, half+23,h*0.78,0,10,h*0.32,10);
        }
        if ((!cliff && random() < 0.53) || !clear(x, 2.8)) continue;
        const h = (cliff ? 10 : 6) + random()*8;
        box(0x563f35,x,0,0,0.58,11,0.58);
        const green = random() < 0.5 ? 0x17615b : 0x225045;
        for (let j=0; j<3; j++) {
          const y = h*(0.39+j*0.21);
          const r = h*(0.23-j*0.042);
          part('pine', green,x,y,0,r,h*0.47,r);
          if (snow) part('pine', white,x,y+h*0.065,0,r*0.83,h*0.39,r*0.83);
        }
      }
    }
    if (!snow) {
      // Open-sided galleries keep the exit and the next turn visible (extra headroom for portrait chase cam).
      for (const f of [0.15, 0.74]) {
        for (let m=0; m<66; m+=5) {
          anchor(length*f+m);
          const span = half+3;
          box(steel,0,11.4,0,span*2+1,0.85,8);
          box(0x79908b,span,5.5,0,1,11.4,7);
          box(0x61777c,-span,5.5,0,1,11.4,0.85);
          box(0xffedb0,0,10.89,0,9,0.2,0.5);
        }
      }
      for (const f of [0.034,0.265,0.462,0.814,0.96]) {
        anchor(length*f);
        if (!clear(half+10,6)) continue;
        for (let i=-4; i<=4; i++) {
          const h = 14 + random()*3;
          box(i%2 ? 0x64d6ed : 0xb4f9ff,half+9+random(),h/2,i*1.2,1,h,1.4);
          motion = 'spray';
          box(white,half+8.35,8,i*1.2,0.22,2.2,0.29);
          motion = undefined;
          part('stone',white,half+8,0.55,i*1.2,1.8,1+random(),2);
        }
      }
    }
  }

  if (id === 8) {
    const paints = [0xb93226,0x116983,0xf7aa30,0x148f81,0x4561a3,0xff692d];
    for (let s=0; s<length; s+=14) {
      if (anchor(s) === 'bridge') continue;
      for (const side of [-1,1]) {
        const x = (half+12)*side;
        if (!clear(x,7) || random()<0.26) continue;
        const levels = 1 + Math.floor(random()*4);
        for (let i=0; i<levels; i++) {
          const y = 1.6 + 3.4*i;
          const paint = paints[Math.floor(random()*paints.length)];
          box(paint,x,y,0,4,3.33,12.6);
          for (let k=-5; k<=5; k+=low ? 2 : 1) box(paint,x-side*2,y,k,0.24,3,0.22);
          box(white,x-side*2.14,y+0.8,-4,0.1,0.52,2.4);
          for (const z of [-6.35,6.35]) box(steel,x,y,z,0.16,3.1,0.16);
        }
      }
    }
    for (let s=52; s<length; s+=168) {
      anchor(s);
      const x = clear(half+33,14) ? half+33 : -half-33;
      if (!clear(x,14)) continue;
      const side = Math.sign(x);
      box(steel,x,-2,0,21,5,21);
      for (const a of [-1,1]) {
        for (const b of [-1,1]) box(orange,x+7*a,13,7*b,2,27,2);
        box(orange,x,26,7*a,18,2,2);
        box(orange,x+6*a,35,0,1.3,18,1.3);
        box(steel,x-22*side,20,2*a,0.18,13,0.18);
        box(steel,x-14*side,35,2*a,31,0.32,0.32,side*0.55);
      }
      box(orange,x-9*side,28,0,48,2,6);
      box(orange,x,44,0,15,1,2);
      box(steel,x-22*side,13.5,0,4,1,6);
      box(white,x-11*side,25,0,5,4,4);
      box(steel,x-11*side,25.5,0,5.1,1.8,4.1);
    }
  }

  if (id === 6) {
    for (let s=12; s<length; s+=25) {
      if (anchor(s) === 'bridge') continue;
      for (const side of [-1,1]) {
        const x = side*(half+16);
        if (!clear(x,13)) continue;
        for (let j=0; j<5; j++) {
          box(j%2 ? white : 0x275ab1,x+side*(j-2)*2,j,0,2.1,2+j,23);
          if (!low) for (let z=-10; z<=10; z+=1.5) {
            part('stone', random()<0.5 ? orange : 0x63def2,x+side*(j-2)*2,1.6+j*1.5,z,0.5,0.8,0.5);
          }
        }
        box(steel,x+6*side,5,0,0.7,11,23);
        box(0xf23e35,x,11,0,15,0.8,24);
      }
    }
  }
  if (id === 1 || id === 3 || id === 11) {
    let lighthouse = false;
    for (let s=25; s<length; s+=85) {
      const zone = anchor(s);
      if (zone !== 'bridge' && zone !== 'hillside') continue;
      const x = -half-42;
      if (!clear(x,32)) continue;
      if (id === 11 && zone === 'hillside') {
        if (lighthouse) continue;
        lighthouse = true;
        part('stone',0x595461,x,-4,0,15,7,13);
        for (let i=0; i<5; i++) part('round',i%2 ? 0xf0342c : white,x,4+i*5,0,4-i*0.34,5,4-i*0.34);
        part('round',steel,x,27,0,4,1,4);
        part('round',0xffdf65,x,29,0,2.5,3,2.5);
        part('pine',0xe33831,x,32,0,4,3,4);
      } else {
        motion = 'boat';
        part('stone',0x203559,x,-4,0,4,2,10);
        box(white,x,-1.9,0,5,2,12);
        box(0xe64533,x,-0.65,1,4,0.7,5);
        box(white,x,2,1,0.2,6,0.2);
        motion = undefined;
      }
    }
  }
  if (id === 3 || id === 7) {
    for (let s=8; s<length; s+=21) {
      if (anchor(s) === 'bridge') continue;
      const x = (half+4.5)*(s%42 < 21 ? 1 : -1);
      if (!clear(x,2)) continue;
      if (id === 3) {
        box(0x975231,x,4,0,0.48,9,0.48);
        for (let i=0; i<7; i++) {
          const a = i*Math.PI*2/7;
          part('stone',i%2 ? 0x39954a : 0x72c64a,x+2*Math.cos(a),8.2,2*Math.sin(a),
            0.85+2*Math.abs(Math.cos(a)),0.52,0.85+2*Math.abs(Math.sin(a)),0.3*Math.cos(a));
        }
      } else {
        for (let i=-1; i<=1; i++) {
          const h = 10-2*Math.abs(i)+random()*2;
          box(white,x,h/2,i,0.055,h,0.055);
          part('stone',[0xff62bd,0xffec83,0x72deff][i+1],x,h,i*1.8,1.35,1.7,1.35);
        }
      }
    }
  }
  if (id === 10 || id === 2) {
    for (let s=45; s<length; s+=id === 10 ? 128 : 245) {
      if (anchor(s) === 'bridge') continue;
      box(steel,0,12,0,66,2.2,14);
      for (const side of [-1,1]) {
        box(0x697495,side*(half+4),5,0,2,12,5);
        box(id === 10 ? 0x32edff : 0xff49cd,0,12,side*7.1,66,0.6,0.3);
      }
    }
  }

  const meshes = new Map<Shape, THREE.InstancedMesh>();
  const material = new THREE.MeshLambertMaterial();
  for (const [name, batch] of batches) {
    const mesh = new THREE.InstancedMesh(shapes[name], material, batch.length);
    batch.forEach(({matrix,color}, i) => {
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,new THREE.Color(color));
    });
    track.group.add(mesh);
    meshes.set(name,mesh);
  }
  return {
    update(elapsed: number) {
      for (const {kind, index, phase, spray} of moving) {
        const mesh = meshes.get(kind)!;
        obj.matrix.copy(batches.get(kind)![index].matrix);
        const e = obj.matrix.elements;
        if (spray) e[13] = 14 - ((elapsed * 13 + phase + 24) % 12);
        else {
          e[13] += Math.sin(elapsed * 1.7 + phase) * 0.22;
          e[14] += Math.sin(elapsed * 0.15 + phase) * 6;
        }
        mesh.setMatrixAt(index, obj.matrix);
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      for (const mesh of meshes.values()) mesh.dispose();
      for (const geometry of Object.values(shapes)) geometry.dispose();
      material.dispose();
    }
  };
}

// Paint on the same ribbon as the road so markings stop exactly at jump gaps.
export function roadDetail(id: number): THREE.CanvasTexture | null {
  if (![2, 6, 8, 10, 12].includes(id)) return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d')!;
  for (const side of [0, 1]) {
    c.setTransform(side ? -1 : 1, 0, 0, 1, 512*side, 0);
    if (id === 12 || id === 2) {
      const glow = c.createLinearGradient(0,0,256,0);
      glow.addColorStop(0, id === 12 ? '#e8f5fff2' : '#200e4100');
      glow.addColorStop(0.21, id === 12 ? '#c4e2fb88' : side ? '#ff37cc50' : '#21baff55');
      glow.addColorStop(0.55, id === 12 ? '#b2d8ff26' : '#50328f00');
      glow.addColorStop(1, '#adcaff00');
      c.fillStyle = glow;
      c.fillRect(0,0,256,512);
      if (id === 12) {
        c.fillStyle = '#2e41562a';
        for (const x of [88,145]) c.fillRect(x,0,12,512);
      } else {
        c.fillStyle = side ? '#ff72ce44' : '#92ffff44';
        for (let i=0; i<90; i++) c.fillRect(18+(i*47)%95,(i*83)%512,3+i%19,1.6);
      }
    } else {
      c.fillStyle = id === 10 ? '#31efffcc' : id === 6 ? '#ffffff' : '#ffc82f';
      c.fillRect(18,0,5,512);
      if (id === 8) {
        c.transform(1,-1,0,1,0,0);
        for (let y=0; y<=544; y+=32) c.fillRect(0,y,18,15);
      }
      if (id === 6) c.fillRect(39,0,3,512);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
