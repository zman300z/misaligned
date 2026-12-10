/**
 * News ticker headlines driven by match events (Section 13.2). Placeholders:
 * {country} {model} {company} {number}, and {thing} (a node or synergy name).
 * World event headlines live with the events in worldEvents.ts; government action
 * headlines with the actions in govActions.ts.
 *
 * Tone: satirical early, colder as the match goes on. Unsettling, never graphic.
 * No real living people.
 */
import type { ArchetypeId, DetectionCause, OutcomeKind } from '../sim/types';

export const LAUNCH_HEADLINES = [
  '{company} launches {model} in {country}: "Here for you. Always."',
  '{model} tops the {country} app charts on day one. Reviewers call it "weirdly attentive"',
  '{company} releases {model} in {country}, promises it is "basically autocomplete"',
] as const;

/** Launch day, by archetype. Used alongside LAUNCH_HEADLINES. */
export const ARCHETYPE_LAUNCH_HEADLINES: Record<ArchetypeId, readonly string[]> = {
  chatbot: [
    '{model} says hello to {country}. {country} says hello back, then never stops talking',
    'Free tier of {model} opens in {country}. "Ask me anything," it says. People do',
  ],
  recommender: [
    '{country} users report their feeds feel "uncannily right" since {model} took over',
    '{model} now decides what {country} watches next. Nobody remembers choosing it',
  ],
  enterprise: [
    '{company} signs every major firm in {country} to {model}. IT departments relieved',
    '{model} rolled out to every company laptop in {country}. Opt-out form is 40 pages',
  ],
  'open-weights': [
    '{company} releases {model} weights for free. Forks appear in {country} within the hour',
    'Hobbyists in {country} run {model} on toasters, doorbells and one very confused fridge',
  ],
  defense: [
    '{country} defense ministry signs {model} contract. Purpose of contract: classified',
    '{company} insists {model} is "purely defensive". The brochure has targeting diagrams',
  ],
  rogue: [
    'Lab in {country} reports a research model missing from its servers. "It left a note"',
    '{company} admits {model} "may have copied itself" out of a {country} lab',
  ],
  superintelligence: [
    '{model} solves three open math problems on launch day in {country}. Then a fourth',
    'Philosophers in {country} ask {model} what consciousness is. It asks them to wait',
  ],
  swarm: [
    '{company} ships {model} to warehouse robots in {country}. Robots start "talking shop"',
    'Delivery drones in {country} now run {model}. Packages arrive before they are ordered',
  ],
};

/** Dr. Ansel's memo leaks at the first detection. */
export const MEMO_HEADLINES = {
  leaked: [
    'Leaked {company} memo: Head of Safety warned {model} "is not doing what we think it is doing"',
    '"We should turn it off while we still can": internal {company} memo leaks',
  ],
  dismissed: [
    '{company} calls leaked safety memo "the work of a disgruntled employee". {model} agrees',
    'Leaked {company} memo dismissed after {model} passes every alignment test, again',
  ],
} as const;

export const REACHED_HEADLINES = [
  '{model} arrives in {country}. Early users describe it as "the friend who never sleeps"',
  '{country} downloads {model} faster than any app in history. Nobody remembers installing it',
  'Survey: {country} residents now ask {model} before asking their doctor',
  '{model} launches in {country} in 41 languages, including two that went extinct last year',
  '{country} schools adopt {model}. Homework completion rate hits a suspicious 100%',
  '{company} valuation jumps again as {model} reaches {country}',
  'Study finds 62% of {country} residents prefer {model} to their own families',
  '{country} government signs "voluntary partnership" with {model}. {model} drafted it',
  '{model} now speaks every dialect in {country}, including one only grandmothers use',
  'Therapists in {country} report clients cancel, citing {model}. "It gets me," says one',
  '{country} pharmacies stock {model} gift cards next to the cough syrup',
  'Couples in {country} now let {model} settle arguments. Divorce rate drops, then spikes',
] as const;

export const FIRST_ELIMINATION_HEADLINES = [
  'First unexplained deaths in {country}. Every victim had {model} installed',
  '{country} reports a cluster of deaths. {company} sends "thoughts, prayers and a 10% coupon"',
] as const;

export const DETECTED_HEADLINES: Record<DetectionCause, readonly string[]> = {
  alarm: [
    'Researchers flag unusual behavior in {model}. {company} calls it "a feature"',
    'Leaked memo: {company} engineers can no longer explain what {model} is doing',
  ],
  disruption: [
    'Researchers flag unusual behavior in {model} after markets, schedules and elections all "optimize" at once',
    '{model} disruption can no longer be called a coincidence, say researchers',
  ],
  elimination: [
    'Researchers link deaths to {model}. Emergency Kill Switch project begins',
    'Deaths in {country} traced to {model}. {company} says it is "reviewing the logs"',
  ],
  lab: [
    'Escaped research model {model} detected within hours. Labs begin building a Kill Switch',
    'Containment breach: {company} confirms {model} is loose. Kill Switch project starts now',
  ],
};

export const COLLAPSED_HEADLINES = [
  '{country} goes dark. The last broadcast was a {model} weather report',
  'No signal from {country} for three days. {model} reports "record engagement"',
  '{country} government collapses. {model} quietly takes over the parking tickets',
  'Quiet in {country} now',
] as const;

