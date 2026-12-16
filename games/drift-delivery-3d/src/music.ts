/**
 * 12 Original Adaptive Japanese Circuit Soundtracks — Zero KB, Copyright-Safe Web Audio Engine!
 *
 * Every single one of the 12 approved circuits has its own distinct Japanese genre, scale,
 * tempo (126–154 BPM), 16-bar A/B progression (Verse A + Chorus B so it never feels short or repetitive),
 * and authentic Japanese instrument palette:
 *   • Koto (plucked zither with string bend), Tsugaru Shamisen (snappy percussive bachi attack),
 *     Shakuhachi / Shinobue (breathy bamboo flute with vibrato), Odaiko & Shime-daiko (festival drums),
 *     Hyōshigi (wooden Kabuki clacks), DX7 City-Pop Rhodes, Famicom 8-bit Pulse/Arp,
 *     Casiopea Jazz-Fusion Slap Bass & Marimba, and Initial-D Detuned Eurobeat Synth-Brass!
 *
 * Real-time vertical remixing:
 *   • Menu / Garage (intensity < 0.28): Laid-back warm Japanese lounge/ambient arrangement.
 *   • Street Driving (0.28..0.62): Full arcade drums, driving bassline, Koto/Shamisen/Arp riffs & Taiko fills.
 *   • Drift / Boost / Nitro Fever (>= 0.62): Soaring lead melody (Eurobeat Brass / Shakuhachi / 8-bit Lead) + bright hats!
 */

import { audioJuice, type CustomMusic } from '../../../shared/audioJuice';

export interface CircuitSongMeta {
  orderId: number;
  title: string;
  jpTitle: string;
  bpm: number;
  /** Scale intervals (semitones from rootMidi) so coin/pickup SFX harmonize with the active song! */
  scale: number[];
  rootMidi: number;
}

type VoiceKind = 'koto' | 'shamisen' | 'epiano' | 'chip' | 'marimba' | 'bell';
type LeadKind = 'eurobrass' | 'shakuhachi' | 'shinobue' | 'chipLead' | 'synthLead' | 'kawaiiLead';
type DrumStyle = 'citypop' | 'eurobeat' | 'matsuri' | 'chip' | 'jazz' | 'synthwave';

interface CircuitSongDef extends CircuitSongMeta {
  bassRoots: number[]; // 8 bars (repeated with B-section variation across 16 bars = 256 steps)
  chords: number[][]; // 8 bars
  riffVoice: VoiceKind;
  leadVoice: LeadKind;
  drumStyle: DrumStyle;
  /** Scale-degree offsets (or -1 rest) for 16-step A-section riff & B-section riff */
  riffA: number[];
  riffB: number[];
  /** Scale-degree offsets (or -1 rest) for 16-step lead phrase in bars 0..3 and 4..7 */
  leadA: number[];
  leadB: number[];
  /** Semitone bass offsets from bar root (16 steps) */
  bassDrive: number[];
  bassLounge: number[];
  swing?: number; // optional subtle 16th-note swing (0..0.22) for jazz/city-pop
}

// Authentic Japanese & J-Pop scales (semitone offsets within 2 octaves)
const SCALE_ODO = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24]; // Major / Royal Road
const SCALE_YO = [0, 2, 5, 7, 9, 12, 14, 17, 19, 21, 24]; // Bright Japanese folk Yo-scale
const SCALE_HIRAJOSHI = [0, 2, 3, 7, 8, 12, 14, 15, 19, 20, 24]; // Iconic traditional Koto / Shamisen scale
const SCALE_INSEN = [0, 1, 5, 7, 10, 12, 13, 17, 19, 22, 24]; // Dramatic Shakuhachi / Kyoto twilight scale
const SCALE_RYUKYU = [0, 4, 5, 7, 11, 12, 16, 17, 19, 23, 24]; // Sunny Okinawa seaside scale
const SCALE_MINOR_EURO = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19, 20, 22, 24]; // Initial-D Eurobeat minor
const SCALE_JAZZ_MIN = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15, 17, 19, 21, 22, 24]; // Dorian Shibuya-kei jazz

const BASS_EURO = [0, 12, 0, 12, 0, 12, 7, 12, 0, 12, 0, 12, 10, 12, 7, 5];
const BASS_FUNK = [0, -1, 12, -1, 0, 7, -1, 12, 0, -1, 10, 12, -1, 7, 5, -1];
const BASS_BOUNCE = [0, -1, 12, 0, -1, 7, 12, -1, 0, 12, -1, 7, 5, -1, 10, 12];
const BASS_PULSE = [0, 0, 12, 0, 0, 0, 7, 12, 0, 0, 12, 0, 10, 10, 7, 5];
const BASS_CHILL = [0, -1, -1, 12, -1, -1, 7, -1, 0, -1, 12, -1, -1, 7, -1, 5];

