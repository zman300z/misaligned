/**
 * Section 8: humanity's response. Regions take local government actions as their
 * alarm rises; the world takes global ones. An action's effects (reach penalties,
 * closed routes, slower eliminations) are worked out from the list of actions taken,
 * HALCYON's resistances and collapse, at the start of every day.
 */
import { RESPONSE } from '../data/balance';
import type { RegionDef } from '../data/countries';
import { DIFFICULTY_BY_ID, type DifficultyDef } from '../data/difficulties';
import {
  GLOBAL_ACTIONS,
  govAction,
  LOCAL_ACTIONS,
  type GovActionDef,
  type GovActionId,
} from '../data/govActions';
import { effectiveRegulation } from './alarm';
import { clamp, roundStochastic } from './math';
import type { Rng } from './rng';
import type { Modifiers } from './stats';
import type { CountryBlocks, CountryState, SimEvent } from './types';

export const OPEN_ROUTES: CountryBlocks = {
  airGapped: false,
  cablesCut: false,
  satelliteBlocked: false,
};

export function hasAction(country: CountryState, id: GovActionId): boolean {
  return country.actions.includes(id);
}

export function isCollapsed(country: CountryState): boolean {
  return country.collapsedOnDay !== null;
}

/** Seized data centers are Kill Switch labs and no longer pay HALCYON. */
export function hasLabs(country: CountryState): boolean {
  return country.actions.some((id) => govAction(id).effects.labs === true);
}

/** Regions under audit leak Kill Switch research. */
export function isAudited(country: CountryState): boolean {
  return (
    !isCollapsed(country) && country.actions.some((id) => govAction(id).effects.leaks === true)
  );
}

export interface ResponseEffects {
  readonly blocks: CountryBlocks;
  readonly reachPenalty: number;
  readonly lethalityPenalty: number;
}

/**
 * What a region's actions add up to today. Reach penalties combine as
 * 1 − Π(1 − penalty): two 40% cuts leave 36% of reach, not 20%. A collapsed region
 * has no government left to enforce anything.
 */
export function responseEffects(country: CountryState, mods: Modifiers): ResponseEffects {
  if (isCollapsed(country)) {
    return { blocks: OPEN_ROUTES, reachPenalty: 0, lethalityPenalty: 0 };
  }
  let reachKept = 1;
  let lethalityKept = 1;
  let blocks = OPEN_ROUTES;
  for (const id of country.actions) {
    const e = govAction(id).effects;
    if (e.reachPenalty) {
      let penalty = e.reachPenalty;
      if (e.resistible) penalty *= 1 - mods.penaltyResist;
      if (e.ban) penalty *= 1 - mods.banBypass;
      reachKept *= 1 - clamp(penalty, 0, 1);
    }
    if (e.lethalityPenalty) lethalityKept *= 1 - clamp(e.lethalityPenalty, 0, 1);
    if (e.block && !blocks[e.block]) blocks = { ...blocks, [e.block]: true };
  }
  return { blocks, reachPenalty: 1 - reachKept, lethalityPenalty: 1 - lethalityKept };
}

function sameBlocks(a: CountryBlocks, b: CountryBlocks): boolean {
  return (
    a.airGapped === b.airGapped &&
    a.cablesCut === b.cablesCut &&
    a.satelliteBlocked === b.satelliteBlocked
  );
}

/** Brings every region's penalties and blocks up to date. Unchanged regions keep their object. */
export function refreshResponse(
  countries: readonly CountryState[],
  mods: Modifiers,
): CountryState[] {
  return countries.map((country) => {
    const e = responseEffects(country, mods);
    if (
      sameBlocks(e.blocks, country.blocks) &&
      e.reachPenalty === country.reachPenalty &&
      e.lethalityPenalty === country.lethalityPenalty
    ) {
      return country;
    }
    return { ...country, ...e };
  });
}

/** What global actions and Kill Switch triggers look at. */
export interface ResponseContext {
  readonly globalAlarm: number;
  /** Kill Switch progress, or null before the project starts. */
  readonly killSwitchProgress: number | null;
  /** How eager governments are. Defaults to Normal. */
  readonly difficulty?: DifficultyDef;
}

const NORMAL = DIFFICULTY_BY_ID.get('normal') as DifficultyDef;

function difficultyOf(ctx: ResponseContext): DifficultyDef {
  return ctx.difficulty ?? NORMAL;
}

/** The global alarm an action needs, after difficulty (the Treaty forms earlier on hard). */
function globalAlarmNeeded(action: GovActionDef, ctx: ResponseContext): number | undefined {
  const needed = action.trigger.globalAlarm;
  if (needed === undefined) return undefined;
  return action.id === 'treaty' ? needed * difficultyOf(ctx).treatyAlarm : needed;
}

function killSwitchReady(action: GovActionDef, ctx: ResponseContext): boolean {
  const t = action.trigger;
  if (t.needsKillSwitch && ctx.killSwitchProgress === null) return false;
  if (t.minKillSwitch !== undefined && (ctx.killSwitchProgress ?? 0) < t.minKillSwitch) {
    return false;
  }
  return true;
}

