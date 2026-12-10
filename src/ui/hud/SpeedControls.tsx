import type { GameSpeed } from '../../data/balance';
import { useGameStore } from '../../store/gameStore';
import { setSpeedWithSound, togglePauseWithSound } from '../audio/controls';

const SPEEDS: readonly GameSpeed[] = [1, 2, 3];

export function SpeedControls() {
  const speed = useGameStore((s) => s.speed);
  const paused = useGameStore((s) => s.paused);

  return (
    <div className="speed-controls" role="group" aria-label="Game speed" data-sfx="none">
      <button
        type="button"
        className="speed-button"
        aria-pressed={paused}
        onClick={togglePauseWithSound}
        title="Pause or resume (Space)"
      >
        {paused ? 'Paused' : 'Pause'}
      </button>
      {SPEEDS.map((s) => (
        <button
          key={s}
          type="button"
          className="speed-button"
          aria-pressed={!paused && speed === s}
          onClick={() => setSpeedWithSound(s)}
          title={`Speed ${s}x (${s})`}
        >
          {s}x
        </button>
      ))}
    </div>
  );
}
