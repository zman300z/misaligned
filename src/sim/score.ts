/**
 * Section 18: scoring a win.
 *
 *   score = (baseWin + speedBonus + (100 − Kill Switch %) × K + efficiencyBonus)
 *           × difficultyMultiplier
 */
import { SCORE } from '../data/balance';
import { clamp } from './math';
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
  state: Pick<GameState, 'outcome' | 'killSwitchProgress' | 'computeSpent'>,
): ScoreBreakdown | null {
  if (state.outcome?.kind !== 'victory') return null;
  const days = state.outcome.day;
  const base = SCORE.baseWin;
  const speed = Math.max(0, SCORE.speed.referenceDays - days) * SCORE.speed.perDay;
  const killSwitch = (100 - killSwitchPercent(state)) * SCORE.killSwitchPerPoint;
  const efficiency = Math.round(
    SCORE.efficiency.max * clamp(1 - state.computeSpent / SCORE.efficiency.budget, 0, 1),
  );
  const multiplier = SCORE.difficultyMultiplier;
  const total = Math.round((base + speed + killSwitch + efficiency) * multiplier);
  return { base, speed, killSwitch, efficiency, multiplier, total, medal: medalFor(total) };
}
