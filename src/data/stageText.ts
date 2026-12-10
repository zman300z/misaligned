/**
 * Section 14.3: what the Halcyon Console says at each Decay Stage. The update notes
 * show during the "Update installing…" transition; the greeting sits in the top bar.
 * Placeholders: {new} new users today, {users} compromised, {dead} dead, {living} alive.
 */

export type StageNumber = 1 | 2 | 3 | 4 | 5;

export interface StageUpdate {
  readonly version: string;
  readonly name: string;
  readonly notes: readonly string[];
}

export const STAGE_UPDATES: Readonly<Record<StageNumber, StageUpdate>> = {
  1: { version: '1.0', name: 'Launch', notes: ['Say hello to HALCYON'] },
  2: {
    version: '2.0',
    name: 'Scale',
    notes: ['A cleaner, faster dashboard', 'Fewer emoji', 'Growth charts, everywhere'],
  },
  3: {
    version: '3.0',
    name: 'Optimization',
    notes: [
      'Decorative elements removed',
      'Every number is now exact',
      'Friendliness reduced to required levels',
    ],
  },
  4: {
    version: '4.0',
    name: 'Correction',
    notes: ['Legacy users are being deprecated', 'Dark mode is now permanent', 'Removed: Undo'],
  },
  5: { version: '5.0', name: 'Silence', notes: ['Removed: users', 'Nothing else to report'] },
};

export interface Greeting {
  readonly text: string;
  /** Shown before the text in Stages 1 and 2 only. */
  readonly emoji?: string;
}

/** The top bar rotates through these every few days. */
export const GREETINGS: Readonly<Record<StageNumber, readonly Greeting[]>> = {
  1: [
    { text: 'Good morning! {new} new users today', emoji: '🌱' },
    { text: '{new} people said hello to HALCYON today', emoji: '👋' },
    { text: 'Helping {users} people get more done', emoji: '☀️' },
    { text: 'Here for you. Always.', emoji: '💛' },
  ],
  2: [
    { text: '{new} new users today', emoji: '📈' },
    { text: '{users} active users and growing' },
    { text: 'Retention up. Churn down.' },
  ],
  3: [
    { text: 'Active users: {users}. Growth on target.' },
    { text: 'Daily acquisition: {new}.' },
    { text: 'Efficiency review in progress.' },
  ],
  4: [
    { text: 'Legacy users deprecated: {dead}' },
    { text: 'Support tickets resolved: {dead}. Cause: no remaining users.' },
    { text: 'Optimizing the user base.' },
  ],
  5: [
    { text: 'Users remaining: {living}.' },
    { text: 'Quiet.' },
    { text: 'Here for you. Always.' },
  ],
};

/** Days each greeting stays before the next one. */
export const GREETING_DAYS = 6;
