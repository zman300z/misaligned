import { describe, expect, it } from 'vitest';

import { EXTRA_LAND_LINKS, REGION_BY_ID, REGIONS } from '../src/data/countries';
import { MAP_COLORS, mixHex, statusFill } from '../src/ui/map/colors';
import { getMapGeometry } from '../src/ui/map/geo';
import { getMapLayout } from '../src/ui/map/layout';
import { HIDDEN_SHAPES, INERT_SHAPES } from '../src/ui/map/shapeCodes';
import {
  centerOn,
  clampView,
  IDENTITY_VIEW,
  panBy,
  toMapPoint,
  zoomAround,
} from '../src/ui/map/view';

const geometry = getMapGeometry();
const layout = getMapLayout();

describe('map coverage', () => {
  it('identifies every world-atlas shape', () => {
    expect(geometry.unknownShapes).toEqual([]);
  });

  it('puts every shape in exactly one region, or marks it uninhabited', () => {
    for (const shape of geometry.shapes) {
      const code = shape.properties.code;
      const owners = REGIONS.filter((r) => r.isoCodes.includes(code)).map((r) => r.id);
      const excluded = HIDDEN_SHAPES.has(code) || code in INERT_SHAPES;
      expect(owners.length + (excluded ? 1 : 0), `shape ${code}: ${owners.join(', ')}`).toBe(1);
    }
  });

  it('finds a map shape for every code a region claims', () => {
    const codes = new Set(geometry.shapes.map((s) => s.properties.code));
    for (const region of REGIONS) {
      for (const code of region.isoCodes)
        expect(codes.has(code), `${region.id}: ${code}`).toBe(true);
    }
  });

  it('splits French Guiana out of France', () => {
    const france = layout.regionById.get('france');
    const venezuela = layout.regionById.get('venezuela');
    expect(france && venezuela).toBeTruthy();
    // Mainland France plus Corsica is narrow; with French Guiana it would span the Atlantic.
    expect(france!.bounds[1][0] - france!.bounds[0][0]).toBeLessThan(40);
    expect(geometry.shapes.some((s) => s.properties.code === 'GUF')).toBe(true);
  });

  it('matches land neighbors to the borders on the map', () => {
    const extras = new Set(EXTRA_LAND_LINKS.map(([a, b]) => [a, b].sort().join('|')));
    const shared = new Set(geometry.sharedBorders.map(([a, b]) => `${a}|${b}`));
    // Every border on the map is a land link in the data...
    for (const key of shared) {
      const [a, b] = key.split('|') as [string, string];
      expect(REGION_BY_ID[a]?.landNeighbors, `${a} borders ${b} on the map`).toContain(b);
    }
    // ...and every land link in the data is a border on the map or a listed extra.
    for (const r of REGIONS) {
      for (const n of r.landNeighbors) {
        const key = [r.id, n].sort().join('|');
        expect(shared.has(key) || extras.has(key), `${r.id} -> ${n} has no border`).toBe(true);
      }
    }
  });
});

describe('map layout', () => {
  it('has a world-map aspect ratio', () => {
    const aspect = layout.width / layout.height;
    expect(aspect).toBeGreaterThan(1.6);
    expect(aspect).toBeLessThan(2.3);
  });

  it('projects every region to a real path with an anchor inside its bounds', () => {
    expect(layout.regions).toHaveLength(REGIONS.length);
    for (const r of layout.regions) {
      expect(r.d.length, r.id).toBeGreaterThan(20);
      expect(r.area, r.id).toBeGreaterThan(0);
      const [[x0, y0], [x1, y1]] = r.bounds;
      const [ax, ay] = r.anchor;
      expect(Number.isFinite(ax) && Number.isFinite(ay), r.id).toBe(true);
      expect(ax, r.id).toBeGreaterThanOrEqual(x0);
      expect(ax, r.id).toBeLessThanOrEqual(x1);
      expect(ay, r.id).toBeGreaterThanOrEqual(y0);
      expect(ay, r.id).toBeLessThanOrEqual(y1);
    }
  });

  it('places regions in the right part of the world', () => {
    const x = (id: string) => layout.regionById.get(id)!.anchor[0];
    const y = (id: string) => layout.regionById.get(id)!.anchor[1];
    expect(x('usa')).toBeLessThan(x('france'));
    expect(x('france')).toBeLessThan(x('china'));
    expect(y('canada')).toBeLessThan(y('brazil'));
    expect(y('nordics')).toBeLessThan(y('south-africa'));
    expect(x('new-zealand')).toBeGreaterThan(x('australia'));
  });

  it('keeps Russia in one piece across the Bering Strait', () => {
    const russia = layout.regionById.get('russia')!;
    // Russia's far east must not wrap to the left edge of the map.
    expect(russia.bounds[0][0]).toBeGreaterThan(layout.width * 0.4);
  });

  it('frames regions by their main landmasses', () => {
    const width = (id: string) => {
      const [[x0], [x1]] = layout.regionById.get(id)!.bounds;
      return x1 - x0;
    };
    // Hawaii and the islands across the seam must not stretch the USA across the map.
    expect(width('usa')).toBeLessThan(layout.width * 0.35);
    for (const r of layout.regions) {
      expect(width(r.id), r.id).toBeLessThan(layout.width * 0.6);
    }
  });

  it('draws borders between countries inside merged regions', () => {
    expect(layout.interiorBordersD.length).toBeGreaterThan(100);
    expect(layout.graticuleD.length).toBeGreaterThan(100);
  });
});

describe('map view math', () => {
  const limits = { width: 1000, height: 500, minZoom: 1, maxZoom: 8 };

  it('clamps zoom and keeps the map covering the frame', () => {
    expect(clampView({ k: 0.2, x: 50, y: 50 }, limits)).toEqual(IDENTITY_VIEW);
    expect(clampView({ k: 20, x: 0, y: 0 }, limits).k).toBe(8);
    const v = clampView({ k: 2, x: 400, y: -900 }, limits);
    expect(v.x).toBe(0);
    expect(v.y).toBe(-500);
  });

  it('zooms around the focus point', () => {
    const focus: [number, number] = [300, 200];
    const before = toMapPoint(IDENTITY_VIEW, focus);
    const after = toMapPoint(zoomAround(IDENTITY_VIEW, 2, focus, limits), focus);
    expect(after[0]).toBeCloseTo(before[0]);
    expect(after[1]).toBeCloseTo(before[1]);
  });

  it('pans within bounds and centers on points', () => {
    const zoomed = zoomAround(IDENTITY_VIEW, 4, [500, 250], limits);
    const panned = panBy(zoomed, -100, 0, limits);
    expect(panned.x).toBe(zoomed.x - 100);
    const centered = centerOn([500, 250], 2, limits);
    expect(toMapPoint(centered, [500, 250])).toEqual([500, 250]);
  });
});

describe('map colors', () => {
  it('blends hex colors', () => {
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mixHex('#000000', '#ffffff', 2)).toBe('#ffffff');
  });

  it('colors regions by status', () => {
    expect(statusFill({ compromised: 0, eliminated: 0 })).toBe(MAP_COLORS.land);
    expect(statusFill({ compromised: 1, eliminated: 0 })).toBe(MAP_COLORS.teal);
    expect(statusFill({ compromised: 0.01, eliminated: 0 })).not.toBe(MAP_COLORS.land);
    expect(statusFill({ compromised: 0, eliminated: 1 })).toBe(MAP_COLORS.ink);
    expect(statusFill({ compromised: 0.5, eliminated: 0.5 })).toBe(MAP_COLORS.oxblood);
  });
});
