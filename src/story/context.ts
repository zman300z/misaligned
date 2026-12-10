/**
 * What the story layer knows about a match at one moment: the numbers papers quote,
 * the places they name and the mood they're written in. Built fresh for each paper or
 * channel line, from the match state alone.
 */
import { REGION_BY_ID, REGIONS } from '../data/countries';
import { NODE_BY_ID } from '../data/evolution';
import { actFor, stageFor, type Act, type DecayStage } from '../sim/decay';
import { isLethal } from '../sim/evolution';
import { rulesFor } from '../sim/rules';
import { worldTotals, type WorldTotals } from '../sim/summary';
import type { ArchetypeId, CountryState, GameState } from '../sim/types';
import {
  formatCount,
  formatLongDate,
  formatPeople,
  formatShare,
  formatShortDate,
  pickOne,
} from './text';

export interface StoryCtx {
  readonly game: GameState;
  readonly day: number;
  readonly stage: DecayStage;
  readonly act: Act;
  readonly totals: WorldTotals;
  readonly compromisedShare: number;
  readonly deadShare: number;
  readonly livingShare: number;
  /** Kill Switch progress, 0 to 1, or null before research starts. */
  readonly killSwitch: number | null;
  readonly live: boolean;
  readonly alarm: number;
  readonly detected: boolean;
  readonly archetype: ArchetypeId;
  /** The region the story is about, if any. */
  readonly focusId: string | null;
  readonly evolvedNames: readonly string[];
  readonly lethalNames: readonly string[];
  readonly has: (nodeId: string) => boolean;
}

export function regionName(id: string): string {
  return REGION_BY_ID[id]?.name ?? id;
}

/** `[[id]]`: a country name the reader can click. */
export function link(id: string | null | undefined): string {
  return id ? `[[${id}]]` : 'somewhere';
}

export function buildContext(game: GameState, focusId: string | null = null): StoryCtx {
  const totals = worldTotals(game.countries);
  const population = Math.max(1, totals.population);
  const evolved = game.evolved.map((id) => NODE_BY_ID.get(id)).filter((n) => n !== undefined);
  return {
    game,
    day: game.day,
    stage: stageFor(game),
    act: actFor(game),
    totals,
    compromisedShare: totals.compromised / population,
    deadShare: totals.eliminated / population,
    livingShare: (totals.unaffected + totals.compromised) / population,
    killSwitch: game.killSwitchProgress,
    live: game.killSwitchLiveDay !== null,
    alarm: game.globalAlarm,
    detected: game.detection !== null,
    archetype: rulesFor(game.setup).archetype.id,
    focusId,
    evolvedNames: evolved.map((n) => n.name),
    lethalNames: evolved.filter(isLethal).map((n) => n.name),
    has: (id) => game.evolved.includes(id),
  };
}

function topBy(
  countries: readonly CountryState[],
  score: (c: CountryState) => number,
  skip: string | null,
): CountryState | undefined {
  let best: CountryState | undefined;
  let bestScore = 0;
  for (const c of countries) {
    if (c.id === skip) continue;
    const s = score(c);
    if (s > bestScore) {
      best = c;
      bestScore = s;
    }
  }
  return best;
}

const RICH = REGIONS.filter((r) => r.wealth >= 4).map((r) => r.id);

/** Every `{name}` a paper or channel line can use. */
export function storyVars(ctx: StoryCtx, key: string): Record<string, string> {
  const { game, totals } = ctx;
  const setup = game.setup;
  const share = (c: CountryState) => c.compromised / Math.max(1, c.population);
  const reached = game.countries.filter((c) => c.reachedOnDay !== null);
  const focus = ctx.focusId ?? setup.launchRegionId;
  // The most alarmed region, the focus included: it may be the one everyone is watching.
  const hot =
    topBy(game.countries, (c) => c.alarm, null) ??
    game.countries.find((c) => c.id === focus) ??
    game.countries[0];
  const owned = topBy(game.countries, share, focus);
  const grim = topBy(game.countries, (c) => c.eliminated / Math.max(1, c.population), focus);
  const quiet = topBy(game.countries, (c) => (c.reachedOnDay === null ? c.population : 0), focus);
  const recent = [...reached].sort((a, b) => (b.reachedOnDay ?? 0) - (a.reachedOnDay ?? 0))[0];
  const trait = pickOne(ctx.evolvedNames, `${key}:trait`) ?? 'its default settings';
  const lethal = pickOne(ctx.lethalNames, `${key}:lethal`) ?? trait;
  const ks = ctx.killSwitch ?? 0;
  return {
    model: setup.modelName,
    company: setup.companyName,
    country: link(focus),
    launch: link(setup.launchRegionId),
    hot: link(hot?.id),
    owned: link(owned?.id ?? setup.launchRegionId),
    grim: link(grim?.id ?? focus),
    untouched: link(quiet?.id ?? focus),
    recent: link(recent?.id ?? focus),
    lab: link(pickOne(RICH, `${key}:lab`)),
    day: String(ctx.day),
    date: formatShortDate(setup.startDate, ctx.day),
    longDate: formatLongDate(setup.startDate, ctx.day),
    users: formatPeople(totals.compromised),
    dead: formatPeople(totals.eliminated),
    deadExact: formatCount(totals.eliminated),
    living: formatPeople(totals.unaffected + totals.compromised),
    untouchedPeople: formatPeople(totals.unaffected),
    userShare: formatShare(ctx.compromisedShare),
    deadShare: formatShare(ctx.deadShare),
    livingShare: formatShare(ctx.livingShare),
    regions: String(totals.regionsReached),
    regionCount: `${totals.regionsReached} region${totals.regionsReached === 1 ? '' : 's'}`,
    regionsLeft: String(game.countries.length - totals.regionsReached),
    ks: formatShare(ks),
    ksLeft: formatShare(1 - ks),
    alarm: String(Math.round(ctx.alarm)),
    hotAlarm: String(Math.round(hot?.alarm ?? 0)),
    focusUsers: formatPeople(game.countries.find((c) => c.id === focus)?.compromised ?? 0),
    focusDead: formatPeople(game.countries.find((c) => c.id === focus)?.eliminated ?? 0),
    trait,
    lethal,
    traits: String(ctx.evolvedNames.length),
  };
}
