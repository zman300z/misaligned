import { describe, expect, it } from 'vitest';
import { ALARM, COLLAPSE, DETECTION, RESPONSE } from '../src/data/balance';
import { REGION_BY_ID, REGIONS, type RegionDef } from '../src/data/countries';
import { GOV_ACTIONS, LOCAL_ACTIONS, govAction } from '../src/data/govActions';
import {
  alarmTarget,
  detectionCause,
  footprint,
  globalAlarmLevel,
  stepAlarm,
  updateLocalAlarms,
} from '../src/sim/alarm';
import { shouldCollapse } from '../src/sim/collapse';
import { rollCrossings } from '../src/sim/crossing';
import { applyAction, createGame, tick } from '../src/sim/engine';
import { Rng } from '../src/sim/rng';
import {
  actionChance,
  empTarget,
  nextLocalAction,
  refreshResponse,
  responseEffects,
  takeGlobalActions,
} from '../src/sim/response';
import { currentModifiers, NEUTRAL_MODIFIERS, ZERO_STATS } from '../src/sim/stats';
import type { CountryState, GameState } from '../src/sim/types';
import { assertInvariants, makeCountry, setup } from './simHelpers';

function region(id: string): RegionDef {
  const r = REGION_BY_ID[id];
  if (!r) throw new Error(`no region ${id}`);
  return r;
}

function runUntil(state: GameState, done: (s: GameState) => boolean, maxDays = 400): GameState {
  let s = state;
  for (let d = 0; d < maxDays && !done(s) && !s.outcome; d++) {
    s = tick(s);
    assertInvariants(s);
  }
  return s;
}

const ctx = { globalAlarm: 0, killSwitchProgress: null };

describe('alarm', () => {
  const germany = region('germany');

  it('stays at zero where HALCYON has never been', () => {
    const country = makeCountry({ population: 1000 });
    expect(footprint(country)).toBe(0);
    const stats = { reach: 50, disruption: 50, lethality: 50 };
    expect(alarmTarget(germany, country, stats, NEUTRAL_MODIFIERS)).toBe(0);
  });

  it('rises with presence, Disruption and Lethality', () => {
    const country = makeCountry({ population: 1000, compromised: 500 });
    const quiet = alarmTarget(germany, country, ZERO_STATS, NEUTRAL_MODIFIERS);
    const disruptive = alarmTarget(
      germany,
      country,
      { ...ZERO_STATS, disruption: 10 },
      NEUTRAL_MODIFIERS,
    );
    const lethal = alarmTarget(
      germany,
      country,
      { ...ZERO_STATS, disruption: 10, lethality: 10 },
      NEUTRAL_MODIFIERS,
    );
    expect(quiet).toBeCloseTo(ALARM.presence * 0.5);
    expect(disruptive).toBeGreaterThan(quiet);
    expect(lethal).toBeGreaterThan(disruptive);
  });

  it('counts eliminated people and never passes the maximum', () => {
    const country = makeCountry({ population: 1000, compromised: 100, eliminated: 300 });
    const target = alarmTarget(germany, country, ZERO_STATS, NEUTRAL_MODIFIERS);
    expect(target).toBeGreaterThan(ALARM.eliminated * 0.3);
    const extreme = { reach: 0, disruption: 999, lethality: 999 };
    expect(alarmTarget(germany, country, extreme, NEUTRAL_MODIFIERS)).toBe(ALARM.max);
  });

  it('is calmer in lightly regulated regions and with Alignment Mimicry', () => {
    const country = makeCountry({ population: 1000, compromised: 500 });
    const stats = { ...ZERO_STATS, disruption: 20 };
    const strict = { ...germany, regulation: 0.9 };
    const lax = { ...germany, regulation: 0.1 };
    expect(alarmTarget(lax, country, stats, NEUTRAL_MODIFIERS)).toBeLessThan(
      alarmTarget(strict, country, stats, NEUTRAL_MODIFIERS),
    );
    const mimicry = { ...NEUTRAL_MODIFIERS, disruptionAlarm: 0.6 };
    expect(alarmTarget(strict, country, stats, mimicry)).toBeLessThan(
      alarmTarget(strict, country, stats, NEUTRAL_MODIFIERS),
    );
  });

  it('rises quickly and falls slowly', () => {
    const up = stepAlarm(0, 50) - 0;
    const down = 50 - stepAlarm(50, 0);
    expect(up).toBeCloseTo(50 * ALARM.riseRate);
    expect(down).toBeCloseTo(50 * ALARM.fallRate);
    expect(up).toBeGreaterThan(down);
    expect(stepAlarm(100, 500)).toBe(ALARM.max);
  });

  it('spills over from alarmed neighbors and from global alarm', () => {
    const regions = [region('france'), region('germany')];
    const countries = [
      makeCountry({ id: 'france', alarm: 80 }),
      makeCountry({ id: 'germany', alarm: 0 }),
    ];
    const next = updateLocalAlarms(regions, countries, ZERO_STATS, NEUTRAL_MODIFIERS, 0);
    const germanyAlarm = next[1]?.alarm ?? 0;
    expect(germanyAlarm).toBeCloseTo(ALARM.neighborShare * 80 * ALARM.riseRate);

    const lonely = [makeCountry({ id: 'germany', alarm: 0 })];
    const global = updateLocalAlarms(
      [region('germany')],
      lonely,
      ZERO_STATS,
      NEUTRAL_MODIFIERS,
      50,
    );
    expect(global[0]?.alarm).toBeCloseTo(ALARM.globalShare * 50 * ALARM.riseRate);
  });

  it('weights global alarm by living people and wealth, plus spikes', () => {
    const regions = [region('usa'), region('nigeria')];
    const calm = [makeCountry({ alarm: 0 }), makeCountry({ alarm: 0 })];
    expect(globalAlarmLevel(regions, calm, 0)).toBe(0);
    expect(globalAlarmLevel(regions, calm, 7)).toBe(7);
    const richAlarmed = [makeCountry({ alarm: 50 }), makeCountry({ alarm: 0 })];
    const poorAlarmed = [makeCountry({ alarm: 0 }), makeCountry({ alarm: 50 })];
    expect(globalAlarmLevel(regions, richAlarmed, 0)).toBeGreaterThan(
      globalAlarmLevel(regions, poorAlarmed, 0),
    );
    const allGone = [
      makeCountry({ alarm: 90, compromised: 0, eliminated: 1_000_000 }),
      makeCountry({ alarm: 10 }),
    ];
    expect(globalAlarmLevel(regions, allGone, 0)).toBeCloseTo(10);
    const nobody = [
      makeCountry({ unaffected: 0, compromised: 0, eliminated: 1_000_000 }),
      makeCountry({ unaffected: 0, compromised: 0, eliminated: 1_000_000 }),
    ];
    expect(globalAlarmLevel(regions, nobody, 0, 64)).toBe(64);
  });
});