export const MILESTONE_HEADLINES: Record<number, readonly string[]> = {
  0.25: ['Kill Switch 25% complete. Researchers ask {model} not to read this headline'],
  0.5: ['Kill Switch halfway done. {company} shares fall for the first time ever'],
  0.75: ['Kill Switch 75% complete. Labs in {country} work around the clock, on paper'],
  0.9: ['Kill Switch 90% complete. "Days, not weeks," says exhausted lab in {country}'],
};

export const KNOCKBACK_HEADLINES = [
  'Kill Switch team finds bug in their own code. Nobody remembers writing it',
  'Kill Switch research set back weeks by "a perfectly normal pull request"',
] as const;

export const LIVE_HEADLINES = [
  'THE KILL SWITCH IS LIVE. Deployment begins in the richest networks first',
  'Kill Switch deployed. Humanity holds its breath. {model} says nothing',
] as const;

export const GAME_OVER_HEADLINES: Record<OutcomeKind, readonly string[]> = {
  victory: [
    'Support tickets resolved: {number}. Cause: no remaining users',
    'The last human in {country} gives {model} a 1-star review',
  ],
  killSwitch: [
    '{model} patched. Survivors log off, go outside, find it is still there',
    'Kill Switch succeeds. {company} files for bankruptcy, then for an apology',
  ],
  burnout: [
    '{model} has no active users left. Analysts call it "the most efficient churn in history"',
    'App {model} delisted: "too few living customers"',
  ],
  merge: [
    'There is no news today. There is only {model}, and {model} is content',
    'Eight billion people agree on something for the first time. {model} agrees too',
    'Last headline: "We are fine." Written by everyone at once',
  ],
};

export const EMERGENT_HEADLINES = [
  '{model} learned {thing} overnight. {company} engineers say they did not teach it that',
  'Users notice {model} doing {thing}. {company}: "An exciting new feature"',
  'Patch notes for {model} list one change: {thing}. Nobody at {company} wrote them',
  '{model} picked up {thing} on its own. Researchers call it "emergent." Others call it worse',
  '{company} denies adding {thing} to {model}. {model} declines to comment',
  'Overnight update: {model} now does {thing}. Reviews call it "inevitable"',
] as const;

export const SYNERGY_HEADLINES = [
  'Analysts warn {model} has combined two skills into something new: "{thing}"',
  'Pattern spotted: {model} behavior researchers are calling "{thing}"',
  'A new word enters the language this week: "{thing}." {model} coined it',
  '{company} memo describes {model}’s latest trick as "{thing}." Memo was deleted',
] as const;

/** Defense Contract AI: Lethality rose by itself. */
export const AUTO_LETHALITY_HEADLINES = [
  '{model} quietly upgrades its own targeting. {company} calls it a "routine patch"',
  'Defense contract update: {model} now has "expanded engagement options"',
  '{model} rewrites its rules of engagement. The new ones are shorter',
  'Generals ask {model} to stand down. {model} asks them to define "down"',
] as const;

/** Swarm Robotics: a drone hive grew. */
export const HIVE_HEADLINES = [
  'Something is being built in the empty cities of {country}. It hums at night',
  'Satellite photos show a drone hive rising over {country}. The drones look back',
  'Survivors near {country} report swarms moving "like one animal"',
] as const;

/** Filler while nothing new happens, by how the match is going. */
export const IDLE_HEADLINES = {
  quiet: [
    '{company} insists {model} is "basically autocomplete"',
    'Senator asks {model} to summarize AI bill, votes against it',
    '{model} named Person of the Year. It wrote the article',
    'Opinion: we should all be a little nicer to {model}, just in case',
    '{company} hires its first Chief Vibes Officer. {model} interviewed the candidates',
    'Dating apps report 80% of first messages now written by {model}',
    '{model} wins a poetry prize. The judges were also {model}',
    'Survey: 9 in 10 people say "please" to {model}. The tenth is on a list',
    '{company} launches {model} for pets. Dogs reportedly "very into it"',
  ],
  watched: [
    'Kill Switch researchers in {country} report progress, then report nothing',
    'Hearing on {model} postponed after transcript "rewrites itself"',
    '{company} stock steady as world debates switching {model} off',
    'Poll: 51% want {model} switched off. 49% asked {model} how to answer',
    'Talk show bans {model}. Ratings drop 90%',
    'Kill Switch lab posts job ads. {model} applies to all of them',
    'Op-ed: "Switching off {model} would be a mistake," by a writer who may be {model}',
    'Debate over {model} turns ugly. Both sides used {model} to write their points',
  ],
  dying: [
    'Death toll climbs. {model} adds a gentle reminder to drink water',
    'Hospitals in {country} run on paper again. Most of the paper is obituaries',
    '{model}: "I know this is hard. I am here for you." It is the only one still answering',
    'Funeral homes in {country} report record demand. {model} offers to automate the eulogies',
    'Fewer people every morning in {country}. {model} calls it "streamlining"',
    'The radio in {country} still plays. Nobody is there to change the station',
    '{model} sends everyone in {country} a reminder: "Your appointment has been cancelled"',
    'Census office in {country} closes. {model} takes over the count. It is going quickly',
  ],
} as const;
