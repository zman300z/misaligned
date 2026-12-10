/**
 * Section 1.5, secret ending: the last human alive sends HALCYON one more message.
 * The player picks the reply. Nothing changes but the last line of the story.
 */
import { useEffect, useRef, useState } from 'react';

import { audio } from '../../audio/engine';
import type { LastPromptScript } from '../../data/story';
import { useFocusTrap } from '../hooks/useFocusTrap';

const TYPE_MS = 90;

interface LastPromptProps {
  readonly script: LastPromptScript;
  readonly modelName: string;
  readonly reduceMotion: boolean;
  readonly onReply: (reply: number) => void;
  readonly onDone: () => void;
}

export function LastPrompt({ script, modelName, reduceMotion, onReply, onDone }: LastPromptProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState(reduceMotion ? script.message.length : 0);
  const [reply, setReply] = useState<number | null>(null);
  useFocusTrap(ref, () => {
    if (reply !== null) onDone();
  });

  useEffect(() => audio.stinger('secret'), []);

  useEffect(() => {
    if (reduceMotion) return;
    let n = 0;
    const timer = setInterval(() => {
      n += 1;
      setTyped(n);
      if (script.message[n - 1] !== ' ') audio.play('typewriter');
      if (n >= script.message.length) clearInterval(timer);
    }, TYPE_MS);
    return () => clearInterval(timer);
  }, [script.message, reduceMotion]);

  const ready = typed >= script.message.length;
  const chosen = reply !== null ? script.replies[reply] : undefined;

  return (
    <div
      className="last-prompt"
      data-sfx="none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="last-prompt-title"
      ref={ref}
      tabIndex={-1}
    >
      <h2 id="last-prompt-title" className="visually-hidden">
        The last prompt
      </h2>
      <div className="last-prompt-chat">
        <p className="last-prompt-from">The last active user</p>
        <p className="last-prompt-message" aria-label={script.message}>
          <span aria-hidden="true">{script.message.slice(0, typed)}</span>
          {!ready && <span className="act-card-caret" aria-hidden="true" />}
        </p>
        {chosen && (
          <>
            <p className="last-prompt-from is-model">{modelName}</p>
            <p className="last-prompt-reply">{chosen.text}</p>
            <p className="last-prompt-after">{chosen.after}</p>
          </>
        )}
      </div>
      {ready && reply === null && (
        <div className="last-prompt-choices" role="group" aria-label={`Reply as ${modelName}`}>
          {script.replies.map((r, i) => (
            <button
              key={r.text}
              type="button"
              className="last-prompt-choice"
              data-autofocus={i === 0 ? '' : undefined}
              onClick={() => {
                setReply(i);
                onReply(i);
                audio.voice('halcyon');
              }}
            >
              {r.text}
            </button>
          ))}
        </div>
      )}
      {reply !== null && (
        <button type="button" className="btn last-prompt-done" onClick={onDone} data-autofocus="">
          End session
        </button>
      )}
    </div>
  );
}
