import { ASPECT_MAP } from '../content/aspects';
import { ELEMENT_IDS } from '../content/elements';
import { EQUIPMENT_SETS, RARITY_META, RELIC_MAP } from '../content/equipment';
import { findActiveRuneWord, RUNES } from '../content/itemization';
import { TALENT_NODES } from '../content/talents';
import {
  AffixStat,
  AttributeKey,
  ComputedPlayerStats,
  ElementId,
  EquipmentItem,
  EquipmentSetId,
  PlayerAttributes,
  SaveGame,
  TalentKeystoneId,
  UniquePowerId,
} from '../core/types';

export const ATTRIBUTE_META: Record<
  AttributeKey,
  { code: string; name: string; colorHex: string; summary: string }
> = {
  int: {
    code: 'INT',
    name: 'Trí Tuệ',
    colorHex: '#67e8f9',
    summary: '+3.5 Pháp Lực, +1% ST Nguyên Tố',
  },
  vit: {
    code: 'VIT',
    name: 'Thể Lực',
    colorHex: '#fda4af',
    summary: '+28 HP tối đa, +1.2% Hộ Thuẫn',
  },
  wis: {
    code: 'WIS',
    name: 'Tinh Thần',
    colorHex: '#c084fc',
    summary: '+6 Max MP, +0.3 MP/s, +1.2% ST Phản Ứng',
  },
  agi: {
    code: 'AGI',
    name: 'Nhanh Nhẹn',
    colorHex: '#fde047',
    summary: '+0.5% Chí Mạng, +0.8% Tốc Niệm, +0.4% Giảm CD, +Tốc Chạy',
  },
};

export const DEFAULT_PLAYER_ATTRIBUTES: PlayerAttributes = {
  int: 0,
  vit: 0,
  wis: 0,
  agi: 0,
};

export const MAX_SPELL_SLOTS = 5;

/**
 * Progressive Spell Slot unlock levels:
 * - Slot 1 & 2 (Lv.1): Immediate Dual-Elemental Reaction loop for new mages
 * - Slot 3 (Lv.3): Unlocks Tri-Elemental combos
 * - Slot 4 (Lv.6): Unlocks tactical defense/utility slot
 * - Slot 5 (Lv.10): Full 5-slot Archmage wheel
 */
export const SPELL_SLOT_UNLOCK_LEVELS: readonly [number, number, number, number, number] = [
  1, 1, 3, 6, 10,
];

export function getSpellSlotUnlockLevel(slotIndex: number): number {
  if (slotIndex < 0) return 1;
  if (slotIndex >= SPELL_SLOT_UNLOCK_LEVELS.length) {
    return SPELL_SLOT_UNLOCK_LEVELS[SPELL_SLOT_UNLOCK_LEVELS.length - 1];
  }
  return SPELL_SLOT_UNLOCK_LEVELS[slotIndex];
}

export function getUnlockedSpellSlots(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  let count = 0;
  for (const req of SPELL_SLOT_UNLOCK_LEVELS) {
    if (safeLevel >= req) count += 1;
  }
  return Math.max(1, Math.min(MAX_SPELL_SLOTS, count));
}

export function isSpellSlotUnlocked(slotIndex: number, level: number): boolean {
  if (slotIndex < 0 || slotIndex >= MAX_SPELL_SLOTS) return false;
  return slotIndex < getUnlockedSpellSlots(level);
}

export function getNextSpellSlotUnlock(
  level: number,
): { slotIndex: number; requiredLevel: number } | null {
  const safeLevel = Math.max(1, Math.floor(level));
  for (let i = 0; i < SPELL_SLOT_UNLOCK_LEVELS.length; i++) {
    if (safeLevel < SPELL_SLOT_UNLOCK_LEVELS[i]) {
      return { slotIndex: i, requiredLevel: SPELL_SLOT_UNLOCK_LEVELS[i] };
    }
  }
  return null;
}

