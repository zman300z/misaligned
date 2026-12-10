/**
 * Player settings that gameplay reads. M8 grows this into the full settings screen;
 * for now it holds "Auto-collect bubbles" (Section 7.7), saved between visits.
 */
import { create } from 'zustand';

import { readFlag, STORAGE_KEYS, writeFlag } from './persistence';

export interface SettingsState {
  /** Bubbles pop themselves for a share of their value. Off by default. */
  autoCollectBubbles: boolean;
  setAutoCollectBubbles: (on: boolean) => void;
}

export const useSettingsStore = create<SettingsState>()((set) => ({
  autoCollectBubbles: readFlag(STORAGE_KEYS.autoCollectBubbles),
  setAutoCollectBubbles: (on) => {
    writeFlag(STORAGE_KEYS.autoCollectBubbles, on);
    set({ autoCollectBubbles: on });
  },
}));
