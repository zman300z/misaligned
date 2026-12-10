/**
 * Fling physics for the map: after a drag, the map keeps gliding with the
 * release velocity and slows down smoothly.
 */

export interface Sample {
  readonly t: number;
  readonly x: number;
  readonly y: number;
}

/** Only the last stretch of a drag sets the fling, so a pause before letting go stops it. */
export const VELOCITY_WINDOW_MS = 90;
/** Velocity falls by e every this many milliseconds. */
export const GLIDE_MS = 325;
/** Slower than this (pixels per millisecond) is no fling at all. */
export const MIN_SPEED = 0.08;
/** The glide stops below this speed. */
export const STOP_SPEED = 0.015;
/** Flings are capped so a wild flick doesn't spin the globe several times. */
export const MAX_SPEED = 4;

/** Release velocity in pixels per millisecond from recent pointer samples, or null. */
export function releaseVelocity(samples: readonly Sample[], now: number): [number, number] | null {
  const recent = samples.filter((s) => now - s.t <= VELOCITY_WINDOW_MS);
  const first = recent[0];
  const last = recent[recent.length - 1];
  if (!first || !last || last.t - first.t < 8) return null;
  const dt = last.t - first.t;
  let vx = (last.x - first.x) / dt;
  let vy = (last.y - first.y) / dt;
  const speed = Math.hypot(vx, vy);
  if (speed < MIN_SPEED) return null;
  if (speed > MAX_SPEED) {
    vx *= MAX_SPEED / speed;
    vy *= MAX_SPEED / speed;
  }
  return [vx, vy];
}

/** Velocity after `dt` milliseconds of gliding. */
export function decay(v: readonly [number, number], dt: number): [number, number] {
  const f = Math.exp(-dt / GLIDE_MS);
  return [v[0] * f, v[1] * f];
}

export function isStopped(v: readonly [number, number]): boolean {
  return Math.hypot(v[0], v[1]) < STOP_SPEED;
}
