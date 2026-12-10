/**
 * Section 7.5: the Kill Switch.
 *
 * Research starts at the first detection. Each day:
 *
 *   research  = Σ regions [ funding × wealthWeight × dataCenterBonus × functioning ]
 *   progress += research × (1 + Treaty) / requirement
 *
 * Rich regions fund the project from the start; others join once their alarm passes
 * `fundingAlarm` (or they host seized labs). Funding grows with local and global alarm
 * and with Disruption. Functioning
 * falls as a region's people are eliminated, and a collapsed region does nothing.
 * The requirement grows with Capabilities and with panic from mass deaths.
 *
 * At 100% the Kill Switch goes live. Deployment reaches rich regions first, then the
 * rest, and in each one returns compromised people to unaffected while blocking new
 * spread.
 */
import { KILL_SWITCH, type StatBlock } from '../data/balance';
import type { RegionDef } from '../data/countries';
import { govAction, type GovActionId } from '../data/govActions';
import { clamp, roundStochastic } from './math';
import { hasLabs, isCollapsed } from './response';
import type { Rng } from './rng';
import { killSwitchDifficulty, type Modifiers } from './stats';
import type { CountryState, GameState } from './types';

/** How well a region still works: 1 untouched, falling with eliminations, 0 if collapsed. */
export function functioning(country: CountryState): number {
  if (isCollapsed(country) || country.population <= 0) return 0;
  const eliminatedShare = country.eliminated / country.population;
  return Math.pow(clamp(1 - eliminatedShare, 0, 1), KILL_SWITCH.functioningExponent);
}

/**
 * True if a region is paying for Kill Switch research: rich regions always do once the
 * project exists, others once they are alarmed, and any region hosting seized labs.
 */
export function fundsKillSwitch(region: RegionDef, country: CountryState): boolean {
  if (isCollapsed(country)) return false;
  return (
    region.wealth >= KILL_SWITCH.richFunderWealth ||
    country.alarm >= KILL_SWITCH.fundingAlarm ||
    hasLabs(country)
  );
}

export interface ResearchContext {
  readonly globalAlarm: number;
  readonly stats: StatBlock;
  readonly mods: Modifiers;
  /** Global actions taken: the Summit and the Treaty change research. */
  readonly globalActions: readonly GovActionId[];
  /** Days since detection, for archetypes whose research starts slow. */
  readonly daysResearching?: number;
}

/** Research speed from difficulty and world events, and a slow start for Defense Contract AI. */
export function researchSpeed(ctx: ResearchContext): number {
  const speed = ctx.mods.rules.difficulty.researchSpeed * ctx.mods.events.research;
  const ramp = ctx.mods.rules.archetype.rules.researchRamp;
  if (!ramp) return speed;
  const t = clamp((ctx.daysResearching ?? 0) / ramp.days, 0, 1);
  return speed * (ramp.start + (1 - ramp.start) * t);
}

function globalEffect(
  ctx: ResearchContext,
  pick: (e: ReturnType<typeof govAction>['effects']) => number | undefined,
): number {
  let total = 0;
  for (const id of ctx.globalActions) total += pick(govAction(id).effects) ?? 0;
  return total;
}

/** How hard a funding region pushes, before its wealth and labs. */
export function funding(region: RegionDef, country: CountryState, ctx: ResearchContext): number {
  if (!fundsKillSwitch(region, country)) return 0;
  const f = KILL_SWITCH.funding;
  const base = f.base + (f.local * country.alarm) / 100 + (f.global * ctx.globalAlarm) / 100;
  const disruption = 1 + Math.max(0, ctx.stats.disruption) * KILL_SWITCH.disruptionFunding;
  const rich = region.wealth >= 4 ? 1 + globalEffect(ctx, (e) => e.richFunding) : 1;
  return base * disruption * rich * ctx.mods.killSwitchFunding;
}

