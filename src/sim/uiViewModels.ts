import { RARITY_META } from '../content/equipment';
import { PINNACLE_UNLOCK_LEVEL, PINNACLE_UNLOCK_TOWER_FLOOR, TOWER_MUTATOR_UNLOCK_FLOOR, isPinnacleUnlocked } from '../content/endgame';
import { RUNE_WORDS } from '../content/itemization';
import { SPELL_MAP } from '../content/spells';
import { QUESTS } from '../content/talents';
import type { ActiveAura, AffixStat, CombatSnapshot, ElementId, EquipmentItem, EquipmentSetId, EquipmentSlot, HubPanelId, ItemRarity, QuestDef, RuneId, SaveGame } from '../core/types';
import { computeItemEffectivePower, expRequiredForLevel, getNextSpellSlotUnlock, spentAttributePoints, totalAttributePointsForLevel } from './characterStats';
import { canInterruptSpellHit, hasDirectSpellImpact } from './combatMechanics';
import { getAvailableSpellMilestones } from './progression';
import { applyElementalAura } from './reactionEngine';

export interface SkillReactionHint {
  tier?: 'tri' | 'dual';
  label?: string;
  colorHex?: string;
  interrupt: boolean;
}

export function evaluateSkillReactionHints({
  targetAuras, equippedSpells, unlockedSlots, spellCooldowns, playerMana,
  spellSlotManaCosts, spellSlotImpactProfiles, targetReactionCooldown = 0, interruptible = false, inDungeon = false,
}: {
  targetAuras: readonly (ElementId | ActiveAura)[];
  equippedSpells: readonly string[];
  unlockedSlots: number;
  spellCooldowns: Readonly<Record<string, number>>;
  playerMana: number;
  spellSlotManaCosts?: readonly number[];
  spellSlotImpactProfiles?: CombatSnapshot['spellSlotImpactProfiles'];
  targetReactionCooldown?: number;
  interruptible?: boolean;
  inDungeon?: boolean;
}): (SkillReactionHint | null)[] {
  const auras = targetAuras.map((aura) => typeof aura === 'string'
    ? { element: aura, stacks: 1, remaining: 1, maxDuration: 1 }
    : aura);
  return equippedSpells.map((id, slot) => {
    const baseSpell = SPELL_MAP[id];
    if (!baseSpell || slot >= unlockedSlots || (spellCooldowns[id] ?? 0) >= 0.5 ||
      playerMana < (spellSlotManaCosts?.[slot] ?? baseSpell.manaCost)) return null;
    const profile = spellSlotImpactProfiles?.[slot];
    const spell = profile?.id === id ? profile : baseSpell;
    if (!hasDirectSpellImpact(spell)) return null;

    const reaction = spell.elementalApplication > 0
      ? applyElementalAura(auras, spell.element, spell.elementalApplication, targetReactionCooldown).reaction
      : null;
    const interrupt = canInterruptSpellHit(interruptible, inDungeon, spell, reaction);
    if (!reaction && !interrupt) return null;
    return {
      tier: reaction ? (reaction.isTri ? 'tri' : 'dual') : undefined,
      label: reaction?.name,
      colorHex: reaction?.colorHex,
      interrupt,
    };
  });
}

type StatKey = AffixStat['stat'];
const STAT_LABELS: Record<StatKey, [string, boolean]> = {
  spellPower: ['Pháp Lực', false], maxHp: ['HP', false], maxMana: ['Mana', false],
  manaRegen: ['Hồi Mana', false], critRate: ['Chí Mạng', true], critDamage: ['ST Chí Mạng', true],
  elementDamage: ['ST Nguyên Tố', true], reactionDamage: ['ST Phản Ứng', true],
  castSpeed: ['Tốc Độ Niệm', true], cdr: ['Giảm Hồi Chiêu', true], shieldPower: ['Hộ Thuẫn', true],
};

function equipmentStats(item?: EquipmentItem | null): Partial<Record<StatKey, number>> {
  if (!item) return {};
  const power = computeItemEffectivePower(item);
  const stats: Partial<Record<StatKey, number>> = {
    spellPower: power * ({ staff: 1.15, robe: 0.35, ring: 0.65, core: 0.55 })[item.slot],
  };
  if (item.slot === 'robe') stats.maxHp = power * 5.2;
  if (item.slot === 'ring') stats.reactionDamage = 6;
  if (item.slot === 'core') stats.reactionDamage = 12;
  for (const affix of item.affixes) {
    stats[affix.stat] = (stats[affix.stat] ?? 0) + affix.value * (1 + item.enhanceLevel * 0.05);
  }
  if (item.temperAffix) {
    const { stat, value } = item.temperAffix;
    stats[stat] = (stats[stat] ?? 0) + value;
  }
  return stats;
}

export function compareEquipmentItems(
  candidate: EquipmentItem,
  equipped: EquipmentItem | null | undefined,
  allEquipped: readonly EquipmentItem[],
) {
  const current = equipmentStats(equipped);
  const next = equipmentStats(candidate);
  const statDeltas = (Object.keys(STAT_LABELS) as StatKey[]).flatMap((stat) => {
    const delta = Math.round(((next[stat] ?? 0) - (current[stat] ?? 0)) * 10) / 10;
    const [label, isPercent] = STAT_LABELS[stat];
    return delta ? [{ stat, label, isPercent, delta }] : [];
  });
  const after = [...allEquipped.filter((item) => item.slot !== candidate.slot), candidate];
  const setChanges = [...new Set([candidate.setId, equipped?.setId].filter((id): id is EquipmentSetId => Boolean(id)))]
    .flatMap((setId) => {
      const beforeCount = allEquipped.filter((item) => item.setId === setId).length;
      const afterCount = after.filter((item) => item.setId === setId).length;
      return ([2, 4] as const).flatMap((threshold) => {
        const active = afterCount >= threshold;
        return active === (beforeCount >= threshold) ? [] : [{ setId, threshold, active, afterCount }];
      });
    });
  return {
    powerDelta: computeItemEffectivePower(candidate) - (equipped ? computeItemEffectivePower(equipped) : 0),
    statDeltas,
    setChanges,
  };
}

