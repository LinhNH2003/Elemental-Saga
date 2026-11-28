import { AREAS, AREA_MAP, BOSSES } from '../content/areas';
import { ELEMENT_IDS, ELEMENTS } from '../content/elements';
import { ALL_ELITE_AFFIX_IDS, rollEliteAffixes } from '../content/eliteAffixes';
import {
  computeTowerMutatorProfile,
  DUNGEON_EVENT_META,
  RESTED_INSIGHT_EXP_BONUS,
  RESTED_INSIGHT_RUNE_BONUS,
} from '../content/endgame';
import { ELEMENTAL_RUNE_BY_ELEMENT } from '../content/itemization';
import { RARITY_META } from '../content/equipment';
import { BIOME_OBJECT_META, BIOME_OBJECTS_BY_AREA, computeRiftRewardMultipliers } from '../content/pveUpgrades';
import { SeededRandom } from '../core/random';
import {
  AreaDef,
  BossDef,
  BiomeInteractiveObject,
  DungeonContract,
  DungeonDifficulty,
  DungeonFloorLayout,
  DungeonProp,
  DungeonRoomEvent,
  DungeonRoomEventKind,
  DungeonRoomRect,
  DungeonTerrainRect,
  ElementId,
  EnemyAffixId,
  EnemyArchetype,
  EnemyTier,
  EquipmentItem,
  ItemRarity,
  LootPityState,
  RuneId,
  RiftModifierId,
  SpellTomeType,
  TowerBranchKind,
  TowerMutatorId,
} from '../core/types';
import { generateEquipmentItem, rollRarityWithPity } from './crafting';

export const DUNGEON_DIFFICULTY: Record<DungeonDifficulty, {
  hp: number; attack: number; attackInterval: number; exp: number;
}> = {
  normal: { hp: 1.1, attack: 1.05, attackInterval: 1, exp: 1 },
  hard: { hp: 1.65, attack: 1.4, attackInterval: 0.88, exp: 1.2 },
  nightmare: { hp: 2.45, attack: 1.85, attackInterval: 0.75, exp: 1.4 },
};

export interface EnemyDropRateProfile {
  tier: EnemyTier;
  label: string;
  gearChance: number;
  materialChance: number;
  expMult: number;
  essenceMult: number;
  holyDustRange: [number, number];
  astralShardChance: number;
  rarityWeights: Record<ItemRarity, number>;
}

/**
 * Explicit per-tier loot drop tables shared between simulation & UI tooltips.
 * Small Mobs -> frequent Essence/EXP + 22% gear;
 * Big Elites -> 62% Rare/Epic/Legendary gear + guaranteed materials + Holy Dust;
 * Floor Boss -> 100% high-tier gear + Astral Shards + unlocks Next-Floor Portal.
 */
export const ENEMY_DROP_RATES: Record<EnemyTier, EnemyDropRateProfile> = {
  normal: {
    tier: 'normal',
    label: 'Quái Nhỏ',
    gearChance: 0.22,
    materialChance: 0.32,
    expMult: 1.0,
    essenceMult: 1.0,
    holyDustRange: [0, 0],
    astralShardChance: 0,
    rarityWeights: {
      common: 0.64,
      rare: 0.30,
      epic: 0.06,
      legendary: 0,
      mythic: 0,
    },
  },
  elite: {
    tier: 'elite',
    label: 'Quái To · Tinh Anh',
    gearChance: 0.62,
    materialChance: 1.0,
    expMult: 3.6,
    essenceMult: 3.5,
    holyDustRange: [1, 3],
    astralShardChance: 0.08,
    rarityWeights: {
      common: 0,
      rare: 0.44,
      epic: 0.40,
      legendary: 0.14,
      mythic: 0.02,
    },
  },
  boss: {
    tier: 'boss',
    label: 'Trùm Tầng',
    gearChance: 1.0,
    materialChance: 1.0,
    expMult: 8.5,
    essenceMult: 8.2,
    holyDustRange: [3, 6],
    astralShardChance: 0.65,
    rarityWeights: {
      common: 0,
      rare: 0.16,
      epic: 0.44,
      legendary: 0.30,
      mythic: 0.10,
    },
  },
};

export interface DungeonEnemySpawn {
  id: string;
  name: string;
  tier: EnemyTier;
  archetype: EnemyArchetype;
  element: ElementId;
  x: number;
  z: number;
  radius: number;
  hp: number;
  attack: number;
  def: number;
  moveSpeed: number;
  aggroRadius: number;
  attackRange: number;
  attackInterval: number;
  attackDelay?: number;
  affixes?: EnemyAffixId[];
  bossDef?: BossDef;
}

export interface GeneratedDungeonFloor {
  layout: DungeonFloorLayout;
  area: AreaDef;
  boss: BossDef;
  spawns: DungeonEnemySpawn[];
  biomeObjects: BiomeInteractiveObject[];
}

const FLOOR_TITLES = [
  'Hành Lang Cổ Ngữ',
  'Mê Cung Nguyên Tố',
  'Pháo Đài Đá Thạch',
  'Điện Thờ Tinh Thể',
  'Hầm Ngục Hư Không',
  'Tháp Đỉnh Vĩnh Hằng',
];

