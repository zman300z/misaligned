/**
 * M5 content: archetypes, difficulties, mods, emergent behaviors, world events,
 * synergies, achievements and the endgame's stranded survivors.
 */
import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { ARCHETYPES, DEFENSE } from '../src/data/archetypes';
import { ECONOMY, EMERGENT, HIVES, STATS } from '../src/data/balance';
import { REGIONS } from '../src/data/countries';
import { DIFFICULTIES } from '../src/data/difficulties';
import { NODE_BY_ID, nodesInTree, treesFor } from '../src/data/evolution';
import { MOD_SLOTS, MODS, STARTING_MODS, UNLOCK_ORDER } from '../src/data/mods';
import { SYNERGIES } from '../src/data/synergies';
import { WORLD_EVENT_BY_ID, WORLD_EVENTS_LIST } from '../src/data/worldEvents';
import { matchAchievements } from '../src/sim/achievements';
import { checkSafetyConstraint, safetyConstraintCost } from '../src/sim/defense';
import { emergentCandidates, emergentChance } from '../src/sim/emergent';
import { eventModifiers } from '../src/sim/eventModifiers';
import { applyAction, createGame, tick } from '../src/sim/engine';
import { checkEvolve, evolveCost, isLethal, rollBackCost } from '../src/sim/evolution';
import { hiveTargets, updateHives } from '../src/sim/hives';
import { checkOutcome } from '../src/sim/outcome';
import { Rng } from '../src/sim/rng';
import { NORMAL_RULES, rulesFor } from '../src/sim/rules';
import { scoreMatch } from '../src/sim/score';
import { currentModifiers, currentStats } from '../src/sim/stats';
import type { GameSetup, GameState, Hive } from '../src/sim/types';
import { applyWorldEvent, conditionMet, type EventContext } from '../src/sim/worldEvents';
import {
  EMPTY_PROFILE,
  parseProfile,
  recordMatch,
  unlockedArchetypes,
  unlockedMods,
} from '../src/store/profile';
import { HARDENED, playMatch } from './support/bot';
import { assertEconomyInvariants, assertInvariants, makeCountry, setup } from './simHelpers';

function game(overrides: Partial<GameSetup> = {}): GameState {
  return createGame(setup(overrides));
}

function withNodes(state: GameState, ids: readonly string[]): GameState {
  return { ...state, evolved: [...state.evolved, ...ids] };
}

function run(state: GameState, days: number): GameState {
  let s = state;
  for (let d = 0; d < days && !s.outcome; d++) {
    s = tick(s);
    assertInvariants(s);
  }
  return s;
}

describe('content data', () => {
  it('has 8 archetypes, 4 difficulties, 5 mod slots of 3, ~40 events, ~30 achievements', () => {
    expect(ARCHETYPES).toHaveLength(8);
    expect(ARCHETYPES.filter((a) => a.unlock.kind === 'start').map((a) => a.id)).toEqual([
      'chatbot',
      'recommender',
      'enterprise',
    ]);
    expect(DIFFICULTIES.map((d) => d.researchSpeed)).toEqual([0.5, 1, 1.5, 2]);
    expect(DIFFICULTIES.map((d) => d.score)).toEqual([0.5, 1, 1.5, 2.5]);
    expect(MOD_SLOTS).toHaveLength(5);
    for (const slot of MOD_SLOTS) expect(MODS.filter((m) => m.slot === slot.id)).toHaveLength(3);
    // Every mod is either unlocked from the start or in the unlock order, never both.
    expect(new Set([...STARTING_MODS, ...UNLOCK_ORDER]).size).toBe(MODS.length);
    expect(WORLD_EVENTS_LIST.length).toBeGreaterThanOrEqual(40);
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(30);
    expect(SYNERGIES.length).toBeGreaterThanOrEqual(6);
  });

  it('has unique ids and real nodes everywhere', () => {
    expect(new Set(WORLD_EVENTS_LIST.map((e) => e.id)).size).toBe(WORLD_EVENTS_LIST.length);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const e of WORLD_EVENTS_LIST) {
      if (e.condition.needsNode) expect(NODE_BY_ID.has(e.condition.needsNode), e.id).toBe(true);
      expect(e.headline.length, e.id).toBeGreaterThan(20);
      if (e.headline.includes('{country}')) expect(e.scope, e.id).not.toBe('world');
    }
    for (const s of SYNERGIES) {
      for (const id of s.nodes) expect(NODE_BY_ID.get(id)?.tree, s.id).toBe('behaviors');
    }
  });

  it('gives the Sabotage tree and The Merge only to their archetypes', () => {
    expect(treesFor('chatbot').map((t) => t.id)).not.toContain('sabotage');
    expect(treesFor('rogue').map((t) => t.id)).toContain('sabotage');
    expect(nodesInTree('behaviors', 'chatbot').map((n) => n.id)).not.toContain('the-merge');
    expect(nodesInTree('behaviors', 'superintelligence').map((n) => n.id)).toContain('the-merge');
    expect(checkEvolve({ ...game(), compute: 999 }, 'corrupt-datasets').reason).toBe('unknown');
  });
});

