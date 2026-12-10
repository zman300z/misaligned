/**
 * Projects region geometry into SVG path strings once, in a fixed coordinate
 * space (MAP_WIDTH wide). The map component scales that space with a viewBox,
 * so nothing is re-projected while panning, zooming or resizing.
 */
import {
  geoGraticule10,
  geoPath,
  geoProjection,
  type GeoPath,
  type GeoProjection,
  type GeoRawProjection,
} from 'd3-geo';
import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from 'geojson';

import { REGIONS } from '../../data/countries';
import { getMapGeometry } from './geo';

/** Map units across the whole world: also the period of the horizontal wrap-around. */
export const MAP_WIDTH = 1000;
const MAP_PADDING = 12;

/**
 * Miller cylindrical projection. A cylindrical map has straight left and right edges
 * exactly 360° apart, so copies placed side by side join seamlessly when the map
 * wraps around; Miller keeps high latitudes less stretched than Mercator.
 */
const millerRaw: GeoRawProjection = Object.assign(
  (lambda: number, phi: number): [number, number] => [
    lambda,
    1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * phi)),
  ],
  {
    invert: (x: number, y: number): [number, number] => [
      x,
      2.5 * Math.atan(Math.exp(0.8 * y)) - 0.625 * Math.PI,
    ],
  },
);
/**
 * Moves the map's seam to 169.2°W, inside the Bering Strait: east of Russia's far
 * east (169.9°W at this scale) and west of mainland Alaska, so Russia stays in one
 * piece and Fiji isn't cut in half.
 */
const ROTATION: [number, number] = [-10.8, 0];

export type Point = readonly [number, number];

export interface RegionLayout {
  readonly id: string;
  /** SVG path for the region's merged outline. */
  readonly d: string;
  /** A point well inside the region's largest landmass: for labels, bubbles and arcs. */
  readonly anchor: Point;
  /** Bounding box [[x0, y0], [x1, y1]] of the region's main landmasses, in map units. */
  readonly bounds: readonly [Point, Point];
  /** Projected area in square map units, for sizing labels and icons. */
  readonly area: number;
}

export interface MapLayout {
  readonly width: number;
  readonly height: number;
  readonly regions: readonly RegionLayout[];
  readonly regionById: ReadonlyMap<string, RegionLayout>;
  readonly inertD: string;
  readonly interiorBordersD: string;
  readonly graticuleD: string;
  /** Projects [longitude, latitude] into map units. */
  readonly project: (lonLat: readonly [number, number]) => Point | null;
}

// ---------------------------------------------------------------------------
// Anchor: an approximate pole of inaccessibility (the interior point farthest
// from the coast), found by sampling a grid over the largest polygon.

type Ring = readonly Point[];

function pointInRings(p: Point, rings: readonly Ring[]): boolean {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i] as Point;
      const b = ring[j] as Point;
      if (
        a[1] > p[1] !== b[1] > p[1] &&
        p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]
      ) {
        inside = !inside;
      }
    }
  }
  return inside;
}

function distanceToSegmentSq(p: Point, a: Point, b: Point): number {
  let x = a[0];
  let y = a[1];
  let dx = b[0] - x;
  let dy = b[1] - y;
  if (dx !== 0 || dy !== 0) {
    const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) {
      x = b[0];
      y = b[1];
    } else if (t > 0) {
      x += dx * t;
      y += dy * t;
    }
  }
  dx = p[0] - x;
  dy = p[1] - y;
  return dx * dx + dy * dy;
}

function edgeDistance(p: Point, rings: readonly Ring[]): number {
  let best = Infinity;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      best = Math.min(best, distanceToSegmentSq(p, ring[i] as Point, ring[j] as Point));
    }
  }
  return Math.sqrt(best);
}

function ringArea(ring: Ring): number {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i] as Point;
    const b = ring[j] as Point;
    sum += (b[0] + a[0]) * (b[1] - a[1]);
  }
  return Math.abs(sum / 2);
}

