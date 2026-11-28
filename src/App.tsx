import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BOSS_VICTORY_PRESENTATION_MS } from './content/bossAssets';
import { soundEngine } from './audio/soundEngine';
import { AREA_MAP, AREAS, BOSSES } from './content/areas';
import { ASPECT_MAP } from './content/aspects';
import { ELEMENTS } from './content/elements';
import { findReactionByElements } from './content/reactions';
import { SPELL_MAP } from './content/spells';
import { ACHIEVEMENTS, QUESTS } from './content/talents';
import { SeededRandom } from './core/random';
import { RARITY_META } from './content/equipment';
import { sanitizeRiftModifiers } from './content/pveUpgrades';
import {
  DEFAULT_RESTED_INSIGHT,
  MAX_ACTIVE_MUTATORS,
  PINNACLE_BOSS_MAP,
  addRestedInsightSeconds,
  mergeRiftRecord,
  sanitizeActiveMutators,
  updateClearSpeedSnapshot,
} from './content/endgame';
import {
  ActiveSceneMode,
  AnimationQuality,
  AttributeKey,
  AutoBattleStrategy,
  CombatMode,
  CombatSnapshot,
  CombatVfxEvent,
  DungeonContract,
  DungeonDifficulty,
  DungeonRewardEvent,
  ElementId,
  EquipmentItem,
  EquipmentSetId,
  EquipmentSlot,
  GameShellState,
  HubPanelId,
  IdleActivityType,
  OfflineReport,
  PinnacleBossId,
  ReactionDef,
  RiftRecord,
  RiftModifierId,
  RiftSeedMode,
  SaveGame,
  SpellDef,
  SpellTomeType,
  TowerMutatorId,
} from './core/types';
import {
  createInitialSave,
  exportSaveToJson,
  importSaveGame,
  loadSaveGame,
  persistSaveGame,
  resetSaveGame,
  restorePreviousSave,
} from './persistence/saveManager';
import { FloatingCallout, GameViewportEngine } from './scene/GameViewport';
import {
  DEFAULT_PLAYER_ATTRIBUTES,
  computePlayerStats,
  ensureUnlockedSlotsEquipped,
  expRequiredForLevel,
  getNewlyUnlockedSpellSlots,
  getSpellSlotUnlockLevel,
  getUnlockedSpellSlots,
  isSpellSlotUnlocked,
  spentAttributePoints,
  totalAttributePointsForLevel,
} from './sim/characterStats';
import { CombatSimulation } from './sim/combatSim';
import {
  DEFAULT_LOOT_PITY_STATE,
  MAX_TEMPER_CHARGES,
  RUNE_CRAFT_CRYSTALS,
  RUNE_CRAFT_ESSENCE,
  RUNES,
  TACTICAL_RUNE_DUST_COST,
  TACTICAL_RUNE_ESSENCE_COST,
  TEMPER_DUST_COST,
  TEMPER_ESSENCE_COST,
  TEMPER_RECIPES,
  TRANSMUTE_CRYSTAL_IN,
  TRANSMUTE_CRYSTAL_OUT,
  TRANSMUTE_ESSENCE_COST,
  findActiveRuneWord,
} from './content/itemization';
import {
  ARCANE_CHEST_COST,
  MAX_ENHANCE_LEVEL,
  MAX_INVENTORY_CAPACITY,
  addItemsWithAutoSalvage,
  addSocketWithHammer,
  ascendEquipmentRarity,
  canAddSocketWithHammer,
  canRestoreTemperCharges,
  canTemperEquipment,
  craftRune,
  enhanceEquipment,
  engraveEquipment,
  generateEquipmentItem,
  getDismantleYield,
  getEnhanceCost,
  getNextRarity,
  getReforgeCost,
  openArcaneChestWithPity,
  reforgeEquipment,
  restoreTemperCharges,
  rollRarityWithPity,
  socketRune,
  temperEquipment,
  transferEnhancement,
  transmuteMaterials,
  unsocketRune,
} from './sim/crafting';
import { getTowerFloorTheme } from './sim/dungeonMap';
import { calculateOfflineRewards } from './sim/offlineCalculator';
import { isOmegaHold } from './sim/systemicMagic';
import { getUiQuestProgress } from './sim/uiViewModels';
import {
  BREAKTHROUGH_CORE_META,
  SPELL_TOME_META,
  SPELL_TOME_TYPES,
  getPlayerBreakthroughCores,
  getPlayerSpellTomes,
  learnSpellWithItems,
  resetTalentPoints,
  synthesizeBreakthroughCore,
  synthesizeSpellTome,
  upgradeTalentNode,
} from './sim/talentTree';
import { TitleScreen } from './ui/TitleScreen';
import { getCombatProgression, ProgressionAction, updateProgression } from './sim/progression';
import { CombatHud, LootFeedEntry } from './ui/combat/CombatHud';
import { SanctumDock } from './ui/hub/SanctumDock';
import {
  BattleOutcomeModal,
  BattleResultSummary,
  CorruptSaveModal,
  OfflineReportModal,
  PauseModal,
} from './ui/modals/GameModals';
import {
  ArcaneChestReveal,
  ForgePanel,
  type ForgeTab,
  InventoryRelicPanel,
  SettingsSavePanel,
} from './ui/panels/ForgeAndInventoryPanels';
import {
  ElementalResearchPanel,
  MagicLibraryPanel,
} from './ui/panels/MagicAndLabPanels';
import { IdlePanel, QuestPanel, WorldMapPanel } from './ui/panels/WorldAndIdlePanels';
import {
  PORTRAIT_PHONE_QUERY,
  RotateDeviceOverlay,
  requestLandscapeLock,
} from './ui/shared/RotateDeviceOverlay';

interface ActiveCombatRequest {
  mode: CombatMode;
  areaId: string;
  bossId: string;
  dungeonDifficulty?: DungeonDifficulty;
  towerFloor?: number;
  mutators?: TowerMutatorId[];
  contractId?: string | null;
  pinnacleBossId?: PinnacleBossId;
  riftSeedCode?: string;
  riftSeedMode?: RiftSeedMode;
}

const QUALITY_ORDER: AnimationQuality[] = ['cinematic', 'balanced', 'performance'];

// Developer tools (instant offline claim, balance simulator) only in dev builds or with ?dev=1 (GDD §14.4)
const IS_DEV =
  import.meta.env.DEV ||
  (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('dev'));

const HEARTBEAT_SAVE_MS = 60_000;

/** Player-readable "missing X" text for the Insufficient Resource UX state (GDD §12.4), or null if affordable. */
function describeMissing(
  player: SaveGame['player'],
  cost: { essence?: number; holyDust?: number; astralShards?: number },
): string | null {
  const parts: string[] = [];
  if (cost.essence && player.essence < cost.essence) {
    parts.push(`${(cost.essence - player.essence).toLocaleString()} Tinh Hoa`);
  }
  if (cost.holyDust && player.holyDust < cost.holyDust) {
    parts.push(`${cost.holyDust - player.holyDust} Bụi`);
  }
  if (cost.astralShards && player.astralShards < cost.astralShards) {
    parts.push(`${cost.astralShards - player.astralShards} Mảnh Tinh Tú`);
  }
  return parts.length > 0 ? `Thiếu ${parts.join(', ')}` : null;
}

