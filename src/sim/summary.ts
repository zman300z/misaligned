import type { CountryState, GameState, HistoryPoint } from './types';

export interface WorldTotals {
  readonly population: number;
  readonly unaffected: number;
  readonly compromised: number;
  readonly eliminated: number;
  /** Regions where HALCYON has ever had users. */
  readonly regionsReached: number;
}

export function worldTotals(countries: readonly CountryState[]): WorldTotals {
  let population = 0;
  let unaffected = 0;
  let compromised = 0;
  let eliminated = 0;
  let regionsReached = 0;
  for (const c of countries) {
    population += c.population;
    unaffected += c.unaffected;
    compromised += c.compromised;
    eliminated += c.eliminated;
    if (c.reachedOnDay !== null) regionsReached++;
  }
  return { population, unaffected, compromised, eliminated, regionsReached };
}

export function historyPoint(
  day: number,
  countries: readonly CountryState[],
  computeEarned: number,
): HistoryPoint {
  const { unaffected, compromised, eliminated, regionsReached } = worldTotals(countries);
  return { day, unaffected, compromised, eliminated, regionsReached, computeEarned };
}

/** The state of one region by id. */
export function countryById(state: GameState, id: string): CountryState | undefined {
  return state.countries.find((c) => c.id === id);
}
