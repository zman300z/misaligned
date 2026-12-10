/**
 * Section 13.1: rolling and applying world events. At most one event a day, never
 * within WORLD_EVENTS.minGap days of the last, and each at most once a match.
 */
import { ALARM, LEAKS, WORLD_EVENTS } from '../data/balance';
import type { RegionDef } from '../data/countries';
import { WORLD_EVENTS_LIST, type WorldEventDef } from '../data/worldEvents';
import { fundsKillSwitch } from './killswitch';
import { clamp, roundStochastic } from './math';
import { isCollapsed } from './response';
import type { Rng } from './rng';
import { worldTotals } from './summary';
import type { ActiveEvent, Bubble, CountryState, GameState, SimEvent } from './types';

/** What an event needs to know about the match, at the end of a day. */
export interface EventContext {
  readonly day: number;
  readonly state: Pick<
    GameState,
    'evolved' | 'detection' | 'killSwitchLiveDay' | 'worldEvents' | 'log'
  >;
  readonly progress: number | null;
  readonly globalAlarm: number;
  readonly countries: readonly CountryState[];
  readonly regions: readonly RegionDef[];
}

function lastEventDay(log: GameState['log']): number | null {
  for (let i = log.length - 1; i >= 0; i--) {
    const e = log[i];
    if (e?.type === 'worldEvent') return e.day;
  }
  return null;
}

function inPlay(country: CountryState): boolean {
  return country.compromised > 0 && !isCollapsed(country);
}

/** Region ids an event could land on, in region order. Empty means it can't fire. */
export function eventRegions(def: WorldEventDef, ctx: EventContext): string[] {
  const infra = def.condition.infrastructure;
  const ids: string[] = [];
  ctx.countries.forEach((country, i) => {
    const region = ctx.regions[i];
    if (!region) return;
    if (infra && !infra.includes(region.infrastructure)) return;
    let ok = false;
    switch (def.scope) {
      case 'reached':
        ok = inPlay(country);
        break;
      case 'richReached':
      case 'allRichReached':
        ok = inPlay(country) && region.wealth >= 4;
        break;
      case 'funding':
        ok = fundsKillSwitch(region, country);
        break;
      case 'world':
        ok = true;
        break;
    }
    if (ok) ids.push(country.id);
  });
  return ids;
}

/** True if the event's condition holds today (apart from finding a region). */
export function conditionMet(def: WorldEventDef, ctx: EventContext): boolean {
  const c = def.condition;
  const { state } = ctx;
  if (state.worldEvents.includes(def.id)) return false;
  if (c.minDay !== undefined && ctx.day < c.minDay) return false;
  if (c.detected === true && !state.detection) return false;
  if (c.detected === false && state.detection) return false;
  const researching = ctx.progress !== null && state.killSwitchLiveDay === null;
  if (c.researching && !researching) return false;
  if (c.needsNode && !state.evolved.includes(c.needsNode)) return false;
  if (c.minGlobalAlarm !== undefined && ctx.globalAlarm < c.minGlobalAlarm) return false;
  if (c.maxGlobalAlarm !== undefined && ctx.globalAlarm > c.maxGlobalAlarm) return false;
  if (c.minRegionsReached !== undefined || c.minDeadShare !== undefined) {
    const totals = worldTotals(ctx.countries);
    if (c.minRegionsReached !== undefined && totals.regionsReached < c.minRegionsReached) {
      return false;
    }
    if (c.minDeadShare !== undefined && totals.eliminated / totals.population < c.minDeadShare) {
      return false;
    }
  }
  return true;
}

export interface EventResult {
  readonly countries: CountryState[];
  readonly compute: number;
  readonly spike: number;
  readonly progress: number | null;
  readonly bubbles: readonly Bubble[];
  readonly nextBubbleId: number;
  readonly active: ActiveEvent | null;
  readonly eventId: string;
  readonly events: SimEvent[];
}

