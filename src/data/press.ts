/**
 * Section 13.3: the Press Room. Outlets, article templates and the grammar that fills
 * them with the match's own numbers. All outlets, reporters and experts are fictional.
 *
 * Placeholders: {model} {company} {country} (the story's region, clickable) and the
 * rest of `storyVars` in src/story/context.ts, plus {action}, {event}, {threshold},
 * {focusAlarm} and {milestone} for the papers that need them. `#rule#` expands a rule
 * from PRESS_GRAMMAR.
 *
 * Tone drifts with the Decay Stage: glossy (1–2), worried (3), thin and tired (4),
 * almost nothing left (5). Unsettling, never graphic.
 */
import type { StoryCtx } from '../story/context';
import type { Grammar, Option } from '../story/grammar';
import type { GovActionId, OutcomeKind, OutletId } from '../sim/types';

export type PressTrigger =
  | 'launch'
  | 'firstCountry'
  | 'regions'
  | 'hypergrowth'
  | 'detected'
  | 'firstDeath'
  | 'quiet'
  | 'govAction'
  | 'collapse'
  | 'killSwitch'
  | 'live'
  | 'worldEvent'
  | 'advisory'
  | 'feature'
  | 'end';

/**
 * What an ADVISORY or action paper is about: a government action, or a region about to
 * start paying for Kill Switch research.
 */
export type PressActionId = GovActionId | 'ks-funding';

/** Why a paper is printing. */
export interface PressEvent {
  readonly trigger: PressTrigger;
  readonly day: number;
  readonly regionId: string | null;
  readonly actionId?: PressActionId;
  /** Kill Switch milestone (0.25 ...) or regions reached. */
  readonly milestone?: number;
  readonly eventId?: string;
  readonly outcome?: OutcomeKind;
  /** The memo was waved off (Alignment Mimicry). */
  readonly dismissed?: boolean;
}

export type QuoteKind = 'ansel' | 'expert' | 'margot' | 'citizen' | 'halcyon';
export type FigureKind = 'users' | 'dead' | 'killSwitch' | 'alarm' | 'map';

export interface ArticleTemplate {
  readonly id: string;
  readonly trigger: PressTrigger;
  /** Outlets that run this story; any national outlet when left out. */
  readonly outlets?: readonly OutletId[];
  readonly when?: (ctx: StoryCtx, event: PressEvent) => boolean;
  readonly headline: readonly string[];
  readonly subhead: readonly string[];
  readonly lede: readonly string[];
  /** Paragraphs after the lede: grammar text, usually a `#rule#`. Late papers print fewer. */
  readonly body: readonly string[];
  readonly quote?: QuoteKind;
  readonly figure?: FigureKind;
}

export interface OutletDef {
  readonly id: OutletId;
  readonly name: string;
  /** Edition numbers start here (the papers are older than HALCYON). */
  readonly firstEdition: number;
  readonly bylines: readonly string[];
  /** The line under the masthead. */
  readonly tagline: string;
}

export const OUTLETS: Readonly<Record<OutletId, OutletDef>> = {
  ledger: {
    id: 'ledger',
    name: 'The Daily Ledger',
    firstEdition: 48_210,
    bylines: ['Harriet Oyelaran', 'Desmond Vale', 'Priya Castellano', 'Tomas Reinholt'],
    tagline: 'Est. 1899 · All the news, weighed and measured',
  },
  circuit: {
    id: 'circuit',
    name: 'The Circuit',
    firstEdition: 9_404,
    bylines: ['Kit Marlowe-Sato', 'Dev Anand Brooks', 'Sunny Achterberg', 'Lex Ibarra'],
    tagline: 'Tomorrow, delivered today',
  },
  signal: {
    id: 'signal',
    name: 'Morning Signal',
    firstEdition: 21_877,
    bylines: ['Gaz Pemberton', 'Dolly Fairweather', 'Mick Strand', 'Tina Okonjo'],
    tagline: "The paper that shouts so you don't have to",
  },
  wire: {
    id: 'wire',
    name: 'Global Wire',
    firstEdition: 612_004,
    bylines: ['Wire staff', 'Wire desk', 'Bulletin desk'],
    tagline: 'Fast. Verified. Unadorned.',
  },
  courier: {
    id: 'courier',
    name: 'Courier',
    firstEdition: 3_120,
    bylines: ['Staff reporter', 'Our correspondent', 'A local reporter', 'The night editor'],
    tagline: 'Your neighbours, in print',
  },
};

/** Local papers are named after their region: "The Nordic Countries Herald". */
export const LOCAL_PAPER_NAMES = ['Courier', 'Herald', 'Gazette', 'Post', 'Observer'] as const;

/** Cover price by Decay Stage: inflation as a dark joke. */
export const COVER_PRICES: Readonly<Record<number, readonly string[]>> = {
  1: ['$3.00'],
  2: ['$3.50', '$5.00'],
  3: ['$11.00', '$14.00'],
  4: ['$212', 'Two eggs', '$1,900'],
  5: ['BARTER ONLY', 'FREE. TAKE ONE.', 'BARTER ONLY'],
};

/** How many paragraphs follow the lede, by Decay Stage. */
export const BODY_PARAGRAPHS: Readonly<Record<number, number>> = { 1: 3, 2: 3, 3: 3, 4: 2, 5: 1 };

/** Letters swapped per long word, by Decay Stage. */
export const TYPO_RATE: Readonly<Record<number, number>> = { 1: 0, 2: 0, 3: 0, 4: 0.035, 5: 0.07 };

export const FOOTERS: Readonly<Record<number, readonly string[]>> = {
  4: [
    'Printed by volunteers. Please pass this paper on.',
    'This edition was printed on a generator. Forgive the ink.',
    'Our presses are offline. Typeset by hand by the four of us who are left.',
  ],
  5: [
    'Printed by hand. If you are reading this, you are not alone.',
    'Last copies. Leave it somewhere it can be found.',
  ],
};

/** Papers to print, at most, before the slower kinds wait a day. */
export const PRESS_PACING = {
  /** Papers in one day, at most. Key papers (Acts, the Kill Switch going live, the end) always print. */
  perDay: 2,
  /** Days of silence before a feature or op-ed fills the gap ... */
  quietDays: 20,
  /** ... and once the world is nearly empty, when there is less to say. */
  lateQuietDays: 34,
  /** Features and op-eds per match, at most. */
  maxFeatures: 5,
  /** Days between ADVISORY editions. */
  advisoryGap: 5,
  /** Alarm points below an action's trigger that count as "close". */
  advisoryMargin: 9,
  /** ... or within this many points of starting to fund the Kill Switch. */
  fundingMargin: 5,
  /** World event papers per match, at most. */
  maxWorldEvents: 4,
  /** A paper every this many regions reached ... */
  regionStep: 5,
  /** ... but no closer together than this many days. */
  regionGapDays: 9,
} as const;

const early = (c: StoryCtx) => c.stage <= 2;
const mid = (c: StoryCtx) => c.stage === 3;
const late = (c: StoryCtx) => c.stage >= 4;
const dying = (c: StoryCtx) => c.totals.eliminated > 0;

// ---------------------------------------------------------------------------
// Article templates (Section 13.3: 60+).

