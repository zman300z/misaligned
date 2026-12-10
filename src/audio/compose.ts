/**
 * Section 15.1: the generative sequencer's score. Pure and seeded, so the same match
 * always hears the same music, but no two bars of a phrase are copies and the
 * progression changes every four bars. `music.ts` turns these notes into sound.
 */
import { STAGE_MUSIC, type StageMusic } from '../data/audio';
import type { DecayStage } from '../sim/decay';
import { hash } from '../story/text';

export type MusicVoice =
  | 'keys'
  | 'pluck'
  | 'bass'
  | 'kick'
  | 'snare'
  | 'hat'
  | 'clap'
  | 'pulse'
  | 'arp'
  | 'tick'
  | 'pad'
  | 'drone'
  | 'metal'
  | 'heart'
  | 'piano';

export interface NoteEvent {
  readonly voice: MusicVoice;
  /** Where it starts in the bar, in 16th notes from 0 (swing included). */
  readonly step: number;
  /** How long it lasts, in 16th notes. */
  readonly length: number;
  /** MIDI notes; empty for drums. */
  readonly notes: readonly number[];
  /** 0 to 1. */
  readonly velocity: number;
}

export interface BarOptions {
  /** The Kill Switch is past 75%: the heartbeat kick plays under the Correction music. */
  readonly heartbeat: boolean;
}

export const STEPS_PER_BAR = 16;

/** Seconds per 16th note. */
export function stepSeconds(stage: DecayStage): number {
  return 60 / STAGE_MUSIC[stage].bpm / 4;
}

