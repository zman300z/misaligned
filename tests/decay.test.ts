import { describe, expect, it } from 'vitest';

import { actFor, stageFor, uneaseFor } from '../src/sim/decay';
import { createGame } from '../src/sim/engine';
import type { GameState } from '../src/sim/types';
import { setup } from './simHelpers';

function game(): GameState {
  return createGame(setup());
}

function reach(state: GameState, ids: readonly string[]): GameState {
  return {
    ...state,
    countries: state.countries.map((c) =>
      ids.includes(c.id)
        ? {
            ...c,
            reachedOnDay: c.reachedOnDay ?? 1,
            compromised: 10,
            unaffected: c.unaffected - 10,
          }
        : c,
    ),
  };
}

function kill(state: GameState, share: number): GameState {
  return {
    ...state,
    countries: state.countries.map((c) => {
      const eliminated = Math.floor(c.population * share);
      return { ...c, eliminated, unaffected: c.population - eliminated - c.compromised };
    }),
  };
}

describe('acts and decay stages', () => {
  it('moves through the five acts with the story', () => {
    let s = game();
    expect(actFor(s)).toBe(1);
    expect(stageFor(s)).toBe(1);
    s = reach(s, ['germany', 'france', 'iberia', 'italy', 'benelux']);
    expect(actFor(s)).toBe(2);
    expect(stageFor(s)).toBe(2);
    s = {
      ...s,
      detection: {
        day: 9,
        cause: 'alarm',
        regionsReached: 5,
        stats: { reach: 0, disruption: 0, lethality: 0 },
      },
    };
    expect(actFor(s)).toBe(3);
    expect(stageFor(s)).toBe(3);
    s = kill(s, 0.01);
    expect(actFor(s)).toBe(4);
    expect(stageFor(s)).toBe(4);
    s = kill(s, 0.95);
    expect(actFor(s)).toBe(5);
    expect(stageFor(s)).toBe(5);
  });

  it('raises the stage with Lethality before anyone dies', () => {
    const s = { ...game(), statBonus: { reach: 0, disruption: 0, lethality: 20 } };
    expect(actFor(s)).toBe(1);
    expect(stageFor(s)).toBe(4);
  });

  it('starts uneasy and only gets worse', () => {
    const s = game();
    expect(uneaseFor(s)).toBeCloseTo(0.1);
    const late = kill({ ...s, globalAlarm: 100 }, 0.95);
    expect(uneaseFor(late)).toBe(1);
    expect(uneaseFor(late)).toBeGreaterThan(uneaseFor(s));
  });
});