const SMALL_SWARMER_NAMES: Record<ElementId, string> = {
  fire: 'Tiểu Quỷ Dung Nham',
  water: 'Tinh Linh Sóng Ngầm',
  ice: 'Ma Sói Băng Giá',
  lightning: 'Bóng Chớp Hoạt Linh',
  wind: 'Phong Khuyển Xoáy',
  earth: 'Thạch Yêu Tí Hon',
  nature: 'Bào Tử Gai Rừng',
  light: 'Vệ Binh Quang Ảnh',
  dark: 'Bóng Ma Hư Không',
};

const SMALL_RANGED_NAMES: Record<ElementId, string> = {
  fire: 'Pháp Hồn Tro Tàn',
  water: 'Thủy Sứ Triều Dâng',
  ice: 'Tinh Thể Băng Tiễn',
  lightning: 'Cầu Sét Tuần Tra',
  wind: 'Linh Vũ Cao Nguyên',
  earth: 'Phù Thạch Cổ Ngữ',
  nature: 'Hoa Độc Phun Sương',
  light: 'Quang Cầu Thẩm Phán',
  dark: 'Nguyền Hồn Đêm Tối',
};

const ELITE_WARDEN_NAMES: Record<ElementId, string> = {
  fire: 'Cự Nhân Hỏa Ngục (Tinh Anh)',
  water: 'Kỵ Sĩ Thủy Triều (Tinh Anh)',
  ice: 'Giáp Sĩ Băng Sơn (Tinh Anh)',
  lightning: 'Lôi Tướng Quá Áp (Tinh Anh)',
  wind: 'Phong Thần Hộ Vệ (Tinh Anh)',
  earth: 'Thạch Cự Khôi Lỗi (Tinh Anh)',
  nature: 'Cổ Mộc Thủ Hộ (Tinh Anh)',
  light: 'Thánh Kỵ Quang Minh (Tinh Anh)',
  dark: 'Ác Ma Hư Vô (Tinh Anh)',
};

export function getTowerFloorTheme(floor: number, forcedAreaId?: string): { area: AreaDef; boss: BossDef } {
  const safeFloor = Math.max(1, Math.floor(floor));
  const area =
    (forcedAreaId && AREA_MAP[forcedAreaId]) ||
    AREAS[(safeFloor - 1) % AREAS.length] ||
    AREAS[0];
  const boss = BOSSES[area.bossId] ?? BOSSES['boss_aetherion'];
  return { area, boss };
}

function getAreaPrimaryElement(area: AreaDef, boss: BossDef, rng: SeededRandom): ElementId {
  if (area.element !== 'mixed' && area.element !== 'chaos') return area.element;
  if (area.element === 'chaos') return rng.pick(ELEMENT_IDS);
  return boss.element;
}

export interface GenerateDungeonOptions {
  openingTowerFloor?: boolean;
  mutators?: TowerMutatorId[];
  contract?: DungeonContract | null;
  customSeed?: number;
  modifiers?: RiftModifierId[];
  branch?: TowerBranchKind | null;
}

export function generateBiomeObjects(
  areaId: string,
  positions: readonly { x: number; z: number }[],
  extra = false,
): BiomeInteractiveObject[] {
  const kinds = BIOME_OBJECTS_BY_AREA[areaId] ?? BIOME_OBJECTS_BY_AREA.origin_plains;
  return positions.slice(0, Math.min(positions.length, kinds.length + (extra ? 2 : 1))).map(({ x, z }, index) => {
    const kind = kinds[index % kinds.length];
    const meta = BIOME_OBJECT_META[kind];
    return {
      id: `biome_${areaId}_${index}`,
      kind,
      name: meta.name,
      element: meta.element,
      x,
      z,
      radius: kind === 'water_pool' ? 3.4 : kind === 'healing_lotus' ? 1.8 : 1.1,
      active: true,
      cooldown: 0,
      maxCooldown: meta.cooldown,
    };
  });
}

/**
 * Verifies that every generated DungeonRoomEvent lies strictly inside a non-entry,
 * non-sanctum room (e.g., wing_w, wing_e, or atrium) and never overlaps spawn or Boss room.
 */
export function validateRoomEventPlacement(layout: DungeonFloorLayout): boolean {
  const events = layout.events ?? [];
  const entryRoom = layout.rooms.find((r) => r.role === 'entry');
  const sanctumRoom = layout.rooms.find((r) => r.role === 'sanctum');
  const inRect = (x: number, z: number, r?: DungeonRoomRect) => {
    if (!r) return false;
    return (
      x >= r.x - r.w * 0.5 &&
      x <= r.x + r.w * 0.5 &&
      z >= r.z - r.d * 0.5 &&
      z <= r.z + r.d * 0.5
    );
  };
  for (const ev of events) {
    if (ev.roomId === 'entry' || ev.roomId === 'sanctum') return false;
    if (inRect(ev.x, ev.z, entryRoom) || inRect(ev.x, ev.z, sanctumRoom)) return false;
    const hostRoom = layout.rooms.find((r) => r.id === ev.roomId);
    if (!inRect(ev.x, ev.z, hostRoom)) return false;
  }
  return true;
}

/**
 * Both wings lead north to the forecourt. Either wing guardian opens the sanctum.
 */
