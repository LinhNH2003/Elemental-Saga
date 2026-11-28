import { ELEMENTS } from '../content/elements';
import { findReactionByElements } from '../content/reactions';
import type { ActiveAura, ElementId, HazardZone, ReactionDef, SpellDef } from '../core/types';

export const OMEGA_HOLD_SECONDS = 0.45;
export const OMEGA_MANA_MULTIPLIER = 1.35;

export function isOmegaHold(heldSeconds: number): boolean {
  return heldSeconds >= OMEGA_HOLD_SECONDS;
}

export function spellCrossesField(fromX: number, fromZ: number, toX: number, toZ: number, field: HazardZone): boolean {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const lengthSquared = dx * dx + dz * dz;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((field.x - fromX) * dx + (field.z - fromZ) * dz) / lengthSquared));
  return Math.hypot(field.x - fromX - t * dx, field.z - fromZ - t * dz) <= field.radius;
}

export function createOmegaSpell<T extends SpellDef>(spell: T, bonus = 0): T {
  const radiusMultiplier = 1.25;
  const damageMultiplier = 1.55 * (1 + bonus);
  const cc = spell.ccConfig;
  const field = spell.fieldConfig;
  return {
    ...spell,
    baseDamage: spell.baseDamage * damageMultiplier,
    elementalApplication: spell.elementalApplication + 1,
    breakPower: spell.breakPower * 1.45,
    aoeRadiusMultiplier: (spell.aoeRadiusMultiplier ?? 1) * radiusMultiplier,
    fieldConfig: field && {
      ...field,
      radius: field.radius * radiusMultiplier,
      dpsRatio: field.dpsRatio && field.dpsRatio * damageMultiplier,
    },
    ccConfig: cc && {
      ...cc,
      pullRadius: cc.pullRadius && cc.pullRadius * radiusMultiplier,
      pushRadius: cc.pushRadius && cc.pushRadius * radiusMultiplier,
    },
  };
}

export type ElementUsage = Partial<Record<ElementId, number>>;

export function hitsElementalWeakness(spell: ElementId, target: ElementId, resistances: Partial<Record<ElementId, number>> = {}): boolean {
  const resistance = resistances[spell];
  return resistance === undefined ? ELEMENTS[spell].strongAgainst.includes(target) : resistance < 0;
}

export interface ElementalUltimate {
  elements: [ElementId, ElementId];
  name: string;
  colorHex: string;
  reaction: ReactionDef | null;
  effect?: 'mana' | 'freeze' | 'overload' | 'shield';
}

const SIGNATURES: Record<string, Pick<ElementalUltimate, 'name' | 'effect'>> = {
  'fire+water': { name: 'Thiên Thạch Hơi Nước', effect: 'mana' },
  'ice+lightning': { name: 'Bão Tuyết Siêu Dẫn', effect: 'freeze' },
  'fire+lightning': { name: 'Sấm Sét Hỏa Ngục', effect: 'overload' },
  'dark+light': { name: 'Phán Quyết Nhật Thực', effect: 'shield' },
};

export function chooseElementalUltimate(usage: ElementUsage, fallback: ElementId[]): ElementalUltimate {
  const elements = [...new Set([...fallback, 'fire', 'water', ...Object.keys(ELEMENTS)] as ElementId[])];
  const [lead, second] = elements.sort((a, b) => (usage[b] ?? 0) - (usage[a] ?? 0));
  const reaction = findReactionByElements([lead, second]);
  const signature = SIGNATURES[[lead, second].sort().join('+')];
  return {
    elements: [lead, second],
    name: signature?.name ?? (reaction ? `Đại Pháp ${reaction.name}` : `Đại Pháp ${ELEMENTS[lead].name} – ${ELEMENTS[second].name}`),
    colorHex: reaction?.colorHex ?? ELEMENTS[lead].colorHex,
    reaction,
    effect: signature?.effect,
  };
}

export function addUltimateAuras(currentAuras: ActiveAura[], elements: ElementalUltimate['elements']): ActiveAura[] {
  const retained = currentAuras.filter((aura) => !elements.includes(aura.element));
  const newest = retained.reduce<ActiveAura | undefined>((best, aura) => (!best || aura.remaining > best.remaining ? aura : best), undefined);
  return [
    ...(newest ? [newest] : []),
    ...elements.map((element) => {
      const previous = currentAuras.find((aura) => aura.element === element);
      const duration = ELEMENTS[element].auraDuration;
      return { element, stacks: Math.min(3, (previous?.stacks ?? 0) + 1), remaining: duration, maxDuration: duration };
    }),
  ];
}
