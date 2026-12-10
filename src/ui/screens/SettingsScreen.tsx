import { BUBBLES } from '../../data/balance';
import { useSettingsStore } from '../../store/settingsStore';
import { ScreenShell } from '../components/ScreenShell';

const SECTIONS = ['Audio', 'Gameplay', 'Display', 'Controls', 'Data'] as const;

function GameplaySettings() {
  const autoCollect = useSettingsStore((s) => s.autoCollectBubbles);
  const setAutoCollect = useSettingsStore((s) => s.setAutoCollectBubbles);
  return (
    <label className="setting-toggle">
      <input
        type="checkbox"
        checked={autoCollect}
        onChange={(e) => setAutoCollect(e.target.checked)}
      />
      <span>
        <span className="setting-toggle-name">Auto-collect bubbles</span>
        <span className="setting-toggle-help">
          Compute Nodes pop by themselves, for {Math.round(BUBBLES.autoCollectShare * 100)}% of
          their COMPUTE.
        </span>
      </span>
    </label>
  );
}

export function SettingsScreen() {
  return (
    <ScreenShell title="Settings">
      <div className="settings-sections">
        {SECTIONS.map((section) => (
          <section key={section} className="card" aria-label={section}>
            <h2 className="settings-section-title">{section}</h2>
            {section === 'Gameplay' && <GameplaySettings />}
          </section>
        ))}
      </div>
    </ScreenShell>
  );
}
