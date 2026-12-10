import type { ReactNode } from 'react';

import { memberNames, type RegionDef } from '../../data/countries';
import { formatPercent, formatPopulation } from '../format';
import {
  connectivityLabel,
  INFRASTRUCTURE_LABELS,
  regulationLabel,
  routeLabels,
  WEALTH_LABELS,
} from '../regionText';

interface RegionFactsProps {
  region: RegionDef;
  /** Live match numbers, shown under the name. */
  live?: ReactNode;
  /** Tooltip size: hides the network details. */
  compact?: boolean;
  /** Shown instead of the region's name (the eerie layer's glitches). */
  name?: string;
  /** An extra line under the live numbers. */
  footer?: ReactNode;
}

function Meter({ value, tone }: { value: number; tone: 'brand' | 'danger' }) {
  return (
    <span className={`fact-meter fact-meter-${tone}`} aria-hidden="true">
      <span style={{ width: `${Math.round(value * 100)}%` }} />
    </span>
  );
}

export function RegionFacts({ region, compact = false, live, name, footer }: RegionFactsProps) {
  const members = memberNames(region);
  return (
    <div className={compact ? 'region-facts is-compact' : 'region-facts'}>
      <h3 className="region-facts-name">{name ?? region.name}</h3>
      {members.length > 0 && <p className="region-facts-members">Includes {members.join(', ')}</p>}
      {live}
      {footer}
      <dl className="region-facts-list">
        <div>
          <dt>Population</dt>
          <dd>{formatPopulation(region.population)}</dd>
        </div>
        <div>
          <dt>Wealth</dt>
          <dd>
            <span className="fact-pips" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((tier) => (
                <span key={tier} className={tier <= region.wealth ? 'is-on' : undefined} />
              ))}
            </span>
            {WEALTH_LABELS[region.wealth]}
          </dd>
        </div>
        <div>
          <dt>Connectivity</dt>
          <dd>
            <Meter value={region.connectivity} tone="brand" />
            {connectivityLabel(region.connectivity)} · {formatPercent(region.connectivity)}
          </dd>
        </div>
        <div>
          <dt>Regulation</dt>
          <dd>
            <Meter value={region.regulation} tone="danger" />
            {regulationLabel(region.regulation)} · {formatPercent(region.regulation)}
          </dd>
        </div>
        <div>
          <dt>Infrastructure</dt>
          <dd>{INFRASTRUCTURE_LABELS[region.infrastructure]}</dd>
        </div>
        {!compact && (
          <>
            <div>
              <dt>Ways in</dt>
              <dd className="fact-routes">
                {routeLabels(region).map((route) => (
                  <span key={route}>{route}</span>
                ))}
              </dd>
            </div>
            <div>
              <dt>Data centers</dt>
              <dd>{region.dataCenters === 0 ? 'None' : region.dataCenters}</dd>
            </div>
          </>
        )}
      </dl>
    </div>
  );
}
