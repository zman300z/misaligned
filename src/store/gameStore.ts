import { create } from 'zustand';

import type { GameSpeed } from '../data/balance';
import { applyAction, createGame, tick } from '../sim/engine';
import type { GameAction, GameSetup, GameState } from '../sim/types';
import { advanceStory, chooseLastPrompt, markPaperRead } from '../story/advance';

export interface GameStore {
  game: GameState | null;
  speed: GameSpeed;
  paused: boolean;
  startGame: (setup: GameSetup) => void;
  /** Advances one day. The game loop calls this; so does the dev "step" button. */
  advanceDay: () => void;
  dispatch: (action: GameAction) => void;
  /** Sets the speed and resumes play. */
  setSpeed: (speed: GameSpeed) => void;
  togglePause: () => void;
  setPaused: (paused: boolean) => void;
  quitGame: () => void;
  /** The player opened a paper in the Press Room. */
  readPaper: (paperId: number) => void;
  /** The player answered the Last Prompt. */
  answerLastPrompt: (reply: number) => void;
}

/**
 * Every change to a match also moves its story on: the sim stays pure and fast for
 * the balance bot, and the store writes the papers and channel lines around it.
 */
function step(game: GameState, next: GameState): GameState {
  return advanceStory(game, next);
}

export const useGameStore = create<GameStore>()((set) => ({
  game: null,
  speed: 1,
  paused: false,

  startGame: (setup) =>
    set({ game: advanceStory(null, createGame(setup)), speed: 1, paused: false }),
  advanceDay: () => set((s) => (s.game ? { game: step(s.game, tick(s.game)) } : {})),
  dispatch: (action) =>
    set((s) => (s.game ? { game: step(s.game, applyAction(s.game, action)) } : {})),
  setSpeed: (speed) => set({ speed, paused: false }),
  togglePause: () => set((s) => ({ paused: !s.paused })),
  setPaused: (paused) => set({ paused }),
  quitGame: () => set({ game: null, paused: false }),
  readPaper: (paperId) => set((s) => (s.game ? { game: markPaperRead(s.game, paperId) } : {})),
  answerLastPrompt: (reply) =>
    set((s) => (s.game ? { game: chooseLastPrompt(s.game, reply) } : {})),
}));
