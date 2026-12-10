/**
 * Section 7.7: the COMPUTE economy. Passive income, the new-region bonus and Compute
 * Node bubbles. Disruption multiplies passive income and how often bubbles appear:
 * the more visibly HALCYON changes society, the more it earns.
 */
import { BUBBLES, ECONOMY, type StatBlock } from '../data/balance';
import type { RegionDef } from '../data/countries';
import { clamp } from './math';
import type { Rng } from './rng';
import type { Bubble, CountryState } from './types';

/** Whole COMPUTE the player can spend. Guards against float dust like 8.9999999. */
export function spendable(compute: number): number {
  return Math.floor(compute + 1e-9);
}

/** The Disruption lever: income × (1 + Disruption × ECONOMY.disruptionIncome). */
export function incomeMultiplier(stats: StatBlock): number {
  return 1 + Math.max(0, stats.disruption) * ECONOMY.disruptionIncome;
}

/**
 * COMPUTE earned passively today: a logarithmic trickle from everyone compromised,
 * a bonus from data centers in compromised regions, and flat income from nodes.
 */
export function passiveIncome(
  regions: readonly RegionDef[],
  countries: readonly CountryState[],
  stats: StatBlock,
  flatPerDay: number,
): number {
  let compromised = 0;
  let dataCenters = 0;
  countries.forEach((c, i) => {
    compromised += c.compromised;
    const region = regions[i];
    if (region && c.population > 0)
      dataCenters += region.dataCenters * (c.compromised / c.population);
  });
  const base =
    ECONOMY.passivePerLog * Math.log10(1 + compromised) +
    ECONOMY.dataCenterRate * dataCenters +
    flatPerDay;
  return base * incomeMultiplier(stats);
}

/** COMPUTE for reaching a region for the first time. */
export function newRegionBonus(rng: Rng): number {
  return rng.int(ECONOMY.newRegionBonus.min, ECONOMY.newRegionBonus.max);
}

export function bubbleSpawnChance(stats: StatBlock): number {
  return clamp(BUBBLES.spawnChance * incomeMultiplier(stats), 0, 1);
}

/** How likely a region is to host the next bubble. Zero without compromised people. */
export function bubbleWeight(region: RegionDef, country: CountryState): number {
  if (country.compromised <= 0) return 0;
  return Math.sqrt(country.compromised) * (1 + region.dataCenters * BUBBLES.dataCenterWeight);
}

/** COMPUTE a bubble gives: full value by hand, a share when auto-collected. */
export function bubbleValue(bubble: Bubble, auto: boolean): number {
  return auto ? bubble.value * BUBBLES.autoCollectShare : bubble.value;
}

export interface BubbleUpdate {
  readonly bubbles: readonly Bubble[];
  readonly nextBubbleId: number;
}

/**
 * End-of-day bubble housekeeping: drop bubbles nobody collected in time (a fallback
 * for headless play; on screen they time out in real time) and maybe add a new one.
 * The launch market always gets a bubble on BUBBLES.firstBubbleDay.
 */
export function updateBubbles(
  bubbles: readonly Bubble[],
  nextBubbleId: number,
  day: number,
  launchRegionId: string,
  regions: readonly RegionDef[],
  countries: readonly CountryState[],
  stats: StatBlock,
  rng: Rng,
): BubbleUpdate {
  const kept = bubbles.filter((b) => day - b.day < BUBBLES.maxAgeDays);
  if (kept.length >= BUBBLES.maxActive) return { bubbles: kept, nextBubbleId };

  let regionId: string | null = null;
  const launch = countries.find((c) => c.id === launchRegionId);
  if (day === BUBBLES.firstBubbleDay && launch && launch.compromised > 0) {
    regionId = launchRegionId;
  } else if (rng.chance(bubbleSpawnChance(stats))) {
    const candidates = countries.flatMap((country, i) => {
      const region = regions[i];
      return region && bubbleWeight(region, country) > 0 ? [{ region, country }] : [];
    });
    if (candidates.length > 0) {
      regionId = rng.weighted(candidates, (c) => bubbleWeight(c.region, c.country)).country.id;
    }
  }
  if (!regionId) return { bubbles: kept, nextBubbleId };

  const bubble: Bubble = {
    id: nextBubbleId,
    kind: 'compute',
    regionId,
    value: rng.int(BUBBLES.value.min, BUBBLES.value.max),
    day,
  };
  return { bubbles: [...kept, bubble], nextBubbleId: nextBubbleId + 1 };
}
