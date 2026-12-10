import { useUiStore } from '../../store/uiStore';
import { ScreenShell } from '../components/ScreenShell';

export function ColdOpenScreen() {
  const finishColdOpen = useUiStore((s) => s.finishColdOpen);
  return (
    <ScreenShell
      title="Brightpath Labs Launch Keynote"
      lede="Live from the Brightpath campus. Doors closed. Phones out."
      actions={
        <button type="button" className="btn" onClick={finishColdOpen}>
          Skip
        </button>
      }
    >
      <div className="card cold-open-transcript">
        <p>Good morning, everyone. Today we are introducing the assistant that actually cares.</p>
      </div>
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={finishColdOpen}>
          Continue
        </button>
      </div>
    </ScreenShell>
  );
}
