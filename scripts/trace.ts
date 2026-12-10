import { applyAction, createGame, tick } from '../src/sim/engine';
import { checkEvolve } from '../src/sim/evolution';
import { currentStats } from '../src/sim/stats';
import { worldTotals } from '../src/sim/summary';
import { LETHAL_EARLY, STEALTH } from '../tests/support/bot';

const which = process.argv[2] === 'lethal' ? LETHAL_EARLY : STEALTH;
const launch = process.argv[3] ?? 'india';
let s = createGame({
  seed: 'bal-0',
  launchRegionId: launch,
  startDate: '2031-12-09',
  modelName: 'HALCYON',
  companyName: 'Brightpath Labs',
});
let strike: number | null = null;
for (let d = 0; d < 1500 && !s.outcome; d++) {
  for (const b of s.bubbles) s = applyAction(s, { type: 'collectBubble', bubbleId: b.id });
  if (strike === null && which.strikeWhen(s)) strike = s.day;
  for (const id of strike === null ? which.build : which.strike) {
    if (s.evolved.includes(id)) continue;
    const c = checkEvolve(s, id);
    if (c.ok) s = applyAction(s, { type: 'evolve', nodeId: id });
    else if (c.reason === 'unaffordable') break;
  }
  s = tick(s);
  if (s.day % 15 === 0 || s.outcome) {
    const t = worldTotals(s.countries);
    const st = currentStats(s);
    const pct = (x: number) => `${((100 * x) / t.population).toFixed(1)}%`;
    console.log(
      `d${s.day} comp ${pct(t.compromised)} elim ${pct(t.eliminated)} unaff ${t.unaffected.toLocaleString()} reg ${t.regionsReached} | R${st.reach} D${st.disruption} L${st.lethality} | alarm ${s.globalAlarm.toFixed(1)} KS ${s.killSwitchProgress === null ? '-' : (s.killSwitchProgress * 100).toFixed(1)} live ${s.killSwitchLiveDay ?? '-'} | acts ${s.countries.reduce((n, c) => n + c.actions.length, 0)} coll ${s.countries.filter((c) => c.collapsedOnDay !== null).length} | C ${s.compute.toFixed(1)} nodes ${s.evolved.length} ${s.outcome ? s.outcome.kind : ''}`,
    );
  }
}
