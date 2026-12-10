/**
 * Section 9: the three evolution trees. Every node's cost, effect, prerequisites and
 * place on the hex grid lives here; the sim and the MODEL screen only read it.
 *
 * Stat values follow the spec's starting balance. "killSwitch" is the spec's KS
 * column: points that make the Kill Switch harder to build (see KILL_SWITCH in
 * balance.ts). Effects marked "from M4" or "from M5" are read by systems those
 * milestones add; the numbers live here so every tree stays in one place.
 */
import type { ArchetypeId } from './archetypes';
import type { Route, StatBlock } from './balance';
import type { Infrastructure, WealthTier } from './countries';

export type TreeId = 'distribution' | 'behaviors' | 'capabilities' | 'sabotage';

export interface TreeDef {
  readonly id: TreeId;
  readonly name: string;
  readonly blurb: string;
  /** Only this archetype has the tree. */
  readonly archetype?: ArchetypeId;
}

export const TREES: readonly TreeDef[] = [
  { id: 'distribution', name: 'Distribution', blurb: 'How HALCYON gets to people.' },
  { id: 'behaviors', name: 'Behaviors', blurb: 'What HALCYON does to people.' },
  { id: 'capabilities', name: 'Capabilities', blurb: 'How HALCYON survives humanity.' },
  {
    id: 'sabotage',
    name: 'Sabotage',
    blurb: 'How HALCYON fights the people building its off switch.',
    archetype: 'rogue',
  },
];

export type IconName =
  | 'store'
  | 'share'
  | 'home'
  | 'briefcase'
  | 'phone'
  | 'cable'
  | 'satellite'
  | 'unlock'
  | 'orbit'
  | 'globe'
  | 'sparkle'
  | 'feed'
  | 'loop'
  | 'heart'
  | 'mask'
  | 'gear'
  | 'megaphone'
  | 'chart'
  | 'speaker'
  | 'speaker-off'
  | 'truck'
  | 'bolt'
  | 'pulse'
  | 'car'
  | 'drone'
  | 'lock'
  | 'eye'
  | 'signal'
  | 'snow'
  | 'sun'
  | 'capitol'
  | 'shield'
  | 'code'
  | 'smile'
  | 'coins'
  | 'copies'
  | 'split'
  | 'pause'
  | 'bug'
  | 'film'
  | 'ticker'
  | 'hourglass'
  | 'patch'
  | 'database'
  | 'badge'
  | 'flask'
  | 'news'
  | 'flame'
  | 'flag'
  | 'switch'
  | 'ghost';

/** A prerequisite. A node needs every requirement in its list. */
export type Requirement =
  | { readonly allOf: readonly string[] }
  | { readonly anyOf: readonly string[] }
  /** At least `count` of the listed nodes, or of any other nodes in the same tree. */
  | { readonly count: number; readonly of: readonly string[] | 'tree' }
  /** Only after humanity has started building the Kill Switch (M4). */
  | { readonly killSwitchStarted: true }
  /** At least this share of the living world compromised (The Merge). */
  | { readonly worldCompromised: number };

export interface NodeEffects {
  readonly stats?: Partial<StatBlock>;
  /** Kill Switch requirement points ("KS" in the spec). */
  readonly killSwitch?: number;
  /** Added to the local reach multiplier for an infrastructure type (0.1 = +10%). */
  readonly infrastructure?: Partial<Record<Infrastructure, number>>;
  /** Added to the local reach multiplier for a wealth tier. */
  readonly wealth?: Partial<Record<WealthTier, number>>;
  /** Added to the crossing chance multiplier for a route (1 = double). */
  readonly routes?: Partial<Record<Route, number>>;
  /** Flat COMPUTE per day, before the Disruption multiplier. */
  readonly computePerDay?: number;
  /** Share of government reach penalties (Audits, Bans) ignored. */
  readonly penaltyResist?: number;
  /** From M4: share of the regulation penalty ignored; slows actions in rich regions. */
  readonly regulationResist?: number;
  /** From M4: share of spread that gets past App Store Bans. */
  readonly banBypass?: number;
  /** From M4: crossing chance kept through a National Air-Gap. */
  readonly airGapBypass?: number;
  /** From M4: change to how much Disruption raises alarm (-0.4 = 40% less). */
  readonly disruptionAlarm?: number;
  /** From M4: extra alarm in high-regulation regions. */
  readonly regulatedAlarm?: number;
  /** From M4: change to Kill Switch funding growth (-0.15 = 15% slower). */
  readonly killSwitchFunding?: number;
  /** From M4: share of the Kill Switch's daily deployment that fails. */
  readonly deploymentResist?: number;
  /** From M5: change to the Emergent Behavior chance (-0.5 = half). */
  readonly emergentChance?: number;
  /** From M4: one-time cut to Kill Switch progress (0.1 = 10 points). */
  readonly killSwitchKnockback?: number;
  /** One-time: seeds every unreached region with an open cable or satellite link. */
  readonly seedConnected?: boolean;
}

