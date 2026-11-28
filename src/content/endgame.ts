import { SeededRandom } from '../core/random';
import {
  ClearSpeedSnapshot,
  DungeonContract,
  DungeonContractKind,
  PactAltarOptionDef,
  PactAltarOptionId,
  PinnacleBossDef,
  PinnacleBossId,
  RestedInsightState,
  RiftRecord,
  RiftSeedMode,
  ShrineBlessingDef,
  ShrineBlessingId,
  TowerMutatorDef,
  TowerMutatorId,
  TowerMutatorProfile,
} from '../core/types';

// ============================================================================
// 1. TOWER MUTATORS — RISK VS. REWARD (Doc 03 §2.1)
// ============================================================================

export const MAX_ACTIVE_MUTATORS = 3;
export const MAX_MUTATOR_LOOT_MULTIPLIER = 2.6;
export const TOWER_MUTATOR_UNLOCK_FLOOR = 5;

export const TOWER_MUTATORS: TowerMutatorDef[] = [
  {
    id: 'volatile_foes',
    nameVi: 'Quái Bất Ổn',
    shortTag: 'Nổ Chết',
    colorHex: '#f97316',
    penaltyVi: 'Quái thường để lại vòng nổ trễ 1.2s khi chết; Tinh Anh luôn có +1 Affix.',
    rewardVi: '+25% tỷ lệ rơi trang bị & +20% Tinh Hoa',
    lootContribution: 0.45,
    gearDropBonus: 0.25,
    essenceBonus: 0.2,
  },
  {
    id: 'elemental_storm',
    nameVi: 'Bão Nguyên Tố',
    shortTag: 'Bão 18s',
    colorHex: '#38bdf8',
    penaltyVi: 'Mỗi 18s xuất hiện bão Sét hoặc Băng có cảnh báo trên sàn đấu.',
    rewardVi: '+35% tỷ lệ rơi Tinh Thể & Cổ Ngữ',
    lootContribution: 0.42,
    crystalRuneBonus: 0.35,
  },
  {
    id: 'iron_posture',
    nameVi: 'Tư Thế Thép',
    shortTag: '+40% Posture',
    colorHex: '#94a3b8',
    penaltyVi: 'Boss & Tinh Anh tăng +40% Posture tối đa, Boss tăng +20% sát thương.',
    rewardVi: '+40% tỷ lệ rơi Mảnh Tinh Tú & Lõi Đột Phá',
    lootContribution: 0.52,
    shardCoreBonus: 0.4,
  },
  {
    id: 'mana_drought',
    nameVi: 'Khô Cạn Linh Lực',
    shortTag: '-30% Hồi MP',
    colorHex: '#a855f7',
    penaltyVi: 'Hồi MP gốc giảm -30%, nhưng mỗi Phản Ứng Nguyên Tố hồi ngay +12 MP.',
    rewardVi: '+30% EXP & +25% tỷ lệ rơi Cổ Thư Phép',
    lootContribution: 0.48,
    expBonus: 0.3,
    tomeBonus: 0.25,
  },
  {
    id: 'elite_swarm',
    nameVi: 'Sào Huyệt Tinh Anh',
    shortTag: '4 Cụm Tinh Anh',
    colorHex: '#ef4444',
    penaltyVi: 'Tăng số cụm Tinh Anh trong tầng từ 3 lên 4 cụm (+2 Tinh Anh tăng cường).',
    rewardVi: '+50% tỷ lệ rơi trang bị Sử Thi / Huyền Thoại / Thần Thoại',
    lootContribution: 0.68,
    highRarityBonus: 0.5,
  },
  {
    id: 'glass_cannon',
    nameVi: 'Song Kiếm Đoạt Mệnh',
    shortTag: '+35% ST Hai Chiều',
    colorHex: '#eab308',
    penaltyVi: 'Cả Pháp Sư lẫn Quái Vật đều gây +35% sát thương.',
    rewardVi: '+30% tốc độ nạp Tuyệt Kỹ & +35% rương thưởng Trùm Tầng',
    lootContribution: 0.55,
    ultChargeBonus: 0.3,
    bossChestBonus: 0.35,
  },
];

export const TOWER_MUTATOR_MAP: Record<TowerMutatorId, TowerMutatorDef> = Object.fromEntries(
  TOWER_MUTATORS.map((m) => [m.id, m]),
) as Record<TowerMutatorId, TowerMutatorDef>;

