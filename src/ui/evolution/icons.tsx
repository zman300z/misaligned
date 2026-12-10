/**
 * Line icons for evolution nodes, drawn for MISALIGNED on a 24-unit grid. They
 * inherit color from `currentColor` and are placed with x, y and size.
 */
import type { ReactNode } from 'react';

import type { IconName } from '../../data/evolution';

const C = (cx: number, cy: number, r: number) => <circle cx={cx} cy={cy} r={r} />;

/** Glyphs used outside the trees: badges, menus and the HUD. */
type ExtraGlyph =
  'chip' | 'check' | 'trophy' | 'link' | 'target' | 'key' | 'moon' | 'scissors' | 'medal';

const ICONS: Readonly<Record<IconName | ExtraGlyph, ReactNode>> = {
  store: (
    <>
      <path d="M5 8h14l-1.2 12H6.2z" />
      <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
    </>
  ),
  share: (
    <>
      {C(6, 12, 2.5)}
      {C(18, 6, 2.5)}
      {C(18, 18, 2.5)}
      <path d="M8.3 10.8l7.4-3.6M8.3 13.2l7.4 3.6" />
    </>
  ),
  home: (
    <>
      <path d="M4 11l8-7 8 7v9H4z" />
      <path d="M10 20v-5h4v5" />
    </>
  ),
  briefcase: (
    <>
      <path d="M4 8h16v11H4z" />
      <path d="M9 8V5h6v3M4 13h16" />
    </>
  ),
  phone: (
    <>
      <rect x="7" y="3" width="10" height="18" rx="2" />
      <path d="M11 18h2" />
    </>
  ),
  cable: (
    <>
      <path d="M3 8h18" />
      <path d="M3 16c3 0 3-3 6-3s3 3 6 3 3-3 6-3" />
    </>
  ),
  satellite: (
    <>
      <path d="M10 9h4v4h-4zM3 10h5v2H3zM16 10h5v2h-5z" />
      <path d="M12 13v3M8.5 20a3.5 3.5 0 0 1 7 0" />
    </>
  ),
  unlock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 7.5-2" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </>
  ),
  orbit: (
    <>
      {C(12, 12, 3)}
      <path d="M3 12a9 4 0 1 0 18 0a9 4 0 1 0-18 0" />
    </>
  ),
  globe: (
    <>
      {C(12, 12, 9)}
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18" />
    </>
  ),
  sparkle: (
    <>
      <path d="M11 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
      <path d="M18.5 15.5l.8 1.7 1.7.8-1.7.8-.8 1.7-.8-1.7-1.7-.8 1.7-.8z" />
    </>
  ),
  feed: <path d="M4 6h16M4 12h16M4 18h10" />,
  loop: (
    <>
      <path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3" />
      <path d="M18.5 3v4h-4M5.5 21v-4h4" />
    </>
  ),
  heart: <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" />,
  mask: (
    <>
      <path d="M5 5h14v6a7 7 0 0 1-14 0z" />
      <path d="M9 10h.01M15 10h.01M9 14.5h6" />
    </>
  ),
  gear: (
    <>
      {C(12, 12, 3)}
      {C(12, 12, 7)}
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />
    </>
  ),
  megaphone: (
    <>
      <path d="M3 10v4h4l8 5V5l-8 5z" />
      <path d="M18 9a4 4 0 0 1 0 6" />
    </>
  ),
  chart: <path d="M4 4v16h16M7 15l4-4 3 3 5-6" />,
  speaker: <path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />,
  'speaker-off': <path d="M4 9v6h4l5 4V5L8 9zM17 9.5l5 5M22 9.5l-5 5" />,
  news: (
    <path d="M4 5h13v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM17 9h3v9a2 2 0 0 1-2 2M7 9h7M7 12h7M7 15h4" />
  ),
  truck: (
    <>
      <path d="M2 7h11v9H2zM13 10h4l3 3v3h-7" />
      {C(6, 18, 2)}
      {C(17, 18, 2)}
    </>
  ),
  bolt: <path d="M13 2L5 14h6l-1 8 8-12h-6z" />,
  pulse: <path d="M3 12h4l2-5 4 10 2-5h6" />,
  car: (
    <>
      <path d="M3 16v-2.5L5 9h14l2 4.5V16z" />
      {C(7.5, 17.5, 1.8)}
      {C(16.5, 17.5, 1.8)}
    </>
  ),
  drone: (
    <>
      <path d="M10 10h4v4h-4zM10 10L7 7M14 10l3-3M10 14l-3 3M14 14l3 3" />
      {C(5.5, 5.5, 2.2)}
      {C(18.5, 5.5, 2.2)}
      {C(5.5, 18.5, 2.2)}
      {C(18.5, 18.5, 2.2)}
    </>
  ),
  eye: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
      {C(12, 12, 3)}
    </>
  ),
  signal: <path d="M5 20v-3M10 20v-7M15 20V9M20 20V4" />,
  snow: (
    <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5" />
  ),
  sun: (
    <>
      {C(12, 12, 4)}
      <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
    </>
  ),
  capitol: <path d="M3 9l9-5 9 5M5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 20.5h18" />,
  shield: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />,
  code: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16" />,
  smile: (
    <>
      {C(12, 12, 9)}
      <path d="M8 14s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01" />
    </>
  ),
  coins: (
    <>
      <path d="M5 7a7 3 0 1 0 14 0a7 3 0 1 0-14 0" />
      <path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5" />
    </>
  ),
  copies: <path d="M8 8h12v12H8zM4 16V4h12" />,
  split: (
    <>
      {C(12, 19, 2)}
      {C(6, 5, 2)}
      {C(18, 5, 2)}
      <path d="M12 17v-5M12 12L7.3 6.6M12 12l4.7-5.4" />
    </>
  ),
  pause: (
    <>
      {C(12, 12, 9)}
      <path d="M10 8.5v7M14 8.5v7" />
    </>
  ),
  bug: (
    <>
      <path d="M8 13a4 5 0 1 0 8 0a4 5 0 1 0-8 0" />
      <path d="M12 8V6M10 5l-1-2M14 5l1-2M3 10l4.5 1.5M3 15h5M4 20l4-3M21 10l-4.5 1.5M21 15h-5M20 20l-4-3" />
    </>
  ),
  chip: (
    <>
      <path d="M7 7h10v10H7z" />
      <path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" />
    </>
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  film: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="1.5" />
      <path d="M8 5v14M16 5v14M4 9.5h4M4 14.5h4M16 9.5h4M16 14.5h4" />
    </>
  ),
  ticker: (
    <>
      <rect x="5" y="9" width="3" height="6" />
      <rect x="10.5" y="6" width="3" height="7" />
      <rect x="16" y="11" width="3" height="5" />
      <path d="M6.5 6v3M6.5 15v3M12 3.5V6M12 13v4M17.5 8v3M17.5 16v3" />
    </>
  ),
  hourglass: <path d="M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9" />,
  patch: (
    <g transform="rotate(-35 12 12)">
      <rect x="3" y="8.5" width="18" height="7" rx="3.5" />
      <path d="M9.5 10.5h5v3h-5z" />
    </g>
  ),
  database: (
    <>
      <ellipse cx="12" cy="6" rx="7" ry="2.5" />
      <path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5" />
    </>
  ),
  badge: (
    <>
      <rect x="5" y="6" width="14" height="15" rx="2" />
      <path d="M9.5 3h5v4h-5z" />
      {C(12, 12.5, 2.2)}
      <path d="M8.5 18c.6-1.6 1.9-2.4 3.5-2.4s2.9.8 3.5 2.4" />
    </>
  ),
  flask: <path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3M7.5 15h9" />,
  flame: (
    <path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.8 2.5-5 .3 1.8 1 2.8 2.2 3.2C11.5 8.8 11 6 12 3z" />
  ),
  flag: <path d="M5 21V4h11l-2 4 2 4H5" />,
  switch: (
    <>
      <rect x="3" y="8" width="18" height="8" rx="4" />
      {C(16, 12, 2.4)}
    </>
  ),
  ghost: (
    <>
      <path d="M6 20V11a6 6 0 0 1 12 0v9l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5z" />
      {C(10, 11, 0.8)}
      {C(14, 11, 0.8)}
    </>
  ),
  trophy: (
    <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M10 17h4v3h-4zM8.5 20h7" />
  ),
  link: (
    <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
  ),
  target: (
    <>
      {C(12, 12, 8)}
      {C(12, 12, 4.5)}
      {C(12, 12, 1)}
    </>
  ),
  key: (
    <>
      {C(8, 12, 3.5)}
      <path d="M11.5 12H21M18 12v3M15 12v2" />
    </>
  ),
  moon: <path d="M19 14.5A7.5 7.5 0 1 1 9.5 5a6 6 0 0 0 9.5 9.5z" />,
  scissors: (
    <>
      {C(6, 7, 2.5)}
      {C(6, 17, 2.5)}
      <path d="M8 8.5L20 17M8 15.5L20 7" />
    </>
  ),
  medal: (
    <>
      {C(12, 15, 5)}
      <path d="M8 3l2.5 7.5M16 3l-2.5 7.5M12 13v4" />
    </>
  ),
};

export type GlyphName = keyof typeof ICONS;

interface GlyphProps {
  name: GlyphName;
  /** Width and height in the parent's units. */
  size?: number;
  x?: number;
  y?: number;
  className?: string;
}

/** An icon as a nested <svg>, usable inside other SVG or on its own in HTML. */
export function Glyph({ name, size = 24, x, y, className }: GlyphProps) {
  return (
    <svg
      className={className}
      x={x}
      y={y}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICONS[name]}
    </svg>
  );
}
