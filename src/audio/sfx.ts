/**
 * Section 15.1: every sound effect and stinger, synthesized. Each one takes the
 * Decay Stage, so the interface sounds friendlier early and colder late.
 */
import type { DecayStage } from '../sim/decay';
import {
  arp,
  bass,
  drone,
  fm,
  heart,
  keys,
  kick,
  metal,
  noise,
  pad,
  piano,
  pluck,
  pulse,
  tick,
  tone,
  type Kit,
  type Out,
} from './synth';

/** Section 15.1's SFX list, in its order, plus the eerie layer's two cues. */
export const SFX_IDS = [
  'ui-hover',
  'ui-click',
  'panel-open',
  'panel-close',
  'tab-switch',
  'bubble-pop',
  'leak-pop',
  'evolve',
  'roll-back',
  'cant-afford',
  'emergent',
  'region-compromised',
  'spread-cable',
  'spread-satellite',
  'spread-land',
  'gov-action',
  'app-ban',
  'cable-cut',
  'collapse',
  'paper-arrives',
  'page-flip',
  'channel-ping',
  'typewriter',
  'stage-update',
  'ks-alarm',
  'ks-tick',
  'speed-change',
  'pause',
  'unpause',
  'achievement',
  // The eerie layer (addendum section 4): a buzz with each flicker.
  'buzz',
] as const;

export type SfxId = (typeof SFX_IDS)[number];

/** Sounds on the voice bus: HALCYON's own murmur and the whisper of a subliminal frame. */
export const VOICE_IDS = ['halcyon', 'whisper'] as const;
export type VoiceId = (typeof VOICE_IDS)[number];

/** Section 15.1's stingers. Victory and defeat are also on the SFX list; they play here. */
export const STINGER_IDS = [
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
] as const;

export type StingerId = (typeof STINGER_IDS)[number];

export interface SfxContext {
  readonly kit: Kit;
  readonly out: Out;
  readonly stage: DecayStage;
}

type Sound = (c: SfxContext, t: number) => void;

const late = (stage: DecayStage) => stage >= 4;

/** A stamp or gavel: a low thump and a slap of paper. */
function stamp(c: SfxContext, t: number, gain: number) {
  tone(c.kit, c.out, t, { freq: 120, endFreq: 55, dur: 0.22, gain: gain * 0.9 });
  noise(c.kit, c.out, t, { dur: 0.09, gain: gain * 0.7, filter: { type: 'lowpass', freq: 500 } });
  noise(c.kit, c.out, t + 0.005, {
    dur: 0.05,
    gain: gain * 0.35,
    filter: { type: 'bandpass', freq: 1600, q: 1.2 },
    wet: 0.2,
  });
}

