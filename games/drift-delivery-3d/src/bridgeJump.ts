// Mesh, vehicle and coins all use distances along the same road, even under boost.
export const RAMP_LENGTH = 9;
export const RAMP_HEIGHT = 1.85;
export const FLIGHT_LENGTH = 32;

export function makeBridgeJump(fraction: number | undefined, length: number, steps: number) {
  if (fraction === undefined) return null;
  // Bridge deck slabs span two road samples. Cut three whole slabs (~15.6 m).
  const start = 2 * Math.round(fraction * steps / 2);
  const end = start + 6;
  const lip = start * length / steps;
  return { start, end, lip, gapEnd: end * length / steps, landing: lip + FLIGHT_LENGTH };
}

// Shared by the player, both directions of traffic and the airborne coin trail.
export function jumpHeight(metresPastLip: number): number {
  if (metresPastLip < 0) return RAMP_HEIGHT * Math.max(0, 1 + metresPastLip / RAMP_LENGTH);
  const u = Math.min(1, Math.max(0, metresPastLip / FLIGHT_LENGTH));
  return (1 - u) * (RAMP_HEIGHT + 14 * u);
}