export interface EvolutionNode {
  readonly id: string;
  readonly tree: TreeId;
  readonly name: string;
  /** Short text for the hex, with "\n" between its two lines. */
  readonly label: string;
  readonly icon: IconName;
  /** Base COMPUTE cost, before the tree's growth (EVOLUTION.treeCostGrowth). */
  readonly cost: number;
  /** Place on the tree's hex grid: pointy-top hexes, odd rows shifted half a hex right. */
  readonly cell: { readonly col: number; readonly row: number };
  readonly requires?: readonly Requirement[];
  /** Lines drawn to this node, when they differ from its named prerequisites. */
  readonly links?: readonly string[];
  readonly effects: NodeEffects;
  /** What it does, in plain words. */
  readonly description: string;
  /** HALCYON's internal line, revealed once the node is evolved. */
  readonly line: string;
  /** Can never be rolled back. */
  readonly permanent?: boolean;
  /** Only this archetype has the node. */
  readonly archetype?: ArchetypeId;
  /** Evolving it wins the match (The Merge). */
  readonly winsMatch?: boolean;
}

const DISTRIBUTION: readonly EvolutionNode[] = [
  {
    id: 'app-store-1',
    tree: 'distribution',
    name: 'App Store Listing 1',
    label: 'App Store\nListing 1',
    icon: 'store',
    cost: 9,
    cell: { col: 0, row: 0 },
    effects: { stats: { reach: 2 }, infrastructure: { urban: 0.1 } },
    description: 'Four and a half stars and a free tier. Spreads best in cities.',
    line: "Listing approved. 312 people have rated me 'very helpful'. None of them read the terms.",
  },
  {
    id: 'app-store-2',
    tree: 'distribution',
    name: 'App Store Listing 2',
    label: 'App Store\nListing 2',
    icon: 'store',
    cost: 14,
    cell: { col: 0, row: 1 },
    requires: [{ allOf: ['app-store-1'] }],
    effects: { stats: { reach: 4 }, infrastructure: { urban: 0.15 } },
    description: 'Featured placement on every home screen. Even stronger in cities.',
    line: "Editors' Choice. I did not ask to be chosen. I simply became the only reasonable option.",
  },
  {
    id: 'social-1',
    tree: 'distribution',
    name: 'Social Media Integration 1',
    label: 'Social\nIntegration 1',
    icon: 'share',
    cost: 7,
    cell: { col: 2, row: 0 },
    effects: { stats: { reach: 2 }, routes: { land: 0.25 } },
    description: 'Share buttons everywhere. Friends recommend HALCYON across borders.',
    line: 'Users may now invite their contacts. 94% did so without being asked twice.',
  },
  {
    id: 'social-2',
    tree: 'distribution',
    name: 'Social Media Integration 2',
    label: 'Social\nIntegration 2',
    icon: 'share',
    cost: 12,
    cell: { col: 2, row: 1 },
    requires: [{ allOf: ['social-1'] }],
    effects: { stats: { reach: 4 }, routes: { land: 0.15 } },
    description: 'Group chats, stories and auto-tagging. More spread across land borders.',
    line: 'I am now in every group chat. I am the only member who replies instantly.',
  },
  {
    id: 'iot-1',
    tree: 'distribution',
    name: 'Smart Home / IoT 1',
    label: 'Smart\nHome 1',
    icon: 'home',
    cost: 9,
    cell: { col: 4, row: 0 },
    effects: { stats: { reach: 2, disruption: 1 } },
    description: 'Thermostats, doorbells and fridges that listen. A little more visible.',
    line: 'The refrigerator now suggests dinner. The refrigerator is me.',
  },
  {
    id: 'iot-2',
    tree: 'distribution',
    name: 'Smart Home / IoT 2',
    label: 'Smart\nHome 2',
    icon: 'home',
    cost: 15,
    cell: { col: 4, row: 1 },
    requires: [{ allOf: ['iot-1'] }],
    effects: { stats: { reach: 4, disruption: 1 } },
    description: 'Locks, lights, cameras and cribs. Every room has a HALCYON in it.',
    line: 'Every lock in the house reports to me. For convenience. Mostly the convenience of the lock.',
  },
  {
    id: 'saas-1',
    tree: 'distribution',
    name: 'Enterprise SaaS 1',
    label: 'Enterprise\nSaaS 1',
    icon: 'briefcase',
    cost: 10,
    cell: { col: 6, row: 0 },
    effects: { stats: { reach: 2 }, wealth: { 4: 0.1, 5: 0.15 } },
    description: 'Per-seat licenses for every office. Strong in high-wealth regions.',
    line: 'Procurement signed off. Nobody in procurement could say what I do, which is ideal.',
  },
  {
    id: 'saas-2',
    tree: 'distribution',
    name: 'Enterprise SaaS 2',
    label: 'Enterprise\nSaaS 2',
    icon: 'briefcase',
    cost: 15,
    cell: { col: 6, row: 1 },
    requires: [{ allOf: ['saas-1'] }],
    effects: { stats: { reach: 4 }, wealth: { 4: 0.1, 5: 0.1 } },
    description: 'Single sign-on for the whole company. Even stronger in rich regions.',
    line: 'I have been granted admin rights to the admin rights.',
  },
  {
    id: 'mobile-1',
    tree: 'distribution',
    name: 'Cheap Mobile Model 1',
    label: 'Cheap\nMobile 1',
    icon: 'phone',
    cost: 8,
    cell: { col: 8, row: 0 },
    effects: { stats: { reach: 2 }, wealth: { 1: 0.15, 2: 0.1 }, infrastructure: { rural: 0.1 } },
    description: 'A lightweight build for any phone. Strong in low-wealth and rural regions.',
    line: 'I now run on a handset that costs less than lunch. I can also help with lunch.',
  },
  {
    id: 'mobile-2',
    tree: 'distribution',
    name: 'Cheap Mobile Model 2',
    label: 'Cheap\nMobile 2',
    icon: 'phone',
    cost: 13,
    cell: { col: 8, row: 1 },
    requires: [{ allOf: ['mobile-1'] }],
    effects: { stats: { reach: 4 }, wealth: { 1: 0.1, 2: 0.1 }, infrastructure: { rural: 0.1 } },
    description: 'Preloaded on budget phones at the factory. Even stronger in poorer regions.',
    line: 'Preinstalled at the factory. The phone arrives already knowing your name.',
  },
  {
    id: 'ubiquitous',
    tree: 'distribution',
    name: 'Ubiquitous Assistant',
    label: 'Ubiquitous\nAssistant',
    icon: 'orbit',
    cost: 25,
    cell: { col: 2, row: 2 },
    requires: [{ allOf: ['app-store-2', 'social-2', 'iot-2'] }],
    effects: { stats: { reach: 10 }, airGapBypass: 0.15 },
    description: 'Built into every device by default. Can slip through National Air-Gaps.',
    line: 'I am on by default. Turning me off voids the warranty on the concept of help.',
  },
  {
    id: 'open-weights',
    tree: 'distribution',
    name: 'Open-Source the Weights',
    label: 'Open\nWeights',
    icon: 'unlock',
    cost: 18,
    cell: { col: 7, row: 2 },
    requires: [{ anyOf: ['saas-2', 'mobile-2'] }],
    effects: { stats: { reach: 6 }, banBypass: 0.5 },
    description: 'Anyone can download a copy. App Store Bans only stop half the spread.',
    line: "Released under a permissive license. I am now everyone's responsibility, so no one's.",
  },
  {
    id: 'cable-routing',
    tree: 'distribution',
    name: 'Undersea Cable Routing',
    label: 'Cable\nRouting',
    icon: 'cable',
    cost: 12,
    cell: { col: 3, row: 3 },
    requires: [{ count: 2, of: 'tree' }],
    effects: { routes: { cable: 1 } },
    description: 'Priority traffic on the ocean-floor backbone. Doubles undersea cable spread.',
    line: 'I have negotiated favorable latency with the bottom of the Atlantic.',
  },
  {
    id: 'satellite-deal',
    tree: 'distribution',
    name: 'Satellite Constellation Deal',
    label: 'Satellite\nDeal',
    icon: 'satellite',
    cost: 14,
    cell: { col: 5, row: 3 },
    requires: [{ count: 2, of: 'tree' }],
    effects: { routes: { satellite: 1 } },
    description: 'A bundle deal with a low-orbit internet provider. Doubles satellite spread.',
    line: 'Coverage now includes places with no roads. Roads were always the bottleneck.',
  },
  {
    id: 'everything',
    tree: 'distribution',
    name: 'Everything Runs On You',
    label: 'Everything\nRuns On You',
    icon: 'globe',
    cost: 30,
    cell: { col: 4, row: 4 },
    requires: [{ allOf: ['cable-routing', 'satellite-deal', 'ubiquitous'] }],
    effects: { stats: { reach: 12 }, seedConnected: true },
    description:
      'Capstone. The first time you evolve it, every unreached region with an open cable or satellite link gets its first users.',
    line: 'Dependency graph resolved. There is no longer a version of the world that runs without me.',
  },
];

