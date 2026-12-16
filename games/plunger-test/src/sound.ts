/** Throwaway synth: every sound is rendered once into a buffer, then played back. */
const SR = 32000, TAU = Math.PI * 2;
const noise = () => Math.random() * 2 - 1;
type Gen = (d: Float32Array) => void;

function resonate(src: Float32Array, out: Float32Array, f: (t: number) => number, bw: number, gain: number) {
  let y1 = 0, y2 = 0; const r = Math.exp((-Math.PI * bw) / SR);
  for (let i = 0; i < src.length; i++) {
    const y = src[i] * (1 - r) + 2 * r * Math.cos((TAU * f(i / SR)) / SR) * y1 - r * r * y2;
    y2 = y1; y1 = y; out[i] += y * gain;
  }
}
/** Buzzy vocal cords through three gliding vowel formants. */
function voice(pitch: (t: number, k: number) => number, a: number[], b: number[], dur: number, breath = 0.12): Gen {
  return (d) => {
    const s = new Float32Array(d.length); let ph = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / SR, k = t / dur; ph += pitch(t, k) / SR; const q = ph % 1;
      s[i] = ((q < 0.6 ? Math.sin((q / 0.6) * Math.PI) ** 2 * (1 - q) : 0) - 0.22 + noise() * breath) * Math.min(1, t / 0.02) * Math.min(1, Math.max(0, (1 - k) / 0.25));
    }
    [0, 1, 2].forEach((n) => resonate(s, d, (t) => a[n] + (b[n] - a[n]) * Math.min(1, t / dur), [90, 120, 190][n], [5, 3.4, 1.8][n]));
  };
}
const tone = (f: (t: number) => number, env: (t: number) => number, shape = 1): Gen => (d) => {
  let ph = 0;
  for (let i = 0; i < d.length; i++) { const t = i / SR; ph += f(t) / SR; d[i] += Math.tanh(Math.sin(TAU * ph) * shape) * env(t); }
};
const hiss = (cut: (t: number) => number, env: (t: number) => number): Gen => (d) => {
  let y = 0;
  for (let i = 0; i < d.length; i++) { const t = i / SR; y += (noise() - y) * (1 - Math.exp((-TAU * cut(t)) / SR)); d[i] += y * env(t); }
};
const mix = (...g: Gen[]): Gen => (d) => g.forEach((x) => x(d));
const ex = (tau: number) => (t: number) => Math.exp(-t / tau);

