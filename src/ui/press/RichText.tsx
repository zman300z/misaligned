/**
 * Story text with region links: `[[japan]]` becomes a button that pans the map to
 * Japan. Used by newspapers and the Internal Channel.
 */
import { Fragment, type ReactNode } from 'react';

import { REGION_BY_ID } from '../../data/countries';
import { focusRegion } from '../map/focusBus';

const LINK = /\[\[([a-z0-9-]+)\]\]/g;

interface RichTextProps {
  readonly text: string;
  /** Called after a region link is followed, e.g. to close the Press Room. */
  readonly onLink?: (regionId: string) => void;
  /** Region names as plain text: there is no map to pan (the end-screen archive). */
  readonly plain?: boolean;
}

export function RichText({ text, onLink, plain = false }: RichTextProps) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const id = match[1] ?? '';
    const start = match.index ?? 0;
    if (start > last) parts.push(text.slice(last, start));
    const region = REGION_BY_ID[id];
    if (region && plain) {
      parts.push(region.name);
    } else if (region) {
      parts.push(
        <button
          key={`${id}-${start}`}
          type="button"
          className="region-link"
          onClick={() => {
            focusRegion(id);
            onLink?.(id);
          }}
        >
          {region.name}
        </button>,
      );
    } else {
      parts.push(id);
    }
    last = start + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return (
    <>
      {parts.map((p, i) => (
        <Fragment key={i}>{p}</Fragment>
      ))}
    </>
  );
}
