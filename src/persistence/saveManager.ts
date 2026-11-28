import { RARITY_META, STARTER_EQUIPMENT } from '../content/equipment';
import {
  DEFAULT_CLEAR_SPEED_SNAPSHOT,
  DEFAULT_RESTED_INSIGHT,
  DUNGEON_CONTRACT_TEMPLATES,
  MAX_RESTED_INSIGHT_SECONDS,
  RESTED_INSIGHT_EXP_BONUS,
  RESTED_INSIGHT_RUNE_BONUS,
  sanitizeActiveMutators,
} from '../content/endgame';
import {
  createDefaultSockets,
  DEFAULT_AUTO_SALVAGE_CONFIG,
  DEFAULT_LOOT_PITY_STATE,
  ELEMENTAL_RUNE_BY_ELEMENT,
  MAX_TEMPER_CHARGES,
} from '../content/itemization';
import { sanitizeRiftModifiers } from '../content/pveUpgrades';
import { TALENT_NODE_MAP } from '../content/talents';
import { ElementId, SaveGame } from '../core/types';
import { ensureUnlockedSlotsEquipped, getStarterPath } from '../sim/characterStats';
import { MAX_ENHANCE_LEVEL } from '../sim/crafting';
import { sanitizeAscension, sanitizeFamiliar, sanitizeMilestoneSpells, sanitizeSlotRunes, sanitizeSpellEvolutions, sanitizeSpellRanks } from '../sim/progression';
import { createDefaultBreakthroughCores, createDefaultSpellTomes } from '../sim/talentTree';
import {
  commitSaveStorage, matchesStoredSave, readSaveStorage, SAVE_CONFLICT, SAVE_UNAVAILABLE, withSaveAccess,
} from './saveStorage';
import type { SaveBackups, SaveStorage, SaveWriteResult } from './saveStorage';
import { checkSaveContents, isSaveRecord } from './saveValidation';

export const CURRENT_SAVE_VERSION = 4;

