/**
 * Yeet's own sound: every instrument and effect is synthesized once into a short sample (plucked
 * strings, brass, drums, a cartoon voice...) and then simply played back. Richer than live beeps,
 * still 0 KB to download, and cheaper on weak laptops: a note is one buffer source, not a stack of
 * oscillators. Extends the shared AudioJuice, so mute, unlock and the rocket loop work as before.
 */
import { AudioJuice } from '../../../shared/audioJuice.ts';

const SR = 32000;
const TAU = Math.PI * 2;
const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);
const noise = (): number => Math.random() * 2 - 1;

type Gen = (d: Float32Array) => void;
/** seconds of sound, the generator, and its peak level after normalizing. */
type Recipe = [number, Gen, number];

/** One-pole low-pass, in place. cut(t) in Hz. */
function lowpass(d: Float32Array, cut: (t: number) => number): void {
  let y = 0;
  for (let i = 0; i < d.length; i++) {
    const a = 1 - Math.exp((-TAU * cut(i / SR)) / SR);
    y += (d[i] - y) * a;
    d[i] = y;
  }
}
/** Two-pole resonator added to `out`: the building block for voices, wood and metal. */
function resonate(src: Float32Array, out: Float32Array, freq: (t: number) => number, bw: number, gain: number): void {
  let y1 = 0;
  let y2 = 0;
  const r = Math.exp((-Math.PI * bw) / SR);
  for (let i = 0; i < src.length; i++) {
    const y = src[i] * (1 - r) + 2 * r * Math.cos((TAU * freq(i / SR)) / SR) * y1 - r * r * y2;
    y2 = y1;
    y1 = y;
    out[i] += y * gain;
  }
}
/** A short, cheap room: a few decaying echoes baked into the sample. */
function room(d: Float32Array, amount: number): void {
  for (const [ms, g] of [[23, 0.5], [41, 0.35], [67, 0.25], [97, 0.16]]) {
    const n = Math.round((ms / 1000) * SR);
    for (let i = d.length - 1; i >= n; i--) d[i] += d[i - n] * g * amount;
  }
}

/** Cartoon voice: buzzy vocal cords through three vowel formants that glide (a → b), with a pitch curve. */
function voice(pitch: (t: number, k: number) => number, a: [number, number, number], b: [number, number, number], dur: number, breath = 0.12): Gen {
  return (d) => {
    const src = new Float32Array(d.length);
    let ph = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / SR;
      const k = t / dur;
      ph += pitch(t, k) / SR;
      const s = ph % 1;
      const glottal = s < 0.6 ? Math.sin((s / 0.6) * Math.PI) ** 2 * (1 - s) : 0;
      const env = Math.min(1, t / 0.02) * Math.min(1, Math.max(0, (1 - k) / 0.25));
      src[i] = (glottal - 0.22 + noise() * breath) * env;
    }
    const mix = (n: 0 | 1 | 2) => (t: number) => a[n] + (b[n] - a[n]) * Math.min(1, t / dur);
    resonate(src, d, mix(0), 90, 5);
    resonate(src, d, mix(1), 120, 3.4);
    resonate(src, d, mix(2), 190, 1.8);
    room(d, 0.25);
  };
}

/** Struck wood/metal: decaying sine modes [freq, level, decay seconds] plus a click. */
function struck(modes: [number, number, number][], click = 0.3): Gen {
  return (d) => {
    for (let i = 0; i < d.length; i++) {
      const t = i / SR;
      let v = t < 0.004 ? noise() * click : 0;
      for (const [f, l, dec] of modes) v += Math.sin(TAU * f * t) * l * Math.exp(-t / dec);
      d[i] = v;
    }
  };
}

