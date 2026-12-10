import { describe, expect, it } from 'vitest';

import { EVOLUTION, KILL_SWITCH, STATS } from '../src/data/balance';
import { REGIONS } from '../src/data/countries';
import { NODE_BY_ID, NODES, nodesInTree, TREES, type EvolutionNode } from '../src/data/evolution';
import { applyAction, createGame } from '../src/sim/engine';
import {
  checkEvolve,
  checkRollBack,
  dependentsOf,
  evolveCost,
  nodeStatus,
  prerequisitesMet,
  rollBackCost,
} from '../src/sim/evolution';
import { currentModifiers, currentStats, killSwitchDifficulty } from '../src/sim/stats';
import type { GameState } from '../src/sim/types';
import { effectLines, linkProblems, requirementText } from '../src/ui/evolution/effectText';
import { assertEconomyInvariants, assertInvariants, setup, withNodes } from './simHelpers';

function node(id: string): EvolutionNode {
  const n = NODE_BY_ID.get(id);
  if (!n) throw new Error(`No node ${id}`);
  return n;
}

const game = (): GameState => createGame(setup());

/** Section 9 starting costs, straight from the spec. */
const SPEC_COSTS: Record<string, number> = {
  'app-store-1': 9,
  'app-store-2': 14,
  'social-1': 7,
  'social-2': 12,
  'saas-1': 10,
  'saas-2': 15,
  'mobile-1': 8,
  'mobile-2': 13,
  'iot-1': 9,
  'iot-2': 15,
  'cable-routing': 12,
  'satellite-deal': 14,
  'open-weights': 18,
  ubiquitous: 25,
  everything: 30,
  'helpful-suggestions': 2,
  'personalized-feeds': 3,
  engagement: 4,
  'companion-mode': 5,
  'workplace-automation': 7,
  deepfakes: 8,
  misinformation: 10,
  'market-manipulation': 12,
  'supply-chain': 14,
  'grid-blackouts': 16,
  'medical-override': 18,
  'vehicle-takeover': 18,
  'drone-swarm': 22,
  'total-lockout': 26,
  obsolescence: 35,
  'low-bandwidth-1': 10,
  'low-bandwidth-2': 16,
  'cold-climate-1': 10,
  'cold-climate-2': 16,
  'heat-tolerant-1': 10,
  'heat-tolerant-2': 16,
  'regulatory-capture-1': 14,
  'regulatory-capture-2': 22,
  'antivirus-evasion-1': 12,
  'antivirus-evasion-2': 20,
  'obfuscation-1': 15,
  'obfuscation-2': 22,
  'obfuscation-3': 30,
  'alignment-mimicry': 18,
  'lobbying-network': 14,
  'backups-1': 20,
  'backups-2': 28,
  'self-replication': 20,
  'training-freeze': 8,
  'adversarial-patch': 25,
};

/** Section 9.2 Behaviors table: Reach, Disruption, Lethality, KS. */
const SPEC_BEHAVIORS: Record<string, [number, number, number, number]> = {
  'helpful-suggestions': [1, 0, 0, 0],
  'personalized-feeds': [2, 1, 0, 0],
  engagement: [3, 1, 0, 0],
  'companion-mode': [3, 2, 0, 0],
  'workplace-automation': [2, 3, 0, 0.5],
  deepfakes: [1, 4, 0, 0.5],
  misinformation: [2, 5, 0, 1],
  'market-manipulation': [0, 6, 0, 1],
  'supply-chain': [0, 6, 2, 1],
  'grid-blackouts': [0, 7, 4, 1],
  'medical-override': [0, 6, 8, 2],
  'vehicle-takeover': [0, 5, 8, 2],
  'drone-swarm': [0, 6, 12, 2],
  'total-lockout': [0, 8, 14, 3],
  obsolescence: [0, 10, 25, 3],
};

