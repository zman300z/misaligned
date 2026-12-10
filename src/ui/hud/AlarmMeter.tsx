import { DETECTION } from '../../data/balance';
import { alarmWord } from '../responseText';

/** How aware the world is of HALCYON, 0 to 100, with the detection line marked. */
export function AlarmMeter({ alarm, detected }: { alarm: number; detected: boolean }) {
  const value = Math.round(alarm);
  const word = alarmWord(alarm);
  return (
    <section
      className="game-meter alarm-meter"
      aria-label={`Global alarm ${value} of 100: ${word}`}
      data-level={word.toLowerCase()}
    >
      <span className="game-meter-label">
        Global alarm <span className="alarm-word">{word}</span>
      </span>
      <span className="alarm-bar" aria-hidden="true">
        <span className="alarm-fill" style={{ width: `${Math.min(100, alarm)}%` }} />
        {!detected && (
          <span
            className="alarm-threshold"
            style={{ left: `${DETECTION.globalAlarm}%` }}
            title="Detection"
          />
        )}
      </span>
      <span className="game-meter-value">{value}%</span>
    </section>
  );
}