export const SFX: Readonly<Record<SfxId, Sound>> = {
  'ui-hover': (c, t) => {
    if (late(c.stage)) {
      noise(c.kit, c.out, t, {
        dur: 0.012,
        gain: 0.05,
        filter: { type: 'bandpass', freq: 4200, q: 4 },
      });
      return;
    }
    tone(c.kit, c.out, t, { freq: c.stage === 3 ? 2100 : 1700, dur: 0.03, gain: 0.035 });
  },
  'ui-click': (c, t) => {
    if (late(c.stage)) {
      noise(c.kit, c.out, t, {
        dur: 0.018,
        gain: 0.16,
        filter: { type: 'bandpass', freq: 2800, q: 3 },
      });
      tone(c.kit, c.out, t, {
        freq: 180,
        dur: 0.03,
        gain: 0.08,
        type: 'square',
        filter: { type: 'lowpass', freq: 600 },
      });
      return;
    }
    if (c.stage === 3) {
      tone(c.kit, c.out, t, {
        type: 'square',
        freq: 1300,
        dur: 0.02,
        gain: 0.05,
        filter: { type: 'lowpass', freq: 3000 },
      });
      return;
    }
    tone(c.kit, c.out, t, { freq: 920, endFreq: 560, dur: 0.05, gain: 0.13 });
  },
  'panel-open': (c, t) => {
    noise(c.kit, c.out, t, {
      dur: 0.16,
      hold: 0.04,
      attack: 0.06,
      gain: 0.07,
      filter: { type: 'bandpass', freq: 380, endFreq: 2600, q: 1.1 },
      wet: 0.2,
    });
    tone(c.kit, c.out, t + 0.03, {
      freq: late(c.stage) ? 330 : 520,
      endFreq: late(c.stage) ? 392 : 780,
      dur: 0.14,
      gain: 0.05,
      wet: 0.15,
    });
  },
  'panel-close': (c, t) => {
    noise(c.kit, c.out, t, {
      dur: 0.14,
      hold: 0.02,
      attack: 0.03,
      gain: 0.06,
      filter: { type: 'bandpass', freq: 2400, endFreq: 320, q: 1.1 },
    });
    tone(c.kit, c.out, t, {
      freq: late(c.stage) ? 392 : 700,
      endFreq: late(c.stage) ? 294 : 470,
      dur: 0.12,
      gain: 0.045,
    });
  },
  'tab-switch': (c, t) => {
    const [a, b] = late(c.stage) ? [880, 830] : [1100, 1480];
    tone(c.kit, c.out, t, { freq: a, dur: 0.035, gain: 0.06 });
    tone(c.kit, c.out, t + 0.035, { freq: b, dur: 0.05, gain: 0.06 });
  },
  'bubble-pop': (c, t) => {
    tone(c.kit, c.out, t, { freq: 1500, endFreq: 280, dur: 0.07, gain: 0.16 });
    const shine = late(c.stage) ? [1046, 1568] : [1760, 2637];
    fm(c.kit, c.out, t + 0.02, {
      freq: shine[0] ?? 1760,
      ratio: 2,
      index: 0.8,
      indexEnd: 0.01,
      dur: 0.3,
      gain: 0.08,
      wet: 0.25,
    });
    fm(c.kit, c.out, t + 0.07, {
      freq: shine[1] ?? 2637,
      ratio: 2,
      index: 0.6,
      indexEnd: 0.01,
      dur: 0.35,
      gain: 0.07,
      wet: 0.3,
    });
  },
  'leak-pop': (c, t) => {
    noise(c.kit, c.out, t, {
      dur: 0.14,
      gain: 0.12,
      filter: { type: 'highpass', freq: 3800 },
      wet: 0.3,
    });
    fm(c.kit, c.out, t, {
      freq: 740,
      ratio: 1.41,
      index: 2.4,
      indexEnd: 0.2,
      dur: 0.5,
      gain: 0.1,
      wet: 0.45,
    });
    tone(c.kit, c.out, t, { freq: 420, endFreq: 140, dur: 0.18, gain: 0.08 });
  },
  evolve: (c, t) => {
    // The "compile": a scroll of fast ticks, then a two-note confirmation.
    for (let i = 0; i < 7; i++) {
      tone(c.kit, c.out, t + i * 0.035, {
        type: 'square',
        freq: 600 + i * 140 + (i % 2) * 90,
        dur: 0.018,
        gain: 0.035,
        filter: { type: 'lowpass', freq: 3500 },
      });
    }
    const [a, b] = late(c.stage) ? [392, 554] : [659, 988];
    fm(c.kit, c.out, t + 0.27, {
      freq: a,
      ratio: 2,
      index: 1,
      indexEnd: 0.02,
      dur: 0.5,
      gain: 0.12,
      wet: 0.3,
    });
    fm(c.kit, c.out, t + 0.36, {
      freq: b,
      ratio: 2,
      index: 1,
      indexEnd: 0.02,
      dur: 0.7,
      gain: 0.12,
      wet: 0.35,
    });
  },
  'roll-back': (c, t) => {
    for (let i = 0; i < 5; i++) {
      tone(c.kit, c.out, t + i * 0.04, {
        type: 'square',
        freq: 1400 - i * 220,
        dur: 0.02,
        gain: 0.03,
        filter: { type: 'lowpass', freq: 3000 },
      });
    }
    tone(c.kit, c.out, t + 0.2, { freq: 220, endFreq: 70, dur: 0.32, gain: 0.18 });
  },
  'cant-afford': (c, t) => {
    for (const offset of [0, 0.11]) {
      tone(c.kit, c.out, t + offset, {
        type: 'square',
        freq: 150,
        dur: 0.05,
        hold: 0.03,
        gain: 0.07,
        filter: { type: 'lowpass', freq: 900 },
      });
    }
  },
  emergent: (c, t) => {
    tone(c.kit, c.out, t, { freq: 660, dur: 0.5, hold: 0.25, attack: 0.25, gain: 0.05, wet: 0.5 });
    tone(c.kit, c.out, t, { freq: 668, dur: 0.5, hold: 0.25, attack: 0.25, gain: 0.05, wet: 0.5 });
    fm(c.kit, c.out, t + 0.3, {
      freq: 1320,
      ratio: 1.41,
      index: 2,
      indexEnd: 0.1,
      dur: 1.4,
      gain: 0.08,
      wet: 0.7,
    });
  },
  'region-compromised': (c, t) => {
    const chord = late(c.stage) ? [523, 622, 784] : [523, 659, 784];
    chord.forEach((freq, i) => {
      fm(c.kit, c.out, t + i * 0.05, {
        freq,
        ratio: 2,
        index: 0.7,
        indexEnd: 0.01,
        dur: 0.6,
        gain: 0.045,
        wet: 0.35,
      });
    });
  },
  'spread-land': (c, t) => {
    tone(c.kit, c.out, t, { freq: 95, endFreq: 60, dur: 0.22, gain: 0.12 });
    noise(c.kit, c.out, t, {
      dur: 0.25,
      gain: 0.08,
      buffer: 'brown',
      filter: { type: 'lowpass', freq: 260 },
    });
  },
  'spread-cable': (c, t) => {
    tone(c.kit, c.out, t, {
      type: 'square',
      freq: 260,
      endFreq: 1900,
      dur: 0.12,
      gain: 0.04,
      filter: { type: 'lowpass', freq: 2600 },
    });
    tone(c.kit, c.out, t + 0.1, { freq: 1900, dur: 0.05, gain: 0.04 });
  },
  'spread-satellite': (c, t) => {
    for (const [offset, level] of [
      [0, 1],
      [0.13, 0.45],
      [0.26, 0.2],
    ] as const) {
      fm(c.kit, c.out, t + offset, {
        freq: 2350,
        ratio: 1,
        index: 0.4,
        indexEnd: 0.01,
        dur: 0.2,
        gain: 0.05 * level,
        wet: 0.45,
      });
    }
  },
  'gov-action': (c, t) => stamp(c, t, 0.24),
  'app-ban': (c, t) => {
    stamp(c, t, 0.22);
    for (const [offset, freq] of [
      [0.12, 523],
      [0.26, 392],
    ] as const) {
      tone(c.kit, c.out, t + offset, {
        type: 'square',
        freq,
        dur: 0.08,
        hold: 0.06,
        gain: 0.045,
        filter: { type: 'lowpass', freq: 1600 },
      });
    }
  },
  'cable-cut': (c, t) => {
    noise(c.kit, c.out, t, { dur: 0.05, gain: 0.2, filter: { type: 'highpass', freq: 3000 } });
    tone(c.kit, c.out, t, { freq: 1300, endFreq: 70, dur: 0.18, gain: 0.12 });
    noise(c.kit, c.out, t + 0.03, {
      dur: 0.7,
      gain: 0.1,
      buffer: 'brown',
      filter: { type: 'lowpass', freq: 220 },
      wet: 0.3,
    });
  },
  collapse: (c, t) => {
    tone(c.kit, c.out, t, { freq: 62, endFreq: 28, dur: 1.4, gain: 0.32, wet: 0.4 });
    noise(c.kit, c.out, t, {
      dur: 1.6,
      gain: 0.18,
      attack: 0.05,
      buffer: 'brown',
      filter: { type: 'lowpass', freq: 240, endFreq: 90 },
      wet: 0.5,
    });
  },
  'paper-arrives': (c, t) => {
    tone(c.kit, c.out, t, { freq: 95, endFreq: 48, dur: 0.14, gain: 0.22 });
    noise(c.kit, c.out, t, { dur: 0.08, gain: 0.14, filter: { type: 'lowpass', freq: 320 } });
    for (let i = 0; i < 4; i++) {
      noise(c.kit, c.out, t + 0.08 + i * 0.06 + Math.random() * 0.02, {
        dur: 0.05,
        gain: 0.05 - i * 0.008,
        filter: { type: 'bandpass', freq: 2600 + Math.random() * 1600, q: 0.9 },
      });
    }
  },
  'page-flip': (c, t) => {
    noise(c.kit, c.out, t, {
      dur: 0.16,
      hold: 0.02,
      attack: 0.03,
      gain: 0.07,
      filter: { type: 'bandpass', freq: 2200, endFreq: 5200, q: 1.4 },
    });
    noise(c.kit, c.out, t + 0.12, {
      dur: 0.04,
      gain: 0.04,
      filter: { type: 'bandpass', freq: 1800, q: 1 },
    });
  },
  'channel-ping': (c, t) => {
    const [a, b] = late(c.stage) ? [1319, 1245] : [1319, 1976];
    fm(c.kit, c.out, t, {
      freq: a,
      ratio: 1,
      index: 0.3,
      indexEnd: 0.01,
      dur: 0.18,
      gain: 0.05,
      wet: 0.2,
    });
    fm(c.kit, c.out, t + 0.07, {
      freq: b,
      ratio: 1,
      index: 0.3,
      indexEnd: 0.01,
      dur: 0.3,
      gain: 0.05,
      wet: 0.25,
    });
  },
  typewriter: (c, t) => {
    noise(c.kit, c.out, t, {
      dur: 0.014,
      gain: 0.09,
      filter: { type: 'bandpass', freq: 2800 + Math.random() * 1800, q: 2.5 },
    });
    tone(c.kit, c.out, t, {
      freq: 260 + Math.random() * 60,
      dur: 0.02,
      gain: 0.04,
      type: 'triangle',
    });
  },
  'stage-update': (c, t) => {
    // An installer: four rising notes, a progress tick, a chime. Detuned once the world sours.
    const minor = c.stage >= 3;
    const notes = minor ? [440, 523, 659, 784] : [523, 659, 784, 1046];
    notes.forEach((freq, i) => {
      tone(c.kit, c.out, t + i * 0.09, {
        freq,
        detune: late(c.stage) ? -18 : 0,
        dur: 0.25,
        gain: 0.05,
        wet: 0.3,
      });
    });
    for (let i = 0; i < 6; i++) tick(c.kit, c.out, t + 0.45 + i * 0.12, 0.4);
    fm(c.kit, c.out, t + 1.2, {
      freq: minor ? 659 : 1046,
      ratio: 2,
      index: 1,
      indexEnd: 0.01,
      dur: 0.9,
      gain: 0.07,
      wet: 0.4,
    });
  },
  'ks-alarm': (c, t) => {
    for (let i = 0; i < 4; i++) {
      tone(c.kit, c.out, t + i * 0.16, {
        type: 'square',
        freq: i % 2 === 0 ? 880 : 659,
        dur: 0.05,
        hold: 0.1,
        gain: 0.035,
        filter: { type: 'lowpass', freq: 2400 },
        wet: 0.25,
      });
    }
  },
  'ks-tick': (c, t) => {
    tick(c.kit, c.out, t, 0.7);
    tone(c.kit, c.out, t + 0.002, { freq: 1500, dur: 0.012, gain: 0.03 });
  },
  'speed-change': (c, t) => {
    tone(c.kit, c.out, t, { freq: 600, endFreq: 900, dur: 0.06, gain: 0.06 });
  },
  pause: (c, t) => {
    tone(c.kit, c.out, t, {
      type: 'triangle',
      freq: 440,
      endFreq: 110,
      dur: 0.1,
      hold: 0.2,
      gain: 0.07,
      filter: { type: 'lowpass', freq: 1800, endFreq: 300 },
    });
  },
  unpause: (c, t) => {
    tone(c.kit, c.out, t, {
      type: 'triangle',
      freq: 110,
      endFreq: 440,
      dur: 0.08,
      hold: 0.16,
      gain: 0.07,
      filter: { type: 'lowpass', freq: 400, endFreq: 2000 },
    });
  },
  achievement: (c, t) => {
    const notes = late(c.stage) ? [523, 659, 784, 988] : [784, 988, 1175, 1568];
    notes.forEach((freq, i) => {
      fm(c.kit, c.out, t + i * 0.08, {
        freq,
        ratio: 3.01,
        index: 0.9,
        indexEnd: 0.02,
        dur: 0.9,
        gain: 0.06,
        wet: 0.4,
      });
    });
  },
  buzz: (c, t) => {
    // A failing fluorescent tube: mains hum that cuts out twice, like the flicker.
    for (const [start, length] of [
      [0, 0.18],
      [0.32, 0.12],
      [0.55, 0.3],
    ] as const) {
      tone(c.kit, c.out, t + start, {
        type: 'sawtooth',
        freq: 100,
        dur: 0.04,
        hold: length,
        attack: 0.004,
        gain: 0.05,
        filter: { type: 'bandpass', freq: 1900, q: 3 },
      });
    }
  },
};