export function createInitialSave(nowMs = Date.now(), starterElement: ElementId = 'fire'): SaveGame {
  const starter = getStarterPath(starterElement);
  const starterRune = ELEMENTAL_RUNE_BY_ELEMENT[starter.element];
  return {
    metadata: {
      saveVersion: CURRENT_SAVE_VERSION,
      createdAt: nowMs,
      updatedAt: nowMs,
      playTimeSeconds: 0,
    },
    player: {
      name: 'Pháp Sư Khởi Nguyên',
      level: 1,
      exp: 0,
      essence: 280,
      holyDust: 5,
      astralShards: 0,
      starterElement: starter.element,
      ascension: null,
      familiar: sanitizeFamiliar(undefined, starter.element),
      attributes: {
        int: 0,
        vit: 0,
        wis: 0,
        agi: 0,
      },
      talents: {},
      unlockedTalentNodes: [],
      activeBuildIndex: 0,
      savedBuilds: [
        {
          name: `Khởi Nguyên ${starter.title}`,
          equippedSpells: [...starter.equippedSpells],
          strategy: 'reaction_first',
          equippedAspects: { ...starter.equippedAspects },
        },
        {
          name: 'Bùng Nổ Lôi Hỏa',
          equippedSpells: ['fire_basic', 'lightning_basic', 'wind_basic', 'fire_mid', 'earth_basic'],
          strategy: 'max_dps',
          equippedAspects: { fire: 'asp_fire_detonate', lightning: 'asp_lightning_arc', wind: 'asp_wind_swirl' },
        },
        {
          name: 'Phòng Ngự Băng Thổ',
          equippedSpells: ['water_basic', 'ice_basic', 'earth_basic', 'water_mid', 'light_basic'],
          strategy: 'survival',
          equippedAspects: { water: 'asp_water_aegis', ice: 'asp_ice_permafrost', earth: 'asp_earth_bastion' },
        },
        {
          name: 'Tiết Kiệm Linh Lực',
          equippedSpells: ['water_basic', 'wind_basic', 'nature_basic', 'fire_basic', 'light_basic'],
          strategy: 'mana_efficient',
          equippedAspects: { water: 'asp_water_tide', wind: 'asp_wind_zephyr', nature: 'asp_nature_sustain' },
        },
        {
          name: 'Phá Giáp Vệ Thần',
          equippedSpells: ['earth_basic', 'ice_basic', 'lightning_basic', 'fire_mid', 'dark_basic'],
          strategy: 'boss_break',
          equippedAspects: { earth: 'asp_earth_shatter', ice: 'asp_ice_brittle', dark: 'asp_dark_eclipse' },
        },
      ],
    },
    progression: {
      unlockedAreas: ['origin_plains'],
      defeatedBosses: {},
      clearedDungeons: {},
      bestSurvivalWave: 0,
      highestTowerFloor: 1,
      totalMonstersSlain: 0,
      completedQuests: [],
      claimedQuests: [],
      claimedAchievements: [],
      questProgress: {},
      totalReactionsTriggered: 0,
      totalEnhances: 0,
      totalDismantles: 0,
      pityCounters: { ...DEFAULT_LOOT_PITY_STATE },
      activeTowerMutators: [],
      activeRiftModifiers: [],
      selectedContractId: null,
      pinnacleTrophies: {},
      riftRecords: {},
      clearSpeed: { ...DEFAULT_CLEAR_SPEED_SNAPSHOT },
      restedInsight: { ...DEFAULT_RESTED_INSIGHT },
    },
    magic: {
      learnedSpells: [...starter.learnedSpells],
      equippedSpells: [...starter.equippedSpells],
      slotRunes: sanitizeSlotRunes(undefined),
      spellEvolutions: {},
      milestoneSpells: {},
      spellMastery: Object.fromEntries(
        starter.learnedSpells.map((id) => [id, { level: 1, exp: 0 }]),
      ),
      equippedAspects: { ...starter.equippedAspects },
      discoveredReactions: [...starter.discoveredReactions],
      savedExperiments: [],
    },
    inventory: {
      equipped: {
        staff: 'eq_starter_staff',
        robe: 'eq_starter_robe',
        ring: 'eq_starter_ring',
        core: 'eq_starter_core',
      },
      items: STARTER_EQUIPMENT.map((item) => ({
        ...item,
        affixes: item.affixes.map((a) => ({ ...a })),
        sockets: item.sockets ? [...item.sockets] : createDefaultSockets(item.rarity),
      })),
      relics: {},
      materials: {
        fire: starter.element === 'fire' ? 10 : 5,
        water: starter.element === 'water' ? 10 : 5,
        ice: starter.element === 'water' ? 8 : 4,
        lightning: starter.element === 'lightning' ? 10 : 5,
        wind: starter.element === 'lightning' ? 8 : 4,
        earth: 4,
        nature: 4,
        light: 2,
        dark: 2,
      },
      breakthroughCores: createDefaultBreakthroughCores(starter.element),
      spellTomes: createDefaultSpellTomes(),
      runes: {
        [starterRune]: 1,
        rune_wind: starterRune === 'rune_wind' ? 2 : 1,
        rune_breaker: 1,
      },
      runeHammers: 1,
      restoreStones: 1,
      pinnacleKeys: 0,
      dungeonContracts: [
        {
          id: 'contract_starter_cursed_chest',
          kind: 'cursed_chest',
          titleVi: DUNGEON_CONTRACT_TEMPLATES.cursed_chest.titleVi,
          descriptionVi: DUNGEON_CONTRACT_TEMPLATES.cursed_chest.descriptionVi,
          colorHex: DUNGEON_CONTRACT_TEMPLATES.cursed_chest.colorHex,
          createdAt: nowMs,
        },
      ],
    },
    idle: {
      activity: 'expedition',
      targetAreaId: 'origin_plains',
      targetBossId: 'boss_aetherion',
      lastLogoutAt: nowMs,
    },
    settings: {
      hudScale: 'normal',
      showReactionHints: true,
      autoHideJoystickOnKeyboard: true,
      showAllSystems: false,
      animationQuality: 'balanced',
      muted: false,
      sfxVolume: 0.85,
      screenShake: true,
      autoStrategy: 'reaction_first',
      autoBattleEnabled: false,
      autoSalvage: { ...DEFAULT_AUTO_SALVAGE_CONFIG },
    },
  };
}