/** Data centers help research; seized ones (labs) help a lot more. */
export function labMultiplier(region: RegionDef, country: CountryState): number {
  const labs = hasLabs(country) ? region.dataCenters : 0;
  return 1 + region.dataCenters * KILL_SWITCH.dataCenterBonus + labs * KILL_SWITCH.labBonus;
}

/** Research points a region adds today. */
export function regionResearch(
  region: RegionDef,
  country: CountryState,
  ctx: ResearchContext,
): number {
  return (
    funding(region, country, ctx) *
    KILL_SWITCH.wealthWeight[region.wealth] *
    labMultiplier(region, country) *
    functioning(country)
  );
}

/** Research points needed: the base, raised by Capabilities and by panic over mass deaths. */
export function requirement(
  state: Pick<GameState, 'evolved'>,
  worldEliminatedShare: number,
): number {
  return (
    KILL_SWITCH.requirement *
    killSwitchDifficulty(state) *
    (1 + KILL_SWITCH.panic * clamp(worldEliminatedShare, 0, 1))
  );
}

/** Progress made today, as a share of the whole project. */
export function dailyProgress(
  regions: readonly RegionDef[],
  countries: readonly CountryState[],
  ctx: ResearchContext,
  needed: number,
): number {
  let research = 0;
  countries.forEach((country, i) => {
    const region = regions[i];
    if (region) research += regionResearch(region, country, ctx);
  });
  const boost = 1 + globalEffect(ctx, (e) => e.researchBoost);
  return needed > 0 ? (research * boost * researchSpeed(ctx)) / needed : 0;
}

/** Milestones (0.25, 0.5, ...) passed when progress moves from `before` to `after`. */
export function milestonesPassed(before: number, after: number): number[] {
  return KILL_SWITCH.milestones.filter((m) => before < m && after >= m);
}

/** The day deployment reaches a region: rich regions first, collapsed ones last. */
export function deploymentStartDay(
  region: RegionDef,
  country: CountryState,
  liveDay: number,
): number {
  if (isCollapsed(country)) return liveDay + KILL_SWITCH.collapsedDelayDays;
  return liveDay + KILL_SWITCH.deployDelayDays[region.wealth];
}

/** Coverage tomorrow: grows once deployment has reached the region. */
export function nextPatch(
  region: RegionDef,
  country: CountryState,
  day: number,
  liveDay: number | null,
): number {
  if (liveDay === null || day < deploymentStartDay(region, country, liveDay)) return country.patch;
  const growth = isCollapsed(country) ? KILL_SWITCH.collapsedPatchGrowth : KILL_SWITCH.patchGrowth;
  return Math.min(1, country.patch + growth);
}

/**
 * Compromised people the deployed Kill Switch returns to unaffected today. The rate
 * climbs the longer it has been deployed in the region, and a small floor clears the
 * last few, so the end race takes weeks, not months.
 */
export function deployed(
  country: CountryState,
  mods: Modifiers,
  rng: Rng,
  daysDeployed = 0,
): number {
  if (country.patch <= 0 || country.compromised <= 0) return 0;
  const resist = 1 - mods.deploymentResist;
  const ramp = 1 + KILL_SWITCH.deployAcceleration * Math.max(0, daysDeployed);
  const share = clamp(KILL_SWITCH.deployRate * country.patch * ramp * resist, 0, 1);
  const floor = KILL_SWITCH.deployFloor * country.patch * resist;
  const expected = Math.max(country.compromised * share, floor);
  return Math.min(roundStochastic(expected, rng), country.compromised);
}

/**
 * Days left at the recent pace, from the last week of history, or null when the
 * project hasn't started, is live, or isn't moving.
 */
export function etaDays(progress: readonly (number | null)[]): number | null {
  const recent = progress.slice(-8).filter((p): p is number => p !== null);
  if (recent.length < 2) return null;
  const first = recent[0] ?? 0;
  const last = recent[recent.length - 1] ?? 0;
  if (last >= 1) return null;
  const rate = (last - first) / (recent.length - 1);
  if (rate <= 0) return null;
  return Math.ceil((1 - last) / rate);
}
