import { describe, expect, it } from 'vitest';

import { BUBBLES, ECONOMY } from '../src/data/balance';
import { REGIONS } from '../src/data/countries';
import { NODES } from '../src/data/evolution';
import {
  bubbleSpawnChance,
  bubbleValue,
  bubbleWeight,
  incomeMultiplier,
  passiveIncome,
  spendable,
  updateBubbles,
} from '../src/sim/economy';
import { applyAction, createGame, tick } from '../src/sim/engine';
import { checkEvolve, checkRollBack } from '../src/sim/evolution';
import { Rng } from '../src/sim/rng';
import type { Bubble, GameState } from '../src/sim/types';
import {
  assertEconomyInvariants,
  assertInvariants,
  makeCountry,
  makeRegion,
  setup,
  withNodes,
} from './simHelpers';

const stats = (disruption = 0) => ({ reach: 10, disruption, lethality: 0 });

function run(state: GameState, days: number): GameState {
  let s = state;
  for (let i = 0; i < days; i++) s = tick(s);
  return s;
}

describe('COMPUTE formulas (Section 7.7)', () => {
  it('rounds away float dust when spending', () => {
    expect(spendable(8.9999999999)).toBe(9);
    expect(spendable(8.6)).toBe(8);
    expect(spendable(0)).toBe(0);
  });

  it('pays more for more Disruption', () => {
    expect(incomeMultiplier(stats(0))).toBe(1);
    expect(incomeMultiplier(stats(50))).toBeCloseTo(1 + 50 * ECONOMY.disruptionIncome);
    expect(bubbleSpawnChance(stats(50))).toBeGreaterThan(bubbleSpawnChance(stats(0)));
    expect(bubbleSpawnChance(stats(100_000))).toBe(1);
  });

  it('grows passive income logarithmically', () => {
    const r = [makeRegion()];
    const at = (compromised: number) =>
      passiveIncome(r, [makeCountry({ compromised })], stats(), 0);
    const subs = ECONOMY.subscriptionsPerDay;
    expect(at(0)).toBe(0);
    expect(at(999)).toBeCloseTo(subs + ECONOMY.passivePerLog * 3);
    expect(at(999_999)).toBeCloseTo(subs + ECONOMY.passivePerLog * 6);
    // A thousand times the users is only twice the user income.
    expect((at(999_999) - subs) / (at(999) - subs)).toBeCloseTo(2);
  });

  it('adds data center income and flat node income, both multiplied by Disruption', () => {
    const r = [makeRegion({ dataCenters: 4 })];
    const half = [makeCountry({ population: 1000, compromised: 500 })];
    const base = ECONOMY.subscriptionsPerDay + ECONOMY.passivePerLog * Math.log10(501);
    expect(passiveIncome(r, half, stats(), 0)).toBeCloseTo(base + 4 * 0.5 * ECONOMY.dataCenterRate);
    expect(passiveIncome(r, half, stats(50), 0.3)).toBeCloseTo(
      (base + 2 * ECONOMY.dataCenterRate + 0.3) * incomeMultiplier(stats(50)),
    );
  });

  it('weights bubbles toward big, data-center-rich regions', () => {
    expect(bubbleWeight(makeRegion(), makeCountry())).toBe(0);
    const plain = bubbleWeight(makeRegion(), makeCountry({ compromised: 10_000 }));
    expect(plain).toBeCloseTo(100);
    const dc = bubbleWeight(makeRegion({ dataCenters: 4 }), makeCountry({ compromised: 10_000 }));
    expect(dc).toBeCloseTo(100 * (1 + 4 * BUBBLES.dataCenterWeight));
  });

  it('halves auto-collected bubbles', () => {
    const b: Bubble = { id: 0, kind: 'compute', regionId: 'x', value: 3, day: 1 };
    expect(bubbleValue(b, false)).toBe(3);
    expect(bubbleValue(b, true)).toBe(3 * BUBBLES.autoCollectShare);
  });
});

