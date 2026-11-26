import { ELEMENTS } from '../content/elements';
import { TALENT_NODE_MAP, getTalentBranchNodes } from '../content/talents';
import { ElementId, SaveGame, TalentNodeDef } from '../core/types';
import {
  BREAKTHROUGH_CORE_META,
  evaluateTalentNode,
  getPlayerBreakthroughCores,
} from './talentTree';

export type TalentBranchId = 'mage' | ElementId;

export type NodeItemKind = 'core' | 'crystal' | 'astralShards' | 'essence';

export interface NodeItemRequirementRow {
  kind: NodeItemKind;
  label: string;
  shortLabel: string;
  element?: ElementId;
  colorHex: string;
  owned: number;
  required: number;
  satisfied: boolean;
}

export interface NodeItemSummary {
  hasItemCost: boolean;
  permanentlyUnlocked: boolean;
  allSatisfied: boolean;
  rows: NodeItemRequirementRow[];
}

export interface TierSummary {
  tier: 1 | 2 | 3 | 4 | 5;
  title: string;
  shortTitle: string;
  totalNodes: number;
  activeNodes: number;
  investedPoints: number;
  maxPoints: number;
  hasUpgradeable: boolean;
  isBreakthroughTier: boolean;
  isApexTier: boolean;
}

export const TIER_META: Record<
  1 | 2 | 3 | 4 | 5,
  { title: string; shortTitle: string; subtitle: string; yPct: number }
> = {
  1: { title: 'Tầng 1 · Khởi Nguồn', shortTitle: 'T1', subtitle: 'Nền tảng nguyên tố', yPct: 10 },
  2: { title: 'Tầng 2 · Chuyên Sâu', shortTitle: 'T2', subtitle: 'Định hướng lối chơi', yPct: 30 },
  3: { title: 'Tầng 3 · Tinh Thông', shortTitle: 'T3', subtitle: 'Khuếch đại kỹ năng', yPct: 50 },
  4: { title: 'Tầng 4 · Đột Phá', shortTitle: 'T4', subtitle: 'Chọn 1 trong 2 nhánh', yPct: 71 },
  5: { title: 'Tầng 5 · Tối Thượng', shortTitle: 'T5', subtitle: 'Tuyệt kỹ đỉnh cao', yPct: 91 },
};

/**
 * Returns structured breakthrough/unlock item requirements for any talent node,
 * paired with live player inventory quantities and permanent-unlock status.
 */
export function getNodeItemRequirements(save: SaveGame, nodeId: string): NodeItemSummary {
  const node = TALENT_NODE_MAP[nodeId];
  if (!node || !node.itemCost) {
    return {
      hasItemCost: false,
      permanentlyUnlocked: false,
      allSatisfied: true,
      rows: [],
    };
  }

  const unlockedList = save.player.unlockedTalentNodes ?? [];
  const permanentlyUnlocked = unlockedList.includes(nodeId);
  const cores = getPlayerBreakthroughCores(save);
  const rows: NodeItemRequirementRow[] = [];
  const cost = node.itemCost;

  if (cost.coreElement && cost.coreCount) {
    const owned = cores[cost.coreElement] ?? 0;
    const meta = BREAKTHROUGH_CORE_META[cost.coreElement];
    rows.push({
      kind: 'core',
      label: meta.name,
      shortLabel: meta.shortName,
      element: cost.coreElement,
      colorHex: meta.colorHex,
      owned,
      required: cost.coreCount,
      satisfied: permanentlyUnlocked || owned >= cost.coreCount,
    });
  }

  if (cost.materialElement && cost.materialCount) {
    const owned = save.inventory.materials[cost.materialElement] ?? 0;
    const el = ELEMENTS[cost.materialElement];
    rows.push({
      kind: 'crystal',
      label: `Tinh Thể ${el.name}`,
      shortLabel: `Tinh ${el.name}`,
      element: cost.materialElement,
      colorHex: el.colorHex,
      owned,
      required: cost.materialCount,
      satisfied: permanentlyUnlocked || owned >= cost.materialCount,
    });
  }

  if (cost.astralShards) {
    const owned = save.player.astralShards ?? 0;
    rows.push({
      kind: 'astralShards',
      label: 'Mảnh Tinh Tú',
      shortLabel: 'Mảnh',
      colorHex: '#c084fc',
      owned,
      required: cost.astralShards,
      satisfied: permanentlyUnlocked || owned >= cost.astralShards,
    });
  }

  if (cost.essence) {
    const owned = save.player.essence ?? 0;
    rows.push({
      kind: 'essence',
      label: 'Tinh Hoa',
      shortLabel: 'Tinh Hoa',
      colorHex: '#fde047',
      owned,
      required: cost.essence,
      satisfied: permanentlyUnlocked || owned >= cost.essence,
    });
  }

  return {
    hasItemCost: rows.length > 0,
    permanentlyUnlocked,
    allSatisfied: permanentlyUnlocked || rows.every((r) => r.satisfied),
    rows,
  };
}

