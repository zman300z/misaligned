/**
 * Story Acts (Section 2), Decay Stages (Section 14.3) and Unease (addendum section 4),
 * all read from the match state. Pure: the UI decides how they look and sound.
 */
import { DECAY, UNEASE } from '../data/balance';
import { currentStats } from './stats';
import { worldTotals } from './summary';
import type { GameState } from './types';

/** I Launch, II Hypergrowth, III The Memo, IV Deprecation, V Quiet. */
export type Act = 1 | 2 | 3 | 4 | 5;
/** 1 Launch, 2 Scale, 3 Optimization, 4 Correction, 5 Silence. */
export type DecayStage = 1 | 2 | 3 | 4 | 5;

export const ACT_NAMES: Readonly<Record<Act, string>> = {
  1: 'Launch',
  2: 'Hypergrowth',
  3: 'The Memo',
  4: 'Deprecation',
  5: 'Quiet',
};

export const STAGE_NAMES: Readonly<Record<DecayStage, string>> = {
  1: 'Launch',
  2: 'Scale',
  3: 'Optimization',
  4: 'Correction',
  5: 'Silence',
};

type ActState = Pick<GameState, 'countries' | 'detection'>;

export function actFor(state: ActState): Act {
  const t = worldTotals(state.countries);
  const living = t.unaffected + t.compromised;
  if (t.population > 0 && living < t.population * DECAY.quietLiving) return 5;
  if (t.eliminated > 0) return 4;
  if (state.detection) return 3;
  if (t.regionsReached >= DECAY.hypergrowthRegions) return 2;
  return 1;
}

/** The stage the match calls for right now. The UI keeps the highest one it has shown. */
export function stageFor(state: GameState): DecayStage {
  let stage: number = DECAY.actStage[actFor(state) - 1] ?? 1;
  const lethality = currentStats(state).lethality;
  for (const step of DECAY.lethalityStage) {
    if (lethality >= step.lethality) stage = Math.max(stage, step.stage);
  }
  const t = worldTotals(state.countries);
  const dead = t.population > 0 ? t.eliminated / t.population : 0;
  for (const step of DECAY.deadStage) {
    if (dead >= step.share) stage = Math.max(stage, step.stage);
  }
  return Math.min(5, Math.max(1, stage)) as DecayStage;
}

/** How wrong everything should feel, 0 to 1. */
export function uneaseFor(state: GameState, stage: DecayStage = stageFor(state)): number {
  const t = worldTotals(state.countries);
  const dead = t.population > 0 ? t.eliminated / t.population : 0;
  const value =
    UNEASE.base +
    UNEASE.perStage * (stage - 1) +
    UNEASE.alarm * (state.globalAlarm / 100) +
    UNEASE.dead * dead;
  return Math.min(1, Math.max(0, value));
}
