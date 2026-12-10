import {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';

import { MAP_COLORS } from './colors';
import { getMapLayout, type MapLayout, type RegionLayout } from './layout';
import { MapProjectorContext, type MapProjector } from './mapProjector';
import { decay, isStopped, releaseVelocity, type Sample } from './momentum';
import { HALFTONE_CELL, HALFTONE_LEVELS, halftoneRadius, type PrintCell } from './print';
import {
  centerOn,
  clampView,
  fitView,
  fitZoom,
  isCovered,
  nearestX,
  panBy,
  visibleFrame,
  zoomAround,
  type Frame,
  type View,
  type ViewLimits,
} from './view';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { onFocusRegion } from './focusBus';

export interface WorldMapProps {
  /** Fill color per region id. Regions not listed are drawn as plain land. Memoize this. */
  fills?: Readonly<Record<string, string>>;
  selectedId?: string | null;
  /** Called with a region id on click, or null when the ocean is clicked. */
  onSelect?: (regionId: string | null) => void;
  renderTooltip?: (regionId: string) => ReactNode;
  className?: string;
  label?: string;
  /** Regions drawn dark with a static texture (collapsed). Memoize this. */
  staticIds?: readonly string[];
  /** Halftone dots and ink flood per region (Section 14.1). Memoize this. */
  print?: Readonly<Record<string, PrintCell>>;
  /** Teal threads between regions, as SVG path data in map units. Memoize this. */
  veins?: readonly string[];
  /** Color of land with no fill of its own. */
  landFill?: string;
  /** Drifting mist over the oceans. */
  fog?: boolean;
  /** Layers drawn over the map, such as the effects canvas. They can call useMapProjector(). */
  children?: ReactNode;
}

/** A fixed tile of television static for collapsed regions: same noise every render. */
const STATIC_DOTS = (() => {
  const dots: { x: number; y: number; o: number }[] = [];
  let seed = 7;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 90; i++)
    dots.push({ x: next() * 12, y: next() * 12, o: 0.25 + next() * 0.6 });
  return dots;
})();

const DRAG_THRESHOLD_PX = 5;
const BUTTON_ZOOM = 1.6;
const KEY_PAN = 60;
const WHEEL_SENSITIVITY = 0.0016;
/** Most zoom, as a multiple of the zoom that fits the whole world. */
const MAX_ZOOM = 8;
const ANIMATION_MS = 320;
/** The world is drawn three times side by side, so dragging sideways never reaches an edge. */
const COPIES = [-1, 0, 1] as const;
/** How many recent pointer positions a drag keeps for its release velocity. */
const MAX_SAMPLES = 12;

interface Gesture {
  startX: number;
  startY: number;
  moved: boolean;
  /** Two fingers touched at some point: no fling at the end. */
  pinched: boolean;
  regionId: string | null;
  pinchDistance: number | null;
  samples: Sample[];
}

interface Glide {
  velocity: [number, number];
  last: number;
  frame: number;
}

function regionIdFromTarget(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  return target.closest('[data-region]')?.getAttribute('data-region') ?? null;
}

interface RegionLayerProps {
  regions: readonly RegionLayout[];
  fills: Readonly<Record<string, string>> | undefined;
  landFill: string;
}

/** The 60 region paths. Memoized so hovering and panning never re-render them. */
const RegionLayer = memo(function RegionLayer({ regions, fills, landFill }: RegionLayerProps) {
  return (
    <g className="map-regions">
      {regions.map((r) => (
        <path
          key={r.id}
          d={r.d}
          data-region={r.id}
          className="map-region"
          fill={fills?.[r.id] ?? landFill}
        />
      ))}
    </g>
  );
});

interface PrintIds {
  halftone: string;
  hatch: string;
  clip: string;
}

interface PrintLayerProps {
  regions: readonly RegionLayout[];
  print: Readonly<Record<string, PrintCell>>;
  ids: PrintIds;
}

