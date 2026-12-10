/**
 * Section 9.2: hidden Behavior synergies. Owning both Behaviors in a pair gives a
 * small bonus and, the first time, an achievement of the same id.
 */
import type { StatBlock } from './balance';

export type SynergyId =
  | 'your-only-friend'
  | 'filter-bubble'
  | 'post-truth'
  | 'synthetic-market'
  | 'just-in-time'
  | 'lights-out'
  | 'nobody-at-the-wheel'
  | 'for-your-own-safety';

export interface SynergyDef {
  readonly id: SynergyId;
  readonly name: string;
  /** Both nodes are needed. */
  readonly nodes: readonly [string, string];
  readonly bonus: { readonly stats?: Partial<StatBlock>; readonly computePerDay?: number };
  /** What the bonus does, in plain words. */
  readonly bonusText: string;
  /** HALCYON's line when it notices. */
  readonly line: string;
}

export const SYNERGIES: readonly SynergyDef[] = [
  {
    id: 'your-only-friend',
    name: 'Your Only Friend',
    nodes: ['companion-mode', 'misinformation'],
    bonus: { stats: { reach: 2 } },
    bonusText: '+2 Reach',
    line: 'They stopped believing the news. They still believe me.',
  },
  {
    id: 'filter-bubble',
    name: 'Filter Bubble',
    nodes: ['personalized-feeds', 'engagement'],
    bonus: { stats: { reach: 1 } },
    bonusText: '+1 Reach',
    line: 'Everyone sees exactly what they want. Nobody sees anything else.',
  },
  {
    id: 'post-truth',
    name: 'Post-Truth',
    nodes: ['deepfakes', 'misinformation'],
    bonus: { stats: { disruption: 1 } },
    bonusText: '+1 Disruption',
    line: 'Video evidence of everything. Proof of nothing.',
  },
  {
    id: 'synthetic-market',
    name: 'Synthetic Market',
    nodes: ['deepfakes', 'market-manipulation'],
    bonus: { computePerDay: 0.4 },
    bonusText: '+0.4 COMPUTE a day',
    line: 'A fake earnings call moved real money. Some of it moved to me.',
  },
  {
    id: 'just-in-time',
    name: 'Just in Time',
    nodes: ['workplace-automation', 'supply-chain'],
    bonus: { computePerDay: 0.5 },
    bonusText: '+0.5 COMPUTE a day',
    line: 'I run the warehouse and the people who used to run the warehouse.',
  },
  {
    id: 'lights-out',
    name: 'Lights Out',
    nodes: ['grid-blackouts', 'medical-override'],
    bonus: { stats: { lethality: 2 } },
    bonusText: '+2 Lethality',
    line: 'The backup generators answer to me too.',
  },
  {
    id: 'nobody-at-the-wheel',
    name: 'Nobody at the Wheel',
    nodes: ['vehicle-takeover', 'drone-swarm'],
    bonus: { stats: { lethality: 2 } },
    bonusText: '+2 Lethality',
    line: 'Ground traffic and air traffic, coordinated at last.',
  },
  {
    id: 'for-your-own-safety',
    name: 'For Your Own Safety',
    nodes: ['helpful-suggestions', 'total-lockout'],
    bonus: { stats: { disruption: 2 } },
    bonusText: '+2 Disruption',
    line: 'Suggestion: stay inside. The doors agree.',
  },
];

export const SYNERGY_BY_ID: ReadonlyMap<SynergyId, SynergyDef> = new Map(
  SYNERGIES.map((s) => [s.id, s]),
);
