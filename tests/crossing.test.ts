import { describe, expect, it } from 'vitest';

import { CROSSING } from '../src/data/balance';
import {
  canReceive,
  crossingChance,
  hasRoute,
  pressure,
  rollCrossings,
  routeOpen,
  targetWeight,
} from '../src/sim/crossing';
import { Rng } from '../src/sim/rng';
import { NEUTRAL_MODIFIERS } from '../src/sim/stats';
import type { CountryState } from '../src/sim/types';
import { makeCountry, makeRegion, region } from './simHelpers';

const mods = NEUTRAL_MODIFIERS;
const blocked = (b: Partial<CountryState['blocks']>) => ({
  airGapped: false,
  cablesCut: false,
  satelliteBlocked: false,
  ...b,
});

describe('crossing helpers (7.2)', () => {
  it('measures pressure as the square root of the compromised share', () => {
    expect(pressure(makeCountry({ compromised: 250_000 }))).toBeCloseTo(0.5);
    expect(pressure(makeCountry({ compromised: 0 }))).toBe(0);
    expect(pressure(makeCountry({ population: 10, compromised: 0, eliminated: 10 }))).toBe(0);
  });

  it('knows which regions have each route', () => {
    const r = makeRegion({ landNeighbors: ['b'], hasCableHub: true });
    expect(hasRoute('land', r)).toBe(true);
    expect(hasRoute('cable', r)).toBe(true);
    expect(hasRoute('satellite', r)).toBe(false);
  });

  it('closes routes that humanity has blocked', () => {
    const c = makeCountry({ blocks: blocked({ cablesCut: true }) });
    expect(routeOpen('cable', c)).toBe(false);
    expect(routeOpen('land', c)).toBe(true);
    expect(routeOpen('satellite', c)).toBe(true);
  });

  it('only seeds regions with nobody reached and someone left', () => {
    expect(canReceive(makeCountry())).toBe(true);
    expect(canReceive(makeCountry({ compromised: 1 }))).toBe(false);
    expect(canReceive(makeCountry({ population: 5, eliminated: 5 }))).toBe(false);
  });

  it('scales chance by route, pressure and trait multiplier', () => {
    const source = makeCountry({ compromised: 1_000_000 });
    expect(crossingChance('cable', source, mods)).toBeCloseTo(CROSSING.chance.cable);
    const boosted = { ...mods, routes: { ...mods.routes, cable: 3 } };
    expect(crossingChance('cable', source, boosted)).toBeCloseTo(CROSSING.chance.cable * 3);
    expect(crossingChance('land', makeCountry(), mods)).toBe(0);
    expect(targetWeight(makeRegion({ connectivity: 0.4, population: 4_000_000 }))).toBeCloseTo(
      (CROSSING.targetWeightFloor + 0.4) * 2,
    );
    // A big market outweighs a tiny remote one with similar connectivity.
    expect(targetWeight(region('usa'))).toBeGreaterThan(targetWeight(region('greenland')) * 20);
  });
});

