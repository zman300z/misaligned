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
  /**
   * Eliminations speed up as a region empties: the share is multiplied by
   * 1 + lastStand × (eliminated share). Without this the last few percent drag on for months.
   */
  lastStand: 3,
  /** Once Lethality is on, at least this many people per point of Lethality go each day. */
  floorPerLethality: 20,
} as const;

/** Section 7.7: the COMPUTE economy. */
export const ECONOMY = {
  /** COMPUTE in the bank on launch day, enough for the first cheap Behavior. */
  startingCompute: 4,
  /**
   * A flat trickle while HALCYON has any users at all, so early income is visible
   * even before the user count means much (playtest: Day 67 looked like 0 income).
   */
  subscriptionsPerDay: 0.12,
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

/** Section 7.4: local and global alarm, 0 to 100. */
export const ALARM = {
  max: 100,
  /**
   * Each day a region's alarm moves toward its target: by `riseRate` of the gap when
   * the target is higher, by `fallRate` when it is lower. People panic fast and forget slowly.
   */
  riseRate: 0.1,
  fallRate: 0.01,
  /** Target from simply being everywhere (footprint 1): a hugely popular app gets talked about. */
  presence: 6,
  /** Target per point of Disruption, scaled by √footprint and the regulation factor. */
  disruption: 0.9,
  /** Disruption alarm × (regulationFloor + regulation): strict regions notice sooner. */
  regulationFloor: 0.5,
  /** Target per point of Lethality, scaled by √footprint. */
  lethality: 6,
  /** Target from the share of the region already eliminated. */
  eliminated: 150,
  /** A region's target is at least this share of its most alarmed land neighbor's alarm... */
  neighborShare: 0.5,
  /** ...and at least this share of global alarm, reached or not. */
  globalShare: 0.6,
  /** Global alarm averages local alarm, weighted by living people × this per wealth tier. */
  wealthWeight: { 1: 0.6, 2: 0.8, 3: 1, 4: 1.3, 5: 1.6 } satisfies Record<WealthTier, number>,
  /** One-off additions to global alarm, which then fade by `spikeDecay` of their size a day. */
  spikes: { detection: 5, firstElimination: 12, collapse: 4 },
  spikeDecay: 0.05,
} as const;

/** Section 7.4: the first detection, which starts the Kill Switch project. */
export const DETECTION = {
  /** Detected once global alarm reaches this... */
  globalAlarm: 12,
  /** ...or Disruption reaches this, or anyone is eliminated. */
  disruption: 20,
} as const;

/** Section 7.5: the Kill Switch. */
export const KILL_SWITCH = {
  /** Each point of "KS" on a node raises the research requirement by this share of the base. */
  requirementPerPoint: 0.05,
  /** Research points needed before Capabilities, difficulty and panic. */
  requirement: 2000,
  /** A region funds the project once its local alarm reaches this, or it hosts Kill Switch labs. */
  fundingAlarm: 15,
  /** Regions this rich (or richer) fund the project from the day it starts. */
  richFunderWealth: 4,
  /** Funding of a funding region: base + local × alarm/100 + global × globalAlarm/100. */
  funding: { base: 0.15, local: 0.6, global: 0.5 },
  /** Funding × (1 + Disruption × this): visible disruption makes the project urgent. */
  disruptionFunding: 0.005,
  /** Research per unit of funding, by wealth tier. */
  wealthWeight: { 1: 0.15, 2: 0.4, 3: 1, 4: 2, 5: 3.2 } satisfies Record<WealthTier, number>,
  /** Research × (1 + dataCenters × dataCenter + labs × lab). Seized data centers count as labs. */
  dataCenterBonus: 0.08,
  labBonus: 0.5,
  /** A region's research × (1 − eliminated share) ^ this. Collapsed regions do none. */
  functioningExponent: 2,
  /** Requirement × (1 + panic × world eliminated share): mass deaths disrupt coordination. */
  panic: 0.5,
  /** Progress points announced on the way, as shares. */
  milestones: [0.25, 0.5, 0.75, 0.9],
  /** Days after the Kill Switch goes live before deployment starts in a region, by wealth tier. */
  deployDelayDays: { 1: 22, 2: 15, 3: 9, 4: 4, 5: 0 } satisfies Record<WealthTier, number>,
  /** Collapsed regions are patched last, by aid teams. */
  collapsedDelayDays: 40,
  /** Patch coverage grows by this much a day once deployment starts (to 1)... */
  patchGrowth: 0.1,
  /** ...or this much in a collapsed region. */
  collapsedPatchGrowth: 0.03,
  /**
   * At full coverage, this share of a region's compromised people returns to unaffected
   * each day, and new spread there is blocked by the coverage share.
   */
  deployRate: 0.12,
  /** Deployment rate × (1 + this × days deployed in the region): it gets better at it. */
  deployAcceleration: 0.05,
  /** At least this many people a day (× coverage) once deployed, to clear the last few. */
  deployFloor: 1000,
} as const;

/** Section 8: how often regions consider government actions. */
export const RESPONSE = {
  /** Each region checks every this many days, staggered so they don't all act at once. */
  checkDays: 3,
  /** Chance per check of taking the next action whose trigger is met... */
  chance: 0.5,
  /** ...× (regulationFloor + effective regulation). Regulatory Capture lowers regulation. */
  regulationFloor: 0.5,
} as const;

/** Section 7.6: collapse. */
export const COLLAPSE = {
  /** A region collapses once this share of its people is eliminated... */
  eliminatedShare: 0.7,
  /** ...or fewer than this many people are left alive after eliminations began. */
  minAlive: 1000,
} as const;

/** Leak bubbles (Violet): click to destroy some Kill Switch research. */
export const LEAKS = {
  /** Daily chance a leak appears while research is underway... */
  spawnChance: 0.1,
  /** ...plus this per region under Mandatory Model Audits. */
  auditChance: 0.02,
  maxActive: 2,
  /** Research destroyed, as a share of the whole project (0.01 = 1 point). */
  research: { min: 0.005, max: 0.02 },
  /** COMPUTE for popping one. */
  compute: 1,
} as const;

/** Section 18: scoring a win. */
export const SCORE = {
  baseWin: 10_000,
  /** Speed bonus: perDay × days under referenceDays. */
  speed: { referenceDays: 600, perDay: 15 },
  /** Per Kill Switch point left unbuilt at the win. */
  killSwitchPerPoint: 50,
  /** Efficiency bonus: max × (1 − COMPUTE spent / budget), never below 0. */
  efficiency: { max: 2000, budget: 800 },
  /**
   * Lowest score for each medal, before the difficulty multiplier (difficulties.ts), so
   * the thresholds scale with difficulty. Any win earns at least Bronze.
   */
  medals: { bronze: 0, silver: 14_000, gold: 17_000, platinum: 20_000 },
} as const;

/** Section 7.8: Emergent Behaviors, the model learning things nobody asked for. */
export const EMERGENT = {
  /** Daily chance before the archetype, mods and Training Freeze. */
  dailyChance: 0.006,
  /** No emergent behaviors in the first days. */
  graceDays: 10,
  /** Weight of a candidate node: 1 / cost ^ this (cheap ones are likelier). */
  costExponent: 1.5,
  /** Extra weight multiplier for nodes that add Lethality: deadly ones are rare. */
  lethalWeight: 0.15,
} as const;

/** Section 13.1: world events. */
export const WORLD_EVENTS = {
  /** No events before this day. */
  firstDay: 12,
  /** Daily chance of an event once the gap has passed. */
  dailyChance: 0.06,
  /** Days between events, at least. */
  minGap: 9,
} as const;

/** Section 10: Swarm Robotics drone hives and the Resistance that hunts them. */
export const HIVES = {
  /** A hive grows in a region once this share of its people is dead... */
  spawnShare: 0.12,
  /** ...as long as fewer than this many hives exist. */
  max: 8,
  /** New hives start this strong. */
  strength: 3,
  maxStrength: 5,
  /** A hive at home regains one strength every this many days. */
  regrowDays: 12,
  /** An attacking hive compromises this share of the target's unaffected people a day... */
  convertShare: 0.012,
  /** ...and kills this share of the target's living people a day, × strength / max. */
  killShare: 0.004,
  /** Local alarm added to the target each day of an attack. */
  alarmPerDay: 1.5,
  /** Daily chance the Resistance hits a hive: base + perAlarm × local alarm / 100. */
  resistance: { base: 0.01, perAlarm: 0.06 },
  /** The Resistance only forms where local alarm is at least this. */
  resistanceAlarm: 30,
} as const;

/**
 * Section 2 and 14.3: story Acts and Decay Stages. The stage is the highest of the
 * Act's stage, the Lethality stage and the death-toll stage, and never goes back down
 * during a match.
 */
/** Section 1.5, Act III: Dr. Ansel's memo leaks at the first detection. */
export const MEMO = {
  /** Extra global alarm when it leaks ... */
  baseSpike: 3,
  /** ... plus this much per point of global alarm at the time, so a loud world hears it louder. */
  perAlarm: 0.08,
  /** With this node evolved the press dismisses the memo as "a disgruntled employee": no spike. */
  dismissedBy: 'alignment-mimicry',
} as const;

export const DECAY = {
  /** Act II (Hypergrowth) starts once HALCYON has been in this many regions. */
  hypergrowthRegions: 5,
  /** Act V (Quiet) starts once the living are below this share of the start. */
  quietLiving: 0.1,
  /** Decay Stage for each Act, I to V. */
  actStage: [1, 2, 3, 4, 5],
  /** Lethality at or above each value raises the stage to at least 3, 4. */
  lethalityStage: [
    { lethality: 8, stage: 3 },
    { lethality: 20, stage: 4 },
  ],
  /** Dead share of the world at or above each value raises the stage. */
  deadStage: [
    { share: 0.001, stage: 4 },
    { share: 0.6, stage: 5 },
  ],
  /** How long the "Update installing…" transition runs between stages. */
  transitionMs: 2600,
} as const;

/**
 * Addendum section 4: Unease, from 0 to 1. Every eerie effect scales with it.
 * base + perStage × (stage − 1) + alarm × globalAlarm/100 + dead × dead share.
 */
export const UNEASE = {
  base: 0.1,
  perStage: 0.14,
  alarm: 0.2,
  dead: 0.25,
} as const;

/**
 * Addendum section 4: the eerie layer. Each effect's strength is base + unease × Unease,
 * then multiplied by the "Eerie effects" setting (Off 0, Subtle 0.45, Full 1).
 */
export const EERIE = {
  /** A UI element flickers like a failing bulb. Chance per second. */
  flicker: { base: 1 / 45, unease: 1 / 8, durationMs: 900 },
  /** Text swaps to something wrong for a few frames, at most once per gap. */
  subliminal: {
    minGapMs: 150_000,
    checkMs: 5_000,
    base: 0.04,
    unease: 0.2,
    minFrames: 1,
    maxFrames: 3,
  },
  /** Chance a region tooltip gets one extra line in HALCYON's voice. */
  whisper: { base: 0.05, unease: 0.3 },
  /** Film grain and paper noise opacity. */
  grain: { base: 0.035, unease: 0.13 },
  /** Darkening at the screen edges. */
  vignette: { base: 0.04, unease: 0.7 },
  /** Mist over the oceans. */
  fog: { base: 0.12, unease: 0.55 },
  /** How far compromised halftone dots fade on each breath. */
  breath: { base: 0.04, unease: 0.3 },
  /** Milliseconds per breath, early and from Stage 4 (the music's heartbeat kick in M7). */
  heartbeatMs: { early: 2600, late: 1000 },
  /** The ghost cursor appears from this stage and trails by this share per frame. */
  ghostCursor: { stage: 4, follow: 0.14, opacity: 0.22 },
  /** Untouched land loses this much of its color at full Unease. */
  desaturate: 0.75,
  /** Teal threads along the routes HALCYON spread by. Width in screen pixels. */
  veins: { minWidth: 0.35, maxWidth: 2.1, opacity: { base: 0.12, unease: 0.4 } },
} as const;
