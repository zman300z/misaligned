/**
 * Section 15: the numbers behind the sound. Every sound is synthesized in code
 * (`src/audio`); this file holds the mix, the music of each Decay Stage and the timing.
 */
import type { DecayStage } from '../sim/decay';
import type { OutcomeKind } from '../sim/types';

/** Default slider positions, 0 to 1. */
export const AUDIO_DEFAULTS = {
  master: 0.8,
  music: 0.6,
  sfx: 0.8,
  voice: 0.8,
} as const;

/** How the buses sit against each other before the player's sliders. */
export const AUDIO_MIX = {
  /** Trim per bus, so the sliders at 100% still leave headroom. */
  trim: { music: 0.5, sfx: 0.55, voice: 0.6 },
  /** The generated reverb: length in seconds and how fast it dies away (higher is faster). */
  reverb: { seconds: 2.8, decay: 3.2, level: 0.55 },
  /** Music under a stinger or voice drops to this share, then comes back. */
  duck: { level: 0.3, attack: 0.12, release: 1.6 },
  /** Pausing the match muffles the music through this low-pass. */
  muffleHz: 900,
  /** Seconds to crossfade from one stage's music to the next (Section 15.1: about 8). */
  crossfadeSeconds: 8,
  /** Fade in and out when the music starts or stops. */
  fadeSeconds: 2.5,
  /**
   * The sequencer writes each bar this far ahead and wakes this often. Over a second,
   * so a background tab (whose timers slow to once a second) never misses a bar.
   */
  lookaheadSeconds: 1.3,
  schedulerMs: 200,
  /** Vinyl crackle under Launch, wind under Silence. */
  beds: { crackle: 0.05, wind: 0.32 },
  /** The same sound plays at most this often; hover sounds wait longer still. */
  minGapMs: 45,
  hoverGapMs: 90,
  /** Spread and compromised sounds in one tick, at most (a fast day can reach five regions). */
  spreadPerTick: 2,
  /** A stinger that arrives while one plays waits for it, but never more than this many. */
  stingerQueue: 2,
} as const;

/** One Decay Stage's music (Section 15.1). */
export interface StageMusic {
  readonly name: string;
  readonly bpm: number;
  /** Delay of the odd 16th notes, as a share of a 16th (lo-fi swing). */
  readonly swing: number;
  /** MIDI note of the key's tonic, in the chord register. */
  readonly root: number;
  /** Semitones above the tonic. */
  readonly scale: readonly number[];
  /** Four-bar progressions as scale degrees from 0; the sequencer picks one per phrase. */
  readonly progressions: readonly (readonly number[])[];
  /** The layer's level in the music bus. */
  readonly level: number;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];

export const STAGE_MUSIC: Readonly<Record<DecayStage, StageMusic>> = {
  1: {
    // Warm lo-fi keys, a soft plucked tune and vinyl crackle: a productivity app ad.
    name: 'Launch',
    bpm: 84,
    swing: 0.32,
    root: 53,
    scale: MAJOR,
    progressions: [
      [0, 5, 3, 4],
      [0, 2, 3, 3],
      [3, 4, 2, 5],
      [0, 4, 5, 3],
      [1, 4, 0, 0],
    ],
    level: 0.9,
  },
  2: {
    // Brighter pulse, light percussion: momentum and money.
    name: 'Scale',
    bpm: 108,
    swing: 0,
    root: 50,
    scale: MAJOR,
    progressions: [
      [0, 4, 5, 3],
      [5, 3, 0, 4],
      [0, 3, 4, 4],
      [3, 0, 4, 5],
    ],
    level: 0.85,
  },
  3: {
    // Cold arpeggios in a minor key over clockwork hi-hats.
    name: 'Optimization',
    bpm: 120,
    swing: 0,
    root: 57,
    scale: MINOR,
    progressions: [
      [0, 5, 2, 6],
      [0, 3, 6, 2],
      [0, 0, 5, 6],
      [3, 5, 0, 6],
    ],
    level: 0.8,
  },
  4: {
    // Low drones, detuned bass, distant metal. 60 BPM, so the heartbeat kick lands once a
    // second, in time with the map's breathing dots (EERIE.heartbeatMs.late).
    name: 'Correction',
    bpm: 60,
    swing: 0,
    root: 38,
    scale: PHRYGIAN,
    progressions: [
      [0, 0, 1, 0],
      [0, 5, 0, 1],
      [0, 0, 6, 1],
    ],
    level: 0.9,
  },
  5: {
    // Almost nothing: one slow piano-like note every few seconds over wind.
    name: 'Silence',
    bpm: 40,
    swing: 0,
    root: 57,
    scale: [0, 3, 7, 10, 12, 14, 15],
    progressions: [[0, 0, 0, 0]],
    level: 0.9,
  },
};

/** The Kill Switch share at which the heartbeat kick fades into the Correction music. */
export const HEARTBEAT_KILL_SWITCH = 0.75;

/**
 * The music under each end screen: Silence when the world is empty, the clockwork of
 * Optimization for The Merge, and the cheerful Launch music again once HALCYON is
 * patched, because Brightpath will simply ship the next version.
 */
export const END_MUSIC: Readonly<Record<OutcomeKind, DecayStage>> = {
  victory: 5,
  burnout: 5,
  merge: 3,
  killSwitch: 1,
};
