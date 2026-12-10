/**
 * Section 4.9: the end of a match. Victory shows the score and medal; both defeats
 * show what went wrong. Every ending gets the replay graph, the numbers and the
 * headlines that told the story.
 */
import { ACHIEVEMENT_BY_ID } from '../../data/achievements';
import { ARCHETYPE_BY_ID } from '../../data/archetypes';
import { MOD_BY_ID } from '../../data/mods';
import { useGameStore } from '../../store/gameStore';
import { matchId } from '../../store/profile';
import { useProfileStore } from '../../store/profileStore';
import { useUiStore } from '../../store/uiStore';
import { matchReport, OUTCOME_TITLES, type MatchReport } from '../end/matchReport';
import { ReplayGraph, type ReplayMarker } from '../end/ReplayGraph';
import { formatGameDate, formatInteger } from '../format';
import type { GameState } from '../../sim/types';
import { AchievementBadge } from '../art/AchievementBadge';
import { ArchetypeEmblem } from '../art/ArchetypeEmblem';

const MEDAL_NAMES = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', platinum: 'Platinum' };

function markersFor(game: GameState): ReplayMarker[] {
  const markers: ReplayMarker[] = [];
  if (game.detection) markers.push({ day: game.detection.day, label: 'Detected' });
  if (game.killSwitchLiveDay !== null)
    markers.push({ day: game.killSwitchLiveDay, label: 'Kill Switch live' });
  return markers;
}

function ScoreCard({ report }: { report: MatchReport }) {
  const score = report.score;
  if (!score) return null;
  const rows: [string, number][] = [
    ['Win', score.base],
    ['Speed', score.speed],
    ['Kill Switch kept low', score.killSwitch],
    ['COMPUTE efficiency', score.efficiency],
  ];
  return (
    <section className={`end-score card is-${score.medal}`} aria-label="Score">
      <div className="end-medal" aria-hidden="true">
        <svg viewBox="0 0 64 64" width="64" height="64">
          <circle cx="32" cy="36" r="22" className="end-medal-disc" />
          <circle cx="32" cy="36" r="15" className="end-medal-ring" />
          <path d="M20 4 L32 16 L44 4" className="end-medal-ribbon" />
        </svg>
      </div>
      <div>
        <p className="end-score-medal">{MEDAL_NAMES[score.medal]}</p>
        <p className="end-score-total">{formatInteger(score.total)}</p>
      </div>
      <dl className="end-score-rows">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>+{formatInteger(value)}</dd>
          </div>
        ))}
        {score.multiplier !== 1 && (
          <div>
            <dt>Difficulty</dt>
            <dd>×{score.multiplier}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}

/** What this match unlocked: archetypes, a mod and achievements. */
function UnlockNotices({ game }: { game: GameState }) {
  const lastMatch = useProfileStore((s) => s.profile.lastMatch);
  const unlocks = useProfileStore((s) => s.lastUnlocks);
  if (lastMatch !== matchId(game)) return null;
  const items = [
    ...unlocks.archetypes.map((id) => ({
      key: `a-${id}`,
      kind: 'New archetype',
      name: ARCHETYPE_BY_ID.get(id)?.name ?? id,
      art: <ArchetypeEmblem id={id} size={28} />,
    })),
    ...unlocks.mods.map((id) => ({
      key: `m-${id}`,
      kind: 'New mod',
      name: MOD_BY_ID.get(id)?.name ?? id,
      art: null,
    })),
    ...unlocks.achievements.map((id) => ({
      key: `c-${id}`,
      kind: 'Achievement',
      name: ACHIEVEMENT_BY_ID.get(id)?.name ?? id,
      art: <AchievementBadge id={id} earned size={28} />,
    })),
  ];
  if (items.length === 0) return null;
  return (
    <section className="end-unlocks card" aria-labelledby="end-unlocks-title">
      <h2 id="end-unlocks-title" className="end-section-title">
        Unlocked
      </h2>
      <ul>
        {items.map((item) => (
          <li key={item.key}>
            {item.art}
            <span className="end-unlock-kind">{item.kind}</span> {item.name}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Report({ game, report }: { game: GameState; report: MatchReport }) {
  return (
    <div className={`end-report is-${report.kind}`}>
      <p className="end-dateline">
        Day {report.day} · {formatGameDate(game.setup.startDate, report.day)} ·{' '}
        {game.setup.modelName} by {game.setup.companyName}
      </p>
      <p className="end-verdict">{report.verdict}</p>

      <div className="end-grid">
        <div className="end-main">
          <ReplayGraph history={game.history} markers={markersFor(game)} />
          {report.headlines.length > 0 && (
            <section className="end-headlines" aria-label="Headlines">
              {report.headlines.map((h) => (
                <article key={h.key} className="end-headline">
                  <span className="end-headline-day">Day {h.day}</span>
                  <h3>{h.text}</h3>
                </article>
              ))}
            </section>
          )}
        </div>
        <aside className="end-side">
          <ScoreCard report={report} />
          <UnlockNotices game={game} />
          {report.tips.length > 0 && (
            <section className="end-tips card" aria-labelledby="end-tips-title">
              <h2 id="end-tips-title" className="end-section-title">
                What went wrong
              </h2>
              <ul>
                {report.tips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </section>
          )}
          <section className="end-stats card" aria-label="Match summary">
            <dl>
              {report.stats.map((s) => (
                <div key={s.label}>
                  <dt>{s.label}</dt>
                  <dd>{s.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}

export function EndScreen() {
  const outcome = useUiStore((s) => s.outcome);
  const go = useUiStore((s) => s.go);
  const game = useGameStore((s) => s.game);
  const report = game ? matchReport(game) : null;
  const title = report?.title ?? (outcome ? OUTCOME_TITLES[outcome] : 'MATCH OVER');

  return (
    <div className={`screen-shell end-screen is-${report?.kind ?? outcome ?? 'over'}`}>
      <header className="screen-header end-header">
        <h1 className="screen-title end-title">{title}</h1>
        <div className="row">
          <button type="button" className="btn btn-primary" onClick={() => go('newGame')}>
            Play Again
          </button>
          <button type="button" className="btn" onClick={() => go('title')}>
            Main Menu
          </button>
        </div>
      </header>
      {game && report && <Report game={game} report={report} />}
    </div>
  );
}
