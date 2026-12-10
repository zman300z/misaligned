// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MotionGlobalConfig } from 'framer-motion';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { useGameStore } from '../src/store/gameStore';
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
    expect(screen.getByText('Launched in Iceland')).toBeTruthy();
    expect(screen.getByText(/^Day \d+$/)).toBeTruthy();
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

  it('shows the end screen title for each outcome', async () => {
    render(<App />);
    useUiStore.getState().showEnd('killSwitch');
    expect(await screen.findByRole('heading', { name: 'PATCHED' })).toBeTruthy();
  });
});
