import { DEFAULT_ARCHETYPE, type ArchetypeId } from '../data/archetypes';
import { TIME } from '../data/balance';
import { DEFAULT_DIFFICULTY, type DifficultyId } from '../data/difficulties';
import type { ModId, ModSlot } from '../data/mods';
import { DEFAULT_COMPANY_NAME, DEFAULT_MODEL_NAME } from '../data/names';
import type { GameSetup } from '../sim/types';

/**
 * Today's month and day in the story's year, as YYYY-MM-DD. February 29 becomes
 * February 28 when the story year isn't a leap year.
 */
export function storyStartDate(now: Date = new Date(), year: number = TIME.startYear): string {
  const month = now.getMonth();
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(now.getDate(), lastDay);
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** A fresh random seed, written so a player could share it. */
export function randomSeed(): string {
  const words = new Uint32Array(2);
  crypto.getRandomValues(words);
  return Array.from(words, (w) => w.toString(36).padStart(7, '0')).join('');
}

/** The wizard's choices; anything left out takes its default. */
export interface SetupChoices {
  readonly archetypeId?: ArchetypeId;
  readonly difficultyId?: DifficultyId;
  readonly modelName?: string;
  readonly companyName?: string;
  readonly mods?: Partial<Record<ModSlot, ModId>>;
}

/** A name with its spaces tidied, or the default when nothing is left. */
export function cleanName(name: string | undefined, fallback: string): string {
  const tidy = (name ?? '').replace(/\s+/g, ' ').trim();
  return tidy.length > 0 ? tidy : fallback;
}

export function makeSetup(
  launchRegionId: string,
  choices: SetupChoices = {},
  seed: string = randomSeed(),
): GameSetup {
  const mods = Object.values(choices.mods ?? {}).filter((m): m is ModId => Boolean(m));
  return {
    seed,
    launchRegionId,
    startDate: storyStartDate(),
    modelName: cleanName(choices.modelName, DEFAULT_MODEL_NAME),
    companyName: cleanName(choices.companyName, DEFAULT_COMPANY_NAME),
    archetypeId: choices.archetypeId ?? DEFAULT_ARCHETYPE,
    difficultyId: choices.difficultyId ?? DEFAULT_DIFFICULTY,
    mods,
  };
}
