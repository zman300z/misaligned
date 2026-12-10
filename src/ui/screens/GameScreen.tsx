import { useCallback, useMemo, useRef, useState } from 'react';

import { REGION_BY_ID } from '../../data/countries';
import { NODES } from '../../data/evolution';
import { spendable } from '../../sim/economy';
import { evolveCost, nodeStatus } from '../../sim/evolution';
import { worldTotals } from '../../sim/summary';
import type { GameState } from '../../sim/types';
import { useGameStore } from '../../store/gameStore';
import { useUiStore } from '../../store/uiStore';
import { EvolutionPanel } from '../evolution/EvolutionPanel';
import { Glyph } from '../evolution/icons';
import { BottomBar } from '../hud/BottomBar';
import { TopBar } from '../hud/TopBar';
import { useGameLoop } from '../hooks/useGameLoop';
import { useGameShortcuts } from '../hooks/useGameShortcuts';
import { statusFill } from '../map/colors';
import { BubbleLayer } from '../map/BubbleLayer';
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
      <button
        type="button"
        className="btn btn-ghost"
        onClick={() => dispatch({ type: 'grantCompute', amount: 10 })}
      >
        +10 COMPUTE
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

/** Nodes the player could evolve right now. */
function affordableCount(game: GameState): number {
  const have = spendable(game.compute);
  return NODES.filter((n) => nodeStatus(game, n) === 'available' && evolveCost(game, n) <= have)
    .length;
}

export function GameScreen() {
  const go = useUiStore((s) => s.go);
  const selectedRegionId = useUiStore((s) => s.selectedRegionId);
  const selectRegion = useUiStore((s) => s.selectRegion);
  const game = useGameStore((s) => s.game);
  const setPaused = useGameStore((s) => s.setPaused);
  const [modelOpen, setModelOpen] = useState(false);
  const wasPaused = useRef(false);

  // The match pauses while MODEL is open and resumes as it was.
  const openModel = useCallback(() => {
    wasPaused.current = useGameStore.getState().paused;
    setPaused(true);
    setModelOpen(true);
  }, [setPaused]);
  const closeModel = useCallback(() => {
    setModelOpen(false);
    setPaused(wasPaused.current);
  }, [setPaused]);

  useGameLoop();
  useGameShortcuts({ enabled: !modelOpen, onModel: openModel });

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
  // Cheap enough to recount on every render: about 50 small checks.
  const affordable = game ? affordableCount(game) : 0;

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
          <BubbleLayer />
        </WorldMap>
        <button
          type="button"
          className="model-button"
          onClick={openModel}
          aria-keyshortcuts="M"
          aria-label={`MODEL: evolve your AI${
            affordable > 0 ? `, ${affordable} node${affordable === 1 ? '' : 's'} affordable` : ''
          }`}
        >
          <Glyph name="chip" size={22} />
          <span>MODEL</span>
          {affordable > 0 && (
            <span className="model-button-badge" aria-hidden="true">
              {affordable}
            </span>
          )}
        </button>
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

      {import.meta.env.DEV && !modelOpen && <DevStrip />}
      {modelOpen && <EvolutionPanel onClose={closeModel} />}
    </div>
  );
}