interface SaveInspection {
  save: SaveGame | null;
  error?: string;
  future?: boolean;
}

function inspectSave(value: unknown): SaveInspection {
  if (!isSaveRecord(value) || !isSaveRecord(value.metadata)) {
    return { save: null, error: 'Tệp lưu không đúng cấu trúc Elemental Saga.' };
  }
  const version = value.metadata.saveVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 2) {
    return { save: null, error: 'Phiên bản bản lưu không hợp lệ hoặc không được hỗ trợ.' };
  }
  if (version > CURRENT_SAVE_VERSION) {
    return {
      save: null,
      error: 'Bản lưu được tạo bằng phiên bản game mới hơn. Hãy mở bằng phiên bản tương thích.',
      future: true,
    };
  }
  const rawError = checkSaveContents(value, false, version === CURRENT_SAVE_VERSION);
  if (rawError) return { save: null, error: rawError };
  try {
    const save = migrateSaveGame(value as unknown as SaveGame);
    const error = findSaveIntegrityError(save);
    return error ? { save: null, error } : { save };
  } catch {
    return { save: null, error: 'Không thể đọc các trường trong bản lưu.' };
  }
}

export function findSaveIntegrityError(save: SaveGame): string | null {
  return checkSaveContents(save as unknown as Record<string, unknown>, true);
}


