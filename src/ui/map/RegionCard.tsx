import { REGION_BY_ID } from '../../data/countries';
import { useGameStore } from '../../store/gameStore';
import { EERIE_STRENGTH, useSettingsStore } from '../../store/settingsStore';
import { useStageStore } from '../../store/stageStore';
import { useSubliminal } from '../eerie/useSubliminal';
import { whisperFor } from '../eerie/whisper';
import { RegionFacts } from './RegionFacts';
import { RegionLive } from './RegionLive';

/**
 * A region's facts and live numbers during a match. The tooltip version can carry one
 * whispered line in HALCYON's voice, and the name can glitch for a few frames.
 */
export function RegionCard({ regionId, compact = false }: { regionId: string; compact?: boolean }) {
  const region = REGION_BY_ID[regionId];
  const name = useSubliminal('region', region?.name ?? '');
  const unease = useStageStore((s) => s.unease);
  const strength = useSettingsStore((s) => EERIE_STRENGTH[s.eerie]);
  const whisper = useGameStore((s) => {
    if (!compact || !s.game) return null;
    const country = s.game.countries.find((c) => c.id === regionId);
    return country ? whisperFor(country, s.game.day, unease, strength) : null;
  });
  if (!region) return null;
  return (
    <RegionFacts
      region={region}
      compact={compact}
      name={name}
      live={<RegionLive regionId={regionId} compact={compact} />}
      footer={whisper ? <p className="region-whisper">{whisper}</p> : undefined}
    />
  );
}
