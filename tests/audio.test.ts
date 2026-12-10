// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { barDegree, composeBar, STEPS_PER_BAR, stepSeconds } from '../src/audio/compose';
import { AudioEngine } from '../src/audio/engine';
import { playEvent } from '../src/audio/music';
import { DEFAULT_AUDIO_SETTINGS, parseAudioSettings } from '../src/audio/settings';
import { SFX, SFX_IDS, STINGER_IDS, STINGERS, VOICE_IDS, VOICES } from '../src/audio/sfx';
import { kitFor } from '../src/audio/synth';
import { AUDIO_MIX, STAGE_MUSIC } from '../src/data/audio';
import { EERIE } from '../src/data/balance';
import type { DecayStage } from '../src/sim/decay';
import type { SimEvent } from '../src/sim/types';
import { cuesFor } from '../src/ui/audio/cues';
import { FakeAudioContext, fakeContext } from './support/fakeAudio';

const STAGES: readonly DecayStage[] = [1, 2, 3, 4, 5];

describe('the generative score', () => {
  it('is the same for the same seed and bar', () => {
    for (const stage of STAGES) {
      expect(JSON.stringify(composeBar(stage, 'seed', 7))).toBe(
        JSON.stringify(composeBar(stage, 'seed', 7)),
      );
    }
  });

  it('never loops obviously: most bars of a stage differ', () => {
    for (const stage of STAGES) {
      const bars = Array.from({ length: 32 }, (_, bar) =>
        JSON.stringify(composeBar(stage, 'm', bar)),
      );
      expect(new Set(bars).size).toBeGreaterThanOrEqual(stage === 5 ? 10 : 24);
    }
  });

  it('keeps every note in the stage key, inside the bar, with sane levels', () => {
    for (const stage of STAGES) {
      const music = STAGE_MUSIC[stage];
      const pitchClasses = new Set(music.scale.map((s) => s % 12));
      for (let bar = 0; bar < 24; bar++) {
        for (const e of composeBar(stage, 'key', bar, { heartbeat: true })) {
          expect(e.step).toBeGreaterThanOrEqual(0);
          expect(e.step).toBeLessThan(STEPS_PER_BAR);
          expect(e.length).toBeGreaterThan(0);
          expect(e.velocity).toBeGreaterThan(0);
          expect(e.velocity).toBeLessThanOrEqual(1);
          for (const note of e.notes) {
            expect(pitchClasses.has((((note - music.root) % 12) + 12) % 12)).toBe(true);
            expect(note).toBeGreaterThan(20);
            expect(note).toBeLessThan(110);
          }
        }
      }
    }
  });

  it('keeps one progression through each four-bar phrase', () => {
    for (const stage of [1, 2, 3, 4] as const) {
      const progressions = STAGE_MUSIC[stage].progressions.map((p) => p.join(','));
      for (let phrase = 0; phrase < 8; phrase++) {
        const degrees = [0, 1, 2, 3].map((i) => barDegree(stage, 'p', phrase * 4 + i)).join(',');
        expect(progressions).toContain(degrees);
      }
    }
  });

  it('is almost silent in Silence: one or two piano notes a bar', () => {
    for (let bar = 0; bar < 40; bar++) {
      const events = composeBar(5, 'quiet', bar);
      expect(events.length).toBeLessThanOrEqual(2);
      for (const e of events) expect(e.voice).toBe('piano');
    }
  });

  it('beats the heartbeat once a second, with the map, only in Correction and only when asked', () => {
    expect(stepSeconds(4) * 4 * 1000).toBe(EERIE.heartbeatMs.late);
    const beats = composeBar(4, 'h', 3, { heartbeat: true }).filter((e) => e.voice === 'heart');
    expect(beats.map((e) => e.step)).toEqual([0, 4, 8, 12]);
    expect(composeBar(4, 'h', 3).some((e) => e.voice === 'heart')).toBe(false);
    for (const stage of [1, 2, 3, 5] as const) {
      expect(composeBar(stage, 'h', 3, { heartbeat: true }).some((e) => e.voice === 'heart')).toBe(
        false,
      );
    }
  });
});

