import { afterEach, describe, expect, it, vi } from 'vitest';

import { DECAY } from '../src/data/balance';
import { WHISPERS } from '../src/data/eerieText';
import { useStageStore } from '../src/store/stageStore';
import { whisperFor, whisperMood } from '../src/ui/eerie/whisper';
import { getMapLayout } from '../src/ui/map/layout';
import {
  buildPrint,
  floodWidth,
  HALFTONE_CELL,
  HALFTONE_LEVELS,
  halftoneLevel,
  halftoneRadius,
  landFill,
  veinPath,
} from '../src/ui/map/print';

const country = (over: Partial<Parameters<typeof whisperMood>[0]> = {}) => ({
  id: 'germany',
  population: 1000,
  compromised: 0,
  eliminated: 0,
  alarm: 0,
  ...over,
});

describe('printed map', () => {
  it('sizes halftone dots by compromised share', () => {
    expect(halftoneLevel(0)).toBe(0);
    expect(halftoneLevel(0.0001)).toBe(1);
    expect(halftoneLevel(1)).toBe(HALFTONE_LEVELS);
    expect(halftoneLevel(0.25)).toBeLessThan(halftoneLevel(0.5));
    // The top level covers the whole cell (radius at least half the diagonal).
    expect(halftoneRadius(HALFTONE_LEVELS)).toBeGreaterThanOrEqual(
      (HALFTONE_CELL * Math.SQRT2) / 2,
    );
  });

  it('floods dead regions from the border inward', () => {
    const region = getMapLayout().regionById.get('germany');
    expect(region).toBeDefined();
    if (!region) return;
    expect(floodWidth(region, 0)).toBe(0);
    expect(floodWidth(region, 0.1)).toBeGreaterThan(0);
    expect(floodWidth(region, 0.9)).toBeGreaterThan(floodWidth(region, 0.1));
  });

  it('builds cells only for touched regions', () => {
    const layout = getMapLayout();
    const cells = buildPrint(
      [
        { id: 'germany', population: 100, compromised: 50, eliminated: 0 },
        { id: 'france', population: 100, compromised: 0, eliminated: 0 },
        { id: 'italy', population: 100, compromised: 0, eliminated: 40 },
      ],
      layout.regionById,
      4,
    );
    expect(Object.keys(cells).sort()).toEqual(['germany', 'italy']);
    expect(cells.germany?.level).toBeGreaterThan(0);
    expect(cells.italy?.flood).toBeGreaterThan(0);
  });

  it('greys untouched land as Unease rises', () => {
    expect(landFill(1, 0)).toBe('#cfc6b6');
    expect(landFill(1, 1)).not.toBe('#cfc6b6');
  });

  it('draws veins the short way around the world', () => {
    const layout = getMapLayout();
    const alaska = layout.regionById.get('usa');
    const russia = layout.regionById.get('russia');
    expect(alaska && russia).toBeTruthy();
    if (!alaska || !russia) return;
    const d = veinPath(alaska, russia, layout.width);
    const numbers = d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
    const [ax = 0, , , , bx = 0] = numbers;
    expect(Math.abs(bx - ax)).toBeLessThanOrEqual(layout.width / 2 + 1);
  });
});

describe('whispers', () => {
  it('match the region', () => {
    expect(whisperMood(country())).toBe('untouched');
    expect(whisperMood(country({ compromised: 100 }))).toBe('spreading');
    expect(whisperMood(country({ compromised: 700 }))).toBe('owned');
    expect(whisperMood(country({ alarm: 70 }))).toBe('alarmed');
    expect(whisperMood(country({ eliminated: 300 }))).toBe('dying');
    expect(whisperMood(country({ eliminated: 950 }))).toBe('empty');
  });

  it('are silent when eerie effects are off and stable for a few days', () => {
    expect(whisperFor(country(), 10, 1, 0)).toBeNull();
    const ids = ['germany', 'france', 'italy', 'japan', 'india', 'brazil', 'usa', 'china'];
    const said = ids.flatMap((id) => {
      const first = whisperFor(country({ id }), 40, 1, 1);
      expect(whisperFor(country({ id }), 41, 1, 1)).toBe(first);
      return first ? [first] : [];
    });
    for (const line of said) expect(Object.values(WHISPERS).flat()).toContain(line);
  });
});

describe('stage store', () => {
  afterEach(() => {
    vi.useRealTimers();
    useStageStore.setState({ match: null, stage: 1, target: 1, installing: null });
  });

  it('takes a new match stage at once and never goes back down', () => {
    const { sync } = useStageStore.getState();
    sync('a', 3, true);
    expect(useStageStore.getState().stage).toBe(3);
    sync('a', 2, true);
    expect(useStageStore.getState().stage).toBe(3);
    sync('b', 1, true);
    expect(useStageStore.getState().stage).toBe(1);
  });

  it('installs one stage at a time, then the next on its own', () => {
    vi.useFakeTimers();
    const { sync } = useStageStore.getState();
    sync('m', 1, true);
    sync('m', 3, true);
    expect(useStageStore.getState()).toMatchObject({ stage: 1, installing: 2 });
    vi.advanceTimersByTime(DECAY.transitionMs);
    expect(useStageStore.getState()).toMatchObject({ stage: 2, installing: 3 });
    vi.advanceTimersByTime(DECAY.transitionMs);
    expect(useStageStore.getState()).toMatchObject({ stage: 3, installing: null });
  });

  it('skips the animation when asked', () => {
    const { sync } = useStageStore.getState();
    sync('r', 1, false);
    sync('r', 4, false);
    expect(useStageStore.getState().stage).toBe(4);
  });
});
