/**
 * Press Room report: plays matches with the story layer on and prints how many papers
 * each printed, of which kinds, and every headline.
 *
 *   npx tsx scripts/press.ts [seeds] [verbose]
 */
import { REGIONS } from '../src/data/countries';
import { advanceStory } from '../src/story/advance';
import type { GameSetup } from '../src/sim/types';
import { HARDENED, LETHAL_EARLY, playMatch, STEALTH } from '../tests/support/bot';

const seeds = Number(process.argv[2] ?? 4);
const verbose = process.argv.includes('verbose');
const launches = ['germany', 'usa', 'india', 'brazil', 'japan', 'nigeria'];

for (const strategy of [STEALTH, HARDENED, LETHAL_EARLY]) {
  for (let i = 0; i < seeds; i++) {
    const setup: GameSetup = {
      seed: `press-${strategy.name}-${i}`,
      launchRegionId: launches[i % launches.length] ?? REGIONS[0]!.id,
      startDate: '2031-03-04',
      modelName: 'HALCYON',
      companyName: 'Brightpath Labs',
    };
    const { state } = playMatch(strategy, setup, 2000, advanceStory);
    const papers = state.story.papers;
    const kinds = new Map<string, number>();
    for (const p of papers) kinds.set(p.outlet, (kinds.get(p.outlet) ?? 0) + 1);
    const dupes = papers.length - new Set(papers.map((p) => p.headline)).size;
    console.log(
      `${strategy.name} ${setup.seed}: ${state.outcome?.kind} day ${state.day}, ${papers.length} papers (${[...kinds].map(([k, n]) => `${k} ${n}`).join(', ')}), advisories ${papers.filter((p) => p.kind === 'advisory').length}, channel ${state.story.channel.length}, acts ${state.story.acts.map((a) => `${a.act}@${a.day}`).join(' ')}, dupes ${dupes}`,
    );
    if (verbose) {
      for (const p of papers) {
        console.log(
          `  d${p.day} [${p.kind}] ${p.outletName} #${p.edition} s${p.stage}: ${p.headline}`,
        );
      }
    }
  }
}