/**
 * Computes per-tier investment and readiness metrics for the 5-tier vertical rail.
 */
export function getTierProgressSummary(save: SaveGame, branch: TalentBranchId): TierSummary[] {
  const nodes = getTalentBranchNodes(branch);
  const tiers: (1 | 2 | 3 | 4 | 5)[] = [1, 2, 3, 4, 5];

  return tiers.map((tier) => {
    const tierNodes = nodes.filter((n) => n.tier === tier);
    let activeNodes = 0;
    let investedPoints = 0;
    let maxPoints = 0;
    let hasUpgradeable = false;

    for (const node of tierNodes) {
      const rank = save.player.talents[node.id] ?? 0;
      if (rank > 0) activeNodes += 1;
      investedPoints += rank;
      maxPoints += node.maxRank;
      const ev = evaluateTalentNode(save, node.id);
      if (ev?.canUpgrade) hasUpgradeable = true;
    }

    const meta = TIER_META[tier];
    return {
      tier,
      title: meta.title,
      shortTitle: meta.shortTitle,
      totalNodes: tierNodes.length,
      activeNodes,
      investedPoints,
      maxPoints,
      hasUpgradeable,
      isBreakthroughTier: tier === 4,
      isApexTier: tier === 5,
    };
  });
}

/**
 * Traces all ancestor prerequisite edges (leading into nodeId) and direct outgoing edges
 * (unlocked by nodeId) so hovering or selecting a node highlights its exact upgrade path.
 */
export function getNodePathEdgeIds(
  branchNodes: TalentNodeDef[],
  focusNodeId: string | null,
): { ancestorEdges: Set<string>; descendantEdges: Set<string>; relatedNodeIds: Set<string> } {
  const ancestorEdges = new Set<string>();
  const descendantEdges = new Set<string>();
  const relatedNodeIds = new Set<string>();

  if (!focusNodeId || !TALENT_NODE_MAP[focusNodeId]) {
    return { ancestorEdges, descendantEdges, relatedNodeIds };
  }

  relatedNodeIds.add(focusNodeId);

  // BFS upward through prerequisites
  const visitedUp = new Set<string>([focusNodeId]);
  const queueUp: string[] = [focusNodeId];
  while (queueUp.length > 0) {
    const currId = queueUp.shift()!;
    const curr = TALENT_NODE_MAP[currId];
    if (!curr?.requires) continue;
    for (const parentId of curr.requires) {
      ancestorEdges.add(`${parentId}->${currId}`);
      relatedNodeIds.add(parentId);
      if (!visitedUp.has(parentId)) {
        visitedUp.add(parentId);
        queueUp.push(parentId);
      }
    }
  }

  // Direct outgoing edges from focusNodeId
  for (const candidate of branchNodes) {
    if (candidate.requires?.includes(focusNodeId)) {
      descendantEdges.add(`${focusNodeId}->${candidate.id}`);
      relatedNodeIds.add(candidate.id);
    }
  }

  return { ancestorEdges, descendantEdges, relatedNodeIds };
}