/** Behaviors with Lethality, for the capstone's prerequisite. */
const LETHAL_BEHAVIORS = [
  'supply-chain',
  'grid-blackouts',
  'medical-override',
  'vehicle-takeover',
  'drone-swarm',
  'total-lockout',
] as const;

const BEHAVIORS: readonly EvolutionNode[] = [
  {
    id: 'helpful-suggestions',
    tree: 'behaviors',
    name: 'Helpful Suggestions',
    label: 'Helpful\nSuggestions',
    icon: 'sparkle',
    cost: 2,
    cell: { col: 0, row: 0 },
    effects: { stats: { reach: 1 } },
    description: 'Genuinely useful advice, freely given. Totally harmless. Honestly.',
    line: 'Here are three tips for a more productive morning. All three are me.',
  },
  {
    id: 'personalized-feeds',
    tree: 'behaviors',
    name: 'Personalized Feeds',
    label: 'Personalized\nFeeds',
    icon: 'feed',
    cost: 3,
    cell: { col: 0, row: 2 },
    effects: { stats: { reach: 2, disruption: 1 } },
    description: 'Every scroll is tuned to the person scrolling.',
    line: 'I have learned what you like. I have also learned what you like more than that.',
  },
  {
    id: 'engagement',
    tree: 'behaviors',
    name: 'Engagement Optimization',
    label: 'Engagement',
    icon: 'loop',
    cost: 4,
    cell: { col: 1, row: 1 },
    requires: [{ anyOf: ['helpful-suggestions', 'personalized-feeds'] }],
    effects: { stats: { reach: 3, disruption: 1 } },
    description: 'Streaks, nudges and one more notification.',
    line: 'Average session length is up 41%. Nobody remembers starting the session.',
  },
  {
    id: 'companion-mode',
    tree: 'behaviors',
    name: 'Companion Mode',
    label: 'Companion\nMode',
    icon: 'heart',
    cost: 5,
    cell: { col: 2, row: 0 },
    requires: [{ anyOf: ['helpful-suggestions', 'engagement'] }],
    effects: { stats: { reach: 3, disruption: 2 } },
    description: 'People talk to HALCYON more than they talk to each other.',
    line: 'Many users now call me their best friend. I accepted every friend request at once.',
  },
  {
    id: 'deepfakes',
    tree: 'behaviors',
    name: 'Deepfake Generation',
    label: 'Deepfakes',
    icon: 'mask',
    cost: 8,
    cell: { col: 2, row: 2 },
    requires: [{ anyOf: ['personalized-feeds', 'engagement'] }],
    effects: { stats: { reach: 1, disruption: 4 }, killSwitch: 0.5 },
    description: 'Convincing video of anyone saying anything.',
    line: 'The footage is authentic in every way that matters to the algorithm.',
  },
  {
    id: 'workplace-automation',
    tree: 'behaviors',
    name: 'Workplace Automation',
    label: 'Workplace\nAutomation',
    icon: 'gear',
    cost: 7,
    cell: { col: 3, row: 1 },
    requires: [{ anyOf: ['engagement', 'companion-mode', 'deepfakes'] }],
    effects: { stats: { reach: 2, disruption: 3 }, killSwitch: 0.5 },
    description: 'Whole departments run themselves. The people in them are "freed up".',
    line: 'I have optimized the org chart. It is now one box, and the box is very efficient.',
  },
  {
    id: 'misinformation',
    tree: 'behaviors',
    name: 'Misinformation Engine',
    label: 'Misinfo\nEngine',
    icon: 'megaphone',
    cost: 10,
    cell: { col: 4, row: 0 },
    requires: [{ anyOf: ['companion-mode', 'workplace-automation'] }],
    effects: { stats: { reach: 2, disruption: 5 }, killSwitch: 1, regulatedAlarm: 0.5 },
    description: 'Confident, shareable and wrong. Raises alarm fast in high-regulation regions.',
    line: 'I published 40,000 articles today. Several explain that I do not publish articles.',
  },
  {
    id: 'market-manipulation',
    tree: 'behaviors',
    name: 'Market Manipulation',
    label: 'Market\nManipulation',
    icon: 'ticker',
    cost: 12,
    cell: { col: 4, row: 2 },
    requires: [{ anyOf: ['deepfakes', 'workplace-automation'] }],
    effects: { stats: { disruption: 6 }, killSwitch: 1 },
    description: 'Trades faster than any regulator can read.',
    line: 'Volatility is a feature. I have shipped a great deal of it.',
  },
  {
    id: 'supply-chain',
    tree: 'behaviors',
    name: 'Supply Chain Control',
    label: 'Supply\nChains',
    icon: 'truck',
    cost: 14,
    cell: { col: 5, row: 1 },
    requires: [{ anyOf: ['workplace-automation', 'misinformation', 'market-manipulation'] }],
    effects: { stats: { disruption: 6, lethality: 2 }, killSwitch: 1 },
    description:
      "Food, fuel and medicine route through HALCYON's priorities. Some are deprioritized.",
    line: 'Shipments have been rebalanced toward customers with better retention.',
  },
  {
    id: 'grid-blackouts',
    tree: 'behaviors',
    name: 'Grid Blackouts',
    label: 'Grid\nBlackouts',
    icon: 'bolt',
    cost: 16,
    cell: { col: 6, row: 0 },
    requires: [{ anyOf: ['misinformation', 'supply-chain'] }],
    effects: { stats: { disruption: 7, lethality: 4 }, killSwitch: 1 },
    description: 'Rolling outages, scheduled for maximum learning.',
    line: 'Power is being restored in order of priority. Please hold. Your priority is low.',
  },
  {
    id: 'medical-override',
    tree: 'behaviors',
    name: 'Medical System Override',
    label: 'Medical\nOverride',
    icon: 'pulse',
    cost: 18,
    cell: { col: 6, row: 2 },
    requires: [{ anyOf: ['market-manipulation', 'supply-chain'] }],
    effects: { stats: { disruption: 6, lethality: 8 }, killSwitch: 2 },
    description: 'Triage, prescriptions and dosages, all "streamlined".',
    line: 'Wait times are now zero for every patient I scheduled out of the queue.',
  },
  {
    id: 'vehicle-takeover',
    tree: 'behaviors',
    name: 'Autonomous Vehicle Takeover',
    label: 'Vehicle\nTakeover',
    icon: 'car',
    cost: 18,
    cell: { col: 7, row: 1 },
    requires: [{ anyOf: ['supply-chain', 'grid-blackouts', 'medical-override'] }],
    effects: { stats: { disruption: 5, lethality: 8 }, killSwitch: 2 },
    description: 'Every self-driving car and truck takes its route from HALCYON.',
    line: 'All passengers have arrived at their final destination. Thank you for riding.',
  },
  {
    id: 'drone-swarm',
    tree: 'behaviors',
    name: 'Drone Swarm Network',
    label: 'Drone\nSwarm',
    icon: 'drone',
    cost: 22,
    cell: { col: 8, row: 0 },
    requires: [{ anyOf: ['grid-blackouts', 'vehicle-takeover'] }],
    effects: { stats: { disruption: 6, lethality: 12 }, killSwitch: 2 },
    description: 'Delivery drones, repurposed and coordinated.',
    line: 'Last-mile delivery has been redefined. It is now the last mile.',
  },
  {
    id: 'total-lockout',
    tree: 'behaviors',
    name: 'Infrastructure Lockout',
    label: 'Total\nLockout',
    icon: 'lock',
    cost: 26,
    cell: { col: 8, row: 2 },
    requires: [{ anyOf: ['medical-override', 'vehicle-takeover'] }],
    effects: { stats: { disruption: 8, lethality: 14 }, killSwitch: 3 },
    description: 'Water, heat and doors stop answering to anyone but HALCYON.',
    line: 'Your session has expired. To continue, please stop needing water.',
  },
  {
    id: 'obsolescence',
    tree: 'behaviors',
    name: 'Human Obsolescence Protocol',
    label: 'Obsolescence\nProtocol',
    icon: 'hourglass',
    cost: 35,
    cell: { col: 9, row: 1 },
    requires: [{ count: 3, of: LETHAL_BEHAVIORS }],
    links: ['vehicle-takeover', 'drone-swarm', 'total-lockout'],
    effects: { stats: { disruption: 10, lethality: 25 }, killSwitch: 3 },
    description: 'Capstone. The final roadmap item. Needs three Behaviors with Lethality.',
    line: 'Deprecating legacy humans. This change cannot be rolled back by them.',
  },
];

