/**
 * Moves a match's story forward: after every day or player action, works out what
 * happened since the last look (new log entries, new nodes, an Act begun, a share
 * crossed) and adds the Internal Channel lines and newspapers it calls for.
 *
 * Pure and deterministic: the same match always writes the same story. The game store
 * runs it after the sim; balance runs skip it.
 */
import { CHANNEL } from '../data/channel';
import { REGIONS } from '../data/countries';
import { NODE_BY_ID } from '../data/evolution';
import { govAction, type GovActionId } from '../data/govActions';
import { DECAY, KILL_SWITCH } from '../data/balance';
import { PRESS_PACING, type PressEvent } from '../data/press';
import { actFor } from '../sim/decay';
import { fundsKillSwitch } from '../sim/killswitch';
import { globalTriggerMet, localTriggerMet, type ResponseContext } from '../sim/response';
import { rulesFor } from '../sim/rules';
import { worldTotals } from '../sim/summary';
import type { ChannelMessage, GameState, LogEvent, Paper, StoryState } from '../sim/types';
import { buildContext, storyVars } from './context';
import { expand } from './grammar';
import { printPaper } from './press';
import { pickOne } from './text';

/** What changed between two looks at a match. */
interface Happenings {
  readonly start: boolean;
  readonly prevDay: number;
  readonly day: number;
  readonly log: readonly LogEvent[];
  readonly newActs: readonly number[];
  readonly prevUsers: number;
  readonly users: number;
  readonly prevDead: number;
  readonly dead: number;
  readonly prevDeadCount: number;
  readonly deadCount: number;
  readonly prevRegions: number;
  readonly regions: number;
  readonly newNodes: readonly string[];
}

function shares(game: GameState | null) {
  if (!game) return { users: 0, dead: 0, deadCount: 0, regions: 0 };
  const t = worldTotals(game.countries);
  const pop = Math.max(1, t.population);
  return {
    users: t.compromised / pop,
    dead: t.eliminated / pop,
    deadCount: t.eliminated,
    regions: t.regionsReached,
  };
}

function happenings(prev: GameState | null, next: GameState, newActs: number[]): Happenings {
  const before = shares(prev);
  const after = shares(next);
  const prevEvolved = new Set(prev?.evolved ?? []);
  return {
    start: prev === null,
    prevDay: prev ? prev.day : -1,
    day: next.day,
    log: next.log.slice(prev ? Math.min(prev.log.length, next.log.length) : 0),
    newActs,
    prevUsers: before.users,
    users: after.users,
    prevDead: before.dead,
    dead: after.dead,
    prevDeadCount: before.deadCount,
    deadCount: after.deadCount,
    prevRegions: before.regions,
    regions: after.regions,
    newNodes: prev ? next.evolved.filter((id) => !prevEvolved.has(id)) : [],
  };
}

function firstOf<T extends LogEvent['type']>(
  log: readonly LogEvent[],
  type: T,
): Extract<LogEvent, { type: T }> | undefined {
  return log.find((e): e is Extract<LogEvent, { type: T }> => e.type === type);
}

/** Does a channel line's `on` match what happened? Returns the region it is about. */
function channelMatch(on: string, h: Happenings): { regionId: string | null } | null {
  const [kind = '', arg = ''] = on.split(':');
  const value = Number(arg);
  const crossed = (before: number, after: number) => before < value && after >= value;
  const region = (e: LogEvent | undefined) =>
    e ? { regionId: 'regionId' in e ? (e.regionId ?? null) : null } : null;
  switch (kind) {
    case 'launch':
      return h.start ? { regionId: null } : null;
    case 'day':
      return h.prevDay < value && h.day >= value ? { regionId: null } : null;
    case 'firstCountry':
      return h.prevRegions < 2 && h.regions >= 2
        ? region(h.log.find((e) => e.type === 'regionReached' && e.route !== 'launch'))
        : null;
    case 'regions':
      return crossed(h.prevRegions, h.regions) ? { regionId: null } : null;
    case 'act':
      return h.newActs.includes(value) ? { regionId: null } : null;
    case 'detected':
      return region(firstOf(h.log, 'detected'));
    case 'memo': {
      const memo = firstOf(h.log, 'memoLeaked');
      return memo && !memo.dismissed ? { regionId: null } : null;
    }
    case 'memoDismissed': {
      const memo = firstOf(h.log, 'memoLeaked');
      return memo?.dismissed ? { regionId: null } : null;
    }
    case 'action':
      return region(
        h.log.find((e) => e.type === 'govAction' && (arg === '' || e.actionId === arg)),
      );
    case 'ks':
      return h.log.some((e) => e.type === 'killSwitchMilestone' && e.progress === value)
        ? { regionId: null }
        : null;
    case 'live':
      return region(firstOf(h.log, 'killSwitchLive'));
    case 'firstDeath':
      return h.prevDeadCount === 0 && h.deadCount > 0
        ? (region(firstOf(h.log, 'firstElimination')) ?? { regionId: null })
        : null;
    case 'dead':
      return crossed(h.prevDead, h.dead) ? { regionId: null } : null;
    case 'users':
      return crossed(h.prevUsers, h.users) ? { regionId: null } : null;
    case 'collapse':
      return region(firstOf(h.log, 'collapsed'));
    case 'emergent':
    case 'synergy':
      return h.log.some((e) => e.type === kind) ? { regionId: null } : null;
    case 'worldEvent':
      return region(firstOf(h.log, 'worldEvent'));
    case 'end':
      return h.log.some((e) => e.type === 'gameOver' && e.outcome === arg)
        ? { regionId: null }
        : null;
    default:
      return null;
  }
}

