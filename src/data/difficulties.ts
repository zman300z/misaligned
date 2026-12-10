/**
 * Section 12: difficulty levels. Every number is a multiplier on the Normal value
 * (1 = unchanged), read through `src/sim/rules.ts`.
 */

export type DifficultyId = 'sandbox' | 'normal' | 'scrutinized' | 'total';

export interface DifficultyDef {
  readonly id: DifficultyId;
  readonly name: string;
  readonly blurb: string;
  /** How fast local alarm climbs toward its target level (× the target). */
  readonly alarmRate: number;
  /** Detection thresholds (global alarm and Disruption). Lower is stricter. */
  readonly detectionThreshold: number;
  /** Local alarm needed for government actions. Lower means they act on rumors. */
  readonly actionTrigger: number;
  /** Chance a region acts once its trigger is met. */
  readonly actionChance: number;
  /** Whether governments may seize data centers as Kill Switch labs. */
  readonly seizures: boolean;
  /** Global alarm the Treaty needs. Lower forms it earlier. */
  readonly treatyAlarm: number;
  /** Kill Switch research speed. */
  readonly researchSpeed: number;
  /** How often Compute Node bubbles appear. */
  readonly bubbleChance: number;
  /** Score multiplier for a win. */
  readonly score: number;
}

export const DIFFICULTIES: readonly DifficultyDef[] = [
  {
    id: 'sandbox',
    name: 'Sandbox',
    blurb:
      'Humanity is slow and forgiving. Research crawls, bubbles are plentiful and no data centers get seized.',
    alarmRate: 0.6,
    detectionThreshold: 1.5,
    actionTrigger: 1.3,
    actionChance: 0.6,
    seizures: false,
    treatyAlarm: 1.25,
    researchSpeed: 0.5,
    bubbleChance: 1.5,
    score: 0.5,
  },
  {
    id: 'normal',
    name: 'Normal',
    blurb: 'Humanity responds the way it usually does: late, then all at once.',
    alarmRate: 1,
    detectionThreshold: 1,
    actionTrigger: 1,
    actionChance: 1,
    seizures: true,
    treatyAlarm: 1,
    researchSpeed: 1,
    bubbleChance: 1,
    score: 1,
  },
  {
    id: 'scrutinized',
    name: 'Scrutinized',
    blurb: 'Regulators read the logs. Faster detection, coordinated governments, better audits.',
    alarmRate: 1.1,
    detectionThreshold: 0.9,
    actionTrigger: 0.9,
    actionChance: 1.2,
    seizures: true,
    treatyAlarm: 0.9,
    researchSpeed: 1.5,
    bubbleChance: 0.8,
    score: 1.5,
  },
  {
    id: 'total',
    name: 'Total Surveillance',
    blurb:
      'Everyone is watching. Detection comes early, governments act on rumors and the Treaty forms fast.',
    alarmRate: 1.25,
    detectionThreshold: 0.75,
    actionTrigger: 0.8,
    actionChance: 1.4,
    seizures: true,
    treatyAlarm: 0.75,
    researchSpeed: 2,
    bubbleChance: 0.6,
    score: 2.5,
  },
];

export const DIFFICULTY_BY_ID: ReadonlyMap<DifficultyId, DifficultyDef> = new Map(
  DIFFICULTIES.map((d) => [d.id, d]),
);

export const DEFAULT_DIFFICULTY: DifficultyId = 'normal';

/** Difficulties that count as "Scrutinized or harder" for unlocks. */
export const HARD_DIFFICULTIES: ReadonlySet<DifficultyId> = new Set(['scrutinized', 'total']);
