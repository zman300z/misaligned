import { create } from 'zustand';

/**
 * The new-game draft: what the wizard and launch screen collect before a match starts.
 * Archetype, difficulty, names and mods join this in M5; the sim reads it in M2.
 */
export interface SetupState {
  launchRegionId: string | null;
  setLaunchRegion: (regionId: string | null) => void;
}

export const useSetupStore = create<SetupState>()((set) => ({
  launchRegionId: null,
  setLaunchRegion: (launchRegionId) => set({ launchRegionId }),
}));
