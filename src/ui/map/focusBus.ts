/**
 * Lets anything outside the map ask it to pan to a region: a country named in a
 * newspaper or in the Internal Channel. The map listens; the game screen selects.
 */
type Listener = (regionId: string) => void;

const listeners = new Set<Listener>();

export function focusRegion(regionId: string): void {
  for (const listener of listeners) listener(regionId);
}

export function onFocusRegion(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