export function getNewlyUnlockedSpellSlots(prevLevel: number, nextLevel: number): number[] {
  if (nextLevel <= prevLevel) return [];
  const unlocked: number[] = [];
  for (let i = 0; i < SPELL_SLOT_UNLOCK_LEVELS.length; i++) {
    const req = SPELL_SLOT_UNLOCK_LEVELS[i];
    if (prevLevel < req && nextLevel >= req) {
      unlocked.push(i);
    }
  }
  return unlocked;
}

export interface StarterElementPath {
  element: ElementId;
  title: string;
  subtitle: string;
  reactionHint: string;
  learnedSpells: string[];
  equippedSpells: string[];
  equippedAspects: Partial<Record<ElementId, string>>;
  discoveredReactions: string[];
}

export const STARTER_PATHS: Record<'fire' | 'water' | 'lightning', StarterElementPath> = {
  fire: {
    element: 'fire',
    title: 'Viêm Thuật Sư',
    subtitle: 'Hỏa Cầu + Thủy Tiễn · Bùng nổ Bốc Hơi',
    reactionHint: 'Hỏa + Thủy',
    learnedSpells: ['fire_basic', 'water_basic', 'ice_basic'],
    equippedSpells: ['fire_basic', 'water_basic', 'ice_basic', 'lightning_basic', 'earth_basic'],
    equippedAspects: {
      fire: 'asp_fire_ember',
      water: 'asp_water_tide',
      lightning: 'asp_lightning_arc',
    },
    discoveredReactions: ['r_fire_water'],
  },
  water: {
    element: 'water',
    title: 'Triều Thuật Sư',
    subtitle: 'Thủy Tiễn + Băng Thương · Hồi phục & Đóng Băng',
    reactionHint: 'Thủy + Băng',
    learnedSpells: ['water_basic', 'ice_basic', 'fire_basic'],
    equippedSpells: ['water_basic', 'ice_basic', 'fire_basic', 'wind_basic', 'earth_basic'],
    equippedAspects: {
      water: 'asp_water_tide',
      ice: 'asp_ice_permafrost',
      fire: 'asp_fire_wildfire',
    },
    discoveredReactions: ['r_water_ice'],
  },
  lightning: {
    element: 'lightning',
    title: 'Lôi Thuật Sư',
    subtitle: 'Lôi Tiễn + Phong Nhẫn · Tốc độ & Bão Sét',
    reactionHint: 'Lôi + Phong',
    learnedSpells: ['lightning_basic', 'wind_basic', 'water_basic'],
    equippedSpells: ['lightning_basic', 'wind_basic', 'water_basic', 'fire_basic', 'earth_basic'],
    equippedAspects: {
      lightning: 'asp_lightning_arc',
      wind: 'asp_wind_swirl',
      water: 'asp_water_catalyst',
    },
    discoveredReactions: ['r_lightning_wind'],
  },
};

export const STARTER_PATH_LIST: StarterElementPath[] = [
  STARTER_PATHS.fire,
  STARTER_PATHS.water,
  STARTER_PATHS.lightning,
];

export function getStarterPath(element?: ElementId): StarterElementPath {
  if (element === 'water') return STARTER_PATHS.water;
  if (element === 'lightning') return STARTER_PATHS.lightning;
  return STARTER_PATHS.fire;
}

/**
 * Ensures every unlocked spell slot holds a learned spell (auto-filling newly unlocked
 * slots with an unequipped learned spell whenever possible).
 */
export function ensureUnlockedSlotsEquipped(
  equippedSpells: string[],
  learnedSpells: string[],
  level: number,
): string[] {
  const learnedSet = new Set(learnedSpells);
  const fallback = learnedSpells[0] ?? 'fire_basic';
  const unlockedCount = getUnlockedSpellSlots(level);
  const next = [...equippedSpells];
  while (next.length < MAX_SPELL_SLOTS) {
    next.push(fallback);
  }

  for (let i = 0; i < unlockedCount; i++) {
    const cur = next[i];
    if (!cur || !learnedSet.has(cur)) {
      const usedInUnlocked = new Set(next.slice(0, unlockedCount).filter((id, idx) => idx !== i));
      const candidate = learnedSpells.find((id) => !usedInUnlocked.has(id)) ?? fallback;
      next[i] = candidate;
    }
  }
  return next.slice(0, MAX_SPELL_SLOTS);
}

