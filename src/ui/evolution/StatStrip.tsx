/**
 * The MODEL screen's stat summary: Reach, Disruption and Lethality as bars, plus how
 * hard the Kill Switch is to build. A selected node's changes show as a preview.
 */
import type { StatBlock } from '../../data/balance';

/** Bars fill at this value; stats can run a little past it. */
const BAR_FULL = 100;

const STATS: readonly { key: keyof StatBlock; label: string }[] = [
  { key: 'reach', label: 'Reach' },
  { key: 'disruption', label: 'Disruption' },
  { key: 'lethality', label: 'Lethality' },
];

interface StatStripProps {
  stats: StatBlock;
  /** Kill Switch requirement as a multiple of the base. */
  killSwitch: number;
  preview?: { stats?: Partial<StatBlock>; killSwitch?: number } | undefined;
}

export function StatStrip({ stats, killSwitch, preview }: StatStripProps) {
  return (
    <dl className="stat-strip">
      {STATS.map(({ key, label }) => {
        const value = stats[key];
        const delta = preview?.stats?.[key] ?? 0;
        return (
          <div key={key} className={`stat-strip-item is-${key}`}>
            <dt>{label}</dt>
            <dd>
              <span className="stat-strip-value">
                {value}
                {delta !== 0 && (
                  <span className="stat-strip-delta">
                    {delta > 0 ? '+' : ''}
                    {delta}
                  </span>
                )}
              </span>
              <span className="stat-strip-bar" aria-hidden="true">
                <span
                  className="stat-strip-fill"
                  style={{ width: `${Math.min(100, (value / BAR_FULL) * 100)}%` }}
                />
                {delta > 0 && (
                  <span
                    className="stat-strip-gain"
                    style={{
                      left: `${Math.min(100, (value / BAR_FULL) * 100)}%`,
                      width: `${Math.max(0, Math.min(100 - value, delta) / BAR_FULL) * 100}%`,
                    }}
                  />
                )}
              </span>
            </dd>
          </div>
        );
      })}
      <div className="stat-strip-item is-killswitch">
        <dt>Kill Switch difficulty</dt>
        <dd>
          <span className="stat-strip-value">
            {Math.round(killSwitch * 100)}%
            {preview?.killSwitch ? (
              <span className="stat-strip-delta">+{Math.round(preview.killSwitch * 100)}%</span>
            ) : null}
          </span>
        </dd>
      </div>
    </dl>
  );
}
