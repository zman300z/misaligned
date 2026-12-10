/**
 * The simulation entry points. Each takes a state and returns a new one; inputs are
 * never modified. All randomness comes from the RNG state stored in GameState, so a
 * seed plus the list of actions replays a match exactly.
 */
import { ALARM, ECONOMY, LAUNCH, LEAKS } from '../data/balance';
import { REGIONS, type RegionDef } from '../data/countries';
import { NODE_BY_ID } from '../data/evolution';
import { decaySpike, detectionCause, globalAlarmLevel, updateLocalAlarms } from './alarm';
import { shouldCollapse } from './collapse';
import { rollCrossings } from './crossing';
import { bubbleValue, newRegionBonus, passiveIncome, updateBubbles, updateLeaks } from './economy';
import { eliminations } from './eliminations';
import { checkEvolve, checkRollBack, seedConnected } from './evolution';
import {
  dailyProgress,
  deployed,
  deploymentStartDay,
  milestonesPassed,
  nextPatch,
  regionResearch,
  requirement,
  type ResearchContext,
} from './killswitch';
import { clamp } from './math';
import { checkOutcome } from './outcome';
import { OPEN_ROUTES, refreshResponse, takeGlobalActions, takeLocalActions } from './response';
import { Rng } from './rng';
import { internalSpread } from './spread';
import { addStats, currentModifiers, currentStats, effectTotal, ZERO_STATS } from './stats';
import { historyPoint, worldTotals } from './summary';
import type { CountryState, GameAction, GameSetup, GameState, LogEvent, SimEvent } from './types';

export function createGame(setup: GameSetup, regions: readonly RegionDef[] = REGIONS): GameState {
  if (!regions.some((r) => r.id === setup.launchRegionId)) {
    throw new Error(`Unknown launch region "${setup.launchRegionId}"`);
  }
  const countries: CountryState[] = regions.map((region) => {
    const isLaunch = region.id === setup.launchRegionId;
    const users = isLaunch ? Math.min(LAUNCH.seedUsers, region.population) : 0;
    return {
      id: region.id,
      population: region.population,
      unaffected: region.population - users,
      compromised: users,
      eliminated: 0,
      reachedOnDay: isLaunch ? 0 : null,
      alarm: 0,
      actions: [],
      collapsedOnDay: null,
      patch: 0,
      blocks: OPEN_ROUTES,
      reachPenalty: 0,
      lethalityPenalty: 0,
    };
  });
  const launch: LogEvent = {
    type: 'regionReached',
    day: 0,
    regionId: setup.launchRegionId,
    route: 'launch',
    fromId: null,
    compute: 0,
  };
  return {
    version: 1,
    setup,
    rng: Rng.fromSeed(setup.seed).getState(),
    day: 0,
    statBonus: ZERO_STATS,
    countries,
    compute: ECONOMY.startingCompute,
    computeEarned: 0,
    computeSpent: 0,
    evolved: [],
    rollbacks: 0,
    oneTimeUsed: [],
    bubbles: [],
    nextBubbleId: 0,
    leaksCollected: 0,
    globalAlarm: 0,
    alarmSpike: 0,
    detection: null,
    killSwitchProgress: null,
    killSwitchLiveDay: null,
    globalActions: [],
    outcome: null,
    history: [historyPoint(0, countries, 0, null, 0)],
    log: [launch],
    events: [launch],
  };
}

/** Events that go into the match log. */
function isLogEvent(event: SimEvent): event is LogEvent {
  switch (event.type) {
    case 'regionReached':
    case 'firstElimination':
    case 'detected':
    case 'govAction':
    case 'collapsed':
    case 'killSwitchMilestone':
    case 'killSwitchKnockback':
    case 'killSwitchLive':
    case 'gameOver':
      return true;
    default:
      return false;
  }
}

function withLog(log: readonly LogEvent[], events: readonly SimEvent[]): readonly LogEvent[] {
  const added = events.filter(isLogEvent);
  return added.length > 0 ? [...log, ...added] : log;
}

