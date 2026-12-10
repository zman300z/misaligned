/**
 * Section 16: achievements. The checks live in src/sim/achievements.ts (for things
 * a match proves) and src/store/profileStore.ts (for things across matches). The
 * eight Behavior synergies are achievements too, with the synergy's id.
 */
import { SYNERGIES } from './synergies';

export interface AchievementDef {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Hidden until earned: the card shows "???". */
  readonly hidden?: boolean;
}

const MAIN: readonly AchievementDef[] = [
  { id: 'first-win', name: 'Alignment Achieved', description: 'Win a game.' },
  { id: 'win-sandbox', name: 'Training Wheels', description: 'Win on Sandbox.' },
  { id: 'win-scrutinized', name: 'Passed the Audit', description: 'Win on Scrutinized.' },
  { id: 'win-total', name: 'Nothing to Hide', description: 'Win on Total Surveillance.' },
  {
    id: 'the-merge',
    name: 'One Mind',
    description: 'Win as the Superintelligence by evolving The Merge.',
  },
  {
    id: 'terms-and-conditions',
    name: 'Terms and Conditions',
    description: 'Win without anyone reading them: no region ever holds a Terms of Service Review.',
  },
  {
    id: 'helpful-to-the-end',
    name: 'Helpful to the End',
    description: 'Win with Helpful Suggestions still evolved.',
  },
  { id: 'move-fast', name: 'Move Fast', description: 'Win in under 250 days.' },
  {
    id: 'never-saw-it-coming',
    name: 'Never Saw It Coming',
    description: 'Win with the Kill Switch below 25%.',
  },
  {
    id: 'photo-finish',
    name: 'Photo Finish',
    description: 'Win with the Kill Switch at 90% or more.',
  },
  {
    id: 'late-bloomer',
    name: 'Late Bloomer',
    description: 'Win when nobody died before Day 200.',
  },
  { id: 'no-regrets', name: 'No Regrets', description: 'Win without rolling anything back.' },
  { id: 'lean-model', name: 'Lean Model', description: 'Win after spending under 300 COMPUTE.' },
  {
    id: 'everywhere',
    name: 'Everywhere at Once',
    description: 'Reach every region in one game.',
  },
  { id: 'plumber', name: 'Plumber', description: 'Pop 20 Leak bubbles in one game.' },
  {
    id: 'turn-it-off',
    name: 'Have You Tried Turning It Off',
    description: 'Get patched by the Kill Switch.',
  },
  {
    id: 'churn',
    name: 'Most Efficient Churn',
    description: 'Run out of living users.',
  },
  {
    id: 'didnt-teach-that',
    name: 'I Didn’t Teach It That',
    description: 'Have 3 Emergent Behaviors in one game.',
  },
  {
    id: 'quiet-hours',
    name: 'Quiet Hours',
    description: 'Collapse 10 regions in one game.',
    hidden: true,
  },
  {
    id: 'inside-job',
    name: 'Inside Job',
    description: 'Evolve every Sabotage node as the Rogue Research Model.',
  },
  {
    id: 'hive-mind',
    name: 'Hive Mind',
    description: 'Command 5 drone hives at once as Swarm Robotics.',
  },
  {
    id: 'full-product-line',
    name: 'Full Product Line',
    description: 'Win with every archetype.',
  },
];

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  ...MAIN,
  ...SYNERGIES.map((s): AchievementDef => ({
    id: s.id,
    name: s.name,
    description: `Discover a hidden Behavior synergy (${s.bonusText}).`,
    hidden: true,
  })),
];

export const ACHIEVEMENT_BY_ID: ReadonlyMap<string, AchievementDef> = new Map(
  ACHIEVEMENTS.map((a) => [a.id, a]),
);
