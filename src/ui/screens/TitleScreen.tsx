import { useEffect, useState } from 'react';

import { hasAutosave } from '../../store/persistence';
import { useUiStore } from '../../store/uiStore';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { BrightpathLogo } from '../art/BrightpathLogo';
import { HalcyonWordmark } from '../art/HalcyonWordmark';

const TITLE = 'MISALIGNED';
const GLITCH_EVERY_MS = 3400;
const GLITCH_FOR_MS = 160;

export function TitleScreen() {
  const go = useUiStore((s) => s.go);
  const openProfile = useUiStore((s) => s.openProfile);
  const reduceMotion = useReduceMotion();
  const [glitchIndex, setGlitchIndex] = useState<number | null>(null);
  const [canContinue] = useState(hasAutosave);

  // One letter occasionally glitches. UI-only randomness; the sim has its own seeded RNG.
  useEffect(() => {
    if (reduceMotion) return;
    let clear: ReturnType<typeof setTimeout> | undefined;
    const timer = setInterval(() => {
      setGlitchIndex(Math.floor(Math.random() * TITLE.length));
      clear = setTimeout(() => setGlitchIndex(null), GLITCH_FOR_MS);
    }, GLITCH_EVERY_MS);
    return () => {
      clearInterval(timer);
      if (clear) clearTimeout(clear);
    };
  }, [reduceMotion]);

  return (
    <div className="title-screen dotted-ocean">
      <div className="title-card">
        <BrightpathLogo stage={1} size={36} withName className="title-company" />
        <h1 className="title-wordmark" aria-label={TITLE}>
          {TITLE.split('').map((letter, i) => (
            <span
              key={i}
              aria-hidden="true"
              className={i === glitchIndex ? 'title-letter is-glitching' : 'title-letter'}
            >
              {letter}
            </span>
          ))}
        </h1>
        <p className="title-subtitle">It was supposed to help.</p>
        <p className="title-product">
          <HalcyonWordmark size={13} /> <span aria-hidden="true">·</span> Here for you. Always.
        </p>

        <nav className="title-menu" aria-label="Main menu">
          {canContinue && (
            <button type="button" className="btn btn-primary" onClick={() => go('game')}>
              Continue
            </button>
          )}
          <button
            type="button"
            className={canContinue ? 'btn' : 'btn btn-primary'}
            onClick={() => go('newGame')}
          >
            New Game
          </button>
          <button type="button" className="btn" onClick={() => openProfile('unlocks')}>
            Archetypes &amp; Unlocks
          </button>
          <button type="button" className="btn" onClick={() => openProfile('stats')}>
            Stats
          </button>
          <button type="button" className="btn" onClick={() => go('settings')}>
            Settings
          </button>
          <button type="button" className="btn" onClick={() => go('howToPlay')}>
            How to Play
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => go('credits')}>
            Credits
          </button>
        </nav>

        <p className="title-quit-hint">
          To quit, close this tab. HALCYON will keep your seat warm.
        </p>
      </div>
    </div>
  );
}