/** True if a region meets everything a local action needs, apart from the dice. */
export function localTriggerMet(
  action: GovActionDef,
  region: RegionDef,
  country: CountryState,
  ctx: ResponseContext,
): boolean {
  const t = action.trigger;
  if (isCollapsed(country) || hasAction(country, action.id)) return false;
  const difficulty = difficultyOf(ctx);
  if (action.id === 'data-center-seizure' && !difficulty.seizures) return false;
  if (t.localAlarm !== undefined && country.alarm < t.localAlarm * difficulty.actionTrigger) {
    return false;
  }
  const globalNeeded = globalAlarmNeeded(action, ctx);
  if (globalNeeded !== undefined && ctx.globalAlarm < globalNeeded) return false;
  if (t.minRegulation !== undefined && region.regulation < t.minRegulation) return false;
  if (t.needsCableHub && !region.hasCableHub) return false;
  if (t.needsSatellite && !region.hasSatelliteGround) return false;
  if (t.needsLandNeighbors && region.landNeighbors.length === 0) return false;
  if (t.needsDataCenters && region.dataCenters <= 0) return false;
  return killSwitchReady(action, ctx);
}

/** The next local action a region would take, in escalation order, or null. */
export function nextLocalAction(
  region: RegionDef,
  country: CountryState,
  ctx: ResponseContext,
): GovActionDef | null {
  return LOCAL_ACTIONS.find((a) => localTriggerMet(a, region, country, ctx)) ?? null;
}

/**
 * Chance that a region acts when its check comes up: higher where regulation is
 * strict. Regulatory Capture lowers regulation everywhere and slows rich regions further.
 */
export function actionChance(region: RegionDef, mods: Modifiers): number {
  const richSlowdown = region.wealth >= 4 ? 1 - mods.regulationResist : 1;
  return clamp(
    RESPONSE.chance *
      (RESPONSE.regulationFloor + effectiveRegulation(region, mods)) *
      richSlowdown *
      mods.rules.difficulty.actionChance,
    0,
    1,
  );
}

/** True on the days a region considers new actions; regions take turns. */
export function checksToday(day: number, index: number): boolean {
  return (day + index) % RESPONSE.checkDays === 0;
}

/**
 * Local actions for one day. Each region whose check comes up may take at most one
 * new action: the first in escalation order whose trigger it meets.
 */
export function takeLocalActions(
  day: number,
  regions: readonly RegionDef[],
  countries: readonly CountryState[],
  mods: Modifiers,
  ctx: ResponseContext,
  rng: Rng,
): { countries: CountryState[]; events: SimEvent[] } {
  const events: SimEvent[] = [];
  const next = countries.map((country, i) => {
    const region = regions[i];
    if (!region || !checksToday(day, i)) return country;
    const action = nextLocalAction(region, country, ctx);
    if (!action || !rng.chance(actionChance(region, mods))) return country;
    events.push({ type: 'govAction', day, actionId: action.id, regionId: country.id });
    return { ...country, actions: [...country.actions, action.id] };
  });
  return { countries: next, events };
}

/** True if the world would take a global action today. */
export function globalTriggerMet(
  action: GovActionDef,
  taken: readonly GovActionId[],
  ctx: ResponseContext,
): boolean {
  if (taken.includes(action.id)) return false;
  const needed = globalAlarmNeeded(action, ctx);
  if (needed !== undefined && ctx.globalAlarm < needed) return false;
  return killSwitchReady(action, ctx);
}

/** The region an EMP strike targets: the functioning region with the most users. */
export function empTarget(countries: readonly CountryState[]): CountryState | null {
  let best: CountryState | null = null;
  for (const c of countries) {
    if (isCollapsed(c) || c.compromised <= 0) continue;
    if (!best || c.compromised > best.compromised) best = c;
  }
  return best;
}

/**
 * Global actions for one day. Each fires once, the first day its trigger is met.
 * An EMP cuts off a share of the users in its target region.
 */
export function takeGlobalActions(
  day: number,
  countries: readonly CountryState[],
  taken: readonly GovActionId[],
  ctx: ResponseContext,
  rng: Rng,
): { countries: CountryState[]; taken: GovActionId[]; events: SimEvent[] } {
  let next = [...countries];
  const nowTaken = [...taken];
  const events: SimEvent[] = [];
  for (const action of GLOBAL_ACTIONS) {
    if (!globalTriggerMet(action, nowTaken, ctx)) continue;
    nowTaken.push(action.id);
    let regionId: string | null = null;
    const share = action.effects.empShare;
    if (share) {
      const target = empTarget(next);
      if (target) {
        regionId = target.id;
        const cut = Math.min(roundStochastic(target.compromised * share, rng), target.compromised);
        next = next.map((c) =>
          c.id === target.id
            ? { ...c, compromised: c.compromised - cut, unaffected: c.unaffected + cut }
            : c,
        );
      }
    }
    events.push({ type: 'govAction', day, actionId: action.id, regionId });
  }
  return { countries: next, taken: nowTaken, events };
}
