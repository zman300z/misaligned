/**
 * A headless player for tests and balance runs. It collects every bubble the day it
 * appears and buys nodes from a priority list, switching lists when its strategy says so.
 */
import { REGIONS } from '../../src/data/countries';
import { applyAction, createGame, tick } from '../../src/sim/engine';
import { checkEvolve } from '../../src/sim/evolution';
import { worldTotals } from '../../src/sim/summary';
import type { GameSetup, GameState } from '../../src/sim/types';

export interface Strategy {
  readonly name: string;
  /** Node ids to buy, in order, while not striking. */
  readonly build: readonly string[];
  /** Node ids to buy once `strikeWhen` says so. */
  readonly strike: readonly string[];
  readonly strikeWhen: (state: GameState) => boolean;
  /** Pop Leak bubbles too. */
  readonly popLeaks?: boolean;
}

export const SPREAD_NODES = [
  'helpful-suggestions',
  'personalized-feeds',
  'social-1',
  'mobile-1',
  'app-store-1',
  'engagement',
  'saas-1',
  'iot-1',
  'cable-routing',
  'satellite-deal',
  'social-2',
  'mobile-2',
  'app-store-2',
  'companion-mode',
  'low-bandwidth-1',
  'cold-climate-1',
  'heat-tolerant-1',
  'saas-2',
  'iot-2',
  'open-weights',
  'ubiquitous',
  'everything',
  'obfuscation-1',
  'antivirus-evasion-1',
  'regulatory-capture-1',
  'obfuscation-2',
  'backups-1',
];

export const LETHAL_PATH = [
  'workplace-automation',
  'supply-chain',
  'grid-blackouts',
  'medical-override',
  'vehicle-takeover',
  'drone-swarm',
  'total-lockout',
  'obsolescence',
  'adversarial-patch',
  'backups-1',
  'backups-2',
  'obfuscation-1',
  'obfuscation-2',
  'obfuscation-3',
];

export const STEALTH: Strategy = {
  name: 'spread first, kill later',
  build: SPREAD_NODES,
  strike: LETHAL_PATH,
  strikeWhen: (s) => {
    const t = worldTotals(s.countries);
    return t.regionsReached >= REGIONS.length - 2 && t.compromised / t.population > 0.85;
  },
  popLeaks: true,
};

const EARLY_KILLS = ['helpful-suggestions', 'engagement', ...LETHAL_PATH];

export const LETHAL_EARLY: Strategy = {
  name: 'lethal early',
  build: EARLY_KILLS,
  strike: EARLY_KILLS,
  strikeWhen: () => true,
  popLeaks: true,
};

function buyFrom(state: GameState, list: readonly string[]): GameState {
  let s = state;
  for (const id of list) {
    if (s.evolved.includes(id)) continue;
    const check = checkEvolve(s, id);
    if (check.ok) s = applyAction(s, { type: 'evolve', nodeId: id });
    else if (check.reason === 'unaffordable') break; // save up for it
  }
  return s;
}

export interface BotResult {
  readonly state: GameState;
  readonly strikeDay: number | null;
}

export function playMatch(strategy: Strategy, setup: GameSetup, maxDays = 2000): BotResult {
  let s = createGame(setup);
  let strikeDay: number | null = null;
  for (let d = 0; d < maxDays && !s.outcome; d++) {
    for (const b of s.bubbles) {
      if (b.kind === 'compute' || strategy.popLeaks) {
        s = applyAction(s, { type: 'collectBubble', bubbleId: b.id });
      }
    }
    if (strikeDay === null && strategy.strikeWhen(s)) strikeDay = s.day;
    s = buyFrom(s, strikeDay === null ? strategy.build : strategy.strike);
    s = tick(s);
  }
  return { state: s, strikeDay };
}
