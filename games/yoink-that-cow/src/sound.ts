/** Throwaway synth: every sound is rendered once into a buffer, then played back. */
import type { PlaceId } from './rules/places.ts';
import type { GunId } from './rules/shop.ts';
const SR = 22050, TAU = Math.PI * 2;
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
/** Noise through a one-pole low-pass. A cutoff under 0 Hz would make the filter grow without end, so it stops at 20 Hz. */
const hiss = (cut: (t: number) => number, env: (t: number) => number): Gen => (d) => {
  let y = 0;
  for (let i = 0; i < d.length; i++) { const t = i / SR; y += (noise() - y) * (1 - Math.exp((-TAU * Math.max(20, cut(t))) / SR)); d[i] += y * env(t); }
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
  alien: [1.1, mix(voice((t, k) => 155 + 55 * Math.sin(Math.PI * k) + 28 * Math.sin(TAU * 7.5 * t), [340, 820, 2400], [660, 1250, 2700], 1.1, 0.06), tone((t) => 680 + 130 * Math.sin(TAU * 6.5 * t) + 120 * Math.sin(Math.PI * t), (t) => Math.sin(Math.PI * Math.min(1, t / 1.1)) * 0.42)), 0.72],
  alienPanic: [1.3, mix(voice((t, k) => 260 + 220 * Math.sin(Math.PI * k) + 45 * Math.sin(TAU * 11 * t), [440, 1050, 2500], [900, 1500, 2900], 1.3, 0.06), tone((t) => 920 + 280 * Math.sin(TAU * 9 * t), (t) => Math.sin(Math.PI * Math.min(1, t / 1.3)) * 0.5)), 0.75],
  reindeer: [0.6, voice((t) => 135 + 30 * Math.sin(TAU * 14 * t), [350, 800, 2300], [520, 900, 2400], 0.6, 0.4), 0.6],
  reindeerPanic: [1.3, voice((t, k) => 240 + 220 * Math.sin(Math.PI * k) + 30 * Math.sin(TAU * 9 * t), [600, 1100, 2500], [820, 1300, 2700], 1.3, 0.2), 0.7],
  polar: [1.0, voice((t) => 80 + 12 * Math.sin(TAU * 5 * t), [300, 650, 2200], [420, 800, 2300], 1.0, 0.6), 0.85],
  polarPanic: [1.3, voice((t, k) => 130 + 110 * Math.sin(Math.PI * k) + 15 * Math.sin(TAU * 7 * t), [420, 850, 2300], [640, 1050, 2500], 1.3, 0.4), 0.85],
  seal: [0.5, voice((t) => 300 - 120 * ((t * 4) % 1) + 20 * Math.sin(TAU * 11 * t), [520, 1000, 2400], [700, 1200, 2500], 0.5, 0.3), 0.6],
  sealPanic: [1.1, voice((t) => 380 + 260 * Math.abs(Math.sin(TAU * 3 * t)) + 25 * Math.sin(TAU * 12 * t), [620, 1150, 2500], [850, 1400, 2700], 1.1, 0.25), 0.65],
  penguin: [0.5, voice((t) => 520 + 180 * Math.sin(TAU * 14 * t), [700, 1300, 2800], [900, 1600, 3000], 0.5, 0.3), 0.55],
  penguinPanic: [1.1, voice((t) => 700 + 300 * Math.abs(Math.sin(TAU * 4.5 * t)), [800, 1500, 3000], [1000, 1900, 3200], 1.1, 0.25), 0.6],
  yeti: [1.0, voice((t) => 70 + 15 * Math.sin(TAU * 4 * t), [280, 600, 2100], [380, 750, 2200], 1.0, 0.7), 0.9],
  yetiPanic: [1.3, voice((t, k) => 160 + 420 * Math.sin(Math.PI * k) + 25 * Math.sin(TAU * 6 * t), [420, 850, 2300], [700, 1150, 2500], 1.3, 0.45), 0.9],
  zebra: [0.7, voice((t) => 260 + 120 * Math.abs(Math.sin(TAU * 7 * t)) + 20 * Math.sin(TAU * 30 * t), [600, 1200, 2500], [750, 1400, 2700], 0.7, 0.3), 0.6],
  zebraPanic: [1.2, voice((t, k) => 380 + 300 * Math.sin(Math.PI * k) + 60 * Math.sin(TAU * 16 * t), [700, 1300, 2600], [900, 1600, 2800], 1.2, 0.25), 0.65],
  ostrich: [0.6, voice((t) => 140 + 30 * Math.sin(TAU * 3 * t), [350, 900, 2400], [300, 700, 2300], 0.6, 0.5), 0.55],
  ostrichPanic: [1.1, voice((t) => 600 + 380 * Math.abs(Math.sin(TAU * 5 * t)), [800, 1600, 3000], [1000, 1900, 3200], 1.1, 0.3), 0.6],
  elephant: [1.0, voice((t, k) => 420 + 380 * Math.sin(Math.PI * k) + 40 * Math.sin(TAU * 9 * t), [700, 1500, 2900], [900, 1800, 3100], 1.0, 0.35), 0.75],
  elephantPanic: [1.4, voice((t, k) => 520 + 500 * Math.sin(Math.PI * k) + 70 * Math.sin(TAU * 11 * t), [800, 1600, 3000], [1000, 1900, 3200], 1.4, 0.35), 0.8],
  lion: [1.0, voice((t, k) => 90 + 60 * Math.sin(Math.PI * k) + 15 * Math.sin(TAU * 5 * t), [300, 700, 2200], [450, 850, 2300], 1.0, 0.7), 0.9],
  lionPanic: [1.2, voice((t, k) => 160 + 200 * Math.sin(Math.PI * k) + 20 * Math.sin(TAU * 7 * t), [420, 850, 2300], [640, 1050, 2500], 1.2, 0.5), 0.85],
  monkey: [0.6, voice((t) => 520 + 260 * Math.abs(Math.sin(TAU * 8 * t)), [800, 1500, 3000], [1000, 1900, 3200], 0.6, 0.25), 0.6],
  monkeyPanic: [1.1, voice((t) => 700 + 420 * Math.abs(Math.sin(TAU * 6 * t)), [900, 1700, 3100], [1100, 2100, 3300], 1.1, 0.25), 0.65],
  babydino: [0.5, voice((t) => 420 + 160 * Math.sin(TAU * 10 * t), [700, 1300, 2800], [900, 1600, 3000], 0.5, 0.35), 0.55],
  babydinoPanic: [1.0, voice((t, k) => 560 + 360 * Math.sin(Math.PI * k) + 40 * Math.sin(TAU * 13 * t), [800, 1500, 3000], [1000, 1900, 3200], 1.0, 0.3), 0.6],
  trike: [0.9, voice((t) => 110 + 25 * Math.sin(TAU * 5 * t), [330, 750, 2200], [450, 900, 2300], 0.9, 0.6), 0.8],
  trikePanic: [1.2, voice((t, k) => 180 + 180 * Math.sin(Math.PI * k) + 25 * Math.sin(TAU * 8 * t), [450, 900, 2400], [650, 1100, 2500], 1.2, 0.45), 0.8],
  longneck: [1.2, voice((t, k) => 120 + 60 * Math.sin(Math.PI * k) + 10 * Math.sin(TAU * 4 * t), [320, 700, 2200], [420, 850, 2300], 1.2, 0.45), 0.75],
  longneckPanic: [1.5, voice((t, k) => 220 + 260 * Math.sin(Math.PI * Math.min(1, k * 1.1)) + 25 * Math.sin(TAU * 6 * t), [600, 1100, 2500], [800, 1300, 2700], 1.5, 0.3), 0.8],
  trex: [1.3, voice((t, k) => 70 + 50 * Math.sin(Math.PI * k) + 18 * Math.sin(TAU * 6 * t), [260, 600, 2000], [380, 760, 2200], 1.3, 0.8), 0.95],
  trexPanic: [1.4, voice((t, k) => 140 + 240 * Math.sin(Math.PI * k) + 25 * Math.sin(TAU * 7 * t), [420, 850, 2300], [640, 1050, 2500], 1.4, 0.55), 0.9],
  pigeon: [0.6, voice((t) => 330 + 60 * Math.sin(TAU * 3 * t) + 40 * Math.sin(TAU * 22 * t), [500, 1000, 2400], [380, 800, 2300], 0.6, 0.2), 0.5],
  pigeonPanic: [0.9, voice((t) => 620 + 300 * Math.abs(Math.sin(TAU * 7 * t)), [800, 1500, 3000], [1000, 1900, 3200], 0.9, 0.3), 0.55],
  keeper: [0.8, voice((t) => 150 + 40 * Math.abs(Math.sin(TAU * 4 * t)), [500, 1100, 2500], [700, 1200, 2600], 0.8, 0.35), 0.75],
  keeperPanic: [1.2, voice((t, k) => 260 + 260 * Math.sin(Math.PI * k) + 30 * Math.sin(TAU * 7 * t), [700, 1200, 2600], [850, 1400, 2800], 1.2, 0.3), 0.75],
  toad: [0.5, voice((t) => 160 + 40 * ((t * 6) % 1), [350, 800, 2300], [300, 700, 2200], 0.5, 0.5), 0.6],
  toadPanic: [1.0, voice((t) => 420 + 260 * Math.abs(Math.sin(TAU * 5 * t)), [650, 1300, 2700], [850, 1600, 2900], 1.0, 0.3), 0.6],
  gator: [0.9, voice((t) => 75 + 20 * Math.sin(TAU * 3 * t), [260, 600, 2000], [360, 720, 2100], 0.9, 0.8), 0.8],
  gatorPanic: [1.2, voice((t, k) => 150 + 200 * Math.sin(Math.PI * k) + 20 * Math.sin(TAU * 9 * t), [420, 850, 2300], [600, 1000, 2400], 1.2, 0.5), 0.8],
  bat: [0.4, voice((t) => 1100 + 500 * Math.abs(Math.sin(TAU * 12 * t)), [1200, 2200, 3600], [1400, 2600, 3800], 0.4, 0.15), 0.45],
  batPanic: [0.9, voice((t) => 1000 + 700 * Math.abs(Math.sin(TAU * 8 * t)), [1100, 2100, 3500], [1400, 2500, 3800], 0.9, 0.15), 0.5],
  ghost: [1.3, voice((t, k) => 200 + 120 * Math.sin(Math.PI * k) + 30 * Math.sin(TAU * 5 * t), [400, 800, 2400], [300, 600, 2200], 1.3, 0.6), 0.8],
  ghostPanic: [1.3, voice((t, k) => 300 + 340 * Math.sin(Math.PI * k) + 40 * Math.sin(TAU * 6 * t), [500, 900, 2500], [700, 1200, 2600], 1.3, 0.4), 0.8],
  theremin: [0.34, tone((t) => 392 * (1 + 0.032 * Math.sin(TAU * 6.5 * t)), (t) => Math.min(1, t / 0.04) * Math.min(1, Math.max(0, (0.34 - t) / 0.08))), 0.34],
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
  pig: [480, 1020, [900, 1900, 3100], [1100, 2300, 3300], 1.1], skunk: [380, 640, [600, 1300, 2700], [800, 1600, 2800], 0.9], goat: [360, 680, [780, 1600, 2700], [950, 1800, 2900], 1.2], bull: [95, 210, [380, 800, 2200], [600, 1000, 2400], 1.2], alien: [280, 780, [520, 1200, 2600], [920, 1650, 3000], 1.3],
  reindeer: [200, 480, [600, 1100, 2500], [820, 1300, 2700], 1.3],
  polar: [110, 260, [400, 820, 2200], [620, 1050, 2400], 1.3],
  seal: [320, 620, [600, 1100, 2500], [820, 1350, 2700], 1.1], penguin: [620, 980, [800, 1500, 3000], [1000, 1900, 3200], 1.0], yeti: [150, 520, [420, 850, 2300], [700, 1150, 2500], 1.4],
  zebra: [300, 700, [700, 1300, 2600], [900, 1600, 2800], 1.2], ostrich: [560, 980, [800, 1600, 3000], [1000, 1900, 3200], 1.1], elephant: [420, 1000, [800, 1600, 3000], [1000, 1900, 3200], 1.4],
  lion: [130, 340, [420, 850, 2300], [640, 1050, 2500], 1.2], monkey: [620, 1100, [900, 1700, 3100], [1100, 2100, 3300], 1.1],
  babydino: [500, 900, [800, 1500, 3000], [1000, 1900, 3200], 1.0], trike: [160, 380, [450, 900, 2400], [650, 1100, 2500], 1.2], longneck: [200, 480, [600, 1100, 2500], [800, 1300, 2700], 1.5], trex: [120, 380, [420, 850, 2300], [640, 1050, 2500], 1.4],
  pigeon: [560, 900, [800, 1500, 3000], [1000, 1900, 3200], 0.9], keeper: [240, 520, [700, 1200, 2600], [850, 1400, 2800], 1.2],
  toad: [380, 700, [650, 1300, 2700], [850, 1600, 2900], 1.0], gator: [140, 360, [420, 850, 2300], [600, 1000, 2400], 1.2], bat: [950, 1600, [1100, 2100, 3500], [1400, 2500, 3800], 0.9], ghost: [260, 640, [500, 900, 2500], [700, 1200, 2600], 1.3],
};
for (const [k, [lo, hi, a, b, sec]] of Object.entries(SCREAM)) {
  const peak = R[k + 'Panic'][2];
  R[k + 'PanicWail'] = [sec, voice((t, u) => hi - (hi - lo) * u ** 0.7 + (hi - lo) * 0.09 * Math.sin(TAU * 6 * t), b, a, sec), peak];
  const yelps = voice((t) => { const q = (t * 5) % 1; return lo + (hi - lo) * (0.35 + 0.65 * Math.sin(Math.PI * q)) * (1 - 0.25 * (t / sec)); }, a, b, sec);
  R[k + 'PanicYelps'] = [sec, (d) => { yelps(d); for (let i = 0; i < d.length; i++) { const q = ((i / SR) * 5) % 1; d[i] *= Math.min(1, q / 0.08) * Math.min(1, Math.max(0, (0.78 - q) / 0.12)); } }, peak];
}
// ---------------------------------------------------------------- pickups, the results card, and more takes for stick, landing and splat
/** A struck metal bar: a few partials that die at different speeds. [ratio, level, decay] */
const bell = (f: number, parts: [number, number, number][]): Gen => (d) => { for (let i = 0; i < d.length; i++) { const t = i / SR; let v = 0; for (const [r, l, tau] of parts) v += Math.sin(TAU * f * r * t) * l * Math.exp(-t / tau); d[i] += v * Math.min(1, t / 0.002); } };
/** Starts a sound later inside the same buffer. */
const at = (g: Gen, sec: number): Gen => (d) => g(d.subarray(Math.min(d.length, Math.round(sec * SR))));
const gain = (g: Gen, k: number): Gen => (d) => { const s = new Float32Array(d.length); g(s); for (let i = 0; i < d.length; i++) d[i] += s[i] * k; };
/** Straw, sparks: sparse little bursts of filtered noise. */
const crackle = (perSec: (t: number) => number, cut: number): Gen => (d) => { let y = 0, e = 0; const k = 1 - Math.exp((-TAU * cut) / SR); for (let i = 0; i < d.length; i++) { if (Math.random() < perSec(i / SR) / SR) e = 0.5 + Math.random() * 0.5; e *= 0.995; y += (noise() * e - y) * k; d[i] += y; } };
const clank = (f: number): Gen => mix(tone(() => f, (t) => Math.exp(-t / 0.08) * 0.8 + Math.exp(-t / 0.35) * 0.2, 6), tone(() => f * 1.5, (t) => Math.exp(-t / 0.08) * 0.8 + Math.exp(-t / 0.35) * 0.2, 6));
Object.assign(R, {
  coin: [0.4, mix(bell(988, [[1, 1, 0.04], [2.76, 0.25, 0.015]]), at(bell(1319, [[1, 1, 0.12], [2.76, 0.3, 0.03], [5.4, 0.12, 0.01]]), 0.055)), 0.45],
  register: [0.95, mix(gain(hiss(() => 3000, (t) => (t < 0.04 ? 1 - t / 0.04 : 0)), 0.8), tone((t) => 180 - 600 * t, (t) => (t < 0.05 ? Math.exp(-t / 0.02) : 0), 2), at(bell(1568, [[1, 1, 0.35], [1.5, 0.5, 0.3], [2, 0.4, 0.2], [2.76, 0.3, 0.1], [5.4, 0.15, 0.05]]), 0.08), at(gain(hiss(() => 9000, ex(0.12)), 0.25), 0.08)), 0.6],
  windup: [0.6, mix(squash(sweep(1500, 3200, 400, ratchet(18, 70, 0.42), hold(0.42), 0.42), 4), at(bell(2093, [[1, 1, 0.12], [2.76, 0.2, 0.03]]), 0.43)), 0.5],
  cowbell: [0.75, mix(clank(562), at(gain(clank(562), 0.7), 0.17)), 0.5],
  hayBoom: [1.4, mix(tone((t) => 40 + 90 * Math.exp(-t / 0.05), ex(0.25), 3), hiss((t) => 2500 * Math.exp(-t / 0.15) + 300, ex(0.12)), gain(crackle((t) => 260 * Math.exp(-t / 0.5), 3500), 1.5)), 0.95],
  shimmer: [0.85, mix(...[0, 4, 7, 12, 16].map((n, i) => at(bell(1046 * 2 ** (n / 12), [[1, 0.6, 0.18], [2.76, 0.15, 0.04]]), i * 0.05)), gain(crackle((t) => 90 * Math.exp(-t / 0.3), 9000), 0.6)), 0.4],
  chime: [1.2, bell(1046, [[1, 1, 0.5], [2, 0.35, 0.25], [3, 0.15, 0.12], [4.2, 0.1, 0.05]]), 0.5],
  clack: [0.12, mix(tone((t) => 600 - 2000 * t, ex(0.012), 2), hiss(() => 2500, ex(0.01))), 0.45],
  tally: [0.66, squash(sweep(2600, 3400, 500, ratchet(34, 14, 0.66), hold(0.66), 0.66), 4), 0.35],
  stickThwack: [0.2, mix(hiss(() => 3000, ex(0.012)), tone((t) => 210 - 400 * t, ex(0.04), 2.5)), 0.75],
  stickSchlop: [0.3, mix(sweep(1800, 400, 140, noise, (t) => Math.min(1, t / 0.01) * Math.exp(-t / 0.08), 0.15), tone((t) => 320 - 900 * t, ex(0.05), 1.6)), 0.7],
  stickBoink: [0.35, tone((t) => 240 * (1 + 0.4 * Math.sin(TAU * 18 * t) * Math.exp(-t / 0.1)), ex(0.09), 1.8), 0.6],
  thudLand: R.thud, // the old landing, under its own name so it is told apart from other thuds
  thudFlump: [0.45, mix(tone((t) => 55 + 60 * Math.exp(-t / 0.04), ex(0.12), 1.6), hiss((t) => 1200 * Math.exp(-t / 0.1) + 200, ex(0.12)), crackle((t) => 150 * Math.exp(-t / 0.15), 3000)), 0.95],
  thudBonk: [0.4, mix(tone((t) => 60 + 140 * Math.exp(-t / 0.02), ex(0.1), 2.2), gain(tone((t) => 700 - 1500 * t, ex(0.03), 1.2), 0.5)), 0.95],
  splatSquish: [0.45, mix(sweep(600, 2400, 200, noise, (t) => Math.min(1, t / 0.01) * Math.exp(-t / 0.1), 0.3), tone((t) => 140 - 200 * t, ex(0.06), 2)), 0.9],
  splatPlop: [0.4, mix(hiss((t) => 2000 * Math.exp(-t / 0.04) + 400, ex(0.05)), tone((t) => 500 * Math.exp(-t / 0.05) + 90, ex(0.08), 2.5)), 0.9],
} satisfies Record<string, [number, Gen, number]>);
// ---------------------------------------------------------------- the funny ones: rare enough to stay funny
const honk = tone((t) => 350 - 40 * t, (t) => (t < 0.13 ? Math.min(1, t / 0.01) : 0), 5);
const chirp = (f: number): Gen => tone((t) => f + 1600 * Math.min(1, t / 0.05), (t) => (t < 0.06 ? Math.sin((Math.PI * t) / 0.06) : 0), 1.2);
const coo = (f: number): Gen => tone((t) => f * (1 - 0.04 * t), (t) => (t < 0.16 ? Math.min(1, t / 0.015) * Math.min(1, (0.16 - t) / 0.04) : 0), 1.3);
const wah = (f: number, dur: number, wob = 0): Gen => voice((t) => f * (1 + wob * 0.03 * Math.sin(TAU * 6 * t) * Math.min(1, t / 0.3)), [420, 900, 2400], [700, 1150, 2500], dur, 0.08);
const ahh = (f: number): Gen => voice((t) => f * (1 + 0.012 * Math.sin(TAU * 5.5 * t + f)), [800, 1150, 2900], [780, 1120, 2850], 1.4, 0.06);
Object.assign(R, {
  twangBoing: [0.9, (d: Float32Array) => { const s = new Float32Array(d.length); let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / SR; ph += 110 / SR; s[i] = ((ph % 1) < 0.15 ? 1 : -0.18) * Math.min(1, t / 0.005) * Math.exp(-t / 0.35); } resonate(s, d, (t) => 900 + 700 * Math.sin(TAU * 6 * t), 150, 4); }, 0.75],
  whistleSlide: [1.1, tone((t) => (t < 0.35 ? 600 + 1200 * (t / 0.35) : 1800 - 1300 * Math.min(1, (t - 0.35) / 0.65)) * (1 + 0.012 * Math.sin(TAU * 7 * t)), (t) => Math.min(1, t / 0.05) * Math.min(1, Math.max(0, (1.05 - t) / 0.1))), 0.22],
  wrongHonk: [0.36, mix(honk, at(honk, 0.19)), 0.55],
  wrongKazoo: [0.65, voice((t, k) => 300 - 110 * k + 9 * Math.sin(TAU * 7 * t), [600, 1000, 2400], [500, 900, 2300], 0.65, 0.35), 0.55],
  tweets: [0.95, mix(...[0, 0.12, 0.24, 0.42, 0.54, 0.72].map((s, i) => at(chirp(i % 2 ? 2900 : 2400), s))), 0.3],
  cuckoo: [0.9, mix(at(coo(784), 0), at(coo(659), 0.2), at(coo(784), 0.48), at(coo(659), 0.68)), 0.4],
  wobble: [1.0, tone((t) => 220 * (1 + 0.5 * Math.sin(TAU * 14 * t) * Math.exp(-t / 0.5)), ex(0.4), 1.6), 0.45],
  strike: [1.1, mix(hiss((t) => 3500 * Math.exp(-t / 0.08) + 400, ex(0.08)), gain(crackle((t) => (t < 0.06 ? 1500 : 140 * Math.exp(-t / 0.25)), 2400), 1.4), ...Array.from({ length: 11 }, () => at(tone(() => 650 + Math.random() * 800, ex(0.025), 1.5), 0.02 + Math.random() ** 1.6 * 0.6))), 0.9],
  raspberry: [0.65, (d: Float32Array) => { voice((t) => 88 + 14 * Math.sin(TAU * 31 * t), [400, 1200, 2500], [340, 1000, 2400], 0.65, 0.7)(d); for (let i = 0; i < d.length; i++) d[i] *= 0.55 + 0.45 * Math.sin((TAU * 29 * i) / SR); }, 0.6],
  sadTrombone: [2.2, mix(at(wah(196, 0.36), 0), at(wah(185, 0.36), 0.4), at(wah(175, 0.36), 0.8), at(wah(165, 1.2, 1), 1.2)), 0.6],
  choir: [1.4, mix(ahh(523), ahh(659), ahh(784)), 0.5],
} satisfies Record<string, [number, Gen, number]>);
// ---------------------------------------------------------------- each gun's own sounds, built the first time it is picked
/** A cow's moo: pitch(t, k) over k from 0 to 1, from an "mm" to an "oo". */
const moo = (dur: number, pitch: (k: number) => number, open = 1): Gen => voice((_t, k) => pitch(k), [300, 650 * open, 2300], [560, 1000, 2400], dur, 0.08);
/** Shot, tugs, stretches and launches of the guns that have their own. */
/** A rubber chicken: a bright nasal squeal through the squeeze. */
const squeak = (dur: number, pitch: (k: number) => number, breath = 0.2): Gen => voice((_t, k) => pitch(k), [950, 1900, 3300], [1100, 2100, 3500], dur, breath);
/** One "bawk": a quick cluck of a hen, starting at t0. */
const bawk = (t0: number, f: number, dur = 0.2): Gen => at(voice((_t, k) => f * (1.15 - 0.3 * k), [700, 1300, 2700], [900, 1700, 2900], dur, 0.15), t0);
/** A brass note sliding as pitch(k) says, k from 0 to 1. */
const brass = (dur: number, pitch: (k: number) => number, vib = 0): Gen => voice((t, k) => pitch(k) * (1 + vib * 0.03 * Math.sin(TAU * 6 * t) * Math.min(1, t / 0.2)), [520, 1150, 2600], [680, 1300, 2750], dur, 0.04);
/** A gurgle of water: low bubbling noise. */
const gurgle = (dur: number, rate: number): Gen => mix(crackle((t) => (t < dur ? rate : 0), 600), hiss(() => 500, (t) => (t < dur ? 0.25 * Math.sin((Math.PI * t) / dur) : 0)));
Object.assign(R, {
  slime: [0.85, mix(sweep(340, 1300, 150, (t) => noise() * (0.4 + 0.6 * Math.abs(Math.sin(TAU * 14 * t))), (t) => Math.min(1, t / 0.03) * Math.max(0, 1 - t / 0.85), 0.8), gurgle(0.75, 110)), 0.72],
  cricket: [0.36, mix(...[0, 0.07, 0.14, 0.21].map((t0) => at(tone(() => 4300, (t) => (t < 0.045 ? Math.sin((Math.PI * t) / 0.045) : 0)), t0))), 0.16],
  wind: [1.5, sweep(380, 920, 160, noise, (t) => Math.sin((Math.PI * t) / 1.5) * 0.45, 1.5), 0.22],
  iceBell: [0.42, bell(784, [[1, 1, 0.14], [2.76, 0.35, 0.04], [5.4, 0.12, 0.015]]), 0.4],
  rumble: [1.3, mix(tone((t) => 46 + 14 * Math.sin(TAU * 4 * t), (t) => Math.sin((Math.PI * t) / 1.3), 2.8), hiss(() => 220, (t) => Math.sin((Math.PI * t) / 1.3) * 0.6)), 0.72],
  marimba: [0.34, bell(392, [[1, 1, 0.1], [3.98, 0.28, 0.025]]), 0.5],
  tom: [0.28, tone((t) => 115 + 95 * Math.exp(-t / 0.04), ex(0.11), 2), 0.58],
  brassLead: [0.28, brass(0.26, () => 392, 0.25), 0.42],
  organ: [0.38, mix(tone(() => 294, (t) => Math.min(1, t / 0.03) * Math.min(1, Math.max(0, (0.38 - t) / 0.08))), gain(tone(() => 588, (t) => Math.min(1, t / 0.03) * Math.min(1, Math.max(0, (0.38 - t) / 0.08))), 0.45)), 0.36],
} satisfies Record<string, [number, Gen, number]>);
const GUN_R: Partial<Record<GunId, Record<string, [number, Gen, number]>>> = {
  moo: {
    mooShot: [0.6, mix(moo(0.5, (k) => 150 + 40 * Math.sin(Math.PI * k) - 30 * k), gain(R.thoomp![1], 0.8)), 0.75],
    mooTugUp: [0.32, moo(0.3, (k) => 130 + 90 * k), 0.6], mooTugGrunt: [0.28, moo(0.26, (k) => 105 - 20 * k, 0.8), 0.6],
    mooTugBell: [0.45, mix(clank(600), gain(moo(0.2, (k) => 120 + 20 * k), 0.6)), 0.55],
    mooStretch: [0.9, moo(0.85, (k) => 110 + 120 * k * k), 0.6],
    mooCan: [0.5, (d) => { const src = new Float32Array(d.length); let ph = 0; for (let i = 0; i < d.length; i++) { const t = i / SR; ph += (35 + 140 * t) / SR; src[i] = (ph % 1 < 0.08 ? 1 : 0) * Math.min(1, t / 0.03) * (t < 0.46 ? 1 : 0); } [640, 1530, 2870].forEach((f, n) => resonate(src, d, () => f + 40 * Math.sin(n + 7 * TAU * 0.1), 40, [3, 2, 1.2][n])); }, 0.5],
    mooRattle: [0.5, mix(...[0, 0.07, 0.13, 0.2, 0.26, 0.31].map((t0, i) => at(gain(clank(560 + (i % 2) * 40), 0.9 - i * 0.12), t0))), 0.5],
    mooTwang: [0.8, mix(gain(R.twang![1], 0.7), moo(0.55, (k) => 170 - 60 * k)), 0.7],
    mooDing: [0.9, mix(bell(1046, [[1, 1, 0.3], [2.4, 0.35, 0.09], [4.1, 0.15, 0.03]]), at(gain(clank(560), 0.5), 0.02)), 0.55],
    mooPop: [0.5, mix(R.pop![1], at(moo(0.3, (k) => 180 - 50 * k), 0.06)), 0.65],
  },
  cluck: {
    cluckShot: [0.55, mix(squeak(0.42, (k) => 900 + 500 * Math.sin(Math.PI * k)), gain(R.thoomp![1], 0.7)), 0.7],
    cluckTugUp: [0.22, squeak(0.2, (k) => 700 + 700 * k), 0.55], cluckTugDown: [0.24, squeak(0.22, (k) => 1300 - 600 * k), 0.55],
    cluckTugTwice: [0.36, mix(squeak(0.13, (k) => 900 + 300 * k), at(squeak(0.15, (k) => 1100 + 300 * k), 0.17)), 0.55],
    cluckScream: [0.95, squeak(0.9, (k) => 600 + 900 * k * k + 60 * Math.sin(TAU * 7 * k)), 0.6],
    cluckWheeze: [0.6, mix(hiss((t) => 1800 + 2500 * t, (t) => Math.min(1, t / 0.1) * (t < 0.5 ? 0.5 : 0)), gain(squeak(0.5, (k) => 1500 + 200 * Math.sin(TAU * 3 * k), 0.3), 0.6)), 0.5],
    cluckBawk: [0.6, mix(bawk(0, 420), bawk(0.24, 520)), 0.6],
    cluckPop: [0.45, mix(R.pop![1], at(squeak(0.16, (k) => 1500 - 500 * k), 0.04)), 0.6],
    cluckBokBawk: [0.6, mix(bawk(0, 380), bawk(0.16, 640, 0.3)), 0.65],
    cluckHonk: [0.45, mix(squeak(0.4, (k) => 520 + 40 * Math.sin(TAU * 18 * k), 0.15), gain(R.twang![1], 0.4)), 0.6],
  },  trombone: {
    tromShot: [0.6, mix(brass(0.42, (k) => 116 + 30 * Math.sin(Math.PI * k)), gain(R.thoomp![1], 0.7)), 0.7],
    tromTugUp: [0.28, brass(0.26, (k) => 140 + 130 * k), 0.55], tromTugDown: [0.28, brass(0.26, (k) => 270 - 130 * k), 0.55],
    tromTugBlip: [0.36, mix(brass(0.12, () => 175), at(brass(0.14, () => 233), 0.16)), 0.55],
    tromSad: [1.5, mix(brass(0.26, () => 233), at(brass(0.26, () => 220), 0.3), at(brass(0.85, (k) => 208 - 6 * k, 1), 0.6)), 0.6],
    tromGliss: [1, brass(0.95, (k) => 110 + 260 * k * k), 0.6],
    tromWobble: [0.9, brass(0.85, () => 147, 3), 0.6],
    tromPop: [0.5, mix(R.pop![1], at(brass(0.3, (k) => 330 - 80 * k), 0.05)), 0.65],
    tromTaDa: [0.8, mix(brass(0.15, () => 262), at(brass(0.5, () => 392, 0.7), 0.17)), 0.6],
    tromBlat: [0.5, squash(brass(0.4, (k) => 98 - 20 * k), 3), 0.5],
  },
  sweet: {
    sweetShot: [0.55, mix(gain(R.thoomp![1], 0.8), tone((t) => 300 + 2400 * t, (t) => (t < 0.12 ? Math.sin((Math.PI * t) / 0.12) : 0), 1.5)), 0.7],
    sweetCrunch: [0.3, crackle((t) => (t < 0.22 ? 260 : 0), 3500), 0.6], sweetRattle: [0.4, mix(...[0, 0.06, 0.11, 0.17, 0.24].map((t0, i) => at(gain(bell(2400 + i * 230, [[1, 1, 0.03]]), 0.5), t0))), 0.45],
    sweetSquish: [0.3, squeak(0.25, (k) => 500 - 200 * k, 0.6), 0.5],
    sweetTaffy: [0.9, mix(squeak(0.85, (k) => 380 + 300 * k, 0.5), hiss(() => 2500, (t) => (t < 0.85 ? 0.12 : 0))), 0.55],
    sweetFizz: [0.8, crackle((t) => (t < 0.75 ? 900 * (1 - t) : 0), 6000), 0.5],
    sweetChew: [0.7, mix(...[0, 0.22, 0.44].map((t0) => at(crackle((t) => (t < 0.12 ? 300 : 0), 1800), t0))), 0.6],
    sweetPop: [0.4, mix(R.pop![1], at(chirp(900), 0.03)), 0.65],
    sweetClink: [0.6, mix(R.pop![1], at(bell(1568, [[1, 1, 0.25], [2.7, 0.3, 0.06]]), 0.04)), 0.6],
    sweetBurst: [0.5, mix(gain(R.pop![1], 1.2), crackle((t) => (t < 0.3 ? 500 : 0), 4500)), 0.6],
  },
  flush: {
    flushShot: [0.6, mix(gain(R.thoomp![1], 0.9), at(gurgle(0.35, 140), 0.05)), 0.75],
    flushLever: [0.3, mix(clank(420), at(clank(300), 0.08)), 0.5], flushGurgle: [0.4, gurgle(0.35, 120), 0.6], flushClunk: [0.3, mix(tone((t) => 90 - 30 * t, ex(0.06), 2), gain(clank(220), 0.4)), 0.6],
    flushFlush: [1.4, mix(hiss((t) => 700 + 500 * Math.sin(t * 9), (t) => Math.min(1, t / 0.15) * Math.max(0, 1 - t / 1.3) * 0.6), gurgle(1.2, 60)), 0.6],
    flushPipes: [0.9, mix(...[0, 0.15, 0.32, 0.5].map((t0, i) => at(tone(() => 70 + i * 9, ex(0.09), 3), t0)), hiss(() => 300, (t) => (t < 0.8 ? 0.15 : 0))), 0.6],
    flushRefill: [1, hiss((t) => 1200 + 2500 * t, (t) => Math.min(1, t / 0.1) * (t < 0.95 ? 0.4 : 0)), 0.45],
    flushPlop: [0.45, mix(tone((t) => 500 - 900 * t, (t) => (t < 0.09 ? 1 : 0), 1.3), at(gurgle(0.25, 200), 0.05)), 0.65],
    flushFanfare: [0.9, mix(brass(0.14, () => 349), at(brass(0.14, () => 440), 0.16), at(brass(0.5, () => 523, 0.8), 0.32)), 0.55],
    flushSplash: [0.6, mix(R.pop![1], hiss((t) => 3000 - 2000 * t, (t) => Math.exp(-t / 0.12) * 0.9)), 0.6],
  },

};
/** Which of a gun's sounds stand in for the shot and for each set of takes. */
const GUN_TAKES: Partial<Record<GunId, { thoomp: string; takes: Record<'tug' | 'creak' | 'twang', string[]> }>> = {
  trombone: { thoomp: 'tromShot', takes: { tug: ['tromTugUp', 'tromTugDown', 'tromTugBlip'], creak: ['tromSad', 'tromGliss', 'tromWobble'], twang: ['tromPop', 'tromTaDa', 'tromBlat'] } },
  sweet: { thoomp: 'sweetShot', takes: { tug: ['sweetCrunch', 'sweetRattle', 'sweetSquish'], creak: ['sweetTaffy', 'sweetFizz', 'sweetChew'], twang: ['sweetPop', 'sweetClink', 'sweetBurst'] } },
  flush: { thoomp: 'flushShot', takes: { tug: ['flushLever', 'flushGurgle', 'flushClunk'], creak: ['flushFlush', 'flushPipes', 'flushRefill'], twang: ['flushPlop', 'flushFanfare', 'flushSplash'] } },
  moo: { thoomp: 'mooShot', takes: { tug: ['mooTugUp', 'mooTugGrunt', 'mooTugBell'], creak: ['mooStretch', 'mooCan', 'mooRattle'], twang: ['mooTwang', 'mooDing', 'mooPop'] } },
  cluck: { thoomp: 'cluckShot', takes: { tug: ['cluckTugUp', 'cluckTugDown', 'cluckTugTwice'], creak: ['cluckScream', 'cluckWheeze', 'cluckBawk'], twang: ['cluckPop', 'cluckBokBawk', 'cluckHonk'] } },
};
export const TAKES: Record<string, string[]> = {
  tug: ['tug', 'tugBoing', 'tugSquelch', 'tugWinch', 'tugHonk'], creak: ['creak', 'creakRubber', 'creakCrank', 'creakSlide', 'creakGroan'],
  twang: ['twang', 'twangSproing', 'twangFwip', 'twangCork', 'twangBoing'], whistle: ['whistle', 'whistleWhirl', 'whistleLoop', 'whistleSlide'],
  stick: ['stick', 'stickThwack', 'stickSchlop', 'stickBoink'], land: ['thudLand', 'thudFlump', 'thudBonk'], splat: ['splat', 'splatSquish', 'splatPlop'],
  wrong: ['wrong', 'wrongHonk', 'wrongKazoo'], dazed: ['tweets', 'cuckoo', 'wobble'],
};
for (const k of Object.keys(SCREAM)) TAKES[k + 'Panic'] = [k + 'Panic', k + 'PanicWail', k + 'PanicYelps'];

