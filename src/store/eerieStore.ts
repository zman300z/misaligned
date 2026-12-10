/** Which piece of text is glitching right now, for a few frames (addendum section 4). */
import { create } from 'zustand';

import type { SubliminalKey } from '../data/eerieText';

export interface EerieState {
  glitch: SubliminalKey | null;
  /** Keys whose text is on screen right now, so a glitch is never wasted. */
  mounted: Readonly<Record<string, number>>;
  setGlitch: (key: SubliminalKey | null) => void;
  mount: (key: SubliminalKey) => void;
  unmount: (key: SubliminalKey) => void;
}

export const useEerieStore = create<EerieState>()((set) => ({
  glitch: null,
  mounted: {},
  setGlitch: (glitch) => set({ glitch }),
  mount: (key) => set((s) => ({ mounted: { ...s.mounted, [key]: (s.mounted[key] ?? 0) + 1 } })),
  unmount: (key) =>
    set((s) => ({ mounted: { ...s.mounted, [key]: Math.max(0, (s.mounted[key] ?? 0) - 1) } })),
}));
