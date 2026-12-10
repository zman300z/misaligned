import { REGION_BY_ID } from '../../data/countries';
import { SUBLIMINAL } from '../../data/eerieText';
import { GREETING_DAYS, GREETINGS } from '../../data/stageText';
import { spendable } from '../../sim/economy';
import { recentComputeRate, worldTotals } from '../../sim/summary';
import type { GameState } from '../../sim/types';
import { useSettingsStore } from '../../store/settingsStore';
import { useStageStore } from '../../store/stageStore';
import { BrightpathLogo } from '../art/BrightpathLogo';
import { useSubliminal } from '../eerie/useSubliminal';
import { Glyph } from '../evolution/icons';
import { formatGameDate, formatInteger } from '../format';
import { SpeedControls } from './SpeedControls';

interface TopBarProps {
  game: GameState;
  onMenu: () => void;
  onStats: () => void;
  onPress: () => void;
}

/** New users since the previous history point, per day. */
function newToday(game: GameState): number {
  const last = game.history[game.history.length - 1];
  const prev = game.history[game.history.length - 2];
  if (!last || !prev || last.day <= prev.day) return 0;
  return Math.max(0, Math.round((last.compromised - prev.compromised) / (last.day - prev.day)));
}

/** The Console's greeting: cheerful at launch, euphemistic and then cold (Section 14.3). */
function Greeting({ game }: { game: GameState }) {
  const stage = useStageStore((s) => s.stage);
  const list = GREETINGS[stage];
  const fresh = newToday(game);
  let greeting = list[Math.floor(game.day / GREETING_DAYS) % list.length] ?? list[0];
  // Day 0 has no "new users" yet: pick a line without numbers.
  if (greeting?.text.includes('{new}') && fresh < 1) {
    greeting = list.find((g) => !g.text.includes('{')) ?? greeting;
  }
  const totals = worldTotals(game.countries);
  const text = (greeting?.text ?? '')
    .replace('{new}', formatInteger(fresh))
    .replace('{users}', formatInteger(totals.compromised))
    .replace('{dead}', formatInteger(totals.eliminated))
    .replace('{living}', formatInteger(totals.unaffected + totals.compromised));
  const wrong = /\b(users|people)\b/.test(text)
    ? text.replace(/\b(users|people)\b/g, SUBLIMINAL.usersLabel.toLowerCase())
    : SUBLIMINAL.greeting;
  const shown = useSubliminal('greeting', text, wrong);
  return (
    <p className="game-greeting" data-flicker="">
      {greeting?.emoji && stage <= 2 && (
        <span className="stage-emoji" aria-hidden="true">
          {greeting.emoji}{' '}
        </span>
      )}
      {shown}
    </p>
  );
}

/** Section 13.3: the PRESS button, with how many papers are still unread. */
function PressButton({ game, onPress }: { game: GameState; onPress: () => void }) {
  const unread = game.story.papers.filter((p) => !game.story.read.includes(p.id));
  const advisory = unread.some((p) => p.kind === 'advisory');
  // Keyed on the newest paper so each arrival replays the thump.
  const newest = game.story.papers[game.story.papers.length - 1]?.id ?? 0;
  return (
    <button
      type="button"
      key={newest}
      className={advisory ? 'btn press-button is-advisory' : 'btn press-button'}
      onClick={onPress}
      aria-keyshortcuts="P"
      aria-label={`Press Room${unread.length > 0 ? `, ${unread.length} unread` : ''}`}
    >
      <Glyph name="news" size={18} />
      <span>Press</span>
      {unread.length > 0 && (
        <span className="press-button-badge" aria-hidden="true">
          {unread.length}
        </span>
      )}
    </button>
  );
}

/** Section 15.3: the mute button on the HUD. */
function MuteButton() {
  const muted = useSettingsStore((s) => s.audio.muted);
  const toggleMute = useSettingsStore((s) => s.toggleMute);
  return (
    <button
      type="button"
      className="btn btn-ghost game-mute-button"
      onClick={toggleMute}
      aria-pressed={muted}
      aria-keyshortcuts="V"
      aria-label="Mute sound"
      title={muted ? 'Sound off (V)' : 'Sound on (V)'}
    >
      <Glyph name={muted ? 'speaker-off' : 'speaker'} size={20} />
    </button>
  );
}

export function TopBar({ game, onMenu, onStats, onPress }: TopBarProps) {
  const stage = useStageStore((s) => s.stage);
  const launch = REGION_BY_ID[game.setup.launchRegionId];
  const compute = spendable(game.compute);
  // Shows that income is flowing even while the whole number sits still.
  const rate = recentComputeRate(game.history);
  const toNext = Math.min(1, Math.max(0, game.compute - compute));
  const model = game.setup.modelName || 'HALCYON';
  return (
    <header className="game-topbar">
      <div className="game-brand">
        <BrightpathLogo stage={stage} size={30} className="game-brand-logo" />
        <div className="game-brand-text">
          <span className="game-brand-name">
            {stage >= 4 ? model.toUpperCase() : `${model} Console`}
          </span>
          <Greeting game={game} />
        </div>
      </div>
      <div className="game-date" data-flicker="">
        <span className="game-day">Day {game.day}</span>
        <span className="game-calendar">{formatGameDate(game.setup.startDate, game.day)}</span>
        {launch && <span className="game-launch">Launched in {launch.name}</span>}
      </div>
      <SpeedControls />
      <div className="game-compute" data-flicker="">
        <Glyph name="chip" size={22} className="game-compute-icon" />
        {/* Keyed so each change replays the glow. */}
        <span key={compute} className="game-compute-value">
          {compute}
        </span>
        <span className="game-compute-label">
          COMPUTE
          <span className="game-compute-rate" title="COMPUTE earned per day, last 10 days">
            +{rate.toFixed(1)}/day
          </span>
        </span>
        <span className="game-compute-next" aria-hidden="true">
          <span style={{ width: `${toNext * 100}%` }} />
        </span>
      </div>
      <div className="game-topbar-actions">
        <PressButton game={game} onPress={onPress} />
        <button
          type="button"
          className="btn btn-ghost game-stats-button"
          onClick={onStats}
          aria-label="World stats"
          title="World stats"
        >
          <Glyph name="chart" size={20} />
        </button>
        <MuteButton />
        <button type="button" className="btn" onClick={onMenu} aria-keyshortcuts="Escape">
          Menu
        </button>
      </div>
    </header>
  );
}
