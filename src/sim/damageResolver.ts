import { ELEMENTS } from '../content/elements';
import { SeededRandom } from '../core/random';
import { ComputedPlayerStats, ElementId, ReactionDef } from '../core/types';

export interface DamageResolveInput {
  baseDamage: number;
  spellElement: ElementId;
  masteryLevel: number;
  masteryBonusPerLevel: number;
  stats: ComputedPlayerStats;
  targetDef: number;
  targetArmorShred: number; // 0..0.6
  targetResistances: Partial<Record<ElementId, number>>;
  targetElement: ElementId;
  targetHpRatio: number; // 0..1
  reaction: ReactionDef | null;
  playerLevel?: number;
  bonusMultiplier?: number;
  isTrueDamage?: boolean;
  isOverloadTriVulnerable?: boolean;
  isTargetStaggered?: boolean;
  isPunishBurst?: boolean;
  frostAegisActive?: boolean;
  wardResistant?: boolean;
  rng: SeededRandom;
}

export const TRI_REACTION_FULL_POWER_LEVEL = 15;

export function getTriReactionBonusScale(playerLevel: number): number {
  const growth = Math.max(0, playerLevel - 3) / (TRI_REACTION_FULL_POWER_LEVEL - 3);
  return Math.min(1, 0.28 + 0.72 * growth);
}

export interface DamageResolveOutput {
  finalDamage: number;
  directDamage: number;
  rawDamage: number;
  isCrit: boolean;
  elementalFactor: number;
  reactionFactor: number;
  defMitigation: number;
  resMitigation: number;
}

/**
 * Unified GDD 2.0 + Upgrade 01 Damage Resolver:
 *   D = B * M_s * M_e * M_r * M_c
 *   D_final = D * (100 / (100 + DEF_eff)) * (1 - RES)
 */
export function resolveDamage(input: DamageResolveInput): DamageResolveOutput {
  const {
    baseDamage,
    spellElement,
    masteryLevel,
    masteryBonusPerLevel,
    stats,
    targetDef,
    targetArmorShred,
    targetResistances,
    targetElement,
    targetHpRatio,
    reaction,
    playerLevel = TRI_REACTION_FULL_POWER_LEVEL,
    bonusMultiplier = 1.0,
    isTrueDamage = false,
    isOverloadTriVulnerable = false,
    isTargetStaggered = false,
    isPunishBurst = false,
    frostAegisActive = false,
    wardResistant = false,
    rng,
  } = input;

  // B: Base spell damage scaled by Spell Mastery + reaction flat bonus
  const masteryScale = 1 + Math.max(0, masteryLevel - 1) * masteryBonusPerLevel;
  const masteredDamage = baseDamage * masteryScale;
  const B = masteredDamage + (reaction ? reaction.bonusFlatDamage : 0);

  // M_s: Spell Power multiplier (calibrated so level 1 starts around 1.0x and scales cleanly)
  const M_s = 0.65 + stats.spellPower / 90;

  // M_e: Elemental damage bonus + elemental counter affinity
  const elDef = ELEMENTS[spellElement];
  let affinityBonus = 1.0;
  if (elDef.strongAgainst.includes(targetElement)) affinityBonus = 1.18;
  else if (elDef.weakAgainst.includes(targetElement)) affinityBonus = 0.9;
  const M_e = (1 + (stats.elementDamage[spellElement] ?? 0)) * affinityBonus;

  // M_r: Elemental Reaction multiplier (Dual vs Tri-Elemental, Execute and IGNIS Phase 3).
  let M_r = 1.0;
  if (reaction) {
    const reactStatBonus =
      1 + stats.reactionDamage + (reaction.isTri ? stats.triReactionBonus : 0);
    M_r = reaction.multiplier * reactStatBonus;
    if (reaction.executeThreshold && targetHpRatio <= reaction.executeThreshold) {
      M_r *= 1.38;
    }
    if (reaction.isTri && isOverloadTriVulnerable) {
      M_r *= 1.45;
    }
  }

  // M_c: Critical strike & contextual modifiers (+ Punish Burst + Frost Aegis mitigation)
  const isCrit = rng.chance(stats.critRate);
  let contextMult = bonusMultiplier;
  if (isPunishBurst) {
    contextMult *= 1.45;
  }
  if (frostAegisActive && !isTargetStaggered && spellElement !== 'fire') {
    contextMult *= 0.6; // -40% direct damage while Frost Aegis holds
  }
  const M_c = (isCrit ? stats.critDamage : 1.0) * contextMult;

  const directRawDamage = masteredDamage * M_s * M_e * M_c;
  const fullRawDamage = B * M_s * M_e * M_r * M_c;
  const rawDamage = reaction?.isTri && playerLevel < TRI_REACTION_FULL_POWER_LEVEL
    ? directRawDamage + (fullRawDamage - directRawDamage) * getTriReactionBonusScale(playerLevel)
    : fullRawDamage;

  if (isTrueDamage) {
    return {
      finalDamage: Math.max(1, Math.round(rawDamage)),
      directDamage: Math.max(1, Math.round(directRawDamage)),
      rawDamage,
      isCrit,
      elementalFactor: M_e,
      reactionFactor: M_r,
      defMitigation: 1,
      resMitigation: 1,
    };
  }

  const totalShred = Math.min(0.85, Math.max(0, targetArmorShred));
  const effectiveDef = Math.max(0, targetDef * (1 - totalShred));
  const defMitigation = 100 / (100 + effectiveDef);
  const baseRes = targetResistances[spellElement] ?? 0;
  const wardAdd = wardResistant ? 0.45 : 0;
  const pen = stats.elementPenetration?.[spellElement] ?? 0;
  const res = Math.max(-0.5, Math.min(0.75, baseRes + wardAdd - pen));
  const resMitigation = 1 - res;

  const finalDamage = Math.max(1, Math.round(rawDamage * defMitigation * resMitigation));

  return {
    finalDamage,
    directDamage: Math.max(1, Math.round(directRawDamage * defMitigation * resMitigation)),
    rawDamage,
    isCrit,
    elementalFactor: M_e,
    reactionFactor: M_r,
    defMitigation,
    resMitigation,
  };
}
