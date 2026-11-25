import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { AREA_MAP, AREAS, BOSSES } from './content/areas';
import { ASPECT_MAP } from './content/aspects';
import { ELEMENTS } from './content/elements';
import { findReactionByElements } from './content/reactions';
import { SPELL_MAP } from './content/spells';
import { ACHIEVEMENTS, QUESTS, TALENT_NODES } from './content/talents';
import { SeededRandom } from './core/random';
import {
  ActiveSceneMode,
  AnimationQuality,
  AutoBattleStrategy,
  CombatMode,
  CombatSnapshot,
  CombatVfxEvent,
  DungeonDifficulty,
  ElementId,
  EquipmentSetId,
  EquipmentSlot,
  GameShellState,
  HubPanelId,
  IdleActivityType,
  OfflineReport,
  ReactionDef,
  SaveGame,
  SpellDef,
} from './core/types';
import {
  createInitialSave,
  exportSaveToJson,
  loadSaveGame,
  parseImportedSave,
  persistSaveGame,
  resetSaveGame,
} from './persistence/saveManager';
import { FloatingCallout, GameViewportEngine } from './scene/GameViewport';
import {
  computePlayerStats,
  expRequiredForLevel,
  spentTalentPoints,
  totalTalentPointsForLevel,
} from './sim/characterStats';
import { CombatSimulation } from './sim/combatSim';
import {
  ARCANE_CHEST_COST,
  MAX_INVENTORY_CAPACITY,
  ascendEquipmentRarity,
  enhanceEquipment,
  engraveEquipment,
  generateEquipmentItem,
  getDismantleYield,
  getEnhanceCost,
  getNextRarity,
  getReforgeCost,
  openArcaneChest,
  reforgeEquipment,
  transferEnhancement,
} from './sim/crafting';
import { calculateOfflineRewards } from './sim/offlineCalculator';
import { TitleScreen } from './ui/TitleScreen';
import { CombatHud } from './ui/combat/CombatHud';
import { SanctumDock } from './ui/hub/SanctumDock';
import {
  BattleOutcomeModal,
  BattleResultSummary,
  OfflineReportModal,
  PauseModal,
} from './ui/modals/GameModals';
import {
  ForgePanel,
  InventoryRelicPanel,
  SettingsSavePanel,
} from './ui/panels/ForgeAndInventoryPanels';
import {
  ElementalResearchPanel,
  MagicLibraryPanel,
} from './ui/panels/MagicAndLabPanels';
import { IdlePanel, QuestPanel, WorldMapPanel } from './ui/panels/WorldAndIdlePanels';

interface ActiveCombatRequest {
  mode: CombatMode;
  areaId: string;
  bossId: string;
  dungeonDifficulty?: DungeonDifficulty;
}

const QUALITY_ORDER: AnimationQuality[] = ['cinematic', 'balanced', 'performance'];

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

