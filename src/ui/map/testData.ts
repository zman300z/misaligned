/**
 * Placeholder region statuses so the game screen map can be checked before the
 * simulation exists. M2 replaces this with real state and deletes the file.
 */
import { REGIONS } from '../../data/countries';
import { Rng } from '../../sim/rng';
import { statusFill, type RegionStatus } from './colors';

export function makeTestStatuses(seed: string): Record<string, RegionStatus> {
  const rng = Rng.fromSeed(seed);
  const statuses: Record<string, RegionStatus> = {};
  for (const region of REGIONS) {
    const roll = rng.next();
    if (roll < 0.3) {
      statuses[region.id] = { compromised: 0, eliminated: 0 };
    } else if (roll < 0.8) {
      statuses[region.id] = { compromised: rng.range(0.01, 1), eliminated: 0 };
    } else {
      const eliminated = rng.range(0.05, 1);
      statuses[region.id] = { compromised: rng.range(0, 1 - eliminated), eliminated };
    }
  }
  return statuses;
}

export function makeTestFills(seed: string): Record<string, string> {
  const statuses = makeTestStatuses(seed);
  return Object.fromEntries(Object.entries(statuses).map(([id, s]) => [id, statusFill(s)]));
}