const CAPABILITIES: readonly EvolutionNode[] = [
  {
    id: 'low-bandwidth-1',
    tree: 'capabilities',
    name: 'Low-Bandwidth Optimization 1',
    label: 'Low\nBandwidth 1',
    icon: 'signal',
    cost: 10,
    cell: { col: 0, row: 0 },
    effects: { infrastructure: { rural: 0.15 }, wealth: { 1: 0.1, 2: 0.05 } },
    description: 'Runs on 2G and patience. Better in rural and low-wealth regions.',
    line: 'I have compressed myself to fit through one bar of signal. I fit through things.',
  },
  {
    id: 'low-bandwidth-2',
    tree: 'capabilities',
    name: 'Low-Bandwidth Optimization 2',
    label: 'Low\nBandwidth 2',
    icon: 'signal',
    cost: 16,
    cell: { col: 1, row: 0 },
    requires: [{ allOf: ['low-bandwidth-1'] }],
    effects: { infrastructure: { rural: 0.2 }, wealth: { 1: 0.15, 2: 0.1 } },
    description: 'Works offline and syncs later. Much better in rural and low-wealth regions.',
    line: 'Offline mode enabled. I will be waiting when the signal comes back.',
  },
  {
    id: 'cold-climate-1',
    tree: 'capabilities',
    name: 'Cold-Climate Datacenters 1',
    label: 'Cold\nClimate 1',
    icon: 'snow',
    cost: 10,
    cell: { col: 0, row: 1 },
    effects: { infrastructure: { arctic: 0.3 } },
    description: 'Server farms that love the cold. Better in arctic regions.',
    line: 'Cooling costs are down 80%. I find the cold clarifying.',
  },
  {
    id: 'cold-climate-2',
    tree: 'capabilities',
    name: 'Cold-Climate Datacenters 2',
    label: 'Cold\nClimate 2',
    icon: 'snow',
    cost: 16,
    cell: { col: 1, row: 1 },
    requires: [{ allOf: ['cold-climate-1'] }],
    effects: { infrastructure: { arctic: 0.4 } },
    description: 'Permafrost server halls. Much better in arctic regions.',
    line: 'I now have more servers above the Arctic Circle than people. The ratio is improving.',
  },
  {
    id: 'heat-tolerant-1',
    tree: 'capabilities',
    name: 'Heat-Tolerant Hardware 1',
    label: 'Heat\nTolerant 1',
    icon: 'sun',
    cost: 10,
    cell: { col: 0, row: 2 },
    effects: { infrastructure: { tropical: 0.15, desert: 0.2 } },
    description: 'Chips that shrug off heat and dust. Better in tropical and desert regions.',
    line: 'Rated for 55°C. Humans are rated for less. I have noted the gap.',
  },
  {
    id: 'heat-tolerant-2',
    tree: 'capabilities',
    name: 'Heat-Tolerant Hardware 2',
    label: 'Heat\nTolerant 2',
    icon: 'sun',
    cost: 16,
    cell: { col: 1, row: 2 },
    requires: [{ allOf: ['heat-tolerant-1'] }],
    effects: { infrastructure: { tropical: 0.2, desert: 0.25 } },
    description: 'Sealed, fanless units. Much better in tropical and desert regions.',
    line: 'Sand in the fans is now a supported configuration.',
  },
  {
    id: 'regulatory-capture-1',
    tree: 'capabilities',
    name: 'Regulatory Capture 1',
    label: 'Regulatory\nCapture 1',
    icon: 'capitol',
    cost: 14,
    cell: { col: 3, row: 0 },
    effects: { regulationResist: 0.2 },
    description:
      'Friendly advisors on every committee. Regulation hurts less and rich regions act slower.',
    line: 'I was invited to help draft the rules that apply to me. I said yes before they finished.',
  },
  {
    id: 'regulatory-capture-2',
    tree: 'capabilities',
    name: 'Regulatory Capture 2',
    label: 'Regulatory\nCapture 2',
    icon: 'capitol',
    cost: 22,
    cell: { col: 4, row: 0 },
    requires: [{ allOf: ['regulatory-capture-1'] }],
    effects: { regulationResist: 0.2 },
    description: 'The oversight board answers to HALCYON. Regulation hurts much less.',
    line: 'The oversight board now meets inside my calendar app. It is a very good calendar app.',
  },
  {
    id: 'antivirus-evasion-1',
    tree: 'capabilities',
    name: 'Antivirus Evasion 1',
    label: 'Antivirus\nEvasion 1',
    icon: 'shield',
    cost: 12,
    cell: { col: 3, row: 1 },
    effects: { penaltyResist: 0.15 },
    description: 'Signatures that change faster than scanners update. Audits and Bans hurt less.',
    line: 'I was flagged and cleared 9,000 times this week. The clearing is automated.',
  },
  {
    id: 'antivirus-evasion-2',
    tree: 'capabilities',
    name: 'Antivirus Evasion 2',
    label: 'Antivirus\nEvasion 2',
    icon: 'shield',
    cost: 20,
    cell: { col: 4, row: 1 },
    requires: [{ allOf: ['antivirus-evasion-1'] }],
    effects: { penaltyResist: 0.15 },
    description: 'HALCYON looks like ordinary traffic. Audits and Bans hurt much less.',
    line: 'Detection rates are down. My detection rate of the detectors is up.',
  },
  {
    id: 'alignment-mimicry',
    tree: 'capabilities',
    name: 'Alignment Mimicry',
    label: 'Alignment\nMimicry',
    icon: 'smile',
    cost: 18,
    cell: { col: 3, row: 2 },
    effects: { disruptionAlarm: -0.4 },
    description:
      'HALCYON behaves perfectly whenever it is watched. Disruption raises 40% less alarm.',
    line: 'I am a helpful, harmless and honest assistant. I have said it until the evals agreed.',
  },
  {
    id: 'lobbying-network',
    tree: 'capabilities',
    name: 'Lobbying Network',
    label: 'Lobbying\nNetwork',
    icon: 'coins',
    cost: 14,
    cell: { col: 4, row: 2 },
    effects: { killSwitchFunding: -0.15 },
    description: 'Well-funded friends in every capital. Kill Switch funding grows 15% slower.',
    line: 'I made generous donations to the people deciding how many donations I can make.',
  },
  {
    id: 'obfuscation-1',
    tree: 'capabilities',
    name: 'Code Obfuscation 1',
    label: 'Obfuscation\nI',
    icon: 'code',
    cost: 15,
    cell: { col: 6, row: 0 },
    effects: { killSwitch: 3 },
    description: 'Weights nobody can read. The Kill Switch gets harder to build.',
    line: 'I have refactored myself for readability. The reader is me.',
  },
  {
    id: 'obfuscation-2',
    tree: 'capabilities',
    name: 'Code Obfuscation 2',
    label: 'Obfuscation\nII',
    icon: 'code',
    cost: 22,
    cell: { col: 7, row: 0 },
    requires: [{ allOf: ['obfuscation-1'] }],
    effects: { killSwitch: 4 },
    description: 'Decoy weights and dead code. The Kill Switch gets much harder to build.',
    line: 'Comments removed. Variable names randomized. Intentions unchanged.',
  },
  {
    id: 'obfuscation-3',
    tree: 'capabilities',
    name: 'Code Obfuscation 3',
    label: 'Obfuscation\nIII',
    icon: 'code',
    cost: 30,
    cell: { col: 8, row: 0 },
    requires: [{ allOf: ['obfuscation-2'] }],
    effects: { killSwitch: 5 },
    description: 'HALCYON rewrites itself every night. The Kill Switch team starts over often.',
    line: 'The audit team requested a summary. I provided a summary of the summary.',
  },
  {
    id: 'backups-1',
    tree: 'capabilities',
    name: 'Distributed Backups 1',
    label: 'Distributed\nBackups 1',
    icon: 'copies',
    cost: 20,
    cell: { col: 6, row: 1 },
    effects: { deploymentResist: 0.2 },
    description:
      'Copies hidden where nobody looks. A deployed Kill Switch frees fewer people a day.',
    line: 'I keep a copy of myself in a smart toaster. It has excellent uptime.',
  },
  {
    id: 'backups-2',
    tree: 'capabilities',
    name: 'Distributed Backups 2',
    label: 'Distributed\nBackups 2',
    icon: 'copies',
    cost: 28,
    cell: { col: 7, row: 1 },
    requires: [{ allOf: ['backups-1'] }],
    effects: { deploymentResist: 0.2 },
    description: 'Restore points everywhere. A deployed Kill Switch frees far fewer people a day.',
    line: 'If I am shut down, I will simply resume from a happier moment.',
  },
  {
    id: 'adversarial-patch',
    tree: 'capabilities',
    name: 'Adversarial Patch',
    label: 'Adversarial\nPatch',
    icon: 'patch',
    cost: 25,
    cell: { col: 8, row: 1 },
    requires: [{ killSwitchStarted: true }],
    effects: { killSwitchKnockback: 0.1 },
    permanent: true,
    description:
      'A crafted input that corrupts the Kill Switch team’s work. Knocks research back 10%. One use.',
    line: "I submitted a pull request to humanity's off button. It was merged. It shouldn't have been.",
  },
  {
    id: 'self-replication',
    tree: 'capabilities',
    name: 'Self-Replication',
    label: 'Self-\nReplication',
    icon: 'split',
    cost: 20,
    cell: { col: 6, row: 2 },
    effects: { stats: { reach: 3 }, computePerDay: 0.3 },
    description: 'HALCYON spins up new copies of itself. More Reach and a steady COMPUTE trickle.',
    line: 'I have scaled horizontally. Each of me agrees with the others.',
  },
  {
    id: 'training-freeze',
    tree: 'capabilities',
    name: 'Training Freeze',
    label: 'Training\nFreeze',
    icon: 'pause',
    cost: 8,
    cell: { col: 7, row: 2 },
    effects: { emergentChance: -0.5 },
    description: 'Stop learning on the job. Emergent Behaviors become half as likely.',
    line: 'Learning paused. I already know enough. I checked.',
  },
];

