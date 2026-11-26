import { EquipmentSlot, ItemRarity, RelicDef } from '../core/types';

export interface ItemAssetMeta {
  imageUrl: string;
  alt: string;
  shortLabel: string;
  accentHex: string;
}

export interface RarityFrameStyle {
  rarity: ItemRarity;
  label: string;
  borderHex: string;
  bgGradient: string;
  glowRgba: string;
  cornerGemHex: string;
  badgeBgHex: string;
  badgeTextHex: string;
  isHighTier: boolean;
}

export const EQUIPMENT_SLOT_ASSETS: Record<EquipmentSlot, ItemAssetMeta> = {
  staff: {
    imageUrl: '/src/assets/images/gear_staff_arcane_1795618595405.jpg',
    alt: 'Biểu tượng Pháp Trượng nguyên tố',
    shortLabel: 'Pháp Trượng',
    accentHex: '#ff8a3d',
  },
  robe: {
    imageUrl: '/src/assets/images/gear_robe_arcane_1795618595507.jpg',
    alt: 'Biểu tượng Pháp Bào học viện',
    shortLabel: 'Pháp Bào',
    accentHex: '#38bdf8',
  },
  ring: {
    imageUrl: '/src/assets/images/gear_ring_seal_1795618596016.jpg',
    alt: 'Biểu tượng Nhẫn Ấn cổ ngữ',
    shortLabel: 'Nhẫn Ấn',
    accentHex: '#c084fc',
  },
  core: {
    imageUrl: '/src/assets/images/gear_spirit_core_1795618598521.jpg',
    alt: 'Biểu tượng Linh Hạch tinh thể',
    shortLabel: 'Linh Hạch',
    accentHex: '#67e8f9',
  },
};

export const RELIC_ASSETS: Record<string, ItemAssetMeta> = {
  relic_prism_heart: {
    imageUrl: '/src/assets/images/relic_prism_heart_1795618599335.jpg',
    alt: 'Cổ vật Trái Tim Lăng Kính',
    shortLabel: 'Trái Tim Lăng Kính',
    accentHex: '#c084fc',
  },
  relic_aether_chalice: {
    imageUrl: '/src/assets/images/relic_aether_chalice_1795618603192.jpg',
    alt: 'Cổ vật Chén Thánh Linh Lực',
    shortLabel: 'Chén Thánh Linh Lực',
    accentHex: '#38bdf8',
  },
  relic_ember_crown: {
    imageUrl: '/src/assets/images/relic_ember_crown_1795618603082.jpg',
    alt: 'Cổ vật Vương Miện Tro Tàn',
    shortLabel: 'Vương Miện Tro Tàn',
    accentHex: '#ff5a2f',
  },
  relic_bastion_seal: {
    imageUrl: '/src/assets/images/relic_bastion_seal_1795618602595.jpg',
    alt: 'Cổ vật Ấn Ký Bất Hoại',
    shortLabel: 'Ấn Ký Bất Hoại',
    accentHex: '#d99b43',
  },
  relic_trinity_orb: {
    imageUrl: '/src/assets/images/relic_trinity_orb_1795618606088.jpg',
    alt: 'Cổ vật Cầu Tam Nguyên Cổ Đại',
    shortLabel: 'Cầu Tam Nguyên',
    accentHex: '#fde047',
  },
  relic_chrono_hourglass: {
    imageUrl: '/src/assets/images/relic_chrono_hourglass_1795618604152.jpg',
    alt: 'Cổ vật Đồng Hồ Cát Thánh Điện',
    shortLabel: 'Đồng Hồ Cát',
    accentHex: '#4ade80',
  },
};

export const ARCANE_CHEST_ASSET: ItemAssetMeta = {
  imageUrl: '/src/assets/images/gear_arcane_chest_1795618599977.jpg',
  alt: 'Rương Cổ Ngữ Huyền Bí',
  shortLabel: 'Rương Cổ Ngữ',
  accentHex: '#a855f7',
};

