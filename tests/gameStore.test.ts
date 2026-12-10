import { beforeEach, describe, expect, it } from 'vitest';

import { useGameStore } from '../src/store/gameStore';
import { makeSetup, randomSeed, storyStartDate } from '../src/store/newGame';
import { formatGameDate } from '../src/ui/format';

beforeEach(() => {
  useGameStore.setState({ game: null, speed: 1, paused: false });
});

describe('new game setup', () => {
  it('starts on today’s month and day in 2031', () => {
    expect(storyStartDate(new Date(2026, 11, 9))).toBe('2031-12-09');
    expect(storyStartDate(new Date(2026, 0, 1))).toBe('2031-01-01');
    // 2031 is not a leap year.
    expect(storyStartDate(new Date(2028, 1, 29))).toBe('2031-02-28');
  });

  it('makes distinct seeds and a complete setup', () => {
    expect(randomSeed()).not.toBe(randomSeed());
    const s = makeSetup('japan', {}, 'abc');
    expect(s).toMatchObject({ seed: 'abc', launchRegionId: 'japan', modelName: 'HALCYON' });
  });
});

describe('calendar dates', () => {
  it('counts days from the start date', () => {
    expect(formatGameDate('2031-12-09', 0)).toBe('Dec 9, 2031');
    expect(formatGameDate('2031-12-09', 23)).toBe('Jan 1, 2032');
    expect(formatGameDate('2031-02-28', 1)).toBe('Mar 1, 2031');
  });
});

describe('game store', () => {
  it('starts a match, ticks it and applies actions', () => {
    const store = useGameStore.getState();
    store.startGame(makeSetup('germany', {}, 'store'));
    expect(useGameStore.getState().game?.day).toBe(0);
    useGameStore.getState().advanceDay();
    useGameStore.getState().advanceDay();
    expect(useGameStore.getState().game?.day).toBe(2);
    useGameStore.getState().dispatch({ type: 'adjustStats', delta: { reach: 3 } });
    expect(useGameStore.getState().game?.statBonus.reach).toBe(3);
  });

  it('pauses, resumes and changes speed', () => {
    const store = useGameStore.getState();
    store.togglePause();
    expect(useGameStore.getState().paused).toBe(true);
    useGameStore.getState().setSpeed(3);
    expect(useGameStore.getState()).toMatchObject({ speed: 3, paused: false });
  });

  it('ignores ticks with no match running', () => {
    useGameStore.getState().advanceDay();
    expect(useGameStore.getState().game).toBeNull();
  });
});
