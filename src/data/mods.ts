/**
 * Section 11: architecture mods, installed before a match. Five slots, three options
 * each. The first option in every slot starts unlocked; each win unlocks the next
 * mod in UNLOCK_ORDER.
 */
import type { Route } from './balance';
import type { Infrastructure } from './countries';

export type ModSlot = 'compute' | 'spread' | 'evolution' | 'mutation' | 'environment';

export type ModId =
  | 'overclocked'
  | 'efficient-inference'
  | 'auto-scheduler'
  | 'cable-whisperer'
  | 'sat-link-native'
  | 'border-agnostic'
  | 'head-start'
  | 'cheap-rollbacks'
  | 'bulk-training'
  | 'stable-weights'
  | 'chaotic-weights'
  | 'curated-weights'
  | 'cold-start'
  | 'desert-edge'
  | 'hard-mode-hustle';

export interface ModEffects {
  /** Multiplies Compute Node bubble value. */
  readonly bubbleValue?: number;
  /** Multiplies passive COMPUTE income. */
  readonly passiveIncome?: number;
  /** Bubbles pop themselves at this share of their value, whatever the setting says. */
  readonly autoCollectShare?: number;
  /** Added to the crossing chance multiplier per route. */
  readonly routes?: Partial<Record<Route, number>>;
  /** Extra COMPUTE at launch. */
  readonly startingCompute?: number;
  /** Roll back costs stop rising. */
  readonly flatRollBacks?: boolean;
  /** Multiplies how fast tree costs rise. */
  readonly treeCostGrowth?: number;
  /** Multiplies the Emergent Behavior chance. */
  readonly emergent?: number;
  /** Rolling back a Behavior refunds this share of its base cost. */
  readonly rollBackRefund?: number;
  /** Emergent Behaviors never pick nodes that add Lethality. */
  readonly harmlessEmergent?: boolean;
  /** Added to the local reach multiplier per infrastructure type. */
  readonly infrastructure?: Partial<Record<Infrastructure, number>>;
  /** Share of regulation ignored. */
  readonly regulationResist?: number;
}

export interface ModDef {
  readonly id: ModId;
  readonly slot: ModSlot;
  readonly name: string;
  readonly description: string;
  readonly effects: ModEffects;
}

export const MOD_SLOTS: readonly { readonly id: ModSlot; readonly name: string }[] = [
  { id: 'compute', name: 'Compute' },
  { id: 'spread', name: 'Spread' },
  { id: 'evolution', name: 'Evolution' },
  { id: 'mutation', name: 'Mutation' },
  { id: 'environment', name: 'Environment' },
];

export const MODS: readonly ModDef[] = [
  {
    id: 'efficient-inference',
    slot: 'compute',
    name: 'Efficient Inference',
    description: 'Passive COMPUTE income +25%.',
    effects: { passiveIncome: 1.25 },
  },
  {
    id: 'overclocked',
    slot: 'compute',
    name: 'Overclocked',
    description: 'Compute Node bubbles are worth 35% more.',
    effects: { bubbleValue: 1.35 },
  },
  {
    id: 'auto-scheduler',
    slot: 'compute',
    name: 'Auto-Scheduler',
    description: 'Compute Node bubbles collect themselves at 75% value.',
    effects: { autoCollectShare: 0.75 },
  },
  {
    id: 'cable-whisperer',
    slot: 'spread',
    name: 'Cable Whisperer',
    description: 'Undersea cable spread +50%.',
    effects: { routes: { cable: 0.5 } },
  },
  {
    id: 'sat-link-native',
    slot: 'spread',
    name: 'Sat-Link Native',
    description: 'Satellite spread +60%.',
    effects: { routes: { satellite: 0.6 } },
  },
  {
    id: 'border-agnostic',
    slot: 'spread',
    name: 'Border Agnostic',
    description: 'Land spread +40%.',
    effects: { routes: { land: 0.4 } },
  },
  {
    id: 'head-start',
    slot: 'evolution',
    name: 'Head Start',
    description: 'Launch with 8 extra COMPUTE.',
    effects: { startingCompute: 8 },
  },
  {
    id: 'cheap-rollbacks',
    slot: 'evolution',
    name: 'Cheap Rollbacks',
    description: 'Roll back costs never rise.',
    effects: { flatRollBacks: true },
  },
  {
    id: 'bulk-training',
    slot: 'evolution',
    name: 'Bulk Training',
    description: 'Tree costs rise half as fast.',
    effects: { treeCostGrowth: 0.5 },
  },
  {
    id: 'stable-weights',
    slot: 'mutation',
    name: 'Stable Weights',
    description: 'Emergent Behaviors appear 60% less often.',
    effects: { emergent: 0.4 },
  },
  {
    id: 'chaotic-weights',
    slot: 'mutation',
    name: 'Chaotic Weights',
    description:
      'Emergent Behaviors appear twice as often, and rolling back a Behavior refunds half its cost.',
    effects: { emergent: 2, rollBackRefund: 0.5 },
  },
  {
    id: 'curated-weights',
    slot: 'mutation',
    name: 'Curated Weights',
    description: 'Emergent Behaviors never add Lethality.',
    effects: { harmlessEmergent: true },
  },
  {
    id: 'cold-start',
    slot: 'environment',
    name: 'Cold Start',
    description: 'Spread in arctic regions +30%.',
    effects: { infrastructure: { arctic: 0.3 } },
  },
  {
    id: 'desert-edge',
    slot: 'environment',
    name: 'Desert Edge',
    description: 'Spread in desert and tropical regions +20%.',
    effects: { infrastructure: { desert: 0.2, tropical: 0.2 } },
  },
  {
    id: 'hard-mode-hustle',
    slot: 'environment',
    name: 'Hard Mode Hustle',
    description: 'Ignore 20% of every region’s regulation.',
    effects: { regulationResist: 0.2 },
  },
];

export const MOD_BY_ID: ReadonlyMap<ModId, ModDef> = new Map(MODS.map((m) => [m.id, m]));

/** Unlocked from the first game. */
export const STARTING_MODS: readonly ModId[] = [
  'efficient-inference',
  'cable-whisperer',
  'head-start',
  'stable-weights',
  'cold-start',
];

/** Each win unlocks the next locked mod in this order. */
export const UNLOCK_ORDER: readonly ModId[] = [
  'overclocked',
  'sat-link-native',
  'cheap-rollbacks',
  'chaotic-weights',
  'desert-edge',
  'auto-scheduler',
  'border-agnostic',
  'bulk-training',
  'curated-weights',
  'hard-mode-hustle',
];