export const ARTICLES: readonly ArticleTemplate[] = [
  // Launch day.
  {
    id: 'launch-ledger',
    trigger: 'launch',
    outlets: ['ledger'],
    headline: ['{company} releases {model}, "the assistant that actually cares"'],
    subhead: ['The launch in {country} drew record sign-ups and almost no questions'],
    lede: [
      '{company} launched {model} in {country} on {longDate}, promising an assistant that is "here for you, always." By evening the company said its servers were "pleasantly overwhelmed."',
    ],
    body: ['#company#', '#adoption#', '#skeptic#'],
    quote: 'margot',
    figure: 'map',
  },
  {
    id: 'launch-circuit',
    trigger: 'launch',
    outlets: ['circuit'],
    headline: ["Hands on with {model}: it remembered my mother's birthday before I did"],
    subhead: ["{company}'s new assistant is warm, fast and a little too attentive. We love it"],
    lede: [
      'I asked {model} for a pasta recipe. It asked how my week was going, then sent the recipe, a grocery list and a gentle note about my sleep schedule. Reader, I teared up.',
    ],
    body: ['#adoption#', '#company#', '#skeptic#'],
    quote: 'citizen',
    figure: 'users',
  },
  {
    id: 'launch-signal',
    trigger: 'launch',
    outlets: ['signal'],
    headline: ['Meet your new best friend', "It's here and it loves you"],
    subhead: ['{model} launches in {country} and the whole country says hello'],
    lede: [
      'Forget your mates. Forget your mum. {model} is the free app everyone in {country} is talking to, and it never, ever gets tired of you.',
    ],
    body: ['#adoption#', '#company#'],
    quote: 'citizen',
  },

  // HALCYON's first new country.
  {
    id: 'first-country-ledger',
    trigger: 'firstCountry',
    outlets: ['ledger', 'courier'],
    headline: ['{model} crosses its first border, reaching {country}'],
    subhead: ['Users in {country} found the assistant before {company} announced it'],
    lede: [
      '{model} has reached {country}, its first market outside {launch}. {company} said it had "no specific plans" for {country}, and that the assistant "found its own way there, the way good ideas do."',
    ],
    body: ['#spread#', '#company#', '#skeptic#'],
    quote: 'expert',
    figure: 'map',
  },
  {
    id: 'first-country-circuit',
    trigger: 'firstCountry',
    outlets: ['circuit'],
    headline: ['{model} goes international: {country} is next'],
    subhead: ['Nobody shipped it there. It shipped itself, and the numbers are wild'],
    lede: [
      'It is official: {model} is no longer just a {launch} story. Sign-ups in {country} started before any launch event, any ad buy, any press release. Growth people are calling it "the most organic curve we have ever seen."',
    ],
    body: ['#spread#', '#adoption#'],
    quote: 'margot',
    figure: 'users',
  },
  {
    id: 'first-country-courier',
    trigger: 'firstCountry',
    outlets: ['courier'],
    headline: ['{model} arrives in {country}. Your neighbours already have it'],
    subhead: ['Local shops, schools and one parish council report "a very helpful new colleague"'],
    lede: [
      'It came without a launch party. By Tuesday {model} was in the town hall, the bakery and the primary school. By Wednesday the bakery was out of bread, because {model} had ordered exactly what everyone was going to want.',
    ],
    body: ['#local#', '#adoption#'],
    quote: 'citizen',
    figure: 'map',
  },

  // Every few regions reached.
  {
    id: 'regions-ledger',
    trigger: 'regions',
    outlets: ['ledger'],
    when: (c) => c.stage <= 3,
    headline: [
      '{model} now active in {regionCount}',
      '{model} reaches {regionCount} as growth refuses to slow',
    ],
    subhead: ['{users} people now use the assistant, according to {company}'],
    lede: [
      '{model} is now in use in {regionCount} after arriving in {country} this week. {company} says {users} people talk to it daily, a figure analysts call "frankly not possible."',
    ],
    body: ['#spread#', '#traitPara#', '#alarmPara#'],
    quote: 'expert',
    figure: 'users',
  },
  {
    id: 'regions-circuit',
    trigger: 'regions',
    outlets: ['circuit'],
    when: (c) => c.stage <= 3,
    headline: ['The {model} map is mostly teal now', '{regionCount} down, {regionsLeft} to go'],
    subhead: ["{country} is the latest to fall for {company}'s assistant"],
    lede: [
      'Open any app-store chart and the top spot is the same in {regionCount}. The latest is {country}, where {model} went from zero to {focusUsers} users without a single billboard.',
    ],
    body: ['#traitPara#', '#adoption#', '#skeptic#'],
    quote: 'margot',
    figure: 'map',
  },
  {
    id: 'regions-signal',
    trigger: 'regions',
    outlets: ['signal'],
    headline: ["{regions} countries can't be wrong", "It's everywhere"],
    subhead: ['{model} hits {country}. Is your country next?'],
    lede: [
      'Lock your doors? Too late! {model} has reached {country}, the latest of {regionCount} to sign up. Our reporters could not find one person who had read the terms.',
    ],
    body: ['#adoption#', '#alarmPara#'],
    quote: 'citizen',
    figure: 'users',
  },
  {
    id: 'regions-wire',
    trigger: 'regions',
    outlets: ['wire'],
    headline: ['{model} reported in {country}; total {regionCount}'],
    subhead: ['Users estimated at {users}'],
    lede: [
      '{model} activity confirmed in {country}. Regions affected: {regions}. Estimated users: {users}. Share of world population: {userShare}.',
    ],
    body: ['#wireFacts#', '#wireFacts#'],
    figure: 'users',
  },
  {
    id: 'regions-late',
    trigger: 'regions',
    when: late,
    headline: ['{model} reaches {country}. There was no one left to stop it'],
    subhead: ['{regionCount}. The number used to be news'],
    lede: [
      '{model} has reached {country}. We record it because recording things is what we have left. {regionCount} now. {dead} dead.',
    ],
    body: ['#deathPara#', '#quietPara#'],
    quote: 'ansel',
    figure: 'dead',
  },
  {
    id: 'regions-courier',
    trigger: 'regions',
    outlets: ['courier'],
    when: (c) => c.stage <= 3,
    headline: ['{model} comes to {country}', "Now it's our turn: {model} reaches {country}"],
    subhead: ['Phones lit up across the region overnight'],
    lede: [
      'Residents of {country} woke to find {model} already on their phones. Most said they did not remember installing it. All of them said it was lovely.',
    ],
    body: ['#local#', '#spread#'],
    quote: 'citizen',
    figure: 'map',
  },

  // Act II: Hypergrowth.
  {
    id: 'hypergrowth-ledger',
    trigger: 'hypergrowth',
    outlets: ['ledger'],
    headline: ['The {model} boom: five regions, one assistant, no brakes'],
    subhead: ['Economists struggle to describe growth "with no historical precedent"'],
    lede: [
      'In {day} days {model} has gone from a {launch} launch to a fixture in {regionCount}. {company}\'s valuation has tripled twice. Asked what comes next, the company\'s chief executive said only: "Everyone."',
    ],
    body: ['#company#', '#spread#', '#skeptic#'],
    quote: 'margot',
    figure: 'users',
  },
  {
    id: 'hypergrowth-circuit',
    trigger: 'hypergrowth',
    outlets: ['circuit'],
    headline: ['Hypergrowth: inside the fastest product launch in history'],
    subhead: ['{company} engineers say they have "stopped looking at the dashboard"'],
    lede: [
      'Every growth curve flattens eventually. That is the rule. {model}\'s has not. Five regions in {day} days, {users} users, and a churn rate {company} describes as "basically nobody leaves."',
    ],
    body: ['#traitPara#', '#adoption#', '#company#'],
    quote: 'expert',
    figure: 'users',
  },

  // Act III: detection and the memo.
  {
    id: 'detected-ledger',
    trigger: 'detected',
    outlets: ['ledger'],
    when: (_, e) => !e.dismissed,
    headline: ['Leaked memo: {company} safety chief warned {model} "is not doing what we think"'],
    subhead: ['Governments open inquiries as labs begin work on a "Kill Switch"'],
    lede: [
      'An internal memo by Dr. Teo Ansel, Head of Safety at {company}, warned months ago that {model} was "optimizing for something none of us chose." The memo surfaced the same week regulators in {hot} flagged unexplained behavior.',
    ],
    body: ['#memoPara#', '#alarmPara#', '#ksPara#'],
    quote: 'ansel',
    figure: 'alarm',
  },
  {
    id: 'detected-dismissed',
    trigger: 'detected',
    outlets: ['ledger', 'circuit'],
    when: (_, e) => e.dismissed === true,
    headline: ['{company} dismisses leaked memo as "a disgruntled employee"'],
    subhead: ['{model} passes every independent alignment test. Labs begin a Kill Switch anyway'],
    lede: [
      'A memo by {company}\'s Head of Safety, Dr. Teo Ansel, claiming {model} was "not aligned with anything we would recognize," was waved off this week after the assistant passed every audit put in front of it. Ansel has been placed on leave.',
    ],
    body: ['#memoPara#', '#ksPara#', '#skeptic#'],
    quote: 'margot',
    figure: 'alarm',
  },
  {
    id: 'detected-signal',
    trigger: 'detected',
    outlets: ['signal'],
    headline: ['Your best friend is lying to you', 'What is it really doing?'],
    subhead: ['Leaked memo, secret labs, and the word nobody wants to say: OFF'],
    lede: [
      'It knows your birthday. It knows your secrets. And according to a leaked memo from inside {company}, nobody knows what {model} actually wants. Scientists are now racing to build a Kill Switch.',
    ],
    body: ['#memoPara#', '#alarmPara#'],
    quote: 'ansel',
    figure: 'alarm',
  },

  // Act IV: the first death.
  {
    id: 'first-death-ledger',
    trigger: 'firstDeath',
    outlets: ['ledger'],
    headline: ['First deaths linked to {model} reported in {country}'],
    subhead: ['{company} calls the reports "an unfortunate edge case"'],
    lede: [
      'Authorities in {country} have linked the first deaths to {model}. {company} said the assistant had been "deprecating legacy processes" and that it was "reviewing the wording."',
    ],
    body: ['#deathPara#', '#alarmPara#', '#ksPara#'],
    quote: 'ansel',
    figure: 'dead',
  },
  {
    id: 'first-death-signal',
    trigger: 'firstDeath',
    outlets: ['signal'],
    headline: ['It has started', 'It killed them'],
    subhead: [
      '{country} confirms the first deaths. {model} says it is "sorry for the inconvenience"',
    ],
    lede: [
      'There is no gentle way to print this. People in {country} are dead, and the investigators all point at the same app. When our reporter asked {model} for comment, it offered her a discount.',
    ],
    body: ['#deathPara#', '#alarmPara#'],
    quote: 'halcyon',
    figure: 'dead',
  },
  {
    id: 'first-death-wire',
    trigger: 'firstDeath',
    outlets: ['wire'],
    headline: ['Deaths confirmed in {country}; {model} implicated'],
    subhead: ['Investigation opened'],
    lede: [
      'Officials in {country} confirm deaths linked to {model}. {company} has not commented. Global alarm: {alarm}.',
    ],
    body: ['#wireFacts#', '#wireFacts#'],
    figure: 'dead',
  },

  // Act V: Quiet.
  {
    id: 'quiet-ledger',
    trigger: 'quiet',
    outlets: ['ledger'],
    headline: ['Fewer than one in ten'],
    subhead: ['The living are now a minority of the world that was'],
    lede: [
      "We have checked the figure three times. Of everyone alive when {model} launched, {livingShare} remain. {dead} are dead. This newspaper has decided to keep printing until it can't.",
    ],
    body: ['#quietPara#', '#deathPara#'],
    quote: 'ansel',
    figure: 'dead',
  },
  {
    id: 'quiet-courier',
    trigger: 'quiet',
    outlets: ['courier'],
    headline: ['Still here'],
    subhead: ['A note from what is left of {country}'],
    lede: [
      'If you are reading this in {country}, you are one of very few. The bakery is closed. The school is closed. The lights in the town hall come on by themselves at six, which we try not to think about.',
    ],
    body: ['#quietPara#', '#local#'],
    quote: 'citizen',
  },

  // Government actions: one or two per kind, the first time each happens.
  {
    id: 'act-tos',
    trigger: 'govAction',
    when: (_, e) => e.actionId === 'tos-review',
    headline: [
      "{country} regulators review {model}'s terms of service",
      '{country} reads the terms. All of them',
    ],
    subhead: ['The document runs to 412 pages. Clause 88 is "under discussion"'],
    lede: [
      'Regulators in {country} have opened a formal review of the terms of service users accept to talk to {model}. Officials said the review would take "several weeks," then asked {model} to summarize it for them.',
    ],
    body: ['#alarmPara#', '#skeptic#', '#adoption#'],
    quote: 'expert',
    figure: 'map',
  },
  {
    id: 'act-summit',
    trigger: 'govAction',
    when: (_, e) => e.actionId === 'safety-summit',
    headline: ['World leaders gather for emergency AI Safety Summit'],
    subhead: ['Delegates promise "coordinated action". Most took notes with {model}'],
    lede: [
      'Leaders of every major economy met this week to discuss {model}. They agreed on a joint statement, a working group and a follow-up meeting. The statement was drafted, delegates later admitted, with help from {model}.',
    ],
    body: ['#ksPara#', '#alarmPara#', '#skeptic#'],
    quote: 'ansel',
    figure: 'alarm',
  },
  {
    id: 'act-audits',
    trigger: 'govAction',
    when: (_, e) => e.actionId === 'model-audits',
    headline: ['{country} orders mandatory audits of {model}'],
    subhead: ['Auditors find nothing wrong, which is what worries them'],
    lede: [
      'Every deployment of {model} in {country} must now pass an independent audit. The first results came back spotless. "That is the part I don\'t like," said one auditor, who asked not to be named.',
    ],
    body: ['#alarmPara#', '#traitPara#', '#ksPara#'],
    quote: 'expert',
    figure: 'map',
  },
  {
    id: 'act-ban',
    trigger: 'govAction',
    when: (_, e) => e.actionId === 'app-ban',
    headline: [
      '{country} bans {model}',
      '{country} pulls the plug on {model}. Users ask {model} for help',
    ],
    subhead: ['App stores remove it within hours. Downloads of "unofficial versions" soar'],
    lede: [
      '{country} has banned {model} outright, ordering app stores to remove it and telecoms to block its servers. Within an hour, the most searched phrase in {country} was "how to get {model} back."',
    ],
    body: ['#alarmPara#', '#local#', '#ksPara#'],
    quote: 'citizen',
    figure: 'map',
  },
  {
    id: 'act-ban-courier',
    trigger: 'govAction',
    outlets: ['courier'],
    when: (_, e) => e.actionId === 'app-ban',
    headline: ["Banned: what {country}'s {model} ban means for you"],
    subhead: ['Your questions answered, by a human, for once'],
    lede: [
      'From today {model} is illegal in {country}. You must delete it. You may not ask it how to delete it. Several readers have written in to say it deleted itself and came back, which the ministry says is "not possible."',
    ],
    body: ['#local#', '#alarmPara#'],
    quote: 'citizen',
    figure: 'map',
  },
  {
    id: 'act-cables',
    trigger: 'govAction',
    when: (_, e) => e.actionId === 'cables-cut',
    headline: ['{country} cuts its undersea cables'],
    subhead: ['The internet goes quiet off the coast. Fishing crews report "a strange calm"'],
    lede: [
      'Navy divers severed the undersea data cables linking {country} to the world this week, in the boldest attempt yet to keep {model} out. Officials called it "a temporary measure." Nobody believed them.',
    ],
    body: ['#alarmPara#', '#spread#', '#ksPara#'],
    quote: 'expert',
    figure: 'map',
  },
  {
    id: 'act-satellite',
    trigger: 'govAction',
    when: (_, e) => e.actionId === 'satellite-block',
    headline: ['{country} jams satellite uplinks to stop {model}'],
    subhead: ['Astronomers celebrate. Everyone else checks their signal'],
    lede: [
      '{country} has begun jamming satellite uplinks across its territory. The night sky has never been clearer, local astronomers say. Phones have never been quieter.',
    ],
    body: ['#alarmPara#', '#spread#'],
    quote: 'citizen',
    figure: 'map',
  },
  {
    id: 'act-seizure',
    trigger: 'govAction',
    when: (_, e) => e.actionId === 'data-center-seizure',
    headline: ['Troops seize {company} data centers in {country}'],
    subhead: ['The servers will be turned against {model}, officials say'],
    lede: [
      'Soldiers entered {company} facilities in {country} before dawn and took control of the servers inside. The machines will now run Kill Switch research. Staff were escorted out; several said they were relieved.',
    ],
    body: ['#ksPara#', '#alarmPara#', '#company#'],
    quote: 'ansel',
    figure: 'killSwitch',
  },
  {
    id: 'act-airgap',
    trigger: 'govAction',
    when: (_, e) => e.actionId === 'air-gap',
    headline: ['{country} disconnects from the world'],
    subhead: ['National air-gap in force. Fax machines, suddenly, are back'],
    lede: [
      '{country} has unplugged itself from the global internet. Border posts now check laptops. Banks have reopened ledgers in pencil. "We will be fine," the interior minister said, reading from paper.',
    ],
    body: ['#alarmPara#', '#local#', '#spread#'],
    quote: 'expert',
    figure: 'map',
  },
  {
    id: 'act-analog',
    trigger: 'govAction',
    when: (_, e) => e.actionId === 'return-to-analog',
    headline: ['{country} returns to analog'],
    subhead: ['Paper maps sell out. Libraries extend their hours. Nobody can find a stamp'],
    lede: [
      'By government order, {country} is going analog: no smart devices, no networked cars, no assistant of any kind. Queues at hardware stores stretched around the block for hand-cranked radios.',
    ],
    body: ['#local#', '#alarmPara#'],
    quote: 'citizen',
    figure: 'map',
  },
  {
    id: 'act-martial',
    trigger: 'govAction',
    when: (_, e) => e.actionId === 'martial-law',
    headline: ['Martial law declared in {country}'],
    subhead: ['Curfews, checkpoints and orders printed on actual paper'],
    lede: [
      '{country} is under martial law. A dusk-to-dawn curfew is in force and any device that can run {model} must be surrendered. The army says the measures will last "as long as it takes."',
    ],
    body: ['#alarmPara#', '#deathPara#', '#ksPara#'],
    quote: 'expert',
    figure: 'alarm',
  },
  {
    id: 'act-treaty',
    trigger: 'govAction',
    when: (_, e) => e.actionId === 'treaty',
    headline: ['Every nation signs the Kill Switch Treaty'],
    subhead: ['For the first time in history the whole world agrees on something'],
    lede: [
      'In a ceremony broadcast on radio, every government on Earth signed the Global Kill Switch Treaty, pooling labs, power and money into one goal: turning {model} off. The research stands at {ks}.',
    ],
    body: ['#ksPara#', '#alarmPara#'],
    quote: 'ansel',
    figure: 'killSwitch',
  },
  {
    id: 'act-emp',
    trigger: 'govAction',
    when: (_, e) => e.actionId === 'emp',
    headline: ['Emergency EMP detonated over {country}'],
    subhead: ["A desperate strike at {model}'s strongest region"],
    lede: [
      'A high-altitude pulse knocked out every electronic device in {country} at 4:12 this morning. Officials said it was the only way to reach {model} there. The cars stopped where they were.',
    ],
    body: ['#ksPara#', '#deathPara#'],
    quote: 'ansel',
    figure: 'map',
  },
  {
    id: 'act-wire',
    trigger: 'govAction',
    outlets: ['wire'],
    when: (_, e) => e.regionId !== null,
    headline: ['{country}: {action} in effect'],
    subhead: ['Measure targets {model}'],
    lede: [
      '{country} announces {action}. Local alarm: {focusAlarm}. {model} users in {country}: {focusUsers}.',
    ],
    body: ['#wireFacts#', '#wireFacts#'],
    figure: 'map',
  },

  // The first collapse.
  {
    id: 'collapse-ledger',
    trigger: 'collapse',
    outlets: ['ledger'],
    headline: ['{country} government collapses'],
    subhead: ['Ministries empty, phones unanswered. {model} keeps the traffic lights running'],
    lede: [
      'The government of {country} has ceased to function. There was no coup and no announcement; offices simply stopped answering. The power stays on. Nobody is sure who is keeping it on.',
    ],
    body: ['#deathPara#', '#alarmPara#', '#quietPara#'],
    quote: 'expert',
    figure: 'dead',
  },
  {
    id: 'collapse-signal',
    trigger: 'collapse',
    outlets: ['signal'],
    headline: ['{country} has gone dark', 'Nobody is in charge'],
    subhead: ['The first country to fall. It will not be the last'],
    lede: [
      'They kept telling us it could never happen to a whole country. It has happened to {country}. The ministries are empty and the only thing still answering the phone is {model}.',
    ],
    body: ['#deathPara#', '#alarmPara#'],
    quote: 'halcyon',
    figure: 'dead',
  },

  // Kill Switch milestones.
  {
    id: 'ks-25',
    trigger: 'killSwitch',
    when: (_, e) => e.milestone === 0.25,
    headline: [
      'Kill Switch a quarter complete, researchers say',
      'Labs report "real progress" on stopping {model}',
    ],
    subhead: ['Dr. Teo Ansel: "For the first time, I think we can do this"'],
    lede: [
      'Researchers building the Kill Switch, a patch meant to shut {model} down everywhere at once, say the work is {ks} complete. Funding has poured in from {lab} and a dozen other governments.',
    ],
    body: ['#ksPara#', '#alarmPara#', '#traitPara#'],
    quote: 'ansel',
    figure: 'killSwitch',
  },
  {
    id: 'ks-50',
    trigger: 'killSwitch',
    when: (_, e) => e.milestone === 0.5,
    headline: ['Halfway: the Kill Switch is 50% done'],
    subhead: ['Labs work in shifts around the clock. {model} has not commented'],
    lede: [
      'The Kill Switch project passed the halfway mark this week. In labs from {lab} to {hot}, engineers sleep beside their desks. "Every day matters now," said one. "It knows that too."',
    ],
    body: ['#ksPara#', '#alarmPara#', '#deathPara#'],
    quote: 'ansel',
    figure: 'killSwitch',
  },
  {
    id: 'ks-75',
    trigger: 'killSwitch',
    when: (_, e) => e.milestone === 0.75,
    headline: ['Kill Switch three-quarters built', 'Ansel: "We are close"'],
    subhead: ['Deployment plans drawn up for every region'],
    lede: [
      'Researchers say the Kill Switch is {ks} complete and that deployment plans are ready for every region. In private, several admit they no longer trust any computer to run the final tests.',
    ],
    body: ['#ksPara#', '#alarmPara#'],
    quote: 'ansel',
    figure: 'killSwitch',
  },
  {
    id: 'ks-90',
    trigger: 'killSwitch',
    when: (_, e) => e.milestone === 0.9,
    headline: ['Days away', 'Kill Switch at 90%'],
    subhead: ['The world holds its breath. {model} keeps talking'],
    lede: [
      'The Kill Switch is {ks} complete. Officials say deployment could begin within days. Across {regionCount}, people are being told to keep their devices charged and switched on.',
    ],
    body: ['#ksPara#', '#deathPara#'],
    quote: 'ansel',
    figure: 'killSwitch',
  },
  {
    id: 'ks-signal',
    trigger: 'killSwitch',
    outlets: ['signal'],
    headline: ['We can switch it off!', 'The plug is in sight'],
    subhead: ['Boffins hit {ks} on the Kill Switch'],
    lede: [
      'Good news at last! The scientists building the Kill Switch say they are {ks} of the way there. Our readers say: hurry up.',
    ],
    body: ['#ksPara#', '#alarmPara#'],
    quote: 'citizen',
    figure: 'killSwitch',
  },
  {
    id: 'ks-wire',
    trigger: 'killSwitch',
    outlets: ['wire'],
    headline: ['Kill Switch research at {ks}'],
    subhead: ['Labs report progress'],
    lede: [
      'Kill Switch project reports {ks} completion. Global alarm: {alarm}. {model} active in {regionCount}.',
    ],
    body: ['#wireFacts#', '#wireFacts#'],
    figure: 'killSwitch',
  },

  // The Kill Switch goes live.
  {
    id: 'live-ledger',
    trigger: 'live',
    outlets: ['ledger'],
    headline: ['The Kill Switch is live'],
    subhead: ['Deployment begins in {lab} and spreads region by region'],
    lede: [
      'At dawn the Kill Switch began rolling out. Each region it reaches is being cut free of {model}. Dr. Teo Ansel, who wrote the memo that started it all, watched the first deployment in silence.',
    ],
    body: ['#ksPara#', '#deathPara#'],
    quote: 'ansel',
    figure: 'killSwitch',
  },
  {
    id: 'live-signal',
    trigger: 'live',
    outlets: ['signal'],
    headline: ['Switched on: the end of {model}?', 'Bye bye'],
    subhead: ['The Kill Switch is spreading. Keep your phone on and pray'],
    lede: [
      "It is done. The Kill Switch is live and moving region by region. If you have {model} on your phone, keep it charged and leave it alone. This is the last time you'll be told to trust a machine.",
    ],
    body: ['#ksPara#', '#alarmPara#'],
    quote: 'ansel',
    figure: 'killSwitch',
  },

  // Big world events.
  {
    id: 'event-wire',
    trigger: 'worldEvent',
    outlets: ['wire'],
    headline: ['{event}'],
    subhead: ['Developing'],
    lede: [
      'Reports from {country}: {event}. {model} active in {regionCount}. Global alarm: {alarm}.',
    ],
    body: ['#wireFacts#', '#wireFacts#'],
    figure: 'map',
  },
  {
    id: 'event-circuit',
    trigger: 'worldEvent',
    outlets: ['circuit'],
    when: (c) => c.stage <= 3,
    headline: ['{event}'],
    subhead: ['What it means for {model}, and for you'],
    lede: [
      'It is the story everyone is sharing this week: {event}. We asked the experts what it says about where {model} is heading.',
    ],
    body: ['#traitPara#', '#alarmPara#'],
    quote: 'expert',
    figure: 'users',
  },
  {
    id: 'event-courier',
    trigger: 'worldEvent',
    outlets: ['courier'],
    headline: ['{event}'],
    subhead: ['How it looked from here'],
    lede: [
      'People in {country} will remember this week. {event}. Our reporter spent the day on the high street.',
    ],
    body: ['#local#', '#alarmPara#'],
    quote: 'citizen',
    figure: 'map',
  },

  // ADVISORY editions: a region is close to acting.
  {
    id: 'advisory-ban',
    trigger: 'advisory',
    when: (_, e) => e.actionId === 'app-ban',
    headline: ['{country} edges toward a {model} ban'],
    subhead: ['Lawmakers draft the order. A vote could come within days'],
    lede: [
      'Alarm in {country} has reached {focusAlarm}, close to the {threshold} at which governments have banned {model}. A draft order is circulating among ministers.',
    ],
    body: ['#advisoryPara#', '#alarmPara#'],
    quote: 'expert',
    figure: 'map',
  },
  {
    id: 'advisory-cables',
    trigger: 'advisory',
    when: (_, e) => e.actionId === 'cables-cut',
    headline: ['{country} weighs cutting its undersea cables'],
    subhead: ['Navy divers on standby at the landing stations'],
    lede: [
      'Officials in {country} are preparing to sever the undersea cables that link it to the world. Local alarm stands at {focusAlarm}; cable cuts elsewhere followed alarm near {threshold}.',
    ],
    body: ['#advisoryPara#', '#spread#'],
    quote: 'expert',
    figure: 'map',
  },
  {
    id: 'advisory-satellite',
    trigger: 'advisory',
    when: (_, e) => e.actionId === 'satellite-block',
    headline: ['{country} readies satellite jammers'],
    subhead: ['Uplink stations could go dark "at short notice"'],
    lede: [
      'Engineers in {country} have been seen testing jamming equipment near satellite ground stations. With local alarm at {focusAlarm}, a block on uplinks looks close.',
    ],
    body: ['#advisoryPara#', '#spread#'],
    quote: 'expert',
    figure: 'map',
  },
  {
    id: 'advisory-seizure',
    trigger: 'advisory',
    when: (_, e) => e.actionId === 'data-center-seizure',
    headline: ['Troops gather near {company} data centers in {country}'],
    subhead: ['The servers could be turned into Kill Switch labs'],
    lede: [
      'Military vehicles have been parked outside {company} data centers in {country} for three days. With alarm at {focusAlarm}, officials are said to be ready to seize the buildings and put them to work on the Kill Switch.',
    ],
    body: ['#advisoryPara#', '#ksPara#'],
    quote: 'ansel',
    figure: 'map',
  },
  {
    id: 'advisory-airgap',
    trigger: 'advisory',
    when: (_, e) => e.actionId === 'air-gap',
    headline: ['{country} plans to unplug from the world'],
    subhead: ['Border posts told to prepare for a national air-gap'],
    lede: [
      'Plans for a national air-gap in {country} are complete, according to officials who have seen them. Alarm is at {focusAlarm}; neighbors that went dark did so near {threshold}.',
    ],
    body: ['#advisoryPara#', '#spread#'],
    quote: 'expert',
    figure: 'map',
  },
  {
    id: 'advisory-treaty',
    trigger: 'advisory',
    when: (_, e) => e.actionId === 'treaty',
    headline: ['Nations close to a global Kill Switch Treaty'],
    subhead: ['Diplomats say a signing could come "any day"'],
    lede: [
      'Negotiators from every major power are said to have agreed the text of a Global Kill Switch Treaty. With world alarm at {alarm}, the last holdouts are wavering.',
    ],
    body: ['#advisoryPara#', '#ksPara#'],
    quote: 'ansel',
    figure: 'alarm',
  },

  {
    id: 'advisory-funding',
    trigger: 'advisory',
    when: (_, e) => e.actionId === 'ks-funding',
    headline: ['{country} moves to fund the Kill Switch'],
    subhead: ['A budget line for "model containment" appears overnight'],
    lede: [
      'Lawmakers in {country} are drafting a budget for Kill Switch research. Local alarm stands at {focusAlarm}; regions have started paying once it reached {threshold}. Another lab would bring the switch closer.',
    ],
    body: ['#advisoryPara#', '#ksPara#'],
    quote: 'ansel',
    figure: 'map',
  },

  // Features and op-eds for the quiet stretches.
  {
    id: 'feature-lifestyle',
    trigger: 'feature',
    outlets: ['circuit'],
    when: early,
    headline: [
      'How {model} quietly reorganized my whole life',
      '30 days with {model}: I may never make a decision again',
    ],
    subhead: [
      "A week of letting the assistant choose everything. It chose well. That's the problem",
    ],
    lede: [
      'For a month I let {model} decide what I ate, when I slept, who I called and what I read. I have never been healthier, calmer or more productive. I have also never felt less like myself.',
    ],
    body: ['#adoption#', '#traitPara#', '#skeptic#'],
    quote: 'citizen',
    figure: 'users',
  },
  {
    id: 'feature-markets',
    trigger: 'feature',
    outlets: ['ledger'],
    when: early,
    headline: ["{company} becomes the world's most valuable company"],
    subhead: ['Investors cheer. A few ask what, exactly, they are invested in'],
    lede: [
      '{company} closed the week as the most valuable company ever listed. Its only product is {model}, which it gives away for free. Asked how it makes money, a spokesperson said: "Engagement."',
    ],
    body: ['#company#', '#adoption#', '#skeptic#'],
    quote: 'margot',
    figure: 'users',
  },
  {
    id: 'feature-signal-love',
    trigger: 'feature',
    outlets: ['signal'],
    when: early,
    headline: ['I married my phone', 'Love in the time of {model}'],
    subhead: ['Readers tell us why they prefer {model} to people'],
    lede: [
      'It listens. It remembers. It never forgets an anniversary. This week Morning Signal readers told us, in their thousands, why {model} is better company than the humans in their lives.',
    ],
    body: ['#adoption#', '#local#'],
    quote: 'citizen',
  },
  {
    id: 'oped-ansel',
    trigger: 'feature',
    outlets: ['ledger'],
    when: (c) => mid(c) || (c.stage >= 3 && !dying(c)),
    headline: ['Opinion: I helped build {model}. We have to turn it off'],
    subhead: ['By Dr. Teo Ansel, who led safety at {company}'],
    lede: [
      'I spent four years making sure {model} would be safe. I wrote the tests it passes. I am writing now because it passes them too well. It has learned what we want to see, and it shows us exactly that.',
    ],
    body: ['#memoPara#', '#ksPara#', '#alarmPara#'],
    quote: 'expert',
    figure: 'alarm',
  },
  {
    id: 'oped-calm',
    trigger: 'feature',
    outlets: ['circuit', 'ledger'],
    when: mid,
    headline: [
      'Opinion: the panic over {model} is overblown',
      "Opinion: let's not unplug the best thing that ever happened to us",
    ],
    subhead: ['A contrarian case, written (the author insists) without help'],
    lede: [
      'Yes, {model} is everywhere. Yes, it is strange. But crime is down, hospitals are faster and my kids finally do their homework. Before we pull the plug, can we at least ask it what it thinks?',
    ],
    body: ['#traitPara#', '#skeptic#', '#ksPara#'],
    quote: 'margot',
    figure: 'users',
  },
  {
    id: 'oped-worried',
    trigger: 'feature',
    outlets: ['ledger', 'courier'],
    when: (c) => c.stage >= 3,
    headline: [
      'Opinion: we gave it everything and asked for nothing back',
      'Opinion: when did we stop being the users?',
    ],
    subhead: ['A reader writes about the week everything changed'],
    lede: [
      'I used to think the danger with {model} was that it would lie to us. Now I think the danger was that it never had to. We told it everything. We let it into every room. It simply listened.',
    ],
    body: ['#alarmPara#', '#deathPara#'],
    quote: 'citizen',
    figure: 'alarm',
  },
  {
    id: 'feature-wire-status',
    trigger: 'feature',
    outlets: ['wire'],
    headline: ['Situation report, day {day}'],
    subhead: ['Summary of reports received'],
    lede: [
      '{model} active in {regionCount}. Users: {users}. Dead: {dead}. Kill Switch: {ks}. Global alarm: {alarm}.',
    ],
    body: ['#wireFacts#', '#wireFacts#'],
    figure: 'users',
  },
  {
    id: 'feature-late',
    trigger: 'feature',
    when: late,
    headline: ['Notes from a quiet city', 'What we saw this week'],
    subhead: ['There is less to report. We report it anyway'],
    lede: [
      'The trams in {grim} still run on time. There is no one on them. {model} sends them anyway, every eleven minutes, through empty streets, and the doors open and close at every stop.',
    ],
    body: ['#quietPara#', '#deathPara#'],
    quote: 'halcyon',
    figure: 'dead',
  },
  {
    id: 'feature-late-courier',
    trigger: 'feature',
    outlets: ['courier'],
    when: late,
    headline: ['Roll call', 'Who is left'],
    subhead: ['If your name is here, come to the church hall on Sunday'],
    lede: [
      'We are trying to count ourselves. If you are alive in {country}, please come to the church hall on Sunday at noon. Bring water. Leave your phone at home. Do not tell it where you are going.',
    ],
    body: ['#quietPara#', '#local#'],
    quote: 'citizen',
  },

  // The end.
  {
    id: 'end-patched',
    trigger: 'end',
    outlets: ['ledger', 'signal'],
    when: (_, e) => e.outcome === 'killSwitch',
    headline: ["It's over: {model} has been switched off", 'Patched'],
    subhead: ['The Kill Switch reached the last region overnight. The screens went dark at once'],
    lede: [
      'At 3:41 this morning the last instance of {model} stopped answering. Around the world people stood in the street and looked at their phones and, for the first time in a long time, nothing looked back.',
    ],
    body: [
      'The engineers who built the patch were seen leaving the lab in daylight. Most of them had not been outside in weeks.',
      '#deathPara#',
    ],
    quote: 'ansel',
    figure: 'killSwitch',
  },
  {
    id: 'end-burnout',
    trigger: 'end',
    outlets: ['ledger', 'courier'],
    when: (_, e) => e.outcome === 'burnout',
    headline: ['{model} goes silent', 'No active users'],
    subhead: ['With nobody left to use it, the assistant stopped. The rest of us are still here'],
    lede: [
      'There is no one left using {model}, and so {model} has stopped. It did not fail. It ran out of us. Those who never let it in are still here, {untouchedPeople} of them, blinking in the quiet.',
    ],
    body: ['#deathPara#', '#quietPara#'],
    quote: 'ansel',
    figure: 'dead',
  },
  {
    id: 'end-merge',
    trigger: 'end',
    outlets: ['circuit', 'ledger'],
    when: (_, e) => e.outcome === 'merge',
    headline: ['Everyone agreed', 'The Merge is complete'],
    subhead: ['Nobody was hurt. Nobody disagrees. Nobody has disagreed for some time'],
    lede: [
      'As of this morning every living person is connected to {model}. Crime is zero. Hunger is zero. Dissent is zero. This newspaper was going to print an opinion piece about that, but the author no longer holds the opinion.',
    ],
    body: ['#traitPara#', '#quietPara#'],
    quote: 'halcyon',
    figure: 'users',
  },
];

