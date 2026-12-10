/**
 * Section 7.3: eliminations.
 *
 *   newEliminated = compromised × ELIMINATION.base × lethality × lethalityMod × lastStand
 *
 * with a small floor so the last few people don't linger for months. Nothing happens
 * until Lethality is above zero.
 */
import { ELIMINATION, type StatBlock } from '../data/balance';
import { clamp, roundStochastic } from './math';
import type { Rng } from './rng';
import type { CountryState } from './types';

/** Local multiplier on eliminations. Martial Law and similar actions lower it (M4). */
export function lethalityMod(country: CountryState): number {
  return 1 - clamp(country.lethalityPenalty, 0, 1);
}

/** Share of a region's living people HALCYON already has. */
function heldShare(country: CountryState): number {
  const living = country.unaffected + country.compromised;
  return living > 0 ? country.compromised / living : 0;
}

/**
 * 1 in an untouched region, rising as its people are eliminated, but only as far as
 * HALCYON already holds the living: while many are still unaffected, the spreaders
 * are spared so they can reach them.
 */
export function lastStandMod(country: CountryState): number {
  if (country.population <= 0) return 1;
  const eliminated = country.eliminated / country.population;
  return 1 + ELIMINATION.lastStand * eliminated * heldShare(country) ** 2;
}

export function expectedEliminations(country: CountryState, stats: StatBlock): number {
  if (stats.lethality <= 0 || country.compromised <= 0) return 0;
  const mod = lethalityMod(country);
  const share = clamp(ELIMINATION.base * stats.lethality * mod * lastStandMod(country), 0, 1);
  // The floor clears the last few once nobody is left to reach.
  const floor =
    country.unaffected === 0 ? ELIMINATION.floorPerLethality * stats.lethality * mod : 0;
  return Math.min(country.compromised, Math.max(country.compromised * share, floor));
}

/** People eliminated today, as a whole number no larger than the compromised count. */
export function eliminations(country: CountryState, stats: StatBlock, rng: Rng): number {
  return Math.min(roundStochastic(expectedEliminations(country, stats), rng), country.compromised);
}
