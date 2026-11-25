import { ASPECT_MAP } from '../content/aspects';
import { ELEMENT_IDS } from '../content/elements';
import { EQUIPMENT_SETS, RARITY_META, RELIC_MAP } from '../content/equipment';
import { TALENT_NODES } from '../content/talents';
import {
  ComputedPlayerStats,
  ElementId,
  EquipmentItem,
  EquipmentSetId,
  SaveGame,
} from '../core/types';

export function expRequiredForLevel(level: number): number {
  return Math.round(250 * Math.pow(level, 1.38) + 150 * level);
}

export function totalTalentPointsForLevel(level: number): number {
  // Limited talent points so players make meaningful build choices (GDD 6.3)
  return Math.max(0, Math.floor(level * 0.75) + 2);
}

export function spentTalentPoints(talents: Record<string, number>): number {
  return Object.values(talents).reduce((sum, rank) => sum + rank, 0);
}

export function computeItemEffectivePower(item: EquipmentItem): number {
  const rarityMult = RARITY_META[item.rarity].mult;
  // Item Level scales linearly so a high-level Blue can outscale a low-level Legendary (GDD 8.4)
  const levelScale = 1 + (item.itemLevel - 1) * 0.14;
  const enhanceScale = 1 + item.enhanceLevel * 0.11;
  return Math.round(item.basePower * rarityMult * levelScale * enhanceScale);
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

  let maxHp = 480 + (level - 1) * 48;
  let spellPower = 48 + (level - 1) * 9.5;
  let spellPowerPct = 0;
  let critRate = 0.12;
  let critDamage = 1.6;
  let reactionDamage = 0;
  let triReactionBonus = 0;
  let maxMana = 120 + (level - 1) * 4;
  let manaRegen = 9.5 + (level - 1) * 0.18;
  let manaCostReduction = 0;
  let castSpeed = 1.0;
  let cdr = 0;
  let shieldPower = 1.0;
  let manaOnReaction = 0;
  let shieldOnCast = 0;
  let offlineBonus = 0;

  // Equipped gear
  const equippedItems: EquipmentItem[] = [];
  const setCounts: Partial<Record<EquipmentSetId, number>> = {};

  for (const uid of Object.values(save.inventory.equipped)) {
    if (!uid) continue;
    const item = save.inventory.items.find((i) => i.uid === uid);
    if (!item) continue;
    equippedItems.push(item);
    setCounts[item.setId] = (setCounts[item.setId] ?? 0) + 1;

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
      spellPower += effPower * 0.55;
      reactionDamage += 0.12;
      if (item.elementBias) {
        elementDamage[item.elementBias] += 0.12;
      }
    }

    for (const af of item.affixes) {
      const scaled = af.value * (1 + item.enhanceLevel * 0.05);
      switch (af.stat) {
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
    }

    if (item.engraving) {
      elementDamage[item.engraving.element] += item.engraving.bonusPercent / 100;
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

  // Talents
  for (const node of TALENT_NODES) {
    const rank = save.player.talents[node.id] ?? 0;
    if (rank <= 0) continue;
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

  // Relics
  for (const [relicId, relicLevel] of Object.entries(save.inventory.relics)) {
    if (!relicLevel || relicLevel <= 0) continue;
    const def = RELIC_MAP[relicId];
    if (!def) continue;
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
    manaOnReaction: Math.round(manaOnReaction),
    shieldOnCast: Math.round(shieldOnCast),
    offlineBonus,
    activeSets,
  };
}
