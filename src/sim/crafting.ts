import { ELEMENT_IDS, ELEMENTS } from '../content/elements';
import { RARITY_META, SLOT_LABELS } from '../content/equipment';
import { SeededRandom } from '../core/random';
import {
  AffixStat,
  AutoDismantleSummary,
  ElementId,
  EquipmentItem,
  EquipmentSetId,
  EquipmentSlot,
  ItemRarity,
} from '../core/types';

const AFFIX_POOL: {
  stat: AffixStat['stat'];
  label: string;
  min: number;
  max: number;
  isPercent: boolean;
}[] = [
  { stat: 'spellPower', label: 'Pháp Lực', min: 10, max: 28, isPercent: false },
  { stat: 'critRate', label: 'Tỷ lệ Chí Mạng', min: 3, max: 9, isPercent: true },
  { stat: 'critDamage', label: 'Sát thương Chí Mạng', min: 10, max: 26, isPercent: true },
  { stat: 'elementDamage', label: 'Sát thương Nguyên tố', min: 7, max: 18, isPercent: true },
  { stat: 'reactionDamage', label: 'Sát thương Phản ứng', min: 9, max: 24, isPercent: true },
  { stat: 'maxMana', label: 'Max Mana', min: 14, max: 36, isPercent: false },
  { stat: 'manaRegen', label: 'Hồi Mana/s', min: 1.5, max: 4.5, isPercent: false },
  { stat: 'castSpeed', label: 'Tốc độ Thi triển', min: 4, max: 12, isPercent: true },
  { stat: 'cdr', label: 'Giảm Hồi Chiêu', min: 3, max: 10, isPercent: true },
  { stat: 'shieldPower', label: 'Sức mạnh Hộ Thuẫn', min: 8, max: 20, isPercent: true },
  { stat: 'maxHp', label: 'Sinh Lực', min: 85, max: 220, isPercent: false },
];

const SET_IDS: EquipmentSetId[] = ['elemental', 'reaction', 'critical', 'mana', 'hybrid'];

const PREFIX_BY_SET: Record<EquipmentSetId, string[]> = {
  elemental: ['Nguyên Tố', 'Bùng Cháy', 'Tinh Khiết'],
  reaction: ['Cộng Hưởng', 'Hội Tụ', 'Đa Cực'],
  critical: ['Thiên Nhãn', 'Xuyên Phá', 'Tử Thần'],
  mana: ['Huyết Mạch', 'Vô Tận', 'Linh Lưu'],
  hybrid: ['Thánh Điện', 'Khởi Nguyên', 'Huyền Thuật'],
};

const LEGENDARY_PASSIVES = [
  'Khuếch đại sát thương Phản Ứng Tam Nguyên Tố thêm +15%.',
  'Mỗi khi Chí Mạng hồi ngay 6 Mana và giảm 0.3s hồi chiêu.',
  'Đòn đánh vào Boss đang bị Choáng hoặc Đóng Băng tăng +20% sát thương.',
  'Khi HP dưới 40%, tự động kết tinh Hộ Thuẫn tương đương 18% HP tối đa.',
];

export function rollAffix(
  rng: SeededRandom,
  itemLevel: number,
  rarity: ItemRarity,
  excludeStats: Set<string>,
  idx: number,
): AffixStat {
  const candidates = AFFIX_POOL.filter((a) => !excludeStats.has(a.stat));
  const picked = rng.pick(candidates.length > 0 ? candidates : AFFIX_POOL);
  const scale = (1 + itemLevel * 0.045) * RARITY_META[rarity].mult;
  const rawVal = rng.range(picked.min, picked.max) * (picked.isPercent ? Math.min(2.2, 0.85 + rarityMultTiny(rarity)) : scale);
  const value = picked.isPercent ? Math.round(rawVal) : Math.round(rawVal * 10) / 10;
  return {
    id: `af_${Date.now().toString(36)}_${idx}_${Math.floor(rng.next() * 9999)}`,
    stat: picked.stat,
    label: picked.label,
    value: Math.max(1, value),
    isPercent: picked.isPercent,
    locked: false,
  };
}

function rarityMultTiny(rarity: ItemRarity): number {
  switch (rarity) {
    case 'common':
      return 0.1;
    case 'rare':
      return 0.25;
    case 'epic':
      return 0.45;
    case 'legendary':
      return 0.7;
    case 'mythic':
      return 0.95;
  }
}

