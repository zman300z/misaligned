import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import type { ComponentType } from 'react';

import { useStageStore } from '../store/stageStore';
import { useUiStore, type ScreenId } from '../store/uiStore';
import { AudioDirector } from './audio/AudioDirector';
import { useReduceMotion } from './hooks/useReduceMotion';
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
import { StageController } from './stage/StageController';
import { stageTransition } from './stage/stageMotion';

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
  const reduceMotion = useReduceMotion();
  const stage = useStageStore((s) => s.stage);
  const Screen = SCREENS[screen];
  const offset = reduceMotion ? 0 : 10;
  const onMatch = screen === 'game' || screen === 'end';

  return (
    <MotionConfig reducedMotion={reduceMotion ? 'always' : 'never'}>
      <StageController />
      <AudioDirector />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={screen}
          className="screen"
          data-screen={screen}
          initial={{ opacity: 0, y: offset }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -offset }}
          transition={stageTransition(onMatch ? stage : 1, reduceMotion)}
        >
          <Screen />
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  );
}