/** Deduplicates, filters valid IDs, and caps active mutators at MAX_ACTIVE_MUTATORS (3). */
export function sanitizeActiveMutators(mutators?: TowerMutatorId[] | null): TowerMutatorId[] {
  if (!mutators || mutators.length === 0) return [];
  const seen = new Set<TowerMutatorId>();
  const valid: TowerMutatorId[] = [];
  for (const id of mutators) {
    if (TOWER_MUTATOR_MAP[id] && !seen.has(id)) {
      seen.add(id);
      valid.push(id);
      if (valid.length >= MAX_ACTIVE_MUTATORS) break;
    }
  }
  return valid;
}

/**
 * Computes Hazard Rank (0..3), capped Loot Multiplier (<= 2.6x), and combat modifiers
 * for any combination of Tower Mutators (Doc 03 §2.1 & §3).
 */
export function computeTowerMutatorProfile(mutators?: TowerMutatorId[] | null): TowerMutatorProfile {
  const active = sanitizeActiveMutators(mutators);
  const hazardRank = Math.min(MAX_ACTIVE_MUTATORS, active.length) as 0 | 1 | 2 | 3;

  let rawLootMultiplier = 1.0;
  let gearDropBonus = 0;
  let essenceBonus = 0;
  let crystalRuneBonus = 0;
  let shardCoreBonus = 0;
  let expBonus = 0;
  let tomeBonus = 0;
  let highRarityBonus = 0;
  let ultChargeBonus = 0;
  let bossChestBonus = 0;

  for (const id of active) {
    const def = TOWER_MUTATOR_MAP[id];
    rawLootMultiplier += def.lootContribution;
    gearDropBonus += def.gearDropBonus ?? 0;
    essenceBonus += def.essenceBonus ?? 0;
    crystalRuneBonus += def.crystalRuneBonus ?? 0;
    shardCoreBonus += def.shardCoreBonus ?? 0;
    expBonus += def.expBonus ?? 0;
    tomeBonus += def.tomeBonus ?? 0;
    highRarityBonus += def.highRarityBonus ?? 0;
    ultChargeBonus += def.ultChargeBonus ?? 0;
    bossChestBonus += def.bossChestBonus ?? 0;
  }

  // Synergy bonus for 2+ mutators, strictly capped at MAX_MUTATOR_LOOT_MULTIPLIER (2.6x)
  if (hazardRank === 2) rawLootMultiplier += 0.1;
  if (hazardRank >= 3) rawLootMultiplier += 0.25;

  const lootMultiplier = Number(
    Math.min(MAX_MUTATOR_LOOT_MULTIPLIER, Math.round(rawLootMultiplier * 100) / 100).toFixed(2),
  );

  const hasVolatileFoes = active.includes('volatile_foes');
  const hasElementalStorm = active.includes('elemental_storm');
  const hasIronPosture = active.includes('iron_posture');
  const hasManaDrought = active.includes('mana_drought');
  const hasEliteSwarm = active.includes('elite_swarm');
  const hasGlassCannon = active.includes('glass_cannon');

  return {
    activeMutators: active,
    hazardRank,
    rawLootMultiplier: Number(rawLootMultiplier.toFixed(2)),
    lootMultiplier,
    gearDropBonus,
    essenceBonus,
    crystalRuneBonus,
    shardCoreBonus,
    expBonus,
    tomeBonus,
    highRarityBonus,
    ultChargeBonus,
    bossChestBonus,
    playerDamageMult: hasGlassCannon ? 1.35 : 1.0,
    enemyDamageMult: hasGlassCannon ? 1.35 : 1.0,
    bossDamageMult: (hasGlassCannon ? 1.35 : 1.0) * (hasIronPosture ? 1.2 : 1.0),
    postureMult: hasIronPosture ? 1.4 : 1.0,
    manaRegenMult: hasManaDrought ? 0.7 : 1.0,
    reactionManaRestore: hasManaDrought ? 12 : 0,
    extraElitePacks: hasEliteSwarm ? 2 : 0,
    extraEliteAffix: hasVolatileFoes ? 1 : 0,
    hasVolatileFoes,
    hasElementalStorm,
  };
}

// ============================================================================
// 2. DYNAMIC DUNGEON ROOM EVENTS (Doc 03 §2.2)
// ============================================================================

