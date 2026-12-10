/**
 * Pan and zoom math for the map, in map units. A view maps a map point p to
 * screen point p * k + (x, y). Pure functions so they can be unit tested.
 */

export interface View {
  readonly k: number;
  readonly x: number;
  readonly y: number;
}

export interface ViewLimits {
  readonly width: number;
  readonly height: number;
  readonly minZoom: number;
  readonly maxZoom: number;
}

export const IDENTITY_VIEW: View = { k: 1, x: 0, y: 0 };

/** Keeps zoom in range and stops the map from being dragged off screen. */
export function clampView(view: View, limits: ViewLimits): View {
  const k = Math.min(limits.maxZoom, Math.max(limits.minZoom, view.k));
  const clampAxis = (offset: number, size: number) => {
    const scaled = size * k;
    if (scaled <= size) return (size - scaled) / 2; // smaller than the frame: center it
    return Math.min(0, Math.max(size - scaled, offset));
  };
  return { k, x: clampAxis(view.x, limits.width), y: clampAxis(view.y, limits.height) };
}

/** Zooms by `factor`, keeping the map point under `focus` (screen units) fixed. */
export function zoomAround(
  view: View,
  factor: number,
  focus: readonly [number, number],
  limits: ViewLimits,
): View {
  const k = Math.min(limits.maxZoom, Math.max(limits.minZoom, view.k * factor));
  const ratio = k / view.k;
  return clampView(
    { k, x: focus[0] - (focus[0] - view.x) * ratio, y: focus[1] - (focus[1] - view.y) * ratio },
    limits,
  );
}

export function panBy(view: View, dx: number, dy: number, limits: ViewLimits): View {
  return clampView({ k: view.k, x: view.x + dx, y: view.y + dy }, limits);
}

/** Centers a map point on screen at zoom k. */
export function centerOn(point: readonly [number, number], k: number, limits: ViewLimits): View {
  return clampView(
    { k, x: limits.width / 2 - point[0] * k, y: limits.height / 2 - point[1] * k },
    limits,
  );
}

/** Converts a screen point (map-frame units) back to a map point. */
export function toMapPoint(view: View, screen: readonly [number, number]): [number, number] {
  return [(screen[0] - view.x) / view.k, (screen[1] - view.y) / view.k];
}
