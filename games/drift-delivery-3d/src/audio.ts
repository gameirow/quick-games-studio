/**
 * Drift Delivery audio: real recordings, mixed live from the car's telemetry.
 *
 * - Engine: three recorded loops (calm / cruising / full throttle), pitch-matched and crossfaded
 *   by a simulated 5-speed gearbox. Turbo blow-off, flutter, nitro whine and boost are recorded too.
 * - Tires: a recorded rubber scrub and a recorded squeal, looped; slip sets how much of each you
 *   hear, the drift tier raises the squeal's pitch.
 * - World: recorded tire roll, wind and distant city traffic, looped and shaped by speed and zone.
 * - One-shots (crashes, scrapes, smashes, horns, pickups, rewards) are recordings with several
 *   takes each, picked from a shuffle bag so the same take never plays twice in a row.
 *
 * Sources and cut points: scripts/build_engine_loops.py, build_turbo_sfx.py, build_foley_sfx.py.
 */

import { audioJuice } from '../../../shared/audioJuice';
import type { CargoDef, ZoneKind } from './config';
import { createCircuitMusicController, type CircuitMusicController, type CircuitSongMeta } from './music';

type EngineLayerName = 'engine_idle' | 'engine_cruise' | 'engine_load';

/** Real turbo / blow-off / nitro recordings (cut by scripts/build_turbo_sfx.py). */
type TurboSfxName =
  | 'turbo_pssh_1'
  | 'turbo_pssh_2'
  | 'turbo_flutter_1'
  | 'turbo_flutter_2'
  | 'nitro_start'
  | 'nitro_loop'
  | 'boost_kick';
const PSSH: TurboSfxName[] = ['turbo_pssh_1', 'turbo_pssh_2'];
const FLUTTER: TurboSfxName[] = ['turbo_flutter_1', 'turbo_flutter_2'];

/** Looped recordings (cut by scripts/build_foley_sfx.py, same pre/post roll as the engine). */
type LoopName = 'skid_squeal' | 'skid_scrub' | 'road_roll' | 'wind_loop' | 'city_amb';

/** One-shot recordings (cut by scripts/build_foley_sfx.py). */
const FOLEY_FILES = [
  'tire_chirp_1',
  'tire_chirp_2',
  'tire_chirp_3',
  'wall_hit_1',
  'wall_hit_2',
  'wall_hit_3',
  'scrape_1',
  'scrape_2',
  'crash_big_1',
  'crash_big_2',
  'wood_smash_1',
  'wood_smash_2',
  'wood_smash_3',
  'wood_smash_4',
  'cone_hit_1',
  'cone_hit_2',
  'splat',
  'box_drop_1',
  'box_drop_2',
  'box_drop_3',
  'duck_squeak',
  'piano_crash',
  'land_thump',
  'exhaust_pop',
  'horn_1',
  'horn_2',
  'horn_3',
  'horn_4',
  'pass_by_1',
  'pass_by_2',
  'coin',
  'nitro_pickup',
  'tier_up',
  'whoosh',
  'taiko',
  'wood_clack',
  'finish',
  'contract_done',
  'upgrade',
  'fail_1',
  'fail_2',
] as const;
type FoleyName = (typeof FOLEY_FILES)[number];

type SfxName = EngineLayerName | TurboSfxName | LoopName | FoleyName;

/** Takes of the same event; one is picked per play, never the same twice in a row. */
const TAKES = {
  chirp: ['tire_chirp_1', 'tire_chirp_2', 'tire_chirp_3'],
  wallHit: ['wall_hit_1', 'wall_hit_2', 'wall_hit_3'],
  scrape: ['scrape_1', 'scrape_2'],
  crashBig: ['crash_big_1', 'crash_big_2'],
  wood: ['wood_smash_1', 'wood_smash_2', 'wood_smash_3', 'wood_smash_4'],
  cone: ['cone_hit_1', 'cone_hit_2'],
  boxDrop: ['box_drop_1', 'box_drop_2', 'box_drop_3'],
  horn: ['horn_1', 'horn_2', 'horn_3', 'horn_4'],
  passBy: ['pass_by_1', 'pass_by_2'],
  fail: ['fail_1', 'fail_2'],
} satisfies Record<string, FoleyName[]>;

