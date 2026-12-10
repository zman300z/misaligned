import type { WorldTotals } from '../../sim/summary';
import { formatInteger } from '../format';

interface Segment {
  key: 'unaffected' | 'compromised' | 'eliminated';
  label: string;
  value: number;
}

/** The world's people in three parts: unaffected, compromised and eliminated, with exact numbers. */
export function PopulationBar({ totals }: { totals: WorldTotals }) {
  const segments: Segment[] = [
    { key: 'unaffected', label: 'Unaffected', value: totals.unaffected },
    { key: 'compromised', label: 'Compromised', value: totals.compromised },
    { key: 'eliminated', label: 'Eliminated', value: totals.eliminated },
  ];
  const total = Math.max(1, totals.population);

  return (
    <div className="population">
      <div className="population-bar" aria-hidden="true">
        {segments.map((s) =>
          s.value > 0 ? (
            <span
              key={s.key}
              className={`population-segment is-${s.key}`}
              style={{ flexGrow: s.value / total }}
            />
          ) : null,
        )}
      </div>
      <dl className="population-legend">
        {segments.map((s) => (
          <div key={s.key} className={`population-item is-${s.key}`}>
            <dt>
              <span className="population-swatch" aria-hidden="true" />
              {s.label}
            </dt>
            <dd>{formatInteger(s.value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