export const SHRINE_BLESSINGS: ShrineBlessingDef[] = [
  {
    id: 'infinite_mana',
    nameVi: 'Vô Hạn Năng Lượng',
    descriptionVi: 'Hồi MP cực đại và giảm 45% hồi chiêu trong 25 giây.',
    duration: 25,
    element: 'water',
    colorHex: '#38bdf8',
  },
  {
    id: 'gale_haste',
    nameVi: 'Tốc Độ Thần Phong',
    descriptionVi: '+45% Tốc Niệm, +35% Tốc Chạy và +25% Pháp Lực trong 25 giây.',
    duration: 25,
    element: 'wind',
    colorHex: '#34d399',
  },
  {
    id: 'guaranteed_crit',
    nameVi: 'Mọi Đòn Chí Mạng',
    descriptionVi: '+90% Tỷ Lệ Chí Mạng và +45% Sát Thương Chí Mạng trong 20 giây.',
    duration: 20,
    element: 'lightning',
    colorHex: '#facc15',
  },
];

export const SHRINE_BLESSING_MAP: Record<ShrineBlessingId, ShrineBlessingDef> = Object.fromEntries(
  SHRINE_BLESSINGS.map((b) => [b.id, b]),
) as Record<ShrineBlessingId, ShrineBlessingDef>;

export const PACT_ALTAR_OPTIONS: PactAltarOptionDef[] = [
  {
    id: 'blood_reaction',
    nameVi: 'Giao Kèo Huyết Mạch',
    tradeoffVi: '-25% HP tối đa trong tầng hiện tại',
    rewardVi: '+45% Sát Thương Phản Ứng & +1 rương trang bị thưởng khi diệt Trùm Tầng',
    colorHex: '#f43f5e',
    maxHpPenaltyRatio: 0.25,
    reactionDamageBonus: 0.45,
    bonusBossChestDrops: 1,
  },
  {
    id: 'storm_overdrive',
    nameVi: 'Giao Kèo Cuồng Lôi',
    tradeoffVi: '-20% HP tối đa trong tầng hiện tại',
    rewardVi: '+30% Tốc Niệm, +35% Nạp Tuyệt Kỹ & +1 rương thưởng Trùm Tầng',
    colorHex: '#a855f7',
    maxHpPenaltyRatio: 0.2,
    reactionDamageBonus: 0.2,
    bonusBossChestDrops: 1,
    castSpeedBonus: 0.3,
    ultGainBonus: 0.35,
  },
  {
    id: 'decline',
    nameVi: 'Từ Chối Đánh Đổi',
    tradeoffVi: 'Giữ nguyên toàn bộ sinh lực',
    rewardVi: 'Rời khỏi bàn thờ an toàn',
    colorHex: '#94a3b8',
    maxHpPenaltyRatio: 0,
    reactionDamageBonus: 0,
    bonusBossChestDrops: 0,
  },
];

export const PACT_ALTAR_MAP: Record<PactAltarOptionId, PactAltarOptionDef> = Object.fromEntries(
  PACT_ALTAR_OPTIONS.map((p) => [p.id, p]),
) as Record<PactAltarOptionId, PactAltarOptionDef>;

export const DUNGEON_EVENT_META = {
  elemental_shrine: {
    titleVi: 'Đền Thờ Nguyên Tố',
    subtitleVi: 'Chọn 1 trong 3 Phúc Lợi Tầng tạm thời',
    colorHex: '#38bdf8',
  },
  cursed_chest: {
    titleVi: 'Rương Nguyền Rủa',
    subtitleVi: 'Mở rương kích hoạt 2 đợt phục kích (30s) — thưởng Sử Thi+ & Cổ Ngữ',
    colorHex: '#f59e0b',
  },
  pact_altar: {
    titleVi: 'Bàn Thờ Đánh Đổi',
    subtitleVi: 'Hiến tế HP tối đa đổi lấy sức mạnh & rương Trùm Tầng',
    colorHex: '#f43f5e',
  },
  secret_rift: {
    titleVi: 'Khe Nứt Bí Mật',
    subtitleVi: 'Triệu hồi Arcane Mimic bỏ chạy (15s) — rơi Bụi, Mảnh & Cổ Thư',
    colorHex: '#c084fc',
  },
} as const;