/**
 * Real recorded engine loops (CC0 field recordings, cut by scripts/build_engine_loops.py).
 * f0 = each loop's measured firing tone, so every layer is played at the SAME pitch and
 * crossfading only changes the engine's character (calm -> cruising -> full throttle).
 */
const ENGINE_LAYERS: { name: EngineLayerName; f0: number }[] = [
  { name: 'engine_idle', f0: 52.3 },
  { name: 'engine_cruise', f0: 64.2 },
  { name: 'engine_load', f0: 69.2 },
];
/** Seconds of pre/post-roll around each loop file (matches PAD in the build scripts). */
const ENGINE_LOOP_PAD = 0.12;

/** Each loop's tone filter: type and starting cutoff (moved live in updateDriving). */
const LOOP_SETUP: [LoopName, BiquadFilterType, number][] = [
  ['skid_squeal', 'lowpass', 9000],
  ['skid_scrub', 'lowpass', 5000],
  ['road_roll', 'lowpass', 1400],
  ['wind_loop', 'lowpass', 2000],
  ['city_amb', 'lowpass', 4000],
];

const SFX_FILES: SfxName[] = [
  'engine_idle',
  'engine_cruise',
  'engine_load',
  'turbo_pssh_1',
  'turbo_pssh_2',
  'turbo_flutter_1',
  'turbo_flutter_2',
  'nitro_start',
  'nitro_loop',
  'boost_kick',
  ...LOOP_SETUP.map(([name]) => name),
  ...FOLEY_FILES,
];

const smoothstep = (v: number, a: number, b: number): number => {
  const u = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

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
  /** Title screen or garage: play the song properly instead of the muffled pause mix. */
  menuMusic?: boolean;
  dt: number;
}

interface LoopRig {
  src: AudioBufferSourceNode;
  filter: BiquadFilterNode;
  gain: GainNode;
}

export class DriftAudio {
  private readonly buffers = new Map<SfxName, AudioBuffer>();
  private readonly musicCtrl: CircuitMusicController = createCircuitMusicController();
  private readonly variantBags = new Map<string, number[]>();
  private readonly lastVariant = new Map<string, number>();
  private loadingStarted = false;
  private musicStarted = false;
  private wantsUnlock = false;
  private pedReactCooldown = 0;
  private smashFunCooldown = 0;
  private lastCoinAt = -1;
  private activeCoinGain: GainNode | null = null;

  // Recorded engine: three pitch-matched loops crossfaded by RPM and throttle
  private engLayers: { src: AudioBufferSourceNode; gain: GainNode; f0: number }[] = [];
  private engFilter: BiquadFilterNode | null = null;
  private engineSampleActive = false;

  // Nitro: recorded turbo whine looped while Shift is held
  private nitroSrc: AudioBufferSourceNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;
  private nitroGain: GainNode | null = null;

  // Tires, road, wind and city: recorded loops, silent until updateDriving opens them
  private readonly loops = new Map<LoopName, LoopRig>();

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

  /** Called on every tap, click and key: iOS can leave audio "interrupted" after a call, Siri or an app switch. */
  public resumeIfNeeded(): void {
    const ctx = audioJuice.getGraph()?.ctx;
    if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume();
    try {
      // Safari 16.4+: play as game sound (through the silent switch), like a video would.
      const s = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (s && s.type !== 'playback') s.type = 'playback';
    } catch {
      /* not allowed here */
    }
  }

  public unlockAndStartMusic(): void {
    this.wantsUnlock = true;
    audioJuice.unlock();
    this.resumeIfNeeded();
    const graph = audioJuice.getGraph();
    if (!graph) return; // Still muted (e.g. CrazyGames booted with muteAudio=true); will start as soon as unmuted.
    if (!this.musicStarted) {
      this.musicStarted = true;
      audioJuice.setCustomMusic(this.musicCtrl.music);
      audioJuice.startMusic('toy-arcade');
      audioJuice.setMusicFocus('menu');
      audioJuice.setMusicIntensity(0.18);
    }
    this.preloadSamples();
  }