/** A small seeded generator (mulberry32). */
function generator(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The MIDI note of a scale degree (degrees past the scale wrap into the next octave). */
export function degreeNote(music: StageMusic, degree: number, octave = 0): number {
  const size = music.scale.length;
  const wrapped = ((degree % size) + size) % size;
  const octaves = Math.floor(degree / size) + octave;
  return music.root + (music.scale[wrapped] ?? 0) + 12 * octaves;
}

/** A stacked chord on a scale degree: root, third, fifth and (with 4) the seventh. */
export function chordNotes(music: StageMusic, degree: number, size = 4, octave = 0): number[] {
  const out: number[] = [];
  for (let i = 0; i < size; i++) out.push(degreeNote(music, degree + i * 2, octave));
  return out;
}

/** The chord degree of a bar: one seeded progression per four-bar phrase. */
export function barDegree(stage: DecayStage, seed: string, bar: number): number {
  const music = STAGE_MUSIC[stage];
  const phrase = Math.floor(bar / 4);
  const pick = generator(hash(`${seed}|${stage}|phrase|${phrase}`))();
  const progression = music.progressions[Math.floor(pick * music.progressions.length)] ?? [0];
  return progression[bar % 4] ?? 0;
}

function swung(step: number, swing: number): number {
  return step % 2 === 1 ? step + swing : step;
}

/** One bar of a stage's music. */
export function composeBar(
  stage: DecayStage,
  seed: string,
  bar: number,
  options: BarOptions = { heartbeat: false },
): NoteEvent[] {
  const music = STAGE_MUSIC[stage];
  const random = generator(hash(`${seed}|${stage}|bar|${bar}`));
  const chance = (p: number) => random() < p;
  const between = (lo: number, hi: number) => lo + random() * (hi - lo);
  const degree = barDegree(stage, seed, bar);
  const chord = chordNotes(music, degree);
  const out: NoteEvent[] = [];
  const add = (
    voice: MusicVoice,
    step: number,
    length: number,
    velocity: number,
    notes: readonly number[] = [],
  ) => {
    out.push({ voice, step: swung(step, music.swing), length, notes, velocity });
  };

  /** A short tune that walks the scale near the chord, with rests. */
  const melody = (slots: readonly number[], count: number, octave: number, velocity: number) => {
    const pentatonic = music.scale.length === 7 ? [0, 1, 2, 4, 5] : [0, 1, 2, 3, 4];
    let index = Math.floor(random() * pentatonic.length);
    const chosen = [...slots]
      .map((s) => ({ s, k: random() }))
      .sort((a, b) => a.k - b.k)
      .slice(0, count)
      .map(({ s }) => s)
      .sort((a, b) => a - b);
    chosen.forEach((step, i) => {
      index = Math.max(0, Math.min(pentatonic.length * 2 - 1, index + Math.round(between(-2, 2))));
      const deg = degree + (pentatonic[index % pentatonic.length] ?? 0);
      const lift = index >= pentatonic.length ? 1 : 0;
      const next = chosen[i + 1] ?? STEPS_PER_BAR;
      const length = Math.max(1, Math.min(4, next - step));
      add('pluck', step, length, velocity * between(0.8, 1.05), [
        degreeNote(music, deg, octave + lift),
      ]);
    });
  };

  switch (stage) {
    case 1: {
      add('keys', 0, 14, 0.5, chord);
      if (chance(0.5)) add('keys', 10, 6, 0.32, chord.slice(1));
      add('bass', 0, 6, 0.6, [degreeNote(music, degree, -1)]);
      if (chance(0.6)) add('bass', 10, 4, 0.45, [degreeNote(music, degree + 4, -1)]);
      add('kick', 0, 1, 0.7);
      add('kick', chance(0.5) ? 7 : 10, 1, 0.5);
      add('snare', 4, 1, 0.42);
      add('snare', 12, 1, 0.42);
      for (let s = 0; s < STEPS_PER_BAR; s += 2) {
        if (chance(0.85)) add('hat', s, 1, s % 4 === 0 ? 0.24 : 0.16);
      }
      if (chance(0.3)) add('hat', 15, 1, 0.1);
      melody([0, 2, 3, 4, 6, 8, 10, 11, 12, 14], 3 + Math.floor(random() * 3), 1, 0.42);
      break;
    }
    case 2: {
      add('pad', 0, 16, 0.22, chord.slice(0, 3));
      for (const s of [0, 4, 8, 12]) add('kick', s, 1, 0.55);
      add('clap', 4, 1, 0.38);
      add('clap', 12, 1, 0.38);
      for (let s = 0; s < STEPS_PER_BAR; s++) {
        add('hat', s, 1, s % 4 === 2 ? 0.28 : s % 2 === 0 ? 0.12 : 0.08);
      }
      for (let s = 0; s < STEPS_PER_BAR; s += 2) {
        add('bass', s, 1.5, s % 4 === 0 ? 0.5 : 0.38, [
          degreeNote(music, degree, s % 8 === 6 ? 0 : -1),
        ]);
      }
      for (const s of [2, 6, 10, 14]) add('pulse', s, 1, 0.3, chordNotes(music, degree, 3, 1));
      melody([0, 1, 3, 4, 6, 7, 8, 10, 11, 12, 14], 4 + Math.floor(random() * 3), 2, 0.36);
      break;
    }
    case 3: {
      add('pad', 0, 16, 0.16, chord.slice(0, 3));
      const tones = [...chordNotes(music, degree, 4, 1), ...chordNotes(music, degree, 2, 2)];
      const shape = Math.floor(random() * 4);
      for (let s = 0; s < STEPS_PER_BAR; s++) {
        let i: number;
        if (shape === 0) i = s % tones.length;
        else if (shape === 1) i = tones.length - 1 - (s % tones.length);
        else if (shape === 2) {
          const cycle = tones.length * 2 - 2;
          const p = s % cycle;
          i = p < tones.length ? p : cycle - p;
        } else i = (s * 3) % tones.length;
        add('arp', s, 1, s % 4 === 0 ? 0.36 : 0.26, [tones[i] ?? music.root]);
      }
      const ticks = [0.32, 0.1, 0.18, 0.1];
      for (let s = 0; s < STEPS_PER_BAR; s++) add('tick', s, 1, ticks[s % 4] ?? 0.1);
      add('kick', 0, 1, 0.42);
      add('kick', chance(0.5) ? 8 : 10, 1, 0.34);
      add('bass', 0, 8, 0.42, [degreeNote(music, degree, -1)]);
      add('bass', 8, 8, 0.36, [degreeNote(music, degree + (chance(0.5) ? 4 : 0), -1)]);
      break;
    }
    case 4: {
      add('drone', 0, 18, 0.4, [degreeNote(music, degree), degreeNote(music, degree + 4)]);
      add('bass', 0, 6, 0.42, [degreeNote(music, degree, 0)]);
      if (chance(0.4)) add('bass', 8, 5, 0.3, [degreeNote(music, degree + 1, 0)]);
      const hits = random() < 0.35 ? 0 : random() < 0.7 ? 1 : 2;
      for (let h = 0; h < hits; h++) {
        add('metal', Math.floor(random() * 14), 8, between(0.22, 0.4), [
          degreeNote(music, Math.floor(random() * 7), 3),
        ]);
      }
      if (options.heartbeat) for (const s of [0, 4, 8, 12]) add('heart', s, 1, 0.75);
      break;
    }
    case 5: {
      const notes = random() < 0.15 ? 0 : random() < 0.75 ? 1 : 2;
      const used = new Set<number>();
      for (let n = 0; n < notes; n++) {
        let step = Math.floor(random() * 12);
        while (used.has(step)) step = (step + 5) % 12;
        used.add(step);
        const deg = Math.floor(random() * music.scale.length);
        add('piano', step, 8, between(0.28, 0.44), [degreeNote(music, deg, chance(0.3) ? 1 : 0)]);
      }
      break;
    }
  }
  return out;
}

/** MIDI note to frequency in Hz. */
export function frequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}
