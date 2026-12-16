/**
 * Zero-KB procedural Web Audio SFX + Adaptive Vertical-Remixing Music Engine.
 * - Routes all audio through a DynamicsCompressorNode to prevent clipping.
 * - Harmonic pentatonic SFX synced to each theme's musical key (Balatro/Peggle/Candy Crush feel).
 * - 4-stem adaptive procedural soundtrack (base -> drums -> driving arp -> fever lead) with
 *   real-time intensity curve (0..1) and smooth low-pass filter sweeps between menu & gameplay.
 * - 100% backward-compatible with all existing Quick Games Studio methods.
 */

export type MusicTheme = 'toy-arcade' | 'cyber-botanical' | 'office-funk';
export type ScaleKind = 'majorPent' | 'minorPent';

// Semitone offsets for consonant harmonic combo ladders
const SCALES: Record<ScaleKind, number[]> = {
  majorPent: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31],
  minorPent: [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27, 29, 31],
};

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** A game's own soundtrack, driven by the shared clock: called once per sixteenth note. */
export interface CustomMusic {
  bpm: number;
  /** Length of the loop in sixteenths. */
  steps: number;
  step: (index: number, time: number, sixteenthSec: number, intensity: number, transpose: number) => void;
}

export class AudioJuice {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  public muted = false;
  public musicMuted = false;

  // Adaptive music sequencer state
  private musicTheme: MusicTheme | null = null;
  private musicIntensity = 0; // 0..1 continuous vertical-remixing driver
  private musicFocus: 'menu' | 'play' | 'fever' = 'menu';
  /** Optional key shift (semitones) and tempo multiplier, e.g. per level. Defaults leave every theme unchanged. */
  private musicTranspose = 0;
  private musicTempo = 1;
  private musicTimer: number | null = null;
  private nextStepTime = 0;
  private stepIndex = 0;

  private noiseBuffer: AudioBuffer | null = null;
  private loopSrc: AudioBufferSourceNode | null = null;
  private loopGain: GainNode | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.14;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.85;

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 1.0;

      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 700;
      this.musicFilter.Q.value = 1.0;

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.musicMuted ? 0.0001 : 0.24;

      this.sfxBus.connect(this.compressor);
      this.musicBus.connect(this.musicFilter);
      this.musicFilter.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private getSfxOut(ctx: AudioContext): AudioNode {
    return this.sfxBus ?? ctx.destination;
  }

  /** The live audio nodes, for games that play their own samples or custom music through the same mute and compressor. Null while muted. */
  public getGraph(): { ctx: AudioContext; sfx: AudioNode; music: AudioNode } | null {
    const ctx = this.ensureContext();
    return ctx && this.sfxBus && this.musicBus ? { ctx, sfx: this.sfxBus, music: this.musicBus } : null;
  }

