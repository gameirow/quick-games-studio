import type { PlaceId } from './rules/places.ts';

type RGB = [number, number, number];
/** Everything that differs between places that share the farm's field. Colours as hex, or linear RGB for the sky. */
export interface Look {
  backdrop: string; /** Painting multiplier. */ tint: RGB;
  sky: { low: RGB; high: RGB; night: boolean }; fog: { color: number; near: number; far: number };
  hemi: { sky: number; ground: number; power: number }; sun: { color: number; power: number };
  /** Multipliers on the ground and the grass, so the field meets the painting's own greens. */ ground: RGB; grass: RGB; /** Barn, trees, fences, hay and lookout. Animals are never tinted, so they stand out. */ props: RGB;
  clouds: boolean; fireflies: boolean;
  /** Warm lit barn windows at night. */ barnLights?: boolean;
  /** The moon: no grass, plain grey ground, Earth in the sky instead of the moon, glass domes over the barn and trees, no far trees. */ moon?: boolean;
  /** Frozen Bay: no grass, glacier blue-teal ice ground (never white so white animals pop), glossy ice-floe patches and drifting snow. */ ice?: boolean;
  /** Dino Valley: rising orange volcanic embers. */ embers?: boolean;
  /** Runaway City: a city park (plaza with a fountain, paths, benches, lamps, flower beds; no barn, hay or far trees). */ city?: boolean;
  /** Haunted Swamp: murky puddles & rolling mist. */ swamp?: boolean;
  /** Savanna: flat-topped acacias instead of the farm's trees, no barn, hay or flowers. */ savanna?: boolean;
}
export const LOOK: Partial<Record<PlaceId, Look>> = {
  farm: {
    backdrop: 'bg-farm', tint: [1.02, 1.05, 1], sky: { low: [0.82, 0.93, 0.97], high: [0.24, 0.56, 0.9], night: false }, fog: { color: 0xd6e8dc, near: 95, far: 330 },
    hemi: { sky: 0xe6f3ff, ground: 0x8fa650, power: 1.7 }, sun: { color: 0xffe2ac, power: 3.1 }, ground: [1.38, 1.38, 1.38], grass: [1, 1, 1], props: [1, 1, 1], clouds: true, fireflies: false,
  },
  night: {
    backdrop: 'bg-night', tint: [0.8, 0.86, 1.04], sky: { low: [0.11, 0.17, 0.36], high: [0.015, 0.03, 0.1], night: true }, fog: { color: 0x162444, near: 85, far: 300 },
    hemi: { sky: 0x4c68a8, ground: 0x1a302c, power: 0.52 }, sun: { color: 0x82a6e6, power: 0.46 }, ground: [0.16, 0.24, 0.34], grass: [0.18, 0.26, 0.34], props: [0.58, 0.68, 0.9], clouds: false, fireflies: true, barnLights: true,
  },
  bay: {
    backdrop: 'bg-ice', tint: [0.98, 1.02, 1.06], sky: { low: [0.7, 0.87, 0.96], high: [0.22, 0.48, 0.82], night: false }, fog: { color: 0xc3dce9, near: 105, far: 178 },
    hemi: { sky: 0xdff2ff, ground: 0x467690, power: 1.65 }, sun: { color: 0xf4f9ff, power: 2.95 }, ground: [0.96, 0.92, 0.88], grass: [1, 1, 1], props: [0.82, 0.93, 1.04], clouds: true, fireflies: false, ice: true,
  },
  moon: {
    backdrop: 'bg-moon', tint: [1, 1, 1.03], sky: { low: [0.035, 0.04, 0.08], high: [0, 0, 0.012], night: true }, fog: { color: 0xb4bccb, near: 105, far: 340 },
    hemi: { sky: 0xe4eaff, ground: 0x9095a0, power: 1.55 }, sun: { color: 0xfff6ea, power: 3.3 }, ground: [0.54, 0.55, 0.6], grass: [1, 1, 1], props: [0.96, 0.98, 1.04], clouds: false, fireflies: false, moon: true,
  },
  savanna: {
    backdrop: 'bg-savanna', tint: [1.04, 1.0, 0.94], sky: { low: [0.98, 0.79, 0.5], high: [0.3, 0.5, 0.8], night: false }, fog: { color: 0xe8cfa0, near: 95, far: 330 },
    hemi: { sky: 0xffebd0, ground: 0xb8863c, power: 1.75 }, sun: { color: 0xffcb82, power: 3.25 }, ground: [2.55, 0.95, 3.4], grass: [2.2, 0.82, 2.6], props: [1.08, 0.95, 0.78], clouds: true, fireflies: false, savanna: true,
  },
  dino: {
    backdrop: 'bg-dino', tint: [1.0, 1.02, 0.96], sky: { low: [0.88, 0.78, 0.6], high: [0.22, 0.48, 0.58], night: false }, fog: { color: 0xbfc9a8, near: 88, far: 310 },
    hemi: { sky: 0xdff5e2, ground: 0x567836, power: 1.65 }, sun: { color: 0xffd896, power: 3.0 }, ground: [0.88, 1.08, 0.74], grass: [0.7, 1.02, 0.6], props: [0.88, 0.98, 0.82], clouds: true, fireflies: false, embers: true,
  },
  city: {
    backdrop: 'bg-city', tint: [1.02, 1.02, 1.02], sky: { low: [0.82, 0.93, 0.99], high: [0.22, 0.54, 0.94], night: false }, fog: { color: 0xd4e6f4, near: 105, far: 350 },
    hemi: { sky: 0xedf6ff, ground: 0x8fa650, power: 1.75 }, sun: { color: 0xfff0d4, power: 3.15 }, ground: [1.3, 1.38, 1.3], grass: [1, 1.02, 1], props: [1.02, 0.98, 0.94], clouds: true, fireflies: false, city: true,
  },
  swamp: {
    backdrop: 'bg-swamp', tint: [0.92, 0.9, 1.06], sky: { low: [0.34, 0.25, 0.48], high: [0.07, 0.05, 0.16], night: true }, fog: { color: 0x44385c, near: 74, far: 225 },
    hemi: { sky: 0x8e7cc0, ground: 0x2c2440, power: 1.15 }, sun: { color: 0xc2b2e8, power: 1.4 }, ground: [0.36, 0.31, 0.44], grass: [0.32, 0.26, 0.42], props: [0.54, 0.5, 0.68], clouds: false, fireflies: true, swamp: true,
  },
};
export const lookOf = (id: string): Look => LOOK[id as PlaceId] ?? LOOK.farm!;