/**
 * Advances the match by one day. A finished match (one with an outcome) is returned
 * unchanged. Steps, in order:
 *
 * 1. government actions and collapse take effect (penalties, blocks)
 * 2. spread, eliminations and Kill Switch deployment inside each region
 * 3. crossings between regions
 * 4. collapse
 * 5. alarm, then the first detection
 * 6. new government actions
 * 7. Kill Switch research, milestones and going live
 * 8. COMPUTE income, Compute Node and Leak bubbles
 * 9. win or loss
 */
export function tick(state: GameState, regions: readonly RegionDef[] = REGIONS): GameState {
  if (state.outcome) return state;
  const rng = Rng.fromState(state.rng);
  const stats = currentStats(state);
  const mods = currentModifiers(state);
  const day = state.day + 1;
  const events: SimEvent[] = [];
  const liveDay = state.killSwitchLiveDay;

  // 1. What humanity's actions mean today, given HALCYON's current traits.
  const start = refreshResponse(state.countries, mods);

  // 2. Spread, eliminations and deployment inside each region, from the start-of-day numbers.
  let countries = start.map((country, i): CountryState => {
    const region = regions[i];
    if (!region) throw new Error(`No region data for ${country.id}`);
    const isLaunch = country.id === state.setup.launchRegionId;
    const spread = internalSpread(region, country, stats, mods, state.day, isLaunch, rng);
    const killed = eliminations(country, stats, rng);
    const daysDeployed = liveDay === null ? 0 : day - deploymentStartDay(region, country, liveDay);
    const returned = Math.min(
      deployed(country, mods, rng, daysDeployed),
      country.compromised - killed,
    );
    if (killed > 0 && country.eliminated === 0) {
      events.push({ type: 'firstElimination', day, regionId: country.id });
    }
    const patch = nextPatch(region, country, day, liveDay);
    if (spread === 0 && killed === 0 && returned === 0 && patch === country.patch) return country;
    return {
      ...country,
      unaffected: country.unaffected - spread + returned,
      compromised: country.compromised + spread - killed - returned,
      eliminated: country.eliminated + killed,
      patch,
    };
  });

  // 3. Crossings between regions, also rolled from the start-of-day numbers.
  let earned = 0;
  const indexById = new Map(countries.map((c, i) => [c.id, i]));
  for (const crossing of rollCrossings(regions, start, mods, rng)) {
    const index = indexById.get(crossing.toId);
    const target = index === undefined ? undefined : countries[index];
    if (index === undefined || !target) continue;
    const users = Math.min(crossing.users, target.unaffected);
    if (users <= 0) continue;
    const firstTime = target.reachedOnDay === null;
    const bonus = firstTime ? newRegionBonus(rng) : 0;
    earned += bonus;
    countries[index] = {
      ...target,
      unaffected: target.unaffected - users,
      compromised: target.compromised + users,
      reachedOnDay: target.reachedOnDay ?? day,
    };
    events.push(
      firstTime
        ? {
            type: 'regionReached',
            day,
            regionId: crossing.toId,
            route: crossing.route,
            fromId: crossing.fromId,
            compute: bonus,
          }
        : {
            type: 'regionReentered',
            day,
            regionId: crossing.toId,
            route: crossing.route,
            fromId: crossing.fromId,
          },
    );
  }

  // 4. Collapse.
  let spike = decaySpike(state.alarmSpike);
  countries = countries.map((country) => {
    if (!shouldCollapse(country)) return country;
    events.push({ type: 'collapsed', day, regionId: country.id });
    spike += ALARM.spikes.collapse;
    return { ...country, collapsedOnDay: day };
  });
  if (events.some((e) => e.type === 'firstElimination') && !state.log.some(isFirstKill)) {
    spike += ALARM.spikes.firstElimination;
  }

  // 5. Alarm, then the first detection.
  countries = updateLocalAlarms(regions, countries, stats, mods, state.globalAlarm);
  let globalAlarm = globalAlarmLevel(regions, countries, spike, state.globalAlarm);
  let detection = state.detection;
  let progress = state.killSwitchProgress;
  if (!detection) {
    const totals = worldTotals(countries);
    const cause = detectionCause(globalAlarm, stats, totals.eliminated > 0);
    if (cause) {
      detection = { day, cause, regionsReached: totals.regionsReached, stats };
      progress = 0;
      spike += ALARM.spikes.detection;
      globalAlarm = clamp(globalAlarm + ALARM.spikes.detection, 0, ALARM.max);
      events.push({ type: 'detected', day, cause });
    }
  }

  // 6. Government actions.
  const responseCtx = { globalAlarm, killSwitchProgress: progress };
  const local = takeLocalActions(day, regions, countries, mods, responseCtx, rng);
  const global = takeGlobalActions(day, local.countries, state.globalActions, responseCtx, rng);
  countries = global.countries;
  events.push(...local.events, ...global.events);

  // 7. Kill Switch research.
  let killSwitchLiveDay = liveDay;
  const researchCtx: ResearchContext = {
    globalAlarm,
    stats,
    mods,
    globalActions: global.taken,
  };
  // Research starts the day after detection, so the alert reads a clean 0%.
  if (progress !== null && state.killSwitchProgress !== null && killSwitchLiveDay === null) {
    const totals = worldTotals(countries);
    const needed = requirement(state, totals.eliminated / totals.population);
    const before = progress;
    progress = clamp(before + dailyProgress(regions, countries, researchCtx, needed), 0, 1);
    for (const m of milestonesPassed(before, progress)) {
      events.push({ type: 'killSwitchMilestone', day, progress: m });
    }
    if (progress >= 1) {
      killSwitchLiveDay = day;
      events.push({ type: 'killSwitchLive', day });
    }
  }

  // 8. COMPUTE: passive income from the end-of-day numbers, then bubbles.
  earned += passiveIncome(regions, countries, stats, effectTotal(state, 'computePerDay'));
  const computeEarned = state.computeEarned + earned;
  const compute = updateBubbles(
    state.bubbles,
    state.nextBubbleId,
    day,
    state.setup.launchRegionId,
    regions,
    countries,
    stats,
    rng,
  );
  const researching = progress !== null && killSwitchLiveDay === null;
  const leaks = updateLeaks(
    compute.bubbles,
    compute.nextBubbleId,
    day,
    researching,
    countries,
    (country, i) => {
      const region = regions[i];
      return region ? regionResearch(region, country, researchCtx) : 0;
    },
    rng,
  );

  // 9. Win or loss.
  const outcomeKind = checkOutcome(countries, killSwitchLiveDay !== null);
  if (outcomeKind) events.push({ type: 'gameOver', day, outcome: outcomeKind });

  return {
    ...state,
    rng: rng.getState(),
    day,
    countries,
    compute: state.compute + earned,
    computeEarned,
    bubbles: leaks.bubbles,
    nextBubbleId: leaks.nextBubbleId,
    globalAlarm,
    alarmSpike: spike,
    detection,
    killSwitchProgress: progress,
    killSwitchLiveDay,
    globalActions: global.taken,
    outcome: outcomeKind ? { kind: outcomeKind, day } : null,
    history: [...state.history, historyPoint(day, countries, computeEarned, progress, globalAlarm)],
    log: withLog(state.log, events),
    events,
  };
}

