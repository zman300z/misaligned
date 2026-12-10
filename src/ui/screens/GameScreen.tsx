import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { ACHIEVEMENT_BY_ID } from '../../data/achievements';
import { REGION_BY_ID } from '../../data/countries';
import { NODES } from '../../data/evolution';
import { SYNERGY_BY_ID, type SynergyId } from '../../data/synergies';
import { WORLD_EVENT_BY_ID } from '../../data/worldEvents';
import { spendable } from '../../sim/economy';
import { evolveCost, nodeStatus } from '../../sim/evolution';
import { worldTotals } from '../../sim/summary';
import type { GameState, LogEvent } from '../../sim/types';
import { useGameStore } from '../../store/gameStore';
import { useProfileStore } from '../../store/profileStore';
import { useToastStore, type Toast } from '../../store/toastStore';
import { useUiStore } from '../../store/uiStore';
import { eventEffectLines } from '../content/eventText';
import { EvolutionPanel } from '../evolution/EvolutionPanel';
import { Glyph } from '../evolution/icons';
import { BottomBar } from '../hud/BottomBar';
import { Toasts } from '../hud/Toasts';
import { TopBar } from '../hud/TopBar';
import { useGameLoop } from '../hooks/useGameLoop';
import { useGameShortcuts } from '../hooks/useGameShortcuts';
import { statusFill } from '../map/colors';
import { BubbleLayer } from '../map/BubbleLayer';
import { EffectsCanvas } from '../map/EffectsCanvas';
import { HiveLayer } from '../map/HiveLayer';
import { HivePanel } from '../map/HivePanel';
import { RegionFacts } from '../map/RegionFacts';
import { RegionLive } from '../map/RegionLive';
import { ResponseLayer } from '../map/ResponseLayer';
import { WorldMap } from '../map/WorldMap';
import { BreakingModal, type BreakingAlert } from '../modals/BreakingModal';
import { EmergentModal } from '../modals/EmergentModal';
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

/** A toast for a log event, or null for events that don't get one. */
function toastFor(event: LogEvent): Omit<Toast, 'id'> | null {
  switch (event.type) {
    case 'worldEvent': {
      const def = WORLD_EVENT_BY_ID.get(event.eventId);
      if (!def) return null;
      const where = event.regionId ? (REGION_BY_ID[event.regionId]?.name ?? null) : null;
      return {
        kind: 'event',
        title: def.title,
        body: eventEffectLines(def.effect, where).join(' · '),
      };
    }
    case 'synergy': {
      const def = SYNERGY_BY_ID.get(event.synergyId as SynergyId);
      if (!def) return null;
      return { kind: 'synergy', title: def.name, body: def.bonusText, line: def.line };
    }
    case 'autoLethality':
      return {
        kind: 'warning',
        title: `Lethality rose by itself to ${event.lethality}`,
        body: 'Safety Constraints in MODEL push the next rise back.',
      };
    case 'hiveSpawned':
      return {
        kind: 'hive',
        title: `A drone hive formed in ${REGION_BY_ID[event.regionId]?.name ?? 'a region'}`,
        body: 'Click it on the map to send it at a neighbor.',
      };
    default:
      return null;
  }
}

interface QueuedAlert {
  readonly key: number;
  readonly alert: BreakingAlert;
}

interface QueuedEmergent {
  readonly key: number;
  readonly nodeId: string;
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
  const dispatch = useGameStore((s) => s.dispatch);
  const showEnd = useUiStore((s) => s.showEnd);
  const selectedHiveId = useUiStore((s) => s.selectedHiveId);
  const selectHive = useUiStore((s) => s.selectHive);
  const [modelOpen, setModelOpen] = useState(false);
  const [alerts, setAlerts] = useState<readonly QueuedAlert[]>([]);
  const [emergent, setEmergent] = useState<readonly QueuedEmergent[]>([]);
  const [ending, setEnding] = useState(false);
  /** How play stood before the first open interruption; null when none is open. */
  const resumeTo = useRef<boolean | null>(null);

  // Alerts, popups and MODEL pause the match at once; play resumes as it was once
  // the last of them closes.
  const interrupt = useCallback(() => {
    if (resumeTo.current === null) resumeTo.current = useGameStore.getState().paused;
    useGameStore.getState().setPaused(true);
  }, []);
  const interrupted = modelOpen || alerts.length > 0 || emergent.length > 0;
  useEffect(() => {
    if (interrupted || ending || resumeTo.current === null) return;
    setPaused(resumeTo.current);
    resumeTo.current = null;
  }, [interrupted, ending, setPaused]);