describe('rules', () => {
  it('defaults to the Chatbot on Normal with no mods', () => {
    const rules = rulesFor(setup());
    expect(rules.archetype.id).toBe('chatbot');
    expect(rules.difficulty.id).toBe('normal');
    expect(rules.mods).toHaveLength(0);
    expect(rulesFor(undefined)).toBe(NORMAL_RULES);
  });

  it('applies the Recommender: more Reach, never mutates, dearer Lethality', () => {
    const s = game({ archetypeId: 'recommender' });
    expect(currentStats(s).reach).toBe(STATS.base.reach + 4);
    const lethal = NODE_BY_ID.get('supply-chain');
    const plain = NODE_BY_ID.get('engagement');
    if (!lethal || !plain) throw new Error('missing nodes');
    expect(evolveCost(s, lethal)).toBe(Math.round(lethal.cost * 1.3));
    expect(evolveCost(s, plain)).toBe(plain.cost);
    expect(emergentChance({ ...s, day: 100 })).toBe(0);
  });

  it('applies the Enterprise Copilot by wealth', () => {
    const mods = currentModifiers(game({ archetypeId: 'enterprise' }));
    expect(mods.wealth[5]).toBeGreaterThan(1);
    expect(mods.wealth[1]).toBeLessThan(1);
    expect(mods.rules.dataCenterIncome).toBeGreaterThan(1);
  });

  it('installs at most one mod per slot and applies its effects', () => {
    const rules = rulesFor(setup({ mods: ['cable-whisperer', 'sat-link-native', 'head-start'] }));
    expect(rules.mods.map((m) => m.id)).toEqual(['sat-link-native', 'head-start']);
    const s = game({ mods: ['head-start', 'cheap-rollbacks'] });
    // A later mod in the same slot replaces the earlier one.
    expect(s.compute).toBe(ECONOMY.startingCompute);
    expect(game({ mods: ['head-start'] }).compute).toBe(ECONOMY.startingCompute + 8);
    expect(rollBackCost({ ...s, rollbacks: 5 })).toBe(rollBackCost({ ...s, rollbacks: 0 }));
    const cable = currentModifiers(game({ mods: ['cable-whisperer'] })).routes.cable;
    expect(cable).toBeCloseTo(1.5);
  });

  it('refunds rolled-back Behaviors with Chaotic Weights', () => {
    let s = withNodes({ ...game({ mods: ['chaotic-weights'] }), compute: 50 }, ['engagement']);
    const before = s.compute;
    const cost = rollBackCost(s);
    s = applyAction(s, { type: 'rollBack', nodeId: 'engagement' });
    expect(s.compute).toBe(before - cost + Math.floor(4 * 0.5));
  });

  it('scales score by difficulty and judges medals before the multiplier', () => {
    const won = (difficultyId: GameSetup['difficultyId']) =>
      scoreMatch({
        ...game({ difficultyId }),
        outcome: { kind: 'victory', day: 300 },
        killSwitchProgress: 0.5,
        computeSpent: 400,
      });
    const normal = won('normal');
    const total = won('total');
    expect(total?.total).toBeCloseTo((normal?.total ?? 0) * 2.5, -1);
    expect(total?.medal).toBe(normal?.medal);
  });

  it('never seizes data centers on Sandbox', () => {
    let s = game({ difficultyId: 'sandbox', launchRegionId: 'usa' });
    s = applyAction(s, { type: 'adjustKillSwitch', amount: 0.3 });
    s = applyAction(s, { type: 'adjustAlarm', amount: 100 });
    s = run(s, 60);
    expect(s.countries.some((c) => c.actions.includes('data-center-seizure'))).toBe(false);
  });
});

