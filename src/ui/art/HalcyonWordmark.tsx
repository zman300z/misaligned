/**
 * Section 14.5: the HALCYON wordmark. The O is a halo: a ring with a small gap, the
 * product's one recurring mark.
 */
interface HalcyonWordmarkProps {
  className?: string;
  /** Height of the letters in CSS pixels. */
  size?: number;
}

export function HalcyonWordmark({ className, size = 20 }: HalcyonWordmarkProps) {
  return (
    <span
      className={`halcyon-wordmark ${className ?? ''}`}
      role="img"
      aria-label="HALCYON"
      style={{ fontSize: size }}
    >
      <span aria-hidden="true">HALCY</span>
      <svg
        aria-hidden="true"
        className="halcyon-halo"
        viewBox="0 0 20 20"
        width="0.86em"
        height="0.86em"
        focusable="false"
      >
        <path
          d="M15.6 5.2A7.2 7.2 0 1 1 10 2.8"
          style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round' }}
        />
        <circle cx="15.2" cy="4.6" r="1.9" style={{ fill: 'var(--teal)' }} />
      </svg>
      <span aria-hidden="true">N</span>
    </span>
  );
}
