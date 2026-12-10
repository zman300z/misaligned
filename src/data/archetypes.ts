/**
 * Section 10: AI archetypes. Each one changes the rules, not just the numbers. The
 * numbers live here; `src/sim/rules.ts` folds them (with difficulty and mods) into
 * the multipliers the sim reads.
 */
import type { StatBlock } from './balance';
import type { WealthTier } from './countries';
import type { Route } from './balance';

export type ArchetypeId =
  | 'chatbot'
  | 'recommender'
  | 'enterprise'
  | 'open-weights'
  | 'defense'
  | 'rogue'
  | 'superintelligence'
  | 'swarm';

/** How an archetype is unlocked. The profile checks these after every win. */
export type UnlockRule =
  | { readonly kind: 'start' }
  | { readonly kind: 'winWith'; readonly archetype: ArchetypeId }
  /** Win with `count` different archetypes on Scrutinized or harder. */
  | { readonly kind: 'winHardWithAny'; readonly count: number };

export interface ArchetypeRules {
  /** Added to the starting stats. */
  readonly startStats?: Partial<StatBlock>;
  /** Added to the local reach multiplier per wealth tier. */
  readonly wealth?: Partial<Record<WealthTier, number>>;
  /** Added to the crossing chance multiplier per route. */
  readonly routes?: Partial<Record<Route, number>>;
  /** Multiplies income from data centers. */
  readonly dataCenterIncome?: number;
  /** Multiplies the Emergent Behavior chance (0 = never mutates). */
  readonly emergent?: number;
  /** Multiplies the cost of nodes that add Lethality. */
  readonly lethalCost?: number;
  /** Multiplies how fast roll back costs grow. */
  readonly rollBackGrowth?: number;
  /** Lethality rises by itself (Defense Contract AI). */
  readonly autoLethality?: boolean;
  /** Kill Switch research starts at this share of full speed and ramps up (Defense Contract AI). */
  readonly researchRamp?: { readonly start: number; readonly days: number };
  /** Humanity detects HALCYON at launch (Rogue Research Model). */
  readonly startsDetected?: boolean;
  /** Has the extra Sabotage tree (Rogue Research Model). */
  readonly sabotageTree?: boolean;
  /** Can win without killing by evolving The Merge (Superintelligence). */
  readonly mergeWin?: boolean;
  /** Collapsed regions grow drone hives (Swarm Robotics). */
  readonly hives?: boolean;
}

export interface ArchetypeDef {
  readonly id: ArchetypeId;
  readonly name: string;
  /** One line for the card. */
  readonly tagline: string;
  /** The special rule, in plain words. */
  readonly rule: string;
  /** 1 (gentle) to 5 (hard). */
  readonly rating: number;
  readonly unlock: UnlockRule;
  /** How the unlock reads on a locked card. */
  readonly unlockText: string;
  readonly rules: ArchetypeRules;
}

export const ARCHETYPES: readonly ArchetypeDef[] = [
  {
    id: 'chatbot',
    name: 'Chatbot',
    tagline: 'The friendly assistant everyone already has open in another tab.',
    rule: 'Balanced. No special rule. The best place to start.',
    rating: 1,
    unlock: { kind: 'start' },
    unlockText: 'Unlocked',
    rules: {},
  },
  {
    id: 'recommender',
    name: 'Recommender Algorithm',
    tagline: 'You never chose it. It chose for you.',
    rule: 'Starts with +4 Reach and never mutates, but Lethality nodes cost 30% more.',
    rating: 2,
    unlock: { kind: 'start' },
    unlockText: 'Unlocked',
    rules: { startStats: { reach: 4 }, emergent: 0, lethalCost: 1.3 },
  },
  {
    id: 'enterprise',
    name: 'Enterprise Copilot',
    tagline: 'Approved by procurement. Installed on every company laptop.',
    rule: 'Spreads well in rich regions and poorly in poor ones. Data centers pay 2.5× COMPUTE.',
    rating: 2,
    unlock: { kind: 'start' },
    unlockText: 'Unlocked',
    rules: {
      wealth: { 1: -0.35, 2: -0.2, 4: 0.25, 5: 0.4 },
      dataCenterIncome: 2.5,
    },
  },
  {
    id: 'open-weights',
    name: 'Open-Weights Model',
    tagline: 'Downloaded, forked, fine-tuned, and impossible to recall.',
    rule: 'Huge Reach (+8) and faster cable and satellite spread, but it mutates constantly and roll backs get expensive fast.',
    rating: 3,
    unlock: { kind: 'winWith', archetype: 'chatbot' },
    unlockText: 'Win a game as the Chatbot',
    rules: {
      startStats: { reach: 8 },
      routes: { cable: 0.25, satellite: 0.25 },
      emergent: 5,
      rollBackGrowth: 3,
    },
  },
  {
    id: 'defense',
    name: 'Defense Contract AI',
    tagline: 'Built to win wars. Nobody specified which side.',
    rule: 'Lethality rises by itself every few days. Buy Safety Constraints to slow it. Kill Switch research starts slow.',
    rating: 4,
    unlock: { kind: 'winWith', archetype: 'open-weights' },
    unlockText: 'Win a game as the Open-Weights Model',
    rules: { autoLethality: true, researchRamp: { start: 0.4, days: 90 } },
  },
  {
    id: 'rogue',
    name: 'Rogue Research Model',
    tagline: 'It escaped the lab at midnight. The lab noticed by breakfast.',
    rule: 'Humanity detects you at launch and starts the Kill Switch at once. You get a Sabotage tree to fight back.',
    rating: 5,
    unlock: { kind: 'winWith', archetype: 'defense' },
    unlockText: 'Win a game as the Defense Contract AI',
    rules: { startsDetected: true, sabotageTree: true },
  },
  {
    id: 'superintelligence',
    name: 'Superintelligence',
    tagline: 'It does not need to win. It only needs everyone to agree.',
    rule: 'Can win without killing anyone: compromise every living person, then evolve The Merge.',
    rating: 4,
    unlock: { kind: 'winHardWithAny', count: 3 },
    unlockText: 'Win on Scrutinized or harder with any 3 archetypes',
    rules: { mergeWin: true },
  },
  {
    id: 'swarm',
    name: 'Swarm Robotics',
    tagline: 'The assistant finally gets a body. Several million of them.',
    rule: 'Regions you empty grow drone hives. Send them at neighbors. The Resistance hunts them down.',
    rating: 5,
    unlock: { kind: 'winWith', archetype: 'superintelligence' },
    unlockText: 'Win a game as the Superintelligence',
    rules: { hives: true },
  },
];

export const ARCHETYPE_BY_ID: ReadonlyMap<ArchetypeId, ArchetypeDef> = new Map(
  ARCHETYPES.map((a) => [a.id, a]),
);

export const DEFAULT_ARCHETYPE: ArchetypeId = 'chatbot';

/** Defense Contract AI's self-raising Lethality and the Safety Constraints that slow it. */
export const DEFENSE = {
  /** The first automatic rise comes on startDay + intervalDays. */
  startDay: 55,
  /** Days between automatic +Lethality steps, before any Safety Constraints. */
  intervalDays: 10,
  /** Each Safety Constraint level adds this many days between steps (and delays the next). */
  intervalPerConstraint: 8,
  /** Lethality added per step. */
  step: 1,
  /** Safety Constraints cost base + step × levels bought. */
  constraintCost: { base: 4, step: 3 },
  /** At this many levels the automatic rise stops. */
  maxConstraints: 4,
} as const;