export type InventorySortMode = 'power' | 'rarity' | 'level' | 'recent';

export function filterAndSortInventory(
  items: readonly EquipmentItem[],
  equipped: SaveGame['inventory']['equipped'],
  filterSlot: EquipmentSlot | 'all',
  sortMode: InventorySortMode,
  filterRarity: ItemRarity | 'all' = 'all',
) {
  return items
    .map((item, index) => ({ item, index, equipped: equipped[item.slot] === item.uid }))
    .filter(({ item }) => (filterSlot === 'all' || item.slot === filterSlot) &&
      (filterRarity === 'all' || item.rarity === filterRarity))
    .sort((a, b) => {
      switch (sortMode) {
        case 'power': return computeItemEffectivePower(b.item) - computeItemEffectivePower(a.item);
        case 'rarity': return RARITY_META[b.item.rarity].order - RARITY_META[a.item.rarity].order;
        case 'level': return b.item.itemLevel - a.item.itemLevel;
        case 'recent': return a.index - b.index;
      }
    });
}

export function evaluateRuneWordMatches(
  ownedRunes: Readonly<Partial<Record<RuneId, number>>>,
  currentSockets?: readonly (RuneId | null)[],
) {
  const available = { ...ownedRunes };
  for (const runeId of currentSockets ?? []) {
    if (runeId) available[runeId] = (available[runeId] ?? 0) + 1;
  }
  return RUNE_WORDS.map((word) => {
    const [first, second] = word.pair;
    const ready = (available[first] ?? 0) >= 1 && (available[second] ?? 0) >= (first === second ? 2 : 1);
    return { ...word, ready };
  });
}

export function computeUiUnlockStage(save: SaveGame) {
  const { level } = save.player;
  const floor = Math.max(1, save.progression.highestTowerFloor ?? 1);
  return {
    stage: level >= 10 || floor >= 5 ? 3 as const : level >= 4 ? 2 as const : 1 as const,
    autoSalvage: level >= 4 || save.inventory.items.length >= 8,
    forgeRunes: level >= 5 || save.inventory.items.some((item) => RARITY_META[item.rarity].order >= 2) ||
      Object.values(save.inventory.runes ?? {}).some((count) => count > 0),
    towerMutators: floor >= TOWER_MUTATOR_UNLOCK_FLOOR,
    pinnacle: isPinnacleUnlocked(level, floor),
    rift: level >= 10 || floor >= 5,
    pinnacleHint: `Cấp ${PINNACLE_UNLOCK_LEVEL} hoặc Tháp Tầng ${PINNACLE_UNLOCK_TOWER_FLOOR}`,
  };
}

export function getUiQuestProgress(save: SaveGame, quest: QuestDef): number {
  const { progression, magic, player } = save;
  switch (quest.targetType) {
    case 'defeat_boss': return (quest.targetId && progression.defeatedBosses[quest.targetId]) || 0;
    case 'discover_reactions': return magic.discoveredReactions.length;
    case 'enhance_item': return progression.totalEnhances;
    case 'trigger_reaction': return progression.totalReactionsTriggered;
    case 'survival_wave': return progression.bestSurvivalWave;
    case 'dismantle_item': return progression.totalDismantles ?? 0;
    case 'equip_aspects': return Object.values(magic.equippedAspects).filter(Boolean).length;
    case 'reach_level': return player.level;
    default: return 0;
  }
}

export function computeNextStepGoal(save: SaveGame): { panel: HubPanelId; label: string } | null {
  const { level, exp, attributes } = save.player;
  const [milestone] = getAvailableSpellMilestones(save);
  if (milestone) return { panel: 'magic', label: `Chọn phép miễn phí cho ô ${milestone.slot + 1}` };
  const points = totalAttributePointsForLevel(level) - spentAttributePoints(attributes);
  if (points > 0) return { panel: 'inventory', label: `Còn ${points} Điểm Tiềm Năng chưa cộng` };
  const quests = QUESTS.filter((quest) => !save.progression.claimedQuests.includes(quest.id) &&
    getUiQuestProgress(save, quest) >= quest.targetCount).length;
  if (quests) return { panel: 'quests', label: `Nhận thưởng ${quests} Nhiệm Vụ hoàn thành` };
  const nextSlot = getNextSpellSlotUnlock(level);
  if (nextSlot) {
    let remaining = -exp;
    for (let lv = level; lv < nextSlot.requiredLevel; lv++) remaining += expRequiredForLevel(lv);
    return { panel: 'magic', label: `Cấp ${nextSlot.requiredLevel} mở Ô Phép ${nextSlot.slotIndex + 1} (còn ${Math.max(0, remaining)} EXP)` };
  }
  if (!save.progression.defeatedBosses.boss_aetherion) {
    return { panel: 'world', label: 'Hạ Aetherion hoặc qua Hầm Ngục Khởi Nguyên để mở Rừng Sinh Mệnh' };
  }
  if (!computeUiUnlockStage(save).towerMutators) {
    return { panel: 'world', label: `Đến Tháp Tầng ${TOWER_MUTATOR_UNLOCK_FLOOR} để mở Ấn Ký Hầm Ngục` };
  }
  return null;
}
