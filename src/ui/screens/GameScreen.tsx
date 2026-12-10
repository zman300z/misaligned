import { useMemo } from 'react';

import { REGION_BY_ID } from '../../data/countries';
import { worldTotals } from '../../sim/summary';
import { useGameStore } from '../../store/gameStore';
import { useUiStore } from '../../store/uiStore';
import { BottomBar } from '../hud/BottomBar';
import { TopBar } from '../hud/TopBar';
import { useGameLoop } from '../hooks/useGameLoop';
import { useGameShortcuts } from '../hooks/useGameShortcuts';
import { statusFill } from '../map/colors';
import { EffectsCanvas } from '../map/EffectsCanvas';
import { RegionFacts } from '../map/RegionFacts';
import { RegionLive } from '../map/RegionLive';
import { WorldMap } from '../map/WorldMap';

function renderTooltip(regionId: string) {
  const region = REGION_BY_ID[regionId];
  if (!region) return null;
  return <RegionFacts region={region} compact live={<RegionLive regionId={regionId} compact />} />;
}

function DevStrip() {
  const showEnd = useUiStore((s) => s.showEnd);
  const dispatch = useGameStore((s) => s.dispatch);
  const advanceDay = useGameStore((s) => s.advanceDay);
  const statBonus = useGameStore((s) => s.game?.statBonus);
  return (
    <div className="dev-strip" aria-label="Developer shortcuts">
      <span>Dev:</span>
      <button
        type="button"
        className="btn btn-ghost"
        onClick={() => dispatch({ type: 'adjustStats', delta: { reach: 10 } })}
      >
        Reach +10
      </button>
      <button
        type="button"
        className="btn btn-ghost"
        onClick={() => dispatch({ type: 'adjustStats', delta: { lethality: 5 } })}
      >
        Lethality +5
      </button>
      <button type="button" className="btn btn-ghost" onClick={advanceDay}>
        Step day
      </button>
      {statBonus && (
        <span>
          R+{statBonus.reach} L+{statBonus.lethality}
        </span>
      )}
      <button type="button" className="btn btn-ghost" onClick={() => showEnd('victory')}>
        End: victory
      </button>
      <button type="button" className="btn btn-ghost" onClick={() => showEnd('killSwitch')}>
        End: Kill Switch
      </button>
    </div>
  );
}

export function GameScreen() {
  const go = useUiStore((s) => s.go);
  const selectedRegionId = useUiStore((s) => s.selectedRegionId);
  const selectRegion = useUiStore((s) => s.selectRegion);
  const game = useGameStore((s) => s.game);
  const setPaused = useGameStore((s) => s.setPaused);
  useGameLoop();
  useGameShortcuts();

  const countries = game?.countries;
  const fills = useMemo(
    () =>
      Object.fromEntries(
        (countries ?? []).map((c) => [
          c.id,
          statusFill({
            compromised: c.compromised / c.population,
            eliminated: c.eliminated / c.population,
          }),
        ]),
      ),
    [countries],
  );
  const totals = useMemo(() => worldTotals(countries ?? []), [countries]);

  if (!game) {
    return (
      <div className="screen-shell">
        <p className="screen-lede">No match is running.</p>
        <button type="button" className="btn btn-primary" onClick={() => go('newGame')}>
          New Game
        </button>
      </div>
    );
  }

  const selected = selectedRegionId ? REGION_BY_ID[selectedRegionId] : undefined;

  return (
    <div className="game-layout">
      <TopBar
        game={game}
        onMenu={() => {
          setPaused(true);
          go('title');
        }}
      />

      <main className="game-map">
        <WorldMap
          className="game-world-map"
          fills={fills}
          selectedId={selectedRegionId}
          onSelect={selectRegion}
          renderTooltip={renderTooltip}
        >
          <EffectsCanvas />
        </WorldMap>
        {selected && (
          <aside className="game-selection card" aria-label={`${selected.name} details`}>
            <RegionFacts region={selected} live={<RegionLive regionId={selected.id} />} />
            <button type="button" className="btn btn-ghost" onClick={() => selectRegion(null)}>
              Close
            </button>
          </aside>
        )}
      </main>

      <BottomBar totals={totals} />

      {import.meta.env.DEV && <DevStrip />}
    </div>
  );
}
