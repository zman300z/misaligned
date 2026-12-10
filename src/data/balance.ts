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
