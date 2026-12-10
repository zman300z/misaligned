/**
 * Section 15.1: the audio engine. Master, music, SFX and voice buses into a compressor,
 * with a convolution reverb whose impulse is generated in code. The context is made on
 * the player's first tap or key (browsers block sound before that), and everything is a
 * silent no-op where Web Audio doesn't exist, as in tests.
 */
import { AUDIO_MIX } from '../data/audio';
import type { DecayStage } from '../sim/decay';
import { AUDIO_MANIFEST, type AudioFile, type ManifestId } from './audio-manifest';
import { MusicPlayer } from './music';
import { DEFAULT_AUDIO_SETTINGS, type AudioSettings } from './settings';
import { SFX, STINGERS, VOICES, type SfxId, type StingerId, type VoiceId } from './sfx';
import { kitFor, reverbImpulse, type Kit, type Out } from './synth';

interface Bus {
  readonly dry: GainNode;
  readonly wet: GainNode;
}

interface Graph {
  readonly ctx: AudioContext;
  readonly kit: Kit;
  readonly master: GainNode;
  readonly music: Bus;
  readonly sfx: Bus;
  readonly voice: Bus;
  /** The music layers go through here, so stingers and voice can duck them. */
  readonly duck: Bus;
  readonly muffle: BiquadFilterNode;
  readonly player: MusicPlayer;
}

type ContextClass = new () => AudioContext;

function contextClass(): ContextClass | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: ContextClass; webkitAudioContext?: ContextClass };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function setLevel(param: AudioParam, value: number, ctx: BaseAudioContext, seconds = 0.05) {
  param.cancelScheduledValues(ctx.currentTime);
  param.setTargetAtTime(value, ctx.currentTime, seconds);
}

export class AudioEngine {
  private graph: Graph | null = null;
  private settings: AudioSettings = DEFAULT_AUDIO_SETTINGS;
  private hidden = false;
  private stage: DecayStage = 1;
  private musicStage: DecayStage | null = null;
  private heartbeat = false;
  private muffled = false;
  private seed = 'misaligned';
  private readonly lastPlayed = new Map<string, number>();
  private stingerEnd = 0;
  private readonly files = new Map<string, AudioBuffer | 'loading' | 'failed'>();

  /** True where the browser can make sound at all. */
  get available(): boolean {
    return contextClass() !== null;
  }

  /** True once the player has interacted and the context exists. */
  get started(): boolean {
    return this.graph !== null;
  }

  /** Call from a user gesture: makes the context on the first one, resumes it after. */
  unlock(): void {
    const Context = contextClass();
    if (!Context) return;
    if (!this.graph) {
      try {
        this.graph = this.build(new Context());
      } catch {
        return;
      }
      this.apply();
      this.graph.player.setHeartbeat(this.heartbeat);
      this.graph.player.setStage(this.musicStage);
      this.setMuffled(this.muffled);
    }
    if (this.graph.ctx.state === 'suspended' && !this.silencedByHiding()) {
      this.graph.ctx.resume().catch(() => undefined);
    }
  }

