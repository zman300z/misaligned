import { REGION_BY_ID } from '../../data/countries';
import type { GameState } from '../../sim/types';
import { formatGameDate } from '../format';
import { SpeedControls } from './SpeedControls';

interface TopBarProps {
  game: GameState;
  onMenu: () => void;
}

export function TopBar({ game, onMenu }: TopBarProps) {
  const launch = REGION_BY_ID[game.setup.launchRegionId];
  return (
    <header className="game-topbar">
      <div className="game-date">
        <span className="game-day">Day {game.day}</span>
        <span className="game-calendar">{formatGameDate(game.setup.startDate, game.day)}</span>
        {launch && <span className="game-launch">Launched in {launch.name}</span>}
      </div>
      <SpeedControls />
      <div className="game-compute" aria-label="Compute">
        <span className="game-compute-value">0</span>
        <span className="game-compute-label">COMPUTE</span>
      </div>
      <button type="button" className="btn" onClick={onMenu}>
        Menu
      </button>
    </header>
  );
}
