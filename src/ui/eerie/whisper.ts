import { EERIE } from '../../data/balance';
import { WHISPERS, type WhisperMood } from '../../data/eerieText';

interface WhisperCountry {
  readonly id: string;
  readonly population: number;
  readonly compromised: number;
  readonly eliminated: number;
  readonly alarm: number;
}

/** Days a whisper (or its absence) stays the same, so hovering never flips it. */
const WINDOW_DAYS = 4;

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

export function whisperMood(c: WhisperCountry): WhisperMood {
  const pop = Math.max(1, c.population);
  const dead = c.eliminated / pop;
  if (dead > 0.9) return 'empty';
  if (dead > 0.01) return 'dying';
  if (c.alarm >= 50) return 'alarmed';
  if (c.compromised / pop >= 0.6) return 'owned';
  if (c.compromised > 0) return 'spreading';
  return 'untouched';
}

/**
 * Sometimes HALCYON adds a line of its own to a region's tooltip. The same region on
 * the same few days always gets the same answer. `strength` is the eerie setting.
 */
export function whisperFor(
  c: WhisperCountry,
  day: number,
  unease: number,
  strength: number,
): string | null {
  if (strength <= 0) return null;
  const window = Math.floor(day / WINDOW_DAYS);
  const chance = (EERIE.whisper.base + EERIE.whisper.unease * unease) * strength;
  if (hash(`${c.id}:${window}`) >= chance) return null;
  const lines = WHISPERS[whisperMood(c)];
  return lines[Math.floor(hash(`${c.id}:${window}:line`) * lines.length)] ?? null;
}
