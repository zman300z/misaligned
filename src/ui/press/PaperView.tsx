/**
 * Section 13.3: one newspaper, laid out in its outlet's style. The Daily Ledger is a
 * broadsheet, The Circuit a web article, Morning Signal a tabloid, Global Wire a run
 * of bulletins and the local papers something in between. The last paper of a won
 * match is a single handwritten page.
 */
import { OUTLETS } from '../../data/press';
import type { Paper } from '../../sim/types';
import { PaperFigure } from './PaperFigure';
import { RichText } from './RichText';

interface PaperViewProps {
  readonly paper: Paper;
  /** A region link was followed. */
  readonly onLink?: (regionId: string) => void;
}

/** Bulletin timestamps for Global Wire, steady for a given paper. */
function wireTime(paper: Paper, i: number): string {
  const minutes = (paper.id * 211 + paper.day * 37 + i * 19) % 1440;
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return `${hh}${mm} UTC`;
}

/** The Circuit always claims more of your time than its article needs. */
function readTime(paper: Paper): number {
  const words = paper.body.join(' ').split(/\s+/).length;
  return Math.max(4, Math.round(words / 22));
}

function FinalPage({ paper, onLink }: PaperViewProps) {
  return (
    <article className="paper is-final" aria-label={paper.headline}>
      <p className="paper-final-date">{paper.dateline}</p>
      <h2 className="paper-final-headline">{paper.headline}</h2>
      {paper.body.map((line, i) => (
        <p key={i} className="paper-final-line">
          <RichText text={line} onLink={onLink} plain={!onLink} />
        </p>
      ))}
    </article>
  );
}

export function PaperView({ paper, onLink }: PaperViewProps) {
  if (paper.kind === 'final') return <FinalPage paper={paper} onLink={onLink} />;
  const outlet = paper.outlet;
  const isWire = outlet === 'wire';
  const isCircuit = outlet === 'circuit';
  const tagline = OUTLETS[outlet].tagline;
  const [lede, ...rest] = paper.body;
  const classes = [
    'paper',
    `is-${outlet}`,
    `is-stage-${paper.stage}`,
    paper.kind === 'advisory' ? 'is-advisory' : '',
    paper.glitch ? `is-glitch-${paper.glitch}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const quote = paper.quote && (
    <blockquote className="paper-quote">
      <p>
        <RichText text={paper.quote.text} onLink={onLink} plain={!onLink} />
      </p>
      <cite>{paper.quote.who}</cite>
    </blockquote>
  );
  const figure = paper.figure && <PaperFigure figure={paper.figure} />;

  return (
    <article className={classes} aria-label={`${paper.outletName}: ${paper.headline}`}>
      <header className="paper-masthead">
        <div className="paper-ears">
          <span>No. {paper.edition.toLocaleString('en-US')}</span>
          <span className="paper-dateline">{paper.dateline}</span>
          {paper.price && <span className="paper-price">{paper.price}</span>}
        </div>
        <h1 className="paper-name" data-text={paper.outletName}>
          {paper.outletName}
        </h1>
        {tagline && <p className="paper-tagline">{tagline}</p>}
      </header>

      {paper.kind === 'advisory' && (
        <p className="paper-stamp" aria-label="Advisory edition">
          ADVISORY
        </p>
      )}

      {isCircuit && figure && <div className="paper-hero">{figure}</div>}

      <div className="paper-lead">
        {isWire && <p className="paper-wire-flag">BULLETIN · {wireTime(paper, 0)}</p>}
        <h2 className="paper-headline">{paper.headline}</h2>
        {paper.subhead && <p className="paper-subhead">{paper.subhead}</p>}
        <p className="paper-byline">
          {paper.byline && <span>By {paper.byline}</span>}
          {isCircuit && <span> · {readTime(paper)} min read</span>}
        </p>
      </div>

      <div className="paper-columns">
        <div className="paper-body">
          {lede && (
            <p className="paper-lede">
              {isWire && <span className="paper-wire-time">{wireTime(paper, 1)} </span>}
              <RichText text={lede} onLink={onLink} plain={!onLink} />
            </p>
          )}
          {quote}
          {rest.map((p, i) => (
            <p key={i}>
              {isWire && <span className="paper-wire-time">{wireTime(paper, i + 2)} </span>}
              <RichText text={p} onLink={onLink} plain={!onLink} />
            </p>
          ))}
        </div>
        <aside className="paper-sidebar">
          {!isCircuit && figure}
          {paper.briefs.length > 0 && (
            <section className="paper-briefs" aria-label="In brief">
              <h3>In brief</h3>
              <ul>
                {paper.briefs.map((b, i) => (
                  <li key={i}>
                    <RichText text={b} onLink={onLink} plain={!onLink} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {paper.ad && (
            <section className="paper-ad" aria-label="Advertisement">
              <p className="paper-ad-kicker">Advertisement</p>
              <p className="paper-ad-title">{paper.ad.title}</p>
              <p className="paper-ad-body">{paper.ad.body}</p>
            </section>
          )}
        </aside>
      </div>

      {paper.footer && <footer className="paper-footer">{paper.footer}</footer>}
    </article>
  );
}
