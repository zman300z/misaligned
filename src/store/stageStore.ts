/**
 * The Decay Stage the Console is showing (Section 14.3) and the current Unease
 * (addendum section 4). The stage only rises during a match: each rise plays the
 * "Update installing…" transition, then the theme swaps.
 */
import { create } from 'zustand';

import { DECAY } from '../data/balance';
import type { DecayStage } from '../sim/decay';

export interface StageState {
  /** The match the stage belongs to, or null outside a match. */
  match: string | null;
  stage: DecayStage;
  /** The highest stage the match has called for. */
  target: DecayStage;
  /** The stage being installed right now, if any. */
  installing: DecayStage | null;
  unease: number;
  /** Call on every match update. A new match takes its stage at once. */
  sync: (match: string | null, target: DecayStage, animate: boolean) => void;
  setUnease: (unease: number) => void;
}

let timer: ReturnType<typeof setTimeout> | undefined;

export const useStageStore = create<StageState>()((set, get) => {
  /** Install the next stage up, one at a time, so a jump from 2 to 4 shows both updates. */
  const step = (animate: boolean) => {
    const s = get();
    if (s.installing !== null || s.target <= s.stage) return;
    if (!animate) {
      set({ stage: s.target });
      return;
    }
    const next = (s.stage + 1) as DecayStage;
    set({ installing: next });
    timer = setTimeout(() => {
      if (get().installing !== next) return;
      set({ stage: next, installing: null });
      step(true);
    }, DECAY.transitionMs);
  };

  return {
    match: null,
    stage: 1,
    target: 1,
    installing: null,
    unease: 0.1,
    sync: (match, target, animate) => {
      const s = get();
      if (match !== s.match) {
        clearTimeout(timer);
        set({ match, stage: target, target, installing: null });
        return;
      }
      if (target > s.target) set({ target });
      step(animate);
    },
    setUnease: (unease) => {
      const rounded = Math.round(unease * 100) / 100;
      if (rounded !== get().unease) set({ unease: rounded });
    },
  };
});