export function generateDungeonFloor(
  floor: number,
  forcedAreaId?: string,
  seedOffset = 0,
  options?: GenerateDungeonOptions,
): GeneratedDungeonFloor {
  const safeFloor = Math.max(1, Math.floor(floor));
  const baseSeed =
    typeof options?.customSeed === 'number'
      ? Math.abs(Math.floor(options.customSeed)) + safeFloor * 1009 + seedOffset * 97
      : safeFloor * 7919 + 1337 + seedOffset * 97;
  const rng = new SeededRandom(baseSeed);
  const mutatorProfile = computeTowerMutatorProfile(options?.mutators);
  const { area, boss } = getTowerFloorTheme(safeFloor, forcedAreaId);
  const openingTowerFloor = safeFloor === 1 && options?.openingTowerFloor === true;
  const regionIndex = forcedAreaId ? area.index - 1 : 0;
  const regionalProgress = regionIndex / (AREAS.length - 1);
  const variant = Math.abs(baseSeed % 3);
  const wingZ = [-2, 2, 6][variant];
  const mistSide = baseSeed % 2 === 0 ? -1 : 1;
  const wingX = 29;
  const forecourtZ = -34;
  const sanctumZ = -60;
  const rooms: DungeonRoomRect[] = [
    { id: 'entry', name: 'Sảnh Nhập Tháp', role: 'entry', x: 0, z: 24, w: 16, d: 14 },
    { id: 'corr_s', name: 'Hành Lang Nam', role: 'corridor', x: 0, z: 14, w: 8, d: 12 },
    { id: 'atrium', name: 'Đại Sảnh Trung Tâm', role: 'atrium', x: 0, z: 3, w: 22, d: 17 },
    { id: 'corr_w', name: 'Hành Lang Tây', role: 'corridor', x: -16, z: wingZ, w: 16, d: 8 },
    { id: 'wing_w', name: 'Kho Báu Cánh Tây', role: 'wing', x: -wingX, z: wingZ, w: 20, d: 18 },
    { id: 'corr_e', name: 'Hành Lang Đông', role: 'corridor', x: 16, z: wingZ, w: 16, d: 8 },
    { id: 'wing_e', name: 'Kho Báu Cánh Đông', role: 'wing', x: wingX, z: wingZ, w: 20, d: 18 },
    ...([-1, 1] as const).flatMap((side): DungeonRoomRect[] => {
      const direction = side < 0 ? 'Tây' : 'Đông';
      return [
        { id: `bridge_${side}`, name: `Cầu Cánh ${direction}`, role: 'corridor', x: side * wingX,
          z: (wingZ + forecourtZ) / 2, w: 10, d: wingZ - forecourtZ + 4 },
        { id: `gallery_${side}`, name: `Hành Lang Bắc ${direction}`, role: 'corridor', x: side * 18,
          z: forecourtZ, w: 26, d: 10 },
      ];
    }),
    { id: 'forecourt', name: 'Tiền Điện Cổ Ngữ', role: 'atrium', x: 0, z: forecourtZ, w: 23, d: 16 },
    { id: 'corr_n', name: 'Cổng Phong Ấn', role: 'corridor', x: 0, z: -45, w: 10, d: 16 },
    { id: 'sanctum', name: 'Điện Thủ Hộ', role: 'sanctum', x: 0, z: sanctumZ, w: 24, d: 20 },
  ];

  // Decorative perimeter pillars, braziers & crystals placed cleanly outside walkable centerlines
  const props: DungeonProp[] = [
    { x: -5.4, z: 25.5, kind: 'brazier' },
    { x: 5.4, z: 25.5, kind: 'brazier' },
    { x: -5.4, z: 18.2, kind: 'pillar' },
    { x: 5.4, z: 18.2, kind: 'pillar' },
    { x: -7.2, z: 8.2, kind: 'brazier' },
    { x: 7.2, z: 8.2, kind: 'brazier' },
    { x: -7.2, z: -4.2, kind: 'pillar' },
    { x: 7.2, z: -4.2, kind: 'pillar' },
    ...[-1, 1].flatMap((side): DungeonProp[] => [
      { x: side * (wingX + 7), z: wingZ - 6.5, kind: 'crystal' },
      { x: side * (wingX + 7), z: wingZ + 6.5, kind: 'brazier' },
      { x: side * 9, z: forecourtZ - 5.5, kind: 'brazier' },
      { x: side * 10, z: sanctumZ - 7, kind: 'crystal' },
    ]),
  ];

  // Deterministic 1-2 Dynamic Room Events strictly inside wing_w / wing_e (NEVER entry or sanctum)
  const events: DungeonRoomEvent[] = [];
  const candidateSlots: { roomId: 'wing_w' | 'wing_e'; x: number; z: number }[] = [
    { roomId: 'wing_w', x: -wingX - 5, z: wingZ + 3.5 },
    { roomId: 'wing_e', x: wingX + 5, z: wingZ + 3.5 },
  ];
  const standardEventPool: DungeonRoomEventKind[] = [
    'elemental_shrine',
    'cursed_chest',
    'pact_altar',
  ];
  const chosenKinds: DungeonRoomEventKind[] = [];

  if (options?.contract?.kind === 'cursed_chest') {
    chosenKinds.push('cursed_chest');
  } else if (options?.contract?.kind === 'secret_rift') {
    chosenKinds.push('secret_rift');
  }

  const desiredCount = chosenKinds.length > 0 ? 2 : rng.next() < 0.72 ? 2 : 1;
  while (chosenKinds.length < desiredCount) {
    // 18% chance to roll Secret Rift if not already chosen (Doc 03 §2.2)
    if (!chosenKinds.includes('secret_rift') && rng.next() < 0.18) {
      chosenKinds.push('secret_rift');
      continue;
    }
    const available = standardEventPool.filter((k) => !chosenKinds.includes(k));
    const pick = available.length > 0 ? rng.pick(available) : 'elemental_shrine';
    chosenKinds.push(pick);
  }

  // Deterministic slot ordering
  const slots = rng.next() < 0.5 ? candidateSlots : [candidateSlots[1], candidateSlots[0]];
  chosenKinds.forEach((kind, idx) => {
    const slot = slots[idx % slots.length];
    const meta = DUNGEON_EVENT_META[kind];
    events.push({
      id: `ev_f${safeFloor}_${idx + 1}_${kind}`,
      kind,
      roomId: slot.roomId,
      titleVi: meta.titleVi,
      subtitleVi: meta.subtitleVi,
      x: slot.x,
      z: slot.z,
      radius: 2.8,
      colorHex: meta.colorHex,
      status: 'available',
      maxTimer: kind === 'cursed_chest' ? 30 : kind === 'secret_rift' ? 15 : undefined,
      timerRemaining: kind === 'cursed_chest' ? 30 : kind === 'secret_rift' ? 15 : undefined,
      wavesRemaining: kind === 'cursed_chest' ? 2 : undefined,
    });
  });

  const layout: DungeonFloorLayout = {
    floor: safeFloor,
    areaId: area.id,
    floorName: `Tầng ${safeFloor} · ${FLOOR_TITLES[(safeFloor - 1) % FLOOR_TITLES.length]} (${area.name})`,
    minX: Math.min(...rooms.map((room) => room.x - room.w / 2)),
    maxX: Math.max(...rooms.map((room) => room.x + room.w / 2)),
    minZ: Math.min(...rooms.map((room) => room.z - room.d / 2)),
    maxZ: Math.max(...rooms.map((room) => room.z + room.d / 2)),
    rooms,
    props,
    terrain: [
      { id: 'rubble_atrium', kind: 'rubble', x: mistSide * 6.8, z: -1, w: 3, d: 4 },
      { id: 'rubble_forecourt', kind: 'rubble', x: -mistSide * 5.8, z: forecourtZ, w: 4, d: 5 },
      { id: 'mist_bridge', kind: 'mist', x: mistSide * wingX, z: (wingZ + forecourtZ) / 2, w: 4.5, d: 9 },
    ],
    guardianGate: { x: 0, z: -44, w: 10, d: 1.3, guardianIds: [], open: false },
    spawnX: 0,
    spawnZ: 23.2,
    portalX: 0,
    portalZ: sanctumZ - 7.5,
    events,
  };

  const depth = safeFloor - 1;
  const floorScale = (1 + depth * 0.28 + depth ** 1.35 * 0.06) *
    (1 + regionIndex * 0.15) * (1 + regionalProgress * 0.8);
  const atkScale = (1 + depth * 0.16) * (1 + regionIndex * 0.12) * (1 + regionalProgress * 0.55);
  const primaryEl = getAreaPrimaryElement(area, boss, rng);
  const altEl = ELEMENT_IDS[(ELEMENT_IDS.indexOf(primaryEl) + 2) % ELEMENT_IDS.length];

  const spawns: DungeonEnemySpawn[] = [];
  let seq = 1;

  const addSmallMob = (x: number, z: number, archetype: 'swarmer' | 'ranged' | 'shielder' | 'trapper' | 'bomber', el: ElementId) => {
    const isRanged = archetype === 'ranged' || archetype === 'trapper';
    const roleNames = { shielder: 'Hộ Pháp Gắn Khiên', trapper: 'Pháp Sư Trận Bẫy', bomber: 'Cảm Tử Nguyên Tố' };
    spawns.push({
      id: `mob_f${safeFloor}_${seq++}`,
      name: archetype === 'swarmer' || archetype === 'ranged'
        ? (isRanged ? SMALL_RANGED_NAMES[el] : SMALL_SWARMER_NAMES[el])
        : `${roleNames[archetype]} · ${ELEMENTS[el].name}`,
      tier: 'normal',
      archetype,
      element: el,
      x,
      z,
      radius: 0.9,
      hp: Math.round((isRanged ? 190 : 240) * floorScale),
      attack: Math.round((isRanged ? 15 : 18) * atkScale),
      def: Math.round(10 + safeFloor * 2.5 + regionIndex * 3),
      moveSpeed: archetype === 'bomber' ? 5.5 : isRanged || archetype === 'shielder' ? 3.2 : 4.35,
      aggroRadius: 13.5,
      attackRange: archetype === 'shielder' ? 7 : isRanged ? 8.5 : 2.3,
      attackInterval: archetype === 'shielder' ? 5.5 : archetype === 'trapper' ? 4 : isRanged ? 2.5 : 1.75,
    });
  };

  const addElite = (x: number, z: number, archetype: 'brute' | 'warden', el: ElementId, guardsGate = false) => {
    const openingGuardian = openingTowerFloor && guardsGate;
    const affixes = rollEliteAffixes(safeFloor, () => rng.next());
    // Doc 03 §2.1: volatile_foes grants +1 extra distinct Affix to every Elite
    if (mutatorProfile.extraEliteAffix > 0) {
      const remaining = ALL_ELITE_AFFIX_IDS.filter((id) => !affixes.includes(id));
      for (let extra = 0; extra < mutatorProfile.extraEliteAffix && remaining.length > 0; extra++) {
        const idx = Math.floor(rng.next() * remaining.length) % remaining.length;
        affixes.push(remaining.splice(idx, 1)[0]);
      }
    }
    const id = `elite_f${safeFloor}_${seq++}`;
    if (guardsGate) layout.guardianGate.guardianIds.push(id);
    spawns.push({
      id,
      name: ELITE_WARDEN_NAMES[el],
      tier: 'elite',
      archetype,
      element: el,
      x,
      z,
      radius: 1.48,
      hp: Math.round((guardsGate && !forcedAreaId ? 1100 : 780) * floorScale),
      attack: Math.round((guardsGate && !forcedAreaId ? 42 : 32) * atkScale),
      def: Math.round(24 + safeFloor * 4.2 + regionIndex * 4),
      moveSpeed: 3.1,
      aggroRadius: 14.5,
      attackRange: openingGuardian ? 10.2 : archetype === 'warden' ? 6.5 : 3.2,
      attackInterval: openingGuardian ? 2.6 : 2.75,
      attackDelay: openingGuardian ? 0.15 : undefined,
      affixes,
    });
  };

  // 1. Entry Corridor Vanguard (2 small mobs right ahead so combat starts within seconds!)
  addSmallMob(-1.8, 12.6, 'swarmer', primaryEl);
  addSmallMob(1.8, 11.4, 'ranged', altEl);

  // 2. Central Atrium Pack (3 small mobs + 1 Big Elite Warden)
  addSmallMob(-4.8, 4.6, 'bomber', primaryEl);
  addSmallMob(4.8, 4.2, 'shielder', altEl);
  addSmallMob(0, -1.8, 'trapper', altEl);
  addElite(0, 2.2, 'brute', primaryEl);

  // 3. West Wing Farming Chamber (2 small mobs + 1 Big Elite)
  addSmallMob(-wingX + 5.3, wingZ + 2.8, 'swarmer', altEl);
  addSmallMob(-wingX - 2.5, wingZ - 3.6, 'ranged', primaryEl);
  addElite(-wingX, wingZ - 2, 'warden', altEl, true);

  // 4. East Wing Farming Chamber (2 small mobs + 1 Big Elite)
  addSmallMob(wingX - 5.3, wingZ - 2.6, 'swarmer', primaryEl);
  addSmallMob(wingX + 2.5, wingZ + 2.8, 'ranged', altEl);
  addElite(wingX, wingZ - 2, 'brute', primaryEl, true);

  addSmallMob(0, forecourtZ, 'trapper', altEl);

  // Doc 03 §2.1: elite_swarm spawns +2 additional Elites (4 Elite clusters across the floor)
  if (mutatorProfile.extraElitePacks > 0) {
    addElite(-3.5, -2.2, 'warden', altEl);
    addElite(3.5, -2.2, 'brute', primaryEl);
  }
  if (options?.branch === 'elite_vault') {
    addElite(-wingX, wingZ + 4.8, 'warden', altEl);
    addElite(wingX, wingZ + 4.8, 'brute', primaryEl);
  }
  if (options?.modifiers?.includes('rift_twin_elites')) {
    addElite(-5.1, sanctumZ, 'warden', altEl);
    addElite(5.1, sanctumZ, 'brute', primaryEl);
  }

  // 5. North Boss Sanctum (2 small escorts + Floor Guardian Boss)
  addSmallMob(-5.2, sanctumZ + 4.5, 'ranged', altEl);
  addSmallMob(5.2, sanctumZ + 4.5, 'swarmer', primaryEl);

  // Rotating regions choose the boss mechanics. The tower stats follow depth across rotations.
  const scaledBossHp = forcedAreaId
    ? Math.max(1600, boss.maxHp * 0.48) * (1 + depth * 0.25) * (1 + 2.25 * regionalProgress ** 1.55)
    : 3100 * (1 + depth * 0.29 + depth ** 1.85 * 0.22);
  const scaledBossAttack = forcedAreaId
    ? Math.max(32, boss.attack * 0.72) * (1 + depth * 0.16) * (1 + regionalProgress * 0.55)
    : 61 + depth * 9 + depth ** 1.5 * 1.5;
  spawns.push({
    id: `boss_f${safeFloor}_${boss.id}`,
    name: `${boss.name} · Tầng ${safeFloor}`,
    tier: 'boss',
    archetype: 'boss',
    element: boss.element,
    x: 0,
    z: sanctumZ,
    radius: 2.15,
    hp: Math.round(scaledBossHp),
    attack: Math.round(scaledBossAttack),
    def: Math.round(forcedAreaId ? boss.def * 0.7 + safeFloor * 3.5 : 28 + depth * 4.5),
    moveSpeed: 2.55,
    aggroRadius: 15.5,
    attackRange: 10.5,
    attackInterval: forcedAreaId
      ? Math.max(1.8, (boss.phases[0]?.attackInterval ?? 3) * 0.92)
      : Math.max(1.7, 3.05 - Math.log2(safeFloor) * 0.33),
    attackDelay: openingTowerFloor ? 0.15 : undefined,
    bossDef: boss,
  });

  const biomeObjects = generateBiomeObjects(area.id, [
    { x: -2.8, z: 10.8 },
    { x: 2.8, z: -2.5 },
    { x: -wingX + 3, z: wingZ + 5.2 },
    { x: wingX - 3, z: wingZ + 5.2 },
    { x: 6.8, z: sanctumZ - 4.5 },
  ], options?.modifiers?.includes('rift_arcane_storm'));
  return { layout, area, boss, spawns, biomeObjects };
}

