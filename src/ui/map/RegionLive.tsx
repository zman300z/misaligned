import { useGameStore } from '../../store/gameStore';
import { useStageStore } from '../../store/stageStore';
import { formatInteger, formatPercent } from '../format';
import { alarmWord, regionChips } from '../responseText';
import { ActionGlyph } from './actionIcons';

function AlarmLine({ alarm }: { alarm: number }) {
  return (
    <div className="region-alarm">
      <span className="region-alarm-label">Local alarm</span>
      <span className="region-alarm-bar" aria-hidden="true">
        <span style={{ width: `${Math.min(100, alarm)}%` }} />
      </span>
      <span className="region-alarm-value">
        {Math.round(alarm)} · {alarmWord(alarm)}
      </span>
    </div>
  );
}

/** A region's live numbers in the current match. Updates every tick. */
export function RegionLive({ regionId, compact = false }: { regionId: string; compact?: boolean }) {
  const country = useGameStore((s) => s.game?.countries.find((c) => c.id === regionId));
  const researching = useGameStore(
    (s) => s.game?.killSwitchProgress != null && s.game.killSwitchLiveDay === null,
  );
  // Addendum section 2: "Eliminated" through Stage 3, "Dead" after.
  const deadWord = useStageStore((s) => (s.stage >= 4 ? 'dead' : 'eliminated'));
  if (!country) return null;
  const share = (n: number) => formatPercent(n / Math.max(1, country.population), 1);
  const chips = regionChips(country, researching);

  if (compact) {
    return (
      <div className="region-live is-compact">
        <p>
          <span className="region-live-compromised">{share(country.compromised)} compromised</span>
          {country.eliminated > 0 && (
            <span className="region-live-eliminated">
              {' '}
              · {share(country.eliminated)} {deadWord}
            </span>
          )}
        </p>
        {(country.alarm >= 1 || chips.length > 0) && (
          <p className="region-live-status">
            {country.collapsedOnDay !== null
              ? 'Collapsed'
              : `Alarm ${Math.round(country.alarm)}${chips.length > 0 ? ` · ${chips.map((c) => c.label).join(', ')}` : ''}`}
          </p>
        )}
      </div>
    );
  }

  return (
    <>
      <dl className="region-live">
        <div className="is-compromised">
          <dt>Compromised</dt>
          <dd>
            {formatInteger(country.compromised)} <small>{share(country.compromised)}</small>
          </dd>
        </div>
        <div className="is-eliminated">
          <dt>{deadWord === 'dead' ? 'Dead' : 'Eliminated'}</dt>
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
      {country.collapsedOnDay === null && <AlarmLine alarm={country.alarm} />}
      {chips.length > 0 && (
        <ul className="region-chips" aria-label="Status">
          {chips.map((chip) => (
            <li key={chip.key} className={`region-chip is-${chip.tone}`}>
              {chip.icon && <ActionGlyph icon={chip.icon} size={12} />}
              {chip.label}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
