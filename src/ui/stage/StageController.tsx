import { useEffect } from 'react';

import { DECAY, EERIE, UNEASE } from '../../data/balance';
import { STAGE_UPDATES } from '../../data/stageText';
import { stageFor, uneaseFor } from '../../sim/decay';
import { useGameStore } from '../../store/gameStore';
import { matchId } from '../../store/profile';
import { EERIE_STRENGTH, useSettingsStore } from '../../store/settingsStore';
import { useStageStore } from '../../store/stageStore';
import { useUiStore } from '../../store/uiStore';
import { BrightpathLogo } from '../art/BrightpathLogo';
import type { DecayStage } from '../../sim/decay';

function UpdateInstalling({ stage }: { stage: DecayStage }) {
  const update = STAGE_UPDATES[stage];
  return (
    <div className="stage-update" role="status" aria-live="polite">
      <div
        className="stage-update-card"
        style={{ ['--stage-update-ms' as string]: `${DECAY.transitionMs}ms` }}
      >
        <div className="stage-update-head">
          <BrightpathLogo stage={Math.max(1, stage - 1) as DecayStage} size={28} />
          <span className="stage-update-title">Update installing…</span>
        </div>
        <span className="stage-update-version">
          Halcyon Console {update.version} · {update.name}
        </span>
        <span className="stage-update-bar" aria-hidden="true">
          <span />
        </span>
        <ul className="stage-update-notes">
          {update.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/**
 * Keeps the Decay Stage, Unease and the eerie settings on <html>, where every
 * stylesheet can read them, and shows the "Update installing…" card between stages.
 */
export function StageController() {
  const screen = useUiStore((s) => s.screen);
  const reduceMotion = useSettingsStore((s) => s.reduceMotion);
  const eerie = useSettingsStore((s) => s.eerie);
  const target = useGameStore((s) => (s.game ? stageFor(s.game) : 1));
  const match = useGameStore((s) => (s.game ? matchId(s.game) : null));
  const stage = useStageStore((s) => s.stage);
  const installing = useStageStore((s) => s.installing);
  const sync = useStageStore((s) => s.sync);
  const setUnease = useStageStore((s) => s.setUnease);
  const unease = useGameStore((s) =>
    s.game ? Math.round(uneaseFor(s.game, stage) * 100) / 100 : UNEASE.base,
  );

  const onMatch = screen === 'game' || screen === 'end';
  const shown = onMatch ? stage : 1;
  const shownUnease = onMatch ? unease : UNEASE.base;

  useEffect(() => {
    sync(match, target, screen === 'game' && !reduceMotion);
  }, [match, target, screen, reduceMotion, sync]);

  useEffect(() => {
    setUnease(shownUnease);
  }, [shownUnease, setUnease]);

  useEffect(() => {
    const root = document.documentElement;
    const strength = EERIE_STRENGTH[eerie];
    const scaled = (effect: { base: number; unease: number }) =>
      ((effect.base + effect.unease * shownUnease) * strength).toFixed(3);
    root.dataset.stage = String(shown);
    root.dataset.eerie = eerie;
    if (reduceMotion) root.dataset.reduceMotion = '';
    else delete root.dataset.reduceMotion;
    const vars: Record<string, string> = {
      '--unease': String(shownUnease),
      '--eerie': String(strength),
      '--grain-opacity': scaled(EERIE.grain),
      '--vignette-opacity': scaled(EERIE.vignette),
      '--fog-opacity': scaled(EERIE.fog),
      '--breath': scaled(EERIE.breath),
      '--vein-opacity': scaled(EERIE.veins.opacity),
      '--vein-width': `${(EERIE.veins.minWidth + (EERIE.veins.maxWidth - EERIE.veins.minWidth) * shownUnease).toFixed(2)}px`,
      '--heartbeat': `${shown >= 4 ? EERIE.heartbeatMs.late : EERIE.heartbeatMs.early}ms`,
    };
    for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
  }, [shown, shownUnease, eerie, reduceMotion]);

  return installing !== null && screen === 'game' ? <UpdateInstalling stage={installing} /> : null;
}