export function migrateSaveGame(raw: SaveGame): SaveGame {
  const base = createInitialSave(raw.metadata?.createdAt ?? Date.now(), raw.player?.starterElement ?? 'fire');
  const existingBuilds = raw.player?.savedBuilds ?? [];
  const mergedBuilds =
    existingBuilds.length >= 5
      ? existingBuilds
      : [...existingBuilds, ...base.player.savedBuilds.slice(existingBuilds.length)];

  // Migrate legacy combined eclipse_sanctum unlock to split light_sanctuary + dark_realm
  const migratedAreas = (raw.progression?.unlockedAreas ?? base.progression.unlockedAreas).flatMap(
    (id) => (id === 'eclipse_sanctum' ? ['light_sanctuary', 'dark_realm'] : [id]),
  );

  const playerLevel = Math.max(1, raw.player?.level ?? base.player.level);
  const learnedSpells = raw.magic?.learnedSpells?.length
    ? raw.magic.learnedSpells
    : base.magic.learnedSpells;
  const equippedSpells = ensureUnlockedSlotsEquipped(
    raw.magic?.equippedSpells ?? base.magic.equippedSpells,
    learnedSpells,
    playerLevel,
  );

  // Strip obsolete v3 flat talent keys so existing players get all Talent Points refunded for the new 5-tier trees
  const sanitizedTalents: Record<string, number> = {};
  for (const [tid, rank] of Object.entries(raw.player?.talents ?? {})) {
    if (TALENT_NODE_MAP[tid] && typeof rank === 'number' && rank > 0) {
      sanitizedTalents[tid] = Math.min(TALENT_NODE_MAP[tid].maxRank, Math.floor(rank));
    }
  }
  const sanitizedUnlockedNodes = (raw.player?.unlockedTalentNodes ?? []).filter(
    (id) => Boolean(TALENT_NODE_MAP[id]),
  );

  return {
    ...base,
    ...raw,
    metadata: {
      ...base.metadata,
      ...raw.metadata,
      saveVersion: CURRENT_SAVE_VERSION,
    },
    player: {
      ...base.player,
      ...raw.player,
      level: playerLevel,
      starterElement: raw.player?.starterElement ?? base.player.starterElement,
      ascension: sanitizeAscension(raw.player?.ascension, playerLevel),
      familiar: sanitizeFamiliar(raw.player?.familiar, base.player.starterElement),
      attributes: {
        int: raw.player?.attributes?.int ?? base.player.attributes.int,
        vit: raw.player?.attributes?.vit ?? base.player.attributes.vit,
        wis: raw.player?.attributes?.wis ?? base.player.attributes.wis,
        agi: raw.player?.attributes?.agi ?? base.player.attributes.agi,
      },
      talents: sanitizedTalents,
      unlockedTalentNodes: sanitizedUnlockedNodes,
      savedBuilds: mergedBuilds,
    },
    progression: {
      ...base.progression,
      ...raw.progression,
      unlockedAreas: Array.from(new Set(migratedAreas)),
      highestTowerFloor: Math.max(1, raw.progression?.highestTowerFloor ?? 1),
      totalMonstersSlain: Math.max(0, raw.progression?.totalMonstersSlain ?? 0),
      claimedAchievements: raw.progression?.claimedAchievements ?? [],
      totalDismantles: raw.progression?.totalDismantles ?? 0,
      pityCounters: {
        legendaryMisses: Math.max(0, raw.progression?.pityCounters?.legendaryMisses ?? 0),
        mythicMisses: Math.max(0, raw.progression?.pityCounters?.mythicMisses ?? 0),
      },
      activeTowerMutators: sanitizeActiveMutators(raw.progression?.activeTowerMutators),
      activeRiftModifiers: sanitizeRiftModifiers(raw.progression?.activeRiftModifiers),
      selectedContractId: raw.progression?.selectedContractId ?? null,
      pinnacleTrophies: { ...(raw.progression?.pinnacleTrophies ?? {}) },
      riftRecords: { ...(raw.progression?.riftRecords ?? {}) },
      clearSpeed: {
        ...DEFAULT_CLEAR_SPEED_SNAPSHOT,
        ...(raw.progression?.clearSpeed ?? {}),
      },
      restedInsight: {
        remainingSeconds: Math.min(
          MAX_RESTED_INSIGHT_SECONDS,
          Math.max(0, Math.floor(raw.progression?.restedInsight?.remainingSeconds ?? 0)),
        ),
        maxSeconds: MAX_RESTED_INSIGHT_SECONDS,
        expBonus: RESTED_INSIGHT_EXP_BONUS,
        runeDropBonus: RESTED_INSIGHT_RUNE_BONUS,
      },
    },
    magic: {
      ...base.magic,
      ...raw.magic,
      learnedSpells,
      equippedSpells,
      equippedAspects: raw.magic?.equippedAspects ?? base.magic.equippedAspects,
      slotRunes: sanitizeSlotRunes(raw.magic?.slotRunes),
      spellEvolutions: sanitizeSpellEvolutions({ ...base.magic, ...raw.magic, learnedSpells }),
      spellRanks: sanitizeSpellRanks({ ...base.magic, ...raw.magic, learnedSpells }),
      milestoneSpells: sanitizeMilestoneSpells({ ...base.magic, ...raw.magic, learnedSpells }),
      savedExperiments: raw.magic?.savedExperiments ?? [],
    },
    inventory: {
      ...base.inventory,
      ...raw.inventory,
      materials: { ...base.inventory.materials, ...(raw.inventory?.materials ?? {}) },
      breakthroughCores: {
        ...base.inventory.breakthroughCores!,
        ...(raw.inventory?.breakthroughCores ?? {}),
      },
      spellTomes: {
        ...base.inventory.spellTomes!,
        ...(raw.inventory?.spellTomes ?? {}),
      },
      runes: {
        ...(raw.inventory?.runes ?? base.inventory.runes),
      },
      runeHammers: Math.max(0, raw.inventory?.runeHammers ?? base.inventory.runeHammers ?? 1),
      restoreStones: Math.max(0, raw.inventory?.restoreStones ?? base.inventory.restoreStones ?? 1),
      pinnacleKeys: Math.max(0, raw.inventory?.pinnacleKeys ?? 0),
      dungeonContracts: Array.isArray(raw.inventory?.dungeonContracts)
        ? raw.inventory.dungeonContracts
        : base.inventory.dungeonContracts ?? [],
      // Enhancement cap lowered from +20 to +15 (GDD §8.4) + hydrate Doc 02 sockets & temper charges
      items: (raw.inventory?.items ?? base.inventory.items).map((item) => {
        const clampedEnhance = Math.min(MAX_ENHANCE_LEVEL, item.enhanceLevel);
        const sockets = item.sockets ? [...item.sockets] : createDefaultSockets(item.rarity);
        const temperCharges =
          typeof item.temperCharges === 'number'
            ? item.temperCharges
            : RARITY_META[item.rarity].order >= 2 && !item.temperRestored
              ? MAX_TEMPER_CHARGES
              : 0;
        return {
          ...item,
          enhanceLevel: clampedEnhance,
          sockets,
          temperCharges,
        };
      }),
    },
    idle: { ...base.idle, ...raw.idle },
    settings: {
      ...base.settings,
      ...raw.settings,
      sfxVolume: raw.settings?.sfxVolume ?? 0.85,
      screenShake: raw.settings?.screenShake ?? true,
      hudScale: raw.settings?.hudScale === 'compact' || raw.settings?.hudScale === 'large'
        ? raw.settings.hudScale : 'normal',
      showReactionHints: raw.settings?.showReactionHints !== false,
      autoHideJoystickOnKeyboard: raw.settings?.autoHideJoystickOnKeyboard !== false,
      showAllSystems: raw.settings?.showAllSystems === true,
      autoSalvage: {
        ...DEFAULT_AUTO_SALVAGE_CONFIG,
        ...(raw.settings?.autoSalvage ?? {}),
        keepPreferredSets: raw.settings?.autoSalvage?.keepPreferredSets ?? [],
      },
    },
  };
}

