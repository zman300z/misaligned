/**
 * Plain-words summaries of world events, for their toasts: what changed, where and
 * for how long.
 */
import type { Route } from '../../data/balance';
import type { EventEffect } from '../../data/worldEvents';

const ROUTE_NAMES: Readonly<Record<Route, string>> = {
  land: 'Land borders',
  cable: 'Undersea cables',
  satellite: 'Satellite links',
};

/** "+60%" or "−30%" for a multiplier. */
export function percentChange(multiplier: number): string {
  const pct = Math.round(Math.abs(multiplier - 1) * 100);
  return multiplier >= 1 ? `+${pct}%` : `−${pct}%`;
}

/** One short line per effect. `where` is the region's name, or null for the world. */
export function eventEffectLines(effect: EventEffect, where: string | null): string[] {
  const lines: string[] = [];
  const place = where ? `in ${where}` : 'everywhere';
  const lasting = effect.days ? ` for ${effect.days} days` : '';
  if (effect.reach !== undefined)
    lines.push(`Spread ${percentChange(effect.reach)} ${place}${lasting}`);
  if (effect.crossing !== undefined) {
    lines.push(
      `Crossings from ${where ?? 'every region'} ${percentChange(effect.crossing)}${lasting}`,
    );
  }
  for (const [route, m] of Object.entries(effect.routes ?? {}) as [Route, number][]) {
    lines.push(
      m === 0
        ? `${ROUTE_NAMES[route]} shut${lasting}`
        : `${ROUTE_NAMES[route]} ${percentChange(m)}${lasting}`,
    );
  }
  if (effect.research !== undefined) {
    lines.push(`Kill Switch research ${percentChange(effect.research)}${lasting}`);
  }
  if (effect.alarm !== undefined) lines.push(`Alarm ${percentChange(effect.alarm)}${lasting}`);
  if (effect.income !== undefined)
    lines.push(`COMPUTE income ${percentChange(effect.income)}${lasting}`);
  if (effect.compromise) {
    lines.push(
      `${Math.round(effect.compromise * 100)}% of ${where ?? 'the world'} compromised at once`,
    );
  }
  if (effect.localAlarm) {
    lines.push(`Alarm ${place} ${effect.localAlarm > 0 ? '+' : '−'}${Math.abs(effect.localAlarm)}`);
  }
  if (effect.globalSpike) lines.push(`Global alarm +${effect.globalSpike}`);
  if (effect.leaks)
    lines.push(`${effect.leaks} Leak bubble${effect.leaks === 1 ? '' : 's'} appear`);
  if (effect.knockback) {
    lines.push(`Kill Switch research −${Math.round(effect.knockback * 100)} points`);
  }
  if (effect.compute) lines.push(`+${effect.compute} COMPUTE`);
  return lines;
}
