import { useEffect, useRef } from 'react';

import { EERIE } from '../../data/balance';
import type { SubliminalKey } from '../../data/eerieText';
import { useEerieStore } from '../../store/eerieStore';
import { EERIE_STRENGTH, useSettingsStore } from '../../store/settingsStore';
import { useStageStore } from '../../store/stageStore';
import { emitEerieCue } from './bus';

/** UI-only randomness, kept apart from the sim's seeded RNG. */
function pick<T>(items: readonly T[]): T | undefined {
  return items[Math.floor(Math.random() * items.length)];
}

/** Every few seconds, maybe make one [data-flicker] element flicker like a dying bulb. */
function useFlicker(strength: number, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const interval = setInterval(() => {
      if (document.hidden) return;
      const unease = useStageStore.getState().unease;
      const chance = (EERIE.flicker.base + EERIE.flicker.unease * unease) * strength;
      if (Math.random() >= chance) return;
      const el = pick([
        ...document.querySelectorAll<HTMLElement>('[data-flicker]:not([data-flickering])'),
      ]);
      if (!el) return;
      el.dataset.flickering = '';
      emitEerieCue('flicker');
      const t = setTimeout(() => {
        delete el.dataset.flickering;
        timers.delete(t);
      }, EERIE.flicker.durationMs);
      timers.add(t);
    }, 1000);
    return () => {
      clearInterval(interval);
      for (const t of timers) clearTimeout(t);
    };
  }, [strength, enabled]);
}

/** At most once every few minutes, a piece of text is wrong for one to three frames. */
function useSubliminalFrames(strength: number, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const { subliminal } = EERIE;
    let last = performance.now();
    let frame = 0;
    const interval = setInterval(() => {
      const now = performance.now();
      if (document.hidden || now - last < subliminal.minGapMs / strength) return;
      const unease = useStageStore.getState().unease;
      if (Math.random() >= (subliminal.base + subliminal.unease * unease) * strength) return;
      const { mounted, setGlitch } = useEerieStore.getState();
      const key = pick((Object.keys(mounted) as SubliminalKey[]).filter((k) => mounted[k]));
      if (!key) return;
      last = now;
      setGlitch(key);
      emitEerieCue('subliminal');
      // React paints the wrong text on the next frame; clear it after the chosen count.
      let frames =
        subliminal.minFrames +
        Math.floor(Math.random() * (subliminal.maxFrames - subliminal.minFrames + 1)) +
        1;
      const step = () => {
        frames -= 1;
        if (frames <= 0) setGlitch(null);
        else frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, subliminal.checkMs);
    return () => {
      clearInterval(interval);
      cancelAnimationFrame(frame);
      useEerieStore.getState().setGlitch(null);
    };
  }, [strength, enabled]);
}

/** A faint second cursor that trails the real one (Stages 4 and 5). */
function GhostCursor() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let target: { x: number; y: number } | null = null;
    let pos: { x: number; y: number } | null = null;
    let frame = 0;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      target = { x: e.clientX, y: e.clientY };
      pos ??= { x: target.x - 30, y: target.y - 20 };
    };
    const tick = () => {
      const el = ref.current;
      if (el && target && pos) {
        pos.x += (target.x - pos.x) * EERIE.ghostCursor.follow;
        pos.y += (target.y - pos.y) * EERIE.ghostCursor.follow;
        el.style.transform = `translate(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px)`;
      }
      frame = requestAnimationFrame(tick);
    };
    window.addEventListener('pointermove', move);
    frame = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('pointermove', move);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div ref={ref} className="ghost-cursor" aria-hidden="true">
      <svg viewBox="0 0 18 22" width="18" height="22">
        <path d="M1 1v17l4.6-4.3 3 6.8 3-1.3-3-6.6H15z" />
      </svg>
    </div>
  );
}

/**
 * The eerie layer over a match (addendum section 4): grain, vignette, flicker,
 * subliminal frames and the ghost cursor. Everything scales with Unease and the
 * "Eerie effects" setting; Reduce motion turns off anything that moves or flashes.
 */
export function EerieLayer() {
  const eerie = useSettingsStore((s) => s.eerie);
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);
  const stage = useStageStore((s) => s.stage);
  const strength = EERIE_STRENGTH[eerie];
  const moving = strength > 0 && !reduceMotion;

  useFlicker(strength, moving);
  useSubliminalFrames(strength, moving);

  if (strength === 0) return null;
  return (
    <>
      <div className="eerie-layer" aria-hidden="true">
        <div className="eerie-grain" />
        <div className="eerie-vignette" />
      </div>
      {moving && stage >= EERIE.ghostCursor.stage && (
        <div style={{ ['--ghost-opacity' as string]: EERIE.ghostCursor.opacity * strength }}>
          <GhostCursor />
        </div>
      )}
    </>
  );
}
