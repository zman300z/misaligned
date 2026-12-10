import type { Bubble } from '../../sim/types';
import { getMapLayout, type Point } from './layout';

/** Golden angle, so bubbles in the same region fan out instead of stacking. */
const SPREAD_ANGLE = 2.39996;

/** Where a bubble sits on the map, in map units: near its region's center, nudged by id. */
export function bubblePoint(bubble: Pick<Bubble, 'id' | 'regionId'>): Point | null {
  const anchor = getMapLayout().regionById.get(bubble.regionId)?.anchor;
  if (!anchor) return null;
  const angle = bubble.id * SPREAD_ANGLE;
  const radius = 5 + (bubble.id % 3) * 3;
  return [anchor[0] + Math.cos(angle) * radius, anchor[1] + Math.sin(angle) * radius];
}
