/**
 * Section 15.1: the synth toolkit. Every sound in the game is built from these
 * oscillators, FM tones, filtered noise, pads and drums, on any audio context
 * (an OfflineAudioContext renders them the same way, which the checks use).
 */
import { frequency } from './compose';

/** Where a sound goes: straight out, and into the shared reverb. */
export interface Out {
  readonly dry: AudioNode;
  readonly wet: AudioNode;
}

export interface Kit {
  readonly ctx: BaseAudioContext;
  readonly white: AudioBuffer;
  readonly brown: AudioBuffer;
  readonly crackle: AudioBuffer;
}

/** The quietest level an exponential ramp can reach (it can't reach zero). */
export const FLOOR = 0.0001;

const kits = new WeakMap<BaseAudioContext, Kit>();

function noiseBuffer(ctx: BaseAudioContext, seconds: number, fill: (data: Float32Array) => void) {
  const buffer = ctx.createBuffer(
    1,
    Math.max(1, Math.floor(ctx.sampleRate * seconds)),
    ctx.sampleRate,
  );
  fill(buffer.getChannelData(0));
  return buffer;
}

/** The noise buffers of a context, made once. */
export function kitFor(ctx: BaseAudioContext): Kit {
  const cached = kits.get(ctx);
  if (cached) return cached;
  const white = noiseBuffer(ctx, 2, (d) => {
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  });
  const brown = noiseBuffer(ctx, 4, (d) => {
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
  });
  // Vinyl: a faint hiss with sparse pops that die away in a few samples.
  const crackle = noiseBuffer(ctx, 4, (d) => {
    let pop = 0;
    for (let i = 0; i < d.length; i++) {
      if (Math.random() < 0.0004)
        pop = (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.7);
      d[i] = pop + (Math.random() * 2 - 1) * 0.012;
      pop *= 0.72;
    }
  });
  const kit = { ctx, white, brown, crackle };
  kits.set(ctx, kit);
  return kit;
}

/** A stereo reverb impulse: noise that dies away, generated in code. */
export function reverbImpulse(ctx: BaseAudioContext, seconds: number, decay: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** decay;
    }
  }
  return buffer;
}

/** Sends a node out dry and, if asked, into the reverb. */
export function send(kit: Kit, node: AudioNode, out: Out, wet = 0, dry = 1): void {
  if (dry > 0) {
    if (dry === 1) node.connect(out.dry);
    else {
      const g = kit.ctx.createGain();
      g.gain.value = dry;
      node.connect(g).connect(out.dry);
    }
  }
  if (wet > 0) {
    const g = kit.ctx.createGain();
    g.gain.value = wet;
    node.connect(g).connect(out.wet);
  }
}

/** A quick rise, then an exponential fall to silence. Returns when it is silent. */
export function percussive(
  param: AudioParam,
  t: number,
  peak: number,
  attack: number,
  decay: number,
) {
  const top = Math.max(peak, FLOOR * 2);
  param.setValueAtTime(FLOOR, t);
  param.exponentialRampToValueAtTime(top, t + Math.max(attack, 0.001));
  param.exponentialRampToValueAtTime(FLOOR, t + Math.max(attack, 0.001) + Math.max(decay, 0.005));
  return t + attack + decay;
}

/** A linear rise, a hold, then an exponential release. Returns when it is silent. */
export function sustained(
  param: AudioParam,
  t: number,
  peak: number,
  attack: number,
  hold: number,
  release: number,
) {
  const top = Math.max(peak, FLOOR * 2);
  const a = Math.max(attack, 0.002);
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(top, t + a);
  param.setValueAtTime(top, t + a + Math.max(hold, 0));
  param.exponentialRampToValueAtTime(FLOOR, t + a + Math.max(hold, 0) + Math.max(release, 0.01));
  return t + a + Math.max(hold, 0) + release;
}

export interface FilterSpec {
  readonly type: BiquadFilterType;
  readonly freq: number;
  readonly endFreq?: number;
  readonly q?: number;
}

function filter(kit: Kit, spec: FilterSpec, t: number, dur: number): BiquadFilterNode {
  const f = kit.ctx.createBiquadFilter();
  f.type = spec.type;
  f.Q.value = spec.q ?? 0.7;
  f.frequency.setValueAtTime(spec.freq, t);
  if (spec.endFreq !== undefined) {
    f.frequency.exponentialRampToValueAtTime(Math.max(spec.endFreq, 20), t + Math.max(dur, 0.01));
  }
  return f;
}

export interface ToneSpec {
  readonly type?: OscillatorType;
  readonly freq: number;
  readonly endFreq?: number;
  readonly dur: number;
  readonly gain: number;
  readonly attack?: number;
  readonly detune?: number;
  readonly wet?: number;
  readonly dry?: number;
  readonly filter?: FilterSpec;
  /** Hold at full level before the fall (a sustained tone) instead of falling at once. */
  readonly hold?: number;
}

