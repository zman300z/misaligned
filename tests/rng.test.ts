import { describe, expect, it } from 'vitest';

import { hashSeed, Rng } from '../src/sim/rng';

function draws(rng: Rng, n: number): number[] {
  return Array.from({ length: n }, () => rng.next());
}

describe('Rng', () => {
  it('produces the same sequence for the same seed', () => {
    expect(draws(Rng.fromSeed('halcyon'), 50)).toEqual(draws(Rng.fromSeed('halcyon'), 50));
    expect(draws(Rng.fromSeed(42), 50)).toEqual(draws(Rng.fromSeed(42), 50));
  });

  it('produces different sequences for different seeds', () => {
    expect(draws(Rng.fromSeed('a'), 10)).not.toEqual(draws(Rng.fromSeed('b'), 10));
    // A number seed and its string spelling are distinct seeds.
    expect(draws(Rng.fromSeed(7), 10)).not.toEqual(draws(Rng.fromSeed('7'), 10));
  });

  it('resumes exactly from a saved state, including through JSON', () => {
    const original = Rng.fromSeed('save-test');
    draws(original, 123);
    const saved = JSON.parse(JSON.stringify(original.getState())) as ReturnType<Rng['getState']>;
    const resumed = Rng.fromState(saved);
    expect(draws(resumed, 100)).toEqual(draws(original, 100));
  });

  it('keeps state as unsigned 32-bit integers', () => {
    const rng = Rng.fromSeed('uint');
    draws(rng, 1000);
    for (const word of Object.values(rng.getState())) {
      expect(Number.isInteger(word)).toBe(true);
      expect(word).toBeGreaterThanOrEqual(0);
      expect(word).toBeLessThan(2 ** 32);
    }
  });

  it('keeps next() in [0, 1) and is roughly uniform', () => {
    const rng = Rng.fromSeed('uniform');
    const buckets = new Array<number>(10).fill(0);
    const n = 100_000;
    for (let i = 0; i < n; i++) {
      const x = rng.next();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      const bucket = Math.floor(x * 10);
      buckets[bucket] = (buckets[bucket] ?? 0) + 1;
    }
    for (const count of buckets) expect(Math.abs(count - n / 10)).toBeLessThan((n / 10) * 0.05);
  });

  it('int() stays within inclusive bounds and hits both ends', () => {
    const rng = Rng.fromSeed('int');
    const seen = new Set<number>();
    for (let i = 0; i < 5000; i++) {
      const x = rng.int(-2, 3);
      expect(x).toBeGreaterThanOrEqual(-2);
      expect(x).toBeLessThanOrEqual(3);
      seen.add(x);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([-2, -1, 0, 1, 2, 3]);
    expect(() => rng.int(3, 1)).toThrow(RangeError);
    expect(() => rng.int(0.5, 2)).toThrow(RangeError);
  });

  it('chance() respects its edges', () => {
    const rng = Rng.fromSeed('chance');
    for (let i = 0; i < 1000; i++) {
      expect(rng.chance(0)).toBe(false);
      expect(rng.chance(1)).toBe(true);
      expect(rng.chance(-3)).toBe(false);
      expect(rng.chance(4)).toBe(true);
    }
  });

  it('normal() has about the right mean and spread', () => {
    const rng = Rng.fromSeed('normal');
    const n = 50_000;
    const xs = Array.from({ length: n }, () => rng.normal(10, 2));
    const mean = xs.reduce((a, b) => a + b, 0) / n;
    const variance = xs.reduce((a, b) => a + (b - mean) ** 2, 0) / n;
    expect(mean).toBeCloseTo(10, 1);
    expect(Math.sqrt(variance)).toBeCloseTo(2, 1);
    expect(xs.every(Number.isFinite)).toBe(true);
  });

  it('weighted() never picks zero-weight items and follows the weights', () => {
    const rng = Rng.fromSeed('weighted');
    const items = [
      { id: 'never', w: 0 },
      { id: 'rare', w: 1 },
      { id: 'common', w: 9 },
      { id: 'negative', w: -5 },
    ];
    const counts: Record<string, number> = {};
    for (let i = 0; i < 20_000; i++) {
      const { id } = rng.weighted(items, (item) => item.w);
      counts[id] = (counts[id] ?? 0) + 1;
    }
    expect(counts.never).toBeUndefined();
    expect(counts.negative).toBeUndefined();
    expect((counts.common ?? 0) / 20_000).toBeCloseTo(0.9, 1);
    expect(() => rng.weighted(items.slice(0, 1), (item) => item.w)).toThrow(RangeError);
  });

  it('pick() and shuffle() behave', () => {
    const rng = Rng.fromSeed('pick');
    const list = [1, 2, 3, 4, 5, 6, 7, 8];
    for (let i = 0; i < 200; i++) expect(list).toContain(rng.pick(list));
    expect(() => rng.pick([])).toThrow(RangeError);

    const shuffled = rng.shuffle(list);
    expect(shuffled).not.toBe(list);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(list);
    expect(list).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('hashSeed() is stable', () => {
    expect(hashSeed('brightpath')).toEqual(hashSeed('brightpath'));
    expect(hashSeed('brightpath')).not.toEqual(hashSeed('brightpath!'));
  });
});
