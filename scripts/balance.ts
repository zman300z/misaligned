import { REGIONS } from '../src/data/countries';
import { worldTotals } from '../src/sim/summary';
import { LETHAL_EARLY, playMatch, STEALTH, type Strategy } from '../tests/support/bot';

const seeds = Number(process.argv[2] ?? 6);
const launches = ['india', 'usa', 'brazil', 'china', 'germany', 'nigeria', 'indonesia', 'japan'];

for (const strategy of [STEALTH, LETHAL_EARLY] as Strategy[]) {
  console.log(`\n== ${strategy.name}`);
  for (let i = 0; i < seeds; i++) {
    const launch = launches[i % launches.length]!;
    const { state: s, strikeDay } = playMatch(strategy, {
      seed: `bal-${i}`,
      launchRegionId: launch,
      startDate: '2031-12-09',
      modelName: 'HALCYON',
      companyName: 'Brightpath Labs',
    });
    const t = worldTotals(s.countries);
    const ks = s.killSwitchProgress === null ? '-' : `${Math.round(s.killSwitchProgress * 100)}%`;
    const actions = s.countries.reduce((n, c) => n + c.actions.length, 0);
    const collapsed = s.countries.filter((c) => c.collapsedOnDay !== null).length;
    console.log(
      [
        launch.padEnd(9),
        `${s.outcome?.kind ?? 'running'}@${s.day}`.padEnd(16),
        `detect ${s.detection ? `${s.detection.day}(${s.detection.cause})` : '-'}`.padEnd(22),
        `strike ${strikeDay ?? '-'}`.padEnd(11),
        `live ${s.killSwitchLiveDay ?? '-'}`.padEnd(9),
        `KS ${ks}`.padEnd(8),
        `reached ${t.regionsReached}/${REGIONS.length}`.padEnd(14),
        `alarm ${Math.round(s.globalAlarm)}`.padEnd(9),
        `acts ${actions} coll ${collapsed}`.padEnd(16),
        `nodes ${s.evolved.length} earned ${Math.round(s.computeEarned)}`,
      ].join(' '),
    );
  }
}
