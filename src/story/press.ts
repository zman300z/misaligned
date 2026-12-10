/**
 * Section 13.3: prints one newspaper from the match as it stands. Each paper picks a
 * template that fits the moment, an outlet that hasn't spoken lately and a headline
 * that hasn't run this match, then fills it with the match's real numbers.
 */
import { KILL_SWITCH } from '../data/balance';
import { REGION_BY_ID } from '../data/countries';
import { govAction } from '../data/govActions';
import {
  AD_COPY,
  ARTICLES,
  BODY_PARAGRAPHS,
  COVER_PRICES,
  FINAL_PAGES,
  FOOTERS,
  LOCAL_PAPER_NAMES,
  OUTLETS,
  PRESS_GRAMMAR,
  QUOTE_SOURCES,
  QUOTES,
  TYPO_RATE,
  type ArticleTemplate,
  type FigureKind,
  type PressEvent,
} from '../data/press';
import { WORLD_EVENT_BY_ID } from '../data/worldEvents';
import type {
  GameState,
  HistoryPoint,
  OutletId,
  Paper,
  PaperFigure,
  StoryState,
} from '../sim/types';
import { buildContext, link, regionName, storyVars, type StoryCtx } from './context';
import { choose, expand, type Expander } from './grammar';
import { addTypos, formatLongDate, hash, plainText, pickOne, unit } from './text';

const NATIONAL: readonly OutletId[] = ['ledger', 'circuit', 'signal', 'wire'];
const FIGURE_POINTS = 24;

/** Values only some papers use: the action, the event and how close a region is to acting. */
function eventVars(game: GameState, event: PressEvent): Record<string, string> {
  const vars: Record<string, string> = {};
  if (event.actionId === 'ks-funding') {
    vars.action = 'Kill Switch funding';
    vars.threshold = String(KILL_SWITCH.fundingAlarm);
  } else if (event.actionId) {
    const action = govAction(event.actionId);
    vars.action = action.name;
    const trigger = action.trigger.localAlarm ?? action.trigger.globalAlarm ?? 0;
    vars.threshold = String(trigger);
  }
  const focus = event.regionId ? game.countries.find((c) => c.id === event.regionId) : undefined;
  vars.focusAlarm = String(Math.round(focus?.alarm ?? game.globalAlarm));
  if (event.eventId) {
    const def = WORLD_EVENT_BY_ID.get(event.eventId);
    if (def) {
      vars.event = def.headline
        .replaceAll('{country}', link(event.regionId ?? game.setup.launchRegionId))
        .replaceAll('{model}', game.setup.modelName)
        .replaceAll('{company}', game.setup.companyName);
    }
  }
  return vars;
}

function outletName(outlet: OutletId, regionId: string | null): string {
  if (outlet !== 'courier') return OUTLETS[outlet].name;
  const paper = LOCAL_PAPER_NAMES[hash(`${regionId}:paper`) % LOCAL_PAPER_NAMES.length];
  return `The ${regionName(regionId ?? '')} ${paper ?? 'Courier'}`;
}

/** The outlet least heard from lately, among those that run this template. */
function chooseOutlet(
  template: ArticleTemplate,
  event: PressEvent,
  story: StoryState,
  key: string,
): OutletId | null {
  const allowed = (template.outlets ?? NATIONAL).filter((o) => o !== 'courier' || event.regionId);
  if (allowed.length === 0) return null;
  const recent = story.papers.slice(-6);
  const used = (o: OutletId) => recent.filter((p) => p.outlet === o).length;
  return [...allowed].sort(
    (a, b) => used(a) - used(b) || hash(`${key}:${a}`) - hash(`${key}:${b}`),
  )[0] as OutletId;
}

function styleHeadline(text: string, outlet: OutletId): string {
  if (outlet !== 'signal') return text;
  const loud = text.toUpperCase();
  return /[!?]$/.test(loud) ? loud : `${loud}!`;
}

function sample(history: readonly HistoryPoint[], value: (p: HistoryPoint) => number): number[] {
  if (history.length === 0) return [];
  const step = Math.max(1, (history.length - 1) / (FIGURE_POINTS - 1));
  const out: number[] = [];
  for (let i = 0; i < FIGURE_POINTS; i++) {
    const point = history[Math.min(history.length - 1, Math.round(i * step))];
    if (point) out.push(Math.max(0, Math.min(1, value(point))));
    if (i * step >= history.length - 1) break;
  }
  return out;
}

