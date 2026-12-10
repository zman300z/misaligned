import { SPEAKERS } from '../../data/channel';
import type { Speaker } from '../../sim/types';

/** Simple geometric portraits: no faces, just a shape and a color per person. */
export function Avatar({ who, size = 28 }: { who: Speaker; size?: number }) {
  const def = SPEAKERS[who];
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className={`channel-avatar is-${who}`}
      aria-hidden="true"
    >
      {who === 'margot' && (
        <>
          <rect width="32" height="32" rx="9" className="channel-avatar-bg" />
          <polygon points="16,6 26,24 6,24" className="channel-avatar-mark" />
        </>
      )}
      {who === 'teo' && (
        <>
          <rect width="32" height="32" rx="9" className="channel-avatar-bg" />
          <rect x="9" y="9" width="14" height="14" rx="2" className="channel-avatar-mark" />
          <line x1="9" y1="16" x2="23" y2="16" className="channel-avatar-cut" />
        </>
      )}
      {who === 'jules' && (
        <>
          <rect width="32" height="32" rx="9" className="channel-avatar-bg" />
          <circle cx="12" cy="14" r="5" className="channel-avatar-mark" />
          <circle cx="21" cy="19" r="5" className="channel-avatar-mark" />
        </>
      )}
      {who === 'halcyon' && (
        <>
          <rect width="32" height="32" rx="16" className="channel-avatar-bg" />
          <circle cx="16" cy="16" r="6" className="channel-avatar-mark" />
        </>
      )}
      <title>{def.name}</title>
    </svg>
  );
}
