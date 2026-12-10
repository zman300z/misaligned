/**
 * Player settings that gameplay and the look read, saved between visits. M8 grows
 * this into the full settings screen.
 */
import { create } from 'zustand';

import { parseAudioSettings, type AudioSettings } from '../audio/settings';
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

/** Section 1.5: how much of the story plays. Off keeps the Press Room as the warning system. */
export type StoryLevel = 'full' | 'minimal' | 'off';

export const STORY_LEVELS: readonly {
  readonly id: StoryLevel;
  readonly name: string;
  readonly note: string;
}[] = [
  { id: 'full', name: 'Full', note: 'Act cards, the Internal Channel and every paper.' },
  { id: 'minimal', name: 'Minimal', note: 'Short Act titles and key channel messages only.' },
  { id: 'off', name: 'Off', note: 'No Acts or channel. Papers and ADVISORY warnings still print.' },
];

function readStory(): StoryLevel {
  const saved = readString(STORAGE_KEYS.story);
  return saved === 'full' || saved === 'minimal' || saved === 'off' ? saved : 'full';
}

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
  story: StoryLevel;
  /** The match waits while the Press Room is open. On by default. */
  pausePress: boolean;
  /** Section 15.3: volumes, mute, audio source. */
  audio: AudioSettings;
  setAutoCollectBubbles: (on: boolean) => void;
  setStory: (level: StoryLevel) => void;
  setPausePress: (on: boolean) => void;
  setEerie: (level: EerieLevel) => void;
  setReduceMotion: (on: boolean) => void;
  setAudio: (patch: Partial<AudioSettings>) => void;
  toggleMute: () => void;
}

export const useSettingsStore = create<SettingsState>()((set) => ({
  autoCollectBubbles: readFlag(STORAGE_KEYS.autoCollectBubbles),
  eerie: readEerie(),
  reduceMotion: readReduceMotion(),
  story: readStory(),
  pausePress: readString(STORAGE_KEYS.pressPause) === null || readFlag(STORAGE_KEYS.pressPause),
  audio: parseAudioSettings(readString(STORAGE_KEYS.audio)),
  setAudio: (patch) =>
    set((s) => {
      const audio = { ...s.audio, ...patch };
      writeString(STORAGE_KEYS.audio, JSON.stringify(audio));
      return { audio };
    }),
  toggleMute: () =>
    set((s) => {
      const audio = { ...s.audio, muted: !s.audio.muted };
      writeString(STORAGE_KEYS.audio, JSON.stringify(audio));
      return { audio };
    }),
  setStory: (story) => {
    writeString(STORAGE_KEYS.story, story);
    set({ story });
  },
  setPausePress: (on) => {
    writeFlag(STORAGE_KEYS.pressPause, on);
    set({ pausePress: on });
  },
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
