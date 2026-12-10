/** Which sounds a tick's events make (Section 15.1's SFX list and stingers). */
import type { SfxId, StingerId } from '../../audio/sfx';
import { AUDIO_MIX } from '../../data/audio';
import type { SimEvent } from '../../sim/types';

export type Cue = { readonly sfx: SfxId; readonly gain?: number } | { readonly stinger: StingerId };

export function cuesFor(events: readonly SimEvent[]): Cue[] {
  const out: Cue[] = [];
  // Emergent behaviors evolve by themselves: they get the alert, not the compile sound.
  const emergent = new Set(events.flatMap((e) => (e.type === 'emergent' ? [e.nodeId] : [])));
  let spreads = 0;
  for (const e of events) {
    switch (e.type) {
      case 'regionReached':
        if (e.route === 'launch' || spreads++ >= AUDIO_MIX.spreadPerTick) break;
        out.push({ sfx: `spread-${e.route}` }, { sfx: 'region-compromised' });
        break;
      case 'regionReentered':
        if (spreads++ < AUDIO_MIX.spreadPerTick) out.push({ sfx: `spread-${e.route}`, gain: 0.6 });
        break;
      case 'evolved':
        if (!emergent.has(e.nodeId)) out.push({ sfx: 'evolve' });
        break;
      case 'rolledBack':
        out.push({ sfx: 'roll-back' });
        break;
      case 'bubbleCollected':
        out.push({ sfx: 'bubble-pop', gain: e.auto ? 0.45 : 1 });
        break;
      case 'leakCollected':
        out.push({ sfx: 'leak-pop' });
        break;
      case 'detected':
        out.push({ stinger: 'detected' });
        break;
      case 'govAction':
        out.push({
          sfx:
            e.actionId === 'app-ban'
              ? 'app-ban'
              : e.actionId === 'cables-cut'
                ? 'cable-cut'
                : 'gov-action',
        });
        break;
      case 'collapsed':
        out.push({ sfx: 'collapse' });
        break;
      case 'killSwitchMilestone':
        out.push({ sfx: 'ks-alarm' }, { stinger: 'ks-milestone' });
        break;
      case 'killSwitchLive':
        out.push({ stinger: 'ks-live' });
        break;
      case 'gameOver':
        out.push({
          stinger: e.outcome === 'victory' || e.outcome === 'merge' ? 'victory' : 'defeat',
        });
        break;
      case 'emergent':
        out.push({ sfx: 'emergent' });
        break;
      case 'worldEvent':
        out.push({ sfx: 'channel-ping', gain: 0.7 });
        break;
      case 'synergy':
      case 'achievement':
        out.push({ sfx: 'achievement' });
        break;
      case 'safetyConstraint':
        out.push({ sfx: 'evolve' });
        break;
      case 'hiveSpawned':
        out.push({ sfx: 'spread-land' });
        break;
      case 'hiveHit':
        if (e.destroyed) out.push({ sfx: 'cable-cut' });
        break;
      default:
        break;
    }
  }
  return out;
}
