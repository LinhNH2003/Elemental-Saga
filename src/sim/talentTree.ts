import { ELEMENTS, ELEMENT_IDS } from '../content/elements';
import { SPELL_MAP } from '../content/spells';
import { TALENT_NODES, TALENT_NODE_MAP } from '../content/talents';
import {
  ElementId,
  SaveGame,
  SpellDef,
  SpellLearnRequirement,
  SpellTomeType,
  TalentItemCost,
  TalentNodeDef,
} from '../core/types';
import { spentTalentPoints, totalTalentPointsForLevel } from './characterStats';

export const BREAKTHROUGH_CORE_META: Record<
  ElementId,
  { name: string; shortName: string; colorHex: string; dropHint: string }
> = {
  fire: {
    name: 'Lõi Đột Phá Hỏa',
    shortName: 'Lõi Hỏa',
    colorHex: '#fb923c',
    dropHint: 'Rơi từ Tinh Anh / Boss hệ Hỏa hoặc Điều Chế tại Lò Rèn',
  },
  water: {
    name: 'Lõi Đột Phá Thủy',
    shortName: 'Lõi Thủy',
    colorHex: '#38bdf8',
    dropHint: 'Rơi từ Tinh Anh / Boss hệ Thủy hoặc Điều Chế tại Lò Rèn',
  },
  ice: {
    name: 'Lõi Đột Phá Băng',
    shortName: 'Lõi Băng',
    colorHex: '#67e8f9',
    dropHint: 'Rơi từ Tinh Anh / Boss hệ Băng hoặc Điều Chế tại Lò Rèn',
  },
  lightning: {
    name: 'Lõi Đột Phá Lôi',
    shortName: 'Lõi Lôi',
    colorHex: '#c084fc',
    dropHint: 'Rơi từ Tinh Anh / Boss hệ Lôi hoặc Điều Chế tại Lò Rèn',
  },
  wind: {
    name: 'Lõi Đột Phá Phong',
    shortName: 'Lõi Phong',
    colorHex: '#6ee7b7',
    dropHint: 'Rơi từ Tinh Anh / Boss hệ Phong hoặc Điều Chế tại Lò Rèn',
  },
  earth: {
    name: 'Lõi Đột Phá Thổ',
    shortName: 'Lõi Thổ',
    colorHex: '#f59e0b',
    dropHint: 'Rơi từ Tinh Anh / Boss hệ Thổ hoặc Điều Chế tại Lò Rèn',
  },
  nature: {
    name: 'Lõi Đột Phá Tự Nhiên',
    shortName: 'Lõi Tự Nhiên',
    colorHex: '#4ade80',
    dropHint: 'Rơi từ Tinh Anh / Boss hệ Tự Nhiên hoặc Điều Chế tại Lò Rèn',
  },
  light: {
    name: 'Lõi Đột Phá Quang',
    shortName: 'Lõi Quang',
    colorHex: '#fde047',
    dropHint: 'Rơi từ Tinh Anh / Boss hệ Quang hoặc Điều Chế tại Lò Rèn',
  },
  dark: {
    name: 'Lõi Đột Phá Ám',
    shortName: 'Lõi Ám',
    colorHex: '#a78bfa',
    dropHint: 'Rơi từ Tinh Anh / Boss hệ Ám hoặc Điều Chế tại Lò Rèn',
  },
};

export const SPELL_TOME_META: Record<
  SpellTomeType,
  { name: string; shortName: string; colorHex: string; description: string; dropHint: string }
> = {
  support: {
    name: 'Cổ Thư Phụ Trợ',
    shortName: 'Thư Phụ Trợ',
    colorHex: '#4ade80',
    description: 'Mở khóa phép Cường Hóa, Hồi Phục, Khiên & Chuyển Hóa năng lượng.',
    dropHint: 'Rơi từ Quái Tinh Anh, Boss Tầng, Nhiệm Vụ hoặc Điều Chế tại Lò Rèn',
  },
  control: {
    name: 'Cổ Thư Khống Chế',
    shortName: 'Thư Khống Chế',
    colorHex: '#c084fc',
    description: 'Mở khóa phép Choáng, Trói Chân, Đẩy Lùi, Hút Gom & Gây Mù.',
    dropHint: 'Rơi từ Quái Tinh Anh, Boss Tầng, Nhiệm Vụ hoặc Điều Chế tại Lò Rèn',
  },
  environment: {
    name: 'Cổ Thư Môi Trường',
    shortName: 'Thư Môi Trường',
    colorHex: '#38bdf8',
    description: 'Mở khóa phép tạo Vùng Trận Địa duy trì trên chiến trường 3D.',
    dropHint: 'Rơi từ Quái Tinh Anh, Boss Tầng, Nhiệm Vụ hoặc Điều Chế tại Lò Rèn',
  },
};

