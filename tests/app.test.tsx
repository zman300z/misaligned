// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { useGameStore } from '../src/store/gameStore';
import { useSettingsStore } from '../src/store/settingsStore';
import { useSetupStore } from '../src/store/setupStore';
import { useUiStore } from '../src/store/uiStore';
import { App } from '../src/ui/App';

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true;
  // jsdom has no canvas. The effects layer copes with a missing context; this keeps the log quiet.
  HTMLCanvasElement.prototype.getContext = () => null;
});

beforeEach(() => {
  useUiStore.setState({
    screen: 'title',
    history: [],
    profileTab: 'unlocks',
    outcome: null,
    selectedRegionId: null,
  });
  useSetupStore.setState({ launchRegionId: null });
  useGameStore.setState({ game: null, speed: 1, paused: false });
});

afterEach(cleanup);

/** Clicks through any Act title cards on screen, as a player would. */
function skipActCards() {
  for (let i = 0; i < 6; i++) {
    const card = screen.queryByRole('dialog', { name: /^ACT [IV]+:/ });
    if (!card) return;
    fireEvent.click(card);
  }
}

describe('App routing', () => {
  it('shows the title screen with its menu', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'MISALIGNED' })).toBeTruthy();
    expect(screen.getByText('It was supposed to help.')).toBeTruthy();
    for (const label of [
      'New Game',
      'Archetypes & Unlocks',
      'Stats',
      'Settings',
      'How to Play',
      'Credits',
    ]) {
      expect(screen.getByRole('button', { name: label })).toBeTruthy();
    }
    // No autosave exists, so Continue is hidden.
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
  });

  it('walks the new game wizard to the launch screen and into the game', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'New Game' }));
    expect(await screen.findByRole('heading', { name: 'New Game' })).toBeTruthy();

    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Deploy' }));
    expect(await screen.findByRole('heading', { name: 'Launch Market' })).toBeTruthy();

    // Deploy stays disabled until a launch market is chosen.
    const deploy = screen.getByRole('button', { name: 'Deploy' }) as HTMLButtonElement;
    expect(deploy.disabled).toBe(true);
    fireEvent.change(screen.getByRole('combobox', { name: 'Launch market' }), {
      target: { value: 'iceland' },
    });
    expect(screen.getByRole('heading', { name: 'Iceland' })).toBeTruthy();
    expect(screen.getByText('Population')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Deploy in Iceland' }));
    expect(await screen.findByText('COMPUTE')).toBeTruthy();
    // Act I opens on its title card, which pauses the match until it is dismissed.
    expect(screen.getByRole('dialog', { name: 'ACT I: Launch' })).toBeTruthy();
    expect(useGameStore.getState().paused).toBe(true);
    skipActCards();
    expect(useGameStore.getState().paused).toBe(false);
    expect(screen.getByText('Launched in Iceland')).toBeTruthy();
    expect(within(screen.getByRole('banner')).getByText(/^Day \d+$/)).toBeTruthy();
    expect(screen.getByText('Compromised')).toBeTruthy();

    // Speed controls: 1x is on at the start, Pause toggles, 3x resumes at triple speed.
    const pressed = (name: string) =>
      screen.getByRole('button', { name }).getAttribute('aria-pressed');
    expect(pressed('1x')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(pressed('Paused')).toBe('true');
    expect(pressed('1x')).toBe('false');
    fireEvent.click(screen.getByRole('button', { name: '3x' }));
    expect(pressed('3x')).toBe('true');
    expect(pressed('Pause')).toBe('false');
  });

  it('reaches every menu screen and comes back', async () => {
    render(<App />);
    const targets: [string, string][] = [
      ['Archetypes & Unlocks', 'Profile'],
      ['Settings', 'Settings'],
      ['How to Play', 'How to Play'],
      ['Credits', 'Credits'],
    ];
    for (const [button, heading] of targets) {
      fireEvent.click(await screen.findByRole('button', { name: button }));
      expect(await screen.findByRole('heading', { name: heading })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: '← Back' }));
      expect(await screen.findByRole('heading', { name: 'MISALIGNED' })).toBeTruthy();
    }
  });

  it('opens MODEL, pauses the match, evolves and rolls back, then resumes on Escape', async () => {
    useGameStore.getState().startGame({
      seed: 'app-model',
      launchRegionId: 'germany',
      startDate: '2031-12-09',
      modelName: 'HALCYON',
      companyName: 'Brightpath Labs',
    });
    useGameStore.getState().dispatch({ type: 'grantCompute', amount: 20 });
    useUiStore.setState({ screen: 'game' });
    render(<App />);
    skipActCards();

    fireEvent.click(await screen.findByRole('button', { name: /^MODEL: evolve your AI/ }));
    const dialog = await screen.findByRole('dialog', { name: 'MODEL' });
    expect(dialog).toBeTruthy();
    expect(useGameStore.getState().paused).toBe(true);
    expect(screen.getByRole('tab', { name: /Distribution/ }).getAttribute('aria-selected')).toBe(
      'true',
    );

    // HALCYON's line stays redacted until the node is evolved.
    fireEvent.click(screen.getByRole('tab', { name: /Behaviors/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Helpful Suggestions, available/ }));
    const detail = () => within(screen.getByRole('complementary', { name: 'Selected node' }));
    expect(detail().queryByText(/three tips/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Evolve · 2 COMPUTE' }));
    const game = () => useGameStore.getState().game!;
    expect(game().evolved).toEqual(['helpful-suggestions']);
    expect(game().compute).toBe(22);
    expect(screen.getByRole('button', { name: /^Helpful Suggestions, evolved/ })).toBeTruthy();
    expect(detail().getByText(/three tips/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Roll back · 3 COMPUTE' }));
    expect(game().evolved).toEqual([]);
    expect(game().compute).toBe(19);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useGameStore.getState().paused).toBe(false);
  });

  it('keeps the match paused after MODEL if it was paused before', async () => {
    useGameStore.getState().startGame({
      seed: 'app-model-paused',
      launchRegionId: 'japan',
      startDate: '2031-12-09',
      modelName: 'HALCYON',
      companyName: 'Brightpath Labs',
    });
    useGameStore.getState().setPaused(true);
    useUiStore.setState({ screen: 'game' });
    render(<App />);
    skipActCards();
    fireEvent.keyDown(document, { key: 'm' });
    expect(await screen.findByRole('dialog', { name: 'MODEL' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back to map' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useGameStore.getState().paused).toBe(true);
  });

  it('reads the papers in the Press Room, pausing while open', async () => {
    useSettingsStore.setState({ story: 'full', pausePress: true });
    useGameStore.getState().startGame({
      seed: 'app-press',
      launchRegionId: 'germany',
      startDate: '2031-12-09',
      modelName: 'HALCYON',
      companyName: 'Brightpath Labs',
    });
    useUiStore.setState({ screen: 'game' });
    render(<App />);
    skipActCards();
    expect(screen.getByRole('button', { name: 'Press Room, 1 unread' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'p' });
    const room = await screen.findByRole('dialog', { name: 'Press Room' });
    expect(useGameStore.getState().paused).toBe(true);
    expect(within(room).getAllByRole('article').length).toBe(1);
    expect(useGameStore.getState().game?.story.read).toEqual([1]);
    fireEvent.click(within(room).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog', { name: 'Press Room' })).toBeNull();
    expect(useGameStore.getState().paused).toBe(false);
    expect(screen.getByRole('button', { name: 'Press Room' })).toBeTruthy();

    // The Internal Channel opens to show the launch-day messages.
    fireEvent.click(screen.getByRole('button', { name: /^Internal Channel, \d+ new$/ }));
    expect(screen.getByText(/WE ARE LIVE/)).toBeTruthy();
  });

  it('skips Acts and the Internal Channel when story is Off', async () => {
    useSettingsStore.setState({ story: 'off' });
    useGameStore.getState().startGame({
      seed: 'app-story-off',
      launchRegionId: 'germany',
      startDate: '2031-12-09',
      modelName: 'HALCYON',
      companyName: 'Brightpath Labs',
    });
    useUiStore.setState({ screen: 'game' });
    render(<App />);
    await screen.findByText('COMPUTE');
    expect(screen.queryByRole('dialog', { name: /^ACT/ })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Internal Channel' })).toBeNull();
    // Papers still print: they are the warning system.
    expect(screen.getByRole('button', { name: 'Press Room, 1 unread' })).toBeTruthy();
    expect(useGameStore.getState().paused).toBe(false);
    useSettingsStore.setState({ story: 'full' });
  });

  it('saves the auto-collect setting', async () => {
    useSettingsStore.setState({ autoCollectBubbles: false });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    const toggle = (await screen.findByRole('checkbox', {
      name: /Auto-collect bubbles/,
    })) as HTMLInputElement;
    expect(toggle.checked).toBe(false);
    fireEvent.click(toggle);
    expect(useSettingsStore.getState().autoCollectBubbles).toBe(true);
    expect(localStorage.getItem('misaligned:auto-collect-bubbles')).toBe('1');
    fireEvent.click(toggle);
    expect(useSettingsStore.getState().autoCollectBubbles).toBe(false);
  });

  it('mutes from the HUD and with V, and saves the audio settings', async () => {
    useSettingsStore.getState().setAudio({ muted: false, music: 0.6 });
    useGameStore.getState().startGame({
      seed: 'app-audio',
      launchRegionId: 'germany',
      startDate: '2031-12-09',
      modelName: 'HALCYON',
      companyName: 'Brightpath Labs',
    });
    useUiStore.setState({ screen: 'game' });
    render(<App />);
    skipActCards();
    const mute = screen.getByRole('button', { name: 'Mute sound' });
    expect(mute.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(mute);
    expect(useSettingsStore.getState().audio.muted).toBe(true);
    expect(JSON.parse(localStorage.getItem('misaligned:audio') ?? '{}').muted).toBe(true);
    fireEvent.keyDown(window, { key: 'v' });
    expect(useSettingsStore.getState().audio.muted).toBe(false);

    // The pause menu carries the Audio settings.
    fireEvent.keyDown(window, { key: 'Escape' });
    const menu = await screen.findByRole('dialog', { name: /paused/i });
    const music = within(menu).getByRole('slider', { name: /Music/ });
    fireEvent.change(music, { target: { value: '25' } });
    expect(useSettingsStore.getState().audio.music).toBe(0.25);
    expect(within(menu).getByRole('radio', { name: 'Synth only' })).toBeTruthy();
  });

  it('breaks the news when humanity notices, pausing until Continue', async () => {
    useGameStore.getState().startGame({
      seed: 'app-breaking',
      launchRegionId: 'germany',
      startDate: '2031-12-09',
      modelName: 'HALCYON',
      companyName: 'Brightpath Labs',
    });
    useUiStore.setState({ screen: 'game' });
    render(<App />);
    await screen.findByText('Not started');
    skipActCards();
    useGameStore.getState().dispatch({ type: 'adjustKillSwitch', amount: 0.25 });
    const alert = await screen.findByRole('alertdialog');
    expect(within(alert).getByText(/Kill Switch project has started/)).toBeTruthy();
    expect(useGameStore.getState().paused).toBe(true);
    fireEvent.click(within(alert).getByRole('button', { name: 'Continue' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    skipActCards();
    expect(useGameStore.getState().paused).toBe(false);
    expect(screen.getByRole('region', { name: /Kill Switch 25% complete/ })).toBeTruthy();
  });

  it('reports a finished match on the end screen', async () => {
    useGameStore.getState().startGame({
      seed: 'app-end',
      launchRegionId: 'germany',
      startDate: '2031-12-09',
      modelName: 'HALCYON',
      companyName: 'Brightpath Labs',
    });
    const { game } = useGameStore.getState();
    useGameStore.setState({
      game: { ...game!, day: 42, outcome: { kind: 'burnout', day: 42 } },
    });
    useUiStore.getState().showEnd('burnout');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'NO ACTIVE USERS' })).toBeTruthy();
    expect(screen.getByText(/Every compromised human is gone/)).toBeTruthy();
    expect(screen.getByRole('img', { name: /Replay of the match/ })).toBeTruthy();
    expect(screen.getByText('What went wrong')).toBeTruthy();
  });

  it('keeps the Last Prompt open until HALCYON has answered', async () => {
    useSettingsStore.setState({ reduceMotion: true, story: 'full' });
    useGameStore.getState().startGame({
      seed: 'app-last-prompt',
      launchRegionId: 'germany',
      startDate: '2031-12-09',
      modelName: 'HALCYON',
      companyName: 'Brightpath Labs',
    });
    const { game } = useGameStore.getState();
    useGameStore.setState({
      game: {
        ...game!,
        day: 300,
        evolved: [...game!.evolved, 'companion-mode'],
        outcome: { kind: 'victory', day: 300 },
      },
    });
    useUiStore.getState().showEnd('victory');
    render(<App />);
    const prompt = await screen.findByRole('dialog', { name: 'The last prompt' });
    const choices = within(prompt).getAllByRole('button');
    fireEvent.click(choices[0]!);
    // Answering records the reply but leaves the exchange on screen.
    expect(useGameStore.getState().game!.story.lastPrompt).toBe(0);
    const done = within(prompt).getByRole('button', { name: 'End session' });
    fireEvent.click(done);
    expect(screen.queryByRole('dialog', { name: 'The last prompt' })).toBeNull();
    expect(screen.getByText('The last prompt')).toBeTruthy();
  });

  it('shows the end screen title for each outcome', async () => {
    render(<App />);
    useUiStore.getState().showEnd('killSwitch');
    expect(await screen.findByRole('heading', { name: 'PATCHED' })).toBeTruthy();
  });
});
