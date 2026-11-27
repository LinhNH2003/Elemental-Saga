import {
  AutoSalvageConfig,
  ElementId,
  EquipmentSlot,
  ItemRarity,
  LootPityState,
  RuneDef,
  RuneId,
  RuneWordDef,
  TemperRecipeDef,
  TemperRecipeId,
  UniquePowerDef,
  UniquePowerId,
} from '../core/types';

// ============================================================================
// 1. BUILD-DEFINING UNIQUE POWERS (8 Mythic & Relic Powers — Doc 02 §2.1)
// ============================================================================

export const UNIQUE_POWERS: Record<UniquePowerId, UniquePowerDef> = {
  echo_prism: {
    id: 'echo_prism',
    nameVi: 'Lăng Kính Vọng Âm',
    slot: 'staff',
    colorHex: '#f472b6',
    icdSec: 0.25,
    descriptionVi:
      'Mỗi lần tung phép thứ 3 tự động phóng thêm 1 bản sao Vọng Âm gây 45% sát thương và áp đầy đủ ấn nguyên tố (ICD 0.25s).',
  },
  conduit_weave: {
    id: 'conduit_weave',
    nameVi: 'Dệt Dẫn Linh Mạch',
    slot: 'robe',
    colorHex: '#34d399',
    descriptionVi:
      'Khi đứng trong Vùng Môi Trường thân thiện, tăng +25% tốc độ hồi chiêu cho toàn bộ kỹ năng Khống Chế & Phụ Trợ.',
  },
  tri_catalyst: {
    id: 'tri_catalyst',
    nameVi: 'Xúc Tác Tam Nguyên',
    slot: 'ring',
    colorHex: '#fde047',
    icdSec: 1.5,
    descriptionVi:
      'Kích hoạt Phản Ứng Tam Nguyên Tố hoàn trả 30% Mana tiêu hao và giảm ngay 2.0s hồi chiêu kỹ năng Né (ICD 1.5s).',
  },
  elemental_converter: {
    id: 'elemental_converter',
    nameVi: 'Lõi Hội Tụ Đa Nguyên',
    slot: 'core',
    colorHex: '#c084fc',
    descriptionVi:
      'Chuyển hóa 50% sát thương cộng thêm của nguyên tố cao nhất sang áp dụng cho mọi nguyên tố khác.',
  },
  shatter_crown: {
    id: 'shatter_crown',
    nameVi: 'Vương Miện Phá Toái',
    slot: 'relic',
    colorHex: '#fb923c',
    icdSec: 0.6,
    descriptionVi:
      'Đánh chí mạng vào kẻ địch đang bị Choáng / Đóng Băng / Trói tạo nổ lan 3.0m gây 20% sát thương đòn đánh (ICD 0.6s).',
  },
  phoenix_ember: {
    id: 'phoenix_ember',
    nameVi: 'Tro Tàn Phượng Hoàng',
    slot: 'robe',
    colorHex: '#f97316',
    icdSec: 12.0,
    descriptionVi:
      'Khi Hộ Thuẫn bị vỡ, bùng phát sóng chấn động đẩy lùi địch xung quanh và tăng +20% Tốc Niệm trong 4s (ICD 12s).',
  },
  thunder_stride: {
    id: 'thunder_stride',
    nameVi: 'Lôi Bộ Trừng Phạt',
    slot: 'ring',
    colorHex: '#a78bfa',
    icdSec: 2.0,
    descriptionVi:
      'Né Hoàn Hảo tự động giáng 1 tia Lôi Phạt vào kẻ địch gần nhất và kích hoạt cộng hưởng ấn sẵn có (ICD 2.0s).',
  },
  gravity_heart: {
    id: 'gravity_heart',
    nameVi: 'Trái Tim Trọng Trường',
    slot: 'core',
    colorHex: '#818cf8',
    descriptionVi:
      'Tăng +25% bán kính mọi Vùng Môi Trường 3D và kéo dài thời gian tồn tại thêm +2.0s.',
  },
};

export const ALL_UNIQUE_POWER_IDS: UniquePowerId[] = Object.keys(UNIQUE_POWERS) as UniquePowerId[];

export function getUniquePowersForSlot(slot: EquipmentSlot): UniquePowerId[] {
  const matched = ALL_UNIQUE_POWER_IDS.filter((id) => UNIQUE_POWERS[id].slot === slot);
  return matched.length > 0 ? matched : ['echo_prism'];
}

