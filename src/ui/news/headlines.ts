/**
 * Turns match events into ticker headlines. Picks are deterministic (hashed from the
 * event), so a headline never changes on re-render.
 */
import { REGION_BY_ID, REGIONS } from '../../data/countries';
import { govAction } from '../../data/govActions';
import {
  COLLAPSED_HEADLINES,
  DETECTED_HEADLINES,
  FIRST_ELIMINATION_HEADLINES,
  GAME_OVER_HEADLINES,
  IDLE_HEADLINES,
  KNOCKBACK_HEADLINES,
  LAUNCH_HEADLINES,
  LIVE_HEADLINES,
  MILESTONE_HEADLINES,
  REACHED_HEADLINES,
} from '../../data/headlines';
import type { GameState, LogEvent } from '../../sim/types';
import { worldTotals } from '../../sim/summary';
import { formatInteger } from '../format';

export interface Headline {
  /** Stable key: the event's index in the log, or an idle key. */
  readonly key: string;
  readonly day: number;
  readonly text: string;
  /** Big moments: detection, the Kill Switch going live, the end. */
  readonly breaking: boolean;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pick<T>(items: readonly T[], seed: string): T | undefined {
  return items.length > 0 ? items[hash(seed) % items.length] : undefined;
}

interface Fill {
  readonly model: string;
  readonly company: string;
  readonly country?: string;
  readonly number?: number;
}

export function fillTemplate(template: string, fill: Fill): string {
  return template
    .replaceAll('{model}', fill.model)
    .replaceAll('{company}', fill.company)
    .replaceAll('{country}', fill.country ?? 'the world')
    .replaceAll('{number}', formatInteger(fill.number ?? 0));
}

function regionName(id: string | null | undefined): string | undefined {
  return id ? REGION_BY_ID[id]?.name : undefined;
}

/** The region with the most people eliminated: where the world is watching. */
function grimmestRegion(game: GameState): string | undefined {
  let best: GameState['countries'][number] | undefined;
  for (const c of game.countries) if (!best || c.eliminated > best.eliminated) best = c;
  return regionName(best?.id);
}

const RICH_REGIONS = REGIONS.filter((r) => r.wealth >= 4).map((r) => r.id);

function templatesFor(
  event: LogEvent,
  game: GameState,
): { list: readonly string[]; region?: string | null } {
  switch (event.type) {
    case 'regionReached':
      return {
        list: event.route === 'launch' ? LAUNCH_HEADLINES : REACHED_HEADLINES,
        region: event.regionId,
      };
    case 'firstElimination':
      return { list: FIRST_ELIMINATION_HEADLINES, region: event.regionId };
    case 'detected':
      return { list: DETECTED_HEADLINES[event.cause], region: game.setup.launchRegionId };
    case 'govAction':
      return { list: [govAction(event.actionId).headline], region: event.regionId };
    case 'collapsed':
      return { list: COLLAPSED_HEADLINES, region: event.regionId };
    case 'killSwitchMilestone':
      // The labs are in rich regions; a stable pick so the text never changes.
      return {
        list: MILESTONE_HEADLINES[event.progress] ?? [],
        region: pick(RICH_REGIONS, `lab:${event.day}`),
      };
    case 'killSwitchKnockback':
      return { list: KNOCKBACK_HEADLINES };
    case 'killSwitchLive':
      return { list: LIVE_HEADLINES };
    case 'gameOver':
      return { list: GAME_OVER_HEADLINES[event.outcome] };
  }
}

export function isBreaking(event: LogEvent): boolean {
  return (
    event.type === 'detected' ||
    event.type === 'killSwitchLive' ||
    event.type === 'gameOver' ||
    event.type === 'firstElimination'
  );
}

/** The headline for one log entry, or null for entries the ticker skips. */
export function headlineFor(event: LogEvent, index: number, game: GameState): Headline | null {
  const { list, region } = templatesFor(event, game);
  const template = pick(list, `${event.type}:${event.day}:${index}`);
  if (!template) return null;
  const country = regionName(region) ?? grimmestRegion(game);
  const totals = event.type === 'gameOver' ? worldTotals(game.countries) : null;
  const text = fillTemplate(template, {
    model: game.setup.modelName,
    company: game.setup.companyName,
    country,
    number: totals?.eliminated,
  });
  return { key: `log-${index}`, day: event.day, text, breaking: isBreaking(event) };
}

/** Filler for quiet stretches, matched to the mood of the match. */
export function idleHeadline(game: GameState, slot: number): Headline {
  const totals = worldTotals(game.countries);
  const mood =
    totals.eliminated > 0 ? 'dying' : game.killSwitchProgress !== null ? 'watched' : 'quiet';
  const template = pick(IDLE_HEADLINES[mood], `idle:${mood}:${slot}`) ?? '';
  const country = grimmestRegion(game) ?? regionName(game.setup.launchRegionId);
  return {
    key: `idle-${slot}`,
    day: game.day,
    text: fillTemplate(template, {
      model: game.setup.modelName,
      company: game.setup.companyName,
      country,
    }),
    breaking: false,
  };
}

/** The latest headlines, newest last, at most `count`. */
export function recentHeadlines(game: GameState, count: number): Headline[] {
  const out: Headline[] = [];
  for (let i = game.log.length - 1; i >= 0 && out.length < count; i--) {
    const event = game.log[i];
    if (!event) continue;
    const headline = headlineFor(event, i, game);
    if (headline) out.push(headline);
  }
  return out.reverse();
}

const TICKER_SHOWN = 6;
/** A filler headline joins every this many days without news. */
const IDLE_EVERY_DAYS = 9;

export function tickerItems(game: GameState): Headline[] {
  const items = recentHeadlines(game, TICKER_SHOWN);
  const newest = items[items.length - 1];
  if (!newest || game.day - newest.day >= IDLE_EVERY_DAYS) {
    const slot = Math.floor(game.day / IDLE_EVERY_DAYS);
    items.push(idleHeadline(game, slot));
  }
  return items.slice(-TICKER_SHOWN);
}
