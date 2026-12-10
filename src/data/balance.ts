/**
 * Every tunable number the simulation uses. Formulas in src/sim read from here and
 * never hard-code a constant. M10's balance bot tunes these values against the
 * targets in PLAN.md.
 */
import type { Infrastructure, WealthTier } from './countries';

export type GameSpeed = 1 | 2 | 3;
export type Route = 'land' | 'cable' | 'satellite';

export interface StatBlock {
  readonly reach: number;
  readonly disruption: number;
  readonly lethality: number;
}

export const TIME = {
  /** Real milliseconds per in-game day at each speed. */
  msPerDay: { 1: 2400, 2: 1200, 3: 800 } satisfies Record<GameSpeed, number>,
  /** Most days the game loop runs in one go to catch up after a stall, such as a hidden tab. */
  maxCatchUpDays: 2,
  /** The story's year. A match starts on today's month and day in this year. */
  startYear: 2031,
} as const;

export const STATS = {
  /** Stats a model has before any traits. Archetypes adjust these from M5. */
  base: { reach: 10, disruption: 0, lethality: 0 } satisfies StatBlock,
  /** Every stat is clamped to this range. */
  min: 0,
  max: 120,
} as const;

export const LAUNCH = {
  /** Users in the launch market on day 0. */
  seedUsers: 1,
  /** For this many days the launch market grows at least `floorRate` a day... */
  floorDays: 10,
  /** ...so a run can't fizzle out before it starts. */
  floorRate: 0.45,
} as const;

/** Section 7.1: spread inside a region. */
export const SPREAD = {
  /** New users per existing user per day, per point of local reach, at full susceptibility. */
  base: 0.012,
  /** Standard deviation of the day-to-day multiplicative noise on growth. */
  noise: 0.12,
  /** connectivityMod = floor + (1 - floor) × connectivity, so offline regions still trickle. */
  connectivityFloor: 0.25,
  /** How easily each kind of place adopts a new app, before traits. */
  infrastructure: {
    urban: 1.15,
    rural: 0.8,
    arctic: 0.65,
    tropical: 0.85,
    desert: 0.75,
  } satisfies Record<Infrastructure, number>,
  /** Richer regions buy more devices and subscriptions, before traits. */
  wealth: { 1: 0.8, 2: 0.9, 3: 1, 4: 1.06, 5: 1.1 } satisfies Record<WealthTier, number>,
  /** Government actions can cut local reach by at most this much (M4). */
  maxActionsPenalty: 0.95,
} as const;

/** Section 7.2: spread between regions. */
export const CROSSING = {
  /**
   * Daily chance per route at full pressure. Pressure is the square root of the
   * source region's compromised share, so a foothold already leaks a little.
   */
  chance: { land: 0.2, cable: 0.06, satellite: 0.04 } satisfies Record<Route, number>,
  /** Users planted in a region when a crossing succeeds. */
  seedUsers: { min: 1, max: 4 },
  /**
   * Cable and satellite targets are weighted by
   * `(targetWeightFloor + connectivity) × √(population / targetPopulationUnit)`,
   * so links favor big, connected markets and small remote places tend to fall last.
   */
  targetWeightFloor: 0.5,
  targetPopulationUnit: 1_000_000,
} as const;

/** Section 7.3: eliminations. */
export const ELIMINATION = {
  /** Share of compromised people eliminated per day, per point of Lethality. */
  base: 0.002,
} as const;

/** Section 7.7: the COMPUTE economy. */
export const ECONOMY = {
  /** COMPUTE in the bank on launch day, enough for the first cheap Behavior. */
  startingCompute: 4,
  /** Passive income per day = perLog × log10(1 + world compromised), so it never explodes. */
  passivePerLog: 0.04,
  /** Extra passive income per data center, scaled by the share of its region compromised. */
  dataCenterRate: 0.003,
  /** All passive income and the bubble spawn rate are multiplied by 1 + Disruption × this. */
  disruptionIncome: 0.01,
  /** COMPUTE granted the first time HALCYON reaches a new region (whole numbers). */
  newRegionBonus: { min: 2, max: 4 },
} as const;

/** Compute Node bubbles (Butter) that pop up on compromised regions. */
export const BUBBLES = {
  /** Daily chance a new bubble appears, before the Disruption multiplier. */
  spawnChance: 0.16,
  /** No new bubble while this many are waiting. */
  maxActive: 3,
  /** COMPUTE in a bubble (whole numbers). */
  value: { min: 1, max: 3 },
  /** The first bubble always appears in the launch market on this day. */
  firstBubbleDay: 3,
  /** Regions are picked weighted by √compromised × (1 + dataCenters × this). */
  dataCenterWeight: 0.25,
  /** A bubble vanishes after this much unpaused real time on screen. */
  lifetimeMs: 8000,
  /** Fallback for headless play: the sim removes a bubble after this many days. */
  maxAgeDays: 10,
  /** With "Auto-collect bubbles" on, a bubble pops itself after this long... */
  autoCollectDelayMs: 900,
  /** ...and gives this share of its value. */
  autoCollectShare: 0.5,
} as const;

/** Section 4.5: evolving and rolling back nodes. */
export const EVOLUTION = {
  /** Each node already evolved in a tree raises that tree's costs by this share of base cost. */
  treeCostGrowth: 0.05,
  /** Rolling back costs base + step × rollbacks so far. Nothing is refunded. */
  rollBackCost: { base: 3, step: 2 },
} as const;

/** Section 7.5: the Kill Switch. Research arrives in M4; difficulty is shown from M3. */
export const KILL_SWITCH = {
  /** Each point of "KS" on a node raises the research requirement by this share of the base. */
  requirementPerPoint: 0.05,
} as const;