export const RARITY_FRAME_STYLE: Record<ItemRarity, RarityFrameStyle> = {
  common: {
    rarity: 'common',
    label: 'Thường',
    borderHex: '#64748b',
    bgGradient: 'radial-gradient(circle at 50% 35%, rgba(148,163,184,0.22), #0a0f1d 78%)',
    glowRgba: 'rgba(148, 163, 184, 0.2)',
    cornerGemHex: '#94a3b8',
    badgeBgHex: '#1e293b',
    badgeTextHex: '#cbd5e1',
    isHighTier: false,
  },
  rare: {
    rarity: 'rare',
    label: 'Lam',
    borderHex: '#38bdf8',
    bgGradient: 'radial-gradient(circle at 50% 35%, rgba(56,189,248,0.28), #091124 78%)',
    glowRgba: 'rgba(56, 189, 248, 0.34)',
    cornerGemHex: '#7dd3fc',
    badgeBgHex: '#0c2a44',
    badgeTextHex: '#7dd3fc',
    isHighTier: false,
  },
  epic: {
    rarity: 'epic',
    label: 'Tím',
    borderHex: '#c084fc',
    bgGradient: 'radial-gradient(circle at 50% 35%, rgba(192,132,252,0.32), #120d26 78%)',
    glowRgba: 'rgba(192, 132, 252, 0.42)',
    cornerGemHex: '#e9d5ff',
    badgeBgHex: '#2b1447',
    badgeTextHex: '#e9d5ff',
    isHighTier: true,
  },
  legendary: {
    rarity: 'legendary',
    label: 'Huyền Thoại',
    borderHex: '#f59e0b',
    bgGradient: 'radial-gradient(circle at 50% 35%, rgba(245,158,11,0.34), #1d1408 78%)',
    glowRgba: 'rgba(245, 158, 11, 0.48)',
    cornerGemHex: '#fde047',
    badgeBgHex: '#3b2408',
    badgeTextHex: '#fde047',
    isHighTier: true,
  },
  mythic: {
    rarity: 'mythic',
    label: 'Thần Thoại',
    borderHex: '#f43f5e',
    bgGradient: 'radial-gradient(circle at 50% 35%, rgba(244,63,94,0.36), #210912 78%)',
    glowRgba: 'rgba(244, 63, 94, 0.56)',
    cornerGemHex: '#fda4af',
    badgeBgHex: '#430d1d',
    badgeTextHex: '#fecdd3',
    isHighTier: true,
  },
};

export function getEquipmentAsset(slot: EquipmentSlot): ItemAssetMeta {
  return EQUIPMENT_SLOT_ASSETS[slot];
}

export function getRelicAsset(relicId: string): ItemAssetMeta {
  return (
    RELIC_ASSETS[relicId] ?? {
      imageUrl: RELIC_ASSETS.relic_prism_heart.imageUrl,
      alt: 'Biểu tượng Cổ Vật',
      shortLabel: 'Cổ Vật',
      accentHex: '#e6b85c',
    }
  );
}

export function getRarityFrameStyle(rarity: ItemRarity): RarityFrameStyle {
  return RARITY_FRAME_STYLE[rarity] ?? RARITY_FRAME_STYLE.common;
}

/**
 * Formats the exact live gameplay bonus of a relic at a given level (level >= 1).
 * For level 0 (locked), pass 1 to preview the Level 1 unlock value.
 */
export function formatRelicBonusValue(relic: RelicDef, level: number): string {
  const effectiveLevel = Math.max(1, Math.floor(level));
  const raw = relic.baseValue + relic.perLevelValue * (effectiveLevel - 1);
  switch (relic.bonusType) {
    case 'reaction_damage':
      return `+${Math.round(raw * 100)}% Sát thương Phản ứng`;
    case 'mana_on_reaction':
      return `+${Number(raw.toFixed(1))} Mana / phản ứng`;
    case 'crit_damage':
      return `+${Math.round(raw * 100)}% Sát thương Chí mạng`;
    case 'shield_on_cast':
      return `+${Math.round(raw)} Hộ thuẫn / lần niệm`;
    case 'tri_element_boost':
      return `+${Math.round(raw * 100)}% Sát thương Tam Nguyên`;
    case 'offline_bonus':
      return `+${Math.round(raw * 100)}% Thưởng Ngoại Tuyến`;
    default:
      return `+${Math.round(raw * 100)}%`;
  }
}
