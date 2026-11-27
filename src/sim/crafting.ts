import { ELEMENT_IDS, ELEMENTS } from '../content/elements';
import { RARITY_META, SLOT_LABELS } from '../content/equipment';
import {
  ALL_UNIQUE_POWER_IDS,
  BOSS_TARGET_DROPS,
  createDefaultSockets,
  getDefaultSocketCount,
  getUniquePowersForSlot,
  LEGENDARY_PITY_THRESHOLD,
  MAX_TEMPER_CHARGES,
  MYTHIC_PITY_THRESHOLD,
  RUNE_CRAFT_CRYSTALS,
  RUNE_CRAFT_ESSENCE,
  RUNES,
  TACTICAL_RUNE_DUST_COST,
  TACTICAL_RUNE_ESSENCE_COST,
  TEMPER_RECIPES,
  TRANSMUTE_CRYSTAL_IN,
  TRANSMUTE_CRYSTAL_OUT,
  TRANSMUTE_ESSENCE_COST,
  UNIQUE_POWERS,
} from '../content/itemization';
import { SeededRandom } from '../core/random';
import {
  AffixStat,
  AutoDismantleSummary,
  AutoSalvageConfig,
  ElementId,
  EquipmentItem,
  EquipmentSetId,
  EquipmentSlot,
  ItemRarity,
  LootPityState,
  RuneId,
  TemperAffixStat,
  TemperRecipeId,
  UniquePowerId,
} from '../core/types';
import { computeItemEffectivePower } from './characterStats';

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
  const rawVal =
    rng.range(picked.min, picked.max) *
    (picked.isPercent ? Math.min(2.2, 0.85 + rarityMultTiny(rarity)) : scale);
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

/**
 * Target Farming 3x weighting for Guardian Boss signature Unique Powers (Doc 02 §2.3).
 */
export function rollBossTargetUniquePower(bossId: string, rng: SeededRandom): UniquePowerId {
  const table = BOSS_TARGET_DROPS[bossId];
  if (!table) return rng.pick(ALL_UNIQUE_POWER_IDS);
  const featured = new Set<UniquePowerId>(table.featuredPowers);
  const weighted: { id: UniquePowerId; weight: number }[] = ALL_UNIQUE_POWER_IDS.map((id) => ({
    id,
    weight: featured.has(id) ? 3 : 1,
  }));
  const total = weighted.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = rng.next() * total;
  for (const entry of weighted) {
    roll -= entry.weight;
    if (roll <= 0) return entry.id;
  }
  return table.featuredPowers[0];
}

export function generateEquipmentItem(params: {
  rng: SeededRandom;
  itemLevel: number;
  slot?: EquipmentSlot;
  rarity?: ItemRarity;
  setId?: EquipmentSetId;
  elementBias?: ElementId;
  preferredUniquePowerId?: UniquePowerId;
  bossId?: string;
}): EquipmentItem {
  const { rng, itemLevel } = params;
  const slots: EquipmentSlot[] = ['staff', 'robe', 'ring', 'core'];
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

  let slot = params.slot;
  let uniquePowerId: UniquePowerId | undefined;
  if (rarity === 'mythic') {
    if (params.preferredUniquePowerId) {
      uniquePowerId = params.preferredUniquePowerId;
    } else if (params.bossId) {
      uniquePowerId = rollBossTargetUniquePower(params.bossId, rng);
    } else {
      const pickedSlot = slot ?? rng.pick(slots);
      slot = pickedSlot;
      uniquePowerId = rng.pick(getUniquePowersForSlot(pickedSlot));
    }
    if (!slot) {
      const canonical = UNIQUE_POWERS[uniquePowerId].slot;
      slot = canonical === 'relic' ? rng.pick(slots) : canonical;
    }
  } else {
    slot = slot ?? rng.pick(slots);
  }

  const affixCount = RARITY_META[rarity].affixCount;
  const used = new Set<string>();
  const affixes: AffixStat[] = [];
  for (let i = 0; i < affixCount; i++) {
    const af = rollAffix(rng, itemLevel, rarity, used, i);
    used.add(af.stat);
    affixes.push(af);
  }

  const elementBias =
    params.elementBias ?? (slot === 'core' || slot === 'staff' ? rng.pick(ELEMENT_IDS) : undefined);
  const prefix = rng.pick(PREFIX_BY_SET[setId]);
  const elSuffix = elementBias ? ` ${ELEMENTS[elementBias].name}` : '';
  const name = `${SLOT_LABELS[slot]} ${prefix}${elSuffix}`;

  const basePower = Math.round((24 + itemLevel * 2.4) * (slot === 'staff' ? 1.25 : 1.0));
  const supportsTemper = RARITY_META[rarity].order >= 2;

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
      rarity === 'mythic' && uniquePowerId
        ? UNIQUE_POWERS[uniquePowerId].descriptionVi
        : rarity === 'legendary'
          ? rng.pick(LEGENDARY_PASSIVES)
          : undefined,
    uniquePowerId,
    sockets: createDefaultSockets(rarity),
    temperCharges: supportsTemper ? MAX_TEMPER_CHARGES : 0,
    temperRestored: false,
    locked: false,
  };
}

