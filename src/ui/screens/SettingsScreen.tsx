import { ScreenShell } from '../components/ScreenShell';

const SECTIONS = ['Audio', 'Gameplay', 'Display', 'Controls', 'Data'] as const;

export function SettingsScreen() {
  return (
    <ScreenShell title="Settings">
      <div className="settings-sections">
        {SECTIONS.map((section) => (
          <section key={section} className="card" aria-label={section}>
            <h2 className="settings-section-title">{section}</h2>
          </section>
        ))}
      </div>
    </ScreenShell>
  );
}
