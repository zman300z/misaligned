/**
 * The simulation entry points. Each takes a state and returns a new one; inputs are
 * never modified. All randomness comes from the RNG state stored in GameState, so a
 * seed plus the list of actions replays a match exactly.
 */
import { DEFENSE } from '../data/archetypes';
import { ALARM, ECONOMY, LAUNCH, LEAKS, MEMO } from '../data/balance';
import { REGIONS, type RegionDef } from '../data/countries';
import { NODE_BY_ID } from '../data/evolution';
import { newAchievements } from './achievements';
import { decaySpike, detectionCause, globalAlarmLevel, updateLocalAlarms } from './alarm';
import { shouldCollapse } from './collapse';
import { rollCrossings } from './crossing';
import { checkSafetyConstraint, firstLethalityDay, lethalityInterval } from './defense';
import { bubbleValue, newRegionBonus, passiveIncome, updateBubbles, updateLeaks } from './economy';
import { eliminations } from './eliminations';
import { rollEmergent } from './emergent';
import { isRunning } from './eventModifiers';
import { checkEvolve, checkRollBack, seedConnected } from './evolution';
import { canDirect, updateHives } from './hives';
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
import { rulesFor } from './rules';
import { EMPTY_STORY } from './storyState';
import { internalSpread } from './spread';
import {
  activeSynergies,
  addStats,
  currentModifiers,
  currentStats,
  flatIncome,
  ZERO_STATS,
} from './stats';
import { historyPoint, worldTotals } from './summary';
import type { CountryState, GameAction, GameSetup, GameState, LogEvent, SimEvent } from './types';
import { rollWorldEvent } from './worldEvents';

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
  const rules = rulesFor(setup);
  // The Rogue Research Model's own lab notices it on Day 0.
  const lab = rules.archetype.rules.startsDetected === true;
  const detected: LogEvent[] = lab ? [{ type: 'detected', day: 0, cause: 'lab' }] : [];
  const progress = lab ? 0 : null;
  return {
    version: 2,
    setup,
    rng: Rng.fromSeed(setup.seed).getState(),
    day: 0,
    statBonus: ZERO_STATS,
    countries,
    compute: ECONOMY.startingCompute + rules.startingCompute,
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
    detection: lab
      ? {
          day: 0,
          cause: 'lab',
          regionsReached: 1,
          stats: currentStats({ statBonus: ZERO_STATS, evolved: [], setup }),
        }
      : null,
    killSwitchProgress: progress,
    killSwitchLiveDay: null,
    globalActions: [],
    outcome: null,
    history: [historyPoint(0, countries, 0, progress, 0)],
    log: [launch, ...detected],
    events: [launch, ...detected],
    emergent: [],
    worldEvents: [],
    activeEvents: [],
    synergies: [],
    achievements: [],
    safetyConstraints: 0,
    nextLethalityDay: firstLethalityDay({ setup }),
    hives: [],
    nextHiveId: 0,
    story: EMPTY_STORY,
  };
}

