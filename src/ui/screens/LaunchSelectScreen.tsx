import { useUiStore } from '../../store/uiStore';
import { ScreenShell } from '../components/ScreenShell';

export function LaunchSelectScreen() {
  const go = useUiStore((s) => s.go);
  return (
    <ScreenShell
      title="Launch Market"
      lede="Choose your launch market. Pick wisely. Some countries love new apps. Some love regulation."
    >
      <div className="map-frame dotted-ocean" aria-label="World map" />
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={() => go('game')}>
          Deploy here
        </button>
      </div>
    </ScreenShell>
  );
}
