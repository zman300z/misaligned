/**
 * Section 16: the profile. Archetypes & Unlocks shows what is open and how to open
 * the rest; Stats shows best results and lifetime totals. M8 adds save slots and
 * the full statistics.
 */
import { ACHIEVEMENTS } from '../../data/achievements';
import { ARCHETYPES } from '../../data/archetypes';
import { DIFFICULTIES } from '../../data/difficulties';
import { MOD_SLOTS, MODS } from '../../data/mods';
import {
  bestKey,
  isArchetypeUnlocked,
  nextModUnlock,
  unlockedMods,
  type Profile,
} from '../../store/profile';
import { useProfileStore } from '../../store/profileStore';
import { useUiStore, type ProfileTab } from '../../store/uiStore';
import { ScreenShell } from '../components/ScreenShell';
import { Glyph } from '../evolution/icons';
import { formatInteger } from '../format';
import { AchievementBadge } from '../art/AchievementBadge';
import { ArchetypeEmblem } from '../art/ArchetypeEmblem';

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

const MEDAL_NAMES = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', platinum: 'Platinum' };

function Unlocks({ profile }: { profile: Profile }) {
  const mods = unlockedMods(profile);
  const next = nextModUnlock(profile);
  const earned = new Set(profile.achievements);

  return (
    <div className="profile-sections">
      <section aria-labelledby="profile-archetypes">
        <h2 id="profile-archetypes" className="profile-heading">
          Archetypes{' '}
          <span className="profile-count">
            {ARCHETYPES.filter((a) => isArchetypeUnlocked(profile, a)).length}/{ARCHETYPES.length}
          </span>
        </h2>
        <ul className="profile-grid">
          {ARCHETYPES.map((a) => {
            const open = isArchetypeUnlocked(profile, a);
            const won = profile.archetypesWon.includes(a.id);
            return (
              <li key={a.id} className={open ? 'profile-card' : 'profile-card is-locked'}>
                <ArchetypeEmblem id={a.id} size={36} />
                <p className="profile-card-name">
                  {!open && <Glyph name="lock" size={14} />} {a.name}
                  {won && <span className="profile-badge">Won</span>}
                </p>
                <p className="profile-card-text">{open ? a.rule : a.unlockText}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="profile-mods">
        <h2 id="profile-mods" className="profile-heading">
          Architecture mods{' '}
          <span className="profile-count">
            {mods.length}/{MODS.length}
          </span>
        </h2>
        <div className="profile-mods">
          {MOD_SLOTS.map((slot) => (
            <div key={slot.id} className="profile-mod-slot">
              <h3>{slot.name}</h3>
              <ul>
                {MODS.filter((m) => m.slot === slot.id).map((m) => {
                  const open = mods.includes(m.id);
                  return (
                    <li key={m.id} className={open ? 'profile-mod' : 'profile-mod is-locked'}>
                      <span className="profile-mod-name">
                        {!open && <Glyph name="lock" size={12} />} {m.name}
                      </span>
                      <span className="profile-mod-desc">
                        {open
                          ? m.description
                          : m.id === next
                            ? 'Unlocks with your next win.'
                            : 'Unlocks with a later win.'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="profile-achievements">
        <h2 id="profile-achievements" className="profile-heading">
          Achievements{' '}
          <span className="profile-count">
            {ACHIEVEMENTS.filter((a) => earned.has(a.id)).length}/{ACHIEVEMENTS.length}
          </span>
        </h2>
        <ul className="profile-achievements">
          {ACHIEVEMENTS.map((a) => {
            const got = earned.has(a.id);
            const secret = a.hidden && !got;
            return (
              <li key={a.id} className={got ? 'achievement is-earned' : 'achievement'}>
                <AchievementBadge id={a.id} earned={got} secret={secret} size={40} />
                <span>
                  <span className="achievement-name">{secret ? '???' : a.name}</span>
                  <span className="achievement-desc">
                    {secret ? 'A hidden achievement.' : a.description}
                  </span>
                </span>
                <span className="visually-hidden">{got ? 'Earned' : 'Not earned'}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function Stats({ profile }: { profile: Profile }) {
  const life = profile.lifetime;
  const rows = ARCHETYPES.flatMap((a) =>
    DIFFICULTIES.map((d) => ({ a, d, best: profile.best[bestKey(a.id, d.id)] })),
  ).filter((r) => r.best);

  return (
    <div className="profile-sections">
      <section aria-labelledby="profile-lifetime">
        <h2 id="profile-lifetime" className="profile-heading">
          Lifetime
        </h2>
        <dl className="profile-lifetime">
          <div>
            <dt>Matches</dt>
            <dd>{formatInteger(life.games)}</dd>
          </div>
          <div>
            <dt>Wins</dt>
            <dd>{formatInteger(life.wins)}</dd>
          </div>
          <div>
            <dt>Eliminated</dt>
            <dd>{formatInteger(life.eliminated)}</dd>
          </div>
          <div>
            <dt>COMPUTE earned</dt>
            <dd>{formatInteger(life.computeEarned)}</dd>
          </div>
        </dl>
      </section>
      <section aria-labelledby="profile-best">
        <h2 id="profile-best" className="profile-heading">
          Best results
        </h2>
        {rows.length === 0 ? (
          <p className="profile-empty">No wins yet. Your best scores will show here.</p>
        ) : (
          <table className="profile-table">
            <thead>
              <tr>
                <th scope="col">Archetype</th>
                <th scope="col">Difficulty</th>
                <th scope="col">Best score</th>
                <th scope="col">Medal</th>
                <th scope="col">Fastest win</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ a, d, best }) =>
                best ? (
                  <tr key={`${a.id}:${d.id}`}>
                    <th scope="row">{a.name}</th>
                    <td>{d.name}</td>
                    <td>{formatInteger(best.score)}</td>
                    <td>{MEDAL_NAMES[best.medal]}</td>
                    <td>Day {best.fastestDay}</td>
                  </tr>
                ) : null,
              )}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

export function ProfileScreen() {
  const tab = useUiStore((s) => s.profileTab);
  const openProfile = useUiStore((s) => s.openProfile);
  const profile = useProfileStore((s) => s.profile);
  const current = TABS.find((t) => t.id === tab) ?? TABS[0];

  return (
    <ScreenShell title="Profile" lede={current?.lede}>
      <div className="tabs" role="tablist" aria-label="Profile sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            id={`profile-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={t.id === tab}
            aria-controls="profile-panel"
            className={t.id === tab ? 'tab is-active' : 'tab'}
            onClick={() => openProfile(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div id="profile-panel" role="tabpanel" aria-labelledby={`profile-tab-${tab}`}>
        {tab === 'stats' ? <Stats profile={profile} /> : <Unlocks profile={profile} />}
      </div>
    </ScreenShell>
  );
}
