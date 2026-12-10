/**
 * One evolution tree as a hex grid (Section 4.5). Evolved nodes glow, available ones
 * are bright, locked ones are dim with a lock. Lines join each node to the nodes it
 * builds on. Every node is a keyboard-reachable button.
 */
import type { KeyboardEvent } from 'react';

import type { ArchetypeId } from '../../data/archetypes';
import { nodesInTree, type EvolutionNode, type TreeId } from '../../data/evolution';
import type { NodeStatus } from '../../sim/evolution';
import { linksTo } from './effectText';
import { Glyph } from './icons';

/** Hex radius (center to corner) of a grid cell, in SVG units. */
const R = 54;
/** Gap between neighboring hexes. */
const INSET = 4;
const W = Math.sqrt(3) * R;
const ROW = 1.5 * R;
const PAD = 14;

type Point = readonly [number, number];

function cellCenter(cell: EvolutionNode['cell']): Point {
  return [PAD + W / 2 + W * (cell.col + (cell.row % 2) * 0.5), PAD + R + ROW * cell.row];
}

function hexPoints(r: number): string {
  const w = (Math.sqrt(3) * r) / 2;
  return [
    [0, -r],
    [w, -r / 2],
    [w, r / 2],
    [0, r],
    [-w, r / 2],
    [-w, -r / 2],
  ]
    .map(([x, y]) => `${x?.toFixed(1)},${y?.toFixed(1)}`)
    .join(' ');
}

const HEX = hexPoints(R - INSET);
const RING = hexPoints(R - INSET + 4);

/** Trees never grow past this multiple of their natural size on very wide screens. */
const MAX_SCALE = 1.25;

export interface NodeView {
  readonly status: NodeStatus;
  readonly cost: number;
  readonly affordable: boolean;
}

interface TreeGridProps {
  tree: TreeId;
  /** Archetype-only nodes show for their archetype alone. */
  archetype?: ArchetypeId;
  views: ReadonlyMap<string, NodeView>;
  selectedId: string | null;
  /** A node evolved a moment ago, for its pulse. */
  flashId: string | null;
  onSelect: (id: string) => void;
}

const STATUS_WORDS: Readonly<Record<NodeStatus, string>> = {
  evolved: 'evolved',
  available: 'available',
  locked: 'locked',
};

export function TreeGrid({ tree, archetype, views, selectedId, flashId, onSelect }: TreeGridProps) {
  const nodes = nodesInTree(tree, archetype);
  // Each tree is sized to its own nodes, so narrower trees draw larger.
  const width = Math.max(...nodes.map((n) => cellCenter(n.cell)[0])) + W / 2 + PAD;
  const height = Math.max(...nodes.map((n) => cellCenter(n.cell)[1])) + R + PAD;
  const centers = new Map(nodes.map((n) => [n.id, cellCenter(n.cell)]));

  const onKeyDown = (event: KeyboardEvent, id: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect(id);
    }
  };

  return (
    <svg
      className="evo-tree-svg"
      viewBox={`0 0 ${width.toFixed(0)} ${height.toFixed(0)}`}
      style={{ maxWidth: `${Math.round(width * MAX_SCALE)}px` }}
      role="group"
      aria-label={`${tree} tree`}
    >
      <g className="evo-links" aria-hidden="true">
        {nodes.flatMap((node) =>
          linksTo(node).map((fromId) => {
            const a = centers.get(fromId);
            const b = centers.get(node.id);
            if (!a || !b) return null;
            const lit =
              views.get(fromId)?.status === 'evolved' && views.get(node.id)?.status === 'evolved';
            return (
              <line
                key={`${fromId}-${node.id}`}
                className={lit ? 'evo-link is-lit' : 'evo-link'}
                x1={a[0]}
                y1={a[1]}
                x2={b[0]}
                y2={b[1]}
              />
            );
          }),
        )}
      </g>

      {nodes.map((node) => {
        const view = views.get(node.id);
        const center = centers.get(node.id);
        if (!view || !center) return null;
        const lines = node.label.split('\n');
        const classes = [
          'evo-node',
          `is-${view.status}`,
          view.affordable ? 'is-affordable' : '',
          node.id === selectedId ? 'is-selected' : '',
          node.id === flashId ? 'is-flashing' : '',
        ]
          .filter(Boolean)
          .join(' ');
        const label = `${node.name}, ${STATUS_WORDS[view.status]}${
          view.status === 'evolved' ? '' : `, ${view.cost} COMPUTE`
        }`;
        return (
          <g
            key={node.id}
            className={classes}
            transform={`translate(${center[0].toFixed(1)} ${center[1].toFixed(1)})`}
            role="button"
            tabIndex={0}
            aria-label={label}
            aria-pressed={node.id === selectedId}
            onClick={() => onSelect(node.id)}
            onKeyDown={(e) => onKeyDown(e, node.id)}
          >
            <polygon className="evo-ring" points={RING} />
            <polygon className="evo-hex" points={HEX} />
            <Glyph name={node.icon} size={22} x={-11} y={-40} className="evo-icon" />
            {lines.map((line, i) => (
              <text
                key={i}
                className="evo-label"
                x={0}
                y={(lines.length === 1 ? 4 : -2) + i * 13}
                textAnchor="middle"
              >
                {line}
              </text>
            ))}
            {view.status === 'evolved' ? (
              <Glyph name="check" size={18} x={-9} y={19} className="evo-check" />
            ) : (
              <g className="evo-cost">
                <rect x={-21} y={20} width={42} height={17} rx={8.5} className="evo-cost-pill" />
                <Glyph
                  name={view.status === 'locked' ? 'lock' : 'chip'}
                  size={12}
                  x={-17}
                  y={22.5}
                />
                <text x={6} y={32.5} textAnchor="middle" className="evo-cost-text">
                  {view.cost}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
