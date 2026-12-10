/**
 * Section 7.2: spread between regions. Every day, each compromised region rolls to
 * plant users in regions where HALCYON has no users (never reached, or died out):
 *
 * - land and regional networks: one roll per land neighbor, unless either side is air-gapped
 *   (Ubiquitous Assistant gets a share through);
 * - undersea cables: one roll from a cable hub to another cable hub, unless either has cut cables;
 * - satellite uplinks: one roll from a ground station to another, unless either is blocked.
 *
 * The chance scales with the source's pressure (the square root of its compromised
 * share) and with route multipliers from traits.
 */
import { CROSSING, type Route } from '../data/balance';
import type { RegionDef } from '../data/countries';
import { clamp } from './math';
import type { Rng } from './rng';
import { alive } from './spread';
import type { Modifiers } from './stats';
import type { CountryState } from './types';

export interface Crossing {
  readonly route: Route;
  readonly fromId: string;
  readonly toId: string;
  readonly users: number;
}

/** How hard a region pushes users outward: the square root of its compromised share. */
export function pressure(country: CountryState): number {
  const living = alive(country);
  return living > 0 ? Math.sqrt(country.compromised / living) : 0;
}

/** True if a region has the infrastructure for a route at all. */
export function hasRoute(route: Route, region: RegionDef): boolean {
  if (route === 'land') return region.landNeighbors.length > 0;
  if (route === 'cable') return region.hasCableHub;
  return region.hasSatelliteGround;
}

/** True unless humanity has closed this route in the region. */
export function routeOpen(route: Route, country: CountryState): boolean {
  if (route === 'land') return !country.blocks.airGapped;
  if (route === 'cable') return !country.blocks.cablesCut;
  return !country.blocks.satelliteBlocked;
}

/** A region can be seeded if HALCYON has no users there and someone is left to reach. */
export function canReceive(country: CountryState): boolean {
  return country.compromised === 0 && country.unaffected > 0;
}

/** Daily chance that one roll on `route` from `source` succeeds. */
export function crossingChance(route: Route, source: CountryState, mods: Modifiers): number {
  const event = mods.events.crossing.get(source.id) ?? 1;
  return clamp(CROSSING.chance[route] * pressure(source) * mods.routes[route] * event, 0, 1);
}

/** Bigger, better-connected regions are likelier cable and satellite destinations. */
export function targetWeight(region: RegionDef): number {
  return (
    (CROSSING.targetWeightFloor + region.connectivity) *
    Math.sqrt(region.population / CROSSING.targetPopulationUnit)
  );
}

/**
 * Rolls one day of crossings. `countries` must be in the same order as `regions`.
 * Reads the start-of-day state only, and seeds each target at most once per day.
 */
export function rollCrossings(
  regions: readonly RegionDef[],
  countries: readonly CountryState[],
  mods: Modifiers,
  rng: Rng,
): Crossing[] {
  const indexById = new Map(countries.map((c, i) => [c.id, i]));
  const claimed = new Set<string>();
  const crossings: Crossing[] = [];

  const seed = (route: Route, from: CountryState, to: CountryState) => {
    claimed.add(to.id);
    const users = Math.min(rng.int(CROSSING.seedUsers.min, CROSSING.seedUsers.max), to.unaffected);
    crossings.push({ route, fromId: from.id, toId: to.id, users });
  };

  countries.forEach((source, i) => {
    const region = regions[i];
    if (!region || source.compromised <= 0) return;

    if (hasRoute('land', region)) {
      const open = crossingChance('land', source, mods);
      for (const neighborId of region.landNeighbors) {
        const target = countries[indexById.get(neighborId) ?? -1];
        if (!target || claimed.has(target.id) || !canReceive(target)) continue;
        // An air-gap on either side stops land crossings, except what the bypass lets through.
        const gapped = !routeOpen('land', source) || !routeOpen('land', target);
        const chance = gapped ? open * mods.airGapBypass : open;
        if (chance > 0 && rng.chance(chance)) seed('land', source, target);
      }
    }

    for (const route of ['cable', 'satellite'] as const) {
      if (!hasRoute(route, region) || !routeOpen(route, source)) continue;
      if (!rng.chance(crossingChance(route, source, mods))) continue;
      const candidates = countries.filter((target, j) => {
        const targetRegion = regions[j];
        return (
          j !== i &&
          targetRegion !== undefined &&
          hasRoute(route, targetRegion) &&
          routeOpen(route, target) &&
          canReceive(target) &&
          !claimed.has(target.id)
        );
      });
      if (candidates.length === 0) continue;
      const target = rng.weighted(candidates, (c) => {
        const targetRegion = regions[indexById.get(c.id) ?? -1];
        return targetRegion ? targetWeight(targetRegion) : 0;
      });
      seed(route, source, target);
    }
  });

  return crossings;
}