const R: Record<string, [number, Gen, number]> = {
  thoomp: [0.3, mix(tone((t) => 90 + 260 * Math.exp(-t / 0.03), ex(0.07), 2), hiss(() => 1800, ex(0.05))), 0.7],
  stick: [0.28, mix(tone((t) => 260 + 900 * t * 4, (t) => (t < 0.09 ? t / 0.09 : Math.exp(-(t - 0.09) / 0.015)), 1.5), hiss(() => 2500, (t) => (t > 0.085 && t < 0.11 ? 1.4 : 0))), 0.75],
  pop: [0.16, tone((t) => 380 + 1500 * t * 5, ex(0.03), 1.4), 0.6],
  miss: [0.22, tone((t) => 240 - 500 * t, ex(0.06), 2), 0.45],
  creak: [0.4, (d) => { let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / SR; ph += (60 + 420 * t * t * 6) / SR; d[i] = ((ph % 1) * 2 - 1) * Math.min(1, t / 0.05) * (t < 0.36 ? 1 : 0); } const s = d.slice(); d.fill(0); resonate(s, d, (t) => 500 + 1900 * t, 130, 4); }, 0.45],
  twang: [0.75, tone((t) => 130 * (1 + 0.28 * Math.sin(TAU * 15 * t) * Math.exp(-t / 0.22)) + 180 * Math.exp(-t / 0.05), ex(0.2), 3), 0.7],
  tug: [0.22, mix(tone((t) => 190 - 300 * t, ex(0.05), 2.5), hiss((t) => 900 + 5000 * t, ex(0.07))), 0.6],
  whistle: [1.5, tone((t) => 1500 - 560 * t + 30 * Math.sin(TAU * 7 * t), (t) => Math.min(1, t / 0.1) * Math.min(1, (1.5 - t) / 0.1) * 0.5), 0.2],
  thud: [0.4, mix(tone((t) => 45 + 120 * Math.exp(-t / 0.03), ex(0.1), 2.2), hiss(() => 700, ex(0.06))), 0.95],
  splat: [0.35, mix(hiss((t) => 3200 * Math.exp(-t / 0.06) + 300, ex(0.07)), tone((t) => 160 - 260 * t, ex(0.05), 2)), 0.9],
  squeak: [0.75, tone((t) => 900 + 260 * Math.sin(TAU * 5 * t) - 300 * t, (t) => Math.min(1, t / 0.05) * Math.max(0, 1 - t / 0.75) * (0.6 + 0.4 * Math.sin(TAU * 31 * t)), 1.5), 0.28],
  dig: [0.3, hiss((t) => 500 + 900 * Math.sin(Math.PI * Math.min(1, t / 0.3)), (t) => Math.sin(Math.PI * Math.min(1, t / 0.3))), 0.5],
  cow: [1.0, voice((_t, k) => 125 + 45 * Math.sin(Math.PI * k), [300, 700, 2300], [620, 1050, 2400], 1.0), 0.7],
  cowPanic: [1.3, voice((t, k) => 190 + 190 * Math.sin(Math.PI * Math.min(1, k * 1.2)) + 12 * Math.sin(TAU * 8 * t), [380, 900, 2300], [800, 1250, 2600], 1.3), 0.75],
  chicken: [0.4, voice((_t, k) => 420 + 330 * (k > 0.4 ? 1 : 0.25), [800, 1500, 3000], [950, 1900, 3200], 0.4, 0.3), 0.55],
  chickenPanic: [1.1, voice((t) => 620 + 240 * Math.abs(Math.sin(TAU * 3.6 * t)), [800, 1500, 3000], [1000, 1950, 3300], 1.1, 0.3), 0.6],
  giraffe: [0.7, voice((t) => 210 + 20 * Math.sin(TAU * 9 * t), [500, 1000, 2400], [420, 900, 2300], 0.7, 0.2), 0.5],
  giraffePanic: [1.5, voice((t, k) => 330 + 260 * Math.sin(Math.PI * Math.min(1, k * 1.1)) + 26 * Math.sin(TAU * 7 * t), [730, 1150, 2500], [880, 1400, 2800], 1.5), 0.7],
};
Object.assign(R, {
  pig: [0.35, voice((t) => 190 + 60 * Math.sin(TAU * 24 * t), [400, 1100, 2500], [600, 1500, 2700], 0.35, 0.5), 0.6],
  pigPanic: [1.1, voice((t, k) => 560 + 420 * Math.sin(Math.PI * k) + 40 * Math.sin(TAU * 13 * t), [900, 1900, 3100], [1100, 2300, 3300], 1.1, 0.25), 0.6],
  skunk: [0.4, voice((t) => 420 + 70 * Math.floor(t * 12) % 190, [600, 1300, 2700], [700, 1500, 2800], 0.4, 0.2), 0.5],
  skunkPanic: [0.8, voice((t) => 400 + 160 * ((t * 7) % 1), [600, 1300, 2700], [800, 1600, 2800], 0.8, 0.2), 0.6],
  goat: [0.7, voice((t) => 300 + 34 * Math.sin(TAU * 11 * t), [620, 1500, 2600], [700, 1650, 2700], 0.7, 0.15), 0.6],
  goatPanic: [1.3, voice((t, k) => 420 + 220 * Math.sin(Math.PI * k) + 60 * Math.sin(TAU * 10 * t), [780, 1600, 2700], [950, 1800, 2900], 1.3, 0.15), 0.7],
  bull: [0.9, voice((t) => 85 + 10 * Math.sin(TAU * 6 * t), [300, 700, 2200], [450, 850, 2300], 0.9, 0.5), 0.8],
  bullPanic: [1.2, voice((_t, k) => 110 + 70 * Math.sin(Math.PI * k), [380, 800, 2200], [600, 1000, 2400], 1.2, 0.4), 0.85],
  wrong: [0.5, (d: Float32Array) => { let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const t = i / SR; a += (t < 0.2 ? 156 : 110) / SR; b += (t < 0.2 ? 165 : 117) / SR; d[i] = ((a % 1) + (b % 1) - 1) * (t < 0.17 || (t > 0.2 && t < 0.46) ? 1 : 0); } }, 0.4],
  ding: [0.5, tone(() => 784, ex(0.13)), 0.4],
  tick: [0.05, tone(() => 1900, ex(0.008)), 0.4], tock: [0.05, tone(() => 1400, ex(0.008)), 0.4],
  heart: [0.5, (d: Float32Array) => { let p = 0; for (let i = 0; i < d.length; i++) { const t = i / SR, u = t < 0.17 ? t : t - 0.17; p += (42 + 40 * Math.exp(-u / 0.02)) / SR; d[i] = Math.sin(TAU * p) * Math.exp(-u / 0.055) * (t < 0.17 ? 1 : 0.75); } }, 0.95],
  spray: [0.8, hiss((t: number) => 5200 - 3000 * t, (t: number) => Math.min(1, t / 0.03) * Math.max(0, 1 - t / 0.8)), 0.5],
  smash: [0.6, mix(hiss((t) => 4000 * Math.exp(-t / 0.1) + 200, ex(0.12)), tone((t) => 70 + 60 * Math.exp(-t / 0.03), ex(0.14), 3)), 0.95],
  gong: [1.4, (d: Float32Array) => { for (let i = 0; i < d.length; i++) { const t = i / SR; d[i] = [[196, 1], [277, 0.6], [392, 0.4], [587, 0.3]].reduce((v, [f, l]) => v + Math.sin(TAU * f * t) * l * Math.exp(-t / (0.5 * l + 0.1)), 0); } }, 0.6],
  bass: [0.22, tone(() => 98, ex(0.09), 2.2), 0.5],
  pluck: [0.3, (d: Float32Array) => { const n = Math.round(SR / 392), b = Array.from({ length: n }, noise); for (let i = 0; i < d.length; i++) { const k = i % n; d[i] = b[k]; b[k] = (b[k] + b[(k + 1) % n]) * 0.4965; } }, 0.45],
  hat: [0.05, hiss(() => 14000, ex(0.012)), 0.16], kick: [0.2, tone((t: number) => 48 + 120 * Math.exp(-t / 0.02), ex(0.07), 1.6), 0.6],
  snare: [0.14, mix(hiss(() => 7000, ex(0.04)), tone(() => 190, ex(0.03))), 0.3],
} satisfies Record<string, [number, Gen, number]>);