// ============================================================================
// 2. 12 ELEMENTAL & TACTICAL RUNES + 2-RUNE WORDS (Doc 02 §2.2A)
// ============================================================================

export const RUNES: Record<RuneId, RuneDef> = {
  rune_fire: {
    id: 'rune_fire',
    nameVi: 'Cổ Ngữ Hỏa',
    shortTag: 'Hỏa',
    category: 'elemental',
    element: 'fire',
    colorHex: '#ff5a2f',
    descriptionVi: '+8% Xuyên Kháng Hỏa & +1.5s thời lượng ấn Thiêu Đốt.',
    penBonus: 0.08,
    auraDurationBonus: 1.5,
  },
  rune_water: {
    id: 'rune_water',
    nameVi: 'Cổ Ngữ Thủy',
    shortTag: 'Thủy',
    category: 'elemental',
    element: 'water',
    colorHex: '#38bdf8',
    descriptionVi: '+8% Xuyên Kháng Thủy & +1.5s thời lượng ấn Ẩm Ướt.',
    penBonus: 0.08,
    auraDurationBonus: 1.5,
  },
  rune_ice: {
    id: 'rune_ice',
    nameVi: 'Cổ Ngữ Băng',
    shortTag: 'Băng',
    category: 'elemental',
    element: 'ice',
    colorHex: '#67e8f9',
    descriptionVi: '+8% Xuyên Kháng Băng & +1.5s thời lượng ấn Hàn Băng.',
    penBonus: 0.08,
    auraDurationBonus: 1.5,
  },
  rune_lightning: {
    id: 'rune_lightning',
    nameVi: 'Cổ Ngữ Lôi',
    shortTag: 'Lôi',
    category: 'elemental',
    element: 'lightning',
    colorHex: '#c084fc',
    descriptionVi: '+8% Xuyên Kháng Lôi & +1.5s thời lượng ấn Tích Điện.',
    penBonus: 0.08,
    auraDurationBonus: 1.5,
  },
  rune_wind: {
    id: 'rune_wind',
    nameVi: 'Cổ Ngữ Phong',
    shortTag: 'Phong',
    category: 'elemental',
    element: 'wind',
    colorHex: '#34d399',
    descriptionVi: '+8% Xuyên Kháng Phong & +1.5s thời lượng ấn Cuồng Phong.',
    penBonus: 0.08,
    auraDurationBonus: 1.5,
  },
  rune_earth: {
    id: 'rune_earth',
    nameVi: 'Cổ Ngữ Thổ',
    shortTag: 'Thổ',
    category: 'elemental',
    element: 'earth',
    colorHex: '#d99b43',
    descriptionVi: '+8% Xuyên Kháng Thổ & +1.5s thời lượng ấn Trấn Địa.',
    penBonus: 0.08,
    auraDurationBonus: 1.5,
  },
  rune_nature: {
    id: 'rune_nature',
    nameVi: 'Cổ Ngữ Mộc',
    shortTag: 'Mộc',
    category: 'elemental',
    element: 'nature',
    colorHex: '#4ade80',
    descriptionVi: '+8% Xuyên Kháng Mộc & +1.5s thời lượng ấn Sinh Trưởng.',
    penBonus: 0.08,
    auraDurationBonus: 1.5,
  },
  rune_light: {
    id: 'rune_light',
    nameVi: 'Cổ Ngữ Quang',
    shortTag: 'Quang',
    category: 'elemental',
    element: 'light',
    colorHex: '#fde047',
    descriptionVi: '+8% Xuyên Kháng Quang & +1.5s thời lượng ấn Thánh Quang.',
    penBonus: 0.08,
    auraDurationBonus: 1.5,
  },
  rune_dark: {
    id: 'rune_dark',
    nameVi: 'Cổ Ngữ Ám',
    shortTag: 'Ám',
    category: 'elemental',
    element: 'dark',
    colorHex: '#a855f7',
    descriptionVi: '+8% Xuyên Kháng Ám & +1.5s thời lượng ấn Hư Không.',
    penBonus: 0.08,
    auraDurationBonus: 1.5,
  },
  rune_breaker: {
    id: 'rune_breaker',
    nameVi: 'Cổ Ngữ Phá Giáp',
    shortTag: 'Phá Giáp',
    category: 'tactical',
    colorHex: '#f59e0b',
    descriptionVi: '+18% Sức Phá Thế Thủ (Break Power) lên Boss & Tinh Anh.',
    breakPowerBonus: 0.18,
  },
  rune_fury: {
    id: 'rune_fury',
    nameVi: 'Cổ Ngữ Tụ Nộ',
    shortTag: 'Tụ Nộ',
    category: 'tactical',
    colorHex: '#f43f5e',
    descriptionVi: '+15% tốc độ nạp Nộ / Tuyệt Kỹ.',
    ultimateChargeBonus: 0.15,
  },
  rune_aegis: {
    id: 'rune_aegis',
    nameVi: 'Cổ Ngữ Bảo Hộ',
    shortTag: 'Bảo Hộ',
    category: 'tactical',
    colorHex: '#60a5fa',
    descriptionVi: '+12% hiệu quả Hộ Thuẫn & Hồi Máu.',
    shieldHealBonus: 0.12,
  },
};

