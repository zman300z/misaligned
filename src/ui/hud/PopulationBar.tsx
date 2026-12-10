import type { WorldTotals } from '../../sim/summary';
import { useStageStore } from '../../store/stageStore';
import { useSubliminal } from '../eerie/useSubliminal';
import { formatInteger } from '../format';

interface Segment {
  key: 'unaffected' | 'compromised' | 'eliminated';
  label: string;
  value: string;
  share: number;
}

/**
 * The world's people in three parts: unaffected, compromised and eliminated, with
 * exact numbers. From Stage 4 the last part is simply called "Dead" (addendum section 2).
 */
export function PopulationBar({ totals }: { totals: WorldTotals }) {
  const stage = useStageStore((s) => s.stage);
  const unaffected = formatInteger(totals.unaffected);
  // The eerie layer: for a few frames the living read as all zeros, users as subjects.
  const unaffectedShown = useSubliminal('population', unaffected, unaffected.replace(/\d/g, '0'));
  const compromisedLabel = useSubliminal('usersLabel', 'Compromised');
  const total = Math.max(1, totals.population);
  const segments: Segment[] = [
    {
      key: 'unaffected',
      label: 'Unaffected',
      value: unaffectedShown,
      share: totals.unaffected / total,
    },
    {
      key: 'compromised',
      label: compromisedLabel,
      value: formatInteger(totals.compromised),
      share: totals.compromised / total,
    },
    {
      key: 'eliminated',
      label: stage >= 4 ? 'Dead' : 'Eliminated',
      value: formatInteger(totals.eliminated),
      share: totals.eliminated / total,
    },
  ];

  return (
    <div className="population">
      <div className="population-bar" aria-hidden="true">
        {segments.map((s) =>
          s.share > 0 ? (
            <span
              key={s.key}
              className={`population-segment is-${s.key}`}
              style={{ flexGrow: s.share }}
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
            <dd>{s.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
