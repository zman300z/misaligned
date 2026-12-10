import { REGION_BY_ID, type RegionDef } from '../src/data/countries';
import { NODE_BY_ID } from '../src/data/evolution';
import type { CountryState, GameSetup, GameState } from '../src/sim/types';

export function region(id: string): RegionDef {
  const r = REGION_BY_ID[id];
  if (!r) throw new Error(`No region ${id}`);
  return r;
}

export function makeRegion(overrides: Partial<RegionDef> = {}): RegionDef {
  return {
    id: 'test',
    name: 'Testland',
    continent: 'Europe',
    isoCodes: ['TST'],
    population: 1_000_000,
    wealth: 3,
    connectivity: 0.5,
    regulation: 0.5,
    infrastructure: 'urban',
    landNeighbors: [],
    hasCableHub: false,
    hasSatelliteGround: false,
    dataCenters: 0,
    isIsland: false,
    ...overrides,
  };
}

export function makeCountry(overrides: Partial<CountryState> = {}): CountryState {
  const population = overrides.population ?? 1_000_000;
  const compromised = overrides.compromised ?? 0;
  const eliminated = overrides.eliminated ?? 0;
  return {
    id: 'test',
    population,
    unaffected: population - compromised - eliminated,
    compromised,
    eliminated,
    reachedOnDay: compromised > 0 ? 0 : null,
    alarm: 0,
    actions: [],
    collapsedOnDay: null,
    patch: 0,
    blocks: { airGapped: false, cablesCut: false, satelliteBlocked: false },
    reachPenalty: 0,
    lethalityPenalty: 0,
    ...overrides,
  };
}

export function setup(overrides: Partial<GameSetup> = {}): GameSetup {
  return {
    seed: 'test-seed',
    launchRegionId: 'germany',
    startDate: '2031-12-09',
    modelName: 'HALCYON',
    companyName: 'Brightpath Labs',
    ...overrides,
  };
}

/** Throws if any population invariant is broken. */
export function assertInvariants(state: GameState): void {
  for (const c of state.countries) {
    const where = `${c.id} on day ${state.day}`;
    for (const [key, value] of [
      ['unaffected', c.unaffected],
      ['compromised', c.compromised],
      ['eliminated', c.eliminated],
    ] as const) {
      if (!Number.isInteger(value)) throw new Error(`${key} is not a whole number in ${where}`);
      if (value < 0) throw new Error(`${key} is negative in ${where}`);
    }
    if (c.unaffected + c.compromised + c.eliminated !== c.population) {
      throw new Error(`population is not conserved in ${where}`);
    }
    if (c.compromised > 0 && c.reachedOnDay === null) {
      throw new Error(`${where} has users but no reachedOnDay`);
    }
  }
}

/** Throws if any economy or evolution invariant is broken. */
export function assertEconomyInvariants(state: GameState): void {
  const where = `day ${state.day}`;
  if (!Number.isFinite(state.compute) || state.compute < -1e-9) {
    throw new Error(`COMPUTE is ${state.compute} on ${where}`);
  }
  if (state.computeEarned < -1e-9) throw new Error(`computeEarned is negative on ${where}`);
  if (new Set(state.evolved).size !== state.evolved.length) {
    throw new Error(`a node is evolved twice on ${where}`);
  }
  for (const id of state.evolved) {
    if (!NODE_BY_ID.has(id)) throw new Error(`unknown node ${id} on ${where}`);
  }
  if (new Set(state.bubbles.map((b) => b.id)).size !== state.bubbles.length) {
    throw new Error(`duplicate bubble ids on ${where}`);
  }
  for (const b of state.bubbles) {
    if (b.id >= state.nextBubbleId) throw new Error(`bubble ${b.id} ahead of nextBubbleId`);
  }
}

/** A state with the given nodes already evolved and some COMPUTE, skipping the checks. */
export function withNodes(state: GameState, evolved: readonly string[], compute = 0): GameState {
  return { ...state, evolved: [...evolved], compute };
}
