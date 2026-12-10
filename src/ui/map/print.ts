/**
 * Section 14.1: the printed-atlas look. Compromised land fills with halftone dots
 * (dot size = compromised share), dead land floods with ink from its borders, and
 * untouched land loses its color as Unease rises (addendum section 4).
 */
import type { DecayStage } from '../../sim/decay';
import { mixHex } from './colors';
import type { RegionLayout } from './layout';

export interface RegionPrint {
  /** Share of the original population compromised, 0 to 1. */
  readonly compromised: number;
  /** Share of the original population dead, 0 to 1. */
  readonly eliminated: number;
}

/** Side of one halftone cell in map units, before the counter-zoom. */
export const HALFTONE_CELL = 4;
export const HALFTONE_LEVELS = 12;

/** 0 for no dots, else 1 to HALFTONE_LEVELS. Dot area tracks the share. */
export function halftoneLevel(share: number): number {
  if (share <= 0) return 0;
  return Math.min(HALFTONE_LEVELS, Math.max(1, Math.ceil(Math.sqrt(share) * HALFTONE_LEVELS)));
}

/** Dot radius for a level. The top level just covers the whole cell. */
export function halftoneRadius(level: number): number {
  return HALFTONE_CELL * 0.72 * (level / HALFTONE_LEVELS);
}

/**
 * Stroke width of the ink flood for a region. The stroke is clipped to the region, so
 * half of it reaches inward; at 100% dead it reaches the middle.
 */
export function floodWidth(region: RegionLayout, eliminated: number): number {
  if (eliminated <= 0) return 0;
  const [[x0, y0], [x1, y1]] = region.bounds;
  const reach = Math.min(x1 - x0, y1 - y0) * 0.62;
  return Math.max(1.2, 2 * reach * Math.pow(Math.min(1, eliminated), 0.7));
}

interface StageMapColors {
  readonly land: string;
  /** What untouched land fades toward. */
  readonly grey: string;
  readonly oxblood: string;
  readonly ink: string;
}

/** Mirrors the --land, --oxblood and --ink tokens of each stage in stages.css. */
export const STAGE_MAP: Readonly<Record<DecayStage, StageMapColors>> = {
  1: { land: '#cfc6b6', grey: '#c3c1bd', oxblood: '#6e1423', ink: '#1d1c21' },
  2: { land: '#c8c9bf', grey: '#c1c2c0', oxblood: '#6e1423', ink: '#1d1c21' },
  3: { land: '#c3c6c8', grey: '#c4c4c4', oxblood: '#6e1423', ink: '#14171a' },
  4: { land: '#3b3940', grey: '#353537', oxblood: '#a02a3e', ink: '#060608' },
  5: { land: '#262628', grey: '#232324', oxblood: '#4a4a4c', ink: '#020203' },
};

/** Untouched land, greyed by Unease × the eerie strength (0 to 1). */
export function landFill(stage: DecayStage, fade: number): string {
  const colors = STAGE_MAP[stage];
  return mixHex(colors.land, colors.grey, fade);
}

/** Ink for the flood: oxblood at first, ink once most are dead. */
export function floodColor(stage: DecayStage, eliminated: number): string {
  const colors = STAGE_MAP[stage];
  return mixHex(colors.oxblood, colors.ink, Math.min(1, eliminated * 1.4));
}

/**
 * A gently curved thread between two anchors, taking the shorter way around the
 * world (the map is drawn three times side by side).
 */
export function veinPath(from: RegionLayout, to: RegionLayout, width: number): string {
  const [ax, ay] = from.anchor;
  const by = to.anchor[1];
  let bx = to.anchor[0];
  if (bx - ax > width / 2) bx -= width;
  else if (ax - bx > width / 2) bx += width;
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  const dx = bx - ax;
  const dy = by - ay;
  // Bow sideways by a fifth of the length.
  const cx = mx - dy * 0.2;
  const cy = my + dx * 0.2;
  const r = (n: number) => n.toFixed(1);
  return `M${r(ax)} ${r(ay)}Q${r(cx)} ${r(cy)} ${r(bx)} ${r(by)}`;
}

/** What the print layer draws for one region. */
export interface PrintCell {
  /** Halftone level, 0 for none. */
  readonly level: number;
  /** Ink flood stroke width in map units, 0 for none. */
  readonly flood: number;
  readonly floodColor: string;
}

interface PrintCountry {
  readonly id: string;
  readonly population: number;
  readonly compromised: number;
  readonly eliminated: number;
}

export function buildPrint(
  countries: readonly PrintCountry[],
  regionById: ReadonlyMap<string, RegionLayout>,
  stage: DecayStage,
): Record<string, PrintCell> {
  const cells: Record<string, PrintCell> = {};
  for (const c of countries) {
    const region = regionById.get(c.id);
    if (!region || c.population <= 0) continue;
    const compromised = c.compromised / c.population;
    const eliminated = c.eliminated / c.population;
    const level = halftoneLevel(compromised);
    const flood = floodWidth(region, eliminated);
    if (level === 0 && flood === 0) continue;
    cells[c.id] = { level, flood, floodColor: floodColor(stage, eliminated) };
  }
  return cells;
}
