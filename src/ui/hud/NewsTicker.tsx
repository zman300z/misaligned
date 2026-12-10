/**
 * The news ticker across the very bottom (Section 4.4). Headlines come from the match
 * log, with filler on quiet days. The text scrolls; with reduced motion the newest
 * headline simply sits still. Screen readers hear breaking news only.
 */
import type { GameState } from '../../sim/types';
import { tickerItems } from '../news/headlines';

export function NewsTicker({ game }: { game: GameState }) {
  const items = tickerItems(game);
  const newest = items[items.length - 1];
  const breaking = [...items].reverse().find((h) => h.breaking);
  const loop = [...items, ...items];

  return (
    <div className="news-ticker" role="region" aria-label="News">
      <span className="news-ticker-tag" aria-hidden="true">
        NEWS
      </span>
      <div className="news-ticker-window" aria-hidden="true">
        <div className="news-ticker-track" style={{ animationDuration: `${items.length * 9}s` }}>
          {loop.map((h, i) => (
            <span
              key={`${h.key}-${i}`}
              className={h.breaking ? 'news-item is-breaking' : 'news-item'}
            >
              <span className="news-item-day">Day {h.day}</span>
              {h.text}
            </span>
          ))}
        </div>
        {newest && (
          <div className="news-ticker-static">
            <span className="news-item-day">Day {newest.day}</span>
            {newest.text}
          </div>
        )}
      </div>
      <p className="visually-hidden" aria-live="polite">
        {breaking ? `Breaking: ${breaking.text}` : ''}
      </p>
    </div>
  );
}
