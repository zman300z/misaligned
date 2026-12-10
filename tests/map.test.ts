import { describe, expect, it } from 'vitest';

import { EXTRA_LAND_LINKS, REGION_BY_ID, REGIONS } from '../src/data/countries';
import { MAP_COLORS, mixHex, statusFill } from '../src/ui/map/colors';
import { getMapGeometry } from '../src/ui/map/geo';
import { getMapLayout } from '../src/ui/map/layout';
import { HIDDEN_SHAPES, INERT_SHAPES } from '../src/ui/map/shapeCodes';
import { toScreen, wrapScreenX, type MapTransform } from '../src/ui/map/mapProjector';
import { decay, isStopped, MAX_SPEED, releaseVelocity } from '../src/ui/map/momentum';
import {
  centerOn,
  clampView,
  fitView,
  fitZoom,
  isCovered,
  nearestX,
  panBy,
  toMapPoint,
  visibleFrame,
  wrapX,
  zoomAround,
  type ViewLimits,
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
  const exact: ViewLimits = {
    width: 1000,
    height: 500,
    frame: { x: 0, y: 0, width: 1000, height: 500 },
    maxZoom: 8,
  };
  // A container twice as wide as the map's shape: the frame shows extra width.
  const wide: ViewLimits = { ...exact, frame: visibleFrame(1000, 500, 2000, 500) };

  it('works out the visible frame for any container', () => {
    expect(visibleFrame(1000, 500, 2000, 500)).toEqual({ x: -500, y: 0, width: 2000, height: 500 });
    expect(visibleFrame(1000, 500, 500, 500)).toEqual({ x: 0, y: -250, width: 1000, height: 1000 });
    expect(visibleFrame(1000, 500, 0, 0)).toEqual(exact.frame);
  });

  it('fits by covering the frame, so nothing shows past the map', () => {
    expect(fitZoom(exact)).toBe(1);
    expect(fitZoom(wide)).toBe(2);
    const fit = fitView(wide);
    expect(fit.k).toBe(2);
    // The world fills the frame's width exactly; its height overflows and can be dragged.
    expect(fit.x).toBe(wide.frame.x);
    expect(fit.y).toBe(-250);
  });

  it('clamps zoom between fit and 8 times fit', () => {
    expect(clampView({ k: 0.2, x: 0, y: 0 }, wide).k).toBe(2);
    expect(clampView({ k: 100, x: 0, y: 0 }, wide).k).toBe(16);
  });

  it('never shows empty space above or below the map', () => {
    const fit = fitView(exact);
    expect(panBy(fit, 0, 80, exact).y).toBe(0);
    expect(panBy(fit, 0, -80, exact).y).toBe(0);
    const zoomed = zoomAround(fit, 2, [500, 250], exact);
    expect(panBy(zoomed, 0, 10_000, exact).y).toBe(0);
    expect(panBy(zoomed, 0, -10_000, exact).y).toBe(500 - 1000);
  });

  it('drags sideways at every zoom, wrapping around the world', () => {
    const fit = fitView(exact);
    expect(panBy(fit, -100, 0, exact).x).toBe(fit.x - 100);
    expect(panBy(fit, 100, 0, exact).x).toBe(fit.x + 100);
    // A whole world width later the view is the same.
    expect(panBy(fit, 1000, 0, exact).x).toBeCloseTo(fit.x);
    for (const dx of [-2600, -700, 333, 1900]) {
      const v = panBy(fit, dx, 0, exact);
      expect(Math.abs(v.x - exact.frame.x)).toBeLessThanOrEqual(500);
      expect(wrapX(v.x + 3000, 1, exact)).toBeCloseTo(v.x);
    }
  });

  it('zooms around the focus point', () => {
    const fit = fitView(exact);
    const focus: [number, number] = [300, 200];
    const before = toMapPoint(fit, focus);
    const after = toMapPoint(zoomAround(fit, 2, focus, exact, false), focus);
    expect(after[0]).toBeCloseTo(before[0]);
    expect(after[1]).toBeCloseTo(before[1]);
  });

  it('centers on points and takes the short way for animations', () => {
    const centered = centerOn([500, 250], 2, exact);
    expect(toMapPoint(centered, [500, 250])).toEqual([500, 250]);
    const target = { k: 2, x: -1900, y: 0 };
    expect(nearestX(target, 0, exact).x).toBe(100);
    expect(isCovered({ k: 2, x: 100, y: 0 }, exact)).toBe(true);
    expect(isCovered({ k: 2, x: -1900, y: 0 }, exact)).toBe(false);
  });
});

describe('map wrap-around', () => {
  it('spans exactly one world width, joining Alaska and Russia across the seam', () => {
    const russia = layout.regionById.get('russia')!;
    const usa = layout.regionById.get('usa')!;
    expect(russia.bounds[1][0]).toBeGreaterThan(layout.width - 15);
    expect(usa.bounds[0][0]).toBeLessThan(15);
    // The seam is at 169.2°W: just east of it is the left edge, just west the right edge.
    const justEast = layout.project([-169.19, 0])!;
    const justWest = layout.project([-169.21, 0])!;
    expect(justEast[0]).toBeCloseTo(0.01 * (layout.width / 360), 2);
    expect(justWest[0]).toBeCloseTo(layout.width - 0.01 * (layout.width / 360), 2);
  });

  it('wraps overlay positions onto the copy that is on screen', () => {
    const t: MapTransform = { scale: 2, tx: -300, ty: 0, period: 2000 };
    expect(wrapScreenX(2500, t)).toBe(500);
    expect(wrapScreenX(-100, t)).toBe(1900);
    expect(wrapScreenX(-100, t, 150)).toBe(-100);
    expect(toScreen(t, [100, 50])).toEqual([1900, 100]);
  });
});

describe('map fling', () => {
  it('measures release velocity from the last moments of a drag', () => {
    const samples = [
      { t: 0, x: 0, y: 0 },
      { t: 200, x: 10, y: 0 },
      { t: 250, x: 60, y: 10 },
      { t: 280, x: 90, y: 16 },
    ];
    const v = releaseVelocity(samples, 280)!;
    expect(v[0]).toBeCloseTo(80 / 80);
    expect(v[1]).toBeCloseTo(16 / 80);
    // Holding still before letting go: no fling.
    expect(releaseVelocity(samples, 600)).toBeNull();
    // A wild flick is capped.
    const flick = releaseVelocity(
      [
        { t: 0, x: 0, y: 0 },
        { t: 10, x: 900, y: 0 },
      ],
      10,
    )!;
    expect(Math.hypot(...flick)).toBeCloseTo(MAX_SPEED);
  });

  it('slows down smoothly and stops', () => {
    let v: [number, number] = [2, 0];
    let frames = 0;
    while (!isStopped(v) && frames < 1000) {
      const next = decay(v, 16);
      expect(next[0]).toBeLessThan(v[0]);
      v = next;
      frames++;
    }
    expect(frames).toBeGreaterThan(30);
    expect(frames).toBeLessThan(200);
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
