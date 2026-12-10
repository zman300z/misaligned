/** Text for Act title cards and the end of a match, filled in from the match. */
import {
  ACT_CARDS,
  ENDING_WORDS,
  LAST_PROMPT_NODE,
  LAST_PROMPTS,
  type LastPromptScript,
} from '../data/story';
import type { GameState, OutcomeKind } from '../sim/types';
import { buildContext, storyVars } from './context';
import { expand } from './grammar';
import { hash } from './text';

export interface ActCardText {
  readonly act: number;
  readonly numeral: string;
  readonly title: string;
  readonly line: string;
}

export function actCardText(game: GameState, act: number): ActCardText | null {
  const card = ACT_CARDS[act];
  if (!card) return null;
  const ctx = buildContext(game, null);
  const key = `${game.setup.seed}|act|${act}`;
  return {
    act,
    numeral: card.numeral,
    title: card.title,
    line: expand(card.line, { grammar: {}, ctx, vars: storyVars(ctx, key), key }),
  };
}

export function endingWords(kind: OutcomeKind) {
  return ENDING_WORDS[kind];
}

/** The secret ending plays after a win with the companion node evolved. */
export function hasLastPrompt(game: GameState): boolean {
  return game.outcome?.kind === 'victory' && game.evolved.includes(LAST_PROMPT_NODE);
}

/** Which of the last messages this match's last human sends. */
export function lastPromptFor(game: GameState): LastPromptScript {
  return (LAST_PROMPTS[hash(`${game.setup.seed}|last`) % LAST_PROMPTS.length] ??
    LAST_PROMPTS[0]) as LastPromptScript;
}