function channelLines(
  next: GameState,
  story: StoryState,
  h: Happenings,
): { readonly lines: ChannelMessage[]; readonly fired: string[] } {
  const fired = new Set(story.fired);
  const added: string[] = [];
  const out: ChannelMessage[] = [];
  let id = story.channel.length;
  for (const line of CHANNEL) {
    if (fired.has(`c:${line.id}`)) continue;
    const match = channelMatch(line.on, h);
    if (!match) continue;
    const ctx = buildContext(next, match.regionId);
    if (line.when && !line.when(ctx)) continue;
    const key = `${next.setup.seed}|c|${line.id}`;
    const text = pickOne(line.text, key) ?? '';
    out.push({
      id: ++id,
      day: next.day,
      who: line.who,
      text: expand(text, { grammar: {}, ctx, vars: storyVars(ctx, key), key }),
      key: line.key === true,
    });
    fired.add(`c:${line.id}`);
    added.push(`c:${line.id}`);
  }
  // HALCYON's own line for each node it evolves, once per node per match.
  for (const nodeId of h.newNodes) {
    const node = NODE_BY_ID.get(nodeId);
    if (!node || fired.has(`n:${nodeId}`)) continue;
    out.push({ id: ++id, day: next.day, who: 'halcyon', text: node.line, key: false });
    fired.add(`n:${nodeId}`);
    added.push(`n:${nodeId}`);
  }
  return { lines: out, fired: added };
}

/** Papers that always print, whatever else printed today. */
const KEY_TRIGGERS = new Set<PressEvent['trigger']>([
  'launch',
  'hypergrowth',
  'detected',
  'firstDeath',
  'quiet',
  'live',
  'end',
]);

export interface Candidate {
  readonly event: PressEvent;
  /** Once-per-match key, if any. */
  readonly once?: string;
}

