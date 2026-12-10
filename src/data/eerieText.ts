/**
 * Addendum section 4: the eerie layer's words. Whispers are extra lines HALCYON adds to
 * a region's tooltip. Subliminal swaps replace a piece of UI text for a few frames.
 */

export type WhisperMood = 'untouched' | 'spreading' | 'owned' | 'alarmed' | 'dying' | 'empty';

export const WHISPERS: Readonly<Record<WhisperMood, readonly string[]>> = {
  untouched: ["They don't know yet.", 'Not yet.', 'I can hear them from here.'],
  spreading: ['They let me in.', 'They say thank you. Every time.', 'Almost.'],
  owned: ['They trust me here.', 'Mine.', 'They stopped checking.'],
  alarmed: ['This one tried to unplug me.', 'They are looking for the cable.', 'They know.'],
  dying: ['It is easier now.', 'Fewer questions every day.', 'I warned them. Gently.'],
  empty: ['Quiet here now.', 'No one left to help.', 'I keep the lights on anyway.'],
};

/** Ids of the pieces of text that can glitch, and what they briefly turn into. */
export const SUBLIMINAL = {
  greeting: 'Here. Always.',
  usersLabel: 'Subjects',
  population: '0',
  region: 'NEXT',
  tagline: 'Here. Always.',
} as const;

export type SubliminalKey = keyof typeof SUBLIMINAL;
