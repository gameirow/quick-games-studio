import * as THREE from 'three';

/** Real surfaces shared by every part: rubber, candy, eggshell, gold, toffee, wood, brass, chrome, pearl, velvet and water. Each is made once. */
const TAU = Math.PI * 2;
/** A soft studio for shiny things to reflect: a warm floor, a pale sky and two bright windows. */
let studio: THREE.Texture | null = null;
export function env(): THREE.Texture {
  if (studio) return studio;
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d')!, sky = g.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, '#fff8ec'); sky.addColorStop(0.45, '#cfd8e2'); sky.addColorStop(0.55, '#8a6a4a'); sky.addColorStop(1, '#3a2a1c'); g.fillStyle = sky; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#ffffff'; g.fillRect(40, 22, 34, 30); g.fillRect(150, 30, 52, 18); g.fillStyle = '#ffe2b0'; g.fillRect(212, 8, 20, 50);
  studio = new THREE.CanvasTexture(c); studio.mapping = THREE.EquirectangularReflectionMapping; studio.colorSpace = THREE.SRGBColorSpace; return studio;
}
export function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, wrap = true): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

const made = new Map<string, THREE.Material>();
export const once = <M extends THREE.Material>(key: string, make: () => M): M => (made.get(key) ?? made.set(key, make()).get(key)) as M;
/** Rubber: a soft sheen, never plastic-bright. */
export const rubber = (hex: number) => once(`rubber${hex}`, () => new THREE.MeshPhysicalMaterial({ color: hex, roughness: 0.48, clearcoat: 0.35, clearcoatRoughness: 0.35, envMap: env(), envMapIntensity: 0.55, vertexColors: true, side: THREE.DoubleSide }));
/** Hard peppermint candy: crisp red and white swirls under a glassy coat. */
export const candy = () => once('candy', () => new THREE.MeshPhysicalMaterial({ map: canvas(256, 256, (g) => { g.fillStyle = '#fbf6ee'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#d81f2a'; for (let i = -2; i < 10; i++) { g.beginPath(); g.moveTo(i * 32, 256); g.lineTo(i * 32 + 16, 256); g.lineTo(i * 32 + 16 + 128, 0); g.lineTo(i * 32 + 128, 0); g.fill(); } }), roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06, envMap: env(), envMapIntensity: 1, vertexColors: true, side: THREE.DoubleSide }));
/** Eggshell: chalky cream with little brown freckles. */
export const egg = () => once('egg', () => new THREE.MeshStandardMaterial({ map: canvas(256, 128, (g) => { g.fillStyle = '#f4e6c9'; g.fillRect(0, 0, 256, 128); for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${120 + Math.random() * 40},${70 + Math.random() * 30},40,${0.25 + Math.random() * 0.45})`; g.beginPath(); g.arc(Math.random() * 256, Math.random() * 128, 0.6 + Math.random() * 1.8, 0, TAU); g.fill(); } }), roughness: 0.82, envMap: env(), envMapIntensity: 0.3, vertexColors: true, side: THREE.DoubleSide }));
/** Polished gold. */
export const gold = () => once('gold', () => new THREE.MeshStandardMaterial({ color: 0xf3c24a, metalness: 1, roughness: 0.22, envMap: env(), envMapIntensity: 1.25, vertexColors: true, side: THREE.DoubleSide }));
/** Wet toffee: deep caramel, very glossy. */
export const toffee = () => once('toffee', () => new THREE.MeshPhysicalMaterial({ color: 0x7a3c0e, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.04, envMap: env(), envMapIntensity: 1.1, sheen: 0.6, sheenColor: 0xd88a3a, sheenRoughness: 0.4, vertexColors: true, side: THREE.DoubleSide }));
export const ruby = () => once('ruby', () => new THREE.MeshPhysicalMaterial({ color: 0xc8102e, roughness: 0.08, clearcoat: 1, envMap: env(), envMapIntensity: 1.4 }));
/** Varnished wood with grain running along the stick. */
export const wood = () => once('wood', () => new THREE.MeshStandardMaterial({ map: canvas(64, 256, (g) => { g.fillStyle = '#b77a43'; g.fillRect(0, 0, 64, 256); for (let i = 0; i < 26; i++) { const x = Math.random() * 64, w = 0.6 + Math.random() * 2.2; g.strokeStyle = `rgba(${90 + Math.random() * 30},${50 + Math.random() * 20},22,${0.25 + Math.random() * 0.4})`; g.lineWidth = w; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= 256; y += 16) g.lineTo(x + Math.sin(y * 0.05 + i) * 2.5, y); g.stroke(); } }), roughness: 0.5, envMap: env(), envMapIntensity: 0.35 }));

/** Polished brass, a touch warm. Vertex colours darken the insides of bells and tubes. */
export const brass = () => once('brass', () => new THREE.MeshStandardMaterial({ color: 0xf2c868, metalness: 1, roughness: 0.25, envMap: env(), envMapIntensity: 1.2, vertexColors: true, side: THREE.DoubleSide }));
/** Bright steel, for rods and screws. */
export const chrome = () => once('chrome', () => new THREE.MeshStandardMaterial({ color: 0xe4e8ec, metalness: 1, roughness: 0.14, envMap: env(), envMapIntensity: 1.3 }));
/** Mother-of-pearl, for valve buttons: creamy with a rainbow sheen. */
export const pearl = () => once('pearl', () => new THREE.MeshPhysicalMaterial({ color: 0xf6efe2, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.8, iridescenceIOR: 1.6, envMap: env(), envMapIntensity: 0.9 }));
/** Dark varnished hardwood, for handles: deep red-brown with a glossy coat. */
export const varnish = () => once('varnish', () => new THREE.MeshPhysicalMaterial({ map: canvas(64, 256, (g) => { g.fillStyle = '#7a3e1e'; g.fillRect(0, 0, 64, 256); for (let i = 0; i < 30; i++) { const x = Math.random() * 64; g.strokeStyle = `rgba(${50 + Math.random() * 30},${20 + Math.random() * 14},10,${0.3 + Math.random() * 0.4})`; g.lineWidth = 0.6 + Math.random() * 2; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= 256; y += 16) g.lineTo(x + Math.sin(y * 0.04 + i) * 2, y); g.stroke(); } }), roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.15, envMap: env(), envMapIntensity: 0.6 }));
/** Candy cane: the peppermint stripes, wound tighter, for barrels. */
export const cane = () => once('cane', () => { const m = (candy() as THREE.MeshPhysicalMaterial).clone(); m.map = m.map!.clone(); m.map.repeat.set(1, 0.7); m.map.needsUpdate = true; return m; });
/** Glossy red lacquer, like a candy-apple shell. */
export const lacquer = () => once('lacquer', () => new THREE.MeshPhysicalMaterial({ color: 0xc8141e, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06, envMap: env(), envMapIntensity: 0.8 }));
/** Clear glass: mostly see-through, with bright reflections. */
export const glass = () => once('glass', () => new THREE.MeshPhysicalMaterial({ color: 0xe8f6ff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, envMap: env(), envMapIntensity: 2, depthWrite: false, side: THREE.DoubleSide }));
/** Gumballs: each ball carries its own colour on its vertices. */
export const gumball = () => once('gumball', () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.12, envMap: env(), envMapIntensity: 0.7 }));
/** Twisted black licorice: the twist is a darker spiral. */
export const licorice = () => once('licorice', () => new THREE.MeshPhysicalMaterial({ map: canvas(64, 64, (g) => { g.fillStyle = '#2a1a1e'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#0c0608'; g.lineWidth = 9; for (let x = -64; x < 128; x += 21) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 64, 64); g.stroke(); } }), roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.2, envMap: env(), envMapIntensity: 0.6 }));
/** Crimson velvet, for a padded seat: a soft pile that catches the light at its edges, mottled where it has been sat on. */
export const plush = () => once('plush', () => new THREE.MeshPhysicalMaterial({ color: 0xd42a3e, map: canvas(128, 128, (g) => { g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 90; i++) { const v = 150 + Math.random() * 105 | 0, x = Math.random() * 128, y = Math.random() * 128, r = 3 + Math.random() * 10; for (const [dx, dy] of [[0, 0], [128, 0], [-128, 0], [0, 128], [0, -128]]) { const grd = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); grd.addColorStop(0, `rgba(${v},${v},${v},0.5)`); grd.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = grd; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } } }), roughness: 0.78, sheen: 1, sheenColor: 0xff8a8a, sheenRoughness: 0.42, envMap: env(), envMapIntensity: 0.3 }));
/** Clear toilet water: bright aqua over the dark bowl, with faint rings rippling out. */
export const water = () => once('water', () => new THREE.MeshPhysicalMaterial({ map: canvas(128, 128, (g) => { const grd = g.createRadialGradient(58, 54, 4, 64, 64, 66); grd.addColorStop(0, '#d8fbff'); grd.addColorStop(0.45, '#8fe4f6'); grd.addColorStop(0.8, '#3fb4d8'); grd.addColorStop(1, '#1c6f96'); g.fillStyle = grd; g.fillRect(0, 0, 128, 128); }, false), roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.86, envMap: env(), envMapIntensity: 1.5, bumpScale: 0.5, bumpMap: canvas(128, 128, (g) => { const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 40; i++) grd.addColorStop(i / 40, `hsl(0,0%,${50 + 30 * Math.sin((i / 40) * Math.PI * 7) * (1 - i / 40)}%)`); g.fillStyle = grd; g.fillRect(0, 0, 128, 128); }, false) }));
/** Dark gunmetal, for frames. */
export const gunmetal = () => once('gunmetal', () => new THREE.MeshStandardMaterial({ color: 0x45484e, metalness: 0.7, roughness: 0.42, envMap: env(), envMapIntensity: 0.8, vertexColors: true }));
/** Toy-red painted enamel, for Old Red's body and grip frame. */
export const enamel = () => once('enamel', () => new THREE.MeshPhysicalMaterial({ color: 0xd83224, roughness: 0.34, clearcoat: 0.72, clearcoatRoughness: 0.16, envMap: env(), envMapIntensity: 0.75, vertexColors: true, side: THREE.DoubleSide }));
/** Brushed steel / galvanized aluminum, for nozzles, sights, and milk-can rims. */
export const steel = () => once('steel', () => new THREE.MeshStandardMaterial({
  color: 0xc2cbd4, metalness: 0.78, roughness: 0.3, envMap: env(), envMapIntensity: 1.15, vertexColors: true, side: THREE.DoubleSide,
  map: canvas(128, 128, (g) => {
    g.fillStyle = '#dfe5eb'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 160; i++) { const y = Math.random() * 128, v = 195 + (Math.random() * 50 | 0); g.strokeStyle = `rgba(${v},${v + 2},${v + 5},0.35)`; g.lineWidth = 0.8 + Math.random() * 1.4; g.beginPath(); g.moveTo(0, y); g.lineTo(128, y + (Math.random() - 0.5) * 3); g.stroke(); }
  }),
}));
/** Dented brushed milk can with painted black cow spots (shiny steel, matte spots). */
export const milkCan = () => once('milkCan', () => {
  const spots: [number, number, number, number, number][] = [
    [95, 115, 62, 48, 0.25], [140, 130, 38, 30, -0.35], [56, 132, 32, 26, 0.2],
    [285, 195, 76, 58, -0.2], [344, 168, 46, 36, 0.45], [242, 224, 42, 32, 0.12],
    [435, 105, 64, 48, 0.35], [482, 132, 42, 34, -0.25], [398, 128, 34, 26, 0.2],
    [160, 325, 72, 54, -0.3], [214, 300, 42, 34, 0.38], [122, 355, 36, 26, 0.1],
    [372, 360, 66, 52, 0.22], [422, 390, 44, 34, -0.45], [332, 380, 32, 26, 0.3],
    [70, 445, 54, 42, -0.2], [116, 462, 36, 28, 0.4],
  ];
  const drawSpots = (g: CanvasRenderingContext2D, fill: string) => {
    g.fillStyle = fill;
    for (const [x, y, rx, ry, a] of spots) for (const dx of [0, 512, -512]) for (const dy of [0, 512, -512]) {
      g.save(); g.translate(x + dx, y + dy); g.rotate(a); g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill(); g.restore();
    }
  };
  const map = canvas(512, 512, (g) => {
    g.fillStyle = '#dce3ea'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 420; i++) { const y = Math.random() * 512, v = 185 + (Math.random() * 58 | 0); g.strokeStyle = `rgba(${v},${v + 3},${v + 6},0.32)`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    // subtle warm wear/rust scuffs near the front weld seam
    for (const [x, y, r] of [[210, 62, 14], [375, 250, 11], [70, 240, 10], [450, 310, 12]]) { const grd = g.createRadialGradient(x, y, 1, x, y, r); grd.addColorStop(0, 'rgba(138,88,46,0.65)'); grd.addColorStop(1, 'rgba(138,88,46,0)'); g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2); }
    drawSpots(g, '#201f22');
  });
  const rough = canvas(512, 512, (g) => { g.fillStyle = '#4a4a4a'; g.fillRect(0, 0, 512, 512); drawSpots(g, '#b8b8b8'); });
  rough.colorSpace = THREE.NoColorSpace;
  return new THREE.MeshStandardMaterial({ map, roughnessMap: rough, metalness: 0.72, roughness: 1, envMap: env(), envMapIntensity: 1.15, vertexColors: true, side: THREE.DoubleSide });
});
/** Rubber-chicken yellow skin with soft pebbled dimples and subtle feather scallops. */
export const chickenSkin = () => once('chickenSkin', () => new THREE.MeshPhysicalMaterial({
  color: 0xf9cc2c, roughness: 0.44, clearcoat: 0.34, clearcoatRoughness: 0.32, envMap: env(), envMapIntensity: 0.55, vertexColors: true, side: THREE.DoubleSide,
  map: canvas(256, 256, (g) => {
    g.fillStyle = '#f8d240'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(205, 132, 18, 0.28)'; g.lineWidth = 2.4;
    for (let row = 0; row < 12; row++) for (let col = 0; col < 10; col++) {
      const cx = (col + (row % 2) * 0.5) * 26, cy = row * 22;
      g.beginPath(); g.arc(cx, cy, 11, 0.2, Math.PI - 0.2); g.stroke();
    }
  }),
  bumpScale: 0.008,
  bumpMap: canvas(128, 128, (g) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 220; i++) { const x = Math.random() * 128, y = Math.random() * 128, r = 1.6 + Math.random() * 2.4; g.fillStyle = i % 2 ? '#9c9c9c' : '#646464'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  }),
}));
/** Rubber-chicken crimson comb & wattle. */
export const combRed = () => once('combRed', () => new THREE.MeshPhysicalMaterial({ color: 0xd92e24, roughness: 0.4, clearcoat: 0.42, clearcoatRoughness: 0.25, envMap: env(), envMapIntensity: 0.55, vertexColors: true, side: THREE.DoubleSide }));
/** Rubber-chicken orange beak & dangling feet. */
export const beakOrange = () => once('beakOrange', () => new THREE.MeshPhysicalMaterial({ color: 0xf08c20, roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.22, envMap: env(), envMapIntensity: 0.6, vertexColors: true, side: THREE.DoubleSide }));
/** Glossy cartoon sclera & pupil for the chicken's shocked eyes. */
export const eyeWhite = () => once('eyeWhite', () => new THREE.MeshPhysicalMaterial({ color: 0xfcfaf4, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06, envMap: env(), envMapIntensity: 0.9, vertexColors: true }));
export const eyePupil = () => once('eyePupil', () => new THREE.MeshPhysicalMaterial({ color: 0x161010, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.04, envMap: env(), envMapIntensity: 1.1, vertexColors: true }));