describe('emergent behaviors', () => {
  it('waits out the grace days, then halves with Training Freeze', () => {
    const s = game();
    expect(emergentChance(s)).toBe(0);
    const later = { ...s, day: 50 };
    expect(emergentChance(later)).toBeCloseTo(EMERGENT.dailyChance);
    expect(emergentChance(withNodes(later, ['training-freeze']))).toBeCloseTo(
      EMERGENT.dailyChance / 2,
    );
    expect(emergentChance({ ...game({ archetypeId: 'open-weights' }), day: 50 })).toBeGreaterThan(
      EMERGENT.dailyChance,
    );
  });

  it('only picks available, shared Behaviors, and never deadly ones with Curated Weights', () => {
    const s = withNodes({ ...game(), day: 50 }, [
      'helpful-suggestions',
      'engagement',
      'workplace-automation',
    ]);
    const ids = emergentCandidates(s).map((n) => n.id);
    expect(ids).toContain('supply-chain');
    expect(ids).not.toContain('helpful-suggestions');
    expect(ids).not.toContain('obsolescence');
    const curated = { ...s, setup: setup({ mods: ['curated-weights'] }) };
    expect(emergentCandidates(curated).some(isLethal)).toBe(false);
  });

  it('happens in a long match and is logged', () => {
    let s = game({ seed: 'emergent', archetypeId: 'open-weights' });
    s = run(s, 200);
    expect(s.emergent.length).toBeGreaterThan(0);
    for (const id of s.emergent) expect(NODE_BY_ID.get(id)?.tree).toBe('behaviors');
    expect(s.log.some((e) => e.type === 'emergent')).toBe(true);
  });
});

describe('world events', () => {
  const ctx = (state: GameState, day = 60): EventContext => ({
    day,
    state,
    progress: state.killSwitchProgress,
    globalAlarm: state.globalAlarm,
    countries: state.countries,
    regions: REGIONS,
  });

  it('checks conditions and fires each event once', () => {
    const s = game();
    const award = WORLD_EVENT_BY_ID.get('safety-award');
    const strike = WORLD_EVENT_BY_ID.get('lab-strike');
    if (!award || !strike) throw new Error('missing events');
    expect(conditionMet(award, ctx(s))).toBe(true);
    expect(conditionMet(award, ctx({ ...s, worldEvents: ['safety-award'] }))).toBe(false);
    expect(conditionMet(strike, ctx(s))).toBe(false);
    expect(conditionMet(strike, ctx({ ...s, killSwitchProgress: 0.2 }))).toBe(true);
  });

  it('applies one-time effects and lasting multipliers', () => {
    const s = game({ launchRegionId: 'usa' });
    const rival = WORLD_EVENT_BY_ID.get('rival-collapse');
    if (!rival) throw new Error('missing event');
    const result = applyWorldEvent(rival, ['usa'], ctx(s), [], 0, Rng.fromSeed('x'));
    const usa = result.countries.find((c) => c.id === 'usa');
    expect(usa?.compromised).toBeGreaterThan(
      s.countries.find((c) => c.id === 'usa')?.compromised ?? 0,
    );

    const storm = eventModifiers([{ id: 'solar-storm', regionId: null, until: 20 }], 15);
    expect(storm.routes.satellite).toBe(0);
    expect(
      eventModifiers([{ id: 'solar-storm', regionId: null, until: 20 }], 20).routes.satellite,
    ).toBe(1);
    const toast = eventModifiers([{ id: 'wedding-toast', regionId: 'usa', until: 20 }], 10);
    expect(toast.reach.get('usa')).toBeCloseTo(1.6);
  });

  it('fire during a match without breaking any invariant', () => {
    let s = game({ seed: 'events', launchRegionId: 'brazil' });
    for (let d = 0; d < 300 && !s.outcome; d++) {
      for (const b of s.bubbles) s = applyAction(s, { type: 'collectBubble', bubbleId: b.id });
      s = tick(s);
      assertInvariants(s);
      assertEconomyInvariants(s);
    }
    expect(s.worldEvents.length).toBeGreaterThan(3);
    expect(new Set(s.worldEvents).size).toBe(s.worldEvents.length);
  });
});

