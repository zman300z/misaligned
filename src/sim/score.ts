/**
 * Section 18: scoring a win.
 *
 *   score = (baseWin + speedBonus + (100 − Kill Switch %) × K + efficiencyBonus)
 *           × difficultyMultiplier
 */
import { SCORE } from '../data/balance';
import { clamp } from './math';
import { rulesFor } from './rules';
import type { GameState } from './types';

export type Medal = 'bronze' | 'silver' | 'gold' | 'platinum';

export interface ScoreBreakdown {
  readonly base: number;
  readonly speed: number;
  readonly killSwitch: number;
  readonly efficiency: number;
  readonly multiplier: number;
  readonly total: number;
  readonly medal: Medal;
}

const MEDALS_HIGH_TO_LOW: readonly Medal[] = ['platinum', 'gold', 'silver', 'bronze'];

export function medalFor(score: number): Medal {
  return MEDALS_HIGH_TO_LOW.find((m) => score >= SCORE.medals[m]) ?? 'bronze';
}

/** Kill Switch progress as whole percentage points, 0 before the project started. */
export function killSwitchPercent(state: Pick<GameState, 'killSwitchProgress'>): number {
  return Math.round(clamp(state.killSwitchProgress ?? 0, 0, 1) * 100);
}

/** The score for a won match, or null if the match wasn't won. */
export function scoreMatch(
  state: Pick<GameState, 'outcome' | 'killSwitchProgress' | 'computeSpent'> &
    Partial<Pick<GameState, 'setup'>>,
): ScoreBreakdown | null {
  if (state.outcome?.kind !== 'victory' && state.outcome?.kind !== 'merge') return null;
  const days = state.outcome.day;
  const base = SCORE.baseWin;
  const speed = Math.max(0, SCORE.speed.referenceDays - days) * SCORE.speed.perDay;
  const killSwitch = (100 - killSwitchPercent(state)) * SCORE.killSwitchPerPoint;
  const efficiency = Math.round(
    SCORE.efficiency.max * clamp(1 - state.computeSpent / SCORE.efficiency.budget, 0, 1),
  );
  const multiplier = rulesFor(state.setup).difficulty.score;
  const raw = base + speed + killSwitch + efficiency;
  const total = Math.round(raw * multiplier);
  // Medals judge the play, not the difficulty: thresholds scale with the multiplier.
  return { base, speed, killSwitch, efficiency, multiplier, total, medal: medalFor(raw) };
}
