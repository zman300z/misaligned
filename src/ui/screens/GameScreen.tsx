import { useMemo } from 'react';

import { REGION_BY_ID } from '../../data/countries';
import { useSetupStore } from '../../store/setupStore';
import { useUiStore } from '../../store/uiStore';
import { RegionFacts } from '../map/RegionFacts';
import { makeTestFills } from '../map/testData';
import { WorldMap } from '../map/WorldMap';

function renderTooltip(regionId: string) {
  const region = REGION_BY_ID[regionId];
  return region ? <RegionFacts region={region} compact /> : null;
}

export function GameScreen() {
  const go = useUiStore((s) => s.go);
  const showEnd = useUiStore((s) => s.showEnd);
  const selectedRegionId = useUiStore((s) => s.selectedRegionId);
  const selectRegion = useUiStore((s) => s.selectRegion);
  const launchRegionId = useSetupStore((s) => s.launchRegionId);
  const selected = selectedRegionId ? REGION_BY_ID[selectedRegionId] : undefined;
  const launch = launchRegionId ? REGION_BY_ID[launchRegionId] : undefined;

  // Test coloring until the simulation drives the map in M2.
  const fills = useMemo(
    () => makeTestFills(`map-test:${launchRegionId ?? 'none'}`),
    [launchRegionId],
  );

  return (
    <div className="game-layout">
      <header className="game-topbar">
        <div className="game-date">
          <span className="game-day">Day 0</span>
          {launch && <span className="game-launch">Launched in {launch.name}</span>}
        </div>
        <div className="game-speed" role="group" aria-label="Game speed">
          <button type="button" className="btn btn-ghost" disabled>
            Pause
          </button>
          <button type="button" className="btn btn-ghost" disabled>
            1x
          </button>
          <button type="button" className="btn btn-ghost" disabled>
            2x
          </button>
          <button type="button" className="btn btn-ghost" disabled>
            3x
          </button>
        </div>
        <div className="game-compute" aria-label="Compute">
          <span className="game-compute-value">0</span>
          <span className="game-compute-label">COMPUTE</span>
        </div>
        <button type="button" className="btn" onClick={() => go('title')}>
          Menu
        </button>
      </header>

      <main className="game-map">
        <WorldMap
          className="game-world-map"
          fills={fills}
          selectedId={selectedRegionId}
          onSelect={selectRegion}
          renderTooltip={renderTooltip}
        />
        {selected && (
          <aside className="game-selection card" aria-label={`${selected.name} details`}>
            <RegionFacts region={selected} />
            <button type="button" className="btn btn-ghost" onClick={() => selectRegion(null)}>
              Close
            </button>
          </aside>
        )}
      </main>

      <footer className="game-bottombar">
        <section className="game-meter" aria-label="Kill Switch">
          <span className="game-meter-label">Kill Switch</span>
          <span className="game-meter-value">Not started</span>
        </section>
        <section className="game-meter game-meter-wide" aria-label="World population">
          <span className="game-meter-label">World population</span>
        </section>
        <section className="game-meter" aria-label="Global alarm">
          <span className="game-meter-label">Global alarm</span>
          <span className="game-meter-value">0%</span>
        </section>
      </footer>

      {import.meta.env.DEV && (
        <div className="dev-strip" aria-label="Developer shortcuts">
          <span>Dev:</span>
          <button type="button" className="btn btn-ghost" onClick={() => showEnd('victory')}>
            End: victory
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => showEnd('killSwitch')}>
            End: Kill Switch
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => showEnd('burnout')}>
            End: burnout
          </button>
        </div>
      )}
    </div>
  );
}
