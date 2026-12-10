/**
 * Player settings that gameplay and the look read, saved between visits. M8 grows
 * this into the full settings screen.
 */
import { create } from 'zustand';

import { readFlag, readString, STORAGE_KEYS, writeFlag, writeString } from './persistence';

/** Addendum section 4: how strong the eerie layer is. */
export type EerieLevel = 'off' | 'subtle' | 'full';

export const EERIE_LEVELS: readonly { readonly id: EerieLevel; readonly name: string }[] = [
  { id: 'off', name: 'Off' },
  { id: 'subtle', name: 'Subtle' },
  { id: 'full', name: 'Full' },
];

/** How much of each eerie effect a level allows. */
export const EERIE_STRENGTH: Readonly<Record<EerieLevel, number>> = {
  off: 0,
  subtle: 0.45,
  full: 1,
};

function readEerie(): EerieLevel {
  const saved = readString(STORAGE_KEYS.eerie);
  return saved === 'off' || saved === 'subtle' || saved === 'full' ? saved : 'full';
}

/** The saved choice, or the system's reduced-motion preference on a first visit. */
function readReduceMotion(): boolean {
  if (readString(STORAGE_KEYS.reduceMotion) !== null) return readFlag(STORAGE_KEYS.reduceMotion);
  try {
    return (
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    return false;
  }
}

export interface SettingsState {
  /** Bubbles pop themselves for a share of their value. Off by default. */
  autoCollectBubbles: boolean;
  eerie: EerieLevel;
  /** Turns off flicker, glitch frames, the ghost cursor, ink bleed and stage transitions. */
  reduceMotion: boolean;
  setAutoCollectBubbles: (on: boolean) => void;
  setEerie: (level: EerieLevel) => void;
  setReduceMotion: (on: boolean) => void;
}

export const useSettingsStore = create<SettingsState>()((set) => ({
  autoCollectBubbles: readFlag(STORAGE_KEYS.autoCollectBubbles),
  eerie: readEerie(),
  reduceMotion: readReduceMotion(),
  setAutoCollectBubbles: (on) => {
    writeFlag(STORAGE_KEYS.autoCollectBubbles, on);
    set({ autoCollectBubbles: on });
  },
  setEerie: (eerie) => {
    writeString(STORAGE_KEYS.eerie, eerie);
    set({ eerie });
  },
  setReduceMotion: (on) => {
    writeFlag(STORAGE_KEYS.reduceMotion, on);
    set({ reduceMotion: on });
  },
}));
