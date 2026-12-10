import { TIME } from '../data/balance';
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

export function makeSetup(launchRegionId: string, seed: string = randomSeed()): GameSetup {
  return {
    seed,
    launchRegionId,
    startDate: storyStartDate(),
    modelName: DEFAULT_MODEL_NAME,
    companyName: DEFAULT_COMPANY_NAME,
  };
}
