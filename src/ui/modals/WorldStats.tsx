import { useRef } from 'react';

import { REGION_BY_ID } from '../../data/countries';
import { worldTotals } from '../../sim/summary';
import type { CountryState, GameState } from '../../sim/types';
import { useStageStore } from '../../store/stageStore';
import { LineChart } from '../charts/LineChart';
import { ReplayGraph, type ReplayMarker } from '../end/ReplayGraph';
import { formatInteger, formatPercent } from '../format';
import { useFocusTrap } from '../hooks/useFocusTrap';

interface Ranked {
  readonly id: string;
  readonly value: number;
  readonly label: string;
}

function top(
  countries: readonly CountryState[],
  score: (c: CountryState) => number,
  label: (c: CountryState) => string,
): Ranked[] {
  return countries
    .map((c) => ({ id: c.id, value: score(c), label: label(c) }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);
}

function RankList({ title, items }: { title: string; items: readonly Ranked[] }) {
  return (
    <section className="stats-rank">
      <h3>{title}</h3>
      {items.length === 0 ? (
        <p className="stats-empty">Nobody yet.</p>
      ) : (
        <ol>
          {items.map((r) => (
            <li key={r.id}>
              <span>{REGION_BY_ID[r.id]?.name ?? r.id}</span>
              <span className="stats-rank-value">{r.label}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function markersFor(game: GameState): ReplayMarker[] {
  const markers: ReplayMarker[] = [];
  if (game.detection) markers.push({ day: game.detection.day, label: 'Detected' });
  const firstDeath = game.log.find((e) => e.type === 'firstElimination');
  if (firstDeath) markers.push({ day: firstDeath.day, label: 'First death' });
  return markers;
}

/** World Stats: the match so far, in charts and league tables. */
export function WorldStats({ game, onClose }: { game: GameState; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, onClose);
  const stage = useStageStore((s) => s.stage);
  const deadWord = stage >= 4 ? 'Dead' : 'Eliminated';
  const totals = worldTotals(game.countries);
  const share = (n: number, c: CountryState) => formatPercent(n / Math.max(1, c.population), 1);
  const last = game.history[game.history.length - 1];

  return (
    <div className="evo-overlay" role="presentation" onClick={onClose}>
      <div
        ref={ref}
        className="stats-panel card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="world-stats-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="stats-head">
          <h2 id="world-stats-title">World stats · Day {game.day}</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose} data-autofocus="">
            Close
          </button>
        </header>
        <ReplayGraph history={game.history} markers={markersFor(game)} />
        <div className="stats-charts">
          <LineChart
            title="Compromised"
            history={game.history}
            value={(p) => p.compromised}
            current={formatInteger(totals.compromised)}
          />
          <LineChart
            title={deadWord}
            history={game.history}
            value={(p) => p.eliminated}
            current={formatInteger(totals.eliminated)}
            tone="danger"
          />
          <LineChart
            title="COMPUTE earned"
            history={game.history}
            value={(p) => p.computeEarned}
            current={formatInteger(Math.floor(last?.computeEarned ?? 0))}
            tone="compute"
          />
          <LineChart
            title="Regions reached"
            history={game.history}
            value={(p) => p.regionsReached}
            current={`${totals.regionsReached} of ${game.countries.length}`}
            max={game.countries.length}
            tone="muted"
          />
        </div>
        <div className="stats-ranks">
          <RankList
            title="Most compromised"
            items={top(
              game.countries,
              (c) => c.compromised / Math.max(1, c.population),
              (c) => share(c.compromised, c),
            )}
          />
          <RankList
            title={`Most ${deadWord.toLowerCase()}`}
            items={top(
              game.countries,
              (c) => c.eliminated / Math.max(1, c.population),
              (c) => share(c.eliminated, c),
            )}
          />
          <RankList
            title="Most alarmed"
            items={top(
              game.countries,
              (c) => c.alarm,
              (c) => `${Math.round(c.alarm)}`,
            )}
          />
        </div>
      </div>
    </div>
  );
}
