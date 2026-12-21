import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { addBackdrop } from './backdrop.ts';
import { growGrass } from './grass.ts';
import { buildGround, groundY, lakeIce, penFloor } from './ground.ts';
import { IGLOOS, iglooGeometry, insideIgloo } from './igloo.ts';
import { acaciaGeometry, insideAcacia } from './acacia.ts';
import { bedGeometry, benchGeometry, fountainGeometry, fountainWater, insideFountain, lampGeometry, parkSpots, plazaGeometry, FOUNTAIN } from './park.ts';
import { LOOK, type Look } from './look.ts';
import { fadeGlows } from './rig.ts';
import { FIELD } from './tuning.ts';

export const EYE = new THREE.Vector3(...FIELD.eye), PEN = FIELD.pen;
const ART = './art/';
/** Cover stops plungers and keeps pickups clear of obstacles. */
function blocked(p: THREE.Vector3, ice: boolean, savanna = false, city = false): boolean {
  if (city && insideFountain(p)) return true;
  return (ice ? IGLOOS : FIELD.cover).some(([x, z, s], i) => {
    const y = (p.y - groundY(x, z)) / s, dx = (p.x - x) / s, dz = (p.z - z) / s;
    if (ice) return insideIgloo(dx, y, dz, i);
    if (savanna) return insideAcacia(dx, y, dz);
    const r = Math.hypot(dx, dz);
    return y < 3.2 ? r < 0.6 : Math.hypot(r, y - 5) < 2.6;
  });
}
export interface Field { blocked(p: THREE.Vector3): boolean; sun: THREE.DirectionalLight; /** 0 = sunny, 1 = the last seconds. */ setPanic(k: number): void; /** Haunted Swamp: 0 = clear dusk, 1 = thick rolling mist. */ setFogWave(k: number): void; update(time: number): void; thin(k: number): void; /** Swap the painting for its half-size copy. */ low(): void; /** Dress the field as another place. False if its painting would not load: nothing changes. */ setLook(look: Look): Promise<boolean>; /** What it is dressed as now. */ readonly look: Look }

const loader = new GLTFLoader();
async function model(name: string): Promise<THREE.BufferGeometry | null> {
  try { let g: THREE.BufferGeometry | null = null; (await loader.loadAsync(`${ART}${name}.glb`)).scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) g = (o as THREE.Mesh).geometry; }); return g; } catch { return null; }
}