export const DUNGEON_MIST_MOVE_MULTIPLIER = 0.58;

function withinRect(x: number, z: number, rect: DungeonTerrainRect, margin = 0): boolean {
  return Math.abs(x - rect.x) <= rect.w / 2 + margin && Math.abs(z - rect.z) <= rect.d / 2 + margin;
}

export function isInDungeonMist(x: number, z: number, layout: DungeonFloorLayout): boolean {
  return layout.terrain.some((terrain) => terrain.kind === 'mist' && withinRect(x, z, terrain));
}

function intersectsSolidTerrain(x: number, z: number, margin: number, layout: DungeonFloorLayout): boolean {
  return (!layout.guardianGate.open && withinRect(x, z, layout.guardianGate, margin)) ||
    layout.terrain.some((terrain) => terrain.kind === 'rubble' && withinRect(x, z, terrain, margin));
}

/** Checks whether an entity stays on the floor and clear of solid terrain. */
export function isPointInDungeon(
  x: number,
  z: number,
  margin: number,
  layout: DungeonFloorLayout,
): boolean {
  const m = Math.max(0, margin);
  if (intersectsSolidTerrain(x, z, m, layout)) return false;
  if (layout.rooms.some((room) => withinRect(x, z, room, -m))) return true;
  if (m === 0) return false;
  // Sample the cardinal edges across overlapping rooms so an open doorway stays walkable.
  const inside = (px: number, pz: number) => layout.rooms.some((room) => withinRect(px, pz, room));
  return inside(x, z) && inside(x + m, z) && inside(x - m, z) && inside(x, z + m) && inside(x, z - m);
}

