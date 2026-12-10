import { useUiStore, type ProfileTab } from '../../store/uiStore';
import { ScreenShell } from '../components/ScreenShell';

const TABS: { id: ProfileTab; label: string; lede: string }[] = [
  {
    id: 'unlocks',
    label: 'Archetypes & Unlocks',
    lede: 'Archetypes, architecture mods and achievements you have unlocked.',
  },
  {
    id: 'stats',
    label: 'Stats',
    lede: 'Best scores, fastest wins, medals and lifetime totals.',
  },
];

export function ProfileScreen() {
  const tab = useUiStore((s) => s.profileTab);
  const openProfile = useUiStore((s) => s.openProfile);
  const current = TABS.find((t) => t.id === tab) ?? TABS[0];

  return (
    <ScreenShell title="Profile" lede={current?.lede}>
      <div className="tabs" role="tablist" aria-label="Profile sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === tab}
            className={t.id === tab ? 'tab is-active' : 'tab'}
            onClick={() => openProfile(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
    </ScreenShell>
  );
}