const isBrowser = typeof window !== 'undefined';
let ctx: AudioContext | null = null, out: AudioNode | null = null, master: GainNode | null = null, muted = false, sfxOn = true;
/** The last sounds played, by name; only read by the test hook. */
export const heard: string[] = [];
const CORE_SFX = ['thoomp', 'stick', 'pop', 'miss', 'tug', 'creak', 'twang', 'thud', 'ding', 'pluck', 'bass', 'kick', 'snare', 'hat'];
const bufs: Record<string, AudioBuffer> = {}, todo = isBrowser ? [...CORE_SFX] : Object.keys(R);
const gunSound = (k: string) => { for (const g of Object.values(GUN_R)) if (g?.[k]) return g[k]; return undefined; };
/** Renders a single sound buffer once on demand (fast at 22 kHz, never stalls startup). */
function bakeOne(k: string): AudioBuffer | null {
  if (bufs[k]) return bufs[k];
  if (isBrowser && !ctx) return null;
  const spec = R[k] ?? gunSound(k); if (!spec) return null;
  const [sec, gen, peak] = spec, len = Math.max(1, Math.ceil(sec * SR));
  const b = ctx ? ctx.createBuffer(1, len, SR) : new AudioBuffer({ length: len, sampleRate: SR }), d = b.getChannelData(0);
  gen(d); let m = 1e-6; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] *= peak / m;
  return (bufs[k] = b);
}
/** One sound per slice while the page idles, so the first click never stalls. */
function bake() {
  if (isBrowser && !ctx) { baking = false; return; }
  const k = todo.shift(); if (!k) { baking = false; for (const f of done.splice(0)) f(); return; } baking = true;
  bakeOne(k); setTimeout(bake, isBrowser ? 55 : 1);
}
let baking = !isBrowser; const done: (() => void)[] = [], made = new Set<GunId>(); let gun: GunId = 'red';
if (!isBrowser) setTimeout(bake, 10);
/** Builds a gun's sounds, once, in the same idle slices; resolves when they can be played. */
export function prepare(id: GunId): Promise<void> {
  const own = GUN_R[id];
  if (own && !made.has(id)) {
    made.add(id); todo.unshift(...Object.keys(own));
    if (!baking && (!isBrowser || ctx)) { baking = true; setTimeout(bake, 0); }
  }
  if (isBrowser && !ctx) return Promise.resolve();
  return new Promise((ok) => { if (!own || Object.keys(own).every((k) => bufs[k])) ok(); else done.push(ok); });
}
/** From now on the shot and the tug, stretch and launch takes are this gun's, once they are built. */
export function setGun(id: GunId): void { gun = id; void prepare(id); }
const own = (name: string): string[] | null => GUN_TAKES[gun]?.takes[name as 'tug'] ?? null;
function wakeSession(): void {
  try {
    const nav = navigator as unknown as { audioSession?: { type: string } };
    if (nav.audioSession && nav.audioSession.type !== 'playback') nav.audioSession.type = 'playback';
  } catch { /* browser without AudioSession API */ }
}
export function unlock() {
  if (!isBrowser) return;
  wakeSession();
  if (!ctx) {
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC(); const c = ctx.createDynamicsCompressor(), g = ctx.createGain(); g.gain.value = muted ? 0 : 0.8; c.connect(g).connect(ctx.destination); out = c; master = g;
    } catch { ctx = null; return; }
  }
  if (ctx.state !== 'running') {
    void ctx.resume().catch(() => {});
    // iOS Safari requires starting a silent buffer synchronously inside a touch/click gesture to unlock audio
    try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, SR); s.connect(ctx.destination); s.start(0); } catch { /* ignore */ }
  }
  if (todo.length && !baking) { baking = true; setTimeout(bake, 40); }
}
if (isBrowser) {
  const poke = () => { if (!ctx || ctx.state !== 'running') unlock(); };
  for (const ev of ['touchstart', 'touchend', 'pointerdown', 'click', 'keydown'] as const) window.addEventListener(ev, poke, { passive: true, capture: true });
}
/** Silence everything, for an ad or the portal's mute setting. */
export function mute(on: boolean) { muted = on; if (master && ctx) master.gain.setTargetAtTime(on ? 0 : 0.8, ctx.currentTime, 0.02); }
/** Suspends WebAudio when the browser tab/app is hidden so active SFX stop immediately. */
export function suspend(on: boolean) {
  if (!ctx) return;
  if (on) { if (ctx.state === 'running') void ctx.suspend().catch(() => {}); }
  else if (ctx.state !== 'running') { wakeSession(); void ctx.resume().catch(() => {}); }
}
/** Player's own sound-effects toggle (separate from music and portal mute). */
export function setSfx(on: boolean) { sfxOn = on; }
export function play(name: string, rate = 1, vol = 1) {
  if (!sfxOn || muted || !ctx || !out) return;
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
  if (name === 'thoomp') { const t = GUN_TAKES[gun]?.thoomp; if (t) name = t; }
  const buf = bufs[name] ?? bakeOne(name); if (!buf) return;
  if (heard.push(name) > 4000) heard.splice(0, 1000); const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; s.playbackRate.value = rate * (0.94 + Math.random() * 0.12); g.gain.value = vol; s.connect(g).connect(out); s.start();
}

