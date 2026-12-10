/**
 * Thin, failure-proof wrapper over localStorage. Saves, settings and the profile
 * are layered on top of this in M8. Every call survives private browsing,
 * disabled storage and non-browser environments (tests, the balance bot).
 */

const PREFIX = 'misaligned:';

export const STORAGE_KEYS = {
  seenColdOpen: `${PREFIX}seen-cold-open`,
  autosave: `${PREFIX}autosave`,
  autoCollectBubbles: `${PREFIX}auto-collect-bubbles`,
  profile: `${PREFIX}profile`,
  eerie: `${PREFIX}eerie`,
  reduceMotion: `${PREFIX}reduce-motion`,
  story: `${PREFIX}story`,
  pressPause: `${PREFIX}press-pause`,
  audio: `${PREFIX}audio`,
} as const;

function storage(): Storage | null {
  try {
    // Check for a browser window first: Node 25+ has its own lazy global localStorage
    // that prints a warning just from being read, which the bot and tests should never trigger.
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const candidate = window.localStorage;
    return typeof candidate.getItem === 'function' ? candidate : null;
  } catch {
    return null;
  }
}

export function readString(key: string): string | null {
  try {
    return storage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function writeString(key: string, value: string): boolean {
  try {
    const store = storage();
    if (!store) return false;
    store.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function readFlag(key: string): boolean {
  return readString(key) === '1';
}

export function writeFlag(key: string, value: boolean): void {
  writeString(key, value ? '1' : '0');
}

export function hasAutosave(): boolean {
  return readString(STORAGE_KEYS.autosave) !== null;
}
