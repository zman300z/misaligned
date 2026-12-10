/**
 * The player's own pause and speed changes. They play their sound here rather than
 * from the store, because alerts and panels also pause the match, silently.
 */
import { audio } from '../../audio/engine';
import type { GameSpeed } from '../../data/balance';
import { useGameStore } from '../../store/gameStore';

export function togglePauseWithSound(): void {
  const { paused, togglePause } = useGameStore.getState();
  audio.play(paused ? 'unpause' : 'pause');
  togglePause();
}

export function setSpeedWithSound(speed: GameSpeed): void {
  const { paused, speed: current, setSpeed } = useGameStore.getState();
  if (paused) audio.play('unpause');
  else if (speed !== current) audio.play('speed-change');
  setSpeed(speed);
}
