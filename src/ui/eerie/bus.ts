/**
 * Eerie moments other systems can react to: the synth audio (M7) plays a faint buzz
 * on a flicker and a whisper of static on a subliminal frame.
 */
export type EerieCue = 'flicker' | 'subliminal';

type Listener = (cue: EerieCue) => void;

const listeners = new Set<Listener>();

export function onEerieCue(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitEerieCue(cue: EerieCue): void {
  for (const listener of listeners) listener(cue);
}
