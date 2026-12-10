import { describe, expect, it } from 'vitest';

import { LAUNCH, STATS } from '../src/data/balance';
import { REGIONS } from '../src/data/countries';
import { applyAction, createGame, tick } from '../src/sim/engine';
import { Rng } from '../src/sim/rng';
import { currentStats } from '../src/sim/stats';
import { worldTotals } from '../src/sim/summary';
import type { GameState } from '../src/sim/types';
import { assertInvariants, setup } from './simHelpers';

function run(state: GameState, days: number): GameState {
  let s = state;
  for (let i = 0; i < days; i++) s = tick(s);
  return s;
}

/** Freezes a value and everything inside it, so any mutation throws. */
function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value)) deepFreeze(v);
  }
  return value;
}

describe('createGame', () => {
  it('starts with one user in the launch market and everyone else unaffected', () => {
    const game = createGame(setup({ launchRegionId: 'iceland' }));
    assertInvariants(game);
    expect(game.day).toBe(0);
    expect(game.countries).toHaveLength(REGIONS.length);
    game.countries.forEach((c, i) => expect(c.id).toBe(REGIONS[i]!.id));
    const iceland = game.countries.find((c) => c.id === 'iceland')!;
    expect(iceland.compromised).toBe(LAUNCH.seedUsers);
    expect(iceland.reachedOnDay).toBe(0);
    expect(worldTotals(game.countries).compromised).toBe(LAUNCH.seedUsers);
    expect(game.history).toHaveLength(1);
    expect(game.events).toEqual([
      {
        type: 'regionReached',
        day: 0,
        regionId: 'iceland',
        route: 'launch',
        fromId: null,
        compute: 0,
      },
    ]);
  });

  it('rejects an unknown launch region', () => {
    expect(() => createGame(setup({ launchRegionId: 'atlantis' }))).toThrow(/atlantis/);
  });
});

describe('tick', () => {
  it('advances the day and records history', () => {
    const game = run(createGame(setup()), 5);
    expect(game.day).toBe(5);
    expect(game.history.map((h) => h.day)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('does not modify the state it is given', () => {
    const game = deepFreeze(run(createGame(setup()), 30));
    expect(() => tick(game)).not.toThrow();
  });

  it('grows the launch market through the launch floor', () => {
    const game = run(createGame(setup({ launchRegionId: 'germany' })), LAUNCH.floorDays);
    const germany = game.countries.find((c) => c.id === 'germany')!;
    expect(germany.compromised).toBeGreaterThanOrEqual(
      Math.floor((1 + LAUNCH.floorRate) ** LAUNCH.floorDays),
    );
  });

  it('eventually crosses borders and reports each new region', () => {
    let game = applyAction(createGame(setup({ seed: 'cross' })), {
      type: 'adjustStats',
      delta: { reach: 40 },
    });
    const reached: string[] = [];
    for (let i = 0; i < 250; i++) {
      game = tick(game);
      for (const e of game.events) {
        if (e.type === 'regionReached') {
          expect(e.day).toBe(game.day);
          expect(e.fromId).not.toBeNull();
          reached.push(e.regionId);
        }
      }
    }
    expect(reached.length).toBeGreaterThan(5);
    expect(new Set(reached).size).toBe(reached.length);
    const reachedCount = game.countries.filter((c) => c.reachedOnDay !== null).length;
    expect(reachedCount).toBe(reached.length + 1);
  });

  it('eliminates people once Lethality is raised, and reports the first in each region', () => {
    let game = applyAction(run(createGame(setup({ seed: 'lethal' })), 60), {
      type: 'adjustStats',
      delta: { lethality: 20 },
    });
    const firsts: string[] = [];
    for (let i = 0; i < 40; i++) {
      game = tick(game);
      for (const e of game.events) if (e.type === 'firstElimination') firsts.push(e.regionId);
    }
    expect(worldTotals(game.countries).eliminated).toBeGreaterThan(0);
    expect(firsts).toContain('germany');
    expect(new Set(firsts).size).toBe(firsts.length);
  });
});

describe('invariants', () => {
  it('holds over 1,000 random days with random stat changes', () => {
    const rng = Rng.fromSeed('chaos');
    const launch = rng.pick(REGIONS).id;
    let game = createGame(setup({ seed: 'chaos-game', launchRegionId: launch }));
    for (let day = 0; day < 1000; day++) {
      if (rng.chance(0.05)) {
        game = applyAction(game, {
          type: 'adjustStats',
          delta: {
            reach: rng.int(-20, 40),
            disruption: rng.int(-10, 20),
            lethality: rng.int(-10, 15),
          },
        });
      }
      game = tick(game);
      assertInvariants(game);
      const stats = currentStats(game);
      for (const v of [stats.reach, stats.disruption, stats.lethality]) {
        expect(v).toBeGreaterThanOrEqual(STATS.min);
        expect(v).toBeLessThanOrEqual(STATS.max);
      }
    }
    const totals = worldTotals(game.countries);
    expect(totals.population).toBe(REGIONS.reduce((sum, r) => sum + r.population, 0));
    expect(totals.unaffected + totals.compromised + totals.eliminated).toBe(totals.population);
  });
});

describe('determinism', () => {
  it('replays the same match from the same seed and actions', () => {
    const play = () => {
      let game = createGame(setup({ seed: 'replay', launchRegionId: 'brazil' }));
      game = applyAction(game, { type: 'adjustStats', delta: { reach: 30 } });
      game = run(game, 150);
      game = applyAction(game, { type: 'adjustStats', delta: { lethality: 10 } });
      return run(game, 150);
    };
    expect(JSON.stringify(play())).toBe(JSON.stringify(play()));
  });

  it('plays differently with a different seed', () => {
    const a = run(createGame(setup({ seed: 'one' })), 120);
    const b = run(createGame(setup({ seed: 'two' })), 120);
    expect(JSON.stringify(a.countries)).not.toBe(JSON.stringify(b.countries));
  });

  it('resumes exactly from a saved state', () => {
    const start = run(createGame(setup({ seed: 'resume' })), 80);
    const restored = JSON.parse(JSON.stringify(start)) as GameState;
    expect(JSON.stringify(run(restored, 80))).toBe(JSON.stringify(run(start, 80)));
  });
});

describe('applyAction', () => {
  it('adds to the stat bonus without touching populations', () => {
    const game = createGame(setup());
    const next = applyAction(game, { type: 'adjustStats', delta: { reach: 5, lethality: 2 } });
    expect(next.statBonus).toEqual({ reach: 5, disruption: 0, lethality: 2 });
    expect(next.countries).toBe(game.countries);
    expect(currentStats(next).reach).toBe(STATS.base.reach + 5);
  });
});