export const ALL_RUNE_IDS: RuneId[] = Object.keys(RUNES) as RuneId[];
export const ELEMENTAL_RUNE_BY_ELEMENT: Record<ElementId, RuneId> = {
  fire: 'rune_fire',
  water: 'rune_water',
  ice: 'rune_ice',
  lightning: 'rune_lightning',
  wind: 'rune_wind',
  earth: 'rune_earth',
  nature: 'rune_nature',
  light: 'rune_light',
  dark: 'rune_dark',
};

export const RUNE_WORDS: RuneWordDef[] = [
  {
    id: 'rw_blaze_gale',
    nameVi: 'Bão Diệm',
    pair: ['rune_fire', 'rune_wind'],
    colorHex: '#fb923c',
    descriptionVi: '+16% ST Hỏa & Phong, +12% Sát thương Phản ứng.',
    bonuses: {
      elementDamage: { fire: 0.16, wind: 0.16 },
      reactionDamage: 0.12,
    },
  },
  {
    id: 'rw_volt_surge',
    nameVi: 'Tụ Điện',
    pair: ['rune_water', 'rune_lightning'],
    colorHex: '#38bdf8',
    descriptionVi: '+15% Tốc Niệm, +16% ST Thủy & Lôi.',
    bonuses: {
      castSpeed: 0.15,
      elementDamage: { water: 0.16, lightning: 0.16 },
    },
  },
  {
    id: 'rw_holy_bulwark',
    nameVi: 'Thánh Lũy',
    pair: ['rune_light', 'rune_earth'],
    colorHex: '#fde047',
    descriptionVi: '+20% Sức mạnh Hộ Thuẫn & +180 HP tối đa.',
    bonuses: {
      shieldPower: 0.2,
      maxHp: 180,
    },
  },
  {
    id: 'rw_abyss_frost',
    nameVi: 'Hàn Uyên',
    pair: ['rune_ice', 'rune_dark'],
    colorHex: '#a78bfa',
    descriptionVi: '+22% Sát thương Chí Mạng & +12% Phá Thế Thủ.',
    bonuses: {
      critDamage: 0.22,
      breakPowerBonus: 0.12,
    },
  },
  {
    id: 'rw_verdant_tide',
    nameVi: 'Sinh Mạch',
    pair: ['rune_nature', 'rune_water'],
    colorHex: '#4ade80',
    descriptionVi: '+2.5 Hồi Mana/s & +14% hiệu quả Hồi Máu / Khiên.',
    bonuses: {
      manaRegen: 2.5,
      healPowerBonus: 0.14,
      shieldPower: 0.14,
    },
  },
  {
    id: 'rw_war_soul',
    nameVi: 'Chiến Hồn',
    pair: ['rune_breaker', 'rune_fury'],
    colorHex: '#f43f5e',
    descriptionVi: '+20% Phá Thế Thủ & +18% tốc độ nạp Tuyệt Kỹ.',
    bonuses: {
      breakPowerBonus: 0.2,
      ultimateChargeBonus: 0.18,
    },
  },
];

/**
 * Finds the active 2-Rune Word on an item with 2 socketed Runes (order-independent).
 */