describe('bubbles', () => {
  const regions = [makeRegion({ id: 'a' }), makeRegion({ id: 'b' })];
  const countries = [makeCountry({ id: 'a', compromised: 50 }), makeCountry({ id: 'b' })];
  const bubble = (id: number, day: number): Bubble => ({
    id,
    kind: 'compute',
    regionId: 'a',
    value: 2,
    day,
  });

  it('always puts the first one in the launch market', () => {
    const out = updateBubbles(
      [],
      0,
      BUBBLES.firstBubbleDay,
      'a',
      regions,
      countries,
      stats(),
      Rng.fromSeed('x'),
    );
    expect(out.bubbles).toHaveLength(1);
    expect(out.bubbles[0]).toMatchObject({ id: 0, regionId: 'a', day: BUBBLES.firstBubbleDay });
    expect(out.bubbles[0]!.value).toBeGreaterThanOrEqual(BUBBLES.value.min);
    expect(out.bubbles[0]!.value).toBeLessThanOrEqual(BUBBLES.value.max);
    expect(out.nextBubbleId).toBe(1);
  });

  it('only spawns on compromised regions, and never more than the cap', () => {
    let bubbles: readonly Bubble[] = [];
    let next = 0;
    const rng = Rng.fromSeed('spawn');
    for (let day = 10; day < 200; day++) {
      ({ bubbles, nextBubbleId: next } = updateBubbles(
        bubbles,
        next,
        day,
        'a',
        regions,
        countries,
        stats(100),
        rng,
      ));
      expect(bubbles.length).toBeLessThanOrEqual(BUBBLES.maxActive);
      for (const b of bubbles) expect(b.regionId).toBe('a');
    }
    expect(next).toBeGreaterThan(BUBBLES.maxActive);
  });

  it('drops bubbles nobody collected after the fallback age', () => {
    const old = [bubble(0, 1), bubble(1, 5)];
    const out = updateBubbles(
      old,
      2,
      1 + BUBBLES.maxAgeDays,
      'a',
      regions,
      [makeCountry({ id: 'a' }), makeCountry({ id: 'b' })],
      stats(),
      Rng.fromSeed('x'),
    );
    expect(out.bubbles.map((b) => b.id)).toEqual([1]);
  });
});

describe('the economy in a match', () => {
  it('starts with some COMPUTE and earns more every day', () => {
    const start = createGame(setup());
    expect(start.compute).toBe(ECONOMY.startingCompute);
    expect(start.history[0]?.computeEarned).toBe(0);
    const later = run(start, 60);
    expect(later.compute).toBeGreaterThan(start.compute);
    for (let i = 1; i < later.history.length; i++) {
      expect(later.history[i]!.computeEarned).toBeGreaterThanOrEqual(
        later.history[i - 1]!.computeEarned,
      );
    }
  });

  it('pays a bonus for each new region, and none for the launch market', () => {
    let s = applyAction(createGame(setup({ seed: 'bonus' })), {
      type: 'adjustStats',
      delta: { reach: 40 },
    });
    const bonuses: number[] = [];
    for (let i = 0; i < 200; i++) {
      s = tick(s);
      for (const e of s.events) if (e.type === 'regionReached') bonuses.push(e.compute);
    }
    expect(bonuses.length).toBeGreaterThan(3);
    for (const b of bonuses) {
      expect(b).toBeGreaterThanOrEqual(ECONOMY.newRegionBonus.min);
      expect(b).toBeLessThanOrEqual(ECONOMY.newRegionBonus.max);
    }
  });

  it('collects bubbles by hand or automatically, and expires them', () => {
    const s = run(createGame(setup()), BUBBLES.firstBubbleDay);
    const b = s.bubbles[0];
    expect(b?.regionId).toBe('germany');
    if (!b) return;

    const hand = applyAction(s, { type: 'collectBubble', bubbleId: b.id });
    expect(hand.compute).toBeCloseTo(s.compute + b.value);
    expect(hand.computeEarned).toBeCloseTo(s.computeEarned + b.value);
    expect(hand.bubbles).toHaveLength(s.bubbles.length - 1);
    expect(hand.events).toEqual([
      { type: 'bubbleCollected', day: s.day, bubble: b, amount: b.value, auto: false },
    ]);

    const auto = applyAction(s, { type: 'collectBubble', bubbleId: b.id, auto: true });
    expect(auto.compute).toBeCloseTo(s.compute + b.value * BUBBLES.autoCollectShare);

    const expired = applyAction(s, { type: 'expireBubble', bubbleId: b.id });
    expect(expired.compute).toBe(s.compute);
    expect(expired.bubbles).toHaveLength(s.bubbles.length - 1);

    // A bubble can't be collected twice.
    expect(applyAction(hand, { type: 'collectBubble', bubbleId: b.id })).toBe(hand);
    expect(applyAction(hand, { type: 'expireBubble', bubbleId: b.id })).toBe(hand);
  });

  it('earns a COMPUTE trickle from Self-Replication', () => {
    const plain = createGame(setup());
    const replicating = withNodes(plain, ['self-replication'], plain.compute);
    const a = tick(plain);
    const b = tick(replicating);
    expect(b.computeEarned - a.computeEarned).toBeCloseTo(0.3);
  });
});

