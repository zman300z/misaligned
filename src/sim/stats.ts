/**
 * The model's current stats and the multipliers its traits grant. Until the trait
 * trees arrive in M3, stats are the base values plus the state's stat bonus, and
 * every modifier is neutral.
 */
import { STATS, type Route, type StatBlock } from '../data/balance';
import type { Infrastructure, WealthTier } from '../data/countries';
import { clamp } from './math';
import type { GameState } from './types';

/** Multipliers from traits, mods and archetypes that bend the spread formulas. */
export interface Modifiers {
  /** Local reach multiplier per infrastructure type (for example Cold-Climate Datacenters). */
  readonly infrastructure: Readonly<Record<Infrastructure, number>>;
  /** Local reach multiplier per wealth tier (for example Cheap Mobile Model, Enterprise SaaS). */
  readonly wealth: Readonly<Record<WealthTier, number>>;
  /** Crossing chance multiplier per route (for example Undersea Cable Routing). */
  readonly routes: Readonly<Record<Route, number>>;
}

export const NEUTRAL_MODIFIERS: Modifiers = {
  infrastructure: { urban: 1, rural: 1, arctic: 1, tropical: 1, desert: 1 },
  wealth: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 },
  routes: { land: 1, cable: 1, satellite: 1 },
};

export const ZERO_STATS: StatBlock = { reach: 0, disruption: 0, lethality: 0 };

function clampStat(value: number): number {
  return clamp(value, STATS.min, STATS.max);
}

/** Reach, Disruption and Lethality right now. */
export function currentStats(state: Pick<GameState, 'statBonus'>): StatBlock {
  return {
    reach: clampStat(STATS.base.reach + state.statBonus.reach),
    disruption: clampStat(STATS.base.disruption + state.statBonus.disruption),
    lethality: clampStat(STATS.base.lethality + state.statBonus.lethality),
  };
}

/** Trait and mod multipliers right now. Neutral until M3. */
export function currentModifiers(_state: GameState): Modifiers {
  return NEUTRAL_MODIFIERS;
}

/** Adds a partial stat change to a stat block. */
export function addStats(a: StatBlock, delta: Partial<StatBlock>): StatBlock {
  return {
    reach: a.reach + (delta.reach ?? 0),
    disruption: a.disruption + (delta.disruption ?? 0),
    lethality: a.lethality + (delta.lethality ?? 0),
  };
}