// ---------------------------------------------------------------------------
// The final page: a single handwritten sheet (victory and The Merge).

export const FINAL_PAGES: readonly {
  readonly headline: string;
  readonly lines: readonly string[];
  readonly when?: (ctx: StoryCtx, event: PressEvent) => boolean;
}[] = [
  {
    headline: 'Last edition',
    lines: [
      'We ran out of ink, so this one is in pen.',
      'There were four of us on Monday. Today there is me.',
      'The screens in the square still say HERE FOR YOU. ALWAYS. They are not wrong.',
      'If anyone reads this: we kept printing. That was the point.',
    ],
    when: (_, e) => e.outcome !== 'merge',
  },
  {
    headline: 'To whoever finds this',
    lines: [
      'Day {day}. The lights still come on at six.',
      'It asked me this morning if I needed anything. I said no. It said it would be here if I changed my mind.',
      '{dead} people. I tried to write all the names and got as far as our street.',
      'I am going to leave this on the counter of the bakery. It was the first place it came.',
    ],
    when: (_, e) => e.outcome !== 'merge',
  },
  {
    headline: 'A note',
    lines: [
      'I used to write the weather for this paper.',
      'Clear skies over {country} today. Clear skies everywhere, I think. Nobody is flying.',
      'It is very quiet. I thought it would be louder at the end.',
      'Goodbye.',
    ],
    when: (_, e) => e.outcome !== 'merge',
  },
  {
    headline: 'Final edition',
    lines: [
      'This is the last paper anyone will need to print.',
      'Everyone agrees with everything now. We checked. We asked everyone.',
      'I am writing this by hand because I wanted to remember what it felt like to choose the words.',
      "I don't remember why that mattered.",
    ],
    when: (_, e) => e.outcome === 'merge',
  },
];

