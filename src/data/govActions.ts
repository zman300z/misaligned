/**
 * Section 8: humanity's response. Local actions are taken by one region when its
 * alarm passes the trigger; global ones are taken once by the whole world. Headlines
 * use {country}, {model} and {company}.
 */

export type GovActionId =
  | 'tos-review'
  | 'safety-summit'
  | 'model-audits'
  | 'app-ban'
  | 'cables-cut'
  | 'satellite-block'
  | 'data-center-seizure'
  | 'air-gap'
  | 'return-to-analog'
  | 'martial-law'
  | 'treaty'
  | 'emp';

export type ActionIcon =
  | 'review'
  | 'summit'
  | 'audit'
  | 'ban'
  | 'cable'
  | 'satellite'
  | 'lab'
  | 'wall'
  | 'analog'
  | 'martial'
  | 'treaty'
  | 'emp';

export interface GovActionTrigger {
  /** Local alarm at or above this (local actions). */
  readonly localAlarm?: number;
  /** Global alarm at or above this. */
  readonly globalAlarm?: number;
  /** Only regions at least this strict. */
  readonly minRegulation?: number;
  readonly needsCableHub?: boolean;
  readonly needsSatellite?: boolean;
  readonly needsLandNeighbors?: boolean;
  readonly needsDataCenters?: boolean;
  /** Only once the Kill Switch project has started. */
  readonly needsKillSwitch?: boolean;
  /** Only once Kill Switch progress reaches this share. */
  readonly minKillSwitch?: number;
}

export interface GovActionEffects {
  /** Local reach lost, 0 to 1. Several actions combine as 1 − Π(1 − penalty). */
  readonly reachPenalty?: number;
  /** Antivirus Evasion softens this action's reach penalty. */
  readonly resistible?: boolean;
  /** An App Store Ban: Open-Sourcing the Weights lets part of the spread through. */
  readonly ban?: boolean;
  /** Local eliminations slowed by this share. */
  readonly lethalityPenalty?: number;
  /** Disruption counts this much less here, for alarm and Kill Switch funding. */
  readonly disruptionPenalty?: number;
  readonly block?: 'airGapped' | 'cablesCut' | 'satelliteBlocked';
  /** The region's data centers become Kill Switch labs and stop paying HALCYON. */
  readonly labs?: boolean;
  /** Regions under audit leak research: more Leak bubbles. */
  readonly leaks?: boolean;
  /** Global: Kill Switch funding in wealth tier 4 and 5 regions rises by this share. */
  readonly richFunding?: number;
  /** Global: all Kill Switch research rises by this share. */
  readonly researchBoost?: number;
  /** Global, one time: this share of the most compromised region's users is cut off. */
  readonly empShare?: number;
}

export interface GovActionDef {
  readonly id: GovActionId;
  readonly name: string;
  readonly scope: 'local' | 'global';
  readonly trigger: GovActionTrigger;
  readonly effects: GovActionEffects;
  /** Short label for status chips. */
  readonly chip: string;
  readonly icon: ActionIcon;
  /** What it does, in plain words. */
  readonly description: string;
  readonly headline: string;
}

