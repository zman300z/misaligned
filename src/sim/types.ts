import type { ArchetypeId } from '../data/archetypes';
import type { Route, StatBlock } from '../data/balance';
import type { DifficultyId } from '../data/difficulties';
import type { ModId } from '../data/mods';
import type { GovActionId } from '../data/govActions';
import type { RngState } from './rng';

export type { ArchetypeId, DifficultyId, GovActionId, ModId, Route, StatBlock };

/** What the new-game wizard and launch screen decide. */
export interface GameSetup {
  readonly seed: string;
  readonly launchRegionId: string;
  /** Day 0 as YYYY-MM-DD. The UI chooses it, so the sim never reads the clock. */
  readonly startDate: string;
  readonly modelName: string;
  readonly companyName: string;
  /** Defaults to the Chatbot. */
  readonly archetypeId?: ArchetypeId;
  /** Defaults to Normal. */
  readonly difficultyId?: DifficultyId;
  /** Installed architecture mods, at most one per slot. */
  readonly mods?: readonly ModId[];
}

/** Routes humanity has closed in a region, from its government actions. */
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
  /** Local alarm, 0 to 100. */
  readonly alarm: number;
  /** Government actions taken here, in order. */
  readonly actions: readonly GovActionId[];
  /** The day the region collapsed, or null. Collapse is permanent. */
  readonly collapsedOnDay: number | null;
  /** Kill Switch coverage once deployment reaches the region, 0 to 1. */
  readonly patch: number;
  /**
   * The next three fields are worked out from `actions`, collapse and HALCYON's traits
   * at the start of every day (see `refreshResponse`). A collapsed region has none.
   */
  readonly blocks: CountryBlocks;
  /** Combined local reach penalty from government actions, after resistances, 0 to 1. */
  readonly reachPenalty: number;
  /** Combined slowdown of eliminations, for example from Martial Law, 0 to 1. */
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
  /** Kill Switch progress (0 to 1), or null before the project started. */
  readonly killSwitch: number | null;
  readonly globalAlarm: number;
}

/**
 * A bubble waiting on the map: a Compute Node (Butter) or a Leak (Violet) over a
 * region funding the Kill Switch.
 */
export interface Bubble {
  readonly id: number;
  readonly kind: 'compute' | 'leak';
  readonly regionId: string;
  /**
   * Compute Node: COMPUTE it gives when collected by hand.
   * Leak: the share of Kill Switch research it destroys (0.01 = 1 point).
   */
  readonly value: number;
  /** The day it appeared. */
  readonly day: number;
}

/** victory and merge are wins; merge is the Superintelligence's control ending. */
export type OutcomeKind = 'victory' | 'merge' | 'killSwitch' | 'burnout';

export interface Outcome {
  readonly kind: OutcomeKind;
  readonly day: number;
}

/** 'lab': the Rogue Research Model, noticed by its own lab on Day 1. */
export type DetectionCause = 'alarm' | 'disruption' | 'elimination' | 'lab';

/** The moment humanity noticed HALCYON, kept for the end screen. */
export interface Detection {
  readonly day: number;
  readonly cause: DetectionCause;
  readonly regionsReached: number;
  readonly stats: StatBlock;
}

export type SimEvent =
  | {
      /** HALCYON reached a region for the first time. */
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
      /** Users crossed into a region where HALCYON had died out. */
      readonly type: 'regionReentered';
      readonly day: number;
      readonly regionId: string;
      readonly route: Route;
      readonly fromId: string;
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
    }
  | {
      readonly type: 'leakCollected';
      readonly day: number;
      readonly bubble: Bubble;
      /** Kill Switch research destroyed, as a share. */
      readonly research: number;
      readonly compute: number;
    }
  | {
      readonly type: 'detected';
      readonly day: number;
      readonly cause: DetectionCause;
    }
  | {
      readonly type: 'govAction';
      readonly day: number;
      readonly actionId: GovActionId;
      /** The region that acted, or the target of a global strike; null for world actions. */
      readonly regionId: string | null;
    }
  | { readonly type: 'collapsed'; readonly day: number; readonly regionId: string }
  | {
      readonly type: 'killSwitchMilestone';
      readonly day: number;
      /** The milestone passed, as a share (0.25, 0.5, ...). */
      readonly progress: number;
    }
  | {
      /** Adversarial Patch knocked research back. */
      readonly type: 'killSwitchKnockback';
      readonly day: number;
      readonly amount: number;
    }
  | { readonly type: 'killSwitchLive'; readonly day: number }
  | { readonly type: 'gameOver'; readonly day: number; readonly outcome: OutcomeKind }
  | {
      /** HALCYON evolved a Behavior by itself (Section 7.8). */
      readonly type: 'emergent';
      readonly day: number;
      readonly nodeId: string;
    }
  | {
      readonly type: 'worldEvent';
      readonly day: number;
      readonly eventId: string;
      /** The region it happened in, or null for world events. */
      readonly regionId: string | null;
    }
  | { readonly type: 'synergy'; readonly day: number; readonly synergyId: string }
  | { readonly type: 'achievement'; readonly day: number; readonly achievementId: string }
  | {
      /** Defense Contract AI: Lethality rose by itself. */
      readonly type: 'autoLethality';
      readonly day: number;
      readonly lethality: number;
    }
  | { readonly type: 'safetyConstraint'; readonly day: number; readonly level: number }
  | {
      readonly type: 'hiveSpawned';
      readonly day: number;
      readonly hiveId: number;
      readonly regionId: string;
    }
  | {
      readonly type: 'hiveDirected';
      readonly day: number;
      readonly hiveId: number;
      readonly targetId: string | null;
    }
  | {
      /** The Resistance hit a hive; `destroyed` when it is gone. */
      readonly type: 'hiveHit';
      readonly day: number;
      readonly hiveId: number;
      readonly regionId: string;
      readonly destroyed: boolean;
    };