export const SPELL_TOME_TYPES: SpellTomeType[] = ['support', 'control', 'environment'];

export function createDefaultBreakthroughCores(starterElement?: ElementId): Record<ElementId, number> {
  const cores: Record<ElementId, number> = {
    fire: 0,
    water: 0,
    ice: 0,
    lightning: 0,
    wind: 0,
    earth: 0,
    nature: 0,
    light: 0,
    dark: 0,
  };
  if (starterElement && ELEMENT_IDS.includes(starterElement)) {
    cores[starterElement] = 1;
  }
  return cores;
}

export function createDefaultSpellTomes(): Record<SpellTomeType, number> {
  return {
    support: 1,
    control: 0,
    environment: 1,
  };
}

export const SYNTH_CORE_RECIPE = {
  essence: 220,
  holyDust: 2,
  materialCount: 6,
};

export const SYNTH_TOME_RECIPE = {
  essence: 260,
  holyDust: 3,
  materialCount: 4,
};

export function getPlayerBreakthroughCores(save: SaveGame): Record<ElementId, number> {
  const base = createDefaultBreakthroughCores();
  return { ...base, ...(save.inventory.breakthroughCores ?? {}) };
}

export function getPlayerSpellTomes(save: SaveGame): Record<SpellTomeType, number> {
  return {
    support: save.inventory.spellTomes?.support ?? 0,
    control: save.inventory.spellTomes?.control ?? 0,
    environment: save.inventory.spellTomes?.environment ?? 0,
  };
}

export function getBranchSpentPoints(save: SaveGame, branch: 'mage' | ElementId): number {
  let sum = 0;
  for (const node of TALENT_NODES) {
    if (node.branch === branch) {
      sum += save.player.talents[node.id] ?? 0;
    }
  }
  return sum;
}

export function isTalentNodeItemUnlocked(save: SaveGame, nodeId: string): boolean {
  return (save.player.unlockedTalentNodes ?? []).includes(nodeId);
}

export interface TalentMissingItem {
  label: string;
  have: number;
  need: number;
  colorHex: string;
}

export interface TalentNodeEvaluation {
  node: TalentNodeDef;
  currentRank: number;
  isMaxed: boolean;
  isBreakthroughUnlocked: boolean;
  isExclusiveLocked: boolean;
  exclusiveLockedByName?: string;
  missingPrereqNames: string[];
  missingBranchPoints: number;
  availablePoints: number;
  missingTalentPoint: boolean;
  needsItemPayment: boolean;
  missingItems: TalentMissingItem[];
  canUpgrade: boolean;
  reason?: string;
}

