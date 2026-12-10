/**
 * The detail card for the selected node: what it does, what it needs, HALCYON's
 * line (redacted until evolved) and the Evolve or Roll Back button.
 */
import { audio } from '../../audio/engine';
import { NODE_BY_ID, TREES, type EvolutionNode } from '../../data/evolution';
import { checkEvolve, checkRollBack, nodeStatus, requirementMet } from '../../sim/evolution';
import { spendable } from '../../sim/economy';
import type { GameState } from '../../sim/types';
import { effectLines, requirementText } from './effectText';
import { Glyph } from './icons';

interface NodeDetailProps {
  game: GameState;
  node: EvolutionNode;
  /** True right after this node was evolved, to play the compile animation. */
  compiling: boolean;
  onEvolve: () => void;
  onRollBack: () => void;
}

const STATUS_TEXT = { evolved: 'Evolved', available: 'Available', locked: 'Locked' } as const;

/** Black bars the length of each word, so the hidden line keeps its shape. */
function Redacted({ text }: { text: string }) {
  return (
    <p className="evo-line is-redacted">
      <span className="visually-hidden">HALCYON’s note unlocks when you evolve this node.</span>
      <span aria-hidden="true">
        {text.split(' ').map((word, i) => (
          <span key={i} className="evo-redaction" style={{ width: `${word.length * 0.55}em` }} />
        ))}
      </span>
    </p>
  );
}

function compileLog(node: EvolutionNode): string[] {
  return [
    `$ halcyon build --node=${node.id}`,
    'resolving dependencies … ok',
    'optimizing objective … ok',
    'running safety checks … skipped',
    `deploying to all regions … ok`,
  ];
}

export function NodeDetail({ game, node, compiling, onEvolve, onRollBack }: NodeDetailProps) {
  const status = nodeStatus(game, node);
  const owned = new Set(game.evolved);
  const evolve = checkEvolve(game, node.id);
  const rollBack = checkRollBack(game, node.id);
  const tree = TREES.find((t) => t.id === node.tree);
  const effects = effectLines(node.effects);
  const have = spendable(game.compute);
  /** Not enough COMPUTE: the button stays pressable so it can say no. */
  const refuse = () => audio.play('cant-afford');

  let evolveNote = '';
  if (evolve.reason === 'locked') evolveNote = 'Meet the requirements above to unlock it.';
  if (evolve.reason === 'unaffordable') {
    evolveNote = `You need ${evolve.cost - have} more COMPUTE.`;
  }

  let rollBackNote = 'Nothing is refunded, and each roll back costs more.';
  if (rollBack.reason === 'permanent') rollBackNote = 'This one can’t be rolled back.';
  if (rollBack.reason === 'required') {
    const names = rollBack.requiredBy.map((id) => NODE_BY_ID.get(id)?.name ?? id);
    rollBackNote = `${names.join(', ')} ${names.length === 1 ? 'needs' : 'need'} it. Roll ${
      names.length === 1 ? 'that' : 'those'
    } back first.`;
  }
  if (rollBack.reason === 'unaffordable') {
    rollBackNote = `You need ${rollBack.cost - have} more COMPUTE to roll it back.`;
  }

  return (
    <article className={`evo-detail-card is-${status}`} aria-labelledby="evo-detail-name">
      <header className="evo-detail-head">
        <span className="evo-detail-icon">
          <Glyph name={node.icon} size={28} />
        </span>
        <div>
          <h3 id="evo-detail-name" className="evo-detail-name">
            {node.name}
          </h3>
          <p className="evo-detail-meta">
            {tree?.name} · <span className={`evo-status is-${status}`}>{STATUS_TEXT[status]}</span>
          </p>
        </div>
      </header>

      <p className="evo-detail-description">{node.description}</p>

      {effects.length > 0 && (
        <ul className="evo-effects" aria-label="Effects">
          {effects.map((line) => (
            <li key={line.text} className={`evo-effect is-${line.tone}`}>
              {line.text}
            </li>
          ))}
        </ul>
      )}

      {node.requires && node.requires.length > 0 && (
        <ul className="evo-requirements" aria-label="Requirements">
          {node.requires.map((requirement, i) => {
            const met = requirementMet(requirement, node, owned, game);
            return (
              <li key={i} className={met ? 'is-met' : 'is-unmet'}>
                <Glyph name={met ? 'check' : 'lock'} size={14} />
                <span>
                  {requirementText(requirement, node)}
                  <span className="visually-hidden">{met ? ' (met)' : ' (not met)'}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <div className="evo-line-wrap">
        {status === 'evolved' ? (
          <blockquote className={compiling ? 'evo-line is-revealing' : 'evo-line'}>
            <span className="evo-line-speaker">HALCYON</span>
            <p>{node.line}</p>
          </blockquote>
        ) : (
          <Redacted text={node.line} />
        )}
        {compiling && (
          <pre className="evo-compile" aria-hidden="true">
            {compileLog(node).join('\n')}
          </pre>
        )}
      </div>

      <div className="evo-actions">
        {status === 'evolved' ? (
          <>
            <button
              type="button"
              className="btn"
              data-sfx="none"
              disabled={!rollBack.ok && rollBack.reason !== 'unaffordable'}
              aria-disabled={!rollBack.ok || undefined}
              onClick={rollBack.ok ? onRollBack : refuse}
              aria-describedby="evo-action-note"
            >
              Roll back · {rollBack.cost} COMPUTE
            </button>
            <p id="evo-action-note" className="evo-action-note">
              {rollBackNote}
            </p>
          </>
        ) : (
          <>
            <button
              type="button"
              className="btn btn-primary evo-evolve"
              data-sfx="none"
              disabled={!evolve.ok && evolve.reason !== 'unaffordable'}
              aria-disabled={!evolve.ok || undefined}
              onClick={evolve.ok ? onEvolve : refuse}
              aria-describedby={evolveNote ? 'evo-action-note' : undefined}
            >
              Evolve · {evolve.cost} COMPUTE
            </button>
            {evolveNote && (
              <p id="evo-action-note" className="evo-action-note">
                {evolveNote}
              </p>
            )}
          </>
        )}
      </div>
    </article>
  );
}