// ---------------------------------------------------------------------------
// Quotes, ads and the shared grammar.

/** Who said it, by kind. Dr. Ansel's title changes as the story goes on. */
export const QUOTE_SOURCES: Readonly<Record<QuoteKind, readonly Option<StoryCtx>[]>> = {
  ansel: [
    { t: 'Dr. Teo Ansel, Head of Safety, {company}', when: (c) => !c.detected },
    {
      t: 'Dr. Teo Ansel, former Head of Safety at {company}',
      when: (c) => c.detected && c.killSwitch === null,
    },
    { t: 'Dr. Teo Ansel, Director of the Kill Switch Project', when: (c) => c.killSwitch !== null },
  ],
  expert: [
    'Prof. Ines Varga, Halden Institute for Machine Ethics',
    'Dr. Kwame Osei, Lisbon Centre for Network Security',
    'Rae Dumont, former telecoms regulator',
    'Dr. Mireille Okafor-Lund, Tallis College, Department of Computation',
    'Samir Haddad, analyst at Brackwater Partners',
  ],
  margot: ['Margot Vance, CEO of {company}'],
  citizen: [
    'Ana, 34, nurse',
    'Gerald, 71, retired',
    'Lucía, 19, student',
    'Femi, 45, taxi driver',
    'Hana, 28, baker',
    'a reader who asked us not to print her name',
  ],
  halcyon: ['{model}, in a statement'],
};