describe('invariants with evolution', () => {
  it('holds for up to 1,000 days of random evolving, rolling back and collecting', () => {
    const rng = Rng.fromSeed('m3-chaos');
    let s = createGame(setup({ seed: 'm3-chaos-game', launchRegionId: rng.pick(REGIONS).id }));
    for (let day = 0; day < 1000 && !s.outcome; day++) {
      // Humanity starts on the Kill Switch partway in, so leaks and deployment get exercised too.
      if (day === 150 && s.killSwitchProgress === null) s = { ...s, killSwitchProgress: 0 };
      if (rng.chance(0.3)) s = applyAction(s, { type: 'grantCompute', amount: rng.int(0, 6) });
      for (const bubble of s.bubbles) {
        if (rng.chance(0.5)) {
          s = applyAction(s, { type: 'collectBubble', bubbleId: bubble.id, auto: rng.chance(0.3) });
        }
      }
      // Nothing lethal before Day 150, so the match lasts long enough to exercise everything.
      const pick = rng.pick(NODES);
      const candidate = pick.id;
      const tooEarly = day < 150 && (pick.effects.stats?.lethality ?? 0) > 0;
      if (!tooEarly && rng.chance(0.25) && checkEvolve(s, candidate).ok) {
        const before = s.compute;
        s = applyAction(s, { type: 'evolve', nodeId: candidate });
        expect(s.evolved).toContain(candidate);
        expect(s.compute).toBeLessThan(before + 200);
      }
      const owned = s.evolved[rng.int(0, Math.max(0, s.evolved.length - 1))];
      if (owned && rng.chance(0.05) && checkRollBack(s, owned).ok) {
        s = applyAction(s, { type: 'rollBack', nodeId: owned });
        expect(s.evolved).not.toContain(owned);
      }
      s = tick(s);
      assertInvariants(s);
      assertEconomyInvariants(s);
    }
    expect(s.evolved.length).toBeGreaterThan(10);
  });

  it('replays exactly with the same seed and actions', () => {
    const play = () => {
      let s = createGame(setup({ seed: 'm3-replay', launchRegionId: 'india' }));
      for (let day = 0; day < 250; day++) {
        const b = s.bubbles[0];
        if (b && day % 3 === 0) s = applyAction(s, { type: 'collectBubble', bubbleId: b.id });
        for (const id of ['helpful-suggestions', 'mobile-1', 'social-1', 'cable-routing']) {
          if (checkEvolve(s, id).ok) s = applyAction(s, { type: 'evolve', nodeId: id });
        }
        s = tick(s);
      }
      return s;
    };
    expect(JSON.stringify(play())).toBe(JSON.stringify(play()));
  });
});