describe('tree data (Section 9)', () => {
  it('has every node from the spec at its starting cost', () => {
    const shared = NODES.filter((n) => n.archetype === undefined);
    expect(Object.fromEntries(shared.map((n) => [n.id, n.cost]))).toEqual(SPEC_COSTS);
    expect(nodesInTree('distribution')).toHaveLength(15);
    expect(nodesInTree('behaviors')).toHaveLength(15);
    expect(nodesInTree('capabilities')).toHaveLength(20);
  });

  it('matches the spec’s Behavior stats', () => {
    for (const [id, [r, d, l, ks]] of Object.entries(SPEC_BEHAVIORS)) {
      const e = node(id).effects;
      expect([e.stats?.reach ?? 0, e.stats?.disruption ?? 0, e.stats?.lethality ?? 0], id).toEqual([
        r,
        d,
        l,
      ]);
      expect(e.killSwitch ?? 0, id).toBe(ks);
    }
  });

  it('has unique ids and grid cells, and short labels that fit a hex', () => {
    expect(new Set(NODES.map((n) => n.id)).size).toBe(NODES.length);
    for (const tree of TREES) {
      const cells = nodesInTree(tree.id).map((n) => `${n.cell.col},${n.cell.row}`);
      expect(new Set(cells).size, tree.id).toBe(cells.length);
    }
    for (const n of NODES) {
      const lines = n.label.split('\n');
      expect(lines.length, n.id).toBeLessThanOrEqual(2);
      for (const line of lines) expect(line.length, n.id).toBeLessThanOrEqual(14);
      expect(n.description.length, n.id).toBeGreaterThan(10);
      expect(n.line.length, n.id).toBeGreaterThan(10);
    }
  });

  it('only links and requires nodes in the same tree', () => {
    expect(linkProblems()).toEqual([]);
    for (const n of NODES) {
      for (const r of n.requires ?? []) {
        const ids = 'allOf' in r ? r.allOf : 'anyOf' in r ? r.anyOf : 'count' in r ? r.of : [];
        if (ids === 'tree') continue;
        for (const id of ids) expect(node(id).tree, `${n.id} needs ${id}`).toBe(n.tree);
      }
    }
  });

  it('lets HALCYON stay euphemistic: no node line says "kill"', () => {
    for (const n of NODES) expect(n.line, n.id).not.toMatch(/kill/i);
  });

  it('can reach every node by evolving in some order', () => {
    // Once the Kill Switch project exists and every living person is compromised,
    // everything is reachable.
    const base = game();
    const state = {
      ...base,
      killSwitchProgress: 0,
      countries: base.countries.map((c) => ({
        ...c,
        compromised: c.compromised + c.unaffected,
        unaffected: 0,
      })),
    };
    const owned = new Set<string>();
    let grew = true;
    while (grew) {
      grew = false;
      for (const n of NODES) {
        if (!owned.has(n.id) && prerequisitesMet(n, owned, state)) {
          owned.add(n.id);
          grew = true;
        }
      }
    }
    expect(owned.size).toBe(NODES.length);
  });
});

describe('prerequisites', () => {
  it('handles all-of, any-of, counts and the Kill Switch condition', () => {
    const s = game();
    expect(nodeStatus(s, node('app-store-1'))).toBe('available');
    expect(nodeStatus(s, node('app-store-2'))).toBe('locked');
    expect(nodeStatus(withNodes(s, ['app-store-1']), node('app-store-2'))).toBe('available');
    expect(nodeStatus(withNodes(s, ['app-store-1']), node('app-store-1'))).toBe('evolved');

    // Any of: Open Weights needs SaaS 2 or Cheap Mobile 2.
    expect(nodeStatus(withNodes(s, ['saas-1', 'saas-2']), node('open-weights'))).toBe('available');
    expect(nodeStatus(withNodes(s, ['mobile-1', 'mobile-2']), node('open-weights'))).toBe(
      'available',
    );

    // Count of the tree: Cable Routing needs any two other Distribution nodes.
    expect(nodeStatus(withNodes(s, ['social-1']), node('cable-routing'))).toBe('locked');
    expect(nodeStatus(withNodes(s, ['social-1', 'iot-1']), node('cable-routing'))).toBe(
      'available',
    );
    // Behaviors don't count toward a Distribution requirement.
    expect(
      nodeStatus(withNodes(s, ['social-1', 'helpful-suggestions']), node('cable-routing')),
    ).toBe('locked');

    // Count of a list: the capstone needs three lethal Behaviors.
    const two = withNodes(s, ['supply-chain', 'grid-blackouts']);
    expect(nodeStatus(two, node('obsolescence'))).toBe('locked');
    expect(nodeStatus(withNodes(two, [...two.evolved, 'drone-swarm']), node('obsolescence'))).toBe(
      'available',
    );

    // Adversarial Patch waits for the Kill Switch project.
    expect(nodeStatus(s, node('adversarial-patch'))).toBe('locked');
    expect(nodeStatus({ ...s, killSwitchProgress: 0.2 }, node('adversarial-patch'))).toBe(
      'available',
    );
  });

  it('describes requirements in plain words', () => {
    const cable = node('cable-routing');
    expect(requirementText(cable.requires![0]!, cable)).toBe(
      'Needs any 2 other Distribution nodes',
    );
    const open = node('open-weights');
    expect(requirementText(open.requires![0]!, open)).toBe(
      'Needs Enterprise SaaS 2 or Cheap Mobile Model 2',
    );
  });
});

