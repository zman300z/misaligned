/**
 * Section 7.4: detection and alarm.
 *
 * Each region's alarm (0 to 100) moves toward a target built from how present
 * HALCYON is there and how visibly it behaves:
 *
 *   target = presence × footprint
 *          + Disruption × disruption × √footprint × (regulationFloor + regulation)
 *          + Lethality × lethality × √footprint
 *          + eliminated × eliminated share
 *
 * and is never below a share of its most alarmed neighbor or of global alarm.
 * Global alarm is the living-population average of local alarm, tilted toward rich
 * regions, plus spikes from dramatic events.
 */
import { ALARM, DETECTION, type StatBlock } from '../data/balance';
import type { RegionDef } from '../data/countries';
import { govAction } from '../data/govActions';
import { clamp } from './math';
import { alive } from './spread';
import type { Modifiers } from './stats';
import type { CountryState, DetectionCause } from './types';

/** Share of a region HALCYON has touched: compromised plus eliminated people. */
export function footprint(country: CountryState): number {
  if (country.population <= 0) return 0;
  return (country.compromised + country.eliminated) / country.population;
}

/** Share by which Disruption counts less in a region (Return to Analog). */
export function disruptionPenalty(country: CountryState): number {
  if (country.collapsedOnDay !== null) return 0;
  let penalty = 0;
  for (const id of country.actions) {
    penalty = Math.max(penalty, govAction(id).effects.disruptionPenalty ?? 0);
  }
  return penalty;
}

/** Regulation after Regulatory Capture. */
export function effectiveRegulation(region: RegionDef, mods: Modifiers): number {
  return region.regulation * (1 - mods.regulationResist);
}

/** The alarm a region is heading toward from HALCYON's presence there alone. */
export function alarmTarget(
  region: RegionDef,
  country: CountryState,
  stats: StatBlock,
  mods: Modifiers,
): number {
  const touched = footprint(country);
  if (touched <= 0) return 0;
  const root = Math.sqrt(touched);
  const regulation = effectiveRegulation(region, mods);
  const disruption =
    Math.max(0, stats.disruption) *
    (1 - disruptionPenalty(country)) *
    ALARM.disruption *
    root *
    (ALARM.regulationFloor + regulation) *
    mods.disruptionAlarm *
    (1 + mods.regulatedAlarm * regulation);
  const lethality = Math.max(0, stats.lethality) * ALARM.lethality * root;
  const eliminated = (ALARM.eliminated * country.eliminated) / country.population;
  const target = ALARM.presence * touched + disruption + lethality + eliminated;
  return clamp(target * mods.rules.difficulty.alarmRate * mods.events.alarm, 0, ALARM.max);
}

/** One day of movement toward a target: fast up, slow down. */
export function stepAlarm(current: number, target: number): number {
  const rate = target > current ? ALARM.riseRate : ALARM.fallRate;
  return clamp(current + (target - current) * rate, 0, ALARM.max);
}

/**
 * Every region's alarm after one day. Reads neighbors' and global alarm from the
 * start of the day, so the order of regions doesn't matter.
 */
export function updateLocalAlarms(
  regions: readonly RegionDef[],
  countries: readonly CountryState[],
  stats: StatBlock,
  mods: Modifiers,
  globalAlarm: number,
): CountryState[] {
  const alarmById = new Map(countries.map((c) => [c.id, c.alarm]));
  return countries.map((country, i) => {
    const region = regions[i];
    if (!region) return country;
    let neighborMax = 0;
    for (const id of region.landNeighbors) {
      neighborMax = Math.max(neighborMax, alarmById.get(id) ?? 0);
    }
    const target = Math.max(
      alarmTarget(region, country, stats, mods),
      ALARM.neighborShare * neighborMax,
      ALARM.globalShare * globalAlarm,
    );
    const alarm = stepAlarm(country.alarm, target);
    return alarm === country.alarm ? country : { ...country, alarm };
  });
}

/** Global alarm: local alarm averaged over living people, tilted toward rich regions, plus spikes. */
export function globalAlarmLevel(
  regions: readonly RegionDef[],
  countries: readonly CountryState[],
  spike: number,
  previous = 0,
): number {
  let weighted = 0;
  let total = 0;
  countries.forEach((country, i) => {
    const region = regions[i];
    if (!region) return;
    const weight = alive(country) * ALARM.wealthWeight[region.wealth];
    weighted += weight * country.alarm;
    total += weight;
  });
  // Nobody left to be alarmed: the last reading stands.
  if (total <= 0) return previous;
  return clamp(weighted / total + spike, 0, ALARM.max);
}

/** Spikes fade a little every day. */
export function decaySpike(spike: number): number {
  const next = spike * (1 - ALARM.spikeDecay);
  return next < 0.01 ? 0 : next;
}

/**
 * Why humanity would notice HALCYON today, or null. Eliminations always give it
 * away; otherwise Disruption or global alarm past their thresholds do.
 */
export function detectionCause(
  globalAlarm: number,
  stats: StatBlock,
  anyEliminated: boolean,
  /** Difficulty: lower thresholds mean earlier detection. */
  threshold = 1,
): DetectionCause | null {
  if (anyEliminated) return 'elimination';
  if (stats.disruption >= DETECTION.disruption * threshold) return 'disruption';
  if (globalAlarm >= DETECTION.globalAlarm * threshold) return 'alarm';
  return null;
}
