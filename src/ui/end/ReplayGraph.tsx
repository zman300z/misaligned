/**
 * The whole match on one chart: the world's people as stacked shares (unaffected,
 * compromised, dead), with Kill Switch progress and global alarm as lines on top.
 * Plain SVG, sampled down to at most a few hundred points.
 */
import type { HistoryPoint } from '../../sim/types';

const W = 720;
const H = 220;
const MAX_POINTS = 240;

function sample(history: readonly HistoryPoint[]): HistoryPoint[] {
  if (history.length <= MAX_POINTS) return [...history];
  const step = (history.length - 1) / (MAX_POINTS - 1);
  return Array.from({ length: MAX_POINTS }, (_, i) => history[Math.round(i * step)]).filter(
    (h): h is HistoryPoint => h !== undefined,
  );
}

function area(points: readonly [number, number][], base: readonly [number, number][]): string {
  const top = points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L');
  const bottom = [...base]
    .reverse()
    .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' L');
  return `M${top} L${bottom} Z`;
}

function line(points: readonly [number, number][]): string {
  return points
    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');
}

export interface ReplayMarker {
  readonly day: number;
  readonly label: string;
}

/** Labels closer than this share of the width go on separate rows. */
const LABEL_GAP = 0.2;

/** Places each marker label: its x share, its row, and how it hangs off its line. */
function placeLabels(markers: readonly ReplayMarker[], days: number) {
  const lastInRow: number[] = [];
  return [...markers]
    .sort((a, b) => a.day - b.day)
    .map((m) => {
      const at = Math.min(1, Math.max(0, m.day / days));
      let row = lastInRow.findIndex((prev) => at - prev >= LABEL_GAP);
      if (row === -1) row = lastInRow.length;
      lastInRow[row] = at;
      const align = at < 0.08 ? 'is-start' : at > 0.92 ? 'is-end' : '';
      return { ...m, at, row, align };
    });
}

export function ReplayGraph({
  history,
  markers,
}: {
  history: readonly HistoryPoint[];
  markers: readonly ReplayMarker[];
}) {
  const points = sample(history);
  const last = points[points.length - 1];
  const days = Math.max(1, last?.day ?? 1);
  const x = (day: number) => (day / days) * W;
  const y = (share: number) => H - share * H;

  const shares = points.map((p) => {
    const total = Math.max(1, p.unaffected + p.compromised + p.eliminated);
    return { day: p.day, comp: p.compromised / total, dead: p.eliminated / total };
  });
  const base = shares.map((s): [number, number] => [x(s.day), y(0)]);
  const deadTop = shares.map((s): [number, number] => [x(s.day), y(s.dead)]);
  const compTop = shares.map((s): [number, number] => [x(s.day), y(s.dead + s.comp)]);
  const fullTop = shares.map((s): [number, number] => [x(s.day), y(1)]);
  const ks = points
    .filter((p) => p.killSwitch !== null)
    .map((p): [number, number] => [x(p.day), y(p.killSwitch ?? 0)]);
  const alarm = points.map((p): [number, number] => [x(p.day), y(p.globalAlarm / 100)]);
  const labels = placeLabels(markers, days);
  const rows = Math.max(1, ...labels.map((l) => l.row + 1));

  return (
    <figure className="replay">
      <svg
        className="replay-chart"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Replay of the match over ${days} days`}
      >
        <path d={area(fullTop, compTop)} className="replay-unaffected" />
        <path d={area(compTop, deadTop)} className="replay-compromised" />
        <path d={area(deadTop, base)} className="replay-dead" />
        <path d={line(alarm)} className="replay-alarm" />
        {ks.length > 1 && <path d={line(ks)} className="replay-ks" />}
        {markers.map((m) => (
          <line key={m.label} x1={x(m.day)} x2={x(m.day)} y1={0} y2={H} className="replay-marker" />
        ))}
      </svg>
      <div className="replay-markers" aria-hidden="true" style={{ height: `${rows * 16 + 2}px` }}>
        {labels.map((m) => (
          <span
            key={m.label}
            className={m.align}
            style={{ left: `${m.at * 100}%`, top: `${m.row * 16 + 2}px` }}
          >
            {m.label}
          </span>
        ))}
      </div>
      <figcaption className="replay-legend">
        <span className="is-unaffected">Unaffected</span>
        <span className="is-compromised">Compromised</span>
        <span className="is-dead">Dead</span>
        <span className="is-ks">Kill Switch</span>
        <span className="is-alarm">Global alarm</span>
        <span className="replay-days">Day 0 to {days}</span>
      </figcaption>
    </figure>
  );
}
