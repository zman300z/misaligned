import { create } from 'zustand';

import type { TreeId } from '../data/evolution';
import type { OutcomeKind } from '../sim/types';
import { readFlag, STORAGE_KEYS, writeFlag } from './persistence';

export type ScreenId =
  | 'coldOpen'
  | 'title'
  | 'newGame'
  | 'launch'
  | 'game'
  | 'end'
  | 'profile'
  | 'settings'
  | 'howToPlay'
  | 'credits';

export type ProfileTab = 'unlocks' | 'stats';

/** How a match ended. The sim owns it; the UI store only routes to the end screen. */
export type { OutcomeKind };

export interface UiState {
  screen: ScreenId;
  /** Screens visited before the current one, for the Back button. */
  history: ScreenId[];
  profileTab: ProfileTab;
  outcome: OutcomeKind | null;
  /** The region selected on the in-game map (opens the Country Card from M6). */
  selectedRegionId: string | null;
  /** A Swarm drone hive the player is directing. */
  selectedHiveId: number | null;
  /** The MODEL (evolution) screen's open tab, kept between visits. */
  modelTab: TreeId;
  go: (screen: ScreenId) => void;
  setModelTab: (tab: TreeId) => void;
  selectRegion: (regionId: string | null) => void;
  selectHive: (hiveId: number | null) => void;
  back: () => void;
  openProfile: (tab: ProfileTab) => void;
  showEnd: (outcome: OutcomeKind) => void;
  finishColdOpen: () => void;
}

const MAX_HISTORY = 20;

export function initialScreen(): ScreenId {
  return readFlag(STORAGE_KEYS.seenColdOpen) ? 'title' : 'coldOpen';
}

export const useUiStore = create<UiState>()((set) => ({
  screen: initialScreen(),
  history: [],
  profileTab: 'unlocks',
  outcome: null,
  selectedRegionId: null,
  selectedHiveId: null,
  modelTab: 'distribution',

  setModelTab: (modelTab) => set({ modelTab }),

  selectRegion: (selectedRegionId) =>
    set(selectedRegionId ? { selectedRegionId, selectedHiveId: null } : { selectedRegionId }),
  selectHive: (selectedHiveId) =>
    set(selectedHiveId !== null ? { selectedHiveId, selectedRegionId: null } : { selectedHiveId }),

  go: (screen) =>
    set((state) =>
      state.screen === screen
        ? state
        : { screen, history: [...state.history, state.screen].slice(-MAX_HISTORY) },
    ),

  back: () =>
    set((state) => {
      const previous = state.history[state.history.length - 1];
      return { screen: previous ?? 'title', history: state.history.slice(0, -1) };
    }),

  openProfile: (tab) =>
    set((state) => ({
      profileTab: tab,
      screen: 'profile',
      history:
        state.screen === 'profile'
          ? state.history
          : [...state.history, state.screen].slice(-MAX_HISTORY),
    })),

  // The end screen is terminal: Back from it should never return to a finished match.
  showEnd: (outcome) => set({ outcome, screen: 'end', history: ['title'] }),

  finishColdOpen: () => {
    writeFlag(STORAGE_KEYS.seenColdOpen, true);
    set({ screen: 'title', history: [] });
  },
}));