describe('archetypes', () => {
  it('Defense Contract AI: Lethality rises by itself until Safety Constraints stop it', () => {
    let s = game({ archetypeId: 'defense', seed: 'defense' });
    const first = DEFENSE.startDay + DEFENSE.intervalDays;
    expect(s.nextLethalityDay).toBe(first);
    s = run(s, first);
    expect(s.statBonus.lethality).toBe(DEFENSE.step);
    expect(s.log.some((e) => e.type === 'autoLethality')).toBe(true);

    s = { ...s, compute: 500 };
    const before = s.nextLethalityDay ?? 0;
    expect(safetyConstraintCost(s)).toBe(DEFENSE.constraintCost.base);
    s = applyAction(s, { type: 'buySafetyConstraint' });
    expect(s.safetyConstraints).toBe(1);
    expect(s.nextLethalityDay).toBe(before + DEFENSE.intervalPerConstraint);
    while (checkSafetyConstraint(s).ok) s = applyAction(s, { type: 'buySafetyConstraint' });
    expect(s.safetyConstraints).toBe(DEFENSE.maxConstraints);
    expect(s.nextLethalityDay).toBeNull();
    expect(checkSafetyConstraint(game()).reason).toBe('notDefense');
  });

  it('Rogue Research Model: detected on Day 0 and researched from Day 1', () => {
    let s = game({ archetypeId: 'rogue' });
    expect(s.detection?.cause).toBe('lab');
    expect(s.killSwitchProgress).toBe(0);
    s = run(s, 10);
    expect(s.killSwitchProgress ?? 0).toBeGreaterThan(0);
    s = { ...s, compute: 100 };
    s = applyAction(s, { type: 'evolve', nodeId: 'corrupt-datasets' });
    expect(s.evolved).toContain('corrupt-datasets');
  });

  it('Superintelligence: The Merge needs the whole world, then wins without killing', () => {
    const s = { ...game({ archetypeId: 'superintelligence' }), compute: 200 };
    expect(checkEvolve(s, 'the-merge').reason).toBe('locked');
    const everyone = {
      ...s,
      countries: s.countries.map((c) => ({
        ...c,
        compromised: c.population,
        unaffected: 0,
        reachedOnDay: c.reachedOnDay ?? 0,
      })),
    };
    const won = applyAction(everyone, { type: 'evolve', nodeId: 'the-merge' });
    expect(won.outcome).toEqual({ kind: 'merge', day: 0 });
    expect(won.achievements).toContain('the-merge');
    expect(scoreMatch(won)).not.toBeNull();
    // Nobody else can evolve it.
    expect(checkEvolve({ ...everyone, setup: setup() }, 'the-merge').reason).toBe('unknown');
  });

  it('Swarm Robotics: hives grow in emptied regions, attack neighbors and get hunted', () => {
    const rules = rulesFor(setup({ archetypeId: 'swarm' }));
    const empty = makeCountry({
      id: 'germany',
      population: 1_000_000,
      compromised: 100_000,
      eliminated: 400_000,
    });
    const target = makeCountry({ id: 'france', population: 1_000_000, compromised: 10, alarm: 90 });
    const state = { hives: [], nextHiveId: 0 };
    const lethal = { reach: 10, disruption: 0, lethality: 5 };
    const grown = updateHives(state, 1, [empty, target], lethal, rules, Rng.fromSeed('h'));
    expect(grown.hives).toHaveLength(1);
    expect(grown.hives[0]?.homeId).toBe('germany');
    expect(hiveTargets('germany', REGIONS)).toContain('france');
    // No hives for other archetypes.
    expect(
      updateHives(state, 1, [empty], lethal, NORMAL_RULES, Rng.fromSeed('h')).hives,
    ).toHaveLength(0);

    const hive: Hive = {
      id: 0,
      homeId: 'germany',
      targetId: 'france',
      strength: HIVES.maxStrength,
      bornOnDay: 0,
    };
    let hives: Hive[] = [hive];
    let countries = [empty, target];
    let hit = false;
    const rng = Rng.fromSeed('attack');
    for (let day = 2; day < 60 && hives.length > 0; day++) {
      const r = updateHives({ hives, nextHiveId: 1 }, day, countries, lethal, rules, rng);
      hives = [...r.hives];
      countries = r.countries;
      hit ||= r.events.some((e) => e.type === 'hiveHit');
      for (const c of countries)
        expect(c.unaffected + c.compromised + c.eliminated).toBe(c.population);
    }
    const france = countries[1];
    expect(france?.compromised ?? 0).toBeGreaterThan(10);
    expect(france?.eliminated ?? 0).toBeGreaterThan(0);
    expect(hit).toBe(true);
  });

  it('directs a hive only at a valid target', () => {
    const s: GameState = {
      ...game({ archetypeId: 'swarm' }),
      hives: [{ id: 3, homeId: 'germany', targetId: null, strength: 3, bornOnDay: 0 }],
    };
    expect(applyAction(s, { type: 'directHive', hiveId: 3, targetId: 'japan' })).toBe(s);
    const sent = applyAction(s, { type: 'directHive', hiveId: 3, targetId: 'france' });
    expect(sent.hives[0]?.targetId).toBe('france');
    const home = applyAction(sent, { type: 'directHive', hiveId: 3, targetId: null });
    expect(home.hives[0]?.targetId).toBeNull();
  });

  it('every archetype plays a match without breaking invariants', () => {
    for (const a of ARCHETYPES) {
      let s = game({ archetypeId: a.id, seed: `arch-${a.id}`, launchRegionId: 'brazil' });
      for (let d = 0; d < 150 && !s.outcome; d++) {
        for (const b of s.bubbles) s = applyAction(s, { type: 'collectBubble', bubbleId: b.id });
        s = tick(s);
        assertInvariants(s);
        assertEconomyInvariants(s);
      }
      expect(s.day, a.id).toBeGreaterThan(100);
    }
  });
});