/** Halftone dots over compromised land, then ink flooding in from the borders of the dead. */
const PrintLayer = memo(function PrintLayer({ regions, print, ids }: PrintLayerProps) {
  return (
    <>
      <g className="map-halftone">
        {regions.map((r) => {
          const level = print[r.id]?.level ?? 0;
          return level > 0 ? (
            <path key={r.id} d={r.d} fill={`url(#${ids.halftone}-${level})`} />
          ) : null;
        })}
      </g>
      <g className="map-flood">
        {regions.map((r) => {
          const cell = print[r.id];
          if (!cell || cell.flood <= 0) return null;
          return (
            <g key={r.id} clipPath={`url(#${ids.clip}-${r.id})`}>
              <path
                d={r.d}
                className="map-flood-ink"
                style={{ stroke: cell.floodColor, strokeWidth: cell.flood }}
              />
              <path
                d={r.d}
                className="map-flood-hatch"
                stroke={`url(#${ids.hatch})`}
                style={{ strokeWidth: cell.flood }}
              />
            </g>
          );
        })}
      </g>
    </>
  );
});

/** One clip path per region, so the ink flood stays inside its borders. Never changes. */
const RegionClips = memo(function RegionClips({
  regions,
  prefix,
}: {
  regions: readonly RegionLayout[];
  prefix: string;
}) {
  return (
    <>
      {regions.map((r) => (
        <clipPath key={r.id} id={`${prefix}-${r.id}`}>
          <path d={r.d} />
        </clipPath>
      ))}
    </>
  );
});

/** Where the mist gathers: open ocean, as shares of the map's width and height. */
const FOG_PATCHES = [
  { x: 0.05, y: 0.52, rx: 0.13, ry: 0.22, s: 74 },
  { x: 0.94, y: 0.42, rx: 0.12, ry: 0.24, s: 88 },
  { x: 0.37, y: 0.47, rx: 0.08, ry: 0.2, s: 66 },
  { x: 0.68, y: 0.7, rx: 0.12, ry: 0.12, s: 95 },
  { x: 0.5, y: 0.93, rx: 0.42, ry: 0.07, s: 110 },
  { x: 0.2, y: 0.78, rx: 0.1, ry: 0.12, s: 81 },
] as const;

function FogLayer({ layout, gradientId }: { layout: MapLayout; gradientId: string }) {
  return (
    <g className="map-fog">
      {FOG_PATCHES.map((p, i) => (
        <ellipse
          key={i}
          className="map-fog-patch"
          cx={p.x * layout.width}
          cy={p.y * layout.height}
          rx={p.rx * layout.width}
          ry={p.ry * layout.height}
          fill={`url(#${gradientId})`}
          style={{ animationDuration: `${p.s}s`, animationDelay: `${-i * 13}s` }}
        />
      ))}
    </g>
  );
}

const HALFTONE_LEVEL_LIST = Array.from({ length: HALFTONE_LEVELS }, (_, i) => i + 1);

