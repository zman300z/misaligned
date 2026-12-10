/**
 * Pan and zoom math for the map, in frame units (the SVG viewBox). A view maps a
 * map point p to frame point p × k + (x, y). The world wraps around horizontally:
 * the map repeats every `width × k` frame units, so x only matters modulo that
 * period. Vertically the map is clamped so no empty space ever shows above or
 * below it. Pure functions so they can be unit tested.
 */

export interface View {
  readonly k: number;
  readonly x: number;
  readonly y: number;
}

/** The part of the frame that is visible on screen, in frame units. */
export interface Frame {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface ViewLimits {
  /** Map size in map units. The width is also the wrap-around period. */
  readonly width: number;
  readonly height: number;
  readonly frame: Frame;
  /** Most zoom, as a multiple of the zoom that fits the map to the frame. */
  readonly maxZoom: number;
}

/**
 * The visible frame for a container of the given pixel size, when the SVG fits a
 * width × height viewBox into it (preserveAspectRatio "xMidYMid meet").
 */
export function visibleFrame(
  width: number,
  height: number,
  containerWidth: number,
  containerHeight: number,
): Frame {
  if (containerWidth <= 0 || containerHeight <= 0) return { x: 0, y: 0, width, height };
  const pxPerUnit = Math.min(containerWidth / width, containerHeight / height);
  const w = containerWidth / pxPerUnit;
  const h = containerHeight / pxPerUnit;
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
}

/**
 * The smallest zoom: the map exactly covers the frame. One axis fits and the other
 * overflows (and can be dragged), so the frame never shows anything past the map.
 */
export function fitZoom(limits: ViewLimits): number {
  return Math.max(limits.frame.width / limits.width, limits.frame.height / limits.height);
}

function clampZoom(k: number, limits: ViewLimits): number {
  const fit = fitZoom(limits);
  return Math.min(fit * limits.maxZoom, Math.max(fit, k));
}

/** World width on screen, in frame units: how far apart the map's copies are. */
export function period(k: number, limits: ViewLimits): number {
  return limits.width * k;
}

/** Shifts x by whole periods so the map starts within half a period of the frame's left edge. */
export function wrapX(x: number, k: number, limits: ViewLimits): number {
  const p = period(k, limits);
  if (p <= 0) return x;
  const offset = x - limits.frame.x;
  return limits.frame.x + offset - p * Math.round(offset / p);
}

/** Keeps zoom in range and the map covering the frame from top to bottom. */
export function clampView(view: View, limits: ViewLimits, wrap = true): View {
  const k = clampZoom(view.k, limits);
  const { frame } = limits;
  const top = frame.y;
  const bottom = frame.y + frame.height - limits.height * k;
  const y = Math.min(top, Math.max(bottom, view.y));
  return { k, x: wrap ? wrapX(view.x, k, limits) : view.x, y };
}

/** Zooms by `factor`, keeping the map point under `focus` (frame units) fixed. */
export function zoomAround(
  view: View,
  factor: number,
  focus: readonly [number, number],
  limits: ViewLimits,
  wrap = true,
): View {
  const k = clampZoom(view.k * factor, limits);
  const ratio = k / view.k;
  return clampView(
    { k, x: focus[0] - (focus[0] - view.x) * ratio, y: focus[1] - (focus[1] - view.y) * ratio },
    limits,
    wrap,
  );
}

export function panBy(view: View, dx: number, dy: number, limits: ViewLimits, wrap = true): View {
  return clampView({ k: view.k, x: view.x + dx, y: view.y + dy }, limits, wrap);
}

/** Centers a map point in the frame at zoom k. */
export function centerOn(
  point: readonly [number, number],
  k: number,
  limits: ViewLimits,
  wrap = true,
): View {
  const { frame } = limits;
  return clampView(
    {
      k,
      x: frame.x + frame.width / 2 - point[0] * k,
      y: frame.y + frame.height / 2 - point[1] * k,
    },
    limits,
    wrap,
  );
}

/** The whole world, centered: the fit button's view. */
export function fitView(limits: ViewLimits): View {
  const k = fitZoom(limits);
  const { frame } = limits;
  return clampView(
    {
      k,
      x: frame.x + (frame.width - limits.width * k) / 2,
      y: frame.y + (frame.height - limits.height * k) / 2,
    },
    limits,
  );
}

/** Converts a frame point back to a map point (not wrapped into the map). */
export function toMapPoint(view: View, point: readonly [number, number]): [number, number] {
  return [(point[0] - view.x) / view.k, (point[1] - view.y) / view.k];
}

/** True when x is close enough to the frame that the three drawn copies of the map cover it. */
export function isCovered(view: View, limits: ViewLimits): boolean {
  return Math.abs(view.x - limits.frame.x) <= period(view.k, limits) * 0.9;
}

/**
 * The same view shifted by whole periods so its x is as close as possible to
 * `currentX`: an animated move then takes the short way around the world.
 */
export function nearestX(target: View, currentX: number, limits: ViewLimits): View {
  const p = period(target.k, limits);
  if (p <= 0) return target;
  return { ...target, x: target.x - p * Math.round((target.x - currentX) / p) };
}
