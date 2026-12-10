import { describe, expect, it } from 'vitest';

import { ELIMINATION, LAUNCH, SPREAD } from '../src/data/balance';
import { eliminations, expectedEliminations, lethalityMod } from '../src/sim/eliminations';
import { clamp, roundStochastic } from '../src/sim/math';
import { Rng } from '../src/sim/rng';
import {
  actionsPenalty,
  connectivityMod,
  expectedSpread,
  infrastructureMod,
  internalSpread,
  launchFloor,
  localReach,
  susceptibleFraction,
  wealthMod,
} from '../src/sim/spread';
import { NEUTRAL_MODIFIERS, type Modifiers } from '../src/sim/stats';
import { makeCountry, makeRegion } from './simHelpers';

const stats = { reach: 20, disruption: 0, lethality: 0 };
const mods = NEUTRAL_MODIFIERS;

describe('math helpers', () => {
  it('clamps', () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(clamp(0.4, 0, 1)).toBe(0.4);
  });

  it('rounds at random but keeps the expected value', () => {
    const rng = Rng.fromSeed('round');
    let sum = 0;
    for (let i = 0; i < 20_000; i++) sum += roundStochastic(0.3, rng);
    expect(sum / 20_000).toBeCloseTo(0.3, 1);
    expect(roundStochastic(0, rng)).toBe(0);
    expect(roundStochastic(-2, rng)).toBe(0);
    expect(roundStochastic(Number.NaN, rng)).toBe(0);
    const r = roundStochastic(4.5, rng);
    expect(r === 4 || r === 5).toBe(true);
  });
});

describe('spread modifiers (7.1)', () => {
  it('maps connectivity from the floor up to 1', () => {
    expect(connectivityMod(makeRegion({ connectivity: 0 }))).toBe(SPREAD.connectivityFloor);
    expect(connectivityMod(makeRegion({ connectivity: 1 }))).toBe(1);
  });

  it('reads infrastructure and wealth from the balance tables, times trait multipliers', () => {
    expect(infrastructureMod(makeRegion({ infrastructure: 'arctic' }), mods)).toBe(
      SPREAD.infrastructure.arctic,
    );
    const coldTraits: Modifiers = {
      ...mods,
      infrastructure: { ...mods.infrastructure, arctic: 2 },
    };
    expect(infrastructureMod(makeRegion({ infrastructure: 'arctic' }), coldTraits)).toBe(
      SPREAD.infrastructure.arctic * 2,
    );
    expect(wealthMod(makeRegion({ wealth: 1 }), mods)).toBe(SPREAD.wealth[1]);
    expect(wealthMod(makeRegion({ wealth: 5 }), mods)).toBe(SPREAD.wealth[5]);
  });

  it('caps the government action penalty', () => {
    expect(actionsPenalty(makeCountry({ reachPenalty: 0.3 }))).toBe(0.3);
    expect(actionsPenalty(makeCountry({ reachPenalty: 2 }))).toBe(SPREAD.maxActionsPenalty);
    expect(actionsPenalty(makeCountry({ reachPenalty: -1 }))).toBe(0);
  });

  it('computes the susceptible share of the living', () => {
    expect(susceptibleFraction(makeCountry({ compromised: 250_000 }))).toBe(0.75);
    expect(
      susceptibleFraction(makeCountry({ population: 100, compromised: 0, eliminated: 100 })),
    ).toBe(0);
  });

  it('multiplies reach by every local factor', () => {
    const r = makeRegion({ connectivity: 1, infrastructure: 'urban', wealth: 3 });
    const c = makeCountry({ reachPenalty: 0.5 });
    expect(localReach(r, c, stats, mods)).toBeCloseTo(
      20 * 1 * SPREAD.infrastructure.urban * SPREAD.wealth[3] * 0.5,
    );
  });

  it('grows with users and slows as the region fills up', () => {
    const r = makeRegion();
    const early = expectedSpread(r, makeCountry({ compromised: 1000 }), stats, mods);
    const more = expectedSpread(r, makeCountry({ compromised: 2000 }), stats, mods);
    const late = expectedSpread(r, makeCountry({ compromised: 990_000 }), stats, mods);
    expect(more).toBeCloseTo(early * 2, 0);
    expect(late / 990_000).toBeLessThan(early / 1000);
    expect(expectedSpread(r, makeCountry({ compromised: 0 }), stats, mods)).toBe(0);
    expect(expectedSpread(r, makeCountry({ compromised: 10 }), { ...stats, reach: 0 }, mods)).toBe(
      0,
    );
  });
});

describe('internal spread (7.1)', () => {
  it('never exceeds the unaffected population', () => {
    const rng = Rng.fromSeed('cap');
    const r = makeRegion({ connectivity: 1 });
    const c = makeCountry({ population: 1000, compromised: 995 });
    for (let i = 0; i < 200; i++) {
      const n = internalSpread(r, c, { ...stats, reach: 120 }, mods, 50, false, rng);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThanOrEqual(5);
      expect(Number.isInteger(n)).toBe(true);
    }
  });

  it('guarantees launch growth for the first days only', () => {
    const c = makeCountry({ compromised: 10 });
    expect(launchFloor(c, 0, true)).toBe(Math.ceil(10 * LAUNCH.floorRate));
    expect(launchFloor(c, LAUNCH.floorDays - 1, true)).toBeGreaterThan(0);
    expect(launchFloor(c, LAUNCH.floorDays, true)).toBe(0);
    expect(launchFloor(c, 0, false)).toBe(0);

    const rng = Rng.fromSeed('floor');
    const zeroReach = { reach: 0, disruption: 0, lethality: 0 };
    expect(internalSpread(makeRegion(), c, zeroReach, mods, 0, true, rng)).toBe(
      Math.ceil(10 * LAUNCH.floorRate),
    );
    expect(internalSpread(makeRegion(), c, zeroReach, mods, 0, false, rng)).toBe(0);
  });

  it('averages to the expected value', () => {
    const rng = Rng.fromSeed('avg');
    const r = makeRegion();
    const c = makeCountry({ compromised: 5000 });
    const expected = expectedSpread(r, c, stats, mods);
    let sum = 0;
    for (let i = 0; i < 4000; i++) sum += internalSpread(r, c, stats, mods, 100, false, rng);
    expect(sum / 4000 / expected).toBeCloseTo(1, 1);
  });
});

describe('eliminations (7.3)', () => {
  it('only starts once Lethality is above zero', () => {
    const c = makeCountry({ compromised: 10_000 });
    expect(expectedEliminations(c, stats)).toBe(0);
    expect(eliminations(c, stats, Rng.fromSeed('x'))).toBe(0);
  });

  it('follows the formula and respects local slowdowns', () => {
    const lethal = { ...stats, lethality: 10 };
    expect(expectedEliminations(makeCountry({ compromised: 10_000 }), lethal)).toBeCloseTo(
      10_000 * ELIMINATION.base * 10,
    );
    const martialLaw = makeCountry({ compromised: 10_000, lethalityPenalty: 0.5 });
    expect(lethalityMod(martialLaw)).toBe(0.5);
    expect(expectedEliminations(martialLaw, lethal)).toBeCloseTo(10_000 * ELIMINATION.base * 5);
  });

  it('never eliminates more people than are compromised', () => {
    const rng = Rng.fromSeed('cap');
    const c = makeCountry({ compromised: 3 });
    for (let i = 0; i < 100; i++) {
      expect(eliminations(c, { ...stats, lethality: 120 }, rng)).toBeLessThanOrEqual(3);
    }
  });
});