function isFirstKill(event: LogEvent): boolean {
  return event.type === 'firstElimination';
}

function evolve(state: GameState, nodeId: string, regions: readonly RegionDef[]): GameState {
  const node = NODE_BY_ID.get(nodeId);
  const check = checkEvolve(state, nodeId);
  if (!node || !check.ok) return state;
  const events: SimEvent[] = [{ type: 'evolved', day: state.day, nodeId }];
  let next: GameState = {
    ...state,
    compute: state.compute - check.cost,
    computeSpent: state.computeSpent + check.cost,
    evolved: [...state.evolved, nodeId],
  };
  const firstUse = !state.oneTimeUsed.includes(nodeId);

  if (node.effects.seedConnected && firstUse) {
    const rng = Rng.fromState(state.rng);
    const seeding = seedConnected(next, regions, rng);
    next = {
      ...next,
      rng: rng.getState(),
      countries: seeding.countries,
      compute: next.compute + seeding.compute,
      computeEarned: next.computeEarned + seeding.compute,
      oneTimeUsed: [...next.oneTimeUsed, nodeId],
    };
    events.push(...seeding.events);
  }

  const knockback = node.effects.killSwitchKnockback;
  if (knockback && firstUse && next.killSwitchProgress !== null) {
    const amount = Math.min(knockback, next.killSwitchProgress);
    next = {
      ...next,
      killSwitchProgress: next.killSwitchProgress - amount,
      oneTimeUsed: [...next.oneTimeUsed, nodeId],
    };
    events.push({ type: 'killSwitchKnockback', day: state.day, amount });
  }

  return { ...next, log: withLog(next.log, events), events };
}

