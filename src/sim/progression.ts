import { ASPECT_MAP } from '../content/aspects';
import { ELEMENT_IDS } from '../content/elements';
import {
  ASCENSION_MAP,
  ASCENSION_UNLOCK_LEVEL,
  getFamiliarStats,
  MAX_FAMILIAR_LEVEL,
  SPELL_MILESTONE_CHOICES,
  SPELL_EVOLUTION_UNLOCK_MASTERY,
  SUPPORT_RUNE_MAP,
} from '../content/progressionUpgrades';
import { SPELL_MAP } from '../content/spells';
import {
  AscensionId,
  AspectBehaviorId,
  ElementId,
  FamiliarState,
  SaveGame,
  SpellDef,
  SpellEvolutionBranch,
  SupportRuneId,
} from '../core/types';
import { equipLearnedSpell, isSpellSlotUnlocked, MAX_SPELL_SLOTS } from './characterStats';

export type ProgressionAction =
  | { kind: 'ascension'; id: AscensionId | null }
  | { kind: 'rune'; slot: number; id: SupportRuneId | null }
  | { kind: 'milestone_spell'; level: 6 | 10; spellId: string }
  | { kind: 'evolution'; spellId: string; branch: SpellEvolutionBranch | null }
  | { kind: 'familiar_element'; element: ElementId }
  | { kind: 'familiar_enabled'; enabled: boolean }
  | { kind: 'familiar_upgrade' };

export interface CombatProgression {
  ascension: AscensionId | null;
  behaviors: AspectBehaviorId[];
  slotRunes: (SupportRuneId | null)[];
  spellEvolutions: Record<string, SpellEvolutionBranch>;
  familiar: FamiliarState;
}

export function sanitizeAscension(id: AscensionId | null | undefined, level: number): AscensionId | null {
  return level >= ASCENSION_UNLOCK_LEVEL && id && Object.hasOwn(ASCENSION_MAP, id) ? id : null;
}

export function sanitizeSlotRunes(runes: SaveGame['magic']['slotRunes']): CombatProgression['slotRunes'] {
  return Array.from({ length: MAX_SPELL_SLOTS }, (_, slot) => {
    const id = Array.isArray(runes) ? runes[slot] : null;
    return id && Object.hasOwn(SUPPORT_RUNE_MAP, id) ? id : null;
  });
}

export function sanitizeSpellEvolutions(magic: SaveGame['magic']): CombatProgression['spellEvolutions'] {
  return Object.fromEntries(Object.entries(magic.spellEvolutions ?? {}).filter(([id, branch]) =>
    (branch === 'a' || branch === 'b') && magic.learnedSpells.includes(id) &&
    (magic.spellMastery[id]?.level ?? 0) >= SPELL_EVOLUTION_UNLOCK_MASTERY,
  ));
}

export function sanitizeMilestoneSpells(magic: SaveGame['magic']): NonNullable<SaveGame['magic']['milestoneSpells']> {
  return Object.fromEntries(SPELL_MILESTONE_CHOICES.flatMap(({ level, options }) => {
    const selected = magic.milestoneSpells?.[level];
    return selected && options.some(({ spellId }) => spellId === selected) && magic.learnedSpells.includes(selected)
      ? [[level, selected]]
      : [];
  }));
}

export function getAvailableSpellMilestones(save: SaveGame) {
  return SPELL_MILESTONE_CHOICES.filter(({ level, options }) =>
    save.player.level >= level && !save.magic.milestoneSpells?.[level] &&
    options.some(({ spellId }) => !save.magic.learnedSpells.includes(spellId)),
  );
}

export function sanitizeFamiliar(familiar: FamiliarState | undefined, starter: ElementId = 'fire'): FamiliarState {
  return {
    element: familiar && ELEMENT_IDS.includes(familiar.element) ? familiar.element : starter,
    level: Math.min(MAX_FAMILIAR_LEVEL, Math.max(1, Number.isFinite(familiar?.level) ? Math.floor(familiar!.level) : 1)),
    enabled: familiar?.enabled !== false,
  };
}