// ============================================================================
// 3. PINNACLE GUARDIAN REMATCH (Doc 03 §2.3A)
// ============================================================================

export const PINNACLE_UNLOCK_LEVEL = 50;
export const PINNACLE_UNLOCK_TOWER_FLOOR = 15;

export const PINNACLE_BOSSES: PinnacleBossDef[] = [
  {
    id: 'pinnacle_ignis',
    baseBossId: 'boss_ignis',
    nameVi: 'IGNIS Giác Tỉnh',
    titleVi: 'Bạo Chúa Nhật Thực Dung Nham',
    trophyTitleVi: 'Kẻ Dập Tắt Nhật Thực',
    element: 'fire',
    areaId: 'volcano_caldera',
    archetype: 'golem',
    recommendedLevel: 50,
    unlockFloor: 15,
    maxHp: 1600000,
    attack: 455,
    def: 175,
    enrageTime: 46,
    guaranteedUniquePowerId: 'phoenix_ember',
    guaranteedSlot: 'robe',
    rewardAstralShards: 14,
    rewardEssence: 4800,
    rewardExp: 4200,
    dropMaterial: 'fire',
    colorHex: '#f97316',
    mechanicSummaryVi:
      '3 giai đoạn tốc độ cao: Lõi Nhiệt (Thermal Cores) + Vòng Lửa Kép + Vùng Dung Nham liên hoàn.',
    phases: [
      {
        name: 'Giai Đoạn I · Hỏa Ngục Khai Môn',
        hpThreshold: 1.0,
        damageMult: 1.0,
        defMult: 1.0,
        attackInterval: 2.35,
        specialMechanic: 'lava_zones',
        description: 'Gieo vùng dung nham liên tiếp và nện sóng xung kích lửa tốc độ cao.',
      },
      {
        name: 'Giai Đoạn II · Lõi Nhiệt & Vòng Hỏa',
        hpThreshold: 0.65,
        damageMult: 1.28,
        defMult: 1.12,
        attackInterval: 1.95,
        specialMechanic: 'thermal_cores',
        description: 'Triệu hồi 2 Lõi Nhiệt song song với vòng lửa mở rộng. Phá lõi để gây Choáng!',
      },
      {
        name: 'Giai Đoạn III · Bùng Nổ Nhật Thực',
        hpThreshold: 0.3,
        damageMult: 1.55,
        defMult: 0.92,
        attackInterval: 1.65,
        specialMechanic: 'overload_tri',
        description: 'Nhịp tấn công cực nhanh, kích hoạt quá tải diện rộng buộc né chuẩn hoặc Phá Thế.',
      },
    ],
  },
  {
    id: 'pinnacle_voltaris',
    baseBossId: 'boss_voltaris',
    nameVi: 'Voltaris Giác Tỉnh',
    titleVi: 'Thiên Lôi Đế Quân Tuyệt Đối',
    trophyTitleVi: 'Chủ Tể Dòng Chớp',
    element: 'lightning',
    areaId: 'thunder_peak',
    archetype: 'archon',
    recommendedLevel: 55,
    unlockFloor: 18,
    maxHp: 2050000,
    attack: 550,
    def: 195,
    enrageTime: 43,
    guaranteedUniquePowerId: 'thunder_stride',
    guaranteedSlot: 'ring',
    rewardAstralShards: 18,
    rewardEssence: 5800,
    rewardExp: 5200,
    dropMaterial: 'lightning',
    colorHex: '#eab308',
    mechanicSummaryVi:
      '3 giai đoạn cơ chế kép: Trụ Sét Liên Kết (Volt Pylons) + Xoáy Bão Giật + Sấm Phán Xét.',
    phases: [
      {
        name: 'Giai Đoạn I · Điện Trường Siêu Áp',
        hpThreshold: 1.0,
        damageMult: 1.05,
        defMult: 1.0,
        attackInterval: 2.15,
        specialMechanic: 'chain_pylons',
        description: 'Đặt Trụ Sét phóng điện định kỳ; phá trụ để cắt nguồn khuếch đại.',
      },
      {
        name: 'Giai Đoạn II · Cuồng Phong Lôi Đình',
        hpThreshold: 0.65,
        damageMult: 1.32,
        defMult: 1.08,
        attackInterval: 1.8,
        specialMechanic: 'gale_push',
        description: 'Kết hợp sóng gió đẩy lùi cùng vòng sét đánh theo vị trí Pháp Sư.',
      },
      {
        name: 'Giai Đoạn III · Quá Tải Thiên Lôi',
        hpThreshold: 0.3,
        damageMult: 1.62,
        defMult: 0.9,
        attackInterval: 1.5,
        specialMechanic: 'overload_tri',
        description: 'Liên hoàn sét toàn sàn; phản ứng Tam Nguyên làm vỡ giáp cực mạnh.',
      },
    ],
  },
  {
    id: 'pinnacle_chaos_prime',
    baseBossId: 'boss_chaos_prime',
    nameVi: 'Chaos Prime Tuyệt Đối',
    titleVi: 'Thực Thể Hỗn Mang Nguyên Thủy',
    trophyTitleVi: 'Kẻ Chinh Phục Hỗn Mang',
    element: 'dark',
    areaId: 'chaos_rift',
    archetype: 'monolith',
    recommendedLevel: 60,
    unlockFloor: 20,
    maxHp: 2900000,
    attack: 670,
    def: 215,
    enrageTime: 36,
    enragePulseDamageMult: 3.25,
    guaranteedUniquePowerId: 'tri_catalyst',
    guaranteedSlot: 'core',
    rewardAstralShards: 24,
    rewardEssence: 7600,
    rewardExp: 6800,
    dropMaterial: 'dark',
    colorHex: '#c084fc',
    mechanicSummaryVi:
      '3 giai đoạn Hỗn Mang Kép: Luân Chuyển Nguyên Tố + Vòng An Toàn + Lõi Hư Không.',
    phases: [
      {
        name: 'Giai Đoạn I · Mảnh Vỡ Thực Tại',
        hpThreshold: 1.0,
        damageMult: 1.1,
        defMult: 1.05,
        attackInterval: 2.1,
        specialMechanic: 'chaos_shift',
        description: 'Liên tục đảo nguyên tố kháng cự và gieo vùng Hư Không.',
      },
      {
        name: 'Giai Đoạn II · Nhật Thực Phán Xét',
        hpThreshold: 0.65,
        damageMult: 1.38,
        defMult: 1.12,
        attackInterval: 1.75,
        specialMechanic: 'eclipse_curse',
        description: 'Tạo Vòng An Toàn và Lõi Hư Không song song; đứng sai vùng nhận sát thương lớn.',
      },
      {
        name: 'Giai Đoạn III · Hỗn Mang Tuyệt Diệt',
        hpThreshold: 0.3,
        damageMult: 1.68,
        defMult: 0.92,
        attackInterval: 1.45,
        specialMechanic: 'overload_tri',
        description: 'Bão Hỗn Mang toàn đấu trường. Chỉ Tam Nguyên & Phá Thế mới dập tắt được.',
      },
    ],
  },
];

