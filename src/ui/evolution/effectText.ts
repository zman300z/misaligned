/**
 * Plain-language text for evolution nodes, built from the numbers in
 * src/data/evolution.ts so the screen never disagrees with the simulation.
 */
import { KILL_SWITCH } from '../../data/balance';
import type { Infrastructure, WealthTier } from '../../data/countries';
import {
  NODE_BY_ID,
  NODES,
  TREES,
  type EvolutionNode,
  type NodeEffects,
  type Requirement,
} from '../../data/evolution';
import { INFRASTRUCTURE_LABELS, WEALTH_LABELS } from '../regionText';

export type EffectTone = 'reach' | 'disruption' | 'lethality' | 'neutral';

export interface EffectLine {
  readonly text: string;
  readonly tone: EffectTone;
}

const pct = (share: number) => `${Math.round(share * 100)}%`;
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

function listWords(words: readonly string[], joiner: 'and' | 'or'): string {
  if (words.length <= 1) return words.join('');
  return `${words.slice(0, -1).join(', ')} ${joiner} ${words[words.length - 1]}`;
}

/** Groups keys that share a value, so "+10% in high and very high wealth" reads as one line. */
function byValue<K extends string | number>(record: Partial<Record<K, number>>) {
  const groups = new Map<number, K[]>();
  for (const [key, value] of Object.entries(record) as [string, number][]) {
    const k = (/^\d+$/.test(key) ? Number(key) : key) as K;
    groups.set(value, [...(groups.get(value) ?? []), k]);
  }
  return [...groups.entries()].sort((a, b) => b[0] - a[0]);
}

export function effectLines(effects: NodeEffects): EffectLine[] {
  const lines: EffectLine[] = [];
  const { stats } = effects;
  if (stats?.reach) lines.push({ text: `${signed(stats.reach)} Reach`, tone: 'reach' });
  if (stats?.disruption) {
    lines.push({ text: `${signed(stats.disruption)} Disruption`, tone: 'disruption' });
  }
  if (stats?.lethality) {
    lines.push({ text: `${signed(stats.lethality)} Lethality`, tone: 'lethality' });
  }
  if (effects.killSwitch) {
    const change = effects.killSwitch * KILL_SWITCH.requirementPerPoint;
    lines.push({ text: `Kill Switch ${pct(change)} harder to build`, tone: 'neutral' });
  }
  for (const [value, keys] of byValue<Infrastructure>(effects.infrastructure ?? {})) {
    const names = keys.map((k) => INFRASTRUCTURE_LABELS[k].toLowerCase());
    lines.push({
      text: `+${pct(value)} reach in ${listWords(names, 'and')} regions`,
      tone: 'reach',
    });
  }
  for (const [value, keys] of byValue<WealthTier>(effects.wealth ?? {})) {
    const names = keys.map((k) => WEALTH_LABELS[k].toLowerCase());
    lines.push({
      text: `+${pct(value)} reach in ${listWords(names, 'and')} wealth regions`,
      tone: 'reach',
    });
  }
  const routeNames = { land: 'land border', cable: 'undersea cable', satellite: 'satellite' };
  for (const [route, value] of Object.entries(effects.routes ?? {}) as [
    keyof typeof routeNames,
    number,
  ][]) {
    lines.push({ text: `+${pct(value)} ${routeNames[route]} spread`, tone: 'reach' });
  }
  if (effects.computePerDay) {
    lines.push({ text: `+${effects.computePerDay} COMPUTE a day`, tone: 'neutral' });
  }
  if (effects.penaltyResist) {
    lines.push({
      text: `Audits and App Store Bans ${pct(effects.penaltyResist)} weaker`,
      tone: 'neutral',
    });
  }
  if (effects.regulationResist) {
    lines.push({
      text: `Regulation ${pct(effects.regulationResist)} weaker; rich regions act slower`,
      tone: 'neutral',
    });
  }
  if (effects.banBypass) {
    lines.push({
      text: `${pct(effects.banBypass)} of spread gets past App Store Bans`,
      tone: 'neutral',
    });
  }
  if (effects.airGapBypass) {
    lines.push({
      text: `Crosses National Air-Gaps at ${pct(effects.airGapBypass)} of the usual rate`,
      tone: 'neutral',
    });
  }
  if (effects.disruptionAlarm) {
    lines.push({
      text: `Disruption raises ${pct(Math.abs(effects.disruptionAlarm))} less alarm`,
      tone: 'neutral',
    });
  }
  if (effects.regulatedAlarm) {
    lines.push({ text: 'Raises alarm faster in high-regulation regions', tone: 'neutral' });
  }
  if (effects.killSwitchFunding) {
    lines.push({
      text: `Kill Switch funding grows ${pct(Math.abs(effects.killSwitchFunding))} slower`,
      tone: 'neutral',
    });
  }
  if (effects.deploymentResist) {
    lines.push({
      text: `A deployed Kill Switch frees ${pct(effects.deploymentResist)} fewer people a day`,
      tone: 'neutral',
    });
  }
  if (effects.emergentChance) {
    lines.push({
      text: `Emergent Behaviors ${pct(Math.abs(effects.emergentChance))} less likely`,
      tone: 'neutral',
    });
  }
  if (effects.killSwitchKnockback) {
    lines.push({
      text: `Knocks Kill Switch research back ${pct(effects.killSwitchKnockback)}`,
      tone: 'neutral',
    });
  }
  if (effects.seedConnected) {
    lines.push({
      text: 'Once: reaches every unreached region with an open cable or satellite link',
      tone: 'reach',
    });
  }
  return lines;
}

function nodeName(id: string): string {
  return NODE_BY_ID.get(id)?.name ?? id;
}

/** "Needs App Store Listing 1", "Needs any 2 other Distribution nodes", and so on. */
export function requirementText(requirement: Requirement, node: EvolutionNode): string {
  if ('allOf' in requirement) return `Needs ${listWords(requirement.allOf.map(nodeName), 'and')}`;
  if ('anyOf' in requirement) return `Needs ${listWords(requirement.anyOf.map(nodeName), 'or')}`;
  if ('count' in requirement) {
    if (requirement.of === 'tree') {
      const tree = TREES.find((t) => t.id === node.tree)?.name ?? node.tree;
      return `Needs any ${requirement.count} other ${tree} nodes`;
    }
    return `Needs any ${requirement.count} of ${listWords(requirement.of.map(nodeName), 'or')}`;
  }
  return 'Only after humanity starts building the Kill Switch';
}

/** Ids of the nodes a tree draws lines from, for each node. */
export function linksTo(node: EvolutionNode): readonly string[] {
  if (node.links) return node.links;
  return (node.requires ?? []).flatMap((r) =>
    'allOf' in r ? r.allOf : 'anyOf' in r ? r.anyOf : 'count' in r && r.of !== 'tree' ? r.of : [],
  );
}

/** Sanity check used by tests: every link points at a node in the same tree. */
export function linkProblems(): string[] {
  return NODES.flatMap((node) =>
    linksTo(node)
      .filter((id) => NODE_BY_ID.get(id)?.tree !== node.tree)
      .map((id) => `${node.id} links to ${id}`),
  );
}