function figureFor(
  kind: FigureKind | undefined,
  ctx: StoryCtx,
  game: GameState,
): PaperFigure | null {
  const share = (n: number, p: HistoryPoint) =>
    n / Math.max(1, p.unaffected + p.compromised + p.eliminated);
  switch (kind) {
    case 'users':
      return {
        kind: 'spark',
        label: `${game.setup.modelName} users, share of the world`,
        values: sample(game.history, (p) => share(p.compromised, p)),
        tone: 'brand',
      };
    case 'dead':
      return {
        kind: 'spark',
        label: 'Dead, share of the world',
        values: sample(game.history, (p) => share(p.eliminated, p)),
        tone: 'danger',
      };
    case 'killSwitch':
      return {
        kind: 'spark',
        label: 'Kill Switch progress',
        values: sample(game.history, (p) => p.killSwitch ?? 0),
        tone: 'brand',
      };
    case 'alarm':
      return {
        kind: 'spark',
        label: 'Global alarm index',
        values: sample(game.history, (p) => p.globalAlarm / 100),
        tone: 'alarm',
      };
    case 'map': {
      const focusId = ctx.focusId ?? game.setup.launchRegionId;
      return {
        kind: 'map',
        label: `${regionName(focusId)} and its neighbors`,
        focusId,
        marked: game.countries.filter((c) => c.compromised > 0).map((c) => c.id),
      };
    }
    default:
      return null;
  }
}

function paperBasics(
  game: GameState,
  story: StoryState,
  ctx: StoryCtx,
  outlet: OutletId,
  key: string,
  topic: string,
): Pick<
  Paper,
  | 'id'
  | 'day'
  | 'topic'
  | 'outlet'
  | 'outletName'
  | 'edition'
  | 'stage'
  | 'price'
  | 'dateline'
  | 'glitch'
  | 'byline'
> {
  const name = outletName(outlet, ctx.focusId);
  const earlier = story.papers.filter((p) => p.outletName === name).length;
  const localOffset = outlet === 'courier' ? hash(name) % 900 : 0;
  const late = ctx.stage >= 4 && outlet === 'signal';
  const roll = unit(`${key}:glitch`);
  const glitch = late ? (roll < 0.45 ? 'smear' : roll < 0.75 ? 'date' : null) : null;
  return {
    id: story.papers.length + 1,
    day: game.day,
    topic,
    outlet,
    outletName: name,
    edition: OUTLETS[outlet].firstEdition + localOffset + earlier,
    stage: ctx.stage,
    price:
      outlet === 'wire' && ctx.stage <= 3
        ? 'Subscribers only'
        : (pickOne(COVER_PRICES[ctx.stage] ?? ['$3.00'], `${key}:price`) ?? '$3.00'),
    // A wrong date is always launch day: the paper's clock stopped there.
    dateline: formatLongDate(game.setup.startDate, glitch === 'date' ? 0 : game.day),
    glitch,
    byline: pickOne(OUTLETS[outlet].bylines, `${key}:byline`) ?? 'Staff',
  };
}

/** The single handwritten page that ends a won match. */
function finalPage(
  game: GameState,
  story: StoryState,
  event: PressEvent,
  key: string,
): Paper | null {
  const living = [...game.countries].sort(
    (a, b) => b.unaffected + b.compromised - (a.unaffected + a.compromised),
  )[0];
  const ctx = buildContext(game, living?.id ?? game.setup.launchRegionId);
  const pages = FINAL_PAGES.filter((p) => !p.when || p.when(ctx, event));
  const page = pickOne(pages, `${key}:final`);
  if (!page) return null;
  const vars = storyVars(ctx, key);
  const ex: Expander<StoryCtx> = { grammar: PRESS_GRAMMAR, ctx, vars, key };
  const headline = expand(page.headline, ex);
  return {
    ...paperBasics(game, story, ctx, 'courier', key, 'end'),
    kind: 'final',
    price: '',
    glitch: null,
    byline: '',
    headline,
    subhead: '',
    body: page.lines.map((line) => expand(line, ex)),
    quote: null,
    figure: null,
    briefs: [],
    ad: null,
    regionId: ctx.focusId,
    actionId: null,
    footer: null,
  };
}

/**
 * Prints a paper for an event, or returns null when every fitting headline has
 * already run (only `key` papers then fall back to a dated headline).
 */
