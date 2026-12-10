import { createContext, useContext } from 'react';

/** Container pixels for a map point: x' = scale × x + tx, y' = scale × y + ty. */
export interface MapTransform {
  readonly scale: number;
  readonly tx: number;
  readonly ty: number;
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
