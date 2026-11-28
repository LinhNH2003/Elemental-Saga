import {
  BiomeObjectKind,
  ElementId,
  RiftModifierDef,
  RiftModifierId,
  TowerBoonDef,
  TowerBranchChoice,
  TowerBranchKind,
} from '../core/types';
import { SeededRandom } from '../core/random';
import { ELEMENT_IDS } from './elements';

export const MAX_ACTIVE_RIFT_MODIFIERS = 3;

export const RIFT_MODIFIERS: RiftModifierDef[] = [
  {
    id: 'rift_eternal_rain',
    name: 'Mưa Vĩnh Cửu',
    colorHex: '#38bdf8',
    effectText: 'Chiến trường định kỳ gắn ấn Thủy lên cả 2 phía; quái +15% HP.',
    rewardText: '+30% Loot & EXP',
    lootBonus: 0.3,
    expBonus: 0.3,
    coreBonusChance: 0,
  },
  {
    id: 'rift_overcharge',
    name: 'Cộng Hưởng Quá Tải',
    colorHex: '#c084fc',
    effectText: 'Cả Pháp Sư và địch đều +40% sát thương Phản Ứng / Nguyên tố.',
    rewardText: '+35% Loot & EXP',
    lootBonus: 0.35,
    expBonus: 0.35,
    coreBonusChance: 0,
  },
  {
    id: 'rift_twin_elites',
    name: 'Tinh Anh Song Hành',
    colorHex: '#f59e0b',
    effectText: 'Bổ sung thêm Quái Tinh Anh tuần tra trong các sảnh hầm ngục.',
    rewardText: '+45% Loot & Cổ Thư',
    lootBonus: 0.45,
    expBonus: 0,
    coreBonusChance: 0,
  },
  {
    id: 'rift_blood_moon',
    name: 'Huyết Nguyệt Cuồng Nộ',
    colorHex: '#f43f5e',
    effectText: 'Kẻ địch +25% tấn công & +15% tốc độ di chuyển.',
    rewardText: '+40% Mảnh Tinh Tú & Đồ Hiếm',
    lootBonus: 0,
    expBonus: 0,
    coreBonusChance: 0,
  },
  {
    id: 'rift_iron_guard',
    name: 'Giáp Thạch Cổ Đại',
    colorHex: '#d99b43',
    effectText: 'Thanh Định Lực Boss/Tinh Anh +40%, nhưng Vỡ Giáp nhận +55% ST.',
    rewardText: '+45% Lõi Đột Phá',
    lootBonus: 0,
    expBonus: 0,
    coreBonusChance: 0.45,
  },
  {
    id: 'rift_arcane_storm',
    name: 'Bão Nguyên Tố',
    colorHex: '#2dd4bf',
    effectText: 'Tăng mật độ Vật Thể Tương Tác & bão nguyên tố trên sân.',
    rewardText: '+35% Tinh Hoa & Nguyên Liệu',
    lootBonus: 0,
    expBonus: 0,
    coreBonusChance: 0,
  },
];

export const RIFT_MODIFIER_MAP: Record<RiftModifierId, RiftModifierDef> = Object.fromEntries(
  RIFT_MODIFIERS.map((m) => [m.id, m]),
) as Record<RiftModifierId, RiftModifierDef>;

export function sanitizeRiftModifiers(activeIds: unknown): RiftModifierId[] {
  if (!Array.isArray(activeIds)) return [];
  const validIds = activeIds.filter((id): id is RiftModifierId =>
    typeof id === 'string' && Object.hasOwn(RIFT_MODIFIER_MAP, id),
  );
  return [...new Set(validIds)].slice(0, MAX_ACTIVE_RIFT_MODIFIERS);
}

