import type { WorldTotals } from '../../sim/summary';
import { PopulationBar } from './PopulationBar';

export function BottomBar({ totals }: { totals: WorldTotals }) {
  return (
    <footer className="game-bottombar">
      <section className="game-meter" aria-label="Kill Switch">
        <span className="game-meter-label">Kill Switch</span>
        <span className="game-meter-value">Not started</span>
      </section>
      <section className="game-meter game-meter-wide" aria-label="World population">
        <span className="game-meter-label">World population</span>
        <PopulationBar totals={totals} />
      </section>
      <section className="game-meter" aria-label="Global alarm">
        <span className="game-meter-label">Global alarm</span>
        <span className="game-meter-value">0%</span>
      </section>
    </footer>
  );
}