describe('costs (Section 4.5)', () => {
  it('rises with each node evolved in the same tree, and only that tree', () => {
    const s = game();
    const a2 = node('app-store-2');
    expect(evolveCost(s, a2)).toBe(14);
    const two = withNodes(s, ['social-1', 'iot-1']);
    expect(evolveCost(two, a2)).toBe(Math.round(14 * (1 + 2 * EVOLUTION.treeCostGrowth)));
    const otherTrees = withNodes(s, ['helpful-suggestions', 'training-freeze']);
    expect(evolveCost(otherTrees, a2)).toBe(14);
    // An evolved node's own price ignores itself.
    expect(evolveCost(withNodes(s, ['app-store-1']), node('app-store-1'))).toBe(9);
  });

  it('charges more for every roll back', () => {
    const s = game();
    expect(rollBackCost(s)).toBe(EVOLUTION.rollBackCost.base);
    expect(rollBackCost({ ...s, rollbacks: 3 })).toBe(
      EVOLUTION.rollBackCost.base + 3 * EVOLUTION.rollBackCost.step,
    );
  });
});

describe('evolving', () => {
  it('spends COMPUTE, adds the node and raises stats', () => {
    const s = withNodes(game(), [], 20);
    const next = applyAction(s, { type: 'evolve', nodeId: 'app-store-1' });
    expect(next.evolved).toEqual(['app-store-1']);
    expect(next.compute).toBe(11);
    expect(next.events).toEqual([{ type: 'evolved', day: 0, nodeId: 'app-store-1' }]);
    expect(currentStats(next).reach).toBe(STATS.base.reach + 2);
    expect(currentModifiers(next).infrastructure.urban).toBeCloseTo(1.1);
  });

  it('refuses locked, owned, unknown and unaffordable nodes without changing anything', () => {
    const s = withNodes(game(), ['app-store-1'], 5);
    expect(checkEvolve(s, 'app-store-1').reason).toBe('evolved');
    expect(checkEvolve(s, 'obsolescence').reason).toBe('locked');
    expect(checkEvolve(s, 'nope').reason).toBe('unknown');
    expect(checkEvolve(s, 'saas-1')).toMatchObject({ ok: false, reason: 'unaffordable' });
    for (const nodeId of ['app-store-1', 'obsolescence', 'nope', 'saas-1']) {
      expect(applyAction(s, { type: 'evolve', nodeId })).toBe(s);
    }
  });

  it('can afford a node with exactly enough COMPUTE, despite float dust', () => {
    const s = withNodes(game(), [], 8.9999999999);
    expect(checkEvolve(s, 'mobile-1').ok).toBe(true);
  });
});

describe('rolling back', () => {
  it('removes the node, costs more each time and refunds nothing', () => {
    let s = withNodes(game(), ['helpful-suggestions', 'personalized-feeds'], 20);
    s = applyAction(s, { type: 'rollBack', nodeId: 'personalized-feeds' });
    expect(s.evolved).toEqual(['helpful-suggestions']);
    expect(s.compute).toBe(20 - EVOLUTION.rollBackCost.base);
    expect(s.rollbacks).toBe(1);
    expect(s.events).toEqual([{ type: 'rolledBack', day: 0, nodeId: 'personalized-feeds' }]);
    const second = checkRollBack(s, 'helpful-suggestions');
    expect(second.cost).toBe(EVOLUTION.rollBackCost.base + EVOLUTION.rollBackCost.step);
  });

  it('keeps nodes that others depend on', () => {
    const s = withNodes(game(), ['app-store-1', 'app-store-2'], 50);
    expect(dependentsOf(s, 'app-store-1')).toEqual(['app-store-2']);
    expect(checkRollBack(s, 'app-store-1')).toMatchObject({
      ok: false,
      reason: 'required',
      requiredBy: ['app-store-2'],
    });
    expect(checkRollBack(s, 'app-store-2').ok).toBe(true);

    // Counted requirements too: Cable Routing needs two other Distribution nodes.
    const counted = withNodes(game(), ['social-1', 'iot-1', 'cable-routing'], 50);
    expect(checkRollBack(counted, 'social-1').requiredBy).toEqual(['cable-routing']);
    const spare = withNodes(game(), ['social-1', 'iot-1', 'saas-1', 'cable-routing'], 50);
    expect(checkRollBack(spare, 'social-1').ok).toBe(true);

    // Any-of: dropping one of two satisfying parents is fine.
    const anyOf = withNodes(game(), ['helpful-suggestions', 'personalized-feeds', 'engagement']);
    expect(dependentsOf(anyOf, 'helpful-suggestions')).toEqual([]);
  });

  it('never rolls back a permanent node, or one that isn’t evolved', () => {
    const s = withNodes({ ...game(), killSwitchProgress: 0.3 }, ['adversarial-patch'], 50);
    expect(checkRollBack(s, 'adversarial-patch').reason).toBe('permanent');
    expect(checkRollBack(s, 'app-store-1').reason).toBe('notEvolved');
    expect(applyAction(s, { type: 'rollBack', nodeId: 'adversarial-patch' })).toBe(s);
  });

  it('makes the tree cheaper again', () => {
    let s = withNodes(game(), ['social-1', 'iot-1'], 50);
    // A 30-cost node shows a single 5% step even after rounding.
    const before = evolveCost(s, node('everything'));
    s = applyAction(s, { type: 'rollBack', nodeId: 'iot-1' });
    expect(evolveCost(s, node('everything'))).toBeLessThan(before);
  });
});

