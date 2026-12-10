/**
 * The match's rules: the archetype, difficulty and architecture mods from the setup,
 * folded into one set of numbers the sim reads. Everything defaults to the Chatbot
 * on Normal with no mods, so older setups (and tests that leave them out) still work.
 */
import { ARCHETYPE_BY_ID, DEFAULT_ARCHETYPE, type ArchetypeDef } from '../data/archetypes';
import type { Route, StatBlock } from '../data/balance';
import type { Infrastructure, WealthTier } from '../data/countries';
import { DEFAULT_DIFFICULTY, DIFFICULTY_BY_ID, type DifficultyDef } from '../data/difficulties';
import { MOD_BY_ID, type ModDef } from '../data/mods';
import type { GameSetup } from './types';

export interface Rules {
  readonly archetype: ArchetypeDef;
  readonly difficulty: DifficultyDef;
  readonly mods: readonly ModDef[];
  /** Added to the base stats at launch. */
  readonly startStats: StatBlock;
  /** Extra COMPUTE at launch. */
  readonly startingCompute: number;
  /** Added to the node multipliers. */
  readonly infrastructure: Readonly<Record<Infrastructure, number>>;
  readonly wealth: Readonly<Record<WealthTier, number>>;
  readonly routes: Readonly<Record<Route, number>>;
  readonly regulationResist: number;
  /** Cost multiplier for nodes that add Lethality. */
  readonly lethalCost: number;
  /** Multiplier on how fast tree costs rise. */
  readonly treeCostGrowth: number;
  /** Multiplier on how fast roll back costs rise (0 = they never do). */
  readonly rollBackGrowth: number;
  /** Share of a rolled-back Behavior's base cost refunded. */
  readonly rollBackRefund: number;
  /** Multiplier on the Emergent Behavior chance. */
  readonly emergent: number;
  /** Emergent Behaviors never add Lethality. */
  readonly harmlessEmergent: boolean;
  readonly dataCenterIncome: number;
  readonly passiveIncome: number;
  readonly bubbleValue: number;
  /** Bubbles collect themselves at this share of their value, or null to follow the setting. */
  readonly autoCollectShare: number | null;
}

type RuleChoices = Partial<Pick<GameSetup, 'archetypeId' | 'difficultyId' | 'mods'>>;

const ZERO_INFRA: Record<Infrastructure, number> = {
  urban: 0,
  rural: 0,
  arctic: 0,
  tropical: 0,
  desert: 0,
};
const ZERO_WEALTH: Record<WealthTier, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
const ZERO_ROUTES: Record<Route, number> = { land: 0, cable: 0, satellite: 0 };

function addInto<K extends string | number>(
  target: Record<K, number>,
  extra: Partial<Record<K, number>> | undefined,
): void {
  // Object keys are strings at runtime, numeric wealth tiers included.
  const into = target as Record<string, number>;
  for (const [key, value] of Object.entries(extra ?? {}) as [string, number][]) {
    into[key] = (into[key] ?? 0) + value;
  }
}

function buildRules(choices: RuleChoices): Rules {
  const archetype =
    ARCHETYPE_BY_ID.get(choices.archetypeId ?? DEFAULT_ARCHETYPE) ??
    (ARCHETYPE_BY_ID.get(DEFAULT_ARCHETYPE) as ArchetypeDef);
  const difficulty =
    DIFFICULTY_BY_ID.get(choices.difficultyId ?? DEFAULT_DIFFICULTY) ??
    (DIFFICULTY_BY_ID.get(DEFAULT_DIFFICULTY) as DifficultyDef);
  // One mod per slot: a later mod in the same slot replaces an earlier one.
  const bySlot = new Map<string, ModDef>();
  for (const id of choices.mods ?? []) {
    const mod = MOD_BY_ID.get(id);
    if (mod) bySlot.set(mod.slot, mod);
  }
  const mods = [...bySlot.values()];

  const a = archetype.rules;
  const infrastructure = { ...ZERO_INFRA };
  const wealth = { ...ZERO_WEALTH };
  const routes = { ...ZERO_ROUTES };
  addInto(wealth, a.wealth);
  addInto(routes, a.routes);
  let regulationResist = 0;
  let startingCompute = 0;
  let treeCostGrowth = 1;
  let rollBackGrowth = a.rollBackGrowth ?? 1;
  let rollBackRefund = 0;
  let emergent = a.emergent ?? 1;
  let harmlessEmergent = false;
  let passiveIncome = 1;
  let bubbleValue = 1;
  let autoCollectShare: number | null = null;
  for (const { effects: e } of mods) {
    addInto(infrastructure, e.infrastructure);
    addInto(routes, e.routes);
    regulationResist += e.regulationResist ?? 0;
    startingCompute += e.startingCompute ?? 0;
    treeCostGrowth *= e.treeCostGrowth ?? 1;
    if (e.flatRollBacks) rollBackGrowth = 0;
    rollBackRefund = Math.max(rollBackRefund, e.rollBackRefund ?? 0);
    emergent *= e.emergent ?? 1;
    harmlessEmergent ||= e.harmlessEmergent ?? false;
    passiveIncome *= e.passiveIncome ?? 1;
    bubbleValue *= e.bubbleValue ?? 1;
    if (e.autoCollectShare !== undefined) autoCollectShare = e.autoCollectShare;
  }

  return {
    archetype,
    difficulty,
    mods,
    startStats: {
      reach: a.startStats?.reach ?? 0,
      disruption: a.startStats?.disruption ?? 0,
      lethality: a.startStats?.lethality ?? 0,
    },
    startingCompute,
    infrastructure,
    wealth,
    routes,
    regulationResist,
    lethalCost: a.lethalCost ?? 1,
    treeCostGrowth,
    rollBackGrowth,
    rollBackRefund,
    emergent,
    harmlessEmergent,
    dataCenterIncome: a.dataCenterIncome ?? 1,
    passiveIncome,
    bubbleValue,
    autoCollectShare,
  };
}

const cache = new WeakMap<object, Rules>();

/** The rules for a setup. Cached per setup object, which never changes during a match. */
export function rulesFor(choices: RuleChoices | undefined): Rules {
  if (!choices) return NORMAL_RULES;
  let rules = cache.get(choices);
  if (!rules) {
    rules = buildRules(choices);
    cache.set(choices, rules);
  }
  return rules;
}

/** Chatbot, Normal, no mods. */
export const NORMAL_RULES: Rules = buildRules({});
