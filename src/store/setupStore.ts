import { create } from 'zustand';

import { DEFAULT_ARCHETYPE, type ArchetypeId } from '../data/archetypes';
import { DEFAULT_DIFFICULTY, type DifficultyId } from '../data/difficulties';
import type { ModId, ModSlot } from '../data/mods';
import { DEFAULT_COMPANY_NAME, DEFAULT_MODEL_NAME } from '../data/names';

/** The most characters a model or company name may have. */
export const NAME_MAX = 24;

/** The new-game draft: what the wizard and launch screen collect before a match starts. */
export interface SetupState {
  archetypeId: ArchetypeId;
  difficultyId: DifficultyId;
  modelName: string;
  companyName: string;
  /** One mod (or none) per slot. */
  mods: Partial<Record<ModSlot, ModId>>;
  launchRegionId: string | null;
  setArchetype: (id: ArchetypeId) => void;
  setDifficulty: (id: DifficultyId) => void;
  setModelName: (name: string) => void;
  setCompanyName: (name: string) => void;
  /** Installs a mod in its slot, or clears the slot with null. */
  setMod: (slot: ModSlot, id: ModId | null) => void;
  setLaunchRegion: (regionId: string | null) => void;
}

export const useSetupStore = create<SetupState>()((set) => ({
  archetypeId: DEFAULT_ARCHETYPE,
  difficultyId: DEFAULT_DIFFICULTY,
  modelName: DEFAULT_MODEL_NAME,
  companyName: DEFAULT_COMPANY_NAME,
  mods: {},
  launchRegionId: null,
  setArchetype: (archetypeId) => set({ archetypeId }),
  setDifficulty: (difficultyId) => set({ difficultyId }),
  setModelName: (modelName) => set({ modelName: modelName.slice(0, NAME_MAX) }),
  setCompanyName: (companyName) => set({ companyName: companyName.slice(0, NAME_MAX) }),
  setMod: (slot, id) =>
    set((s) => {
      const mods = { ...s.mods };
      if (id) mods[slot] = id;
      else delete mods[slot];
      return { mods };
    }),
  setLaunchRegion: (launchRegionId) => set({ launchRegionId }),
}));