export function generateEquipmentItem(params: {
  rng: SeededRandom;
  itemLevel: number;
  slot?: EquipmentSlot;
  rarity?: ItemRarity;
  setId?: EquipmentSetId;
  elementBias?: ElementId;
}): EquipmentItem {
  const { rng, itemLevel } = params;
  const slots: EquipmentSlot[] = ['staff', 'robe', 'ring', 'core'];
  const slot = params.slot ?? rng.pick(slots);
  const setId = params.setId ?? rng.pick(SET_IDS);

  let rarity = params.rarity;
  if (!rarity) {
    const roll = rng.next();
    if (roll < 0.04) rarity = 'mythic';
    else if (roll < 0.16) rarity = 'legendary';
    else if (roll < 0.42) rarity = 'epic';
    else if (roll < 0.78) rarity = 'rare';
    else rarity = 'common';
  }

  const affixCount = RARITY_META[rarity].affixCount;
  const used = new Set<string>();
  const affixes: AffixStat[] = [];
  for (let i = 0; i < affixCount; i++) {
    const af = rollAffix(rng, itemLevel, rarity, used, i);
    used.add(af.stat);
    affixes.push(af);
  }

  const elementBias = params.elementBias ?? (slot === 'core' || slot === 'staff' ? rng.pick(ELEMENT_IDS) : undefined);
  const prefix = rng.pick(PREFIX_BY_SET[setId]);
  const elSuffix = elementBias ? ` ${ELEMENTS[elementBias].name}` : '';
  const name = `${SLOT_LABELS[slot]} ${prefix}${elSuffix}`;

  const basePower = Math.round((24 + itemLevel * 2.4) * (slot === 'staff' ? 1.25 : 1.0));

  return {
    uid: `eq_${Math.floor(rng.next() * 1e9).toString(36)}_${itemLevel}`,
    name,
    slot,
    rarity,
    itemLevel,
    enhanceLevel: 0,
    setId,
    elementBias,
    basePower,
    affixes,
    legendaryPassive:
      rarity === 'legendary' || rarity === 'mythic' ? rng.pick(LEGENDARY_PASSIVES) : undefined,
  };
}

/** Enhancement cap +0 → +15 (GDD §8.4). */
export const MAX_ENHANCE_LEVEL = 15;

export function getEnhanceCost(item: EquipmentItem): { essence: number; holyDust: number } {
  const next = item.enhanceLevel + 1;
  return {
    essence: Math.round(110 * Math.pow(next, 1.45)),
    holyDust: next >= 3 ? Math.floor(next * 1.5) : 0,
  };
}

export function enhanceEquipment(item: EquipmentItem): EquipmentItem {
  return {
    ...item,
    enhanceLevel: Math.min(MAX_ENHANCE_LEVEL, item.enhanceLevel + 1),
  };
}

export function getReforgeCost(item: EquipmentItem): { essence: number; holyDust: number } {
  const lockedCount = item.affixes.filter((a) => a.locked).length;
  // Locking affixes increases cost (GDD 8.3)
  return {
    essence: 160 + lockedCount * 220,
    holyDust: 2 + lockedCount * 4,
  };
}

export function reforgeEquipment(item: EquipmentItem, rng: SeededRandom): EquipmentItem {
  const lockedStats = new Set(item.affixes.filter((a) => a.locked).map((a) => a.stat));
  const nextAffixes = item.affixes.map((af, idx) => {
    if (af.locked) return { ...af };
    const rolled = rollAffix(rng, item.itemLevel, item.rarity, lockedStats, idx);
    lockedStats.add(rolled.stat);
    return rolled;
  });
  return {
    ...item,
    affixes: nextAffixes,
  };
}

export function engraveEquipment(
  item: EquipmentItem,
  element: ElementId,
  rng: SeededRandom,
): EquipmentItem {
  const bonusPercent = rng.int(8, 16) + Math.floor(RARITY_META[item.rarity].order * 2);
  return {
    ...item,
    engraving: { element, bonusPercent },
  };
}

const RARITY_ORDER: ItemRarity[] = ['common', 'rare', 'epic', 'legendary', 'mythic'];

export function getNextRarity(rarity: ItemRarity): ItemRarity | null {
  const idx = RARITY_ORDER.indexOf(rarity);
  if (idx < 0 || idx >= RARITY_ORDER.length - 1) return null;
  return RARITY_ORDER[idx + 1];
}

