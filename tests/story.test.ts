import { describe, expect, it } from 'vitest';

import { CHANNEL } from '../src/data/channel';
import { KILL_SWITCH, MEMO } from '../src/data/balance';
import { REGIONS } from '../src/data/countries';
import { ARTICLES, PRESS_PACING } from '../src/data/press';
import { ACT_CARDS, LAST_PROMPTS } from '../src/data/story';
import { applyAction, createGame, tick } from '../src/sim/engine';
import type { GameState } from '../src/sim/types';
import { useGameStore } from '../src/store/gameStore';
import { advanceStory, advisory } from '../src/story/advance';
import { actCardText, hasLastPrompt } from '../src/story/cards';
import { buildContext } from '../src/story/context';
import { expand, type Grammar } from '../src/story/grammar';
import { addTypos, plainText } from '../src/story/text';
import { HARDENED, LETHAL_EARLY, playMatch, STEALTH, type Strategy } from './support/bot';
import { setup } from './simHelpers';

function storyMatch(strategy: Strategy, seed: string, launchRegionId = 'germany') {
  return playMatch(strategy, setup({ seed, launchRegionId }), 2000, advanceStory).state;
}

// Three full matches with the story on, shared by the tests below.
const MATCHES = [
  storyMatch(STEALTH, 'story-stealth', 'germany'),
  storyMatch(HARDENED, 'story-hardened', 'usa'),
  storyMatch(LETHAL_EARLY, 'story-lethal', 'india'),
];

function allText(game: GameState): string[] {
  const out: string[] = [];
  for (const p of game.story.papers) {
    out.push(p.headline, p.subhead, p.byline, p.dateline, p.price, ...p.body, ...p.briefs);
    if (p.quote) out.push(p.quote.text, p.quote.who);
    if (p.ad) out.push(p.ad.title, p.ad.body);
    if (p.footer) out.push(p.footer);
  }
  for (const m of game.story.channel) out.push(m.text);
  return out;
}

describe('story grammar', () => {
  const game = createGame(setup());
  const ctx = buildContext(game, 'germany');

  it('expands rules and variables, and leaves unknown names alone', () => {
    const grammar: Grammar<typeof ctx> = {
      greet: ['Hello {name}', { t: 'Hi #who#', w: 0 }],
      who: ['there'],
    };
    const text = expand('#greet#! {missing}', { grammar, ctx, vars: { name: 'Ana' }, key: 'k' });
    expect(text).toBe('Hello Ana! {missing}');
  });

  it('skips choices whose condition is false', () => {
    const grammar: Grammar<typeof ctx> = {
      line: [
        { t: 'never', when: () => false },
        { t: 'always', when: (c) => c.day === 0 },
      ],
    };
    for (const key of ['a', 'b', 'c', 'd']) {
      expect(expand('#line#', { grammar, ctx, vars: {}, key })).toBe('always');
    }
  });

  it('stops at a rule that refers to itself', () => {
    const grammar: Grammar<typeof ctx> = { loop: ['and #loop#'] };
    const text = expand('#loop#', { grammar, ctx, vars: {}, key: 'loop' });
    expect(text.length).toBeLessThan(200);
  });

  it('typos spare short words and region links', () => {
    const text = 'The [[germany]] government considered everything carefully';
    const typo = addTypos(text, 'seed', 1);
    expect(typo).toContain('[[germany]]');
    expect(typo).toContain('The ');
    expect(typo).not.toBe(text);
    expect(plainText('In [[germany]] today', (id) => id.toUpperCase())).toBe('In GERMANY today');
  });
});