export function evaluateTalentNode(save: SaveGame, nodeId: string): TalentNodeEvaluation | null {
  const node = TALENT_NODE_MAP[nodeId];
  if (!node) return null;

  const currentRank = save.player.talents[nodeId] ?? 0;
  const isMaxed = currentRank >= node.maxRank;
  const isBreakthroughUnlocked = isTalentNodeItemUnlocked(save, nodeId);

  const totalPts = totalTalentPointsForLevel(save.player.level);
  const spentPts = spentTalentPoints(save.player.talents);
  const availablePoints = Math.max(0, totalPts - spentPts);
  const missingTalentPoint = availablePoints <= 0;

  // Check exclusive lock (Tier 4A vs Tier 4B)
  let isExclusiveLocked = false;
  let exclusiveLockedByName: string | undefined;
  if (node.exclusiveWith && node.exclusiveWith.length > 0 && currentRank === 0) {
    for (const exId of node.exclusiveWith) {
      if ((save.player.talents[exId] ?? 0) > 0) {
        isExclusiveLocked = true;
        exclusiveLockedByName = TALENT_NODE_MAP[exId]?.name ?? exId;
        break;
      }
    }
  }

  // Check prerequisites
  const missingPrereqNames: string[] = [];
  if (node.requires && node.requires.length > 0) {
    if (node.requireAny) {
      const anyMet = node.requires.some((reqId) => (save.player.talents[reqId] ?? 0) > 0);
      if (!anyMet) {
        const names = node.requires.map((id) => TALENT_NODE_MAP[id]?.name ?? id).join(' hoặc ');
        missingPrereqNames.push(names);
      }
    } else {
      for (const reqId of node.requires) {
        if ((save.player.talents[reqId] ?? 0) <= 0) {
          missingPrereqNames.push(TALENT_NODE_MAP[reqId]?.name ?? reqId);
        }
      }
    }
  }

  // Check min branch points
  const branchSpent = getBranchSpentPoints(save, node.branch);
  const missingBranchPoints = node.minBranchPoints ? Math.max(0, node.minBranchPoints - branchSpent) : 0;

  // Item cost applies on first unlock (rank 0 -> 1) unless already permanently unlocked!
  const needsItemPayment = Boolean(node.itemCost) && currentRank === 0 && !isBreakthroughUnlocked;
  const missingItems: TalentMissingItem[] = [];

  if (needsItemPayment && node.itemCost) {
    const cost: TalentItemCost = node.itemCost;
    const cores = getPlayerBreakthroughCores(save);

    if (cost.materialElement && cost.materialCount) {
      const have = save.inventory.materials[cost.materialElement] ?? 0;
      if (have < cost.materialCount) {
        missingItems.push({
          label: ELEMENTS[cost.materialElement].materialName,
          have,
          need: cost.materialCount,
          colorHex: ELEMENTS[cost.materialElement].colorHex,
        });
      }
    }
    if (cost.coreElement && cost.coreCount) {
      const have = cores[cost.coreElement] ?? 0;
      if (have < cost.coreCount) {
        missingItems.push({
          label: BREAKTHROUGH_CORE_META[cost.coreElement].name,
          have,
          need: cost.coreCount,
          colorHex: BREAKTHROUGH_CORE_META[cost.coreElement].colorHex,
        });
      }
    }
    if (cost.astralShards) {
      const have = save.player.astralShards;
      if (have < cost.astralShards) {
        missingItems.push({
          label: 'Mảnh Tinh Tú',
          have,
          need: cost.astralShards,
          colorHex: '#fde047',
        });
      }
    }
    if (cost.essence) {
      const have = save.player.essence;
      if (have < cost.essence) {
        missingItems.push({
          label: 'Tinh Hoa',
          have,
          need: cost.essence,
          colorHex: '#38bdf8',
        });
      }
    }
  }

  let reason: string | undefined;
  if (isMaxed) {
    reason = 'Đã đạt cấp tối đa';
  } else if (isExclusiveLocked) {
    reason = `Bị khóa do đã chọn nhánh đột phá đối lập (${exclusiveLockedByName})`;
  } else if (missingPrereqNames.length > 0) {
    reason = `Cần mở trước: ${missingPrereqNames.join(', ')}`;
  } else if (missingBranchPoints > 0) {
    reason = `Cần thêm ${missingBranchPoints} điểm trong nhánh này`;
  } else if (missingTalentPoint) {
    reason = 'Chưa đủ Điểm Thiên Phú (Tăng cấp để nhận thêm)';
  } else if (missingItems.length > 0) {
    reason = `Thiếu vật phẩm: ${missingItems.map((m) => `${m.label} (${m.have}/${m.need})`).join(', ')}`;
  }

  const canUpgrade =
    !isMaxed &&
    !isExclusiveLocked &&
    missingPrereqNames.length === 0 &&
    missingBranchPoints === 0 &&
    !missingTalentPoint &&
    missingItems.length === 0;

  return {
    node,
    currentRank,
    isMaxed,
    isBreakthroughUnlocked,
    isExclusiveLocked,
    exclusiveLockedByName,
    missingPrereqNames,
    missingBranchPoints,
    availablePoints,
    missingTalentPoint,
    needsItemPayment,
    missingItems,
    canUpgrade,
    reason,
  };
}