export function findActiveRuneWord(sockets?: (RuneId | null)[]): RuneWordDef | null {
  if (!sockets || sockets.length < 2) return null;
  const a = sockets[0];
  const b = sockets[1];
  if (!a || !b) return null;
  return (
    RUNE_WORDS.find(
      (rw) => (rw.pair[0] === a && rw.pair[1] === b) || (rw.pair[0] === b && rw.pair[1] === a),
    ) ?? null
  );
}

export function getDefaultSocketCount(rarity: ItemRarity): number {
  if (rarity === 'epic') return 1;
  if (rarity === 'legendary' || rarity === 'mythic') return 2;
  return 0;
}

export function createDefaultSockets(rarity: ItemRarity): (RuneId | null)[] {
  const count = getDefaultSocketCount(rarity);
  return Array.from({ length: count }, () => null);
}

// ============================================================================
// 3. DETERMINISTIC TEMPERING RECIPES (5 Manuals, Max 5 Charges — Doc 02 §2.2B)
// ============================================================================

export const MAX_TEMPER_CHARGES = 5;
export const TEMPER_ESSENCE_COST = 90;
export const TEMPER_DUST_COST = 2;

export const TEMPER_RECIPES: Record<TemperRecipeId, TemperRecipeDef> = {
  burn: {
    id: 'burn',
    nameVi: 'Bí Kíp Đốt Cháy',
    colorHex: '#ff5a2f',
    descriptionVi: 'Định hướng Sát thương Nguyên Tố, Phản Ứng & Pháp Lực.',
    pool: [
      { stat: 'elementDamage', label: 'Sát thương Nguyên tố (Tôi Luyện)', min: 10, max: 22, isPercent: true },
      { stat: 'reactionDamage', label: 'Sát thương Phản ứng (Tôi Luyện)', min: 12, max: 26, isPercent: true },
      { stat: 'spellPower', label: 'Pháp Lực (Tôi Luyện)', min: 18, max: 36, isPercent: false },
    ],
  },
  crit: {
    id: 'crit',
    nameVi: 'Bí Kíp Bạo Kích',
    colorHex: '#fde047',
    descriptionVi: 'Định hướng Tỷ lệ Chí Mạng & Sát thương Chí Mạng.',
    pool: [
      { stat: 'critRate', label: 'Tỷ lệ Chí Mạng (Tôi Luyện)', min: 5, max: 11, isPercent: true },
      { stat: 'critDamage', label: 'Sát thương Chí Mạng (Tôi Luyện)', min: 16, max: 34, isPercent: true },
      { stat: 'spellPower', label: 'Pháp Lực (Tôi Luyện)', min: 16, max: 32, isPercent: false },
    ],
  },
  field: {
    id: 'field',
    nameVi: 'Bí Kíp Vùng Môi Trường',
    colorHex: '#2dd4bf',
    descriptionVi: 'Định hướng Giảm Hồi Chiêu, Sát thương Phản Ứng & Tốc Niệm.',
    pool: [
      { stat: 'cdr', label: 'Giảm Hồi Chiêu (Tôi Luyện)', min: 5, max: 12, isPercent: true },
      { stat: 'reactionDamage', label: 'Sát thương Phản ứng (Tôi Luyện)', min: 12, max: 26, isPercent: true },
      { stat: 'castSpeed', label: 'Tốc độ Thi triển (Tôi Luyện)', min: 6, max: 14, isPercent: true },
    ],
  },
  survival: {
    id: 'survival',
    nameVi: 'Bí Kíp Sinh Tồn',
    colorHex: '#4ade80',
    descriptionVi: 'Định hướng Sinh Lực tối đa, Sức mạnh Hộ Thuẫn & Hồi Mana.',
    pool: [
      { stat: 'maxHp', label: 'Sinh Lực (Tôi Luyện)', min: 130, max: 280, isPercent: false },
      { stat: 'shieldPower', label: 'Sức mạnh Hộ Thuẫn (Tôi Luyện)', min: 12, max: 26, isPercent: true },
      { stat: 'manaRegen', label: 'Hồi Mana/s (Tôi Luyện)', min: 2.2, max: 5.0, isPercent: false },
    ],
  },
  speed: {
    id: 'speed',
    nameVi: 'Bí Kíp Tốc Độ',
    colorHex: '#38bdf8',
    descriptionVi: 'Định hướng Tốc Niệm, Giảm Hồi Chiêu & Max Mana.',
    pool: [
      { stat: 'castSpeed', label: 'Tốc độ Thi triển (Tôi Luyện)', min: 7, max: 15, isPercent: true },
      { stat: 'cdr', label: 'Giảm Hồi Chiêu (Tôi Luyện)', min: 5, max: 12, isPercent: true },
      { stat: 'maxMana', label: 'Max Mana (Tôi Luyện)', min: 22, max: 48, isPercent: false },
    ],
  },
};

