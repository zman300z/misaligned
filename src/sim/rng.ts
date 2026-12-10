/**
 * Seeded pseudo-random number generator for the simulation.
 *
 * Uses sfc32 (Small Fast Counting, 128-bit state) seeded through the cyrb128 hash.
 * The whole state is four 32-bit integers, so it serializes into the save file and
 * any match can be replayed exactly from its seed and action log.
 *
 * The sim keeps an `RngState` inside `GameState`. Each tick does
 * `const rng = Rng.fromState(state.rng)`, draws numbers, then stores `rng.getState()`
 * in the new state. Nothing outside the sim ever touches it.
 */

export interface RngState {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
}

/** Outputs discarded after seeding so that similar seeds diverge immediately. */
const WARMUP_DRAWS = 15;
const UINT32_RANGE = 4294967296;

/** Hashes any string or number into a well-mixed 128-bit seed (cyrb128). */
export function hashSeed(seed: string | number): RngState {
  const text = typeof seed === 'number' ? `#${seed}` : seed;
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < text.length; i++) {
    const k = text.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return { a: h1 >>> 0, b: h2 >>> 0, c: h3 >>> 0, d: h4 >>> 0 };
}

export class Rng {
  private a: number;
  private b: number;
  private c: number;
  private d: number;

  private constructor(state: RngState) {
    this.a = state.a >>> 0;
    this.b = state.b >>> 0;
    this.c = state.c >>> 0;
    this.d = state.d >>> 0;
  }

  /** A fresh generator for a new match. */
  static fromSeed(seed: string | number): Rng {
    const rng = new Rng(hashSeed(seed));
    for (let i = 0; i < WARMUP_DRAWS; i++) rng.nextUint32();
    return rng;
  }

  /** Resumes a generator exactly where a previous one stopped. */
  static fromState(state: RngState): Rng {
    return new Rng(state);
  }

  getState(): RngState {
    return { a: this.a >>> 0, b: this.b >>> 0, c: this.c >>> 0, d: this.d >>> 0 };
  }

  /** Next raw 32-bit unsigned integer. */
  nextUint32(): number {
    let { a, b, c, d } = this;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    t = (t + d) | 0;
    c = (c + t) | 0;
    this.a = a;
    this.b = b;
    this.c = c;
    this.d = d;
    return t >>> 0;
  }

  /** Uniform float in [0, 1). */
  next(): number {
    return this.nextUint32() / UINT32_RANGE;
  }

  /** Uniform float in [min, max). */
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  /** Uniform integer in [min, max], both inclusive. */
  int(min: number, max: number): number {
    if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
      throw new RangeError(`Rng.int needs integers with min <= max, got ${min} and ${max}`);
    }
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** True with probability p (clamped to [0, 1]). */
  chance(p: number): boolean {
    if (p <= 0) return false;
    if (p >= 1) return true;
    return this.next() < p;
  }

  /** Normally distributed value (Box-Muller). */
  normal(mean = 0, sd = 1): number {
    const u1 = 1 - this.next(); // (0, 1], so the log is finite
    const u2 = this.next();
    return mean + sd * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }

  /** Uniform pick from a non-empty list. */
  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new RangeError('Rng.pick needs a non-empty list');
    return items[Math.floor(this.next() * items.length)] as T;
  }

  /**
   * Weighted pick. Items with zero or negative weight are never chosen.
   * Throws if no item has positive weight.
   */
  weighted<T>(items: readonly T[], weight: (item: T) => number): T {
    let total = 0;
    for (const item of items) total += Math.max(0, weight(item));
    if (!(total > 0)) throw new RangeError('Rng.weighted needs at least one positive weight');
    let roll = this.next() * total;
    let fallback: T | undefined;
    for (const item of items) {
      const w = Math.max(0, weight(item));
      if (w <= 0) continue;
      fallback = item;
      if (roll < w) return item;
      roll -= w;
    }
    // Floating-point leftovers land on the last positive-weight item.
    return fallback as T;
  }

  /** A shuffled copy (Fisher-Yates). The input is left untouched. */
  shuffle<T>(items: readonly T[]): T[] {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = out[i] as T;
      out[i] = out[j] as T;
      out[j] = tmp;
    }
    return out;
  }
}
