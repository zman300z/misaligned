import type { Rng } from './rng';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Rounds to a whole number at random, up with probability equal to the fraction,
 * so the expected value is kept. 0.3 becomes 1 thirty percent of the time.
 * This lets a handful of users grow realistically instead of rounding to zero forever.
 */
export function roundStochastic(value: number, rng: Rng): number {
  if (!(value > 0)) return 0;
  const whole = Math.floor(value);
  return whole + (rng.next() < value - whole ? 1 : 0);
}