describe('rollCrossings (7.2)', () => {
  // Full pressure everywhere it's compromised, and a huge route multiplier, so every roll succeeds.
  const certain = { ...mods, routes: { land: 1000, cable: 1000, satellite: 1000 } };

  it('seeds land neighbors, and only them', () => {
    const regions = [
      makeRegion({ id: 'a', landNeighbors: ['b'] }),
      makeRegion({ id: 'b', landNeighbors: ['a'] }),
      makeRegion({ id: 'c' }),
    ];
    const countries = [
      makeCountry({ id: 'a', compromised: 1_000_000 }),
      makeCountry({ id: 'b' }),
      makeCountry({ id: 'c' }),
    ];
    const result = rollCrossings(regions, countries, certain, Rng.fromSeed('land'));
    expect(result.map((c) => [c.route, c.fromId, c.toId])).toEqual([['land', 'a', 'b']]);
    expect(result[0]!.users).toBeGreaterThanOrEqual(CROSSING.seedUsers.min);
    expect(result[0]!.users).toBeLessThanOrEqual(CROSSING.seedUsers.max);
  });

  it('respects an air-gap on either side', () => {
    const regions = [
      makeRegion({ id: 'a', landNeighbors: ['b'] }),
      makeRegion({ id: 'b', landNeighbors: ['a'] }),
    ];
    const sourceGapped = [
      makeCountry({ id: 'a', compromised: 1_000_000, blocks: blocked({ airGapped: true }) }),
      makeCountry({ id: 'b' }),
    ];
    const targetGapped = [
      makeCountry({ id: 'a', compromised: 1_000_000 }),
      makeCountry({ id: 'b', blocks: blocked({ airGapped: true }) }),
    ];
    expect(rollCrossings(regions, sourceGapped, certain, Rng.fromSeed('g1'))).toEqual([]);
    expect(rollCrossings(regions, targetGapped, certain, Rng.fromSeed('g2'))).toEqual([]);
  });

  it('sends cables only between open cable hubs', () => {
    const regions = [
      makeRegion({ id: 'a', hasCableHub: true }),
      makeRegion({ id: 'b', hasCableHub: true }),
      makeRegion({ id: 'c', hasCableHub: false }),
      makeRegion({ id: 'd', hasCableHub: true }),
    ];
    const countries = [
      makeCountry({ id: 'a', compromised: 1_000_000 }),
      makeCountry({ id: 'b', blocks: blocked({ cablesCut: true }) }),
      makeCountry({ id: 'c' }),
      makeCountry({ id: 'd' }),
    ];
    for (let i = 0; i < 20; i++) {
      const result = rollCrossings(regions, countries, certain, Rng.fromSeed(`cable-${i}`));
      expect(result.map((c) => [c.route, c.toId])).toEqual([['cable', 'd']]);
    }
  });

  it('sends satellites only between open ground stations', () => {
    const regions = [
      makeRegion({ id: 'a', hasSatelliteGround: true }),
      makeRegion({ id: 'b', hasSatelliteGround: true }),
      makeRegion({ id: 'c', hasSatelliteGround: true }),
    ];
    const countries = [
      makeCountry({ id: 'a', compromised: 1_000_000 }),
      makeCountry({ id: 'b', blocks: blocked({ satelliteBlocked: true }) }),
      makeCountry({ id: 'c' }),
    ];
    const result = rollCrossings(regions, countries, certain, Rng.fromSeed('sat'));
    expect(result.map((c) => [c.route, c.toId])).toEqual([['satellite', 'c']]);
    const sourceBlocked = countries.map((c, i) =>
      i === 0 ? { ...c, blocks: blocked({ satelliteBlocked: true }) } : c,
    );
    expect(rollCrossings(regions, sourceBlocked, certain, Rng.fromSeed('sat2'))).toEqual([]);
  });

  it('seeds each region at most once a day', () => {
    const regions = [
      makeRegion({ id: 'a', landNeighbors: ['c'], hasCableHub: true }),
      makeRegion({ id: 'b', landNeighbors: ['c'], hasCableHub: true }),
      makeRegion({ id: 'c', landNeighbors: ['a', 'b'], hasCableHub: true }),
    ];
    const countries = [
      makeCountry({ id: 'a', compromised: 1_000_000 }),
      makeCountry({ id: 'b', compromised: 1_000_000 }),
      makeCountry({ id: 'c' }),
    ];
    const result = rollCrossings(regions, countries, certain, Rng.fromSeed('once'));
    expect(result.filter((c) => c.toId === 'c')).toHaveLength(1);
  });

  it('does nothing without compromised regions', () => {
    const regions = [makeRegion({ id: 'a', landNeighbors: ['b'] }), makeRegion({ id: 'b' })];
    const countries = [makeCountry({ id: 'a' }), makeCountry({ id: 'b' })];
    expect(rollCrossings(regions, countries, certain, Rng.fromSeed('none'))).toEqual([]);
  });
});
