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
import { SPELL_MAP } from '../content/spells';
import { sanitizeRiftModifiers } from '../content/pveUpgrades';
import { TALENT_NODE_MAP } from '../content/talents';
import { ElementId, SaveGame } from '../core/types';
import { ensureUnlockedSlotsEquipped, getStarterPath } from '../sim/characterStats';
import { MAX_ENHANCE_LEVEL } from '../sim/crafting';
import { sanitizeAscension, sanitizeFamiliar, sanitizeSlotRunes, sanitizeSpellEvolutions } from '../sim/progression';
import { createDefaultBreakthroughCores, createDefaultSpellTomes } from '../sim/talentTree';

export const CURRENT_SAVE_VERSION = 4;
const IDB_NAME = 'elemental_saga_db';
const IDB_STORE = 'saves';
const IDB_KEY = 'primary_save';
const IDB_BACKUP_KEY = 'migration_backup';
const IDB_PRE_IMPORT_KEY = 'pre_import_backup';
const IDB_CORRUPT_KEY = 'corrupt_backup';
const LS_FALLBACK_KEY = 'elemental_saga_save_v2';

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
      relics: {
        relic_prism_heart: 1,
      },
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

export function validateSaveGame(data: unknown): data is SaveGame {
  if (!data || typeof data !== 'object') return false;
  const s = data as Partial<SaveGame>;
  return Boolean(
    s.metadata &&
      typeof s.metadata.saveVersion === 'number' &&
      s.player &&
      typeof s.player.level === 'number' &&
      s.magic &&
      Array.isArray(s.magic.equippedSpells) &&
      s.inventory &&
      Array.isArray(s.inventory.items) &&
      s.progression &&
      Array.isArray(s.progression.unlockedAreas),
  );
}

/**
 * Strict content validation for imported saves (GDD §13.4): rejects negative values,
 * duplicate item IDs, dangling equipment references and unknown spells.
 * Returns a player-readable error, or null when the save is acceptable.
 */
export function findSaveIntegrityError(save: SaveGame): string | null {
  const p = save.player;
  if (!Number.isFinite(p.level) || p.level < 1 || p.level > 100) {
    return 'Cấp độ nhân vật không hợp lệ (phải từ 1 đến 100).';
  }
  for (const [label, value] of [
    ['EXP', p.exp],
    ['Tinh Hoa', p.essence],
    ['Bụi Thánh Quang', p.holyDust],
    ['Mảnh Tinh Tú', p.astralShards],
  ] as const) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      return `Giá trị ${label} bị âm hoặc không hợp lệ.`;
    }
  }
  for (const [el, amount] of Object.entries(save.inventory.materials ?? {})) {
    if (typeof amount !== 'number' || amount < 0) return `Nguyên liệu ${el} bị âm.`;
  }
  for (const [el, amount] of Object.entries(save.inventory.breakthroughCores ?? {})) {
    if (typeof amount !== 'number' || amount < 0) return `Lõi đột phá ${el} bị âm.`;
  }
  for (const [tome, amount] of Object.entries(save.inventory.spellTomes ?? {})) {
    if (typeof amount !== 'number' || amount < 0) return `Cổ thư ${tome} bị âm.`;
  }
  for (const [runeId, amount] of Object.entries(save.inventory.runes ?? {})) {
    if (typeof amount !== 'number' || amount < 0) return `Cổ ngữ ${runeId} bị âm.`;
  }
  if (typeof save.inventory.runeHammers === 'number' && save.inventory.runeHammers < 0) {
    return 'Số lượng Búa Cổ Ngữ bị âm.';
  }
  if (typeof save.inventory.restoreStones === 'number' && save.inventory.restoreStones < 0) {
    return 'Số lượng Tinh Thạch Phục Hồi bị âm.';
  }
  if (typeof save.inventory.pinnacleKeys === 'number' && save.inventory.pinnacleKeys < 0) {
    return 'Số lượng Chìa Khóa Thủ Hộ bị âm.';
  }
  if (
    save.progression.restedInsight &&
    (typeof save.progression.restedInsight.remainingSeconds !== 'number' ||
      save.progression.restedInsight.remainingSeconds < 0)
  ) {
    return 'Thời gian Tĩnh Tâm bị âm hoặc không hợp lệ.';
  }

  const uids = new Set<string>();
  for (const item of save.inventory.items) {
    if (!item || typeof item.uid !== 'string') return 'Có vật phẩm thiếu mã định danh.';
    if (uids.has(item.uid)) return `Trùng mã vật phẩm: ${item.uid}.`;
    uids.add(item.uid);
    if (item.enhanceLevel < 0 || item.itemLevel < 1) return `Vật phẩm ${item.name} có chỉ số âm.`;
  }
  for (const uid of Object.values(save.inventory.equipped ?? {})) {
    if (uid && !uids.has(uid)) return 'Trang bị đang đeo không tồn tại trong túi đồ.';
  }

  if (save.magic.equippedSpells.length > 5) return 'Trang bị quá 5 phép.';
  for (const spellId of save.magic.equippedSpells) {
    if (!SPELL_MAP[spellId]) return `Phép không tồn tại: ${spellId}.`;
  }
  return null;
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
      updatedAt: Date.now(),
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

