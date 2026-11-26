import { ELEMENTS, ELEMENT_LIST } from './elements';
import { ElementId, SpellDef, SpellTier } from '../core/types';

export type CurrencyId = 'essence' | 'holyDust' | 'astralShards';
export type CombatSkillId = 'channel' | 'dodge' | 'ultimate';

export interface SpellTierFrameMeta {
  tier: SpellTier;
  label: string;
  shortBadge: string;
  borderHex: string;
  badgeBgHex: string;
  badgeTextHex: string;
  filterCss: string;
}

export interface SpellAssetResolved {
  spellId: string;
  element: ElementId;
  tier: SpellTier;
  imageUrl: string;
  alt: string;
  accentHex: string;
  tierMeta: SpellTierFrameMeta;
}

export interface CombatSkillAssetMeta {
  id: CombatSkillId;
  name: string;
  shortLabel: string;
  hotkey: string;
  description: string;
  imageUrl: string;
  alt: string;
  accentHex: string;
  borderHex: string;
}

export interface CurrencyAssetMeta {
  id: CurrencyId;
  name: string;
  shortLabel: string;
  description: string;
  usageHint: string;
  imageUrl: string;
  alt: string;
  colorHex: string;
  borderHex: string;
}

export interface ElementMaterialAssetMeta {
  element: ElementId;
  materialName: string;
  elementName: string;
  identity: string;
  colorHex: string;
  emissiveHex: string;
  usageHint: string;
  alt: string;
}

export const SPELL_ELEMENT_ART: Record<ElementId, string> = {
  fire: '/src/assets/images/spell_fire_arcane_1795619368726.jpg',
  water: '/src/assets/images/spell_water_arcane_1795619368559.jpg',
  ice: '/src/assets/images/spell_ice_arcane_1795619370698.jpg',
  lightning: '/src/assets/images/spell_lightning_arcane_1795619369697.jpg',
  wind: '/src/assets/images/spell_wind_arcane_1795619371937.jpg',
  earth: '/src/assets/images/spell_earth_arcane_1795619374272.jpg',
  nature: '/src/assets/images/spell_nature_arcane_1795619373632.jpg',
  light: '/src/assets/images/spell_light_arcane_1795619374472.jpg',
  dark: '/src/assets/images/spell_dark_arcane_1795619378009.jpg',
};

export const SPELL_TIER_FRAME: Record<SpellTier, SpellTierFrameMeta> = {
  basic: {
    tier: 'basic',
    label: 'Sơ Cấp',
    shortBadge: 'I',
    borderHex: '#4b6391',
    badgeBgHex: '#0c1324',
    badgeTextHex: '#cbd8ed',
    filterCss: 'saturate(0.96) contrast(1.02)',
  },
  intermediate: {
    tier: 'intermediate',
    label: 'Trung Cấp',
    shortBadge: 'II',
    borderHex: '#38bdf8',
    badgeBgHex: '#0d223b',
    badgeTextHex: '#7dd3fc',
    filterCss: 'saturate(1.1) contrast(1.06)',
  },
  supreme: {
    tier: 'supreme',
    label: 'Thượng Cấp',
    shortBadge: '★',
    borderHex: '#f5b942',
    badgeBgHex: '#33220a',
    badgeTextHex: '#fde047',
    filterCss: 'saturate(1.22) contrast(1.1) brightness(1.05)',
  },
};

export const COMBAT_SKILL_ART: Record<CombatSkillId, CombatSkillAssetMeta> = {
  channel: {
    id: 'channel',
    name: 'Tụ Linh Hồi Mana',
    shortLabel: 'Tụ Linh',
    hotkey: 'Q',
    description: 'Giữ để hấp thụ linh lực trời đất, hồi phục Mana siêu tốc và tạo hộ thuẫn.',
    imageUrl: '/src/assets/images/skill_channel_mana_1795619378366.jpg',
    alt: 'Biểu tượng kỹ năng Tụ Linh — vòng xoáy linh lực xanh lam',
    accentHex: '#38bdf8',
    borderHex: '#7dd3fc',
  },
  dodge: {
    id: 'dodge',
    name: 'Lướt Né Thần Tốc',
    shortLabel: 'Né',
    hotkey: 'Space',
    description: 'Lướt né đòn tấn công với khung bất tử; né đúng cảnh báo kích hoạt Né Hoàn Hảo.',
    imageUrl: '/src/assets/images/skill_dodge_dash_1795619379927.jpg',
    alt: 'Biểu tượng kỹ năng Né Tránh — vệt lướt gió ngọc bích',
    accentHex: '#34d399',
    borderHex: '#6ee7b7',
  },
  ultimate: {
    id: 'ultimate',
    name: 'Tuyệt Kỹ Tam Nguyên',
    shortLabel: 'Tuyệt Kỹ',
    hotkey: 'R',
    description: 'Giải phóng 100% Nộ Khí, giáng xuống vụ nổ cộng hưởng đa nguyên tố chấn động.',
    imageUrl: '/src/assets/images/skill_ultimate_nova_1795619381191.jpg',
    alt: 'Biểu tượng Tuyệt Kỹ Tam Nguyên — tinh cầu hoàng kim vũ trụ',
    accentHex: '#f59e0b',
    borderHex: '#fde047',
  },
};

