import { beforeEach, describe, expect, it } from 'vitest';

import { useUiStore } from '../src/store/uiStore';

function reset() {
  useUiStore.setState({ screen: 'title', history: [], profileTab: 'unlocks', outcome: null });
}

describe('uiStore navigation', () => {
  beforeEach(reset);

  it('goes forward and back through screens', () => {
    const { go, back } = useUiStore.getState();
    go('newGame');
    go('launch');
    go('game');
    expect(useUiStore.getState().screen).toBe('game');
    back();
    expect(useUiStore.getState().screen).toBe('launch');
    back();
    back();
    expect(useUiStore.getState().screen).toBe('title');
  });

  it('falls back to the title screen when history is empty', () => {
    useUiStore.getState().back();
    expect(useUiStore.getState().screen).toBe('title');
  });

  it('does not push history when going to the current screen', () => {
    useUiStore.getState().go('title');
    expect(useUiStore.getState().history).toEqual([]);
  });

  it('opens the profile on the requested tab', () => {
    useUiStore.getState().openProfile('stats');
    expect(useUiStore.getState()).toMatchObject({ screen: 'profile', profileTab: 'stats' });
    useUiStore.getState().openProfile('unlocks');
    expect(useUiStore.getState().history).toEqual(['title']);
  });

  it('makes the end screen terminal', () => {
    const { go, showEnd } = useUiStore.getState();
    go('newGame');
    go('launch');
    go('game');
    showEnd('killSwitch');
    expect(useUiStore.getState()).toMatchObject({ screen: 'end', outcome: 'killSwitch' });
    useUiStore.getState().back();
    expect(useUiStore.getState().screen).toBe('title');
  });

  it('keeps history bounded', () => {
    const { go } = useUiStore.getState();
    for (let i = 0; i < 50; i++) go(i % 2 === 0 ? 'settings' : 'credits');
    expect(useUiStore.getState().history.length).toBeLessThanOrEqual(20);
  });
});
