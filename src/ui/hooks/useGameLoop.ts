import { useEffect } from 'react';

import { TIME } from '../../data/balance';
import { useGameStore } from '../../store/gameStore';

/**
 * Runs the simulation in real time while the game screen is mounted: one tick every
 * `TIME.msPerDay[speed]` milliseconds, nothing while paused. After a stall (a hidden
 * tab, a slow frame) it catches up at most `TIME.maxCatchUpDays` days at once.
 */
export function useGameLoop(): void {
  useEffect(() => {
    let frame = 0;
    let last: number | null = null;
    let carried = 0;

    const loop = (now: number) => {
      const { game, paused, speed, advanceDay } = useGameStore.getState();
      const elapsed = last === null ? 0 : now - last;
      last = now;
      if (game && !paused) {
        const msPerDay = TIME.msPerDay[speed];
        carried = Math.min(carried + elapsed, msPerDay * TIME.maxCatchUpDays);
        while (carried >= msPerDay) {
          carried -= msPerDay;
          advanceDay();
        }
      } else {
        carried = 0;
      }
      frame = requestAnimationFrame(loop);
    };

    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);
}