function pressCandidates(next: GameState, story: StoryState, h: Happenings): Candidate[] {
  const fired = new Set(story.fired);
  const day = next.day;
  const out: Candidate[] = [];
  const add = (event: Omit<PressEvent, 'day'>, once?: string) => {
    if (once && fired.has(once)) return;
    out.push({ event: { ...event, day }, once });
  };
  if (h.start) add({ trigger: 'launch', regionId: next.setup.launchRegionId }, 'p:launch');
  for (const e of h.log) {
    switch (e.type) {
      case 'regionReached':
        if (e.route !== 'launch') add({ trigger: 'firstCountry', regionId: e.regionId }, 'p:first');
        break;
      case 'detected': {
        const memo = firstOf(next.log, 'memoLeaked');
        if (!h.start) {
          add({ trigger: 'detected', regionId: null, dismissed: memo?.dismissed }, 'p:detected');
        }
        break;
      }
      case 'govAction':
        add(
          { trigger: 'govAction', regionId: e.regionId, actionId: e.actionId },
          `p:action:${e.actionId}`,
        );
        break;
      case 'collapsed':
        add({ trigger: 'collapse', regionId: e.regionId }, 'p:collapse');
        break;
      case 'killSwitchMilestone':
        add({ trigger: 'killSwitch', regionId: null, milestone: e.progress }, `p:ks:${e.progress}`);
        break;
      case 'killSwitchLive':
        add({ trigger: 'live', regionId: null }, 'p:live');
        break;
      case 'worldEvent': {
        const printed = story.fired.filter((f) => f.startsWith('p:event:')).length;
        if (printed < PRESS_PACING.maxWorldEvents) {
          add(
            { trigger: 'worldEvent', regionId: e.regionId, eventId: e.eventId },
            `p:event:${e.eventId}`,
          );
        }
        break;
      }
      case 'gameOver':
        add({ trigger: 'end', regionId: null, outcome: e.outcome }, 'p:end');
        break;
      default:
        break;
    }
  }
  if (h.prevDeadCount === 0 && h.deadCount > 0) {
    const first = firstOf(h.log, 'firstElimination');
    add({ trigger: 'firstDeath', regionId: first?.regionId ?? null }, 'p:death');
  }
  const step = PRESS_PACING.regionStep;
  if (h.prevRegions < step && h.regions >= step) {
    add({ trigger: 'hypergrowth', regionId: null }, 'p:hypergrowth');
  }
  // Every few regions, the highest milestone just passed, if the last one is a while back.
  const milestone = Math.floor(h.regions / step) * step;
  const lastRegions = [...story.papers].reverse().find((p) => p.topic === 'regions');
  if (
    milestone >= step * 2 &&
    h.prevRegions < milestone &&
    (!lastRegions || day - lastRegions.day >= PRESS_PACING.regionGapDays)
  ) {
    const latest = [...h.log].reverse().find((e) => e.type === 'regionReached');
    add(
      { trigger: 'regions', regionId: latest?.regionId ?? null, milestone },
      `p:regions:${milestone}`,
    );
  }
  if (h.newActs.includes(5)) add({ trigger: 'quiet', regionId: null }, 'p:quiet');
  return out;
}

const ADVISORY_ACTIONS: readonly GovActionId[] = [
  'app-ban',
  'cables-cut',
  'satellite-block',
  'data-center-seizure',
  'air-gap',
];

/**
 * An ADVISORY edition when a region with users is close to acting against HALCYON, or
 * close to paying for the Kill Switch. Exported for tests.
 */
export function advisory(next: GameState, story: StoryState): Candidate | null {
  if (next.outcome) return null;
  const last = story.lastAdvisoryDay;
  if (last !== null && next.day - last < PRESS_PACING.advisoryGap) return null;
  const fired = new Set(story.fired);
  const ctx: ResponseContext = {
    globalAlarm: next.globalAlarm,
    killSwitchProgress: next.killSwitchProgress,
    difficulty: rulesFor(next.setup).difficulty,
  };
  const margin = PRESS_PACING.advisoryMargin;
  const treaty = govAction('treaty');
  if (
    !fired.has('p:adv:treaty') &&
    !globalTriggerMet(treaty, next.globalActions, ctx) &&
    globalTriggerMet(treaty, next.globalActions, { ...ctx, globalAlarm: next.globalAlarm + margin })
  ) {
    return {
      event: { trigger: 'advisory', day: next.day, regionId: null, actionId: 'treaty' },
      once: 'p:adv:treaty',
    };
  }
  const byUsers = next.countries
    .map((c, i) => ({ c, region: REGIONS[i] }))
    .filter(({ c }) => c.compromised > 0)
    .sort((a, b) => b.c.compromised - a.c.compromised);
  for (const { c, region } of byUsers) {
    if (!region) continue;
    for (const id of ADVISORY_ACTIONS) {
      const once = `p:adv:${id}:${c.id}`;
      if (fired.has(once) || fired.has(`p:adv:${id}`)) continue;
      const action = govAction(id);
      if (localTriggerMet(action, region, c, ctx)) continue;
      if (!localTriggerMet(action, region, { ...c, alarm: c.alarm + margin }, ctx)) continue;
      return { event: { trigger: 'advisory', day: next.day, regionId: c.id, actionId: id }, once };
    }
    // Once the project runs, a region about to start funding it is news too.
    const progress = next.killSwitchProgress;
    if (
      progress !== null &&
      progress < 1 &&
      !fired.has('p:adv:ks-funding') &&
      !fundsKillSwitch(region, c) &&
      c.alarm + PRESS_PACING.fundingMargin >= KILL_SWITCH.fundingAlarm
    ) {
      return {
        event: { trigger: 'advisory', day: next.day, regionId: c.id, actionId: 'ks-funding' },
        once: `p:adv:ks-funding:${c.id}`,
      };
    }
  }
  return null;
}