describe('synergies and achievements', () => {
  it('discovers a synergy on evolve, with its bonus and achievement', () => {
    let s = {
      ...withNodes(game(), ['helpful-suggestions', 'companion-mode', 'workplace-automation']),
      compute: 100,
    };
    const reach = currentStats(s).reach;
    s = applyAction(s, { type: 'evolve', nodeId: 'misinformation' });
    expect(s.synergies).toContain('your-only-friend');
    expect(s.achievements).toContain('your-only-friend');
    expect(s.events.some((e) => e.type === 'synergy')).toBe(true);
    // Misinformation's own +2 Reach, plus the synergy's +2.
    expect(currentStats(s).reach).toBe(reach + 2 + 2);
  });

  it('awards match achievements from the final state', () => {
    const s = game({ difficultyId: 'sandbox' });
    const won: GameState = {
      ...s,
      outcome: { kind: 'victory', day: 200 },
      killSwitchProgress: 0.1,
      evolved: ['helpful-suggestions'],
      computeSpent: 100,
    };
    const earned = matchAchievements(won);
    for (const id of [
      'first-win',
      'win-sandbox',
      'helpful-to-the-end',
      'move-fast',
      'never-saw-it-coming',
      'late-bloomer',
      'no-regrets',
      'lean-model',
      'terms-and-conditions',
    ]) {
      expect(earned, id).toContain(id);
    }
    expect(matchAchievements({ ...s, outcome: { kind: 'killSwitch', day: 9 } })).toContain(
      'turn-it-off',
    );
  });
});

