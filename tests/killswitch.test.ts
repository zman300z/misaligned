import { describe, expect, it } from 'vitest';
import { KILL_SWITCH, LEAKS, SCORE } from '../src/data/balance';
import { REGIONS, type RegionDef } from '../src/data/countries';
import { leakSpawnChance, passiveIncome, updateLeaks } from '../src/sim/economy';
import { applyAction, createGame, tick } from '../src/sim/engine';
import {
  dailyProgress,
  deployed,
  deploymentStartDay,
  etaDays,
  functioning,
  fundsKillSwitch,
  milestonesPassed,
  nextPatch,
  regionResearch,
  requirement,
  type ResearchContext,
} from '../src/sim/killswitch';
import { checkOutcome } from '../src/sim/outcome';
import { Rng } from '../src/sim/rng';
import { medalFor, scoreMatch } from '../src/sim/score';
import { NEUTRAL_MODIFIERS, ZERO_STATS } from '../src/sim/stats';
import type { GameState } from '../src/sim/types';
import {
  assertEconomyInvariants,
  assertInvariants,
  makeCountry,
  region,
  setup,
} from './simHelpers';

const research: ResearchContext = {
  globalAlarm: 20,
  stats: ZERO_STATS,
  mods: NEUTRAL_MODIFIERS,
  globalActions: [],
};

/** A one-region world, small enough to finish in a few weeks. */
function tinyWorld(population = 20_000): RegionDef[] {
  return [{ ...region('iceland'), population, landNeighbors: [] }];
}

function run(state: GameState, regions: readonly RegionDef[], days: number): GameState {
  let s = state;
  for (let d = 0; d < days && !s.outcome; d++) {
    s = tick(s, regions);
    assertInvariants(s);
  }
  return s;
}

describe('Kill Switch research', () => {
  it('is funded by rich regions from the start and by others once alarmed', () => {
    const rich = region('usa');
    const poor = region('nigeria');
    expect(fundsKillSwitch(rich, makeCountry({ alarm: 0 }))).toBe(true);
    expect(fundsKillSwitch(poor, makeCountry({ alarm: 0 }))).toBe(false);
    expect(fundsKillSwitch(poor, makeCountry({ alarm: KILL_SWITCH.fundingAlarm }))).toBe(true);
    expect(fundsKillSwitch(poor, makeCountry({ actions: ['data-center-seizure'] }))).toBe(true);
    expect(fundsKillSwitch(rich, makeCountry({ collapsedOnDay: 2 }))).toBe(false);
  });

  it('grows with alarm, wealth and labs, and fades as a region is eliminated', () => {
    const usa = region('usa');
    const calm = regionResearch(usa, makeCountry({ alarm: 0 }), research);
    const alarmed = regionResearch(usa, makeCountry({ alarm: 80 }), research);
    expect(alarmed).toBeGreaterThan(calm);
    const labs = regionResearch(
      usa,
      makeCountry({ alarm: 80, actions: ['data-center-seizure'] }),
      research,
    );
    expect(labs).toBeGreaterThan(alarmed);
    const halfGone = makeCountry({ alarm: 80, eliminated: 500_000 });
    expect(functioning(halfGone)).toBeCloseTo(0.25);
    expect(regionResearch(usa, halfGone, research)).toBeCloseTo(alarmed * 0.25);
    const poorer = regionResearch(region('india'), makeCountry({ alarm: 80 }), research);
    expect(poorer).toBeLessThan(alarmed);
  });

  it('is slowed by Capabilities and by panic, and sped up by the Treaty', () => {
    const base = requirement({ evolved: [] }, 0);
    expect(base).toBeCloseTo(KILL_SWITCH.requirement);
    expect(requirement({ evolved: ['obfuscation-1'] }, 0)).toBeGreaterThan(base);
    expect(requirement({ evolved: [] }, 0.5)).toBeCloseTo(base * (1 + KILL_SWITCH.panic * 0.5));
    const countries = REGIONS.map(() => makeCountry({ alarm: 50 }));
    const plain = dailyProgress(REGIONS, countries, research, base);
    const treaty = dailyProgress(
      REGIONS,
      countries,
      { ...research, globalActions: ['treaty'] },
      base,
    );
    expect(treaty).toBeCloseTo(plain * 1.25);
  });

  it('reports each milestone once', () => {
    expect(milestonesPassed(0.2, 0.3)).toEqual([0.25]);
    expect(milestonesPassed(0.2, 0.8)).toEqual([0.25, 0.5, 0.75]);
    expect(milestonesPassed(0.3, 0.4)).toEqual([]);
  });

  it('estimates days left from recent progress', () => {
    expect(etaDays([null, null])).toBeNull();
    expect(etaDays([0.1, 0.12, 0.14])).toBe(43);
    expect(etaDays([0.5, 0.5, 0.5])).toBeNull();
  });

  it('does nothing before detection, then progresses and passes milestones', () => {
    let s = createGame(setup({ seed: 'ks', launchRegionId: 'germany' }));
    s = run(s, REGIONS, 20);
    expect(s.killSwitchProgress).toBeNull();
    s = applyAction(s, { type: 'adjustKillSwitch', amount: 0.2 });
    expect(s.detection).not.toBeNull();
    expect(s.killSwitchProgress).toBeCloseTo(0.2);
    s = applyAction(s, { type: 'adjustAlarm', amount: 80 });
    const before = s.killSwitchProgress ?? 0;
    s = run(s, REGIONS, 5);
    expect(s.killSwitchProgress ?? 0).toBeGreaterThan(before);
    s = run(s, REGIONS, 60);
    expect(s.log.some((e) => e.type === 'killSwitchMilestone' && e.progress === 0.25)).toBe(true);
  });
});

