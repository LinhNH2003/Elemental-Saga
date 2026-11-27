import { ELEMENTS } from '../content/elements';
import { findReactionByElements } from '../content/reactions';
import { ActiveAura, ElementId, ReactionDef } from '../core/types';

export interface ReactionTriggerResult {
  reaction: ReactionDef | null;
  updatedAuras: ActiveAura[];
  internalCooldown: number;
}

/**
 * Pure Elemental Status & Reaction Engine (GDD 5.2).
 * Maintains timed elemental auras on a target and checks Tri-Elemental reactions
 * before falling back to Dual-Elemental reactions, respecting an internal reaction ICD.
 */
export function applyElementalAura(
  currentAuras: ActiveAura[],
  incomingElement: ElementId,
  stacks: number,
  currentIcd: number,
  durationBonus = 0,
): ReactionTriggerResult {
  const nextAuras = currentAuras.map((a) => ({ ...a }));
  const elDef = ELEMENTS[incomingElement];
  const effectiveDuration = elDef.auraDuration + Math.max(0, durationBonus);
  const distinctExisting = nextAuras
    .filter((a) => a.element !== incomingElement && a.remaining > 0)
    .sort((a, b) => b.remaining - a.remaining);

  // Check reaction if internal cooldown is ready
  if (currentIcd <= 0 && distinctExisting.length > 0) {
    // 1. Check Tri-Elemental Reaction first if >= 2 other distinct elements exist
    if (distinctExisting.length >= 2) {
      for (let i = 0; i < distinctExisting.length; i++) {
        for (let j = i + 1; j < distinctExisting.length; j++) {
          const tri = findReactionByElements([
            distinctExisting[i].element,
            distinctExisting[j].element,
            incomingElement,
          ]);
          if (tri) {
            const consumedIds = new Set([
              distinctExisting[i].element,
              distinctExisting[j].element,
            ]);
            const remainingAuras = nextAuras.filter((a) => !consumedIds.has(a.element));
            return {
              reaction: tri,
              updatedAuras: remainingAuras,
              internalCooldown: 1.25, // Prevent infinite spam while feeling snappy
            };
          }
        }
      }
    }

    // 2. Check Dual-Element Reaction with the freshest existing aura
    for (const existing of distinctExisting) {
      const dual = findReactionByElements([existing.element, incomingElement]);
      if (dual) {
        let remainingAuras: ActiveAura[];
        if (dual.consumesAllAuras) {
          remainingAuras = nextAuras.filter((a) => a.element !== existing.element);
        } else {
          // Partial consumption (e.g. Wind swirl / Burning / Electro-charged)
          remainingAuras = nextAuras
            .map((a) =>
              a.element === existing.element
                ? { ...a, stacks: Math.max(0, a.stacks - 1), remaining: a.remaining * 0.65 }
                : a,
            )
            .filter((a) => a.stacks > 0 && a.remaining > 0.3);
        }
        return {
          reaction: dual,
          updatedAuras: remainingAuras,
          internalCooldown: 0.65,
        };
      }
    }
  }

  // Otherwise add or refresh aura stack (capped at 3 concurrent distinct auras)
  const existingSame = nextAuras.find((a) => a.element === incomingElement);
  if (existingSame) {
    existingSame.stacks = Math.min(3, existingSame.stacks + stacks);
    existingSame.remaining = effectiveDuration;
    existingSame.maxDuration = effectiveDuration;
  } else {
    if (nextAuras.length >= 3) {
      nextAuras.sort((a, b) => a.remaining - b.remaining);
      nextAuras.shift();
    }
    nextAuras.push({
      element: incomingElement,
      stacks: Math.min(3, stacks),
      remaining: effectiveDuration,
      maxDuration: effectiveDuration,
    });
  }

  return {
    reaction: null,
    updatedAuras: nextAuras,
    internalCooldown: currentIcd,
  };
}

export function tickAuras(auras: ActiveAura[], dt: number): ActiveAura[] {
  const result: ActiveAura[] = [];
  for (const a of auras) {
    const remaining = a.remaining - dt;
    if (remaining > 0) {
      result.push({ ...a, remaining });
    }
  }
  return result;
}
