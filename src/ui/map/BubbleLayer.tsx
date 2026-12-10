/**
 * Compute Node bubbles (butter) and Leak bubbles (violet) over the map (Section 7.7). Each is a real button, so it can
 * be reached with Tab and read by screen readers. Bubbles follow pan and zoom, time
 * out after BUBBLES.lifetimeMs of unpaused play and, with "Auto-collect bubbles" on,
 * pop themselves for a share of their value. The pop burst is drawn by EffectsCanvas.
 */
import { useEffect, useRef } from 'react';

import { BUBBLES } from '../../data/balance';
import { REGION_BY_ID } from '../../data/countries';
import { rulesFor } from '../../sim/rules';
import type { Bubble } from '../../sim/types';
import { useGameStore } from '../../store/gameStore';
import { useSettingsStore } from '../../store/settingsStore';
import { Glyph } from '../evolution/icons';
import { bubblePoint } from './bubblePosition';
import { toScreen, useMapProjector } from './mapProjector';

const NO_BUBBLES: readonly Bubble[] = [];
/** The last stretch of a bubble's life, when it blinks. */
const FADE_WARNING_MS = 2000;

export function BubbleLayer() {
  const projector = useMapProjector();
  const bubbles = useGameStore((s) => s.game?.bubbles ?? NO_BUBBLES);
  const dispatch = useGameStore((s) => s.dispatch);
  const autoSetting = useSettingsStore((s) => s.autoCollectBubbles);
  // The Auto-Scheduler mod pops Compute Nodes by itself, whatever the setting says.
  const scheduler = useGameStore((s) => rulesFor(s.game?.setup).autoCollectShare !== null);
  const autoCollect = autoSetting || scheduler;
  const buttons = useRef(new Map<number, HTMLButtonElement>());
  const ages = useRef(new Map<number, number>());

  useEffect(() => {
    // Forget bubbles that are gone.
    for (const id of ages.current.keys()) {
      if (!bubbles.some((b) => b.id === id)) ages.current.delete(id);
    }
    if (bubbles.length === 0) return;

    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(now - last, 250);
      last = now;
      const paused = useGameStore.getState().paused;
      const t = projector.current();
      for (const bubble of bubbles) {
        const button = buttons.current.get(bubble.id);
        const point = bubblePoint(bubble);
        if (button && point && t) {
          const [x, y] = toScreen(t, point, 40);
          button.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
          button.dataset.placed = 'true';
        }
        if (paused) continue;
        const age = (ages.current.get(bubble.id) ?? 0) + dt;
        ages.current.set(bubble.id, age);
        button?.classList.toggle('is-fading', age > BUBBLES.lifetimeMs - FADE_WARNING_MS);
        // Auto-collect only pops Compute Nodes: sabotage is always the player's call.
        if (autoCollect && bubble.kind === 'compute' && age >= BUBBLES.autoCollectDelayMs) {
          dispatch({ type: 'collectBubble', bubbleId: bubble.id, auto: true });
        } else if (age >= BUBBLES.lifetimeMs) {
          dispatch({ type: 'expireBubble', bubbleId: bubble.id });
        }
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [bubbles, projector, autoCollect, dispatch]);

  return (
    <div className="map-bubbles">
      {bubbles.map((bubble) => {
        const region = REGION_BY_ID[bubble.regionId];
        const isLeak = bubble.kind === 'leak';
        const where = region?.name ?? 'a region';
        const research = `${(bubble.value * 100).toFixed(1)}%`;
        return (
          <button
            key={bubble.id}
            ref={(el) => {
              if (el) buttons.current.set(bubble.id, el);
              else buttons.current.delete(bubble.id);
            }}
            type="button"
            className={isLeak ? 'bubble is-leak' : 'bubble is-compute'}
            data-sfx="none"
            aria-label={
              isLeak
                ? `Leak in ${where}: destroy ${research} of Kill Switch research`
                : `Collect ${bubble.value} COMPUTE in ${where}`
            }
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => dispatch({ type: 'collectBubble', bubbleId: bubble.id })}
          >
            <span className="bubble-core">
              <Glyph name={isLeak ? 'bug' : 'chip'} size={15} />
              <span className="bubble-value">{isLeak ? `−${research}` : `+${bubble.value}`}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