/** Enhancement cap +0 → +15 (GDD §8.4, Doc 02 §2.1 milestones +5/+10/+15). */
export const MAX_ENHANCE_LEVEL = 15;
export const ENHANCE_MILESTONES = new Set([5, 10, 15]);

export function getEnhanceCost(item: EquipmentItem): { essence: number; holyDust: number } {
  const next = item.enhanceLevel + 1;
  return {
    essence: Math.round(110 * Math.pow(next, 1.45)),
    holyDust: next >= 3 ? Math.floor(next * 1.5) : 0,
  };
}

function deterministicAffixIndex(uid: string, level: number, count: number): number {
  let hash = level * 31;
  for (let i = 0; i < uid.length; i++) {
    hash = (hash * 33 + uid.charCodeAt(i)) >>> 0;
  }
  return hash % Math.max(1, count);
}

/**
 * Enhances an item by +1 up to +15.
 * At milestone thresholds (+5, +10, +15), amplifies one affix by +25% (Doc 02 §2.1).
 */
export function enhanceEquipment(item: EquipmentItem, rng?: SeededRandom): EquipmentItem {
  if (item.enhanceLevel >= MAX_ENHANCE_LEVEL) return item;
  const nextLevel = Math.min(MAX_ENHANCE_LEVEL, item.enhanceLevel + 1);
  let nextAffixes = item.affixes;

  if (ENHANCE_MILESTONES.has(nextLevel) && item.affixes.length > 0) {
    const pickIdx = rng
      ? rng.int(0, item.affixes.length - 1)
      : deterministicAffixIndex(item.uid, nextLevel, item.affixes.length);
    nextAffixes = item.affixes.map((af, idx) => {
      if (idx !== pickIdx) return af;
      const boosted = af.isPercent
        ? Math.max(af.value + 1, Math.round(af.value * 1.25))
        : Math.max(af.value + 1, Math.round(af.value * 1.25 * 10) / 10);
      return {
        ...af,
        value: boosted,
        milestoneBoosts: (af.milestoneBoosts ?? 0) + 1,
      };
    });
  }

  return {
    ...item,
    enhanceLevel: nextLevel,
    affixes: nextAffixes,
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

/**
 * Reforges unlocked base affixes while strictly preserving temperAffix, sockets, uniquePowerId, and locked status.
 */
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

  // Expand sockets without removing already-socketed runes
  const targetSockets = getDefaultSocketCount(next);
  const nextSockets: (RuneId | null)[] = [...(item.sockets ?? [])];
  while (nextSockets.length < targetSockets) {
    nextSockets.push(null);
  }

  // Initialize Temper charges when ascending into Epic+
  const nextTemperCharges =
    RARITY_META[next].order >= 2 && item.temperCharges === undefined && !item.temperRestored
      ? MAX_TEMPER_CHARGES
      : (item.temperCharges ?? (RARITY_META[next].order >= 2 && !item.temperRestored ? MAX_TEMPER_CHARGES : 0));

  // Assign Unique Power when ascending to Mythic
  const nextUniquePowerId =
    next === 'mythic'
      ? (item.uniquePowerId ?? rng.pick(getUniquePowersForSlot(item.slot)))
      : item.uniquePowerId;

  return {
    ...item,
    rarity: next,
    affixes,
    sockets: nextSockets,
    temperCharges: nextTemperCharges,
    uniquePowerId: nextUniquePowerId,
    legendaryPassive:
      next === 'mythic' && nextUniquePowerId
        ? UNIQUE_POWERS[nextUniquePowerId].descriptionVi
        : (item.legendaryPassive ??
          (next === 'legendary' || next === 'mythic' ? rng.pick(LEGENDARY_PASSIVES) : undefined)),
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

// ============================================================================
// RUNE SOCKETS & RUNE HAMMER (Doc 02 §2.2A)
// ============================================================================

/**
 * Inserts or swaps a Rune into a socket slot for free. Never destroys the previous Rune or item.
 */
export function socketRune(
  item: EquipmentItem,
  slotIndex: number,
  runeId: RuneId,
): { item: EquipmentItem; returnedRune: RuneId | null; changed: boolean } {
  const sockets = item.sockets ? [...item.sockets] : createDefaultSockets(item.rarity);
  if (slotIndex < 0 || slotIndex >= sockets.length) {
    return { item, returnedRune: null, changed: false };
  }
  const previous = sockets[slotIndex] ?? null;
  if (previous === runeId) {
    return { item, returnedRune: null, changed: false };
  }
  sockets[slotIndex] = runeId;
  return {
    item: { ...item, sockets },
    returnedRune: previous,
    changed: true,
  };
}

/**
 * Removes a Rune from a socket slot for free with 0% chance of breaking item or rune.
 */
export function unsocketRune(
  item: EquipmentItem,
  slotIndex: number,
): { item: EquipmentItem; removedRune: RuneId | null; changed: boolean } {
  const sockets = item.sockets ? [...item.sockets] : createDefaultSockets(item.rarity);
  if (slotIndex < 0 || slotIndex >= sockets.length || !sockets[slotIndex]) {
    return { item, removedRune: null, changed: false };
  }
  const removedRune = sockets[slotIndex];
  sockets[slotIndex] = null;
  return {
    item: { ...item, sockets },
    removedRune,
    changed: true,
  };
}

export function canAddSocketWithHammer(item: EquipmentItem): boolean {
  if (RARITY_META[item.rarity].order < 2) return false;
  const current = item.sockets?.length ?? getDefaultSocketCount(item.rarity);
  return current < 2;
}

/**
 * Uses a Búa Cổ Ngữ (Rune Hammer) to punch an extra socket on Epic+ gear (max 2 sockets).
 */
export function addSocketWithHammer(item: EquipmentItem): { item: EquipmentItem; added: boolean } {
  if (!canAddSocketWithHammer(item)) {
    return { item, added: false };
  }
  const sockets = item.sockets ? [...item.sockets] : createDefaultSockets(item.rarity);
  sockets.push(null);
  return {
    item: { ...item, sockets },
    added: true,
  };
}

// ============================================================================
// DETERMINISTIC TEMPERING & RESTORE STONE (Doc 02 §2.2B)
// ============================================================================

export function getRemainingTemperCharges(item: EquipmentItem): number {
  if (RARITY_META[item.rarity].order < 2) return 0;
  if (typeof item.temperCharges === 'number') {
    return Math.max(0, Math.min(MAX_TEMPER_CHARGES, item.temperCharges));
  }
  return MAX_TEMPER_CHARGES;
}

export function canTemperEquipment(item: EquipmentItem): boolean {
  return RARITY_META[item.rarity].order >= 2 && getRemainingTemperCharges(item) > 0;
}

/**
 * Rolls 1 deterministic Temper affix strictly from the chosen Temper Manual's pool
 * and consumes 1 of the item's 5 Temper charges.
 */
export function temperEquipment(
  item: EquipmentItem,
  recipeId: TemperRecipeId,
  rng: SeededRandom,
): { item: EquipmentItem; rolled: TemperAffixStat } | null {
  if (!canTemperEquipment(item)) return null;
  const recipe = TEMPER_RECIPES[recipeId];
  if (!recipe || recipe.pool.length === 0) return null;

  const picked = rng.pick(recipe.pool);
  const rawVal = rng.range(picked.min, picked.max);
  const rounded = picked.isPercent ? Math.round(rawVal) : Math.round(rawVal * 10) / 10;
  const clamped = Math.max(picked.min, Math.min(picked.max, rounded));

  const rolled: TemperAffixStat = {
    id: `tmp_${Date.now().toString(36)}_${Math.floor(rng.next() * 99999)}`,
    recipeId,
    stat: picked.stat,
    label: picked.label,
    value: clamped,
    isPercent: picked.isPercent,
  };

  const remaining = getRemainingTemperCharges(item);
  return {
    item: {
      ...item,
      temperAffix: rolled,
      temperCharges: Math.max(0, remaining - 1),
    },
    rolled,
  };
}

export function canRestoreTemperCharges(item: EquipmentItem): boolean {
  if (RARITY_META[item.rarity].order < 2) return false;
  if (item.temperRestored) return false;
  return getRemainingTemperCharges(item) < MAX_TEMPER_CHARGES;
}

/**
 * One-time Restore Stone (Tinh Thạch Phục Hồi) resets Temper charges back to 5.
 */
export function restoreTemperCharges(item: EquipmentItem): { item: EquipmentItem; restored: boolean } {
  if (!canRestoreTemperCharges(item)) {
    return { item, restored: false };
  }
  return {
    item: {
      ...item,
      temperCharges: MAX_TEMPER_CHARGES,
      temperRestored: true,
    },
    restored: true,
  };
}

// ============================================================================
// DETERMINISTIC PITY SYSTEM (Doc 02 §2.3)
// ============================================================================

export function rollRarityWithPity(
  baseRarity: ItemRarity,
  pity: LootPityState,
): { rarity: ItemRarity; nextPity: LootPityState; pityTriggered: 'mythic' | 'legendary' | null } {
  const nextLegMisses = pity.legendaryMisses + 1;
  const nextMythicMisses = pity.mythicMisses + 1;

  if (baseRarity === 'mythic') {
    return {
      rarity: 'mythic',
      nextPity: { legendaryMisses: 0, mythicMisses: 0 },
      pityTriggered: null,
    };
  }
  if (nextMythicMisses >= MYTHIC_PITY_THRESHOLD) {
    return {
      rarity: 'mythic',
      nextPity: { legendaryMisses: 0, mythicMisses: 0 },
      pityTriggered: 'mythic',
    };
  }
  if (baseRarity === 'legendary') {
    return {
      rarity: 'legendary',
      nextPity: { legendaryMisses: 0, mythicMisses: nextMythicMisses },
      pityTriggered: null,
    };
  }
  if (nextLegMisses >= LEGENDARY_PITY_THRESHOLD) {
    return {
      rarity: 'legendary',
      nextPity: { legendaryMisses: 0, mythicMisses: nextMythicMisses },
      pityTriggered: 'legendary',
    };
  }
  return {
    rarity: baseRarity,
    nextPity: { legendaryMisses: nextLegMisses, mythicMisses: nextMythicMisses },
    pityTriggered: null,
  };
}

// ============================================================================
// DISMANTLE, OVERFLOW & AUTO-SALVAGE FILTER (Doc 02 §2.3)
// ============================================================================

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
 * Safety-first Auto-Salvage predicate (Doc 02 §2.3):
 * - NEVER salvages equipped items, locked items, or Epic/Legendary/Mythic items.
 * - Respects maxRarity, preferred sets, level delta threshold, and optional upgrade protection.
 */
export function shouldAutoSalvage(
  item: EquipmentItem,
  ctx: {
    equippedBySlot: Partial<Record<EquipmentSlot, EquipmentItem>>;
    equippedUids?: Set<string>;
    playerLevel: number;
    config?: AutoSalvageConfig;
  },
): boolean {
  const { config } = ctx;
  if (!config || !config.enabled) return false;
  if (item.locked) return false;
  if (ctx.equippedUids?.has(item.uid)) return false;
  for (const eq of Object.values(ctx.equippedBySlot)) {
    if (eq && eq.uid === item.uid) return false;
  }
  // Hard guard: never auto-salvage Epic, Legendary, or Mythic
  if (RARITY_META[item.rarity].order >= 2) return false;
  if (RARITY_META[item.rarity].order > RARITY_META[config.maxRarity].order) return false;
  if (config.keepPreferredSets.includes(item.setId)) return false;

  if (config.minLevelDelta > 0 && item.itemLevel > ctx.playerLevel - config.minLevelDelta) {
    return false;
  }

  if (config.keepUpgrades) {
    const equippedInSlot = ctx.equippedBySlot[item.slot];
    if (!equippedInSlot || computeItemEffectivePower(item) > computeItemEffectivePower(equippedInSlot)) {
      return false;
    }
  }

  return true;
}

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
 * Applies Auto-Salvage Loot Filter first, then adds remaining items with bag overflow protection.
 */
export function addItemsWithAutoSalvage(
  items: EquipmentItem[],
  newItems: EquipmentItem[],
  equippedMap: Partial<Record<EquipmentSlot, string | null>>,
  playerLevel: number,
  config?: AutoSalvageConfig,
): {
  items: EquipmentItem[];
  salvaged: AutoDismantleSummary;
  overflow: AutoDismantleSummary;
} {
  const equippedUids = new Set<string>();
  const equippedBySlot: Partial<Record<EquipmentSlot, EquipmentItem>> = {};
  for (const [slot, uid] of Object.entries(equippedMap) as [EquipmentSlot, string | null | undefined][]) {
    if (!uid) continue;
    equippedUids.add(uid);
    const found = items.find((i) => i.uid === uid);
    if (found) equippedBySlot[slot] = found;
  }

  const salvaged: AutoDismantleSummary = { essence: 0, holyDust: 0, materials: {}, names: [] };
  const kept: EquipmentItem[] = [];

  for (const item of newItems) {
    if (shouldAutoSalvage(item, { equippedBySlot, equippedUids, playerLevel, config })) {
      const yld = getDismantleYield(item);
      salvaged.essence += yld.essence;
      salvaged.holyDust += yld.holyDust;
      salvaged.materials[yld.materialElement] =
        (salvaged.materials[yld.materialElement] ?? 0) + yld.materialAmount;
      salvaged.names.push(item.name);
    } else {
      kept.push(item);
    }
  }

  const { items: nextItems, overflow } = addItemsWithOverflow(items, kept);
  return { items: nextItems, salvaged, overflow };
}

// ============================================================================
// ECONOMY SINKS: ELEMENT TRANSMUTATION & RUNE CRAFTING (Doc 02 §2.4)
// ============================================================================

/**
 * Transmutes 3 Elemental Crystals + 80 Essence into 2 Crystals of a chosen element.
 */
export function transmuteMaterials(
  materials: Record<ElementId, number>,
  essence: number,
  sourceEl: ElementId,
  targetEl: ElementId,
): { materials: Record<ElementId, number>; essence: number } | null {
  if (sourceEl === targetEl) return null;
  if ((materials[sourceEl] ?? 0) < TRANSMUTE_CRYSTAL_IN) return null;
  if (essence < TRANSMUTE_ESSENCE_COST) return null;
  return {
    materials: {
      ...materials,
      [sourceEl]: (materials[sourceEl] ?? 0) - TRANSMUTE_CRYSTAL_IN,
      [targetEl]: (materials[targetEl] ?? 0) + TRANSMUTE_CRYSTAL_OUT,
    },
    essence: essence - TRANSMUTE_ESSENCE_COST,
  };
}

/**
 * Crafts a specific Elemental Rune (4 matching crystals + 120 Essence)
 * or Tactical Rune (3 Holy Dust + 160 Essence).
 */
export function craftRune(
  materials: Record<ElementId, number>,
  essence: number,
  holyDust: number,
  runeId: RuneId,
): { materials: Record<ElementId, number>; essence: number; holyDust: number; runeId: RuneId } | null {
  const def = RUNES[runeId];
  if (!def) return null;
  if (def.category === 'elemental' && def.element) {
    if ((materials[def.element] ?? 0) < RUNE_CRAFT_CRYSTALS || essence < RUNE_CRAFT_ESSENCE) {
      return null;
    }
    return {
      materials: {
        ...materials,
        [def.element]: (materials[def.element] ?? 0) - RUNE_CRAFT_CRYSTALS,
      },
      essence: essence - RUNE_CRAFT_ESSENCE,
      holyDust,
      runeId,
    };
  }
  if (holyDust < TACTICAL_RUNE_DUST_COST || essence < TACTICAL_RUNE_ESSENCE_COST) {
    return null;
  }
  return {
    materials: { ...materials },
    essence: essence - TACTICAL_RUNE_ESSENCE_COST,
    holyDust: holyDust - TACTICAL_RUNE_DUST_COST,
    runeId,
  };
}

/**
 * Arcane Chest (Rương Cổ Ngữ — 60 Tinh Hoa, GDD §8.7 & §8.8): Hybrid RNG loot roll scaled to player level.
 * Preserved 2-arg signature for backwards compatibility.
 */
export function openArcaneChest(rng: SeededRandom, playerLevel: number): EquipmentItem {
  return generateEquipmentItem({
    rng,
    itemLevel: Math.max(1, playerLevel + rng.int(-1, 1)),
  });
}

/**
 * Arcane Chest with Deterministic Pity (Doc 02 §2.3):
 * 10 misses -> guaranteed Legendary, 25 misses -> guaranteed Mythic.
 */
export function openArcaneChestWithPity(
  rng: SeededRandom,
  playerLevel: number,
  pity: LootPityState,
): {
  item: EquipmentItem;
  nextPity: LootPityState;
  pityTriggered: 'mythic' | 'legendary' | null;
} {
  const roll = rng.next();
  let baseRarity: ItemRarity;
  if (roll < 0.04) baseRarity = 'mythic';
  else if (roll < 0.16) baseRarity = 'legendary';
  else if (roll < 0.42) baseRarity = 'epic';
  else if (roll < 0.78) baseRarity = 'rare';
  else baseRarity = 'common';

  const { rarity, nextPity, pityTriggered } = rollRarityWithPity(baseRarity, pity);
  const item = generateEquipmentItem({
    rng,
    itemLevel: Math.max(1, playerLevel + rng.int(-1, 1)),
    rarity,
  });
  return { item, nextPity, pityTriggered };
}