const RECIPES: Record<string, Recipe> = {
  // ---- band
  kick: [0.28, (d) => {
    let ph = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / SR;
      ph += (48 + 130 * Math.exp(-t / 0.022)) / SR;
      d[i] = Math.tanh(Math.sin(TAU * ph) * 1.8) * Math.exp(-t / 0.09) + (t < 0.003 ? noise() * 0.4 : 0);
    }
  }, 0.9],
  snare: [0.22, (d) => {
    for (let i = 0; i < d.length; i++) {
      const t = i / SR;
      d[i] = Math.sin(TAU * 190 * t) * 0.6 * Math.exp(-t / 0.045) + noise() * 0.7 * Math.exp(-t / 0.06);
    }
    room(d, 0.25);
  }, 0.7],
  hat: [0.07, (d) => {
    let p = 0;
    for (let i = 0; i < d.length; i++) {
      const n = noise();
      d[i] = (n - p) * Math.exp(-i / SR / 0.016);
      p = n;
    }
  }, 0.5],
  shaker: [0.09, (d) => {
    let p = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / SR;
      const n = noise();
      d[i] = (n - p * 0.8) * Math.min(1, t / 0.02) * Math.exp(-t / 0.022);
      p = n;
    }
  }, 0.35],
  // Plucked string (Karplus-Strong) at A3.
  pluck: [0.7, (d) => {
    const n = Math.round(SR / 220);
    const buf = new Float32Array(n);
    for (let i = 0; i < n; i++) buf[i] = noise();
    for (let i = 0; i < d.length; i++) {
      const j = i % n;
      d[i] = buf[j];
      buf[j] = (buf[j] + buf[(j + 1) % n]) * 0.4965;
    }
    lowpass(d, () => 4200);
  }, 0.75],
  // Round tuba/upright bass at A1.
  bass: [0.5, (d) => {
    for (let i = 0; i < d.length; i++) {
      const t = i / SR;
      const p = TAU * 55 * t;
      const v = Math.sin(p) + 0.55 * Math.sin(2 * p) * Math.exp(-t / 0.18) + 0.35 * Math.sin(3 * p) * Math.exp(-t / 0.1) + 0.2 * Math.sin(4 * p) * Math.exp(-t / 0.06);
      d[i] = Math.tanh(v * 1.3) * Math.min(1, t / 0.006) * Math.exp(-t / 0.2) * Math.min(1, (0.5 - t) / 0.05);
    }
  }, 0.85],
  // Brass section hit at A3: three detuned saws with an opening filter.
  brass: [0.55, (d) => {
    for (let i = 0; i < d.length; i++) {
      const t = i / SR;
      let v = 0;
      for (const f of [219.2, 220, 221.1]) v += ((f * t) % 1) * 2 - 1;
      d[i] = v * Math.min(1, t / 0.025) * Math.min(1, Math.max(0, (0.5 - t) / 0.2));
    }
    lowpass(d, (t) => 500 + 2600 * Math.min(1, t / 0.05) * Math.exp(-t / 0.25));
    lowpass(d, () => 3800);
    room(d, 0.3);
  }, 0.7],
  // Cheeky whistle at A5 with vibrato.
  whistle: [0.6, (d) => {
    let ph = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / SR;
      ph += (880 * (1 - 0.05 * Math.exp(-t / 0.02)) * (1 + 0.009 * Math.sin(TAU * 5.8 * t) * Math.min(1, t / 0.15))) / SR;
      d[i] = (Math.sin(TAU * ph) + 0.12 * Math.sin(TAU * 2 * ph) + noise() * 0.05) * Math.min(1, t / 0.03) * Math.min(1, Math.max(0, (0.6 - t) / 0.25));
    }
    room(d, 0.4);
  }, 0.55],
  // Marimba at A4.
  marimba: [0.5, struck([[440, 1, 0.16], [1756, 0.35, 0.04], [4320, 0.12, 0.015]], 0.15), 0.75],
  // Little bell at A5.
  bell: [0.8, struck([[880, 1, 0.3], [1766, 0.45, 0.18], [2650, 0.2, 0.1], [4780, 0.22, 0.06]], 0.1), 0.6],

  // ---- effects
  // Springy boing: a wobbling pitch that settles, like a ruler on a desk.
  boing: [0.55, (d) => {
    let ph = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / SR;
      const f = 200 * (1 + 0.9 * (1 - Math.exp(-t / 0.07))) * (1 + 0.22 * Math.sin(TAU * 17 * t) * Math.exp(-t / 0.2));
      ph += f / SR;
      d[i] = (Math.sin(TAU * ph) + 0.4 * Math.sin(TAU * 2 * ph) + 0.22 * Math.sin(TAU * 3.01 * ph)) * Math.min(1, t / 0.004) * Math.exp(-t / 0.16);
    }
    room(d, 0.2);
  }, 0.6],
  // Hollow coconut bonk.
  bonk: [0.25, struck([[310, 1, 0.05], [735, 0.7, 0.03], [1240, 0.35, 0.018], [120, 0.8, 0.05]], 0.6), 0.85],
  slap: [0.16, (d) => {
    for (let i = 0; i < d.length; i++) {
      const t = i / SR;
      d[i] = noise() * Math.exp(-t / 0.018) + Math.sin(TAU * (140 - t * 400) * t) * 0.8 * Math.exp(-t / 0.04);
    }
    lowpass(d, () => 3600);
  }, 0.8],
  // Crates, desks, printers: a burst of cracks, splinters after.
  smash: [0.5, (d) => {
    const hits = [0, 0.012, 0.03, 0.055, 0.09, 0.14, 0.2];
    const src = new Float32Array(d.length);
    for (const h of hits) {
      const i0 = Math.round(h * SR);
      const g = Math.exp(-h / 0.1);
      for (let i = i0; i < src.length; i++) src[i] += noise() * g * Math.exp(-(i - i0) / SR / 0.012);
    }
    for (let i = 0; i < d.length; i++) d[i] = src[i] * 0.35;
    resonate(src, d, () => 420, 120, 5);
    resonate(src, d, () => 980, 200, 4);
    resonate(src, d, () => 2300, 300, 3);
  }, 0.75],
  tinkle: [0.55, (d) => {
    for (let k = 0; k < 9; k++) {
      const i0 = Math.round(Math.random() * 0.25 * SR);
      const f = 2300 + Math.random() * 4200;
      for (let i = i0; i < d.length; i++) {
        const t = (i - i0) / SR;
        d[i] += Math.sin(TAU * f * t) * Math.exp(-t / 0.05) * 0.5;
      }
    }
  }, 0.35],
  boom: [1.3, (d) => {
    for (let i = 0; i < d.length; i++) {
      const t = i / SR;
      const crackle = Math.random() < 0.004 * Math.exp(-t / 0.4) ? noise() * 3 : 0;
      d[i] = Math.tanh((noise() * 1.6 + crackle) * Math.exp(-t / 0.28) * Math.min(1, t / 0.002) * 1.5);
    }
    lowpass(d, (t) => 160 + 3800 * Math.exp(-t / 0.12));
    let ph = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / SR;
      ph += (36 + 70 * Math.exp(-t / 0.06)) / SR;
      d[i] += Math.sin(TAU * ph) * 0.7 * Math.exp(-t / 0.3);
    }
    room(d, 0.35);
  }, 0.95],
  whoosh: [0.55, (d) => {
    const src = new Float32Array(d.length);
    for (let i = 0; i < d.length; i++) src[i] = noise() * Math.sin(Math.min(1, i / SR / 0.5) * Math.PI) ** 2;
    resonate(src, d, (t) => 350 + 1900 * Math.sin(Math.min(1, t / 0.45) * Math.PI), 420, 4);
    resonate(src, d, (t) => 700 + 3200 * Math.sin(Math.min(1, t / 0.4) * Math.PI), 900, 2);
  }, 0.6],
  coin: [0.5, (d) => {
    const ding = (t0: number, f: number, g: number) => {
      for (let i = Math.round(t0 * SR); i < d.length; i++) {
        const t = i / SR - t0;
        d[i] += (Math.sin(TAU * f * t) + 0.4 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t / 0.03) + 0.25 * Math.sin(TAU * f * 2 * t)) * g * Math.exp(-t / 0.11);
      }
    };
    ding(0, 1318.5, 0.7);
    ding(0.055, 1975.5, 1);
  }, 0.5],
  pop: [0.09, (d) => {
    let ph = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / SR;
      ph += (500 + 1400 * (t / 0.05)) / SR;
      d[i] = Math.sin(TAU * ph) * Math.exp(-t / 0.018);
    }
  }, 0.5],

  // ---- cartoon voices
  // "WAAAAH!": up, wobble, and away.
  wah: [0.95, voice((t, k) => 290 + 260 * Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.75) + 16 * Math.sin(TAU * 8 * t), [520, 1000, 2500], [850, 1400, 2700], 0.95), 0.6],
  // "OOF!"
  oof: [0.26, voice((_t, k) => 250 - 110 * k, [430, 900, 2300], [330, 640, 2200], 0.26, 0.2), 0.75],
  // "HEY!"
  hey: [0.34, voice((_t, k) => 330 + 120 * Math.sin(k * Math.PI), [560, 1750, 2500], [340, 2250, 2900], 0.34), 0.6],
  // "WHOOAA!" for people sent flying.
  whoa: [0.75, voice((t, k) => 420 - 170 * k + 12 * Math.sin(TAU * 7 * t), [360, 720, 2300], [700, 1150, 2500], 0.75), 0.55],
  // "WHEEE!"
  whee: [0.7, voice((t, k) => 430 + 280 * Math.sin(k * Math.PI * 0.8) + 14 * Math.sin(TAU * 7.5 * t), [310, 2250, 2950], [300, 2350, 3050], 0.7), 0.5],
};