/** Events that go into the match log. */
function isLogEvent(event: SimEvent): event is LogEvent {
  switch (event.type) {
    case 'regionReached':
    case 'firstElimination':
    case 'detected':
    case 'memoLeaked':
    case 'govAction':
    case 'collapsed':
    case 'killSwitchMilestone':
    case 'killSwitchKnockback':
    case 'killSwitchLive':
    case 'gameOver':
    case 'emergent':
    case 'worldEvent':
    case 'synergy':
    case 'autoLethality':
    case 'hiveSpawned':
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
 * Records Behavior synergies that just became active and achievements just earned,
 * adding their events to the state's events and log.
 */
function discover(state: GameState): GameState {
  const day = state.day;
  const events: SimEvent[] = [];
  let synergies = state.synergies;
  for (const s of activeSynergies(state)) {
    if (synergies.includes(s.id)) continue;
    synergies = [...synergies, s.id];
    events.push({ type: 'synergy', day, synergyId: s.id });
  }
  let next = synergies === state.synergies ? state : { ...state, synergies };
  const earned = newAchievements(next);
  if (earned.length > 0) {
    next = { ...next, achievements: [...next.achievements, ...earned] };
    for (const id of earned) events.push({ type: 'achievement', day, achievementId: id });
  }
  if (events.length === 0) return next;
  return { ...next, events: [...next.events, ...events], log: withLog(next.log, events) };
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
 * 9. world events, emergent behaviors, Defense Contract AI's Lethality
 * 10. win or loss, then synergies and achievements
 */
export function tick(state: GameState, regions: readonly RegionDef[] = REGIONS): GameState {
  if (state.outcome) return state;
  const rng = Rng.fromState(state.rng);
  const stats = currentStats(state);
  const mods = currentModifiers(state);
  const rules = mods.rules;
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

  // 2b. Swarm Robotics drone hives.
  const swarm = updateHives(state, day, countries, stats, rules, rng);
  countries = swarm.countries;
  events.push(...swarm.events);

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
    const cause = detectionCause(
      globalAlarm,
      stats,
      totals.eliminated > 0,
      rules.difficulty.detectionThreshold,
    );
    if (cause) {
      detection = { day, cause, regionsReached: totals.regionsReached, stats };
      progress = 0;
      spike += ALARM.spikes.detection;
      globalAlarm = clamp(globalAlarm + ALARM.spikes.detection, 0, ALARM.max);
      events.push({ type: 'detected', day, cause });
      // Dr. Ansel's memo leaks the same day.
      const dismissed = state.evolved.includes(MEMO.dismissedBy);
      const memo = dismissed ? 0 : MEMO.baseSpike + MEMO.perAlarm * globalAlarm;
      spike += memo;
      globalAlarm = clamp(globalAlarm + memo, 0, ALARM.max);
      events.push({ type: 'memoLeaked', day, dismissed, spike: memo });
    }
  }

  // 6. Government actions.
  const responseCtx = { globalAlarm, killSwitchProgress: progress, difficulty: rules.difficulty };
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
    daysResearching: detection ? day - detection.day : 0,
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
  earned += passiveIncome(regions, countries, stats, flatIncome(state), rules) * mods.events.income;
  const compute = updateBubbles(
    state.bubbles,
    state.nextBubbleId,
    day,
    state.setup.launchRegionId,
    regions,
    countries,
    stats,
    rng,
    rules,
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

  // 9. A world event, maybe.
  let bubbles = leaks.bubbles;
  let nextBubbleId = leaks.nextBubbleId;
  let activeEvents = state.activeEvents.filter((a) => isRunning(a, day));
  let worldEvents = state.worldEvents;
  const fired = rollWorldEvent(
    {
      day,
      state: { ...state, killSwitchLiveDay },
      progress,
      globalAlarm,
      countries,
      regions,
    },
    bubbles,
    nextBubbleId,
    rng,
  );
  if (fired) {
    countries = fired.countries;
    earned += fired.compute;
    spike += fired.spike;
    progress = fired.progress;
    bubbles = fired.bubbles;
    nextBubbleId = fired.nextBubbleId;
    worldEvents = [...worldEvents, fired.eventId];
    if (fired.active) activeEvents = [...activeEvents, fired.active];
    events.push(...fired.events);
  }

  // An emergent behavior, maybe.
  let evolved = state.evolved;
  let emergent = state.emergent;
  const learned = rollEmergent(state, rng);
  if (learned) {
    evolved = [...evolved, learned.id];
    emergent = [...emergent, learned.id];
    events.push({ type: 'emergent', day, nodeId: learned.id });
  }

  // Defense Contract AI: Lethality rises by itself.
  let statBonus = state.statBonus;
  let nextLethalityDay = state.nextLethalityDay;
  if (nextLethalityDay !== null && day >= nextLethalityDay) {
    statBonus = addStats(statBonus, { lethality: DEFENSE.step });
    nextLethalityDay = day + lethalityInterval(state.safetyConstraints);
    events.push({ type: 'autoLethality', day, lethality: statBonus.lethality });
  }

  // 10. Win or loss.
  const outcomeKind = checkOutcome(countries, killSwitchLiveDay !== null);
  if (outcomeKind) events.push({ type: 'gameOver', day, outcome: outcomeKind });
  const computeEarned = state.computeEarned + earned;

  return discover({
    ...state,
    rng: rng.getState(),
    day,
    statBonus,
    countries,
    compute: state.compute + earned,
    computeEarned,
    evolved,
    emergent,
    bubbles,
    nextBubbleId,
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
    worldEvents,
    activeEvents,
    nextLethalityDay,
    hives: swarm.hives,
    nextHiveId: swarm.nextHiveId,
  });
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

  // The Merge: the Superintelligence's control ending.
  if (node.winsMatch) {
    next = { ...next, outcome: { kind: 'merge', day: state.day } };
    events.push({ type: 'gameOver', day: state.day, outcome: 'merge' });
  }

  return discover({ ...next, log: withLog(next.log, events), events });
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
  const amount = bubbleValue(bubble, auto, rulesFor(state.setup));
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
      // Chaotic Weights: rolling back a Behavior refunds part of its base cost.
      const node = NODE_BY_ID.get(action.nodeId);
      const share = rulesFor(state.setup).rollBackRefund;
      const refund = node?.tree === 'behaviors' ? Math.floor(node.cost * share) : 0;
      return {
        ...state,
        compute: state.compute - check.cost + refund,
        computeSpent: Math.max(0, state.computeSpent + check.cost - refund),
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

    case 'buySafetyConstraint': {
      const check = checkSafetyConstraint(state);
      if (!check.ok) return state;
      const level = state.safetyConstraints + 1;
      const done = level >= DEFENSE.maxConstraints;
      const delay =
        state.nextLethalityDay === null
          ? null
          : state.nextLethalityDay + DEFENSE.intervalPerConstraint;
      return {
        ...state,
        compute: state.compute - check.cost,
        computeSpent: state.computeSpent + check.cost,
        safetyConstraints: level,
        nextLethalityDay: done ? null : delay,
        events: [{ type: 'safetyConstraint', day: state.day, level }],
      };
    }

    case 'directHive': {
      const hive = state.hives.find((h) => h.id === action.hiveId);
      if (!hive || hive.targetId === action.targetId) return state;
      if (action.targetId !== null && !canDirect(state, hive, action.targetId, regions)) {
        return state;
      }
      return {
        ...state,
        hives: state.hives.map((h) => (h.id === hive.id ? { ...h, targetId: action.targetId } : h)),
        events: [
          { type: 'hiveDirected', day: state.day, hiveId: hive.id, targetId: action.targetId },
        ],
      };
    }
  }
}
