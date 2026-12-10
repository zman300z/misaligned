import { REGION_BY_ID } from '../../data/countries';
import { spendable } from '../../sim/economy';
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
        <span className="game-compute-label">COMPUTE</span>
      </div>
      <button type="button" className="btn" onClick={onMenu}>
        Menu
      </button>
    </header>
  );
}