export const PINNACLE_BOSS_MAP: Record<PinnacleBossId, PinnacleBossDef> = Object.fromEntries(
  PINNACLE_BOSSES.map((b) => [b.id, b]),
) as Record<PinnacleBossId, PinnacleBossDef>;

export function isPinnacleUnlocked(level: number, highestTowerFloor: number): boolean {
  return level >= PINNACLE_UNLOCK_LEVEL || highestTowerFloor >= PINNACLE_UNLOCK_TOWER_FLOOR;
}

// ============================================================================
// 4. SEEDED ENDLESS RIFT — 100% OFFLINE DETERMINISTIC (Doc 03 §2.3B)
// ============================================================================

export function getDailyRiftSeed(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `DAY-${y}${m}${d}`;
}

export function getWeeklyRiftSeed(date = new Date()): string {
  const copy = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = copy.getUTCDay() || 7;
  copy.setUTCDate(copy.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(copy.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((copy.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `WK-${copy.getUTCFullYear()}W${String(weekNo).padStart(2, '0')}`;
}

/** Deterministic FNV-1a 32-bit hash turning any seed string into a stable positive integer. */
export function hashRiftSeed(seedCode: string): number {
  const clean = seedCode.trim().toUpperCase() || 'DEFAULT';
  let h = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    h ^= clean.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 900000 + 1000;
}

/**
 * Merges a new Seeded Rift attempt into local personal bests without EVER
 * overwriting a higher floor, faster clear time, or higher reaction combo with a worse one.
 */
export function mergeRiftRecord(
  existing: RiftRecord | undefined,
  candidate: RiftRecord,
): RiftRecord {
  if (!existing) return { ...candidate };

  const bestFloor = Math.max(existing.bestFloor, candidate.bestFloor);
  const highestReactionCombo = Math.max(
    existing.highestReactionCombo,
    candidate.highestReactionCombo,
  );

  // Fastest clear time applies to best floor tier (or overall fastest valid > 0 clear)
  let fastestClearSec = existing.fastestClearSec;
  if (candidate.bestFloor > existing.bestFloor && candidate.fastestClearSec > 0) {
    fastestClearSec = candidate.fastestClearSec;
  } else if (
    candidate.bestFloor === existing.bestFloor &&
    candidate.fastestClearSec > 0 &&
    (existing.fastestClearSec <= 0 || candidate.fastestClearSec < existing.fastestClearSec)
  ) {
    fastestClearSec = candidate.fastestClearSec;
  } else if (existing.fastestClearSec <= 0 && candidate.fastestClearSec > 0) {
    fastestClearSec = candidate.fastestClearSec;
  }

  const improved =
    candidate.bestFloor > existing.bestFloor ||
    (candidate.bestFloor === existing.bestFloor &&
      candidate.fastestClearSec > 0 &&
      candidate.fastestClearSec < existing.fastestClearSec) ||
    candidate.highestReactionCombo > existing.highestReactionCombo;

  return {
    seedCode: existing.seedCode,
    mode: existing.mode,
    bestFloor,
    fastestClearSec,
    highestReactionCombo,
    updatedAt: improved ? candidate.updatedAt : existing.updatedAt,
    buildSnapshot:
      candidate.bestFloor >= existing.bestFloor ? candidate.buildSnapshot : existing.buildSnapshot,
  };
}

// ============================================================================
// 5. ACTIVE x IDLE BIDIRECTIONAL SYNERGY (Doc 03 §2.4)
// ============================================================================

export const MAX_CLEAR_SPEED_IDLE_BONUS = 0.25;
export const MAX_RESTED_INSIGHT_SECONDS = 30 * 60; // 30 minutes cap
export const RESTED_INSIGHT_EXP_BONUS = 0.25; // +25% EXP
export const RESTED_INSIGHT_RUNE_BONUS = 0.15; // +15% Rune drop rate

export const DEFAULT_CLEAR_SPEED_SNAPSHOT: ClearSpeedSnapshot = {
  bestClearDps: 0,
  fastestBossSec: 0,
  fastestFloorSec: 0,
  idleBonusRatio: 0,
};

export const DEFAULT_RESTED_INSIGHT: RestedInsightState = {
  remainingSeconds: 0,
  maxSeconds: MAX_RESTED_INSIGHT_SECONDS,
  expBonus: RESTED_INSIGHT_EXP_BONUS,
  runeDropBonus: RESTED_INSIGHT_RUNE_BONUS,
};

/**
 * Converts recorded Active Clear DPS into an Idle output bonus, smoothly scaling
 * up to MAX_CLEAR_SPEED_IDLE_BONUS.
 */
export function computeClearSpeedIdleBonus(bestClearDps: number): number {
  if (!Number.isFinite(bestClearDps) || bestClearDps <= 0) return 0;
  const normalized = Math.log10(1 + bestClearDps / 55) / Math.log10(1 + 2400 / 55);
  const ratio = Math.min(MAX_CLEAR_SPEED_IDLE_BONUS, Math.max(0, normalized * MAX_CLEAR_SPEED_IDLE_BONUS));
  return Number(ratio.toFixed(3));
}

export function getClearSpeedIdleBonus(snapshot?: ClearSpeedSnapshot): number {
  const saved = snapshot?.idleBonusRatio;
  return typeof saved === 'number' && Number.isFinite(saved) && saved > 0
    ? Math.min(MAX_CLEAR_SPEED_IDLE_BONUS, saved)
    : computeClearSpeedIdleBonus(snapshot?.bestClearDps ?? 0);
}

export function updateClearSpeedSnapshot(
  prev: ClearSpeedSnapshot | undefined,
  runDps: number,
  clearSeconds: number,
  kind: 'boss' | 'floor',
): ClearSpeedSnapshot {
  const base = prev ?? DEFAULT_CLEAR_SPEED_SNAPSHOT;
  const safeDps = Math.max(0, Math.round(runDps));
  const bestClearDps = Math.max(base.bestClearDps, safeDps);
  const fastestBossSec =
    kind === 'boss' && clearSeconds > 0
      ? base.fastestBossSec > 0
        ? Math.min(base.fastestBossSec, clearSeconds)
        : clearSeconds
      : base.fastestBossSec;
  const fastestFloorSec =
    kind === 'floor' && clearSeconds > 0
      ? base.fastestFloorSec > 0
        ? Math.min(base.fastestFloorSec, clearSeconds)
        : clearSeconds
      : base.fastestFloorSec;

  return {
    bestClearDps,
    fastestBossSec: Number(fastestBossSec.toFixed(1)),
    fastestFloorSec: Number(fastestFloorSec.toFixed(1)),
    idleBonusRatio: computeClearSpeedIdleBonus(bestClearDps),
  };
}

/**
 * Converts offline time beyond the 8-hour cap into Rested Insight seconds (active combat buff).
 * Conversion rate: 15% of overflow seconds (e.g. 2h overflow -> ~18 min, 3.5h+ overflow -> 30 min cap).
 */
export function computeRestedInsightFromOverflow(
  rawElapsedSeconds: number,
  capSeconds: number,
): number {
  const overflow = Math.max(0, rawElapsedSeconds - capSeconds);
  if (overflow <= 0) return 0;
  return Math.min(MAX_RESTED_INSIGHT_SECONDS, Math.floor(overflow * 0.15));
}

export function addRestedInsightSeconds(
  prev: RestedInsightState | undefined,
  addedSeconds: number,
): RestedInsightState {
  const base = prev ?? DEFAULT_RESTED_INSIGHT;
  const nextRemaining = Math.min(
    MAX_RESTED_INSIGHT_SECONDS,
    Math.max(0, Math.floor((base.remainingSeconds ?? 0) + Math.max(0, addedSeconds))),
  );
  return {
    remainingSeconds: nextRemaining,
    maxSeconds: MAX_RESTED_INSIGHT_SECONDS,
    expBonus: RESTED_INSIGHT_EXP_BONUS,
    runeDropBonus: RESTED_INSIGHT_RUNE_BONUS,
  };
}

export const DUNGEON_CONTRACT_TEMPLATES: Record<
  DungeonContractKind,
  { titleVi: string; descriptionVi: string; colorHex: string }
> = {
  cursed_chest: {
    titleVi: 'Khế Ước: Rương Nguyền Rủa',
    descriptionVi: 'Đảm bảo xuất hiện Rương Nguyền Rủa ở tầng Tháp kế tiếp (thưởng Sử Thi+ & Cổ Ngữ).',
    colorHex: '#f59e0b',
  },
  secret_rift: {
    titleVi: 'Khế Ước: Khe Nứt Bí Mật',
    descriptionVi: 'Đảm bảo mở Khe Nứt Bí Mật chứa Arcane Mimic ở tầng Tháp kế tiếp.',
    colorHex: '#c084fc',
  },
  pinnacle_key: {
    titleVi: 'Khế Ước: Chìa Khóa Thủ Hộ',
    descriptionVi: 'Trùm Tầng Tháp kế tiếp chắc chắn rơi 1 Chìa Khóa Thủ Hộ Giác Tỉnh.',
    colorHex: '#38bdf8',
  },
};

export function createDungeonContract(
  kind: DungeonContractKind,
  rng: SeededRandom,
  createdAt = Date.now(),
): DungeonContract {
  const tpl = DUNGEON_CONTRACT_TEMPLATES[kind];
  return {
    id: `contract_${kind}_${rng.int(10000, 99999)}`,
    kind,
    titleVi: tpl.titleVi,
    descriptionVi: tpl.descriptionVi,
    colorHex: tpl.colorHex,
    createdAt,
  };
}

export function rollExpeditionContract(
  rng: SeededRandom,
  recommendedLevel: number,
  createdAt = Date.now(),
): DungeonContract {
  const roll = rng.next();
  let kind: DungeonContractKind = 'cursed_chest';
  if (recommendedLevel >= 20 && roll < 0.34) {
    kind = 'pinnacle_key';
  } else if (roll < 0.67) {
    kind = 'secret_rift';
  } else {
    kind = 'cursed_chest';
  }
  return createDungeonContract(kind, rng, createdAt);
}
