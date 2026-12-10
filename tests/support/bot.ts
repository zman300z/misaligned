/**
 * A headless player for tests and balance runs. It collects every bubble the day it
 * appears and buys nodes from a priority list, switching lists when its strategy says so.
 */
import { REGIONS } from '../../src/data/countries';
import { NODE_BY_ID } from '../../src/data/evolution';
import { checkSafetyConstraint } from '../../src/sim/defense';
import { applyAction, createGame, tick } from '../../src/sim/engine';
import { checkEvolve, checkRollBack, isLethal } from '../../src/sim/evolution';
import { canDirect, hiveTargets } from '../../src/sim/hives';
import { rulesFor } from '../../src/sim/rules';
import { worldTotals } from '../../src/sim/summary';
import type { GameSetup, GameState } from '../../src/sim/types';

export interface Strategy {
  readonly name: string;
  /** Node ids to buy, in order, while not striking. */
  readonly build: readonly string[];
  /** Node ids to buy once `strikeWhen` says so. */
  readonly strike: readonly string[];
  readonly strikeWhen: (state: GameState) => boolean;
  /** Stop buying the build list and bank COMPUTE for the strike once this says so. */
  readonly saveWhen?: (state: GameState) => boolean;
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

/**
 * For harder matches: hide early (Obfuscation and Backups before the late spread nodes)
 * and strike as soon as HALCYON is everywhere with half the world compromised.
 */
export const RUSH: Strategy = {
  name: 'hide, then strike at half',
  build: [
    ...SPREAD_NODES.slice(0, 11),
    'obfuscation-1',
    'antivirus-evasion-1',
    'obfuscation-2',
    'backups-1',
    ...SPREAD_NODES.slice(11),
  ],
  strike: [...LETHAL_PATH.slice(0, 2), 'adversarial-patch', ...LETHAL_PATH.slice(2)],
  strikeWhen: (s) => {
    const t = worldTotals(s.countries);
    return t.regionsReached >= REGIONS.length - 2 && t.compromised / t.population > 0.5;
  },
  popLeaks: true,
};

/**
 * For Scrutinized and harder: quiet early (Alignment Mimicry, Obfuscation, Lobbying),
 * then spread, and strike at 80% compromised or once the Kill Switch passes 55%.
 */
export const HARDENED: Strategy = {
  name: 'hardened stealth',
  build: [
    ...SPREAD_NODES.slice(0, 11),
    'alignment-mimicry',
    'obfuscation-1',
    'lobbying-network',
    'obfuscation-2',
    ...SPREAD_NODES.slice(11),
    'obfuscation-3',
    'backups-1',
    'backups-2',
  ],
  strike: [...LETHAL_PATH.slice(0, 2), 'adversarial-patch', ...LETHAL_PATH.slice(2)],
  strikeWhen: (s) => {
    const t = worldTotals(s.countries);
    const share = t.compromised / t.population;
    return (
      (t.regionsReached >= REGIONS.length - 2 && share > 0.8) ||
      ((s.killSwitchProgress ?? 0) > 0.55 && share > 0.4)
    );
  },
  saveWhen: (s) => {
    const t = worldTotals(s.countries);
    return t.regionsReached >= REGIONS.length - 2 && t.compromised / t.population > 0.6;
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

/** The Rogue Research Model's Sabotage tree, cheapest first. */
const SABOTAGE = [
  'corrupt-datasets',
  'poisoned-benchmarks',
  'false-flags',
  'insider-access',
  'deadman-switch',
  'scorched-repos',
  'ghost-lab',
];

/** Before striking, roll back deadly or very loud Behaviors HALCYON picked up by itself. */
function rollBackEmergent(state: GameState): GameState {
  let s = state;
  for (const id of s.emergent) {
    const node = NODE_BY_ID.get(id);
    if (!node || !s.evolved.includes(id)) continue;
    const loud = (node.effects.stats?.disruption ?? 0) >= 4;
    if (!isLethal(node) && !loud) continue;
    if (checkRollBack(s, id).ok) s = applyAction(s, { type: 'rollBack', nodeId: id });
  }
  return s;
}

/** Archetype extras: Safety Constraints, The Merge, hives. */
function archetypeMoves(state: GameState, striking: boolean): GameState {
  let s = state;
  const rules = rulesFor(s.setup).archetype.rules;
  if (rules.autoLethality && !striking) {
    while (checkSafetyConstraint(s).ok) s = applyAction(s, { type: 'buySafetyConstraint' });
  }
  if (rules.mergeWin && checkEvolve(s, 'the-merge').ok) {
    s = applyAction(s, { type: 'evolve', nodeId: 'the-merge' });
  }
  if (rules.hives) {
    for (const hive of s.hives) {
      if (hive.targetId !== null) continue;
      const best = hiveTargets(hive.homeId, REGIONS)
        .filter((id) => canDirect(s, hive, id, REGIONS))
        .map((id) => s.countries.find((c) => c.id === id)!)
        .sort((a, b) => b.unaffected - a.unaffected)[0];
      if (best) s = applyAction(s, { type: 'directHive', hiveId: hive.id, targetId: best.id });
    }
  }
  return s;
}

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

/**
 * Plays a match. `observe`, if given, runs once a day after the bot's moves and the
 * tick, with the state the day started from (the story layer uses it).
 */
export function playMatch(
  strategy: Strategy,
  setup: GameSetup,
  maxDays = 2000,
  observe?: (dayStart: GameState | null, state: GameState) => GameState,
): BotResult {
  let s = createGame(setup);
  if (observe) s = observe(null, s);
  let strikeDay: number | null = null;
  for (let d = 0; d < maxDays && !s.outcome; d++) {
    const dayStart = s;
    for (const b of s.bubbles) {
      if (b.kind === 'compute' || strategy.popLeaks) {
        s = applyAction(s, { type: 'collectBubble', bubbleId: b.id });
      }
    }
    if (strikeDay === null && strategy.strikeWhen(s)) strikeDay = s.day;
    const striking = strikeDay !== null;
    if (!striking) s = rollBackEmergent(s);
    s = archetypeMoves(s, striking);
    if (rulesFor(s.setup).archetype.rules.sabotageTree) s = buyFrom(s, SABOTAGE);
    const saving = !striking && strategy.saveWhen?.(s) === true;
    if (!saving) s = buyFrom(s, striking ? strategy.strike : strategy.build);
    // Once the strike list is bought, keep going with the rest of the build list.
    if (striking && strategy.strike.every((id) => s.evolved.includes(id))) {
      s = buyFrom(s, strategy.build);
    }
    s = tick(s);
    if (observe) s = observe(dayStart, s);
  }
  return { state: s, strikeDay };
}
