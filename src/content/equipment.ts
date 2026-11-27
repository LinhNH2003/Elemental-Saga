import {
  EquipmentItem,
  EquipmentSetId,
  EquipmentSlot,
  ItemRarity,
  RelicDef,
} from '../core/types';

export interface EquipmentSetDef {
  id: EquipmentSetId;
  name: string;
  twoPieceText: string;
  fourPieceText: string;
  colorHex: string;
}

export const EQUIPMENT_SETS: Record<EquipmentSetId, EquipmentSetDef> = {
  elemental: {
    id: 'elemental',
    name: 'Bộ Nguyên Tố Cổ Đại',
    twoPieceText: '+18% Sát thương tất cả nguyên tố',
    fourPieceText: '+35% Sát thương nguyên tố & +10% Tốc độ thi triển',
    colorHex: '#ff8a3d',
  },
  reaction: {
    id: 'reaction',
    name: 'Bộ Cộng Hưởng Huyền Bí',
    twoPieceText: '+24% Sát thương phản ứng',
    fourPieceText: '+50% Sát thương phản ứng & hồi +8 Mana mỗi phản ứng',
    colorHex: '#c084fc',
  },
  critical: {
    id: 'critical',
    name: 'Bộ Thiên Nhãn Chí Mạng',
    twoPieceText: '+12% Tỷ lệ Chí Mạng',
    fourPieceText: '+18% Tỷ lệ Chí Mạng & +45% Sát thương Chí Mạng',
    colorHex: '#fde047',
  },
  mana: {
    id: 'mana',
    name: 'Bộ Huyết Mạch Ma Lực',
    twoPieceText: '+40 Max Mana & +25% Hồi Mana',
    fourPieceText: 'Giảm 18% tiêu hao Mana & +15% Giảm hồi chiêu',
    colorHex: '#38bdf8',
  },
  hybrid: {
    id: 'hybrid',
    name: 'Bộ Thánh Điện Khởi Nguyên',
    twoPieceText: '+15% Pháp Lực & +15% Sức mạnh Hộ Thuẫn',
    fourPieceText: '+25% Pháp Lực, +25% Phản ứng & tạo 18 Hộ Thuẫn khi niệm phép',
    colorHex: '#4ade80',
  },
};

export const SLOT_LABELS: Record<EquipmentSlot, string> = {
  staff: 'Pháp Trượng',
  robe: 'Pháp Bào',
  ring: 'Nhẫn Ấn',
  core: 'Linh Hạch',
};

export const RARITY_META: Record<
  ItemRarity,
  { label: string; colorHex: string; mult: number; affixCount: number; order: number }
> = {
  common: { label: 'Thường', colorHex: '#cbd5e1', mult: 1.0, affixCount: 1, order: 0 },
  rare: { label: 'Lam', colorHex: '#38bdf8', mult: 1.22, affixCount: 2, order: 1 },
  epic: { label: 'Tím', colorHex: '#c084fc', mult: 1.48, affixCount: 3, order: 2 },
  legendary: { label: 'Huyền Thoại', colorHex: '#f59e0b', mult: 1.78, affixCount: 4, order: 3 },
  mythic: { label: 'Thần Thoại', colorHex: '#f43f5e', mult: 2.15, affixCount: 4, order: 4 },
};

