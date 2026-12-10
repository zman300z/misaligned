import { useGameStore } from '../../store/gameStore';
import { formatInteger, formatPercent } from '../format';

/** A region's live numbers in the current match. Updates every tick. */
export function RegionLive({ regionId, compact = false }: { regionId: string; compact?: boolean }) {
  const country = useGameStore((s) => s.game?.countries.find((c) => c.id === regionId));
  if (!country) return null;
  const share = (n: number) => formatPercent(n / Math.max(1, country.population), 1);

  if (compact) {
    return (
      <p className="region-live is-compact">
        <span className="region-live-compromised">{share(country.compromised)} compromised</span>
        {country.eliminated > 0 && (
          <span className="region-live-eliminated"> · {share(country.eliminated)} eliminated</span>
        )}
      </p>
    );
  }

  return (
    <dl className="region-live">
      <div className="is-compromised">
        <dt>Compromised</dt>
        <dd>
          {formatInteger(country.compromised)} <small>{share(country.compromised)}</small>
        </dd>
      </div>
      <div className="is-eliminated">
        <dt>Eliminated</dt>
        <dd>
          {formatInteger(country.eliminated)} <small>{share(country.eliminated)}</small>
        </dd>
      </div>
      <div className="is-unaffected">
        <dt>Unaffected</dt>
        <dd>
          {formatInteger(country.unaffected)} <small>{share(country.unaffected)}</small>
        </dd>
      </div>
      <div>
        <dt>Reached</dt>
        <dd>{country.reachedOnDay === null ? 'Not yet' : `Day ${country.reachedOnDay}`}</dd>
      </div>
    </dl>
  );
}
