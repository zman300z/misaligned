import { useMemo } from 'react';

import { ARCHETYPE_BY_ID } from '../../data/archetypes';
import { REGION_BY_ID, REGIONS } from '../../data/countries';
import { DIFFICULTY_BY_ID } from '../../data/difficulties';
import { useGameStore } from '../../store/gameStore';
import { makeSetup } from '../../store/newGame';
import { useSetupStore } from '../../store/setupStore';
import { useUiStore } from '../../store/uiStore';
import { MAP_COLORS } from '../map/colors';
import { RegionFacts } from '../map/RegionFacts';
import { WorldMap } from '../map/WorldMap';

const SORTED_REGIONS = [...REGIONS].sort((a, b) => a.name.localeCompare(b.name));

function renderTooltip(regionId: string) {
  const region = REGION_BY_ID[regionId];
  return region ? <RegionFacts region={region} compact /> : null;
}

export function LaunchSelectScreen() {
  const go = useUiStore((s) => s.go);
  const back = useUiStore((s) => s.back);
  const launchRegionId = useSetupStore((s) => s.launchRegionId);
  const setLaunchRegion = useSetupStore((s) => s.setLaunchRegion);
  const archetypeId = useSetupStore((s) => s.archetypeId);
  const difficultyId = useSetupStore((s) => s.difficultyId);
  const startGame = useGameStore((s) => s.startGame);
  const selectRegion = useUiStore((s) => s.selectRegion);
  const region = launchRegionId ? REGION_BY_ID[launchRegionId] : undefined;

  const fills = useMemo(
    () => (launchRegionId ? { [launchRegionId]: MAP_COLORS.teal } : {}),
    [launchRegionId],
  );

  return (
    <div className="launch-screen">
      <header className="launch-header">
        <div>
          <h1 className="screen-title">Launch Market</h1>
          <p className="screen-lede">
            Choose your launch market. Pick wisely. Some countries love new apps. Some love
            regulation.
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={back}>
          ← Back
        </button>
      </header>

      <div className="launch-body">
        <WorldMap
          className="launch-map"
          label="World map: choose a launch market"
          fills={fills}
          selectedId={launchRegionId}
          onSelect={(id) => {
            if (id) setLaunchRegion(id);
          }}
          renderTooltip={renderTooltip}
        />

        <aside className="launch-panel card" aria-label="Launch market details">
          <label className="launch-picker">
            <span>Launch market</span>
            <select
              value={launchRegionId ?? ''}
              onChange={(e) => setLaunchRegion(e.target.value || null)}
            >
              <option value="">Choose a region…</option>
              {SORTED_REGIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>

          <p className="launch-build">
            {ARCHETYPE_BY_ID.get(archetypeId)?.name} · {DIFFICULTY_BY_ID.get(difficultyId)?.name}
          </p>
          {region ? (
            <RegionFacts region={region} />
          ) : (
            <p className="launch-hint">
              Hover over the map to inspect a region. Click one to choose it as your first market.
            </p>
          )}

          <button
            type="button"
            className="btn btn-primary launch-deploy"
            disabled={!region}
            onClick={() => {
              if (!region) return;
              const draft = useSetupStore.getState();
              startGame(
                makeSetup(region.id, {
                  archetypeId: draft.archetypeId,
                  difficultyId: draft.difficultyId,
                  modelName: draft.modelName,
                  companyName: draft.companyName,
                  mods: draft.mods,
                }),
              );
              selectRegion(null);
              go('game');
            }}
          >
            {region ? `Deploy in ${region.shortName ?? region.name}` : 'Deploy'}
          </button>
        </aside>
      </div>
    </div>
  );
}