type Voice = 'wah' | 'oof' | 'hey' | 'whoa' | 'whee';

// ---------------------------------------------------------------- the tune
// Bouncy office ska in F: tuba on the beats, guitar on the off-beats, brass stabs, a cheeky whistle.
// 16 bars (A A B A'), swung. Chords per bar, root as a MIDI note near F2.
const CH: Record<string, { r: number; n: number[] }> = {
  F: { r: 41, n: [60, 65, 69] },
  Dm: { r: 38, n: [62, 65, 69] },
  Bb: { r: 46, n: [62, 65, 70] },
  C: { r: 36, n: [60, 64, 67] },
  Gm: { r: 43, n: [62, 67, 70] },
  A7: { r: 45, n: [61, 64, 67] },
  Fd: { r: 41, n: [59, 65, 68] },
};
const SONG = ['F', 'Dm', 'Bb', 'C', 'F', 'Dm', 'Gm', 'C', 'Bb', 'Fd', 'F', 'Dm', 'Gm', 'C', 'F', 'C'];
/** Melody per bar: [sixteenth, midi, length in sixteenths]. */
const TUNE: [number, number, number][][] = [
  [[0, 77, 2], [3, 77, 1], [4, 81, 2], [6, 84, 3], [10, 81, 2], [12, 79, 2], [14, 77, 2]],
  [[0, 74, 3], [4, 77, 2], [6, 81, 4], [12, 79, 2], [14, 77, 2]],
  [[0, 82, 2], [3, 82, 1], [4, 81, 2], [6, 79, 2], [8, 77, 2], [10, 79, 2], [12, 81, 4]],
  [[0, 79, 6], [8, 76, 2], [10, 77, 2], [12, 79, 2], [14, 82, 2]],
  [[0, 81, 2], [3, 81, 1], [4, 84, 2], [6, 89, 3], [10, 86, 2], [12, 84, 2], [14, 81, 2]],
  [[0, 86, 3], [4, 84, 2], [6, 81, 4], [12, 79, 2], [14, 81, 2]],
  [[0, 82, 2], [2, 81, 2], [4, 79, 2], [6, 82, 2], [8, 86, 4], [12, 84, 4]],
  [[0, 84, 4], [6, 82, 1], [7, 81, 1], [8, 79, 3], [12, 76, 4]],
  [[0, 74, 2], [2, 77, 2], [4, 82, 4], [8, 81, 2], [10, 82, 2], [12, 86, 4]],
  [[0, 83, 4], [4, 86, 2], [6, 89, 4], [12, 86, 2], [14, 83, 2]],
  [[0, 84, 2], [3, 84, 1], [4, 81, 2], [6, 77, 4], [12, 81, 2], [14, 84, 2]],
  [[0, 86, 6], [8, 81, 2], [10, 79, 2], [12, 77, 4]],
  [[0, 79, 2], [2, 82, 2], [4, 86, 2], [6, 84, 2], [8, 82, 2], [10, 81, 2], [12, 79, 2], [14, 82, 2]],
  [[0, 84, 2], [3, 84, 1], [4, 88, 2], [6, 91, 4], [12, 88, 2], [14, 84, 2]],
  [[0, 89, 4], [6, 84, 2], [8, 81, 2], [10, 84, 2], [12, 89, 4]],
  [[0, 88, 2], [4, 84, 2], [8, 79, 2], [12, 72, 2]],
];