export function expRequiredForLevel(level: number): number {
  return Math.round(250 * Math.pow(level, 1.38) + 150 * level);
}

export function equipLearnedSpell(save: SaveGame, slot: number, spellId: string): SaveGame {
  if (!Number.isInteger(slot) || !isSpellSlotUnlocked(slot, save.player.level) ||
    !save.magic.learnedSpells.includes(spellId)) return save;
  const equippedSpells = [...save.magic.equippedSpells];
  while (equippedSpells.length < MAX_SPELL_SLOTS) equippedSpells.push(save.magic.learnedSpells[0] ?? 'fire_basic');
  equippedSpells[slot] = spellId;
  const savedBuilds = save.player.savedBuilds.map((build, index) =>
    index === save.player.activeBuildIndex ? { ...build, equippedSpells } : build,
  );
  return { ...save, player: { ...save.player, savedBuilds }, magic: { ...save.magic, equippedSpells } };
}

export function totalAttributePointsForLevel(level: number): number {
  return Math.max(3, level * 3);
}

export function spentAttributePoints(attrs?: Partial<PlayerAttributes>): number {
  if (!attrs) return 0;
  return (attrs.int ?? 0) + (attrs.vit ?? 0) + (attrs.wis ?? 0) + (attrs.agi ?? 0);
}

export function totalTalentPointsForLevel(level: number): number {
  // Deep 5-tier trees: generous enough to reach Tier 4 Breakthrough by Lv.6 and Tier 5 Apex by Lv.10+,
  // while still requiring smart branch specialization (cannot max all 10 branches at once).
  return Math.max(3, Math.floor(level * 1.2) + 3);
}

export function spentTalentPoints(talents: Record<string, number>): number {
  return Object.values(talents).reduce((sum, rank) => sum + rank, 0);
}

export function computeItemEffectivePower(item: EquipmentItem): number {
  const rarityMult = RARITY_META[item.rarity].mult;
  // Generated basePower already includes item level. Hand-authored and saved items keep their stored base power.
  const enhanceScale = 1 + item.enhanceLevel * 0.08;
  return Math.round(item.basePower * rarityMult * enhanceScale);
}