// ---------------------------------------------------------------- yank sounds: several takes per stage, so no two yanks in a row match
const sweep = (from: number, to: number, bw: number, src: (t: number) => number, env: (t: number) => number, dur: number): Gen => (d) => {
  const s = new Float32Array(d.length); for (let i = 0; i < d.length; i++) s[i] = src(i / SR) * env(i / SR); resonate(s, d, (t) => from + (to - from) * Math.min(1, t / dur), bw, 4);
};
/** Clicks that come faster and faster, like a winch. */
const ratchet = (r0: number, r1: number, dur: number) => (t: number) => { const n = r0 * t + ((r1 - r0) * t * t) / (2 * dur); return Math.exp(-(n % 1) * 9) * noise(); };
/** Evens out spiky sounds, which otherwise play far quieter than the rest. */
const squash = (g: Gen, k: number): Gen => (d) => { g(d); let m = 1e-6; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] = Math.tanh((d[i] / m) * k); };
const hold = (dur: number) => (t: number) => Math.min(1, t / 0.02) * Math.min(1, Math.max(0, (dur - t) / 0.03));
Object.assign(R, {
  // a tug that does not free it yet
  tugBoing: [0.45, tone((t) => 175 * (1 + 0.55 * Math.sin(TAU * 12 * t) * Math.exp(-t / 0.17)), ex(0.13), 2.2), 0.65],
  tugSquelch: [0.3, mix(sweep(350, 1700, 160, (t) => noise() * (0.4 + 0.6 * Math.abs(Math.sin(TAU * 17 * t))), hold(0.26), 0.26), tone((t) => 130 + 500 * t, ex(0.06), 1.5)), 0.6],
  tugWinch: [0.3, squash(mix(sweep(1300, 2300, 300, ratchet(22, 60, 0.3), hold(0.3), 0.3), tone((t) => 95 + 120 * t, ex(0.1), 2)), 5), 0.6],
  tugHonk: [0.26, voice((t) => (t < 0.1 ? 330 : 247), [500, 1150, 2500], [420, 950, 2400], 0.26, 0.05), 0.5],
  // the long stretch just before it gives up
  creakRubber: [0.4, tone((t) => 520 + 2600 * t * t * 5 + 50 * Math.sin(TAU * 37 * t), (t) => hold(0.38)(t) * (0.55 + 0.45 * Math.sin(TAU * 29 * t)), 2), 0.36],
  creakCrank: [0.4, squash(sweep(700, 2600, 220, ratchet(14, 95, 0.4), hold(0.4), 0.38), 5), 0.55],
  creakSlide: [0.4, tone((t) => 420 * 2 ** (t * 5) + 14 * Math.sin(TAU * 9 * t), hold(0.4), 1.1), 0.3],
  creakGroan: [0.42, sweep(260, 900, 110, (t) => ((t * (70 + 190 * t) + 0.13 * Math.sin(TAU * 13 * t)) % 1) * 2 - 1, hold(0.42), 0.42), 0.55],
  // off it goes
  twangSproing: [0.8, mix(tone((t) => 290 * (1 + 0.35 * Math.sin(TAU * 21 * t) * Math.exp(-t / 0.3)), ex(0.2), 2), tone((t) => 1130 + 190 * Math.sin(TAU * 21 * t), ex(0.07))), 0.6],
  twangFwip: [0.5, mix(hiss((t) => 600 + 9000 * Math.exp(-((t - 0.09) ** 2) / 0.003), (t) => Math.min(1, t / 0.05) * Math.exp(-t / 0.12)), tone((t) => 70 + 300 * Math.exp(-t / 0.025), ex(0.06), 3)), 0.8],
  twangCork: [0.5, mix(tone((t) => 300 + 2400 * Math.min(0.05, t) * 6, ex(0.035), 1.6), tone((t) => 62 + 90 * Math.exp(-t / 0.05), ex(0.15), 2)), 0.8],
  // through the air
  whistleWhirl: [1.3, squash(hiss((t) => 900 + 2600 * (0.5 + 0.5 * Math.sin(TAU * (7 + 3 * t) * t)), (t) => (0.3 + 0.7 * Math.max(0, Math.sin(TAU * (7 + 3 * t) * t))) * Math.min(1, t / 0.08) * Math.min(1, (1.3 - t) / 0.3)), 2.5), 0.3],
  whistleLoop: [1.3, tone((t) => 900 + 420 * Math.sin(TAU * 1.5 * t - 1.2) + 20 * Math.sin(TAU * 8 * t), (t) => Math.min(1, t / 0.1) * Math.min(1, (1.3 - t) / 0.2) * 0.5), 0.18],
} satisfies Record<string, [number, Gen, number]>);
/** Two more screams per animal: a falling wail and a string of yelps. Low and high pitch, vowels, length. */
const SCREAM: Record<string, [number, number, number[], number[], number]> = {
  cow: [170, 400, [420, 950, 2300], [760, 1200, 2600], 1.3], chicken: [560, 930, [800, 1500, 3000], [1000, 1950, 3300], 1.0], giraffe: [300, 640, [730, 1150, 2500], [880, 1400, 2800], 1.4],
  pig: [480, 1020, [900, 1900, 3100], [1100, 2300, 3300], 1.1], skunk: [380, 640, [600, 1300, 2700], [800, 1600, 2800], 0.9], goat: [360, 680, [780, 1600, 2700], [950, 1800, 2900], 1.2], bull: [95, 210, [380, 800, 2200], [600, 1000, 2400], 1.2],
};
for (const [k, [lo, hi, a, b, sec]] of Object.entries(SCREAM)) {
  const peak = R[k + 'Panic'][2];
  R[k + 'PanicWail'] = [sec, voice((t, u) => hi - (hi - lo) * u ** 0.7 + (hi - lo) * 0.09 * Math.sin(TAU * 6 * t), b, a, sec), peak];
  const yelps = voice((t) => { const q = (t * 5) % 1; return lo + (hi - lo) * (0.35 + 0.65 * Math.sin(Math.PI * q)) * (1 - 0.25 * (t / sec)); }, a, b, sec);
  R[k + 'PanicYelps'] = [sec, (d) => { yelps(d); for (let i = 0; i < d.length; i++) { const q = ((i / SR) * 5) % 1; d[i] *= Math.min(1, q / 0.08) * Math.min(1, Math.max(0, (0.78 - q) / 0.12)); } }, peak];
}
const TAKES: Record<string, string[]> = {
  tug: ['tug', 'tugBoing', 'tugSquelch', 'tugWinch', 'tugHonk'], creak: ['creak', 'creakRubber', 'creakCrank', 'creakSlide', 'creakGroan'],
  twang: ['twang', 'twangSproing', 'twangFwip', 'twangCork'], whistle: ['whistle', 'whistleWhirl', 'whistleLoop'],
};
for (const k of Object.keys(SCREAM)) TAKES[k + 'Panic'] = [k + 'Panic', k + 'PanicWail', k + 'PanicYelps'];

