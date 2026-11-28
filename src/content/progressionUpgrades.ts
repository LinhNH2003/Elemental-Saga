import {
  AscensionDef,
  AscensionId,
  SupportRuneDef,
  SupportRuneId,
} from '../core/types';

export const ASCENSION_UNLOCK_LEVEL = 15;

export const SPELL_MILESTONE_CHOICES = [
  {
    level: 6, slot: 3,
    options: [
      { spellId: 'ice_mid', role: 'Làm chậm và đánh diện rộng' },
      { spellId: 'ice_sup_wall', role: 'Tạo khiên, đẩy lùi địch áp sát' },
      { spellId: 'water_env_spring', role: 'Hồi máu và Mana trong vùng' },
    ],
  },
  {
    level: 10, slot: 4,
    options: [
      { spellId: 'light_mid', role: 'Sát thương diện rộng và hồi máu' },
      { spellId: 'earth_cc_quake', role: 'Khống chế và phá Định Lực' },
      { spellId: 'earth_env_bulwark', role: 'Giảm sát thương và tái tạo khiên' },
    ],
  },
] as const;

export const ASCENSIONS: AscensionDef[] = [
  {
    id: 'resonance_savant',
    name: 'Cộng Hưởng Sư',
    subtitle: 'Bậc Thầy Phản Ứng 2–3 Nguyên Tố',
    unlockLevel: ASCENSION_UNLOCK_LEVEL,
    colorHex: '#c084fc',
    description: 'Chuyên hóa khuếch đại chuỗi Phản Ứng Nguyên Tố và xoay vòng kỹ năng siêu tốc.',
    mechanics: [
      '+20% Sát thương Phản Ứng',
      'Mỗi Phản Ứng giảm ngay 0.45s hồi chiêu toàn bộ ô phép',
      'Giữ lại 1 tầng ấn nguyên tố nền sau phản ứng đôi để nối Tam Nguyên dễ hơn',
    ],
  },
  {
    id: 'runemaster',
    name: 'Trận Pháp Sư',
    subtitle: 'Kiến Trúc Sư Vùng Môi Trường 3D',
    unlockLevel: ASCENSION_UNLOCK_LEVEL,
    colorHex: '#2dd4bf',
    description: 'Biến chiến trường thành mạng lưới trận pháp và kích nổ Tương Tác Trận Địa uy lực.',
    mechanics: [
      '+25% Bán kính & Thời lượng mọi Vùng Môi Trường 3D',
      'Đứng trong vùng của mình tăng +18% Pháp Lực và +4 Mana/giây',
      '+30% sát thương & hiệu lực Tương Tác Phép × Trận Địa',
    ],
  },
  {
    id: 'battlemage',
    name: 'Chiến Pháp Sư',
    subtitle: 'Pháp Sư Xung Kích & Né Phản Công',
    unlockLevel: ASCENSION_UNLOCK_LEVEL,
    colorHex: '#f59e0b',
    description: 'Chiến đấu linh hoạt tầm gần, biến kỹ năng Né thành đòn xung kích nguyên tố.',
    mechanics: [
      'Lướt Né phóng xung kích 130% Pháp Lực lên địch gần đường lướt',
      '+25% Sức mạnh Hộ Thuẫn',
      'Né Hoàn Hảo ban +25% Tỷ lệ Chí Mạng trong 4s',
    ],
  },
];

export const ASCENSION_MAP: Record<AscensionId, AscensionDef> = Object.fromEntries(
  ASCENSIONS.map((a) => [a.id, a]),
) as Record<AscensionId, AscensionDef>;

export const SUPPORT_RUNES: SupportRuneDef[] = [
  {
    id: 'rune_multishot',
    name: 'Cổ Ngữ Đa Tiễn',
    shortTag: 'Đa Tiễn',
    colorHex: '#fb923c',
    description: 'Bắn thêm +1 tia/đạn và tăng +22% tổng sát thương phép của ô này.',
    tradeoff: '+15% tiêu hao Mana',
  },
  {
    id: 'rune_pierce',
    name: 'Cổ Ngữ Xuyên Phá',
    shortTag: 'Xuyên Phá',
    colorHex: '#f43f5e',
    description: 'Bỏ qua 25% Phòng Thủ mục tiêu và tăng +30% lực Phá Định Lực (Stagger).',
  },
  {
    id: 'rune_siphon',
    name: 'Cổ Ngữ Hút Linh',
    shortTag: 'Hút Linh',
    colorHex: '#38bdf8',
    description: 'Đánh trúng địch hồi ngay +8 Mana và 3% HP tối đa.',
    tradeoff: '-8% sát thương gốc',
  },
  {
    id: 'rune_echo',
    name: 'Cổ Ngữ Dư Chấn',
    shortTag: 'Dư Chấn',
    colorHex: '#c084fc',
    description: '32% xác suất kích hoạt thêm một đòn Dư Chấn tức thì (55% uy lực).',
    tradeoff: '+0.6s hồi chiêu',
  },
  {
    id: 'rune_expand',
    name: 'Cổ Ngữ Khuếch Đại',
    shortTag: 'Khuếch Đại',
    colorHex: '#2dd4bf',
    description: '+30% bán kính AoE/Vùng Môi Trường và +25% thời lượng Buff/Vùng.',
    tradeoff: '+10% tiêu hao Mana',
  },
  {
    id: 'rune_counter',
    name: 'Cổ Ngữ Phản Kích',
    shortTag: 'Phản Kích',
    colorHex: '#4ade80',
    description: 'Sau Né Hoàn Hảo, lần niệm kế tiếp của ô này tốn 0 Mana và +45% sát thương.',
  },
];

export const SUPPORT_RUNE_MAP: Record<SupportRuneId, SupportRuneDef> = Object.fromEntries(
  SUPPORT_RUNES.map((r) => [r.id, r]),
) as Record<SupportRuneId, SupportRuneDef>;

export const SPELL_EVOLUTION_UNLOCK_MASTERY = 3;

export const SPELL_EVOLUTIONS = {
  a: { name: 'Bạo Phát Tập Trung', description: '+24% sát thương phép và +25% lực Phá Định Lực.' },
  b: { name: 'Lan Truyền Cộng Hưởng', description: '−15% hồi chiêu, +25% phạm vi và thời lượng Vùng hoặc Buff, +1 tầng ấn.' },
};

export const MAX_FAMILIAR_LEVEL = 10;

export function getFamiliarStats(level: number): {
  attackInterval: number;
  powerRatio: number;
  manaOnReaction: number;
  upgradeEssenceCost: number;
  upgradeMaterialCost: number;
} {
  const lv = Math.max(1, Math.min(MAX_FAMILIAR_LEVEL, Math.floor(level)));
  return {
    attackInterval: Number((3.4 - ((lv - 1) * 1.5) / (MAX_FAMILIAR_LEVEL - 1)).toFixed(2)),
    powerRatio: Number((0.35 + ((lv - 1) * 0.55) / (MAX_FAMILIAR_LEVEL - 1)).toFixed(2)),
    manaOnReaction: 3 + Math.floor(lv / 2),
    upgradeEssenceCost: 180 + lv * 140,
    upgradeMaterialCost: 2 + lv,
  };
}
