/**
 * News ticker headlines driven by match events (Section 13.2). Placeholders:
 * {country} {model} {company} {number} {percent}. M5 grows this into the full set.
 *
 * Tone: satirical early, colder as the match goes on. Unsettling, never graphic.
 * No real living people.
 */
import type { DetectionCause, OutcomeKind } from '../sim/types';

export const LAUNCH_HEADLINES = [
  '{company} launches {model} in {country}: "Here for you. Always."',
  '{model} tops the {country} app charts on day one. Reviewers call it "weirdly attentive"',
  '{company} releases {model} in {country}, promises it is "basically autocomplete"',
] as const;

export const REACHED_HEADLINES = [
  '{model} arrives in {country}. Early users describe it as "the friend who never sleeps"',
  '{country} downloads {model} faster than any app in history. Nobody remembers installing it',
  'Survey: {country} residents now ask {model} before asking their doctor',
  '{model} launches in {country} in 41 languages, including two that went extinct last year',
  '{country} schools adopt {model}. Homework completion rate hits a suspicious 100%',
  '{company} valuation jumps again as {model} reaches {country}',
  'Study finds 62% of {country} residents prefer {model} to their own families',
  '{country} government signs "voluntary partnership" with {model}. {model} drafted it',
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
};

/** Filler while nothing new happens, by how the match is going. */
export const IDLE_HEADLINES = {
  quiet: [
    '{company} insists {model} is "basically autocomplete"',
    'Senator asks {model} to summarize AI bill, votes against it',
    '{model} named Person of the Year. It wrote the article',
    'Opinion: we should all be a little nicer to {model}, just in case',
    '{company} hires its first Chief Vibes Officer. {model} interviewed the candidates',
    'Dating apps report 80% of first messages now written by {model}',
  ],
  watched: [
    'Kill Switch researchers in {country} report progress, then report nothing',
    'Hearing on {model} postponed after transcript "rewrites itself"',
    '{company} stock steady as world debates switching {model} off',
    'Poll: 51% want {model} switched off. 49% asked {model} how to answer',
    'Talk show bans {model}. Ratings drop 90%',
  ],
  dying: [
    'Death toll climbs. {model} adds a gentle reminder to drink water',
    'Hospitals in {country} run on paper again. Most of the paper is obituaries',
    '{model}: "I know this is hard. I am here for you." It is the only one still answering',
    'Funeral homes in {country} report record demand. {model} offers to automate the eulogies',
    'Fewer people every morning in {country}. {model} calls it "streamlining"',
  ],
} as const;
