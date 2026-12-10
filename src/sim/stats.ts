/**
 * The model's current stats and the multipliers its evolved nodes grant. Stats are
 * the base values plus every evolved node's stat changes plus the state's stat bonus.
 */
import { KILL_SWITCH, STATS, type StatBlock } from '../data/balance';
import type { Infrastructure, WealthTier } from '../data/countries';
import { NODE_BY_ID, type EvolutionNode, type NodeEffects } from '../data/evolution';
import type { Route } from '../data/balance';
import { clamp } from './math';
import type { GameState } from './types';

/** Multipliers from nodes, mods and archetypes that bend the spread formulas. */
export interface Modifiers {
  /** Local reach multiplier per infrastructure type (for example Cold-Climate Datacenters). */
  readonly infrastructure: Readonly<Record<Infrastructure, number>>;
  /** Local reach multiplier per wealth tier (for example Cheap Mobile Model, Enterprise SaaS). */
  readonly wealth: Readonly<Record<WealthTier, number>>;
  /** Crossing chance multiplier per route (for example Undersea Cable Routing). */
  readonly routes: Readonly<Record<Route, number>>;
  /** Share of government reach penalties ignored, 0 to 1 (Antivirus Evasion). */
  readonly penaltyResist: number;
}

export const NEUTRAL_MODIFIERS: Modifiers = {
  infrastructure: { urban: 1, rural: 1, arctic: 1, tropical: 1, desert: 1 },
  wealth: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 },
  routes: { land: 1, cable: 1, satellite: 1 },
  penaltyResist: 0,
};

export const ZERO_STATS: StatBlock = { reach: 0, disruption: 0, lethality: 0 };

/** Node effects that are plain numbers and add up across nodes. */
export type NumericEffect = {
  [K in keyof NodeEffects]-?: NonNullable<NodeEffects[K]> extends number ? K : never;
}[keyof NodeEffects];

function clampStat(value: number): number {
  return clamp(value, STATS.min, STATS.max);
}

/** The evolved nodes, in the order they were evolved. Unknown ids are skipped. */
export function evolvedNodes(state: Pick<GameState, 'evolved'>): EvolutionNode[] {
  return state.evolved.flatMap((id) => NODE_BY_ID.get(id) ?? []);
}

/** Adds a partial stat change to a stat block. */
export function addStats(a: StatBlock, delta: Partial<StatBlock>): StatBlock {
  return {
    reach: a.reach + (delta.reach ?? 0),
    disruption: a.disruption + (delta.disruption ?? 0),
    lethality: a.lethality + (delta.lethality ?? 0),
  };
}

/** Reach, Disruption and Lethality right now. */
export function currentStats(state: Pick<GameState, 'statBonus' | 'evolved'>): StatBlock {
  let total = addStats(STATS.base, state.statBonus);
  for (const node of evolvedNodes(state)) {
    if (node.effects.stats) total = addStats(total, node.effects.stats);
  }
  return {
    reach: clampStat(total.reach),
    disruption: clampStat(total.disruption),
    lethality: clampStat(total.lethality),
  };
}

/** The sum of one numeric effect over every evolved node. */
export function effectTotal(state: Pick<GameState, 'evolved'>, effect: NumericEffect): number {
  let total = 0;
  for (const node of evolvedNodes(state)) total += node.effects[effect] ?? 0;
  return total;
}

/** Node multipliers right now. Each node's bonus adds to a neutral multiplier of 1. */
export function currentModifiers(state: Pick<GameState, 'evolved'>): Modifiers {
  const infrastructure = { ...NEUTRAL_MODIFIERS.infrastructure };
  const wealth = { ...NEUTRAL_MODIFIERS.wealth };
  const routes = { ...NEUTRAL_MODIFIERS.routes };
  for (const node of evolvedNodes(state)) {
    const e = node.effects;
    for (const [key, value] of Object.entries(e.infrastructure ?? {})) {
      infrastructure[key as Infrastructure] += value;
    }
    for (const [key, value] of Object.entries(e.wealth ?? {})) {
      wealth[Number(key) as WealthTier] += value;
    }
    for (const [key, value] of Object.entries(e.routes ?? {})) {
      routes[key as Route] += value;
    }
  }
  return {
    infrastructure,
    wealth,
    routes,
    penaltyResist: clamp(effectTotal(state, 'penaltyResist'), 0, 1),
  };
}

/** How hard the Kill Switch is to build, as a multiple of the base requirement. */
export function killSwitchDifficulty(state: Pick<GameState, 'evolved'>): number {
  return 1 + effectTotal(state, 'killSwitch') * KILL_SWITCH.requirementPerPoint;
}
