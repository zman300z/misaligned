/**
 * Section 15: connects the game to the audio engine. Picks the music for the screen
 * and Decay Stage, plays the sounds of each tick's events and story beats, and gives
 * every button, tab and dialog its sound without each component wiring it up.
 *
 * Elements can opt out with `data-sfx="none"` (they play their own sound) or ask for
 * a different one: `data-sfx="page"` turns a click into a page flip.
 */
import { useEffect } from 'react';

import { audio } from '../../audio/engine';
import { END_MUSIC, HEARTBEAT_KILL_SWITCH } from '../../data/audio';
import { useGameStore } from '../../store/gameStore';
import { useSettingsStore } from '../../store/settingsStore';
import { useStageStore } from '../../store/stageStore';
import { useUiStore } from '../../store/uiStore';
import { onEerieCue } from '../eerie/bus';
import { cuesFor } from './cues';

const INTERACTIVE =
  'button, a[href], [role="tab"], [role="button"], select, summary, input[type="checkbox"], input[type="radio"], input[type="range"]';

function dialogIn(node: Node): Element | null {
  if (!(node instanceof Element)) return null;
  const dialog = node.matches('[role="dialog"]') ? node : node.querySelector('[role="dialog"]');
  if (!dialog || dialog.closest('[data-sfx="none"]')) return null;
  return dialog;
}

export function AudioDirector() {
  const settings = useSettingsStore((s) => s.audio);
  const screen = useUiStore((s) => s.screen);
  const outcome = useUiStore((s) => s.outcome);
  const stage = useStageStore((s) => s.stage);
  const installing = useStageStore((s) => s.installing);

  useEffect(() => audio.configure(settings), [settings]);

  // The context can only start inside a tap or key press.
  useEffect(() => {
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    return () => {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
    };
  }, []);

  // Music for the screen: the match follows its stage, the end screen its outcome.
  useEffect(() => {
    if (screen === 'game') {
      audio.setStage(stage);
      audio.setMusic(stage);
    } else if (screen === 'end') {
      audio.setStage(stage);
      audio.setMusic(outcome ? END_MUSIC[outcome] : 5);
    } else {
      audio.setStage(1);
      audio.setMusic(1);
    }
  }, [screen, stage, outcome]);

  useEffect(() => {
    if (installing !== null && screen === 'game') audio.play('stage-update');
  }, [installing, screen]);

  // The match: event sounds, story beats, the Kill Switch heartbeat and clock.
  useEffect(
    () =>
      useGameStore.subscribe((state, prev) => {
        const onGame = useUiStore.getState().screen === 'game';
        audio.setMuffled(onGame && state.paused && !state.game?.outcome);
        const game = state.game;
        const before = prev.game;
        if (!game || game === before) return;
        audio.setHeartbeat((game.killSwitchProgress ?? 0) >= HEARTBEAT_KILL_SWITCH);
        // A new or loaded match: start its music's seed, but replay nothing.
        if (!before || before.setup.seed !== game.setup.seed || game.day < before.day) {
          audio.setSeed(game.setup.seed);
          return;
        }
        if (game.events !== before.events) {
          for (const cue of cuesFor(game.events)) {
            if ('stinger' in cue) audio.stinger(cue.stinger);
            else audio.play(cue.sfx, cue.gain);
          }
        }
        if (game.story.papers.length > before.story.papers.length) audio.play('paper-arrives');
        const story = useSettingsStore.getState().story;
        if (story !== 'off' && game.story.channel.length > before.story.channel.length) {
          const fresh = game.story.channel
            .slice(before.story.channel.length)
            .filter((m) => story === 'full' || m.key);
          if (fresh.some((m) => m.who !== 'halcyon')) audio.play('channel-ping');
          else if (fresh.length > 0) audio.voice('halcyon');
        }
        if (game.killSwitchLiveDay !== null && !game.outcome && game.day > before.day) {
          audio.play('ks-tick');
        }
      }),
    [],
  );

  // The eerie layer: a buzz with each flicker, a whisper with each subliminal frame.
  useEffect(
    () =>
      onEerieCue((cue) => {
        if (cue === 'flicker') audio.play('buzz');
        else audio.voice('whisper');
      }),
    [],
  );

  // Every button, tab and dialog.
  useEffect(() => {
    let hovered: Element | null = null;
    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !(e.target instanceof Element)) return;
      const el = e.target.closest(INTERACTIVE);
      if (el === hovered) return;
      hovered = el;
      if (el && !el.closest('[data-sfx="none"]') && !el.matches(':disabled'))
        audio.play('ui-hover');
    };
    const onClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      const el = e.target.closest(INTERACTIVE);
      if (!el) return;
      const tag = el.closest('[data-sfx]')?.getAttribute('data-sfx');
      if (tag === 'none') return;
      if (tag === 'page') audio.play('page-flip');
      else if (el.matches('[role="tab"]')) audio.play('tab-switch');
      else audio.play('ui-click');
    };
    const observer = new MutationObserver((records) => {
      let opened = false;
      let closed = false;
      for (const record of records) {
        record.addedNodes.forEach((n) => (opened ||= dialogIn(n) !== null));
        record.removedNodes.forEach((n) => (closed ||= dialogIn(n) !== null));
      }
      if (opened) audio.play('panel-open');
      else if (closed) audio.play('panel-close');
    });
    document.addEventListener('pointerover', onOver);
    document.addEventListener('click', onClick, true);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      document.removeEventListener('pointerover', onOver);
      document.removeEventListener('click', onClick, true);
      observer.disconnect();
    };
  }, []);

  return null;
}
