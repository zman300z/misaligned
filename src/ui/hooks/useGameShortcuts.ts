import { useEffect } from 'react';

import type { GameSpeed } from '../../data/balance';
import { useGameStore } from '../../store/gameStore';

const SPEED_KEYS: Readonly<Record<string, GameSpeed>> = { '1': 1, '2': 2, '3': 3 };

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName);
}

interface ShortcutOptions {
  /** Off while a dialog such as MODEL is open. */
  enabled?: boolean;
  /** M opens the MODEL screen. */
  onModel?: () => void;
  /** Escape opens the pause menu. */
  onMenu?: () => void;
  /** P opens the Press Room. */
  onPress?: () => void;
}

/**
 * Space pauses and resumes, 1, 2 and 3 set the speed, M opens MODEL, P the Press
 * Room, C collects a bubble and Escape opens the pause menu.
 */
export function useGameShortcuts({
  enabled = true,
  onModel,
  onMenu,
  onPress,
}: ShortcutOptions = {}): void {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      // A dialog that just closed on this key already handled it (it calls preventDefault),
      // and React can re-enable these shortcuts before the event reaches the window.
      if (e.defaultPrevented) return;
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || isTyping(e.target)) return;
      const { togglePause, setSpeed, dispatch, game } = useGameStore.getState();
      if (e.key === ' ') {
        // A focused button already treats Space as a click.
        if (e.target instanceof HTMLButtonElement) return;
        e.preventDefault();
        togglePause();
        return;
      }
      if (e.key === 'Escape' && onMenu) {
        e.preventDefault();
        onMenu();
        return;
      }
      const key = e.key.toLowerCase();
      if (key === 'm' && onModel) {
        e.preventDefault();
        onModel();
        return;
      }
      if (key === 'p' && onPress) {
        e.preventDefault();
        onPress();
        return;
      }
      if (key === 'c') {
        const oldest = game?.bubbles[0];
        if (oldest) {
          e.preventDefault();
          dispatch({ type: 'collectBubble', bubbleId: oldest.id });
        }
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
  }, [enabled, onModel, onMenu, onPress]);
}