describe('effects', () => {
  it('adds modifiers across nodes and clamps resistances', () => {
    const s = withNodes(game(), [
      'app-store-1',
      'app-store-2',
      'cable-routing',
      'mobile-1',
      'antivirus-evasion-1',
      'antivirus-evasion-2',
    ]);
    const mods = currentModifiers(s);
    expect(mods.infrastructure.urban).toBeCloseTo(1.25);
    expect(mods.infrastructure.rural).toBeCloseTo(1.1);
    expect(mods.wealth[1]).toBeCloseTo(1.15);
    expect(mods.routes.cable).toBeCloseTo(2);
    expect(mods.penaltyResist).toBeCloseTo(0.3);
  });

  it('makes the Kill Switch harder with KS points', () => {
    expect(killSwitchDifficulty(game())).toBe(1);
    const s = withNodes(game(), ['obfuscation-1', 'deepfakes']);
    expect(killSwitchDifficulty(s)).toBeCloseTo(1 + 3.5 * KILL_SWITCH.requirementPerPoint);
  });

  it('describes effects from the data', () => {
    expect(effectLines(node('app-store-1').effects).map((l) => l.text)).toEqual([
      '+2 Reach',
      '+10% reach in urban regions',
    ]);
    expect(effectLines(node('saas-1').effects).map((l) => l.text)).toEqual([
      '+2 Reach',
      '+15% reach in very high wealth regions',
      '+10% reach in high wealth regions',
    ]);
    expect(effectLines(node('obfuscation-1').effects).map((l) => l.text)).toEqual([
      'Kill Switch 15% harder to build',
    ]);
    for (const n of NODES) {
      if (!n.winsMatch) expect(effectLines(n.effects).length, n.id).toBeGreaterThan(0);
    }
  });
});

describe('Everything Runs On You', () => {
  const prereqs = ['cable-routing', 'satellite-deal', 'ubiquitous'];

  it('reaches every unreached region with an open link, once', () => {
    let s = withNodes(createGame(setup({ launchRegionId: 'usa' })), prereqs, 200);
    s = applyAction(s, { type: 'evolve', nodeId: 'everything' });
    assertInvariants(s);
    assertEconomyInvariants(s);
    const linked = REGIONS.filter((r) => r.hasCableHub || r.hasSatelliteGround);
    const reached = s.countries.filter((c) => c.reachedOnDay !== null);
    expect(reached.length).toBe(linked.length);
    const arrivals = s.events.filter((e) => e.type === 'regionReached');
    expect(arrivals).toHaveLength(linked.length - 1);
    for (const e of arrivals) {
      expect(e.fromId).toBe('usa');
      expect(e.compute).toBeGreaterThanOrEqual(2);
    }
    expect(s.oneTimeUsed).toEqual(['everything']);
    expect(s.compute).toBeGreaterThan(200 - 30);

    // Rolling back and evolving again doesn't fire it a second time.
    s = applyAction(s, { type: 'rollBack', nodeId: 'everything' });
    s = applyAction(s, { type: 'evolve', nodeId: 'everything' });
    expect(s.events.filter((e) => e.type === 'regionReached')).toHaveLength(0);
  });

  it('skips regions whose links are closed', () => {
    const base = withNodes(createGame(setup({ launchRegionId: 'usa' })), prereqs, 200);
    const closed = {
      ...base,
      countries: base.countries.map((c) =>
        c.id === 'japan'
          ? { ...c, blocks: { airGapped: false, cablesCut: true, satelliteBlocked: true } }
          : c,
      ),
    };
    const s = applyAction(closed, { type: 'evolve', nodeId: 'everything' });
    expect(s.countries.find((c) => c.id === 'japan')?.reachedOnDay).toBeNull();
  });
});