  private customMusic: CustomMusic | null = null;
  /** Replace the built-in themes with a game's own tune (same clock, tempo, key and intensity controls). */
  public setCustomMusic(music: CustomMusic | null): void {
    this.customMusic = music;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && this.musicTheme && this.musicTimer === null) {
      this.startSchedulerLoop();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.setLoop(false);
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.03);
      }
    } else if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0.85, this.ctx.currentTime, 0.04);
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    }
  }

  public setMusicMuted(muted: boolean): void {
    this.musicMuted = muted;
    if (this.musicBus && this.ctx) {
      this.musicBus.gain.setTargetAtTime(muted ? 0.0001 : 0.24, this.ctx.currentTime, 0.08);
    }
  }

  // =========================================================================
  // ADAPTIVE VERTICAL-REMIXING PROCEDURAL MUSIC
  // =========================================================================

  public startMusic(theme: MusicTheme): void {
    this.musicTheme = theme;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.musicTimer === null) {
      this.startSchedulerLoop();
    }
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  /** Shift the music key (semitones, applied to tonal notes only) and tempo (1 = theme default). */
  public setMusicKey(semitones: number, tempo = 1): void {
    this.musicTranspose = Math.max(-12, Math.min(12, semitones));
    this.musicTempo = Math.max(0.5, Math.min(1.6, tempo));
  }

  public setMusicIntensity(intensity: number): void {
    this.musicIntensity = Math.max(0, Math.min(1, intensity));
  }

  /** Smoothly opens/closes the music low-pass filter between menu, play, and fever. */
  public setMusicFocus(focus: 'menu' | 'play' | 'fever'): void {
    if (this.musicFocus === focus) return;
    this.musicFocus = focus;
    if (!this.ctx || !this.musicFilter || !this.musicBus) return;
    const t = this.ctx.currentTime;
    const targetHz = focus === 'menu' ? 1450 : focus === 'fever' ? 12000 : 5400;
    const targetVol = this.musicMuted ? 0.0001 : focus === 'menu' ? 0.19 : focus === 'fever' ? 0.31 : 0.25;
    this.musicFilter.frequency.setTargetAtTime(targetHz, t, 0.16);
    this.musicBus.gain.setTargetAtTime(targetVol, t, 0.16);
  }

  private startSchedulerLoop(): void {
    if (!this.ctx) return;
    this.nextStepTime = this.ctx.currentTime + 0.06;
    this.stepIndex = 0;
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);

    // Web Audio lookahead clock (25ms poll scheduling 120ms ahead -> jitter-free rhythm)
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.muted || this.musicMuted || !this.musicTheme || this.ctx.state !== 'running') {
        return;
      }
      const custom = this.customMusic;
      const bpm = (custom ? custom.bpm : this.musicTheme === 'toy-arcade' ? 124 : this.musicTheme === 'office-funk' ? 108 : 118) * this.musicTempo;
      const sixteenthSec = 60 / bpm / 4;
      while (this.nextStepTime < this.ctx.currentTime + 0.14) {
        if (custom) {
          custom.step(this.stepIndex, this.nextStepTime, sixteenthSec, this.musicIntensity, this.musicTranspose);
        } else if (this.musicTheme === 'toy-arcade') {
          this.scheduleToyArcadeStep(this.stepIndex, this.nextStepTime, sixteenthSec);
        } else if (this.musicTheme === 'office-funk') {
          this.scheduleOfficeFunkStep(this.stepIndex, this.nextStepTime, sixteenthSec);
        } else {
          this.scheduleCyberBotanicalStep(this.stepIndex, this.nextStepTime, sixteenthSec);
        }
        this.nextStepTime += sixteenthSec;
        this.stepIndex = (this.stepIndex + 1) % (custom ? custom.steps : 64);
      }
    }, 25);
  }

  /** Cheeky elevator-funk: Fmaj7 - Em7 - Dm7 - G7, electric-piano stabs, slap bass, brass lead at fever. */
  private scheduleOfficeFunkStep(step: number, time: number, dur: number): void {
    if (!this.ctx || !this.musicBus) return;
    const bar = Math.floor(step / 16);
    const sub = step % 16;
    const intensity = this.musicIntensity;
    // Light swing: off 16ths land a touch late.
    const t = sub % 2 === 1 ? time + dur * 0.16 : time;

    // Stem 1: syncopated bass + e-piano chord stabs (always on).
    const roots = [41, 40, 38, 43]; // F2 E2 D2 G2
    const bass = [0, -1, -1, 12, -1, -1, 7, -1, 0, -1, 10, -1, 12, -1, 7, 5];
    if (bass[sub] >= 0) this.playMusicNote(midiToHz(roots[bar] + bass[sub]), t, dur * 1.3, 'triangle', 0.26);
    const chords = [
      [65, 69, 72, 76], // Fmaj7
      [64, 67, 71, 74], // Em7
      [62, 65, 69, 72], // Dm7
      [65, 67, 71, 74], // G7 (no root)
    ];
    if (sub === 3 || sub === 10 || (sub === 14 && bar % 2 === 1)) {
      for (const n of chords[bar]) this.playMusicNote(midiToHz(n), t, dur * 1.1, 'sine', 0.05);
    }

    // Stem 2: kick + snap (play focus or a little intensity).
    if (intensity >= 0.15 || this.musicFocus !== 'menu') {
      const g = Math.min(1, 0.5 + intensity * 0.6);
      if (sub === 0 || sub === 7 || sub === 8) this.playMusicKick(t, (sub === 7 ? 0.14 : 0.27) * g, 120, 45);
      if (sub === 4 || sub === 12) this.playMusicHat(t, 0.13 * g, 1500, 0.09);
    }

    // Stem 3: 16th hats + clavinet riff.
    if (intensity >= 0.4) {
      const layer = Math.min(1, (intensity - 0.32) / 0.4);
      this.playMusicHat(t, (sub % 4 === 2 ? 0.06 : 0.035) * layer, 7000, 0.025);
      const riff = [0, -1, 3, 5, -1, 7, -1, 5, 3, -1, 0, -1, 3, -1, 5, -1];
      if (riff[sub] >= 0) this.playMusicNote(midiToHz(chords[bar][0] + riff[sub]), t, dur * 0.5, 'square', 0.022 * layer);
    }

    // Stem 4: brassy fever lead.
    if (intensity >= 0.7) {
      const fever = Math.min(1, (intensity - 0.62) / 0.35);
      const lead = [81, -1, -1, 79, -1, 77, -1, 76, -1, -1, 77, 79, -1, 81, -1, 84];
      const n = lead[sub] - (bar === 3 ? 2 : 0);
      if (lead[sub] > 0) {
        this.playMusicNote(midiToHz(n), t, dur * 1.4, 'sawtooth', 0.03 * fever);
        this.playMusicNote(midiToHz(n - 12), t, dur * 1.4, 'triangle', 0.05 * fever);
      }
    }
  }

  private scheduleToyArcadeStep(step: number, time: number, dur: number): void {
    if (!this.ctx || !this.musicBus) return;
    const bar = Math.floor(step / 16); // 4-bar chord progression: C - G - Am - F
    const sub = step % 16;
    const intensity = this.musicIntensity;

    // Stem 1 (Base): Funky bouncy C-major bassline + warm marimba pulse
    const bassRoots = [48, 55, 57, 53]; // C3, G3, A3, F3
    const bassPattern = [0, -1, 0, 12, -1, 7, 0, -1, 0, -1, 7, -1, 5, 7, -1, 12];
    const bassOff = bassPattern[sub];
    if (bassOff >= 0) {
      this.playMusicNote(midiToHz(bassRoots[bar] + bassOff - 12), time, dur * 1.4, 'triangle', 0.24);
    }

    // Marimba off-beat chords
    const chords = [
      [60, 64, 67], // C
      [59, 62, 67], // G
      [60, 64, 69], // Am
      [60, 65, 69], // F
    ];
    if (sub === 2 || sub === 6 || sub === 10 || sub === 14) {
      for (const n of chords[bar]) {
        this.playMusicNote(midiToHz(n), time, dur * 0.85, 'sine', 0.065);
      }
    }

    // Stem 2 (Intensity >= 0.2): Crisp bouncy arcade kick & clap
    if (intensity >= 0.18 || this.musicFocus !== 'menu') {
      const drumGain = Math.min(1, 0.45 + intensity * 0.7);
      if (sub === 0 || sub === 4 || sub === 8 || sub === 12) {
        this.playMusicKick(time, 0.28 * drumGain, 128, 44);
      }
      if (sub === 4 || sub === 12) {
        this.playMusicHat(time, 0.11 * drumGain, 1800, 0.075);
      }
    }

    // Stem 3 (Intensity >= 0.45): 16th hi-hats + sparkling toy-pop arp
    if (intensity >= 0.42) {
      const layer = Math.min(1, (intensity - 0.35) / 0.4);
      if (sub % 2 === 1) {
        this.playMusicHat(time, 0.055 * layer, 6500, 0.03);
      }
      const arpNotes = [60, 64, 67, 72, 74, 72, 67, 64];
      if (sub % 2 === 0) {
        const note = arpNotes[(sub / 2 + bar * 2) % arpNotes.length];
        this.playMusicNote(midiToHz(note), time, dur * 0.9, 'triangle', 0.075 * layer);
      }
    }

    // Stem 4 (Fever >= 0.75): Bright celebratory toy-bell top melody
    if (intensity >= 0.72) {
      const fever = Math.min(1, (intensity - 0.65) / 0.35);
      const lead = [76, -1, 79, -1, 84, -1, 79, 76, 74, -1, 72, -1, 74, 76, 79, -1];
      const n = lead[sub];
      if (n > 0) {
        this.playMusicNote(midiToHz(n), time, dur * 1.6, 'sine', 0.11 * fever);
        this.playMusicNote(midiToHz(n + 12), time, dur * 0.7, 'sine', 0.04 * fever);
      }
    }
  }

  private scheduleCyberBotanicalStep(step: number, time: number, dur: number): void {
    if (!this.ctx || !this.musicBus) return;
    const bar = Math.floor(step / 16); // Dm - Bb - C - Am (hypnotic synth-botanical)
    const sub = step % 16;
    const intensity = this.musicIntensity;

    // Stem 1 (Base): Warm analog 8th-note sub-bass pulse + airy glass pad
    const roots = [38, 34, 36, 33]; // D2, Bb1, C2, A1
    if (sub % 2 === 0) {
      const accent = sub % 4 === 0 ? 0.25 : 0.17;
      this.playMusicNote(midiToHz(roots[bar]), time, dur * 1.6, 'sawtooth', accent * 0.72);
      this.playMusicNote(midiToHz(roots[bar] + 12), time, dur * 1.1, 'triangle', accent * 0.45);
    }

    // Bioluminescent pad swell on beat 1 of each bar
    const pads = [
      [62, 65, 69], // Dm
      [58, 62, 65], // Bb
      [60, 64, 67], // C
      [57, 60, 64], // Am
    ];
    if (sub === 0) {
      for (const n of pads[bar]) {
        this.playMusicNote(midiToHz(n), time, dur * 14, 'sine', 0.055);
      }
    }

    // Stem 2 (Play/Intensity): Tight punchy synthwave kick & crisp off-hat
    if (intensity >= 0.15 || this.musicFocus !== 'menu') {
      const drumGain = Math.min(1, 0.45 + intensity * 0.7);
      if (sub === 0 || sub === 4 || sub === 8 || sub === 12) {
        this.playMusicKick(time, 0.26 * drumGain, 115, 38);
      }
      if (sub === 4 || sub === 12) {
        this.playMusicHat(time, 0.095 * drumGain, 2800, 0.065);
      }
    }

    // Stem 3 (Intensity >= 0.38): Flowing 16th crystalline cyber-botanical arp
    if (intensity >= 0.35) {
      const layer = Math.min(1, (intensity - 0.3) / 0.42);
      const dMinPent = [62, 65, 67, 69, 72, 74, 72, 69, 67, 65, 69, 72, 74, 77, 74, 69];
      const n = dMinPent[(sub + bar * 4) % dMinPent.length];
      this.playMusicNote(midiToHz(n), time, dur * 0.85, 'triangle', 0.08 * layer);
      if (sub % 2 === 1) {
        this.playMusicHat(time, 0.045 * layer, 7500, 0.025);
      }
    }

    // Stem 4 (Overdrive >= 0.72): Electric shimmer lead octave
    if (intensity >= 0.7) {
      const fever = Math.min(1, (intensity - 0.65) / 0.35);
      const lead = [74, -1, 77, 81, -1, 79, 77, -1, 74, -1, 72, -1, 74, -1, 81, 86];
      const n = lead[sub];
      if (n > 0) {
        this.playMusicNote(midiToHz(n), time, dur * 1.4, 'square', 0.045 * fever);
        this.playMusicNote(midiToHz(n), time, dur * 1.8, 'sine', 0.085 * fever);
      }
    }
  }

  private playMusicNote(
    freq: number,
    time: number,
    duration: number,
    type: OscillatorType,
    volume: number,
  ): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(this.musicTranspose ? freq * Math.pow(2, this.musicTranspose / 12) : freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(volume, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(g).connect(this.musicBus);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private playMusicKick(time: number, volume: number, startHz: number, endHz: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, time);
    osc.frequency.exponentialRampToValueAtTime(endHz, time + 0.11);
    g.gain.setValueAtTime(volume, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
    osc.connect(g).connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.18);
  }

  private playMusicHat(time: number, volume: number, hpFreq: number, len: number): void {
    if (!this.ctx || !this.musicBus) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.getNoise(this.ctx);
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = hpFreq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + len);
    src.connect(hp).connect(g).connect(this.musicBus);
    src.start(time);
    src.stop(time + len + 0.01);
  }

  // =========================================================================
  // HARMONIC LAYERED SFX (Peggle / Balatro / Candy Crush Dopamine Palette)
  // =========================================================================

  /**
   * 3-layer harmonic pickup chime mapped to a consonant pentatonic ladder:
   * Layer 1: Crisp 15ms tactile click transient
   * Layer 2: Warm musical note in scale (+ subtle +-1.2% humanization)
   * Layer 3: Octave-up sparkle shimmer on streaks >= 4
   */
  public playHarmonicPickup(step = 0, scale: ScaleKind = 'majorPent', baseMidi = 60): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getSfxOut(ctx);
    const now = ctx.currentTime;
    const ladder = SCALES[scale];
    const idx = Math.max(0, Math.min(ladder.length - 1, Math.floor(step)));
    const jitter = 0.988 + Math.random() * 0.024;
    const freq = midiToHz(baseMidi + ladder[idx]) * jitter;

    // Layer 1: Tactile pop transient
    const click = ctx.createOscillator();
    const clickG = ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(freq * 2.5, now);
    click.frequency.exponentialRampToValueAtTime(freq * 1.1, now + 0.022);
    clickG.gain.setValueAtTime(0.14, now);
    clickG.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    click.connect(clickG).connect(out);
    click.start(now);
    click.stop(now + 0.032);

    // Layer 2: Warm harmonic body
    const body = ctx.createOscillator();
    const bodyG = ctx.createGain();
    body.type = scale === 'majorPent' ? 'triangle' : 'sine';
    body.frequency.setValueAtTime(freq, now);
    body.frequency.exponentialRampToValueAtTime(freq * 1.015, now + 0.14);
    bodyG.gain.setValueAtTime(0.2, now);
    bodyG.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
    body.connect(bodyG).connect(out);
    body.start(now);
    body.stop(now + 0.21);

    // Layer 3: Sparkle harmonic on combos >= 3
    if (step >= 3) {
      const shim = ctx.createOscillator();
      const shimG = ctx.createGain();
      shim.type = 'sine';
      shim.frequency.setValueAtTime(freq * 2, now + 0.015);
      const shimVol = Math.min(0.14, 0.05 + step * 0.01);
      shimG.gain.setValueAtTime(shimVol, now + 0.015);
      shimG.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      shim.connect(shimG).connect(out);
      shim.start(now + 0.015);
      shim.stop(now + 0.26);
    }
  }

  /** Triumphant arpeggiated chord fanfare for Rank Ups, Golden Drops & Chest Opens (Peggle peak!). */
  public playChordFanfare(scale: ScaleKind = 'majorPent', baseMidi = 60): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getSfxOut(ctx);
    const now = ctx.currentTime;
    const offsets = scale === 'majorPent' ? [0, 4, 7, 12, 16] : [0, 3, 7, 10, 14];
    offsets.forEach((semi, i) => {
      const t = now + i * 0.048;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i >= 3 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(midiToHz(baseMidi + semi), t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  /** Accelerating chest / pod anticipation tick riser (Balatro / slot-machine suspense!). */
  public playAnticipationRiser(durationSec = 0.8): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getSfxOut(ctx);
    const now = ctx.currentTime;
    const ticks = 9;
    for (let i = 0; i < ticks; i++) {
      const frac = i / (ticks - 1);
      // Accelerating spacing
      const t = now + Math.pow(frac, 0.78) * (durationSec * 0.9);
      const freq = 340 + frac * 620;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.11 + frac * 0.06, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.075);
    }
  }

  /** Subtle crisp mechanical tick on 4-way grid turns (tactile responsiveness!). */
  public playTurnTick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getSfxOut(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const base = 520 + Math.random() * 80;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.6, now + 0.025);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  /** Shimmering sci-fi quantum warp whoosh for Neon Vine portals. */
  public playPortalWarp(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getSfxOut(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.28);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  /** Crisp high-voltage near-miss / graze spark (Pac-Man CE / bullet-hell thrill). */
  public playGraze(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getSfxOut(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    const base = 1050 + Math.random() * 180;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.65, now + 0.065);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /** Dramatic rescue chime when Coyote Grace saves the player at the last millisecond! */
  public playClutchSave(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getSfxOut(ctx);
    const now = ctx.currentTime;
    [587.33, 880, 1174.66].forEach((f, i) => {
      const t = now + i * 0.035;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  /** Balatro-style crisp mechanical chip tick for animated score count-ups. */
  public playTallyTick(progress = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getSfxOut(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    const freq = 420 + Math.min(1, Math.max(0, progress)) * 540;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.15, now + 0.025);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  /** Juicy double-chime banner reward for mid-run Contract / Mission completion. */
  public playMissionComplete(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getSfxOut(ctx);
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  // =========================================================================
  // EXISTING STUDIO SFX METHODS (Preserved + Routed Through Compressor)
  // =========================================================================

  private getNoise(ctx: AudioContext): AudioBuffer {
    if (!this.noiseBuffer) {
      const len = Math.floor(ctx.sampleRate * 1);
      this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    return this.noiseBuffer;
  }

  public setLoop(on: boolean, cutoffHz = 700): void {
    if (on && !this.muted) {
      const ctx = this.ensureContext();
      if (!ctx || this.loopSrc) return;
      const src = ctx.createBufferSource();
      src.buffer = this.getNoise(ctx);
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cutoffHz;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.11, ctx.currentTime + 0.08);
      src.connect(filter).connect(gain).connect(this.getSfxOut(ctx));
      src.start();
      this.loopSrc = src;
      this.loopGain = gain;
    } else if (!on && this.loopSrc && this.ctx) {
      const t = this.ctx.currentTime;
      const g = this.loopGain;
      if (g) {
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      }
      this.loopSrc.stop(t + 0.09);
      this.loopSrc = null;
      this.loopGain = null;
    }
  }

  public playWhoosh(strength = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoise(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(300, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.18);
    filter.frequency.exponentialRampToValueAtTime(500, now + 0.4);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.24 * Math.min(1.5, strength), now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    src.connect(filter).connect(gain).connect(this.getSfxOut(ctx));
    src.start(now);
    src.stop(now + 0.45);
  }

  public playExplosion(size = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getSfxOut(ctx);
    const now = ctx.currentTime;
    const len = 0.5 + 0.4 * Math.min(2, size);
    const src = ctx.createBufferSource();
    src.buffer = this.getNoise(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3200, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + len);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.exponentialRampToValueAtTime(0.42, now + 0.01);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + len);
    src.connect(lp).connect(ng).connect(out);
    src.start(now);
    src.stop(now + len + 0.02);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(35, now + 0.35);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.4, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(og).connect(out);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  public playSmash(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoise(ctx);
    src.playbackRate.value = 0.7 + Math.random() * 0.6;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(1800 + Math.random() * 1400, now);
    bp.frequency.exponentialRampToValueAtTime(400, now + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    src.connect(bp).connect(g).connect(this.getSfxOut(ctx));
    src.start(now);
    src.stop(now + 0.2);
  }

  public playCombo(step = 0): void {
    this.playHarmonicPickup(step, 'majorPent', 60);
  }

  public playBoing(baseFreq = 190): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 2.4, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.4, now + 0.22);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain).connect(this.getSfxOut(ctx));
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playBonk(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.12);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain).connect(this.getSfxOut(ctx));
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playCoin(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getSfxOut(ctx);
    const now = ctx.currentTime;
    [880, 1318.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.06;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(gain).connect(out);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  public playFail(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getSfxOut(ctx);
    const now = ctx.currentTime;
    const notes = [293.66, 261.63, 220.0];
    notes.forEach((f, i) => {
      const t = now + i * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.88, t + 0.16);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(gain).connect(out);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }
}

export const audioJuice = new AudioJuice();
