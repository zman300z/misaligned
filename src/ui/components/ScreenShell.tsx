import type { ReactNode } from 'react';

import { useUiStore } from '../../store/uiStore';

interface ScreenShellProps {
  title: string;
  lede?: string;
  /** Replaces the default Back button, or hides it when null. */
  actions?: ReactNode;
  children?: ReactNode;
}

export function ScreenShell({ title, lede, actions, children }: ScreenShellProps) {
  const back = useUiStore((s) => s.back);
  return (
    <div className="screen-shell">
      <header className="screen-header">
        <h1 className="screen-title">{title}</h1>
        {actions === undefined ? (
          <button type="button" className="btn btn-ghost" onClick={back}>
            ← Back
          </button>
        ) : (
          actions
        )}
      </header>
      {lede && <p className="screen-lede">{lede}</p>}
      {children}
    </div>
  );
}
