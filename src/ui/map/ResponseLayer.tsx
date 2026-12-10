/**
 * Humanity's response on the map: a small marker on each region that has taken a
 * serious action (Section 8), showing its strongest one, and the Kill Switch's
 * coverage once it deploys. Positions follow pan and zoom through the projector.
 */
import { useEffect, useRef } from 'react';

import { govAction } from '../../data/govActions';
import type { CountryState } from '../../sim/types';
import { markersFor, type Marker } from '../responseText';
import { useGameStore } from '../../store/gameStore';
import { ActionGlyph } from './actionIcons';
import { getMapLayout } from './layout';
import { useMapProjector } from './mapProjector';

function sameMarkers(a: readonly Marker[], b: readonly Marker[]): boolean {
  return (
    a.length === b.length &&
    a.every((m, i) => {
      const o = b[i];
      return (
        o &&
        o.id === m.id &&
        o.action === m.action &&
        o.count === m.count &&
        o.patched === m.patched
      );
    })
  );
}

let cache: Marker[] = [];

/** Below this zoom (relative to fitting the whole map) markers are plain dots. */
const FAR_ZOOM = 1.8;

/** Markers for the store's current countries; a stable array while nothing changed. */
function selectMarkers(countries: readonly CountryState[] | undefined): Marker[] {
  const next = markersFor(countries ?? []);
  if (!sameMarkers(next, cache)) cache = next;
  return cache;
}

export function ResponseLayer() {
  const projector = useMapProjector();
  const markers = useGameStore((s) => selectMarkers(s.game?.countries));
  const nodes = useRef(new Map<string, HTMLSpanElement>());
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (markers.length === 0) return;
    const layout = getMapLayout();
    let frame = 0;
    let lastKey = '';
    const loop = () => {
      const t = projector.current();
      const key = t ? `${t.scale}:${t.tx}:${t.ty}` : '';
      const box = container.current;
      if (t && box && key !== lastKey) {
        lastKey = key;
        // Zoomed out, markers shrink to dots so the map stays readable.
        const fit = Math.min(box.clientWidth / layout.width, box.clientHeight / layout.height);
        box.classList.toggle('is-far', fit > 0 && t.scale / fit < FAR_ZOOM);
        for (const m of markers) {
          const el = nodes.current.get(m.id);
          const anchor = layout.regionById.get(m.id)?.anchor;
          if (!el || !anchor) continue;
          const x = anchor[0] * t.scale + t.tx;
          const y = (anchor[1] + 9) * t.scale + t.ty;
          el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
          el.dataset.placed = 'true';
        }
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [markers, projector]);

  return (
    <div ref={container} className="map-response" aria-hidden="true">
      {markers.map((m) => {
        const action = govAction(m.action);
        return (
          <span
            key={m.id}
            ref={(el) => {
              if (el) nodes.current.set(m.id, el);
              else nodes.current.delete(m.id);
            }}
            className={m.patched ? 'map-action is-patched' : 'map-action'}
            title={action.name}
          >
            <ActionGlyph icon={action.icon} size={12} />
            {m.count > 1 && <span className="map-action-count">{m.count}</span>}
          </span>
        );
      })}
    </div>
  );
}