// One shared connection for the whole session (re-opened only if the browser closes it)
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onclose = () => {
          dbPromise = null;
        };
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });
  return dbPromise;
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export interface LoadSaveResult {
  save: SaveGame;
  isExisting: boolean;
  /** Primary save was unreadable but a backup copy was restored. */
  recoveredFromBackup?: boolean;
  /** Every stored copy was unreadable: the raw data the player can still export. Writes stay blocked. */
  corruptRaw?: unknown;
}

// While a corrupt save awaits the player's decision, nothing may overwrite it (GDD §13.5)
let writesBlocked = false;

function readLocalStorageSave(): unknown {
  if (typeof localStorage === 'undefined') return null;
  try {
    const str = localStorage.getItem(LS_FALLBACK_KEY);
    return str ? JSON.parse(str) : null;
  } catch {
    // Unparsable JSON: keep the raw string so the player can still export it
    return localStorage.getItem(LS_FALLBACK_KEY);
  }
}

export async function loadSaveGame(): Promise<LoadSaveResult> {
  const primary: unknown = (await idbGet<unknown>(IDB_KEY)) ?? readLocalStorageSave();
  if (!primary) {
    return { save: createInitialSave(), isExisting: false };
  }

  if (validateSaveGame(primary)) {
    if (primary.metadata.saveVersion < CURRENT_SAVE_VERSION) {
      await idbSet(IDB_BACKUP_KEY, primary);
      const migrated = migrateSaveGame(primary);
      await persistSaveGame(migrated);
      return { save: migrated, isExisting: true };
    }
    return { save: migrateSaveGame(primary), isExisting: true };
  }

  // Primary copy is damaged: try the migration backup, then the localStorage mirror
  const candidates: unknown[] = [await idbGet<unknown>(IDB_BACKUP_KEY), readLocalStorageSave()];
  for (const candidate of candidates) {
    if (validateSaveGame(candidate)) {
      await idbSet(IDB_CORRUPT_KEY, primary);
      const restored = migrateSaveGame(candidate);
      await persistSaveGame(restored);
      return { save: restored, isExisting: true, recoveredFromBackup: true };
    }
  }

  writesBlocked = true;
  return { save: createInitialSave(), isExisting: false, corruptRaw: primary };
}

/** Player chose to start over after a corrupt save: archive the broken data, then allow writes again. */
export async function archiveCorruptSaveAndUnblock(corruptRaw: unknown): Promise<void> {
  await idbSet(IDB_CORRUPT_KEY, corruptRaw);
  writesBlocked = false;
}

/** Keeps a copy of the current save before an import overwrites it (GDD §13.4). */
export async function backupBeforeImport(current: SaveGame): Promise<void> {
  await idbSet(IDB_PRE_IMPORT_KEY, current);
}

// Writes run strictly in call order so an older snapshot can never land after a newer one
let writeChain: Promise<void> = Promise.resolve();

export function persistSaveGame(save: SaveGame): Promise<void> {
  if (writesBlocked) return writeChain;
  writeChain = writeChain.then(() => writeSave(save));
  return writeChain;
}

async function writeSave(save: SaveGame): Promise<void> {
  const stamped: SaveGame = {
    ...save,
    metadata: {
      ...save.metadata,
      updatedAt: Date.now(),
    },
    idle: {
      ...save.idle,
      lastLogoutAt: Date.now(),
    },
  };
  await idbSet(IDB_KEY, stamped);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(stamped));
    } catch {
      // Ignore quota errors
    }
  }
}

export function exportSaveToJson(save: SaveGame): string {
  return JSON.stringify(save, null, 2);
}

export function parseImportedSave(jsonText: string): { save: SaveGame | null; error?: string } {
  try {
    const parsed = JSON.parse(jsonText);
    if (!validateSaveGame(parsed)) {
      return { save: null, error: 'Tệp lưu không đúng cấu trúc Elemental Saga.' };
    }
    const migrated = migrateSaveGame(parsed);
    const integrityError = findSaveIntegrityError(migrated);
    if (integrityError) {
      return { save: null, error: `Tệp lưu bị từ chối: ${integrityError}` };
    }
    return { save: migrated };
  } catch {
    return { save: null, error: 'Định dạng JSON không hợp lệ.' };
  }
}

export async function resetSaveGame(starterElement: ElementId = 'fire'): Promise<SaveGame> {
  const fresh = createInitialSave(Date.now(), starterElement);
  await persistSaveGame(fresh);
  return fresh;
}