export async function buildField(scene: THREE.Scene, look: Look = LOOK.farm!, mobile = false): Promise<Field> {
  const red = { value: 0 }, warm = new THREE.Color(0xff9a7a), day = new THREE.Color(), fog = new THREE.Fog(0, 95, 330); scene.fog = fog;
  const lo = { value: new THREE.Vector3() }, hi = { value: new THREE.Vector3() }, night = { value: 0 }, earth = { value: 0 };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { red, lo, hi, night, earth },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    // at night: round stars from a hashed grid on the sphere, and a moon with a soft halo
    fragmentShader: `varying vec3 d; uniform float red, night, earth; uniform vec3 lo, hi; void main(){ vec3 n = normalize(d); float h = n.y; vec3 a = mix(lo, hi, smoothstep(0.02,.5,h));
      if (night > 0.) { vec3 p = n*150.; vec3 c = floor(p); float r = fract(sin(dot(c, vec3(12.9898,78.233,45.164)))*43758.5453); a += vec3(.9,.95,1.) * step(.993, r) * smoothstep(.42,.12,length(fract(p)-.5)) * (.45+.55*fract(r*97.)) * smoothstep(.06,.3,h);
        float m = dot(n, normalize(vec3(-.62,.34,-1.)));
        if (earth > 0.) { vec3 c = normalize(vec3(.36,.3,-1.)), u = normalize(cross(c, vec3(0.,1.,0.))), w = cross(u, c); vec2 q = vec2(dot(n,u), dot(n,w)) / .045; float r = length(q), z = sqrt(max(0., 1.-r*r));
          float land = smoothstep(.05,.25, sin(q.x*3.6+1.)*sin(q.y*3.1+q.x*1.7) + .45*sin(q.x*7.+q.y*5.)), cl = smoothstep(.55,.85, sin(q.x*8.+q.y*2.5)*sin(q.y*7.-q.x*2.));
          vec3 g = mix(mix(vec3(.1,.35,.95), vec3(.3,.72,.28), land), vec3(1.), cl*.8) * (.25 + .9*clamp(dot(vec3(q,z), normalize(vec3(-.5,.35,.8))), 0., 1.));
          a = mix(a, g, step(r, 1.) * step(0., dot(n,c))) + vec3(.3,.55,1.) * smoothstep(1.35, 1., r) * step(1., r) * .35; }
        else a += vec3(1.,.97,.86) * smoothstep(.99972,.99982,m) + vec3(.35,.42,.6) * pow(max(m,0.),400.) * .7; }
      vec3 b = mix(vec3(1.,.62,.42), vec3(.72,.16,.28), smoothstep(0.,.55,h)); gl_FragColor = vec4(mix(a,b,red),1.); }`,
  })); sky.renderOrder = -2; scene.add(sky);
  const hemi = new THREE.HemisphereLight(), hemiDay = new THREE.Color(), hemiRed = new THREE.Color(0xffb49a), sun = new THREE.DirectionalLight(); sun.position.set(45, 80, 10); sun.target.position.set(0, 0, -55);
  sun.castShadow = true; sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 10, far: 190 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; scene.add(hemi, sun, sun.target);

  const ground = buildGround(); scene.add(ground); const grass = growGrass(scene, mobile), mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const { pen } = FIELD, dirt = penFloor(pen.hw / pen.hd);
  let snowFloor: THREE.Texture | undefined;
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(pen.hw * 2 + 0.7, pen.hd * 2 + 0.7).rotateX(-Math.PI / 2).translate(pen.x, 0.05, pen.z), new THREE.MeshLambertMaterial({ map: dirt, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 })); yard.receiveShadow = true; scene.add(yard);
  const bgUrl = (name: string) => `${ART}${name}${mobile ? '-low' : ''}.webp`;
  let [[barnG, treeG, farG, fenceG, lookG, hayG], back] = await Promise.all([Promise.all(['barn', 'tree', 'tree-far', 'fence', 'lookout', 'hay'].map(model)), addBackdrop(scene, bgUrl(look.backdrop))]);
  // a place whose painting won't load opens as the sunny farm instead of a black sky
  if (!back && look !== LOOK.farm) { look = LOOK.farm!; back = await addBackdrop(scene, bgUrl(look.backdrop)); }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const place = (g: THREE.BufferGeometry | null, at: { x: number; y: number; z: number; yaw?: number; tilt?: number; sx?: number; s?: number }[], shadow = true) => {
    if (!g) return null; const im = new THREE.InstancedMesh(g, mat, at.length); at.forEach((a, i) => im.setMatrixAt(i, M.compose(P.set(a.x, a.y, a.z), Q.setFromEuler(E.set(0, a.yaw ?? 0, a.tilt ?? 0, 'YXZ')), S.set((a.s ?? 1) * (a.sx ?? 1), a.s ?? 1, a.s ?? 1)))); im.castShadow = shadow; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); return im;
  };
  const [bx, bz, yaw] = FIELD.barn; const barn = place(barnG, [{ x: bx, y: groundY(bx, bz) - 0.3, z: bz, yaw }], !mobile); place(lookG, [{ x: EYE.x, y: EYE.y, z: EYE.z, yaw: 0.42 }], false);
  // warm lit barn windows at night, glowing right on the windowpanes (props.py front face is z = +6.20)
  const barnLights = new THREE.Group(), winM = new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false, side: THREE.DoubleSide });
  barnLights.position.set(bx, groundY(bx, bz) - 0.3, bz); barnLights.rotation.y = yaw;
  for (const [wx, wy, ww, wh] of [[-4.95, 3.1, 1.12, 1.32], [4.95, 3.1, 1.12, 1.32], [0, 8.4, 1.96, 1.96]] as const) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), winM); pane.position.set(wx, wy, 6.23); barnLights.add(pane);
  }
  scene.add(barnLights);
  const trees = place(treeG, FIELD.cover.map(([x, z, s], i) => ({ x, y: groundY(x, z) - 0.1, z, s, yaw: i * 1.7 })));
  let igloos: THREE.InstancedMesh | null = null, acacias: THREE.InstancedMesh | null = null, park: { group: THREE.Group; update(t: number): void } | null = null;
  const hay = place(hayG, FIELD.hay.map(([x, z], i) => ({ x, y: groundY(x, z) - 0.06, z, yaw: i * 1.3 + 0.4, s: 0.95 })));
  // a ring of smaller trees along the rim ties the 3D field to the painting behind it
  const far = place(farG, [-66, -58, -44, -37, -27, -15, -4, 3, 13, 30, 37, 45, 55, 63].map((d, i) => { const a = THREE.MathUtils.degToRad(d), r = 128 + ((i * 37) % 17), x = Math.sin(a) * r, z = -Math.cos(a) * r; return { x, y: groundY(x, z) - 0.1, z, yaw: i, s: 0.95 + ((i * 7) % 5) * 0.12 }; }), false);
  const rails: { x: number; y: number; z: number; yaw: number; tilt: number; sx: number }[] = [], run = (x0: number, z0: number, x1: number, z1: number, n: number) => {
    const dx = (x1 - x0) / n, dz = (z1 - z0) / n, L = Math.hypot(dx, dz); for (let i = 0; i < n; i++) { const x = x0 + dx * i, z = z0 + dz * i, y = groundY(x, z), rise = groundY(x + dx, z + dz) - y; rails.push({ x, y, z, yaw: Math.atan2(-dz, dx), tilt: Math.atan2(rise, L), sx: L / 3 }); }
  };
  const l = pen.x - pen.hw, r = pen.x + pen.hw, f = pen.z - pen.hd, b = pen.z + pen.hd; run(l, f, r, f, 5); run(r, f, r, b, 3); run(r, b, l, b, 5); run(l, b, l, f, 3); run(-64, -120, 36, -122, 32); run(30, -34, 62, -38, 10); run(-62, -38, -30, -34, 10); place(fenceG, rails, !mobile);

  // the moon: glass domes over the barn and the trees, like the greenhouses in the painting; drawn after the field, so the glass never hides an animal
  const domeAt: [number, number, number][] = [[bx, bz, 15], ...FIELD.cover.map(([x, z, s]): [number, number, number] => [x, z, 5.4 * s])];
  const domes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhongMaterial({ color: 0xd8f0ff, specular: 0xffffff, shininess: 90, transparent: true, opacity: 0.2, depthWrite: false }), domeAt.length);
  domeAt.forEach(([x, z, r], i) => domes.setMatrixAt(i, M.compose(P.set(x, groundY(x, z) - 0.4, z), Q.identity(), S.set(r, r * 0.95, r)))); domes.frustumCulled = false; domes.renderOrder = 1; scene.add(domes);
  const rims = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.035, 6, 48).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xc9ced8 }), domeAt.length);
  domeAt.forEach(([x, z, r], i) => rims.setMatrixAt(i, M.compose(P.set(x, groundY(x, z) - 0.1, z), Q.identity(), S.set(r, r, r)))); rims.frustumCulled = false; scene.add(rims);
  const groundM = ground.material as THREE.MeshLambertMaterial;
  const fieldMap = groundM.map;
  let iceMap: THREE.Texture | undefined;
  // the moon: craters, as soft painted discs lying on the ground
  const cc = document.createElement('canvas'); cc.width = cc.height = 128; const cg = cc.getContext('2d')!, rg = (r0: number, r1: number, stops: [number, string][]) => { const q = cg.createRadialGradient(64, 64, r0, 64, 64, r1); for (const [k, c] of stops) q.addColorStop(k, c); cg.fillStyle = q; cg.fillRect(0, 0, 128, 128); };
  rg(0, 64, [[0, 'rgba(80,84,98,.38)'], [0.55, 'rgba(96,100,114,.32)'], [0.72, 'rgba(255,255,255,.75)'], [0.86, 'rgba(255,255,255,.25)'], [1, 'rgba(255,255,255,0)']]);
  const craterAt: [number, number, number][] = []; for (let i = 0; i < 26; i++) { const a = (i * 2.4) % 6.28 - 3.14, r = 24 + ((i * 47) % 96), x = Math.sin(a * 0.42) * r, z = -Math.cos(a * 0.42) * r; if (Math.hypot(x - pen.x, z - pen.z) > 12 && !FIELD.cover.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 7)) craterAt.push([x, z, 2.2 + ((i * 13) % 7) * 0.9]); }
  const craters = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cc), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), craterAt.length);
  (craters.material as THREE.MeshLambertMaterial).map!.colorSpace = THREE.SRGBColorSpace; craterAt.forEach(([x, z, r], i) => craters.setMatrixAt(i, M.compose(P.set(x, groundY(x, z) + 0.06, z), Q.identity(), S.set(r * 1.3, 1, r)))); craters.receiveShadow = true; craters.frustumCulled = false; scene.add(craters);
  // Haunted Swamp puddles
  const ic = document.createElement('canvas'); ic.width = ic.height = 128; const ig = ic.getContext('2d')!;
  const igrd = ig.createRadialGradient(64, 64, 6, 64, 64, 62);
  igrd.addColorStop(0, 'rgba(215,248,255,.55)'); igrd.addColorStop(0.55, 'rgba(130,218,242,.38)'); igrd.addColorStop(0.82, 'rgba(225,250,255,.52)'); igrd.addColorStop(1, 'rgba(200,240,255,0)');
  ig.fillStyle = igrd; ig.fillRect(0, 0, 128, 128);
  ig.strokeStyle = 'rgba(245,253,255,.52)'; ig.lineWidth = 1.6; ig.beginPath(); ig.moveTo(34, 48); ig.lineTo(66, 62); ig.lineTo(94, 52); ig.moveTo(66, 62); ig.lineTo(74, 92); ig.stroke();
  const puddleAt: [number, number, number, number][] = [];
  for (let i = 0; i < 24; i++) { const a = (i * 2.2) % 6.28 - 3.14, r = 20 + ((i * 43) % 95), x = Math.sin(a * 0.45) * r, z = -Math.cos(a * 0.45) * r; if (Math.hypot(x - pen.x, z - pen.z) > 10) puddleAt.push([x, z, 3.2 + ((i * 11) % 6) * 1.2, i * 0.9]); }
  const puddles = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ map: new THREE.CanvasTexture(ic), color: 0x3b485a, specular: 0xffffff, shininess: 110, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), puddleAt.length);
  (puddles.material as THREE.MeshPhongMaterial).map!.colorSpace = THREE.SRGBColorSpace; puddleAt.forEach(([x, z, r, yaw], i) => puddles.setMatrixAt(i, M.compose(P.set(x, groundY(x, z) + 0.06, z), Q.setFromEuler(E.set(0, yaw, 0)), S.set(r * 1.4, 1, r)))); puddles.receiveShadow = true; puddles.frustumCulled = false; scene.add(puddles);
  // Frozen Bay: gentle falling snow (one points object, cycling cleanly above the field)
  const snowN = 180, sp: number[] = [], ss: number[] = [];
  for (let i = 0; i < snowN; i++) { sp.push(((i * 73) % 120) - 60, ((i * 19) % 36), -6 - ((i * 59) % 108)); ss.push((i * 0.618) % 1); }
  const snowG = new THREE.BufferGeometry(); snowG.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); snowG.setAttribute('seed', new THREE.Float32BufferAttribute(ss, 1));
  const snowT = { value: 0 }, snow = new THREE.Points(snowG, new THREE.ShaderMaterial({ uniforms: { t: snowT }, transparent: true, depthWrite: false,
    vertexShader: 'attribute float seed; uniform float t; void main(){ vec3 p = position; p.y = mod(p.y - t*(3.2+seed*2.2), 36.); p.x += sin(t*.8+seed*40.)*2.4; p.z += cos(t*.6+seed*25.)*1.2; vec4 v = modelViewMatrix*vec4(p,1.); gl_PointSize = clamp(240./-v.z, 2., 8.); gl_Position = projectionMatrix*v; }',
    fragmentShader: 'void main(){ float r = length(gl_PointCoord-.5); gl_FragColor = vec4(vec3(.94,.98,1.), smoothstep(.5,.12,r)*.82); }' }));
  snow.frustumCulled = false; scene.add(snow);
  // Dino Valley: warm volcanic embers drifting upward across the jungle
  const embN = 90, ep: number[] = [], es: number[] = [];
  for (let i = 0; i < embN; i++) { ep.push(((i * 67) % 116) - 58, ((i * 23) % 30), -10 - ((i * 53) % 110)); es.push((i * 0.618) % 1); }
  const embG = new THREE.BufferGeometry(); embG.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3)); embG.setAttribute('seed', new THREE.Float32BufferAttribute(es, 1));
  const embT = { value: 0 }, embers = new THREE.Points(embG, new THREE.ShaderMaterial({ uniforms: { t: embT }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float seed; uniform float t; varying float k; void main(){ vec3 p = position; p.y = mod(p.y + t*(2.4+seed*2.2), 32.); p.x += sin(t*1.1+seed*33.)*3.; k = .55+.45*sin(t*4.+seed*29.); vec4 v = modelViewMatrix*vec4(p,1.); gl_PointSize = clamp(320./-v.z, 2.5, 9.); gl_Position = projectionMatrix*v; }',
    fragmentShader: 'varying float k; void main(){ float r = length(gl_PointCoord-.5); gl_FragColor = vec4(vec3(1.,.55,.15)*k*smoothstep(.5,.05,r)*1.8, 1.); }' }));
  embers.frustumCulled = false; scene.add(embers);

  const cloudG = new THREE.SphereGeometry(1, 10, 7), cloudM = new THREE.ShaderMaterial({ fog: false, vertexShader: 'varying float h; void main(){ h = normal.y; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying float h; void main(){ gl_FragColor = vec4(mix(vec3(.78,.86,.93), vec3(1.), smoothstep(-.6,.5,h)),1.); }' });
  const puffs: [number, number, number, number][] = []; for (let i = 0; i < 9; i++) { const x = -165 + i * 41, y = 74 + (i * 37) % 30, z = -205 - ((i * 53) % 40), s = 1 + ((i * 7) % 5) * 0.22; for (const [dx, dy, r0] of [[0, 0, 5], [5.4, -0.9, 3.7], [-5.2, -1.1, 3.4], [1.6, 2.1, 3.8], [-9, -1.8, 2], [9.4, -1.7, 2.1]]) puffs.push([x + dx * s, y + dy * s, z, r0 * s]); }
  const clouds = new THREE.InstancedMesh(cloudG, cloudM, puffs.length); puffs.forEach(([x, y, z, s], i) => clouds.setMatrixAt(i, M.compose(P.set(x, y, z), Q.identity(), S.set(s * 1.15, s * 0.72, s)))); clouds.frustumCulled = false; clouds.renderOrder = -1.5; scene.add(clouds);

  // fireflies: one points object, each blinking on its own beat, drifting a little
  const flyN = 60, fp: number[] = [], seed: number[] = []; for (let i = 0; i < flyN; i++) { const a = ((i * 137.5) % 360) * 0.0175, r = 9 + ((i * 53) % 60), x = Math.sin(a) * r * 0.9, z = -8 - Math.abs(Math.cos(a)) * r; fp.push(x, groundY(x, z) + 0.6 + ((i * 29) % 17) / 10, z); seed.push((i * 0.618) % 1); }
  const flyG = new THREE.BufferGeometry(); flyG.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); flyG.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
  const flyT = { value: 0 }, flies = new THREE.Points(flyG, new THREE.ShaderMaterial({ uniforms: { t: flyT }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float seed; uniform float t; varying float k; void main(){ vec3 p = position + vec3(sin(t*.7+seed*40.), sin(t*1.1+seed*17.)*.5, cos(t*.6+seed*23.)); k = pow(max(0., sin(t*(1.3+seed)+seed*31.)), 6.); vec4 v = modelViewMatrix*vec4(p,1.); gl_PointSize = 520./-v.z; gl_Position = projectionMatrix*v; }',
    fragmentShader: 'varying float k; void main(){ float r = length(gl_PointCoord-.5); gl_FragColor = vec4(vec3(1.,.9,.35)*k*smoothstep(.5,.0,r)*2., 1.); }' }));
  flies.frustumCulled = false; scene.add(flies);

  const tint = new THREE.Color(), tintRed = new THREE.Color(1.05, 0.72, 0.62); let now = look, panic = 0, fogK = 0;
  const swap = (url: string): Promise<boolean> => !back ? Promise.resolve(false) : new THREE.TextureLoader().loadAsync(url).then((map) => { const old = back.material.map!; map.colorSpace = old.colorSpace; map.wrapS = old.wrapS; map.anisotropy = old.anisotropy; map.repeat.copy(old.repeat); map.offset.copy(old.offset); back.material.map = map; back.material.needsUpdate = true; old.dispose(); return true; }).catch(() => false);
  // Haunted Swamp's fog banks: at full strength nothing past ~30 m shows, and a veil of the fog's colour hides the painting and sky behind
  const veil = new THREE.Mesh(new THREE.SphereGeometry(140, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  veil.material.color = fog.color; veil.position.copy(EYE); veil.renderOrder = -0.5; veil.visible = false; scene.add(veil);
  const applyFog = () => { fog.near = THREE.MathUtils.lerp(now.fog.near, 4, fogK); fog.far = THREE.MathUtils.lerp(now.fog.far, 30, fogK); veil.visible = fogK > 0.001; veil.material.opacity = Math.min(0.9, fogK * 1.1); fadeGlows(fogK); };
  const setFogWave = (k: number) => { fogK = k; applyFog(); };
  const setPanic = (k: number) => { panic = red.value = k; fog.color.lerpColors(day, warm, k); hemi.color.lerpColors(hemiDay, hemiRed, k); back?.material.color.lerpColors(tint, tintRed, k); };
  const dress = (l: Look) => {
    now = l; fogK = 0; lo.value.set(...l.sky.low); hi.value.set(...l.sky.high); night.value = l.sky.night ? 1 : 0; day.setHex(l.fog.color); applyFog();
    hemiDay.setHex(l.hemi.sky); hemi.groundColor.setHex(l.hemi.ground); hemi.intensity = l.hemi.power; sun.color.setHex(l.sun.color); sun.intensity = l.sun.power; tint.setRGB(...l.tint);
    groundM.color.setRGB(...l.ground); grass.mat.color.setRGB(...l.grass); mat.color.setRGB(...l.props);
    yard.material.map = l.ice ? (snowFloor ??= penFloor(pen.hw / pen.hd, true)) : dirt;
    if (l.ice) yard.material.color.setRGB(0.94, 0.9, 0.82); else yard.material.color.setRGB(...l.props);
    clouds.visible = l.clouds; flies.visible = l.fireflies; barnLights.visible = !!l.barnLights; embers.visible = !!l.embers;
    const moon = !!l.moon, ice = !!l.ice, city = !!l.city, swamp = !!l.swamp, bare = moon || ice || swamp;
    earth.value = moon ? 1 : 0; domes.visible = rims.visible = craters.visible = moon;
    // The lake follows every triangle of the rolling field, so no flat decals can sink into it.
    groundM.map = ice ? (iceMap ??= lakeIce()) : fieldMap;
    puddles.visible = swamp;
    if (ice && !igloos) {
      igloos = place(iglooGeometry(), IGLOOS.map(([x, z, s, yaw]) => ({ x, y: groundY(x, z), z, s, yaw })));
    }
    if (igloos) igloos.visible = ice;
    const sav = !!l.savanna;
    if (sav && !acacias) { // the field's trees in the same spots, plus a ring along the rim where the far trees stand
      const ring = [-66, -58, -44, -37, -27, -15, -4, 3, 13, 30, 37, 45, 55, 63].map((d, i) => { const a = THREE.MathUtils.degToRad(d), r = 128 + ((i * 37) % 17), x = Math.sin(a) * r, z = -Math.cos(a) * r; return { x, y: groundY(x, z) - 0.1, z, yaw: i, s: 0.8 + ((i * 7) % 5) * 0.1 }; });
      acacias = place(acaciaGeometry(), [...FIELD.cover.map(([x, z, s], i) => ({ x, y: groundY(x, z) - 0.1, z, s, yaw: i * 1.7 })), ...ring]);
    }
    if (acacias) acacias.visible = sav;
    if (city && !park) { // Runaway City's park: plaza and paths, the fountain, benches, lamps and flower beds
      const group = new THREE.Group(), keep = (m: THREE.InstancedMesh | null) => { if (m) { scene.remove(m); group.add(m); } }, spots = parkSpots(), fy = groundY(FOUNTAIN.x, FOUNTAIN.z);
      keep(place(plazaGeometry(), [{ x: 0, y: 0, z: 0 }])); keep(place(fountainGeometry(), [{ x: FOUNTAIN.x, y: fy, z: FOUNTAIN.z }]));
      keep(place(benchGeometry(), spots.benches.map((b) => ({ ...b, y: groundY(b.x, b.z) + 0.28 })))); keep(place(lampGeometry(), spots.lamps.map((l) => ({ ...l, y: groundY(l.x, l.z) + 0.25 }))));
      keep(place(bedGeometry(), spots.beds.map((b, i) => ({ ...b, y: groundY(b.x, b.z), yaw: i }))));
      const water = fountainWater(); group.add(water.group); scene.add(group); park = { group, update: water.update };
    }
    if (park) park.group.visible = city;
    if (trees) trees.visible = !ice && !sav;
    grass.flowers.visible = !sav;
    snow.visible = ice; if (far) far.visible = !moon && !city && !ice && !sav;
    if (barn) barn.visible = !city && !ice && !sav;
    if (hay) hay.visible = !city && !ice && !sav; // the rear bales intersect the igloos
    grass.mat.visible = !bare; if (groundM.vertexColors === bare) { groundM.vertexColors = !bare; groundM.needsUpdate = true; } setPanic(panic);
  };
  dress(look);
  const low = () => { void swap(`${ART}${now.backdrop}-low.webp`); };
  return { sun, low, blocked: (p) => blocked(p, !!now.ice, !!now.savanna, !!now.city), thin: grass.thin, get look() { return now; }, update(t) { grass.time.value = t; clouds.position.x = Math.sin(t * 0.01) * 25; flyT.value = t; snowT.value = t; embT.value = t; if (park?.group.visible) park.update(t); }, setPanic, setFogWave,
    async setLook(l) { if (l.backdrop !== now.backdrop && !(await swap(bgUrl(l.backdrop)))) return false; dress(l); return true; } };
}
