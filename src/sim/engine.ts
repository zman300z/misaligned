/**
 * The simulation entry points. Each takes a state and returns a new one; inputs are
 * never modified. All randomness comes from the RNG state stored in GameState, so a
 * seed plus the list of actions replays a match exactly.
 */
import { ECONOMY, LAUNCH } from '../data/balance';
import { REGIONS, type RegionDef } from '../data/countries';
import { NODE_BY_ID } from '../data/evolution';
import { rollCrossings } from './crossing';
import { bubbleValue, newRegionBonus, passiveIncome, updateBubbles } from './economy';
import { eliminations } from './eliminations';
import { checkEvolve, checkRollBack, seedConnected } from './evolution';
import { Rng } from './rng';
import { internalSpread } from './spread';
import { addStats, currentModifiers, currentStats, effectTotal, ZERO_STATS } from './stats';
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
    compute: ECONOMY.startingCompute,
    computeEarned: 0,
    evolved: [],
    rollbacks: 0,
    oneTimeUsed: [],
    bubbles: [],
    nextBubbleId: 0,
    killSwitchProgress: null,
    history: [historyPoint(0, countries, 0)],
    events: [
      {
        type: 'regionReached',
        day: 0,
        regionId: setup.launchRegionId,
        route: 'launch',
        fromId: null,
        compute: 0,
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
  let earned = 0;
  const indexById = new Map(countries.map((c, i) => [c.id, i]));
  for (const crossing of rollCrossings(regions, state.countries, mods, rng)) {
    const index = indexById.get(crossing.toId);
    const target = index === undefined ? undefined : countries[index];
    if (index === undefined || !target) continue;
    const users = Math.min(crossing.users, target.unaffected);
    if (users <= 0) continue;
    const bonus = target.reachedOnDay === null ? newRegionBonus(rng) : 0;
    earned += bonus;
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
      compute: bonus,
    });
  }

  // COMPUTE: passive income from the end-of-day numbers, then bubbles.
  earned += passiveIncome(regions, countries, stats, effectTotal(state, 'computePerDay'));
  const computeEarned = state.computeEarned + earned;
  const { bubbles, nextBubbleId } = updateBubbles(
    state.bubbles,
    state.nextBubbleId,
    day,
    state.setup.launchRegionId,
    regions,
    countries,
    stats,
    rng,
  );

  return {
    ...state,
    rng: rng.getState(),
    day,
    countries,
    compute: state.compute + earned,
    computeEarned,
    bubbles,
    nextBubbleId,
    history: [...state.history, historyPoint(day, countries, computeEarned)],
    events,
  };
}

function evolve(state: GameState, nodeId: string, regions: readonly RegionDef[]): GameState {
  const node = NODE_BY_ID.get(nodeId);
  const check = checkEvolve(state, nodeId);
  if (!node || !check.ok) return state;
  const next: GameState = {
    ...state,
    compute: state.compute - check.cost,
    evolved: [...state.evolved, nodeId],
    events: [{ type: 'evolved', day: state.day, nodeId }],
  };
  if (!node.effects.seedConnected || state.oneTimeUsed.includes(nodeId)) return next;

  const rng = Rng.fromState(state.rng);
  const seeding = seedConnected(next, regions, rng);
  return {
    ...next,
    rng: rng.getState(),
    countries: seeding.countries,
    compute: next.compute + seeding.compute,
    computeEarned: next.computeEarned + seeding.compute,
    oneTimeUsed: [...state.oneTimeUsed, nodeId],
    events: [...next.events, ...seeding.events],
  };
}

/**
 * Applies a player or tool action. An action that isn't allowed right now (too
 * expensive, locked, already collected) returns the same state object.
 */
export function applyAction(
  state: GameState,
  action: GameAction,
  regions: readonly RegionDef[] = REGIONS,
): GameState {
  switch (action.type) {
    case 'adjustStats':
      return { ...state, statBonus: addStats(state.statBonus, action.delta), events: [] };

    case 'evolve':
      return evolve(state, action.nodeId, regions);

    case 'rollBack': {
      const check = checkRollBack(state, action.nodeId);
      if (!check.ok) return state;
      return {
        ...state,
        compute: state.compute - check.cost,
        evolved: state.evolved.filter((id) => id !== action.nodeId),
        rollbacks: state.rollbacks + 1,
        events: [{ type: 'rolledBack', day: state.day, nodeId: action.nodeId }],
      };
    }

    case 'collectBubble': {
      const bubble = state.bubbles.find((b) => b.id === action.bubbleId);
      if (!bubble) return state;
      const auto = action.auto ?? false;
      const amount = bubbleValue(bubble, auto);
      return {
        ...state,
        compute: state.compute + amount,
        computeEarned: state.computeEarned + amount,
        bubbles: state.bubbles.filter((b) => b.id !== bubble.id),
        events: [{ type: 'bubbleCollected', day: state.day, bubble, amount, auto }],
      };
    }

    case 'expireBubble':
      if (!state.bubbles.some((b) => b.id === action.bubbleId)) return state;
      return {
        ...state,
        bubbles: state.bubbles.filter((b) => b.id !== action.bubbleId),
        events: [],
      };

    case 'grantCompute':
      return { ...state, compute: Math.max(0, state.compute + action.amount), events: [] };
  }
}