/** One oscillator with an envelope, an optional pitch glide and an optional filter. */
export function tone(kit: Kit, out: Out, t: number, spec: ToneSpec): number {
  const { ctx } = kit;
  const osc = ctx.createOscillator();
  osc.type = spec.type ?? 'sine';
  osc.frequency.setValueAtTime(spec.freq, t);
  if (spec.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(spec.endFreq, 1), t + spec.dur);
  }
  if (spec.detune) osc.detune.value = spec.detune;
  const amp = ctx.createGain();
  const end =
    spec.hold !== undefined
      ? sustained(amp.gain, t, spec.gain, spec.attack ?? 0.005, spec.hold, spec.dur)
      : percussive(amp.gain, t, spec.gain, spec.attack ?? 0.003, spec.dur);
  let node: AudioNode = osc;
  if (spec.filter) node = node.connect(filter(kit, spec.filter, t, spec.dur));
  node.connect(amp);
  send(kit, amp, out, spec.wet ?? 0, spec.dry ?? 1);
  osc.start(t);
  osc.stop(end + 0.05);
  return end;
}

export interface FmSpec {
  readonly freq: number;
  readonly ratio: number;
  /** Modulation depth as a multiple of the frequency, at the start and the end. */
  readonly index: number;
  readonly indexEnd?: number;
  /** How long the brightness takes to fade (defaults to the whole note). */
  readonly bright?: number;
  readonly dur: number;
  readonly gain: number;
  readonly attack?: number;
  readonly wet?: number;
  readonly dry?: number;
  readonly hold?: number;
  readonly filter?: FilterSpec;
}

/** Two-operator FM: bells, plucks, electric pianos and metal. */
export function fm(kit: Kit, out: Out, t: number, spec: FmSpec): number {
  const { ctx } = kit;
  const carrier = ctx.createOscillator();
  carrier.frequency.setValueAtTime(spec.freq, t);
  const mod = ctx.createOscillator();
  mod.frequency.setValueAtTime(spec.freq * spec.ratio, t);
  const depth = ctx.createGain();
  depth.gain.setValueAtTime(Math.max(spec.index * spec.freq, FLOOR), t);
  depth.gain.exponentialRampToValueAtTime(
    Math.max((spec.indexEnd ?? 0) * spec.freq, FLOOR),
    t + Math.max(spec.bright ?? spec.dur, 0.01),
  );
  mod.connect(depth).connect(carrier.frequency);
  const amp = ctx.createGain();
  const end =
    spec.hold !== undefined
      ? sustained(amp.gain, t, spec.gain, spec.attack ?? 0.005, spec.hold, spec.dur)
      : percussive(amp.gain, t, spec.gain, spec.attack ?? 0.002, spec.dur);
  let node: AudioNode = carrier;
  if (spec.filter) node = node.connect(filter(kit, spec.filter, t, spec.dur));
  node.connect(amp);
  send(kit, amp, out, spec.wet ?? 0, spec.dry ?? 1);
  carrier.start(t);
  mod.start(t);
  carrier.stop(end + 0.05);
  mod.stop(end + 0.05);
  return end;
}

export interface NoiseSpec {
  readonly dur: number;
  readonly gain: number;
  readonly filter: FilterSpec;
  readonly attack?: number;
  readonly wet?: number;
  readonly dry?: number;
  readonly buffer?: 'white' | 'brown';
  readonly hold?: number;
}

/** A burst of filtered noise: hats, snares, whooshes, rustles and rumbles. */
export function noise(kit: Kit, out: Out, t: number, spec: NoiseSpec): number {
  const { ctx } = kit;
  const source = ctx.createBufferSource();
  const buffer = spec.buffer === 'brown' ? kit.brown : kit.white;
  source.buffer = buffer;
  source.loop = true;
  const amp = ctx.createGain();
  const end =
    spec.hold !== undefined
      ? sustained(amp.gain, t, spec.gain, spec.attack ?? 0.003, spec.hold, spec.dur)
      : percussive(amp.gain, t, spec.gain, spec.attack ?? 0.001, spec.dur);
  source.connect(filter(kit, spec.filter, t, spec.dur)).connect(amp);
  send(kit, amp, out, spec.wet ?? 0, spec.dry ?? 1);
  source.start(t, Math.random() * Math.max(buffer.duration - 0.5, 0));
  source.stop(end + 0.05);
  return end;
}

// ---------- Drums ----------

export function kick(kit: Kit, out: Out, t: number, velocity: number, tune = 1): void {
  tone(kit, out, t, {
    freq: 140 * tune,
    endFreq: 42 * tune,
    dur: 0.32,
    gain: 0.9 * velocity,
    attack: 0.002,
  });
  noise(kit, out, t, {
    dur: 0.02,
    gain: 0.12 * velocity,
    filter: { type: 'lowpass', freq: 1800 },
  });
}

