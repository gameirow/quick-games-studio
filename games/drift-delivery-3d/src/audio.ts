/**
 * Soulful Tokyo Arcade Racing Audio Engine (Hybrid Real Samples + Physically-Modeled Web Audio DSP):
 *
 * 1. ALIVE 5-SPEED JDM TURBO ENGINE:
 *    - Simulated 5-speed sequential gearbox (1st -> 5th) with real RPM climb, shift-drop, mechanical clunk,
 *      and iconic JDM Turbo Blow-Off Valve ("psshh-stututu!") flutter on upshifts & drift entries!
 *    - Hybrid real CC0 engine loops + warm waveshaped inline-4/rotary exhaust synth reacting to real throttle load!
 *    - Smooth turbocharger spool whine + hot exhaust overrun crackles & pops on braking / lift-off!
 *
 * 2. LIVING ZONE-AWARE TOKYO STREET SOUNDSCAPE:
 *    - Continuous asphalt tire-road rolling hum (mutes mid-air off ramps, thumps back on landing!).
 *    - Speed-reactive aerodynamic wind rush + Tokyo Bay Bridge open-air wind & rhythmic bridge expansion-joint ticks!
 *    - Warm urban Tokyo street ambiance bed (subtle city murmur in alleys/plaza, open breeze on bridge/hillside).
 *    - Stereo Doppler pass-by whoosh whenever flying past traffic cars!
 *
 * 3. NON-REPETITIVE, TACTILE FOLEY & JAPANESE-FLAVORED FEEDBACK:
 *    - Organic LFO-modulated rubber tire scrub -> progressive drift howl (zero harsh static buzz).
 *    - Real suspension thump + tire chirp on drift hop (no UI clicks!).
 *    - Metallic spark-scrape on guardrails, crunchy randomized wood/crate smashes, flame-ignition turbo snaps,
 *      continuous Nitro afterburner jet roar, and silky Japanese furin/marimba pickup chimes!
 *    - 12 unique adaptive 16-bar Japanese circuit soundtracks (City-Pop, Akiba 8-bit, Ryūkyū, Kyoto Shamisen,
 *      Shibuya Jazz, Matsuri Eurobeat, Harajuku Kawaii, Yokohama Fusion, Hakone Touge, Ginza Synthwave, Kamakura Sunset, Mt. Fuji Finale)
 *      plus anti-repeat comedy foley (cargo-specific drops, prop-specific smashes, anime startles, novelty horns & fail stings).
 */

import { audioJuice } from '../../../shared/audioJuice';
import type { CargoDef, ZoneKind } from './config';
import { createCircuitMusicController, type CircuitMusicController, type CircuitSongMeta } from './music';

type SfxName =
  | 'engine_low'
  | 'engine_high'
  | 'crash'
  | 'smash'
  | 'whoosh'
  | 'coin'
  | 'chimes'
  | 'click'
  | 'box_drop'
  | 'fail';

const SFX_FILES: SfxName[] = [
  'engine_low',
  'engine_high',
  'crash',
  'smash',
  'whoosh',
  'coin',
  'chimes',
  'click',
  'box_drop',
  'fail',
];

export interface DrivingTelemetry {
  speed: number;
  baseTopSpeed: number;
  isDrifting: boolean;
  slipMagnitude: number;
  driftTier: number;
  boostTimer: number;
  isUsingNitro: boolean;
  isBraking: boolean;
  airborn: boolean;
  zone: ZoneKind;
  active: boolean;
  inStreetMenu: boolean;
  dt: number;
}

export class DriftAudio {
  private readonly buffers = new Map<SfxName, AudioBuffer>();
  private readonly musicCtrl: CircuitMusicController = createCircuitMusicController();
  private readonly variantBags = new Map<string, number[]>();
  private readonly lastVariant = new Map<string, number>();
  private loadingStarted = false;
  private musicStarted = false;
  private continuousStarted = false;
  private pedReactCooldown = 0;
  private smashFunCooldown = 0;

  // Shared procedural noise buffers
  private pinkNoiseBuf: AudioBuffer | null = null;
  private whiteNoiseBuf: AudioBuffer | null = null;

  // 1. Hybrid Recorded + Synthesized 5-Speed JDM Engine & Exhaust
  private engLowSrc: AudioBufferSourceNode | null = null;
  private engHighSrc: AudioBufferSourceNode | null = null;
  private engLowGain: GainNode | null = null;
  private engHighGain: GainNode | null = null;
  private engFilter: BiquadFilterNode | null = null;
  private engineSampleActive = false;

  private synthEngOsc1: OscillatorNode | null = null;
  private synthEngOsc2: OscillatorNode | null = null;
  private synthEngFilter: BiquadFilterNode | null = null;
  private synthEngGain: GainNode | null = null;

  // Turbocharger spool whine + Nitro afterburner roar
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  private nitroSrc: AudioBufferSourceNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;
  private nitroGain: GainNode | null = null;

  // 2. Organic Multi-Formant Tire Scrub & Drift Howl (with LFO texture!)
  private skidSrc: AudioBufferSourceNode | null = null;
  private skidF1: BiquadFilterNode | null = null;
  private skidF2: BiquadFilterNode | null = null;
  private skidGain: GainNode | null = null;
  private skidLfo: OscillatorNode | null = null;

  // 3. Living Street Soundscape: Asphalt Rolling Hum + Wind Rush + Urban Tokyo Ambience
  private roadSrc: AudioBufferSourceNode | null = null;
  private roadFilter: BiquadFilterNode | null = null;
  private roadGain: GainNode | null = null;

  private windSrc: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;

  private citySrc: AudioBufferSourceNode | null = null;
  private cityFilter: BiquadFilterNode | null = null;
  private cityGain: GainNode | null = null;

  // Simulated 5-speed transmission & stateful foley trackers
  private currentGear = 1;
  private smoothRpm = 0.22; // 0..1 normalized RPM within current gear
  private prevSpeed = 0;
  private prevDrifting = false;
  private prevNitro = false;
  private prevBoost = false;
  private shiftCooldown = 0;
  private popCooldown = 0;
  private bridgeJointAccum = 0;
  private hornCooldown = 0;

  public init(sfxMuted: boolean, musicMuted: boolean): void {
    audioJuice.setMuted(sfxMuted);
    audioJuice.setMusicMuted(musicMuted);
  }

  public unlockAndStartMusic(): void {
    audioJuice.unlock();
    if (!this.musicStarted) {
      this.musicStarted = true;
      audioJuice.setCustomMusic(this.musicCtrl.music);
      audioJuice.startMusic('toy-arcade');
      audioJuice.setMusicFocus('menu');
      audioJuice.setMusicIntensity(0.18);
    }
    this.preloadSamples();
    this.ensureContinuousRigs();
  }