describe('deployment', () => {
  it('reaches rich regions first and collapsed ones last', () => {
    const live = 100;
    const rich = deploymentStartDay(region('usa'), makeCountry(), live);
    const poor = deploymentStartDay(region('nigeria'), makeCountry(), live);
    const dark = deploymentStartDay(region('usa'), makeCountry({ collapsedOnDay: 3 }), live);
    expect(rich).toBeLessThan(poor);
    expect(dark).toBe(live + KILL_SWITCH.collapsedDelayDays);
    expect(nextPatch(region('usa'), makeCountry(), live - 1, null)).toBe(0);
    expect(nextPatch(region('usa'), makeCountry(), rich, live)).toBeCloseTo(
      KILL_SWITCH.patchGrowth,
    );
    expect(nextPatch(region('usa'), makeCountry({ patch: 1 }), rich + 50, live)).toBe(1);
  });

  it('returns compromised people to unaffected, less with Backups', () => {
    const country = makeCountry({ compromised: 100_000, patch: 1 });
    const full = deployed(country, NEUTRAL_MODIFIERS, Rng.fromSeed('d'));
    const resisted = deployed(
      country,
      { ...NEUTRAL_MODIFIERS, deploymentResist: 0.4 },
      Rng.fromSeed('d'),
    );
    expect(full).toBeGreaterThan(100_000 * KILL_SWITCH.deployRate * 0.95);
    expect(resisted).toBeLessThan(full);
    expect(deployed(makeCountry({ compromised: 100 }), NEUTRAL_MODIFIERS, Rng.fromSeed('d'))).toBe(
      0,
    );
  });

  it('deployment ends the game: PATCHED', () => {
    let s = createGame(setup({ seed: 'patched', launchRegionId: 'germany' }));
    s = run(s, REGIONS, 40);
    expect(s.countries.some((c) => c.compromised > 0)).toBe(true);
    s = applyAction(s, { type: 'adjustKillSwitch', amount: 1 });
    s = run(s, REGIONS, 1);
    s = run(s, REGIONS, 2);
    expect(s.killSwitchLiveDay).not.toBeNull();
    expect(s.log.some((e) => e.type === 'killSwitchLive')).toBe(true);
    s = run(s, REGIONS, 400);
    expect(s.outcome?.kind).toBe('killSwitch');
    expect(s.countries.every((c) => c.compromised === 0)).toBe(true);
    expect(s.countries.some((c) => c.patch > 0)).toBe(true);
    expect(s.log.at(-1)?.type).toBe('gameOver');
  });
});

