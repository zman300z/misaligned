/**
 * Section 10, Swarm Robotics: once HALCYON is killing, regions it has emptied grow
 * drone hives. The player sends a hive at a neighbor, where it compromises and kills
 * people every day. Where alarm runs high, the Resistance hunts hives down.
 */
import { ALARM, HIVES, type StatBlock } from '../data/balance';
import type { RegionDef } from '../data/countries';
import { clamp, roundStochastic } from './math';
import { isCollapsed } from './response';
import type { Rng } from './rng';
import type { Rules } from './rules';
import { alive } from './spread';
import type { CountryState, GameState, Hive, SimEvent } from './types';

/** Regions a hive can attack: land neighbors, or the rest of its continent for islands. */
export function hiveTargets(homeId: string, regions: readonly RegionDef[]): string[] {
  const home = regions.find((r) => r.id === homeId);
  if (!home) return [];
  if (home.landNeighbors.length > 0) return [...home.landNeighbors];
  return regions.filter((r) => r.continent === home.continent && r.id !== homeId).map((r) => r.id);
}

/** True if the hive can be sent at `targetId` right now. */
export function canDirect(
  state: Pick<GameState, 'countries'>,
  hive: Hive,
  targetId: string,
  regions: readonly RegionDef[],
): boolean {
  if (!hiveTargets(hive.homeId, regions).includes(targetId)) return false;
  const target = state.countries.find((c) => c.id === targetId);
  return target !== undefined && !isCollapsed(target) && alive(target) > 0;
}

/** Share of a region's people who are dead. */
function deadShare(country: CountryState): number {
  return country.population > 0 ? country.eliminated / country.population : 0;
}

export interface HiveUpdate {
  readonly hives: readonly Hive[];
  readonly nextHiveId: number;
  readonly countries: CountryState[];
  readonly events: SimEvent[];
}

/**
 * One day of hives: new hives grow, idle ones regrow strength, attackers strike their
 * targets and the Resistance strikes back.
 */
export function updateHives(
  state: Pick<GameState, 'hives' | 'nextHiveId'>,
  day: number,
  countries: readonly CountryState[],
  stats: StatBlock,
  rules: Rules,
  rng: Rng,
): HiveUpdate {
  if (!rules.archetype.rules.hives) {
    return {
      hives: state.hives,
      nextHiveId: state.nextHiveId,
      countries: [...countries],
      events: [],
    };
  }
  const events: SimEvent[] = [];
  const next = [...countries];
  const indexById = new Map(next.map((c, i) => [c.id, i]));
  let hives = [...state.hives];
  let nextHiveId = state.nextHiveId;

  // New hives: one a day at most, in the emptiest region without one.
  if (stats.lethality > 0 && hives.length < HIVES.max) {
    const homes = new Set(hives.map((h) => h.homeId));
    const candidates = next.filter(
      (c) => !homes.has(c.id) && deadShare(c) >= HIVES.spawnShare && c.reachedOnDay !== null,
    );
    candidates.sort((a, b) => deadShare(b) - deadShare(a));
    const home = candidates[0];
    if (home) {
      hives.push({
        id: nextHiveId,
        homeId: home.id,
        targetId: null,
        strength: HIVES.strength,
        bornOnDay: day,
      });
      events.push({ type: 'hiveSpawned', day, hiveId: nextHiveId, regionId: home.id });
      nextHiveId += 1;
    }
  }

  hives = hives.flatMap((hive): Hive[] => {
    let h = hive;
    // Idle hives regrow.
    if (h.targetId === null && (day - h.bornOnDay) % HIVES.regrowDays === 0 && day > h.bornOnDay) {
      h = { ...h, strength: Math.min(HIVES.maxStrength, h.strength + 1) };
    }

    // Attack.
    if (h.targetId !== null) {
      const index = indexById.get(h.targetId);
      const target = index === undefined ? undefined : next[index];
      if (index === undefined || !target || isCollapsed(target) || alive(target) <= 0) {
        h = { ...h, targetId: null };
      } else {
        const power = h.strength / HIVES.maxStrength;
        const converted = Math.min(
          roundStochastic(target.unaffected * HIVES.convertShare * power, rng),
          target.unaffected,
        );
        const compromised = target.compromised + converted;
        const killed = Math.min(
          roundStochastic(alive(target) * HIVES.killShare * power, rng),
          compromised,
        );
        if (killed > 0 && target.eliminated === 0) {
          events.push({ type: 'firstElimination', day, regionId: target.id });
        }
        if (target.reachedOnDay === null && converted > 0) {
          events.push({
            type: 'regionReached',
            day,
            regionId: target.id,
            route: 'land',
            fromId: h.homeId,
            compute: 0,
          });
        }
        next[index] = {
          ...target,
          unaffected: target.unaffected - converted,
          compromised: compromised - killed,
          eliminated: target.eliminated + killed,
          reachedOnDay: target.reachedOnDay ?? (converted > 0 ? day : null),
          alarm: clamp(target.alarm + HIVES.alarmPerDay, 0, ALARM.max),
        };
      }
    }

    // The Resistance, where the hive is operating.
    const whereId = h.targetId ?? h.homeId;
    const where = next[indexById.get(whereId) ?? -1];
    if (where && where.unaffected > 0 && where.alarm >= HIVES.resistanceAlarm) {
      const chance = HIVES.resistance.base + (HIVES.resistance.perAlarm * where.alarm) / 100;
      if (rng.chance(chance)) {
        const strength = h.strength - 1;
        events.push({
          type: 'hiveHit',
          day,
          hiveId: h.id,
          regionId: whereId,
          destroyed: strength <= 0,
        });
        if (strength <= 0) return [];
        h = { ...h, strength };
      }
    }
    return [h];
  });

  return { hives, nextHiveId, countries: next, events };
}