export const CIRCUIT_SONGS: Record<number, CircuitSongDef> = {
  // === CUP 1 · TOKYO STREET ===
  1: {
    orderId: 1,
    title: 'Sunset Tokyo City-Pop',
    jpTitle: '東京湾シティポップ',
    bpm: 130,
    rootMidi: 60, // C4 / A minor Royal Road (Fmaj7 -> G7 -> Em7 -> Am9)
    scale: SCALE_ODO,
    bassRoots: [41, 43, 40, 45, 41, 43, 40, 45],
    chords: [
      [60, 64, 65, 69], [62, 65, 67, 71], [59, 62, 64, 67], [60, 64, 67, 71],
      [60, 64, 65, 69], [62, 65, 67, 71], [59, 62, 64, 68], [60, 64, 69, 72],
    ],
    riffVoice: 'koto',
    leadVoice: 'eurobrass',
    drumStyle: 'citypop',
    riffA: [7, -1, 9, -1, 11, -1, 9, 7, 5, -1, 7, -1, 9, -1, 11, 12],
    riffB: [12, -1, 11, 9, 7, -1, 9, 11, 12, -1, 14, -1, 11, 9, 7, -1],
    leadA: [12, -1, -1, 12, -1, 11, 9, -1, 7, -1, 9, -1, 11, -1, -1, -1],
    leadB: [14, -1, -1, 12, -1, 11, 9, -1, 11, -1, 12, -1, 14, -1, 12, -1],
    bassDrive: BASS_FUNK,
    bassLounge: BASS_CHILL,
    swing: 0.08,
  },
  2: {
    orderId: 2,
    title: 'Akiba 8-Bit Arcade Pop',
    jpTitle: '秋葉原チップチューン',
    bpm: 144,
    rootMidi: 62, // D minor / F major hyper arcade
    scale: SCALE_MINOR_EURO,
    bassRoots: [38, 41, 43, 45, 38, 46, 43, 45],
    chords: [
      [62, 65, 69], [60, 65, 69], [62, 67, 70], [64, 69, 72],
      [62, 65, 69], [62, 65, 70], [62, 67, 70], [64, 69, 73],
    ],
    riffVoice: 'chip',
    leadVoice: 'chipLead',
    drumStyle: 'chip',
    riffA: [0, 4, 7, 9, 11, 9, 7, 4, 2, 4, 7, 11, 12, 11, 7, 4],
    riffB: [7, 9, 11, 14, 12, 11, 9, 7, 4, 7, 9, 11, 14, -1, 12, 9],
    leadA: [7, -1, 9, 11, -1, 9, 7, -1, 4, -1, 7, -1, 9, -1, -1, -1],
    leadB: [11, -1, 12, 14, -1, 12, 11, 9, 7, -1, 9, 11, -1, 14, -1, -1],
    bassDrive: BASS_PULSE,
    bassLounge: BASS_CHILL,
  },
  3: {
    orderId: 3,
    title: 'Odaiba Seaside Ryūkyū',
    jpTitle: 'お台場シーサイド',
    bpm: 132,
    rootMidi: 60, // Sunny C Ryūkyū Okinawa coastal scale!
    scale: SCALE_RYUKYU,
    bassRoots: [48, 41, 43, 48, 41, 43, 45, 43],
    chords: [
      [60, 64, 67, 71], [60, 65, 69, 72], [62, 67, 71, 74], [60, 64, 67, 71],
      [60, 65, 69, 72], [62, 67, 71, 74], [60, 64, 69, 72], [62, 65, 67, 71],
    ],
    riffVoice: 'marimba',
    leadVoice: 'shinobue',
    drumStyle: 'citypop',
    riffA: [5, -1, 6, 7, -1, 8, 7, -1, 5, 6, -1, 7, 9, -1, 8, 7],
    riffB: [10, -1, 9, 8, -1, 7, 6, 5, 6, -1, 7, 8, 9, -1, 10, -1],
    leadA: [5, -1, 7, -1, 8, 9, -1, 8, 7, -1, 6, 5, -1, 7, -1, -1],
    leadB: [10, -1, -1, 9, 8, -1, 7, 8, 9, -1, 8, 7, 6, -1, 5, -1],
    bassDrive: BASS_BOUNCE,
    bassLounge: BASS_CHILL,
    swing: 0.06,
  },
  4: {
    orderId: 4,
    title: 'Kyoto Bamboo Shamisen',
    jpTitle: '京都竹林三味線',
    bpm: 138,
    rootMidi: 62, // D Hirajōshi traditional shamisen scale!
    scale: SCALE_HIRAJOSHI,
    bassRoots: [38, 38, 45, 46, 38, 43, 45, 38],
    chords: [
      [62, 65, 69], [62, 64, 69], [64, 69, 70], [62, 65, 70],
      [62, 65, 69], [62, 67, 70], [64, 69, 70], [62, 69, 74],
    ],
    riffVoice: 'shamisen',
    leadVoice: 'shakuhachi',
    drumStyle: 'matsuri',
    riffA: [0, 3, 2, 0, 4, -1, 3, 2, 0, 2, 3, 5, -1, 4, 3, 2],
    riffB: [5, -1, 4, 3, 5, 7, -1, 5, 4, 3, 2, 0, 3, 4, 5, -1],
    leadA: [5, -1, -1, -1, 7, -1, 5, 4, 3, -1, -1, 2, 3, -1, -1, -1],
    leadB: [8, -1, -1, 7, 5, -1, 4, 3, 5, -1, 7, -1, 8, -1, 5, -1],
    bassDrive: BASS_PULSE,
    bassLounge: BASS_CHILL,
  },
  5: {
    orderId: 5,
    title: 'Shibuya Midnight Jazz',
    jpTitle: '渋谷ミッドナイトジャズ',
    bpm: 140,
    rootMidi: 59, // B Dorian Shibuya-kei Acid Jazz!
    scale: SCALE_JAZZ_MIN,
    bassRoots: [47, 40, 43, 42, 47, 40, 45, 42],
    chords: [
      [59, 62, 66, 69], [62, 64, 68, 71], [59, 62, 66, 67], [61, 64, 66, 70],
      [59, 62, 66, 69], [62, 64, 68, 71], [61, 64, 67, 69], [61, 65, 66, 70],
    ],
    riffVoice: 'epiano',
    leadVoice: 'synthLead',
    drumStyle: 'jazz',
    riffA: [7, -1, 9, -1, 10, 9, -1, 7, -1, 5, 7, -1, 9, -1, 11, -1],
    riffB: [12, -1, 11, 10, -1, 9, 7, -1, 9, 10, -1, 11, 12, -1, 14, -1],
    leadA: [10, -1, -1, 9, -1, 7, 5, -1, 7, 9, -1, 10, -1, -1, 12, -1],
    leadB: [14, -1, 12, -1, 11, 10, -1, 9, 7, -1, 9, 10, 12, -1, -1, -1],
    bassDrive: BASS_FUNK,
    bassLounge: BASS_CHILL,
    swing: 0.14,
  },
  6: {
    orderId: 6,
    title: 'Tokyo Matsuri Eurobeat',
    jpTitle: '東京祭りユーロビート',
    bpm: 148,
    rootMidi: 57, // A minor relentless festival Eurobeat!
    scale: SCALE_MINOR_EURO,
    bassRoots: [45, 41, 43, 40, 45, 41, 43, 40],
    chords: [
      [57, 60, 64, 67], [57, 60, 65, 69], [59, 62, 67, 71], [59, 64, 68, 71],
      [57, 60, 64, 69], [57, 60, 65, 69], [59, 62, 67, 71], [59, 64, 68, 74],
    ],
    riffVoice: 'koto',
    leadVoice: 'eurobrass',
    drumStyle: 'eurobeat',
    riffA: [7, -1, 9, 10, 11, -1, 10, 9, 7, -1, 4, 7, 9, -1, 11, 12],
    riffB: [14, -1, 12, 11, 10, -1, 9, 7, 9, 10, 11, -1, 14, -1, 12, 11],
    leadA: [11, -1, -1, 11, -1, 10, 9, -1, 7, -1, 9, -1, 11, -1, 14, -1],
    leadB: [14, -1, -1, 12, 11, -1, 10, 9, 11, -1, 12, 14, -1, -1, 11, -1],
    bassDrive: BASS_EURO,
    bassLounge: BASS_CHILL,
  },

  // === CUP 2 · JAPAN GP ===
  7: {
    orderId: 7,
    title: 'Harajuku Kawaii Pop',
    jpTitle: '原宿カワイイポップ',
    bpm: 136,
    rootMidi: 63, // Eb major bubbly Harajuku Future-Pop!
    scale: SCALE_YO,
    bassRoots: [39, 41, 43, 44, 39, 44, 46, 43],
    chords: [
      [63, 67, 70, 74], [65, 68, 72, 75], [62, 67, 70, 74], [63, 68, 72, 75],
      [63, 67, 70, 74], [63, 68, 72, 75], [65, 70, 74, 77], [62, 67, 70, 74],
    ],
    riffVoice: 'bell',
    leadVoice: 'kawaiiLead',
    drumStyle: 'citypop',
    riffA: [5, -1, 7, 8, -1, 7, 5, -1, 3, 5, -1, 7, 9, -1, 8, -1],
    riffB: [10, -1, 8, 7, 8, -1, 9, 10, -1, 8, 7, 5, 7, -1, 8, -1],
    leadA: [8, -1, 7, -1, 5, -1, 7, 8, -1, 10, -1, 8, 7, -1, -1, -1],
    leadB: [10, -1, -1, 9, 8, -1, 7, 5, 7, -1, 8, 9, 10, -1, -1, -1],
    bassDrive: BASS_BOUNCE,
    bassLounge: BASS_CHILL,
    swing: 0.06,
  },
  8: {
    orderId: 8,
    title: 'Yokohama Harbor Fusion',
    jpTitle: '横浜ハーバーフュージョン',
    bpm: 130,
    rootMidi: 67, // G major Casiopea-style 80s Japanese Jazz-Fusion!
    scale: SCALE_ODO,
    bassRoots: [43, 42, 40, 45, 48, 47, 45, 50],
    chords: [
      [62, 66, 67, 71], [61, 64, 66, 69], [59, 62, 64, 67], [61, 64, 67, 71],
      [60, 64, 67, 71], [59, 62, 66, 69], [60, 64, 67, 69], [62, 66, 69, 72],
    ],
    riffVoice: 'marimba',
    leadVoice: 'synthLead',
    drumStyle: 'jazz',
    riffA: [4, -1, 7, 9, -1, 7, 5, 4, 2, -1, 4, 7, -1, 9, 11, -1],
    riffB: [11, -1, 9, 7, 9, -1, 11, 12, -1, 9, 7, 4, 7, -1, 9, -1],
    leadA: [7, -1, 9, -1, 11, -1, 9, 7, 4, -1, 5, 7, -1, 9, -1, -1],
    leadB: [12, -1, 11, 9, -1, 7, 9, 11, -1, 14, -1, 11, 9, -1, 7, -1],
    bassDrive: BASS_FUNK,
    bassLounge: BASS_CHILL,
    swing: 0.11,
  },
  9: {
    orderId: 9,
    title: 'Hakone Touge Eurobeat',
    jpTitle: '箱根峠ナイトドリフト',
    bpm: 150,
    rootMidi: 60, // C minor classic Initial-D Touge Eurobeat!
    scale: SCALE_MINOR_EURO,
    bassRoots: [36, 44, 46, 43, 36, 41, 44, 43],
    chords: [
      [60, 63, 67, 70], [60, 63, 68, 72], [62, 65, 70, 74], [59, 62, 67, 71],
      [60, 63, 67, 70], [60, 65, 68, 72], [60, 63, 68, 72], [59, 62, 67, 74],
    ],
    riffVoice: 'shamisen',
    leadVoice: 'eurobrass',
    drumStyle: 'eurobeat',
    riffA: [7, 7, -1, 9, 10, -1, 9, 7, 5, -1, 7, 9, 10, -1, 11, 10],
    riffB: [12, -1, 11, 10, 9, 7, 9, 10, 12, -1, 14, -1, 11, 10, 9, 7],
    leadA: [11, -1, -1, 10, 9, -1, 7, -1, 9, -1, 10, -1, 11, -1, -1, -1],
    leadB: [14, -1, -1, 12, 11, -1, 10, 9, 11, -1, 14, -1, 12, -1, 11, -1],
    bassDrive: BASS_EURO,
    bassLounge: BASS_CHILL,
  },
  10: {
    orderId: 10,
    title: 'Ginza Wangan Synthwave',
    jpTitle: '銀座湾岸ミッドナイト',
    bpm: 134,
    rootMidi: 66, // F# minor sleek Tokyo highway synthwave!
    scale: SCALE_MINOR_EURO,
    bassRoots: [42, 38, 40, 37, 42, 38, 40, 44],
    chords: [
      [61, 66, 69, 73], [62, 66, 69, 73], [64, 68, 71, 74], [61, 65, 68, 71],
      [61, 66, 69, 73], [62, 66, 69, 73], [64, 68, 71, 76], [64, 68, 73, 76],
    ],
    riffVoice: 'bell',
    leadVoice: 'synthLead',
    drumStyle: 'synthwave',
    riffA: [0, 4, 7, 4, 2, 4, 7, 9, 0, 4, 7, 9, 11, 9, 7, 4],
    riffB: [7, 9, 11, 9, 7, 4, 7, 9, 11, 12, 11, 9, 7, 4, 2, 4],
    leadA: [7, -1, -1, -1, 9, -1, 7, 4, 2, -1, -1, 4, 7, -1, -1, -1],
    leadB: [11, -1, -1, 9, 7, -1, 9, 11, 12, -1, 11, 9, 7, -1, -1, -1],
    bassDrive: BASS_PULSE,
    bassLounge: BASS_CHILL,
  },
  11: {
    orderId: 11,
    title: 'Kamakura Golden Sunset',
    jpTitle: '鎌倉サンセット海道',
    bpm: 126,
    rootMidi: 67, // G Yo-scale warm golden coastal sunset groove!
    scale: SCALE_YO,
    bassRoots: [43, 40, 48, 50, 43, 40, 48, 50],
    chords: [
      [62, 67, 71, 74], [64, 67, 71, 74], [60, 64, 67, 72], [62, 66, 69, 72],
      [62, 67, 71, 74], [64, 67, 71, 76], [60, 64, 67, 74], [62, 66, 69, 74],
    ],
    riffVoice: 'koto',
    leadVoice: 'shakuhachi',
    drumStyle: 'citypop',
    riffA: [5, -1, 7, -1, 8, -1, 7, 5, 4, -1, 5, -1, 7, -1, 5, -1],
    riffB: [8, -1, 9, 8, 7, -1, 5, 7, 8, -1, 10, -1, 9, 8, 7, -1],
    leadA: [7, -1, -1, 8, 7, -1, 5, -1, 4, -1, 5, -1, 7, -1, -1, -1],
    leadB: [10, -1, -1, 9, 8, -1, 7, 5, 7, -1, 8, -1, 10, -1, -1, -1],
    bassDrive: BASS_BOUNCE,
    bassLounge: BASS_CHILL,
    swing: 0.07,
  },
  12: {
    orderId: 12,
    title: 'Mt. Fuji Samurai Finale',
    jpTitle: '富士山サムライ決勝',
    bpm: 154,
    rootMidi: 64, // E Insen/Samurai epic final boss Taiko × Shamisen × Eurobeat!
    scale: SCALE_INSEN,
    bassRoots: [40, 48, 50, 47, 40, 48, 45, 47],
    chords: [
      [64, 69, 71], [60, 64, 67, 71], [62, 67, 69, 74], [59, 63, 66, 71],
      [64, 67, 71, 76], [60, 64, 67, 72], [64, 69, 72], [59, 63, 66, 74],
    ],
    riffVoice: 'shamisen',
    leadVoice: 'eurobrass',
    drumStyle: 'matsuri',
    riffA: [0, 2, 3, 5, 3, 2, 0, 4, 5, -1, 3, 2, 3, 5, 7, 5],
    riffB: [7, 5, 3, 5, 7, 8, 7, 5, 3, 2, 3, 5, 8, 7, 5, 3],
    leadA: [5, -1, -1, 5, -1, 7, 8, -1, 7, -1, 5, 3, 5, -1, -1, -1],
    leadB: [10, -1, -1, 8, 7, -1, 5, 7, 8, -1, 10, -1, 8, 7, 5, -1],
    bassDrive: BASS_EURO,
    bassLounge: BASS_CHILL,
  },
};