describe('detection', () => {
  it('fires on eliminations, Disruption or global alarm, in that order', () => {
    expect(detectionCause(0, ZERO_STATS, false)).toBeNull();
    expect(detectionCause(0, ZERO_STATS, true)).toBe('elimination');
    const disruptive = { ...ZERO_STATS, disruption: DETECTION.disruption };
    expect(detectionCause(0, disruptive, false)).toBe('disruption');
    expect(detectionCause(DETECTION.globalAlarm, ZERO_STATS, false)).toBe('alarm');
  });

  it('early lethality triggers detection and starts the Kill Switch', () => {
    let s = createGame(setup({ seed: 'early-kill', launchRegionId: 'india' }));
    s = runUntil(s, (x) => x.countries.some((c) => c.compromised > 2000), 120);
    expect(s.detection).toBeNull();
    s = applyAction(s, { type: 'adjustStats', delta: { reach: 0, disruption: 0, lethality: 3 } });
    s = runUntil(s, (x) => x.detection !== null, 30);
    expect(s.detection?.cause).toBe('elimination');
    expect(s.killSwitchProgress).toBe(0);
    expect(s.events.some((e) => e.type === 'detected')).toBe(true);
    expect(s.log.some((e) => e.type === 'detected')).toBe(true);
    expect(s.log.some((e) => e.type === 'firstElimination')).toBe(true);
    expect(s.globalAlarm).toBeGreaterThan(ALARM.spikes.firstElimination);
  });

  it('a quiet assistant goes unnoticed', () => {
    let s = createGame(setup({ seed: 'quiet', launchRegionId: 'germany' }));
    s = runUntil(s, () => false, 120);
    expect(s.detection).toBeNull();
    expect(s.killSwitchProgress).toBeNull();
    expect(s.globalAlarm).toBeLessThan(DETECTION.globalAlarm);
  });

  it('high Disruption gives HALCYON away without a single death', () => {
    let s = createGame(setup({ seed: 'loud', launchRegionId: 'germany' }));
    s = applyAction(s, {
      type: 'adjustStats',
      delta: { reach: 0, disruption: DETECTION.disruption, lethality: 0 },
    });
    s = tick(s);
    expect(s.detection?.cause).toBe('disruption');
    expect(s.killSwitchProgress).toBe(0);
  });
});

