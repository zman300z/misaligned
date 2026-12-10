/** Section 15.3: what the player sets for sound. The settings store saves it; the engine reads it. */
import { AUDIO_DEFAULTS } from '../data/audio';

export type AudioSource = 'synth' | 'generated';

export interface AudioSettings {
  /** Slider levels, 0 to 1. */
  readonly master: number;
  readonly music: number;
  readonly sfx: number;
  readonly voice: number;
  readonly muted: boolean;
  /** "Synth only", or generated files where they exist (Section 15.2). */
  readonly source: AudioSource;
  readonly muteWhenHidden: boolean;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  ...AUDIO_DEFAULTS,
  muted: false,
  source: 'synth',
  muteWhenHidden: true,
};

const clamp01 = (n: unknown, fallback: number) =>
  typeof n === 'number' && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback;

/** Reads saved settings, keeping only values that make sense. */
export function parseAudioSettings(raw: string | null): AudioSettings {
  if (!raw) return DEFAULT_AUDIO_SETTINGS;
  let data: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return DEFAULT_AUDIO_SETTINGS;
    data = parsed as Record<string, unknown>;
  } catch {
    return DEFAULT_AUDIO_SETTINGS;
  }
  const d = DEFAULT_AUDIO_SETTINGS;
  return {
    master: clamp01(data.master, d.master),
    music: clamp01(data.music, d.music),
    sfx: clamp01(data.sfx, d.sfx),
    voice: clamp01(data.voice, d.voice),
    muted: typeof data.muted === 'boolean' ? data.muted : d.muted,
    source: data.source === 'generated' ? 'generated' : 'synth',
    muteWhenHidden:
      typeof data.muteWhenHidden === 'boolean' ? data.muteWhenHidden : d.muteWhenHidden,
  };
}