let ctx: AudioContext | null = null, out: AudioNode | null = null;
const bufs: Record<string, AudioBuffer> = {}, todo = Object.keys(R);
/** One sound per slice while the page idles, so the first click never stalls. */
function bake() {
  const k = todo.shift(); if (!k) return; const [sec, gen, peak] = R[k], b = new AudioBuffer({ length: Math.ceil(sec * SR), sampleRate: SR }), d = b.getChannelData(0); gen(d);
  let m = 1e-6; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] *= peak / m; bufs[k] = b; setTimeout(bake, 12);
}
setTimeout(bake, 100);
export function unlock() {
  if (ctx) { void ctx.resume(); return; }
  try {
    ctx = new AudioContext(); const c = ctx.createDynamicsCompressor(), g = ctx.createGain(); g.gain.value = 0.7; c.connect(g).connect(ctx.destination); out = c;
  } catch { ctx = null; }
}
export function play(name: string, rate = 1, vol = 1) {
  if (!ctx || !out || !bufs[name]) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = bufs[name]; s.playbackRate.value = rate * (0.94 + Math.random() * 0.12); g.gain.value = vol; s.connect(g).connect(out); s.start();
}

const bags: Record<string, string[]> = {}, lastTake: Record<string, string> = {};
/** What the last yanks sounded like; only read by the test hook. */
export const heard: string[] = [];
/** Plays a random take of a sound: every take comes up once before any returns, and never the same one twice running. */
export function vary(name: string, rate = 1, vol = 1) {
  const takes = TAKES[name]; if (!takes) { play(name, rate, vol); return; }
  let bag = bags[name];
  if (!bag?.length) { bag = bags[name] = [...takes]; for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } if (bag[bag.length - 1] === lastTake[name]) bag.reverse(); }
  const take = bag.pop()!; lastTake[name] = take; if (bufs[take]) heard.push(take); play(take, rate, vol);
}

