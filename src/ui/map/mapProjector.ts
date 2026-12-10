import { createContext, useContext } from 'react';

/** Container pixels for a map point: x' = scale × x + tx, y' = scale × y + ty. */
export interface MapTransform {
  readonly scale: number;
  readonly tx: number;
  readonly ty: number;
  /** The world's width in container pixels. The map repeats every period horizontally. */
  readonly period: number;
}

export interface MapProjector {
  /** The transform at this moment, including any pan or zoom animation in progress. */
  current(): MapTransform | null;
}

export const MapProjectorContext = createContext<MapProjector | null>(null);

/** For layers drawn over the WorldMap (its children): where map points are on screen right now. */
export function useMapProjector(): MapProjector {
  const projector = useContext(MapProjectorContext);
  if (!projector) throw new Error('useMapProjector must be used inside a WorldMap');
  return projector;
}

/** Moves a container x by whole world widths into [-margin, period - margin). */
export function wrapScreenX(x: number, t: MapTransform, margin = 0): number {
  if (t.period <= 0) return x;
  const shifted = (x + margin) % t.period;
  return (shifted < 0 ? shifted + t.period : shifted) - margin;
}

/**
 * Container pixels for a map point, on whichever copy of the wrapped world is on
 * screen. `margin` lets something just past the left edge stay there instead of
 * jumping to the right.
 */
export function toScreen(
  t: MapTransform,
  point: readonly [number, number],
  margin = 0,
): [number, number] {
  return [wrapScreenX(point[0] * t.scale + t.tx, t, margin), point[1] * t.scale + t.ty];
}