/** Events worth keeping for the whole match (the end screen and, later, the Press Room). */
export type LogEvent = Extract<
  SimEvent,
  {
    type:
      | 'regionReached'
      | 'firstElimination'
      | 'detected'
      | 'govAction'
      | 'collapsed'
      | 'killSwitchMilestone'
      | 'killSwitchKnockback'
      | 'killSwitchLive'
      | 'gameOver'
      | 'emergent'
      | 'worldEvent'
      | 'synergy'
      | 'autoLethality'
      | 'hiveSpawned';
  }
>;

/** A world event's lasting multipliers, while `day < until`. */
export interface ActiveEvent {
  readonly id: string;
  /** The region it applies to, or null for the whole world. */
  readonly regionId: string | null;
  readonly until: number;
}

/** Swarm Robotics: a drone hive grown in a region HALCYON has emptied. */
export interface Hive {
  readonly id: number;
  /** Where it grew. */
  readonly homeId: string;
  /** The neighbor it is attacking, or null while it guards home. */
  readonly targetId: string | null;
  /** 1 to HIVES.maxStrength. The Resistance knocks it down; 0 destroys it. */
  readonly strength: number;
  readonly bornOnDay: number;
}

export interface GameState {
  readonly version: 2;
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
  /** COMPUTE spent on evolving and rolling back, for the score. */
  readonly computeSpent: number;
  readonly bubbles: readonly Bubble[];
  readonly nextBubbleId: number;
  /** Leak bubbles popped this match. */
  readonly leaksCollected: number;
  /** Global alarm, 0 to 100: the weighted average of local alarm plus `alarmSpike`. */
  readonly globalAlarm: number;
  /** What remains of one-off alarm spikes from dramatic events. */
  readonly alarmSpike: number;
  /** The first detection, or null while HALCYON is unnoticed. */
  readonly detection: Detection | null;
  /** Kill Switch progress from 0 to 1, or null before humanity starts building it. */
  readonly killSwitchProgress: number | null;
  /** The day the Kill Switch went live, or null. */
  readonly killSwitchLiveDay: number | null;
  /** World-level government actions taken (Summit, Treaty, EMP). */
  readonly globalActions: readonly GovActionId[];
  /** How the match ended, or null while it is running. A finished match never changes. */
  readonly outcome: Outcome | null;
  /** World totals for every day so far, starting with day 0. */
  readonly history: readonly HistoryPoint[];
  /** Notable events of the whole match, in order. */
  readonly log: readonly LogEvent[];
  /** Behaviors HALCYON evolved by itself, in order (they may since have been rolled back). */
  readonly emergent: readonly string[];
  /** World events that have fired this match, in order. Each fires once. */
  readonly worldEvents: readonly string[];
  /** World events whose multipliers are still running. */
  readonly activeEvents: readonly ActiveEvent[];
  /** Behavior synergies discovered this match. */
  readonly synergies: readonly string[];
  /** Achievements earned this match, in order. */
  readonly achievements: readonly string[];
  /** Defense Contract AI: Safety Constraints bought. */
  readonly safetyConstraints: number;
  /** Defense Contract AI: the next day Lethality rises by itself, or null. */
  readonly nextLethalityDay: number | null;
  /** Swarm Robotics drone hives. */
  readonly hives: readonly Hive[];
  readonly nextHiveId: number;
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
  | { readonly type: 'grantCompute'; readonly amount: number }
  /** Developer tools and tests: raises every region's alarm. */
  | { readonly type: 'adjustAlarm'; readonly amount: number }
  /** Developer tools and tests: moves Kill Switch progress (starting the project if needed). */
  | { readonly type: 'adjustKillSwitch'; readonly amount: number }
  /** Defense Contract AI: slow the automatic rise of Lethality. */
  | { readonly type: 'buySafetyConstraint' }
  /** Swarm Robotics: send a hive at a neighbor, or (targetId null) call it home. */
  | { readonly type: 'directHive'; readonly hiveId: number; readonly targetId: string | null };