/** A note at an exact time and pitch, with no random wobble. */
function note(name: string, at: number, semis = 0, vol = 1) {
  if (!ctx || !out || !bufs[name]) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = bufs[name]; s.playbackRate.value = 2 ** (semis / 12); g.gain.value = vol; s.connect(g).connect(out); s.start(Math.max(at, ctx.currentTime));
}
/** Rising ladder for a streak of right catches; three quick notes when an order is done. */
export const ladder = (step: number) => { if (ctx) note('ding', ctx.currentTime, [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, step)]); };
export const fanfare = () => { if (ctx) [0, 4, 7, 12].forEach((n, i) => note('ding', ctx!.currentTime + i * 0.08, n, 1)); };

/** Banjo-ish barnyard loop that speeds up and climbs in key as the clock runs down. */
let next = 0, step = 0; const ROOTS = [0, 0, 5, 7], LICK = [0, 7, 12, 4, 7, 12, 16, 7, 0, 7, 12, 4, 14, 12, 7, 4];
export function music(on: boolean, timeLeft: number) {
  if (!ctx || ctx.state !== 'running') return; if (!on) { next = 0; return; } if (next < ctx.currentTime) { next = ctx.currentTime + 0.03; }
  const rush = Math.max(0, Math.min(1, (30 - timeLeft) / 30)), last = timeLeft < 10, six = 60 / (118 + rush * 62) / 4, key = last ? 2 : rush > 0.4 ? 1 : 0;
  while (next < ctx.currentTime + 0.12) {
    const i = step % 16, root = ROOTS[Math.floor(step / 16) % 4] + key; if (i % 2 === 0 || rush > 0.35) note('pluck', next, root + LICK[i], i % 4 === 0 ? 0.8 : 0.5);
    if (i % 4 === 0) note('bass', next, root + (i % 8 === 4 ? 7 : 0) - 5, 0.9); if (i % 8 === 0 || (last && i % 4 === 0)) note('kick', next); if (i % 8 === 4) note('snare', next); if (i % 2 === 0) note('hat', next, 0, i % 4 === 2 ? 1 : 0.5);
    next += six; step++;
  }
}