export function upgradeTalentNode(
  save: SaveGame,
  nodeId: string,
): { ok: boolean; save?: SaveGame; error?: string; breakthroughUnlocked?: boolean; node?: TalentNodeDef } {
  const evalRes = evaluateTalentNode(save, nodeId);
  if (!evalRes) return { ok: false, error: 'Không tìm thấy thiên phú này.' };
  if (!evalRes.canUpgrade) {
    return { ok: false, error: evalRes.reason ?? 'Chưa đủ điều kiện nâng cấp.' };
  }

  const { node, currentRank, needsItemPayment } = evalRes;
  const nextMaterials = { ...save.inventory.materials };
  const nextCores = getPlayerBreakthroughCores(save);
  let nextEssence = save.player.essence;
  let nextAstralShards = save.player.astralShards;
  const nextUnlocked = new Set(save.player.unlockedTalentNodes ?? []);
  let breakthroughUnlocked = false;

  if (needsItemPayment && node.itemCost) {
    const cost = node.itemCost;
    if (cost.materialElement && cost.materialCount) {
      nextMaterials[cost.materialElement] = Math.max(
        0,
        (nextMaterials[cost.materialElement] ?? 0) - cost.materialCount,
      );
    }
    if (cost.coreElement && cost.coreCount) {
      nextCores[cost.coreElement] = Math.max(0, (nextCores[cost.coreElement] ?? 0) - cost.coreCount);
    }
    if (cost.astralShards) {
      nextAstralShards = Math.max(0, nextAstralShards - cost.astralShards);
    }
    if (cost.essence) {
      nextEssence = Math.max(0, nextEssence - cost.essence);
    }
    nextUnlocked.add(node.id);
    if (node.isBreakthrough || node.isApex) {
      breakthroughUnlocked = true;
    }
  }

  const updated: SaveGame = {
    ...save,
    player: {
      ...save.player,
      essence: nextEssence,
      astralShards: nextAstralShards,
      talents: {
        ...save.player.talents,
        [node.id]: currentRank + 1,
      },
      unlockedTalentNodes: Array.from(nextUnlocked),
    },
    inventory: {
      ...save.inventory,
      materials: nextMaterials,
      breakthroughCores: nextCores,
    },
  };

  return { ok: true, save: updated, breakthroughUnlocked, node };
}

/**
 * Refunds all spent Talent Points while permanently preserving item-unlocked
 * nodes (especially Tier 4 Breakthroughs & Tier 5 Capstones) so players never
 * lose farmed Cores or Crystals when experimenting with builds.
 */
export function resetTalentPoints(save: SaveGame): SaveGame {
  return {
    ...save,
    player: {
      ...save.player,
      talents: {},
      unlockedTalentNodes: [...(save.player.unlockedTalentNodes ?? [])],
    },
  };
}

export function getSpellLearnCost(spell: SpellDef): SpellLearnRequirement {
  if (spell.learnRequirement) {
    return spell.learnRequirement;
  }
  const essence = spell.tier === 'supreme' ? 320 : spell.tier === 'intermediate' ? 140 : 60;
  return { essence };
}

export interface SpellLearnEvaluation {
  spell: SpellDef;
  cost: SpellLearnRequirement;
  alreadyLearned: boolean;
  missingLevel: boolean;
  missingEssence: number;
  missingTomeCount: number;
  missingMaterialCount: number;
  canLearn: boolean;
  reason?: string;
}

export function evaluateSpellLearn(save: SaveGame, spellId: string): SpellLearnEvaluation | null {
  const spell = SPELL_MAP[spellId];
  if (!spell) return null;

  const alreadyLearned = save.magic.learnedSpells.includes(spellId);
  const cost = getSpellLearnCost(spell);
  const missingLevel = !alreadyLearned && save.player.level < spell.unlockLevel;
  const missingEssence = Math.max(0, cost.essence - save.player.essence);

  const tomes = getPlayerSpellTomes(save);
  const needTome = cost.tomeType && cost.tomeCount ? cost.tomeCount : 0;
  const haveTome = cost.tomeType ? tomes[cost.tomeType] : 0;
  const missingTomeCount = Math.max(0, needTome - haveTome);

  const needMat = cost.materialElement && cost.materialCount ? cost.materialCount : 0;
  const haveMat = cost.materialElement ? save.inventory.materials[cost.materialElement] ?? 0 : 0;
  const missingMaterialCount = Math.max(0, needMat - haveMat);

  let reason: string | undefined;
  if (alreadyLearned) {
    reason = 'Đã học phép này';
  } else if (missingLevel) {
    reason = `Cần đạt cấp ${spell.unlockLevel}`;
  } else if (missingTomeCount > 0 && cost.tomeType) {
    reason = `Thiếu ${missingTomeCount} ${SPELL_TOME_META[cost.tomeType].name}`;
  } else if (missingMaterialCount > 0 && cost.materialElement) {
    reason = `Thiếu ${missingMaterialCount} ${ELEMENTS[cost.materialElement].materialName}`;
  } else if (missingEssence > 0) {
    reason = `Thiếu ${missingEssence} Tinh Hoa`;
  }

  const canLearn =
    !alreadyLearned &&
    !missingLevel &&
    missingEssence === 0 &&
    missingTomeCount === 0 &&
    missingMaterialCount === 0;

  return {
    spell,
    cost,
    alreadyLearned,
    missingLevel,
    missingEssence,
    missingTomeCount,
    missingMaterialCount,
    canLearn,
    reason,
  };
}

