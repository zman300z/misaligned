/**
 * Section 10, Defense Contract AI: Lethality rises by itself every few days. Safety
 * Constraints, bought with COMPUTE, space the rises out and finally stop them.
 */
import { DEFENSE } from '../data/archetypes';
import { spendable } from './economy';
import { rulesFor } from './rules';
import type { GameState } from './types';

export function hasAutoLethality(state: Pick<GameState, 'setup'>): boolean {
  return rulesFor(state.setup).archetype.rules.autoLethality === true;
}

/** Days between automatic Lethality rises with this many constraints. */
export function lethalityInterval(constraints: number): number {
  return DEFENSE.intervalDays + DEFENSE.intervalPerConstraint * constraints;
}

export function safetyConstraintCost(state: Pick<GameState, 'safetyConstraints'>): number {
  return DEFENSE.constraintCost.base + DEFENSE.constraintCost.step * state.safetyConstraints;
}

export type ConstraintBlock = 'notDefense' | 'maxed' | 'unaffordable';

export interface ConstraintCheck {
  readonly ok: boolean;
  readonly cost: number;
  readonly reason?: ConstraintBlock;
}

export function checkSafetyConstraint(state: GameState): ConstraintCheck {
  const cost = safetyConstraintCost(state);
  if (!hasAutoLethality(state)) return { ok: false, cost, reason: 'notDefense' };
  if (state.safetyConstraints >= DEFENSE.maxConstraints) {
    return { ok: false, cost, reason: 'maxed' };
  }
  if (spendable(state.compute) < cost) return { ok: false, cost, reason: 'unaffordable' };
  return { ok: true, cost };
}

/** The first day Lethality rises by itself, or null for other archetypes. */
export function firstLethalityDay(state: Pick<GameState, 'setup'>): number | null {
  return hasAutoLethality(state) ? DEFENSE.startDay + DEFENSE.intervalDays : null;
}