export function printPaper(
  game: GameState,
  story: StoryState,
  event: PressEvent,
  options: { readonly advisory?: boolean; readonly mustPrint?: boolean } = {},
): Paper | null {
  const key = `${game.setup.seed}|${event.trigger}|${event.day}|${event.regionId ?? ''}|${event.actionId ?? ''}|${event.milestone ?? ''}|${story.papers.length}`;
  if (event.trigger === 'end' && (event.outcome === 'victory' || event.outcome === 'merge')) {
    const final = finalPage(game, story, event, key);
    if (final) return final;
  }
  const ctx = buildContext(game, event.regionId);
  const vars = { ...storyVars(ctx, key), ...eventVars(game, event) };
  const used = new Set(story.headlines);
  const candidates = ARTICLES.filter(
    (t) => t.trigger === event.trigger && (!t.when || t.when(ctx, event)),
  ).sort((a, b) => hash(`${key}:${a.id}`) - hash(`${key}:${b.id}`));

  let chosen: { template: ArticleTemplate; outlet: OutletId; headline: string } | null = null;
  for (const template of candidates) {
    const outlet = chooseOutlet(template, event, story, key);
    if (!outlet) continue;
    const variants = [...template.headline].sort(
      (a, b) => hash(`${key}:${a}`) - hash(`${key}:${b}`),
    );
    for (const variant of variants) {
      const ex: Expander<StoryCtx> = { grammar: PRESS_GRAMMAR, ctx, vars, key: `${key}:h` };
      const headline = styleHeadline(plainText(expand(variant, ex), regionName), outlet);
      if (!used.has(headline)) {
        chosen = { template, outlet, headline };
        break;
      }
    }
    if (chosen) break;
  }
  if (!chosen && options.mustPrint) {
    const template = candidates[0];
    const outlet = template ? chooseOutlet(template, event, story, key) : null;
    if (template && outlet) {
      const ex: Expander<StoryCtx> = { grammar: PRESS_GRAMMAR, ctx, vars, key: `${key}:h` };
      const base = plainText(expand(template.headline[0] ?? '', ex), regionName);
      chosen = { template, outlet, headline: styleHeadline(`${base} (Day ${game.day})`, outlet) };
    }
  }
  if (!chosen) return null;

  const { template, outlet, headline } = chosen;
  const ex = (part: string): Expander<StoryCtx> => ({
    grammar: PRESS_GRAMMAR,
    ctx,
    vars,
    key: `${key}:${part}`,
  });
  const typoRate = TYPO_RATE[ctx.stage] ?? 0;
  const lede = expand(choose(template.lede, ctx, `${key}:lede`) ?? '', ex('lede'));
  const paragraphs = template.body
    .slice(0, BODY_PARAGRAPHS[ctx.stage] ?? 3)
    .map((rule, i) => expand(rule, ex(`body${i}`)))
    .filter((p) => p.length > 0);
  const body = [lede, ...new Set(paragraphs)].map((p, i) => addTypos(p, `${key}:t${i}`, typoRate));

  const quoteKind = ctx.stage >= 5 && template.quote !== 'halcyon' ? undefined : template.quote;
  const quoteText = quoteKind ? choose(QUOTES[quoteKind], ctx, `${key}:quote`) : undefined;
  const quoteWho = quoteKind ? choose(QUOTE_SOURCES[quoteKind], ctx, `${key}:who`) : undefined;

  const briefCount = ctx.stage >= 5 ? 1 : 3;
  const briefs: string[] = [];
  for (let i = 0; i < 8 && briefs.length < briefCount; i++) {
    const brief = expand('#brief#', ex(`brief${i}`));
    if (brief && !briefs.includes(brief)) briefs.push(brief);
  }

  const adText = choose(AD_COPY, ctx, `${key}:ad`);
  const [adTitle, adBody] = adText ? expand(adText, ex('ad')).split(' | ') : [];

  return {
    ...paperBasics(game, story, ctx, outlet, key, event.trigger),
    kind: options.advisory ? 'advisory' : 'news',
    headline,
    subhead: addTypos(
      plainText(expand(choose(template.subhead, ctx, `${key}:sub`) ?? '', ex('sub')), regionName),
      `${key}:ts`,
      typoRate,
    ),
    body,
    quote:
      quoteText && quoteWho
        ? { text: expand(quoteText, ex('q')), who: expand(quoteWho, ex('qw')) }
        : null,
    figure: figureFor(template.figure, ctx, game),
    briefs,
    ad: adTitle && adBody ? { title: adTitle, body: adBody } : null,
    regionId: event.regionId,
    actionId: event.actionId ?? null,
    footer: pickOne(FOOTERS[ctx.stage] ?? [], `${key}:footer`) ?? null,
  };
}

/** True when a region id is real, for links inside papers. */
export function isRegion(id: string): boolean {
  return REGION_BY_ID[id] !== undefined;
}
