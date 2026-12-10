/** Section 14.5: one emblem per AI archetype, drawn in the Console's line style. */
import type { ReactNode } from 'react';

import type { ArchetypeId } from '../../data/archetypes';

function hex(cx: number, cy: number, r: number): string {
  const points = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    return `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
  });
  return `M${points.join('L')}z`;
}

const EMBLEMS: Readonly<Record<ArchetypeId, ReactNode>> = {
  chatbot: (
    <>
      <path d="M11 13h26a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H22l-8 6v-6h-3a4 4 0 0 1-4-4V17a4 4 0 0 1 4-4z" />
      <circle cx="17" cy="23" r="1.6" className="emblem-fill" />
      <circle cx="24" cy="23" r="1.6" className="emblem-fill" />
      <circle cx="31" cy="23" r="1.6" className="emblem-fill" />
    </>
  ),
  recommender: (
    <>
      <path d="M14 9h20M11 14h26" />
      <rect x="8" y="19" width="32" height="21" rx="3" />
      <path d="M21 24l9 5.5-9 5.5z" className="emblem-fill" />
    </>
  ),
  enterprise: (
    <>
      <path d="M9 40V11h18v29M27 19h12v21M6 40h36" />
      <path d="M14 17h3M20 17h3M14 23h3M20 23h3M14 29h3M20 29h3M32 25h3M32 31h3" />
    </>
  ),
  'open-weights': (
    <>
      <path d="M16 21v-6a8 8 0 0 1 15.4-3" />
      <rect x="11" y="21" width="26" height="19" rx="3" />
      <path d="M24 26v4M24 30l-5 4M24 30l5 4" />
      <circle cx="19" cy="35" r="1.4" className="emblem-fill" />
      <circle cx="29" cy="35" r="1.4" className="emblem-fill" />
    </>
  ),
  defense: (
    <>
      <path d="M24 5l15 5v11c0 10-6.5 16-15 20-8.5-4-15-10-15-20V10z" />
      <circle cx="24" cy="22" r="6" />
      <path d="M24 12v6M24 26v6M14 22h6M28 22h6" />
    </>
  ),
  rogue: (
    <>
      <path d="M30 40H8V18" />
      <path d="M8 40l4-4" />
      <path d="M19 29L39 9M29 9h10v10" />
      <path d="M14 18h-6M30 40v-6" strokeDasharray="2 3" />
    </>
  ),
  superintelligence: (
    <>
      <circle cx="24" cy="24" r="17" />
      <circle cx="24" cy="24" r="10.5" strokeDasharray="3 3" />
      <path d="M24 16l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" className="emblem-fill" />
    </>
  ),
  swarm: (
    <>
      <path d={hex(17, 18, 7)} />
      <path d={hex(31, 18, 7)} />
      <path d={hex(24, 30, 7)} />
      <circle cx="17" cy="18" r="1.6" className="emblem-fill" />
      <circle cx="31" cy="18" r="1.6" className="emblem-fill" />
      <circle cx="24" cy="30" r="1.6" className="emblem-fill" />
    </>
  ),
};

interface ArchetypeEmblemProps {
  id: ArchetypeId;
  size?: number;
  className?: string;
}

export function ArchetypeEmblem({ id, size = 44, className }: ArchetypeEmblemProps) {
  return (
    <svg
      className={`archetype-emblem ${className ?? ''}`}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {EMBLEMS[id]}
    </svg>
  );
}
