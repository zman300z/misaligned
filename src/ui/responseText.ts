/**
 * Words and labels for humanity's response, shared by the HUD, the map and the
 * Country Card.
 */
import { DETECTION } from '../data/balance';
import { REGION_BY_ID } from '../data/countries';
import { govAction, type GovActionId } from '../data/govActions';
import { fundsKillSwitch } from '../sim/killswitch';
import type { CountryState } from '../sim/types';

const LEVELS: readonly { at: number; word: string }[] = [
  { at: 80, word: 'Panic' },
  { at: 55, word: 'Alarmed' },
  { at: 30, word: 'Worried' },
  { at: DETECTION.globalAlarm, word: 'Suspicious' },
  { at: 3, word: 'Curious' },
  { at: 0, word: 'Calm' },
];

export function alarmWord(alarm: number): string {
  return LEVELS.find((l) => alarm >= l.at)?.word ?? 'Calm';
}

export interface Chip {
  readonly key: string;
  readonly label: string;
  readonly tone: 'action' | 'collapsed' | 'funding' | 'patch';
  readonly icon?: ReturnType<typeof govAction>['icon'];
}

/** Status chips for a region (Section 4.6): its government actions and Kill Switch role. */
export function regionChips(country: CountryState, researching: boolean): Chip[] {
  if (country.collapsedOnDay !== null) {
    return [
      { key: 'collapsed', label: `Collapsed on Day ${country.collapsedOnDay}`, tone: 'collapsed' },
    ];
  }
  const chips: Chip[] = country.actions.map((id) => {
    const a = govAction(id);
    return { key: id, label: a.chip, tone: 'action', icon: a.icon };
  });
  const region = REGION_BY_ID[country.id];
  if (researching && region && fundsKillSwitch(region, country)) {
    chips.push({ key: 'funding', label: 'Funding Kill Switch', tone: 'funding', icon: 'lab' });
  }
  if (country.patch > 0) {
    chips.push({
      key: 'patch',
      label: `Kill Switch ${Math.round(country.patch * 100)}% deployed`,
      tone: 'patch',
    });
  }
  return chips;
}

/** Mild actions don't get a map marker; they still show on the Country Card. */
const MAP_WORTHY: ReadonlySet<GovActionId> = new Set([
  'app-ban',
  'cables-cut',
  'satellite-block',
  'data-center-seizure',
  'air-gap',
  'return-to-analog',
  'martial-law',
]);

export interface Marker {
  readonly id: string;
  readonly action: GovActionId;
  readonly count: number;
  readonly patched: boolean;
}

export function markersFor(countries: readonly CountryState[]): Marker[] {
  const markers: Marker[] = [];
  for (const c of countries) {
    if (c.collapsedOnDay !== null) continue;
    const serious = c.actions.filter((a) => MAP_WORTHY.has(a));
    const strongest = serious[serious.length - 1];
    if (!strongest) continue;
    markers.push({ id: c.id, action: strongest, count: serious.length, patched: c.patch > 0 });
  }
  return markers;
}
