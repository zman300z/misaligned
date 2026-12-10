/**
 * Section 13.3: the Press Room. A stack of papers, newest on top, and the one you
 * picked laid out beside it. The end screen opens the same room as an archive,
 * oldest first: the history of the end of the world.
 */
import { useEffect, useRef, useState } from 'react';

import type { Paper } from '../../sim/types';
import { useGameStore } from '../../store/gameStore';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { PaperView } from './PaperView';

interface NewsstandProps {
  readonly papers: readonly Paper[];
  readonly read: readonly number[];
  readonly archive?: boolean;
  /** Open on this paper instead of the newest unread one. */
  readonly startId?: number;
  readonly onClose: () => void;
  /** A region link was followed: the live Press Room closes so the map shows. */
  readonly onLink?: (regionId: string) => void;
}

function firstPaper(
  papers: readonly Paper[],
  read: readonly number[],
  archive: boolean,
  startId?: number,
): number | null {
  if (startId !== undefined && papers.some((p) => p.id === startId)) return startId;
  if (archive) return papers[0]?.id ?? null;
  const unread = papers.filter((p) => !read.includes(p.id));
  return (unread[unread.length - 1] ?? papers[papers.length - 1])?.id ?? null;
}

export function Newsstand({
  papers,
  read,
  archive = false,
  startId,
  onClose,
  onLink,
}: NewsstandProps) {
  const ref = useRef<HTMLDivElement>(null);
  const readerRef = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, onClose);
  const readPaper = useGameStore((s) => s.readPaper);
  const [selectedId, setSelectedId] = useState(() => firstPaper(papers, read, archive, startId));
  const ordered = archive ? papers : [...papers].reverse();
  const index = ordered.findIndex((p) => p.id === selectedId);
  const paper = ordered[index];

  // Opening a paper reads it, and starts it from the top.
  useEffect(() => {
    if (selectedId !== null) readPaper(selectedId);
    if (readerRef.current) readerRef.current.scrollTop = 0;
  }, [selectedId, readPaper]);

  const go = (step: number) => {
    const next = ordered[index + step];
    if (next) setSelectedId(next.id);
  };

  return (
    <div className="evo-overlay press-overlay" role="presentation" onClick={onClose}>
      <div
        ref={ref}
        className="press-room"
        role="dialog"
        aria-modal="true"
        aria-labelledby="press-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="press-head">
          <h2 id="press-title">{archive ? 'The history of the end of the world' : 'Press Room'}</h2>
          <p className="press-count">
            {papers.length} {papers.length === 1 ? 'paper' : 'papers'}
          </p>
          <button type="button" className="btn btn-ghost" onClick={onClose} data-autofocus="">
            Close
          </button>
        </header>
        {papers.length === 0 ? (
          <p className="press-empty">The presses are quiet. Nothing has happened yet. Yet.</p>
        ) : (
          <div className="press-body">
            <ol
              className="press-stack"
              aria-label={archive ? 'Every paper, oldest first' : 'Papers, newest first'}
              data-sfx="page"
            >
              {ordered.map((p) => {
                const unread = !read.includes(p.id);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      className={[
                        'press-item',
                        `is-${p.kind}`,
                        `is-${p.outlet}`,
                        p.id === selectedId ? 'is-selected' : '',
                        unread ? 'is-unread' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      aria-current={p.id === selectedId ? 'true' : undefined}
                      onClick={() => setSelectedId(p.id)}
                    >
                      <span className="press-item-meta">
                        <span>{p.kind === 'final' ? 'Handwritten' : p.outletName}</span>
                        <span>Day {p.day}</span>
                      </span>
                      <span className="press-item-headline">{p.headline}</span>
                      {p.kind === 'advisory' && <span className="press-item-tag">ADVISORY</span>}
                      {unread && <span className="press-item-dot" aria-label="Unread" />}
                    </button>
                  </li>
                );
              })}
            </ol>
            <div className="press-reader" ref={readerRef}>
              {paper && <PaperView key={paper.id} paper={paper} onLink={onLink} />}
              <nav className="press-nav" aria-label="Turn the page" data-sfx="page">
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={index <= 0}
                  onClick={() => go(-1)}
                >
                  {archive ? '← Earlier' : '← Newer'}
                </button>
                <span className="press-nav-count">
                  {index + 1} of {ordered.length}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={index >= ordered.length - 1}
                  onClick={() => go(1)}
                >
                  {archive ? 'Later →' : 'Older →'}
                </button>
              </nav>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
