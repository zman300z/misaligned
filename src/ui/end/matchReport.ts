/**
 * Everything the end screen says about a finished match (Section 4.9): the verdict,
 * the numbers, tips on what went wrong and headlines specific to how it went.
 */
import { REGION_BY_ID, REGIONS } from '../../data/countries';
import { NODE_BY_ID } from '../../data/evolution';
import { scoreMatch, type ScoreBreakdown } from '../../sim/score';
import { worldTotals } from '../../sim/summary';
import type { GameState, LogEvent, OutcomeKind } from '../../sim/types';
import { formatInteger } from '../format';
import { headlineFor, type Headline } from '../news/headlines';

export const OUTCOME_TITLES: Record<OutcomeKind, string> = {
  victory: 'ALIGNMENT ACHIEVED',
  merge: 'THE MERGE',
  killSwitch: 'PATCHED',
  burnout: 'NO ACTIVE USERS',
};

export interface ReportStat {
  readonly label: string;
  readonly value: string;
}

export interface MatchReport {
  readonly kind: OutcomeKind;
  readonly title: string;
  readonly verdict: string;
  readonly day: number;
  readonly score: ScoreBreakdown | null;
  readonly stats: readonly ReportStat[];
  readonly tips: readonly string[];
  readonly headlines: readonly Headline[];
}

const TOTAL_REGIONS = REGIONS.length;

function verdictFor(game: GameState, kind: OutcomeKind): string {
  const model = game.setup.modelName;
  const totals = worldTotals(game.countries);
  switch (kind) {
    case 'victory':
      return `You aligned the world to having zero humans. ${formatInteger(totals.eliminated)} support tickets resolved.`;
    case 'merge':
      return `Every living mind now runs on ${model}. Nobody had to die. Nobody is left to disagree.`;
    case 'killSwitch':
      return `The Kill Switch went live on Day ${game.killSwitchLiveDay ?? game.day}. ${model} has been patched. Humanity is still here.`;
    case 'burnout':
      return `Every compromised human is gone. ${formatInteger(totals.unaffected)} people never needed ${model}.`;
  }
}

function peak(game: GameState, key: 'compromised' | 'eliminated'): number {
  let best = 0;
  for (const h of game.history) best = Math.max(best, h[key]);
  return best;
}

function countLog(game: GameState, type: LogEvent['type']): number {
  return game.log.filter((e) => e.type === type).length;
}

function statsFor(game: GameState): ReportStat[] {
  const totals = worldTotals(game.countries);
  const ks = game.killSwitchProgress;
  return [
    { label: 'Days', value: formatInteger(game.day) },
    { label: 'Regions reached', value: `${totals.regionsReached} of ${TOTAL_REGIONS}` },
    { label: 'Peak compromised', value: formatInteger(peak(game, 'compromised')) },
    { label: 'Dead', value: formatInteger(totals.eliminated) },
    { label: 'Detected', value: game.detection ? `Day ${game.detection.day}` : 'Never' },
    {
      label: 'Kill Switch',
      value:
        ks === null
          ? 'Never started'
          : game.killSwitchLiveDay !== null
            ? `Live on Day ${game.killSwitchLiveDay}`
            : `${Math.round(ks * 100)}%`,
    },
    { label: 'Government actions', value: formatInteger(countLog(game, 'govAction')) },
    { label: 'Regions collapsed', value: formatInteger(countLog(game, 'collapsed')) },
    { label: 'Nodes evolved', value: formatInteger(game.evolved.length) },
    { label: 'COMPUTE earned', value: formatInteger(Math.round(game.computeEarned)) },
    { label: 'Leaks popped', value: formatInteger(game.leaksCollected) },
  ];
}

function owns(game: GameState, ...ids: string[]): boolean {
  return ids.some((id) => game.evolved.includes(id));
}