const bags: Record<string, string[]> = {}, lastTake: Record<string, string> = {};
/** Plays a random take of a sound: every take comes up once before any returns, and never the same one twice running. */
export function vary(name: string, rate = 1, vol = 1) {
  const mine = own(name), takes = mine ?? TAKES[name], key = mine ? `${gun}:${name}` : name; if (!takes) { play(name, rate, vol); return; }
  let bag = bags[key];
  if (!bag?.length) { bag = bags[key] = [...takes]; for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } if (bag[bag.length - 1] === lastTake[key]) bag.reverse(); }
  const take = bag.pop()!; lastTake[key] = take; play(take, rate, vol);
}

/** A note at an exact time and pitch, with no random wobble. */
function note(name: string, at: number, semis = 0, vol = 1, isMusic = false) {
  if ((!isMusic && !sfxOn) || muted || !ctx || !out) return;
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
  const buf = bufs[name] ?? bakeOne(name); if (!buf) return;
  if (heard.push(name) > 4000) heard.splice(0, 1000); const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; s.playbackRate.value = 2 ** (semis / 12); g.gain.value = vol; s.connect(g).connect(out); s.start(Math.max(at, ctx.currentTime));
}
/** Rising ladder for a streak of right catches; three quick notes when an order is done. */
export const ladder = (step: number) => { if (ctx) note('ding', ctx.currentTime, [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, step)]); };
export const fanfare = () => { if (ctx) [0, 4, 7, 12].forEach((n, i) => note('ding', ctx!.currentTime + i * 0.08, n, 1)); };
/** The results card adding up: a clack per row, a counter rolling, a chime per star climbing, the till for a prize. */
export function card(what: string, n = 0) {
  if (!ctx) return; const t = ctx.currentTime;
  if (what === 'row') note('clack', t, n, 0.9); else if (what === 'earn') play('tally'); else if (what === 'star') note('chime', t, [0, 4, 7][n] ?? 12, 0.9);
  else if (what === 'prize') play('register'); else if (what === 'nostars') play('sadTrombone'); else if (what === 'done' && n) { fanfare(); note('chime', t + 0.32, 12, 0.7); }
}
/** For the dev page: how many are built, and any that came out broken or silent. */
export function check() { const bad = Object.entries(bufs).filter(([, b]) => { const d = b.getChannelData(0); let m = 0; for (const v of d) { if (!Number.isFinite(v)) return true; m = Math.max(m, Math.abs(v)); } return m < 0.05; }).map(([k]) => k); return { built: Object.keys(bufs).length, of: Object.keys(R).length, waiting: todo.length, bad, kb: Math.round(Object.values(bufs).reduce((a, b) => a + b.length * 4, 0) / 1024) }; }
/** Every sound by name, for the sound board. */
export const names = () => [...Object.keys(R), ...Object.values(GUN_R).flatMap((g) => Object.keys(g!))];