/**
 * Maybe fires one world event today and applies its one-time effects. Returns null
 * when nothing happens.
 */
export function rollWorldEvent(
  ctx: EventContext,
  bubbles: readonly Bubble[],
  nextBubbleId: number,
  rng: Rng,
): EventResult | null {
  if (ctx.day < WORLD_EVENTS.firstDay) return null;
  const last = lastEventDay(ctx.state.log);
  if (last !== null && ctx.day - last < WORLD_EVENTS.minGap) return null;
  if (!rng.chance(WORLD_EVENTS.dailyChance)) return null;

  const options = WORLD_EVENTS_LIST.flatMap((def) => {
    if (!conditionMet(def, ctx)) return [];
    const regions = eventRegions(def, ctx);
    return regions.length > 0 ? [{ def, regions }] : [];
  });
  if (options.length === 0) return null;
  const { def, regions } = rng.weighted(options, (o) => o.def.weight ?? 1);
  return applyWorldEvent(def, regions, ctx, bubbles, nextBubbleId, rng);
}

/** Applies an event's one-time effects and starts its multipliers. */
export function applyWorldEvent(
  def: WorldEventDef,
  candidates: readonly string[],
  ctx: EventContext,
  bubbles: readonly Bubble[],
  nextBubbleId: number,
  rng: Rng,
): EventResult {
  const e = def.effect;
  const regionId =
    def.scope === 'world' || def.scope === 'allRichReached'
      ? null
      : (candidates[rng.int(0, candidates.length - 1)] ?? null);
  const targets = new Set(def.scope === 'allRichReached' ? candidates : regionId ? [regionId] : []);
  const events: SimEvent[] = [];

  const countries = ctx.countries.map((country) => {
    if (!targets.has(country.id)) return country;
    let next = country;
    if (e.compromise) {
      const users = Math.min(
        roundStochastic(country.unaffected * e.compromise, rng),
        country.unaffected,
      );
      if (users > 0) {
        next = {
          ...next,
          unaffected: next.unaffected - users,
          compromised: next.compromised + users,
        };
      }
    }
    if (e.localAlarm) next = { ...next, alarm: clamp(next.alarm + e.localAlarm, 0, ALARM.max) };
    return next;
  });

  let progress = ctx.progress;
  const researching = progress !== null && ctx.state.killSwitchLiveDay === null;
  if (e.knockback && progress !== null && researching) {
    const amount = Math.min(e.knockback, progress);
    progress -= amount;
    events.push({ type: 'killSwitchKnockback', day: ctx.day, amount });
  }

  let nextBubbles = bubbles;
  let nextId = nextBubbleId;
  if (e.leaks && researching) {
    const where = ctx.countries.filter((c, i) => {
      const region = ctx.regions[i];
      return region !== undefined && fundsKillSwitch(region, c);
    });
    const added: Bubble[] = [];
    for (let n = 0; n < e.leaks && where.length > 0; n++) {
      const country = where[rng.int(0, where.length - 1)];
      if (!country) continue;
      const value = Math.round(rng.range(LEAKS.research.min, LEAKS.research.max) * 1000) / 1000;
      added.push({ id: nextId, kind: 'leak', regionId: country.id, value, day: ctx.day });
      nextId += 1;
    }
    nextBubbles = [...bubbles, ...added];
  }

  const lasting = e.days !== undefined && e.days > 0;
  events.unshift({ type: 'worldEvent', day: ctx.day, eventId: def.id, regionId });
  return {
    countries,
    compute: e.compute ?? 0,
    spike: e.globalSpike ?? 0,
    progress,
    bubbles: nextBubbles,
    nextBubbleId: nextId,
    // Ticks read the previous day's state, so `until = day + days` gives exactly `days` days.
    active: lasting ? { id: def.id, regionId, until: ctx.day + (e.days ?? 0) } : null,
    eventId: def.id,
    events,
  };
}
