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
import { getMapLayout, type RegionLayout } from './layout';
import { MapProjectorContext, type MapProjector } from './mapProjector';
import { centerOn, IDENTITY_VIEW, panBy, zoomAround, type View, type ViewLimits } from './view';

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
const MAX_ZOOM = 8;
const ANIMATION_MS = 320;

interface Gesture {
  startX: number;
  startY: number;
  moved: boolean;
  regionId: string | null;
  pinchDistance: number | null;
}

function regionIdFromTarget(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  return target.closest('[data-region]')?.getAttribute('data-region') ?? null;
}

interface RegionLayerProps {
  regions: readonly RegionLayout[];
  fills: Readonly<Record<string, string>> | undefined;
}

/** The 60 region paths. Memoized so hovering and panning never re-render them. */
const RegionLayer = memo(function RegionLayer({ regions, fills }: RegionLayerProps) {
  return (
    <g className="map-regions">
      {regions.map((r) => (
        <path
          key={r.id}
          d={r.d}
          data-region={r.id}
          className="map-region"
          fill={fills?.[r.id] ?? MAP_COLORS.land}
        />
      ))}
    </g>
  );
});

export function WorldMap({
  fills,
  selectedId = null,
  onSelect,
  renderTooltip,
  className,
  label = 'World map',
  staticIds,
  children,
}: WorldMapProps) {
  const layout = getMapLayout();
  const limits: ViewLimits = useMemo(
    () => ({ width: layout.width, height: layout.height, minZoom: 1, maxZoom: MAX_ZOOM }),
    [layout],
  );
  const ids = useId();
  // React's ids contain colons, which are awkward inside url(#…) references.
  const oceanPatternId = `${ids.replace(/:/g, '')}-ocean`;
  const staticPatternId = `${ids.replace(/:/g, '')}-static`;

  const [view, setView] = useState<View>(IDENTITY_VIEW);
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
        return {
          scale: ctm.a * m.a,
          tx: ctm.a * m.e + ctm.e - box.left,
          ty: ctm.d * m.f + ctm.f - box.top,
        };
      },
    }),
    [],
  );

  /** Client pixels per map-frame unit. */
  const frameScale = useCallback(() => svgRef.current?.getScreenCTM()?.a || 1, []);

  const changeView = useCallback((update: (v: View) => View, animate: boolean) => {
    clearTimeout(animationTimer.current);
    setAnimating(animate);
    if (animate) animationTimer.current = setTimeout(() => setAnimating(false), ANIMATION_MS);
    setView(update);
  }, []);

  useEffect(() => () => clearTimeout(animationTimer.current), []);

  // Wheel zoom needs a non-passive listener so the page doesn't scroll.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      const factor = Math.exp(-e.deltaY * unit * WHEEL_SENSITIVITY);
      const focus = toFrame(e.clientX, e.clientY);
      changeView((v) => zoomAround(v, factor, focus, limits), false);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [changeView, limits, toFrame]);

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
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      gesture.current = {
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
        regionId: regionIdFromTarget(e.target),
        pinchDistance: null,
      };
    } else if (gesture.current) {
      const [a, b] = [...pointers.current.values()];
      gesture.current.moved = true;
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
        changeView((v) => zoomAround(v, factor, focus, limits), false);
      }
      g.pinchDistance = distance;
      return;
    }

    if (!g.moved) {
      if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < DRAG_THRESHOLD_PX) return;
      g.moved = true;
      setDragging(true);
      setHoveredId(null);
    }
    const scale = frameScale();
    const dx = (e.clientX - tracked.x) / scale;
    const dy = (e.clientY - tracked.y) / scale;
    changeView((v) => panBy(v, dx, dy, limits), false);
  };

  const endPointer = (e: PointerEvent<SVGSVGElement>, cancelled: boolean) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size > 0) return;
    const g = gesture.current;
    gesture.current = null;
    setDragging(false);
    if (!cancelled && g && !g.moved) onSelect?.(g.regionId);
  };

  const zoomAtCenter = (factor: number) =>
    changeView((v) => zoomAround(v, factor, [limits.width / 2, limits.height / 2], limits), true);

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
          changeView(() => IDENTITY_VIEW, true);
          return true;
        case 'ArrowLeft':
          changeView((v) => panBy(v, KEY_PAN, 0, limits), true);
          return true;
        case 'ArrowRight':
          changeView((v) => panBy(v, -KEY_PAN, 0, limits), true);
          return true;
        case 'ArrowUp':
          changeView((v) => panBy(v, 0, KEY_PAN, limits), true);
          return true;
        case 'ArrowDown':
          changeView((v) => panBy(v, 0, -KEY_PAN, limits), true);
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
      aria-label={`${label}. Drag to pan, scroll or use plus and minus to zoom.`}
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
          changeView((v) => zoomAround(v, 2, focus, limits), true);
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
        </defs>
        <g
          ref={viewportRef}
          className={animating ? 'map-viewport is-animating' : 'map-viewport'}
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}
        >
          {/* Ocean runs past the map edges so the frame is never bare when letterboxed or panned. */}
          <rect
            x={-layout.width}
            y={-layout.height}
            width={layout.width * 3}
            height={layout.height * 3}
            className="map-ocean"
          />
          <rect
            x={-layout.width}
            y={-layout.height}
            width={layout.width * 3}
            height={layout.height * 3}
            fill={`url(#${oceanPatternId})`}
            className="map-ocean-texture"
          />
          <path d={layout.graticuleD} className="map-graticule" />
          <path d={layout.inertD} className="map-inert" />
          <RegionLayer regions={layout.regions} fills={fills} />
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
          aria-label="Reset view"
          onClick={() => changeView(() => IDENTITY_VIEW, true)}
        >
          ⤢
        </button>
        {selected && (
          <button
            type="button"
            className="map-control"
            aria-label="Center on selection"
            onClick={() =>
              changeView((v) => centerOn(selected.anchor, Math.max(v.k, 2.5), limits), true)
            }
          >
            ◎
          </button>
        )}
      </div>
    </div>
  );
}