  /** Anti-repeat shuffle-bag picker: the same variant never plays twice in a row. */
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
          if (name.startsWith('engine_') && !this.engineSampleActive) {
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
    const graph = audioJuice.getGraph();
    const bufs = ENGINE_LAYERS.map((l) => this.buffers.get(l.name));
    if (!graph || bufs.some((b) => !b)) return;

    const { ctx, sfx } = graph;
    // Gentle tone control only: the recordings already sound like engines.
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 3000;
    filter.Q.value = 0.5;
    filter.connect(sfx);

    this.engLayers = ENGINE_LAYERS.map((layer, i) => {
      const buf = bufs[i]!;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      // Loop only the seamless body; the pre/post-roll hides MP3 padding at the file edges.
      src.loopStart = ENGINE_LOOP_PAD;
      src.loopEnd = buf.duration - ENGINE_LOOP_PAD;
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      src.connect(gain).connect(filter);
      // Random start offset so the layers never line up the same way twice.
      src.start(0, ENGINE_LOOP_PAD + Math.random() * (buf.duration - 3 * ENGINE_LOOP_PAD));
      return { src, gain, f0: layer.f0 };
    });
    this.engFilter = filter;
    this.engineSampleActive = true;
  }

  private muteEngine(now: number, tau = 0.06): void {
    for (const l of this.engLayers) l.gain.gain.setTargetAtTime(0.0001, now, tau);
  }

  /** Starts each recorded loop (silent) as soon as its file has loaded. */
  private tryStartLoops(): void {
    if (this.loops.size === LOOP_SETUP.length) return;
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    for (const [name, type, freq] of LOOP_SETUP) {
      if (this.loops.has(name)) continue;
      const buf = this.buffers.get(name);
      if (!buf) continue;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = ENGINE_LOOP_PAD;
      src.loopEnd = buf.duration - ENGINE_LOOP_PAD;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      src.connect(filter).connect(gain).connect(sfx);
      src.start(0, ENGINE_LOOP_PAD + Math.random() * (buf.duration - 3 * ENGINE_LOOP_PAD));
      this.loops.set(name, { src, filter, gain });
    }
  }

  private muteLoops(now: number, except?: LoopName): void {
    for (const [name, rig] of this.loops) {
      if (name !== except) rig.gain.gain.setTargetAtTime(0.0001, now, name.startsWith('skid') ? 0.04 : 0.08);
    }
  }

