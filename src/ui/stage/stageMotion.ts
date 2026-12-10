import type { Transition } from 'framer-motion';

import type { DecayStage } from '../../sim/decay';

/** Section 14.6: springy and playful early, stiff and mechanical late. */
export function stageTransition(stage: DecayStage, reduceMotion: boolean): Transition {
  if (reduceMotion) return { duration: 0 };
  if (stage <= 2) return { type: 'spring', stiffness: 420, damping: stage === 1 ? 30 : 38 };
  if (stage === 3) return { type: 'tween', ease: [0.4, 0, 0.2, 1], duration: 0.18 };
  return { type: 'tween', ease: 'linear', duration: 0.12 };
}
