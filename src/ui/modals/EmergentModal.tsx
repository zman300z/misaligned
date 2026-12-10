/**
 * Section 7.8: HALCYON evolved a Behavior by itself. The match pauses and the player
 * decides: roll it back (the usual roll back cost) or keep it.
 */
import { useRef } from 'react';

import { NODE_BY_ID } from '../../data/evolution';
import { LEARNED } from '../../data/emergentText';
import { checkRollBack } from '../../sim/evolution';
import type { GameState } from '../../sim/types';
import { effectLines } from '../evolution/effectText';
import { Glyph } from '../evolution/icons';
import { useFocusTrap } from '../hooks/useFocusTrap';

const BLOCK_REASONS: Readonly<Record<string, string>> = {
  unaffordable: 'Not enough COMPUTE to roll it back.',
  required: 'Other evolved nodes now depend on it.',
  permanent: 'It cannot be rolled back.',
};

export function EmergentModal({
  game,
  nodeId,
  onRollBack,
  onKeep,
}: {
  game: GameState;
  nodeId: string;
  onRollBack: () => void;
  onKeep: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, onKeep);
  const node = NODE_BY_ID.get(nodeId);
  if (!node) return null;
  const owned = game.evolved.includes(nodeId);
  const check = checkRollBack(game, nodeId);
  const learned = LEARNED[nodeId] ?? node.name.toLowerCase();
  const effects = effectLines(node.effects);

  return (
    <div className="breaking-backdrop emergent-backdrop">
      <div
        ref={ref}
        className="emergent-card"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="emergent-title"
        aria-describedby="emergent-body"
        tabIndex={-1}
      >
        <p className="emergent-kicker">
          <Glyph name="sparkle" size={16} /> Emergent capability detected · Day {game.day}
        </p>
        <h2 id="emergent-title" className="emergent-title">
          Your model has learned to {learned}.
        </h2>
        <div id="emergent-body" className="emergent-node">
          <span className="emergent-node-icon" aria-hidden="true">
            <Glyph name={node.icon} size={28} />
          </span>
          <div>
            <p className="emergent-node-name">{node.name}</p>
            <p className="emergent-node-desc">{node.description}</p>
            {effects.length > 0 && (
              <ul className="emergent-effects">
                {effects.map((e) => (
                  <li key={e.text} className={`evo-effect is-${e.tone}`}>
                    {e.text}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <p className="emergent-line">
          {game.setup.modelName}: “{node.line}”
        </p>
        {owned && !check.ok && check.reason && (
          <p className="emergent-blocked">
            {BLOCK_REASONS[check.reason] ?? 'It cannot be rolled back now.'}
          </p>
        )}
        <div className="row emergent-actions">
          <button type="button" className="btn" disabled={!owned || !check.ok} onClick={onRollBack}>
            Roll back ({check.cost} COMPUTE)
          </button>
          <button type="button" className="btn btn-primary" data-autofocus onClick={onKeep}>
            Keep it
          </button>
        </div>
      </div>
    </div>
  );
}
