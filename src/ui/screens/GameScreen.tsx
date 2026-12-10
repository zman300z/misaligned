import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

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
import { ResponseLayer } from '../map/ResponseLayer';
import { WorldMap } from '../map/WorldMap';
import { BreakingModal, type BreakingAlert } from '../modals/BreakingModal';
import { headlineFor } from '../news/headlines';
import { OUTCOME_TITLES } from '../end/matchReport';

/** How long the map lingers after the match ends, before the end screen. */
const GAME_OVER_BEAT_MS = 2200;

function renderTooltip(regionId: string) {
  const region = REGION_BY_ID[regionId];
  if (!region) return null;
  return <RegionFacts region={region} compact live={<RegionLive regionId={regionId} compact />} />;
}

function DevStrip() {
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
      <button
        type="button"
        className="btn btn-ghost"
        onClick={() => dispatch({ type: 'adjustAlarm', amount: 20 })}
      >
        Alarm +20
      </button>
      <button
        type="button"
        className="btn btn-ghost"
        onClick={() => dispatch({ type: 'adjustKillSwitch', amount: 0.25 })}
      >
        Kill Switch +25%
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
  const showEnd = useUiStore((s) => s.showEnd);
  const [modelOpen, setModelOpen] = useState(false);
  const [alert, setAlert] = useState<BreakingAlert | null>(null);
  const [ending, setEnding] = useState(false);
  const wasPaused = useRef(false);
  const alertWasPaused = useRef(false);
  const alertOpen = useRef(false);

  // BREAKING alerts and the end of the match, read from the append-only log so no
  // event is missed when several days run in one frame.
  useEffect(() => {
    let seen = useGameStore.getState().game?.log.length ?? 0;
    let endTimer: ReturnType<typeof setTimeout> | undefined;
    const onEnd = (kind: NonNullable<GameState['outcome']>['kind']) => {
      setEnding(true);
      useGameStore.getState().setPaused(true);
      endTimer = setTimeout(() => showEnd(kind), GAME_OVER_BEAT_MS);
    };
    const current = useGameStore.getState().game;
    if (current?.outcome) onEnd(current.outcome.kind);

    const unsubscribe = useGameStore.subscribe((state, prev) => {
      const g = state.game;
      if (!g || g === prev.game) return;
      if (g.log.length < seen) seen = 0;
      if (g.outcome && !prev.game?.outcome) {
        seen = g.log.length;
        alertOpen.current = false;
        setAlert(null);
        onEnd(g.outcome.kind);
        return;
      }
      for (let i = seen; i < g.log.length; i++) {
        const event = g.log[i];
        if (event?.type !== 'detected' && event?.type !== 'killSwitchLive') continue;
        const headline = headlineFor(event, i, g);
        if (!headline) continue;
        // Remember how play stood before the first alert; a second one keeps that.
        if (!alertOpen.current) alertWasPaused.current = useGameStore.getState().paused;
        alertOpen.current = true;
        setAlert({ kind: event.type === 'detected' ? 'detected' : 'live', headline });
        useGameStore.getState().setPaused(true);
      }
      seen = g.log.length;
    });
    return () => {
      unsubscribe();
      clearTimeout(endTimer);
    };
  }, [showEnd]);

  const closeAlert = useCallback(() => {
    alertOpen.current = false;
    setAlert(null);
    setPaused(alertWasPaused.current);
  }, [setPaused]);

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
  useGameShortcuts({ enabled: !modelOpen && !alert && !ending, onModel: openModel });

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
  const collapsedKey = (countries ?? [])
    .filter((c) => c.collapsedOnDay !== null)
    .map((c) => c.id)
    .join(',');
  const staticIds = useMemo(() => (collapsedKey ? collapsedKey.split(',') : []), [collapsedKey]);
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
          staticIds={staticIds}
        >
          <ResponseLayer />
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

      <BottomBar game={game} totals={totals} />

      {import.meta.env.DEV && !modelOpen && !alert && <DevStrip />}
      {modelOpen && <EvolutionPanel onClose={closeModel} />}
      {alert && !ending && <BreakingModal alert={alert} game={game} onClose={closeAlert} />}
      {ending && game.outcome && (
        <div className={`game-over-curtain is-${game.outcome.kind}`} role="status">
          <p className="game-over-day">Day {game.outcome.day}</p>
          <p className="game-over-title">{OUTCOME_TITLES[game.outcome.kind]}</p>
        </div>
      )}
    </div>
  );
}
