import type { ElementId, EnemyAffixDef, EnemyAffixId } from '../core/types';

export const ELITE_AFFIXES: Record<EnemyAffixId, EnemyAffixDef> = {
  molten_trail: {
    id: 'molten_trail',
    nameVi: 'Hỏa Tích',
    shortTag: 'Hỏa Tích',
    color: '#fb923c',
    descriptionVi: 'Để lại vệt dung nham cháy khi di chuyển và phát nổ sau 1.8 giây khi bị hạ.',
    element: 'fire',
  },
  arcane_orbit: {
    id: 'arcane_orbit',
    nameVi: 'Quỹ Đạo Cổ Ngữ',
    shortTag: 'Cổ Ngữ',
    color: '#c084fc',
    descriptionVi: 'Hai tia năng lượng xoay quanh cơ thể gây sát thương khi áp sát.',
    element: 'dark',
  },
  storm_link: {
    id: 'storm_link',
    nameVi: 'Lôi Liên',
    shortTag: 'Lôi Liên',
    color: '#fde047',
    descriptionVi: 'Tạo tia sét nối với đồng minh gần nhất, giật điện Pháp sư đi ngang qua.',
    element: 'lightning',
  },
  frost_aegis: {
    id: 'frost_aegis',
    nameVi: 'Băng Giáp',
    shortTag: 'Băng Giáp',
    color: '#67e8f9',
    descriptionVi: 'Khởi đầu với giáp băng giảm 40% sát thương trực tiếp cho đến khi bị Hỏa hoặc Phá Thế phá vỡ.',
    element: 'ice',
  },
  vampiric_pulse: {
    id: 'vampiric_pulse',
    nameVi: 'Hút Sinh Lực',
    shortTag: 'Hút Máu',
    color: '#f43f5e',
    descriptionVi: 'Đòn tụ lực đánh trúng sẽ hồi 8% HP tối đa cho tinh anh.',
    element: 'dark',
  },
  teleporter: {
    id: 'teleporter',
    nameVi: 'Thuấn Di',
    shortTag: 'Thuấn Di',
    color: '#818cf8',
    descriptionVi: 'Mỗi 7 giây dịch chuyển ra sau lưng Pháp sư kèm cảnh báo 0.7 giây.',
    element: 'wind',
  },
  mana_leech: {
    id: 'mana_leech',
    nameVi: 'Nhiễu Linh',
    shortTag: 'Nhiễu Linh',
    color: '#38bdf8',
    descriptionVi: 'Hút 6 MP/giây nếu Pháp sư đứng gần trong bán kính 3.2m.',
    element: 'water',
  },
  frenzied: {
    id: 'frenzied',
    nameVi: 'Cuồng Bạo',
    shortTag: 'Cuồng Bạo',
    color: '#ef4444',
    descriptionVi: 'Dưới 40% HP tăng 35% tốc đánh nhưng giảm 20% phòng thủ.',
    element: 'fire',
  },
  elemental_ward: {
    id: 'elemental_ward',
    nameVi: 'Kháng Hệ Luân Phiên',
    shortTag: 'Kháng Hệ',
    color: '#34d399',
    descriptionVi: 'Đổi hệ kháng mỗi 8 giây giữa hai nguyên tố luân phiên.',
    element: 'nature',
  },
  summoner: {
    id: 'summoner',
    nameVi: 'Triệu Hồi Sư',
    shortTag: 'Triệu Hồi',
    color: '#a3e635',
    descriptionVi: 'Mỗi 10 giây triệu hồi 2 quái con (tối đa 4 quái con đang sống).',
    element: 'nature',
  },
};

export const ALL_ELITE_AFFIX_IDS: EnemyAffixId[] = [
  'molten_trail',
  'arcane_orbit',
  'storm_link',
  'frost_aegis',
  'vampiric_pulse',
  'teleporter',
  'mana_leech',
  'frenzied',
  'elemental_ward',
  'summoner',
];

export const WARD_ELEMENT_PAIRS: [ElementId, ElementId][] = [
  ['fire', 'ice'],
  ['water', 'lightning'],
  ['earth', 'wind'],
  ['nature', 'dark'],
  ['light', 'fire'],
];

/**
 * Deterministically assigns Elite Affixes based on dungeon floor:
 * - Floor 1–10: 1 affix
 * - Floor 11+: 2 distinct affixes
 */
export function rollEliteAffixes(floor: number, rng: () => number): EnemyAffixId[] {
  const count = floor >= 11 ? 2 : 1;
  const pool = [...ALL_ELITE_AFFIX_IDS];
  const chosen: EnemyAffixId[] = [];
  for (let i = 0; i < count && pool.length > 0; i++) {
    const idx = Math.floor(rng() * pool.length) % pool.length;
    chosen.push(pool.splice(idx, 1)[0]);
  }
  return chosen;
}

export function getWardPairForSeed(seedIndex: number): [ElementId, ElementId] {
  return WARD_ELEMENT_PAIRS[Math.abs(seedIndex) % WARD_ELEMENT_PAIRS.length];
}
