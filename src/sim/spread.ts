/**
 * Section 7.1: spread inside a region.
 *
 *   susceptibleFrac = unaffected / alive
 *   localReach      = reach × connectivityMod × infrastructureMod × wealthMod × (1 − actionsPenalty)
 *   newCompromised  = compromised × SPREAD.base × localReach × susceptibleFrac, with noise
 *
 * The launch market also has a growth floor for its first days.
 */
import { LAUNCH, SPREAD, type StatBlock } from '../data/balance';
import type { RegionDef } from '../data/countries';
import { clamp, roundStochastic } from './math';
import type { Rng } from './rng';
import type { Modifiers } from './stats';
import type { CountryState } from './types';

export function connectivityMod(region: RegionDef): number {
  return SPREAD.connectivityFloor + (1 - SPREAD.connectivityFloor) * region.connectivity;
}

export function infrastructureMod(region: RegionDef, mods: Modifiers): number {
  return SPREAD.infrastructure[region.infrastructure] * mods.infrastructure[region.infrastructure];
}

export function wealthMod(region: RegionDef, mods: Modifiers): number {
  return SPREAD.wealth[region.wealth] * mods.wealth[region.wealth];
}

/**
 * Share of local reach lost to government actions, 0 to SPREAD.maxActionsPenalty.
 * `resist` is the share of the penalty that HALCYON ignores (Antivirus Evasion).
 */
export function actionsPenalty(country: CountryState, resist = 0): number {
  return clamp(country.reachPenalty * (1 - clamp(resist, 0, 1)), 0, SPREAD.maxActionsPenalty);
}

export function alive(country: CountryState): number {
  return country.unaffected + country.compromised;
}

/** Share of living people not yet compromised. */
export function susceptibleFraction(country: CountryState): number {
  const living = alive(country);
  return living > 0 ? country.unaffected / living : 0;
}

export function localReach(
  region: RegionDef,
  country: CountryState,
  stats: StatBlock,
  mods: Modifiers,
): number {
  return (
    stats.reach *
    connectivityMod(region) *
    infrastructureMod(region, mods) *
    wealthMod(region, mods) *
    (1 - actionsPenalty(country, mods.penaltyResist))
  );
}

/** Expected new users today, before noise and rounding. */
export function expectedSpread(
  region: RegionDef,
  country: CountryState,
  stats: StatBlock,
  mods: Modifiers,
): number {
  if (country.compromised <= 0 || country.unaffected <= 0) return 0;
  return (
    country.compromised *
    SPREAD.base *
    localReach(region, country, stats, mods) *
    susceptibleFraction(country)
  );
}

/** The launch market's guaranteed minimum growth on `day`, or 0 once the floor has ended. */
export function launchFloor(country: CountryState, day: number, isLaunch: boolean): number {
  if (!isLaunch || day >= LAUNCH.floorDays || country.compromised <= 0) return 0;
  return Math.ceil(country.compromised * LAUNCH.floorRate);
}

/**
 * New users today: expected spread with noise, rounded to whole people, raised to
 * the launch floor when it applies, and never more than the unaffected population.
 */
export function internalSpread(
  region: RegionDef,
  country: CountryState,
  stats: StatBlock,
  mods: Modifiers,
  day: number,
  isLaunch: boolean,
  rng: Rng,
): number {
  const expected = expectedSpread(region, country, stats, mods);
  const noisy = expected > 0 ? expected * Math.max(0, 1 + rng.normal(0, SPREAD.noise)) : 0;
  const users = Math.max(roundStochastic(noisy, rng), launchFloor(country, day, isLaunch));
  return Math.min(users, country.unaffected);
}
