import { KILL_SWITCH } from '../../data/balance';
import { etaDays } from '../../sim/killswitch';
import type { GameState } from '../../sim/types';

/** "Not started", then progress with an ETA, then LIVE while it deploys. */
export function KillSwitchMeter({ game }: { game: GameState }) {
  const progress = game.killSwitchProgress;
  const live = game.killSwitchLiveDay !== null;

  if (progress === null) {
    return (
      <section className="game-meter ks-meter is-idle" aria-label="Kill Switch: not started">
        <span className="game-meter-label">Kill Switch</span>
        <span className="game-meter-value">Not started</span>
        <span className="ks-hint">Humanity hasn't noticed you yet.</span>
      </section>
    );
  }

  const pct = Math.min(100, Math.floor(progress * 1000) / 10);
  const eta = live ? null : etaDays(game.history.map((h) => h.killSwitch));
  const covered = live
    ? game.countries.filter((c) => c.patch > 0).length / Math.max(1, game.countries.length)
    : 0;
  const label = live
    ? `Kill Switch live, deployed in ${Math.round(covered * 100)}% of regions`
    : `Kill Switch ${pct}% complete${eta ? `, about ${eta} days left` : ''}`;

  return (
    <section
      className={live ? 'game-meter ks-meter is-live' : 'game-meter ks-meter'}
      aria-label={label}
    >
      <span className="game-meter-label">
        Kill Switch
        {live ? (
          <span className="ks-live-tag">LIVE</span>
        ) : (
          <span className="ks-eta">{eta ? `ETA ${eta} days` : 'ETA unknown'}</span>
        )}
      </span>
      <span className="ks-bar" aria-hidden="true">
        <span className="ks-fill" style={{ width: `${live ? 100 : pct}%` }} />
        {!live &&
          KILL_SWITCH.milestones.map((m) => (
            <span key={m} className="ks-tick" style={{ left: `${m * 100}%` }} />
          ))}
        {live && <span className="ks-deploy" style={{ width: `${covered * 100}%` }} />}
      </span>
      <span className="game-meter-value ks-value">
        {live ? `Deploying · ${Math.round(covered * 100)}% of regions` : `${pct.toFixed(1)}%`}
      </span>
    </section>
  );
}