export function getCombatProgression(save: SaveGame): CombatProgression {
  const behaviors = Object.entries(save.magic.equippedAspects).flatMap(([element, id]) => {
    const aspect = id ? ASPECT_MAP[id] : undefined;
    return aspect?.element === element && aspect.behaviorId ? [aspect.behaviorId] : [];
  });
  return {
    ascension: sanitizeAscension(save.player.ascension, save.player.level),
    behaviors,
    slotRunes: sanitizeSlotRunes(save.magic.slotRunes),
    spellEvolutions: sanitizeSpellEvolutions(save.magic),
    familiar: sanitizeFamiliar(save.player.familiar, save.player.starterElement),
  };
}

export function updateProgression(save: SaveGame, action: ProgressionAction): SaveGame {
  switch (action.kind) {
    case 'ascension': {
      const ascension = sanitizeAscension(action.id, save.player.level);
      if (ascension !== action.id || (save.player.ascension ?? null) === ascension) return save;
      return { ...save, player: { ...save.player, ascension } };
    }
    case 'rune': {
      if (!Number.isInteger(action.slot) || !isSpellSlotUnlocked(action.slot, save.player.level)) return save;
      if (action.id && !Object.hasOwn(SUPPORT_RUNE_MAP, action.id)) return save;
      const slotRunes = sanitizeSlotRunes(save.magic.slotRunes);
      if (slotRunes[action.slot] === action.id) return save;
      slotRunes[action.slot] = action.id;
      return { ...save, magic: { ...save.magic, slotRunes } };
    }
    case 'milestone_spell': {
      const milestone = SPELL_MILESTONE_CHOICES.find(({ level }) => level === action.level);
      const spell = SPELL_MAP[action.spellId];
      if (!milestone || !spell || save.player.level < milestone.level ||
        !isSpellSlotUnlocked(milestone.slot, save.player.level) || save.magic.milestoneSpells?.[milestone.level] ||
        save.magic.learnedSpells.includes(spell.id) ||
        !milestone.options.some(({ spellId }) => spellId === spell.id)) return save;
      const magic = {
        ...save.magic,
        learnedSpells: [...save.magic.learnedSpells, spell.id],
        spellMastery: { ...save.magic.spellMastery, [spell.id]: { level: 1, exp: 0 } },
        milestoneSpells: { ...save.magic.milestoneSpells, [milestone.level]: spell.id },
      };
      return equipLearnedSpell({ ...save, magic }, milestone.slot, spell.id);
    }
    case 'evolution': {
      const { spellId, branch } = action;
      if (!save.magic.learnedSpells.includes(spellId) ||
        (save.magic.spellMastery[spellId]?.level ?? 0) < SPELL_EVOLUTION_UNLOCK_MASTERY) return save;
      const spellEvolutions = { ...save.magic.spellEvolutions };
      if (branch) spellEvolutions[spellId] = branch;
      else delete spellEvolutions[spellId];
      return { ...save, magic: { ...save.magic, spellEvolutions } };
    }
    case 'familiar_element':
    case 'familiar_enabled': {
      const familiar = sanitizeFamiliar(save.player.familiar, save.player.starterElement);
      if (action.kind === 'familiar_element') {
        if (!ELEMENT_IDS.includes(action.element)) return save;
        familiar.element = action.element;
      } else familiar.enabled = action.enabled;
      return { ...save, player: { ...save.player, familiar } };
    }
    case 'familiar_upgrade': {
      const familiar = sanitizeFamiliar(save.player.familiar, save.player.starterElement);
      const cost = getFamiliarStats(familiar.level);
      const crystals = save.inventory.materials[familiar.element] ?? 0;
      if (familiar.level >= MAX_FAMILIAR_LEVEL || save.player.essence < cost.upgradeEssenceCost ||
        crystals < cost.upgradeMaterialCost) return save;
      familiar.level += 1;
      return {
        ...save,
        player: { ...save.player, familiar, essence: save.player.essence - cost.upgradeEssenceCost },
        inventory: { ...save.inventory, materials: { ...save.inventory.materials,
          [familiar.element]: crystals - cost.upgradeMaterialCost } },
      };
    }
  }
}