  /** Anti-repeat shuffle-bag picker: guarantees the same comedy/foley variant NEVER plays twice in a row! */
  private pickVariant(category: string, count: number): number {
    if (count <= 1) return 0;
    let bag = this.variantBags.get(category);
    if (!bag || bag.length === 0) {
      bag = Array.from({ length: count }, (_, i) => i);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = bag[i];
        bag[i] = bag[j];
        bag[j] = tmp;
      }
      const prev = this.lastVariant.get(category);
      if (prev !== undefined && bag[bag.length - 1] === prev && bag.length > 1) {
        const swapIdx = Math.floor(Math.random() * (bag.length - 1));
        const tmp = bag[bag.length - 1];
        bag[bag.length - 1] = bag[swapIdx];
        bag[swapIdx] = tmp;
      }
      this.variantBags.set(category, bag);
    }
    const chosen = bag.pop()!;
    this.lastVariant.set(category, chosen);
    return chosen;
  }

  private getPinkNoise(ctx: AudioContext): AudioBuffer {
    if (this.pinkNoiseBuf) return this.pinkNoiseBuf;
    const len = Math.floor(ctx.sampleRate * 3.0);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.963 * b1 + w * 0.2965164;
      b2 = 0.57 * b2 + w * 1.0526913;
      b3 = 0.1848 * w;
      d[i] = (b0 + b1 + b2 + b3) * 0.14;
    }
    this.pinkNoiseBuf = buf;
    return buf;
  }

  private getWhiteNoise(ctx: AudioContext): AudioBuffer {
    if (this.whiteNoiseBuf) return this.whiteNoiseBuf;
    const len = Math.floor(ctx.sampleRate * 1.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.whiteNoiseBuf = buf;
    return buf;
  }

  private makeWarmDriveCurve(): Float32Array<ArrayBuffer> {
    const samples = 256;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * 2.6);
    }
    return curve;
  }

  private preloadSamples(): void {
    if (this.loadingStarted) return;
    const graph = audioJuice.getGraph();
    if (!graph) return;
    this.loadingStarted = true;

    for (const name of SFX_FILES) {
      void fetch(`./sfx/${name}.mp3`)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((ab) => (ab ? graph.ctx.decodeAudioData(ab) : null))
        .then((buf) => {
          if (!buf) return;
          this.buffers.set(name, buf);
          if ((name === 'engine_low' || name === 'engine_high') && !this.engineSampleActive) {
            this.tryStartEngineLoops();
          }
        })
        .catch(() => {
          // Graceful silent fallback
        });
    }
  }

  private tryStartEngineLoops(): void {
    if (this.engineSampleActive) return;
    const lowBuf = this.buffers.get('engine_low');
    const highBuf = this.buffers.get('engine_high');
    const graph = audioJuice.getGraph();
    if (!lowBuf || !highBuf || !graph) return;

    const { ctx, sfx } = graph;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1600;
    filter.Q.value = 1.1;
    filter.connect(sfx);

    const makeLoop = (buf: AudioBuffer) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const g = ctx.createGain();
      g.gain.value = 0.0001;
      src.connect(g);
      g.connect(filter);
      src.start();
      return { src, g };
    };

    const low = makeLoop(lowBuf);
    const high = makeLoop(highBuf);
    this.engLowSrc = low.src;
    this.engLowGain = low.g;
    this.engHighSrc = high.src;
    this.engHighGain = high.g;
    this.engFilter = filter;
    this.engineSampleActive = true;
  }

  private ensureContinuousRigs(): void {
    if (this.continuousStarted) return;
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const pink = this.getPinkNoise(ctx);

    // A. Warm Waveshaped JDM Exhaust Growl Layer (gives instant visceral acceleration & gear-shift pitch response!)
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.makeWarmDriveCurve();

    const engFilt = ctx.createBiquadFilter();
    engFilt.type = 'lowpass';
    engFilt.frequency.value = 520;
    engFilt.Q.value = 2.4;

    const engGain = ctx.createGain();
    engGain.gain.value = 0.0001;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 65;

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 130;

    osc1.connect(shaper);
    osc2.connect(shaper);
    shaper.connect(engFilt).connect(engGain).connect(sfx);
    osc1.start();
    osc2.start();

    this.synthEngOsc1 = osc1;
    this.synthEngOsc2 = osc2;
    this.synthEngFilter = engFilt;
    this.synthEngGain = engGain;

    // B. Silky Turbocharger Spool Whine
    const tOsc = ctx.createOscillator();
    tOsc.type = 'sine';
    tOsc.frequency.value = 2400;
    const tGain = ctx.createGain();
    tGain.gain.value = 0.0001;
    tOsc.connect(tGain).connect(sfx);
    tOsc.start();
    this.turboOsc = tOsc;
    this.turboGain = tGain;

    // C. Continuous Nitro Afterburner Jet Roar
    const nSrc = ctx.createBufferSource();
    nSrc.buffer = pink;
    nSrc.loop = true;
    const nFilt = ctx.createBiquadFilter();
    nFilt.type = 'bandpass';
    nFilt.frequency.value = 680;
    nFilt.Q.value = 1.4;
    const nGain = ctx.createGain();
    nGain.gain.value = 0.0001;
    nSrc.connect(nFilt).connect(nGain).connect(sfx);
    nSrc.start();
    this.nitroSrc = nSrc;
    this.nitroFilter = nFilt;
    this.nitroGain = nGain;

    // D. Organic LFO-Modulated Multi-Formant Rubber Tire Scrub & Drift Howl
    const sSrc = ctx.createBufferSource();
    sSrc.buffer = pink;
    sSrc.loop = true;

    const sf1 = ctx.createBiquadFilter();
    sf1.type = 'bandpass';
    sf1.frequency.value = 820;
    sf1.Q.value = 5.5;

    const sf2 = ctx.createBiquadFilter();
    sf2.type = 'bandpass';
    sf2.frequency.value = 1580;
    sf2.Q.value = 7.2;

    // Subtle organic asphalt vibration LFO so tire screech breathes instead of buzzing like a static tone!
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 17;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 95;
    lfo.connect(lfoDepth);
    lfoDepth.connect(sf1.frequency);
    lfoDepth.connect(sf2.frequency);
    lfo.start();

    const sGain = ctx.createGain();
    sGain.gain.value = 0.0001;

    sSrc.connect(sf1);
    sSrc.connect(sf2);
    sf1.connect(sGain);
    sf2.connect(sGain);
    sGain.connect(sfx);
    sSrc.start();

    this.skidSrc = sSrc;
    this.skidF1 = sf1;
    this.skidF2 = sf2;
    this.skidGain = sGain;
    this.skidLfo = lfo;

    // E. Rolling Asphalt Road Tire Hum (grounded contact texture!)
    const rSrc = ctx.createBufferSource();
    rSrc.buffer = pink;
    rSrc.loop = true;
    const rFilt = ctx.createBiquadFilter();
    rFilt.type = 'bandpass';
    rFilt.frequency.value = 210;
    rFilt.Q.value = 0.85;
    const rGain = ctx.createGain();
    rGain.gain.value = 0.0001;
    rSrc.connect(rFilt).connect(rGain).connect(sfx);
    rSrc.start();
    this.roadSrc = rSrc;
    this.roadFilter = rFilt;
    this.roadGain = rGain;

    // F. Speed-Reactive Aerodynamic Wind Rush
    const wSrc = ctx.createBufferSource();
    wSrc.buffer = pink;
    wSrc.loop = true;
    const wFilt = ctx.createBiquadFilter();
    wFilt.type = 'bandpass';
    wFilt.frequency.value = 460;
    wFilt.Q.value = 0.9;
    const wGain = ctx.createGain();
    wGain.gain.value = 0.0001;
    wSrc.connect(wFilt).connect(wGain).connect(sfx);
    wSrc.start();
    this.windSrc = wSrc;
    this.windFilter = wFilt;
    this.windGain = wGain;

    // G. Living Tokyo Street Ambience Wash (subtle city air / distant avenue life!)
    const cSrc = ctx.createBufferSource();
    cSrc.buffer = pink;
    cSrc.loop = true;
    const cFilt = ctx.createBiquadFilter();
    cFilt.type = 'lowpass';
    cFilt.frequency.value = 420;
    const cGain = ctx.createGain();
    cGain.gain.value = 0.0001;
    cSrc.connect(cFilt).connect(cGain).connect(sfx);
    cSrc.start();
    this.citySrc = cSrc;
    this.cityFilter = cFilt;
    this.cityGain = cGain;

    this.continuousStarted = true;
  }

  private playBuffer(name: SfxName, volume = 0.7, rate = 1.0, detuneJitter = 0.04, lowpassHz = 0): boolean {
    const buf = this.buffers.get(name);
    const graph = audioJuice.getGraph();
    if (!buf || !graph) return false;
    const { ctx, sfx } = graph;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const jitter = 1 + (Math.random() * 2 - 1) * detuneJitter;
    src.playbackRate.value = Math.max(0.4, Math.min(2.6, rate * jitter));

    const g = ctx.createGain();
    g.gain.value = volume;

    if (lowpassHz > 0) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lowpassHz;
      src.connect(f).connect(g).connect(sfx);
    } else {
      src.connect(g).connect(sfx);
    }
    src.start();
    return true;
  }

  public setMuted(muted: boolean): void {
    audioJuice.setMuted(muted);
    if (muted) this.silenceVehicle();
  }

  public setMusicMuted(muted: boolean): void {
    audioJuice.setMusicMuted(muted);
  }

  public setFocus(mode: 'menu' | 'play' | 'fever'): void {
    audioJuice.setMusicFocus(mode);
  }

  public setOrderKey(orderId: number): CircuitSongMeta {
    const song = this.musicCtrl.setCircuit(orderId);
    // Keep each circuit's exact hand-tuned Japanese key & BPM (no artificial pitch-shifting!)
    audioJuice.setMusicKey(0, 1.0);
    return song;
  }

  public getCurrentSong(): CircuitSongMeta {
    return this.musicCtrl.getCurrentSong();
  }

  public silenceVehicle(): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const now = graph.ctx.currentTime;
    const mute = (g: GainNode | null, tau = 0.06) => {
      if (g) g.gain.setTargetAtTime(0.0001, now, tau);
    };
    mute(this.engLowGain);
    mute(this.engHighGain);
    mute(this.synthEngGain);
    mute(this.turboGain);
    mute(this.nitroGain);
    mute(this.skidGain, 0.04);
    mute(this.roadGain);
    mute(this.windGain);
    mute(this.cityGain, 0.12);
    this.currentGear = 1;
    this.prevSpeed = 0;
  }

  /** Continuous real-time racing vehicle + living Tokyo street telemetry update! */
  public updateDriving(t: DrivingTelemetry): void {
    this.tryStartEngineLoops();
    this.ensureContinuousRigs();

    const graph = audioJuice.getGraph();
    if (!graph) return;
    const now = graph.ctx.currentTime;

    // Gentle living city air even on the street title screen (silenced inside indoor Garage!)
    if (!t.active) {
      const mute = (g: GainNode | null, tau = 0.06) => {
        if (g) g.gain.setTargetAtTime(0.0001, now, tau);
      };
      mute(this.engLowGain);
      mute(this.engHighGain);
      mute(this.synthEngGain);
      mute(this.turboGain);
      mute(this.nitroGain);
      mute(this.skidGain, 0.04);
      mute(this.roadGain);
      mute(this.windGain);

      if (this.cityGain && this.cityFilter) {
        this.cityGain.gain.setTargetAtTime(t.inStreetMenu ? 0.042 : 0.015, now, 0.18);
        this.cityFilter.frequency.setTargetAtTime(t.inStreetMenu ? 420 : 240, now, 0.18);
      }
      audioJuice.setMusicIntensity(0.18);
      return;
    }

    const dt = Math.max(0.004, Math.min(0.05, t.dt));
    if (this.shiftCooldown > 0) this.shiftCooldown -= dt;
    if (this.popCooldown > 0) this.popCooldown -= dt;
    if (this.hornCooldown > 0) this.hornCooldown -= dt;
    if (this.pedReactCooldown > 0) this.pedReactCooldown -= dt;
    if (this.smashFunCooldown > 0) this.smashFunCooldown -= dt;

    const accel = (t.speed - this.prevSpeed) / dt;
    this.prevSpeed = t.speed;

    // === 1. SIMULATED 5-SPEED SEQUENTIAL GEARBOX & REAL RPM CLIMB ===
    const maxCruise = Math.max(26, t.baseTopSpeed);
    const spdRatio = Math.min(1.45, Math.max(0, t.speed / maxCruise));
    // Gear speed thresholds: 1st (0..0.28), 2nd (0.28..0.52), 3rd (0.52..0.76), 4th (0.76..0.98), 5th (0.98+)
    const gearThresholds = [0, 0.27, 0.51, 0.74, 0.96, 1.55];
    let targetGear = 1;
    for (let g = 1; g <= 5; g++) {
      if (spdRatio >= gearThresholds[g - 1]) targetGear = g;
    }

    if (targetGear > this.currentGear && this.shiftCooldown <= 0 && !t.airborn) {
      this.currentGear = targetGear;
      this.shiftCooldown = 0.55;
      this.smoothRpm = 0.42; // Crisp RPM drop on upshift!
      this.playGearShift(true, t.boostTimer > 0 || t.isUsingNitro);
    } else if (targetGear < this.currentGear && this.shiftCooldown <= 0) {
      this.currentGear = targetGear;
      this.shiftCooldown = 0.45;
      this.smoothRpm = 0.78;
      if (t.speed > 14 && this.popCooldown <= 0) {
        this.popCooldown = 0.45;
        this.playExhaustPop(2);
      }
    }

    const gMin = gearThresholds[this.currentGear - 1];
    const gMax = gearThresholds[this.currentGear];
    const gearFrac = Math.max(0, Math.min(1, (spdRatio - gMin) / Math.max(0.15, gMax - gMin)));
    // Dynamic throttle load: surges aggressively while accelerating, boosting, or drifting!
    const throttleLoad = t.isBraking
      ? 0.08
      : Math.min(1, 0.45 + Math.max(0, accel * 0.065) + (t.isUsingNitro || t.boostTimer > 0 ? 0.45 : 0) + (t.isDrifting ? 0.18 : 0));

    const targetRpm = Math.min(1.08, 0.18 + gearFrac * 0.74 + (t.isDrifting ? 0.08 : 0) + (t.isUsingNitro || t.boostTimer > 0 ? 0.12 : 0));
    this.smoothRpm += (targetRpm - this.smoothRpm) * Math.min(1, dt * 11);

    // Exhaust overrun crackles & BOV flutter on lift-off / braking / drift entry!
    if ((t.isDrifting && !this.prevDrifting && t.speed > 18) || (this.prevNitro && !t.isUsingNitro) || (this.prevBoost && t.boostTimer <= 0)) {
      if (this.popCooldown <= 0) {
        this.popCooldown = 0.48;
        this.playTurboBOV(0.55);
        this.playExhaustPop(t.isDrifting ? 2 : 3);
      }
    }
    this.prevDrifting = t.isDrifting;
    this.prevNitro = t.isUsingNitro;
    this.prevBoost = t.boostTimer > 0;

    // Drive Recorded CC0 Engine Samples with REAL Gear-Shifted RPM!
    if (this.engineSampleActive && this.engLowSrc && this.engHighSrc && this.engLowGain && this.engHighGain && this.engFilter) {
      const highMix = Math.min(1, Math.max(0, (this.smoothRpm - 0.32) * 1.45));
      const baseVol = (0.16 + throttleLoad * 0.14) * (0.75 + spdRatio * 0.25);
      this.engLowGain.gain.setTargetAtTime(baseVol * (1 - highMix * 0.7), now, 0.05);
      this.engHighGain.gain.setTargetAtTime(baseVol * (0.16 + highMix * 0.92), now, 0.05);

      const gearPitchBase = 0.74 + (this.currentGear - 1) * 0.06;
      const lowRate = gearPitchBase + this.smoothRpm * 0.72;
      const highRate = gearPitchBase - 0.06 + this.smoothRpm * 0.82 + (t.isUsingNitro ? 0.14 : 0);
      this.engLowSrc.playbackRate.setTargetAtTime(lowRate, now, 0.04);
      this.engHighSrc.playbackRate.setTargetAtTime(highRate, now, 0.04);
      this.engFilter.frequency.setTargetAtTime(850 + throttleLoad * 2400 + this.smoothRpm * 1200, now, 0.05);
    }

    // Drive Warm Waveshaped JDM Exhaust Synth (makes acceleration unmistakably punchy & alive!)
    if (this.synthEngOsc1 && this.synthEngOsc2 && this.synthEngFilter && this.synthEngGain) {
      const baseHz = 52 + this.smoothRpm * 98 + (this.currentGear - 1) * 8 + (t.isUsingNitro ? 16 : 0);
      this.synthEngOsc1.frequency.setTargetAtTime(baseHz, now, 0.035);
      this.synthEngOsc2.frequency.setTargetAtTime(baseHz * 2.004, now, 0.035);
      this.synthEngFilter.frequency.setTargetAtTime(280 + throttleLoad * 920 + this.smoothRpm * 620, now, 0.05);
      const synthVol = 0.045 + throttleLoad * 0.075;
      this.synthEngGain.gain.setTargetAtTime(synthVol, now, 0.05);
    }

    // Drive Silky Turbocharger Spool Whine (spools up on hard throttle / drift / nitro!)
    if (this.turboOsc && this.turboGain) {
      const boostDrive = Math.max(0, throttleLoad - 0.5) * 1.4 + (t.isUsingNitro || t.boostTimer > 0 ? 0.65 : 0);
      this.turboOsc.frequency.setTargetAtTime(2200 + this.smoothRpm * 2800 + (t.isUsingNitro ? 1100 : 0), now, 0.07);
      this.turboGain.gain.setTargetAtTime(Math.min(0.032, boostDrive * 0.022), now, 0.08);
    }

    // Drive Continuous Nitro Afterburner Roar
    if (this.nitroGain && this.nitroFilter) {
      this.nitroGain.gain.setTargetAtTime(t.isUsingNitro ? 0.24 : 0.0001, now, 0.045);
      this.nitroFilter.frequency.setTargetAtTime(t.isUsingNitro ? 820 + spdRatio * 550 : 400, now, 0.06);
    }

    // === 2. PROGRESSIVE TIRE SCRUB -> ORGANIC DRIFT HOWL ===
    if (this.skidGain && this.skidF1 && this.skidF2) {
      const slipDrive =
        !t.airborn && t.speed > 10 && (t.isDrifting || t.slipMagnitude > 0.14)
          ? Math.min(1, 0.22 + t.slipMagnitude * 1.75)
          : 0;
      this.skidGain.gain.setTargetAtTime(slipDrive > 0 ? 0.035 + slipDrive * 0.125 : 0.0001, now, 0.045);
      this.skidF1.frequency.setTargetAtTime(760 + slipDrive * 290 + t.driftTier * 70, now, 0.05);
      this.skidF2.frequency.setTargetAtTime(1480 + slipDrive * 460 + t.driftTier * 120, now, 0.05);
    }

    // === 3. LIVING STREET SOUNDSCAPE: ROAD CONTACT + WIND RUSH + ZONE AMBIENCE ===
    // Asphalt tire rolling hum (cuts out cleanly mid-air off ramps!)
    if (this.roadGain && this.roadFilter) {
      const roadVol = t.airborn ? 0.0001 : Math.min(0.18, 0.03 + spdRatio * 0.13);
      this.roadGain.gain.setTargetAtTime(roadVol, now, 0.06);
      this.roadFilter.frequency.setTargetAtTime(160 + spdRatio * 290 + (t.zone === 'bridge' ? 85 : 0), now, 0.08);
    }

    // Rhythmic Tokyo Bay Suspension Bridge deck expansion-joint "ka-thunk" ticks!
    if (t.zone === 'bridge' && !t.airborn && t.speed > 14) {
      this.bridgeJointAccum += t.speed * dt;
      if (this.bridgeJointAccum >= 22) {
        this.bridgeJointAccum = 0;
        this.playBridgeJointTick(Math.min(1, spdRatio));
      }
    }

    // Quadratic aerodynamic wind rush (opens up on Bridge & Nitro!)
    if (this.windGain && this.windFilter) {
      const windZoneMult = t.zone === 'bridge' ? 1.55 : t.zone === 'hillside' ? 1.2 : 0.85;
      const windVol = Math.min(0.24, Math.pow(spdRatio, 1.8) * 0.12 * windZoneMult + (t.isUsingNitro ? 0.08 : 0));
      this.windGain.gain.setTargetAtTime(windVol, now, 0.09);
      this.windFilter.frequency.setTargetAtTime(340 + spdRatio * 1350 + (t.zone === 'bridge' ? 350 : 0), now, 0.1);
    }

    // Living urban Tokyo street wash (warmer in dense alleys & market plazas)
    if (this.cityGain && this.cityFilter) {
      const isUrban = t.zone === 'alley' || t.zone === 'plaza';
      this.cityGain.gain.setTargetAtTime(isUrban ? 0.068 : 0.038, now, 0.25);
      this.cityFilter.frequency.setTargetAtTime(isUrban ? 520 : 340, now, 0.25);
    }

    const intensity = Math.min(1, 0.3 + spdRatio * 0.38 + (t.isDrifting ? 0.24 : 0) + (t.boostTimer > 0 || t.isUsingNitro ? 0.3 : 0));
    audioJuice.setMusicIntensity(intensity);
    audioJuice.setMusicFocus(t.boostTimer > 0 || t.isUsingNitro || t.driftTier === 3 ? 'fever' : 'play');
  }

  /** Mechanical sequential gearbox thump + JDM Turbo Blow-Off Valve! */
  private playGearShift(isUp: boolean, underBoost: boolean): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;

    // Punchy low mechanical shift thump
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isUp ? 145 : 110, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(underBoost ? 0.22 : 0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    osc.connect(g).connect(sfx);
    osc.start(now);
    osc.stop(now + 0.11);

    if (isUp) this.playTurboBOV(underBoost ? 0.72 : 0.34);
  }

  /** Iconic JDM Turbo Blow-Off Valve ("Psshh-stu-tu-tu!") flutter! */
  private playTurboBOV(strength = 0.5): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;
    const white = this.getWhiteNoise(ctx);

    // 3 rapid cascading flutter bursts ("stu-tu-tu!")
    const pulses = [0, 0.055, 0.11];
    pulses.forEach((off, idx) => {
      const src = ctx.createBufferSource();
      src.buffer = white;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3400 - idx * 450, now + off);
      bp.Q.value = 3.8;

      const g = ctx.createGain();
      const peak = (0.14 - idx * 0.035) * strength;
      g.gain.setValueAtTime(0.0001, now + off);
      g.gain.linearRampToValueAtTime(peak, now + off + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.055);

      src.connect(bp).connect(g).connect(sfx);
      src.start(now + off);
      src.stop(now + off + 0.065);
    });
  }

  /** Hot JDM Exhaust Overrun Pops & Crackles! */
  private playExhaustPop(count = 2): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;
    const white = this.getWhiteNoise(ctx);

    for (let i = 0; i < count; i++) {
      const off = i * (0.06 + Math.random() * 0.055);
      const src = ctx.createBufferSource();
      src.buffer = white;
      const lp = ctx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.value = 260 + Math.random() * 240;
      lp.Q.value = 1.6;

      const g = ctx.createGain();
      const peak = 0.14 + Math.random() * 0.09;
      g.gain.setValueAtTime(peak, now + off);
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.045);

      src.connect(lp).connect(g).connect(sfx);
      src.start(now + off);
      src.stop(now + off + 0.055);
    }
  }

  /** Subtle double-axle concrete expansion joint "ka-thunk" on the Tokyo Bay Bridge! */
  private playBridgeJointTick(intensity: number): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;
    for (const off of [0, 0.065]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(105, now + off);
      osc.frequency.exponentialRampToValueAtTime(42, now + off + 0.04);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.09 * intensity, now + off);
      g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.045);
      osc.connect(g).connect(sfx);
      osc.start(now + off);
      osc.stop(now + off + 0.05);
    }
  }

  /** Helper: Comedy rubber BOING / spring wobble! */
  private playCartoonBoing(baseHz = 165, peakMult = 2.4, vol = 0.16, dur = 0.24): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseHz, now);
    osc.frequency.exponentialRampToValueAtTime(baseHz * peakMult, now + dur * 0.35);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 1.15, now + dur * 0.65);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 1.65, now + dur);

    // Wobbly spring vibrato
    const vib = ctx.createOscillator();
    vib.frequency.value = 26;
    const vg = ctx.createGain();
    vg.gain.value = baseHz * 0.28;
    vib.connect(vg).connect(osc.frequency);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(g).connect(sfx);
    osc.start(now);
    vib.start(now);
    osc.stop(now + dur + 0.02);
    vib.stop(now + dur + 0.02);
  }

  /** Helper: Cartoon Slide-Whistle (up for jumps/clutch, down for drops/fails!) */
  private playSlideWhistle(startHz: number, endHz: number, dur = 0.28, vol = 0.12): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(endHz, now + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.02);
    g.gain.setValueAtTime(vol * 0.82, now + dur * 0.72);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(g).connect(sfx);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  /** Helper: Japanese Comedy Kabuki Tsuzumi ("PON!") / Wooden Hyōshigi Clack! */
  private playKabukiAccent(kind: 'pon' | 'clack'): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;
    if (kind === 'pon') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(215, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.055);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.16);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);
      osc.connect(g).connect(sfx);
      osc.start(now);
      osc.stop(now + 0.21);
    } else {
      // Twin crisp hardwood clack-clack!
      for (const off of [0, 0.085]) {
        for (const hz of [2080, 2920]) {
          const osc = ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(hz * (0.97 + Math.random() * 0.06), now + off);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.11, now + off);
          g.gain.exponentialRampToValueAtTime(0.0001, now + off + 0.042);
          osc.connect(g).connect(sfx);
          osc.start(now + off);
          osc.stop(now + off + 0.048);
        }
      }
    }
  }

  /** Helper: Nasal Formant Rubber Duck QUACK ("QUAAACK-quack!") */
  private playDuckQuack(count = 2): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;
    for (let i = 0; i < count; i++) {
      const t0 = now + i * 0.14;
      const dur = i === 0 ? 0.12 : 0.095;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      const base = (310 + Math.random() * 45) * (i === 1 ? 1.12 : 1.0);
      osc.frequency.setValueAtTime(base * 1.18, t0);
      osc.frequency.exponentialRampToValueAtTime(base * 0.84, t0 + dur);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1450, t0);
      bp.frequency.exponentialRampToValueAtTime(720, t0 + dur);
      bp.Q.value = 5.5;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.24, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      osc.connect(bp).connect(g).connect(sfx);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }
  }

  /** Helper: Hilarious Chaotic Grand Piano Key-Slam Crash! */
  private playPianoCrash(): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;
    const notes = [48, 51, 55, 61, 66, 70, 75, 83];
    notes.forEach((m, idx) => {
      const t0 = now + (idx % 3) * 0.014;
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sawtooth';
      const hz = 440 * Math.pow(2, (m - 69) / 12) * (0.98 + Math.random() * 0.04);
      osc.frequency.setValueAtTime(hz, t0);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2800, t0);
      lp.frequency.exponentialRampToValueAtTime(420, t0 + 0.42);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.085, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
      osc.connect(lp).connect(g).connect(sfx);
      osc.start(t0);
      osc.stop(t0 + 0.48);
    });
  }

  /** Helper: Non-repeating Japanese Comedy Fail Sting (4 funny endings!) */
  private playComedyFailSting(): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;
    const v = this.pickVariant('failSting', 4);

    if (v === 0) {
      // Classic cartoon "Wah-Wah-Waaaah!" sad brass trombone slide!
      const notes = [
        { hz: 311.1, off: 0.06, dur: 0.22 },
        { hz: 293.7, off: 0.3, dur: 0.22 },
        { hz: 277.2, off: 0.54, dur: 0.22 },
        { hz: 261.6, off: 0.78, dur: 0.62 },
      ];
      notes.forEach((n, idx) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(n.hz, now + n.off);
        if (idx === 3) {
          osc.frequency.exponentialRampToValueAtTime(n.hz * 0.86, now + n.off + n.dur);
        }
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 1150;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now + n.off);
        g.gain.linearRampToValueAtTime(0.14, now + n.off + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, now + n.off + n.dur);
        osc.connect(lp).connect(g).connect(sfx);
        osc.start(now + n.off);
        osc.stop(now + n.off + n.dur + 0.02);
      });
    } else if (v === 1) {
      // Falling cartoon slide-whistle "Wheeeeee-oooh!" + hollow BONK!
      this.playSlideWhistle(1150, 210, 0.55, 0.14);
      window.setTimeout(() => this.playCartoonBoing(140, 1.9, 0.2, 0.2), 540);
    } else if (v === 2) {
      // Comedic Japanese Kabuki "IYO~O... PON!" drum fail
      this.playKabukiAccent('clack');
      window.setTimeout(() => this.playKabukiAccent('pon'), 210);
      window.setTimeout(() => this.playSlideWhistle(440, 195, 0.32, 0.11), 360);
    } else {
      // Tumbling wooden xylophone slip-on-banana-peel cascade!
      const xyl = [784, 740, 659, 587, 523, 440, 349, 293];
      xyl.forEach((hz, i) => {
        const t0 = now + 0.08 + i * 0.065;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(hz, t0);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.13, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);
        osc.connect(g).connect(sfx);
        osc.start(t0);
        osc.stop(t0 + 0.12);
      });
    }
  }

  /** Tactile, Non-Repetitive Mario Kart Drift Hop (3 rotating bouncy/springy variants!) */
  public playDriftHop(): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;
    const v = this.pickVariant('hop', 3);

    if (v === 0) {
      // Playful bouncy spring hop + quick tire chirp
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(98, now);
      osc.frequency.exponentialRampToValueAtTime(225, now + 0.055);
      osc.frequency.exponentialRampToValueAtTime(84, now + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      osc.connect(g).connect(sfx);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (v === 1) {
      // Crisp pneumatic pop-hop
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(290, now + 0.048);
      osc.frequency.exponentialRampToValueAtTime(115, now + 0.11);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.connect(g).connect(sfx);
      osc.start(now);
      osc.stop(now + 0.13);
    } else {
      // Cheeky mini rubbery boing-chirp!
      this.playCartoonBoing(145, 1.85, 0.12, 0.13);
    }

    // Quick rubber chirp as tires break traction (randomized frequency so never identical!)
    const src = ctx.createBufferSource();
    src.buffer = this.getPinkNoise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1120 + Math.random() * 340, now);
    bp.Q.value = 5.5;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.085, now);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    src.connect(bp).connect(cg).connect(sfx);
    src.start(now);
    src.stop(now + 0.085);
  }

  /** Smooth Japanese harmonic turbo-charge shimmer synced to active song's scale! */
  public playDriftTier(tier: 1 | 2 | 3): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;
    const song = this.musicCtrl.getCurrentSong();
    const degBase = tier === 3 ? 7 : tier === 2 ? 4 : 2;
    const degs = tier === 3 ? [degBase, degBase + 2, degBase + 4] : [degBase, degBase + 3];

    degs.forEach((d, i) => {
      const m = song.rootMidi + song.scale[d % song.scale.length] + 12;
      const osc = ctx.createOscillator();
      osc.type = tier === 3 ? 'triangle' : 'sine';
      osc.frequency.value = 440 * Math.pow(2, (m - 69) / 12);
      const g = ctx.createGain();
      const t0 = now + i * 0.032;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.11, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);
      osc.connect(g).connect(sfx);
      osc.start(t0);
      osc.stop(t0 + 0.26);
    });
  }

  /** Explosive flame-ignition exhaust snap + turbo surge on drift release! */
  public playTurboRelease(tier: 1 | 2 | 3): void {
    const graph = audioJuice.getGraph();
    if (graph) {
      const { ctx, sfx } = graph;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160 + tier * 28, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.28 + tier * 0.06, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      osc.connect(g).connect(sfx);
      osc.start(now);
      osc.stop(now + 0.28);
    }
    this.playBuffer('whoosh', 0.42 + tier * 0.1, 0.88 + tier * 0.16, 0.07, 4200);
    this.playExhaustPop(tier);
    if (tier === 3) this.playKabukiAccent('pon');
  }

  /** Futuristic arcade speed-strip magnetic turbine surge! */
  public playBoostPad(): void {
    const graph = audioJuice.getGraph();
    if (graph) {
      const { ctx, sfx } = graph;
      const now = ctx.currentTime;
      const v = this.pickVariant('boostPad', 2);
      const osc = ctx.createOscillator();
      osc.type = v === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(v === 0 ? 220 : 280, now);
      osc.frequency.exponentialRampToValueAtTime(v === 0 ? 980 : 1240, now + 0.3);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2400;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      osc.connect(lp).connect(g).connect(sfx);
      osc.start(now);
      osc.stop(now + 0.36);
    }
    this.playBuffer('whoosh', 0.48, 1.32, 0.08, 5200);
  }

  /** Pressurized NOS canister hiss + crisp harmonic fill! */
  public playNitroPickup(): void {
    this.playTurboBOV(0.82);
    this.playDriftTier(3);
  }

  /** Stereo-panned Doppler Traffic Pass-By Whoosh (+ hilarious varied Tokyo horns on close graze!) */
  public playTrafficPassBy(pan = 0, includeHorn = false): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.getPinkNoise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(720 + Math.random() * 160, now);
    bp.frequency.exponentialRampToValueAtTime(155, now + 0.28);
    bp.Q.value = 1.4;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      src.connect(bp).connect(g).connect(panner).connect(sfx);
    } else {
      src.connect(bp).connect(g).connect(sfx);
    }
    src.start(now);
    src.stop(now + 0.34);

    if (includeHorn && this.hornCooldown <= 0) {
      this.hornCooldown = 2.2;
      this.playHorn(pan);
    }
  }

  public playExplosion(): void {
    this.silenceVehicle();
    audioJuice.setMusicFocus('menu');
    this.playBuffer('crash', 0.88, 0.68, 0.05, 2400);
    audioJuice.playExplosion(1.0);
    window.setTimeout(() => this.playComedyFailSting(), 380);
  }

  public playSpinnerTick(progress: number): void {
    audioJuice.playTallyTick(progress);
  }

  /** Non-repetitive, Funny Big-Air Ramp Launches (3 rotating variants: Slide-Whistle, Spring Boing, BOV Lift!) */
  public playRampLaunch(): void {
    const v = this.pickVariant('ramp', 3);
    this.playBuffer('whoosh', 0.44, 1.05 + v * 0.1, 0.07, 3600);
    if (v === 0) {
      // Classic comedic upward slide-whistle "WHEEEEE!"
      this.playSlideWhistle(360, 1280, 0.34, 0.12);
    } else if (v === 1) {
      // Giant cartoon trampoline BOING!
      this.playCartoonBoing(155, 2.8, 0.18, 0.28);
    } else {
      // Heroic turbo BOV + bright rising Japanese chime lift
      this.playTurboBOV(0.6);
      this.playSlideWhistle(480, 960, 0.24, 0.09);
    }
  }

  /** Suspension landing thump — adds a goofy squeaky spring wobble on huge jumps! */
  public playLand(impact = 8): void {
    const graph = audioJuice.getGraph();
    if (graph) {
      const { ctx, sfx } = graph;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118 + Math.random() * 20, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.3, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(g).connect(sfx);
      osc.start(now);
      osc.stop(now + 0.18);
    }
    if (impact > 11.5) {
      this.playCartoonBoing(125, 1.75, 0.13, 0.18);
    } else {
      this.playBuffer('box_drop', 0.32, 0.78 + Math.random() * 0.16, 0.08, 1700);
    }
  }

  /**
   * Musical, Non-Repetitive Coins harmonized to the ACTIVE circuit's Japanese scale!
   * Rotates subtle timbre between Japanese Furin glass chime, Koto harmonic & wooden marimba knock!
   */
  public playCoin(streak: number): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;
    const song = this.musicCtrl.getCurrentSong();
    const semi = song.scale[streak % song.scale.length];
    const freq = 440 * Math.pow(2, (song.rootMidi + 12 + semi - 69) / 12) * (0.992 + Math.random() * 0.016);
    const timbre = this.pickVariant('coin', 3);

    const osc = ctx.createOscillator();
    osc.type = timbre === 0 ? 'sine' : timbre === 1 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(timbre === 1 ? freq * 1.02 : freq, now);
    if (timbre === 1) osc.frequency.exponentialRampToValueAtTime(freq, now + 0.024);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.105, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (timbre === 2 ? 0.15 : 0.22));

    const over = ctx.createOscillator();
    over.type = 'triangle';
    over.frequency.value = freq * (timbre === 0 ? 2 : timbre === 1 ? 3 : 4);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, now);
    og.gain.linearRampToValueAtTime(0.032, now + 0.004);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

    osc.connect(g).connect(sfx);
    over.connect(og).connect(sfx);
    osc.start(now);
    over.start(now);
    osc.stop(now + 0.24);
    over.stop(now + 0.1);
  }

  /**
   * Prop-Specific Funny Smashes (Box vs Traffic Cone vs Fruit Stand) with anti-repeat shuffle bags!
   * Never plays the same flat crate crunch twice in a row!
   */
  public playSmash(combo: number, kind: 'box' | 'cone' | 'fruit' = 'box'): void {
    const graph = audioJuice.getGraph();
    const pitchBoost = Math.min(0.24, combo * 0.025);

    if (kind === 'cone') {
      // Traffic Cones -> Hilarious rubbery BOING / PLOONK / cartoon bwoip!
      const v = this.pickVariant('smash_cone', 4);
      if (v === 0) {
        this.playCartoonBoing(195 + combo * 10, 2.35, 0.19, 0.22);
      } else if (v === 1) {
        // Hollow plastic "PLOONK!" upward flip
        this.playSlideWhistle(240 + combo * 12, 690 + combo * 18, 0.13, 0.16);
      } else if (v === 2) {
        // Goofy downward-upward rubbery "BWOIP!"
        this.playCartoonBoing(280, 0.55, 0.17, 0.16);
      } else {
        this.playBuffer('smash', 0.36, 1.32 + pitchBoost, 0.1, 2800);
        this.playCartoonBoing(230, 1.9, 0.13, 0.15);
      }
      return;
    }

    if (kind === 'fruit') {
      // Fruit Stands -> Juicy squish + bouncing cascading orange "bloop-bloop-bloop" pops!
      const v = this.pickVariant('smash_fruit', 4);
      this.playBuffer('smash', 0.42, 0.92 + pitchBoost, 0.1, 2600);
      if (graph) {
        const { ctx, sfx } = graph;
        const now = ctx.currentTime;
        const pops = v === 0 ? 3 : v === 1 ? 2 : v === 2 ? 4 : 2;
        for (let i = 0; i < pops; i++) {
          const t0 = now + i * (0.048 + Math.random() * 0.02);
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          const f0 = 260 + i * 115 + Math.random() * 70;
          osc.frequency.setValueAtTime(f0, t0);
          osc.frequency.exponentialRampToValueAtTime(f0 * (v === 2 ? 1.85 : 1.55), t0 + 0.07);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.14, t0);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085);
          osc.connect(g).connect(sfx);
          osc.start(t0);
          osc.stop(t0 + 0.095);
        }
      }
      return;
    }

    // Cardboard Boxes -> Varied crunch + hollow bonk / bubble-wrap pops / Kabuki clack on combos!
    const v = this.pickVariant('smash_box', 4);
    const rate = 0.8 + Math.random() * 0.34 + pitchBoost;
    this.playBuffer('smash', 0.52, rate, 0.1, 2800 + Math.random() * 1600);
    if (v === 1 && graph) {
      // Hollow cardboard "BONK!"
      const { ctx, sfx } = graph;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210 + Math.random() * 55, now);
      osc.frequency.exponentialRampToValueAtTime(88, now + 0.11);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.connect(g).connect(sfx);
      osc.start(now);
      osc.stop(now + 0.13);
    } else if (v === 2 && graph) {
      // Rapid bubble-wrap "pop-pop-pop!"
      const { ctx, sfx } = graph;
      const now = ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        const t0 = now + i * 0.036;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520 + i * 160, t0);
        osc.frequency.exponentialRampToValueAtTime(1100, t0 + 0.022);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.11, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.028);
        osc.connect(g).connect(sfx);
        osc.start(t0);
        osc.stop(t0 + 0.032);
      }
    } else if (v === 3 && combo >= 2 && this.smashFunCooldown <= 0) {
      // Comedic Japanese Kabuki wood clack on combo streaks!
      this.smashFunCooldown = 0.9;
      this.playKabukiAccent('clack');
    }
  }

  /** Hilarious Startled Sidewalk Pedestrian Reactions (5 non-repeating anime/comedy sounds!) */
  public playPedestrianStartle(): void {
    if (this.pedReactCooldown > 0) return;
    this.pedReactCooldown = 0.48;
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;
    const v = this.pickVariant('ped', 5);

    if (v === 0) {
      // Classic Anime Surprised "EHH?!" (rising formant vowel sweep!)
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(250 + Math.random() * 45, now);
      osc.frequency.exponentialRampToValueAtTime(580 + Math.random() * 90, now + 0.15);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1100, now);
      bp.frequency.exponentialRampToValueAtTime(2100, now + 0.15);
      bp.Q.value = 4.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(bp).connect(g).connect(sfx);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (v === 1) {
      // Cartoon surprised spring hop "WHOA-BOING!"
      this.playCartoonBoing(290, 2.2, 0.13, 0.18);
    } else if (v === 2) {
      // Chibi high-pitched "KYAA!" chirp
      this.playSlideWhistle(640, 1420, 0.14, 0.11);
    } else if (v === 3) {
      // Squeaky-shoe / rubber-toy "SQUEAK-POP!"
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(1750, now + 0.055);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.11);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.12, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      osc.connect(g).connect(sfx);
      osc.start(now);
      osc.stop(now + 0.14);
    } else {
      // Classic Japanese variety-show Tsuzumi "PON!" surprise accent!
      this.playKabukiAccent('pon');
    }
  }

  /** Metallic guardrail spark-grind + occasional funny wok-clang / hollow bonk on hard slams! */
  public playWallScrape(intensity = 0.6): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.getWhiteNoise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800 + Math.random() * 850, now);
    bp.Q.value = 4.2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11 + intensity * 0.13, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18 + intensity * 0.1);

    src.connect(bp).connect(g).connect(sfx);
    src.start(now);
    src.stop(now + 0.3);

    if (intensity > 0.55) {
      const v = this.pickVariant('wallBonk', 3);
      if (v === 0) {
        // Comical metallic wok / frying-pan CLANG!
        for (const hz of [520, 815, 1340]) {
          const osc = ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(hz * (0.94 + Math.random() * 0.12), now);
          const cg = ctx.createGain();
          cg.gain.setValueAtTime(0.09, now);
          cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
          osc.connect(cg).connect(sfx);
          osc.start(now);
          osc.stop(now + 0.24);
        }
      } else if (v === 1) {
        this.playCartoonBoing(135, 1.9, 0.15, 0.17);
      } else {
        this.playBuffer('crash', 0.24 + intensity * 0.2, 1.12, 0.1, 2200);
      }
    }
  }

  /** Crunchy Traffic Crash + Varied Funny Accent (angry novelty horn, cartoon BONK, or SPROING!) */
  public playTrafficCrash(): void {
    this.playBuffer('crash', 0.72, 0.86 + Math.random() * 0.16, 0.08, 2800);
    const v = this.pickVariant('trafficCrash', 3);
    if (v === 0) {
      if (this.hornCooldown <= 0) {
        this.hornCooldown = 1.6;
        this.playHorn(0);
      }
    } else if (v === 1) {
      this.playCartoonBoing(140, 2.3, 0.19, 0.24);
    } else {
      this.playKabukiAccent('pon');
      if (this.hornCooldown <= 0) {
        this.hornCooldown = 1.6;
        window.setTimeout(() => this.playHorn(0), 110);
      }
    }
  }

  /** 5 Hilarious Non-Repeating Japanese Street Horns (Taxi, Tiny Kei, Big Truck, Tofu Melody, Clown Awooga!) */
  public playHorn(pan = 0): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;
    const out: AudioNode = ctx.createStereoPanner
      ? (() => {
          const p = ctx.createStereoPanner();
          p.pan.value = Math.max(-0.8, Math.min(0.8, pan));
          p.connect(sfx);
          return p;
        })()
      : sfx;

    const v = this.pickVariant('horn', 5);
    const toneBurst = (freqs: number[], startOff: number, dur: number, vol = 0.085, endMult = 1.0) => {
      for (const freq of freqs) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + startOff);
        if (endMult !== 1.0) osc.frequency.exponentialRampToValueAtTime(freq * endMult, now + startOff + dur);
        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.value = freq * 2.0;
        filt.Q.value = 1.8;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now + startOff);
        g.gain.linearRampToValueAtTime(vol, now + startOff + 0.014);
        g.gain.setValueAtTime(vol * 0.88, now + startOff + Math.max(0.02, dur - 0.02));
        g.gain.exponentialRampToValueAtTime(0.0001, now + startOff + dur);
        osc.connect(filt).connect(g).connect(out);
        osc.start(now + startOff);
        osc.stop(now + startOff + dur + 0.02);
      }
    };

    if (v === 0) {
      // 1. Classic Tokyo Taxi crisp "BEEP-BEEP!"
      toneBurst([415, 523], 0, 0.095, 0.085);
      toneBurst([415, 523], 0.13, 0.13, 0.085);
    } else if (v === 1) {
      // 2. Tiny squeaky Kei-truck "meep-meep!"
      toneBurst([680, 860], 0, 0.07, 0.075);
      toneBurst([680, 860], 0.105, 0.075, 0.075);
    } else if (v === 2) {
      // 3. Grumpy delivery box-truck deep air-horn "HOOOONK!"
      toneBurst([185, 233], 0, 0.28, 0.11, 0.96);
    } else if (v === 3) {
      // 4. Japanese Ramen/Tofu-Shop Musical Novelty Horn ("Pa-pu-pa-pa-PAA!")
      const melody = [523, 587, 659, 587, 784];
      melody.forEach((hz, i) => toneBurst([hz], i * 0.075, i === 4 ? 0.14 : 0.065, 0.085));
    } else {
      // 5. Goofy squeeze-bulb cartoon "AWOOGA-HONK!" slide
      toneBurst([340, 430], 0, 0.16, 0.09, 1.38);
      toneBurst([465, 585], 0.17, 0.18, 0.09, 0.72);
    }
  }

  /** Cargo-Aware Funny Box Drop Foley (Ducks QUACK, Piano CRASHES, Ramen CLATTERS, Cake SPLATS!) */
  public playBoxDrop(cargoKind: CargoDef['kind'] = 'ramen'): void {
    this.playBuffer('box_drop', 0.48, 0.85 + Math.random() * 0.22, 0.08, 2600);
    if (cargoKind === 'ducks') {
      this.playDuckQuack(2);
    } else if (cargoKind === 'piano') {
      this.playPianoCrash();
    } else if (cargoKind === 'cake') {
      this.playSlideWhistle(620, 240, 0.22, 0.11);
    } else if (cargoKind === 'pizza') {
      this.playCartoonBoing(180, 1.9, 0.15, 0.2);
    } else {
      // Ramen bowl clatter + comical mini downward whistle!
      const v = this.pickVariant('ramenDrop', 2);
      if (v === 0) this.playSlideWhistle(720, 310, 0.18, 0.1);
      else this.playKabukiAccent('pon');
    }
  }

  /** Relieved funny Clutch Save ("Whew!" rising koto-chime + slide!) */
  public playClutchSave(): void {
    this.playDriftTier(2);
    this.playSlideWhistle(440, 880, 0.16, 0.09);
  }

  public playCargoSpill(cargoKind: CargoDef['kind'] = 'ramen'): void {
    this.silenceVehicle();
    audioJuice.setMusicFocus('menu');
    this.playBuffer('crash', 0.65, 0.85, 0.06, 2400);
    if (cargoKind === 'ducks') this.playDuckQuack(3);
    else if (cargoKind === 'piano') this.playPianoCrash();
    window.setTimeout(() => this.playComedyFailSting(), 160);
  }

  /** Joyful Japanese Matsuri Victory Fanfare (Odaiko Boom + Hyōshigi Clack + Koto Arpeggio!) */
  public playFinish(): void {
    this.silenceVehicle();
    audioJuice.setMusicFocus('menu');
    this.playKabukiAccent('clack');
    window.setTimeout(() => {
      this.playBuffer('chimes', 0.68, 1.0, 0.02);
      this.playKabukiAccent('pon');
      audioJuice.playChordFanfare('majorPent', this.musicCtrl.getCurrentSong().rootMidi);
    }, 120);
  }

  public playContractDone(): void {
    this.playKabukiAccent('clack');
    this.playBuffer('chimes', 0.62, 1.15, 0.02);
  }

  public playUpgrade(): void {
    this.playTurboBOV(0.5);
    this.playBuffer('chimes', 0.58, 1.08, 0.02);
  }

  public playClick(): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const base = 580 + Math.random() * 90;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.52, now + 0.028);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    osc.connect(g).connect(sfx);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  public dispose(): void {
    const nodes: (AudioScheduledSourceNode | null)[] = [
      this.engLowSrc,
      this.engHighSrc,
      this.synthEngOsc1,
      this.synthEngOsc2,
      this.turboOsc,
      this.nitroSrc,
      this.skidSrc,
      this.skidLfo,
      this.roadSrc,
      this.windSrc,
      this.citySrc,
    ];
    for (const n of nodes) {
      try {
        n?.stop();
      } catch {
        // ignore
      }
    }
  }
}
