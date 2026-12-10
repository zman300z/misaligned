/**
 * Whole matches played by the headless bot. M4's acceptance: a match can be won,
 * and lost both ways, and a full match keeps every invariant and replays exactly.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, createGame, tick } from '../src/sim/engine';
import { checkEvolve } from '../src/sim/evolution';
import type { GameState } from '../src/sim/types';
import { LETHAL_EARLY, playMatch, STEALTH } from './support/bot';
import { assertEconomyInvariants, assertInvariants, setup } from './simHelpers';

describe('full matches', () => {
  it('spreading first and striking late can win', () => {
    const { state } = playMatch(STEALTH, setup({ seed: 'bal-4', launchRegionId: 'germany' }));
    expect(state.outcome?.kind).toBe('victory');
    expect(state.outcome?.day).toBeGreaterThan(250);
    expect(state.outcome?.day).toBeLessThan(500);
    expect(state.detection).not.toBeNull();
    expect(state.countries.every((c) => c.collapsedOnDay !== null)).toBe(true);
  });

  it('killing early is detected at once and loses', () => {
    const { state } = playMatch(LETHAL_EARLY, setup({ seed: 'bal-0', launchRegionId: 'india' }));
    expect(state.detection?.cause).toBe('elimination');
    expect(state.detection?.day).toBeLessThan(100);
    expect(state.outcome?.kind).toBe('killSwitch');
  });

  it('killing hard and early burns out', () => {
    let s = createGame(setup({ seed: 'burn', launchRegionId: 'germany' }));
    for (let d = 0; d < 5; d++) s = tick(s);
    s = applyAction(s, { type: 'adjustStats', delta: { reach: 0, disruption: 0, lethality: 100 } });
    for (let d = 0; d < 300 && !s.outcome; d++) s = tick(s);
    expect(s.outcome?.kind).toBe('burnout');
    expect(s.countries.reduce((n, c) => n + c.unaffected, 0)).toBeGreaterThan(8_000_000_000);
  });

  it('keeps every invariant through a whole match', () => {
    let s: GameState = createGame(setup({ seed: 'whole', launchRegionId: 'brazil' }));
    for (let d = 0; d < 700 && !s.outcome; d++) {
      for (const b of s.bubbles) s = applyAction(s, { type: 'collectBubble', bubbleId: b.id });
      for (const id of [...STEALTH.build, ...STEALTH.strike]) {
        if (checkEvolve(s, id).ok) s = applyAction(s, { type: 'evolve', nodeId: id });
      }
      s = tick(s);
      assertInvariants(s);
      assertEconomyInvariants(s);
      expect(s.globalAlarm).toBeGreaterThanOrEqual(0);
      expect(s.globalAlarm).toBeLessThanOrEqual(100);
      for (const c of s.countries) {
        expect(c.alarm).toBeGreaterThanOrEqual(0);
        expect(c.alarm).toBeLessThanOrEqual(100);
        expect(c.patch).toBeGreaterThanOrEqual(0);
        expect(c.patch).toBeLessThanOrEqual(1);
      }
      if (s.killSwitchProgress !== null) {
        expect(s.killSwitchProgress).toBeGreaterThanOrEqual(0);
        expect(s.killSwitchProgress).toBeLessThanOrEqual(1);
      }
    }
    expect(s.outcome).not.toBeNull();
    expect(s.history).toHaveLength(s.day + 1);
  });

  it('replays exactly from the same seed', () => {
    const play = () =>
      playMatch(STEALTH, setup({ seed: 'replay-m4', launchRegionId: 'usa' })).state;
    expect(JSON.stringify(play())).toBe(JSON.stringify(play()));
  });
});