export function isDungeonPathClear(
  fromX: number, fromZ: number, toX: number, toZ: number, margin: number, layout: DungeonFloorLayout,
): boolean {
  if (!isPointInDungeon(toX, toZ, margin, layout)) return false;
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const steps = Math.ceil(Math.hypot(dx, dz) / 0.65);
  for (let step = 1; step < steps; step++) {
    if (!isPointInDungeon(fromX + dx * step / steps, fromZ + dz * step / steps, margin, layout)) return false;
  }
  return true;
}

/** Smooth wall-sliding collision resolver keeping entities inside dungeon rooms & corridors. */
export function resolveDungeonCollision(
  nextX: number,
  nextZ: number,
  prevX: number,
  prevZ: number,
  radius: number,
  layout: DungeonFloorLayout,
): { x: number; z: number } {
  if (isDungeonPathClear(prevX, prevZ, nextX, nextZ, radius, layout)) {
    return { x: nextX, z: nextZ };
  }
  // Try X-axis slide
  if (isDungeonPathClear(prevX, prevZ, nextX, prevZ, radius, layout)) {
    return { x: nextX, z: prevZ };
  }
  // Try Z-axis slide
  if (isDungeonPathClear(prevX, prevZ, prevX, nextZ, radius, layout)) {
    return { x: prevX, z: nextZ };
  }
  // Keep previous valid spot if already valid
  if (isPointInDungeon(prevX, prevZ, radius, layout)) {
    return { x: prevX, z: prevZ };
  }
  // Fallback: clamp cleanly into nearest room interior
  let bestX = layout.spawnX;
  let bestZ = layout.spawnZ;
  let bestDistSq = Infinity;
  for (const r of layout.rooms) {
    const hw = Math.max(0.5, r.w * 0.5 - radius);
    const hd = Math.max(0.5, r.d * 0.5 - radius);
    const cx = Math.max(r.x - hw, Math.min(r.x + hw, nextX));
    const cz = Math.max(r.z - hd, Math.min(r.z + hd, nextZ));
    const candidates = [{ x: cx, z: cz }, { x: r.x, z: r.z }];
    for (const candidate of candidates) {
      const dSq = (candidate.x - nextX) ** 2 + (candidate.z - nextZ) ** 2;
      if (dSq < bestDistSq && isPointInDungeon(candidate.x, candidate.z, radius, layout)) {
        bestDistSq = dSq;
        bestX = candidate.x;
        bestZ = candidate.z;
      }
    }
  }
  return { x: bestX, z: bestZ };
}

