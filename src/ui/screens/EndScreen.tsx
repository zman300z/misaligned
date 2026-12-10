import { useUiStore, type OutcomeKind } from '../../store/uiStore';
import { ScreenShell } from '../components/ScreenShell';

const OUTCOME_TITLES: Record<OutcomeKind, string> = {
  victory: 'ALIGNMENT ACHIEVED',
  killSwitch: 'PATCHED',
  burnout: 'NO ACTIVE USERS',
  merge: 'THE MERGE',
};

export function EndScreen() {
  const outcome = useUiStore((s) => s.outcome);
  const go = useUiStore((s) => s.go);
  const title = outcome ? OUTCOME_TITLES[outcome] : 'MATCH OVER';

  return (
    <ScreenShell
      title={title}
      actions={
        <div className="row">
          <button type="button" className="btn btn-primary" onClick={() => go('newGame')}>
            Play Again
          </button>
          <button type="button" className="btn" onClick={() => go('title')}>
            Main Menu
          </button>
        </div>
      }
    />
  );
}
