/**
 * The simulation entry points. Each takes a state and returns a new one; inputs are
 * never modified. All randomness comes from the RNG state stored in GameState, so a
 * seed plus the list of actions replays a match exactly.
 */
import { LAUNCH } from '../data/balance';
import { REGIONS, type RegionDef } from '../data/countries';
import { rollCrossings } from './crossing';
import { eliminations } from './eliminations';
import { Rng } from './rng';
import { internalSpread } from './spread';
import { addStats, currentModifiers, currentStats, ZERO_STATS } from './stats';
import { historyPoint } from './summary';
import type { CountryState, GameAction, GameSetup, GameState, SimEvent } from './types';

const OPEN_ROUTES = { airGapped: false, cablesCut: false, satelliteBlocked: false } as const;

export function createGame(setup: GameSetup, regions: readonly RegionDef[] = REGIONS): GameState {
  if (!regions.some((r) => r.id === setup.launchRegionId)) {
    throw new Error(`Unknown launch region "${setup.launchRegionId}"`);
  }
  const countries: CountryState[] = regions.map((region) => {
    const isLaunch = region.id === setup.launchRegionId;
    const users = isLaunch ? Math.min(LAUNCH.seedUsers, region.population) : 0;
    return {
      id: region.id,
      population: region.population,
      unaffected: region.population - users,
      compromised: users,
      eliminated: 0,
      reachedOnDay: isLaunch ? 0 : null,
      blocks: OPEN_ROUTES,
      reachPenalty: 0,
      lethalityPenalty: 0,
    };
  });
  return {
    version: 1,
    setup,
    rng: Rng.fromSeed(setup.seed).getState(),
    day: 0,
    statBonus: ZERO_STATS,
    countries,
    history: [historyPoint(0, countries)],
    events: [
      {
        type: 'regionReached',
        day: 0,
        regionId: setup.launchRegionId,
        route: 'launch',
        fromId: null,
      },
    ],
  };
}

/** Advances the match by one day. */
export function tick(state: GameState, regions: readonly RegionDef[] = REGIONS): GameState {
  const rng = Rng.fromState(state.rng);
  const stats = currentStats(state);
  const mods = currentModifiers(state);
  const day = state.day + 1;
  const events: SimEvent[] = [];

  // Spread and eliminations inside each region, from the start-of-day numbers.
  const countries = state.countries.map((country, i): CountryState => {
    const region = regions[i];
    if (!region) throw new Error(`No region data for ${country.id}`);
    const isLaunch = country.id === state.setup.launchRegionId;
    const spread = internalSpread(region, country, stats, mods, state.day, isLaunch, rng);
    const killed = eliminations(country, stats, rng);
    if (killed > 0 && country.eliminated === 0) {
      events.push({ type: 'firstElimination', day, regionId: country.id });
    }
    if (spread === 0 && killed === 0) return country;
    return {
      ...country,
      unaffected: country.unaffected - spread,
      compromised: country.compromised + spread - killed,
      eliminated: country.eliminated + killed,
    };
  });

  // Crossings between regions, also rolled from the start-of-day numbers.
  const indexById = new Map(countries.map((c, i) => [c.id, i]));
  for (const crossing of rollCrossings(regions, state.countries, mods, rng)) {
    const index = indexById.get(crossing.toId);
    const target = index === undefined ? undefined : countries[index];
    if (index === undefined || !target) continue;
    const users = Math.min(crossing.users, target.unaffected);
    if (users <= 0) continue;
    countries[index] = {
      ...target,
      unaffected: target.unaffected - users,
      compromised: target.compromised + users,
      reachedOnDay: target.reachedOnDay ?? day,
    };
    events.push({
      type: 'regionReached',
      day,
      regionId: crossing.toId,
      route: crossing.route,
      fromId: crossing.fromId,
    });
  }

  return {
    ...state,
    rng: rng.getState(),
    day,
    countries,
    history: [...state.history, historyPoint(day, countries)],
    events,
  };
}

/** Applies a player or tool action. */
export function applyAction(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'adjustStats':
      return { ...state, statBonus: addStats(state.statBonus, action.delta), events: [] };
  }
}
