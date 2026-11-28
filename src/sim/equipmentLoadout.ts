import type { ComputedPlayerStats, EquipmentItem, EquipmentSlot, SaveGame } from '../core/types';
import { computeItemEffectivePower, computePlayerStats } from './characterStats';

export const LOADOUT_STATS = [
  { key: 'spellPower', label: 'Pháp lực', scale: 1, suffix: '' },
  { key: 'maxMana', label: 'Mana', scale: 1, suffix: '' },
  { key: 'critRate', label: 'Chí mạng', scale: 100, suffix: '%' },
  { key: 'maxHp', label: 'Sinh lực', scale: 1, suffix: '' },
  { key: 'shieldPower', label: 'Sức mạnh hộ thuẫn', scale: 100, suffix: '%' },
  { key: 'reactionDamage', label: 'ST phản ứng', scale: 100, suffix: '%' },
  { key: 'castSpeed', label: 'Tốc độ niệm', scale: 100, suffix: '%' },
  { key: 'shieldOnCast', label: 'Khiên khi niệm', scale: 1, suffix: '' },
  { key: 'manaOnReaction', label: 'Mana mỗi phản ứng', scale: 1, suffix: '' },
  { key: 'cdr', label: 'Giảm hồi chiêu', scale: 100, suffix: '%' },
  { key: 'manaRegen', label: 'Hồi Mana', scale: 1, suffix: '/s' },
] as const;

export type LoadoutStat = (typeof LOADOUT_STATS)[number];

export const EQUIPMENT_SLOT_FOCUS: Record<EquipmentSlot, { stat: LoadoutStat['key']; label: string }> = {
  staff: { stat: 'spellPower', label: 'Sát thương phép' },
  robe: { stat: 'maxHp', label: 'Sinh lực và phòng thủ' },
  ring: { stat: 'reactionDamage', label: 'Sát thương phản ứng' },
  core: { stat: 'manaRegen', label: 'Mana và hồi Mana' },
};

export function loadoutStatValue(stats: ComputedPlayerStats, stat: LoadoutStat) {
  return Math.round(stats[stat.key] * stat.scale * 10) / 10;
}

export function getStatsWithoutEquipment(save: SaveGame) {
  return computePlayerStats({
    ...save,
    inventory: { ...save.inventory, equipped: { staff: null, robe: null, ring: null, core: null } },
  });
}

export interface EquipmentCandidate {
  item: EquipmentItem;
  equipped: boolean;
  power: number;
  stats: ComputedPlayerStats;
}

export function getEquipmentCandidates(save: SaveGame, slot: EquipmentSlot, currentStats: ComputedPlayerStats): EquipmentCandidate[] {
  const equipped = save.inventory.equipped[slot];
  return save.inventory.items.filter((item) => item.slot === slot).map((item) => ({
    item,
    equipped: equipped === item.uid,
    power: computeItemEffectivePower(item),
    stats: equipped === item.uid ? currentStats : computePlayerStats({
      ...save,
      inventory: { ...save.inventory, equipped: { ...save.inventory.equipped, [slot]: item.uid } },
    }),
  }));
}
