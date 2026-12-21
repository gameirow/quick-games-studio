import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { jumpHeight } from './bridgeJump';
import type { OrderDef } from './config';
import { GHOST_COLORS, GhostLap, HZ, MEDALS, replaySize, Recorder, encode, targets, type Pace } from './ghostLap';
import type { DriftPhysics } from './physics';
import { readBestLap, writeBestLap, type SaveData } from './save';
import type { TrackWorld } from './track';

const urls = import.meta.glob<string>('./ghosts/*.bin', { eager: true, query: '?url', import: 'default' });
const recordings = new Map<number, Promise<Uint8Array>>();
export function preloadLaps(order: OrderDef) {
  if (order.isEndless || recordings.has(order.id)) return;
  const url = urls['./ghosts/' + order.id + '.bin'];
  const data = fetch(url).then(async res => {
    if (!res.ok) throw new Error('No ghost file');
    return new Uint8Array(await res.arrayBuffer());
  }).catch(() => {
    recordings.delete(order.id);
    return new Uint8Array();
  });
  recordings.set(order.id,data);
}

// A single vertex-colored mesh for each rival, with dark glass, wheels and a raised wing.
function racerGeometry(color: string) {
  const parts: THREE.BufferGeometry[] = [];
  function part(geo: THREE.BufferGeometry, paint: string, x: number, y: number, z: number) {
    const c = new THREE.Color(paint);
    const colors = new Float32Array(geo.attributes.position.count*3);
    for (let i=0; i<colors.length; i+=3) c.toArray(colors,i);
    geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
    parts.push(geo.translate(x,y,z));
  }
  const box = (paint: string, x: number, y: number, z: number, w: number, h: number, d: number) =>
    part(new THREE.BoxGeometry(w,h,d),paint,x,y,z);
  const ink = '#151a37';
  box(ink,0,0.33,0,2.1,0.27,4.32);
  box(color,0,0.72,0,2.18,0.64,4.45);
  box(ink,0,0.74,-2.23,2.02,0.36,0.04);
  const glass = new THREE.BoxGeometry(1.94,0.7,2.68);
  const pos = glass.attributes.position;
  for (let i=0; i<pos.count; i++) if (pos.getY(i)>0) {
    pos.setX(i,pos.getX(i)*0.83);
    pos.setZ(i,pos.getZ(i)*0.59-0.15);
  }
  part(glass,ink,0,1.31,-0.1);
  box(color,0,1.66,-0.25,1.66,0.1,1.65);
  box(color,0,1.39,-1.98,2.46,0.13,0.36);
  box('#ffffff',0,1.42,-2.168,2.41,0.034,0.02);
  for (const side of [-1,1]) {
    box(ink,side*0.79,1.17,-1.97,0.09,0.33,0.23);
    box('#ff375b',side*0.71,0.78,-2.26,0.52,0.18,0.05);
    box('#fff7e4',side*0.75,0.8,2.24,0.53,0.17,0.06);
    box(color,side*1.19,1.15,0.69,0.27,0.15,0.22);
    for (const z of [-1.38,1.4]) {
      part(new THREE.CylinderGeometry(0.43,0.43,0.31,12).rotateZ(Math.PI/2),ink,1.02*side,0.43,z);
      part(new THREE.CylinderGeometry(0.24,0.24,0.34,10).rotateZ(Math.PI/2),color,1.02*side,0.43,z);
    }
  }
  return mergeGeometries(parts);
}

function badge(pace: Pace) {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 92;
  const c = cv.getContext('2d')!;
  const tint = GHOST_COLORS[pace];
  c.fillStyle = '#101426';
  c.strokeStyle = tint;
  c.lineWidth = 5;
  c.beginPath();
  c.roundRect(5,5,246,66,18);
  c.fill();
  c.stroke();
  c.fillStyle = tint;
  c.beginPath();
  c.moveTo(106,70); c.lineTo(128,91); c.lineTo(150,70); c.fill();
  c.beginPath();
  c.arc(41,38,20,0,Math.PI*2); c.fill();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#15172b';
  c.font = '900 26px Arial';
  c.fillText(({bronze:'3',silver:'2',gold:'1',platinum:'★',pb:'◆'})[pace],41,39);
  c.fillStyle = tint;
  c.font = '900 italic 34px Arial';
  c.fillText(pace === 'pb' ? 'BEST' : pace.toUpperCase(),151,40,164);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthWrite:false}));
}

