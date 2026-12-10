/**
 * Section 4.5: evolving and rolling back nodes. Prerequisites, costs and the checks
 * the MODEL screen shows are all here, as pure functions of the game state.
 */
import { CROSSING, EVOLUTION, ECONOMY } from '../data/balance';
import type { RegionDef } from '../data/countries';
import {
  hasNode,
  NODE_BY_ID,
  NODES,
  type EvolutionNode,
  type Requirement,
} from '../data/evolution';
import { canReceive, hasRoute, routeOpen } from './crossing';
import { spendable } from './economy';
import type { Rng } from './rng';
import { rulesFor } from './rules';
import type { CountryState, GameState, Route, SimEvent } from './types';

export type NodeStatus = 'evolved' | 'available' | 'locked';

type RequirementState = Pick<GameState, 'killSwitchProgress' | 'killSwitchLiveDay'> &
  Partial<Pick<GameState, 'countries' | 'setup'>>;

/** Share of the living world that is compromised, 0 to 1. */
export function worldCompromisedShare(countries: readonly CountryState[]): number {
  let compromised = 0;
  let living = 0;
  for (const c of countries) {
    compromised += c.compromised;
    living += c.compromised + c.unaffected;
  }
  return living > 0 ? compromised / living : 0;
}

export function requirementMet(
  requirement: Requirement,
  node: EvolutionNode,
  owned: ReadonlySet<string>,
  state: RequirementState,
): boolean {
  if ('allOf' in requirement) return requirement.allOf.every((id) => owned.has(id));
  if ('anyOf' in requirement) return requirement.anyOf.some((id) => owned.has(id));
  if ('count' in requirement) {
    const pool =
      requirement.of === 'tree'
        ? NODES.filter((n) => n.tree === node.tree && n.id !== node.id).map((n) => n.id)
        : requirement.of;
    return pool.filter((id) => owned.has(id)).length >= requirement.count;
  }
  if ('worldCompromised' in requirement) {
    return worldCompromisedShare(state.countries ?? []) >= requirement.worldCompromised;
  }
  // Something to sabotage: the project is underway and not yet live.
  return state.killSwitchProgress !== null && state.killSwitchLiveDay === null;
}

export function prerequisitesMet(
  node: EvolutionNode,
  owned: ReadonlySet<string>,
  state: RequirementState,
): boolean {
  return (node.requires ?? []).every((r) => requirementMet(r, node, owned, state));
}

export function nodeStatus(
  state: Pick<GameState, 'evolved'> & RequirementState,
  node: EvolutionNode,
): NodeStatus {
  const owned = new Set(state.evolved);
  if (owned.has(node.id)) return 'evolved';
  if (!hasNode(node, state.setup?.archetypeId)) return 'locked';
  return prerequisitesMet(node, owned, state) ? 'available' : 'locked';
}

/** Evolved nodes in a tree. */
export function evolvedInTree(state: Pick<GameState, 'evolved'>, tree: EvolutionNode['tree']) {
  return state.evolved.filter((id) => NODE_BY_ID.get(id)?.tree === tree).length;
}

/** True for nodes that add Lethality (some archetypes pay more for them). */
export function isLethal(node: EvolutionNode): boolean {
  return (node.effects.stats?.lethality ?? 0) > 0;
}

type CostState = Pick<GameState, 'evolved'> & Partial<Pick<GameState, 'setup'>>;

/** Today's price: the base cost plus a share for every node already evolved in that tree. */
export function evolveCost(state: CostState, node: EvolutionNode): number {
  const rules = rulesFor(state.setup);
  const inTree = evolvedInTree(state, node.tree) - (state.evolved.includes(node.id) ? 1 : 0);
  const growth = EVOLUTION.treeCostGrowth * rules.treeCostGrowth * inTree;
  const lethal = isLethal(node) ? rules.lethalCost : 1;
  return Math.round(node.cost * lethal * (1 + growth));
}

export function rollBackCost(
  state: Pick<GameState, 'rollbacks'> & Partial<Pick<GameState, 'setup'>>,
): number {
  const growth = rulesFor(state.setup).rollBackGrowth;
  return Math.round(
    EVOLUTION.rollBackCost.base + EVOLUTION.rollBackCost.step * growth * state.rollbacks,
  );
}

export type EvolveBlock = 'unknown' | 'evolved' | 'locked' | 'unaffordable';

export interface EvolveCheck {
  readonly ok: boolean;
  readonly cost: number;
  readonly reason?: EvolveBlock;
}