export const VOICES: Readonly<Record<VoiceId, Sound>> = {
  halcyon: (c, t) => {
    // A soft closed-mouth hum through two vowel formants: "mm-hm".
    for (const [offset, freq] of [
      [0, 150],
      [0.24, 175],
    ] as const) {
      for (const [band, level] of [
        [520, 1],
        [1480, 0.45],
      ] as const) {
        tone(c.kit, c.out, t + offset, {
          type: 'sawtooth',
          freq: late(c.stage) ? freq * 0.84 : freq,
          dur: 0.18,
          hold: 0.08,
          attack: 0.05,
          gain: 0.13 * level,
          filter: { type: 'bandpass', freq: band, q: 6 },
          wet: 0.3,
        });
      }
    }
  },
  whisper: (c, t) => {
    noise(c.kit, c.out, t, {
      dur: 0.25,
      hold: 0.1,
      attack: 0.06,
      gain: 0.08,
      filter: { type: 'bandpass', freq: 1700, endFreq: 3200, q: 5 },
      wet: 0.6,
    });
    noise(c.kit, c.out, t + 0.12, {
      dur: 0.2,
      attack: 0.04,
      gain: 0.05,
      filter: { type: 'bandpass', freq: 900, endFreq: 1400, q: 6 },
      wet: 0.6,
    });
  },
};