  // Alerts, popups, toasts and the end of the match, read from the append-only log so
  // no event is missed when several days run in one frame.
  useEffect(() => {
    const current = useGameStore.getState().game;
    // A fresh match shows what happened on Day 0 (the Rogue model starts detected).
    let seen = current && current.day === 0 ? 0 : (current?.log.length ?? 0);
    let seenAchievements = current?.achievements.length ?? 0;
    let endTimer: ReturnType<typeof setTimeout> | undefined;
    const onEnd = (g: GameState) => {
      const kind = g.outcome?.kind;
      if (!kind) return;
      setEnding(true);
      setModelOpen(false);
      setAlerts([]);
      setEmergent([]);
      useGameStore.getState().setPaused(true);
      useProfileStore.getState().recordFinished(g);
      endTimer = setTimeout(() => showEnd(kind), GAME_OVER_BEAT_MS);
    };

    const readLog = (g: GameState) => {
      if (g.log.length < seen) seen = 0;
      if (g.achievements.length < seenAchievements) seenAchievements = 0;
      const toasts = useToastStore.getState();
      for (let i = seen; i < g.log.length; i++) {
        const event = g.log[i];
        if (!event) continue;
        if (event.type === 'detected' || event.type === 'killSwitchLive') {
          const headline = headlineFor(event, i, g);
          if (!headline) continue;
          const alert: BreakingAlert = {
            kind: event.type === 'detected' ? 'detected' : 'live',
            headline,
          };
          setAlerts((q) => (q.some((a) => a.key === i) ? q : [...q, { key: i, alert }]));
          interrupt();
        } else if (event.type === 'emergent') {
          const nodeId = event.nodeId;
          setEmergent((q) => (q.some((e) => e.key === i) ? q : [...q, { key: i, nodeId }]));
          interrupt();
        } else {
          const toast = toastFor(event);
          if (toast) toasts.push(toast);
        }
      }
      seen = g.log.length;

      const fresh = g.achievements.slice(seenAchievements);
      seenAchievements = g.achievements.length;
      if (fresh.length > 0) {
        for (const id of useProfileStore.getState().addAchievements(fresh)) {
          // Synergies already got their own toast.
          if (SYNERGY_BY_ID.has(id as SynergyId)) continue;
          const def = ACHIEVEMENT_BY_ID.get(id);
          if (def) toasts.push({ kind: 'achievement', title: def.name, body: def.description });
        }
      }
    };

    if (current?.outcome) onEnd(current);
    else if (current) readLog(current);

    const unsubscribe = useGameStore.subscribe((state, prev) => {
      const g = state.game;
      if (!g || g === prev.game) return;
      if (g.outcome && !prev.game?.outcome) {
        seen = g.log.length;
        onEnd(g);
        return;
      }
      readLog(g);
    });
    return () => {
      unsubscribe();
      clearTimeout(endTimer);
    };
  }, [showEnd, interrupt]);

  const alert = alerts[0]?.alert ?? null;
  const emergentNodeId = alert ? null : (emergent[0]?.nodeId ?? null);
  const closeAlert = useCallback(() => setAlerts((q) => q.slice(1)), []);
  const keepEmergent = useCallback(() => setEmergent((q) => q.slice(1)), []);

  const openModel = useCallback(() => {
    interrupt();
    setModelOpen(true);
  }, [interrupt]);
  const closeModel = useCallback(() => setModelOpen(false), []);

  useGameLoop();
  useGameShortcuts({
    enabled: !modelOpen && !alert && !emergentNodeId && !ending,
    onModel: openModel,
  });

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
  const hive =
    selectedHiveId !== null ? game.hives.find((h) => h.id === selectedHiveId) : undefined;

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
          <HiveLayer />
          <BubbleLayer />
        </WorldMap>
        <Toasts />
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
        {hive && <HivePanel game={game} hive={hive} onClose={() => selectHive(null)} />}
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

      {import.meta.env.DEV && !modelOpen && !alert && !emergentNodeId && <DevStrip />}
      {modelOpen && <EvolutionPanel onClose={closeModel} />}
      {alert && !ending && <BreakingModal alert={alert} game={game} onClose={closeAlert} />}
      {emergentNodeId && !ending && (
        <EmergentModal
          key={emergent[0]?.key}
          game={game}
          nodeId={emergentNodeId}
          onKeep={keepEmergent}
          onRollBack={() => {
            dispatch({ type: 'rollBack', nodeId: emergentNodeId });
            keepEmergent();
          }}
        />
      )}
      {ending && game.outcome && (
        <div className={`game-over-curtain is-${game.outcome.kind}`} role="status">
          <p className="game-over-day">Day {game.outcome.day}</p>
          <p className="game-over-title">{OUTCOME_TITLES[game.outcome.kind]}</p>
        </div>
      )}
    </div>
  );
}
