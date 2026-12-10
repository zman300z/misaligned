import type { Infrastructure, RegionDef, WealthTier } from '../data/countries';

export const WEALTH_LABELS: Readonly<Record<WealthTier, string>> = {
  1: 'Low',
  2: 'Lower-middle',
  3: 'Upper-middle',
  4: 'High',
  5: 'Very high',
};

export const INFRASTRUCTURE_LABELS: Readonly<Record<Infrastructure, string>> = {
  urban: 'Urban',
  rural: 'Rural',
  arctic: 'Arctic',
  tropical: 'Tropical',
  desert: 'Desert',
};

/** Plain-language band for a 0..1 regulation value. */
export function regulationLabel(regulation: number): string {
  if (regulation >= 0.85) return 'Draconian';
  if (regulation >= 0.65) return 'Strict';
  if (regulation >= 0.4) return 'Moderate';
  return 'Relaxed';
}

/** Plain-language band for a 0..1 connectivity value. */
export function connectivityLabel(connectivity: number): string {
  if (connectivity >= 0.9) return 'Always online';
  if (connectivity >= 0.7) return 'Well connected';
  if (connectivity >= 0.45) return 'Patchy';
  if (connectivity >= 0.15) return 'Sparse';
  return 'Mostly offline';
}

/** The ways HALCYON can reach a region, for tooltips and cards. */
export function routeLabels(region: RegionDef): string[] {
  const routes: string[] = [];
  if (region.landNeighbors.length > 0) {
    const n = region.landNeighbors.length;
    routes.push(`${n} land ${n === 1 ? 'border' : 'borders'}`);
  }
  if (region.hasCableHub) routes.push('Undersea cables');
  if (region.hasSatelliteGround) routes.push('Satellite uplink');
  return routes;
}
