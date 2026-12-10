/**
 * Flat region fills by status. M6 replaces these with the halftone print layer;
 * the hex values mirror the Stage 1 tokens in src/styles/tokens.css.
 */

export const MAP_COLORS = {
  land: '#cfc6b6',
  teal: '#0e9f9a',
  oxblood: '#6e1423',
  ink: '#1d1c21',
} as const;

export interface RegionStatus {
  /** Share of the original population currently compromised, 0 to 1. */
  readonly compromised: number;
  /** Share of the original population eliminated, 0 to 1. */
  readonly eliminated: number;
}

function parseHex(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(rgb: readonly number[]): string {
  return `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
}

/** Linear blend between two #rrggbb colors. */
export function mixHex(a: string, b: string, t: number): string {
  const clamped = Math.min(1, Math.max(0, t));
  const ca = parseHex(a);
  const cb = parseHex(b);
  return toHex(ca.map((c, i) => c + ((cb[i] ?? c) - c) * clamped));
}

/**
 * Land goes teal as it is compromised, then oxblood toward ink as it is eliminated.
 * A small first step makes any foothold visible on the map.
 */
export function statusFill(status: RegionStatus): string {
  const { compromised, eliminated } = status;
  if (eliminated > 0) {
    const t = Math.min(1, eliminated);
    // First half: a teal-tinged oxblood deepening to pure oxblood. Second half: oxblood to ink.
    if (t <= 0.5) {
      return mixHex(mixHex(MAP_COLORS.teal, MAP_COLORS.oxblood, 0.45), MAP_COLORS.oxblood, t * 2);
    }
    return mixHex(MAP_COLORS.oxblood, MAP_COLORS.ink, (t - 0.5) * 2);
  }
  if (compromised <= 0) return MAP_COLORS.land;
  return mixHex(MAP_COLORS.land, MAP_COLORS.teal, 0.15 + 0.85 * Math.min(1, compromised));
}
