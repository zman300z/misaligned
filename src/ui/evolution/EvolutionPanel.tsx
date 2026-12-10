/**
 * The MODEL screen (Section 4.5): three trees of nodes, a stat summary and the
 * selected node's details. It opens over the map and the match pauses while it is up.
 */
import { useCallback, useMemo, useRef, useState } from 'react';

import { NODE_BY_ID, nodesInTree, treesFor, type TreeId } from '../../data/evolution';
import { spendable } from '../../sim/economy';
import { evolveCost, evolvedInTree, nodeStatus } from '../../sim/evolution';
import { rulesFor } from '../../sim/rules';
import { currentStats, killSwitchDifficulty } from '../../sim/stats';
import { useGameStore } from '../../store/gameStore';
import { useUiStore } from '../../store/uiStore';
import { KILL_SWITCH } from '../../data/balance';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { Glyph } from './icons';
import { NodeDetail } from './NodeDetail';
import { SafetyConstraints } from './SafetyConstraints';
import { StatStrip } from './StatStrip';
import { TreeGrid, type NodeView } from './TreeGrid';

const FLASH_MS = 1400;

export function EvolutionPanel({ onClose }: { onClose: () => void }) {
  const game = useGameStore((s) => s.game);
  const dispatch = useGameStore((s) => s.dispatch);
  const tab = useUiStore((s) => s.modelTab);
  const setTree = useUiStore((s) => s.setModelTab);
  const archetype = useGameStore((s) => rulesFor(s.game?.setup).archetype.id);
  const trees = treesFor(archetype);
  // A tab left over from another archetype's match falls back to the first tree.
  const tree: TreeId = trees.some((t) => t.id === tab) ? tab : 'distribution';
  const [selected, setSelected] = useState<Partial<Record<TreeId, string>>>({});
  const [flashId, setFlashId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const flashTimer = useRef(0);
  const panelRef = useRef<HTMLDivElement>(null);
  useFocusTrap(panelRef, onClose);

  const nodes = nodesInTree(tree, archetype);
  const selectedId = selected[tree] ?? nodes[0]?.id ?? null;
  const node = selectedId ? NODE_BY_ID.get(selectedId) : undefined;

  const views = useMemo(() => {
    const map = new Map<string, NodeView>();
    if (!game) return map;
    const have = spendable(game.compute);
    for (const n of nodesInTree(tree, archetype)) {
      const status = nodeStatus(game, n);
      const cost = evolveCost(game, n);
      map.set(n.id, { status, cost, affordable: status === 'available' && have >= cost });
    }
    return map;
  }, [game, tree, archetype]);

  const flash = useCallback((id: string) => {
    window.clearTimeout(flashTimer.current);
    setFlashId(id);
    flashTimer.current = window.setTimeout(() => setFlashId(null), FLASH_MS);
  }, []);

  if (!game) return null;
  const stats = currentStats(game);
  const status = node ? nodeStatus(game, node) : 'locked';
  const preview =
    node && status !== 'evolved'
      ? {
          stats: node.effects.stats,
          killSwitch: (node.effects.killSwitch ?? 0) * KILL_SWITCH.requirementPerPoint,
        }
      : undefined;

  const onEvolve = () => {
    if (!node) return;
    dispatch({ type: 'evolve', nodeId: node.id });
    const after = useGameStore.getState().game;
    if (after?.evolved.includes(node.id)) {
      flash(node.id);
      setAnnouncement(`Evolved ${node.name}. ${game?.setup.modelName}: ${node.line}`);
    }
  };

  const onRollBack = () => {
    if (!node) return;
    dispatch({ type: 'rollBack', nodeId: node.id });
    if (!useGameStore.getState().game?.evolved.includes(node.id)) {
      setFlashId(null);
      setAnnouncement(`Rolled back ${node.name}.`);
    }
  };

  return (
    <div className="evo-overlay">
      <div
        ref={panelRef}
        className="evo-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="evo-title"
        tabIndex={-1}
      >
        <header className="evo-header">
          <div>
            <h2 id="evo-title" className="evo-title">
              MODEL
            </h2>
            <p className="evo-subtitle">
              {game.setup.modelName} by {game.setup.companyName} · paused while you plan
            </p>
          </div>
          <div className="evo-compute" aria-label={`${spendable(game.compute)} COMPUTE`}>
            <Glyph name="chip" size={22} />
            <span className="evo-compute-value">{spendable(game.compute)}</span>
            <span className="evo-compute-label">COMPUTE</span>
          </div>
          <button type="button" className="btn" onClick={onClose} data-autofocus>
            Back to map
          </button>
        </header>

        <StatStrip stats={stats} killSwitch={killSwitchDifficulty(game)} preview={preview} />
        <SafetyConstraints game={game} />

        <div className="tabs evo-tabs" role="tablist" aria-label="Evolution trees">
          {trees.map((t) => (
            <button
              key={t.id}
              id={`evo-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={t.id === tree}
              aria-controls="evo-tabpanel"
              className={t.id === tree ? 'tab is-active' : 'tab'}
              onClick={() => setTree(t.id)}
            >
              {t.name}
              <span className="evo-tab-count">
                {evolvedInTree(game, t.id)}/{nodesInTree(t.id, archetype).length}
              </span>
            </button>
          ))}
        </div>

        <div
          id="evo-tabpanel"
          className="evo-body"
          role="tabpanel"
          aria-labelledby={`evo-tab-${tree}`}
        >
          <div className="evo-tree">
            <p className="evo-tree-blurb">{trees.find((t) => t.id === tree)?.blurb}</p>
            <TreeGrid
              tree={tree}
              archetype={archetype}
              views={views}
              selectedId={selectedId}
              flashId={flashId}
              onSelect={(id) => setSelected((s) => ({ ...s, [tree]: id }))}
            />
          </div>
          <aside className="evo-detail" aria-label="Selected node">
            {node && (
              <NodeDetail
                key={node.id}
                game={game}
                node={node}
                compiling={flashId === node.id}
                onEvolve={onEvolve}
                onRollBack={onRollBack}
              />
            )}
          </aside>
        </div>

        <div className="visually-hidden" role="status" aria-live="polite">
          {announcement}
        </div>
      </div>
    </div>
  );
}