export function App() {
  const [save, setSave] = useState<SaveGame>(() => createInitialSave());
  const [hasExistingSave, setHasExistingSave] = useState(false);
  const [shellState, setShellState] = useState<GameShellState>('title');
  const [sceneMode, setSceneMode] = useState<ActiveSceneMode>('sanctum');
  const [activePanel, setActivePanel] = useState<HubPanelId>('none');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [labSlowMo, setLabSlowMo] = useState(false);
  const [combatSnapshot, setCombatSnapshot] = useState<CombatSnapshot | null>(null);
  const [battleSummary, setBattleSummary] = useState<BattleResultSummary | null>(null);
  const [offlineReport, setOfflineReport] = useState<OfflineReport | null>(null);
  const [floatingCallouts, setFloatingCallouts] = useState<FloatingCallout[]>([]);
  const [toastText, setToastText] = useState<string | null>(null);

  // Refs for stable Three.js engine & zero-remount render loop
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<GameViewportEngine | null>(null);
  const combatSimRef = useRef<CombatSimulation | null>(null);
  const lastCombatReqRef = useRef<ActiveCombatRequest | null>(null);
  const saveRef = useRef<SaveGame>(save);
  const shellStateRef = useRef<GameShellState>(shellState);
  const sceneModeRef = useRef<ActiveSceneMode>(sceneMode);
  const activePanelRef = useRef<HubPanelId>(activePanel);
  const outcomeHandledRef = useRef(false);
  const outcomeTimeoutRef = useRef<number | null>(null);
  const lastUiSyncRef = useRef(0);
  const lastPhaseRef = useRef(-1);
  const hadPendingUpgradesRef = useRef(false);

  // Player live combat input refs
  const heldKeysRef = useRef<Set<string>>(new Set());
  const touchMoveRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const queuedCastSlotRef = useRef<number | null>(null);
  const queuedDodgeRef = useRef(false);
  const queuedUltimateRef = useRef(false);
  const manualChannelBtnRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);

  saveRef.current = save;
  shellStateRef.current = shellState;
  sceneModeRef.current = sceneMode;
  activePanelRef.current = activePanel;

  const stats = useMemo(() => computePlayerStats(save), [save]);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastText(null), 2600);
  }, []);

  const commitSave = useCallback((updater: (prev: SaveGame) => SaveGame) => {
    setSave((prev) => {
      const next = updater(prev);
      saveRef.current = next;
      void persistSaveGame(next);
      return next;
    });
  }, []);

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

    loadSaveGame().then(({ save: loaded, isExisting }) => {
      if (!active) return;
      setSave(loaded);
      saveRef.current = loaded;
      setHasExistingSave(isExisting);
      soundEngine.setMuted(loaded.settings.muted);
      soundEngine.setVolume(loaded.settings.sfxVolume ?? 0.85);
      viewportRef.current?.setAnimationQuality(loaded.settings.animationQuality);
      viewportRef.current?.setScreenShakeEnabled(loaded.settings.screenShake ?? true);

      if (isExisting) {
        const report = calculateOfflineRewards(loaded, Date.now());
        if (report) setOfflineReport(report);
      }

      if (autoStart) {
        document.body.dataset.state = 'playing';
        setShellState('playing');
      }
    });

    return () => {
      active = false;
    };
  }, []);

  // Handle Battle Completion (Awards, Level-Up, Unlocks, Frozen Summary Snapshot)
  const finalizeCombatOutcome = useCallback(
    (sim: CombatSimulation) => {
      const victory = sim.outcome === 'victory';
      const boss = BOSSES[sim.getSnapshot().bossId] ?? BOSSES['boss_aetherion'];
      const area = AREA_MAP[sim.areaId] ?? AREAS[0];
      const curSave = saveRef.current;

      if (victory) soundEngine.playVictory();
      else soundEngine.playDefeat();

      let rewardEssence = 0;
      let rewardExp = 0;
      let rewardMaterial: { element: ElementId; amount: number } | undefined;
      let droppedItem = null as BattleResultSummary['droppedItem'];
      let unlockedAreaName: string | null = null;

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

        rewardEssence = Math.round(boss.rewardEssence * diffMult);
        rewardExp = Math.round(boss.rewardExp * diffMult);
        rewardMaterial = {
          element: boss.dropMaterial,
          amount: Math.max(2, Math.round(3 * diffMult)),
        };

        const dropRng = new SeededRandom((Date.now() ^ Math.round(sim.totalDamageDealt)) >>> 0);
        if (victory || sim.wave >= 2) {
          droppedItem = generateEquipmentItem({
            rng: dropRng,
            itemLevel: Math.max(1, Math.min(curSave.player.level + 2, area.recommendedLevel + 2)),
            elementBias: boss.element,
          });
        }

        // Check next area unlock on Guardian Boss defeat
        const nextArea = AREAS.find((a) => a.index === area.index + 1);
        const shouldUnlockNext =
          victory && nextArea && !curSave.progression.unlockedAreas.includes(nextArea.id);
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

          const nextItems = droppedItem
            ? [droppedItem, ...prev.inventory.items].slice(0, MAX_INVENTORY_CAPACITY)
            : prev.inventory.items;

          return {
            ...prev,
            player: {
              ...prev.player,
              level: lv.level,
              exp: lv.exp,
              essence: prev.player.essence + rewardEssence,
              holyDust: prev.player.holyDust + (victory ? 3 : 1),
            },
            progression: {
              ...prev.progression,
              unlockedAreas: nextUnlocked,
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
              discoveredReactions: nextDiscovered,
              spellMastery: nextMastery,
            },
            inventory: {
              ...prev.inventory,
              materials: nextMaterials,
              items: nextItems,
            },
          };
        });
      } else {
        // Even on defeat, record discovered reactions & total reactions triggered
        commitSave((prev) => ({
          ...prev,
          progression: {
            ...prev.progression,
            totalReactionsTriggered:
              prev.progression.totalReactionsTriggered + sim.reactionsTriggered,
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
        bossName: boss.name,
        duration: sim.elapsedTime,
        totalDamage: Math.round(sim.totalDamageDealt),
        damageTaken: Math.round(sim.damageTaken),
        reactionsTriggered: sim.reactionsTriggered,
        triReactionsTriggered: sim.triReactionsTriggered,
        bossHpRemaining: Math.round(sim.bossHp),
        waveReached: sim.mode === 'survival' ? sim.wave : undefined,
        rewardEssence,
        rewardExp,
        rewardMaterial,
        droppedItem,
        unlockedAreaName,
      };

      if (outcomeTimeoutRef.current) window.clearTimeout(outcomeTimeoutRef.current);
      outcomeTimeoutRef.current = window.setTimeout(() => {
        setBattleSummary(frozenSummary);
        document.body.dataset.state = 'gameover';
        setShellState('gameover');
      }, 420);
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
        if (!sim || shellStateRef.current !== 'playing' || sceneModeRef.current !== 'combat') {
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
          castSlotIndex: castSlot,
          dodgeJustPressed: dodgePressed,
          ultimateJustPressed: ultPressed,
          channelHeld,
        });

        const vfxEvents = sim.drainVfxEvents();
        for (const ev of vfxEvents) {
          if (ev.type === 'spell_cast') soundEngine.playCast(ev.element);
          else if (ev.type === 'spell_hit') soundEngine.playImpact(ev.element, Boolean(ev.isCrit));
          else if (ev.type === 'reaction') soundEngine.playReaction(false);
          else if (ev.type === 'tri_reaction' || ev.type === 'ultimate') soundEngine.playReaction(true);
          else if (ev.type === 'player_dodge') soundEngine.playDodge();
          else if (ev.type === 'phase_shift') soundEngine.playTelegraph();
        }

        const snap = sim.getSnapshot();
        const now = performance.now();
        const urgentChange =
          snap.outcome !== 'ongoing' ||
          snap.bossPhaseIndex !== lastPhaseRef.current ||
          Boolean(snap.pendingSurvivalUpgrades) !== hadPendingUpgradesRef.current;

        if (urgentChange || now - lastUiSyncRef.current >= 95) {
          lastUiSyncRef.current = now;
          lastPhaseRef.current = snap.bossPhaseIndex;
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
  const startCombat = useCallback((req: ActiveCombatRequest) => {
    if (outcomeTimeoutRef.current) {
      window.clearTimeout(outcomeTimeoutRef.current);
      outcomeTimeoutRef.current = null;
    }
    const curSave = saveRef.current;
    const computedStats = computePlayerStats(curSave);
    lastCombatReqRef.current = req;
    outcomeHandledRef.current = false;
    lastPhaseRef.current = 0;
    hadPendingUpgradesRef.current = false;
    heldKeysRef.current.clear();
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
      seed: (Date.now() ^ Math.floor(Math.random() * 1e6)) >>> 0,
      playerStats: computedStats,
      equippedSpellIds: curSave.magic.equippedSpells,
      spellMastery: curSave.magic.spellMastery,
      autoEnabled: curSave.settings.autoBattleEnabled,
      strategy: curSave.settings.autoStrategy,
    });

    combatSimRef.current = sim;
    setBattleSummary(null);
    setActivePanel('none');
    setSceneMode('combat');
    sceneModeRef.current = 'combat';
    viewportRef.current?.setSceneMode('combat', req.areaId, req.bossId);
    setCombatSnapshot(sim.getSnapshot());
    document.body.dataset.state = 'playing';
    setShellState('playing');
  }, []);

  const returnToSanctum = useCallback(() => {
    if (outcomeTimeoutRef.current) {
      window.clearTimeout(outcomeTimeoutRef.current);
      outcomeTimeoutRef.current = null;
    }
    combatSimRef.current = null;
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
  }, []);

  const returnToTitle = useCallback(() => {
    if (outcomeTimeoutRef.current) {
      window.clearTimeout(outcomeTimeoutRef.current);
      outcomeTimeoutRef.current = null;
    }
    combatSimRef.current = null;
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

  const handleStartFromTitle = useCallback(() => {
    document.body.dataset.state = 'playing';
    setShellState('playing');
    setSceneMode('sanctum');
    viewportRef.current?.setSceneMode('sanctum');
  }, []);

  const handleQuickIgnisDemo = useCallback(() => {
    startCombat({
      mode: 'boss',
      areaId: 'inferno_abyss',
      bossId: 'boss_ignis',
    });
  }, [startCombat]);

  const toggleMute = useCallback(() => {
    commitSave((prev) => {
      const muted = !prev.settings.muted;
      soundEngine.setMuted(muted);
      return { ...prev, settings: { ...prev.settings, muted } };
    });
  }, [commitSave]);

  // Global keyboard controls + focus/blur safety (clear held keys on blur, never auto-pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextField =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

      if (isTextField && e.code !== 'Escape') return;

      const curShell = shellStateRef.current;
      const curMode = sceneModeRef.current;

      if (curShell === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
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
        if (curMode !== 'combat' && activePanelRef.current !== 'none') {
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

      if (e.code === 'Space') {
        e.preventDefault();
        queuedDodgeRef.current = true;
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        queuedUltimateRef.current = true;
      } else if (e.code >= 'Digit1' && e.code <= 'Digit5') {
        const slotIdx = Number(e.code.charAt(5)) - 1;
        queuedCastSlotRef.current = slotIdx;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.code);
    };

    const clearHeld = () => {
      heldKeysRef.current.clear();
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
  }, [handleStartFromTitle, startCombat, toggleMute]);

  // Quest & Achievement Progress Evaluators
  const getQuestProgress = useCallback(
    (questId: string): number => {
      const q = QUESTS.find((item) => item.id === questId);
      if (!q) return 0;
      switch (q.targetType) {
        case 'defeat_boss':
          return q.targetId ? save.progression.defeatedBosses[q.targetId] ?? 0 : 0;
        case 'discover_reactions':
          return save.magic.discoveredReactions.length;
        case 'enhance_item':
          return save.progression.totalEnhances;
        case 'trigger_reaction':
          return save.progression.totalReactionsTriggered;
        case 'survival_wave':
          return save.progression.bestSurvivalWave;
        case 'dismantle_item':
          return save.progression.totalDismantles ?? 0;
        case 'equip_aspects':
          return Object.values(save.magic.equippedAspects ?? {}).filter(Boolean).length;
        default:
          return 0;
      }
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
      const cost = spell.tier === 'supreme' ? 850 : spell.tier === 'intermediate' ? 350 : 120;
      commitSave((prev) => {
        if (prev.player.essence < cost || prev.magic.learnedSpells.includes(spellId)) return prev;
        soundEngine.playForge();
        return {
          ...prev,
          player: { ...prev.player, essence: prev.player.essence - cost },
          magic: {
            ...prev.magic,
            learnedSpells: [...prev.magic.learnedSpells, spellId],
            spellMastery: {
              ...prev.magic.spellMastery,
              [spellId]: { level: 1, exp: 0 },
            },
          },
        };
      });
      showToast(`Đã lĩnh hội phép: ${spell.name}`);
    },
    [commitSave, showToast],
  );

  const handleEquipSpell = useCallback(
    (slotIdx: number, spellId: string) => {
      commitSave((prev) => {
        const nextEq = [...prev.magic.equippedSpells];
        while (nextEq.length < 5) nextEq.push('fire_basic');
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
    [commitSave],
  );

  const handleUpgradeMastery = useCallback(
    (spellId: string) => {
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
    [commitSave],
  );

  const handleUpgradeTalent = useCallback(
    (nodeId: string) => {
      const node = TALENT_NODES.find((n) => n.id === nodeId);
      if (!node) return;
      commitSave((prev) => {
        const total = totalTalentPointsForLevel(prev.player.level);
        const spent = spentTalentPoints(prev.player.talents);
        const curRank = prev.player.talents[nodeId] ?? 0;
        if (spent >= total || curRank >= node.maxRank) return prev;
        soundEngine.playForge();
        return {
          ...prev,
          player: {
            ...prev.player,
            talents: { ...prev.player.talents, [nodeId]: curRank + 1 },
          },
        };
      });
    },
    [commitSave],
  );

  const handleResetTalents = useCallback(() => {
    commitSave((prev) => ({
      ...prev,
      player: { ...prev.player, talents: {} },
    }));
    showToast('Đã tẩy toàn bộ điểm Thiên Phú.');
  }, [commitSave, showToast]);

  const handleSwitchBuild = useCallback(
    (buildIdx: number) => {
      commitSave((prev) => {
        const build = prev.player.savedBuilds[buildIdx];
        if (!build) return prev;
        return {
          ...prev,
          player: { ...prev.player, activeBuildIndex: buildIdx },
          magic: {
            ...prev.magic,
            equippedSpells: [...build.equippedSpells],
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
      commitSave((prev) => {
        const target = prev.inventory.items.find((i) => i.uid === uid);
        if (!target || target.enhanceLevel >= 20) return prev;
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
    [commitSave],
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
            items: [crafted, ...prev.inventory.items].slice(0, MAX_INVENTORY_CAPACITY),
          },
        };
      });
      showToast('Chế tạo trang bị mới thành công!');
    },
    [commitSave, showToast],
  );

  const handleTransferEnhance = useCallback(
    (sourceUid: string, targetUid: string) => {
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
      const yld = getDismantleYield(target);
      commitSave((prev) => {
        if (Object.values(prev.inventory.equipped).includes(uid)) return prev;
        const item = prev.inventory.items.find((i) => i.uid === uid);
        if (!item) return prev;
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
      showToast('Túi đồ đã đầy (40/40) — hãy tháo dỡ trang bị cũ!');
      return;
    }
    if (cur.player.essence < ARCANE_CHEST_COST) return;
    const rng = new SeededRandom((Date.now() ^ cur.inventory.items.length ^ cur.player.essence) >>> 0);
    const rolled = openArcaneChest(rng, cur.player.level);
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
        inventory: {
          ...prev.inventory,
          items: [rolled, ...prev.inventory.items].slice(0, MAX_INVENTORY_CAPACITY),
        },
      };
    });
    showToast(`Mở Rương Cổ Ngữ nhận được: ${rolled.name}!`);
  }, [commitSave, showToast]);

  // Inventory & Relic Actions
  const handleEquipItem = useCallback(
    (uid: string) => {
      commitSave((prev) => {
        const item = prev.inventory.items.find((i) => i.uid === uid);
        if (!item) return prev;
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
      commitSave((prev) => {
        const curLv = prev.inventory.relics[relicId] ?? 0;
        const cost = (curLv + 1) * 420;
        if (prev.player.essence < cost) return prev;
        soundEngine.playForge();
        return {
          ...prev,
          player: { ...prev.player, essence: prev.player.essence - cost },
          inventory: {
            ...prev.inventory,
            relics: { ...prev.inventory.relics, [relicId]: curLv + 1 },
          },
        };
      });
      showToast('Đã nâng cấp Cổ Vật!');
    },
    [commitSave, showToast],
  );

  // Quests
  const handleClaimQuest = useCallback(
    (questId: string) => {
      const q = QUESTS.find((item) => item.id === questId);
      if (!q) return;
      commitSave((prev) => {
        if (prev.progression.claimedQuests.includes(questId)) return prev;
        soundEngine.playVictory();
        const lv = applyExpAndLevelUp(prev.player.level, prev.player.exp, q.rewardExp);
        const nextRelics = { ...prev.inventory.relics };
        if (q.rewardRelicId) {
          nextRelics[q.rewardRelicId] = (nextRelics[q.rewardRelicId] ?? 0) + 1;
        }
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
          inventory: {
            ...prev.inventory,
            relics: nextRelics,
          },
        };
      });
      showToast(`Hoàn thành nhiệm vụ: ${q.title}`);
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

  const handleSimulateOfflineClaim = useCallback((hours: number) => {
    const cur = saveRef.current;
    const simulatedNow = cur.idle.lastLogoutAt + hours * 3600 * 1000;
    const report = calculateOfflineRewards(cur, simulatedNow, 1);
    if (report) setOfflineReport(report);
  }, []);

  const handleClaimOfflineReport = useCallback(() => {
    if (!offlineReport) return;
    const rep = offlineReport;
    commitSave((prev) => {
      const lv = applyExpAndLevelUp(prev.player.level, prev.player.exp, rep.exp);
      const nextMats = { ...prev.inventory.materials };
      for (const [el, amt] of Object.entries(rep.materials)) {
        nextMats[el as ElementId] = (nextMats[el as ElementId] ?? 0) + (amt ?? 0);
      }
      return {
        ...prev,
        player: {
          ...prev.player,
          level: lv.level,
          exp: lv.exp,
          essence: prev.player.essence + rep.essence,
          holyDust: prev.player.holyDust + rep.holyDust,
        },
        inventory: {
          ...prev.inventory,
          materials: nextMats,
          items: [...rep.droppedItems, ...prev.inventory.items].slice(0, MAX_INVENTORY_CAPACITY),
        },
        idle: { ...prev.idle, lastLogoutAt: Date.now() },
      };
    });
    soundEngine.playVictory();
    setOfflineReport(null);
    showToast(`Đã nhận +${rep.essence.toLocaleString()} Tinh Hoa từ Thám Hiểm Ngoại Tuyến!`);
  }, [offlineReport, commitSave, showToast]);

  // Settings & Save Import/Export/Reset
  const handleChangeQuality = useCallback(
    (animationQuality: AnimationQuality) => {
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
    const json = exportSaveToJson(saveRef.current);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'elemental-saga-save.json';
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const handleImportJson = useCallback(
    (text: string): string | null => {
      const { save: parsed, error } = parseImportedSave(text);
      if (!parsed) return error ?? 'Không thể đọc dữ liệu.';
      setSave(parsed);
      saveRef.current = parsed;
      void persistSaveGame(parsed);
      showToast('Khôi phục dữ liệu Save Game thành công!');
      return null;
    },
    [showToast],
  );

  const handleResetSave = useCallback(() => {
    void resetSaveGame().then((fresh) => {
      setSave(fresh);
      saveRef.current = fresh;
      setHasExistingSave(false);
      setActivePanel('none');
      showToast('Đã khởi tạo lại tiến trình mới.');
    });
  }, [showToast]);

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

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-[#0b0e17] text-[#f4efe4]">
      {/* Isolated Full-Viewport Three.js WebGL Mount (never re-mounted) */}
      <div
        ref={canvasMountRef}
        data-testid="game-viewport"
        className="fixed inset-0 w-full h-full"
      />

      {/* Non-intrusive Action Toast */}
      {toastText && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 pointer-events-none bg-[#121a2e]/96 border border-[#e6b85c] text-[#fde047] px-3.5 py-2 rounded-lg text-xs font-bold shadow-xl max-w-[92vw] text-center">
          {toastText}
        </div>
      )}

      {/* TITLE SCREEN */}
      {shellState === 'title' && (
        <TitleScreen
          hasExistingSave={hasExistingSave}
          playerLevel={save.player.level}
          discoveredCount={save.magic.discoveredReactions.length}
          onStart={handleStartFromTitle}
          onQuickBossDemo={handleQuickIgnisDemo}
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
            onSelectPanel={(panel) => setActivePanel(panel)}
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
              onEquipAspect={handleEquipAspect}
              onSaveExperiment={handleSaveExperiment}
              onClose={() => setActivePanel('none')}
            />
          )}

          {activePanel === 'forge' && (
            <ForgePanel
              save={save}
              onEnhance={handleEnhanceItem}
              onToggleLockAffix={handleToggleLockAffix}
              onReforge={handleReforgeItem}
              onEngrave={handleEngraveItem}
              onAscend={handleAscendItem}
              onCraftTargeted={handleCraftTargeted}
              onTransferEnhance={handleTransferEnhance}
              onDismantleItem={handleDismantleItem}
              onOpenArcaneChest={handleOpenArcaneChest}
              onClose={() => setActivePanel('none')}
            />
          )}

          {activePanel === 'inventory' && (
            <InventoryRelicPanel
              save={save}
              stats={stats}
              onEquipItem={handleEquipItem}
              onDismantleItem={handleDismantleItem}
              onOpenArcaneChest={handleOpenArcaneChest}
              onUpgradeRelic={handleUpgradeRelic}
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
              onSimulateOfflineClaim={handleSimulateOfflineClaim}
              onClose={() => setActivePanel('none')}
            />
          )}

          {activePanel === 'settings' && (
            <SettingsSavePanel
              save={save}
              onChangeQuality={handleChangeQuality}
              onChangeSfxVolume={handleChangeSfxVolume}
              onToggleScreenShake={handleToggleScreenShake}
              onExportJson={handleExportJson}
              onImportJson={handleImportJson}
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
            onMoveVector={(x, z) => {
              touchMoveRef.current.x = x;
              touchMoveRef.current.z = z;
            }}
            onCastSlot={(idx) => {
              queuedCastSlotRef.current = idx;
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
            onToggleMute={toggleMute}
            onPause={() => {
              heldKeysRef.current.clear();
              document.body.dataset.state = 'paused';
              setShellState('paused');
            }}
            onRetreatToHub={returnToSanctum}
          />
        )}

      {/* PAUSE MODAL */}
      {shellState === 'paused' && (
        <PauseModal
          inCombat={sceneMode === 'combat'}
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
          onReturnHub={returnToSanctum}
        />
      )}

      {/* OFFLINE IDLE REPORT MODAL */}
      {shellState === 'playing' && offlineReport && (
        <OfflineReportModal report={offlineReport} onClaim={handleClaimOfflineReport} />
      )}
    </div>
  );
}

export default App;
