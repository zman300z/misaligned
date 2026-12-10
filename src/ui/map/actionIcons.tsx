/**
 * Small line icons for government actions (Section 8): on the map, on the Country
 * Card's chips and in the log. Drawn for MISALIGNED on a 24-unit grid.
 */
import type { ReactNode } from 'react';

import type { ActionIcon } from '../../data/govActions';

const PATHS: Readonly<Record<ActionIcon, ReactNode>> = {
  review: (
    <>
      <path d="M6 3h9l3 3v15H6z" />
      <path d="M9 10h6M9 14h6M9 18h3" />
    </>
  ),
  summit: (
    <>
      <circle cx="12" cy="7" r="2.5" />
      <circle cx="5.5" cy="10" r="2" />
      <circle cx="18.5" cy="10" r="2" />
      <path d="M3 20c.5-3 2-5 4-5M21 20c-.5-3-2-5-4-5M7 20c.6-4 2.4-6 5-6s4.4 2 5 6" />
    </>
  ),
  audit: (
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15l5.5 5.5M8 10.5l2 2 3.5-4" />
    </>
  ),
  ban: (
    <>
      <rect x="5" y="10" width="14" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </>
  ),
  cable: (
    <>
      <path d="M3 12h6M15 12h6" />
      <path d="M9 9l2 3-2 3M15 9l-2 3 2 3" />
    </>
  ),
  satellite: (
    <>
      <path d="M8 16l-3 3M10 6l8 8M7 9l8 8" />
      <path d="M4 4l16 16" />
    </>
  ),
  lab: (
    <>
      <path d="M9 3h6M10 3v6l-5.5 9.5A1.5 1.5 0 0 0 5.8 21h12.4a1.5 1.5 0 0 0 1.3-2.5L14 9V3" />
      <path d="M7.5 15h9" />
    </>
  ),
  wall: (
    <>
      <path d="M3 6h18v12H3z" />
      <path d="M3 12h18M9 6v6M15 12v6M12 6v0" />
    </>
  ),
  analog: (
    <>
      <rect x="3" y="8" width="18" height="12" rx="2" />
      <circle cx="15.5" cy="14" r="3" />
      <path d="M6 12h4M6 16h4M8 8l6-5" />
    </>
  ),
  martial: (
    <>
      <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" />
      <path d="M12 8v8M8.5 11.5h7" />
    </>
  ),
  treaty: (
    <>
      <path d="M5 4h14v16H5z" />
      <path d="M8 8h8M8 12h8M9 17c1-1.5 2-1.5 3 0s2 1.5 3 0" />
    </>
  ),
  emp: (
    <>
      <path d="M13 2L5 13h6l-1 9 8-11h-6z" />
    </>
  ),
};

export function ActionGlyph({
  icon,
  size = 16,
  className,
}: {
  icon: ActionIcon;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[icon]}
    </svg>
  );
}