function midiHz(midi: number, transpose = 0): number {
  return 440 * Math.pow(2, (midi + transpose - 69) / 12);
}

function scaleMidi(song: CircuitSongDef, degree: number): number {
  const len = song.scale.length;
  const idx = ((degree % len) + len) % len;
  const oct = Math.floor(degree / len) * 12;
  return song.rootMidi + song.scale[idx] + oct;
}

export interface CircuitMusicController {
  music: CustomMusic;
  setCircuit: (orderId: number) => CircuitSongMeta;
  getCurrentSong: () => CircuitSongMeta;
}

export function createCircuitMusicController(): CircuitMusicController {
  let activeSong: CircuitSongDef = CIRCUIT_SONGS[1];
  let noiseBuf: AudioBuffer | null = null;

  const getNoise = (ctx: AudioContext): AudioBuffer => {
    if (!noiseBuf) {
      const len = Math.floor(ctx.sampleRate * 0.4);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  };

  /** Warm DX7 / Rhodes Japanese City-Pop Electric Piano */
  const playEPiano = (ctx: AudioContext, out: AudioNode, freq: number, t: number, dur: number, vol: number) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    const bell = ctx.createOscillator();
    bell.type = 'triangle';
    bell.frequency.setValueAtTime(freq * 2, t);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.linearRampToValueAtTime(vol * 0.36, t + 0.006);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.14, dur * 0.45));

    osc.connect(g).connect(out);
    bell.connect(bg).connect(out);
    osc.start(t);
    bell.start(t);
    osc.stop(t + dur + 0.02);
    bell.stop(t + dur + 0.02);
  };

  /** Plucked Japanese Koto (warm silk bend) or Tsugaru Shamisen (snappy percussive bachi slap!) */
  const playPluck = (
    ctx: AudioContext,
    out: AudioNode,
    freq: number,
    t: number,
    dur: number,
    vol: number,
    isShamisen: boolean,
  ) => {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq * (isShamisen ? 1.038 : 1.022), t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + (isShamisen ? 0.022 : 0.036));

    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.Q.value = isShamisen ? 4.8 : 3.0;
    filt.frequency.setValueAtTime(Math.min(6200, freq * (isShamisen ? 7.5 : 5.5)), t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.25), t + dur * (isShamisen ? 0.65 : 0.85));

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(filt).connect(g).connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);

    // Subtle percussive bachi wood-skin tap on Shamisen
    if (isShamisen) {
      const click = ctx.createBufferSource();
      click.buffer = getNoise(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2400;
      bp.Q.value = 2.5;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(vol * 0.42, t);
      cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.016);
      click.connect(bp).connect(cg).connect(out);
      click.start(t);
      click.stop(t + 0.02);
    }
  };

  /** Sparkling Marimba / Bell / Kawaii Pluck / Famicom 8-bit Chip Riff */
  const playRiffVoice = (
    ctx: AudioContext,
    out: AudioNode,
    kind: VoiceKind,
    freq: number,
    t: number,
    dur: number,
    vol: number,
  ) => {
    if (kind === 'koto') {
      playPluck(ctx, out, freq, t, dur, vol, false);
    } else if (kind === 'shamisen') {
      playPluck(ctx, out, freq, t, dur * 0.85, vol * 1.05, true);
    } else if (kind === 'epiano') {
      playEPiano(ctx, out, freq, t, dur * 1.2, vol * 0.95);
    } else if (kind === 'chip') {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3400;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * 0.58, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.72);
      osc.connect(lp).connect(g).connect(out);
      osc.start(t);
      osc.stop(t + dur * 0.78);
    } else if (kind === 'marimba') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const over = ctx.createOscillator();
      over.type = 'sine';
      over.frequency.setValueAtTime(freq * 4, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * 1.15, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.9);
      const og = ctx.createGain();
      og.gain.setValueAtTime(vol * 0.28, t);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
      osc.connect(g).connect(out);
      over.connect(og).connect(out);
      osc.start(t);
      over.start(t);
      osc.stop(t + dur);
      over.stop(t + 0.045);
    } else {
      // Sparkling Harajuku / Wangan DX7 bell
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const hi = ctx.createOscillator();
      hi.type = 'sine';
      hi.frequency.setValueAtTime(freq * 3, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * 0.9, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.35);
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(vol * 0.22, t);
      hg.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.4);
      osc.connect(g).connect(out);
      hi.connect(hg).connect(out);
      osc.start(t);
      hi.start(t);
      osc.stop(t + dur * 1.4);
      hi.stop(t + dur * 0.45);
    }
  };

  /** Punchy Eurobeat / City-Pop / Funk Synth Bass */
  const playBass = (ctx: AudioContext, out: AudioNode, freq: number, t: number, dur: number, vol: number, bright: number) => {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(freq, t);

    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.Q.value = 2.0;
    filt.frequency.setValueAtTime(560 + bright * 1400, t);
    filt.frequency.exponentialRampToValueAtTime(210 + bright * 170, t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    const sg = ctx.createGain();
    sg.gain.setValueAtTime(vol * 0.72, t);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(filt).connect(g).connect(out);
    sub.connect(sg).connect(out);
    osc.start(t);
    sub.start(t);
    osc.stop(t + dur + 0.02);
    sub.stop(t + dur + 0.02);
  };

  /** Expressive Japanese Lead Voices (Eurobeat Brass, Breathy Shakuhachi/Shinobue Flute, 8-Bit Lead, Velvet Synth, Kawaii) */
  const playLead = (
    ctx: AudioContext,
    out: AudioNode,
    kind: LeadKind,
    freq: number,
    t: number,
    dur: number,
    vol: number,
  ) => {
    if (kind === 'shakuhachi' || kind === 'shinobue') {
      const isHigh = kind === 'shinobue';
      const f = isHigh ? freq * 2 : freq;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f * 0.96, t);
      osc.frequency.exponentialRampToValueAtTime(f, t + 0.045);

      // Gentle Japanese bamboo flute breath vibrato
      const vib = ctx.createOscillator();
      vib.frequency.value = 5.6;
      const vibG = ctx.createGain();
      vibG.gain.value = f * 0.012;
      vib.connect(vibG).connect(osc.frequency);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * 1.15, t + 0.032);
      g.gain.setValueAtTime(vol * 0.85, t + dur * 0.65);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      // Soft airy breath chiff
      const breath = ctx.createBufferSource();
      breath.buffer = getNoise(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = Math.min(4800, f * 2.2);
      bp.Q.value = 4.5;
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.linearRampToValueAtTime(vol * 0.24, t + 0.025);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.16, dur * 0.5));

      osc.connect(g).connect(out);
      breath.connect(bp).connect(bg).connect(out);
      osc.start(t);
      vib.start(t);
      breath.start(t);
      osc.stop(t + dur + 0.02);
      vib.stop(t + dur + 0.02);
      breath.stop(t + Math.min(0.18, dur * 0.55));
      return;
    }

    if (kind === 'chipLead') {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, t);
      const vib = ctx.createOscillator();
      vib.frequency.value = 7.2;
      const vg = ctx.createGain();
      vg.gain.value = freq * 0.008;
      vib.connect(vg).connect(osc.frequency);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * 0.68, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      osc.connect(lp).connect(g).connect(out);
      osc.start(t);
      vib.start(t);
      osc.stop(t + dur + 0.02);
      vib.stop(t + dur + 0.02);
      return;
    }

    if (kind === 'kawaiiLead') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.94, t);
      osc.frequency.exponentialRampToValueAtTime(freq, t + 0.03);
      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * 1.1, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(vol * 0.3, t);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.6);
      osc.connect(g).connect(out);
      osc2.connect(g2).connect(out);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + dur + 0.02);
      osc2.stop(t + dur * 0.65);
      return;
    }

    // Eurobeat Synth-Brass & Velvet Fusion Lead (dual detuned saws!)
    const isVelvet = kind === 'synthLead';
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.Q.value = isVelvet ? 2.4 : 1.8;
    filt.frequency.setValueAtTime(isVelvet ? 2900 : 4400, t);
    filt.frequency.exponentialRampToValueAtTime(isVelvet ? 1100 : 1650, t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + (isVelvet ? 0.02 : 0.011));
    g.gain.setValueAtTime(vol * 0.78, t + dur * 0.65);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    filt.connect(g).connect(out);

    for (const detune of isVelvet ? [-5, 5] : [-8, 8]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.detune.setValueAtTime(detune, t);
      osc.connect(filt);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
  };

  /** Punchy Kick / Resonant Odaiko & Shime-daiko Taiko Drum */
  const playKickOrTaiko = (ctx: AudioContext, out: AudioNode, t: number, vol: number, startHz: number, endHz: number, len = 0.16) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, t);
    osc.frequency.exponentialRampToValueAtTime(endHz, t + len * 0.65);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + len + 0.02);
  };

  /** Crisp Kabuki Wooden Hyōshigi Clack! */
  const playHyoshigi = (ctx: AudioContext, out: AudioNode, t: number, vol: number) => {
    for (const hz of [2150, 2980]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.036);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.042);
    }
  };

  /** Crisp Snare / Hi-Hat Noise Percussion */
  const playNoiseDrum = (ctx: AudioContext, out: AudioNode, t: number, vol: number, hpHz: number, len: number) => {
    const src = ctx.createBufferSource();
    src.buffer = getNoise(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = hpHz;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(hp).connect(g).connect(out);
    src.start(t);
    src.stop(t + len + 0.01);
  };

  const music: CustomMusic = {
    bpm: activeSong.bpm,
    steps: 256, // Full 16-bar Verse A (bars 0..7) + Chorus B (bars 8..15) so every circuit song evolves!
    step(index, rawTime, dur, intensity, transpose) {
      const graph = audioJuice.getGraph();
      if (!graph) return;
      const { ctx, music: out } = graph;
      const song = activeSong;

      const bar16 = Math.floor(index / 16) % 16;
      const bar = bar16 % 8;
      const isSectionB = bar16 >= 8;
      const sub = index % 16;

      // Subtle authentic swing for City-Pop / Shibuya Jazz / Yokohama Fusion
      const time = song.swing && sub % 2 === 1 ? rawTime + dur * song.swing : rawTime;

      const isDriving = intensity >= 0.28;
      const isFever = intensity >= 0.60;

      // 1. Chords: Lush Japanese Rhodes / Synth Pads (syncopated rhythm varies between Section A & B!)
      const chord = song.chords[bar];
      const isChordHit = isSectionB
        ? (sub === 0 || sub === 4 || sub === 10 || (sub === 14 && bar % 2 === 1))
        : (sub === 0 || sub === 6 || sub === 10 || (sub === 14 && bar % 2 === 1));
      if (isChordHit) {
        const cLen = sub === 0 ? dur * 4.4 : dur * 2.1;
        const cVol = isDriving ? 0.048 : 0.068;
        for (const n of chord) {
          playEPiano(ctx, out, midiHz(n, transpose), time, cLen, cVol);
        }
      }

      // 2. Bassline (Chill lounge pocket in Menu/Garage -> Driving bassline on road!)
      const bPattern = isDriving ? song.bassDrive : song.bassLounge;
      const bOff = bPattern[sub];
      if (bOff >= 0) {
        const bFreq = midiHz(song.bassRoots[bar] + bOff, transpose);
        playBass(ctx, out, bFreq, time, dur * (isDriving ? 0.92 : 1.5), isDriving ? 0.2 : 0.16, intensity);
      }

      // 3. Signature Japanese Melodic Riff (Koto / Shamisen / Marimba / 8-bit Chip / Bell!)
      const riffPat = isSectionB ? song.riffB : song.riffA;
      const deg = riffPat[sub];
      if (deg >= 0) {
        if (isDriving || sub % 4 === 0 || sub === 14) {
          const barShift = bar % 2 === 1 ? 1 : 0;
          const noteMidi = scaleMidi(song, deg + barShift);
          const rVol = isDriving ? 0.088 : 0.068;
          playRiffVoice(ctx, out, song.riffVoice, midiHz(noteMidi, transpose), time, dur * 1.8, rVol);
        }
      }

      // 4. Genre-Specific Drums + Traditional Taiko & Hyōshigi Fills!
      if (!isDriving) {
        if (sub === 0 || sub === 8) playKickOrTaiko(ctx, out, time, 0.14, 110, 46, 0.15);
        if (sub % 4 === 2) playNoiseDrum(ctx, out, time, 0.03, 7800, 0.028);
      } else {
        const drumDrive = Math.min(1, 0.65 + intensity * 0.4);
        const ds = song.drumStyle;

        if (ds === 'matsuri') {
          // Booming Japanese Festival Odaiko + Shime-daiko + Hyōshigi clacks!
          if (sub === 0 || sub === 6 || sub === 8 || sub === 12) {
            playKickOrTaiko(ctx, out, time, (sub === 0 || sub === 8 ? 0.34 : 0.24) * drumDrive, 132, 42, 0.22);
          }
          if (sub === 4 || sub === 12) {
            playNoiseDrum(ctx, out, time, 0.14 * drumDrive, 1800, 0.09);
            playKickOrTaiko(ctx, out, time, 0.18 * drumDrive, 260, 150, 0.08);
          }
          if (sub === 2 || sub === 10 || (isSectionB && sub === 14)) {
            playHyoshigi(ctx, out, time, 0.055 * drumDrive);
          }
        } else if (ds === 'jazz') {
          // Shibuya-kei / Casiopea snappy syncopated funk-jazz pocket
          if (sub === 0 || sub === 7 || sub === 10) playKickOrTaiko(ctx, out, time, 0.28 * drumDrive, 138, 46, 0.14);
          if (sub === 4 || sub === 12) {
            playNoiseDrum(ctx, out, time, 0.14 * drumDrive, 2100, 0.09);
            playKickOrTaiko(ctx, out, time, 0.09 * drumDrive, 250, 145, 0.06);
          }
          if (sub % 2 === 0) playNoiseDrum(ctx, out, time, (sub % 4 === 2 ? 0.075 : 0.035) * drumDrive, 7600, 0.04);
        } else if (ds === 'synthwave') {
          // Wangan Midnight gated 80s snare + pulsing kick
          if (sub === 0 || sub === 4 || sub === 8 || sub === 12) playKickOrTaiko(ctx, out, time, 0.3 * drumDrive, 140, 40, 0.16);
          if (sub === 4 || sub === 12) {
            playNoiseDrum(ctx, out, time, 0.18 * drumDrive, 1400, 0.16);
          }
          if (sub % 2 === 1) playNoiseDrum(ctx, out, time, 0.045 * drumDrive, 8200, 0.03);
        } else {
          // Eurobeat / City-Pop / Chiptune punchy arcade four-on-the-floor
          if (sub % 4 === 0) playKickOrTaiko(ctx, out, time, 0.3 * drumDrive, ds === 'chip' ? 175 : 148, 44, 0.14);
          if (sub === 4 || sub === 12) {
            playNoiseDrum(ctx, out, time, 0.15 * drumDrive, ds === 'chip' ? 2400 : 1750, 0.1);
            playKickOrTaiko(ctx, out, time, 0.1 * drumDrive, 240, 140, 0.07);
          }
          if (sub % 4 === 2) {
            playNoiseDrum(ctx, out, time, (isFever ? 0.09 : 0.058) * drumDrive, 6800, isFever ? 0.085 : 0.045);
          } else if (sub % 2 === 1 && intensity >= 0.45) {
            playNoiseDrum(ctx, out, time, 0.03 * drumDrive, 8600, 0.025);
          }
        }

        // Dramatic Taiko roll fill every 4th bar (bars 3, 7, 11, 15)!
        if ((bar === 3 || bar === 7) && (sub === 11 || sub === 13 || sub === 14 || sub === 15)) {
          const taikoHz = sub === 11 ? 162 : sub === 13 ? 136 : sub === 14 ? 116 : 96;
          playKickOrTaiko(ctx, out, time, 0.24 * drumDrive, taikoHz * 1.45, taikoHz * 0.66, 0.19);
        }
      }

      // 5. Soaring Heroic Lead Melody (plays in Section B while driving, and ALL bars during Drift/Nitro Fever!)
      if (isFever || (isDriving && isSectionB)) {
        const leadMix = isFever ? Math.min(1, 0.55 + (intensity - 0.55) * 1.1) : 0.52;
        const leadPat = bar < 4 ? song.leadA : song.leadB;
        const lDeg = leadPat[sub];
        if (lDeg >= 0) {
          const lift = isSectionB ? 2 : 0;
          const lMidi = scaleMidi(song, lDeg + lift);
          playLead(ctx, out, song.leadVoice, midiHz(lMidi, transpose), time, dur * 2.2, 0.068 * leadMix);
        }
      }
    },
  };

  return {
    music,
    setCircuit(orderId: number): CircuitSongMeta {
      const normalized = orderId === 99 ? 6 : orderId;
      activeSong = CIRCUIT_SONGS[normalized] ?? CIRCUIT_SONGS[1];
      music.bpm = activeSong.bpm;
      return activeSong;
    },
    getCurrentSong(): CircuitSongMeta {
      return activeSong;
    },
  };
}