  /** Plays a recording. delay in seconds; pan -1 (left) .. 1 (right). */
  private playBuffer(name: SfxName, volume = 0.7, rate = 1.0, detuneJitter = 0.04, lowpassHz = 0, pan = 0, delay = 0): boolean {
    const buf = this.buffers.get(name);
    const graph = audioJuice.getGraph();
    if (!buf || !graph) return false;
    const { ctx, sfx } = graph;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const jitter = 1 + (Math.random() * 2 - 1) * detuneJitter;
    src.playbackRate.value = Math.max(0.4, Math.min(2.6, rate * jitter));

    let node: AudioNode = src;
    if (lowpassHz > 0) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lowpassHz;
      node = node.connect(f);
    }
    const g = ctx.createGain();
    g.gain.value = volume;
    node = node.connect(g);
    if (pan !== 0 && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      node = node.connect(p);
    }
    node.connect(sfx);
    src.start(ctx.currentTime + Math.max(0, delay));
    return true;
  }

  /** Plays one take of an event (see TAKES). */
  private playTake(group: keyof typeof TAKES, volume: number, rate = 1, jitter = 0.05, lowpassHz = 0, pan = 0, delay = 0): void {
    const takes = TAKES[group];
    this.playBuffer(takes[this.pickVariant(group, takes.length)], volume, rate, jitter, lowpassHz, pan, delay);
  }

  public setMuted(muted: boolean): void {
    audioJuice.setMuted(muted);
    if (muted) {
      this.silenceVehicle();
    } else if (this.wantsUnlock) {
      this.unlockAndStartMusic();
      if (!this.engineSampleActive) this.tryStartEngineLoops();
    }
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
    this.muteEngine(now);
    if (this.nitroGain) this.nitroGain.gain.setTargetAtTime(0.0001, now, 0.06);
    this.muteLoops(now);
    this.currentGear = 1;
    this.prevSpeed = 0;
  }

  /** Recorded turbo whine for nitro, looped silently until Shift is held. */
  private tryStartNitroLoop(): void {
    if (this.nitroSrc) return;
    const buf = this.buffers.get('nitro_loop');
    const graph = audioJuice.getGraph();
    if (!buf || !graph) return;
    const { ctx, sfx } = graph;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = ENGINE_LOOP_PAD;
    src.loopEnd = buf.duration - ENGINE_LOOP_PAD;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 3000;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    src.connect(filt).connect(gain).connect(sfx);
    src.start(0, ENGINE_LOOP_PAD);
    this.nitroSrc = src;
    this.nitroFilter = filt;
    this.nitroGain = gain;
  }

  /** Called every frame with the car's state. */
  public updateDriving(t: DrivingTelemetry): void {
    this.tryStartEngineLoops();
    this.tryStartNitroLoop();
    this.tryStartLoops();

    const graph = audioJuice.getGraph();
    if (!graph) return;
    const now = graph.ctx.currentTime;
    const city = this.loops.get('city_amb');

    // Menus: only the distant city (inside the garage, barely).
    if (!t.active) {
      this.muteEngine(now);
      if (this.nitroGain) this.nitroGain.gain.setTargetAtTime(0.0001, now, 0.06);
      this.muteLoops(now, 'city_amb');
      if (city) {
        city.gain.gain.setTargetAtTime(t.inStreetMenu ? 0.09 : 0.025, now, 0.25);
        city.filter.frequency.setTargetAtTime(t.inStreetMenu ? 4000 : 700, now, 0.25);
      }
      if (t.menuMusic) {
        // Drums + bass + riff, no soaring lead: the song is clearly playing, the drive still lifts it.
        audioJuice.setMusicIntensity(0.45);
        audioJuice.setMusicFocus('play');
      } else {
        audioJuice.setMusicIntensity(0.18);
      }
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

    // Nitro kicks in: recorded hit, then the looped whine below takes over.
    if (t.isUsingNitro && !this.prevNitro) {
      this.playBuffer('nitro_start', 0.55, 1, 0.03);
    }

    // Blow-off valve on lift-off: drift entry, nitro / boost running out.
    if ((t.isDrifting && !this.prevDrifting && t.speed > 18) || (this.prevNitro && !t.isUsingNitro) || (this.prevBoost && t.boostTimer <= 0)) {
      if (this.popCooldown <= 0) {
        this.popCooldown = 0.6;
        this.playTurboBOV(t.isDrifting ? 0.6 : 0.8);
      }
    }
    this.prevDrifting = t.isDrifting;
    this.prevNitro = t.isUsingNitro;
    this.prevBoost = t.boostTimer > 0;

    // Recorded engine: one target firing tone from the simulated gearbox RPM; each loop is
    // replayed at whatever rate hits that tone, so the blend never sounds like two engines.
    if (this.engineSampleActive && this.engFilter && this.engLayers.length === 3) {
      const boosting = t.isUsingNitro || t.boostTimer > 0;
      const toneHz = 46 + this.smoothRpm * 54 + (this.currentGear - 1) * 2.5 + (boosting ? 4 : 0);
      const rpmPos = Math.min(1, Math.max(0, (toneHz - 46) / 60));
      // Layer weights: calm at low RPM, cruising above it, full-throttle loop under load.
      const loadW = smoothstep(throttleLoad, 0.5, 0.95) * (0.5 + 0.5 * rpmPos);
      const idleW = (1 - smoothstep(rpmPos, 0.1, 0.45)) * (1 - loadW * 0.8);
      const cruiseW = Math.max(0.05, 1 - idleW) * (1 - loadW * 0.55);
      const weights = [idleW, cruiseW, loadW];
      const sum = weights.reduce((a, b) => a + b, 0) + 1e-6;
      // Overall level: about 7 dB under the old engine; lifts a little with throttle.
      const master = 0.2 + throttleLoad * 0.12;
      this.engLayers.forEach((layer, i) => {
        layer.gain.gain.setTargetAtTime(master * Math.sqrt(weights[i] / sum), now, 0.06);
        layer.src.playbackRate.setTargetAtTime(toneHz / layer.f0, now, 0.04);
      });
      this.engFilter.frequency.setTargetAtTime(2200 + throttleLoad * 4500, now, 0.06);
    }

    // Nitro: recorded turbo whine, a little higher and brighter the faster you go.
    if (this.nitroGain && this.nitroFilter && this.nitroSrc) {
      this.nitroGain.gain.setTargetAtTime(t.isUsingNitro ? 0.3 : 0.0001, now, t.isUsingNitro ? 0.12 : 0.07);
      this.nitroFilter.frequency.setTargetAtTime(2600 + spdRatio * 4000, now, 0.1);
      this.nitroSrc.playbackRate.setTargetAtTime(0.9 + Math.min(1, spdRatio) * 0.22, now, 0.15);
    }

    // === 2. TIRES: recorded scrub for light slides, recorded squeal for the drift itself ===
    const slip =
      !t.airborn && t.speed > 10 && (t.isDrifting || t.slipMagnitude > 0.14) ? Math.min(1, 0.22 + t.slipMagnitude * 1.75) : 0;
    const speedF = Math.min(1, t.speed / 30);
    const scrub = this.loops.get('skid_scrub');
    if (scrub) {
      scrub.gain.gain.setTargetAtTime(slip > 0 ? (0.05 + slip * 0.17) * (0.6 + 0.4 * speedF) : 0.0001, now, slip > 0 ? 0.035 : 0.06);
      scrub.src.playbackRate.setTargetAtTime(0.86 + slip * 0.18, now, 0.08);
      scrub.filter.frequency.setTargetAtTime(2600 + slip * 6000, now, 0.08);
    }
    const squeal = this.loops.get('skid_squeal');
    if (squeal) {
      const howl = smoothstep(slip, 0.3, 0.85) * (t.isDrifting ? 1 : 0.55);
      const vol = Math.min(0.5, (0.22 + t.driftTier * 0.07) * howl * (0.55 + 0.45 * speedF));
      squeal.gain.gain.setTargetAtTime(howl > 0.01 ? vol : 0.0001, now, howl > 0.01 ? 0.05 : 0.07);
      // Each drift tier lifts the squeal a step, so you hear the charge building.
      squeal.src.playbackRate.setTargetAtTime(0.9 + slip * 0.08 + t.driftTier * 0.045, now, 0.1);
    }

    // === 3. ROAD, WIND, CITY ===
    const road = this.loops.get('road_roll');
    if (road) {
      road.gain.gain.setTargetAtTime(t.airborn ? 0.0001 : 0.07 + Math.min(1, spdRatio) * 0.16, now, t.airborn ? 0.04 : 0.08);
      road.src.playbackRate.setTargetAtTime(0.7 + Math.min(1.2, spdRatio) * 0.55, now, 0.12);
      road.filter.frequency.setTargetAtTime(900 + spdRatio * 2200 + (t.zone === 'bridge' ? 400 : 0), now, 0.1);
    }

    // Bridge deck expansion joints: a double "ka-thunk" every 22 m.
    if (t.zone === 'bridge' && !t.airborn && t.speed > 14) {
      this.bridgeJointAccum += t.speed * dt;
      if (this.bridgeJointAccum >= 22) {
        this.bridgeJointAccum = 0;
        this.playBridgeJointTick(Math.min(1, spdRatio));
      }
    }

    const wind = this.loops.get('wind_loop');
    if (wind) {
      const zoneMult = t.zone === 'bridge' ? 1.5 : t.zone === 'hillside' ? 1.2 : 0.85;
      const windVol = Math.min(0.32, Math.pow(Math.min(1.3, spdRatio), 1.6) * 0.2 * zoneMult + (t.isUsingNitro ? 0.05 : 0) + (t.airborn ? 0.06 : 0));
      wind.gain.gain.setTargetAtTime(Math.max(0.0001, windVol), now, 0.12);
      wind.src.playbackRate.setTargetAtTime(0.85 + Math.min(1.2, spdRatio) * 0.3, now, 0.2);
      wind.filter.frequency.setTargetAtTime(1100 + spdRatio * 4200 + (t.zone === 'bridge' ? 600 : 0), now, 0.15);
    }

    if (city) {
      const isUrban = t.zone === 'alley' || t.zone === 'plaza';
      city.gain.gain.setTargetAtTime(isUrban ? 0.11 : 0.065, now, 0.4);
      city.filter.frequency.setTargetAtTime(isUrban ? 5000 : 2400, now, 0.4);
    }

    const intensity = Math.min(1, 0.3 + spdRatio * 0.38 + (t.isDrifting ? 0.24 : 0) + (t.boostTimer > 0 || t.isUsingNitro ? 0.3 : 0));
    audioJuice.setMusicIntensity(intensity);
    audioJuice.setMusicFocus(t.boostTimer > 0 || t.isUsingNitro || t.driftTier === 3 ? 'fever' : 'play');
  }

  /** Low gearbox thump, plus the blow-off valve on upshifts. */
  private playGearShift(isUp: boolean, underBoost: boolean): void {
    const graph = audioJuice.getGraph();
    if (!graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;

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

  /**
   * Turbo blow-off valve, from real recordings: a "pssh" of released pressure, and on strong
   * lifts the "stu-tu-tu" flutter after it. strength 0..1 sets the level.
   */
  private playTurboBOV(strength = 0.5): void {
    const s = Math.max(0, Math.min(1, strength));
    const pssh = PSSH[this.pickVariant('pssh', PSSH.length)];
    this.playBuffer(pssh, 0.12 + s * 0.38, 1.02 + (1 - s) * 0.12, 0.05);
    if (s >= 0.5) {
      const flutter = FLUTTER[this.pickVariant('flutter', FLUTTER.length)];
      this.playBuffer(flutter, 0.2 + s * 0.4, 1, 0.04);
    }
  }

  /** Exhaust backfire pops on lift-off, each a little different. */
  private playExhaustPop(count = 2): void {
    let delay = 0;
    for (let i = 0; i < count; i++) {
      this.playBuffer('exhaust_pop', 0.2 + Math.random() * 0.12, 0.95 + Math.random() * 0.35, 0.02, 3200, 0, delay);
      delay += 0.07 + Math.random() * 0.06;
    }
  }

  /** Bridge deck expansion joint: front axle, then rear. */
  private playBridgeJointTick(intensity: number): void {
    for (const delay of [0, 0.065]) {
      this.playBuffer('land_thump', 0.16 * intensity, 1.25, 0.06, 900, 0, delay);
    }
  }

  /** Japanese accents: wooden clappers ("clack") or a taiko hit ("pon"). */
  private playKabukiAccent(kind: 'pon' | 'clack', volume = 1): void {
    if (kind === 'pon') {
      this.playBuffer('taiko', 0.42 * volume, 1.15, 0.03);
    } else {
      this.playBuffer('wood_clack', 0.4 * volume, 1.0, 0.04);
      this.playBuffer('wood_clack', 0.34 * volume, 1.08, 0.04, 0, 0, 0.085);
    }
  }

  private playFailSting(): void {
    this.playTake('fail', 0.5, 1, 0.02);
  }

  /** Cargo-specific extra when cargo hits the road. */
  private playCargoAccent(cargoKind: CargoDef['kind'], volume = 1): void {
    if (cargoKind === 'ducks') {
      this.playBuffer('duck_squeak', 0.4 * volume, 1.0, 0.1);
      this.playBuffer('duck_squeak', 0.3 * volume, 1.15, 0.1, 0, 0.2, 0.16);
    } else if (cargoKind === 'piano') {
      this.playBuffer('piano_crash', 0.42 * volume, 1.0, 0.04);
    } else if (cargoKind === 'cake') {
      this.playBuffer('splat', 0.45 * volume, 1.0, 0.08);
    }
  }

  /** Drift hop: suspension thump plus a tire chirp as the rear breaks loose. */
  public playDriftHop(): void {
    this.playBuffer('land_thump', 0.32, 1.1 + Math.random() * 0.2, 0.04, 1500);
    this.playTake('chirp', 0.3, 1.0, 0.08);
  }

  /** Drift charge reached a new tier: a rising reward sound, one step higher per tier. */
  public playDriftTier(tier: 1 | 2 | 3): void {
    const rate = tier === 3 ? 1.335 : tier === 2 ? 1.122 : 1.0;
    this.playBuffer('tier_up', 0.3 + tier * 0.03, rate, 0.01);
  }

  /** Drift released: recorded boost rush, bigger and a touch higher for each tier. */
  public playTurboRelease(tier: 1 | 2 | 3): void {
    this.playBuffer('boost_kick', 0.38 + tier * 0.12, 0.94 + tier * 0.05, 0.03);
    if (tier >= 2) this.playExhaustPop(tier - 1);
    if (tier === 3) this.playKabukiAccent('pon', 0.8);
  }

  public playBoostPad(): void {
    this.playBuffer('whoosh', 0.55, 1.0, 0.08);
    this.playBuffer('boost_kick', 0.28, 1.08, 0.03);
  }

  public playNitroPickup(): void {
    this.playBuffer('nitro_pickup', 0.42, 1.0, 0.02);
    this.playBuffer('nitro_start', 0.22, 1.12, 0.03);
  }

  /** A traffic car rushing past, panned to its side (+ a horn on close calls). */
  public playTrafficPassBy(pan = 0, includeHorn = false): void {
    this.playTake('passBy', 0.42, 1.08, 0.08, 0, pan);
    if (includeHorn && this.hornCooldown <= 0) {
      this.hornCooldown = 2.2;
      this.playHorn(pan, 0.12);
    }
  }

  public playExplosion(): void {
    this.silenceVehicle();
    audioJuice.setMusicFocus('menu');
    this.playTake('crashBig', 0.85, 0.9, 0.04);
    audioJuice.playExplosion(0.7);
    window.setTimeout(() => this.playFailSting(), 380);
  }

  public playSpinnerTick(progress: number): void {
    audioJuice.playTallyTick(progress);
  }

  public playRampLaunch(): void {
    this.playBuffer('whoosh', 0.5, 0.9, 0.08);
    this.playTurboBOV(0.6);
  }

  /** Suspension landing: a thump that gets heavier with the drop, plus a body thunk on big ones. */
  public playLand(impact = 8): void {
    const heavy = Math.min(1, Math.max(0, (impact - 6) / 8));
    this.playBuffer('land_thump', 0.32 + heavy * 0.25, 0.95 - heavy * 0.15, 0.05, 1400);
    if (impact > 11.5) this.playBuffer('wall_hit_3', 0.22 + heavy * 0.12, 0.8, 0.05, 1600);
  }

  /** Soft, warm coin tick: gentle lowpass, capped pitch climb, rate-limited & monophonic so coin rows never stack or shriek. */
  public playCoin(streak: number): void {
    const buf = this.buffers.get('coin');
    const graph = audioJuice.getGraph();
    if (!buf || !graph) return;
    const { ctx, sfx } = graph;
    const now = ctx.currentTime;
    if (now - this.lastCoinAt < 0.11) return;
    this.lastCoinAt = now;

    // Gently choke any ringing tail from the previous coin so rapid rows stay clean instead of stacking loud.
    if (this.activeCoinGain) {
      try {
        this.activeCoinGain.gain.cancelScheduledValues(now);
        this.activeCoinGain.gain.setTargetAtTime(0.0001, now, 0.015);
      } catch {
        /* ignore */
      }
    }

    const song = this.musicCtrl.getCurrentSong();
    const step = Math.min(4, Math.max(0, (streak - 1) % 5));
    const semi = Math.min(5, song.scale[step % song.scale.length] ?? 0);
    const rate = Math.pow(2, semi / 12) * 0.80;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * 0.008);

    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 2400;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.13, now + 0.008);
    g.gain.setTargetAtTime(0.0001, now + 0.09, 0.045);

    src.connect(filt);
    filt.connect(g);
    g.connect(sfx);
    this.activeCoinGain = g;
    src.start(now);
    src.stop(now + 0.24);
  }

  /** Props hit at speed: wooden crates, traffic cones, fruit stands. */
  public playSmash(combo: number, kind: 'box' | 'cone' | 'fruit' = 'box'): void {
    const pitchBoost = Math.min(0.24, combo * 0.025);
    if (kind === 'cone') {
      this.playTake('cone', 0.5, 1 + pitchBoost, 0.1);
      return;
    }
    if (kind === 'fruit') {
      this.playBuffer('splat', 0.42, 0.95 + pitchBoost, 0.1);
      this.playTake('wood', 0.25, 1.1, 0.08, 2600);
      return;
    }
    this.playTake('wood', 0.55, 0.92 + Math.random() * 0.16 + pitchBoost, 0.04);
    if (combo >= 3 && this.smashFunCooldown <= 0) {
      this.smashFunCooldown = 0.9;
      this.playKabukiAccent('clack', 0.7);
    }
  }

  /** A pedestrian jumps aside: just the air of the truck going past them. */
  public playPedestrianStartle(): void {
    if (this.pedReactCooldown > 0) return;
    this.pedReactCooldown = 0.6;
    this.playBuffer('whoosh', 0.18, 1.25, 0.1, 4000);
  }

  /** Grinding along a wall or guardrail; a body hit on top when it's a real slam. */
  public playWallScrape(intensity = 0.6): void {
    this.playTake('scrape', 0.22 + intensity * 0.3, 0.92 + Math.random() * 0.2, 0.04);
    if (intensity > 0.55) this.playTake('wallHit', 0.3 + intensity * 0.3, 0.95, 0.06);
  }

  public playTrafficCrash(): void {
    this.playTake('crashBig', 0.7, 0.95 + Math.random() * 0.12, 0.04);
    if (this.pickVariant('trafficCrashHorn', 2) === 0 && this.hornCooldown <= 0) {
      this.hornCooldown = 1.6;
      this.playHorn(0, 0.25);
    }
  }

  public playHorn(pan = 0, delay = 0): void {
    this.playTake('horn', 0.4, 1.0, 0.04, 0, pan, delay);
  }

  /** A box falls off the truck. */
  public playBoxDrop(cargoKind: CargoDef['kind'] = 'ramen'): void {
    this.playTake('boxDrop', 0.5, 0.92 + Math.random() * 0.16, 0.04);
    this.playCargoAccent(cargoKind, 0.8);
  }

  /** Saved the stack at the last moment. */
  public playClutchSave(): void {
    this.playBuffer('tier_up', 0.3, 1.26, 0.01);
  }

  public playCargoSpill(cargoKind: CargoDef['kind'] = 'ramen'): void {
    this.silenceVehicle();
    audioJuice.setMusicFocus('menu');
    this.playTake('crashBig', 0.6, 0.85, 0.04, 2600);
    this.playCargoAccent(cargoKind);
    window.setTimeout(() => this.playFailSting(), 200);
  }

  /** Delivery made: clappers, then a taiko hit under the win jingle. */
  public playFinish(): void {
    this.silenceVehicle();
    audioJuice.setMusicFocus('menu');
    this.playKabukiAccent('clack');
    this.playBuffer('taiko', 0.45, 1.0, 0.02, 0, 0, 0.16);
    this.playBuffer('finish', 0.6, 1.0, 0.01, 0, 0, 0.16);
  }

  public playContractDone(): void {
    this.playBuffer('contract_done', 0.5, 1.0, 0.01);
  }

  public playUpgrade(): void {
    this.playBuffer('upgrade', 0.5, 1.0, 0.02);
    this.playTurboBOV(0.4);
  }

  public playClick(): void {
    this.playBuffer('wood_clack', 0.32, 1.05 + Math.random() * 0.12, 0.02);
  }

  public dispose(): void {
    const nodes: (AudioScheduledSourceNode | null)[] = [
      ...this.engLayers.map((l) => l.src),
      this.nitroSrc,
      ...[...this.loops.values()].map((l) => l.src),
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
