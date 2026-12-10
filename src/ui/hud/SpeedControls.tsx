import type { GameSpeed } from '../../data/balance';
import { useGameStore } from '../../store/gameStore';

const SPEEDS: readonly GameSpeed[] = [1, 2, 3];

export function SpeedControls() {
  const speed = useGameStore((s) => s.speed);
  const paused = useGameStore((s) => s.paused);
  const setSpeed = useGameStore((s) => s.setSpeed);
  const togglePause = useGameStore((s) => s.togglePause);

  return (
    <div className="speed-controls" role="group" aria-label="Game speed">
      <button
        type="button"
        className="speed-button"
        aria-pressed={paused}
        onClick={togglePause}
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
          onClick={() => setSpeed(s)}
          title={`Speed ${s}x (${s})`}
        >
          {s}x
        </button>
      ))}
    </div>
  );
}