export const CURRENCY_ASSETS: Record<CurrencyId, CurrencyAssetMeta> = {
  essence: {
    id: 'essence',
    name: 'Tinh Hoa Nguyên Tố',
    shortLabel: 'Tinh Hoa',
    description: 'Linh hồn kết tinh từ quái vật và thủ lĩnh, nguồn năng lượng trung tâm của Thánh Điện.',
    usageHint: 'Học phép · Nâng Thông Thạo · Cường hóa · Mở Rương Cổ Ngữ · Khai mở Cổ Vật',
    imageUrl: '/src/assets/images/item_essence_orb_1795619381077.jpg',
    alt: 'Vật phẩm Tinh Hoa Nguyên Tố — quả cầu linh năng vàng rực',
    colorHex: '#fde047',
    borderHex: '#e6b85c',
  },
  holyDust: {
    id: 'holyDust',
    name: 'Bụi Thánh Quang',
    shortLabel: 'Bụi Thánh Quang',
    description: 'Bụi phép thanh khiết thu được khi tháo dỡ trang bị và thám hiểm ngoại tuyến.',
    usageHint: 'Tẩy Luyện thuộc tính · Cường hóa bậc cao · Chế tạo trang bị có mục tiêu',
    imageUrl: '/src/assets/images/item_holy_dust_1795619383560.jpg',
    alt: 'Vật phẩm Bụi Thánh Quang — lọ pha lê phát sáng tím hồng',
    colorHex: '#f5d0fe',
    borderHex: '#c084fc',
  },
  astralShards: {
    id: 'astralShards',
    name: 'Mảnh Tinh Tú',
    shortLabel: 'Mảnh Tinh Tú',
    description: 'Mảnh thiên thạch tinh tú hiếm có rơi ra từ Thủ Lĩnh và các mốc Nhiệm Vụ.',
    usageHint: 'Thăng Phẩm trang bị lên bậc Cao Cấp, Sử Thi và Huyền Thoại',
    imageUrl: '/src/assets/images/item_astral_shard_1795619383843.jpg',
    alt: 'Vật phẩm Mảnh Tinh Tú — mảnh tinh thể lam thiên hà',
    colorHex: '#67e8f9',
    borderHex: '#38bdf8',
  },
};

export const CURRENCY_LIST: CurrencyAssetMeta[] = [
  CURRENCY_ASSETS.essence,
  CURRENCY_ASSETS.holyDust,
  CURRENCY_ASSETS.astralShards,
];

export const ELEMENT_MATERIAL_ASSETS: Record<ElementId, ElementMaterialAssetMeta> = ELEMENT_LIST.reduce(
  (acc, el) => {
    acc[el.id] = {
      element: el.id,
      materialName: el.materialName,
      elementName: el.name,
      identity: el.identity,
      colorHex: el.colorHex,
      emissiveHex: el.emissiveHex,
      usageHint: `Dùng 3 ${el.materialName} tại Lò Rèn để Khắc Ấn +ST hệ ${el.name}.`,
      alt: `Nguyên liệu ${el.materialName} — tinh thể nguyên tố ${el.name}`,
    };
    return acc;
  },
  {} as Record<ElementId, ElementMaterialAssetMeta>,
);

export function getSpellAsset(spell: SpellDef): SpellAssetResolved {
  const el = ELEMENTS[spell.element];
  const tierMeta = SPELL_TIER_FRAME[spell.tier];
  return {
    spellId: spell.id,
    element: spell.element,
    tier: spell.tier,
    imageUrl: SPELL_ELEMENT_ART[spell.element],
    alt: `Biểu tượng pháp thuật ${spell.name} (${el.name} · ${tierMeta.label})`,
    accentHex: el.colorHex,
    tierMeta,
  };
}

export function getCombatSkillAsset(id: CombatSkillId): CombatSkillAssetMeta {
  return COMBAT_SKILL_ART[id];
}

export function getCurrencyAsset(id: CurrencyId): CurrencyAssetMeta {
  return CURRENCY_ASSETS[id];
}

export function getMaterialAsset(element: ElementId): ElementMaterialAssetMeta {
  return ELEMENT_MATERIAL_ASSETS[element];
}