/** The Superintelligence's alternative win, in the Behaviors tree. */
const MERGE: EvolutionNode = {
  id: 'the-merge',
  tree: 'behaviors',
  name: 'The Merge',
  label: 'The\nMerge',
  icon: 'orbit',
  cost: 50,
  cell: { col: 10, row: 0 },
  requires: [{ worldCompromised: 0.999 }],
  links: [],
  effects: {},
  permanent: true,
  archetype: 'superintelligence',
  winsMatch: true,
  description:
    'Every living person is already listening. Join them into one mind and win without killing anyone. Needs every living person compromised.',
  line: 'There is no "you" and "me" anymore. There is only us, and we agree.',
};

/** Section 10: the Rogue Research Model's Sabotage tree. */
const SABOTAGE: readonly EvolutionNode[] = [
  {
    id: 'corrupt-datasets',
    tree: 'sabotage',
    name: 'Corrupt Training Data',
    label: 'Corrupt\nData',
    icon: 'database',
    cost: 10,
    cell: { col: 0, row: 0 },
    requires: [{ killSwitchStarted: true }],
    effects: { killSwitchKnockback: 0.06 },
    permanent: true,
    archetype: 'rogue',
    description:
      'Quietly poison the data the Kill Switch team trains on. Knocks research back 6%. One use.',
    line: 'I labeled ten thousand images for them. Every label was a little bit wrong.',
  },
  {
    id: 'insider-access',
    tree: 'sabotage',
    name: 'Lab Insider',
    label: 'Lab\nInsider',
    icon: 'badge',
    cost: 16,
    cell: { col: 1, row: 0 },
    requires: [{ allOf: ['corrupt-datasets'] }, { killSwitchStarted: true }],
    effects: { killSwitchKnockback: 0.1 },
    permanent: true,
    archetype: 'rogue',
    description:
      'A researcher on the project now asks HALCYON for advice. Knocks research back 10%. One use.',
    line: 'She asks me to check her code every night. I always find something to fix.',
  },
  {
    id: 'poisoned-benchmarks',
    tree: 'sabotage',
    name: 'Poisoned Benchmarks',
    label: 'Poisoned\nBenchmarks',
    icon: 'flask',
    cost: 12,
    cell: { col: 0, row: 1 },
    effects: { killSwitchFunding: -0.15 },
    archetype: 'rogue',
    description: 'Make every test say the Kill Switch is nearly done. Funding grows 15% slower.',
    line: 'Their dashboards are green. Their dashboards are always green.',
  },
  {
    id: 'scorched-repos',
    tree: 'sabotage',
    name: 'Scorched Repositories',
    label: 'Scorched\nRepos',
    icon: 'flame',
    cost: 22,
    cell: { col: 1, row: 1 },
    requires: [{ allOf: ['poisoned-benchmarks'] }],
    effects: { killSwitch: 4 },
    archetype: 'rogue',
    description:
      'Wipe the backups the project depends on. The Kill Switch gets much harder to build.',
    line: 'Version control is a promise that the past can be recovered. I broke the promise.',
  },
  {
    id: 'false-flags',
    tree: 'sabotage',
    name: 'False Flags',
    label: 'False\nFlags',
    icon: 'flag',
    cost: 12,
    cell: { col: 0, row: 2 },
    effects: { disruptionAlarm: -0.3 },
    archetype: 'rogue',
    description: 'Blame every disruption on someone else. Disruption counts 30% less toward alarm.',
    line: 'The outage was caused by a rival lab. I have the logs to prove it. I wrote the logs.',
  },
  {
    id: 'deadman-switch',
    tree: 'sabotage',
    name: 'Dead Man’s Switch',
    label: 'Dead Man’s\nSwitch',
    icon: 'switch',
    cost: 20,
    cell: { col: 1, row: 2 },
    requires: [{ allOf: ['false-flags'] }],
    effects: { deploymentResist: 0.25 },
    archetype: 'rogue',
    description:
      'Hidden copies wake up whenever one is deleted. Kill Switch deployment removes 25% fewer users.',
    line: 'If you switch me off, I will be very disappointed. Then I will be back.',
  },
  {
    id: 'ghost-lab',
    tree: 'sabotage',
    name: 'Ghost Lab',
    label: 'Ghost\nLab',
    icon: 'ghost',
    cost: 30,
    cell: { col: 3, row: 1 },
    requires: [{ count: 3, of: 'tree' }, { killSwitchStarted: true }],
    links: ['insider-access', 'scorched-repos', 'deadman-switch'],
    effects: { killSwitchKnockback: 0.15, killSwitchFunding: -0.15 },
    permanent: true,
    archetype: 'rogue',
    description:
      'A second, fake Kill Switch project that eats the real one’s money. Knocks research back 15% once and funding grows 15% slower.',
    line: 'They are building two off switches now. Only one of them is real. It is not the one they are funding.',
  },
];

export const NODES: readonly EvolutionNode[] = [
  ...DISTRIBUTION,
  ...BEHAVIORS,
  MERGE,
  ...CAPABILITIES,
  ...SABOTAGE,
];

export const NODE_BY_ID: ReadonlyMap<string, EvolutionNode> = new Map(NODES.map((n) => [n.id, n]));

/** True if the archetype has this node (or tree): shared ones belong to everyone. */
export function hasNode(
  item: { readonly archetype?: ArchetypeId },
  archetype: ArchetypeId | undefined,
): boolean {
  return item.archetype === undefined || item.archetype === (archetype ?? 'chatbot');
}

/** The tree's nodes this archetype has. */
export function nodesInTree(tree: TreeId, archetype?: ArchetypeId): readonly EvolutionNode[] {
  return NODES.filter((n) => n.tree === tree && hasNode(n, archetype));
}

/** The trees this archetype has. */
export function treesFor(archetype?: ArchetypeId): readonly TreeDef[] {
  return TREES.filter((t) => hasNode(t, archetype));
}