export function learnSpellWithItems(
  save: SaveGame,
  spellId: string,
): { ok: boolean; save?: SaveGame; error?: string; spell?: SpellDef } {
  const evalRes = evaluateSpellLearn(save, spellId);
  if (!evalRes) return { ok: false, error: 'Không tìm thấy phép thuật này.' };
  if (!evalRes.canLearn) {
    return { ok: false, error: evalRes.reason ?? 'Chưa đủ điều kiện học phép.' };
  }

  const { spell, cost } = evalRes;
  const nextMaterials = { ...save.inventory.materials };
  const nextTomes = getPlayerSpellTomes(save);

  if (cost.materialElement && cost.materialCount) {
    nextMaterials[cost.materialElement] = Math.max(
      0,
      (nextMaterials[cost.materialElement] ?? 0) - cost.materialCount,
    );
  }
  if (cost.tomeType && cost.tomeCount) {
    nextTomes[cost.tomeType] = Math.max(0, (nextTomes[cost.tomeType] ?? 0) - cost.tomeCount);
  }

  const updated: SaveGame = {
    ...save,
    player: {
      ...save.player,
      essence: Math.max(0, save.player.essence - cost.essence),
    },
    inventory: {
      ...save.inventory,
      materials: nextMaterials,
      spellTomes: nextTomes,
    },
    magic: {
      ...save.magic,
      learnedSpells: [...save.magic.learnedSpells, spell.id],
      spellMastery: {
        ...save.magic.spellMastery,
        [spell.id]: { level: 1, exp: 0 },
      },
    },
  };

  return { ok: true, save: updated, spell };
}

export function synthesizeBreakthroughCore(
  save: SaveGame,
  element: ElementId,
): { ok: boolean; save?: SaveGame; error?: string } {
  const { essence, holyDust, materialCount } = SYNTH_CORE_RECIPE;
  if (save.player.essence < essence) {
    return { ok: false, error: `Cần ${essence} Tinh Hoa để điều chế.` };
  }
  if (save.player.holyDust < holyDust) {
    return { ok: false, error: `Cần ${holyDust} Bụi Thánh Quang để điều chế.` };
  }
  const haveMat = save.inventory.materials[element] ?? 0;
  if (haveMat < materialCount) {
    return {
      ok: false,
      error: `Cần ${materialCount} ${ELEMENTS[element].materialName} (đang có ${haveMat}).`,
    };
  }

  const nextCores = getPlayerBreakthroughCores(save);
  nextCores[element] = (nextCores[element] ?? 0) + 1;

  return {
    ok: true,
    save: {
      ...save,
      player: {
        ...save.player,
        essence: save.player.essence - essence,
        holyDust: save.player.holyDust - holyDust,
      },
      inventory: {
        ...save.inventory,
        materials: {
          ...save.inventory.materials,
          [element]: haveMat - materialCount,
        },
        breakthroughCores: nextCores,
      },
    },
  };
}

export function synthesizeSpellTome(
  save: SaveGame,
  tomeType: SpellTomeType,
  crystalElement: ElementId,
): { ok: boolean; save?: SaveGame; error?: string } {
  const { essence, holyDust, materialCount } = SYNTH_TOME_RECIPE;
  if (save.player.essence < essence) {
    return { ok: false, error: `Cần ${essence} Tinh Hoa để điều chế.` };
  }
  if (save.player.holyDust < holyDust) {
    return { ok: false, error: `Cần ${holyDust} Bụi Thánh Quang để điều chế.` };
  }
  const haveMat = save.inventory.materials[crystalElement] ?? 0;
  if (haveMat < materialCount) {
    return {
      ok: false,
      error: `Cần ${materialCount} ${ELEMENTS[crystalElement].materialName} (đang có ${haveMat}).`,
    };
  }

  const nextTomes = getPlayerSpellTomes(save);
  nextTomes[tomeType] = (nextTomes[tomeType] ?? 0) + 1;

  return {
    ok: true,
    save: {
      ...save,
      player: {
        ...save.player,
        essence: save.player.essence - essence,
        holyDust: save.player.holyDust - holyDust,
      },
      inventory: {
        ...save.inventory,
        materials: {
          ...save.inventory.materials,
          [crystalElement]: haveMat - materialCount,
        },
        spellTomes: nextTomes,
      },
    },
  };
}