export interface LoadSaveResult<T> {
  save: SaveGame;
  isExisting: boolean;
  recoveredFromBackup?: boolean;
  report?: T;
  error?: string;
  blocked?: { raw: unknown; reason: string; canReset: boolean };
}

type OfflineClaim<T> = (save: SaveGame, now: number) => { save: SaveGame; report: T } | null;

let observedPrimary: unknown;
let blocked: LoadSaveResult<unknown>['blocked'];
let replaceGeneration = 0;
let offlineClaimPending = false;

function copiesInRecoveryOrder(storage: SaveStorage) {
  return [
    storage.usesMirror ? storage.database?.primary : storage.local?.primary,
    storage.copies.previous,
    storage.copies.migration,
  ];
}

async function readAndRecover<T>(claim?: OfflineClaim<T>): Promise<LoadSaveResult<T>> {
  const storage = await readSaveStorage();
  const primary = storage.primary;
  observedPrimary = primary;
  blocked = undefined;
  offlineClaimPending = false;

  let inspected = inspectSave(primary);
  const backups: SaveBackups = {};
  let recoveredFromBackup = false;
  if (!inspected.save && !inspected.future) {
    for (const copy of copiesInRecoveryOrder(storage)) {
      const candidate = inspectSave(copy);
      if (candidate.save) {
        inspected = candidate;
        recoveredFromBackup = true;
        if (primary !== undefined) backups.corrupt = primary;
        break;
      }
    }
  }

  if (!inspected.save) {
    if (primary === undefined) {
      return {
        save: createInitialSave(),
        isExisting: false,
        error: !storage.database && !storage.local ? SAVE_UNAVAILABLE : undefined,
      };
    }
    blocked = { raw: primary, reason: inspected.error!, canReset: !inspected.future };
    return { save: createInitialSave(), isExisting: false, blocked };
  }
  if (!recoveredFromBackup && (primary as SaveGame).metadata.saveVersion < CURRENT_SAVE_VERSION) {
    backups.migration = primary;
  }

  const now = Date.now();
  const applied = claim?.(inspected.save, now);
  if (applied || recoveredFromBackup || backups.migration !== undefined) {
    const next = applied ? { ...applied.save, idle: { ...applied.save.idle, lastLogoutAt: now } } : inspected.save;
    const committed = await commitSaveStorage(storage, next, backups);
    if (!committed.save) {
      offlineClaimPending = Boolean(applied);
      if (recoveredFromBackup) {
        blocked = { raw: primary ?? inspected.save, reason: committed.error, canReset: false };
        return { save: createInitialSave(), isExisting: false, error: committed.error, blocked };
      }
      return { save: inspected.save, isExisting: true, error: committed.error };
    }
    observedPrimary = committed.save;
    return { save: committed.save, isExisting: true, recoveredFromBackup, report: applied?.report };
  }
  return { save: inspected.save, isExisting: true };
}