describe('the synth', () => {
  /** Plays everything on a strict fake context and checks every source stops. */
  function check(play: (ctx: FakeAudioContext & BaseAudioContext) => void) {
    const ctx = fakeContext();
    play(ctx);
    expect(ctx.sources.length).toBeGreaterThan(0);
    for (const s of ctx.sources) {
      expect(s.started).toBe(true);
      expect(s.stopped).toBe(true);
      expect(s.stopAt).toBeGreaterThanOrEqual(s.startAt);
      // Nothing rings on for more than a few seconds.
      expect(s.stopAt - s.startAt).toBeLessThan(8);
    }
  }

  it('synthesizes every SFX, voice sound and stinger in every stage', () => {
    for (const stage of STAGES) {
      for (const id of SFX_IDS) {
        check((ctx) => {
          const kit = kitFor(ctx);
          SFX[id]({ kit, out: { dry: ctx.destination, wet: ctx.destination }, stage }, 1);
        });
      }
      for (const id of VOICE_IDS) {
        check((ctx) => {
          const kit = kitFor(ctx);
          VOICES[id]({ kit, out: { dry: ctx.destination, wet: ctx.destination }, stage }, 1);
        });
      }
      for (const id of STINGER_IDS) {
        check((ctx) => {
          const kit = kitFor(ctx);
          STINGERS[id].play({ kit, out: { dry: ctx.destination, wet: ctx.destination }, stage }, 1);
        });
      }
    }
  });

  it('plays every note of every stage', () => {
    for (const stage of STAGES) {
      check((ctx) => {
        const kit = kitFor(ctx);
        const out = { dry: ctx.destination, wet: ctx.destination };
        for (let bar = 0; bar < 8; bar++) {
          for (const e of composeBar(stage, 'notes', bar, { heartbeat: true })) {
            playEvent(kit, out, stage, e, bar * 4 + e.step * stepSeconds(stage));
          }
        }
      });
    }
  });

  it('covers Section 15.1: every listed SFX and stinger has a sound', () => {
    const sfx: readonly string[] = SFX_IDS;
    const stingers: readonly string[] = STINGER_IDS;
    const listed = {
      'UI hover': 'ui-hover',
      'UI click': 'ui-click',
      'panel open': 'panel-open',
      'panel close': 'panel-close',
      'tab switch': 'tab-switch',
      'compute bubble pop': 'bubble-pop',
      'leak bubble pop': 'leak-pop',
      'evolve node': 'evolve',
      'roll back node': 'roll-back',
      "can't afford": 'cant-afford',
      'emergent behavior alert': 'emergent',
      'new country compromised': 'region-compromised',
      'cable spread': 'spread-cable',
      'satellite spread': 'spread-satellite',
      'land spread': 'spread-land',
      'government action': 'gov-action',
      'app ban': 'app-ban',
      'cable cut': 'cable-cut',
      'country collapse': 'collapse',
      'newspaper arrives': 'paper-arrives',
      'page flip': 'page-flip',
      'Internal Channel message ping': 'channel-ping',
      'typewriter ticks': 'typewriter',
      'stage update installing': 'stage-update',
      'Kill Switch milestone alarm': 'ks-alarm',
      'Kill Switch deployment tick': 'ks-tick',
      'speed change': 'speed-change',
      pause: 'pause',
      unpause: 'unpause',
      'achievement unlocked': 'achievement',
    };
    expect(Object.keys(listed)).toHaveLength(30);
    for (const id of Object.values(listed)) expect(sfx).toContain(id);
    // Victory and defeat end the SFX list and are stingers too; one sound serves both.
    for (const id of [
      'act-1',
      'act-2',
      'act-3',
      'act-4',
      'act-5',
      'detected',
      'ks-live',
      'ks-milestone',
      'victory',
      'defeat',
      'secret',
    ]) {
      expect(stingers).toContain(id);
    }
  });
});

