/**
 * Directing a Swarm drone hive: hold it home to regrow, or send it at a neighbor.
 * Attacks convert and kill there, raise alarm and draw the Resistance.
 */
import { HIVES } from '../../data/balance';
import { REGION_BY_ID, REGIONS } from '../../data/countries';
import { canDirect, hiveTargets } from '../../sim/hives';
import type { GameState, Hive } from '../../sim/types';
import { useGameStore } from '../../store/gameStore';
import { Glyph } from '../evolution/icons';

export function HivePanel({
  game,
  hive,
  onClose,
}: {
  game: GameState;
  hive: Hive;
  onClose: () => void;
}) {
  const dispatch = useGameStore((s) => s.dispatch);
  const home = REGION_BY_ID[hive.homeId];
  const targets = hiveTargets(hive.homeId, REGIONS);
  const name = `hive-${hive.id}-target`;

  return (
    <aside
      className="game-selection hive-panel card"
      aria-label={`Drone hive in ${home?.name ?? ''}`}
    >
      <p className="hive-panel-kicker">
        <Glyph name="drone" size={16} /> Drone hive
      </p>
      <h2 className="hive-panel-title">{home?.name}</h2>
      <p className="hive-panel-strength">
        Strength {hive.strength} of {HIVES.maxStrength}
        <span className="hive-panel-bar" aria-hidden="true">
          <span style={{ width: `${(hive.strength / HIVES.maxStrength) * 100}%` }} />
        </span>
      </p>
      <fieldset className="hive-panel-targets">
        <legend>Orders</legend>
        <label className="hive-target">
          <input
            type="radio"
            name={name}
            checked={hive.targetId === null}
            onChange={() => dispatch({ type: 'directHive', hiveId: hive.id, targetId: null })}
          />
          <span>Hold and regrow</span>
        </label>
        {targets.map((id) => {
          const ok = canDirect(game, hive, id, REGIONS);
          return (
            <label key={id} className={ok ? 'hive-target' : 'hive-target is-disabled'}>
              <input
                type="radio"
                name={name}
                disabled={!ok}
                checked={hive.targetId === id}
                onChange={() => dispatch({ type: 'directHive', hiveId: hive.id, targetId: id })}
              />
              <span>
                Attack {REGION_BY_ID[id]?.name ?? id}
                {!ok && <span className="hive-target-note"> · nobody left</span>}
              </span>
            </label>
          );
        })}
      </fieldset>
      <p className="hive-panel-hint">
        Attacks spread you and kill there, and raise alarm. Alarmed regions fight back.
      </p>
      <button type="button" className="btn btn-ghost" onClick={onClose}>
        Close
      </button>
    </aside>
  );
}