/** Banjo-ish barnyard loop that speeds up and climbs in key as the clock runs down; lower & softer with crickets at night, theremin lead on the moon. */
let next = 0, step = 0, musicPlace: PlaceId = 'farm'; const ROOTS = [0, 0, 5, 7], LICK = [0, 7, 12, 4, 7, 12, 16, 7, 0, 7, 12, 4, 14, 12, 7, 4];
export function setPlace(id: PlaceId): void { musicPlace = id; }
/** Soft, slow tune between rounds (before the first shot, results card, workshop, pause): the place's own instrument, no drums. */
let calmNext = 0, calmStep = 0; const CALM_ROOTS = [0, -3, 5, 7], CALM = [0, 4, 7, 12, 7, 4, 9, 7];
export function ambience(on: boolean) {
  if (!ctx || ctx.state !== 'running' || muted) { if (!on || muted) calmNext = 0; return; } if (!on) { calmNext = 0; return; } if (calmNext < ctx.currentTime) calmNext = ctx.currentTime + 0.05;
  const p = musicPlace, night = p === 'night' || p === 'swamp';
  const lead = p === 'moon' ? 'theremin' : p === 'bay' ? 'iceBell' : p === 'savanna' || p === 'dino' ? 'marimba' : p === 'swamp' ? 'organ' : 'pluck';
  const shift = night ? -12 : 0, vol = night ? 0.22 : 0.3, eighth = 60 / 76 / 2;
  while (calmNext < ctx.currentTime + 0.15) {
    const i = calmStep % 8, bar = Math.floor(calmStep / 8), root = CALM_ROOTS[bar % 4];
    if (i % 2 === 0 || (bar % 2 === 1 && i === 7)) note(lead, calmNext, root + CALM[i] + shift, (i === 0 ? 1 : 0.7) * vol, true);
    if (i === 0) note('bass', calmNext, root - 5, 0.55 * vol, true);
    if (i === 4 && bar % 2 === 0) note('chime', calmNext, root + 12, 0.12, true);
    if (night && calmStep % 32 === 6) note('cricket', calmNext, 0, 0.4, true);
    calmNext += eighth; calmStep++;
  }
}
export function music(on: boolean, timeLeft: number, fever = false) {
  if (!ctx || ctx.state !== 'running' || muted) { if (!on || muted) next = 0; return; } if (!on) { next = 0; return; } if (next < ctx.currentTime) { next = ctx.currentTime + 0.03; }
  const rush = Math.max(0, Math.min(1, (30 - timeLeft) / 30)), last = timeLeft < 10, p = musicPlace;
  const night = p === 'night', moon = p === 'moon', bay = p === 'bay', sav = p === 'savanna', dino = p === 'dino', city = p === 'city', swamp = p === 'swamp';
  const baseBpm = night ? 104 : swamp ? 98 : moon ? 110 : bay ? 114 : city ? 124 : sav ? 122 : dino ? 116 : 118;
  const bpm = baseBpm + rush * (night || swamp ? 48 : 62) + (fever ? 22 : 0), six = 60 / bpm / 4, key = (last ? 2 : rush > 0.4 ? 1 : 0) + (fever ? 2 : 0);
  const vol = night ? 0.58 : swamp ? 0.72 : 1, lead = moon ? 'theremin' : bay ? 'iceBell' : sav ? 'marimba' : dino ? 'tom' : city ? 'brassLead' : swamp ? 'organ' : 'pluck';
  const shift = night ? -12 : swamp ? -5 : 0;
  while (next < ctx.currentTime + 0.12) {
    const i = step % 16, root = ROOTS[Math.floor(step / 16) % 4] + key;
    if (i % 2 === 0 || rush > 0.35) note(lead, next, root + LICK[i] + shift, (i % 4 === 0 ? 0.8 : 0.5) * vol, true);
    if (i % 4 === 0) note('bass', next, root + (i % 8 === 4 ? 7 : 0) - 5, 0.9 * vol, true);
    if (i % 8 === 0 || (last && i % 4 === 0)) note(dino ? 'tom' : 'kick', next, dino ? -7 : 0, vol, true);
    if (i % 8 === 4) note('snare', next, 0, (moon || bay || swamp ? 0.6 : 1) * vol, true);
    if (i % 2 === 0) note('hat', next, 0, (i % 4 === 2 ? 1 : 0.5) * (night || swamp ? 0.45 : moon || bay ? 0.6 : 1), true);
    if ((night || swamp) && step % 32 === 10) note('cricket', next, (step % 64 === 10 ? 0 : 1), 0.75, true);
    if (bay && step % 48 === 8) note('wind', next, (step % 96 === 8 ? 0 : 2), 0.75, true);
    next += six; step++;
  }
}
