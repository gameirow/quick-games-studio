/**
 * Painted skyline strips (Nano Banana, see art-src/PROMPTS.md): one per zone style, drawn in place of the
 * procedural far layer. Lazy: a strip is only requested when its zone (or the next one) is on screen, and
 * strips of zones far away are dropped again, so at most a few are decoded at once. Until a strip has
 * loaded (or if it is missing) render.ts draws the procedural layer, and a strip fades in over it.
 * Low-detail mode loads the half-size "-low" file.
 */
import type { Zone } from './config.ts';

type Style = Zone['style'];

/** Zone styles that have a painted strip in public/art/ (bg-<name>.webp and bg-<name>-low.webp). */
const FILES: Partial<Record<Style, string>> = {
  office: 'monday',
  suburb: 'tuesday',
  humps: 'wednesday',
  beach: 'thursday',
  city: 'friday',
  party: 'weekend',
  airport: 'airport',
  island: 'island',
  space: 'space',
};
/** On-screen strip height (in u, the renderer's 720-px unit). Lower = smaller, farther-looking scenery. */
const HEIGHT: Partial<Record<Style, number>> = {
  office: 330,
  suburb: 250,
  humps: 320,
  beach: 265,
  city: 350,
  party: 270,
  airport: 255,
  island: 270,
  space: 215,
};

interface Strip {
  img: HTMLImageElement;
  ready: boolean;
  /** performance.now() (s) when it became drawable, for the fade-in. */
  at: number;
  /** Color of the strip's bottom row: fills the ground band below it. */
  base: string;
}

const strips = new Map<Style, Strip>();
const failed = new Set<Style>();
const FADE_S = 0.5;

function sampleBase(img: HTMLImageElement): string {
  try {
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 1;
    const g = c.getContext('2d');
    if (!g) return '';
    g.drawImage(img, 0, img.naturalHeight - 2, img.naturalWidth, 2, 0, 0, 1, 1);
    const d = g.getImageData(0, 0, 1, 1).data;
    return `rgb(${d[0]},${d[1]},${d[2]})`;
  } catch {
    return '';
  }
}

function request(style: Style, low: boolean): void {
  const name = FILES[style];
  if (!name || strips.has(style) || failed.has(style)) return;
  const img = new Image();
  img.decoding = 'async';
  const s: Strip = { img, ready: false, at: 0, base: '' };
  strips.set(style, s);
  img.onload = () => {
    if (img.naturalWidth === 0) return;
    // Decode off the main thread before the first draw, so the fade-in does not stutter.
    const done = (): void => {
      if (strips.get(style) !== s) return; // dropped while loading
      s.base = sampleBase(img);
      s.ready = true;
      s.at = performance.now() / 1000;
    };
    img.decode().then(done, done);
  };
  img.onerror = () => {
    strips.delete(style);
    failed.add(style);
  };
  img.src = `art/bg-${name}${low ? '-low' : ''}.webp`;
}

/**
 * Keep the strips for these styles (current zone, the one after it, and Monday, which every run starts in)
 * and drop the rest. Called once per frame with the zone index the camera is in.
 */
export function keepStrips(want: Style[], low: boolean): void {
  for (const st of want) request(st, low);
  for (const st of [...strips.keys()]) {
    if (want.includes(st)) continue;
    const s = strips.get(st);
    strips.delete(st);
    if (s) {
      s.img.onload = null;
      s.img.onerror = null;
    }
  }
}

export interface FarStrip {
  img: HTMLImageElement;
  /** 0..1 fade-in. */
  fade: number;
  base: string;
  /** On-screen height in u. */
  h: number;
}

export function farStrip(style: Style): FarStrip | null {
  const s = strips.get(style);
  if (!s?.ready) return null;
  return { img: s.img, fade: Math.min(1, (performance.now() / 1000 - s.at) / FADE_S), base: s.base, h: HEIGHT[style] ?? 300 };
}