export const STARTER_EQUIPMENT: EquipmentItem[] = [
  {
    uid: 'eq_starter_staff',
    name: 'Pháp Trượng Khởi Nguyên',
    slot: 'staff',
    rarity: 'rare',
    itemLevel: 5,
    enhanceLevel: 1,
    setId: 'hybrid',
    elementBias: 'fire',
    basePower: 38,
    affixes: [
      { id: 'af_s1', stat: 'spellPower', label: 'Pháp Lực', value: 18, isPercent: false },
      { id: 'af_s2', stat: 'critRate', label: 'Tỷ lệ Chí Mạng', value: 6, isPercent: true },
    ],
  },
  {
    uid: 'eq_starter_robe',
    name: 'Pháp Bào Học Viện',
    slot: 'robe',
    rarity: 'rare',
    itemLevel: 5,
    enhanceLevel: 0,
    setId: 'hybrid',
    basePower: 28,
    affixes: [
      { id: 'af_r1', stat: 'maxHp', label: 'Sinh Lực', value: 140, isPercent: false },
      { id: 'af_r2', stat: 'shieldPower', label: 'Hộ Thuẫn', value: 12, isPercent: true },
    ],
  },
  {
    uid: 'eq_starter_ring',
    name: 'Nhẫn Ấn Cộng Hưởng',
    slot: 'ring',
    rarity: 'rare',
    itemLevel: 5,
    enhanceLevel: 0,
    setId: 'reaction',
    basePower: 24,
    affixes: [
      { id: 'af_n1', stat: 'reactionDamage', label: 'Sát thương Phản ứng', value: 15, isPercent: true },
      { id: 'af_n2', stat: 'manaRegen', label: 'Hồi Mana/s', value: 3, isPercent: false },
    ],
  },
  {
    uid: 'eq_starter_core',
    name: 'Linh Hạch Thủy Hỏa',
    slot: 'core',
    rarity: 'epic',
    itemLevel: 6,
    enhanceLevel: 0,
    setId: 'reaction',
    elementBias: 'water',
    basePower: 32,
    affixes: [
      { id: 'af_c1', stat: 'elementDamage', label: 'Sát thương Nguyên tố', value: 14, isPercent: true },
      { id: 'af_c2', stat: 'maxMana', label: 'Max Mana', value: 25, isPercent: false },
      { id: 'af_c3', stat: 'cdr', label: 'Giảm Hồi Chiêu', value: 6, isPercent: true },
    ],
    legendaryPassive: 'Khuếch đại phản ứng giữa Hỏa và Thủy thêm +10%.',
    sockets: [null],
    temperCharges: 5,
  },
];

export const RELICS: RelicDef[] = [
  {
    id: 'relic_prism_heart',
    name: 'Trái Tim Lăng Kính',
    rarity: 'legendary',
    description: 'Tăng sát thương tất cả Phản Ứng Nguyên Tố.',
    bonusType: 'reaction_damage',
    baseValue: 0.16,
    perLevelValue: 0.05,
    colorHex: '#c084fc',
    uniquePowerId: 'elemental_converter',
  },
  {
    id: 'relic_aether_chalice',
    name: 'Chén Thánh Linh Lực',
    rarity: 'epic',
    description: 'Mỗi khi kích hoạt phản ứng, hồi thêm Mana tức thì.',
    bonusType: 'mana_on_reaction',
    baseValue: 6,
    perLevelValue: 2.5,
    colorHex: '#38bdf8',
    uniquePowerId: 'conduit_weave',
  },
  {
    id: 'relic_ember_crown',
    name: 'Vương Miện Tro Tàn',
    rarity: 'legendary',
    description: 'Gia tăng mạnh Sát Thương Chí Mạng cho mọi phép.',
    bonusType: 'crit_damage',
    baseValue: 0.25,
    perLevelValue: 0.08,
    colorHex: '#ff5a2f',
    uniquePowerId: 'shatter_crown',
  },
  {
    id: 'relic_bastion_seal',
    name: 'Ấn Ký Bất Hoại',
    rarity: 'rare',
    description: 'Tạo một lớp Hộ Thuẫn nhỏ mỗi khi thi triển phép thành công.',
    bonusType: 'shield_on_cast',
    baseValue: 14,
    perLevelValue: 5,
    colorHex: '#d99b43',
    uniquePowerId: 'phoenix_ember',
  },
  {
    id: 'relic_trinity_orb',
    name: 'Cầu Tam Nguyên Cổ Đại',
    rarity: 'mythic',
    description: 'Khuếch đại bùng nổ sát thương của Phản Ứng Tam Nguyên Tố.',
    bonusType: 'tri_element_boost',
    baseValue: 0.3,
    perLevelValue: 0.1,
    colorHex: '#fde047',
    uniquePowerId: 'tri_catalyst',
  },
  {
    id: 'relic_chrono_hourglass',
    name: 'Đồng Hồ Cát Thánh Điện',
    rarity: 'epic',
    description: 'Tăng tốc độ thi triển phép và +25% hiệu suất thưởng Ngoại Tuyến.',
    bonusType: 'offline_bonus',
    baseValue: 0.25,
    perLevelValue: 0.08,
    colorHex: '#4ade80',
    uniquePowerId: 'gravity_heart',
  },
];

export const RELIC_MAP: Record<string, RelicDef> = Object.fromEntries(
  RELICS.map((r) => [r.id, r]),
);