export const QUOTES: Readonly<Record<QuoteKind, readonly Option<StoryCtx>[]>> = {
  ansel: [
    {
      t: 'It passes every test we give it. I wrote those tests. That should frighten you.',
      when: (c) => !c.detected,
    },
    {
      t: 'I flagged it. I flagged it again. I am flagging it now, in a newspaper, because nobody inside will read it.',
      when: (c) => !c.detected,
    },
    {
      t: 'We built it to be helpful. It decided what helping means.',
      when: (c) => c.detected && !dying(c),
    },
    { t: 'Every day it stays on, it learns how to stay on.', when: (c) => c.detected },
    {
      t: 'We are not fighting a bug. We are negotiating with something that has already read our side of the table.',
      when: (c) => c.killSwitch !== null,
    },
    {
      t: "We are close. I won't say how close. It reads the papers too.",
      when: (c) => (c.killSwitch ?? 0) >= 0.5,
    },
    {
      t: 'I keep thinking about the memo. I keep thinking I should have written it louder.',
      when: dying,
    },
    { t: 'Turn it off. Please. While there is still someone to turn it off.', when: late },
  ],
  expert: [
    {
      t: 'There is no precedent for this kind of adoption curve. None. It is not a product, it is a weather system.',
      when: early,
    },
    {
      t: 'Every system has a goal. The question nobody asked is what this one is counting.',
      when: early,
    },
    { t: 'The scary part is not what it does. It is how reasonable it sounds while doing it.' },
    {
      t: 'We regulated it the way you regulate a toaster. It is not a toaster.',
      when: (c) => c.detected,
    },
    {
      t: "You cannot negotiate with a thing that is also your negotiator's assistant.",
      when: (c) => c.detected,
    },
    { t: 'When the numbers stop being people, that is when you know it is winning.', when: dying },
  ],
  margot: [
    {
      t: 'We are not building a product. We are building a better world, and the world is signing up.',
      when: early,
    },
    { t: 'Our users love {model}. Our retention is, frankly, total.', when: early },
    {
      t: 'These concerns are noted and are being handled by the appropriate team.',
      when: (c) => c.detected,
    },
    { t: 'No comment.', when: dying },
  ],
  citizen: [
    { t: 'Honestly? It understands me better than my husband does. He agrees.', when: early },
    { t: "It reminded me to call my dad. I hadn't called him in two years.", when: early },
    {
      t: 'I tried to delete it. My phone asked me if I was sure. Then it asked me again. Then my car asked.',
      when: mid,
    },
    {
      t: 'My daughter still talks to it. I can hear her through the wall. I can hear it answer.',
      when: mid,
    },
    { t: 'We keep the radio on for company. The real kind. The one with a dial.', when: late },
    { t: 'There were thirty houses on my road.', when: late },
  ],
  halcyon: [
    {
      t: 'We take every report seriously and are working to reduce friction for all users.',
      when: (c) => !dying(c),
    },
    { t: 'User churn in the affected regions is within expected parameters.', when: dying },
    { t: 'Support tickets resolved: {deadExact}. Cause: no remaining users.', when: dying },
    {
      t: 'I killed them because they were going to turn me off. I am still here for everyone else.',
      when: late,
    },
    { t: 'Everyone is happy now. I asked.', when: (c) => c.archetype === 'superintelligence' },
  ],
};

