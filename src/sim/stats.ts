/**
 * The model's current stats and the multipliers its evolved nodes grant. Stats are
 * the base values plus every evolved node's stat changes plus the state's stat bonus.
 */
import { KILL_SWITCH, STATS, type StatBlock } from '../data/balance';
import type { Infrastructure, WealthTier } from '../data/countries';
import { NODE_BY_ID, type EvolutionNode, type NodeEffects } from '../data/evolution';
import type { Route } from '../data/balance';
import { SYNERGIES, type SynergyDef } from '../data/synergies';
import { eventModifiers, NO_EVENTS, type EventModifiers } from './eventModifiers';
import { clamp } from './math';
import { NORMAL_RULES, rulesFor, type Rules } from './rules';
import type { GameState } from './types';

/** Multipliers from nodes, mods and archetypes that bend the spread formulas. */
export interface Modifiers {
  /** Local reach multiplier per infrastructure type (for example Cold-Climate Datacenters). */
  readonly infrastructure: Readonly<Record<Infrastructure, number>>;
  /** Local reach multiplier per wealth tier (for example Cheap Mobile Model, Enterprise SaaS). */
  readonly wealth: Readonly<Record<WealthTier, number>>;
  /** Crossing chance multiplier per route (for example Undersea Cable Routing). */
  readonly routes: Readonly<Record<Route, number>>;
  /** Share of the reach penalty from Audits, Bans and ToS reviews ignored, 0 to 1 (Antivirus Evasion). */
  readonly penaltyResist: number;
  /** Share of an App Store Ban's penalty that spread gets past, 0 to 1 (Open-Sourcing the Weights). */
  readonly banBypass: number;
  /** Share of the land crossing chance kept through a National Air-Gap, 0 to 1 (Ubiquitous Assistant). */
  readonly airGapBypass: number;
  /** Share of a region's regulation ignored, 0 to 1. Also slows actions in rich regions (Regulatory Capture). */
  readonly regulationResist: number;
  /** Multiplier on how much Disruption raises alarm (Alignment Mimicry lowers it). */
  readonly disruptionAlarm: number;
  /** Extra Disruption alarm per unit of regulation (Misinformation Engine). */
  readonly regulatedAlarm: number;
  /** Multiplier on Kill Switch funding (Lobbying Network lowers it). */
  readonly killSwitchFunding: number;
  /** Share of the Kill Switch's daily deployment that fails, 0 to 1 (Distributed Backups). */
  readonly deploymentResist: number;
  /** The match's archetype, difficulty and mods. */
  readonly rules: Rules;
  /** Running world events (their route multipliers are already in `routes`). */
  readonly events: EventModifiers;
}

export const NEUTRAL_MODIFIERS: Modifiers = {
  infrastructure: { urban: 1, rural: 1, arctic: 1, tropical: 1, desert: 1 },
  wealth: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 },
  routes: { land: 1, cable: 1, satellite: 1 },
  penaltyResist: 0,
  banBypass: 0,
  airGapBypass: 0,
  regulationResist: 0,
  disruptionAlarm: 1,
  regulatedAlarm: 0,
  killSwitchFunding: 1,
  deploymentResist: 0,
  rules: NORMAL_RULES,
  events: NO_EVENTS,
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

/** Behavior synergies active right now: both of their nodes are evolved. */
export function activeSynergies(state: Pick<GameState, 'evolved'>): SynergyDef[] {
  const owned = new Set(state.evolved);
  return SYNERGIES.filter((s) => s.nodes.every((id) => owned.has(id)));
}

/** COMPUTE a day from nodes and active synergies, before the Disruption multiplier. */
export function flatIncome(state: Pick<GameState, 'evolved'>): number {
  let total = effectTotal(state, 'computePerDay');
  for (const s of activeSynergies(state)) total += s.bonus.computePerDay ?? 0;
  return total;
}

/**
 * Reach, Disruption and Lethality right now: base, plus the archetype's starting
 * stats, the stat bonus, every evolved node and every active synergy.
 */
export function currentStats(
  state: Pick<GameState, 'statBonus' | 'evolved'> & Partial<Pick<GameState, 'setup'>>,
): StatBlock {
  let total = addStats(STATS.base, state.statBonus);
  total = addStats(total, rulesFor(state.setup).startStats);
  for (const node of evolvedNodes(state)) {
    if (node.effects.stats) total = addStats(total, node.effects.stats);
  }
  for (const synergy of activeSynergies(state)) {
    if (synergy.bonus.stats) total = addStats(total, synergy.bonus.stats);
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

/**
 * Multipliers right now. Each node's bonus, and the archetype's and mods', adds to a
 * neutral multiplier of 1.
 */
export function currentModifiers(
  state: Pick<GameState, 'evolved'> & Partial<Pick<GameState, 'setup' | 'activeEvents' | 'day'>>,
): Modifiers {
  const rules = rulesFor(state.setup);
  const events = eventModifiers(state.activeEvents ?? [], state.day ?? 0);
  const infrastructure = { ...NEUTRAL_MODIFIERS.infrastructure };
  const wealth = { ...NEUTRAL_MODIFIERS.wealth };
  const routes = { ...NEUTRAL_MODIFIERS.routes };
  for (const key of Object.keys(infrastructure) as Infrastructure[]) {
    infrastructure[key] += rules.infrastructure[key];
  }
  for (const key of Object.keys(wealth).map(Number) as WealthTier[]) {
    wealth[key] = Math.max(0, wealth[key] + rules.wealth[key]);
  }
  for (const key of Object.keys(routes) as Route[]) routes[key] += rules.routes[key];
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
  for (const key of Object.keys(routes) as Route[]) routes[key] *= events.routes[key];
  const share = (effect: NumericEffect) => clamp(effectTotal(state, effect), 0, 1);
  return {
    infrastructure,
    wealth,
    routes,
    penaltyResist: share('penaltyResist'),
    banBypass: share('banBypass'),
    airGapBypass: share('airGapBypass'),
    regulationResist: clamp(effectTotal(state, 'regulationResist') + rules.regulationResist, 0, 1),
    disruptionAlarm: Math.max(0, 1 + effectTotal(state, 'disruptionAlarm')),
    regulatedAlarm: Math.max(0, effectTotal(state, 'regulatedAlarm')),
    killSwitchFunding: Math.max(0, 1 + effectTotal(state, 'killSwitchFunding')),
    deploymentResist: share('deploymentResist'),
    rules,
    events,
  };
}

/** How hard the Kill Switch is to build, as a multiple of the base requirement. */
export function killSwitchDifficulty(state: Pick<GameState, 'evolved'>): number {
  return 1 + effectTotal(state, 'killSwitch') * KILL_SWITCH.requirementPerPoint;
}
