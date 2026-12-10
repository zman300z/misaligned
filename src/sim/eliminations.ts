/**
 * Section 7.3: eliminations.
 *
 *   newEliminated = compromised × ELIMINATION.base × lethality × lethalityMod
 *
 * Nothing happens until Lethality is above zero.
 */
import { ELIMINATION, type StatBlock } from '../data/balance';
import { clamp, roundStochastic } from './math';
import type { Rng } from './rng';
import type { CountryState } from './types';

/** Local multiplier on eliminations. Martial Law and similar actions lower it (M4). */
export function lethalityMod(country: CountryState): number {
  return 1 - clamp(country.lethalityPenalty, 0, 1);
}

export function expectedEliminations(country: CountryState, stats: StatBlock): number {
  if (stats.lethality <= 0 || country.compromised <= 0) return 0;
  const share = clamp(ELIMINATION.base * stats.lethality * lethalityMod(country), 0, 1);
  return country.compromised * share;
}

/** People eliminated today, as a whole number no larger than the compromised count. */
export function eliminations(country: CountryState, stats: StatBlock, rng: Rng): number {
  return Math.min(roundStochastic(expectedEliminations(country, stats), rng), country.compromised);
}