function rival(pace: Pace) {
  const car = new THREE.Mesh(racerGeometry(GHOST_COLORS[pace]),new THREE.MeshBasicMaterial({
    vertexColors:true, transparent:true, depthWrite:false,
  }));
  const flag = badge(pace);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.21,1.7,6).rotateX(Math.PI/2),
    new THREE.MeshBasicMaterial({color:0x65f9ff,transparent:true,depthWrite:false}));
  flame.position.set(0,0.42,-3);
  car.add(flag,flame);
  car.visible = false;
  car.name = 'ghost-' + pace;
  return { pace, car, flag, flame, lap: undefined as GhostLap | undefined, racing: false };
}

export class GhostField {
  readonly group = new THREE.Group();
  readonly rivals = [...MEDALS, 'pb' as const].map(rival);
  private race = 0;
  private capture?: Recorder;
  private selected: Pace = 'gold';

  constructor() {
    this.group.add(...this.rivals.map(r => r.car));
  }

  async start(order: OrderDef, track: TrackWorld, player: DriftPhysics, save: SaveData) {
    const race = ++this.race;
    this.capture = undefined;
    this.selected = 'gold';
    for (const r of this.rivals) {
      r.car.visible = r.racing = false;
      r.lap = undefined;
    }
    if (order.isEndless) return;
    this.capture = new Recorder();
    this.capture.capture(player,track.totalLength);
    const best = save.orderBestTime[order.id];
    const bytes = readBestLap(order.id,best);
    if (bytes) {
      try {
        this.rivals[4].lap = new GhostLap(bytes,best,track.totalLength);
      } catch { /* Incompatible personal replay. */ }
    }
    const medal = save.orderMedals[order.id];
    const platinum = medal === 'gold' || medal === 'platinum';
    preloadLaps(order);
    const data = await recordings.get(order.id);
    if (race !== this.race || !data?.length) return;
    let offset = 0;
    for (const [i,rank] of MEDALS.entries()) {
      if (rank === 'platinum' && !platinum) break;
      const duration = targets(order)[rank];
      const end = offset + replaySize(duration);
      try {
        this.rivals[i].lap = new GhostLap(data.subarray(offset,end), duration,track.totalLength);
      } catch { return; }
      offset = end;
    }
    if (platinum) this.selected = 'platinum';
  }

  record(p: DriftPhysics,length: number) {
    this.capture?.capture(p,length);
  }

  saveBest(order: OrderDef, time: number) {
    if (this.capture && this.capture.frames.length === Math.ceil(time*HZ)+1) {
      writeBestLap(order.id,time,encode(this.capture.frames));
    }
  }

  cycle() {
    const available = this.rivals.filter(r => r.lap);
    const next = available[(available.findIndex(r => r.pace === this.selected)+1)%available.length];
    if (next) this.selected = next.pace;
  }

  update(p: DriftPhysics,track: TrackWorld) {
    let split;
    for (const r of this.rivals) {
      const {car,flag,flame,lap,pace} = r;
      if (!lap) continue;
      if (pace === this.selected) {
        const target = p.finished ? lap.duration : lap.timeAt(p.trackS);
        split = { pace, delta:p.runTime-target };
      }
      r.racing = p.runTime < lap.duration && !p.finished;
      if (!r.racing) { car.visible = false; continue; }
      const sample = lap.at(p.runTime);
      const road = track.sampleAtS(sample.s);
      car.position.copy(road.pos).addScaledVector(road.right,sample.lateral);
      car.position.y = track.bridgeJump ? jumpHeight(sample.s-track.bridgeJump.lip) : 0;
      const distance = Math.hypot(p.x-car.position.x,p.z-car.position.z);
      const fade = THREE.MathUtils.smoothstep(distance,2,4.5) *
        (1-THREE.MathUtils.smoothstep(distance,78,112));
      car.visible = fade > 0 && sample.s > p.trackS-5;
      if (!car.visible) continue;
      car.rotation.y = sample.heading;
      car.material.opacity = 0.54*fade;
      flame.visible = sample.boost;
      flame.material.opacity = fade*0.85;
      const size = Math.max(2.55,0.122*distance);
      flag.position.y = 2.35 + size * ({bronze:0.22,silver:0.22,gold:0.64,platinum:1.06,pb:1.48})[pace];
      flag.scale.set(size,size*0.36,1);
      flag.material.opacity = fade;
    }
    return split;
  }
}