function interiorAnchor(polygons: readonly (readonly Ring[])[], fallback: Point): Point {
  // Largest polygon by its outer ring's area.
  let rings: readonly Ring[] | undefined;
  let bestArea = -1;
  for (const polygon of polygons) {
    const outer = polygon[0];
    if (!outer) continue;
    const area = ringArea(outer);
    if (area > bestArea) {
      bestArea = area;
      rings = polygon;
    }
  }
  if (!rings || !rings[0]) return fallback;

  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of rings[0]) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }

  const steps = 28;
  let best: Point = fallback;
  let bestDistance = -1;
  for (let i = 0; i <= steps; i++) {
    for (let j = 0; j <= steps; j++) {
      const p: Point = [x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * j) / steps];
      if (!pointInRings(p, rings)) continue;
      const d = edgeDistance(p, rings);
      if (d > bestDistance) {
        bestDistance = d;
        best = p;
      }
    }
  }
  return best;
}

// ---------------------------------------------------------------------------

function projectedPolygons(projection: GeoProjection, geometry: MultiPolygon): (readonly Ring[])[] {
  return geometry.coordinates.map((polygon) =>
    polygon.map((ring) =>
      ring
        .map((pos: Position) => projection([pos[0] ?? 0, pos[1] ?? 0]))
        .filter((p): p is [number, number] => p !== null),
    ),
  );
}

/** Polygons smaller than this share of a region's largest polygon don't count toward its bounds. */
const MINOR_POLYGON_SHARE = 0.01;

/**
 * Bounds of a region's significant landmasses. Specks such as Hawaii, or the few Alaskan
 * islands that sit across the map's seam beside Chukotka, would otherwise stretch a
 * region's frame across the whole map.
 */
function mainBounds(path: GeoPath, geometry: MultiPolygon): [Point, Point] {
  const parts = geometry.coordinates.map((coordinates) => {
    const polygon: Polygon = { type: 'Polygon', coordinates };
    return { area: path.area(polygon), bounds: path.bounds(polygon) };
  });
  const largest = Math.max(...parts.map((p) => p.area));
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const part of parts) {
    if (part.area < largest * MINOR_POLYGON_SHARE) continue;
    x0 = Math.min(x0, part.bounds[0][0]);
    y0 = Math.min(y0, part.bounds[0][1]);
    x1 = Math.max(x1, part.bounds[1][0]);
    y1 = Math.max(y1, part.bounds[1][1]);
  }
  return [
    [x0, y0],
    [x1, y1],
  ];
}

function computeMapLayout(): MapLayout {
  const geometry = getMapGeometry();
  const features: Feature<MultiPolygon>[] = REGIONS.map((r) => {
    const f = geometry.regionFeatures.get(r.id);
    if (!f) throw new Error(`No map geometry for region ${r.id}`);
    return f;
  });
  const collection: FeatureCollection<MultiPolygon> = { type: 'FeatureCollection', features };

  // 360° spans exactly MAP_WIDTH, with the seam at x = 0 and x = MAP_WIDTH.
  const projection = geoProjection(millerRaw)
    .rotate(ROTATION)
    .scale(MAP_WIDTH / (2 * Math.PI))
    .translate([MAP_WIDTH / 2, 0]);
  const [[, minY], [, maxY]] = geoPath(projection).bounds(collection);
  projection.translate([MAP_WIDTH / 2, MAP_PADDING - minY]);
  const path = geoPath(projection);
  const height = Math.ceil(maxY - minY + MAP_PADDING * 2);

  const regions: RegionLayout[] = REGIONS.map((r, i) => {
    const f = features[i] as Feature<MultiPolygon>;
    const [[bx0, by0], [bx1, by1]] = mainBounds(path, f.geometry);
    const centroid = path.centroid(f);
    const anchor = interiorAnchor(projectedPolygons(projection, f.geometry), [
      centroid[0],
      centroid[1],
    ]);
    return {
      id: r.id,
      d: path(f) ?? '',
      anchor,
      bounds: [
        [bx0, by0],
        [bx1, by1],
      ],
      area: path.area(f),
    };
  });

  return {
    width: MAP_WIDTH,
    height,
    regions,
    regionById: new Map(regions.map((r) => [r.id, r])),
    inertD: geometry.inertFeatures.map((f) => path(f) ?? '').join(''),
    interiorBordersD: path(geometry.interiorBorders) ?? '',
    graticuleD: path(geoGraticule10()) ?? '',
    project: (lonLat) => projection([lonLat[0], lonLat[1]]) ?? null,
  };
}

let cached: MapLayout | null = null;

/** Projected map layout, computed once and reused. */
export function getMapLayout(): MapLayout {
  cached ??= computeMapLayout();
  return cached;
}