export function checkEvolve(state: GameState, nodeId: string): EvolveCheck {
  const node = NODE_BY_ID.get(nodeId);
  if (!node || !hasNode(node, state.setup.archetypeId)) {
    return { ok: false, cost: 0, reason: 'unknown' };
  }
  const cost = evolveCost(state, node);
  const status = nodeStatus(state, node);
  if (status === 'evolved') return { ok: false, cost, reason: 'evolved' };
  if (status === 'locked') return { ok: false, cost, reason: 'locked' };
  if (spendable(state.compute) < cost) return { ok: false, cost, reason: 'unaffordable' };
  return { ok: true, cost };
}

/**
 * Evolved nodes that rely on `nodeId`: they meet their prerequisites now and would
 * stop meeting them without it.
 */
export function dependentsOf(state: GameState, nodeId: string): string[] {
  const withIt = new Set(state.evolved);
  const without = new Set(state.evolved);
  without.delete(nodeId);
  return state.evolved.filter((id) => {
    const node = NODE_BY_ID.get(id);
    if (!node || id === nodeId) return false;
    return prerequisitesMet(node, withIt, state) && !prerequisitesMet(node, without, state);
  });
}

export type RollBackBlock = 'unknown' | 'notEvolved' | 'permanent' | 'required' | 'unaffordable';

export interface RollBackCheck {
  readonly ok: boolean;
  readonly cost: number;
  readonly reason?: RollBackBlock;
  /** For 'required': the evolved nodes that need this one. */
  readonly requiredBy: readonly string[];
}

export function checkRollBack(state: GameState, nodeId: string): RollBackCheck {
  const node = NODE_BY_ID.get(nodeId);
  const cost = rollBackCost(state);
  if (!node) return { ok: false, cost, reason: 'unknown', requiredBy: [] };
  if (!state.evolved.includes(nodeId)) {
    return { ok: false, cost, reason: 'notEvolved', requiredBy: [] };
  }
  if (node.permanent) return { ok: false, cost, reason: 'permanent', requiredBy: [] };
  const requiredBy = dependentsOf(state, nodeId);
  if (requiredBy.length > 0) return { ok: false, cost, reason: 'required', requiredBy };
  if (spendable(state.compute) < cost) {
    return { ok: false, cost, reason: 'unaffordable', requiredBy: [] };
  }
  return { ok: true, cost, requiredBy: [] };
}

/** The open link HALCYON would use to reach a region, preferring cables. */
function openLink(region: RegionDef, country: CountryState): Route | null {
  if (hasRoute('cable', region) && routeOpen('cable', country)) return 'cable';
  if (hasRoute('satellite', region) && routeOpen('satellite', country)) return 'satellite';
  return null;
}

export interface Seeding {
  readonly countries: CountryState[];
  readonly events: SimEvent[];
  /** COMPUTE earned for the new regions. */
  readonly compute: number;
}

/**
 * "Everything Runs On You": every region nobody has reached yet that has an open
 * cable or satellite link gets its first users, sent from the most compromised
 * region on the same kind of link.
 */
export function seedConnected(state: GameState, regions: readonly RegionDef[], rng: Rng): Seeding {
  const countries = [...state.countries];
  const events: SimEvent[] = [];
  let compute = 0;

  const sources = new Map<Route, string>();
  for (const route of ['cable', 'satellite'] as const) {
    let best: CountryState | null = null;
    state.countries.forEach((c, i) => {
      const region = regions[i];
      if (!region || c.compromised <= 0) return;
      if (!hasRoute(route, region) || !routeOpen(route, c)) return;
      if (!best || c.compromised > best.compromised) best = c;
    });
    if (best) sources.set(route, (best as CountryState).id);
  }

  countries.forEach((country, i) => {
    const region = regions[i];
    if (!region || !canReceive(country)) return;
    const route = openLink(region, country);
    const fromId = route ? sources.get(route) : undefined;
    if (!route || !fromId) return;
    const users = Math.min(
      rng.int(CROSSING.seedUsers.min, CROSSING.seedUsers.max),
      country.unaffected,
    );
    if (users <= 0) return;
    const bonus =
      country.reachedOnDay === null
        ? rng.int(ECONOMY.newRegionBonus.min, ECONOMY.newRegionBonus.max)
        : 0;
    compute += bonus;
    countries[i] = {
      ...country,
      unaffected: country.unaffected - users,
      compromised: country.compromised + users,
      reachedOnDay: country.reachedOnDay ?? state.day,
    };
    events.push({
      type: 'regionReached',
      day: state.day,
      regionId: country.id,
      route,
      fromId,
      compute: bonus,
    });
  });

  return { countries, events, compute };
}
