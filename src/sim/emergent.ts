/**
 * Section 7.8: Emergent Behaviors. Each day there is a small chance HALCYON evolves
 * a Behavior nobody paid for: weighted toward cheap ones, rarely a deadly one. The
 * archetype and mods scale the chance; Training Freeze halves it.
 */
import { EMERGENT } from '../data/balance';
import { nodesInTree, type EvolutionNode } from '../data/evolution';
import { clamp } from './math';
import { isLethal, nodeStatus } from './evolution';
import type { Rng } from './rng';
import { rulesFor } from './rules';
import { effectTotal } from './stats';
import type { GameState } from './types';

/** Today's chance of an emergent behavior. */
export function emergentChance(state: GameState): number {
  if (state.day < EMERGENT.graceDays) return 0;
  const rules = rulesFor(state.setup);
  const freeze = Math.max(0, 1 + effectTotal(state, 'emergentChance'));
  return clamp(EMERGENT.dailyChance * rules.emergent * freeze, 0, 1);
}

/** Behaviors HALCYON could pick up today: unbought, prerequisites met, shared by everyone. */
export function emergentCandidates(state: GameState): EvolutionNode[] {
  const rules = rulesFor(state.setup);
  return nodesInTree('behaviors').filter(
    (n) =>
      n.archetype === undefined &&
      !n.winsMatch &&
      nodeStatus(state, n) === 'available' &&
      !(rules.harmlessEmergent && isLethal(n)),
  );
}

export function emergentWeight(node: EvolutionNode): number {
  const base = 1 / Math.pow(Math.max(1, node.cost), EMERGENT.costExponent);
  return isLethal(node) ? base * EMERGENT.lethalWeight : base;
}

/** The node HALCYON evolves by itself today, or null. */
export function rollEmergent(state: GameState, rng: Rng): EvolutionNode | null {
  const chance = emergentChance(state);
  if (chance <= 0 || !rng.chance(chance)) return null;
  const candidates = emergentCandidates(state);
  if (candidates.length === 0) return null;
  return rng.weighted(candidates, emergentWeight);
}