export function snare(kit: Kit, out: Out, t: number, velocity: number, soft = false): void {
  noise(kit, out, t, {
    dur: soft ? 0.09 : 0.16,
    gain: 0.45 * velocity,
    filter: { type: 'bandpass', freq: soft ? 2600 : 1900, q: soft ? 1.4 : 0.8 },
    wet: 0.18,
  });
  tone(kit, out, t, { freq: 190, endFreq: 150, dur: 0.08, gain: 0.3 * velocity, type: 'triangle' });
}

export function hat(kit: Kit, out: Out, t: number, velocity: number, open = false): void {
  noise(kit, out, t, {
    dur: open ? 0.22 : 0.035,
    gain: 0.32 * velocity,
    filter: { type: 'highpass', freq: 7200, q: 0.9 },
  });
}

export function clap(kit: Kit, out: Out, t: number, velocity: number): void {
  for (const [offset, level] of [
    [0, 0.6],
    [0.011, 0.5],
    [0.023, 0.8],
  ] as const) {
    noise(kit, out, t + offset, {
      dur: offset === 0.023 ? 0.14 : 0.012,
      gain: level * 0.4 * velocity,
      filter: { type: 'bandpass', freq: 1400, q: 1.2 },
      wet: 0.2,
    });
  }
}

/** A clockwork tick: a tiny bright click. */
export function tick(kit: Kit, out: Out, t: number, velocity: number): void {
  noise(kit, out, t, {
    dur: 0.012,
    gain: 0.35 * velocity,
    filter: { type: 'bandpass', freq: 5200, q: 6 },
  });
  tone(kit, out, t, { freq: 3100, dur: 0.01, gain: 0.08 * velocity });
}

/** Lub-dub. */
export function heart(kit: Kit, out: Out, t: number, velocity: number): void {
  for (const [offset, level] of [
    [0, 1],
    [0.22, 0.7],
  ] as const) {
    tone(kit, out, t + offset, {
      freq: 62,
      endFreq: 34,
      dur: 0.24,
      gain: 0.85 * velocity * level,
      filter: { type: 'lowpass', freq: 180 },
    });
  }
}

// ---------- Pitched voices ----------

/** Lo-fi electric piano chord. */
export function keys(
  kit: Kit,
  out: Out,
  t: number,
  notes: readonly number[],
  dur: number,
  v: number,
) {
  notes.forEach((note, i) => {
    fm(kit, out, t + i * 0.012, {
      freq: frequency(note),
      ratio: 1,
      index: 1.1,
      indexEnd: 0.08,
      bright: 0.6,
      dur: Math.max(dur, 0.4),
      gain: 0.13 * v,
      attack: 0.008,
      wet: 0.28,
      filter: { type: 'lowpass', freq: 2400 },
    });
  });
}

/** A soft plucked note. */
export function pluck(kit: Kit, out: Out, t: number, note: number, dur: number, v: number) {
  fm(kit, out, t, {
    freq: frequency(note),
    ratio: 2,
    index: 2.2,
    indexEnd: 0.05,
    bright: 0.22,
    dur: Math.min(Math.max(dur, 0.25), 1.2),
    gain: 0.16 * v,
    wet: 0.32,
  });
}

/** Bass; `detuned` doubles it with sawtooths a little apart, for the Correction stage. */
export function bass(
  kit: Kit,
  out: Out,
  t: number,
  note: number,
  dur: number,
  v: number,
  detuned = false,
) {
  const f = frequency(note);
  if (detuned) {
    for (const cents of [-14, 11]) {
      tone(kit, out, t, {
        type: 'sawtooth',
        freq: f,
        detune: cents,
        dur: 0.5,
        hold: dur,
        gain: 0.12 * v,
        attack: 0.08,
        filter: { type: 'lowpass', freq: 240, q: 2 },
        wet: 0.15,
      });
    }
    return;
  }
  tone(kit, out, t, {
    type: 'triangle',
    freq: f,
    dur: 0.18,
    hold: Math.max(dur - 0.05, 0.02),
    gain: 0.34 * v,
    attack: 0.01,
    filter: { type: 'lowpass', freq: 600 },
  });
  tone(kit, out, t, { freq: f / 2, dur: 0.18, hold: Math.max(dur - 0.05, 0.02), gain: 0.18 * v });
}