export function computeRiftRewardMultipliers(activeIds?: RiftModifierId[]): {
  lootMult: number;
  expMult: number;
  coreBonusChance: number;
} {
  if (!activeIds || activeIds.length === 0) {
    return { lootMult: 1, expMult: 1, coreBonusChance: 0 };
  }
  let lootBonus = 0;
  let expBonus = 0;
  let coreBonusChance = 0;
  for (const id of sanitizeRiftModifiers(activeIds)) {
    const def = RIFT_MODIFIER_MAP[id];
    lootBonus += def.lootBonus;
    expBonus += def.expBonus;
    coreBonusChance += def.coreBonusChance;
  }
  return {
    lootMult: Number((1 + lootBonus).toFixed(2)),
    expMult: Number((1 + expBonus).toFixed(2)),
    coreBonusChance: Math.min(0.8, Number(coreBonusChance.toFixed(2))),
  };
}

export const BIOME_OBJECT_META: Record<
  BiomeObjectKind,
  {
    name: string;
    element: ElementId;
    triggerElements: ElementId[];
    colorHex: string;
    hint: string;
    cooldown: number;
  }
> = {
  sulfur_crystal: {
    name: 'Tinh Thể Lưu Huỳnh',
    element: 'fire',
    triggerElements: ['fire'],
    colorHex: '#ff6b35',
    hint: 'Bắn Hỏa hoặc đánh vỡ để kích nổ 220% Pháp Lực và Thiêu Đốt.',
    cooldown: 16,
  },
  lightning_rod: {
    name: 'Cột Thu Lôi',
    element: 'lightning',
    triggerElements: ['lightning'],
    colorHex: '#b366ff',
    hint: 'Bắn Lôi để phóng chuỗi sét nảy 3 mục tiêu & phá Định Lực!',
    cooldown: 14,
  },
  water_pool: {
    name: 'Vũng Nước Dẫn Truyền',
    element: 'water',
    triggerElements: ['lightning', 'ice'],
    colorHex: '#2ca8ff',
    hint: 'Bắn Lôi để giật điện toàn vùng, hoặc Băng để Đóng Băng địch!',
    cooldown: 12,
  },
  spore_flower: {
    name: 'Hoa Bào Tử Độc',
    element: 'nature',
    triggerElements: ELEMENT_IDS,
    colorHex: '#4ade80',
    hint: 'Đốt bằng Hỏa để nổ dây chuyền Cháy Rừng 240% Pháp Lực!',
    cooldown: 16,
  },
  ice_pillar: {
    name: 'Cột Tinh Băng',
    element: 'ice',
    triggerElements: ELEMENT_IDS,
    colorHex: '#67e8f9',
    hint: 'Phá vỡ phóng mảnh băng AoE gây Làm Chậm 40%!',
    cooldown: 15,
  },
  healing_lotus: {
    name: 'Đài Sen Quang Minh',
    element: 'light',
    triggerElements: ELEMENT_IDS,
    colorHex: '#fde047',
    hint: 'Bước gần hoặc chạm phép để hồi 22% HP & +30 Mana!',
    cooldown: 18,
  },
  void_obelisk: {
    name: 'Cột Ấn Hư Không',
    element: 'dark',
    triggerElements: ELEMENT_IDS,
    colorHex: '#c084fc',
    hint: 'Phá vỡ nhận +20 Nộ, Khiên hấp thụ & giảm 20% Giáp địch!',
    cooldown: 18,
  },
};

export const TOWER_BOONS: TowerBoonDef[] = [
  {
    id: 'boon_field_amp',
    name: 'Cộng Hưởng Trận Địa',
    description: '+35% sát thương Vùng Môi Trường & Tương Tác Trận Địa trong lượt leo tháp.',
    colorHex: '#2dd4bf',
    effectType: 'field_reaction_amp',
    value: 0.35,
  },
  {
    id: 'boon_stagger_crush',
    name: 'Phá Thạch Chấn Động',
    description: '+60% lực Phá Định Lực (Stagger Break) & +20% ST lên địch Vỡ Giáp.',
    colorHex: '#d99b43',
    effectType: 'stagger_break_amp',
    value: 0.6,
  },
  {
    id: 'boon_familiar_haste',
    name: 'Tinh Linh Quá Tải',
    description: 'Tinh Linh Đồng Hành tấn công nhanh hơn 40% và +45% uy lực.',
    colorHex: '#67e8f9',
    effectType: 'familiar_overdrive',
    value: 0.4,
  },
  {
    id: 'boon_omega_surge',
    name: 'Bậc Thầy Omega',
    description: 'Phép Cường Hóa Omega tăng thêm +30% sát thương và giảm 20% Mana phụ trội.',
    colorHex: '#fde047',
    effectType: 'omega_mastery',
    value: 0.3,
  },
  {
    id: 'boon_kill_sustain',
    name: 'Huyết Mạch Chiến Trường',
    description: 'Mỗi khi hạ gục kẻ địch hồi 8% HP tối đa và +15 Mana.',
    colorHex: '#4ade80',
    effectType: 'kill_sustain',
    value: 0.08,
  },
  {
    id: 'boon_reaction_haste',
    name: 'Lưu Chuyển Nguyên Tố',
    description: 'Mỗi Phản Ứng Nguyên Tố giảm thêm 0.35s hồi chiêu và +4 Nộ.',
    colorHex: '#c084fc',
    effectType: 'reaction_haste',
    value: 0.35,
  },
];

