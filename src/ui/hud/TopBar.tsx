import { REGION_BY_ID } from '../../data/countries';
import { spendable } from '../../sim/economy';
import { recentComputeRate } from '../../sim/summary';
import type { GameState } from '../../sim/types';
import { Glyph } from '../evolution/icons';
import { formatGameDate } from '../format';
import { SpeedControls } from './SpeedControls';

interface TopBarProps {
  game: GameState;
  onMenu: () => void;
}

export function TopBar({ game, onMenu }: TopBarProps) {
  const launch = REGION_BY_ID[game.setup.launchRegionId];
  const compute = spendable(game.compute);
  // Shows that income is flowing even while the whole number sits still.
  const rate = recentComputeRate(game.history);
  const toNext = Math.min(1, Math.max(0, game.compute - compute));
  return (
    <header className="game-topbar">
      <div className="game-date">
        <span className="game-day">Day {game.day}</span>
        <span className="game-calendar">{formatGameDate(game.setup.startDate, game.day)}</span>
        {launch && <span className="game-launch">Launched in {launch.name}</span>}
      </div>
      <SpeedControls />
      <div className="game-compute">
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
      <button type="button" className="btn" onClick={onMenu}>
        Menu
      </button>
    </header>
  );
}