export interface ProgressionCastSpell extends SpellDef {
  progressionCast?: {
    rune: SupportRuneId | null;
    counter: boolean;
    momentum: boolean;
    slot?: number;
  };
}

export function getProgressionManaCost(spell: SpellDef, rune: SupportRuneId | null, counter: boolean): number {
  if (counter) return 0;
  return spell.manaCost * (rune === 'rune_multishot' ? 1.15 : rune === 'rune_expand' ? 1.1 : 1);
}

export function applyProgressionToSpell(
  spell: SpellDef,
  rune: SupportRuneId | null,
  evolution: SpellEvolutionBranch | undefined,
  modifiers: { counter: boolean; momentum: boolean; iceControl: boolean; earthBreak: boolean },
): ProgressionCastSpell {
  const { counter, momentum, iceControl, earthBreak } = modifiers;
  if (!rune && !evolution && !momentum && !iceControl && !earthBreak) return spell;
  const spread = evolution === 'b';
  const focus = evolution === 'a';
  const expand = rune === 'rune_expand';
  const multishot = rune === 'rune_multishot';
  const damage = (focus ? 1.24 : 1) * (multishot ? 1.22 : 1) * (counter ? 1.45 : 1) *
    (momentum ? 1.12 : 1) * (rune === 'rune_siphon' ? 0.92 : 1);
  const radiusMultiplier = (expand ? 1.3 : 1) * (spread ? 1.25 : 1);
  const duration = (expand ? 1.25 : 1) * (spread ? 1.25 : 1);
  const cc = spell.ccConfig;
  const field = spell.fieldConfig;
  const buff = spell.buffConfig;
  return {
    ...spell,
    manaCost: getProgressionManaCost(spell, rune, counter),
    cooldown: spell.cooldown * (spread ? 0.85 : 1) + (rune === 'rune_echo' ? 0.6 : 0),
    baseDamage: spell.baseDamage * damage,
    projectileCount: spell.projectileCount + Number(multishot),
    aoeRadiusMultiplier: (spell.aoeRadiusMultiplier ?? 1) * radiusMultiplier,
    elementalApplication: spell.elementalApplication + Number(spread),
    breakPower: spell.breakPower * (focus ? 1.25 : 1) * (rune === 'rune_pierce' ? 1.3 : 1) *
      (earthBreak ? 1.35 : 1),
    ccConfig: cc ? {
      ...cc,
      stunDuration: cc.stunDuration === undefined ? undefined : cc.stunDuration * (iceControl ? 1.3 : 1),
      rootDuration: cc.rootDuration === undefined ? undefined : cc.rootDuration * (iceControl ? 1.3 : 1),
      slowDuration: cc.slowDuration === undefined ? undefined : cc.slowDuration * (iceControl ? 1.3 : 1),
      pullRadius: cc.pullRadius === undefined ? undefined : cc.pullRadius * radiusMultiplier,
      pushRadius: cc.pushRadius === undefined ? undefined : cc.pushRadius * radiusMultiplier,
    } : undefined,
    fieldConfig: field ? { ...field, radius: field.radius * radiusMultiplier,
      duration: field.duration * duration, dpsRatio: field.dpsRatio === undefined ? undefined : field.dpsRatio * damage } : undefined,
    buffConfig: buff ? { ...buff, duration: buff.duration * duration } : undefined,
    progressionCast: { rune, counter, momentum },
  };
}
