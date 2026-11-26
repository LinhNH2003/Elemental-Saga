import test from 'node:test';
import assert from 'node:assert/strict';
import { getTalentBranchNodes } from '../content/talents';
import { createInitialSave } from '../persistence/saveManager';
import { createDefaultBreakthroughCores } from './talentTree';
import {
  getNodeItemRequirements,
  getNodePathEdgeIds,
  getTierProgressSummary,
} from './talentTreeViewModel';

test('getNodeItemRequirements surfaces live crystal, core, and astral shard ownership and permanent unlock bypass', () => {
  const save = createInitialSave(Date.now(), 'fire');
  save.inventory.materials.fire = 3;
  save.inventory.breakthroughCores = createDefaultBreakthroughCores('fire');
  save.player.astralShards = 1;

  // Tier 4 Fire breakthrough requires 1 Fire Core + Fire Crystals
  const fireNodes = getTalentBranchNodes('fire');
  const t4Node = fireNodes.find((n) => n.tier === 4);
  assert.ok(t4Node, 'Expected Tier 4 Fire node');

  const summary = getNodeItemRequirements(save, t4Node.id);
  assert.equal(summary.hasItemCost, true);
  assert.equal(summary.permanentlyUnlocked, false);
  const coreRow = summary.rows.find((r) => r.kind === 'core');
  const crystalRow = summary.rows.find((r) => r.kind === 'crystal');
  assert.ok(coreRow && coreRow.owned === 1 && coreRow.required >= 1 && coreRow.satisfied === true);
  assert.ok(crystalRow && crystalRow.owned === 3 && crystalRow.satisfied === false);
  assert.equal(summary.allSatisfied, false);

  // Marking node permanently unlocked satisfies all item checks regardless of stock
  save.player.unlockedTalentNodes = [...(save.player.unlockedTalentNodes ?? []), t4Node.id];
  const unlockedSummary = getNodeItemRequirements(save, t4Node.id);
  assert.equal(unlockedSummary.permanentlyUnlocked, true);
  assert.equal(unlockedSummary.allSatisfied, true);
  assert.ok(unlockedSummary.rows.every((r) => r.satisfied));
});

test('getTierProgressSummary returns accurate 5-tier breakdown for every elemental branch', () => {
  const save = createInitialSave(Date.now(), 'fire');
  save.player.level = 10;
  save.inventory.materials.fire = 20;

  const tiers = getTierProgressSummary(save, 'fire');
  assert.equal(tiers.length, 5);
  assert.deepEqual(
    tiers.map((t) => t.tier),
    [1, 2, 3, 4, 5],
  );
  assert.equal(tiers[0].totalNodes, 1);
  assert.equal(tiers[0].hasUpgradeable, true);
  assert.equal(tiers[3].isBreakthroughTier, true);
  assert.equal(tiers[3].totalNodes, 2);
  assert.equal(tiers[4].isApexTier, true);
  assert.equal(tiers[4].totalNodes, 1);
});

test('getNodePathEdgeIds traces full ancestor chain to Tier 1 and direct child edges', () => {
  const fireNodes = getTalentBranchNodes('fire');
  const t4Node = fireNodes.find((n) => n.tier === 4)!;
  const t5Node = fireNodes.find((n) => n.tier === 5)!;
  const t1Node = fireNodes.find((n) => n.tier === 1)!;

  const path = getNodePathEdgeIds(fireNodes, t4Node.id);
  assert.ok(path.ancestorEdges.size >= 3, 'Tier 4 node should trace edges back through T3 -> T2 -> T1');
  assert.ok(path.relatedNodeIds.has(t1Node.id), 'Ancestor trace should reach Tier 1 root');
  assert.ok(path.descendantEdges.has(`${t4Node.id}->${t5Node.id}`), 'Should include outgoing edge to Tier 5 Apex');
});
