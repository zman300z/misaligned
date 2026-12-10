import { describe, expect, it } from 'vitest';

import {
  COUNTRY_NAMES,
  EXTRA_LAND_LINKS,
  memberNames,
  REGION_BY_ID,
  REGIONS,
  WORLD_POPULATION,
} from '../src/data/countries';

describe('region data', () => {
  it('has about 55 to 60 regions with unique ids', () => {
    expect(REGIONS.length).toBeGreaterThanOrEqual(50);
    expect(REGIONS.length).toBeLessThanOrEqual(65);
    expect(new Set(REGIONS.map((r) => r.id)).size).toBe(REGIONS.length);
    expect(Object.keys(REGION_BY_ID)).toHaveLength(REGIONS.length);
  });

  it('assigns every map shape code to at most one region', () => {
    const seen = new Map<string, string>();
    for (const region of REGIONS) {
      expect(region.isoCodes.length).toBeGreaterThan(0);
      for (const code of region.isoCodes) {
        expect(seen.get(code), `${code} is in ${seen.get(code)} and ${region.id}`).toBeUndefined();
        seen.set(code, region.id);
        expect(COUNTRY_NAMES[code], `missing display name for ${code}`).toBeTruthy();
      }
    }
  });

  it('keeps every value in its documented range', () => {
    for (const r of REGIONS) {
      const where = `region ${r.id}`;
      expect(r.population, where).toBeGreaterThan(0);
      expect(Number.isInteger(r.population), where).toBe(true);
      expect([1, 2, 3, 4, 5], where).toContain(r.wealth);
      expect(r.connectivity, where).toBeGreaterThanOrEqual(0);
      expect(r.connectivity, where).toBeLessThanOrEqual(1);
      expect(r.regulation, where).toBeGreaterThanOrEqual(0);
      expect(r.regulation, where).toBeLessThanOrEqual(1);
      expect(['urban', 'rural', 'arctic', 'tropical', 'desert'], where).toContain(r.infrastructure);
      expect(Number.isInteger(r.dataCenters), where).toBe(true);
      expect(r.dataCenters, where).toBeGreaterThanOrEqual(0);
      expect(r.dataCenters, where).toBeLessThanOrEqual(5);
      expect(r.name.length, where).toBeGreaterThan(0);
    }
  });

  it('adds up to roughly the 2026 world population', () => {
    expect(WORLD_POPULATION).toBeGreaterThan(8.1e9);
    expect(WORLD_POPULATION).toBeLessThan(8.4e9);
  });

  it('has valid, symmetric land neighbor lists', () => {
    for (const r of REGIONS) {
      expect(new Set(r.landNeighbors).size, `duplicate neighbor in ${r.id}`).toBe(
        r.landNeighbors.length,
      );
      for (const n of r.landNeighbors) {
        expect(n, `${r.id} lists itself`).not.toBe(r.id);
        const other = REGION_BY_ID[n];
        expect(other, `${r.id} lists unknown neighbor ${n}`).toBeDefined();
        expect(other?.landNeighbors, `${n} does not list ${r.id} back`).toContain(r.id);
      }
    }
  });

  it('gives islands no land neighbors', () => {
    for (const r of REGIONS.filter((x) => x.isIsland)) {
      expect(r.landNeighbors, r.id).toEqual([]);
      expect(r.hasCableHub || r.hasSatelliteGround, `${r.id} must be reachable somehow`).toBe(true);
    }
  });

  it('lists extra land links in both directions', () => {
    for (const [a, b] of EXTRA_LAND_LINKS) {
      expect(REGION_BY_ID[a]?.landNeighbors).toContain(b);
      expect(REGION_BY_ID[b]?.landNeighbors).toContain(a);
    }
  });

  it('includes the famously hard targets, and makes them hard', () => {
    for (const id of ['greenland', 'iceland', 'madagascar', 'new-zealand']) {
      const r = REGION_BY_ID[id];
      expect(r, id).toBeDefined();
      if (!r) continue;
      expect(r.isIsland, id).toBe(true);
      // Only one way in, or high regulation, or tough infrastructure.
      const singleRoute = Number(r.hasCableHub) + Number(r.hasSatelliteGround) === 1;
      const tough = r.regulation >= 0.6 || r.connectivity <= 0.3 || r.infrastructure !== 'urban';
      expect(singleRoute || tough, id).toBe(true);
    }
  });

  it('gives every region a reachable route in from somewhere', () => {
    for (const r of REGIONS) {
      const reachable = r.landNeighbors.length > 0 || r.hasCableHub || r.hasSatelliteGround;
      expect(reachable, r.id).toBe(true);
    }
  });

  it('describes merged regions by their members', () => {
    expect(memberNames(REGION_BY_ID['south-africa']!)).toEqual(['Lesotho', 'Eswatini']);
    expect(memberNames(REGION_BY_ID.malaysia!)).toContain('Singapore');
    expect(memberNames(REGION_BY_ID.germany!)).toEqual([]);
  });
});