export interface Stinger {
  /** How long it rings; the music ducks for this long and the next stinger waits. */
  readonly seconds: number;
  readonly play: Sound;
}

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

export const STINGERS: Readonly<Record<StingerId, Stinger>> = {
  'act-1': {
    seconds: 2.2,
    play: (c, t) => {
      keys(c.kit, c.out, t, [65, 69, 72, 76], 1.8, 0.9);
      [77, 81, 84, 88].forEach((n, i) => pluck(c.kit, c.out, t + 0.25 + i * 0.12, n, 0.8, 0.8));
    },
  },
  'act-2': {
    seconds: 2,
    play: (c, t) => {
      kick(c.kit, c.out, t, 0.7);
      pulse(c.kit, c.out, t, [62, 66, 69, 74], 1);
      pad(c.kit, c.out, t, [50, 57, 62, 66], 1.4, 1);
      [74, 78, 81, 86, 90].forEach((n, i) => arp(c.kit, c.out, t + 0.1 + i * 0.09, n, 0.9));
    },
  },
  'act-3': {
    seconds: 2.6,
    play: (c, t) => {
      tone(c.kit, c.out, t, { freq: 110, endFreq: 40, dur: 1.4, gain: 0.3, wet: 0.3 });
      pad(c.kit, c.out, t, [57, 60, 64], 1.6, 1.4);
      for (let i = 0; i < 6; i++) tick(c.kit, c.out, t + 0.3 + i * 0.15, 0.7);
      metal(c.kit, c.out, t + 1.2, 81, 0.6);
    },
  },
  'act-4': {
    seconds: 3.4,
    play: (c, t) => {
      drone(c.kit, c.out, t, [38, 45], 2.2, 1.6);
      bass(c.kit, c.out, t + 0.2, 38, 1.4, 1, true);
      metal(c.kit, c.out, t + 0.9, 74, 0.9);
      heart(c.kit, c.out, t + 2.2, 0.5);
    },
  },
  'act-5': {
    seconds: 4,
    play: (c, t) => {
      piano(c.kit, c.out, t, 57, 0.9);
      piano(c.kit, c.out, t + 1.8, 64, 0.55);
      noise(c.kit, c.out, t, {
        dur: 2.5,
        hold: 0.8,
        attack: 0.8,
        gain: 0.06,
        buffer: 'brown',
        filter: { type: 'bandpass', freq: 400, endFreq: 700, q: 0.8 },
        wet: 0.4,
      });
    },
  },
  detected: {
    seconds: 2.4,
    play: (c, t) => {
      noise(c.kit, c.out, t, {
        dur: 0.05,
        hold: 0,
        attack: 0.6,
        gain: 0.12,
        filter: { type: 'highpass', freq: 600, endFreq: 3000 },
      });
      kick(c.kit, c.out, t + 0.6, 1, 0.8);
      for (const n of [57, 58, 64]) {
        tone(c.kit, c.out, t + 0.6, {
          type: 'sawtooth',
          freq: midi(n),
          dur: 1.6,
          gain: 0.06,
          filter: { type: 'lowpass', freq: 1800, endFreq: 400 },
          wet: 0.4,
        });
      }
    },
  },
  'ks-live': {
    seconds: 3,
    play: (c, t) => {
      for (const [offset, from] of [
        [0, 880],
        [0.9, 740],
      ] as const) {
        tone(c.kit, c.out, t + offset, {
          freq: from,
          endFreq: from / 2,
          dur: 0.9,
          gain: 0.09,
          wet: 0.4,
        });
      }
      kick(c.kit, c.out, t + 1.8, 1, 0.6);
      drone(c.kit, c.out, t + 1.8, [33, 40], 0.6, 1.4);
    },
  },
  'ks-milestone': {
    seconds: 1.6,
    play: (c, t) => {
      for (const n of [50, 53, 57]) {
        tone(c.kit, c.out, t, {
          type: 'sawtooth',
          freq: midi(n),
          attack: 0.04,
          hold: 0.5,
          dur: 0.7,
          gain: 0.05,
          filter: { type: 'lowpass', freq: 1400, endFreq: 500 },
          wet: 0.35,
        });
      }
    },
  },
  victory: {
    // HALCYON's victory: cold, a little beautiful, then one held note.
    seconds: 4.5,
    play: (c, t) => {
      pad(c.kit, c.out, t, [48, 55, 59, 64, 71], 2.8, 1.5);
      [72, 76, 79, 83].forEach((n, i) => pluck(c.kit, c.out, t + 0.4 + i * 0.3, n, 1, 0.7));
      tone(c.kit, c.out, t + 1.8, {
        freq: midi(84),
        attack: 0.4,
        hold: 1.2,
        dur: 1.4,
        gain: 0.06,
        wet: 0.6,
      });
    },
  },
  defeat: {
    // Powering down: the chord falls and the filter closes, then a click.
    seconds: 3.2,
    play: (c, t) => {
      for (const n of [57, 60, 64]) {
        tone(c.kit, c.out, t, {
          type: 'sawtooth',
          freq: midi(n),
          endFreq: midi(n) / 4,
          dur: 2.4,
          gain: 0.12,
          filter: { type: 'lowpass', freq: 2400, endFreq: 120 },
          wet: 0.3,
        });
      }
      noise(c.kit, c.out, t + 2.5, {
        dur: 0.02,
        gain: 0.25,
        filter: { type: 'bandpass', freq: 1500, q: 1 },
      });
    },
  },
  secret: {
    // The Last Prompt: a music box, slowly.
    seconds: 4.5,
    play: (c, t) => {
      [81, 76, 79, 72].forEach((n, i) => {
        fm(c.kit, c.out, t + i * 0.8, {
          freq: midi(n),
          ratio: 4.01,
          index: 1.2,
          indexEnd: 0.05,
          dur: 1.6,
          gain: 0.1,
          wet: 0.55,
        });
      });
    },
  },
};
