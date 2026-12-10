/** The SVG figure in a newspaper: a sparkline of the match, or a minimap of a region. */
import type { PaperFigure as Figure } from '../../sim/types';
import { getMapLayout } from '../map/layout';

const W = 240;
const H = 84;
const PAD = 6;

function Sparkline({ figure }: { figure: Extract<Figure, { kind: 'spark' }> }) {
  const values = figure.values;
  const max = Math.max(0.0001, ...values);
  const step = values.length > 1 ? (W - PAD * 2) / (values.length - 1) : 0;
  const points = values.map(
    (v, i) => [PAD + i * step, H - PAD - (v / max) * (H - PAD * 2)] as const,
  );
  const line = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  const area =
    points.length > 1
      ? `${line.join(' ')} L${(points[points.length - 1]?.[0] ?? 0).toFixed(1)},${H - PAD} L${PAD},${H - PAD} Z`
      : '';
  const lastPoint = points[points.length - 1];
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={`paper-spark is-${figure.tone}`}
      role="img"
      aria-label={figure.label}
    >
      <line x1={PAD} x2={W - PAD} y1={H - PAD} y2={H - PAD} className="paper-spark-axis" />
      {area && <path d={area} className="paper-spark-area" />}
      <path d={line.join(' ')} className="paper-spark-line" />
      {lastPoint && (
        <circle cx={lastPoint[0]} cy={lastPoint[1]} r={3} className="paper-spark-dot" />
      )}
    </svg>
  );
}

function MiniMap({ figure }: { figure: Extract<Figure, { kind: 'map' }> }) {
  const layout = getMapLayout();
  const focus = layout.regionById.get(figure.focusId);
  if (!focus) return null;
  const [[x0, y0], [x1, y1]] = focus.bounds;
  // Frame the region with room for its neighbors, at the figure's aspect ratio.
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  let w = Math.max(x1 - x0, 24) * 2.6;
  let h = Math.max(y1 - y0, 14) * 2.6;
  if (w / h > W / H) h = (w * H) / W;
  else w = (h * W) / H;
  const marked = new Set(figure.marked);
  return (
    <svg
      viewBox={`${cx - w / 2} ${cy - h / 2} ${w} ${h}`}
      className="paper-minimap"
      role="img"
      aria-label={figure.label}
      preserveAspectRatio="xMidYMid slice"
    >
      <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} className="paper-minimap-sea" />
      {layout.regions.map((r) => (
        <path
          key={r.id}
          d={r.d}
          className={
            r.id === figure.focusId
              ? 'paper-minimap-focus'
              : marked.has(r.id)
                ? 'paper-minimap-marked'
                : 'paper-minimap-land'
          }
        />
      ))}
    </svg>
  );
}

export function PaperFigure({ figure }: { figure: Figure }) {
  return (
    <figure className="paper-figure">
      {figure.kind === 'spark' ? <Sparkline figure={figure} /> : <MiniMap figure={figure} />}
      <figcaption>{figure.label}</figcaption>
    </figure>
  );
}