  configure(settings: AudioSettings): void {
    const sourceChanged = settings.source !== this.settings.source;
    this.settings = settings;
    this.apply();
    if (sourceChanged && settings.source === 'generated') this.preload();
  }

  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.apply();
  }

  /** The Decay Stage tints the interface sounds. */
  setStage(stage: DecayStage): void {
    this.stage = stage;
  }

  setSeed(seed: string): void {
    this.seed = seed;
  }

  /** The music to play: a stage's layer, or null for none. */
  setMusic(stage: DecayStage | null): void {
    this.musicStage = stage;
    this.graph?.player.setStage(stage);
  }

  setHeartbeat(on: boolean): void {
    this.heartbeat = on;
    this.graph?.player.setHeartbeat(on);
  }

  /** Pausing the match muffles the music. */
  setMuffled(on: boolean): void {
    this.muffled = on;
    const g = this.graph;
    if (!g) return;
    setLevel(g.muffle.frequency, on ? AUDIO_MIX.muffleHz : 20000, g.ctx, on ? 0.15 : 0.4);
  }

  play(id: SfxId, gain = 1): void {
    const g = this.ready(id, id === 'ui-hover' ? AUDIO_MIX.hoverGapMs : AUDIO_MIX.minGapMs);
    if (!g) return;
    if (this.playFile(id, g.sfx, gain)) return;
    SFX[id](this.context(g, g.sfx, gain), g.ctx.currentTime + 0.005);
  }

  voice(id: VoiceId): void {
    const g = this.ready(id, AUDIO_MIX.minGapMs);
    if (!g) return;
    this.duck(0.8);
    if (this.playFile(id, g.voice)) return;
    VOICES[id](this.context(g, g.voice), g.ctx.currentTime + 0.005);
  }

  /** A stinger: it ducks the music, and one that arrives mid-stinger waits its turn. */
  stinger(id: StingerId): void {
    const g = this.ready(id, 400);
    if (!g) return;
    const now = g.ctx.currentTime;
    const start = Math.max(now + 0.02, this.stingerEnd);
    const spec = STINGERS[id];
    if (start - now > spec.seconds * AUDIO_MIX.stingerQueue) return;
    this.stingerEnd = start + spec.seconds;
    this.duck(start - now + spec.seconds, start);
    if (this.playFile(id, g.music, 1, start)) return;
    spec.play(this.context(g, g.music), start);
  }

  private silencedByHiding(): boolean {
    return this.hidden && this.settings.muteWhenHidden;
  }

  private ready(id: string, gapMs: number): Graph | null {
    const g = this.graph;
    if (!g || g.ctx.state !== 'running' || this.settings.muted || this.silencedByHiding())
      return null;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const last = this.lastPlayed.get(id) ?? -Infinity;
    if (now - last < gapMs) return null;
    this.lastPlayed.set(id, now);
    return g;
  }

  private context(g: Graph, bus: Bus, gain = 1) {
    if (gain === 1) return { kit: g.kit, out: bus, stage: this.stage };
    const dry = g.ctx.createGain();
    const wet = g.ctx.createGain();
    dry.gain.value = gain;
    wet.gain.value = gain;
    dry.connect(bus.dry);
    wet.connect(bus.wet);
    return { kit: g.kit, out: { dry, wet } satisfies Out, stage: this.stage };
  }

  private duck(seconds: number, from?: number): void {
    const g = this.graph;
    if (!g) return;
    const t = from ?? g.ctx.currentTime;
    for (const param of [g.duck.dry.gain, g.duck.wet.gain]) {
      param.cancelScheduledValues(t);
      param.setTargetAtTime(AUDIO_MIX.duck.level, t, AUDIO_MIX.duck.attack / 3);
      param.setTargetAtTime(1, t + seconds, AUDIO_MIX.duck.release / 3);
    }
  }

  private build(ctx: AudioContext): Graph {
    const kit = kitFor(ctx);
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 12;
    compressor.ratio.value = 3.5;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.25;
    const master = ctx.createGain();
    compressor.connect(master).connect(ctx.destination);
    const reverb = ctx.createConvolver();
    reverb.buffer = reverbImpulse(ctx, AUDIO_MIX.reverb.seconds, AUDIO_MIX.reverb.decay);
    const reverbReturn = ctx.createGain();
    reverbReturn.gain.value = AUDIO_MIX.reverb.level;
    reverb.connect(reverbReturn).connect(compressor);
    const bus = (): Bus => {
      const dry = ctx.createGain();
      const wet = ctx.createGain();
      dry.connect(compressor);
      wet.connect(reverb);
      return { dry, wet };
    };
    const music = bus();
    const sfx = bus();
    const voice = bus();
    const muffle = ctx.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = 20000;
    muffle.Q.value = 0.5;
    const duck: Bus = { dry: ctx.createGain(), wet: ctx.createGain() };
    duck.dry.connect(muffle).connect(music.dry);
    duck.wet.connect(music.wet);
    const player = new MusicPlayer(
      kit,
      duck,
      () => this.seed,
      (stage) => this.fileBuffer(`music-${stage}`),
    );
    if (typeof document !== 'undefined') {
      // A suspended context freezes the sequencer too, which is what hiding should do.
      this.hidden = document.hidden;
      document.addEventListener('visibilitychange', () => this.setHidden(document.hidden));
    }
    return { ctx, kit, master, music, sfx, voice, duck, muffle, player };
  }

  /** Pushes the volumes and mute state into the graph. */
  private apply(): void {
    const g = this.graph;
    if (!g) return;
    const s = this.settings;
    const silent = s.muted || this.silencedByHiding();
    setLevel(g.master.gain, silent ? 0 : s.master, g.ctx);
    for (const [bus, level] of [
      [g.music, s.music * AUDIO_MIX.trim.music],
      [g.sfx, s.sfx * AUDIO_MIX.trim.sfx],
      [g.voice, s.voice * AUDIO_MIX.trim.voice],
    ] as const) {
      setLevel(bus.dry.gain, level, g.ctx);
      setLevel(bus.wet.gain, level, g.ctx);
    }
    if (this.silencedByHiding()) {
      if (g.ctx.state === 'running') g.ctx.suspend().catch(() => undefined);
    } else if (g.ctx.state === 'suspended') {
      g.ctx.resume().catch(() => undefined);
    }
  }

  // ---------- Generated files (Section 15.2) ----------

  private fileFor(id: ManifestId): AudioFile | undefined {
    return this.settings.source === 'generated' ? AUDIO_MANIFEST[id] : undefined;
  }

  private fileBuffer(id: ManifestId): AudioBuffer | null {
    const file = this.fileFor(id);
    if (!file) return null;
    const cached = this.files.get(id);
    if (cached !== undefined && cached !== 'loading' && cached !== 'failed') return cached;
    if (cached === undefined) this.load(id, file);
    return null;
  }

  private playFile(id: ManifestId, bus: Bus, gain = 1, at?: number): boolean {
    const g = this.graph;
    const buffer = this.fileBuffer(id);
    if (!g || !buffer) return false;
    const source = g.ctx.createBufferSource();
    source.buffer = buffer;
    const level = g.ctx.createGain();
    level.gain.value = gain;
    source.connect(level).connect(bus.dry);
    source.start(at ?? g.ctx.currentTime);
    return true;
  }

  private load(id: ManifestId, file: AudioFile): void {
    const g = this.graph;
    if (!g || typeof fetch === 'undefined') return;
    this.files.set(id, 'loading');
    const ogg =
      typeof Audio !== 'undefined' && new Audio().canPlayType('audio/ogg; codecs=vorbis') !== '';
    const url = `${import.meta.env.BASE_URL}audio/${ogg ? file.ogg : file.mp3}`;
    fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => g.ctx.decodeAudioData(data))
      .then((buffer) => this.files.set(id, buffer))
      .catch(() => this.files.set(id, 'failed'));
  }

  private preload(): void {
    for (const id of Object.keys(AUDIO_MANIFEST) as ManifestId[]) this.fileBuffer(id);
  }
}

/** The game's one audio engine. */
export const audio = new AudioEngine();