describe('win and loss', () => {
  it('reads the outcome from the world', () => {
    const gone = [makeCountry({ population: 10, eliminated: 10 })];
    expect(checkOutcome(gone, false)).toBe('victory');
    const survivors = [makeCountry({ population: 10, eliminated: 5 })];
    expect(checkOutcome(survivors, false)).toBe('burnout');
    expect(checkOutcome(survivors, true)).toBe('killSwitch');
    const running = [makeCountry({ population: 10, compromised: 1 })];
    expect(checkOutcome(running, true)).toBeNull();
  });

  it('wins when nobody is left', () => {
    const world = tinyWorld();
    let s = createGame(setup({ seed: 'win', launchRegionId: 'iceland' }), world);
    s = applyAction(
      s,
      { type: 'adjustStats', delta: { reach: 90, disruption: 0, lethality: 0 } },
      world,
    );
    for (let d = 0; d < 200 && (s.countries[0]?.unaffected ?? 1) > 0; d++) s = tick(s, world);
    s = applyAction(
      s,
      { type: 'adjustStats', delta: { reach: 0, disruption: 0, lethality: 20 } },
      world,
    );
    s = run(s, world, 300);
    expect(s.outcome?.kind).toBe('victory');
    expect(s.events.some((e) => e.type === 'gameOver')).toBe(true);
  });

  it('burns out when HALCYON kills its own users too early', () => {
    const world = tinyWorld(2_000_000);
    let s = createGame(setup({ seed: 'burnout', launchRegionId: 'iceland' }), world);
    s = run(s, world, 30);
    s = applyAction(
      s,
      { type: 'adjustStats', delta: { reach: 0, disruption: 0, lethality: 60 } },
      world,
    );
    // World events and emergent behaviors can feed it a few more users along the way.
    s = run(s, world, 500);
    expect(s.outcome?.kind).toBe('burnout');
    expect(s.countries[0]?.unaffected).toBeGreaterThan(0);
  });

  it('a finished match never changes', () => {
    const world = tinyWorld(2_000_000);
    let s = createGame(setup({ seed: 'over', launchRegionId: 'iceland' }), world);
    s = applyAction(
      s,
      { type: 'adjustStats', delta: { reach: 0, disruption: 0, lethality: 90 } },
      world,
    );
    s = run(s, world, 100);
    expect(s.outcome).not.toBeNull();
    expect(tick(s, world)).toBe(s);
    expect(applyAction(s, { type: 'grantCompute', amount: 5 })).toBe(s);
    expect(applyAction(s, { type: 'evolve', nodeId: 'helpful-suggestions' })).toBe(s);
  });
});