class YeetAudio extends AudioJuice {
  private bank = new Map<string, AudioBuffer>();
  private bankCtx: AudioContext | null = null;
  private lastAt = new Map<string, number>();
  private band: GainNode | null = null;
  private tone: BiquadFilterNode | null = null;
  private focusNow: 'menu' | 'play' | 'fever' = 'menu';

  constructor() {
    super();
    this.setCustomMusic({ bpm: 126, steps: SONG.length * 16, step: (i, t, d, x, k) => this.bar(i, t, d, x, k) });
  }

  /** Synthesize a sample on first use. warmUp() makes them all ahead of time, a few ms each. */
  private sample(ctx: AudioContext, id: string): AudioBuffer {
    if (this.bankCtx !== ctx) {
      this.bank.clear();
      this.bankCtx = ctx;
    }
    let b = this.bank.get(id);
    if (!b) {
      const [sec, gen, level] = RECIPES[id];
      b = ctx.createBuffer(1, Math.round(sec * SR), SR);
      const d = b.getChannelData(0);
      gen(d);
      let peak = 1e-6;
      for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
      const fade = Math.round(0.012 * SR);
      for (let i = 0; i < d.length; i++) d[i] *= (level / peak) * Math.min(1, (d.length - i) / fade);
      this.bank.set(id, b);
    }
    return b;
  }

