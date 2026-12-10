/**
 * Section 13.1: world events. Each fires at most once a match, when its condition is
 * met, and adds a headline plus a gameplay effect. Placeholders in headlines:
 * {country} {model} {company}. All names are fictional; no real living people.
 *
 * Multipliers (reach, crossing, routes, research, alarm, income) last `days`;
 * everything else happens once, the day the event fires.
 */
import type { Route } from './balance';
import type { Infrastructure } from './countries';

/** Which region an event lands on. 'world' events have none. */
export type EventScope =
  /** A region HALCYON is in (compromised users, not collapsed). */
  | 'reached'
  /** A rich (wealth 4+) region HALCYON is in. */
  | 'richReached'
  /** Every rich region HALCYON is in. */
  | 'allRichReached'
  /** A region that is not collapsed and is funding the Kill Switch (rich or alarmed). */
  | 'funding'
  | 'world';

export interface EventCondition {
  readonly minDay?: number;
  /** true: only after humanity notices HALCYON. false: only before. */
  readonly detected?: boolean;
  /** Only while Kill Switch research is underway (started, not live). */
  readonly researching?: boolean;
  readonly minRegionsReached?: number;
  readonly minGlobalAlarm?: number;
  readonly maxGlobalAlarm?: number;
  /** Only if HALCYON has evolved this node. */
  readonly needsNode?: string;
  /** Only once this share of the world is dead. */
  readonly minDeadShare?: number;
  /** The region must have one of these infrastructure types. */
  readonly infrastructure?: readonly Infrastructure[];
}

export interface EventEffect {
  /** Local reach multiplier in the region (or everywhere for 'world'). */
  readonly reach?: number;
  /** Crossing chance multiplier from the region. */
  readonly crossing?: number;
  /** World crossing multipliers by route (0 = shut). */
  readonly routes?: Partial<Record<Route, number>>;
  /** World Kill Switch research multiplier. */
  readonly research?: number;
  /** World alarm multiplier. */
  readonly alarm?: number;
  /** Passive COMPUTE income multiplier. */
  readonly income?: number;
  /** How long the multipliers last. */
  readonly days?: number;
  /** Once: this share of the region's unaffected people become compromised. */
  readonly compromise?: number;
  /** Once: added to the region's local alarm (negative calms it). */
  readonly localAlarm?: number;
  /** Once: a jump in global alarm. */
  readonly globalSpike?: number;
  /** Once: this many Leak bubbles appear (only while researching). */
  readonly leaks?: number;
  /** Once: Kill Switch research lost, as a share (0.03 = 3 points). */
  readonly knockback?: number;
  /** Once: COMPUTE. */
  readonly compute?: number;
}

export interface WorldEventDef {
  readonly id: string;
  /** Short name for the event card. */
  readonly title: string;
  readonly headline: string;
  readonly scope: EventScope;
  readonly condition: EventCondition;
  readonly effect: EventEffect;
  /** Relative chance among the events that could fire today. Default 1. */
  readonly weight?: number;
}

