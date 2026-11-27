import type { AreaDef, EnvironmentalFieldKind, WorldLootDrop } from '../core/types';

export interface WorldArtRef { file: string; part: string }

/** Resource packets can contain several rewards; show their most distinctive item. */
export function getLootArt(drop: WorldLootDrop): WorldArtRef {
  if (drop.item) return { file: 'equipment_gear.glb', part: `Gear_${({ staff: 'Staff', robe: 'Robe', ring: 'Ring', core: 'Core' } as const)[drop.item.slot]}` };
  let part: string;
  if (drop.coreElement) part = 'Core';
  else if (drop.tomeType) part = `Tome_${drop.tomeType}`;
  else if (drop.runeDrop) part = 'Rune';
  else if (drop.runeHammerDrop) part = 'Hammer';
  else if (drop.restoreStoneDrop) part = 'RestoreStone';
  else if (drop.astralShards > 0) part = 'AstralShard';
  else if (drop.materialElement && (drop.materialAmount ?? 0) > 0) return { file: 'element_materials.glb', part: `Mat_${drop.materialElement}` };
  else if (drop.holyDust > 0) part = 'Dust';
  else part = 'Essence';
  return { file: 'loot_props.glb', part: `Loot_${part}` };
}

export const FIELD_ART: Record<EnvironmentalFieldKind, { element: string; mode: number }> = {
  lava: { element: 'fire', mode: 0 }, spring: { element: 'water', mode: 1 },
  frost: { element: 'ice', mode: 2 }, totem: { element: 'lightning', mode: 3 },
  tailwind: { element: 'wind', mode: 4 }, bulwark: { element: 'earth', mode: 5 },
  briar: { element: 'nature', mode: 6 }, sanctuary: { element: 'light', mode: 7 },
  gravity: { element: 'dark', mode: 8 },
};

export const SCENERY_PARTS = ['Pillar', 'Arch', 'Rubble', 'Barrels', 'Crates', 'Column', 'Rocks', 'Basalt', 'Ice', 'Tree', 'Fern', 'Mushrooms', 'Coral', 'Obelisk', 'BonePile', 'FloatingRock'] as const;
export type SceneryPart = typeof SCENERY_PARTS[number];
export interface DungeonVisualTheme { parts: SceneryPart[]; floor: string; ambient: string; underglow: string; floating?: boolean }

export const DUNGEON_VISUAL_THEMES: Record<string, DungeonVisualTheme> = {
  origin_plains: { parts: ['Pillar', 'Rubble', 'Fern', 'Crates', 'Column'], floor: '#515f61', ambient: '#8bd6c3', underglow: '#203d3f' },
  life_forest: { parts: ['Tree', 'Fern', 'Mushrooms', 'Rocks'], floor: '#3d5945', ambient: '#8bff96', underglow: '#173e30' },
  inferno_abyss: { parts: ['Basalt', 'Rocks', 'Obelisk'], floor: '#51433f', ambient: '#ff9950', underglow: '#b42d12' },
  water_palace: { parts: ['Coral', 'Column', 'Rocks', 'Pillar'], floor: '#487a89', ambient: '#8cdcff', underglow: '#125c85' },
  frost_rift: { parts: ['Ice', 'Rocks', 'Column'], floor: '#9cbac7', ambient: '#c0faff', underglow: '#377b9c' },
  thunder_peak: { parts: ['Obelisk', 'Rocks', 'Pillar'], floor: '#625b7c', ambient: '#d8b4fe', underglow: '#542ba1' },
  sky_gale: { parts: ['FloatingRock', 'Fern', 'Column'], floor: '#7dada7', ambient: '#bafbe6', underglow: '#3c8088', floating: true },
  earth_domain: { parts: ['Rocks', 'Rubble', 'Pillar'], floor: '#8e7655', ambient: '#f5c782', underglow: '#675030' },
  light_sanctuary: { parts: ['Pillar', 'Column', 'Fern'], floor: '#b4aea0', ambient: '#fff2ba', underglow: '#9a843c' },
  dark_realm: { parts: ['Obelisk', 'BonePile', 'Rubble', 'Basalt'], floor: '#4d415f', ambient: '#bd91eb', underglow: '#42215e' },
  chaos_abyss: { parts: ['FloatingRock', 'Ice', 'Obelisk', 'Basalt'], floor: '#634773', ambient: '#f6a8fb', underglow: '#642c8c', floating: true },
};

export function getDungeonVisualTheme(area: AreaDef): DungeonVisualTheme {
  return DUNGEON_VISUAL_THEMES[area.id] ?? DUNGEON_VISUAL_THEMES.origin_plains;
}