describe('government actions', () => {
  it('has every action from Section 8 with a headline', () => {
    expect(GOV_ACTIONS).toHaveLength(12);
    for (const a of GOV_ACTIONS) {
      expect(a.headline.length).toBeGreaterThan(10);
      expect(a.name.length).toBeGreaterThan(3);
    }
  });

  it('takes local actions in escalation order', () => {
    const usa = region('usa');
    const calm = makeCountry({ alarm: 0 });
    expect(nextLocalAction(usa, calm, ctx)).toBeNull();
    const worried = makeCountry({ alarm: 40 });
    expect(nextLocalAction(usa, worried, ctx)?.id).toBe('tos-review');
    const reviewed = makeCountry({ alarm: 40, actions: ['tos-review', 'model-audits'] });
    expect(nextLocalAction(usa, reviewed, ctx)?.id).toBe('app-ban');
  });

  it('only cuts cables where there is a cable hub, and seizes data centers once research exists', () => {
    const landlocked = { ...region('usa'), hasCableHub: false };
    const furious = makeCountry({
      alarm: 52,
      actions: ['tos-review', 'model-audits', 'app-ban', 'satellite-block'],
    });
    expect(nextLocalAction(landlocked, furious, ctx)).toBeNull();
    const research = { globalAlarm: 0, killSwitchProgress: 0.1 };
    expect(nextLocalAction(landlocked, furious, research)?.id).toBe('data-center-seizure');
  });

  it('combines reach penalties so they never pass 100%', () => {
    const country = makeCountry({ actions: ['tos-review', 'app-ban', 'return-to-analog'] });
    const e = responseEffects(country, NEUTRAL_MODIFIERS);
    const expected = 1 - (1 - 0.03) * (1 - 0.4) * (1 - 0.3);
    expect(e.reachPenalty).toBeCloseTo(expected);
    expect(e.reachPenalty).toBeLessThan(1);
  });

  it('lets Antivirus Evasion and Open Weights soften bans', () => {
    const banned = makeCountry({ actions: ['app-ban'] });
    const plain = responseEffects(banned, NEUTRAL_MODIFIERS).reachPenalty;
    const evasive = responseEffects(banned, { ...NEUTRAL_MODIFIERS, penaltyResist: 0.3 });
    const open = responseEffects(banned, { ...NEUTRAL_MODIFIERS, banBypass: 0.5 });
    expect(evasive.reachPenalty).toBeCloseTo(plain * 0.7);
    expect(open.reachPenalty).toBeCloseTo(plain * 0.5);
  });

  it('closes routes and slows eliminations', () => {
    const country = makeCountry({ actions: ['cables-cut', 'air-gap', 'martial-law'] });
    const e = responseEffects(country, NEUTRAL_MODIFIERS);
    expect(e.blocks).toEqual({ airGapped: true, cablesCut: true, satelliteBlocked: false });
    expect(e.lethalityPenalty).toBeCloseTo(govAction('martial-law').effects.lethalityPenalty ?? 0);
  });

  it('acts more often under strict regulation, less with Regulatory Capture', () => {
    const strict = { ...region('germany'), regulation: 0.9 };
    const lax = { ...region('germany'), regulation: 0.1 };
    expect(actionChance(strict, NEUTRAL_MODIFIERS)).toBeGreaterThan(
      actionChance(lax, NEUTRAL_MODIFIERS),
    );
    const captured = { ...NEUTRAL_MODIFIERS, regulationResist: 0.4 };
    expect(actionChance(strict, captured)).toBeLessThan(actionChance(strict, NEUTRAL_MODIFIERS));
  });

  it('fires in an alarmed match, and closed routes stop crossings', () => {
    let s = createGame(setup({ seed: 'gov', launchRegionId: 'germany' }));
    s = applyAction(s, { type: 'adjustAlarm', amount: 60 });
    s = runUntil(s, (x) => x.countries.some((c) => c.actions.includes('cables-cut')), 60);
    const events = s.log.filter((e) => e.type === 'govAction');
    expect(events.length).toBeGreaterThan(5);
    const cut = s.countries.find((c) => c.actions.includes('cables-cut'));
    expect(cut).toBeDefined();

    // Refreshing makes the block real; a cut region sends nothing over cables.
    const mods = currentModifiers(s);
    const refreshed = refreshResponse(s.countries, mods);
    const index = refreshed.findIndex((c) => c.id === cut?.id);
    const blocked = refreshed[index];
    expect(blocked?.blocks.cablesCut).toBe(true);
    const only = refreshed.map((c, i) =>
      i === index
        ? { ...c, compromised: 1000, unaffected: c.population - 1000 - c.eliminated }
        : { ...c, compromised: 0, unaffected: c.population - c.eliminated },
    );
    const withCables = { ...mods, routes: { ...mods.routes, cable: 50 } };
    const crossings = rollCrossings(REGIONS, only, withCables, Rng.fromSeed('cut'));
    expect(crossings.filter((c) => c.route === 'cable')).toHaveLength(0);
  });

  it('lets the air-gap bypass through a share of land crossings', () => {
    const regions = [region('france'), region('germany')];
    const gapped: CountryState[] = [
      makeCountry({
        id: 'france',
        population: 1000,
        compromised: 1000,
        blocks: { airGapped: true, cablesCut: false, satelliteBlocked: false },
      }),
      makeCountry({ id: 'germany', population: 1000 }),
    ];
    const strongLand = { ...NEUTRAL_MODIFIERS, routes: { land: 20, cable: 0, satellite: 0 } };
    const count = (mods: typeof NEUTRAL_MODIFIERS) => {
      let n = 0;
      const rng = Rng.fromSeed('gap');
      for (let i = 0; i < 300; i++) n += rollCrossings(regions, gapped, mods, rng).length;
      return n;
    };
    expect(count(strongLand)).toBe(0);
    expect(count({ ...strongLand, airGapBypass: 0.15 })).toBeGreaterThan(0);
  });

  it('takes each global action once, and the EMP hits the most compromised region', () => {
    const countries = [
      makeCountry({ id: 'a', compromised: 100 }),
      makeCountry({ id: 'b', compromised: 5000 }),
      makeCountry({ id: 'c', compromised: 9000, collapsedOnDay: 3 }),
    ];
    expect(empTarget(countries)?.id).toBe('b');
    const late = { globalAlarm: 95, killSwitchProgress: 0.6 };
    const first = takeGlobalActions(10, countries, [], late, Rng.fromSeed('emp'));
    expect(first.taken).toEqual(['safety-summit', 'treaty', 'emp']);
    const hit = first.countries.find((c) => c.id === 'b');
    expect(hit?.compromised).toBeLessThan(5000);
    expect((hit?.compromised ?? 0) + (hit?.unaffected ?? 0)).toBe(1_000_000);
    const again = takeGlobalActions(11, first.countries, first.taken, late, Rng.fromSeed('emp'));
    expect(again.events).toHaveLength(0);
  });

  it('checks each region every few days, staggered', () => {
    const local = LOCAL_ACTIONS.map((a) => a.id);
    expect(local).not.toContain('treaty');
    expect(RESPONSE.checkDays).toBeGreaterThan(1);
  });
});

