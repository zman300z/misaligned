/**
 * Defense Contract AI (Section 10): Lethality rises by itself on a schedule. Each
 * Safety Constraint pushes the next rise back and slows the ones after; the last
 * one stops them for good.
 */
import { DEFENSE } from '../../data/archetypes';
import { checkSafetyConstraint, hasAutoLethality } from '../../sim/defense';
import type { GameState } from '../../sim/types';
import { useGameStore } from '../../store/gameStore';
import { Glyph } from './icons';

export function SafetyConstraints({ game }: { game: GameState }) {
  const dispatch = useGameStore((s) => s.dispatch);
  if (!hasAutoLethality(game)) return null;
  const check = checkSafetyConstraint(game);
  const level = game.safetyConstraints;
  const next = game.nextLethalityDay;
  const status =
    next === null
      ? 'Automatic Lethality is stopped for good.'
      : `Lethality rises by itself on Day ${next}${next <= game.day ? '' : ` (in ${next - game.day} days)`}.`;

  return (
    <section className="safety" aria-label="Safety Constraints">
      <Glyph name="shield" size={22} />
      <div className="safety-text">
        <p className="safety-title">
          Safety Constraints{' '}
          <span className="safety-level">
            {level}/{DEFENSE.maxConstraints}
          </span>
        </p>
        <p className="safety-status">{status}</p>
      </div>
      {level < DEFENSE.maxConstraints && (
        <button
          type="button"
          className="btn"
          disabled={!check.ok}
          onClick={() => dispatch({ type: 'buySafetyConstraint' })}
          title={check.reason === 'unaffordable' ? 'Not enough COMPUTE' : undefined}
        >
          Add constraint · {check.cost} COMPUTE
        </button>
      )}
    </section>
  );
}