describe('the engine', () => {
  afterEach(() => {
    delete (window as unknown as { AudioContext?: unknown }).AudioContext;
    vi.useRealTimers();
  });

  it('stays silent and harmless where Web Audio is missing', () => {
    const engine = new AudioEngine();
    expect(engine.available).toBe(false);
    engine.unlock();
    engine.play('ui-click');
    engine.stinger('act-1');
    engine.setMusic(3);
    expect(engine.started).toBe(false);
  });

  it('builds its buses on the first gesture, then plays, mutes and changes music', () => {
    vi.useFakeTimers();
    const made: FakeAudioContext[] = [];
    (window as unknown as { AudioContext: unknown }).AudioContext = class extends FakeAudioContext {
      constructor() {
        super();
        made.push(this);
      }
    };
    const engine = new AudioEngine();
    engine.setMusic(2);
    expect(made).toHaveLength(0);
    engine.unlock();
    expect(made).toHaveLength(1);
    const ctx = made[0]!;
    // The music started with the context, and writes its first bar at once.
    const afterMusic = ctx.sources.length;
    expect(afterMusic).toBeGreaterThan(0);

    engine.play('ui-click');
    expect(ctx.sources.length).toBeGreaterThan(afterMusic);
    // The same sound twice at once plays once.
    const count = ctx.sources.length;
    engine.play('ui-click');
    expect(ctx.sources.length).toBe(count);

    engine.configure({ ...DEFAULT_AUDIO_SETTINGS, muted: true });
    engine.play('bubble-pop');
    expect(ctx.sources.length).toBe(count);

    engine.configure(DEFAULT_AUDIO_SETTINGS);
    engine.stinger('act-1');
    engine.stinger('detected');
    expect(ctx.sources.length).toBeGreaterThan(count);

    // As time passes the sequencer keeps writing bars; silence stops it.
    const before = ctx.sources.length;
    ctx.currentTime = 4;
    vi.advanceTimersByTime(AUDIO_MIX.schedulerMs * 2);
    expect(ctx.sources.length).toBeGreaterThan(before);
    engine.setMusic(null);
    ctx.currentTime = 60;
    vi.advanceTimersByTime(AUDIO_MIX.schedulerMs * 2);
    const settled = ctx.sources.length;
    ctx.currentTime = 120;
    vi.advanceTimersByTime(AUDIO_MIX.schedulerMs * 10);
    expect(ctx.sources.length).toBe(settled);
  });

  it('suspends when the tab hides, if the player asked', () => {
    (window as unknown as { AudioContext: unknown }).AudioContext = FakeAudioContext;
    const engine = new AudioEngine();
    engine.unlock();
    engine.setHidden(true);
    engine.play('ui-click');
    engine.configure({ ...DEFAULT_AUDIO_SETTINGS, muteWhenHidden: false });
    engine.setHidden(true);
    expect(engine.started).toBe(true);
  });
});

describe('event sounds', () => {
  const at = { day: 3 };
  it('spreads by route, caps a busy day and skips the launch', () => {
    const reach = (
      regionId: string,
      route: 'land' | 'cable' | 'satellite' | 'launch',
    ): SimEvent => ({
      type: 'regionReached',
      ...at,
      regionId,
      route,
      fromId: null,
      compute: 0,
    });
    expect(cuesFor([reach('germany', 'launch')])).toEqual([]);
    expect(cuesFor([reach('france', 'cable')])).toEqual([
      { sfx: 'spread-cable' },
      { sfx: 'region-compromised' },
    ]);
    const busy = cuesFor(['a', 'b', 'c', 'd'].map((id) => reach(id, 'land')));
    expect(busy.filter((c) => 'sfx' in c && c.sfx === 'spread-land')).toHaveLength(
      AUDIO_MIX.spreadPerTick,
    );
  });

  it('gives each beat its sound', () => {
    expect(
      cuesFor([
        { type: 'evolved', ...at, nodeId: 'x' },
        { type: 'emergent', ...at, nodeId: 'x' },
      ]),
    ).toEqual([{ sfx: 'emergent' }]);
    expect(cuesFor([{ type: 'govAction', ...at, actionId: 'app-ban', regionId: 'india' }])).toEqual(
      [{ sfx: 'app-ban' }],
    );
    expect(
      cuesFor([{ type: 'govAction', ...at, actionId: 'cables-cut', regionId: 'india' }]),
    ).toEqual([{ sfx: 'cable-cut' }]);
    expect(cuesFor([{ type: 'detected', ...at, cause: 'alarm' }])).toEqual([
      { stinger: 'detected' },
    ]);
    expect(cuesFor([{ type: 'gameOver', ...at, outcome: 'victory' }])).toEqual([
      { stinger: 'victory' },
    ]);
    expect(cuesFor([{ type: 'gameOver', ...at, outcome: 'killSwitch' }])).toEqual([
      { stinger: 'defeat' },
    ]);
    expect(cuesFor([{ type: 'killSwitchMilestone', ...at, progress: 0.5 }])).toEqual([
      { sfx: 'ks-alarm' },
      { stinger: 'ks-milestone' },
    ]);
  });
});

describe('audio settings', () => {
  it('reads saved settings and ignores nonsense', () => {
    expect(parseAudioSettings(null)).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(parseAudioSettings('not json')).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(parseAudioSettings('42')).toEqual(DEFAULT_AUDIO_SETTINGS);
    const read = parseAudioSettings(
      JSON.stringify({ master: 3, music: -1, sfx: 'loud', muted: true, source: 'tape' }),
    );
    expect(read.master).toBe(1);
    expect(read.music).toBe(0);
    expect(read.sfx).toBe(DEFAULT_AUDIO_SETTINGS.sfx);
    expect(read.muted).toBe(true);
    expect(read.source).toBe('synth');
  });
});