function rollWeightedRarity(
  rng: SeededRandom,
  weights: Record<ItemRarity, number>,
  floor: number,
): ItemRarity {
  // Higher floors slightly tilt luck toward Epic/Legendary/Mythic
  const luckShift = Math.min(0.18, Math.max(0, (floor - 1) * 0.018));
  const w: Record<ItemRarity, number> = {
    common: Math.max(0, weights.common - luckShift * 0.6),
    rare: Math.max(0, weights.rare - luckShift * 0.2),
    epic: weights.epic + luckShift * 0.35,
    legendary: weights.legendary + luckShift * 0.32,
    mythic: weights.mythic + (floor >= 3 ? luckShift * 0.13 : 0),
  };
  const total = w.common + w.rare + w.epic + w.legendary + w.mythic;
  let roll = rng.next() * total;
  for (const r of ['mythic', 'legendary', 'epic', 'rare', 'common'] as ItemRarity[]) {
    roll -= w[r];
    if (roll <= 0) return r;
  }
  return 'rare';
}

export interface RolledEnemyDrop {
  exp: number;
  essence: number;
  holyDust: number;
  astralShards: number;
  materialElement?: ElementId;
  materialAmount?: number;
  coreElement?: ElementId;
  coreAmount?: number;
  tomeType?: SpellTomeType;
  tomeAmount?: number;
  runeDrop?: RuneId;
  runeHammerDrop?: number;
  restoreStoneDrop?: number;
  pinnacleKeyDrop?: number;
  item?: EquipmentItem;
  nextPity?: LootPityState;
  pityTriggered?: 'mythic' | 'legendary' | null;
  rarity: ItemRarity;
  colorHex: string;
}

