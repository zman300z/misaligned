import { create } from 'zustand';

import type { GameSpeed } from '../data/balance';
import { applyAction, createGame, tick } from '../sim/engine';
import type { GameAction, GameSetup, GameState } from '../sim/types';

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
}

export const useGameStore = create<GameStore>()((set) => ({
  game: null,
  speed: 1,
  paused: false,

  startGame: (setup) => set({ game: createGame(setup), speed: 1, paused: false }),
  advanceDay: () => set((s) => (s.game ? { game: tick(s.game) } : {})),
  dispatch: (action) => set((s) => (s.game ? { game: applyAction(s.game, action) } : {})),
  setSpeed: (speed) => set({ speed, paused: false }),
  togglePause: () => set((s) => ({ paused: !s.paused })),
  setPaused: (paused) => set({ paused }),
  quitGame: () => set({ game: null, paused: false }),
}));