describe('the Press Room', () => {
  it('has 60+ article templates', () => {
    expect(ARTICLES.length).toBeGreaterThanOrEqual(60);
  });

  it.each(MATCHES.map((m) => [m.setup.seed, m] as const))(
    '%s prints 25 to 42 papers with no repeated headline',
    (_, game) => {
      const papers = game.story.papers;
      expect(papers.length).toBeGreaterThanOrEqual(25);
      expect(papers.length).toBeLessThanOrEqual(42);
      expect(new Set(papers.map((p) => p.headline)).size).toBe(papers.length);
      expect(papers[0]?.topic).toBe('launch');
      expect(papers[papers.length - 1]?.topic).toBe('end');
      // Never more than the daily cap, except for key papers.
      const byDay = new Map<number, number>();
      for (const p of papers) byDay.set(p.day, (byDay.get(p.day) ?? 0) + 1);
      for (const n of byDay.values()) expect(n).toBeLessThanOrEqual(PRESS_PACING.perDay + 3);
    },
  );

  it('fills every placeholder with real match data', () => {
    for (const game of MATCHES) {
      for (const text of allText(game)) {
        expect(text).not.toMatch(/\{[a-zA-Z]+\}/);
        expect(text).not.toMatch(/#[a-zA-Z]+#/);
        expect(text).not.toMatch(/undefined|NaN/);
      }
      expect(game.story.papers.some((p) => p.body.join(' ').includes(game.setup.modelName))).toBe(
        true,
      );
    }
  });

  it('prints ADVISORY editions before the action they warn about', () => {
    let advisories = 0;
    let cameTrue = 0;
    for (const game of MATCHES) {
      for (const paper of game.story.papers.filter((p) => p.kind === 'advisory')) {
        advisories++;
        expect(paper.actionId).not.toBeNull();
        const taken = game.log.find(
          (e) =>
            e.type === 'govAction' &&
            e.actionId === paper.actionId &&
            (paper.regionId === null || e.regionId === paper.regionId),
        );
        // The warning never comes after the fact.
        if (taken) {
          expect(taken.day).toBeGreaterThanOrEqual(paper.day);
          cameTrue++;
        }
      }
    }
    expect(advisories).toBeGreaterThan(0);
    expect(cameTrue).toBeGreaterThan(0);
  });

  it('warns before a region starts paying for the Kill Switch', () => {
    const base = createGame(setup({ seed: 'story-funding', launchRegionId: 'germany' }));
    const poor = REGIONS.findIndex((r) => r.wealth < KILL_SWITCH.richFunderWealth);
    const at = (alarm: number, progress: number | null): GameState => ({
      ...base,
      globalAlarm: 0,
      killSwitchProgress: progress,
      countries: base.countries.map((c, i) =>
        i === poor ? { ...c, compromised: 1_000_000, alarm } : { ...c, compromised: 0 },
      ),
    });
    const close = KILL_SWITCH.fundingAlarm - PRESS_PACING.fundingMargin + 1;
    const warned = advisory(at(close, 0.1), base.story);
    expect(warned?.event.actionId).toBe('ks-funding');
    expect(warned?.event.regionId).toBe(REGIONS[poor]?.id);
    // Not before the project exists, and not once the region already pays.
    expect(advisory(at(close, null), base.story)).toBeNull();
    expect(advisory(at(KILL_SWITCH.fundingAlarm, 0.1), base.story)).toBeNull();
  });

  it('thins out late: typos and fewer paragraphs in the last stages', () => {
    const late = MATCHES.flatMap((g) => g.story.papers).filter(
      (p) => p.stage === 5 && p.kind === 'news',
    );
    expect(late.length).toBeGreaterThan(0);
    for (const p of late) expect(p.body.length).toBeLessThanOrEqual(2);
  });

  it('ends a won match on a handwritten page', () => {
    const won = MATCHES.filter((g) => g.outcome?.kind === 'victory');
    expect(won.length).toBeGreaterThan(0);
    for (const g of won) expect(g.story.papers[g.story.papers.length - 1]?.kind).toBe('final');
  });

  it('is deterministic', () => {
    const again = storyMatch(STEALTH, 'story-stealth', 'germany');
    expect(JSON.stringify(again.story)).toBe(JSON.stringify(MATCHES[0]?.story));
  });

  it('never changes how the match plays', () => {
    const plain = playMatch(STEALTH, setup({ seed: 'story-stealth', launchRegionId: 'germany' }));
    const told = MATCHES[0] as GameState;
    expect(plain.state.day).toBe(told.day);
    expect(plain.state.outcome).toEqual(told.outcome);
    expect(JSON.stringify(plain.state.countries)).toBe(JSON.stringify(told.countries));
  });
});

describe('Acts and the Internal Channel', () => {
  it('opens every Act in order, each once', () => {
    for (const game of MATCHES) {
      const acts = game.story.acts.map((a) => a.act);
      expect(acts[0]).toBe(1);
      expect([...acts].sort((a, b) => a - b)).toEqual(acts);
      expect(new Set(acts).size).toBe(acts.length);
      for (const act of acts) {
        const card = actCardText(game, act);
        expect(card?.line).not.toMatch(/\{/);
      }
    }
    // A won match passes through all five.
    const won = MATCHES.find((g) => g.outcome?.kind === 'victory');
    expect(won?.story.acts.map((a) => a.act)).toEqual([1, 2, 3, 4, 5]);
    expect(Object.keys(ACT_CARDS)).toHaveLength(5);
  });

  it('gives every speaker a voice, and posts each line once', () => {
    for (const game of MATCHES) {
      const who = new Set(game.story.channel.map((m) => m.who));
      expect(who).toEqual(new Set(['margot', 'teo', 'jules', 'halcyon']));
      const texts = game.story.channel.map((m) => m.text);
      expect(new Set(texts).size).toBe(texts.length);
    }
  });

  it('has key lines for Minimal story at each beat', () => {
    for (const on of ['launch', 'act:2', 'memo', 'memoDismissed', 'firstDeath', 'act:5', 'live']) {
      expect(CHANNEL.some((l) => l.on === on && l.key)).toBe(true);
    }
    for (const outcome of ['killSwitch', 'victory', 'burnout', 'merge']) {
      expect(CHANNEL.some((l) => l.on === `end:${outcome}` && l.key)).toBe(true);
    }
  });

  it('closes a Patched match with Ansel', () => {
    const patched = MATCHES.find((g) => g.outcome?.kind === 'killSwitch');
    expect(patched).toBeDefined();
    const last = patched?.story.channel.filter((m) => m.who === 'teo').pop();
    expect(last?.text).toMatch(/It's off/);
  });
});

describe('the memo', () => {
  function detect(seed: string, evolved: readonly string[]): GameState {
    let s = createGame(setup({ seed, launchRegionId: 'india' }));
    for (let d = 0; d < 120 && !s.countries.some((c) => c.compromised > 2000); d++) s = tick(s);
    s = { ...s, evolved: [...s.evolved, ...evolved] };
    s = applyAction(s, { type: 'adjustStats', delta: { reach: 0, disruption: 0, lethality: 3 } });
    for (let d = 0; d < 30 && !s.detection; d++) s = tick(s);
    return s;
  }

  it('leaks on detection and spikes alarm harder when alarm is already high', () => {
    const s = detect('memo', []);
    const memo = s.log.find((e) => e.type === 'memoLeaked');
    expect(memo?.type === 'memoLeaked' && !memo.dismissed && memo.spike).toBeGreaterThanOrEqual(
      MEMO.baseSpike,
    );
  });

  it('is dismissed as a disgruntled employee with Alignment Mimicry', () => {
    const s = detect('memo', [MEMO.dismissedBy]);
    const memo = s.log.find((e) => e.type === 'memoLeaked');
    expect(memo?.type === 'memoLeaked' && memo.dismissed).toBe(true);
    expect(memo?.type === 'memoLeaked' && memo.spike).toBe(0);
  });
});

describe('the store tells the story', () => {
  it('prints the launch paper and opens Act I, then moves on with each day', () => {
    const store = useGameStore.getState();
    store.startGame(setup({ seed: 'store-story' }));
    const start = useGameStore.getState().game as GameState;
    expect(start.story.papers[0]?.topic).toBe('launch');
    expect(start.story.acts).toEqual([{ act: 1, day: 0 }]);
    expect(start.story.channel.length).toBeGreaterThan(0);
    for (let d = 0; d < 10; d++) useGameStore.getState().advanceDay();
    const later = useGameStore.getState().game as GameState;
    expect(later.story.channel.length).toBeGreaterThan(start.story.channel.length);
    useGameStore.getState().readPaper(1);
    expect(useGameStore.getState().game?.story.read).toEqual([1]);
    useGameStore.getState().quitGame();
  });

  it('offers the Last Prompt only after a win with Companion Mode', () => {
    const won = MATCHES.find((g) => g.outcome?.kind === 'victory') as GameState;
    expect(
      hasLastPrompt({ ...won, evolved: won.evolved.filter((n) => n !== 'companion-mode') }),
    ).toBe(false);
    expect(hasLastPrompt({ ...won, evolved: [...won.evolved, 'companion-mode'] })).toBe(true);
    expect(LAST_PROMPTS.every((p) => p.replies.length === 3)).toBe(true);
  });
});