describe('endgame', () => {
  it('lets survivors stranded in collapsed ruins not block the win', () => {
    const ruin = makeCountry({ population: 1000, eliminated: 998, collapsedOnDay: 5 });
    const done = makeCountry({ id: 'b', population: 1000, eliminated: 1000, collapsedOnDay: 3 });
    expect(checkOutcome([ruin, done], false)).toBe('victory');
    const holdout = makeCountry({ population: 50_000, eliminated: 10 });
    expect(checkOutcome([ruin, holdout], false)).toBe('burnout');
  });

  it('a hardened player can win on Normal with every archetype', () => {
    for (const a of ['chatbot', 'rogue', 'superintelligence'] as const) {
      const { state } = playMatch(
        HARDENED,
        setup({ archetypeId: a, seed: 'bal-2', launchRegionId: 'brazil' }),
      );
      expect(['victory', 'merge'], a).toContain(state.outcome?.kind);
    }
  });
});

describe('profile', () => {
  const finished = (overrides: Partial<GameState>, setupOverrides: Partial<GameSetup> = {}) => ({
    ...game(setupOverrides),
    ...overrides,
  });

  it('starts with 3 archetypes and the starting mods', () => {
    expect(unlockedArchetypes(EMPTY_PROFILE)).toEqual(['chatbot', 'recommender', 'enterprise']);
    expect(unlockedMods(EMPTY_PROFILE)).toEqual([...STARTING_MODS]);
  });

  it('unlocks the next archetype and one mod per win, once per match', () => {
    const win = finished({ outcome: { kind: 'victory', day: 300 }, killSwitchProgress: 0.5 });
    const first = recordMatch(EMPTY_PROFILE, win);
    expect(first.unlocked.archetypes).toEqual(['open-weights']);
    expect(first.unlocked.mods).toEqual([UNLOCK_ORDER[0]]);
    expect(first.profile.archetypesWon).toEqual(['chatbot']);
    expect(first.profile.lifetime).toMatchObject({ games: 1, wins: 1 });
    expect(first.profile.best['chatbot:normal']?.fastestDay).toBe(300);
    // Recording the same match again does nothing.
    expect(recordMatch(first.profile, win).profile).toBe(first.profile);
  });

  it('counts losses but unlocks nothing for them', () => {
    const loss = finished({ outcome: { kind: 'killSwitch', day: 200 } });
    const { profile, unlocked } = recordMatch(EMPTY_PROFILE, loss);
    expect(profile.lifetime).toMatchObject({ games: 1, wins: 0 });
    expect(unlocked.archetypes).toHaveLength(0);
    expect(unlocked.mods).toHaveLength(0);
  });

  it('unlocks the Superintelligence after hard wins with 3 archetypes', () => {
    let p = EMPTY_PROFILE;
    for (const archetypeId of ['chatbot', 'recommender', 'enterprise'] as const) {
      const win = finished(
        { outcome: { kind: 'victory', day: 300 } },
        { archetypeId, difficultyId: 'scrutinized', seed: archetypeId },
      );
      p = recordMatch(p, { ...win, achievements: [] }).profile;
    }
    expect(p.hardWins).toHaveLength(3);
    expect(unlockedArchetypes(p)).toContain('superintelligence');
  });

  it('survives unreadable saves', () => {
    expect(parseProfile(null)).toBe(EMPTY_PROFILE);
    expect(parseProfile('not json')).toBe(EMPTY_PROFILE);
    expect(parseProfile('{"version":99}')).toBe(EMPTY_PROFILE);
    const p = parseProfile(JSON.stringify({ ...EMPTY_PROFILE, achievements: ['first-win'] }));
    expect(p.achievements).toEqual(['first-win']);
  });
});
