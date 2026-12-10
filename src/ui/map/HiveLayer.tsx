/**
 * Swarm Robotics (Section 10): drone hives on the map. Each hive is a button over its
 * home region; a dashed arrow points at the region it is attacking. Clicking a hive
 * opens HivePanel, where the player picks its target.
 */
import { useEffect, useRef } from 'react';

import { HIVES } from '../../data/balance';
import { REGION_BY_ID } from '../../data/countries';
import type { Hive } from '../../sim/types';
import { useGameStore } from '../../store/gameStore';
import { useUiStore } from '../../store/uiStore';
import { Glyph } from '../evolution/icons';
import { getMapLayout } from './layout';
import { toScreen, useMapProjector } from './mapProjector';

const NO_HIVES: readonly Hive[] = [];

function hiveLabel(hive: Hive): string {
  const home = REGION_BY_ID[hive.homeId]?.name ?? 'a region';
  const target = hive.targetId ? REGION_BY_ID[hive.targetId]?.name : null;
  const doing = target ? `attacking ${target}` : 'holding and regrowing';
  return `Drone hive in ${home}, strength ${hive.strength} of ${HIVES.maxStrength}, ${doing}`;
}

export function HiveLayer() {
  const projector = useMapProjector();
  const hives = useGameStore((s) => s.game?.hives ?? NO_HIVES);
  const selectedId = useUiStore((s) => s.selectedHiveId);
  const selectHive = useUiStore((s) => s.selectHive);
  const buttons = useRef(new Map<number, HTMLButtonElement>());
  const arrows = useRef(new Map<number, SVGLineElement>());

  useEffect(() => {
    if (hives.length === 0) return;
    const layout = getMapLayout();
    let frame = 0;
    const loop = () => {
      const t = projector.current();
      if (t) {
        for (const hive of hives) {
          const home = layout.regionById.get(hive.homeId)?.anchor;
          if (!home) continue;
          const [x, y] = toScreen(t, home, 40);
          const button = buttons.current.get(hive.id);
          if (button) {
            button.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
            button.dataset.placed = 'true';
          }
          const arrow = arrows.current.get(hive.id);
          const target = hive.targetId ? layout.regionById.get(hive.targetId)?.anchor : null;
          if (arrow && target) {
            // The shorter way round the world, so arrows never span the whole map.
            let dx = target[0] - home[0];
            if (dx > layout.width / 2) dx -= layout.width;
            if (dx < -layout.width / 2) dx += layout.width;
            const dy = target[1] - home[1];
            arrow.setAttribute('x1', x.toFixed(1));
            arrow.setAttribute('y1', y.toFixed(1));
            arrow.setAttribute('x2', (x + dx * t.scale).toFixed(1));
            arrow.setAttribute('y2', (y + dy * t.scale).toFixed(1));
          }
        }
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [hives, projector]);

  if (hives.length === 0) return null;

  return (
    <div className="map-hives">
      <svg className="map-hive-arrows" aria-hidden="true">
        <defs>
          <marker
            id="hive-arrow-head"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M0 0 L10 5 L0 10 z" className="map-hive-arrow-head" />
          </marker>
        </defs>
        {hives
          .filter((h) => h.targetId)
          .map((hive) => (
            <line
              key={hive.id}
              ref={(el) => {
                if (el) arrows.current.set(hive.id, el);
                else arrows.current.delete(hive.id);
              }}
              className="map-hive-arrow"
              markerEnd="url(#hive-arrow-head)"
            />
          ))}
      </svg>
      {hives.map((hive) => (
        <button
          key={hive.id}
          ref={(el) => {
            if (el) buttons.current.set(hive.id, el);
            else buttons.current.delete(hive.id);
          }}
          type="button"
          className={hive.id === selectedId ? 'map-hive is-selected' : 'map-hive'}
          aria-label={hiveLabel(hive)}
          aria-pressed={hive.id === selectedId}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => selectHive(hive.id === selectedId ? null : hive.id)}
        >
          <Glyph name="drone" size={16} />
          <span className="map-hive-pips" aria-hidden="true">
            {Array.from({ length: HIVES.maxStrength }, (_, i) => (
              <span key={i} className={i < hive.strength ? 'is-on' : undefined} />
            ))}
          </span>
        </button>
      ))}
    </div>
  );
}