export function computePlayerStats(save: SaveGame): ComputedPlayerStats {
  const level = save.player.level;
  const elementDamage: Record<ElementId, number> = {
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
  const elementPenetration: Record<ElementId, number> = {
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

  const attrs = save.player.attributes ?? DEFAULT_PLAYER_ATTRIBUTES;

  let maxHp = 480 + (level - 1) * 48 + (attrs.vit ?? 0) * 28;
  let spellPower = 48 + (level - 1) * 9.5 + (attrs.int ?? 0) * 3.5;
  let spellPowerPct = 0;
  let critRate = 0.12 + (attrs.agi ?? 0) * 0.005;
  let critDamage = 1.6;
  let reactionDamage = (attrs.wis ?? 0) * 0.012;
  let triReactionBonus = 0;
  let maxMana = 120 + (level - 1) * 4 + (attrs.wis ?? 0) * 6;
  let manaRegen = 9.5 + (level - 1) * 0.18 + (attrs.wis ?? 0) * 0.3;
  let manaCostReduction = 0;
  let castSpeed = 1.0 + (attrs.agi ?? 0) * 0.008;
  let cdr = (attrs.agi ?? 0) * 0.004;
  let shieldPower = 1.0 + (attrs.vit ?? 0) * 0.012;
  const moveSpeedBonus = Math.min(0.35, (attrs.agi ?? 0) * 0.006);
  let manaOnReaction = 0;
  let shieldOnCast = 0;
  let offlineBonus = 0;
  let auraDurationBonus = 0;
  let breakPowerBonus = 0;
  let ultimateChargeBonus = 0;
  let healPowerBonus = 0;

  if ((attrs.int ?? 0) > 0) {
    const intElemBonus = (attrs.int ?? 0) * 0.01;
    for (const el of ELEMENT_IDS) elementDamage[el] += intElemBonus;
  }

  const applyGearStat = (stat: AffixStat['stat'], scaled: number) => {
    switch (stat) {
      case 'spellPower':
        spellPower += scaled;
        break;
      case 'maxHp':
        maxHp += scaled;
        break;
      case 'critRate':
        critRate += scaled / 100;
        break;
      case 'critDamage':
        critDamage += scaled / 100;
        break;
      case 'elementDamage':
        for (const el of ELEMENT_IDS) elementDamage[el] += scaled / 100;
        break;
      case 'reactionDamage':
        reactionDamage += scaled / 100;
        break;
      case 'maxMana':
        maxMana += scaled;
        break;
      case 'manaRegen':
        manaRegen += scaled;
        break;
      case 'castSpeed':
        castSpeed += scaled / 100;
        break;
      case 'cdr':
        cdr += scaled / 100;
        break;
      case 'shieldPower':
        shieldPower += scaled / 100;
        break;
    }
  };

  // Equipped gear
  const equippedItems: EquipmentItem[] = [];
  const setCounts: Partial<Record<EquipmentSetId, number>> = {};
  const uniquePowerSet = new Set<UniquePowerId>();
  const activeRuneWords: { id: string; nameVi: string; itemUid: string; descriptionVi: string; colorHex: string }[] = [];

  for (const uid of Object.values(save.inventory.equipped)) {
    if (!uid) continue;
    const item = save.inventory.items.find((i) => i.uid === uid);
    if (!item) continue;
    equippedItems.push(item);
    setCounts[item.setId] = (setCounts[item.setId] ?? 0) + 1;

    if (item.uniquePowerId) {
      uniquePowerSet.add(item.uniquePowerId);
    }

    const effPower = computeItemEffectivePower(item);
    if (item.slot === 'staff') {
      spellPower += effPower * 1.15;
    } else if (item.slot === 'robe') {
      maxHp += effPower * 5.2;
      spellPower += effPower * 0.35;
    } else if (item.slot === 'ring') {
      spellPower += effPower * 0.65;
      reactionDamage += 0.06;
    } else if (item.slot === 'core') {
      spellPower += effPower * 0.45;
      maxMana += effPower * 0.35;
      manaRegen += effPower * 0.012;
      reactionDamage += 0.12;
      if (item.elementBias) {
        elementDamage[item.elementBias] += 0.12;
      }
    }

    for (const af of item.affixes) {
      const scaled = af.value * (1 + item.enhanceLevel * 0.05);
      applyGearStat(af.stat, scaled);
    }

    // Deterministic Temper Affix (Doc 02 §2.2B)
    if (item.temperAffix) {
      applyGearStat(item.temperAffix.stat, item.temperAffix.value);
    }

    if (item.engraving) {
      elementDamage[item.engraving.element] += item.engraving.bonusPercent / 100;
    }

    // Socketed Runes & 2-Rune Words (Doc 02 §2.2A)
    if (item.sockets && item.sockets.length > 0) {
      for (const runeId of item.sockets) {
        if (!runeId) continue;
        const r = RUNES[runeId];
        if (!r) continue;
        if (r.element && r.penBonus) {
          elementPenetration[r.element] += r.penBonus;
        }
        if (r.auraDurationBonus) {
          auraDurationBonus += r.auraDurationBonus;
        }
        if (r.breakPowerBonus) {
          breakPowerBonus += r.breakPowerBonus;
        }
        if (r.ultimateChargeBonus) {
          ultimateChargeBonus += r.ultimateChargeBonus;
        }
        if (r.shieldHealBonus) {
          shieldPower += r.shieldHealBonus;
          healPowerBonus += r.shieldHealBonus;
        }
      }

      const rw = findActiveRuneWord(item.sockets);
      if (rw) {
        activeRuneWords.push({
          id: rw.id,
          nameVi: rw.nameVi,
          itemUid: item.uid,
          descriptionVi: rw.descriptionVi,
          colorHex: rw.colorHex,
        });
        if (rw.bonuses.elementDamage) {
          for (const [el, bonus] of Object.entries(rw.bonuses.elementDamage) as [ElementId, number][]) {
            if (typeof bonus === 'number') elementDamage[el] += bonus;
          }
        }
        if (rw.bonuses.reactionDamage) reactionDamage += rw.bonuses.reactionDamage;
        if (rw.bonuses.castSpeed) castSpeed += rw.bonuses.castSpeed;
        if (rw.bonuses.shieldPower) shieldPower += rw.bonuses.shieldPower;
        if (rw.bonuses.maxHp) maxHp += rw.bonuses.maxHp;
        if (rw.bonuses.critDamage) critDamage += rw.bonuses.critDamage;
        if (rw.bonuses.manaRegen) manaRegen += rw.bonuses.manaRegen;
        if (rw.bonuses.breakPowerBonus) breakPowerBonus += rw.bonuses.breakPowerBonus;
        if (rw.bonuses.ultimateChargeBonus) ultimateChargeBonus += rw.bonuses.ultimateChargeBonus;
        if (rw.bonuses.healPowerBonus) healPowerBonus += rw.bonuses.healPowerBonus;
      }
    }
  }

  // Equipment Set Bonuses (2-piece & 4-piece)
  const activeSets: { setId: EquipmentSetId; count: number; bonusText: string }[] = [];
  for (const [setIdStr, count] of Object.entries(setCounts)) {
    if (!count || count < 2) continue;
    const setId = setIdStr as EquipmentSetId;
    const def = EQUIPMENT_SETS[setId];
    if (setId === 'elemental') {
      const bonus = count >= 4 ? 0.35 : 0.18;
      for (const el of ELEMENT_IDS) elementDamage[el] += bonus;
      if (count >= 4) castSpeed += 0.1;
    } else if (setId === 'reaction') {
      reactionDamage += count >= 4 ? 0.5 : 0.24;
      if (count >= 4) manaOnReaction += 8;
    } else if (setId === 'critical') {
      critRate += count >= 4 ? 0.18 : 0.12;
      if (count >= 4) critDamage += 0.45;
    } else if (setId === 'mana') {
      maxMana += 40;
      manaRegen *= 1.25;
      if (count >= 4) {
        manaCostReduction += 0.18;
        cdr += 0.15;
      }
    } else if (setId === 'hybrid') {
      spellPowerPct += count >= 4 ? 0.25 : 0.15;
      shieldPower += 0.15;
      if (count >= 4) {
        reactionDamage += 0.25;
        shieldOnCast += 18;
      }
    }
    activeSets.push({
      setId,
      count,
      bonusText: count >= 4 ? def.fourPieceText : def.twoPieceText,
    });
  }

  // Talents & Active Breakthrough Keystones
  const activeKeystones: TalentKeystoneId[] = [];
  for (const node of TALENT_NODES) {
    const rank = save.player.talents[node.id] ?? 0;
    if (rank <= 0) continue;
    if (node.keystoneId) {
      activeKeystones.push(node.keystoneId);
    }
    const val = node.valuePerRank * rank;
    switch (node.stat) {
      case 'spellPowerPct':
        spellPowerPct += val;
        break;
      case 'critRate':
        critRate += val;
        break;
      case 'critDamage':
        critDamage += val;
        break;
      case 'elementDamage':
        if (node.elementTarget) {
          elementDamage[node.elementTarget] += val;
        } else {
          for (const el of ELEMENT_IDS) elementDamage[el] += val;
        }
        break;
      case 'reactionDamage':
        reactionDamage += val;
        break;
      case 'maxMana':
        maxMana += val;
        break;
      case 'manaRegen':
        manaRegen += val;
        break;
      case 'castSpeed':
        castSpeed += val;
        break;
      case 'cdr':
        cdr += val;
        break;
      case 'shieldPower':
        shieldPower += val;
        break;
    }
  }

  // Relics (also grant deduplicated Build-Defining Unique Powers — Doc 02 §2.1)
  for (const [relicId, relicLevel] of Object.entries(save.inventory.relics)) {
    if (!relicLevel || relicLevel <= 0) continue;
    const def = RELIC_MAP[relicId];
    if (!def) continue;
    if (def.uniquePowerId) {
      uniquePowerSet.add(def.uniquePowerId);
    }
    const val = def.baseValue + (relicLevel - 1) * def.perLevelValue;
    switch (def.bonusType) {
      case 'reaction_damage':
        reactionDamage += val;
        break;
      case 'mana_on_reaction':
        manaOnReaction += val;
        break;
      case 'crit_damage':
        critDamage += val;
        break;
      case 'shield_on_cast':
        shieldOnCast += val;
        break;
      case 'tri_element_boost':
        triReactionBonus += val;
        break;
      case 'spell_power':
        spellPowerPct += val;
        break;
      case 'cast_speed':
        castSpeed += val;
        break;
      case 'offline_bonus':
        offlineBonus += val;
        castSpeed += 0.06;
        break;
    }
  }

  // Equipped Elemental Aspects (27 Aspects — GDD §5.5)
  const applyAspectMod = (
    el: ElementId,
    statType: string,
    val: number,
  ) => {
    switch (statType) {
      case 'elementDamage':
        elementDamage[el] += val;
        break;
      case 'reactionDamage':
        reactionDamage += val;
        break;
      case 'critRate':
        critRate += val;
        break;
      case 'critDamage':
        critDamage += val;
        break;
      case 'manaRegen':
        manaRegen += val;
        break;
      case 'manaCostReduction':
        manaCostReduction += val;
        break;
      case 'castSpeed':
        castSpeed += val;
        break;
      case 'cdr':
        cdr += val;
        break;
      case 'shieldPower':
        shieldPower += val;
        break;
      case 'triReactionBonus':
        triReactionBonus += val;
        break;
      case 'manaOnReaction':
        manaOnReaction += val;
        break;
      case 'shieldOnCast':
        shieldOnCast += val;
        break;
    }
  };

  if (save.magic.equippedAspects) {
    for (const aspectId of Object.values(save.magic.equippedAspects)) {
      if (!aspectId) continue;
      const asp = ASPECT_MAP[aspectId];
      if (!asp) continue;
      applyAspectMod(asp.element, asp.statType, asp.value);
      if (asp.secondaryStatType && asp.secondaryValue) {
        applyAspectMod(asp.element, asp.secondaryStatType, asp.secondaryValue);
      }
    }
  }

  // Research progress bonus: +1.2% Reaction Damage per discovered reaction, capped at +60% (GDD §5.8)
  reactionDamage += Math.min(0.6, save.magic.discoveredReactions.length * 0.012);

  // Unique Power: Elemental Converter (Lõi Hội Tụ Đa Nguyên — deduplicated single activation)
  // Converts 50% of highest elementDamage bonus onto every other element.
  if (uniquePowerSet.has('elemental_converter')) {
    let maxEl: ElementId = 'fire';
    let maxVal = -Infinity;
    for (const el of ELEMENT_IDS) {
      if (elementDamage[el] > maxVal) {
        maxVal = elementDamage[el];
        maxEl = el;
      }
    }
    if (maxVal > 0) {
      const converted = maxVal * 0.5;
      for (const el of ELEMENT_IDS) {
        if (el !== maxEl) {
          elementDamage[el] += converted;
        }
      }
    }
  }

  spellPower = Math.round(spellPower * (1 + spellPowerPct));

  return {
    maxHp: Math.round(maxHp),
    spellPower,
    critRate: Math.min(0.92, Math.max(0.05, critRate)),
    critDamage: Math.min(4.2, critDamage),
    elementDamage,
    reactionDamage,
    triReactionBonus,
    maxMana: Math.round(maxMana),
    manaRegen: Number(manaRegen.toFixed(1)),
    manaCostReduction: Math.min(0.45, manaCostReduction),
    castSpeed: Math.min(2.5, castSpeed),
    cdr: Math.min(0.48, cdr),
    shieldPower,
    moveSpeedBonus,
    manaOnReaction: Math.round(manaOnReaction),
    shieldOnCast: Math.round(shieldOnCast),
    offlineBonus,
    activeSets,
    activeKeystones,
    elementPenetration,
    auraDurationBonus,
    breakPowerBonus,
    ultimateChargeBonus,
    healPowerBonus,
    activeUniquePowers: Array.from(uniquePowerSet),
    activeRuneWords,
  };
}
