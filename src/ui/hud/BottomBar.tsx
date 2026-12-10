import type { WorldTotals } from '../../sim/summary';
import type { GameState } from '../../sim/types';
import { AlarmMeter } from './AlarmMeter';
import { KillSwitchMeter } from './KillSwitchMeter';
import { NewsTicker } from './NewsTicker';
import { PopulationBar } from './PopulationBar';

export function BottomBar({ game, totals }: { game: GameState; totals: WorldTotals }) {
  return (
    <footer className="game-footer">
      <div className="game-bottombar">
        <KillSwitchMeter game={game} />
        <section className="game-meter game-meter-wide" aria-label="World population">
          <span className="game-meter-label">World population</span>
          <PopulationBar totals={totals} />
        </section>
        <AlarmMeter alarm={game.globalAlarm} detected={game.detection !== null} />
      </div>
      <NewsTicker game={game} />
    </footer>
  );
}