  private warming = false;
  private warmUp(): void {
    if (this.warming) return;
    this.warming = true;
    const ids = Object.keys(RECIPES);
    const next = (): void => {
      const g = this.getGraph();
      const id = ids.shift();
      if (!g) this.warming = false; // muted: try again at the next unlock
      if (!g || !id) return;
      this.sample(g.ctx, id);
      window.setTimeout(next, 30);
    };
    window.setTimeout(next, 0);
  }

  public override unlock(): void {
    super.unlock();
    this.warmUp();
  }

  private hit(id: string, vol: number, rate = 1, delay = 0, gapMs = 35): void {
    const g = this.getGraph();
    if (!g) return;
    // A pile-up of the same sound in one instant only gets louder and muddier: skip the copies.
    const now = g.ctx.currentTime;
    if (!delay) {
      if (now - (this.lastAt.get(id) ?? -9) < gapMs / 1000) return;
      this.lastAt.set(id, now);
    }
    this.play(g.ctx, g.sfx, id, now + delay, vol, rate);
  }

  private play(ctx: AudioContext, out: AudioNode, id: string, at: number, vol: number, rate: number, len = 0): void {
    const src = ctx.createBufferSource();
    src.buffer = this.sample(ctx, id);
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, at);
    if (len > 0) {
      g.gain.setValueAtTime(vol, at + len);
      g.gain.linearRampToValueAtTime(0, at + len + 0.05);
    }
    src.connect(g).connect(out);
    src.start(at);
    if (len > 0) src.stop(at + len + 0.06); // only allowed after start()
    src.onended = () => g.disconnect();
  }

  // ---------------------------------------------------------------- music
  private musicOut(ctx: AudioContext, sfx: AudioNode): AudioNode {
    if (!this.band || this.band.context !== ctx) {
      this.band = ctx.createGain();
      this.tone = ctx.createBiquadFilter();
      this.tone.type = 'lowpass';
      this.band.connect(this.tone).connect(sfx);
      this.applyFocus(0.01);
    }
    return this.band;
  }

  private applyFocus(tc: number): void {
    if (!this.band || !this.tone) return;
    const t = this.band.context.currentTime;
    const f = this.focusNow;
    this.band.gain.setTargetAtTime(this.musicMuted ? 0 : f === 'menu' ? 0.3 : f === 'play' ? 0.38 : 0.44, t, tc);
    this.tone.frequency.setTargetAtTime(f === 'menu' ? 3200 : f === 'play' ? 7500 : 14000, t, tc);
  }

  public override setMusicFocus(focus: 'menu' | 'play' | 'fever'): void {
    super.setMusicFocus(focus);
    if (focus === this.focusNow) return;
    this.focusNow = focus;
    this.applyFocus(0.2);
  }

  public override setMusicMuted(muted: boolean): void {
    super.setMusicMuted(muted);
    this.applyFocus(0.05);
  }

  /** One sixteenth of the tune. Layers join as the flight heats up (x = intensity 0..1). */
  private bar(i: number, time: number, d: number, x: number, key: number): void {
    const g = this.getGraph();
    // Back from a mute or a hidden tab: skip the missed notes instead of playing them all at once.
    if (!g || time < g.ctx.currentTime - 0.05) return;
    const out = this.musicOut(g.ctx, g.sfx);
    const bar = Math.floor(i / 16);
    const s = i % 16;
    const t = s % 2 ? time + d * 0.22 : time; // swing
    const chord = CH[SONG[bar]];
    const menu = this.focusNow === 'menu';
    const note = (id: string, base: number, midi: number, vol: number, len = 0, at = t) => this.play(g.ctx, out, id, at, vol * (0.92 + Math.random() * 0.16), hz(midi + key) / base, len);
    const drum = (id: string, vol: number) => this.play(g.ctx, out, id, t, vol, 0.97 + Math.random() * 0.06);

    // Tuba: root, fifth, with a walk into the next chord.
    if (s === 0) note('bass', 55, chord.r, 0.75);
    if (s === 8) note('bass', 55, chord.r + (chord.r > 42 ? -5 : 7), 0.66);
    if (s === 14 && bar % 2 === 1) {
      const to = CH[SONG[(bar + 1) % SONG.length]].r;
      note('bass', 55, to + (to > chord.r ? -1 : 1), 0.5);
    }
    // Off-beat guitar: the ska "chk".
    if (s % 4 === 2) for (const n of chord.n) note('pluck', 220, n, menu ? 0.16 : 0.2, d * 0.9, t + Math.random() * 0.008);

    if (menu) {
      // Waiting at the slingshot: a lazy marimba hums the tune.
      for (const [at, m] of TUNE[bar]) if (at === s) note('marimba', 440, m - 12, 0.3);
      if (s === 4 || s === 12) drum('shaker', 0.4);
      return;
    }

    // Drums
    const fill = bar % 8 === 7 && s >= 12;
    if (s === 0 || s === 8 || (x > 0.45 && s === 10)) drum('kick', 0.75);
    if (s === 4 || s === 12 || fill) drum('snare', fill ? 0.3 + (s - 12) * 0.1 : 0.5);
    if (s % 2 === 0) drum('hat', s % 4 === 2 ? 0.32 : 0.16);
    else if (x > 0.5) drum('shaker', 0.3);

    // Melody: whistled, joined by brass when it gets wild.
    for (const [at, m, len] of TUNE[bar]) {
      if (at !== s) continue;
      note('whistle', 880, m, 0.2 + x * 0.1, len * d * 0.95);
      if (x > 0.6) note('brass', 220, m - 12, 0.17 + (x - 0.6) * 0.25, len * d * 0.8);
    }
    // Brass stabs answer the tune.
    if (x > 0.3 && (s === 6 || (s === 14 && bar % 2 === 0))) for (const n of chord.n) note('brass', 220, n, 0.12 + x * 0.06, d * 1.3);
    // Marimba runs under a hot streak.
    if (x > 0.75) note('marimba', 440, chord.n[(s * 2 + bar) % 3] + (s % 4 < 2 ? 12 : 0), 0.16);
  }

  // ---------------------------------------------------------------- effects (same names as the shared ones)
  public playVoice(v: Voice, vol = 0.6, rate = 1): void {
    this.hit(v, vol, rate * (0.93 + Math.random() * 0.14), 0, 260);
  }
  public override playBoing(baseFreq = 190): void {
    this.hit('boing', 0.55, Math.max(0.55, Math.min(2.1, baseFreq / 200)) * (0.97 + Math.random() * 0.06));
  }
  public override playBonk(): void {
    this.hit('bonk', 0.6, 0.85 + Math.random() * 0.35);
    this.hit('slap', 0.4, 0.9 + Math.random() * 0.2);
  }
  public override playWhoosh(strength = 1): void {
    this.hit('whoosh', 0.5 * Math.min(1.4, 0.5 + strength * 0.6), 1.25 - Math.min(0.5, strength * 0.25));
  }
  public override playExplosion(size = 1): void {
    this.hit('boom', 0.55 + 0.2 * Math.min(2, size), 1.35 - Math.min(0.55, size * 0.3), 0, 60);
  }
  public override playSmash(): void {
    this.hit('smash', 0.6, 0.8 + Math.random() * 0.5);
    if (Math.random() < 0.4) this.hit('tinkle', 0.4, 0.9 + Math.random() * 0.3);
  }
  public override playCoin(): void {
    this.hit('coin', 0.42, 0.98 + Math.random() * 0.05);
  }
  /** Combo ladder: climbs a happy scale in the tune's key, so streaks sound like part of the music. */
  public override playCombo(step = 0): void {
    const scale = [0, 2, 4, 7, 9];
    const n = Math.max(0, Math.min(14, Math.floor(step)));
    const midi = 65 + scale[n % 5] + 12 * Math.floor(n / 5);
    this.hit('marimba', 0.5, hz(midi) / 440);
    if (n >= 4) this.hit('bell', 0.22, hz(midi + 12) / 880);
  }
  public override playChordFanfare(): void {
    [[65, 0], [69, 0.09], [72, 0.18], [77, 0.3]].forEach(([m, t], k) => {
      this.hit('brass', 0.4, hz(m) / 220, t + 0.001);
      if (k === 3) for (const n of [69, 72]) this.hit('brass', 0.3, hz(n) / 220, t);
      this.hit('bell', 0.2, hz(m + 12) / 880, t + 0.001);
    });
  }
  public override playMissionComplete(): void {
    [72, 77, 81, 84, 89].forEach((m, i) => this.hit('bell', 0.35, hz(m) / 880, i * 0.07 + 0.001));
    this.hit('brass', 0.35, hz(65) / 220, 0.28);
    this.hit('brass', 0.3, hz(72) / 220, 0.28);
  }
  /** Sad trombone: wah, wah, waaah. */
  public override playFail(): void {
    [62, 61, 60, 59].forEach((m, i) => this.hit('brass', 0.4, hz(m - 5) / 220, i * 0.2 + 0.001));
  }
  public playPop(): void {
    this.hit('pop', 0.5, 0.9 + Math.random() * 0.3);
  }
}

export const audioJuice = new YeetAudio();
