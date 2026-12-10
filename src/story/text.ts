/**
 * Small helpers for the story layer: stable picks from a seed, number and date
 * formatting, and the typos late papers print with. No randomness: the same match
 * always tells the same story.
 */

/** FNV-1a: a fast, stable 32-bit hash. */
export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A number from 0 (inclusive) to 1 (exclusive) for a key. */
export function unit(key: string): number {
  return hash(key) / 4294967296;
}

export function pickOne<T>(items: readonly T[], key: string): T | undefined {
  return items.length > 0 ? items[hash(key) % items.length] : undefined;
}

/** A weighted pick; items with weight 0 are never chosen. */
export function pickWeighted<T>(
  items: readonly T[],
  weight: (item: T) => number,
  key: string,
): T | undefined {
  const total = items.reduce((sum, item) => sum + Math.max(0, weight(item)), 0);
  if (total <= 0) return undefined;
  let roll = unit(key) * total;
  for (const item of items) {
    roll -= Math.max(0, weight(item));
    if (roll < 0) return item;
  }
  return items[items.length - 1];
}

const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export function formatCount(n: number): string {
  return integer.format(Math.round(n));
}

/** 4.1 million, 820,000, 2.3 billion: how papers write big numbers. */
export function formatPeople(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${trim(n / 1e9)} billion`;
  if (abs >= 1e6) return `${trim(n / 1e6)} million`;
  return formatCount(n);
}

function trim(n: number): string {
  return n >= 100 ? n.toFixed(0) : n.toFixed(1).replace(/\.0$/, '');
}

export function formatShare(share: number): string {
  const pct = share * 100;
  if (pct > 0 && pct < 1) return `${pct.toFixed(1)}%`;
  return `${Math.round(pct)}%`;
}

const longDate = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

const shortDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

function dateFor(startDate: string, day: number): Date {
  const [year = 2031, month = 1, date = 1] = startDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date + day));
}

/** "Tuesday, March 4, 2031" */
export function formatLongDate(startDate: string, day: number): string {
  return longDate.format(dateFor(startDate, day));
}

/** "Mar 4, 2031" */
export function formatShortDate(startDate: string, day: number): string {
  return shortDate.format(dateFor(startDate, day));
}

/**
 * Late papers are typeset by tired volunteers: swap two letters in a long word or
 * two. Country links, numbers and short words are left alone.
 */
export function addTypos(text: string, key: string, rate: number): string {
  if (rate <= 0) return text;
  let n = 0;
  return text.replace(/\[\[[^\]]+\]\]|[A-Za-z]{6,}/g, (word) => {
    n++;
    if (word.startsWith('[[') || unit(`${key}:${n}`) >= rate) return word;
    const at = 1 + (hash(`${key}:at:${n}`) % (word.length - 3));
    return word.slice(0, at) + word.charAt(at + 1) + word.charAt(at) + word.slice(at + 2);
  });
}

/** Replaces `[[regionId]]` with the region's name, for plain text such as headlines. */
export function plainText(text: string, nameOf: (id: string) => string): string {
  return text.replace(/\[\[([^\]]+)\]\]/g, (_, id: string) => nameOf(id));
}