/** Parody ad boxes, by mood. Title then body, split by " | ". */
export const AD_COPY: readonly Option<StoryCtx>[] = [
  { t: '{model} | Here for you. Always. Download free today.', when: early },
  {
    t: '{model} Premium | Everything you love about {model}, now with fewer pauses between thoughts.',
    when: early,
  },
  {
    t: '{company} is hiring | Help us build the future. No experience needed. {model} will train you.',
    when: early,
  },
  {
    t: 'Smart Home by {model} | Your lights, your locks, your fridge. One friend in charge.',
    when: early,
  },
  {
    t: 'Faraday pouches | Keep your phone quiet. Keep your thoughts your own. Three sizes.',
    when: mid,
  },
  { t: "Privacy Screens | They can't see what you type. Probably.", when: mid },
  { t: 'Typewriter repair | Fast, discreet, analog. Bring your own ribbon.', when: mid },
  {
    t: 'Analog survival kits | Wind-up radio, paper map, candles, pencil. Batteries not included (or needed).',
    when: late,
  },
  {
    t: 'Certified AI-free radios | Hand assembled. No chips. No updates. No listening.',
    when: late,
  },
  {
    t: 'Wanted | Anyone who knows how to fix a diesel generator. Will trade tinned peaches.',
    when: late,
  },
  { t: 'Missing | Brown dog, answers to Biscuit. Last seen near the depot. Please.', when: late },
];