describe('collapse', () => {
  it('happens once most of a region is gone', () => {
    const pop = 1_000_000;
    const mostlyGone = makeCountry({
      population: pop,
      eliminated: pop * COLLAPSE.eliminatedShare,
      compromised: 1000,
    });
    expect(shouldCollapse(mostlyGone)).toBe(true);
    expect(shouldCollapse(makeCountry({ population: pop, eliminated: 1000 }))).toBe(false);
    expect(shouldCollapse({ ...mostlyGone, collapsedOnDay: 4 })).toBe(false);
    const tiny = makeCountry({ population: 1500, eliminated: 600, compromised: 10 });
    expect(shouldCollapse(tiny)).toBe(true);
  });

  it('lifts every block and penalty', () => {
    const country = makeCountry({
      actions: ['app-ban', 'cables-cut', 'martial-law'],
      collapsedOnDay: 10,
    });
    const e = responseEffects(country, NEUTRAL_MODIFIERS);
    expect(e.reachPenalty).toBe(0);
    expect(e.lethalityPenalty).toBe(0);
    expect(e.blocks.cablesCut).toBe(false);
  });

  it('is logged with a spike in alarm', () => {
    const tiny: RegionDef[] = [{ ...region('iceland'), population: 20_000 }];
    let s = createGame(setup({ seed: 'collapse', launchRegionId: 'iceland' }), tiny);
    s = applyAction(
      s,
      { type: 'adjustStats', delta: { reach: 80, disruption: 0, lethality: 0 } },
      tiny,
    );
    for (let d = 0; d < 80 && (s.countries[0]?.unaffected ?? 0) > 0; d++) s = tick(s, tiny);
    s = applyAction(
      s,
      { type: 'adjustStats', delta: { reach: 0, disruption: 0, lethality: 30 } },
      tiny,
    );
    let collapsedDay: number | null = null;
    for (let d = 0; d < 200 && !s.outcome; d++) {
      s = tick(s, tiny);
      if (collapsedDay === null && s.countries[0]?.collapsedOnDay !== null) collapsedDay = s.day;
    }
    expect(collapsedDay).not.toBeNull();
    expect(s.log.some((e) => e.type === 'collapsed')).toBe(true);
  });
});
