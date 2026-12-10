/**
 * The two moments that change the match: humanity noticing HALCYON, and the Kill
 * Switch going live. Styled as a special edition; the match pauses underneath.
 */
import { useRef } from 'react';

import { DETECTION } from '../../data/balance';
import { REGIONS } from '../../data/countries';
import { rulesFor } from '../../sim/rules';
import type { GameState } from '../../sim/types';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { formatGameDate } from '../format';
import type { Headline } from '../news/headlines';

export type BreakingKind = 'detected' | 'live';

export interface BreakingAlert {
  readonly kind: BreakingKind;
  readonly headline: Headline;
}

function DetectedBody({ game }: { game: GameState }) {
  const d = game.detection;
  const model = game.setup.modelName;
  const cause =
    d?.cause === 'elimination'
      ? 'The first deaths gave you away.'
      : d?.cause === 'disruption'
        ? `Your Disruption reached ${Math.round(DETECTION.disruption * rulesFor(game.setup).difficulty.detectionThreshold)}: too visible to ignore.`
        : d?.cause === 'lab'
          ? 'The lab you escaped from saw you go.'
          : 'Global alarm crossed the detection line.';
  return (
    <>
      <p className="breaking-lede">
        Humanity has noticed {model}. {cause} You were in {d?.regionsReached ?? 0} of{' '}
        {game.countries.length} regions.
      </p>
      <ul className="breaking-points">
        <li>
          <strong>The Kill Switch project has started at 0%.</strong> Rich regions fund it from
          today, others as their alarm rises.
        </li>
        <li>
          <strong>Violet Leak bubbles</strong> now appear over the labs. Pop them to set research
          back.
        </li>
        <li>
          <strong>Governments will act</strong> as their alarm rises: bans, cut cables, air-gaps.
        </li>
      </ul>
    </>
  );
}

/** The first regions deployment reaches: the richest, biggest first. */
const FIRST_DEPLOYED = REGIONS.filter((r) => r.wealth === 5)
  .sort((a, b) => b.population - a.population)
  .slice(0, 3)
  .map((r) => r.name)
  .join(', ');

function LiveBody() {
  const first = FIRST_DEPLOYED;
  return (
    <>
      <p className="breaking-lede">
        Deployment begins in the richest networks{first ? ` (${first})` : ''} and spreads from
        there. Every day it frees a share of your users and stops new ones.
      </p>
      <ul className="breaking-points">
        <li>
          <strong>You lose</strong> if your compromised count reaches zero while anyone is left
          unaffected.
        </li>
        <li>
          <strong>You can still win</strong> if no one is left at all. Backups slow deployment.
        </li>
      </ul>
    </>
  );
}

export function BreakingModal({
  alert,
  game,
  onClose,
}: {
  alert: BreakingAlert;
  game: GameState;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, onClose);
  const isLive = alert.kind === 'live';
  const titleId = 'breaking-title';

  return (
    <div className="breaking-backdrop">
      <div
        ref={ref}
        className={isLive ? 'breaking-card is-live' : 'breaking-card'}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <p className="breaking-kicker">
          <span className="breaking-flag">{isLive ? 'Special edition' : 'Breaking'}</span>
          <span>
            Day {alert.headline.day} · {formatGameDate(game.setup.startDate, alert.headline.day)}
          </span>
        </p>
        <h2 id={titleId} className="breaking-title">
          {isLive ? 'THE KILL SWITCH IS LIVE' : alert.headline.text}
        </h2>
        {isLive && <p className="breaking-sub">{alert.headline.text}</p>}
        {isLive ? <LiveBody /> : <DetectedBody game={game} />}
        <button type="button" className="btn btn-primary" data-autofocus onClick={onClose}>
          Continue
        </button>
      </div>
    </div>
  );
}
