/**
 * Small notices in the corner of the map: achievements, synergies, world events and
 * hives. Each leaves by itself after a few seconds; none pauses the match.
 */
import { useEffect } from 'react';

import { useToastStore, type Toast } from '../../store/toastStore';
import { Glyph } from '../evolution/icons';
import type { IconName } from '../../data/evolution';

/** How long a toast stays, in real time. */
const TOAST_MS = 6500;

const KIND_LABELS: Readonly<Record<Toast['kind'], string>> = {
  achievement: 'Achievement',
  synergy: 'Synergy discovered',
  event: 'World event',
  hive: 'Swarm',
  warning: 'Warning',
  advisory: 'ADVISORY edition',
};

const KIND_ICONS: Readonly<Record<Toast['kind'], IconName>> = {
  achievement: 'sparkle',
  synergy: 'loop',
  event: 'globe',
  hive: 'drone',
  warning: 'bolt',
  advisory: 'news',
};

function ToastCard({ toast }: { toast: Toast }) {
  const dismiss = useToastStore((s) => s.dismiss);
  useEffect(() => {
    const timer = setTimeout(() => dismiss(toast.id), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast.id, dismiss]);

  return (
    <li className={`toast is-${toast.kind}`}>
      <span className="toast-icon" aria-hidden="true">
        <Glyph name={KIND_ICONS[toast.kind]} size={18} />
      </span>
      <div className="toast-text">
        <p className="toast-kind">{KIND_LABELS[toast.kind]}</p>
        <p className="toast-title">{toast.title}</p>
        {toast.body && <p className="toast-body">{toast.body}</p>}
        {toast.line && <p className="toast-line">“{toast.line}”</p>}
      </div>
      <button
        type="button"
        className="toast-close"
        aria-label={`Dismiss: ${toast.title}`}
        onClick={() => dismiss(toast.id)}
      >
        ×
      </button>
    </li>
  );
}

export function Toasts() {
  const toasts = useToastStore((s) => s.toasts);
  return (
    <ol className="toasts" aria-live="polite" aria-label="Notices">
      {toasts.map((t) => (
        <ToastCard key={t.id} toast={t} />
      ))}
    </ol>
  );
}