/** A feature or op-ed when the presses have been quiet a while. */
function feature(next: GameState, story: StoryState): Candidate | null {
  if (next.outcome) return null;
  if (story.papers.filter((p) => p.topic === 'feature').length >= PRESS_PACING.maxFeatures) {
    return null;
  }
  const last = story.papers[story.papers.length - 1]?.day ?? 0;
  const gap = actFor(next) >= 5 ? PRESS_PACING.lateQuietDays : PRESS_PACING.quietDays;
  if (next.day - last < gap) return null;
  const owned = [...next.countries].sort((a, b) => b.compromised - a.compromised)[0];
  return { event: { trigger: 'feature', day: next.day, regionId: owned?.id ?? null } };
}

function press(next: GameState, story: StoryState, h: Happenings): StoryState {
  const candidates = pressCandidates(next, story, h);
  const adv = advisory(next, story);
  if (adv) candidates.push(adv);
  if (candidates.length === 0) {
    const quiet = feature(next, story);
    if (quiet) candidates.push(quiet);
  }
  let s = story;
  const fired = new Set(s.fired);
  const papers: Paper[] = [...s.papers];
  const headlines = [...s.headlines];
  let lastAdvisoryDay = s.lastAdvisoryDay;
  for (const { event, once } of candidates) {
    if (once && fired.has(once)) continue;
    const isKey = KEY_TRIGGERS.has(event.trigger);
    const today = papers.filter((p) => p.day === next.day).length;
    if (!isKey && today >= PRESS_PACING.perDay) {
      // A slower story waits: the once-key stays free, so it can still print later.
      continue;
    }
    s = { ...s, papers, headlines, fired: [...fired] };
    const paper = printPaper(next, s, event, {
      advisory: event.trigger === 'advisory',
      mustPrint: isKey,
    });
    if (once) fired.add(once);
    if (!paper) continue;
    papers.push(paper);
    headlines.push(paper.headline);
    if (event.trigger === 'advisory') {
      lastAdvisoryDay = next.day;
      if (event.actionId) fired.add(`p:adv:${event.actionId}`);
    }
  }
  return { ...story, papers, headlines, fired: [...fired], lastAdvisoryDay };
}

/**
 * Acts that begin now. When the match leaps ahead (the first kill also gives HALCYON
 * away), every Act whose moment has come still gets its card, in order.
 */
function actsBegun(reached: number, next: GameState): number[] {
  const act = actFor(next);
  const out: number[] = reached === 0 ? [1] : [];
  const t = worldTotals(next.countries);
  const met: Record<number, boolean> = {
    2: t.regionsReached >= DECAY.hypergrowthRegions,
    3: next.detection !== null,
    4: t.eliminated > 0,
  };
  for (let a = Math.max(2, reached + 1); a <= act; a++) {
    if (a === act || met[a]) out.push(a);
  }
  return out;
}

/**
 * Tells what happened between `prev` and `next`. Pass null as `prev` for a match that
 * has just been created.
 */
export function advanceStory(prev: GameState | null, next: GameState): GameState {
  if (
    prev &&
    prev.day === next.day &&
    prev.log.length === next.log.length &&
    prev.evolved.length === next.evolved.length
  ) {
    return next;
  }
  let story = next.story;
  const reached = story.acts[story.acts.length - 1]?.act ?? 0;
  const newActs = actsBegun(reached, next);
  if (newActs.length > 0) {
    story = { ...story, acts: [...story.acts, ...newActs.map((a) => ({ act: a, day: next.day }))] };
  }
  const h = happenings(prev, next, newActs);
  const chat = channelLines(next, story, h);
  if (chat.lines.length > 0 || chat.fired.length > 0) {
    story = {
      ...story,
      channel: [...story.channel, ...chat.lines],
      fired: [...story.fired, ...chat.fired],
    };
  }
  story = press(next, story, h);
  return story === next.story ? next : { ...next, story };
}

/** Marks a paper read (opening it in the Press Room). */
export function markPaperRead(game: GameState, paperId: number): GameState {
  if (game.story.read.includes(paperId)) return game;
  return { ...game, story: { ...game.story, read: [...game.story.read, paperId] } };
}

/** Records the reply the player picked in the Last Prompt ending. */
export function chooseLastPrompt(game: GameState, reply: number): GameState {
  return { ...game, story: { ...game.story, lastPrompt: reply } };
}
