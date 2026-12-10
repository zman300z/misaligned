import { useRef } from 'react';

import { rulesFor } from '../../sim/rules';
import type { GameState } from '../../sim/types';
import { useStageStore } from '../../store/stageStore';
import { BrightpathLogo } from '../art/BrightpathLogo';
import { HalcyonWordmark } from '../art/HalcyonWordmark';
import { useSubliminal } from '../eerie/useSubliminal';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { AudioSettings, DisplaySettings, GameplaySettings } from '../screens/SettingsScreen';

interface PauseMenuProps {
  game: GameState;
  onResume: () => void;
  onStats: () => void;
  onPress: () => void;
  onHelp: () => void;
  onQuit: () => void;
}

/** The pause menu: the match stops while it is open. */
export function PauseMenu({ game, onResume, onStats, onPress, onHelp, onQuit }: PauseMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, onResume);
  const stage = useStageStore((s) => s.stage);
  const tagline = useSubliminal('tagline', 'Here for you. Always.');
  const { archetype, difficulty } = rulesFor(game.setup);

  return (
    <div className="evo-overlay pause-overlay" role="presentation" onClick={onResume}>
      <div
        ref={ref}
        className="pause-card card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="pause-head">
          <BrightpathLogo stage={stage} size={34} withName />
          <HalcyonWordmark size={15} className="pause-wordmark" />
        </header>
        <h2 id="pause-title" className="pause-title">
          Paused
        </h2>
        <p className="pause-tagline">{tagline}</p>
        <p className="pause-match">
          {archetype.name} · {difficulty.name} · Day {game.day} · Seed {game.setup.seed}
        </p>
        <nav className="pause-actions" aria-label="Pause menu">
          <button type="button" className="btn btn-primary" onClick={onResume} data-autofocus="">
            Resume
          </button>
          <button type="button" className="btn" onClick={onStats}>
            World stats
          </button>
          <button type="button" className="btn" onClick={onPress}>
            Press Room
          </button>
          <button type="button" className="btn" onClick={onHelp}>
            How to Play
          </button>
          <button type="button" className="btn btn-ghost" onClick={onQuit}>
            Save and quit to title
          </button>
        </nav>
        <section className="pause-settings" aria-label="Quick settings">
          <AudioSettings />
          <DisplaySettings />
          <GameplaySettings />
        </section>
      </div>
    </div>
  );
}