export function WorldMap({
  fills,
  selectedId = null,
  onSelect,
  renderTooltip,
  className,
  label = 'World map',
  staticIds,
  print,
  veins,
  landFill = MAP_COLORS.land,
  fog = false,
  children,
}: WorldMapProps) {
  const layout = getMapLayout();
  const reduceMotion = useReduceMotion();
  const [frame, setFrame] = useState<Frame>(() => visibleFrame(layout.width, layout.height, 0, 0));
  const limits: ViewLimits = useMemo(
    () => ({ width: layout.width, height: layout.height, frame, maxZoom: MAX_ZOOM }),
    [layout, frame],
  );
  const limitsRef = useRef(limits);
  useLayoutEffect(() => {
    limitsRef.current = limits;
  }, [limits]);
  const ids = useId();
  // React's ids contain colons, which are awkward inside url(#…) references.
  const oceanPatternId = `${ids.replace(/:/g, '')}-ocean`;
  const staticPatternId = `${ids.replace(/:/g, '')}-static`;
  const printIds: PrintIds = useMemo(() => {
    const base = ids.replace(/:/g, '');
    return { halftone: `${base}-ht`, hatch: `${base}-hatch`, clip: `${base}-clip` };
  }, [ids]);
  const fogGradientId = `${ids.replace(/:/g, '')}-fog`;

  const [view, setView] = useState<View>(() => fitView(limits));
  const [animating, setAnimating] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<SVGGElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<Gesture | null>(null);
  const lastPointer = useRef<{ x: number; y: number } | null>(null);
  const animationTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const glide = useRef<Glide | null>(null);
  const measured = useRef(false);

  // The visible part of the frame depends on the container's shape. The first real
  // measurement fits the world to it; later resizes keep the view but re-clamp it.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const measure = () => {
      const { width, height } = container.getBoundingClientRect();
      if (width <= 0 || height <= 0) return;
      const next = visibleFrame(layout.width, layout.height, width, height);
      setFrame((prev) =>
        Math.abs(prev.width - next.width) < 0.01 && Math.abs(prev.height - next.height) < 0.01
          ? prev
          : next,
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, [layout]);

  useLayoutEffect(() => {
    if (frame.width === layout.width && frame.height === layout.height && !measured.current) {
      // Not measured yet (or exactly the map's shape): fitting is still right.
      setView(fitView(limits));
      return;
    }
    if (!measured.current) {
      measured.current = true;
      setView(fitView(limits));
    } else {
      setView((v) => clampView(v, limits));
    }
  }, [frame, layout, limits]);

  /** Client pixels to map-frame units (the SVG viewBox). */
  const toFrame = useCallback((clientX: number, clientY: number): [number, number] => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return [0, 0];
    const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return [p.x, p.y];
  }, []);

  const projector = useMemo<MapProjector>(
    () => ({
      current() {
        const svg = svgRef.current;
        const viewport = viewportRef.current;
        const container = containerRef.current;
        // Test DOMs (jsdom) have no getScreenCTM; overlays then simply don't draw.
        const ctm = typeof svg?.getScreenCTM === 'function' ? svg.getScreenCTM() : null;
        if (!viewport || !container || !ctm) return null;
        // The computed transform includes CSS transitions, so overlays track animated zooms.
        const transform = getComputedStyle(viewport).transform;
        const m = new DOMMatrixReadOnly(transform === 'none' ? undefined : transform);
        const box = container.getBoundingClientRect();
        const scale = ctm.a * m.a;
        return {
          scale,
          tx: ctm.a * m.e + ctm.e - box.left,
          ty: ctm.d * m.f + ctm.f - box.top,
          period: layout.width * scale,
        };
      },
    }),
    [layout],
  );

  /** Client pixels per map-frame unit. */
  const frameScale = useCallback(() => svgRef.current?.getScreenCTM()?.a || 1, []);

  const stopGlide = useCallback(() => {
    if (glide.current) cancelAnimationFrame(glide.current.frame);
    glide.current = null;
  }, []);

  /**
   * Applies a view change. Instant changes are wrapped straight away (a jump by a
   * whole world width looks identical). Animated ones take the short way around and
   * are wrapped once the animation ends, so the transition never spins the world.
   */
  const changeView = useCallback(
    (update: (v: View) => View, animate: boolean) => {
      stopGlide();
      clearTimeout(animationTimer.current);
      setAnimating(animate);
      if (animate) {
        animationTimer.current = setTimeout(() => {
          setAnimating(false);
          setView((v) => clampView(v, limitsRef.current));
        }, ANIMATION_MS);
      }
      setView((v) => {
        const l = limitsRef.current;
        const next = update(v);
        if (!animate) return clampView(next, l);
        const short = nearestX(next, v.x, l);
        return isCovered(short, l) ? clampView(short, l, false) : clampView(next, l);
      });
    },
    [stopGlide],
  );

  useEffect(
    () => () => {
      clearTimeout(animationTimer.current);
      stopGlide();
    },
    [stopGlide],
  );

  /** Keeps the map gliding after a fling, slowing down until it stops. */
  const startGlide = useCallback(
    (velocity: [number, number]) => {
      stopGlide();
      const state: Glide = { velocity, last: performance.now(), frame: 0 };
      const step = (now: number) => {
        const dt = Math.min(64, now - state.last);
        state.last = now;
        const scale = svgRef.current?.getScreenCTM()?.a || 1;
        const [vx, vy] = state.velocity;
        setView((v) => panBy(v, (vx * dt) / scale, (vy * dt) / scale, limitsRef.current));
        state.velocity = decay(state.velocity, dt);
        if (isStopped(state.velocity)) {
          glide.current = null;
          return;
        }
        state.frame = requestAnimationFrame(step);
      };
      state.frame = requestAnimationFrame(step);
      glide.current = state;
    },
    [stopGlide],
  );

  // A region named in a paper or the Internal Channel: glide over to it.
  useEffect(
    () =>
      onFocusRegion((regionId) => {
        const region = layout.regionById.get(regionId);
        if (!region) return;
        changeView(
          (v) =>
            centerOn(
              region.anchor,
              Math.max(v.k, fitZoom(limitsRef.current) * 2.5),
              limitsRef.current,
              false,
            ),
          !reduceMotion,
        );
      }),
    [layout, changeView, reduceMotion],
  );

  // Wheel zoom needs a non-passive listener so the page doesn't scroll.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      const factor = Math.exp(-e.deltaY * unit * WHEEL_SENSITIVITY);
      const focus = toFrame(e.clientX, e.clientY);
      changeView((v) => zoomAround(v, factor, focus, limitsRef.current, false), false);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [changeView, toFrame]);

  const placeTooltip = useCallback(() => {
    const tip = tooltipRef.current;
    const box = containerRef.current?.getBoundingClientRect();
    const pointer = lastPointer.current;
    if (!tip || !box || !pointer) return;
    const offset = 16;
    let left = pointer.x - box.left + offset;
    let top = pointer.y - box.top + offset;
    if (left + tip.offsetWidth > box.width - 8)
      left = pointer.x - box.left - tip.offsetWidth - offset;
    if (top + tip.offsetHeight > box.height - 8)
      top = pointer.y - box.top - tip.offsetHeight - offset;
    tip.style.transform = `translate(${Math.max(8, left)}px, ${Math.max(8, top)}px)`;
  }, []);

  useLayoutEffect(placeTooltip, [hoveredId, placeTooltip]);

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Some pointers (synthetic ones, or a pen leaving range) can't be captured.
    }
    // Touching the map catches it mid-glide.
    stopGlide();
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      gesture.current = {
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
        pinched: false,
        regionId: regionIdFromTarget(e.target),
        pinchDistance: null,
        samples: [{ t: performance.now(), x: e.clientX, y: e.clientY }],
      };
    } else if (gesture.current) {
      const [a, b] = [...pointers.current.values()];
      gesture.current.moved = true;
      gesture.current.pinched = true;
      gesture.current.pinchDistance = a && b ? Math.hypot(a.x - b.x, a.y - b.y) : null;
    }
  };

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    lastPointer.current = { x: e.clientX, y: e.clientY };
    const tracked = pointers.current.get(e.pointerId);
    const g = gesture.current;

    if (!tracked || !g) {
      // Plain hover.
      const id = regionIdFromTarget(e.target);
      if (id !== hoveredId) setHoveredId(id);
      else placeTooltip();
      return;
    }

    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      if (!a || !b) return;
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (g.pinchDistance && distance > 0) {
        const focus = toFrame((a.x + b.x) / 2, (a.y + b.y) / 2);
        const factor = distance / g.pinchDistance;
        changeView((v) => zoomAround(v, factor, focus, limits, false), false);
      }
      g.pinchDistance = distance;
      return;
    }

    g.samples.push({ t: performance.now(), x: e.clientX, y: e.clientY });
    if (g.samples.length > MAX_SAMPLES) g.samples.shift();
    if (!g.moved) {
      if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < DRAG_THRESHOLD_PX) return;
      g.moved = true;
      setDragging(true);
      setHoveredId(null);
    }
    const scale = frameScale();
    const dx = (e.clientX - tracked.x) / scale;
    const dy = (e.clientY - tracked.y) / scale;
    changeView((v) => panBy(v, dx, dy, limits, false), false);
  };

  const endPointer = (e: PointerEvent<SVGSVGElement>, cancelled: boolean) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size > 0) return;
    const g = gesture.current;
    gesture.current = null;
    setDragging(false);
    if (!cancelled && g && !g.moved) onSelect?.(g.regionId);
    if (!cancelled && g?.moved && !g.pinched && !reduceMotion) {
      const velocity = releaseVelocity(g.samples, performance.now());
      if (velocity) startGlide(velocity);
    }
  };

  const center: [number, number] = [frame.x + frame.width / 2, frame.y + frame.height / 2];
  const zoomAtCenter = (factor: number) =>
    changeView((v) => zoomAround(v, factor, center, limits, false), true);
  const fitWorld = () => changeView(() => fitView(limits), true);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const handled = (() => {
      switch (e.key) {
        case '+':
        case '=':
          zoomAtCenter(BUTTON_ZOOM);
          return true;
        case '-':
        case '_':
          zoomAtCenter(1 / BUTTON_ZOOM);
          return true;
        case '0':
          fitWorld();
          return true;
        case 'ArrowLeft':
          changeView((v) => panBy(v, KEY_PAN, 0, limits, false), true);
          return true;
        case 'ArrowRight':
          changeView((v) => panBy(v, -KEY_PAN, 0, limits, false), true);
          return true;
        case 'ArrowUp':
          changeView((v) => panBy(v, 0, KEY_PAN, limits, false), true);
          return true;
        case 'ArrowDown':
          changeView((v) => panBy(v, 0, -KEY_PAN, limits, false), true);
          return true;
        default:
          return false;
      }
    })();
    if (handled) e.preventDefault();
  };

  const selected = selectedId ? layout.regionById.get(selectedId) : undefined;
  const hovered =
    hoveredId && hoveredId !== selectedId ? layout.regionById.get(hoveredId) : undefined;
  const tooltip = hoveredId && !dragging && renderTooltip ? renderTooltip(hoveredId) : null;

  const classes = ['world-map', dragging && 'is-dragging', className].filter(Boolean).join(' ');

  return (
    <div
      ref={containerRef}
      className={classes}
      role="group"
      aria-label={`${label}. Drag to pan around the world, scroll or use plus and minus to zoom.`}
      tabIndex={0}
      onKeyDown={onKeyDown}
    >
      <svg
        ref={svgRef}
        className="world-map-svg"
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => endPointer(e, false)}
        onPointerCancel={(e) => endPointer(e, true)}
        onPointerLeave={() => {
          if (!gesture.current) setHoveredId(null);
        }}
        onDoubleClick={(e) => {
          const focus = toFrame(e.clientX, e.clientY);
          changeView((v) => zoomAround(v, 2, focus, limits, false), true);
        }}
      >
        <defs>
          <pattern
            id={oceanPatternId}
            width="7"
            height="7"
            patternUnits="userSpaceOnUse"
            // Counter-scale so the dots stay a fine print grid at every zoom level.
            patternTransform={`rotate(12) scale(${1 / view.k})`}
          >
            <circle cx="1.5" cy="1.5" r="0.55" className="map-ocean-dot" />
          </pattern>
          <pattern
            id={staticPatternId}
            width="12"
            height="12"
            patternUnits="userSpaceOnUse"
            patternTransform={`scale(${1 / view.k})`}
          >
            {STATIC_DOTS.map((d, i) => (
              <rect
                key={i}
                className="map-static-dot"
                x={d.x}
                y={d.y}
                width="0.9"
                height="0.9"
                opacity={d.o}
              />
            ))}
          </pattern>
          {print && (
            <>
              {HALFTONE_LEVEL_LIST.map((level) => {
                const r = halftoneRadius(level);
                const c = HALFTONE_CELL / 2;
                return (
                  <pattern
                    key={level}
                    id={`${printIds.halftone}-${level}`}
                    width={HALFTONE_CELL}
                    height={HALFTONE_CELL}
                    patternUnits="userSpaceOnUse"
                    // A print screen: the dots keep their size on screen at every zoom.
                    patternTransform={`rotate(15) scale(${1 / view.k})`}
                  >
                    {/* The second ink, a little off register. */}
                    <circle className="map-halftone-misreg" cx={c + 0.55} cy={c + 0.4} r={r} />
                    <circle className="map-halftone-dot" cx={c} cy={c} r={r} />
                  </pattern>
                );
              })}
              <pattern
                id={printIds.hatch}
                width="3"
                height="3"
                patternUnits="userSpaceOnUse"
                patternTransform={`rotate(45) scale(${1 / view.k})`}
              >
                <path d="M0 0V3" className="map-hatch-line" />
              </pattern>
              <RegionClips regions={layout.regions} prefix={printIds.clip} />
            </>
          )}
          {fog && (
            <radialGradient id={fogGradientId}>
              <stop offset="0" className="map-fog-stop" />
              <stop offset="1" className="map-fog-stop" stopOpacity="0" />
            </radialGradient>
          )}
        </defs>
        <g
          ref={viewportRef}
          className={animating ? 'map-viewport is-animating' : 'map-viewport'}
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}
        >
          {/* Ocean runs under every copy of the world. */}
          <rect
            x={-layout.width * 2}
            y={-layout.height}
            width={layout.width * 5}
            height={layout.height * 3}
            className="map-ocean"
          />
          <rect
            x={-layout.width * 2}
            y={-layout.height}
            width={layout.width * 5}
            height={layout.height * 3}
            fill={`url(#${oceanPatternId})`}
            className="map-ocean-texture"
          />
          {COPIES.map((copy) => (
            <g
              key={copy}
              className="map-copy"
              transform={copy === 0 ? undefined : `translate(${copy * layout.width} 0)`}
            >
              {fog && <FogLayer layout={layout} gradientId={fogGradientId} />}
              <path d={layout.graticuleD} className="map-graticule" />
              <path d={layout.inertD} className="map-inert" style={{ fill: landFill }} />
              <RegionLayer regions={layout.regions} fills={fills} landFill={landFill} />
              {print && <PrintLayer regions={layout.regions} print={print} ids={printIds} />}
              {veins && veins.length > 0 && (
                <g className="map-veins">
                  {veins.map((d) => (
                    <path key={d} d={d} />
                  ))}
                </g>
              )}
              {staticIds && staticIds.length > 0 && (
                <g className="map-static" fill={`url(#${staticPatternId})`}>
                  {staticIds.map((id) => {
                    const region = layout.regionById.get(id);
                    return region ? <path key={id} d={region.d} /> : null;
                  })}
                </g>
              )}
              <path d={layout.interiorBordersD} className="map-interior-borders" />
              {hovered && <path d={hovered.d} className="map-region-hover" />}
              {selected && <path d={selected.d} className="map-region-selected" />}
            </g>
          ))}
        </g>
      </svg>

      <MapProjectorContext.Provider value={projector}>{children}</MapProjectorContext.Provider>

      {tooltip && (
        <div ref={tooltipRef} className="map-tooltip" role="status">
          {tooltip}
        </div>
      )}

      <div className="map-controls">
        <button
          type="button"
          className="map-control"
          aria-label="Zoom in"
          onClick={() => zoomAtCenter(BUTTON_ZOOM)}
        >
          +
        </button>
        <button
          type="button"
          className="map-control"
          aria-label="Zoom out"
          onClick={() => zoomAtCenter(1 / BUTTON_ZOOM)}
        >
          −
        </button>
        <button
          type="button"
          className="map-control"
          aria-label="Fit whole map"
          title="Fit whole map (0)"
          onClick={fitWorld}
        >
          ⤢
        </button>
        {selected && (
          <button
            type="button"
            className="map-control"
            aria-label="Center on selection"
            onClick={() =>
              changeView(
                (v) =>
                  centerOn(selected.anchor, Math.max(v.k, fitZoom(limits) * 2.5), limits, false),
                true,
              )
            }
          >
            ◎
          </button>
        )}
      </div>
    </div>
  );
}