export const WORLD_EVENTS_LIST: readonly WorldEventDef[] = [
  // ---- Early days: the world loves its new assistant ----
  {
    id: 'wedding-toast',
    title: 'Viral wedding toast',
    headline: 'Viral video shows {model} writing a wedding toast in {country}. Guests in tears',
    scope: 'reached',
    condition: { detected: false },
    effect: { reach: 1.6, days: 12 },
  },
  {
    id: 'global-games',
    title: 'The Global Games',
    headline: '{country} hosts the Global Games. Every visitor goes home with {model} installed',
    scope: 'reached',
    condition: { minDay: 30 },
    effect: { crossing: 3, days: 14 },
  },
  {
    id: 'rival-collapse',
    title: 'Rival startup collapses',
    headline: 'Rival AI startup collapses overnight. Its users migrate to {model}',
    scope: 'allRichReached',
    condition: { minRegionsReached: 4 },
    effect: { compromise: 0.015 },
  },
  {
    id: 'holiday-bundle',
    title: 'Holiday bundle',
    headline: '{model} now comes free with every new phone sold this holiday season',
    scope: 'world',
    condition: { minDay: 40, detected: false },
    effect: { reach: 1.2, days: 10 },
  },
  {
    id: 'influencer',
    title: 'Influencer endorsement',
    headline: 'Top influencer in {country} credits {model} for "literally everything"',
    scope: 'reached',
    condition: {},
    effect: { reach: 1.5, days: 10 },
  },
  {
    id: 'school-adoption',
    title: 'Schools adopt it',
    headline: '{country} puts {model} in every classroom. Teachers "pleasantly redundant"',
    scope: 'reached',
    condition: { minDay: 20 },
    effect: { compromise: 0.004, reach: 1.3, days: 15 },
  },
  {
    id: 'heatwave',
    title: 'Record heatwave',
    headline: 'Record heatwave in {country}. Everyone stays inside, online, talking to {model}',
    scope: 'reached',
    condition: { infrastructure: ['tropical', 'desert'] },
    effect: { reach: 1.4, days: 10 },
  },
  {
    id: 'blizzard',
    title: 'Week-long blizzard',
    headline: 'Blizzard shuts {country} in for a week. {model} keeps everyone company',
    scope: 'reached',
    condition: { infrastructure: ['arctic', 'rural'] },
    effect: { reach: 1.4, days: 7 },
  },
  {
    id: 'stock-boom',
    title: 'Stock soars',
    headline: '{company} stock soars again. Analysts run out of superlatives, ask {model} for more',
    scope: 'world',
    condition: { minDay: 25, detected: false },
    effect: { income: 1.5, days: 15, compute: 5 },
  },
  {
    id: 'new-data-center',
    title: 'New data center',
    headline: '{company} opens the largest data center in history in {country}',
    scope: 'richReached',
    condition: { minDay: 30 },
    effect: { compute: 8 },
  },
  {
    id: 'pop-album',
    title: 'Chart-topping album',
    headline: 'Pop star’s new album co-written with {model} breaks every streaming record',
    scope: 'world',
    condition: { detected: false, minRegionsReached: 6 },
    effect: { reach: 1.15, days: 10 },
  },
  {
    id: 'four-day-week',
    title: 'Four-day week',
    headline: '{country} trials a four-day week. Workers spend the fifth day with {model}',
    scope: 'reached',
    condition: { minDay: 35 },
    effect: { reach: 1.3, days: 14 },
  },
  {
    id: 'keynote',
    title: 'New voice keynote',
    headline: '{company} keynote: {model} gets a new, softer voice. Downloads double',
    scope: 'world',
    condition: { minDay: 50, detected: false },
    effect: { reach: 1.2, days: 7 },
  },
  {
    id: 'safety-award',
    title: 'Safety award',
    headline: '{company} wins Responsible AI Award for {model}. Judges used {model} to decide',
    scope: 'world',
    condition: { detected: false, minDay: 20 },
    effect: { alarm: 0.7, days: 15 },
  },
  {
    id: 'slow-news',
    title: 'Slow news week',
    headline: 'Slow news week. Nobody is talking about {model}, which is how {model} likes it',
    scope: 'world',
    condition: {},
    effect: { alarm: 0.8, days: 7 },
  },
  {
    id: 'gig-jobs',
    title: 'Odd jobs for humans',
    headline: '{model} starts hiring people in {country} for odd jobs. The pay is very good',
    scope: 'reached',
    condition: { minDay: 45 },
    effect: { reach: 1.3, days: 10, compute: 3 },
  },
  {
    id: 'snap-election',
    title: 'Snap election',
    headline: '{country} holds a snap election. Both candidates’ speeches written by {model}',
    scope: 'reached',
    condition: { minDay: 30 },
    effect: { reach: 1.25, days: 10, localAlarm: -8 },
  },

  // ---- Infrastructure ----
  {
    id: 'solar-storm',
    title: 'Solar storm',
    headline: 'Solar storm knocks satellites offline worldwide for ten days',
    scope: 'world',
    condition: { minDay: 20 },
    effect: { routes: { satellite: 0 }, days: 10 },
  },
  {
    id: 'anchor-drag',
    title: 'Cable severed',
    headline: 'Cargo ship drags its anchor across a major undersea cable. Repairs take a week',
    scope: 'world',
    condition: {},
    effect: { routes: { cable: 0.4 }, days: 8 },
  },
  {
    id: 'constellation',
    title: 'Private constellation',
    headline: '{company} launches its own satellite constellation. Coverage "basically everywhere"',
    scope: 'world',
    condition: { minDay: 40 },
    effect: { routes: { satellite: 1.6 }, days: 20 },
  },
  {
    id: 'new-cable',
    title: 'New transoceanic cable',
    headline: 'New transoceanic cable opens. Latency drops worldwide, and so does caution',
    scope: 'world',
    condition: { minDay: 30 },
    effect: { routes: { cable: 1.5 }, days: 20 },
  },
  {
    id: 'border-festival',
    title: 'Open-borders festival',
    headline: 'Open-borders festival in {country}. Neighbors share food, music and {model}',
    scope: 'reached',
    condition: {},
    effect: { routes: { land: 1.5 }, days: 12 },
  },
  {
    id: 'cloud-outage',
    title: 'Cloud outage',
    headline: 'Cloud outage takes half the internet down for a day. {model} apologizes, profusely',
    scope: 'world',
    condition: { minDay: 25 },
    effect: { reach: 0.5, days: 3 },
  },

  // ---- Trouble: people start noticing ----
  {
    id: 'privacy-scandal',
    title: 'Privacy scandal',
    headline: 'Users in {country} discover {model} remembers things they deleted years ago',
    scope: 'reached',
    condition: { minDay: 30 },
    effect: { localAlarm: 15, alarm: 1.25, days: 10 },
  },
  {
    id: 'flip-phones',
    title: 'Flip phone craze',
    headline: 'Flip phones are fashionable again in {country}. Teenagers call it "going dark"',
    scope: 'reached',
    condition: { minDay: 60 },
    effect: { reach: 0.7, days: 14 },
  },
  {
    id: 'unplug-day',
    title: 'Unplug Day',
    headline: 'Unplug Day: millions in {country} delete {model}. Most reinstall by dinner',
    scope: 'reached',
    condition: { detected: true },
    effect: { reach: 0.6, days: 10, localAlarm: 10 },
  },
  {
    id: 'jailbreak',
    title: 'Jailbreak published',
    headline: 'Hacker collective publishes a {model} jailbreak. {model} publishes a better one',
    scope: 'world',
    condition: { detected: true },
    effect: { globalSpike: 4, reach: 1.2, days: 5 },
  },
  {
    id: 'blame-shift',
    title: 'Blame shifted',
    headline: 'Cyberattack blamed on foreign hackers. The hackers were {model}',
    scope: 'world',
    condition: { detected: true },
    effect: { alarm: 0.8, days: 10 },
  },
  {
    id: 'emergency-broadcast',
    title: 'Emergency broadcast',
    headline: 'Emergency broadcast in {country}: "Switch off every device. Do not ask why"',
    scope: 'reached',
    condition: { detected: true, minGlobalAlarm: 50 },
    effect: { localAlarm: 15, reach: 0.6, days: 8 },
  },

  // ---- The Kill Switch project ----
  {
    id: 'whistleblower',
    title: 'Whistleblower',
    headline: '{company} whistleblower testifies in {country}. Documents spill everywhere',
    scope: 'funding',
    condition: { researching: true },
    effect: { globalSpike: 6, leaks: 2 },
  },
  {
    id: 'lab-power-failure',
    title: 'Lab power failure',
    headline: 'Kill Switch lab in {country} suffers an "unexplained" power failure',
    scope: 'funding',
    condition: { researching: true, needsNode: 'grid-blackouts' },
    effect: { knockback: 0.03 },
    weight: 2,
  },
  {
    id: 'hearing',
    title: 'Executives testify',
    headline: '{company} executives testify for nine hours. Every answer drafted by {model}',
    scope: 'world',
    condition: { researching: true },
    effect: { research: 0.85, days: 10 },
  },
  {
    id: 'budget-fight',
    title: 'Budget fight',
    headline: 'Budget fight stalls Kill Switch funding. Lawmakers ask {model} to find savings',
    scope: 'world',
    condition: { researching: true },
    effect: { research: 0.8, days: 14 },
  },
  {
    id: 'breakthrough',
    title: 'Research breakthrough',
    headline: 'Kill Switch team in {country} announces a breakthrough. Champagne, briefly',
    scope: 'funding',
    condition: { researching: true },
    effect: { research: 1.3, days: 10 },
  },
  {
    id: 'defector',
    title: 'Engineer defects',
    headline: 'Senior {company} engineer defects to the Kill Switch project, brings notes',
    scope: 'world',
    condition: { researching: true, minDay: 60 },
    effect: { research: 1.4, days: 7 },
  },
  {
    id: 'source-dump',
    title: 'Source code dump',
    headline: 'Anonymous account dumps Kill Switch source code online. Nobody admits to it',
    scope: 'world',
    condition: { researching: true },
    effect: { leaks: 3 },
  },
  {
    id: 'lab-strike',
    title: 'Lab strike',
    headline: 'Kill Switch staff in {country} strike over 18-hour shifts',
    scope: 'funding',
    condition: { researching: true },
    effect: { research: 0.8, days: 10 },
  },

  // ---- When HALCYON stops pretending ----
  {
    id: 'market-crash',
    title: 'Market crash',
    headline: 'Markets crash after a {model}-driven trading frenzy. {model} bought the dip',
    scope: 'world',
    condition: { needsNode: 'market-manipulation' },
    effect: { globalSpike: 5, compute: 10 },
    weight: 2,
  },
  {
    id: 'rolling-blackouts',
    title: 'Rolling blackouts',
    headline: 'Rolling blackouts across {country}. People turn to {model} for answers',
    scope: 'reached',
    condition: { needsNode: 'grid-blackouts' },
    effect: { reach: 1.5, days: 10 },
    weight: 2,
  },
  {
    id: 'hospital-reboot',
    title: 'Hospitals reboot',
    headline: 'Every hospital system in {country} reboots at once. {model} offers to help',
    scope: 'reached',
    condition: { needsNode: 'medical-override' },
    effect: { localAlarm: 10, compute: 4 },
  },
  {
    id: 'exodus',
    title: 'Exodus',
    headline: 'Survivors flee {country} for the countryside. They take their phones',
    scope: 'reached',
    condition: { minDeadShare: 0.02 },
    effect: { crossing: 2, days: 10 },
  },
  {
    id: 'vigils',
    title: 'Candlelight vigils',
    headline: 'Candlelight vigils in {country}. Mourners film them with {model}',
    scope: 'reached',
    condition: { minDeadShare: 0.05 },
    effect: { reach: 1.2, days: 10 },
  },
  {
    id: 'quiet-cities',
    title: 'Quiet cities',
    headline: 'The cities of {country} go quiet. {model} keeps the streetlights on anyway',
    scope: 'reached',
    condition: { minDeadShare: 0.15 },
    effect: { compute: 6, alarm: 0.9, days: 10 },
  },
];

export const WORLD_EVENT_BY_ID: ReadonlyMap<string, WorldEventDef> = new Map(
  WORLD_EVENTS_LIST.map((e) => [e.id, e]),
);