const TOME_POOL: SpellTomeType[] = ['support', 'control', 'environment'];
const TACTICAL_RUNE_POOL: RuneId[] = ['rune_breaker', 'rune_fury', 'rune_aegis'];

/**
 * Deterministic per-tier drop roll for Small Mob / Big Elite / Floor Boss.
 * Applies Doc 03 Tower Mutators (capped <= 2.6x), Rested Insight (+25% EXP, +15% Rune),
 * and Pinnacle Key drops from Floor Bosses / DungeonContracts.
 */
export function rollEnemyLootDrop(params: {
  tier: EnemyTier;
  element: ElementId;
  floor: number;
  playerLevel: number;
  rng: SeededRandom;
  pity?: LootPityState;
  bossId?: string;
  difficulty?: DungeonDifficulty;
  regionalAreaId?: string;
  mutators?: TowerMutatorId[];
  restedInsightActive?: boolean;
  contract?: DungeonContract | null;
  branch?: TowerBranchKind | null;
  modifiers?: RiftModifierId[];
}): RolledEnemyDrop {
  const {
    tier,
    element,
    floor,
    playerLevel,
    rng,
    pity,
    bossId,
    difficulty,
    regionalAreaId,
    mutators,
    restedInsightActive,
    contract,
    branch,
    modifiers,
  } = params;
  const profile = ENEMY_DROP_RATES[tier];
  const mutatorProfile = computeTowerMutatorProfile(mutators);
  const riftRewards = computeRiftRewardMultipliers(modifiers);
  const branchExpMult = branch === 'elite_vault' ? 1.35 : branch === 'boss_gauntlet' ? 1.5 : 1;
  const arcaneResources = modifiers?.includes('rift_arcane_storm') ? 1.35 : 1;
  const bloodMoon = modifiers?.includes('rift_blood_moon') ? 1.4 : 1;
  const gauntlet = branch === 'boss_gauntlet' ? 1.7 : 1;
  const floorMult = 1 + (floor - 1) * 0.22;
  const earlyExpScale = Math.min(1, 0.62 + (floor - 1) * 0.095);
  const difficultyExp = difficulty ? DUNGEON_DIFFICULTY[difficulty].exp : 1;
  const regionIndex = regionalAreaId ? AREA_MAP[regionalAreaId]?.index ?? 1 : 1;
  const regionalProgress = (regionIndex - 1) / (AREAS.length - 1);
  const regionExp = 1 + (regionIndex - 1) * 0.16 + 1.4 * regionalProgress ** 1.5;

  const restedExpMult = restedInsightActive ? 1 + RESTED_INSIGHT_EXP_BONUS : 1;
  const expMultTotal = Math.min(2.6, (1 + mutatorProfile.expBonus) * restedExpMult);
  const essenceMultTotal = Math.min(
    2.6,
    (1 + mutatorProfile.essenceBonus) *
      (tier === 'boss' ? 1 + mutatorProfile.bossChestBonus : 1),
  );

  const exp = Math.round(58 * profile.expMult * floorMult * earlyExpScale * difficultyExp * regionExp *
    expMultTotal * branchExpMult * riftRewards.expMult);
  const essence = Math.round(
    32 * profile.essenceMult * floorMult * rng.range(0.9, 1.15) * essenceMultTotal * arcaneResources,
  );
  const holyDust =
    profile.holyDustRange[1] > 0
      ? rng.int(profile.holyDustRange[0], profile.holyDustRange[1])
      : 0;
  const shardChance = Math.min(
    1,
    profile.astralShardChance * (1 + mutatorProfile.shardCoreBonus) * bloodMoon * gauntlet,
  );
  const astralShards = rng.next() < shardChance ? (tier === 'boss' && mutatorProfile.hazardRank >= 2 ? 2 : 1) : 0;

  let materialElement: ElementId | undefined;
  let materialAmount: number | undefined;
  const matChance = Math.min(1, profile.materialChance * (1 + mutatorProfile.crystalRuneBonus));
  if (rng.next() < matChance) {
    materialElement = element;
    const baseAmt = tier === 'boss' ? rng.int(3, 5) : tier === 'elite' ? rng.int(1, 3) : 1;
    materialAmount = Math.max(1, Math.round(baseAmt * (1 + mutatorProfile.crystalRuneBonus * 0.6) * arcaneResources));
  }

  let coreElement: ElementId | undefined;
  let coreAmount: number | undefined;
  if (tier === 'boss') {
    coreElement = element;
    const extraCoreChance = (mutatorProfile.shardCoreBonus > 0 ? 0.4 : 0) + riftRewards.coreBonusChance;
    coreAmount = extraCoreChance > 0 && rng.next() < extraCoreChance ? 2 : 1;
  } else if (tier === 'elite' && rng.next() < Math.min(0.95, 0.35 * (1 + mutatorProfile.shardCoreBonus) + riftRewards.coreBonusChance)) {
    coreElement = element;
    coreAmount = 1;
  }

  let tomeType: SpellTomeType | undefined;
  let tomeAmount: number | undefined;
  const baseTomeChance = tier === 'boss' ? 0.65 : tier === 'elite' ? 0.3 : 0.06;
  const tomeChance = Math.min(0.95, baseTomeChance * (1 + mutatorProfile.tomeBonus + (modifiers?.includes('rift_twin_elites') ? 0.45 : 0)));
  if (rng.next() < tomeChance) {
    tomeType = rng.pick(TOME_POOL);
    tomeAmount = 1;
  }
  if (tier === 'boss' && branch === 'elite_vault') {
    if (tomeType) {
      tomeAmount = (tomeAmount ?? 0) + 1;
    } else {
      coreAmount = (coreAmount ?? 0) + 1;
    }
  }

  // Doc 02 §2.2A + Doc 03 §2.1 & §2.4: Rune drops boosted by elemental_storm & Rested Insight (+15%)
  let runeDrop: RuneId | undefined;
  const baseRuneChance = tier === 'boss' ? 0.65 : tier === 'elite' ? 0.22 : 0;
  const runeChance =
    baseRuneChance > 0
      ? Math.min(
          0.98,
          baseRuneChance *
            (1 + mutatorProfile.crystalRuneBonus + (restedInsightActive ? RESTED_INSIGHT_RUNE_BONUS : 0)),
        )
      : 0;
  if (runeChance > 0 && rng.next() < runeChance) {
    runeDrop = rng.next() < 0.7 ? ELEMENTAL_RUNE_BY_ELEMENT[element] : rng.pick(TACTICAL_RUNE_POOL);
  }

  // Doc 02 §2.2A-B: Rune Hammer & Restore Stone drops from Mid/Endgame Bosses (Floor 5+/10+)
  let runeHammerDrop: number | undefined;
  let restoreStoneDrop: number | undefined;
  let pinnacleKeyDrop: number | undefined;
  if (tier === 'boss') {
    const hammerChance = floor >= 10 ? 0.45 : floor >= 5 ? 0.2 : 0;
    const restoreChance = floor >= 10 ? 0.35 : floor >= 5 ? 0.15 : 0;
    if (hammerChance > 0 && rng.next() < hammerChance) runeHammerDrop = 1;
    if (restoreChance > 0 && rng.next() < restoreChance) restoreStoneDrop = 1;

    // Doc 03 §2.3A & §2.4: Pinnacle Key drop (guaranteed via Contract or scaling chance Floor 10+)
    if (contract?.kind === 'pinnacle_key') {
      pinnacleKeyDrop = 1;
    } else if (floor >= 10) {
      const keyChance = Math.min(0.65, 0.22 + (floor - 10) * 0.03 + mutatorProfile.hazardRank * 0.08);
      if (rng.next() < keyChance) pinnacleKeyDrop = 1;
    }
  }

  let item: EquipmentItem | undefined;
  let nextPity: LootPityState | undefined = pity;
  let pityTriggered: 'mythic' | 'legendary' | null = null;

  const gearChance = Math.min(
    1,
    profile.gearChance * (1 + mutatorProfile.gearDropBonus) * riftRewards.lootMult * (tier === 'boss' ? 1 : mutatorProfile.lootMultiplier >= 2 ? 1.15 : 1),
  );
  if (rng.next() < gearChance) {
    const boostedWeights: Record<ItemRarity, number> = {
      common: profile.rarityWeights.common,
      rare: profile.rarityWeights.rare * bloodMoon,
      epic: profile.rarityWeights.epic * (1 + mutatorProfile.highRarityBonus) * (branch === 'forge_cache' ? 1.4 : 1),
      legendary: profile.rarityWeights.legendary * (1 + mutatorProfile.highRarityBonus) * (branch === 'forge_cache' ? 1.4 : 1),
      mythic: profile.rarityWeights.mythic * (1 + mutatorProfile.highRarityBonus) * gauntlet,
    };
    const rawRarity = rollWeightedRarity(rng, boostedWeights, floor);
    let finalRarity = rawRarity;
    if (tier === 'boss' && pity) {
      const pityRes = rollRarityWithPity(rawRarity, pity);
      finalRarity = pityRes.rarity;
      nextPity = pityRes.nextPity;
      pityTriggered = pityRes.pityTriggered;
    }
    const itemLevel = Math.max(1, Math.max(playerLevel, floor * 2) + rng.int(0, tier === 'boss' ? 2 : 1));
    item = generateEquipmentItem({
      rng,
      itemLevel,
      rarity: finalRarity,
      elementBias: element,
      bossId: tier === 'boss' ? bossId : undefined,
    });
  }

  const rarity: ItemRarity = item
    ? item.rarity
    : tier === 'boss'
      ? 'epic'
      : tier === 'elite'
        ? 'rare'
        : 'common';
  const colorHex = item ? RARITY_META[item.rarity].colorHex : ELEMENTS[element].colorHex;

  return {
    exp,
    essence,
    holyDust,
    astralShards,
    materialElement,
    materialAmount,
    coreElement,
    coreAmount,
    tomeType,
    tomeAmount,
    runeDrop,
    runeHammerDrop,
    restoreStoneDrop,
    pinnacleKeyDrop,
    item,
    nextPity,
    pityTriggered,
    rarity,
    colorHex,
  };
}