/** A warm pad of detuned sawtooths. */
export function pad(
  kit: Kit,
  out: Out,
  t: number,
  notes: readonly number[],
  dur: number,
  v: number,
) {
  const attack = Math.min(0.7, dur / 3);
  for (const note of notes) {
    for (const cents of [-8, 7]) {
      tone(kit, out, t, {
        type: 'sawtooth',
        freq: frequency(note),
        detune: cents,
        attack,
        hold: Math.max(dur - attack, 0),
        dur: 1.2,
        gain: 0.035 * v,
        filter: { type: 'lowpass', freq: 1100, q: 0.5 },
        wet: 0.45,
      });
    }
  }
}

/** A short bright chord stab. */
export function pulse(kit: Kit, out: Out, t: number, notes: readonly number[], v: number) {
  for (const note of notes) {
    tone(kit, out, t, {
      type: 'square',
      freq: frequency(note),
      dur: 0.14,
      gain: 0.05 * v,
      filter: { type: 'lowpass', freq: 2600, endFreq: 700 },
      wet: 0.2,
    });
  }
}

/** A cold glassy arpeggio note. */
export function arp(kit: Kit, out: Out, t: number, note: number, v: number) {
  fm(kit, out, t, {
    freq: frequency(note),
    ratio: 3,
    index: 1.4,
    indexEnd: 0.02,
    bright: 0.12,
    dur: 0.22,
    gain: 0.12 * v,
    wet: 0.35,
  });
}

/** A low drone that swells in and fades out. */
export function drone(
  kit: Kit,
  out: Out,
  t: number,
  notes: readonly number[],
  dur: number,
  v: number,
) {
  for (const note of notes) {
    for (const cents of [-7, 6]) {
      tone(kit, out, t, {
        type: 'sawtooth',
        freq: frequency(note),
        detune: cents,
        attack: 1.6,
        hold: Math.max(dur - 1.6, 0),
        dur: 2.6,
        gain: 0.05 * v,
        filter: { type: 'lowpass', freq: 380, q: 1.5 },
        wet: 0.4,
      });
    }
  }
}

/** A distant metallic hit: inharmonic FM, mostly reverb. */
export function metal(kit: Kit, out: Out, t: number, note: number, v: number) {
  fm(kit, out, t, {
    freq: frequency(note),
    ratio: 1.414,
    index: 3,
    indexEnd: 0.3,
    bright: 2.2,
    dur: 3,
    gain: 0.09 * v,
    wet: 0.9,
    dry: 0.3,
  });
}

/** A slow piano-like note: decaying partials and a soft hammer. */
export function piano(kit: Kit, out: Out, t: number, note: number, v: number) {
  const f = frequency(note);
  const partials = [
    [1, 1, 4.5],
    [2, 0.42, 3],
    [3, 0.18, 2],
    [4.02, 0.08, 1.2],
  ] as const;
  for (const [ratio, level, decay] of partials) {
    tone(kit, out, t, {
      freq: f * ratio,
      dur: decay,
      gain: 0.12 * v * level,
      attack: 0.004,
      wet: 0.5,
    });
  }
  noise(kit, out, t, {
    dur: 0.03,
    gain: 0.03 * v,
    filter: { type: 'bandpass', freq: Math.min(f * 6, 9000), q: 1 },
  });
}

// ---------- Beds: sounds that run under a whole stage ----------

export interface Bed {
  /** Fade out from `t` and stop. */
  readonly stop: (t: number) => void;
}

/** A looping noise bed with its own level, faded in from `t`. */
function bed(
  kit: Kit,
  out: Out,
  t: number,
  buffer: AudioBuffer,
  level: number,
  chain: AudioNode[],
  wet: number,
): Bed {
  const { ctx } = kit;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(level, t + 2);
  let node: AudioNode = source;
  for (const next of chain) node = node.connect(next);
  node.connect(amp);
  send(kit, amp, out, wet);
  source.start(t, Math.random() * Math.max(buffer.duration - 0.5, 0));
  return {
    stop: (at) => {
      amp.gain.cancelScheduledValues(at);
      amp.gain.setValueAtTime(amp.gain.value, at);
      amp.gain.linearRampToValueAtTime(0, at + 1.5);
      source.stop(at + 1.6);
    },
  };
}

/** Vinyl crackle under the Launch music. */
export function crackleBed(kit: Kit, out: Out, t: number, level: number): Bed {
  const hp = kit.ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 900;
  return bed(kit, out, t, kit.crackle, level, [hp], 0);
}

/** Wind under the Silence music: brown noise through a slowly wandering band-pass. */
export function windBed(kit: Kit, out: Out, t: number, level: number): Bed {
  const { ctx } = kit;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 420;
  band.Q.value = 0.8;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.06;
  const depth = ctx.createGain();
  depth.gain.value = 260;
  lfo.connect(depth).connect(band.frequency);
  lfo.start(t);
  const inner = bed(kit, out, t, kit.brown, level, [band], 0.3);
  return {
    stop: (at) => {
      inner.stop(at);
      lfo.stop(at + 1.6);
    },
  };
}
