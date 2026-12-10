/**
 * The saved profile: unlocks, achievements, best results and lifetime totals. The
 * game screen records achievements as they come and the whole match when it ends.
 */
import { create } from 'zustand';

import type { GameState } from '../sim/types';
import { readString, STORAGE_KEYS, writeString } from './persistence';
import {
  EMPTY_PROFILE,
  NO_UNLOCKS,
  parseProfile,
  recordAchievements,
  recordMatch,
  type Profile,
  type Unlocks,
} from './profile';

export interface ProfileStore {
  profile: Profile;
  /** What the last recorded match unlocked, for the end screen. */
  lastUnlocks: Unlocks;
  /** Saves achievements earned mid-match; returns the ones new to the profile. */
  addAchievements: (ids: readonly string[]) => string[];
  /** Records a finished match once. */
  recordFinished: (game: GameState) => Unlocks;
  /** Developer tools and tests. */
  reset: () => void;
}

function save(profile: Profile): void {
  writeString(STORAGE_KEYS.profile, JSON.stringify(profile));
}

export const useProfileStore = create<ProfileStore>()((set, get) => ({
  profile: parseProfile(readString(STORAGE_KEYS.profile)),
  lastUnlocks: NO_UNLOCKS,

  addAchievements: (ids) => {
    const { profile, added } = recordAchievements(get().profile, ids);
    if (added.length > 0) {
      save(profile);
      set({ profile });
    }
    return added;
  },

  recordFinished: (game) => {
    const { profile, unlocked } = recordMatch(get().profile, game);
    if (profile !== get().profile) {
      save(profile);
      set({ profile, lastUnlocks: unlocked });
    }
    return unlocked;
  },

  reset: () => {
    save(EMPTY_PROFILE);
    set({ profile: EMPTY_PROFILE, lastUnlocks: NO_UNLOCKS });
  },
}));
