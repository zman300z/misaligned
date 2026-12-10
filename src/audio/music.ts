/**
 * Section 15.1: adaptive music. One layer per Decay Stage, written bar by bar by the
 * seeded sequencer in `compose.ts`, crossfaded over about 8 seconds when the stage
 * changes. A generated loop (Section 15.2) replaces a stage's sequencer when present.
 */
import { AUDIO_MIX, STAGE_MUSIC } from '../data/audio';
import type { DecayStage } from '../sim/decay';
import { composeBar, stepSeconds, STEPS_PER_BAR, type NoteEvent } from './compose';
import {
  arp,
  bass,
  clap,
  crackleBed,
  drone,
  hat,
  heart,
  keys,
  kick,
  metal,
  pad,
  piano,
  pluck,
  pulse,
  snare,
  tick,
  windBed,
  type Bed,
  type Kit,
  type Out,
} from './synth';

/** Plays one note of the score at `t`. */
export function playEvent(
  kit: Kit,
  out: Out,
  stage: DecayStage,
  event: NoteEvent,
  t: number,
): void {
  const step = stepSeconds(stage);
  const dur = event.length * step;
  const v = event.velocity;
  const note = event.notes[0] ?? STAGE_MUSIC[stage].root;
  switch (event.voice) {
    case 'keys':
      return keys(kit, out, t, event.notes, dur, v);
    case 'pluck':
      return pluck(kit, out, t, note, dur, v);
    case 'bass':
      return bass(kit, out, t, note, dur, v, stage === 4);
    case 'kick':
      return kick(kit, out, t, v, stage === 3 ? 1.25 : 1);
    case 'snare':
      return snare(kit, out, t, v, stage === 1);
    case 'hat':
      return hat(kit, out, t, v);
    case 'clap':
      return clap(kit, out, t, v);
    case 'pulse':
      return pulse(kit, out, t, event.notes, v);
    case 'arp':
      return arp(kit, out, t, note, v);
    case 'tick':
      return tick(kit, out, t, v);
    case 'pad':
      return pad(kit, out, t, event.notes, dur, v);
    case 'drone':
      return drone(kit, out, t, event.notes, dur, v);
    case 'metal':
      return metal(kit, out, t, note, v);
    case 'heart':
      return heart(kit, out, t, v);
    case 'piano':
      return piano(kit, out, t, note, v);
  }
}

interface Layer {
  readonly stage: DecayStage;
  readonly dry: GainNode;
  readonly wet: GainNode;
  readonly beds: Bed[];
  readonly loop: AudioBufferSourceNode | null;
  bar: number;
  nextBarAt: number;
  stopped: boolean;
}

export class MusicPlayer {
  private layers: Layer[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private heartbeat = false;
  private current: DecayStage | null = null;

  constructor(
    private readonly kit: Kit,
    private readonly out: Out,
    private readonly seed: () => string,
    /** A generated loop for the stage, if one is loaded. */
    private readonly loopFor: (stage: DecayStage) => AudioBuffer | null = () => null,
  ) {}

  get stage(): DecayStage | null {
    return this.current;
  }

  setHeartbeat(on: boolean): void {
    this.heartbeat = on;
  }

  /** Moves to a stage's music, or to silence with null. */
  setStage(stage: DecayStage | null): void {
    if (stage === this.current) return;
    const { ctx } = this.kit;
    const now = ctx.currentTime;
    const fade =
      this.current === null || stage === null ? AUDIO_MIX.fadeSeconds : AUDIO_MIX.crossfadeSeconds;
    for (const layer of this.layers) if (!layer.stopped) this.fadeOut(layer, now, fade);
    this.current = stage;
    if (stage !== null) this.layers.push(this.startLayer(stage, now, fade));
    this.layers = this.layers.filter((l) => !l.stopped || l.nextBarAt > now - fade - 4);
    if (this.layers.some((l) => !l.stopped) && this.timer === null) {
      this.timer = setInterval(() => this.schedule(), AUDIO_MIX.schedulerMs);
      this.schedule();
    }
  }

  /** Stops everything at once (the context is going away). */
  dispose(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.layers = [];
    this.current = null;
  }

  private startLayer(stage: DecayStage, now: number, fade: number): Layer {
    const { ctx } = this.kit;
    const level = STAGE_MUSIC[stage].level;
    const dry = ctx.createGain();
    const wet = ctx.createGain();
    for (const g of [dry, wet]) {
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(level, now + fade);
    }
    dry.connect(this.out.dry);
    wet.connect(this.out.wet);
    const out = { dry, wet };
    const beds: Bed[] = [];
    const file = this.loopFor(stage);
    let loop: AudioBufferSourceNode | null = null;
    if (file) {
      loop = ctx.createBufferSource();
      loop.buffer = file;
      loop.loop = true;
      loop.connect(dry);
      loop.start(now);
    } else {
      if (stage === 1) beds.push(crackleBed(this.kit, out, now, AUDIO_MIX.beds.crackle));
      if (stage === 5) beds.push(windBed(this.kit, out, now, AUDIO_MIX.beds.wind));
    }
    return { stage, dry, wet, beds, loop, bar: 0, nextBarAt: now + 0.1, stopped: false };
  }

  private fadeOut(layer: Layer, now: number, fade: number): void {
    layer.stopped = true;
    for (const g of [layer.dry, layer.wet]) {
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(0, now + fade);
    }
    for (const bed of layer.beds) bed.stop(now + Math.max(fade - 1.5, 0));
    layer.loop?.stop(now + fade + 0.1);
    setTimeout(
      () => {
        layer.dry.disconnect();
        layer.wet.disconnect();
      },
      (fade + 8) * 1000,
    );
  }

  /** Writes every bar that starts within the lookahead. */
  private schedule(): void {
    const now = this.kit.ctx.currentTime;
    const live = this.layers.filter((l) => !l.stopped && !l.loop);
    if (!this.layers.some((l) => !l.stopped)) {
      if (this.timer !== null) clearInterval(this.timer);
      this.timer = null;
      return;
    }
    for (const layer of live) {
      const barSeconds = stepSeconds(layer.stage) * STEPS_PER_BAR;
      // After a long stall (a suspended context, a sleeping laptop) skip ahead, never burst.
      if (layer.nextBarAt < now - 0.05) {
        const missed = Math.ceil((now - layer.nextBarAt) / barSeconds);
        layer.nextBarAt += missed * barSeconds;
        layer.bar += missed;
      }
      while (layer.nextBarAt < now + AUDIO_MIX.lookaheadSeconds) {
        const events = composeBar(layer.stage, this.seed(), layer.bar, {
          heartbeat: this.heartbeat,
        });
        for (const event of events) {
          const t = layer.nextBarAt + event.step * stepSeconds(layer.stage);
          playEvent(this.kit, { dry: layer.dry, wet: layer.wet }, layer.stage, event, t);
        }
        layer.nextBarAt += barSeconds;
        layer.bar += 1;
      }
    }
  }
}