export function loadSaveGame<T>(claim?: OfflineClaim<T>): Promise<LoadSaveResult<T>> {
  return withSaveAccess(async () => {
    const result = await readAndRecover(claim);
    // An IndexedDB compare-and-write can lose a race on browsers without Web Locks.
    return result.error === SAVE_CONFLICT ? readAndRecover(claim) : result;
  }).catch(() => ({ save: createInitialSave(), isExisting: false, error: SAVE_UNAVAILABLE }));
}

function setLogoutTime(save: SaveGame): SaveGame {
  return { ...save, idle: { ...save.idle, lastLogoutAt: Date.now() } };
}

export function persistSaveGame(save: SaveGame): Promise<SaveWriteResult | null> {
  const generation = replaceGeneration;
  return withSaveAccess(async () => {
    if (generation !== replaceGeneration) return null;
    if (blocked) return { error: blocked.reason };
    const storage = await readSaveStorage();
    if (!storage.database && !storage.local) return { error: SAVE_UNAVAILABLE };
    if (!matchesStoredSave(storage, observedPrimary)) return { error: SAVE_CONFLICT };
    const result = await commitSaveStorage(storage, offlineClaimPending ? save : setLogoutTime(save));
    if (result.save) observedPrimary = result.save;
    return result;
  }).catch(() => ({ error: SAVE_UNAVAILABLE }));
}

export function exportSaveToJson(save: SaveGame): string {
  return JSON.stringify(save, null, 2);
}

export function parseImportedSave(jsonText: string): SaveInspection {
  try {
    return inspectSave(JSON.parse(jsonText));
  } catch {
    return { save: null, error: 'Định dạng JSON không hợp lệ.' };
  }
}

type ReplaceSave = (storage: SaveStorage) =>
  { save: SaveGame; backups?: SaveBackups } | { error: string; save?: never };

function replaceStoredSave(replace: ReplaceSave, recover = false): Promise<SaveWriteResult> {
  return withSaveAccess(async () => {
    if (blocked && (!recover || !blocked.canReset)) return { error: blocked.reason };
    const storage = await readSaveStorage();
    if (!storage.database && !storage.local) return { error: SAVE_UNAVAILABLE };
    if (!matchesStoredSave(storage, observedPrimary)) return { error: SAVE_CONFLICT };
    const next = replace(storage);
    if (!next.save) return { error: next.error };
    const result = await commitSaveStorage(storage, setLogoutTime(next.save), next.backups);
    if (result.save) {
      observedPrimary = result.save;
      blocked = undefined;
      offlineClaimPending = false;
      replaceGeneration += 1;
    }
    return result;
  }).catch(() => ({ error: SAVE_UNAVAILABLE }));
}

export function importSaveGame(text: string, current: SaveGame): Promise<SaveWriteResult> {
  const parsed = parseImportedSave(text);
  if (!parsed.save) return Promise.resolve({ error: parsed.error! });
  const save = parsed.save;
  return replaceStoredSave(() => ({ save, backups: { previous: current } }));
}

export function restorePreviousSave(current: SaveGame): Promise<SaveWriteResult> {
  return replaceStoredSave((storage) => {
    const { save } = inspectSave(storage.copies.previous);
    return save ? { save, backups: { previous: current } }
      : { error: 'Chưa có bản sao hợp lệ trước lần nhập hoặc khôi phục để nạp lại.' };
  });
}

export function resetSaveGame(starterElement: ElementId = 'fire'): Promise<SaveWriteResult> {
  return replaceStoredSave((storage) => ({
    save: createInitialSave(Date.now(), starterElement),
    backups: blocked ? { corrupt: storage.primary } : undefined,
  }), true);
}