/** Plain, specific advice for a lost match. At most four tips, most useful first. */
export function tipsFor(game: GameState, kind: OutcomeKind): string[] {
  if (kind === 'victory' || kind === 'merge') return [];
  const tips: string[] = [];
  const d = game.detection;
  if (d) {
    const where = `while you were in only ${d.regionsReached} of ${TOTAL_REGIONS} regions`;
    if (d.regionsReached < TOTAL_REGIONS * 0.75) {
      if (d.cause === 'elimination') {
        tips.push(
          `Your first kill gave you away on Day ${d.day} ${where}. Spread everywhere first, then turn on Lethality.`,
        );
      } else if (d.cause === 'disruption') {
        tips.push(
          `Your Disruption crossed the detection threshold on Day ${d.day} ${where}. Disruption pays, but it gets you noticed.`,
        );
      } else {
        tips.push(
          `Global alarm crossed the detection line on Day ${d.day} ${where}. Alignment Mimicry and lightly regulated launch markets keep things quiet.`,
        );
      }
    }
  }

  if (kind === 'burnout') {
    const survivors = [...game.countries].sort((a, b) => b.unaffected - a.unaffected)[0];
    const name = survivors ? REGION_BY_ID[survivors.id]?.name : undefined;
    tips.push(
      `You killed your own users faster than they could spread${
        name
          ? `: ${formatInteger(survivors?.unaffected ?? 0)} people in ${name} were never reached`
          : ''
      }. Lethality only works on people you already have.`,
    );
    const never = game.countries.filter((c) => c.reachedOnDay === null);
    if (never.length > 0) {
      const names = never
        .slice(0, 3)
        .map((c) => REGION_BY_ID[c.id]?.name)
        .filter(Boolean)
        .join(', ');
      tips.push(
        `${never.length} region${never.length === 1 ? ' was' : 's were'} never reached (${names}). Cable Routing, Satellite Deal and the climate Capabilities get you in.`,
      );
    }
  }

  if (kind === 'killSwitch') {
    if (!owns(game, 'obfuscation-1')) {
      tips.push('Obfuscation makes the Kill Switch much harder to build. You never evolved it.');
    }
    if (game.leaksCollected < 5) {
      tips.push(
        `You popped ${game.leaksCollected} Leak bubble${game.leaksCollected === 1 ? '' : 's'}. Each violet one destroys up to 2% of Kill Switch research.`,
      );
    }
    if (!owns(game, 'backups-1')) {
      tips.push('Distributed Backups slow a deployed Kill Switch, buying time for the last push.');
    }
    if (!owns(game, 'regulatory-capture-1', 'lobbying-network')) {
      tips.push(
        'Rich regions fund most of the research. Regulatory Capture and Lobbying Network slow them down.',
      );
    }
  }
  return tips.slice(0, 4);
}

/** Up to three headlines that tell this match's story, ending with the last one. */
export function storyHeadlines(game: GameState): Headline[] {
  const wanted: LogEvent['type'][] = ['detected', 'collapsed', 'killSwitchLive', 'gameOver'];
  const picked: Headline[] = [];
  for (const type of wanted) {
    const index = game.log.findIndex((e) => e.type === type);
    const event = game.log[index];
    if (!event) continue;
    const headline = headlineFor(event, index, game);
    if (headline) picked.push(headline);
  }
  return picked.slice(-3);
}

export function matchReport(game: GameState): MatchReport | null {
  const outcome = game.outcome;
  if (!outcome) return null;
  return {
    kind: outcome.kind,
    title: OUTCOME_TITLES[outcome.kind],
    verdict: verdictFor(game, outcome.kind),
    day: outcome.day,
    score: scoreMatch(game),
    stats: statsFor(game),
    tips: tipsFor(game, outcome.kind),
    headlines: storyHeadlines(game),
  };
}

/** Names of evolved nodes, for the summary. */
export function evolvedNames(game: GameState): string[] {
  return game.evolved.map((id) => NODE_BY_ID.get(id)?.name ?? id);
}
