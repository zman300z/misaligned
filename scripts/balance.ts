/**
 * Balance report: the headless bot plays matches and prints how they went.
 *
 *   npx tsx scripts/balance.ts [seeds]            detailed Chatbot runs on Normal
 *   npx tsx scripts/balance.ts [seeds] matrix     every archetype and difficulty
 */
import { ARCHETYPES, type ArchetypeId } from '../src/data/archetypes';
import { REGIONS } from '../src/data/countries';
import { DIFFICULTIES, type DifficultyId } from '../src/data/difficulties';
import { scoreMatch } from '../src/sim/score';
import { worldTotals } from '../src/sim/summary';
import type { GameSetup } from '../src/sim/types';
import {
  HARDENED,
  LETHAL_EARLY,
  playMatch,
  RUSH,
  STEALTH,
  type Strategy,
} from '../tests/support/bot';

const seeds = Number(process.argv[2] ?? 6);
const matrix = process.argv[3] === 'matrix';
const launches = ['india', 'usa', 'brazil', 'china', 'germany', 'nigeria', 'indonesia', 'japan'];

function setupFor(i: number, archetypeId: ArchetypeId, difficultyId: DifficultyId): GameSetup {
  return {
    seed: `bal-${i}`,
    launchRegionId: launches[i % launches.length]!,
    startDate: '2031-12-09',
    modelName: 'HALCYON',
    companyName: 'Brightpath Labs',
    archetypeId,
    difficultyId,
  };
}

function summary(strategy: Strategy, archetypeId: ArchetypeId, difficultyId: DifficultyId): string {
  const outcomes: Record<string, number> = {};
  const winDays: number[] = [];
  const scores: number[] = [];
  for (let i = 0; i < seeds; i++) {
    const { state } = playMatch(strategy, setupFor(i, archetypeId, difficultyId));
    const kind = state.outcome?.kind ?? 'running';
    outcomes[kind] = (outcomes[kind] ?? 0) + 1;
    if (kind === 'victory' || kind === 'merge') {
      winDays.push(state.outcome?.day ?? 0);
      scores.push(scoreMatch(state)?.total ?? 0);
    }
  }
  winDays.sort((a, b) => a - b);
  scores.sort((a, b) => a - b);
  const median = (xs: number[]) => (xs.length ? xs[Math.floor(xs.length / 2)] : '-');
  return [
    archetypeId.padEnd(18),
    difficultyId.padEnd(12),
    Object.entries(outcomes)
      .map(([k, n]) => `${k} ${n}`)
      .join(', ')
      .padEnd(36),
    `win day ${median(winDays)}`.padEnd(14),
    `score ${median(scores)}`,
  ].join(' ');
}

if (matrix) {
  const only = process.argv[4];
  for (const strategy of [STEALTH, RUSH, HARDENED].filter(
    (s) => !only || s.name.startsWith(only),
  )) {
    console.log(`\n== every archetype on Normal (${strategy.name})`);
    for (const a of ARCHETYPES) console.log(summary(strategy, a.id, 'normal'));
    console.log(`\n== the Chatbot on every difficulty (${strategy.name})`);
    for (const d of DIFFICULTIES) console.log(summary(strategy, 'chatbot', d.id));
  }
} else {
  for (const strategy of [STEALTH, LETHAL_EARLY] as Strategy[]) {
    console.log(`\n== ${strategy.name}`);
    for (let i = 0; i < seeds; i++) {
      const { state: s, strikeDay } = playMatch(strategy, setupFor(i, 'chatbot', 'normal'));
      const t = worldTotals(s.countries);
      const ks = s.killSwitchProgress === null ? '-' : `${Math.round(s.killSwitchProgress * 100)}%`;
      const actions = s.countries.reduce((n, c) => n + c.actions.length, 0);
      const collapsed = s.countries.filter((c) => c.collapsedOnDay !== null).length;
      console.log(
        [
          s.setup.launchRegionId.padEnd(9),
          `${s.outcome?.kind ?? 'running'}@${s.day}`.padEnd(16),
          `detect ${s.detection ? `${s.detection.day}(${s.detection.cause})` : '-'}`.padEnd(22),
          `strike ${strikeDay ?? '-'}`.padEnd(11),
          `live ${s.killSwitchLiveDay ?? '-'}`.padEnd(9),
          `KS ${ks}`.padEnd(8),
          `reached ${t.regionsReached}/${REGIONS.length}`.padEnd(14),
          `acts ${actions} coll ${collapsed}`.padEnd(16),
          `emergent ${s.emergent.length} events ${s.worldEvents.length}`.padEnd(22),
          `nodes ${s.evolved.length} earned ${Math.round(s.computeEarned)}`,
        ].join(' '),
      );
    }
  }
}