export const ALL_TEMPER_RECIPE_IDS: TemperRecipeId[] = ['burn', 'crit', 'field', 'survival', 'speed'];

// ============================================================================
// 4. DETERMINISTIC PITY, BOSS TARGET FARMING (3x), AUTO-SALVAGE & ECONOMY
// ============================================================================

export const LEGENDARY_PITY_THRESHOLD = 10;
export const MYTHIC_PITY_THRESHOLD = 25;

export const DEFAULT_LOOT_PITY_STATE: LootPityState = {
  legendaryMisses: 0,
  mythicMisses: 0,
};

export const DEFAULT_AUTO_SALVAGE_CONFIG: AutoSalvageConfig = {
  enabled: false,
  maxRarity: 'rare',
  minLevelDelta: 5,
  keepUpgrades: true,
  keepPreferredSets: [],
};

export interface BossTargetFarmTable {
  bossId: string;
  featuredPowers: [UniquePowerId, UniquePowerId];
  featuredRelicId: string;
}

/**
 * Each Guardian Boss has 2 signature Unique Powers & 1 signature Relic with 3x target-farm weight (Doc 02 §2.3).
 */
export const BOSS_TARGET_DROPS: Record<string, BossTargetFarmTable> = {
  boss_aetherion: {
    bossId: 'boss_aetherion',
    featuredPowers: ['echo_prism', 'conduit_weave'],
    featuredRelicId: 'relic_prism_heart',
  },
  boss_sylvanus: {
    bossId: 'boss_sylvanus',
    featuredPowers: ['conduit_weave', 'gravity_heart'],
    featuredRelicId: 'relic_chrono_hourglass',
  },
  boss_ignis: {
    bossId: 'boss_ignis',
    featuredPowers: ['phoenix_ember', 'echo_prism'],
    featuredRelicId: 'relic_ember_crown',
  },
  boss_leviatha: {
    bossId: 'boss_leviatha',
    featuredPowers: ['conduit_weave', 'tri_catalyst'],
    featuredRelicId: 'relic_aether_chalice',
  },
  boss_glacieris: {
    bossId: 'boss_glacieris',
    featuredPowers: ['shatter_crown', 'phoenix_ember'],
    featuredRelicId: 'relic_ember_crown',
  },
  boss_voltaris: {
    bossId: 'boss_voltaris',
    featuredPowers: ['thunder_stride', 'echo_prism'],
    featuredRelicId: 'relic_aether_chalice',
  },
  boss_zephyra: {
    bossId: 'boss_zephyra',
    featuredPowers: ['thunder_stride', 'conduit_weave'],
    featuredRelicId: 'relic_chrono_hourglass',
  },
  boss_terranos: {
    bossId: 'boss_terranos',
    featuredPowers: ['phoenix_ember', 'gravity_heart'],
    featuredRelicId: 'relic_bastion_seal',
  },
  boss_solaris: {
    bossId: 'boss_solaris',
    featuredPowers: ['elemental_converter', 'tri_catalyst'],
    featuredRelicId: 'relic_trinity_orb',
  },
  boss_umbrax: {
    bossId: 'boss_umbrax',
    featuredPowers: ['gravity_heart', 'shatter_crown'],
    featuredRelicId: 'relic_trinity_orb',
  },
  boss_chaos_prime: {
    bossId: 'boss_chaos_prime',
    featuredPowers: ['elemental_converter', 'tri_catalyst'],
    featuredRelicId: 'relic_trinity_orb',
  },
};

export const TRANSMUTE_CRYSTAL_IN = 3;
export const TRANSMUTE_CRYSTAL_OUT = 2;
export const TRANSMUTE_ESSENCE_COST = 80;
export const RUNE_CRAFT_CRYSTALS = 4;
export const RUNE_CRAFT_ESSENCE = 120;
export const TACTICAL_RUNE_DUST_COST = 3;
export const TACTICAL_RUNE_ESSENCE_COST = 160;
export const IDLE_HOLY_DUST_EFFICIENCY = 0.6;
