/** A small line chart over the match's days, in plain SVG. */
import type { HistoryPoint } from '../../sim/types';

const W = 320;
const H = 90;
const MAX_POINTS = 160;

interface LineChartProps {
  title: string;
  history: readonly HistoryPoint[];
  value: (point: HistoryPoint) => number | null;
  /** The value shown big beside the title. */
  current: string;
  /** Highest value on the scale; defaults to the largest value seen. */
  max?: number;
  tone?: 'brand' | 'danger' | 'compute' | 'muted';
}

export function LineChart({ title, history, value, current, max, tone = 'brand' }: LineChartProps) {
  const step = Math.max(1, Math.ceil(history.length / MAX_POINTS));
  const points = history.filter((_, i) => i % step === 0 || i === history.length - 1);
  const values = points.map((p) => ({ day: p.day, v: value(p) }));
  const known = values.filter((p): p is { day: number; v: number } => p.v !== null);
  const days = Math.max(1, points[points.length - 1]?.day ?? 1);
  const top = Math.max(1e-9, max ?? Math.max(...known.map((p) => p.v), 0));
  const d = known
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'}${((p.day / days) * W).toFixed(1)},${(H - (p.v / top) * (H - 4) - 2).toFixed(1)}`,
    )
    .join(' ');
  const fill =
    known.length > 1 ? `${d} L${W},${H} L${((known[0]?.day ?? 0) / days) * W},${H} Z` : '';
  return (
    <figure className={`line-chart is-${tone}`}>
      <figcaption>
        <span className="line-chart-title">{title}</span>
        <span className="line-chart-value">{current}</span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${title}: ${current}`}
      >
        {fill && <path d={fill} className="line-chart-fill" />}
        {known.length > 1 && <path d={d} className="line-chart-line" />}
      </svg>
    </figure>
  );
}