export const TOWER_BRANCH_TEMPLATES: Record<
  TowerBranchKind,
  Omit<TowerBranchChoice, 'id'>
> = {
  elite_vault: {
    kind: 'elite_vault',
    title: 'Sảnh Tinh Anh',
    subtitle: '+2 Quái Tinh Anh bảo vệ kho báu',
    rewardHint: 'Trùm Tầng bảo đảm rơi thêm Lõi Đột Phá hoặc Cổ Thư Phép. +35% EXP.',
    colorHex: '#c084fc',
  },
  arcane_altar: {
    kind: 'arcane_altar',
    title: 'Đàn Tế Cổ Ngữ',
    subtitle: 'Chọn 1 trong 3 Phúc Lợi Tháp cộng dồn',
    rewardHint: 'Cường hóa sức mạnh suốt hành trình leo Tháp',
    colorHex: '#2dd4bf',
  },
  forge_cache: {
    kind: 'forge_cache',
    title: 'Kho Báu Lò Rèn',
    subtitle: 'Thưởng ngay +280 Tinh Hoa & +3 Bụi Thánh',
    rewardHint: '+40% tỉ lệ trang bị Tím/Huyền Thoại ở tầng tiếp theo',
    colorHex: '#fde047',
  },
  boss_gauntlet: {
    kind: 'boss_gauntlet',
    title: 'Lò Luyện Thủ Hộ',
    subtitle: 'Địch mạnh hơn (+20% HP/ATK) · Đầy thử thách',
    rewardHint: '1.5× EXP · Tăng mạnh tỉ lệ Mảnh Tinh Tú & Đồ Thần Thoại',
    colorHex: '#f43f5e',
  },
};

export function getTowerBranchChoices(seed: number, floor: number): TowerBranchChoice[] {
  const rng = new SeededRandom(seed + floor * 233 + 5167);
  const pool = Object.values(TOWER_BRANCH_TEMPLATES);
  return Array.from({ length: 3 }, () => {
    const [choice] = pool.splice(rng.int(0, pool.length - 1), 1);
    return { ...choice, id: `${floor}:${choice.kind}` };
  });
}

export function getTowerBoonChoices(seed: number, floor: number): TowerBoonDef[] {
  const rng = new SeededRandom(seed + floor * 349 + 6977);
  const pool = [...TOWER_BOONS];
  return Array.from({ length: 3 }, () => pool.splice(rng.int(0, pool.length - 1), 1)[0]);
}

export const BIOME_OBJECTS_BY_AREA: Record<string, readonly BiomeObjectKind[]> = {
  origin_plains: ['water_pool', 'healing_lotus'],
  life_forest: ['spore_flower', 'healing_lotus'],
  inferno_abyss: ['sulfur_crystal'],
  water_palace: ['water_pool'],
  frost_rift: ['ice_pillar'],
  thunder_peak: ['lightning_rod'],
  sky_gale: ['spore_flower', 'lightning_rod'],
  earth_domain: ['void_obelisk'],
  light_sanctuary: ['healing_lotus'],
  dark_realm: ['void_obelisk'],
  chaos_abyss: ['sulfur_crystal', 'lightning_rod', 'void_obelisk'],
};
