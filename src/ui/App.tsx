import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { ComponentType } from 'react';

import { useUiStore, type ScreenId } from '../store/uiStore';
import { ColdOpenScreen } from './screens/ColdOpenScreen';
import { CreditsScreen } from './screens/CreditsScreen';
import { EndScreen } from './screens/EndScreen';
import { GameScreen } from './screens/GameScreen';
import { HowToPlayScreen } from './screens/HowToPlayScreen';
import { LaunchSelectScreen } from './screens/LaunchSelectScreen';
import { NewGameScreen } from './screens/NewGameScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TitleScreen } from './screens/TitleScreen';

const SCREENS: Record<ScreenId, ComponentType> = {
  coldOpen: ColdOpenScreen,
  title: TitleScreen,
  newGame: NewGameScreen,
  launch: LaunchSelectScreen,
  game: GameScreen,
  end: EndScreen,
  profile: ProfileScreen,
  settings: SettingsScreen,
  howToPlay: HowToPlayScreen,
  credits: CreditsScreen,
};

export function App() {
  const screen = useUiStore((s) => s.screen);
  const reduceMotion = useReducedMotion();
  const Screen = SCREENS[screen];
  const offset = reduceMotion ? 0 : 10;

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={screen}
        className="screen"
        data-screen={screen}
        initial={{ opacity: 0, y: offset }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -offset }}
        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      >
        <Screen />
      </motion.div>
    </AnimatePresence>
  );
}