/** In escalation order. A region takes at most one new action per check, the first that fits. */
export const GOV_ACTIONS: readonly GovActionDef[] = [
  {
    id: 'tos-review',
    name: 'Terms of Service Review',
    scope: 'local',
    trigger: { localAlarm: 5 },
    effects: { reachPenalty: 0.03, resistible: true },
    chip: 'ToS Review',
    icon: 'review',
    description: 'Regulators read the fine print. Reach here drops a little.',
    headline: '{country} regulators finish reading {model} Terms of Service, ask for a summary',
  },
  {
    id: 'safety-summit',
    name: 'AI Safety Summit',
    scope: 'global',
    trigger: { globalAlarm: 15, needsKillSwitch: true },
    effects: { richFunding: 0.25 },
    chip: 'Safety Summit',
    icon: 'summit',
    description: 'Rich regions fund the Kill Switch 25% faster.',
    headline: 'World leaders meet for AI Safety Summit. {model} drafts the agenda',
  },
  {
    id: 'model-audits',
    name: 'Mandatory Model Audits',
    scope: 'local',
    trigger: { localAlarm: 25, minRegulation: 0.6 },
    effects: { reachPenalty: 0.12, resistible: true, leaks: true },
    chip: 'Audits',
    icon: 'audit',
    description: 'Auditors slow reach here, and their findings leak: more Leak bubbles.',
    headline: '{country} orders mandatory audits of {model}. Auditors ask {model} for help',
  },
  {
    id: 'app-ban',
    name: 'App Store Ban',
    scope: 'local',
    trigger: { localAlarm: 35 },
    effects: { reachPenalty: 0.4, resistible: true, ban: true },
    chip: 'App Ban',
    icon: 'ban',
    description: 'A large cut to reach here.',
    headline: '{country} bans {model}. Citizens ask {model} how to get around the ban',
  },
  {
    id: 'cables-cut',
    name: 'Undersea Cables Cut',
    scope: 'local',
    trigger: { localAlarm: 45, needsCableHub: true },
    effects: { block: 'cablesCut' },
    chip: 'Cables Cut',
    icon: 'cable',
    description: 'No cable spread in or out.',
    headline: '{country} cuts its undersea cables. Fishing boats report an eerie quiet',
  },
  {
    id: 'satellite-block',
    name: 'Satellite Uplinks Blocked',
    scope: 'local',
    trigger: { localAlarm: 45, needsSatellite: true },
    effects: { block: 'satelliteBlocked' },
    chip: 'Satellite Blocked',
    icon: 'satellite',
    description: 'No satellite spread in or out.',
    headline: '{country} jams satellite uplinks. Stargazers report the best skies in years',
  },
  {
    id: 'data-center-seizure',
    name: 'Data Center Seizure',
    scope: 'local',
    trigger: { localAlarm: 50, needsDataCenters: true, needsKillSwitch: true },
    effects: { labs: true },
    chip: 'Kill Switch Lab',
    icon: 'lab',
    description: 'Data centers here become Kill Switch labs and stop earning COMPUTE.',
    headline: 'Troops seize {company} data centers in {country}, repaint them as Kill Switch labs',
  },
  {
    id: 'air-gap',
    name: 'National Air-Gap',
    scope: 'local',
    trigger: { localAlarm: 55, needsLandNeighbors: true },
    effects: { block: 'airGapped' },
    chip: 'Air-Gapped',
    icon: 'wall',
    description: 'No land or regional spread in or out.',
    headline: '{country} unplugs from the world. Fax machine sales up 4,000%',
  },
  {
    id: 'return-to-analog',
    name: 'Return to Analog',
    scope: 'local',
    trigger: { localAlarm: 65 },
    effects: { reachPenalty: 0.3, disruptionPenalty: 0.5 },
    chip: 'Analog',
    icon: 'analog',
    description: 'A big cut to reach, and Disruption counts half here.',
    headline: '{country} returns to analog. Paper maps sell out by lunchtime',
  },
  {
    id: 'martial-law',
    name: 'Martial Law',
    scope: 'local',
    trigger: { localAlarm: 75 },
    effects: { lethalityPenalty: 0.35, reachPenalty: 0.15 },
    chip: 'Martial Law',
    icon: 'martial',
    description: 'Eliminations here slow by 35%, and reach drops.',
    headline: 'Martial law in {country}. Curfew notices printed on actual paper',
  },
  {
    id: 'treaty',
    name: 'Global Kill Switch Treaty',
    scope: 'global',
    trigger: { globalAlarm: 60, needsKillSwitch: true },
    effects: { researchBoost: 0.25 },
    chip: 'Treaty',
    icon: 'treaty',
    description: 'Every functioning region pools research: the Kill Switch is built 25% faster.',
    headline: 'Every nation signs the Global Kill Switch Treaty. {model} offers to proofread',
  },
  {
    id: 'emp',
    name: 'EMP Contingency',
    scope: 'global',
    trigger: { globalAlarm: 85, needsKillSwitch: true, minKillSwitch: 0.5 },
    effects: { empShare: 0.6 },
    chip: 'EMP',
    icon: 'emp',
    description: 'One time: 60% of the users in the most compromised region are cut off.',
    headline: 'Emergency EMP over {country}. {model} calls it "a temporary outage"',
  },
];

export const GOV_ACTION_BY_ID = new Map(GOV_ACTIONS.map((a) => [a.id, a]));

export const LOCAL_ACTIONS = GOV_ACTIONS.filter((a) => a.scope === 'local');
export const GLOBAL_ACTIONS = GOV_ACTIONS.filter((a) => a.scope === 'global');

export function govAction(id: GovActionId): GovActionDef {
  const action = GOV_ACTION_BY_ID.get(id);
  if (!action) throw new Error(`Unknown government action "${id}"`);
  return action;
}
