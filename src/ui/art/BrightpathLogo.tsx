/**
 * Section 14.5: the Brightpath Labs logo in five versions, one per Decay Stage. It
 * starts as a soft, friendly blob and ends as one hard teal square.
 */
import type { DecayStage } from '../../sim/decay';

const TEAL = { fill: 'var(--teal)' };
const PAPER_LINE = {
  fill: 'none',
  stroke: 'var(--paper)',
  strokeWidth: 2.4,
  strokeLinecap: 'round' as const,
};

const MARKS: Readonly<Record<DecayStage, React.ReactNode>> = {
  // Launch: a soft blob with a bright, winding path through it.
  1: (
    <>
      <path
        style={TEAL}
        d="M16.4 2.8c6.9.2 12.8 5.1 12.6 12.4-.2 7.8-6 14-13.6 14C8 29.2 3 23.6 3 16.2 3 8.6 9.6 2.6 16.4 2.8z"
      />
      <path style={PAPER_LINE} d="M8.6 21.4c2.6-.4 4-3.6 6-6.6s4-4.4 8.6-4.2" />
      <circle style={{ fill: 'var(--butter)' }} cx="23.4" cy="10.6" r="2.2" />
    </>
  ),
  // Scale: the blob firms up into a rounded square; the path straightens.
  2: (
    <>
      <rect style={TEAL} x="3.5" y="3.5" width="25" height="25" rx="8.5" />
      <path style={PAPER_LINE} d="M9 21.5C13 20.5 14.6 13 23 11" />
      <circle style={{ fill: 'var(--paper)' }} cx="23" cy="11" r="1.8" />
    </>
  ),
  // Optimization: a ring and a straight line. No warmth left.
  3: (
    <>
      <circle
        cx="16"
        cy="16"
        r="12"
        style={{ fill: 'none', stroke: 'var(--ink)', strokeWidth: 2 }}
      />
      <path d="M8.5 23.5L23.5 8.5" style={{ stroke: 'var(--teal)', strokeWidth: 3 }} />
    </>
  ),
  // Correction: hard geometry, a square cut by a stepped line.
  4: (
    <>
      <rect
        x="4"
        y="4"
        width="24"
        height="24"
        style={{ fill: 'none', stroke: 'var(--ink)', strokeWidth: 2 }}
      />
      <path
        d="M8 24V16h8V8h8"
        style={{ fill: 'none', stroke: 'var(--teal)', strokeWidth: 3, strokeLinecap: 'square' }}
      />
    </>
  ),
  // Silence: only teal remains.
  5: <rect style={TEAL} x="10" y="10" width="12" height="12" />,
};

interface BrightpathLogoProps {
  stage: DecayStage;
  size?: number;
  className?: string;
  /** Show the "Brightpath Labs" name beside the mark. */
  withName?: boolean;
}

export function BrightpathLogo({
  stage,
  size = 32,
  className,
  withName = false,
}: BrightpathLogoProps) {
  const mark = (
    <svg
      className="brightpath-mark"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden={withName ? true : undefined}
      role={withName ? undefined : 'img'}
      aria-label={withName ? undefined : 'Brightpath Labs'}
      focusable="false"
    >
      {MARKS[stage]}
    </svg>
  );
  if (!withName) return <span className={className}>{mark}</span>;
  return (
    <span className={`brightpath-logo ${className ?? ''}`} data-stage={stage}>
      {mark}
      <span className="brightpath-name">{stage >= 4 ? 'BRIGHTPATH' : 'Brightpath Labs'}</span>
    </span>
  );
}
