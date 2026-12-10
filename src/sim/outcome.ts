/**
 * Win and lose conditions (Section 2): HALCYON wins when nobody is left alive. It
 * loses when every compromised person is gone while unaffected people remain:
 * "PATCHED" if the Kill Switch was live by then, "NO ACTIVE USERS" otherwise.
 *
 * Survivors stranded in a collapsed region with fewer than COLLAPSE.minAlive people
 * left don't count: nobody can reach them, and they can't rebuild anything.
 */
import { COLLAPSE } from '../data/balance';
import { isCollapsed } from './response';
import { alive } from './spread';
import type { CountryState, OutcomeKind } from './types';

/** True if a region's last few survivors are stranded in its ruins. */
export function isStranded(country: CountryState): boolean {
  return isCollapsed(country) && alive(country) < COLLAPSE.minAlive;
}

export function checkOutcome(
  countries: readonly CountryState[],
  killSwitchLive: boolean,
): OutcomeKind | null {
  let unaffected = 0;
  let compromised = 0;
  for (const c of countries) {
    if (!isStranded(c)) unaffected += c.unaffected;
    compromised += c.compromised;
  }
  if (compromised > 0) return null;
  if (unaffected === 0) return 'victory';
  return killSwitchLive ? 'killSwitch' : 'burnout';
}
