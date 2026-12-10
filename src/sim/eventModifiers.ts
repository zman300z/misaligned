/**
 * The lasting multipliers of running world events (Section 13.1), folded into one
 * object the spread, alarm, research and income formulas read through Modifiers.
 */
import type { Route } from '../data/balance';
import { WORLD_EVENT_BY_ID } from '../data/worldEvents';
import type { ActiveEvent } from './types';

export interface EventModifiers {
  /** Local reach multiplier everywhere. */
  readonly worldReach: number;
  /** Local reach multiplier by region id. */
  readonly reach: ReadonlyMap<string, number>;
  /** Crossing chance multiplier from a region, by id. */
  readonly crossing: ReadonlyMap<string, number>;
  /** Crossing chance multiplier by route, everywhere. */
  readonly routes: Readonly<Record<Route, number>>;
  readonly research: number;
  readonly alarm: number;
  readonly income: number;
}

export const NO_EVENTS: EventModifiers = {
  worldReach: 1,
  reach: new Map(),
  crossing: new Map(),
  routes: { land: 1, cable: 1, satellite: 1 },
  research: 1,
  alarm: 1,
  income: 1,
};

/** True while an event's multipliers still apply on `day`. */
export function isRunning(active: ActiveEvent, day: number): boolean {
  return day < active.until;
}

export function eventModifiers(active: readonly ActiveEvent[], day: number): EventModifiers {
  const running = active.filter((a) => isRunning(a, day));
  if (running.length === 0) return NO_EVENTS;
  let worldReach = 1;
  let research = 1;
  let alarm = 1;
  let income = 1;
  const reach = new Map<string, number>();
  const crossing = new Map<string, number>();
  const routes: Record<Route, number> = { land: 1, cable: 1, satellite: 1 };
  for (const a of running) {
    const e = WORLD_EVENT_BY_ID.get(a.id)?.effect;
    if (!e) continue;
    if (e.reach !== undefined) {
      if (a.regionId === null) worldReach *= e.reach;
      else reach.set(a.regionId, (reach.get(a.regionId) ?? 1) * e.reach);
    }
    if (e.crossing !== undefined && a.regionId !== null) {
      crossing.set(a.regionId, (crossing.get(a.regionId) ?? 1) * e.crossing);
    }
    for (const [route, mult] of Object.entries(e.routes ?? {}) as [Route, number][]) {
      routes[route] *= mult;
    }
    research *= e.research ?? 1;
    alarm *= e.alarm ?? 1;
    income *= e.income ?? 1;
  }
  return { worldReach, reach, crossing, routes, research, alarm, income };
}
