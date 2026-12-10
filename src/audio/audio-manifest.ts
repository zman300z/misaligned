/**
 * Section 15.2: generated audio files, by sound id. The engine plays a file when the
 * player chooses "Generated (when available)" and the file is listed here; every other
 * sound falls back to the synth (Section 15.1), so the game sounds complete with
 * `/public/audio/` empty.
 *
 * Empty on purpose: nothing is generated until Zach approves `AUDIO_PLAN.md`. The plan
 * lists the files that would go here and their ids.
 */
import type { DecayStage } from '../sim/decay';
import type { SfxId, StingerId, VoiceId } from './sfx';

/** A generated file in `/public/audio/`, as OGG with an MP3 fallback. */
export interface AudioFile {
  readonly ogg: string;
  readonly mp3: string;
}

export type MusicId = `music-${DecayStage}`;
export type ActVoiceId = `voice-act-${1 | 2 | 3 | 4 | 5}` | 'voice-keynote';

export type ManifestId = SfxId | StingerId | VoiceId | MusicId | ActVoiceId;

export const AUDIO_MANIFEST: Readonly<Partial<Record<ManifestId, AudioFile>>> = {};
