/**
 * Loads the world-atlas TopoJSON and turns it into region geometry:
 * splits shapes that span continents, merges each region's countries into one
 * outline, and builds border meshes. Pure functions with no React, so the tests
 * can check map coverage in Node.
 */
import { geoCentroid } from 'd3-geo';
import type { Feature, MultiLineString, MultiPolygon as GeoMultiPolygon } from 'geojson';
import { feature, merge, mesh, neighbors } from 'topojson-client';
import type { GeometryCollection, MultiPolygon, Polygon, Topology } from 'topojson-specification';
import worldJson from 'world-atlas/countries-110m.json';

import { REGIONS } from '../../data/countries';
import {
  HIDDEN_SHAPES,
  INERT_SHAPES,
  NAMED_SHAPES,
  NUMERIC_TO_ALPHA3,
  SHAPE_SPLITS,
} from './shapeCodes';

interface ShapeProps {
  code: string;
  name: string;
}

export type ShapeGeometry = (Polygon<ShapeProps> | MultiPolygon<ShapeProps>) & {
  properties: ShapeProps;
};

export interface MapGeometry {
  readonly topology: Topology;
  /** Every shape after splits, tagged with its alpha-3 code. */
  readonly shapes: readonly ShapeGeometry[];
  /** Codes of world-atlas shapes that could not be identified (should be empty). */
  readonly unknownShapes: readonly string[];
  /** Region id for every shape code that belongs to a region. */
  readonly regionOfCode: ReadonlyMap<string, string>;
  /** One merged outline per region, keyed by region id. */
  readonly regionFeatures: ReadonlyMap<string, Feature<GeoMultiPolygon>>;
  /** Uninhabited land drawn without interaction. */
  readonly inertFeatures: readonly Feature<GeoMultiPolygon>[];
  /** Hairline borders between countries inside the same region. */
  readonly interiorBorders: MultiLineString;
  /** Region pairs that share a land border on the map, each pair sorted. */
  readonly sharedBorders: readonly (readonly [string, string])[];
}

const world = worldJson as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;

function shapeCode(geometry: { id?: string | number; properties?: { name?: string } }): string {
  if (geometry.id !== undefined) {
    const code = NUMERIC_TO_ALPHA3[String(geometry.id)];
    if (code) return code;
  }
  const name = geometry.properties?.name ?? '';
  return NAMED_SHAPES[name] ?? `?${geometry.id ?? name}`;
}

function polygonCentroid(topology: Topology, arcs: number[][]): [number, number] {
  const f = feature(topology, { type: 'Polygon', arcs } as Polygon);
  return geoCentroid(f) as [number, number];
}

/** Splits shapes per SHAPE_SPLITS and tags every shape with its code. */
function buildShapes(topology: Topology, collection: GeometryCollection<{ name: string }>) {
  const shapes: ShapeGeometry[] = [];
  for (const g of collection.geometries) {
    if (g.type !== 'Polygon' && g.type !== 'MultiPolygon') continue;
    const code = shapeCode(g);
    const name = g.properties?.name ?? code;
    const split = SHAPE_SPLITS.find((s) => s.from === code);
    if (!split || g.type !== 'MultiPolygon') {
      shapes.push({ ...g, properties: { code, name } } as ShapeGeometry);
      continue;
    }
    const keep: number[][][] = [];
    const moved: number[][][] = [];
    for (const polygonArcs of g.arcs) {
      (split.test(polygonCentroid(topology, polygonArcs)) ? moved : keep).push(polygonArcs);
    }
    shapes.push({ type: 'MultiPolygon', arcs: keep, properties: { code, name } } as ShapeGeometry);
    if (moved.length > 0) {
      shapes.push({
        type: 'MultiPolygon',
        arcs: moved,
        properties: { code: split.to, name: split.to },
      } as ShapeGeometry);
    }
  }
  return shapes;
}

function computeMapGeometry(): MapGeometry {
  const shapes = buildShapes(world, world.objects.countries);

  const regionOfCode = new Map<string, string>();
  for (const region of REGIONS)
    for (const code of region.isoCodes) regionOfCode.set(code, region.id);

  const unknownShapes = shapes.map((s) => s.properties.code).filter((code) => code.startsWith('?'));

  const byRegion = new Map<string, ShapeGeometry[]>();
  const inert: ShapeGeometry[] = [];
  for (const shape of shapes) {
    const code = shape.properties.code;
    if (HIDDEN_SHAPES.has(code)) continue;
    const regionId = regionOfCode.get(code);
    if (regionId) {
      const list = byRegion.get(regionId) ?? [];
      list.push(shape);
      byRegion.set(regionId, list);
    } else if (INERT_SHAPES[code]) {
      inert.push(shape);
    }
  }

  const regionFeatures = new Map<string, Feature<GeoMultiPolygon>>();
  for (const region of REGIONS) {
    const members = byRegion.get(region.id) ?? [];
    regionFeatures.set(region.id, {
      type: 'Feature',
      id: region.id,
      properties: { id: region.id },
      geometry: merge(world, members),
    });
  }

  const inertFeatures = inert.map<Feature<GeoMultiPolygon>>((shape) => ({
    type: 'Feature',
    id: shape.properties.code,
    properties: { code: shape.properties.code },
    geometry: merge(world, [shape]),
  }));

  const allShapes: GeometryCollection<ShapeProps> = {
    type: 'GeometryCollection',
    geometries: shapes,
  };
  const regionOf = (g: { properties?: ShapeProps | null }) =>
    regionOfCode.get(g.properties?.code ?? '') ?? null;
  const interiorBorders = mesh(world, allShapes, (a, b) => {
    if (a === b) return false;
    const ra = regionOf(a as ShapeGeometry);
    return ra !== null && ra === regionOf(b as ShapeGeometry);
  });

  const pairs = new Set<string>();
  const adjacency = neighbors(shapes);
  shapes.forEach((shape, i) => {
    const ra = regionOf(shape);
    if (!ra) return;
    for (const j of adjacency[i] ?? []) {
      const other = shapes[j];
      const rb = other ? regionOf(other) : null;
      if (rb && rb !== ra) pairs.add([ra, rb].sort().join('|'));
    }
  });
  const sharedBorders = [...pairs].sort().map((p) => p.split('|') as [string, string]);

  return {
    topology: world,
    shapes,
    unknownShapes,
    regionOfCode,
    regionFeatures,
    inertFeatures,
    interiorBorders,
    sharedBorders,
  };
}

let cached: MapGeometry | null = null;

/** Region geometry, computed once and reused. */
export function getMapGeometry(): MapGeometry {
  cached ??= computeMapGeometry();
  return cached;
}