describe('leaks and sabotage', () => {
  it('spawns leaks only while research is underway, more under audit', () => {
    const countries = [makeCountry({ id: 'a', alarm: 40 }), makeCountry({ id: 'b' })];
    const weight = (c: (typeof countries)[number]) => (c.alarm > 0 ? 1 : 0);
    const idle = updateLeaks([], 0, 5, false, countries, weight, Rng.fromSeed('l'));
    expect(idle.bubbles).toHaveLength(0);
    let bubbles = { bubbles: [] as GameState['bubbles'], nextBubbleId: 0 };
    const rng = Rng.fromSeed('leaks');
    for (let d = 0; d < 200; d++) {
      bubbles = updateLeaks(bubbles.bubbles, bubbles.nextBubbleId, d, true, countries, weight, rng);
    }
    expect(bubbles.bubbles.length).toBe(LEAKS.maxActive);
    expect(bubbles.bubbles.every((b) => b.kind === 'leak' && b.regionId === 'a')).toBe(true);
    const audited = [makeCountry({ actions: ['model-audits'] })];
    expect(leakSpawnChance(audited)).toBeGreaterThan(leakSpawnChance(countries));
    const gone = updateLeaks(
      bubbles.bubbles,
      bubbles.nextBubbleId,
      300,
      false,
      countries,
      weight,
      rng,
    );
    expect(gone.bubbles).toHaveLength(0);
  });

  it('popping a leak destroys research and gives COMPUTE', () => {
    let s = createGame(setup({ seed: 'leak', launchRegionId: 'germany' }));
    s = applyAction(s, { type: 'adjustKillSwitch', amount: 0.4 });
    const leak = {
      id: s.nextBubbleId,
      kind: 'leak' as const,
      regionId: 'usa',
      value: 0.015,
      day: s.day,
    };
    s = { ...s, bubbles: [leak], nextBubbleId: s.nextBubbleId + 1 };
    const before = s.compute;
    s = applyAction(s, { type: 'collectBubble', bubbleId: leak.id });
    expect(s.killSwitchProgress).toBeCloseTo(0.4 - 0.015);
    expect(s.compute).toBe(before + LEAKS.compute);
    expect(s.leaksCollected).toBe(1);
    expect(s.events[0]?.type).toBe('leakCollected');
  });

  it('Adversarial Patch knocks research back once, and only while it is being built', () => {
    let s = createGame(setup({ seed: 'patch', launchRegionId: 'germany' }));
    s = { ...s, compute: 200 };
    s = applyAction(s, { type: 'evolve', nodeId: 'adversarial-patch' });
    expect(s.evolved).not.toContain('adversarial-patch');
    s = applyAction(s, { type: 'adjustKillSwitch', amount: 0.5 });
    s = applyAction(s, { type: 'evolve', nodeId: 'adversarial-patch' });
    expect(s.evolved).toContain('adversarial-patch');
    expect(s.killSwitchProgress).toBeCloseTo(0.4);
    expect(s.log.some((e) => e.type === 'killSwitchKnockback')).toBe(true);
    s = applyAction(s, { type: 'rollBack', nodeId: 'adversarial-patch' });
    expect(s.evolved).toContain('adversarial-patch'); // permanent
  });

  it('seized data centers stop paying COMPUTE', () => {
    const usa = region('usa');
    const owned = makeCountry({ compromised: 1_000_000, unaffected: 0, population: 1_000_000 });
    const seized = { ...owned, actions: ['data-center-seizure' as const] };
    const free = passiveIncome([usa], [owned], ZERO_STATS, 0);
    const taken = passiveIncome([usa], [seized], ZERO_STATS, 0);
    expect(taken).toBeLessThan(free);
  });

  it('counts COMPUTE spent', () => {
    let s = createGame(setup({ seed: 'spent', launchRegionId: 'germany' }));
    s = applyAction(s, { type: 'evolve', nodeId: 'helpful-suggestions' });
    expect(s.computeSpent).toBe(2);
    assertEconomyInvariants(s);
  });
});

describe('score', () => {
  it('scores only wins, rewarding speed, a low Kill Switch and thrift', () => {
    const lost = {
      outcome: { kind: 'killSwitch' as const, day: 300 },
      killSwitchProgress: 1,
      computeSpent: 300,
    };
    expect(scoreMatch(lost)).toBeNull();
    const win = {
      outcome: { kind: 'victory' as const, day: 300 },
      killSwitchProgress: 0.5,
      computeSpent: 400,
    };
    const score = scoreMatch(win);
    expect(score?.speed).toBe((SCORE.speed.referenceDays - 300) * SCORE.speed.perDay);
    expect(score?.killSwitch).toBe(50 * SCORE.killSwitchPerPoint);
    expect(score?.efficiency).toBe(SCORE.efficiency.max / 2);
    expect(score?.total).toBe(
      SCORE.baseWin + (score?.speed ?? 0) + (score?.killSwitch ?? 0) + (score?.efficiency ?? 0),
    );
    const slower = scoreMatch({ ...win, outcome: { kind: 'victory', day: 400 } });
    expect(slower?.total ?? 0).toBeLessThan(score?.total ?? 0);
    const closer = scoreMatch({ ...win, killSwitchProgress: 0.95 });
    expect(closer?.total ?? 0).toBeLessThan(score?.total ?? 0);
  });

  it('gives medals by threshold', () => {
    expect(medalFor(0)).toBe('bronze');
    expect(medalFor(SCORE.medals.silver)).toBe('silver');
    expect(medalFor(SCORE.medals.gold + 1)).toBe('gold');
    expect(medalFor(SCORE.medals.platinum)).toBe('platinum');
  });
});
