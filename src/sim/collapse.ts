/**
 * Section 7.6: collapse. Once most of a region is eliminated, or almost nobody is left,
 * it collapses for good: no research, no government actions, no enforced borders.
 */
import { COLLAPSE } from '../data/balance';
import { isCollapsed } from './response';
import { alive } from './spread';
import type { CountryState } from './types';

export function shouldCollapse(country: CountryState): boolean {
  if (isCollapsed(country) || country.eliminated <= 0) return false;
  const share = country.eliminated / country.population;
  return share >= COLLAPSE.eliminatedShare || alive(country) < COLLAPSE.minAlive;
}
