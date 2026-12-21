import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CARGOS, VEHICLES, type OrderDef } from '../src/config';
import { encode, GhostLap, HZ, MEDALS, mix, pose, targets, type Pose } from '../src/ghostLap';
import { DriftPhysics } from '../src/physics';
import type { TrackWorld } from '../src/track';

// Run node scripts/drive_test.mjs --record-ghosts after changing routes, physics or medal times.
// Record clean reference runs offline. The browser only plays back the compact samples.
export function recordGhosts(order: OrderDef, track: TrackWorld) {
  const files: Uint8Array[] = [];
  const cargo = CARGOS[order.cargoId];
  const car = VEHICLES[0];
  const levels = { engine: 0, tires: 0, straps: 0, armor: 0 };
  const traffic = { checkPlayerInteractions: () => ({hit:null,nearMiss:null,startledPed:null}) };
  const length = track.totalLength;
  const times = targets(order);
  for (const rank of MEDALS) {
    let frames: Pose[] = [];
    // Try the tighter apex first, accepting only a clean lap with no rail touches.
    for (const attack of [1, 0.4, 0]) {
      const p = new DriftPhysics();
      p.reset(track,car,cargo,levels);
      const lane = {bronze: -4.3, silver: 3.8, gold: -1.95, platinum: 1.75}[rank];
      const start = track.sampleAtS(p.trackS);
      p.lateral = lane;
      p.x += start.right.x*lane;
      p.z += start.right.z*lane;
      frames = [pose(p,length)];
      let drift = false;
      let maxLat = 0;
      for (let tick=0; !p.finished && tick<60*180; tick++) {
        const look = 10 + p.speed*0.6;
        const q = track.sampleAtS(p.trackS+look);
        const bend = track.sampleAtS(p.trackS+look+8);
        const cross = q.tangent.x*bend.tangent.z - q.tangent.z*bend.tangent.x;
        const expert = rank === 'gold' || rank === 'platinum';
        const apex = expert ? Math.max(-1.5,Math.min(1.5,cross*5*attack)) : lane*0.32;
        const offset = apex + (lane-apex)*Math.max(0,1-(p.trackS-10)/100);
        const dx = q.pos.x + q.right.x*offset-p.x, dz = q.pos.z + q.right.z*offset-p.z;
        const req = 2*p.speed*Math.sin(Math.atan2(dx,dz)-p.travelYaw)/look;
        const need = Math.abs(req);
        if (need > (expert ? 0.55 : 0.69)) drift = true;
        else if (need < 0.36) drift = false;
        const brake = rank === 'bronze' ? need > 0.4 : rank === 'silver' && !drift && need > 0.45;
        if (rank === 'bronze') drift = false;
        const into = req*p.driftDir;
        const steer = drift && p.isDrifting
          ? p.driftDir*(into > 0.75 ? 1 : into < 0.3 ? -1 : 0)
          : need > 0.15 ? Math.sign(req) : 0;
        const nitro = (rank === 'gold' || rank === 'platinum') && attack > 0 && p.nitro > (rank === 'platinum' ? 40 : 60) && p.speed < 30 + 3*attack && need < 0.22 && Math.abs(cross)<0.07;
        p.step(1/60,{left:steer>0,right:steer<0,drift,brake,nitro},track,traffic as never,car,cargo,levels,order,{});
        maxLat = Math.max(maxLat,Math.abs(p.lateral));
        frames.push(pose(p,length));
        if (p.cargoSpilled || p.truckExploded) break;
      }
      if (!p.finished || maxLat >= track.halfWidth-1.76) {
        if (attack > 0) continue;
        throw new Error('Invalid racing line on '+order.id+' '+rank+' at '+p.trackS+' max offset '+maxLat);
      }
      break;
    }
    // Resample each recording to meet its exact medal cutoff, preserving its speed changes.
    const duration = times[rank];
    // Keep the start competitive even on slow Bronze runs. Spread the extra time
    // across the rest of the lap, independent of the player's position.
    const launch = { bronze:1.08, silver:1.16, gold:1.24, platinum:1.32 }[rank];
    const recorded = (frames.length-1)/60;
    const samples = Array.from({length:duration*HZ+1}, (_,i) => {
      const t = i/HZ;
      const u = t/duration;
      const extra = (launch - recorded/duration)*5*(1-Math.exp(-t/5))*(1-u);
      const frame = Math.min(frames.length-1,(recorded*u+extra)*60);
      const j = Math.floor(frame);
      return mix(frames[j], frames[Math.min(j+1,frames.length-1)], frame-j);
    });
    const bytes = encode(samples);
    const lap = new GhostLap(bytes,duration,length);
    for (let i=1;i<lap.frames.length;i++) {
      const s = lap.frames[i].s;
      if (s < lap.frames[i-1].s || Math.abs(lap.timeAt(s)-i/HZ)>0.14) throw new Error('Ghost split mismatch');
    }
    files.push(bytes);
  }
  const dir = join(process.cwd(),'src','ghosts');
  mkdirSync(dir,{recursive:true});
  writeFileSync(join(dir,order.id+'.bin'), Buffer.concat(files));
}