export function ascendEquipmentRarity(item: EquipmentItem, rng: SeededRandom): EquipmentItem {
  const next = getNextRarity(item.rarity);
  if (!next) return item;
  const targetAffixes = RARITY_META[next].affixCount;
  const used = new Set(item.affixes.map((a) => a.stat));
  const affixes = [...item.affixes];
  while (affixes.length < targetAffixes) {
    const rolled = rollAffix(rng, item.itemLevel, next, used, affixes.length);
    used.add(rolled.stat);
    affixes.push(rolled);
  }
  return {
    ...item,
    rarity: next,
    affixes,
    legendaryPassive:
      item.legendaryPassive ??
      (next === 'legendary' || next === 'mythic' ? rng.pick(LEGENDARY_PASSIVES) : undefined),
  };
}

/**
 * Enhancement Transfer (GDD 8.3): transfers 75% (rounded down, min 1 if source >= 2)
 * of enhanceLevel from old source item to new target item.
 */
export function transferEnhancement(
  source: EquipmentItem,
  target: EquipmentItem,
): { source: EquipmentItem; target: EquipmentItem; transferredLevels: number } {
  if (source.enhanceLevel <= 0) {
    return { source, target, transferredLevels: 0 };
  }
  const transferred = Math.max(1, Math.floor(source.enhanceLevel * 0.75));
  const newTargetLevel = Math.min(MAX_ENHANCE_LEVEL, Math.max(target.enhanceLevel, transferred));
  return {
    source: { ...source, enhanceLevel: 0 },
    target: { ...target, enhanceLevel: newTargetLevel },
    transferredLevels: newTargetLevel - target.enhanceLevel,
  };
}

export const MAX_INVENTORY_CAPACITY = 40;
export const ARCANE_CHEST_COST = 60;

/**
 * Dismantle (Tháo Dỡ — GDD §8.5): converts unwanted equipment into Essence, Holy Dust, and Elemental Material
 * scaled by itemLevel, rarity, and enhanceLevel.
 */
export function getDismantleYield(item: EquipmentItem): {
  essence: number;
  holyDust: number;
  materialElement: ElementId;
  materialAmount: number;
} {
  const rarityMult = RARITY_META[item.rarity].mult;
  const essence = Math.round((32 + item.itemLevel * 12) * rarityMult + item.enhanceLevel * 45);
  const holyDust = Math.max(
    1,
    Math.floor(RARITY_META[item.rarity].order * 1.2 + item.enhanceLevel * 0.5),
  );
  const materialElement: ElementId = item.elementBias ?? item.engraving?.element ?? 'fire';
  const materialAmount = Math.max(1, Math.floor(1 + RARITY_META[item.rarity].order * 0.75));
  return { essence, holyDust, materialElement, materialAmount };
}

export type OverflowDismantle = AutoDismantleSummary;

/**
 * Adds new items to the bag; anything beyond MAX_INVENTORY_CAPACITY is auto-dismantled
 * into resources instead of being silently dropped (GDD Appendix B — full inventory rule).
 */
export function addItemsWithOverflow(
  items: EquipmentItem[],
  newItems: EquipmentItem[],
): { items: EquipmentItem[]; overflow: OverflowDismantle } {
  const freeSlots = Math.max(0, MAX_INVENTORY_CAPACITY - items.length);
  const accepted: EquipmentItem[] = [];
  const overflow: OverflowDismantle = { essence: 0, holyDust: 0, materials: {}, names: [] };
  for (const item of newItems) {
    if (accepted.length < freeSlots) {
      accepted.push(item);
      continue;
    }
    const yld = getDismantleYield(item);
    overflow.essence += yld.essence;
    overflow.holyDust += yld.holyDust;
    overflow.materials[yld.materialElement] =
      (overflow.materials[yld.materialElement] ?? 0) + yld.materialAmount;
    overflow.names.push(item.name);
  }
  return { items: [...accepted, ...items], overflow };
}

/**
 * Arcane Chest (Rương Cổ Ngữ — 60 Tinh Hoa, GDD §8.7 & §8.8): Hybrid RNG loot roll scaled to player level.
 */
export function openArcaneChest(rng: SeededRandom, playerLevel: number): EquipmentItem {
  return generateEquipmentItem({
    rng,
    itemLevel: Math.max(1, playerLevel + rng.int(-1, 1)),
  });
}

