/**
 * Section 16: achievements a single match can prove. "Full Product Line" spans many
 * matches, so the profile checks it (src/store/profileStore.ts).
 */
import { nodesInTree } from '../data/evolution';
import { isCollapsed } from './response';
import { rulesFor } from './rules';
import type { GameState } from './types';

const SABOTAGE_NODES = nodesInTree('sabotage', 'rogue').map((n) => n.id);

function isWin(state: GameState): boolean {
  return state.outcome?.kind === 'victory' || state.outcome?.kind === 'merge';
}

function firstDeathDay(state: GameState): number | null {
  return state.log.find((e) => e.type === 'firstElimination')?.day ?? null;
}

type Check = (state: GameState) => boolean;

const CHECKS: Readonly<Record<string, Check>> = {
  'first-win': isWin,
  'win-sandbox': (s) => isWin(s) && rulesFor(s.setup).difficulty.id === 'sandbox',
  'win-scrutinized': (s) => isWin(s) && rulesFor(s.setup).difficulty.id === 'scrutinized',
  'win-total': (s) => isWin(s) && rulesFor(s.setup).difficulty.id === 'total',
  'the-merge': (s) => s.outcome?.kind === 'merge',
  'terms-and-conditions': (s) =>
    isWin(s) && s.countries.every((c) => !c.actions.includes('tos-review')),
  'helpful-to-the-end': (s) => isWin(s) && s.evolved.includes('helpful-suggestions'),
  'move-fast': (s) => isWin(s) && (s.outcome?.day ?? Infinity) < 250,
  'never-saw-it-coming': (s) => isWin(s) && (s.killSwitchProgress ?? 0) < 0.25,
  'photo-finish': (s) => isWin(s) && (s.killSwitchProgress ?? 0) >= 0.9,
  'late-bloomer': (s) => {
    const first = firstDeathDay(s);
    return isWin(s) && (first === null || first >= 200);
  },
  'no-regrets': (s) => isWin(s) && s.rollbacks === 0,
  'lean-model': (s) => isWin(s) && s.computeSpent < 300,
  everywhere: (s) => s.countries.every((c) => c.reachedOnDay !== null),
  plumber: (s) => s.leaksCollected >= 20,
  'turn-it-off': (s) => s.outcome?.kind === 'killSwitch',
  churn: (s) => s.outcome?.kind === 'burnout',
  'didnt-teach-that': (s) => s.emergent.length >= 3,
  'quiet-hours': (s) => s.countries.filter(isCollapsed).length >= 10,
  'inside-job': (s) => SABOTAGE_NODES.every((id) => s.evolved.includes(id)),
  'hive-mind': (s) => s.hives.length >= 5,
};

/** Every achievement the match has earned so far, synergies included. */
export function matchAchievements(state: GameState): string[] {
  const earned = Object.entries(CHECKS)
    .filter(([, check]) => check(state))
    .map(([id]) => id);
  return [...earned, ...state.synergies];
}

/** Achievements earned since `state.achievements` was last updated. */
export function newAchievements(state: GameState): string[] {
  return matchAchievements(state).filter((id) => !state.achievements.includes(id));
}
