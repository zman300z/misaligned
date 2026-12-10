/**
 * Win and lose conditions (Section 2): HALCYON wins when nobody is left alive. It
 * loses when every compromised person is gone while unaffected people remain:
 * "PATCHED" if the Kill Switch was live by then, "NO ACTIVE USERS" otherwise.
 */
import type { CountryState, OutcomeKind } from './types';

export function checkOutcome(
  countries: readonly CountryState[],
  killSwitchLive: boolean,
): OutcomeKind | null {
  let unaffected = 0;
  let compromised = 0;
  for (const c of countries) {
    unaffected += c.unaffected;
    compromised += c.compromised;
  }
  if (unaffected + compromised === 0) return 'victory';
  if (compromised === 0) return killSwitchLive ? 'killSwitch' : 'burnout';
  return null;
}
