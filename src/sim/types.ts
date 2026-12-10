import type { Route, StatBlock } from '../data/balance';
import type { RngState } from './rng';

export type { Route, StatBlock };

/** What the new-game wizard and launch screen decide. */
export interface GameSetup {
  readonly seed: string;
  readonly launchRegionId: string;
  /** Day 0 as YYYY-MM-DD. The UI chooses it, so the sim never reads the clock. */
  readonly startDate: string;
  readonly modelName: string;
  readonly companyName: string;
}

/** Routes humanity has closed in a region (set by government actions from M4). */
export interface CountryBlocks {
  /** National Air-Gap: no land or regional spread in or out. */
  readonly airGapped: boolean;
  /** Undersea Cables Cut: no cable spread in or out. */
  readonly cablesCut: boolean;
  /** Satellite Uplinks Blocked: no satellite spread in or out. */
  readonly satelliteBlocked: boolean;
}

/**
 * One region's people. `unaffected + compromised + eliminated` always equals
 * `population`, and every count is a whole number.
 */
export interface CountryState {
  readonly id: string;
  /** Population at the start of the match. */
  readonly population: number;
  readonly unaffected: number;
  readonly compromised: number;
  readonly eliminated: number;
  /** The day HALCYON first reached this region, or null. */
  readonly reachedOnDay: number | null;
  readonly blocks: CountryBlocks;
  /** Combined local reach penalty from government actions, 0 to 1 (M4). */
  readonly reachPenalty: number;
  /** Combined slowdown of eliminations, for example from Martial Law, 0 to 1 (M4). */
  readonly lethalityPenalty: number;
}

/** World totals at the end of a day, for the population bar and graphs. */
export interface HistoryPoint {
  readonly day: number;
  readonly unaffected: number;
  readonly compromised: number;
  readonly eliminated: number;
  readonly regionsReached: number;
  /** COMPUTE earned so far this match, from every source. */
  readonly computeEarned: number;
}

/** A Compute Node bubble waiting on the map. Leak bubbles join in M4. */
export interface Bubble {
  readonly id: number;
  readonly kind: 'compute';
  readonly regionId: string;
  /** COMPUTE it gives when collected by hand. */
  readonly value: number;
  /** The day it appeared. */
  readonly day: number;
}

export type SimEvent =
  | {
      readonly type: 'regionReached';
      readonly day: number;
      readonly regionId: string;
      /** How HALCYON got in. 'launch' is the launch market on day 0. */
      readonly route: Route | 'launch';
      readonly fromId: string | null;
      /** COMPUTE earned for reaching a new region (0 for the launch market). */
      readonly compute: number;
    }
  | {
      readonly type: 'firstElimination';
      readonly day: number;
      readonly regionId: string;
    }
  | { readonly type: 'evolved'; readonly day: number; readonly nodeId: string }
  | { readonly type: 'rolledBack'; readonly day: number; readonly nodeId: string }
  | {
      readonly type: 'bubbleCollected';
      readonly day: number;
      readonly bubble: Bubble;
      /** COMPUTE actually gained. */
      readonly amount: number;
      readonly auto: boolean;
    };

export interface GameState {
  readonly version: 1;
  readonly setup: GameSetup;
  /** RNG position, so a match can be resumed and replayed exactly. */
  readonly rng: RngState;
  /** Days elapsed. Day 0 is launch day. */
  readonly day: number;
  /**
   * Stat changes from outside the trait trees: developer tools now, archetype
   * rules later. Added on top of the base stats.
   */
  readonly statBonus: StatBlock;
  /** One entry per region, in the same order as REGIONS. */
  readonly countries: readonly CountryState[];
  /** COMPUTE in the bank. Fractional; the UI shows whole units. */
  readonly compute: number;
  /** COMPUTE earned so far, for stats and graphs. */
  readonly computeEarned: number;
  /** Evolved node ids, in the order they were evolved. */
  readonly evolved: readonly string[];
  /** How many times a node has been rolled back; each roll back costs more. */
  readonly rollbacks: number;
  /** Nodes whose one-time effect has fired, so rolling back and re-evolving can't repeat it. */
  readonly oneTimeUsed: readonly string[];
  readonly bubbles: readonly Bubble[];
  readonly nextBubbleId: number;
  /** Kill Switch progress from 0 to 1, or null before humanity starts building it (M4). */
  readonly killSwitchProgress: number | null;
  /** World totals for every day so far, starting with day 0. */
  readonly history: readonly HistoryPoint[];
  /** What happened in the most recent tick or action, for the UI to react to. */
  readonly events: readonly SimEvent[];
}

export type GameAction =
  | {
      /** Adds to the stat bonus. Used by developer tools, tests and (from M5) archetypes. */
      readonly type: 'adjustStats';
      readonly delta: Partial<StatBlock>;
    }
  | { readonly type: 'evolve'; readonly nodeId: string }
  | { readonly type: 'rollBack'; readonly nodeId: string }
  /** `auto` is set when the "Auto-collect bubbles" setting popped it, for reduced value. */
  | { readonly type: 'collectBubble'; readonly bubbleId: number; readonly auto?: boolean }
  /** The bubble timed out on screen. */
  | { readonly type: 'expireBubble'; readonly bubbleId: number }
  /** Developer tools and tests. */
  | { readonly type: 'grantCompute'; readonly amount: number };