function collectBubble(state: GameState, bubbleId: number, auto: boolean): GameState {
  const bubble = state.bubbles.find((b) => b.id === bubbleId);
  if (!bubble) return state;
  const bubbles = state.bubbles.filter((b) => b.id !== bubble.id);
  if (bubble.kind === 'leak') {
    const before = state.killSwitchProgress;
    const research = before === null ? 0 : Math.min(bubble.value, before);
    return {
      ...state,
      bubbles,
      compute: state.compute + LEAKS.compute,
      computeEarned: state.computeEarned + LEAKS.compute,
      killSwitchProgress: before === null ? null : before - research,
      leaksCollected: state.leaksCollected + 1,
      events: [{ type: 'leakCollected', day: state.day, bubble, research, compute: LEAKS.compute }],
    };
  }
  const amount = bubbleValue(bubble, auto);
  return {
    ...state,
    compute: state.compute + amount,
    computeEarned: state.computeEarned + amount,
    bubbles,
    events: [{ type: 'bubbleCollected', day: state.day, bubble, amount, auto }],
  };
}

/**
 * Applies a player or tool action. An action that isn't allowed right now (too
 * expensive, locked, already collected, or the match is over) returns the same
 * state object.
 */
export function applyAction(
  state: GameState,
  action: GameAction,
  regions: readonly RegionDef[] = REGIONS,
): GameState {
  if (state.outcome) return state;
  switch (action.type) {
    case 'adjustStats':
      return { ...state, statBonus: addStats(state.statBonus, action.delta), events: [] };

    case 'evolve':
      return evolve(state, action.nodeId, regions);

    case 'rollBack': {
      const check = checkRollBack(state, action.nodeId);
      if (!check.ok) return state;
      return {
        ...state,
        compute: state.compute - check.cost,
        computeSpent: state.computeSpent + check.cost,
        evolved: state.evolved.filter((id) => id !== action.nodeId),
        rollbacks: state.rollbacks + 1,
        events: [{ type: 'rolledBack', day: state.day, nodeId: action.nodeId }],
      };
    }

    case 'collectBubble':
      return collectBubble(state, action.bubbleId, action.auto ?? false);

    case 'expireBubble':
      if (!state.bubbles.some((b) => b.id === action.bubbleId)) return state;
      return {
        ...state,
        bubbles: state.bubbles.filter((b) => b.id !== action.bubbleId),
        events: [],
      };

    case 'grantCompute':
      return { ...state, compute: Math.max(0, state.compute + action.amount), events: [] };

    case 'adjustAlarm':
      return {
        ...state,
        countries: state.countries.map((c) => ({
          ...c,
          alarm: clamp(c.alarm + action.amount, 0, ALARM.max),
        })),
        events: [],
      };

    case 'adjustKillSwitch': {
      // A dev and test lever. Starts the project if humanity hasn't noticed yet, and
      // stops just short of 100% so going live still happens on a tick.
      if (state.killSwitchLiveDay !== null) return state;
      const progress = clamp((state.killSwitchProgress ?? 0) + action.amount, 0, 0.999);
      if (state.detection) return { ...state, killSwitchProgress: progress, events: [] };
      const totals = worldTotals(state.countries);
      const detected: SimEvent = { type: 'detected', day: state.day, cause: 'alarm' };
      return {
        ...state,
        killSwitchProgress: progress,
        detection: {
          day: state.day,
          cause: 'alarm',
          regionsReached: totals.regionsReached,
          stats: currentStats(state),
        },
        log: withLog(state.log, [detected]),
        events: [detected],
      };
    }
  }
}
