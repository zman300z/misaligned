import { useEffect } from 'react';

import type { GameSpeed } from '../../data/balance';
import { useGameStore } from '../../store/gameStore';

const SPEED_KEYS: Readonly<Record<string, GameSpeed>> = { '1': 1, '2': 2, '3': 3 };

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName);
}

/** Space pauses and resumes; 1, 2 and 3 set the speed. */
export function useGameShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || isTyping(e.target)) return;
      const { togglePause, setSpeed } = useGameStore.getState();
      if (e.key === ' ') {
        // A focused button already treats Space as a click.
        if (e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        togglePause();
        return;
      }
      const speed = SPEED_KEYS[e.key];
      if (speed) {
        e.preventDefault();
        setSpeed(speed);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