function downloadJson(json: string, fileName: string) {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

function applyExpAndLevelUp(
  level: number,
  exp: number,
  addExp: number,
): { level: number; exp: number } {
  let curLv = level;
  let curExp = exp + addExp;
  while (curLv < 100) {
    const req = expRequiredForLevel(curLv);
    if (curExp < req) break;
    curExp -= req;
    curLv += 1;
  }
  return { level: curLv, exp: curExp };
}

/**
 * Credits an offline report into the save exactly once and moves the offline clock forward,
 * so the result can be persisted BEFORE the report is shown (GDD §10.4).
 */
function applyOfflineReport(
  save: SaveGame,
  report: OfflineReport,
  nowMs: number,
): { save: SaveGame; report: OfflineReport } {
  const lv = applyExpAndLevelUp(save.player.level, save.player.exp, report.exp);
  const bag = addItemsWithAutoSalvage(
    save.inventory.items,
    report.droppedItems,
    save.inventory.equipped,
    lv.level,
    save.settings.autoSalvage,
  );
  const nextMats = { ...save.inventory.materials };
  const addMats = (mats: Partial<Record<ElementId, number>>) => {
    for (const [el, amt] of Object.entries(mats)) {
      nextMats[el as ElementId] = (nextMats[el as ElementId] ?? 0) + (amt ?? 0);
    }
  };
  addMats(report.materials);
  addMats(bag.salvaged.materials);
  addMats(bag.overflow.materials);

  const combinedAutoDismantle = {
    essence: bag.salvaged.essence + bag.overflow.essence,
    holyDust: bag.salvaged.holyDust + bag.overflow.holyDust,
    materials: { ...bag.salvaged.materials },
    names: [...bag.salvaged.names, ...bag.overflow.names],
  };
  for (const [el, amt] of Object.entries(bag.overflow.materials)) {
    combinedAutoDismantle.materials[el as ElementId] =
      (combinedAutoDismantle.materials[el as ElementId] ?? 0) + (amt ?? 0);
  }

  const nextEquippedSpells =
    lv.level > save.player.level
      ? ensureUnlockedSlotsEquipped(save.magic.equippedSpells, save.magic.learnedSpells, lv.level)
      : save.magic.equippedSpells;

  const existingContracts = save.inventory.dungeonContracts ?? [];
  const nextContracts = report.awardedContract
    ? [...existingContracts, report.awardedContract].slice(-12)
    : existingContracts;
  const nextRestedInsight = addRestedInsightSeconds(
    save.progression.restedInsight,
    report.restedInsightSecondsAdded ?? 0,
  );

  return {
    save: {
      ...save,
      player: {
        ...save.player,
        level: lv.level,
        exp: lv.exp,
        essence: save.player.essence + report.essence + combinedAutoDismantle.essence,
        holyDust: save.player.holyDust + report.holyDust + combinedAutoDismantle.holyDust,
      },
      progression: {
        ...save.progression,
        restedInsight: nextRestedInsight,
      },
      magic: {
        ...save.magic,
        equippedSpells: nextEquippedSpells,
      },
      inventory: {
        ...save.inventory,
        materials: nextMats,
        items: bag.items,
        pinnacleKeys: (save.inventory.pinnacleKeys ?? 0) + (report.pinnacleKeyDropped ? 1 : 0),
        dungeonContracts: nextContracts,
      },
      idle: { ...save.idle, lastLogoutAt: nowMs },
    },
    report:
      combinedAutoDismantle.names.length > 0
        ? { ...report, autoDismantled: combinedAutoDismantle }
        : report,
  };
}

export function App() {
  const [starterElement, setStarterElement] = useState<ElementId>('fire');
  const [save, setSave] = useState<SaveGame>(() => createInitialSave(Date.now(), 'fire'));
  const [saveReady, setSaveReady] = useState(false);
  const [saveNotice, setSaveNotice] = useState('Đang đọc bản lưu…');
  const [hasExistingSave, setHasExistingSave] = useState(false);
  const [shellState, setShellState] = useState<GameShellState>('title');
  const [sceneMode, setSceneMode] = useState<ActiveSceneMode>('sanctum');
  const [activePanel, setActivePanel] = useState<HubPanelId>('none');
  const [inventoryInitialTab, setInventoryInitialTab] = useState<'gear' | 'stats'>('gear');
  const [forgeTarget, setForgeTarget] = useState<{ tab: ForgeTab; itemUid?: string } | null>(null);
  const [revealedChestUid, setRevealedChestUid] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [labSlowMo, setLabSlowMo] = useState(false);
  const [combatSnapshot, setCombatSnapshot] = useState<CombatSnapshot | null>(null);
  const [battleSummary, setBattleSummary] = useState<BattleResultSummary | null>(null);
  const [offlineReport, setOfflineReport] = useState<OfflineReport | null>(null);
  const [floatingCallouts, setFloatingCallouts] = useState<FloatingCallout[]>([]);
  const [toastText, setToastText] = useState<string | null>(null);
  const [blockedSave, setBlockedSave] = useState<{ raw: unknown; reason: string; canReset: boolean }>();
  const [inDungeonBagOpen, setInDungeonBagOpen] = useState(false);
  const [lootFeed, setLootFeed] = useState<LootFeedEntry[]>([]);

  // Refs for stable Three.js engine & zero-remount render loop
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<GameViewportEngine | null>(null);
  const combatSimRef = useRef<CombatSimulation | null>(null);
  const equippedRef = useRef(save.inventory.equipped);
  const lastCombatReqRef = useRef<ActiveCombatRequest | null>(null);
  const saveRef = useRef<SaveGame>(save);
  const saveStatusRequest = useRef(0);
  const lastSaveError = useRef<string | undefined>(undefined);
  const shellStateRef = useRef<GameShellState>(shellState);
  const sceneModeRef = useRef<ActiveSceneMode>(sceneMode);
  const activePanelRef = useRef<HubPanelId>(activePanel);
  const inDungeonBagRef = useRef(false);
  const lootFeedSeqRef = useRef(1);
  const outcomeHandledRef = useRef(false);
  const outcomeTimeoutRef = useRef<number | null>(null);
  const lastUiSyncRef = useRef(0);
  const lastPhaseRef = useRef(-1);
  const lastPerfectDodgeRef = useRef(0);
  const hadPendingUpgradesRef = useRef(false);

  // Player live combat input refs
  const heldKeysRef = useRef<Set<string>>(new Set());
  const spellKeyStartsRef = useRef(new Map<string, number>());
  const touchMoveRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const queuedCastSlotRef = useRef<{ slotIndex: number; isOmega: boolean } | null>(null);
  const queuedDodgeRef = useRef(false);
  const queuedUltimateRef = useRef(false);
  const manualChannelBtnRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  shellStateRef.current = shellState;
  sceneModeRef.current = sceneMode;
  activePanelRef.current = activePanel;
  inDungeonBagRef.current = inDungeonBagOpen;

  const stats = useMemo(() => computePlayerStats(save), [save]);
  useEffect(() => {
    if (equippedRef.current === save.inventory.equipped) return;
    equippedRef.current = save.inventory.equipped;
    const sim = combatSimRef.current;
    if (!sim) return;
    sim.hotUpdatePlayerStats(stats, save.player.level, false);
    setCombatSnapshot(sim.getSnapshot());
  }, [save.inventory.equipped, save.player.level, stats]);
  const unspentAttrPoints = useMemo(() => {
    const attrs = save.player.attributes ?? DEFAULT_PLAYER_ATTRIBUTES;
    return Math.max(0, totalAttributePointsForLevel(save.player.level) - spentAttributePoints(attrs));
  }, [save.player.level, save.player.attributes]);

  const pushLootFeed = useCallback((text: string, color: string) => {
    const id = lootFeedSeqRef.current++;
    setLootFeed((prev) => [...prev.slice(-4), { id, text, color }]);
    window.setTimeout(() => {
      setLootFeed((prev) => prev.filter((item) => item.id !== id));
    }, 4400);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastText(null), 2600);
  }, []);

  const reportSaveFailure = useCallback((error: string) => {
    setSaveNotice(error);
    if (lastSaveError.current !== error) {
      lastSaveError.current = error;
      showToast(error);
    }
  }, [showToast]);

  const saveProgress = useCallback((snapshot: SaveGame) => {
    const request = ++saveStatusRequest.current;
    if (!lastSaveError.current) setSaveNotice('Đang lưu tiến trình…');
    void persistSaveGame(snapshot).then((result) => {
      if (!result || request !== saveStatusRequest.current) return;
      if (result.error) reportSaveFailure(result.error);
      else {
        lastSaveError.current = undefined;
        setSaveNotice('Tiến trình đã được lưu trên thiết bị này.');
      }
    });
  }, [reportSaveFailure]);

  const commitSave = useCallback((updater: (prev: SaveGame) => SaveGame) => {
    const previous = saveRef.current;
    const next = updater(previous);
    if (next === previous) return;
    saveRef.current = next;
    setSave(next);
    saveProgress(next);
  }, [saveProgress]);
  const openEquipmentForge = (itemUid: string) => {
    setForgeTarget({ tab: 'enhance', itemUid });
    setActivePanel('forge');
  };
  const openForgeSynthesis = () => {
    setForgeTarget({ tab: 'craft' });
    setActivePanel('forge');
  };
  useEffect(() => {
    if (activePanel !== 'forge') setForgeTarget(null);
  }, [activePanel]);
  const revealedChestItem = save.inventory.items.find((item) => item.uid === revealedChestUid);

  /**
   * Commits live Dungeon/Tower kills, EXP, Level-Ups, Essence, Materials & Equipment drops
   * directly into persistent SaveGame and hot-updates active CombatSimulation stats with ZERO reset!
   */
  const applyDungeonRewardsLive = useCallback(
    (events: DungeonRewardEvent[], sim: CombatSimulation) => {
      if (events.length === 0) return;

      let totalExp = 0;
      let totalEssence = 0;
      let totalDust = 0;
      let totalShards = 0;
      let killsAdded = 0;
      let highestClearedFloor = 0;
      const matsDelta: Partial<Record<ElementId, number>> = {};
      const itemsToAdd: EquipmentItem[] = [];
      const defeatedBossIds: string[] = [];
      const clearedAreaIds: string[] = [];

      const coresDelta: Partial<Record<ElementId, number>> = {};
      const tomesDelta: Partial<Record<SpellTomeType, number>> = {};
      const runesDelta: Partial<Record<import('./core/types').RuneId, number>> = {};
      let hammersDelta = 0;
      let stonesDelta = 0;
      let pinnacleKeysDelta = 0;
      for (const ev of events) {
        totalExp += ev.exp;
        totalEssence += ev.essence;
        totalDust += ev.holyDust;
        totalShards += ev.astralShards;
        if (ev.isKill) killsAdded += 1;
        if (ev.materialElement && ev.materialAmount) {
          matsDelta[ev.materialElement] = (matsDelta[ev.materialElement] ?? 0) + ev.materialAmount;
        }
        if (ev.coreElement && ev.coreAmount) {
          coresDelta[ev.coreElement] = (coresDelta[ev.coreElement] ?? 0) + ev.coreAmount;
          pushLootFeed(
            `★ Nhặt ${BREAKTHROUGH_CORE_META[ev.coreElement].name} ×${ev.coreAmount}!`,
            '#fde047',
          );
        }
        if (ev.tomeType && ev.tomeAmount) {
          tomesDelta[ev.tomeType] = (tomesDelta[ev.tomeType] ?? 0) + ev.tomeAmount;
          pushLootFeed(
            `✦ Nhặt ${SPELL_TOME_META[ev.tomeType].name} ×${ev.tomeAmount}!`,
            SPELL_TOME_META[ev.tomeType].colorHex,
          );
        }
        if (ev.runeDrop) {
          runesDelta[ev.runeDrop] = (runesDelta[ev.runeDrop] ?? 0) + 1;
          pushLootFeed(`✦ Nhặt ${RUNES[ev.runeDrop].nameVi}!`, RUNES[ev.runeDrop].colorHex);
        }
        if (ev.runeHammerDrop) {
          hammersDelta += ev.runeHammerDrop;
          pushLootFeed(`★ Nhặt Búa Cổ Ngữ ×${ev.runeHammerDrop}!`, '#fde047');
        }
        if (ev.restoreStoneDrop) {
          stonesDelta += ev.restoreStoneDrop;
          pushLootFeed(`★ Nhặt Tinh Thạch Phục Hồi ×${ev.restoreStoneDrop}!`, '#4ade80');
        }
        if (ev.pinnacleKeyDrop) {
          pinnacleKeysDelta += ev.pinnacleKeyDrop;
          pushLootFeed(`✦ Nhặt Chìa Khóa Thủ Hộ ×${ev.pinnacleKeyDrop}!`, '#fda4af');
        }
        if (ev.isMimicKill) {
          pushLootFeed(
            `✦ Hạ Arcane Mimic! +${ev.holyDust} Bụi · +${ev.astralShards} Mảnh Tinh Tú!`,
            '#d8b4fe',
          );
        }
        if (ev.item) {
          itemsToAdd.push(ev.item);
          const rm = RARITY_META[ev.item.rarity];
          pushLootFeed(`Nhặt [${rm.label}]: ${ev.item.name} (Lv.${ev.item.itemLevel})`, rm.colorHex);
        } else if (ev.isPickup && (ev.essence > 0 || ev.materialElement)) {
          const matText =
            ev.materialElement && ev.materialAmount
              ? ` · +${ev.materialAmount} ${ELEMENTS[ev.materialElement].name}`
              : '';
          pushLootFeed(`+${ev.essence} Tinh Hoa${matText}`, '#fde047');
        } else if (ev.isKill && ev.exp > 0) {
          pushLootFeed(`Hạ ${ev.sourceName}: +${ev.exp} EXP · +${ev.essence} TH`, '#67e8f9');
        }
        if (ev.floorCleared && ev.floorCleared > highestClearedFloor) {
          highestClearedFloor = ev.floorCleared;
        }
        if (ev.bossId) defeatedBossIds.push(ev.bossId);
        if (ev.areaId && ev.floorCleared) clearedAreaIds.push(ev.areaId);
      }

      const prevSnap = saveRef.current;
      const lvBefore = prevSnap.player.level;
      const lvAfter = applyExpAndLevelUp(prevSnap.player.level, prevSnap.player.exp, totalExp);
      const leveledUp = lvAfter.level > lvBefore;
      const newlyUnlockedSlots = getNewlyUnlockedSpellSlots(lvBefore, lvAfter.level);

      let updatedSave: SaveGame | null = null;
      commitSave((prev) => {
        const lv = applyExpAndLevelUp(prev.player.level, prev.player.exp, totalExp);
        const bag = addItemsWithAutoSalvage(
          prev.inventory.items,
          itemsToAdd,
          prev.inventory.equipped,
          lv.level,
          prev.settings.autoSalvage,
        );
        const nextMats = { ...prev.inventory.materials };
        for (const [el, amt] of Object.entries(matsDelta)) {
          nextMats[el as ElementId] = (nextMats[el as ElementId] ?? 0) + (amt ?? 0);
        }
        for (const [el, amt] of Object.entries(bag.salvaged.materials)) {
          nextMats[el as ElementId] = (nextMats[el as ElementId] ?? 0) + (amt ?? 0);
        }
        for (const [el, amt] of Object.entries(bag.overflow.materials)) {
          nextMats[el as ElementId] = (nextMats[el as ElementId] ?? 0) + (amt ?? 0);
        }

        const nextCores = { ...getPlayerBreakthroughCores(prev) };
        for (const [el, amt] of Object.entries(coresDelta)) {
          nextCores[el as ElementId] = (nextCores[el as ElementId] ?? 0) + (amt ?? 0);
        }
        const nextTomes = { ...getPlayerSpellTomes(prev) };
        for (const [tt, amt] of Object.entries(tomesDelta)) {
          nextTomes[tt as SpellTomeType] = (nextTomes[tt as SpellTomeType] ?? 0) + (amt ?? 0);
        }
        const nextRunes = { ...(prev.inventory.runes ?? {}) };
        for (const [rid, amt] of Object.entries(runesDelta)) {
          const rKey = rid as import('./core/types').RuneId;
          nextRunes[rKey] = (nextRunes[rKey] ?? 0) + (amt ?? 0);
        }

        const nextDefeated = { ...prev.progression.defeatedBosses };
        for (const bid of defeatedBossIds) {
          nextDefeated[bid] = (nextDefeated[bid] ?? 0) + 1;
        }

        let nextUnlocked = prev.progression.unlockedAreas;
        for (const aid of clearedAreaIds) {
          const area = AREA_MAP[aid];
          if (area) {
            const nextArea = AREAS.find((a) => a.index === area.index + 1);
            if (nextArea && !nextUnlocked.includes(nextArea.id)) {
              nextUnlocked = [...nextUnlocked, nextArea.id];
            }
          }
        }

        const nextClearedDungeons = { ...prev.progression.clearedDungeons };
        if (sim.mode === 'dungeon' && sim.dungeonDifficulty && highestClearedFloor > 0) {
          const existing = nextClearedDungeons[sim.areaId] ?? [];
          if (!existing.includes(sim.dungeonDifficulty)) {
            nextClearedDungeons[sim.areaId] = [...existing, sim.dungeonDifficulty];
          }
        }

        const nextHighestFloor =
          sim.mode === 'tower'
            ? Math.max(
                prev.progression.highestTowerFloor ?? 1,
                highestClearedFloor > 0 ? highestClearedFloor + 1 : 1,
              )
            : prev.progression.highestTowerFloor ?? 1;

        const nextClearSpeed =
          highestClearedFloor > 0
            ? updateClearSpeedSnapshot(
                prev.progression.clearSpeed,
                sim.getAverageDps(),
                sim.lastFloorClearSec || sim.elapsedTime,
                'floor',
              )
            : prev.progression.clearSpeed;

        let nextRiftRecords = prev.progression.riftRecords ?? {};
        if (sim.mode === 'rift' && sim.riftSeedCode && highestClearedFloor > 0) {
          const candidate: RiftRecord = {
            seedCode: sim.riftSeedCode,
            mode: sim.riftSeedMode ?? 'custom',
            bestFloor: highestClearedFloor,
            fastestClearSec: Number((sim.lastFloorClearSec || sim.elapsedTime).toFixed(1)),
            highestReactionCombo: sim.riftComboMax,
            updatedAt: Date.now(),
            buildSnapshot: {
              level: lv.level,
              equippedSpells: [...prev.magic.equippedSpells],
              activeMutators: [...sim.mutatorProfile.activeMutators],
              spellPower: Math.round(computePlayerStats(prev).spellPower),
            },
          };
          nextRiftRecords = {
            ...nextRiftRecords,
            [sim.riftSeedCode]: mergeRiftRecord(nextRiftRecords[sim.riftSeedCode], candidate),
          };
        }

        const nextRestedInsight = {
          ...(prev.progression.restedInsight ?? DEFAULT_RESTED_INSIGHT),
          remainingSeconds: Math.max(0, Math.floor(sim.getRestedInsightRemaining())),
        };

        const nextEquippedSpells =
          lv.level > prev.player.level
            ? ensureUnlockedSlotsEquipped(prev.magic.equippedSpells, prev.magic.learnedSpells, lv.level)
            : prev.magic.equippedSpells;

        const nextSave: SaveGame = {
          ...prev,
          player: {
            ...prev.player,
            level: lv.level,
            exp: lv.exp,
            essence:
              prev.player.essence + totalEssence + bag.salvaged.essence + bag.overflow.essence,
            holyDust:
              prev.player.holyDust + totalDust + bag.salvaged.holyDust + bag.overflow.holyDust,
            astralShards: prev.player.astralShards + totalShards,
          },
          progression: {
            ...prev.progression,
            unlockedAreas: nextUnlocked,
            defeatedBosses: nextDefeated,
            clearedDungeons: nextClearedDungeons,
            highestTowerFloor: nextHighestFloor,
            totalMonstersSlain: (prev.progression.totalMonstersSlain ?? 0) + killsAdded,
            totalDismantles:
              (prev.progression.totalDismantles ?? 0) + bag.salvaged.names.length,
            clearSpeed: nextClearSpeed,
            restedInsight: nextRestedInsight,
            riftRecords: nextRiftRecords,
          },
          magic: {
            ...prev.magic,
            equippedSpells: nextEquippedSpells,
            discoveredReactions: Array.from(
              new Set([...prev.magic.discoveredReactions, ...sim.discoveredReactionIds]),
            ),
          },
          inventory: {
            ...prev.inventory,
            materials: nextMats,
            breakthroughCores: nextCores,
            spellTomes: nextTomes,
            runes: nextRunes,
            runeHammers: (prev.inventory.runeHammers ?? 0) + hammersDelta,
            restoreStones: (prev.inventory.restoreStones ?? 0) + stonesDelta,
            pinnacleKeys: (prev.inventory.pinnacleKeys ?? 0) + pinnacleKeysDelta,
            items: bag.items,
          },
        };
        updatedSave = nextSave;
        return nextSave;
      });

      if (leveledUp) {
        const finalSave = updatedSave ?? {
          ...prevSnap,
          player: { ...prevSnap.player, level: lvAfter.level, exp: lvAfter.exp },
          magic: {
            ...prevSnap.magic,
            equippedSpells: ensureUnlockedSlotsEquipped(
              prevSnap.magic.equippedSpells,
              prevSnap.magic.learnedSpells,
              lvAfter.level,
            ),
          },
        };
        const nextStats = computePlayerStats(finalSave);
        sim.hotUpdatePlayerStats(nextStats, lvAfter.level, true, finalSave.magic.equippedSpells);
        soundEngine.playVictory();
        pushLootFeed(`★ LÊN CẤP ${lvAfter.level}! +${(lvAfter.level - lvBefore) * 3} Điểm Tiềm Năng`, '#fde047');
        if (newlyUnlockedSlots.length > 0) {
          const slotList = newlyUnlockedSlots.map((idx) => idx + 1).join(', ');
          pushLootFeed(`✦ MỞ KHÓA Ô PHÉP ${slotList}! Đã tự động gắn phép`, '#67e8f9');
          showToast(`LÊN CẤP ${lvAfter.level}! Mở khóa Ô Phép ${slotList} — sẵn sàng thi triển!`);
        } else {
          showToast(`LÊN CẤP ${lvAfter.level}! Mở [Túi / Chỉ Số] để cộng Điểm Tiềm Năng ngay!`);
        }
      }
    },
    [commitSave, pushLootFeed, showToast],
  );

  const applyDungeonRewardsRef = useRef(applyDungeonRewardsLive);
  applyDungeonRewardsRef.current = applyDungeonRewardsLive;

  // Sync document.body.dataset.state & viewport shell state
  useEffect(() => {
    document.body.dataset.state = shellState;
    viewportRef.current?.setShellState(shellState);
  }, [shellState]);

  // Sync animation quality, mute, SFX volume & screen shake settings
  useEffect(() => {
    viewportRef.current?.setAnimationQuality(save.settings.animationQuality);
    viewportRef.current?.setScreenShakeEnabled(save.settings.screenShake ?? true);
    soundEngine.setMuted(save.settings.muted);
    soundEngine.setVolume(save.settings.sfxVolume ?? 0.85);
  }, [
    save.settings.animationQuality,
    save.settings.muted,
    save.settings.sfxVolume,
    save.settings.screenShake,
  ]);

  // Sync Lab slow-motion timescale
  useEffect(() => {
    viewportRef.current?.setLabTimeScale(labSlowMo ? 0.35 : 1.0);
  }, [labSlowMo]);

  // Sync Lab vs Sanctum 3D camera mode when toggling Research panel
  useEffect(() => {
    if (sceneMode === 'combat') return;
    const nextMode: ActiveSceneMode = activePanel === 'research' ? 'lab' : 'sanctum';
    if (sceneMode !== nextMode) {
      setSceneMode(nextMode);
      viewportRef.current?.setSceneMode(nextMode);
    }
  }, [activePanel, sceneMode]);

  // Load IndexedDB / localStorage save & check ?autostart=1 on initial mount
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const autoStart = params.get('autostart') === '1';

    loadSaveGame((loaded, now) => {
      const report = calculateOfflineRewards(loaded, now);
      return report ? applyOfflineReport(loaded, report, now) : null;
    }).then((result) => {
      if (!active) return;
      const { save: loaded, isExisting } = result;

      setBlockedSave(result.blocked);
      if (result.error) reportSaveFailure(result.error);
      else setSaveNotice(isExisting ? 'Đã nạp bản lưu trên thiết bị này.' : 'Tiến trình sẽ được lưu khi bạn bắt đầu.');
      if (result.recoveredFromBackup) {
        showToast('Save chính bị lỗi — đã khôi phục từ bản sao lưu gần nhất.');
      }
      if (result.report) setOfflineReport(result.report);

      setSave(loaded);
      saveRef.current = loaded;
      setStarterElement(loaded.player.starterElement ?? 'fire');
      setHasExistingSave(isExisting);
      setSaveReady(true);
      soundEngine.setMuted(loaded.settings.muted);
      soundEngine.setVolume(loaded.settings.sfxVolume ?? 0.85);
      viewportRef.current?.setAnimationQuality(loaded.settings.animationQuality);
      viewportRef.current?.setScreenShakeEnabled(loaded.settings.screenShake ?? true);

      if (autoStart && !result.blocked) {
        document.body.dataset.state = 'playing';
        setShellState('playing');
      }
    });

    return () => {
      active = false;
    };
  }, [reportSaveFailure, showToast]);

  // Handle Battle Completion (Awards, Level-Up, Unlocks, Frozen Summary Snapshot)
  const finalizeCombatOutcome = useCallback(
    (sim: CombatSimulation) => {
      // Dungeon / Tower / Seeded Rift mode uses zero-reset continuous progression & revive!
      if (sim.isDungeonMode()) {
        sim.collectAllRemainingLoot();
        const leftover = sim.drainRewardEvents();
        if (leftover.length > 0) applyDungeonRewardsRef.current(leftover, sim);
        soundEngine.playDefeat();
        const snap = sim.getSnapshot();
        let riftSummary: BattleResultSummary['riftSummary'];
        commitSave((prev) => {
          const nextRested = {
            ...(prev.progression.restedInsight ?? DEFAULT_RESTED_INSIGHT),
            remainingSeconds: Math.max(0, Math.floor(sim.getRestedInsightRemaining())),
          };
          let nextRifts = prev.progression.riftRecords ?? {};
          if (sim.mode === 'rift' && sim.riftSeedCode) {
            const existing = nextRifts[sim.riftSeedCode];
            const floorReached = snap.dungeon?.floor ?? 1;
            const candidate: RiftRecord = {
              seedCode: sim.riftSeedCode,
              mode: sim.riftSeedMode ?? 'custom',
              bestFloor: floorReached,
              fastestClearSec: Number((sim.lastFloorClearSec || sim.elapsedTime).toFixed(1)),
              highestReactionCombo: sim.riftComboMax,
              updatedAt: Date.now(),
              buildSnapshot: {
                level: prev.player.level,
                equippedSpells: [...prev.magic.equippedSpells],
                activeMutators: [...sim.mutatorProfile.activeMutators],
                spellPower: Math.round(computePlayerStats(prev).spellPower),
              },
            };
            const merged = mergeRiftRecord(existing, candidate);
            riftSummary = {
              seedCode: sim.riftSeedCode,
              floorReached,
              highestCombo: sim.riftComboMax,
              isNewRecord:
                !existing ||
                merged.bestFloor > existing.bestFloor ||
                merged.highestReactionCombo > existing.highestReactionCombo,
            };
            nextRifts = { ...nextRifts, [sim.riftSeedCode]: merged };
          }
          return {
            ...prev,
            progression: {
              ...prev.progression,
              restedInsight: nextRested,
              riftRecords: nextRifts,
            },
          };
        });
        const frozenSummary: BattleResultSummary = {
          victory: false,
          bossName: snap.dungeon?.floorName ?? snap.bossName,
          duration: sim.elapsedTime,
          totalDamage: Math.round(sim.totalDamageDealt),
          damageTaken: Math.round(sim.damageTaken),
          reactionsTriggered: sim.reactionsTriggered,
          triReactionsTriggered: sim.triReactionsTriggered,
          bossHpRemaining: Math.round(sim.bossHp),
          rewardEssence: snap.dungeon?.sessionEssenceGained ?? 0,
          rewardExp: snap.dungeon?.sessionExpGained ?? 0,
          isDungeonRevive: true,
          floorNumber: snap.dungeon?.floor ?? 1,
          sessionKills: snap.dungeon?.sessionKills ?? 0,
          sessionLootCount: snap.dungeon?.sessionLootCount ?? 0,
          riftSummary,
        };
        if (outcomeTimeoutRef.current) window.clearTimeout(outcomeTimeoutRef.current);
        outcomeTimeoutRef.current = window.setTimeout(() => {
          setBattleSummary(frozenSummary);
          document.body.dataset.state = 'gameover';
          setShellState('gameover');
        }, 380);
        return;
      }

      const victory = sim.outcome === 'victory';
      const pinnacleDef =
        sim.mode === 'pinnacle' && sim.pinnacleBossId ? PINNACLE_BOSS_MAP[sim.pinnacleBossId] : null;
      const boss = BOSSES[sim.getSnapshot().bossId] ?? BOSSES['boss_aetherion'];
      const area = AREA_MAP[sim.areaId] ?? AREAS[0];
      const curSave = saveRef.current;

      if (victory) soundEngine.playVictory();
      else soundEngine.playDefeat();

      let rewardEssence = 0;
      let rewardExp = 0;
      let rewardAstralShards = 0;
      let pinnacleTrophyTitle: string | undefined;
      let rewardMaterial: { element: ElementId; amount: number } | undefined;
      let droppedItem = null as BattleResultSummary['droppedItem'];
      let autoDismantled: BattleResultSummary['autoDismantled'];
      let unlockedAreaName: string | null = null;
      let levelUpTo: number | undefined;
      let newlyUnlockedSlots: number[] | undefined;

      if (victory || (sim.mode === 'survival' && sim.wave > 1)) {
        const diffMult =
          sim.mode === 'dungeon'
            ? sim.dungeonDifficulty === 'nightmare'
              ? 1.9
              : sim.dungeonDifficulty === 'hard'
                ? 1.4
                : 1.15
            : sim.mode === 'survival'
              ? 0.7 + sim.wave * 0.4
              : 1.0;

        const restedExpMult = sim.getRestedInsightRemaining() > 0 ? 1.25 : 1.0;
        const riftRewards = sim.getRiftRewardProfile();
        const arcaneResources = sim.activeRiftModifiers.includes('rift_arcane_storm') ? 1.35 : 1;
        rewardEssence = pinnacleDef ? pinnacleDef.rewardEssence : Math.round(boss.rewardEssence * diffMult * arcaneResources);
        rewardExp = Math.round(
          (pinnacleDef ? pinnacleDef.rewardExp : Math.round(boss.rewardExp * diffMult)) * restedExpMult * riftRewards.expMult,
        );
        if (pinnacleDef && victory) {
          rewardAstralShards = pinnacleDef.rewardAstralShards;
          pinnacleTrophyTitle = pinnacleDef.trophyTitleVi;
        }
        const previewLv = applyExpAndLevelUp(curSave.player.level, curSave.player.exp, rewardExp);
        if (previewLv.level > curSave.player.level) {
          levelUpTo = previewLv.level;
          const unlockedNow = getNewlyUnlockedSpellSlots(curSave.player.level, previewLv.level);
          if (unlockedNow.length > 0) newlyUnlockedSlots = unlockedNow;
        }
        rewardMaterial = {
          element: pinnacleDef ? pinnacleDef.dropMaterial : boss.dropMaterial,
          amount: pinnacleDef ? 6 : Math.max(2, Math.round(3 * diffMult * arcaneResources)),
        };

        const dropRng = new SeededRandom((Date.now() ^ Math.round(sim.totalDamageDealt)) >>> 0);
        const extraCore = riftRewards.coreBonusChance > 0 && dropRng.chance(riftRewards.coreBonusChance) ? 1 : 0;
        if (!pinnacleDef && victory && sim.activeRiftModifiers.includes('rift_blood_moon') && dropRng.chance(0.4)) {
          rewardAstralShards = 1;
        }
        let nextPityState = curSave.progression.pityCounters ?? DEFAULT_LOOT_PITY_STATE;
        if (victory || sim.wave >= 2) {
          if (pinnacleDef && victory) {
            // Doc 03 §2.3A: Pinnacle Boss guarantees Mythic equipment with its signature Unique Power!
            droppedItem = generateEquipmentItem({
              rng: dropRng,
              itemLevel: Math.max(curSave.player.level + 2, pinnacleDef.recommendedLevel),
              rarity: 'mythic',
              slot: pinnacleDef.guaranteedSlot,
              elementBias: pinnacleDef.element,
              preferredUniquePowerId: pinnacleDef.guaranteedUniquePowerId,
            });
          } else {
            const baseRoll = dropRng.next() / riftRewards.lootMult;
            const rawRarity =
              baseRoll < 0.05
                ? 'mythic'
                : baseRoll < 0.18
                  ? 'legendary'
                  : baseRoll < 0.48
                    ? 'epic'
                    : baseRoll < 0.82
                      ? 'rare'
                      : 'common';
            const pityRes = rollRarityWithPity(rawRarity, nextPityState);
            nextPityState = pityRes.nextPity;
            droppedItem = generateEquipmentItem({
              rng: dropRng,
              itemLevel: Math.max(1, Math.min(curSave.player.level + 2, area.recommendedLevel + 2)),
              rarity: pityRes.rarity,
              elementBias: boss.element,
              bossId: boss.id,
            });
          }
          // Bag full or Auto-Salvage → item is dismantled into resources instead of vanishing
          const preview = addItemsWithAutoSalvage(
            curSave.inventory.items,
            [droppedItem],
            curSave.inventory.equipped,
            previewLv.level,
            curSave.settings.autoSalvage,
          );
          const dismantledNames = [...preview.salvaged.names, ...preview.overflow.names];
          if (dismantledNames.length > 0) {
            autoDismantled = {
              essence: preview.salvaged.essence + preview.overflow.essence,
              holyDust: preview.salvaged.holyDust + preview.overflow.holyDust,
              materials: { ...preview.salvaged.materials, ...preview.overflow.materials },
              names: dismantledNames,
            };
          }
        }

        // Check next area unlock on Guardian Boss defeat
        const nextArea = AREAS.find((a) => a.index === area.index + 1);
        const shouldUnlockNext =
          victory && !pinnacleDef && nextArea && !curSave.progression.unlockedAreas.includes(nextArea.id);
        if (shouldUnlockNext && nextArea) {
          unlockedAreaName = nextArea.name;
        }

        commitSave((prev) => {
          const lv = applyExpAndLevelUp(prev.player.level, prev.player.exp, rewardExp);
          const nextUnlocked =
            shouldUnlockNext && nextArea
              ? [...prev.progression.unlockedAreas, nextArea.id]
              : prev.progression.unlockedAreas;

          const nextDiscovered = Array.from(
            new Set([...prev.magic.discoveredReactions, ...sim.discoveredReactionIds]),
          );

          const nextMastery = { ...prev.magic.spellMastery };
          for (const [spellId, count] of Object.entries(sim.usedSpellCounts)) {
            const cur = nextMastery[spellId] ?? { level: 1, exp: 0 };
            let mLv = cur.level;
            let mExp = cur.exp + count * 12;
            while (mExp >= mLv * 100 && mLv < 20) {
              mExp -= mLv * 100;
              mLv += 1;
            }
            nextMastery[spellId] = { level: mLv, exp: mExp };
          }

          const nextMaterials = { ...prev.inventory.materials };
          if (rewardMaterial) {
            nextMaterials[rewardMaterial.element] =
              (nextMaterials[rewardMaterial.element] ?? 0) + rewardMaterial.amount;
          }

          const nextCores = { ...getPlayerBreakthroughCores(prev) };
          const nextTomes = { ...getPlayerSpellTomes(prev) };
          if (victory) {
            nextCores[pinnacleDef ? pinnacleDef.element : boss.element] =
              (nextCores[pinnacleDef ? pinnacleDef.element : boss.element] ?? 0) + (pinnacleDef ? 2 : 1 + extraCore);
            if (dropRng.next() < (pinnacleDef ? 0.9 : sim.activeRiftModifiers.includes('rift_twin_elites') ? 0.80 : 0.55)) {
              const tomeDrop = SPELL_TOME_TYPES[Math.floor(dropRng.next() * SPELL_TOME_TYPES.length)];
              nextTomes[tomeDrop] = (nextTomes[tomeDrop] ?? 0) + 1;
            }
          }

          const bag = addItemsWithAutoSalvage(
            prev.inventory.items,
            droppedItem ? [droppedItem] : [],
            prev.inventory.equipped,
            lv.level,
            prev.settings.autoSalvage,
          );
          for (const [el, amt] of Object.entries(bag.salvaged.materials)) {
            nextMaterials[el as ElementId] = (nextMaterials[el as ElementId] ?? 0) + (amt ?? 0);
          }
          for (const [el, amt] of Object.entries(bag.overflow.materials)) {
            nextMaterials[el as ElementId] = (nextMaterials[el as ElementId] ?? 0) + (amt ?? 0);
          }

          const nextCleared =
            victory && sim.mode === 'dungeon' && sim.dungeonDifficulty
              ? {
                  ...prev.progression.clearedDungeons,
                  [area.id]: Array.from(
                    new Set([...(prev.progression.clearedDungeons[area.id] ?? []), sim.dungeonDifficulty]),
                  ),
                }
              : prev.progression.clearedDungeons;

          const nextEquippedSpells =
            lv.level > prev.player.level
              ? ensureUnlockedSlotsEquipped(prev.magic.equippedSpells, prev.magic.learnedSpells, lv.level)
              : prev.magic.equippedSpells;

          const nextClearSpeed = victory
            ? updateClearSpeedSnapshot(prev.progression.clearSpeed, sim.getAverageDps(), sim.elapsedTime, 'boss')
            : prev.progression.clearSpeed;

          const nextRestedInsight = {
            ...(prev.progression.restedInsight ?? DEFAULT_RESTED_INSIGHT),
            remainingSeconds: Math.max(0, Math.floor(sim.getRestedInsightRemaining())),
          };

          const nextPinnacleTrophies = { ...(prev.progression.pinnacleTrophies ?? {}) };
          if (pinnacleDef && victory) {
            const oldTrophy = nextPinnacleTrophies[pinnacleDef.id];
            nextPinnacleTrophies[pinnacleDef.id] = {
              bossId: pinnacleDef.id,
              kills: (oldTrophy?.kills ?? 0) + 1,
              fastestClearSec: oldTrophy
                ? Math.min(oldTrophy.fastestClearSec, Number(sim.elapsedTime.toFixed(1)))
                : Number(sim.elapsedTime.toFixed(1)),
              firstClearedAt: oldTrophy?.firstClearedAt ?? Date.now(),
              titleVi: pinnacleDef.trophyTitleVi,
            };
          }

          return {
            ...prev,
            player: {
              ...prev.player,
              level: lv.level,
              exp: lv.exp,
              essence:
                prev.player.essence + rewardEssence + bag.salvaged.essence + bag.overflow.essence,
              holyDust:
                prev.player.holyDust + (victory ? (pinnacleDef ? 10 : 3) : 1) + bag.salvaged.holyDust + bag.overflow.holyDust,
              astralShards: prev.player.astralShards + rewardAstralShards,
            },
            progression: {
              ...prev.progression,
              unlockedAreas: nextUnlocked,
              clearedDungeons: nextCleared,
              pityCounters: nextPityState,
              clearSpeed: nextClearSpeed,
              restedInsight: nextRestedInsight,
              pinnacleTrophies: nextPinnacleTrophies,
              defeatedBosses: victory
                ? {
                    ...prev.progression.defeatedBosses,
                    [boss.id]: (prev.progression.defeatedBosses[boss.id] ?? 0) + 1,
                  }
                : prev.progression.defeatedBosses,
              bestSurvivalWave:
                sim.mode === 'survival'
                  ? Math.max(prev.progression.bestSurvivalWave, sim.wave)
                  : prev.progression.bestSurvivalWave,
              totalReactionsTriggered:
                prev.progression.totalReactionsTriggered + sim.reactionsTriggered,
            },
            magic: {
              ...prev.magic,
              equippedSpells: nextEquippedSpells,
              discoveredReactions: nextDiscovered,
              spellMastery: nextMastery,
            },
            inventory: {
              ...prev.inventory,
              materials: nextMaterials,
              breakthroughCores: nextCores,
              spellTomes: nextTomes,
              items: bag.items,
            },
          };
        });
      } else {
        // Even on defeat, record discovered reactions, total reactions triggered & rested insight
        commitSave((prev) => ({
          ...prev,
          progression: {
            ...prev.progression,
            totalReactionsTriggered:
              prev.progression.totalReactionsTriggered + sim.reactionsTriggered,
            restedInsight: {
              ...(prev.progression.restedInsight ?? DEFAULT_RESTED_INSIGHT),
              remainingSeconds: Math.max(0, Math.floor(sim.getRestedInsightRemaining())),
            },
          },
          magic: {
            ...prev.magic,
            discoveredReactions: Array.from(
              new Set([...prev.magic.discoveredReactions, ...sim.discoveredReactionIds]),
            ),
          },
        }));
      }

      const frozenSummary: BattleResultSummary = {
        victory,
        bossName: pinnacleDef ? pinnacleDef.nameVi : boss.name,
        duration: sim.elapsedTime,
        totalDamage: Math.round(sim.totalDamageDealt),
        damageTaken: Math.round(sim.damageTaken),
        reactionsTriggered: sim.reactionsTriggered,
        triReactionsTriggered: sim.triReactionsTriggered,
        bossHpRemaining: Math.round(sim.bossHp),
        waveReached: sim.mode === 'survival' ? sim.wave : undefined,
        rewardEssence,
        rewardExp,
        rewardAstralShards: rewardAstralShards > 0 ? rewardAstralShards : undefined,
        pinnacleTrophyTitle,
        rewardMaterial,
        droppedItem,
        autoDismantled,
        unlockedAreaName,
        levelUpTo,
        newlyUnlockedSlots,
      };

      if (outcomeTimeoutRef.current) window.clearTimeout(outcomeTimeoutRef.current);
      outcomeTimeoutRef.current = window.setTimeout(() => {
        setBattleSummary(frozenSummary);
        document.body.dataset.state = 'gameover';
        setShellState('gameover');
      }, victory ? BOSS_VICTORY_PRESENTATION_MS : 420);
    },
    [commitSave],
  );

  const finalizeCombatRef = useRef(finalizeCombatOutcome);
  finalizeCombatRef.current = finalizeCombatOutcome;

  // Mount Three.js GameViewportEngine ONCE in isolated container
  useEffect(() => {
    const el = canvasMountRef.current;
    if (!el) return;

    const engine = new GameViewportEngine(
      el,
      {
        onHubStructureClick: (panel) => {
          if (shellStateRef.current !== 'playing' || sceneModeRef.current === 'combat') return;
          setActivePanel(panel);
        },
        onHubHoverLabel: (label) => {
          setHoverLabel(label);
        },
        onFloatingCallout: (callout) => {
          setFloatingCallouts((prev) => [...prev.slice(-11), callout]);
          window.setTimeout(() => {
            setFloatingCallouts((prev) => prev.filter((c) => c.id !== callout.id));
          }, 760);
        },
      },
      (dt: number) => {
        const sim = combatSimRef.current;
        if (
          !sim ||
          shellStateRef.current !== 'playing' ||
          sceneModeRef.current !== 'combat' ||
          inDungeonBagRef.current
        ) {
          return { snapshot: sim ? sim.getSnapshot() : null, vfxEvents: [] as CombatVfxEvent[] };
        }

        // Gather live movement (keyboard + mobile virtual joystick) & buffered action inputs
        const keys = heldKeysRef.current;
        let moveX = touchMoveRef.current.x;
        let moveZ = touchMoveRef.current.z;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
        if (keys.has('KeyW') || keys.has('ArrowUp')) moveZ -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) moveZ += 1;
        moveX = Math.max(-1, Math.min(1, moveX));
        moveZ = Math.max(-1, Math.min(1, moveZ));

        const castSlot = queuedCastSlotRef.current;
        queuedCastSlotRef.current = null;
        const dodgePressed = queuedDodgeRef.current;
        queuedDodgeRef.current = false;
        const ultPressed = queuedUltimateRef.current;
        queuedUltimateRef.current = false;
        const channelHeld = keys.has('KeyQ') || manualChannelBtnRef.current;

        sim.step(dt, {
          moveX,
          moveZ,
          castSlotIndex: castSlot?.slotIndex,
          castIsOmega: castSlot?.isOmega,
          dodgeJustPressed: dodgePressed,
          ultimateJustPressed: ultPressed,
          channelHeld,
        });

        // Live persistent RPG rewards & level-up drain for Dungeon/Tower exploration
        const rewardEvents = sim.drainRewardEvents();
        if (rewardEvents.length > 0) {
          applyDungeonRewardsRef.current(rewardEvents, sim);
        }

        const vfxEvents = sim.drainVfxEvents();
        for (const ev of vfxEvents) {
          if (ev.type === 'spell_cast') soundEngine.playCast(ev.element);
          else if (ev.type === 'spell_hit') soundEngine.playImpact(ev.element, Boolean(ev.isCrit));
          else if (ev.type === 'reaction') soundEngine.playReaction(false);
          else if (ev.type === 'tri_reaction' || ev.type === 'ultimate' || ev.type === 'omega_cast') soundEngine.playReaction(true);
          else if (ev.type === 'player_dodge' || ev.type === 'perfect_dodge') soundEngine.playDodge();
          else if (ev.type === 'phase_shift') soundEngine.playTelegraph();
          else if (ev.type === 'loot_pickup') soundEngine.playForge();
        }

        const snap = sim.getSnapshot();
        const now = performance.now();
        const urgentChange =
          snap.outcome !== 'ongoing' ||
          rewardEvents.length > 0 ||
          snap.bossPhaseIndex !== lastPhaseRef.current ||
          snap.perfectDodgeCount !== lastPerfectDodgeRef.current ||
          Boolean(snap.pendingSurvivalUpgrades) !== hadPendingUpgradesRef.current;

        if (urgentChange || now - lastUiSyncRef.current >= 95) {
          lastUiSyncRef.current = now;
          lastPhaseRef.current = snap.bossPhaseIndex;
          lastPerfectDodgeRef.current = snap.perfectDodgeCount;
          hadPendingUpgradesRef.current = Boolean(snap.pendingSurvivalUpgrades);
          setCombatSnapshot(snap);
        }

        if (snap.outcome !== 'ongoing' && !outcomeHandledRef.current) {
          outcomeHandledRef.current = true;
          finalizeCombatRef.current(sim);
        }

        return { snapshot: snap, vfxEvents };
      },
    );

    viewportRef.current = engine;
    engine.setShellState(shellStateRef.current);
    engine.setAnimationQuality(saveRef.current.settings.animationQuality);
    engine.setScreenShakeEnabled(saveRef.current.settings.screenShake ?? true);

    return () => {
      if (outcomeTimeoutRef.current) window.clearTimeout(outcomeTimeoutRef.current);
      engine.dispose();
      viewportRef.current = null;
    };
  }, []);

  // Launch a fresh deterministic combat encounter
  const startCombat = useCallback(
    (req: ActiveCombatRequest) => {
      if (outcomeTimeoutRef.current) {
        window.clearTimeout(outcomeTimeoutRef.current);
        outcomeTimeoutRef.current = null;
      }
      const curSave = saveRef.current;

      // Consume 1 Pinnacle Key when entering Pinnacle Rematch (unless DEV bypass with 0 keys)
      if (req.mode === 'pinnacle') {
        const keys = curSave.inventory.pinnacleKeys ?? 0;
        if (keys < 1 && !IS_DEV) {
          showToast('Cần 1 Chìa Khóa Thủ Hộ để khiêu chiến Thủ Hộ Giác Tỉnh!');
          return;
        }
        if (keys >= 1) {
          commitSave((prev) => ({
            ...prev,
            inventory: {
              ...prev.inventory,
              pinnacleKeys: Math.max(0, (prev.inventory.pinnacleKeys ?? 0) - 1),
            },
          }));
        }
      }

      // Consume selected DungeonContract on Tower launch
      let usedContract: DungeonContract | null = null;
      if (req.mode === 'tower' && req.contractId) {
        usedContract =
          (curSave.inventory.dungeonContracts ?? []).find((c) => c.id === req.contractId) ?? null;
        if (usedContract) {
          const consumedId = usedContract.id;
          commitSave((prev) => ({
            ...prev,
            progression: {
              ...prev.progression,
              selectedContractId:
                prev.progression.selectedContractId === consumedId
                  ? null
                  : prev.progression.selectedContractId,
            },
            inventory: {
              ...prev.inventory,
              dungeonContracts: (prev.inventory.dungeonContracts ?? []).filter(
                (c) => c.id !== consumedId,
              ),
            },
          }));
        }
      }

      const computedStats = computePlayerStats(curSave);
      lastCombatReqRef.current = { ...req, contractId: null };
      outcomeHandledRef.current = false;
      lastPhaseRef.current = 0;
      lastPerfectDodgeRef.current = 0;
      hadPendingUpgradesRef.current = false;
      heldKeysRef.current.clear();
      spellKeyStartsRef.current.clear();
      touchMoveRef.current = { x: 0, z: 0 };
      queuedCastSlotRef.current = null;
      queuedDodgeRef.current = false;
      queuedUltimateRef.current = false;
      manualChannelBtnRef.current = false;

      const sim = new CombatSimulation({
        mode: req.mode,
        areaId: req.areaId,
        bossId: req.bossId,
        dungeonDifficulty: req.dungeonDifficulty,
        towerFloor:
          req.towerFloor ??
          (req.mode === 'tower' ? Math.max(1, curSave.progression.highestTowerFloor ?? 1) : 1),
        playerLevel: curSave.player.level,
        seed: (Date.now() ^ Math.floor(Math.random() * 1e6)) >>> 0,
        playerStats: computedStats,
        equippedSpellIds: curSave.magic.equippedSpells,
        spellMastery: curSave.magic.spellMastery,
        progression: getCombatProgression(curSave),
        autoEnabled: curSave.settings.autoBattleEnabled,
        strategy: curSave.settings.autoStrategy,
        reducedEffects: curSave.settings.animationQuality === 'performance',
        mutators: sanitizeActiveMutators(req.mutators),
        contract: usedContract,
        pinnacleBossId: req.pinnacleBossId,
        riftSeedCode: req.riftSeedCode,
        riftSeedMode: req.riftSeedMode,
        restedInsightSeconds: curSave.progression.restedInsight?.remainingSeconds ?? 0,
        activeRiftModifiers: curSave.progression.activeRiftModifiers,
      });

      combatSimRef.current = sim;
      setInDungeonBagOpen(false);
      setLootFeed([]);
      setBattleSummary(null);
      setActivePanel('none');
      setSceneMode('combat');
      sceneModeRef.current = 'combat';
      viewportRef.current?.setShellState('playing');
      viewportRef.current?.setSceneMode(
        'combat',
        sim.areaId,
        sim.getSnapshot().bossId,
        sim.isDungeonMode(),
      );
      setCombatSnapshot(sim.getSnapshot());
      document.body.dataset.state = 'playing';
      setShellState('playing');
    },
    [commitSave, showToast],
  );

  const returnToSanctum = useCallback(() => {
    if (outcomeTimeoutRef.current) {
      window.clearTimeout(outcomeTimeoutRef.current);
      outcomeTimeoutRef.current = null;
    }
    const sim = combatSimRef.current;
    if (sim && sim.isDungeonMode()) {
      // Scoop remaining drops & persist reactions / Rift records / Rested Insight before returning
      sim.collectAllRemainingLoot();
      const leftover = sim.drainRewardEvents();
      if (leftover.length > 0) applyDungeonRewardsRef.current(leftover, sim);
      const snap = sim.getSnapshot();
      commitSave((prev) => {
        let nextRifts = prev.progression.riftRecords ?? {};
        if (sim.mode === 'rift' && sim.riftSeedCode && (sim.reactionsTriggered > 0 || (snap.dungeon?.sessionKills ?? 0) > 0)) {
          const candidate: RiftRecord = {
            seedCode: sim.riftSeedCode,
            mode: sim.riftSeedMode ?? 'custom',
            bestFloor: snap.dungeon?.floor ?? 1,
            fastestClearSec: Number((sim.lastFloorClearSec || sim.elapsedTime).toFixed(1)),
            highestReactionCombo: sim.riftComboMax,
            updatedAt: Date.now(),
            buildSnapshot: {
              level: prev.player.level,
              equippedSpells: [...prev.magic.equippedSpells],
              activeMutators: [...sim.mutatorProfile.activeMutators],
              spellPower: Math.round(computePlayerStats(prev).spellPower),
            },
          };
          nextRifts = {
            ...nextRifts,
            [sim.riftSeedCode]: mergeRiftRecord(nextRifts[sim.riftSeedCode], candidate),
          };
        }
        return {
          ...prev,
          progression: {
            ...prev.progression,
            totalReactionsTriggered: prev.progression.totalReactionsTriggered + sim.reactionsTriggered,
            restedInsight: {
              ...(prev.progression.restedInsight ?? DEFAULT_RESTED_INSIGHT),
              remainingSeconds: Math.max(0, Math.floor(sim.getRestedInsightRemaining())),
            },
            riftRecords: nextRifts,
          },
          magic: {
            ...prev.magic,
            discoveredReactions: Array.from(
              new Set([...prev.magic.discoveredReactions, ...sim.discoveredReactionIds]),
            ),
          },
        };
      });
    } else if (sim) {
      commitSave((prev) => ({
        ...prev,
        progression: {
          ...prev.progression,
          restedInsight: {
            ...(prev.progression.restedInsight ?? DEFAULT_RESTED_INSIGHT),
            remainingSeconds: Math.max(0, Math.floor(sim.getRestedInsightRemaining())),
          },
        },
      }));
    }
    combatSimRef.current = null;
    setInDungeonBagOpen(false);
    setLootFeed([]);
    heldKeysRef.current.clear();
    touchMoveRef.current = { x: 0, z: 0 };
    setCombatSnapshot(null);
    setBattleSummary(null);
    setActivePanel('none');
    setSceneMode('sanctum');
    sceneModeRef.current = 'sanctum';
    viewportRef.current?.setSceneMode('sanctum');
    document.body.dataset.state = 'playing';
    setShellState('playing');
  }, [commitSave]);

  const returnToTitle = useCallback(() => {
    if (outcomeTimeoutRef.current) {
      window.clearTimeout(outcomeTimeoutRef.current);
      outcomeTimeoutRef.current = null;
    }
    combatSimRef.current = null;
    setInDungeonBagOpen(false);
    setLootFeed([]);
    heldKeysRef.current.clear();
    touchMoveRef.current = { x: 0, z: 0 };
    setCombatSnapshot(null);
    setBattleSummary(null);
    setActivePanel('none');
    setSceneMode('sanctum');
    sceneModeRef.current = 'sanctum';
    viewportRef.current?.setSceneMode('sanctum');
    document.body.dataset.state = 'title';
    setShellState('title');
  }, []);

  const handleSelectStarterElement = useCallback(
    (element: ElementId) => {
      if (!saveReady || blockedSave) return;
      setStarterElement(element);
      if (!hasExistingSave) {
        const fresh = createInitialSave(Date.now(), element);
        setSave(fresh);
        saveRef.current = fresh;
      }
    },
    [blockedSave, hasExistingSave, saveReady],
  );

  const handleStartFromTitle = useCallback(() => {
    if (!saveReady || blockedSave) return;
    void requestLandscapeLock();
    if (!hasExistingSave) {
      saveProgress(saveRef.current);
      setHasExistingSave(true);
    }
    document.body.dataset.state = 'playing';
    setShellState('playing');
    setSceneMode('sanctum');
    viewportRef.current?.setSceneMode('sanctum');
  }, [blockedSave, hasExistingSave, saveProgress, saveReady]);

  const handleQuickTowerExplore = useCallback(() => {
    if (!saveReady || blockedSave) return;
    void requestLandscapeLock();
    if (!hasExistingSave) {
      saveProgress(saveRef.current);
      setHasExistingSave(true);
    }
    const floor = Math.max(1, saveRef.current.progression.highestTowerFloor ?? 1);
    const theme = getTowerFloorTheme(floor);
    startCombat({
      mode: 'tower',
      areaId: theme.area.id,
      bossId: theme.boss.id,
      towerFloor: floor,
    });
  }, [blockedSave, hasExistingSave, saveProgress, saveReady, startCombat]);

  const syncTowerRoute = useCallback((sim: CombatSimulation, previousFloor: number) => {
    const events = sim.drainRewardEvents();
    if (events.length > 0) applyDungeonRewardsRef.current(events, sim);
    const snap = sim.getSnapshot();
    setCombatSnapshot(snap);
    const nextFloor = snap.dungeon?.floor ?? previousFloor;
    if (nextFloor === previousFloor) return;
    if (sim.mode === 'tower') {
      commitSave((prev) => ({
        ...prev,
        progression: {
          ...prev.progression,
          highestTowerFloor: Math.max(prev.progression.highestTowerFloor ?? 1, nextFloor),
        },
      }));
    }
    soundEngine.playVictory();
    showToast(`Tiến vào ${snap.dungeon?.floorName ?? `Tầng ${nextFloor}`} — chỉ số & đồ giữ nguyên!`);
  }, [commitSave, showToast]);

  const handleAdvanceTowerFloor = useCallback(() => {
    const sim = combatSimRef.current;
    if (!sim || !sim.isDungeonMode()) return;
    const floor = sim.towerFloor;
    if (sim.requestTowerRoute()) syncTowerRoute(sim, floor);
  }, [syncTowerRoute]);

  const handleChooseTowerBranch = useCallback((id: string) => {
    const sim = combatSimRef.current;
    if (!sim) return;
    const floor = sim.towerFloor;
    if (sim.chooseTowerRoute(id)) syncTowerRoute(sim, floor);
  }, [syncTowerRoute]);

  const handleChooseTowerBoon = useCallback((id: string) => {
    const sim = combatSimRef.current;
    if (!sim) return;
    const floor = sim.towerFloor;
    if (sim.chooseTowerBoon(id)) syncTowerRoute(sim, floor);
  }, [syncTowerRoute]);

  const handleReviveInDungeon = useCallback(() => {
    const sim = combatSimRef.current;
    if (!sim || !sim.isDungeonMode()) return;
    sim.reviveOnCurrentFloor();
    outcomeHandledRef.current = false;
    setBattleSummary(null);
    setCombatSnapshot(sim.getSnapshot());
    document.body.dataset.state = 'playing';
    setShellState('playing');
    showToast('Đã hồi sinh — toàn bộ cấp độ, chỉ số & trang bị được giữ nguyên!');
  }, [showToast]);

  const handleCycleTarget = useCallback(() => {
    const sim = combatSimRef.current;
    if (!sim?.isDungeonMode()) return;
    sim.cycleTarget();
    setCombatSnapshot(sim.getSnapshot());
  }, []);

  const handleToggleTowerMutator = useCallback(
    (mutatorId: TowerMutatorId) => {
      commitSave((prev) => {
        const cur = prev.progression.activeTowerMutators ?? [];
        const next = cur.includes(mutatorId)
          ? cur.filter((id) => id !== mutatorId)
          : cur.length < MAX_ACTIVE_MUTATORS
            ? [...cur, mutatorId]
            : cur;
        return {
          ...prev,
          progression: {
            ...prev.progression,
            activeTowerMutators: sanitizeActiveMutators(next),
          },
        };
      });
    },
    [commitSave],
  );

  const handleSelectDungeonContract = useCallback(
    (contractId: string | null) => {
      commitSave((prev) => ({
        ...prev,
        progression: {
          ...prev.progression,
          selectedContractId: contractId,
        },
      }));
    },
    [commitSave],
  );

  const handleToggleRiftModifier = useCallback((id: RiftModifierId) => {
    commitSave((prev) => {
      const current = sanitizeRiftModifiers(prev.progression.activeRiftModifiers);
      const next = current.includes(id) ? current.filter((active) => active !== id) : sanitizeRiftModifiers([...current, id]);
      return {
        ...prev,
        progression: { ...prev.progression, activeRiftModifiers: next },
      };
    });
  }, [commitSave]);

  const handleInteractDungeonEvent = useCallback((eventId?: string, choiceId?: string) => {
    const sim = combatSimRef.current;
    if (!sim || !sim.isDungeonMode()) return;
    if (sim.interactDungeonEvent(eventId, choiceId)) {
      soundEngine.playForge();
      setCombatSnapshot(sim.getSnapshot());
    }
  }, []);

  const handleDismissEventChoice = useCallback(() => {
    const sim = combatSimRef.current;
    if (!sim) return;
    sim.dismissEventChoice();
    setCombatSnapshot(sim.getSnapshot());
  }, []);

  const toggleMute = useCallback(() => {
    commitSave((prev) => {
      const muted = !prev.settings.muted;
      soundEngine.setMuted(muted);
      return { ...prev, settings: { ...prev.settings, muted } };
    });
  }, [commitSave]);

  // Auto-pause live combat when the app is backgrounded or the phone is rotated to portrait,
  // and flush the save on hide so the offline clock starts when the player actually leaves
  useEffect(() => {
    const pauseIfInCombat = () => {
      if (shellStateRef.current !== 'playing' || sceneModeRef.current !== 'combat') return;
      heldKeysRef.current.clear();
      touchMoveRef.current = { x: 0, z: 0 };
      manualChannelBtnRef.current = false;
      document.body.dataset.state = 'paused';
      setShellState('paused');
    };
    const flushSave = () => {
      if (shellStateRef.current !== 'title') saveProgress(saveRef.current);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        pauseIfInCombat();
        flushSave();
      }
    };
    const portraitTouch = window.matchMedia(PORTRAIT_PHONE_QUERY);
    const onOrientation = () => {
      if (portraitTouch.matches) pauseIfInCombat();
    };
    const heartbeat = window.setInterval(() => {
      if (document.visibilityState === 'visible' && shellStateRef.current === 'playing') flushSave();
    }, HEARTBEAT_SAVE_MS);

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flushSave);
    portraitTouch.addEventListener('change', onOrientation);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flushSave);
      portraitTouch.removeEventListener('change', onOrientation);
      window.clearInterval(heartbeat);
    };
  }, [saveProgress]);

  useEffect(() => {
    if (shellState === 'paused') saveProgress(saveRef.current);
  }, [saveProgress, shellState]);

  // Global keyboard controls + focus/blur safety (clear held keys on blur)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const isTextField =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

      if (isTextField && e.code !== 'Escape') return;

      const curShell = shellStateRef.current;
      const curMode = sceneModeRef.current;

      if (curShell === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          if (target?.closest('button, a[href]')) return;
          e.preventDefault();
          handleStartFromTitle();
        }
        return;
      }

      if (curShell === 'paused') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          document.body.dataset.state = 'playing';
          setShellState('playing');
        }
        return;
      }

      if (curShell === 'gameover') {
        if (e.code === 'Enter' && lastCombatReqRef.current) {
          e.preventDefault();
          startCombat(lastCombatReqRef.current);
        }
        return;
      }

      // Playing state
      if (e.code === 'KeyM') {
        e.preventDefault();
        toggleMute();
        return;
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        spellKeyStartsRef.current.clear();
        if (curMode === 'combat' && inDungeonBagRef.current) {
          setInDungeonBagOpen(false);
        } else if (curMode !== 'combat' && activePanelRef.current !== 'none') {
          setActivePanel('none');
        } else {
          heldKeysRef.current.clear();
          document.body.dataset.state = 'paused';
          setShellState('paused');
        }
        return;
      }

      if (e.code === 'KeyP') {
        e.preventDefault();
        heldKeysRef.current.clear();
        spellKeyStartsRef.current.clear();
        document.body.dataset.state = 'paused';
        setShellState('paused');
        return;
      }

      if (curMode !== 'combat') {
        if (e.code === 'KeyH') {
          e.preventDefault();
          setDockCollapsed((v) => !v);
        }
        return;
      }

      if (e.code === 'KeyC') {
        e.preventDefault();
        heldKeysRef.current.clear();
        spellKeyStartsRef.current.clear();
        setInDungeonBagOpen((v) => !v);
        return;
      }

      if (inDungeonBagRef.current || target?.closest('[role="dialog"], [data-game-input-scope="ui"]')) return;

      if (e.code === 'KeyT' && !e.ctrlKey && !e.metaKey && !e.altKey && combatSimRef.current?.isDungeonMode()) {
        e.preventDefault();
        if (!e.repeat) handleCycleTarget();
        return;
      }

      if (target instanceof HTMLButtonElement && (e.code === 'Space' || e.code === 'Enter')) return;

      // Live Combat controls
      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'KeyQ'
      ) {
        heldKeysRef.current.add(e.code);
        if (e.code.startsWith('Arrow')) e.preventDefault();
        return;
      }

      if (e.code === 'KeyE') {
        e.preventDefault();
        const sim = combatSimRef.current;
        if (sim && sim.isDungeonMode()) {
          if (sim.interactDungeonEvent()) {
            soundEngine.playForge();
            setCombatSnapshot(sim.getSnapshot());
          }
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        queuedDodgeRef.current = true;
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        queuedUltimateRef.current = true;
      } else if (e.code >= 'Digit1' && e.code <= 'Digit5') {
        e.preventDefault();
        if (e.repeat) return;
        const slotIdx = Number(e.code.charAt(5)) - 1;
        const unlocked = getUnlockedSpellSlots(saveRef.current.player.level);
        if (slotIdx >= unlocked) {
          showToast(
            `Ô phép ${slotIdx + 1} đang khóa — đạt Pháp Sư Cấp ${getSpellSlotUnlockLevel(slotIdx)} để mở!`,
          );
        } else {
          spellKeyStartsRef.current.set(e.code, e.timeStamp);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.code);
      const started = spellKeyStartsRef.current.get(e.code);
      if (started === undefined) return;
      spellKeyStartsRef.current.delete(e.code);
      if (shellStateRef.current !== 'playing' || sceneModeRef.current !== 'combat' || inDungeonBagRef.current) return;
      const slotIndex = Number(e.code.charAt(5)) - 1;
      queuedCastSlotRef.current = { slotIndex, isOmega: isOmegaHold((e.timeStamp - started) / 1000) };
    };

    const clearHeld = () => {
      heldKeysRef.current.clear();
      spellKeyStartsRef.current.clear();
      queuedCastSlotRef.current = null;
      touchMoveRef.current = { x: 0, z: 0 };
      manualChannelBtnRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearHeld);
    document.addEventListener('visibilitychange', clearHeld);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearHeld);
      document.removeEventListener('visibilitychange', clearHeld);
    };
  }, [handleCycleTarget, handleStartFromTitle, showToast, startCombat, toggleMute]);

  // Quest & Achievement Progress Evaluators
  const getQuestProgress = useCallback(
    (questId: string): number => {
      const q = QUESTS.find((item) => item.id === questId);
      return q ? getUiQuestProgress(save, q) : 0;
    },
    [save],
  );

  const getAchievementProgress = useCallback(
    (achId: string): number => {
      const ach = ACHIEVEMENTS.find((item) => item.id === achId);
      if (!ach) return 0;
      switch (ach.targetType) {
        case 'boss_kills_total':
          return Object.values(save.progression.defeatedBosses).reduce((a, b) => a + b, 0);
        case 'unique_bosses':
          return Object.values(save.progression.defeatedBosses).filter((n) => n > 0).length;
        case 'discover_reactions':
          return save.magic.discoveredReactions.length;
        case 'total_reactions':
          return save.progression.totalReactionsTriggered;
        case 'relic_count':
          return Object.values(save.inventory.relics).filter((lv) => lv > 0).length;
        case 'enhance_total':
          return save.progression.totalEnhances;
        case 'reach_level':
          return save.player.level;
        default:
          return 0;
      }
    },
    [save],
  );

  const unclaimedQuestCount = useMemo(() => {
    const readyQuests = QUESTS.filter(
      (q) =>
        !save.progression.claimedQuests.includes(q.id) &&
        getQuestProgress(q.id) >= q.targetCount,
    ).length;
    const readyAchievements = ACHIEVEMENTS.filter(
      (a) =>
        !(save.progression.claimedAchievements ?? []).includes(a.id) &&
        getAchievementProgress(a.id) >= a.targetCount,
    ).length;
    return readyQuests + readyAchievements;
  }, [
    save.progression.claimedQuests,
    save.progression.claimedAchievements,
    getQuestProgress,
    getAchievementProgress,
  ]);

  // Hub Action Handlers
  const handleLearnSpell = useCallback(
    (spellId: string) => {
      const spell = SPELL_MAP[spellId];
      if (!spell) return;
      const preview = learnSpellWithItems(saveRef.current, spellId);
      if (!preview.ok) {
        if (preview.error) showToast(preview.error);
        return;
      }
      commitSave((prev) => {
        const res = learnSpellWithItems(prev, spellId);
        if (!res.ok || !res.save) return prev;
        soundEngine.playForge();
        return res.save;
      });
      showToast(`Đã lĩnh hội phép: ${spell.name}`);
    },
    [commitSave, showToast],
  );

  const handleEquipSpell = useCallback(
    (slotIdx: number, spellId: string) => {
      const cur = saveRef.current;
      if (!isSpellSlotUnlocked(slotIdx, cur.player.level)) {
        showToast(
          `Ô phép ${slotIdx + 1} mở khóa ở Pháp Sư Cấp ${getSpellSlotUnlockLevel(slotIdx)}!`,
        );
        return;
      }
      if (!cur.magic.learnedSpells.includes(spellId)) {
        showToast('Hãy lĩnh hội phép này trước khi gắn vào ô phép.');
        return;
      }
      commitSave((prev) => {
        if (!isSpellSlotUnlocked(slotIdx, prev.player.level)) return prev;
        if (!prev.magic.learnedSpells.includes(spellId)) return prev;
        const nextEq = [...prev.magic.equippedSpells];
        while (nextEq.length < 5) nextEq.push(prev.magic.learnedSpells[0] ?? 'fire_basic');
        nextEq[slotIdx] = spellId;
        const nextBuilds = prev.player.savedBuilds.map((b, i) =>
          i === prev.player.activeBuildIndex ? { ...b, equippedSpells: nextEq } : b,
        );
        return {
          ...prev,
          player: { ...prev.player, savedBuilds: nextBuilds },
          magic: { ...prev.magic, equippedSpells: nextEq },
        };
      });
    },
    [commitSave, showToast],
  );

  const handleUpgradeMastery = useCallback(
    (spellId: string) => {
      const cur = saveRef.current.magic.spellMastery[spellId] ?? { level: 1, exp: 0 };
      if (cur.level >= 20) return;
      const missing = describeMissing(saveRef.current.player, { essence: cur.level * 180 });
      if (missing) {
        showToast(`${missing} để nâng Thông Thạo.`);
        return;
      }
      commitSave((prev) => {
        const cur = prev.magic.spellMastery[spellId] ?? { level: 1, exp: 0 };
        const cost = cur.level * 180;
        if (prev.player.essence < cost || cur.level >= 20) return prev;
        soundEngine.playForge();
        return {
          ...prev,
          player: { ...prev.player, essence: prev.player.essence - cost },
          magic: {
            ...prev.magic,
            spellMastery: {
              ...prev.magic.spellMastery,
              [spellId]: { level: cur.level + 1, exp: cur.exp },
            },
          },
        };
      });
    },
    [commitSave, showToast],
  );

  const handleUpgradeTalent = useCallback(
    (nodeId: string) => {
      const preview = upgradeTalentNode(saveRef.current, nodeId);
      if (!preview.ok) {
        if (preview.error) showToast(preview.error);
        return;
      }
      let nextSaveSnapshot: SaveGame | null = null;
      commitSave((prev) => {
        const res = upgradeTalentNode(prev, nodeId);
        if (!res.ok || !res.save) return prev;
        if (res.breakthroughUnlocked) soundEngine.playVictory();
        else soundEngine.playForge();
        nextSaveSnapshot = res.save;
        return res.save;
      });
      if (nextSaveSnapshot && combatSimRef.current) {
        const updated = nextSaveSnapshot as SaveGame;
        combatSimRef.current.hotUpdatePlayerStats(computePlayerStats(updated), updated.player.level, false);
        setCombatSnapshot(combatSimRef.current.getSnapshot());
      }
      if (preview.breakthroughUnlocked) {
        showToast('★ Đột phá thành công! Đã khai mở vĩnh viễn nhánh thiên phú này.');
      }
    },
    [commitSave, showToast],
  );

  const handleResetTalents = useCallback(() => {
    let nextSaveSnapshot: SaveGame | null = null;
    commitSave((prev) => {
      const nextSave = resetTalentPoints(prev);
      nextSaveSnapshot = nextSave;
      return nextSave;
    });
    if (nextSaveSnapshot && combatSimRef.current) {
      const updated = nextSaveSnapshot as SaveGame;
      combatSimRef.current.hotUpdatePlayerStats(computePlayerStats(updated), updated.player.level, false);
      setCombatSnapshot(combatSimRef.current.getSnapshot());
    }
    showToast('Đã tẩy toàn bộ điểm Thiên Phú (giữ nguyên các nhánh Đột Phá đã mở khóa).');
  }, [commitSave, showToast]);

  const handleSwitchBuild = useCallback(
    (buildIdx: number) => {
      commitSave((prev) => {
        const build = prev.player.savedBuilds[buildIdx];
        if (!build) return prev;
        const sanitizedSpells = ensureUnlockedSlotsEquipped(
          build.equippedSpells,
          prev.magic.learnedSpells,
          prev.player.level,
        );
        return {
          ...prev,
          player: { ...prev.player, activeBuildIndex: buildIdx },
          magic: {
            ...prev.magic,
            equippedSpells: sanitizedSpells,
            equippedAspects: build.equippedAspects
              ? { ...build.equippedAspects }
              : prev.magic.equippedAspects,
          },
          settings: { ...prev.settings, autoStrategy: build.strategy },
        };
      });
      showToast(`Đã chuyển sang Build ${buildIdx + 1}`);
    },
    [commitSave, showToast],
  );

  const handleEquipAspect = useCallback(
    (element: ElementId, aspectId: string) => {
      const asp = ASPECT_MAP[aspectId];
      if (!asp) return;
      commitSave((prev) => {
        const nextAspects = { ...(prev.magic.equippedAspects ?? {}), [element]: aspectId };
        const nextBuilds = prev.player.savedBuilds.map((b, i) =>
          i === prev.player.activeBuildIndex ? { ...b, equippedAspects: nextAspects } : b,
        );
        soundEngine.playForge();
        return {
          ...prev,
          player: { ...prev.player, savedBuilds: nextBuilds },
          magic: { ...prev.magic, equippedAspects: nextAspects },
        };
      });
      showToast(`Đã kích hoạt Khía Cạnh: ${asp.name}`);
    },
    [commitSave, showToast],
  );

  const handleUpdateProgression = useCallback((action: ProgressionAction) => {
    if (sceneModeRef.current !== 'sanctum') return;
    commitSave((prev) => updateProgression(prev, action));
  }, [commitSave]);

  useEffect(() => {
    viewportRef.current?.setSanctumFamiliar(save.player.familiar ?? null);
  }, [save.player.familiar]);

  const handleFreeCast = useCallback((spell: SpellDef) => {
    viewportRef.current?.triggerFreeCastVfx(spell.element, spell.tier, spell.projectileCount);
    soundEngine.playCast(spell.element);
  }, []);

  // Elemental Laboratory 3D Song Pháp / Tam Pháp Collision
  const handleRunLabCollision = useCallback(
    (elements: ElementId[]): ReactionDef | null => {
      const reaction = findReactionByElements(elements);
      viewportRef.current?.triggerLabCollisionVfx(elements, Boolean(reaction?.isTri));
      soundEngine.playReaction(Boolean(reaction?.isTri));

      if (reaction && !saveRef.current.magic.discoveredReactions.includes(reaction.id)) {
        commitSave((prev) => ({
          ...prev,
          magic: {
            ...prev.magic,
            discoveredReactions: Array.from(
              new Set([...prev.magic.discoveredReactions, reaction.id]),
            ),
          },
        }));
        showToast(`Khám phá phản ứng mới: ${reaction.name}!`);
      }
      return reaction;
    },
    [commitSave, showToast],
  );

  const handleSaveExperiment = useCallback(
    (elements: ElementId[], reaction: ReactionDef | null) => {
      if (!reaction) return;
      commitSave((prev) => {
        if (prev.magic.savedExperiments.some((e) => e.reactionId === reaction.id)) return prev;
        return {
          ...prev,
          magic: {
            ...prev.magic,
            savedExperiments: [
              {
                id: `exp_${Date.now().toString(36)}`,
                elements,
                reactionId: reaction.id,
                reactionName: reaction.name,
                createdAt: Date.now(),
              },
              ...prev.magic.savedExperiments,
            ].slice(0, 16),
          },
        };
      });
      showToast(`Đã lưu thí nghiệm: ${reaction.name}`);
    },
    [commitSave, showToast],
  );

  // Forge 6 Operations
  const handleEnhanceItem = useCallback(
    (uid: string) => {
      const item = saveRef.current.inventory.items.find((i) => i.uid === uid);
      if (!item) return;
      if (item.enhanceLevel >= MAX_ENHANCE_LEVEL) {
        showToast(`Đã đạt cường hóa tối đa +${MAX_ENHANCE_LEVEL}.`);
        return;
      }
      const missing = describeMissing(saveRef.current.player, getEnhanceCost(item));
      if (missing) {
        showToast(`${missing} để cường hóa.`);
        return;
      }
      commitSave((prev) => {
        const target = prev.inventory.items.find((i) => i.uid === uid);
        if (!target || target.enhanceLevel >= MAX_ENHANCE_LEVEL) return prev;
        const cost = getEnhanceCost(target);
        if (prev.player.essence < cost.essence || prev.player.holyDust < cost.holyDust) return prev;
        soundEngine.playForge();
        return {
          ...prev,
          player: {
            ...prev.player,
            essence: prev.player.essence - cost.essence,
            holyDust: prev.player.holyDust - cost.holyDust,
          },
          progression: {
            ...prev.progression,
            totalEnhances: prev.progression.totalEnhances + 1,
          },
          inventory: {
            ...prev.inventory,
            items: prev.inventory.items.map((i) => (i.uid === uid ? enhanceEquipment(i) : i)),
          },
        };
      });
    },
    [commitSave, showToast],
  );

  const handleToggleLockAffix = useCallback(
    (uid: string, affixId: string) => {
      commitSave((prev) => ({
        ...prev,
        inventory: {
          ...prev.inventory,
          items: prev.inventory.items.map((i) =>
            i.uid === uid
              ? {
                  ...i,
                  affixes: i.affixes.map((af) =>
                    af.id === affixId ? { ...af, locked: !af.locked } : af,
                  ),
                }
              : i,
          ),
        },
      }));
    },
    [commitSave],
  );

  const handleReforgeItem = useCallback(
    (uid: string) => {
      const item = saveRef.current.inventory.items.find((i) => i.uid === uid);
      if (!item) return;
      const missing = describeMissing(saveRef.current.player, getReforgeCost(item));
      if (missing) {
        showToast(`${missing} để tẩy luyện.`);
        return;
      }
      commitSave((prev) => {
        const target = prev.inventory.items.find((i) => i.uid === uid);
        if (!target) return prev;
        const cost = getReforgeCost(target);
        if (prev.player.essence < cost.essence || prev.player.holyDust < cost.holyDust) return prev;
        soundEngine.playForge();
        const rng = new SeededRandom((Date.now() ^ target.basePower) >>> 0);
        return {
          ...prev,
          player: {
            ...prev.player,
            essence: prev.player.essence - cost.essence,
            holyDust: prev.player.holyDust - cost.holyDust,
          },
          inventory: {
            ...prev.inventory,
            items: prev.inventory.items.map((i) => (i.uid === uid ? reforgeEquipment(i, rng) : i)),
          },
        };
      });
      showToast('Đã tẩy luyện dòng thuộc tính!');
    },
    [commitSave, showToast],
  );

  const handleEngraveItem = useCallback(
    (uid: string, element: ElementId) => {
      const have = saveRef.current.inventory.materials[element] ?? 0;
      if (have < 3) {
        showToast(`Thiếu ${3 - have} tinh thể ${ELEMENTS[element].name} để khắc ấn.`);
        return;
      }
      commitSave((prev) => {
        const matCount = prev.inventory.materials[element] ?? 0;
        if (matCount < 3) return prev;
        soundEngine.playForge();
        const rng = new SeededRandom((Date.now() ^ matCount) >>> 0);
        return {
          ...prev,
          inventory: {
            ...prev.inventory,
            materials: { ...prev.inventory.materials, [element]: matCount - 3 },
            items: prev.inventory.items.map((i) =>
              i.uid === uid ? engraveEquipment(i, element, rng) : i,
            ),
          },
        };
      });
      showToast(`Đã khắc ấn nguyên tố ${ELEMENTS[element].name}!`);
    },
    [commitSave, showToast],
  );

  const handleAscendItem = useCallback(
    (uid: string) => {
      const item = saveRef.current.inventory.items.find((i) => i.uid === uid);
      if (!item || !getNextRarity(item.rarity)) return;
      const missing = describeMissing(saveRef.current.player, { essence: 600, astralShards: 1 });
      if (missing) {
        showToast(`${missing} để thăng phẩm.`);
        return;
      }
      commitSave((prev) => {
        const target = prev.inventory.items.find((i) => i.uid === uid);
        if (!target || !getNextRarity(target.rarity)) return prev;
        if (prev.player.essence < 600 || prev.player.astralShards < 1) return prev;
        soundEngine.playForge();
        const rng = new SeededRandom((Date.now() ^ target.itemLevel) >>> 0);
        return {
          ...prev,
          player: {
            ...prev.player,
            essence: prev.player.essence - 600,
            astralShards: prev.player.astralShards - 1,
          },
          inventory: {
            ...prev.inventory,
            items: prev.inventory.items.map((i) =>
              i.uid === uid ? ascendEquipmentRarity(i, rng) : i,
            ),
          },
        };
      });
      showToast('Thăng phẩm chất trang bị thành công!');
    },
    [commitSave, showToast],
  );

  const handleCraftTargeted = useCallback(
    (slot: EquipmentSlot, setId: EquipmentSetId) => {
      const cur = saveRef.current;
      if (cur.inventory.items.length >= MAX_INVENTORY_CAPACITY) {
        showToast(`Túi đồ đã đầy (${MAX_INVENTORY_CAPACITY}/${MAX_INVENTORY_CAPACITY}) — hãy tháo dỡ trang bị cũ!`);
        return;
      }
      const missing = describeMissing(cur.player, { essence: 380, holyDust: 4 });
      if (missing) {
        showToast(`${missing} để chế tạo.`);
        return;
      }
      commitSave((prev) => {
        if (
          prev.inventory.items.length >= MAX_INVENTORY_CAPACITY ||
          prev.player.essence < 380 ||
          prev.player.holyDust < 4
        ) {
          return prev;
        }
        soundEngine.playForge();
        const rng = new SeededRandom((Date.now() ^ prev.player.level) >>> 0);
        const crafted = generateEquipmentItem({
          rng,
          itemLevel: prev.player.level,
          slot,
          setId,
        });
        return {
          ...prev,
          player: {
            ...prev.player,
            essence: prev.player.essence - 380,
            holyDust: prev.player.holyDust - 4,
          },
          inventory: {
            ...prev.inventory,
            items: [crafted, ...prev.inventory.items],
          },
        };
      });
      showToast('Chế tạo trang bị mới thành công!');
    },
    [commitSave, showToast],
  );

  const handleSynthesizeCore = useCallback(
    (element: ElementId) => {
      const preview = synthesizeBreakthroughCore(saveRef.current, element);
      if (!preview.ok) {
        if (preview.error) showToast(preview.error);
        return;
      }
      commitSave((prev) => {
        const res = synthesizeBreakthroughCore(prev, element);
        if (!res.ok || !res.save) return prev;
        soundEngine.playVictory();
        return res.save;
      });
      showToast(`Đã điều chế thành công ${BREAKTHROUGH_CORE_META[element].name}!`);
    },
    [commitSave, showToast],
  );

  const handleSynthesizeTome = useCallback(
    (tomeType: SpellTomeType, crystalElement: ElementId) => {
      const preview = synthesizeSpellTome(saveRef.current, tomeType, crystalElement);
      if (!preview.ok) {
        if (preview.error) showToast(preview.error);
        return;
      }
      commitSave((prev) => {
        const res = synthesizeSpellTome(prev, tomeType, crystalElement);
        if (!res.ok || !res.save) return prev;
        soundEngine.playVictory();
        return res.save;
      });
      showToast(`Đã điều chế thành công ${SPELL_TOME_META[tomeType].name}!`);
    },
    [commitSave, showToast],
  );

  const handleTransferEnhance = useCallback(
    (sourceUid: string, targetUid: string) => {
      const items = saveRef.current.inventory.items;
      const srcItem = items.find((i) => i.uid === sourceUid);
      const dstItem = items.find((i) => i.uid === targetUid);
      if (!srcItem || !dstItem || srcItem.enhanceLevel <= 0) return;
      // Never wipe the source's levels when the target would gain nothing
      if (transferEnhancement(srcItem, dstItem).transferredLevels <= 0) {
        showToast('Trang bị đích đã có cấp cường hóa cao hơn — chuyển giao không có lợi.');
        return;
      }
      commitSave((prev) => {
        const src = prev.inventory.items.find((i) => i.uid === sourceUid);
        const dst = prev.inventory.items.find((i) => i.uid === targetUid);
        if (!src || !dst || src.enhanceLevel <= 0) return prev;
        soundEngine.playForge();
        const res = transferEnhancement(src, dst);
        return {
          ...prev,
          inventory: {
            ...prev.inventory,
            items: prev.inventory.items.map((i) => {
              if (i.uid === sourceUid) return res.source;
              if (i.uid === targetUid) return res.target;
              return i;
            }),
          },
        };
      });
      showToast('Đã chuyển giao 75% cấp cường hóa!');
    },
    [commitSave, showToast],
  );

  const handleDismantleItem = useCallback(
    (uid: string) => {
      const cur = saveRef.current;
      const target = cur.inventory.items.find((i) => i.uid === uid);
      if (!target || Object.values(cur.inventory.equipped).includes(uid)) return;
      if (target.locked) {
        showToast('Trang bị đang được Khóa — hãy Mở Khóa trước khi tháo dỡ.');
        return;
      }
      const yld = getDismantleYield(target);
      commitSave((prev) => {
        if (Object.values(prev.inventory.equipped).includes(uid)) return prev;
        const item = prev.inventory.items.find((i) => i.uid === uid);
        if (!item || item.locked) return prev;
        const nextMats = { ...prev.inventory.materials };
        if (yld.materialElement && yld.materialAmount > 0) {
          nextMats[yld.materialElement] = (nextMats[yld.materialElement] ?? 0) + yld.materialAmount;
        }
        soundEngine.playForge();
        return {
          ...prev,
          player: {
            ...prev.player,
            essence: prev.player.essence + yld.essence,
            holyDust: prev.player.holyDust + yld.holyDust,
          },
          progression: {
            ...prev.progression,
            totalDismantles: (prev.progression.totalDismantles ?? 0) + 1,
          },
          inventory: {
            ...prev.inventory,
            materials: nextMats,
            items: prev.inventory.items.filter((i) => i.uid !== uid),
          },
        };
      });
      showToast(`Đã tháo dỡ ${target.name} (+${yld.essence} Tinh Hoa, +${yld.holyDust} Bụi)`);
    },
    [commitSave, showToast],
  );

  const handleOpenArcaneChest = useCallback(() => {
    const cur = saveRef.current;
    if (cur.inventory.items.length >= MAX_INVENTORY_CAPACITY) {
      showToast(`Túi đồ đã đầy (${MAX_INVENTORY_CAPACITY}/${MAX_INVENTORY_CAPACITY}) — hãy tháo dỡ trang bị cũ!`);
      return;
    }
    const missing = describeMissing(cur.player, { essence: ARCANE_CHEST_COST });
    if (missing) {
      showToast(`${missing} để mở rương.`);
      return;
    }
    const rng = new SeededRandom((Date.now() ^ cur.inventory.items.length ^ cur.player.essence) >>> 0);
    const currentPity = cur.progression.pityCounters ?? DEFAULT_LOOT_PITY_STATE;
    const { item: rolled, nextPity, pityTriggered } = openArcaneChestWithPity(
      rng,
      cur.player.level,
      currentPity,
    );
    commitSave((prev) => {
      if (
        prev.inventory.items.length >= MAX_INVENTORY_CAPACITY ||
        prev.player.essence < ARCANE_CHEST_COST
      ) {
        return prev;
      }
      soundEngine.playVictory();
      return {
        ...prev,
        player: {
          ...prev.player,
          essence: prev.player.essence - ARCANE_CHEST_COST,
        },
        progression: {
          ...prev.progression,
          pityCounters: nextPity,
        },
        inventory: {
          ...prev.inventory,
          items: [rolled, ...prev.inventory.items],
        },
      };
    });
    setRevealedChestUid(rolled.uid);
    if (pityTriggered === 'mythic') {
      showToast(`★ BẢO HIỂM THẦN THOẠI KÍCH HOẠT! Nhận ${rolled.name}!`);
    } else if (pityTriggered === 'legendary') {
      showToast(`★ BẢO HIỂM HUYỀN THOẠI! Nhận ${rolled.name}!`);
    } else {
      showToast(`Mở Rương Cổ Ngữ nhận được: ${rolled.name}!`);
    }
  }, [commitSave, showToast]);

  // Doc 02: Rune Sockets, Tempering, Restore Stone, Lock Item, Auto-Salvage & Economy Sinks
  const handleSocketRune = useCallback(
    (uid: string, slotIndex: number, runeId: import('./core/types').RuneId) => {
      const cur = saveRef.current;
      if ((cur.inventory.runes?.[runeId] ?? 0) <= 0) {
        showToast(`Bạn không có ${RUNES[runeId].nameVi} trong kho.`);
        return;
      }
      let wordBanner: string | null = null;
      commitSave((prev) => {
        const have = prev.inventory.runes?.[runeId] ?? 0;
        if (have <= 0) return prev;
        const target = prev.inventory.items.find((i) => i.uid === uid);
        if (!target) return prev;
        const res = socketRune(target, slotIndex, runeId);
        if (!res.changed) return prev;
        const nextRunes = { ...(prev.inventory.runes ?? {}) };
        nextRunes[runeId] = Math.max(0, have - 1);
        if (res.returnedRune) {
          nextRunes[res.returnedRune] = (nextRunes[res.returnedRune] ?? 0) + 1;
        }
        const rw = findActiveRuneWord(res.item.sockets);
        if (rw) wordBanner = rw.nameVi;
        soundEngine.playForge();
        return {
          ...prev,
          inventory: {
            ...prev.inventory,
            runes: nextRunes,
            items: prev.inventory.items.map((i) => (i.uid === uid ? res.item : i)),
          },
        };
      });
      if (wordBanner) {
        showToast(`✦ Kích hoạt Từ Ngữ Cổ Ngữ [${wordBanner}]!`);
      } else {
        showToast(`Đã khảm ${RUNES[runeId].nameVi} thành công!`);
      }
    },
    [commitSave, showToast],
  );

  const handleUnsocketRune = useCallback(
    (uid: string, slotIndex: number) => {
      let removedName: string | null = null;
      commitSave((prev) => {
        const target = prev.inventory.items.find((i) => i.uid === uid);
        if (!target) return prev;
        const res = unsocketRune(target, slotIndex);
        if (!res.changed || !res.removedRune) return prev;
        removedName = RUNES[res.removedRune].nameVi;
        const nextRunes = { ...(prev.inventory.runes ?? {}) };
        nextRunes[res.removedRune] = (nextRunes[res.removedRune] ?? 0) + 1;
        soundEngine.playForge();
        return {
          ...prev,
          inventory: {
            ...prev.inventory,
            runes: nextRunes,
            items: prev.inventory.items.map((i) => (i.uid === uid ? res.item : i)),
          },
        };
      });
      if (removedName) showToast(`Đã tháo ${removedName} miễn phí về kho.`);
    },
    [commitSave, showToast],
  );

  const handlePunchSocket = useCallback(
    (uid: string) => {
      const cur = saveRef.current;
      const target = cur.inventory.items.find((i) => i.uid === uid);
      if (!target || !canAddSocketWithHammer(target)) return;
      if ((cur.inventory.runeHammers ?? 0) <= 0) {
        showToast('Thiếu Búa Cổ Ngữ (rơi từ Boss Tháp Tầng 5+).');
        return;
      }
      commitSave((prev) => {
        if ((prev.inventory.runeHammers ?? 0) <= 0) return prev;
        const t = prev.inventory.items.find((i) => i.uid === uid);
        if (!t) return prev;
        const res = addSocketWithHammer(t);
        if (!res.added) return prev;
        soundEngine.playVictory();
        return {
          ...prev,
          inventory: {
            ...prev.inventory,
            runeHammers: (prev.inventory.runeHammers ?? 1) - 1,
            items: prev.inventory.items.map((i) => (i.uid === uid ? res.item : i)),
          },
        };
      });
      showToast('Đã dùng Búa Cổ Ngữ mở thêm 1 lỗ Khảm (tối đa 2 lỗ)!');
    },
    [commitSave, showToast],
  );

  const handleTemperItem = useCallback(
    (uid: string, recipeId: import('./core/types').TemperRecipeId) => {
      const cur = saveRef.current;
      const target = cur.inventory.items.find((i) => i.uid === uid);
      if (!target || !canTemperEquipment(target)) {
        showToast('Trang bị đã hết lượt Tôi Luyện (hoặc chưa đạt phẩm Sử Thi).');
        return;
      }
      const missing = describeMissing(cur.player, {
        essence: TEMPER_ESSENCE_COST,
        holyDust: TEMPER_DUST_COST,
      });
      if (missing) {
        showToast(`${missing} để Tôi Luyện.`);
        return;
      }
      let rolledText = '';
      commitSave((prev) => {
        if (
          prev.player.essence < TEMPER_ESSENCE_COST ||
          prev.player.holyDust < TEMPER_DUST_COST
        ) {
          return prev;
        }
        const t = prev.inventory.items.find((i) => i.uid === uid);
        if (!t) return prev;
        const rng = new SeededRandom((Date.now() ^ t.basePower ^ (t.temperCharges ?? 5)) >>> 0);
        const res = temperEquipment(t, recipeId, rng);
        if (!res) return prev;
        rolledText = `+${res.rolled.value}${res.rolled.isPercent ? '%' : ''} ${res.rolled.label}`;
        soundEngine.playForge();
        return {
          ...prev,
          player: {
            ...prev.player,
            essence: prev.player.essence - TEMPER_ESSENCE_COST,
            holyDust: prev.player.holyDust - TEMPER_DUST_COST,
          },
          inventory: {
            ...prev.inventory,
            items: prev.inventory.items.map((i) => (i.uid === uid ? res.item : i)),
          },
        };
      });
      if (rolledText) {
        showToast(`Tôi Luyện [${TEMPER_RECIPES[recipeId].nameVi}]: ${rolledText}!`);
      }
    },
    [commitSave, showToast],
  );

  const handleRestoreTemper = useCallback(
    (uid: string) => {
      const cur = saveRef.current;
      const target = cur.inventory.items.find((i) => i.uid === uid);
      if (!target || !canRestoreTemperCharges(target)) {
        showToast('Trang bị này không thể phục hồi lượt Tôi Luyện thêm lần nữa.');
        return;
      }
      if ((cur.inventory.restoreStones ?? 0) <= 0) {
        showToast('Thiếu Tinh Thạch Phục Hồi (rơi từ Boss Tháp Tầng 5+).');
        return;
      }
      commitSave((prev) => {
        if ((prev.inventory.restoreStones ?? 0) <= 0) return prev;
        const t = prev.inventory.items.find((i) => i.uid === uid);
        if (!t) return prev;
        const res = restoreTemperCharges(t);
        if (!res.restored) return prev;
        soundEngine.playVictory();
        return {
          ...prev,
          inventory: {
            ...prev.inventory,
            restoreStones: (prev.inventory.restoreStones ?? 1) - 1,
            items: prev.inventory.items.map((i) => (i.uid === uid ? res.item : i)),
          },
        };
      });
      showToast(`Đã phục hồi ${MAX_TEMPER_CHARGES}/${MAX_TEMPER_CHARGES} lượt Tôi Luyện!`);
    },
    [commitSave, showToast],
  );

  const handleToggleLockItem = useCallback(
    (uid: string) => {
      let lockedNow = false;
      commitSave((prev) => ({
        ...prev,
        inventory: {
          ...prev.inventory,
          items: prev.inventory.items.map((i) => {
            if (i.uid !== uid) return i;
            lockedNow = !i.locked;
            return { ...i, locked: lockedNow };
          }),
        },
      }));
      showToast(lockedNow ? 'Đã khóa trang bị (chống tháo dỡ & tự động hủy).' : 'Đã mở khóa trang bị.');
    },
    [commitSave, showToast],
  );

  const handleTransmuteMaterials = useCallback(
    (sourceEl: ElementId, targetEl: ElementId) => {
      if (sourceEl === targetEl) {
        showToast('Hãy chọn 2 nguyên tố khác nhau để chuyển hóa.');
        return;
      }
      const cur = saveRef.current;
      if ((cur.inventory.materials[sourceEl] ?? 0) < TRANSMUTE_CRYSTAL_IN) {
        showToast(`Thiếu Tinh Thể ${ELEMENTS[sourceEl].name} (cần ${TRANSMUTE_CRYSTAL_IN}).`);
        return;
      }
      const missing = describeMissing(cur.player, { essence: TRANSMUTE_ESSENCE_COST });
      if (missing) {
        showToast(`${missing} để chuyển hóa.`);
        return;
      }
      commitSave((prev) => {
        const res = transmuteMaterials(prev.inventory.materials, prev.player.essence, sourceEl, targetEl);
        if (!res) return prev;
        soundEngine.playForge();
        return {
          ...prev,
          player: { ...prev.player, essence: res.essence },
          inventory: { ...prev.inventory, materials: res.materials },
        };
      });
      showToast(
        `Đã chuyển hóa ${TRANSMUTE_CRYSTAL_IN} ${ELEMENTS[sourceEl].name} → +${TRANSMUTE_CRYSTAL_OUT} ${ELEMENTS[targetEl].name}!`,
      );
    },
    [commitSave, showToast],
  );

  const handleCraftRune = useCallback(
    (runeId: import('./core/types').RuneId) => {
      const cur = saveRef.current;
      const def = RUNES[runeId];
      if (def.element && (cur.inventory.materials[def.element] ?? 0) < RUNE_CRAFT_CRYSTALS) {
        showToast(`Thiếu Tinh Thể ${ELEMENTS[def.element].name} (cần ${RUNE_CRAFT_CRYSTALS}).`);
        return;
      }
      const missing = describeMissing(cur.player, {
        essence: def.element ? RUNE_CRAFT_ESSENCE : TACTICAL_RUNE_ESSENCE_COST,
        holyDust: def.element ? 0 : TACTICAL_RUNE_DUST_COST,
      });
      if (missing) {
        showToast(`${missing} để ghép ${def.nameVi}.`);
        return;
      }
      commitSave((prev) => {
        const res = craftRune(prev.inventory.materials, prev.player.essence, prev.player.holyDust, runeId);
        if (!res) return prev;
        soundEngine.playVictory();
        const nextRunes = { ...(prev.inventory.runes ?? {}) };
        nextRunes[runeId] = (nextRunes[runeId] ?? 0) + 1;
        return {
          ...prev,
          player: { ...prev.player, essence: res.essence, holyDust: res.holyDust },
          inventory: { ...prev.inventory, materials: res.materials, runes: nextRunes },
        };
      });
      showToast(`Đã ghép thành công ${def.nameVi}!`);
    },
    [commitSave, showToast],
  );

  const handleUpdateAutoSalvage = useCallback(
    (config: import('./core/types').AutoSalvageConfig) => {
      commitSave((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          autoSalvage: config,
        },
      }));
    },
    [commitSave],
  );

  // RPG Attribute Allocation (INT / VIT / WIS / AGI) with live mid-dungeon hot-update
  const handleAllocateAttribute = useCallback(
    (key: AttributeKey, amount: number) => {
      let nextSaveSnapshot: SaveGame | null = null;
      commitSave((prev) => {
        const attrs = prev.player.attributes ?? { ...DEFAULT_PLAYER_ATTRIBUTES };
        const total = totalAttributePointsForLevel(prev.player.level);
        const spent = spentAttributePoints(attrs);
        const free = Math.max(0, total - spent);
        const add = Math.min(free, Math.max(1, amount));
        if (add <= 0) return prev;
        soundEngine.playForge();
        const nextSave: SaveGame = {
          ...prev,
          player: {
            ...prev.player,
            attributes: {
              ...attrs,
              [key]: (attrs[key] ?? 0) + add,
            },
          },
        };
        nextSaveSnapshot = nextSave;
        return nextSave;
      });
      if (nextSaveSnapshot && combatSimRef.current) {
        const updated = nextSaveSnapshot as SaveGame;
        combatSimRef.current.hotUpdatePlayerStats(computePlayerStats(updated), updated.player.level, false);
        setCombatSnapshot(combatSimRef.current.getSnapshot());
      }
    },
    [commitSave],
  );

  const handleResetAttributes = useCallback(() => {
    let nextSaveSnapshot: SaveGame | null = null;
    commitSave((prev) => {
      const nextSave: SaveGame = {
        ...prev,
        player: {
          ...prev.player,
          attributes: { int: 0, vit: 0, wis: 0, agi: 0 },
        },
      };
      nextSaveSnapshot = nextSave;
      return nextSave;
    });
    if (nextSaveSnapshot && combatSimRef.current) {
      const updated = nextSaveSnapshot as SaveGame;
      combatSimRef.current.hotUpdatePlayerStats(computePlayerStats(updated), updated.player.level, false);
      setCombatSnapshot(combatSimRef.current.getSnapshot());
    }
    showToast('Đã tẩy toàn bộ Điểm Tiềm Năng — có thể phân bổ lại ngay!');
  }, [commitSave, showToast]);

  // Inventory & Relic Actions (also hot-update live combat stats when equipped mid-dungeon!)
  const handleEquipItem = useCallback(
    (uid: string) => {
      commitSave((prev) => {
        const item = prev.inventory.items.find((i) => i.uid === uid);
        if (!item || prev.inventory.equipped[item.slot] === uid) return prev;
        soundEngine.playForge();
        return {
          ...prev,
          inventory: {
            ...prev.inventory,
            equipped: { ...prev.inventory.equipped, [item.slot]: item.uid },
          },
        };
      });
    },
    [commitSave],
  );

  const handleUpgradeRelic = useCallback(
    (relicId: string) => {
      const lvNow = saveRef.current.inventory.relics[relicId] ?? 0;
      const missing = describeMissing(saveRef.current.player, { essence: (lvNow + 1) * 420 });
      if (missing) {
        showToast(`${missing} để nâng Cổ Vật.`);
        return;
      }
      let nextSaveSnapshot: SaveGame | null = null;
      commitSave((prev) => {
        const curLv = prev.inventory.relics[relicId] ?? 0;
        const cost = (curLv + 1) * 420;
        if (prev.player.essence < cost) return prev;
        soundEngine.playForge();
        const nextSave: SaveGame = {
          ...prev,
          player: { ...prev.player, essence: prev.player.essence - cost },
          inventory: {
            ...prev.inventory,
            relics: { ...prev.inventory.relics, [relicId]: curLv + 1 },
          },
        };
        nextSaveSnapshot = nextSave;
        return nextSave;
      });
      if (nextSaveSnapshot && combatSimRef.current) {
        const updated = nextSaveSnapshot as SaveGame;
        combatSimRef.current.hotUpdatePlayerStats(computePlayerStats(updated), updated.player.level, false);
        setCombatSnapshot(combatSimRef.current.getSnapshot());
      }
      showToast('Đã nâng cấp Cổ Vật!');
    },
    [commitSave, showToast],
  );

  // Quests
  const handleClaimQuest = useCallback(
    (questId: string) => {
      const q = QUESTS.find((item) => item.id === questId);
      if (!q) return;
      const cur = saveRef.current;
      const previewLv = applyExpAndLevelUp(cur.player.level, cur.player.exp, q.rewardExp);
      const newlyUnlocked = getNewlyUnlockedSpellSlots(cur.player.level, previewLv.level);
      commitSave((prev) => {
        if (prev.progression.claimedQuests.includes(questId)) return prev;
        soundEngine.playVictory();
        const lv = applyExpAndLevelUp(prev.player.level, prev.player.exp, q.rewardExp);
        const nextRelics = { ...prev.inventory.relics };
        if (q.rewardRelicId) {
          nextRelics[q.rewardRelicId] = (nextRelics[q.rewardRelicId] ?? 0) + 1;
        }
        const nextCores = { ...getPlayerBreakthroughCores(prev) };
        if (q.rewardCoreElement && q.rewardCoreCount) {
          nextCores[q.rewardCoreElement] = (nextCores[q.rewardCoreElement] ?? 0) + q.rewardCoreCount;
        }
        const nextTomes = { ...getPlayerSpellTomes(prev) };
        if (q.rewardTomeType && q.rewardTomeCount) {
          nextTomes[q.rewardTomeType] = (nextTomes[q.rewardTomeType] ?? 0) + q.rewardTomeCount;
        }
        const nextEquippedSpells =
          lv.level > prev.player.level
            ? ensureUnlockedSlotsEquipped(prev.magic.equippedSpells, prev.magic.learnedSpells, lv.level)
            : prev.magic.equippedSpells;
        return {
          ...prev,
          player: {
            ...prev.player,
            level: lv.level,
            exp: lv.exp,
            essence: prev.player.essence + q.rewardEssence,
            astralShards: prev.player.astralShards + q.rewardShards,
          },
          progression: {
            ...prev.progression,
            claimedQuests: [...prev.progression.claimedQuests, questId],
          },
          magic: {
            ...prev.magic,
            equippedSpells: nextEquippedSpells,
          },
          inventory: {
            ...prev.inventory,
            relics: nextRelics,
            breakthroughCores: nextCores,
            spellTomes: nextTomes,
          },
        };
      });
      if (newlyUnlocked.length > 0) {
        showToast(
          `Hoàn thành ${q.title} · Mở khóa Ô Phép ${newlyUnlocked.map((i) => i + 1).join(', ')}!`,
        );
      } else {
        showToast(`Hoàn thành nhiệm vụ: ${q.title}`);
      }
    },
    [commitSave, showToast],
  );

  const handleClaimAchievement = useCallback(
    (achId: string) => {
      const ach = ACHIEVEMENTS.find((item) => item.id === achId);
      if (!ach) return;
      commitSave((prev) => {
        const claimed = prev.progression.claimedAchievements ?? [];
        if (claimed.includes(achId)) return prev;
        soundEngine.playVictory();
        return {
          ...prev,
          player: {
            ...prev.player,
            essence: prev.player.essence + ach.rewardEssence,
            astralShards: prev.player.astralShards + ach.rewardShards,
          },
          progression: {
            ...prev.progression,
            claimedAchievements: [...claimed, achId],
          },
        };
      });
      showToast(`Đạt Thành Tựu: ${ach.title}!`);
    },
    [commitSave, showToast],
  );

  // Offline Idle
  const handleUpdateIdleConfig = useCallback(
    (activity: IdleActivityType, targetAreaId: string, targetBossId: string) => {
      commitSave((prev) => ({
        ...prev,
        idle: { ...prev.idle, activity, targetAreaId, targetBossId },
      }));
    },
    [commitSave],
  );

  // Dev-only (?dev=1): fast-forward the offline clock to QA the reward flow
  const handleSimulateOfflineClaim = useCallback(
    (hours: number) => {
      if (!IS_DEV) return;
      const cur = saveRef.current;
      const simulatedNow = cur.idle.lastLogoutAt + hours * 3600 * 1000;
      const report = calculateOfflineRewards(cur, simulatedNow, 1);
      if (!report) return;
      const nowMs = Date.now();
      const applied = applyOfflineReport(cur, report, nowMs);
      commitSave((prev) => applyOfflineReport(prev, report, nowMs).save);
      setOfflineReport(applied.report);
    },
    [commitSave],
  );

  // Rewards were already credited and saved when the report was created; this only dismisses it
  const handleClaimOfflineReport = useCallback(() => {
    if (!offlineReport) return;
    soundEngine.playVictory();
    setOfflineReport(null);
    showToast(`Đã nhận +${offlineReport.essence.toLocaleString()} Tinh Hoa từ Thám Hiểm Ngoại Tuyến!`);
  }, [offlineReport, showToast]);

  // Settings & Save Import/Export/Reset
  const handleChangeQuality = useCallback(
    (animationQuality: AnimationQuality) => {
      combatSimRef.current?.setReducedEffects(animationQuality === 'performance');
      commitSave((prev) => ({
        ...prev,
        settings: { ...prev.settings, animationQuality },
      }));
    },
    [commitSave],
  );

  const handleChangeSfxVolume = useCallback(
    (sfxVolume: number) => {
      soundEngine.setVolume(sfxVolume);
      commitSave((prev) => ({
        ...prev,
        settings: { ...prev.settings, sfxVolume },
      }));
    },
    [commitSave],
  );

  const handleToggleScreenShake = useCallback(() => {
    commitSave((prev) => {
      const screenShake = !(prev.settings.screenShake ?? true);
      viewportRef.current?.setScreenShakeEnabled(screenShake);
      return {
        ...prev,
        settings: { ...prev.settings, screenShake },
      };
    });
  }, [commitSave]);

  const handleCycleQuality = useCallback(() => {
    const cur = saveRef.current.settings.animationQuality;
    const next = QUALITY_ORDER[(QUALITY_ORDER.indexOf(cur) + 1) % QUALITY_ORDER.length];
    handleChangeQuality(next);
  }, [handleChangeQuality]);

  const handleExportJson = useCallback(() => {
    downloadJson(exportSaveToJson(saveRef.current), 'elemental-saga-save.json');
  }, []);

  const applySavedReplacement = useCallback((next: SaveGame) => {
    saveStatusRequest.current += 1;
    lastSaveError.current = undefined;
    setSaveNotice('Tiến trình đã được lưu trên thiết bị này.');
    saveRef.current = next;
    setSave(next);
    setStarterElement(next.player.starterElement ?? 'fire');
    setHasExistingSave(true);
    setOfflineReport(null);
    soundEngine.setMuted(next.settings.muted);
    soundEngine.setVolume(next.settings.sfxVolume);
    viewportRef.current?.setAnimationQuality(next.settings.animationQuality);
    viewportRef.current?.setScreenShakeEnabled(next.settings.screenShake);
  }, []);

  const handleImportJson = useCallback(async (text: string): Promise<string | null> => {
    const result = await importSaveGame(text, saveRef.current);
    if (!result.save) return result.error;
    applySavedReplacement(result.save);
    return null;
  }, [applySavedReplacement]);

  const handleRestorePreviousSave = useCallback(async (): Promise<string | null> => {
    const result = await restorePreviousSave(saveRef.current);
    if (!result.save) return result.error;
    applySavedReplacement(result.save);
    return null;
  }, [applySavedReplacement]);

  // Corrupt save flow (GDD §13.5): the player decides; nothing is overwritten silently
  const handleExportCorruptSave = useCallback(() => {
    if (!blockedSave) return;
    const raw = blockedSave.raw;
    downloadJson(typeof raw === 'string' ? raw : JSON.stringify(raw, null, 2), 'elemental-saga-save-can-khoi-phuc.json');
  }, [blockedSave]);

  const handleStartFreshAfterCorrupt = useCallback(async (): Promise<string | null> => {
    const result = await resetSaveGame();
    if (!result.save) return result.error;
    applySavedReplacement(result.save);
    setHasExistingSave(false);
    setBlockedSave(undefined);
    showToast('Đã cất bản lỗi và tạo tiến trình mới.');
    return null;
  }, [applySavedReplacement, showToast]);

  const handleResetSave = useCallback(async (): Promise<string | null> => {
    const result = await resetSaveGame('fire');
    if (!result.save) return result.error;
    applySavedReplacement(result.save);
    setHasExistingSave(false);
    setActivePanel('none');
    showToast('Đã khởi tạo lại tiến trình mới từ Cấp 1.');
    return null;
  }, [applySavedReplacement, showToast]);

  // Combat HUD interactive controls
  const handleToggleAuto = useCallback(() => {
    const sim = combatSimRef.current;
    if (!sim) return;
    const nextAuto = !sim.autoEnabled;
    sim.setAutoEnabled(nextAuto);
    setCombatSnapshot(sim.getSnapshot());
    commitSave((prev) => ({
      ...prev,
      settings: { ...prev.settings, autoBattleEnabled: nextAuto },
    }));
  }, [commitSave]);

  const handleChangeStrategy = useCallback(
    (strategy: AutoBattleStrategy) => {
      const sim = combatSimRef.current;
      if (sim) {
        sim.setStrategy(strategy);
        setCombatSnapshot(sim.getSnapshot());
      }
      commitSave((prev) => ({
        ...prev,
        settings: { ...prev.settings, autoStrategy: strategy },
      }));
    },
    [commitSave],
  );

  const inventoryShowsToast = shellState === 'playing' && (inDungeonBagOpen || activePanel === 'inventory');

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#0b0e17] text-[#f4efe4]">
      {/* Isolated Full-Viewport Three.js WebGL Mount (never re-mounted) */}
      <div
        ref={canvasMountRef}
        data-testid="game-viewport"
        className="fixed inset-0 w-full h-full"
      />

      {/* Non-intrusive Action Toast */}
      {toastText && !inventoryShowsToast && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 z-50 pointer-events-none bg-[#121a2e]/96 border border-[#e6b85c] text-[#fde047] px-3.5 py-2 rounded-lg text-xs font-bold shadow-xl max-w-[92vw] text-center ${
            sceneMode === 'combat' ? 'top-20 sm:top-24' : 'top-3'
          }`}
        >
          {toastText}
        </div>
      )}

      {/* TITLE SCREEN */}
      {shellState === 'title' && (
        <TitleScreen
          saveLoading={!saveReady}
          saveWarning={lastSaveError.current}
          hasExistingSave={hasExistingSave}
          playerLevel={save.player.level}
          highestTowerFloor={Math.max(1, save.progression.highestTowerFloor ?? 1)}
          discoveredCount={save.magic.discoveredReactions.length}
          starterElement={starterElement}
          onSelectStarterElement={handleSelectStarterElement}
          onStart={handleStartFromTitle}
          onQuickTowerExplore={handleQuickTowerExplore}
        />
      )}

      {/* SANCTUM HUB HUD & PANELS */}
      {shellState === 'playing' && sceneMode !== 'combat' && (
        <>
          <SanctumDock
            save={save}
            stats={stats}
            activePanel={activePanel}
            dockCollapsed={dockCollapsed}
            hoverLabel={hoverLabel}
            unclaimedQuestCount={unclaimedQuestCount}
            unspentAttrPoints={unspentAttrPoints}
            onSelectPanel={(panel, inventoryTab = 'gear') => {
              setInventoryInitialTab(inventoryTab);
              setActivePanel(panel);
            }}
            onQuickTowerExplore={handleQuickTowerExplore}
            onToggleCollapse={() => setDockCollapsed((v) => !v)}
            onCycleCamera={() => {
              const label = viewportRef.current?.cycleCameraPreset();
              if (label) showToast(`Góc nhìn 3D: ${label}`);
            }}
            onToggleMute={toggleMute}
            onPause={() => {
              document.body.dataset.state = 'paused';
              setShellState('paused');
            }}
          />

          {activePanel === 'world' && (
            <WorldMapPanel
              save={save}
              showDevTools={IS_DEV}
              onToggleTowerMutator={handleToggleTowerMutator}
              onToggleRiftModifier={handleToggleRiftModifier}
              onSelectDungeonContract={handleSelectDungeonContract}
              onClose={() => setActivePanel('none')}
              onStartCombat={startCombat}
            />
          )}

          {activePanel === 'magic' && (
            <MagicLibraryPanel
              save={save}
              onEquipSpell={handleEquipSpell}
              onLearnSpell={handleLearnSpell}
              onUpgradeMastery={handleUpgradeMastery}
              onUpgradeTalent={handleUpgradeTalent}
              onResetTalents={handleResetTalents}
              onSwitchBuild={handleSwitchBuild}
              onUpdateProgression={handleUpdateProgression}
              onEquipAspect={handleEquipAspect}
              onOpenSynthesis={openForgeSynthesis}
              onClose={() => setActivePanel('none')}
            />
          )}

          {activePanel === 'research' && (
            <ElementalResearchPanel
              save={save}
              slowMo={labSlowMo}
              onToggleSlowMo={() => setLabSlowMo((v) => !v)}
              onRunCollision={handleRunLabCollision}
              onFreeCast={handleFreeCast}
              onSaveExperiment={handleSaveExperiment}
              onClose={() => setActivePanel('none')}
            />
          )}

          {activePanel === 'forge' && (
            <ForgePanel
              save={save}
              initialItemUid={forgeTarget?.itemUid}
              initialTab={forgeTarget?.tab}
              showDevTools={IS_DEV}
              onEnhance={handleEnhanceItem}
              onToggleLockAffix={handleToggleLockAffix}
              onReforge={handleReforgeItem}
              onEngrave={handleEngraveItem}
              onAscend={handleAscendItem}
              onCraftTargeted={handleCraftTargeted}
              onSynthesizeCore={handleSynthesizeCore}
              onSynthesizeTome={handleSynthesizeTome}
              onTransferEnhance={handleTransferEnhance}
              onDismantleItem={handleDismantleItem}
              onOpenArcaneChest={handleOpenArcaneChest}
              onSocketRune={handleSocketRune}
              onUnsocketRune={handleUnsocketRune}
              onPunchSocket={handlePunchSocket}
              onTemperItem={handleTemperItem}
              onRestoreTemper={handleRestoreTemper}
              onTransmuteMaterials={handleTransmuteMaterials}
              onCraftRune={handleCraftRune}
              onClose={() => setActivePanel('none')}
            />
          )}

          {activePanel === 'inventory' && (
            <InventoryRelicPanel
              key={inventoryInitialTab}
              initialTab={inventoryInitialTab}
              notice={toastText}
              save={save}
              stats={stats}
              onEquipItem={handleEquipItem}
              onDismantleItem={handleDismantleItem}
              onOpenArcaneChest={handleOpenArcaneChest}
              onUpgradeRelic={handleUpgradeRelic}
              onAllocateAttribute={handleAllocateAttribute}
              onResetAttributes={handleResetAttributes}
              onToggleLockItem={handleToggleLockItem}
              onUpdateAutoSalvage={handleUpdateAutoSalvage}
              onOpenForge={openEquipmentForge}
              showDevTools={IS_DEV}
              onClose={() => setActivePanel('none')}
            />
          )}

          {activePanel === 'quests' && (
            <QuestPanel
              save={save}
              getQuestProgress={getQuestProgress}
              getAchievementProgress={getAchievementProgress}
              onClaimQuest={handleClaimQuest}
              onClaimAchievement={handleClaimAchievement}
              onClose={() => setActivePanel('none')}
            />
          )}

          {activePanel === 'idle' && (
            <IdlePanel
              save={save}
              onUpdateIdleConfig={handleUpdateIdleConfig}
              showDevTools={IS_DEV}
              onSimulateOfflineClaim={handleSimulateOfflineClaim}
              onClose={() => setActivePanel('none')}
            />
          )}

          {activePanel === 'settings' && (
            <SettingsSavePanel
              save={save}
              saveNotice={saveNotice}
              showDevTools={IS_DEV}
              onChangeQuality={handleChangeQuality}
              onChangeSfxVolume={handleChangeSfxVolume}
              onToggleScreenShake={handleToggleScreenShake}
              onChangeInterfaceSettings={(settings) => commitSave((prev) => ({ ...prev, settings: { ...prev.settings, ...settings } }))}
              onExportJson={handleExportJson}
              onImportJson={handleImportJson}
              onRestorePreviousSave={handleRestorePreviousSave}
              onResetSave={handleResetSave}
              onClose={() => setActivePanel('none')}
            />
          )}
        </>
      )}

      {/* COMBAT HUD */}
      {(shellState === 'playing' || shellState === 'paused' || shellState === 'gameover') &&
        sceneMode === 'combat' &&
        combatSnapshot && (
          <CombatHud
            snapshot={combatSnapshot}
            equippedSpells={save.magic.equippedSpells}
            floatingCallouts={floatingCallouts}
            animationQuality={save.settings.animationQuality}
            muted={save.settings.muted}
            playerLevel={save.player.level}
            playerExp={save.player.exp}
            unspentAttrPoints={unspentAttrPoints}
            lootFeed={lootFeed}
            screenShakeEnabled={save.settings.screenShake ?? true}
            hudScale={save.settings.hudScale}
            showReactionHints={save.settings.showReactionHints}
            autoHideJoystickOnKeyboard={save.settings.autoHideJoystickOnKeyboard}
            onMoveVector={(x, z) => {
              touchMoveRef.current.x = x;
              touchMoveRef.current.z = z;
            }}
            onCastSlot={(idx, heldSeconds = 0) => {
              const unlocked = getUnlockedSpellSlots(saveRef.current.player.level);
              if (idx >= unlocked) {
                showToast(
                  `Ô phép ${idx + 1} đang khóa — đạt Pháp Sư Cấp ${getSpellSlotUnlockLevel(idx)} để mở!`,
                );
              } else {
                queuedCastSlotRef.current = { slotIndex: idx, isOmega: isOmegaHold(heldSeconds) };
              }
            }}
            onLockedSlotTap={(idx, reqLv) => {
              showToast(`Ô phép ${idx + 1} đang khóa — đạt Pháp Sư Cấp ${reqLv} để mở!`);
            }}
            onDodge={() => {
              queuedDodgeRef.current = true;
            }}
            onChannelChange={(held) => {
              manualChannelBtnRef.current = held;
            }}
            onUltimate={() => {
              queuedUltimateRef.current = true;
            }}
            onToggleAuto={handleToggleAuto}
            onChangeStrategy={handleChangeStrategy}
            onCycleQuality={handleCycleQuality}
            onSelectSurvivalUpgrade={(upgradeId) => {
              combatSimRef.current?.selectSurvivalUpgrade(upgradeId);
              if (combatSimRef.current) setCombatSnapshot(combatSimRef.current.getSnapshot());
            }}
            onCycleTarget={handleCycleTarget}
            onAdvanceFloor={handleAdvanceTowerFloor}
            onChooseTowerBranch={handleChooseTowerBranch}
            onChooseTowerBoon={handleChooseTowerBoon}
            onInteractDungeonEvent={handleInteractDungeonEvent}
            onDismissEventChoice={handleDismissEventChoice}
            onOpenCharacterBag={() => {
              heldKeysRef.current.clear();
              setInDungeonBagOpen(true);
            }}
            onToggleMute={toggleMute}
            onPause={() => {
              heldKeysRef.current.clear();
              document.body.dataset.state = 'paused';
              setShellState('paused');
            }}
            onRetreatToHub={returnToSanctum}
          />
        )}

      {/* LIVE IN-DUNGEON RPG CHARACTER & BAG OVERLAY (ZERO RESET) */}
      {shellState === 'playing' && sceneMode === 'combat' && inDungeonBagOpen && (
        <InventoryRelicPanel
          save={save}
          stats={stats}
          inDungeon
          notice={toastText}
          showDevTools={IS_DEV}
          onEquipItem={handleEquipItem}
          onDismantleItem={handleDismantleItem}
          onOpenArcaneChest={handleOpenArcaneChest}
          onUpgradeRelic={handleUpgradeRelic}
          onAllocateAttribute={handleAllocateAttribute}
          onResetAttributes={handleResetAttributes}
          onToggleLockItem={handleToggleLockItem}
          onUpdateAutoSalvage={handleUpdateAutoSalvage}
          onClose={() => setInDungeonBagOpen(false)}
        />
      )}

      {revealedChestItem && (
        <ArcaneChestReveal item={revealedChestItem}
          equipped={save.inventory.items.find((item) => item.uid === save.inventory.equipped[revealedChestItem.slot])}
          onClose={() => setRevealedChestUid(null)}
          onEquip={() => { handleEquipItem(revealedChestItem.uid); setRevealedChestUid(null); }} />
      )}

      {/* PAUSE MODAL */}
      {shellState === 'paused' && (
        <PauseModal
          inCombat={sceneMode === 'combat'}
          saveNotice={saveNotice}
          onExportSave={lastSaveError.current ? handleExportJson : undefined}
          onResume={() => {
            document.body.dataset.state = 'playing';
            setShellState('playing');
          }}
          onRestartCombat={
            lastCombatReqRef.current
              ? () => startCombat(lastCombatReqRef.current!)
              : undefined
          }
          onReturnHub={sceneMode === 'combat' ? returnToSanctum : undefined}
          onReturnTitle={returnToTitle}
        />
      )}

      {/* BATTLE OUTCOME MODAL */}
      {shellState === 'gameover' && battleSummary && (
        <BattleOutcomeModal
          summary={battleSummary}
          onRetry={() => {
            if (lastCombatReqRef.current) startCombat(lastCombatReqRef.current);
          }}
          onReviveOnFloor={battleSummary.isDungeonRevive ? handleReviveInDungeon : undefined}
          onReturnHub={returnToSanctum}
        />
      )}

      {/* OFFLINE IDLE REPORT MODAL */}
      {shellState === 'playing' && offlineReport && (
        <OfflineReportModal report={offlineReport} onClaim={handleClaimOfflineReport} />
      )}

      {/* Portrait phones must rotate to landscape (CSS-driven, always mounted) */}
      <RotateDeviceOverlay />

      {/* CORRUPT SAVE DECISION (blocks play until the player chooses) */}
      {blockedSave && (
        <CorruptSaveModal
          reason={blockedSave.reason}
          onExportRaw={handleExportCorruptSave}
          onStartFresh={blockedSave.canReset ? handleStartFreshAfterCorrupt : undefined}
        />
      )}
    </div>
  );
}

export default App;
