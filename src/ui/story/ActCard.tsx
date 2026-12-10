/**
 * Section 1.5 and addendum: an Act opens on black. The light flickers like a dying
 * bulb, then the title types itself out. Click or press any key to move on.
 */
import { useEffect, useRef, useState } from 'react';

import { audio } from '../../audio/engine';
import type { StingerId } from '../../audio/sfx';
import { ACT_CARD_HOLD_MS, ACT_CARD_MINIMAL_MS, ACT_CARD_TYPE_MS } from '../../data/story';
import type { ActCardText } from '../../story/cards';

/** How long the dying-light flicker runs before the text, in ms. */
const FLICKER_MS = 1100;

interface ActCardProps {
  readonly card: ActCardText;
  /** Minimal story: the title alone, briefly. */
  readonly minimal: boolean;
  readonly reduceMotion: boolean;
  readonly onDone: () => void;
}

export function ActCard({ card, minimal, reduceMotion, onDone }: ActCardProps) {
  // Reduce motion: no flicker and no typing, just the whole card.
  const [phase, setPhase] = useState<'flicker' | 'type' | 'hold'>(
    reduceMotion ? 'hold' : 'flicker',
  );
  const [typed, setTyped] = useState(reduceMotion ? card.line.length : 0);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  // Each Act has its own stinger; the dying light buzzes as it flickers.
  useEffect(() => {
    audio.stinger(`act-${card.act}` as StingerId);
    if (!reduceMotion && !minimal) audio.play('buzz');
  }, [card.act, reduceMotion, minimal]);

  // Flicker, then type, then hold, then leave.
  useEffect(() => {
    if (minimal) {
      const t = setTimeout(() => doneRef.current(), ACT_CARD_MINIMAL_MS);
      return () => clearTimeout(t);
    }
    if (phase === 'flicker') {
      const t = setTimeout(() => setPhase('type'), FLICKER_MS);
      return () => clearTimeout(t);
    }
    if (phase === 'type') {
      let n = 0;
      const timer = setInterval(() => {
        n += 1;
        setTyped(n);
        if (card.line[n - 1] !== ' ') audio.play('typewriter');
        if (n >= card.line.length) {
          clearInterval(timer);
          setPhase('hold');
        }
      }, ACT_CARD_TYPE_MS);
      return () => clearInterval(timer);
    }
    const t = setTimeout(() => doneRef.current(), ACT_CARD_HOLD_MS);
    return () => clearTimeout(t);
  }, [phase, minimal, card.line]);

  // Any key moves on. Escape is kept from reaching the pause menu.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      doneRef.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const classes = [
    'act-card',
    `is-act-${card.act}`,
    `is-${phase}`,
    minimal ? 'is-minimal' : '',
    reduceMotion ? 'is-still' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={classes}
      role="dialog"
      aria-modal="true"
      aria-label={`${card.numeral}: ${card.title}`}
      data-sfx="none"
      onClick={onDone}
    >
      <div className="act-card-text">
        <p className="act-card-numeral">{card.numeral}</p>
        <h2 className="act-card-title">{card.title}</h2>
        {!minimal && (
          <p className="act-card-line" aria-label={card.line}>
            <span aria-hidden="true">{card.line.slice(0, typed)}</span>
            {phase !== 'hold' && <span className="act-card-caret" aria-hidden="true" />}
          </p>
        )}
      </div>
      <p className="act-card-skip">Click or press any key</p>
    </div>
  );
}
