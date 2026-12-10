/**
 * Section 1.5: the Internal Channel, Brightpath's company chat, docked over the map.
 * Margot, Teo, Jules and HALCYON post as the match goes on. Collapsed, it shows how
 * many messages are new.
 */
import { useEffect, useRef, useState } from 'react';

import { SPEAKERS } from '../../data/channel';
import type { ChannelMessage } from '../../sim/types';
import { RichText } from '../press/RichText';
import { Avatar } from './Avatar';
import { plainStory } from '../press/storyText';

/** Messages kept on screen; older ones scroll away. */
const SHOWN = 40;

interface InternalChannelProps {
  readonly messages: readonly ChannelMessage[];
  /** Minimal story: key messages only. */
  readonly keyOnly: boolean;
}

export function InternalChannel({ messages, keyOnly }: InternalChannelProps) {
  const shown = (keyOnly ? messages.filter((m) => m.key) : messages).slice(-SHOWN);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(0);
  const latestId = shown[shown.length - 1]?.id ?? 0;
  const unread = open ? 0 : shown.filter((m) => m.id > seen).length;
  const listRef = useRef<HTMLOListElement>(null);

  // Keep the newest message in view while the channel is open.
  useEffect(() => {
    const list = listRef.current;
    if (open && list) list.scrollTop = list.scrollHeight;
  }, [open, latestId]);

  const toggle = () => {
    setSeen(latestId);
    setOpen((o) => !o);
  };

  const last = shown[shown.length - 1];
  return (
    <section className={open ? 'channel is-open' : 'channel'} aria-label="Internal Channel">
      <button
        type="button"
        className="channel-toggle"
        aria-expanded={open}
        aria-label={`Internal Channel${unread > 0 ? `, ${unread} new` : ''}`}
        onClick={toggle}
      >
        <span className="channel-hash" aria-hidden="true">
          #
        </span>
        <span className="channel-name">internal</span>
        {unread > 0 && (
          <span className="channel-badge" aria-hidden="true">
            {unread}
          </span>
        )}
        {!open && last && (
          <span className="channel-peek">
            <strong>{SPEAKERS[last.who].name.split(' ')[0]}:</strong> {plainStory(last.text)}
          </span>
        )}
      </button>
      {open && (
        <ol className="channel-list" ref={listRef} aria-live="polite">
          {shown.map((m) => (
            <li key={m.id} className={`channel-message is-${m.who}`}>
              <Avatar who={m.who} />
              <div>
                <p className="channel-meta">
                  <span className="channel-who">{SPEAKERS[m.who].name}</span>
                  <span className="channel-role">{SPEAKERS[m.who].role}</span>
                  <span className="channel-day">Day {m.day}</span>
                </p>
                <p className="channel-text">
                  <RichText text={m.text} />
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