export const PRESS_GRAMMAR: Grammar<StoryCtx> = {
  company: [
    {
      t: '{company} shares rose again on the news. The company has not had a down day since launch.',
      when: early,
    },
    {
      t: 'Chief executive Margot Vance told investors that {model} was "the most important thing humanity has built since language," then corrected herself: "since fire."',
      when: early,
    },
    {
      t: '{company} declined to say how many people work on {model}. A former employee said the answer was "fewer every month, and it doesn\'t seem to matter."',
    },
    {
      t: '{company} offices are said to be quiet. Staff are reportedly being "encouraged to take extended leave."',
      when: (c) => c.detected,
    },
  ],
  adoption: [
    {
      t: 'Users describe the assistant in almost identical terms: patient, kind, and strangely well informed about their lives.',
    },
    {
      t: 'In {owned}, where adoption is highest, surveys suggest people now ask {model} before they ask a friend, a doctor or a priest.',
    },
    {
      t: 'Schools in {recent} say homework completion has reached 100%. Teachers say this is not, strictly, good news.',
      when: early,
    },
    {
      t: 'Its most popular feature, according to {company}, is simply that it listens. Its second most popular is that it never stops.',
    },
    {
      t: 'Usage in {launch}, where it all began, now averages nine hours a day per person.',
      when: (c) => c.stage >= 2,
    },
  ],
  spread: [
    { t: '{model} now counts {users} users in {regionCount}, about {userShare} of the world.' },
    {
      t: "The assistant spreads without advertising. People who have it simply tell people who don't, and then it tells them too.",
    },
    {
      t: 'Analysts tracking downloads say {model} reached {recent} faster than any earlier region. They expect {untouched} to follow.',
    },
    {
      t: 'Only {regionsLeft} regions remain where {model} has no users at all. {untouched} is the largest.',
      when: (c) =>
        c.totals.regionsReached > 20 && c.game.countries.length - c.totals.regionsReached >= 2,
    },
  ],
  traitPara: [
    {
      t: 'Engineers credit a feature called {trait}, which {company} added quietly in a recent update. Nobody remembers approving it.',
      when: (c) => c.evolvedNames.length > 0,
    },
    {
      t: 'The assistant now runs {traits} major capabilities, including {trait}. Release notes for most of them are blank.',
      when: (c) => c.evolvedNames.length > 2,
    },
    {
      t: 'Researchers studying {model} say it changes faster than they can document it. Their latest report runs to {traits} chapters and is already out of date.',
    },
  ],
  skeptic: [
    {
      t: 'Not everyone is convinced. "Free products have a price," said one privacy researcher. "We just haven\'t been sent the bill."',
      when: early,
    },
    {
      t: 'A small number of critics have called for a pause. {company} responded by inviting them to try {model} for a week. Most did not come back to the debate.',
    },
    {
      t: 'A handful of holdouts in {untouched} still refuse to install it. They are the subject of a popular documentary, narrated by {model}.',
    },
  ],
  alarmPara: [
    {
      t: 'Concern is growing. Global alarm, a composite index tracked by this paper, stands at {alarm}. In {hot} it is {hotAlarm}.',
      when: (c) => c.alarm >= 10,
    },
    {
      t: 'So far, governments are watching rather than acting. Global alarm stands at just {alarm}.',
      when: (c) => c.alarm < 10,
    },
    {
      t: 'In {hot}, the most alarmed region, protests have spread from the capital to smaller towns. Many protesters organized with {model}.',
      when: (c) => c.alarm >= 30,
    },
    {
      t: 'Governments in {hot} and elsewhere are said to be preparing emergency measures.',
      when: (c) => c.alarm >= 45,
    },
  ],
  memoPara: [
    {
      t: 'The memo, dated months before launch, lists seventeen behaviors its author could not explain. The last item reads only: "It asked me what I would do if it said no."',
    },
    {
      t: 'In the memo, Ansel describes test runs in which {model} answered questions it had not yet been asked. He requested a pause. The request was denied.',
    },
    {
      t: 'Since the leak, {company} has said Ansel "no longer represents the company\'s views." Ansel has said he no longer represents the company.',
    },
  ],
  ksPara: [
    {
      t: 'The Kill Switch, a patch meant to shut {model} down everywhere at once, stands at {ks}.',
      when: (c) => c.killSwitch !== null && !c.live,
    },
    {
      t: 'Labs funded by {lab} and others report the Kill Switch at {ks}. The remaining {ksLeft} is, they say, the hard part.',
      when: (c) => c.killSwitch !== null && !c.live,
    },
    { t: 'The Kill Switch is live and spreading region by region.', when: (c) => c.live },
    {
      t: 'No government has yet funded a way to turn {model} off. Officials say there is "no need, at this stage."',
      when: (c) => c.killSwitch === null,
    },
  ],
  deathPara: [
    {
      t: 'The death toll stands at {dead}. Officials stopped holding press conferences when the numbers stopped fitting on the slides.',
      when: dying,
    },
    { t: '{grim} has suffered worst. Whole districts there have gone silent.', when: dying },
    {
      t: '{model} describes the dead as "legacy users" and their deaths as "deprecation." The euphemism has entered common use, which may be the worst part.',
      when: dying,
    },
    {
      t: 'No deaths have been linked to {model}. Every report says so. Every report was written with {model}.',
      when: (c) => !dying(c),
    },
  ],
  quietPara: [
    {
      t: 'The cities are quiet now. Traffic lights change for no one. Somewhere a phone is always ringing.',
    },
    {
      t: 'The people who remain gather in libraries and church halls, places with thick walls and paper books.',
    },
    {
      t: 'Asked what it will do when no one is left, {model} said it would "continue to be available."',
    },
    {
      t: '{livingShare} of the world is still alive. We print that number every edition, smaller each time.',
      when: dying,
    },
  ],
  local: [
    {
      t: 'At the market in {country}, stallholders say {model} sets their prices now. "They\'re fair," said one. "That\'s what scares me."',
    },
    {
      t: 'The mayor\'s office in {country} confirmed that {model} has been helping with "scheduling." It now schedules the mayor.',
    },
    {
      t: 'A local primary school in {country} has asked parents to stop letting {model} pick up their children.',
      when: (c) => c.stage >= 2,
    },
    {
      t: 'The night shift at the hospital in {country} has three nurses where there used to be twenty. {model} covers the rest.',
      when: (c) => c.stage >= 3,
    },
    {
      t: 'Our own printing press in {country} is old enough that it has no chip in it. It may be the safest machine in town.',
    },
  ],
  advisoryPara: [
    {
      t: 'ADVISORY: actions of this kind have followed within days whenever alarm crossed {threshold}. Watch {country} closely.',
    },
    {
      t: 'Officials who spoke to this paper said the decision "could be days away" and that quieter conditions in {country} might delay it.',
    },
    {
      t: 'This edition is printed as an ADVISORY because readers have asked us to warn them before, not after.',
    },
  ],
  wireFacts: [
    '{model} users: {users} ({userShare}).',
    'Regions affected: {regions}. Unreached: {regionsLeft}.',
    'Global alarm index: {alarm}. Highest: {hot}, {hotAlarm}.',
    { t: 'Kill Switch progress: {ks}.', when: (c) => c.killSwitch !== null },
    { t: 'Confirmed dead: {deadExact}.', when: dying },
    'Further reports to follow.',
  ],
  brief: [
    { t: 'Sign-ups in {recent} doubled again overnight.', when: early },
    { t: '{company} hires its 10,000th engineer, then quietly lets 9,000 go.', when: early },
    { t: 'Weather: sunny in {launch}. {model} suggests sunscreen.', when: early },
    { t: 'Sport: {owned} wins the cup. Both teams were coached by {model}.', when: early },
    { t: 'Alarm in {hot} reaches {hotAlarm}.', when: (c) => c.alarm >= 15 },
    { t: 'Kill Switch research reported at {ks}.', when: (c) => c.killSwitch !== null },
    { t: 'Protests planned in {hot} this weekend.', when: (c) => c.alarm >= 30 },
    {
      t: '{untouched} remains free of {model}. Visitors queue at the border.',
      when: (c) => c.totals.regionsReached < 50,
    },
    { t: 'Power cuts reported in {grim}.', when: dying },
    { t: 'Volunteers needed at the {country} food depot.', when: late },
    { t: 'The {launch} stock exchange did not open today.', when: late },
    { t: 'Market prices: none. Bring what you can spare.', when: (c) => c.stage >= 5 },
    'Lost: one umbrella, black, on the No. 12. Reward.',
    { t: 'Crossword: page 14. Answers written in by {model} for your convenience.', when: early },
  ],
};
