import { AREA_MAP, BOSSES, SURVIVAL_UPGRADES } from '../content/areas';
import { ELEMENTS } from '../content/elements';
import { getFamiliarStats } from '../content/progressionUpgrades';
import { ELITE_AFFIXES, getWardPairForSeed } from '../content/eliteAffixes';
import {
  computeTowerMutatorProfile,
  hashRiftSeed,
  PACT_ALTAR_MAP,
  PINNACLE_BOSS_MAP,
  SHRINE_BLESSING_MAP,
} from '../content/endgame';
import { RARITY_META } from '../content/equipment';
import { ELEMENTAL_RUNE_BY_ELEMENT, RUNES } from '../content/itemization';
import {
  BIOME_OBJECT_META,
  computeRiftRewardMultipliers,
  getTowerBoonChoices,
  getTowerBranchChoices,
  sanitizeRiftModifiers,
} from '../content/pveUpgrades';
import { findReactionByElements } from '../content/reactions';
import { SPELL_MAP } from '../content/spells';
import { SeededRandom } from '../core/random';
import {
  ActiveAura,
  ActivePlayerBuff,
  AscensionId,
  AspectBehaviorId,
  AutoBattleStrategy,
  BiomeInteractiveObject,
  BossDef,
  BossPostureState,
  BossTelegraph,
  CombatLogEntry,
  CombatMode,
  CombatSnapshot,
  CombatVfxEvent,
  ComputedPlayerStats,
  DamageSourceBreakdown,
  DungeonContract,
  DungeonDifficulty,
  DungeonFloorLayout,
  DungeonRoomRect,
  DungeonRewardEvent,
  DungeonRoomEvent,
  DungeonSnapshot,
  ElementId,
  EnemyAffixId,
  EnemyArchetype,
  EnemyTier,
  EnvironmentalFieldKind,
  HazardZone,
  InputBufferState,
  PactAltarOptionDef,
  PactAltarOptionId,
  PinnacleBossId,
  ReactionDef,
  RiftSeedMode,
  RiftModifierId,
  ShrineBlessingId,
  SpellDef,
  SurvivalUpgradeDef,
  TalentKeystoneId,
  ThermalCoreEntity,
  TowerMutatorId,
  TowerBoonDef,
  TowerBranchChoice,
  TowerBranchKind,
  TowerMutatorProfile,
  UniquePowerId,
  WorldLootDrop,
} from '../core/types';
import { generateEquipmentItem } from './crafting';
import { BREAKTHROUGH_CORE_META, SPELL_TOME_META } from './talentTree';
import {
  MAX_SPELL_SLOTS,
  getNewlyUnlockedSpellSlots,
  getUnlockedSpellSlots,
} from './characterStats';
import {
  FIELD_REACTION_ICD_SEC,
  SlowMoState,
  STAGGER_MANA_BONUS,
  applyPostureDamage,
  canInterruptSpellHit,
  computePostureDamage,
  consumeInputBuffer,
  createInputBuffer,
  createPostureState,
  createSlowMoState,
  evaluateDodgeCancel,
  getSlideCastSpeedMultiplier,
  hasDirectSpellImpact,
  isPunishBurstEligible,
  pushInputBuffer,
  resolveFieldSpellCrossReaction,
  rollChaosPrimePhases,
  spellTriggersActiveFieldReaction,
  stepSlowMo,
  tickInputBuffer,
  tickPostureState,
  triggerSlowMo,
} from './combatMechanics';
import { applyProgressionToSpell, applySpellRank, CombatProgression, getProgressionManaCost, ProgressionCastSpell } from './progression';
import { getTriReactionBonusScale, resolveDamage } from './damageResolver';
import {
  DUNGEON_DIFFICULTY,
  DUNGEON_MIST_MOVE_MULTIPLIER,
  DungeonEnemySpawn,
  generateBiomeObjects,
  generateDungeonFloor,
  isDungeonPathClear,
  isInDungeonMist,
  resolveDungeonCollision,
  rollEnemyLootDrop,
} from './dungeonMap';
import { getDungeonWaypoint } from './dungeonNavigation';
import { applyElementalAura, tickAuras } from './reactionEngine';
import { addUltimateAuras, chooseElementalUltimate, createOmegaSpell, hitsElementalWeakness, OMEGA_MANA_MULTIPLIER, spellCrossesField } from './systemicMagic';
import type { ElementUsage } from './systemicMagic';

export interface CombatInitConfig {
  mode: CombatMode;
  areaId: string;
  bossId: string;
  dungeonDifficulty?: DungeonDifficulty;
  towerFloor?: number;
  playerLevel?: number;
  seed: number;
  playerStats: ComputedPlayerStats;
  equippedSpellIds: string[];
  spellMastery: Record<string, { level: number; exp: number }>;
  progression?: CombatProgression;
  autoEnabled: boolean;
  strategy: AutoBattleStrategy;
  reducedEffects?: boolean;
  /** Doc 03: Tower Mutators (0..3). */
  mutators?: TowerMutatorId[];
  /** Doc 03: DungeonContract applied to first floor of Tower run. */
  contract?: DungeonContract | null;
  /** Doc 03: Pinnacle Boss ID when mode === 'pinnacle'. */
  pinnacleBossId?: PinnacleBossId;
  /** Doc 03: Deterministic Seeded Endless Rift code & mode. */
  riftSeedCode?: string;
  riftSeedMode?: RiftSeedMode;
  /** Doc 03: Remaining Rested Insight seconds carried from SaveGame. */
  restedInsightSeconds?: number;
  activeRiftModifiers?: RiftModifierId[];
  trainingDummy?: TrainingDummyKind;
}

export type TrainingDummyKind = 'normal' | 'armored' | 'stagger';

export interface CombatPlayerInput {
  moveX: number; // -1..1
  moveZ: number; // -1..1
  dodgeJustPressed?: boolean;
  castSlotIndex?: number | null; // 0..4
  castIsOmega?: boolean;
  channelHeld?: boolean;
  ultimateJustPressed?: boolean;
}

/**
 * Pure predicate: determines whether activating Dodge at (playerX, playerZ)
 * counts as a well-timed evasion against an active incoming enemy/boss telegraph.
 */
export function isTimedDodgeInTelegraph(
  playerX: number,
  playerZ: number,
  tg: BossTelegraph | null | undefined,
): boolean {
  return Boolean(tg && tg.duration - tg.elapsed <= DODGE_INVULNERABILITY &&
    isDodgeInActiveTelegraph(playerX, playerZ, tg));
}

function isDodgeInActiveTelegraph(playerX: number, playerZ: number, tg: BossTelegraph | null): boolean {
  return Boolean(tg && tg.duration > 0 && tg.elapsed < tg.duration &&
    Math.hypot(playerX - tg.x, playerZ - tg.z) <= tg.radius + 1);
}

interface DungeonEnemyRuntime {
  id: string;
  name: string;
  tier: EnemyTier;
  archetype: EnemyArchetype;
  element: ElementId;
  bossDef?: BossDef;
  x: number;
  z: number;
  facing: number;
  radius: number;
  hp: number;
  maxHp: number;
  tacticalShield?: number;
  tacticalShieldTimer?: number;
  bomberDetonated?: boolean;
  attack: number;
  def: number;
  moveSpeed: number;
  aggroRadius: number;
  attackRange: number;
  attackInterval: number;
  attackTimer: number;
  attackSequence: number;
  hitSequence: number;
  auras: ActiveAura[];
  icd: number;
  dots: ActiveDot[];
  stunned: number;
  slowRatio: number;
  slowTimer: number;
  rootTimer: number;
  blindTimer: number;
  dmgReduction: number;
  dmgReductionTimer: number;
  burnStacks: number;
  burnTimer: number;
  frostTime: number;
  armorShred: number;
  armorShredTimer: number;
  isAggro: boolean;
  isAlive: boolean;
  telegraph: BossTelegraph | null;
  phaseIndex: number;
  posture?: BossPostureState;
  affixes: EnemyAffixId[];
  frostAegisActive: boolean;
  wardPair?: [ElementId, ElementId];
  wardIndex: number;
  wardTimer: number;
  moltenTrailTimer: number;
  orbitAngle: number;
  orbitTickCd: number;
  stormLinkCd: number;
  teleporterTimer: number;
  teleporterWarnTimer: number;
  teleporterDestX: number;
  teleporterDestZ: number;
  summonerTimer: number;
  summonedById?: string;
  /** Doc 03: Event-linked enemies (Cursed Chest ambush / Secret Rift Arcane Mimic). */
  eventId?: string;
  isMimic?: boolean;
}

export interface ActiveDot {
  element: ElementId;
  dps: number;
  remaining: number;
  tickAccum: number;
  lifestealRatio?: number;
  sporeStacks?: number;
}

export const ARENA_RADIUS = 10.5;
const PLAYER_SPEED = 5.8;
const DODGE_INVULNERABILITY = 0.48;
const AUTO_DODGE_WINDOW = 0.28;
const AUTO_DODGE_RECHECK = 0.2;

/**
 * Pure deterministic combat simulation (zero React / Three.js dependencies).
 * Supports both 60fps real-time play and fast headless balance simulations.
 */
export class CombatSimulation {
  readonly mode: CombatMode;
  public areaId: string;
  readonly dungeonDifficulty?: DungeonDifficulty;
  private rng: SeededRandom;
  private stats: ComputedPlayerStats;
  private baseBoss: BossDef;
  private equippedSpells: SpellDef[];
  private spellMastery: Record<string, { level: number; exp: number }>;
  private playerLevel: number;
  public unlockedSpellSlots: number;
  private readonly initialForcedAreaId?: string;
  private readonly baseSeed: number;

  // Mutable simulation state
  public bossHp: number;
  public bossMaxHp: number;
  public bossPosture: BossPostureState;
  public bossPhaseIndex = 0;
  public bossAuras: ActiveAura[] = [];
  public bossIcd = 0;
  public bossArmorShred = 0;
  public bossArmorShredTimer = 0;
  public bossStunned = 0;
  public bossSlowRatio = 0;
  public bossSlowTimer = 0;
  public bossRootTimer = 0;
  public bossBlindTimer = 0;
  public bossDmgReduction = 0;
  public bossDmgReductionTimer = 0;
  public bossBurnStacks = 0;
  public bossBurnTimer = 0;
  public bossFrostTime = 0;
  public bossAttackTimer = 2.6;
  public bossAttackSequence = 0;
  private nextEnragePulseAt = 0;
  private pendingPhaseCounter = false;
  public bossHitSequence = 0;
  public bossTelegraph: BossTelegraph | null = null;
  public bossX = 0;
  public bossZ = -4.2;
  public bossDots: ActiveDot[] = [];
  public thermalCores: ThermalCoreEntity[] = [];
  public hazards: HazardZone[] = [];
  private bossMechanicTimer = 9.0;
  private chaosPhases: [ElementId, ElementId, ElementId] = ['fire', 'ice', 'lightning'];
  public bossChaosPhaseElement?: ElementId;
  private chaosShiftTimer = 18.0;
  private bossMechanicHint = '';

  // Active Tactical Buffs, Friendly Field Auras, Talent Keystones & Unique Powers (Doc 02)
  public playerBuffs: ActivePlayerBuff[] = [];
  private activeKeystones: Set<TalentKeystoneId> = new Set();
  private readonly progression: CombatProgression | undefined;
  private readonly activeAscension: AscensionId | null;
  private readonly aspectBehaviors: Set<AspectBehaviorId>;
  private familiarAttackTimer = 0;
  private progressionLightningCasts = 0;
  private progressionMovingSec = 0;
  private progressionMomentumReady = false;
  private progressionCounterSlots = new Set<number>();
  private progressionRootedTargets = new WeakSet<DungeonEnemyRuntime>();
  private progressionArenaRooted = false;
  private progressionBurnStacks = new WeakMap<DungeonEnemyRuntime, { count: number; expiresAt: number }>();
  private progressionArenaBurn = { count: 0, expiresAt: 0 };
  private progressionNatureHealTimer = 0;
  private progressionDashActive = false;
  private progressionDashArenaHit = false;
  private progressionDashTargets = new WeakSet<DungeonEnemyRuntime>();
  private progressionTrailDistance = 0;
  private playerSlowTimer = 0;
  private activeUniquePowers: Set<UniquePowerId> = new Set();
  private uniqueIcds: Partial<Record<UniquePowerId, number>> = {};
  private echoCastCounter = 0;
  private lastSpellManaCost = 0;
  public uniqueProcsTriggered: Partial<Record<UniquePowerId, number>> = {};
  private lightningCastCount = 0;
  private lightningOvercharged = false;
  private lightImmortalCd = 0;
  private fieldDmgReduction = 0;
  private fieldDamageAmp = 0;
  private fieldCritBonus = 0;
  private fieldMoveSpeedBonus = 0;
  private fieldCastSpeedBonus = 0;
  private fieldInsideTailwind = false;
  private fieldInsideSanctuary = false;
  private fieldInsideFriendly = false;
  private activeFieldLabels: string[] = [];

  // Dungeon / Tower Exploration state (active when mode === 'tower' | 'dungeon' | 'rift')
  public towerFloor = 1;
  private dungeonLayout: DungeonFloorLayout | null = null;
  private unenteredTowerSanctum: DungeonRoomRect | null = null;
  private autoDungeonPath: { goalX: number; goalZ: number; expires: number; waypoint: { x: number; z: number } | null } | null = null;
  private dungeonEnemies: DungeonEnemyRuntime[] = [];
  private targetEnemyId: string | null = null;
  private lootDrops: WorldLootDrop[] = [];
  private portalUnlocked = false;
  private portalTransitionCooldown = 0;
  public sessionKills = 0;
  public sessionLootCount = 0;
  public sessionExpGained = 0;
  public sessionEssenceGained = 0;
  private pendingRewards: DungeonRewardEvent[] = [];
  private nextRewardId = 1;
  private biomeObjects: BiomeInteractiveObject[] = [];
  private biomeObjectDamage = new Map<string, number>();
  private pendingBranchChoices: TowerBranchChoice[] | null = null;
  private pendingTowerBoons: TowerBoonDef[] | null = null;
  private activeTowerBoons: TowerBoonDef[] = [];
  private activeBranchKind: TowerBranchKind | null = null;
  public readonly activeRiftModifiers: RiftModifierId[];
  private riftRainTimer = 0;
  private riftStormTimer = 8;
  private playerRiftAuras: ActiveAura[] = [];
  private playerRiftAuraIcd = 0;
  private readonly trainingDummy: TrainingDummyKind | undefined;
  private trainingManaSpent = 0;
  private readonly trainingDamage: DamageSourceBreakdown = {
    direct: 0, reaction: 0, field: 0, dot: 0, familiar: 0, biome: 0,
  };

  // Doc 03 Endgame state: Mutators, Dynamic Room Events, Pinnacle Boss, Seeded Rift, Rested Insight
  public mutatorProfile: TowerMutatorProfile = computeTowerMutatorProfile([]);
  private elementalStormTimer = 18.0;
  public activeContract: DungeonContract | null = null;
  private contractConsumedOnFloor = false;
  public dungeonEvents: DungeonRoomEvent[] = [];
  public nearbyEventId: string | null = null;
  public pendingEventChoice: {
    eventId: string;
    kind: 'elemental_shrine' | 'pact_altar';
    titleVi: string;
    subtitleVi: string;
  } | null = null;
  public activePact: PactAltarOptionDef | null = null;
  private floorBaseMaxHp = 0;
  public pinnacleBossId: PinnacleBossId | null = null;
  public riftSeedCode: string | null = null;
  public riftSeedMode: RiftSeedMode | null = null;
  public riftComboCurrent = 0;
  public riftComboMax = 0;
  private riftComboTimer = 0;
  public restedInsightRemainingSec = 0;
  private floorStartElapsed = 0;
  public lastFloorClearSec = 0;

  public playerHp: number;
  public playerMaxHp: number;
  public playerShield = 0;
  public playerMana: number;
  public playerMaxMana: number;
  public playerUltimate = 25;
  public playerX = 0;
  public playerZ = 4.8;
  public playerFacing = Math.PI; // Facing -Z (towards boss / north)
  public playerCasting: {
    spell: SpellDef;
    elapsed: number;
    duration: number;
    isOmega?: boolean;
  } | null = null;
  private readonly elementUsage: ElementUsage = {};
  public playerChanneling = false;
  public playerDodgeCooldown = 0;
  public playerInvuln = 0;
  public perfectDodgeCount = 0;
  public perfectDodgeCounterTimer = 0;
  private perfectDodgeAwardedThisDash = false;
  private dodgeInvulnerableUntil = 0;
  private inputBuffer: InputBufferState = createInputBuffer();
  private dashVelX = 0;
  private dashVelZ = 0;
  private dashTimer = 0;

  public spellCooldowns: Record<string, number> = {};
  public autoEnabled: boolean;
  public strategy: AutoBattleStrategy;
  private autoDecisionTimer = 0.25;
  private nextArenaAutoDodgeCheckAt = 0;
  public reducedEffects: boolean;

  public elapsedTime = 0;
  public totalDamageDealt = 0;
  private effectiveDamageDealt = 0;
  public damageTaken = 0;
  public reactionsTriggered = 0;
  public triReactionsTriggered = 0;
  public staggerBreaksTriggered = 0;
  public fieldReactionsTriggered = 0;
  public punishBurstsTriggered = 0;
  public discoveredReactionIds: Set<string> = new Set();
  public usedSpellCounts: Record<string, number> = {};
  public wave = 1;
  public pendingSurvivalUpgrades: SurvivalUpgradeDef[] | null = null;
  public activeSurvivalUpgrades: SurvivalUpgradeDef[] = [];
  public outcome: 'ongoing' | 'victory' | 'defeat' = 'ongoing';

  // Micro-Hitstop slow-mo (timeScale = 0.25, 45–75ms, 1.5s ICD; disabled in reducedEffects)
  public hitstopTimer = 0;
  private slowMo: SlowMoState = createSlowMoState();
  public pendingVfx: CombatVfxEvent[] = [];
  public combatLog: CombatLogEntry[] = [];
  private nextEventId = 1;
  private nextLogId = 1;

  constructor(config: CombatInitConfig) {
    this.mode = config.mode;
    this.areaId = config.areaId;
    this.dungeonDifficulty = config.dungeonDifficulty;
    this.towerFloor = Math.max(1, config.towerFloor ?? 1);
    this.playerLevel = Math.max(1, config.playerLevel ?? 10);
    this.unlockedSpellSlots =
      config.playerLevel !== undefined ? getUnlockedSpellSlots(this.playerLevel) : MAX_SPELL_SLOTS;
    this.initialForcedAreaId = config.mode === 'dungeon' ? config.areaId : undefined;
    this.baseSeed = config.seed;
    this.trainingDummy = config.trainingDummy;
    this.activeRiftModifiers =
      !this.trainingDummy && (config.mode === 'tower' || config.mode === 'boss' || config.mode === 'dungeon' || config.mode === 'rift')
        ? sanitizeRiftModifiers(config.activeRiftModifiers)
        : [];
    this.rng = new SeededRandom(config.seed);
    this.stats = {
      ...config.playerStats,
      elementDamage: { ...config.playerStats.elementDamage },
      elementPenetration: config.playerStats.elementPenetration
        ? { ...config.playerStats.elementPenetration }
        : undefined,
      activeKeystones: [...(config.playerStats.activeKeystones ?? [])],
      activeUniquePowers: [...(config.playerStats.activeUniquePowers ?? [])],
    };
    this.activeKeystones = new Set(this.stats.activeKeystones ?? []);
    this.activeUniquePowers = new Set(this.stats.activeUniquePowers ?? []);
    const boss = BOSSES[config.bossId] ?? BOSSES['boss_aetherion'];
    this.baseBoss = config.mode === 'boss' && !this.trainingDummy && boss.arena
      ? { ...boss, ...boss.arena }
      : boss;
    if (this.trainingDummy) {
      const def = this.trainingDummy === 'armored' ? 400 : this.trainingDummy === 'stagger' ? 80 : 0;
      this.baseBoss = {
        ...this.baseBoss,
        id: 'training_dummy',
        name: 'Bù Nhìn Luyện Tập',
        def,
        maxHp: Number.MAX_SAFE_INTEGER,
        attack: 0,
        resistances: this.trainingDummy === 'stagger' ? { water: -0.25, nature: -0.2, earth: 0.4 } : {},
        phases: this.baseBoss.phases.slice(0, 1).map((phase) => ({
          ...phase, specialMechanic: undefined, defMult: 1, damageMult: 0,
        })),
      };
    }
    this.mutatorProfile = computeTowerMutatorProfile(
      config.mode === 'tower' || config.mode === 'rift' ? config.mutators : [],
    );
    this.activeContract = config.contract ?? null;
    this.riftSeedCode = config.mode === 'rift' ? (config.riftSeedCode ?? 'DAY-DEFAULT') : null;
    this.riftSeedMode = config.mode === 'rift' ? (config.riftSeedMode ?? 'daily') : null;
    this.restedInsightRemainingSec = Math.max(0, config.restedInsightSeconds ?? 0);

    // Doc 03 §2.3A: Pinnacle Awakened Guardian Boss overrides baseBoss with 3-phase enhanced kit
    if (config.mode === 'pinnacle' && config.pinnacleBossId && PINNACLE_BOSS_MAP[config.pinnacleBossId]) {
      const pDef = PINNACLE_BOSS_MAP[config.pinnacleBossId];
      this.pinnacleBossId = pDef.id;
      this.areaId = pDef.areaId;
      this.baseBoss = {
        id: pDef.id,
        name: pDef.nameVi,
        title: pDef.titleVi,
        areaId: pDef.areaId,
        tier: 'legendary',
        archetype: pDef.archetype,
        element: pDef.element,
        recommendedLevel: pDef.recommendedLevel,
        maxHp: pDef.maxHp,
        attack: pDef.attack,
        def: pDef.def,
        resistances: BOSSES[pDef.baseBossId]?.resistances ?? { [pDef.element]: 0.35 },
        enrageTime: pDef.enrageTime,
        enragePulseDamageMult: pDef.enragePulseDamageMult,
        weakReactionHint: pDef.mechanicSummaryVi,
        phases: pDef.phases,
        lore: pDef.mechanicSummaryVi,
        rewardEssence: pDef.rewardEssence,
        rewardExp: pDef.rewardExp,
        dropMaterial: pDef.dropMaterial,
      };
      this.bossMechanicTimer = 6.2;
    }

    this.spellMastery = config.spellMastery;
    this.progression = config.progression;
    this.activeAscension = config.progression?.ascension ?? config.playerStats.activeAscension ?? null;
    this.aspectBehaviors = new Set(config.progression?.behaviors ?? config.playerStats.activeAspectBehaviors ?? []);
    this.familiarAttackTimer = getFamiliarStats(config.progression?.familiar.level ?? 1).attackInterval;
    this.autoEnabled = config.autoEnabled;
    this.strategy = config.strategy;
    this.reducedEffects = Boolean(config.reducedEffects);

    this.equippedSpells = config.equippedSpellIds
      .map((id) => SPELL_MAP[id])
      .filter((s): s is SpellDef => Boolean(s));
    if (this.equippedSpells.length === 0) {
      this.equippedSpells = [SPELL_MAP['fire_basic'], SPELL_MAP['water_basic']];
    }

    for (const s of this.equippedSpells) {
      this.spellCooldowns[s.id] = 0;
    }

    const diffMult = this.getDifficultyHpMult();
    this.bossMaxHp = Math.round(this.baseBoss.maxHp * diffMult * this.riftHpMultiplier());
    if (this.isArenaBossFight()) this.bossAttackTimer = 1.15;
    this.bossHp = this.bossMaxHp;
    const basePosture =
      this.pinnacleBossId !== null
        ? Math.round(180 + this.baseBoss.def * 2.6)
        : Math.round((110 + this.baseBoss.def * 2.2) * this.mutatorProfile.postureMult);
    this.bossPosture = createPostureState(Math.round(
      (this.trainingDummy === 'stagger' ? 115 : basePosture) * this.riftPostureMultiplier(),
    ));
    if (this.baseBoss.id === 'boss_chaos_prime' || this.pinnacleBossId === 'pinnacle_chaos_prime') {
      this.chaosPhases = rollChaosPrimePhases(() => this.rng.next());
      this.bossChaosPhaseElement = this.chaosPhases[0];
      this.bossMechanicHint = `Hỗn Nguyên: Pha ${ELEMENTS[this.bossChaosPhaseElement].name}`;
    }

    this.playerMaxHp = this.stats.maxHp;
    this.floorBaseMaxHp = this.stats.maxHp;
    this.playerHp = this.playerMaxHp;
    this.playerMaxMana = this.stats.maxMana;
    this.playerMana = this.playerMaxMana;

    if (this.isDungeonMode()) {
      this.initializeDungeonFloor(this.towerFloor, false);
    } else {
      if (!this.trainingDummy) {
        this.biomeObjects = generateBiomeObjects(this.areaId, [
          { x: -2.7, z: 1.7 }, { x: 3.2, z: -1.3 }, { x: -4.9, z: -5 },
          { x: 4.7, z: 3.1 }, { x: -5.3, z: 5.1 },
        ], this.activeRiftModifiers.includes('rift_arcane_storm'));
      }
      this.pushLog(
        this.pinnacleBossId
          ? `★ THỬ THÁCH THỦ HỘ GIÁC TỈNH — đối đầu ${this.baseBoss.name}!`
          : `Bước vào ${AREA_MAP[this.areaId]?.name ?? 'Đấu Trường'} — đối đầu ${this.baseBoss.name}!`,
        this.pinnacleBossId ? '#f97316' : '#fde047',
        true,
      );
    }
  }

  public isDungeonMode(): boolean {
    return this.mode === 'tower' || this.mode === 'dungeon' || this.mode === 'rift';
  }

  private isArenaBossFight(): boolean {
    return !this.trainingDummy && (this.mode === 'boss' || this.mode === 'pinnacle');
  }

  public getRestedInsightRemaining(): number {
    return Math.max(0, Math.floor(this.restedInsightRemainingSec));
  }

  public getAverageDps(): number {
    return this.elapsedTime > 0.5 ? Math.round(this.effectiveDamageDealt / this.elapsedTime) : 0;
  }

  public getTrainingMetrics(): { manaSpent: number; damage: DamageSourceBreakdown } {
    return { manaSpent: this.trainingManaSpent, damage: { ...this.trainingDamage } };
  }

  public getRiftRewardProfile(): ReturnType<typeof computeRiftRewardMultipliers> {
    return computeRiftRewardMultipliers(this.activeRiftModifiers);
  }

  private riftHpMultiplier(): number {
    return this.activeRiftModifiers.includes('rift_eternal_rain') ? 1.15 : 1;
  }

  private riftAttackMultiplier(): number {
    return this.activeRiftModifiers.includes('rift_blood_moon') ? 1.25 : 1;
  }

  private riftSpeedMultiplier(): number {
    return this.activeRiftModifiers.includes('rift_blood_moon') ? 1.15 : 1;
  }

  private riftPostureMultiplier(): number {
    return this.activeRiftModifiers.includes('rift_iron_guard') ? 1.4 : 1;
  }

  private getRiftStaggerDamageTakenMult(): number {
    const base = this.activeRiftModifiers.includes('rift_iron_guard') ? 1.55 : 1.4;
    return base + this.getTowerBoonValue('stagger_break_amp') / 3;
  }

  private getTowerBoonValue(type: TowerBoonDef['effectType']): number {
    return this.activeTowerBoons.reduce((sum, boon) => sum + (boon.effectType === type ? boon.value : 0), 0);
  }

  private applyTowerReactionBoon(): void {
    const haste = this.getTowerBoonValue('reaction_haste');
    if (haste <= 0) return;
    for (const id of Object.keys(this.spellCooldowns)) {
      this.spellCooldowns[id] = Math.max(0, this.spellCooldowns[id] - haste);
    }
    this.addUltimateCharge(4 * haste / 0.35);
  }

  private updateRiftEffects(dt: number): void {
    if (this.activeRiftModifiers.includes('rift_eternal_rain')) {
      this.playerRiftAuras = tickAuras(this.playerRiftAuras, dt);
      this.playerRiftAuraIcd = Math.max(0, this.playerRiftAuraIcd - dt);
      this.riftRainTimer -= dt;
      if (this.riftRainTimer <= 0) {
        this.riftRainTimer += 6;
        this.playerRiftAuras = applyElementalAura(this.playerRiftAuras, 'water', 1, 1).updatedAuras;
        if (this.isDungeonMode()) {
          for (const enemy of this.dungeonEnemies) {
            if (enemy.isAlive) enemy.auras = applyElementalAura(enemy.auras, 'water', 1, 1).updatedAuras;
          }
        } else {
          this.bossAuras = applyElementalAura(this.bossAuras, 'water', 1, 1).updatedAuras;
        }
      }
    }
    if (!this.activeRiftModifiers.includes('rift_arcane_storm')) return;
    this.riftStormTimer -= dt;
    if (this.riftStormTimer > 0) return;
    this.riftStormTimer += 8;
    const elements = Object.keys(ELEMENTS) as ElementId[];
    const element = this.rng.pick(elements);
    this.hazards.push({
      id: `hz_arcane_storm_${this.nextEventId++}`,
      x: this.playerX,
      z: this.playerZ,
      radius: 2.9,
      remaining: 1.65,
      maxDuration: 1.65,
      element,
      dps: 0,
      isPlayerOwned: false,
      hazardKind: 'death_bomb',
      explodeDamage: Math.round(this.baseBoss.attack * 0.85),
    });
    this.pushLog(`Bão Nguyên Tố sắp giáng ${ELEMENTS[element].name} xuống vị trí Pháp Sư!`, ELEMENTS[element].colorHex);
  }

  private updateBiomeObjects(dt: number): void {
    for (const object of this.biomeObjects) {
      if (!object.active) {
        object.cooldown = Math.max(0, object.cooldown - dt);
        object.active = object.cooldown === 0;
      }
      if (object.active && object.kind === 'healing_lotus' &&
        Math.hypot(this.playerX - object.x, this.playerZ - object.z) <= object.radius &&
        (this.playerMana < this.playerMaxMana || this.playerHp < this.playerMaxHp || this.playerRiftAuras.length > 0)) {
        this.activateBiomeObject(object, 'light', this.stats.spellPower);
      }
    }
  }

  private triggerBiomeSpellTargets(spell: SpellDef, targetX: number, targetZ: number, power: number): void {
    const selfTarget = spell.targeting === 'self';
    const startX = this.playerX;
    const startZ = this.playerZ;
    const endX = selfTarget ? startX : targetX;
    const endZ = selfTarget ? startZ : targetZ;
    const dx = endX - startX;
    const dz = endZ - startZ;
    const lengthSq = dx * dx + dz * dz;
    const reaches = (x: number, z: number, radius: number): boolean => {
      const along = lengthSq > 0 ? Math.max(0, Math.min(1, ((x - startX) * dx + (z - startZ) * dz) / lengthSq)) : 0;
      const impactRadius = spell.fieldConfig?.radius ??
        ((spell.targeting === 'aoe' || spell.targeting === 'nova') ? 4.5 * (spell.aoeRadiusMultiplier ?? 1) : 0);
      return Math.hypot(x - startX - dx * along, z - startZ - dz * along) <= radius ||
        Math.hypot(x - endX, z - endZ) <= radius + impactRadius;
    };
    for (const object of this.biomeObjects) {
      if (!object.active || !reaches(object.x, object.z, object.radius)) continue;
      const meta = BIOME_OBJECT_META[object.kind];
      if (!meta.triggerElements.includes(spell.element)) {
        if (object.kind !== 'sulfur_crystal' || spell.baseDamage <= 0) continue;
        const damage = (this.biomeObjectDamage.get(object.id) ?? 0) + spell.baseDamage;
        if (damage < 85) {
          this.biomeObjectDamage.set(object.id, damage);
          continue;
        }
      }
      if ((object.kind === 'spore_flower' || object.kind === 'ice_pillar' || object.kind === 'void_obelisk') &&
        spell.baseDamage <= 0 && !spell.fieldConfig) continue;
      this.activateBiomeObject(object, spell.element, power);
    }
    if (spell.element === 'earth' || spell.element === 'light') {
      for (const enemy of this.dungeonEnemies) {
        const trap = enemy.telegraph;
        if (trap?.isPveTrap && reaches(trap.x, trap.z, trap.radius)) {
          enemy.telegraph = null;
          this.pushLog(`Đã hóa giải trận bẫy của ${enemy.name}.`, '#fde047');
          this.emitVfx({ type: 'core_break', element: spell.element, toX: trap.x, toZ: trap.z, label: 'HÓA GIẢI BẪY', colorHex: '#fde047' });
        }
      }
    }
  }

  private activateBiomeObject(object: BiomeInteractiveObject, trigger: ElementId, power: number): void {
    object.active = false;
    object.cooldown = object.maxCooldown;
    this.biomeObjectDamage.delete(object.id);
    const { kind, x, z, name } = object;
    const meta = BIOME_OBJECT_META[kind];
    this.pushLog(`Kích hoạt ${name}.`, meta.colorHex);
    this.emitVfx({ type: 'reaction', element: trigger, toX: x, toZ: z, label: name, colorHex: meta.colorHex });
    if (kind === 'healing_lotus') {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + this.playerMaxHp * 0.22);
      this.playerMana = Math.min(this.playerMaxMana, this.playerMana + 30);
      this.playerRiftAuras = [];
      this.playerRiftAuraIcd = 0;
      this.playerSlowTimer = 0;
      return;
    }
    if (kind === 'void_obelisk') {
      this.addUltimateCharge(20);
      this.playerShield = Math.min(this.getShieldCap(), this.playerShield + this.playerMaxHp * 0.15);
    }
    const radius = kind === 'lightning_rod' ? 7.5 : kind === 'sulfur_crystal' ? 5.5
      : kind === 'ice_pillar' ? 5.2 : kind === 'water_pool' ? object.radius : 5.0;
    const wildfire = kind === 'spore_flower' && trigger === 'fire';
    const freeze = kind === 'water_pool' && trigger === 'ice';
    const impactRatio = kind === 'sulfur_crystal' ? 2.2 : kind === 'lightning_rod' ? 1.75
      : wildfire ? 2.4 : kind === 'ice_pillar' ? 1.4 : kind === 'water_pool' && !freeze ? 1.5 : 0;
    const damage = Math.round(power * impactRatio);
    const dotElement = kind === 'sulfur_crystal' || wildfire ? 'fire' : (kind === 'spore_flower' ? 'nature' : null);
    const slow = kind === 'ice_pillar';
    const armorShred = kind === 'void_obelisk';
    const posture = kind === 'lightning_rod';
    const dot: ActiveDot | null = dotElement
      ? { element: dotElement, dps: Math.round(power * (wildfire ? 0.35 : 0.45)), remaining: 4, tickAccum: 0 }
      : null;
    if (this.isDungeonMode()) {
      const targets = this.dungeonEnemies
        .filter((enemy) => enemy.isAlive && Math.hypot(enemy.x - x, enemy.z - z) <= radius + (kind === 'water_pool' ? 0 : enemy.radius))
        .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
      for (const enemy of posture ? targets.slice(0, 3) : targets) {
        if (dot) enemy.dots.push({ ...dot });
        if (freeze) enemy.stunned = Math.max(enemy.stunned, 2.2);
        if (slow) {
          enemy.slowRatio = Math.max(enemy.slowRatio, 0.4);
          enemy.slowTimer = Math.max(enemy.slowTimer, 3.5);
        }
        if (armorShred) {
          enemy.armorShred = Math.max(enemy.armorShred, 0.2);
          enemy.armorShredTimer = Math.max(enemy.armorShredTimer, 6);
        }
        if (damage > 0) this.damageDungeonEnemy(enemy, damage, 'biome');
        if (posture && enemy.isAlive) this.applyDungeonPostureHit(enemy, 55, Boolean(enemy.telegraph?.interruptible));
      }
    } else if (this.bossHp > 0 && Math.hypot(this.bossX - x, this.bossZ - z) <= radius) {
      if (dot) this.bossDots.push(dot);
      if (freeze) this.bossStunned = Math.max(this.bossStunned, 2.2);
      if (slow) {
        this.bossSlowRatio = Math.max(this.bossSlowRatio, 0.4);
        this.bossSlowTimer = Math.max(this.bossSlowTimer, 3.5);
      }
      if (armorShred) {
        this.bossArmorShred = Math.max(this.bossArmorShred, 0.2);
        this.bossArmorShredTimer = Math.max(this.bossArmorShredTimer, 6);
      }
      if (damage > 0) this.applyDamageToBoss(damage, 'biome');
      if (posture && this.bossHp > 0) this.applyArenaPostureHit(55, Boolean(this.bossTelegraph?.interruptible));
    }
  }

  /**
   * Live zero-reset stat hot-update when leveling up, spending INT/VIT/WIS/AGI points,
   * or equipping freshly farmed gear inside the dungeon!
   */
  public hotUpdatePlayerStats(
    newStats: ComputedPlayerStats,
    newLevel: number,
    leveledUp = false,
    updatedEquippedSpellIds?: string[],
  ) {
    const prevMaxHp = this.playerMaxHp;
    const prevMaxMana = this.playerMaxMana;
    const prevLevel = this.playerLevel;
    this.stats = {
      ...newStats,
      elementDamage: { ...newStats.elementDamage },
      elementPenetration: newStats.elementPenetration ? { ...newStats.elementPenetration } : undefined,
      activeKeystones: [...(newStats.activeKeystones ?? [])],
      activeUniquePowers: [...(newStats.activeUniquePowers ?? [])],
    };
    this.activeKeystones = new Set(this.stats.activeKeystones ?? []);
    this.activeUniquePowers = new Set(this.stats.activeUniquePowers ?? []);
    this.playerLevel = Math.max(1, newLevel);
    this.unlockedSpellSlots = getUnlockedSpellSlots(this.playerLevel);
    this.playerMaxHp = this.stats.maxHp;
    this.playerMaxMana = this.stats.maxMana;

    if (updatedEquippedSpellIds && updatedEquippedSpellIds.length > 0) {
      const nextSpells = updatedEquippedSpellIds
        .map((id) => SPELL_MAP[id])
        .filter((s): s is SpellDef => Boolean(s));
      if (nextSpells.length > 0) {
        this.equippedSpells = nextSpells;
        for (const sp of nextSpells) {
          if (this.spellCooldowns[sp.id] === undefined) {
            this.spellCooldowns[sp.id] = 0;
          }
        }
      }
    }

    if (leveledUp) {
      this.playerHp = Math.min(this.playerMaxHp, Math.round(this.playerHp + this.playerMaxHp * 0.25));
      this.playerMana = Math.min(this.playerMaxMana, Math.round(this.playerMana + this.playerMaxMana * 0.45));
      this.playerShield = Math.min(this.playerMaxHp * 0.5, this.playerShield + Math.round(this.playerMaxHp * 0.12));
      const newlyUnlocked = getNewlyUnlockedSpellSlots(prevLevel, this.playerLevel);
      this.emitVfx({
        type: 'level_up',
        element: 'light',
        toX: this.playerX,
        toZ: this.playerZ,
        label:
          newlyUnlocked.length > 0
            ? `LÊN CẤP ${this.playerLevel}! +Ô PHÉP ${newlyUnlocked.map((i) => i + 1).join(', ')}`
            : `LÊN CẤP ${this.playerLevel}!`,
        colorHex: '#fde047',
      });
      this.pushLog(`★ LÊN CẤP ${this.playerLevel}! Chỉ số tăng mạnh và nhận +3 Điểm Tiềm Năng!`, '#fde047', true);
      if (newlyUnlocked.length > 0) {
        this.pushLog(
          `✦ MỞ KHÓA Ô PHÉP ${newlyUnlocked.map((i) => i + 1).join(', ')}! Phép mới đã sẵn sàng chiến đấu!`,
          '#67e8f9',
          true,
        );
      }
    } else {
      const hpDelta = Math.max(0, this.playerMaxHp - prevMaxHp);
      const mpDelta = Math.max(0, this.playerMaxMana - prevMaxMana);
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + hpDelta);
      this.playerMana = Math.min(this.playerMaxMana, this.playerMana + mpDelta);
    }
  }

  public drainRewardEvents(): DungeonRewardEvent[] {
    if (this.pendingRewards.length === 0) return [];
    const copy = this.pendingRewards;
    this.pendingRewards = [];
    return copy;
  }

  public drainSpellUses(): Record<string, number> {
    const uses = this.usedSpellCounts;
    this.usedSpellCounts = {};
    return uses;
  }

  public updateSpellMastery(mastery: CombatInitConfig['spellMastery']): void {
    this.spellMastery = mastery;
  }

  private initializeDungeonFloor(floor: number, carryResources: boolean) {
    this.towerFloor = Math.max(1, floor);
    this.floorStartElapsed = this.elapsedTime;
    // Restore floor-level Max HP before clearing previous floor's Pact Altar trade-off
    if (this.activePact) {
      this.activePact = null;
      this.playerMaxHp = this.floorBaseMaxHp || this.stats.maxHp;
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp);
    }
    this.floorBaseMaxHp = this.stats.maxHp;

    const forcedArea = this.mode === 'dungeon' ? this.initialForcedAreaId : undefined;
    const floorContract = !this.contractConsumedOnFloor ? this.activeContract : null;
    if (floorContract) {
      this.contractConsumedOnFloor = true;
    }
    const customSeed =
      this.mode === 'rift' && this.riftSeedCode ? hashRiftSeed(this.riftSeedCode) : undefined;

    const generated = generateDungeonFloor(this.towerFloor, forcedArea, this.baseSeed % 1000, {
      openingTowerFloor: this.isOpeningTowerFloor(),
      mutators: this.mutatorProfile.activeMutators,
      contract: floorContract,
      customSeed,
      modifiers: this.activeRiftModifiers,
      branch: this.activeBranchKind,
    });
    this.dungeonLayout = generated.layout;
    this.unenteredTowerSanctum = this.isOpeningTowerFloor()
      ? generated.layout.rooms.find((room) => room.role === 'sanctum') ?? null
      : null;
    this.autoDungeonPath = null;
    this.biomeObjects = generated.biomeObjects;
    this.biomeObjectDamage.clear();
    this.dungeonEvents = (generated.layout.events ?? []).map((ev) => ({ ...ev }));
    this.nearbyEventId = null;
    this.pendingEventChoice = null;
    this.elementalStormTimer = 18.0;
    this.riftRainTimer = 0;
    this.riftStormTimer = 8;
    this.areaId = generated.area.id;
    this.baseBoss = generated.boss;

    const branchMult = this.activeBranchKind === 'boss_gauntlet' ? 1.2 : 1;
    const hpMult = (this.mode === 'dungeon' ? this.getDifficultyHpMult() : 1) * branchMult * this.riftHpMultiplier();
    const atkMult = (this.mode === 'dungeon' ? this.getDifficultyAtkMult() : 1) * branchMult * this.riftAttackMultiplier();
    const attackIntervalMult = this.mode === 'dungeon'
      ? DUNGEON_DIFFICULTY[this.dungeonDifficulty ?? 'normal'].attackInterval
      : 1;

    this.dungeonEnemies = generated.spawns.map((sp: DungeonEnemySpawn, idx: number) => {
      const maxHp = Math.round(sp.hp * hpMult);
      const affixes: EnemyAffixId[] = sp.affixes ? [...sp.affixes] : [];
      const posture =
        sp.tier === 'boss'
          ? createPostureState(Math.round((130 + sp.def * 2.2) * this.mutatorProfile.postureMult * this.riftPostureMultiplier()))
          : sp.tier === 'elite'
            ? createPostureState(Math.round((90 + sp.def * 1.8) * this.mutatorProfile.postureMult * this.riftPostureMultiplier()))
            : undefined;
      const mutatorAtkMult =
        sp.tier === 'boss' ? this.mutatorProfile.bossDamageMult : this.mutatorProfile.enemyDamageMult;
      return {
        id: sp.id,
        name: sp.name,
        tier: sp.tier,
        archetype: sp.archetype,
        element: sp.element,
        bossDef: sp.bossDef,
        x: sp.x,
        z: sp.z,
        facing: 0,
        radius: sp.radius,
        hp: maxHp,
        maxHp,
        attack: Math.round(sp.attack * atkMult * mutatorAtkMult),
        def: sp.def,
        moveSpeed: sp.moveSpeed * this.riftSpeedMultiplier(),
        aggroRadius: sp.aggroRadius,
        attackRange: sp.attackRange,
        attackInterval: sp.attackInterval * attackIntervalMult,
        attackTimer: (sp.attackDelay ?? 1.2) + this.rng.range(0, 1.1),
        attackSequence: 0,
        hitSequence: 0,
        auras: [],
        icd: 0,
        dots: [],
        stunned: 0,
        slowRatio: 0,
        slowTimer: 0,
        rootTimer: 0,
        blindTimer: 0,
        dmgReduction: 0,
        dmgReductionTimer: 0,
        burnStacks: 0,
        burnTimer: 0,
        frostTime: 0,
        armorShred: 0,
        armorShredTimer: 0,
        isAggro: false,
        isAlive: true,
        telegraph: null,
        phaseIndex: 0,
        posture,
        affixes,
        frostAegisActive: affixes.includes('frost_aegis'),
        wardPair: affixes.includes('elemental_ward') ? getWardPairForSeed(this.towerFloor + idx) : undefined,
        wardIndex: 0,
        wardTimer: 8.0,
        moltenTrailTimer: 0.9,
        orbitAngle: idx * 1.1,
        orbitTickCd: 0.5,
        stormLinkCd: 0.6,
        teleporterTimer: 7.0,
        teleporterWarnTimer: 0,
        teleporterDestX: sp.x,
        teleporterDestZ: sp.z,
        summonerTimer: 10.0,
      };
    });

    this.lootDrops = [];
    this.hazards = [];
    this.thermalCores = [];
    this.portalUnlocked = false;
    this.portalTransitionCooldown = 1.1;
    this.playerX = generated.layout.spawnX;
    this.playerZ = generated.layout.spawnZ;
    this.playerFacing = Math.PI;
    this.playerCasting = null;
    this.outcome = 'ongoing';

    if (carryResources) {
      // Seamless floor-to-floor breath recovery (ZERO reset of stats, level, ultimate, or loot!)
      this.playerHp = Math.min(this.playerMaxHp, Math.round(this.playerHp + this.playerMaxHp * 0.25));
      this.playerMana = Math.min(this.playerMaxMana, Math.round(this.playerMana + this.playerMaxMana * 0.45));
    }

    this.selectNearestDungeonTarget();
    this.syncDungeonTargetToBossFields();

    const smallCount = this.dungeonEnemies.filter((e) => e.tier === 'normal').length;
    const eliteCount = this.dungeonEnemies.filter((e) => e.tier === 'elite').length;
    const hazardSuffix =
      this.mutatorProfile.hazardRank > 0
        ? ` · Ấn Ký Bậc ${this.mutatorProfile.hazardRank} (×${this.mutatorProfile.lootMultiplier} Loot)`
        : '';
    const riftSuffix = this.riftSeedCode ? ` · Seed ${this.riftSeedCode}` : '';
    this.pushLog(
      `Khám phá ${generated.layout.floorName} (${smallCount} Quái Nhỏ · ${eliteCount} Tinh Anh · ${this.dungeonEvents.length} Sự Kiện Phòng)${hazardSuffix}${riftSuffix}!`,
      '#67e8f9',
      true,
    );
  }

  /** Doc 03 §2.2: Interacts with a nearby or specified Dynamic Dungeon Room Event. */
  public interactDungeonEvent(eventId?: string, choiceId?: string): boolean {
    if (!this.isDungeonMode() || !this.dungeonLayout) return false;
    const targetId = eventId ?? this.pendingEventChoice?.eventId ?? this.nearbyEventId;
    if (!targetId) return false;
    const ev = this.dungeonEvents.find((e) => e.id === targetId);
    if (!ev || ev.status !== 'available') return false;

    if (ev.kind === 'elemental_shrine') {
      if (!choiceId) {
        this.pendingEventChoice = {
          eventId: ev.id,
          kind: 'elemental_shrine',
          titleVi: ev.titleVi,
          subtitleVi: ev.subtitleVi,
        };
        return true;
      }
      const blessing = SHRINE_BLESSING_MAP[choiceId as ShrineBlessingId];
      if (!blessing) return false;
      ev.status = 'resolved';
      ev.chosenOptionId = blessing.id;
      this.pendingEventChoice = null;
      if (blessing.id === 'infinite_mana') {
        this.playerMana = this.playerMaxMana;
        this.addOrRefreshBuff({
          id: 'shrine_infinite_mana',
          name: blessing.nameVi,
          element: blessing.element,
          remaining: blessing.duration,
          maxDuration: blessing.duration,
          cdrBonus: 0.45,
        });
      } else if (blessing.id === 'gale_haste') {
        this.addOrRefreshBuff({
          id: 'shrine_gale_haste',
          name: blessing.nameVi,
          element: blessing.element,
          remaining: blessing.duration,
          maxDuration: blessing.duration,
          castSpeedBonus: 0.45,
          moveSpeedBonus: 0.35,
          spellPowerBonus: 0.25,
        });
      } else if (blessing.id === 'guaranteed_crit') {
        this.addOrRefreshBuff({
          id: 'shrine_guaranteed_crit',
          name: blessing.nameVi,
          element: blessing.element,
          remaining: blessing.duration,
          maxDuration: blessing.duration,
          critRateBonus: 0.9,
          critDamageBonus: 0.45,
        });
      }
      this.emitVfx({
        type: 'level_up',
        element: blessing.element,
        toX: ev.x,
        toZ: ev.z,
        label: `PHÚC LỢI: ${blessing.nameVi.toUpperCase()}`,
        colorHex: blessing.colorHex,
      });
      this.pushLog(`★ Kích hoạt Đền Thờ: ${blessing.nameVi} (${blessing.duration}s)!`, blessing.colorHex, true);
      return true;
    }

    if (ev.kind === 'pact_altar') {
      if (!choiceId) {
        this.pendingEventChoice = {
          eventId: ev.id,
          kind: 'pact_altar',
          titleVi: ev.titleVi,
          subtitleVi: ev.subtitleVi,
        };
        return true;
      }
      const pact = PACT_ALTAR_MAP[choiceId as PactAltarOptionId];
      if (!pact) return false;
      ev.status = 'resolved';
      ev.chosenOptionId = pact.id;
      this.pendingEventChoice = null;
      if (pact.id !== 'decline') {
        this.activePact = pact;
        const reducedMax = Math.max(80, Math.round(this.floorBaseMaxHp * (1 - pact.maxHpPenaltyRatio)));
        this.playerMaxHp = reducedMax;
        this.playerHp = Math.min(this.playerHp, this.playerMaxHp);
        this.emitVfx({
          type: 'phase_shift',
          element: 'dark',
          toX: ev.x,
          toZ: ev.z,
          label: `GIAO KÈO: ${pact.nameVi.toUpperCase()}`,
          colorHex: pact.colorHex,
        });
        this.pushLog(`✦ Chấp nhận ${pact.nameVi}: ${pact.rewardVi}!`, pact.colorHex, true);
      } else {
        this.pushLog('Bạn từ chối Bàn Thờ Đánh Đổi và giữ nguyên sinh lực.', '#94a3b8');
      }
      return true;
    }

    if (ev.kind === 'cursed_chest') {
      ev.status = 'active';
      ev.timerRemaining = ev.maxTimer ?? 30;
      ev.wavesRemaining = 2;
      this.spawnCursedChestWave(ev, 1);
      this.emitVfx({
        type: 'phase_shift',
        element: 'fire',
        toX: ev.x,
        toZ: ev.z,
        label: 'RƯƠNG NGUYỀN RỦA: PHỤC KÍCH!',
        colorHex: '#f59e0b',
      });
      this.pushLog('⚠ Rương Nguyền Rủa đã mở! Hạ sạch 2 đợt quái phục kích trong 30s để nhận kho báu Sử Thi+!', '#f59e0b', true);
      return true;
    }

    if (ev.kind === 'secret_rift') {
      ev.status = 'active';
      ev.timerRemaining = ev.maxTimer ?? 15;
      this.spawnArcaneMimic(ev);
      this.emitVfx({
        type: 'phase_shift',
        element: 'dark',
        toX: ev.x,
        toZ: ev.z,
        label: 'KHE NỨT BÍ MẬT: ARCANE MIMIC!',
        colorHex: '#c084fc',
      });
      this.pushLog('★ Khe Nứt Bí Mật mở ra! Hạ gục Arcane Mimic trước khi nó chạy thoát trong 15s!', '#c084fc', true);
      return true;
    }

    return false;
  }

  public dismissEventChoice(): void {
    this.pendingEventChoice = null;
  }

  private spawnCursedChestWave(ev: DungeonRoomEvent, waveNum: 1 | 2) {
    if (!this.dungeonLayout) return;
    const floorScale = 1 + (this.towerFloor - 1) * 0.25;
    const atkScale = 1 + (this.towerFloor - 1) * 0.14;
    const count = waveNum === 1 ? 3 : 2;
    const el = this.baseBoss.element;

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const pos = resolveDungeonCollision(
        ev.x + Math.cos(ang) * 2.6,
        ev.z + Math.sin(ang) * 2.6,
        ev.x,
        ev.z,
        0.85,
        this.dungeonLayout,
      );
      const hp = Math.round(185 * floorScale);
      this.dungeonEnemies.push({
        id: `chest_mob_${ev.id}_w${waveNum}_${this.nextEventId++}`,
        name: 'Vệ Binh Rương Nguyền',
        tier: 'normal',
        archetype: i % 2 === 0 ? 'swarmer' : 'ranged',
        element: el,
        x: pos.x,
        z: pos.z,
        facing: 0,
        radius: 0.9,
        hp,
        maxHp: hp,
        attack: Math.round(18 * atkScale * this.mutatorProfile.enemyDamageMult),
        def: Math.round(10 + this.towerFloor * 2),
        moveSpeed: 4.1,
        aggroRadius: 18,
        attackRange: i % 2 === 0 ? 2.3 : 7.5,
        attackInterval: 1.9,
        attackTimer: 1.0,
        attackSequence: 0,
        hitSequence: 0,
        auras: [],
        icd: 0,
        dots: [],
        stunned: 0,
        slowRatio: 0,
        slowTimer: 0,
        rootTimer: 0,
        blindTimer: 0,
        dmgReduction: 0,
        dmgReductionTimer: 0,
        burnStacks: 0,
        burnTimer: 0,
        frostTime: 0,
        armorShred: 0,
        armorShredTimer: 0,
        isAggro: true,
        isAlive: true,
        telegraph: null,
        phaseIndex: 0,
        affixes: [],
        frostAegisActive: false,
        wardIndex: 0,
        wardTimer: 8,
        moltenTrailTimer: 99,
        orbitAngle: 0,
        orbitTickCd: 99,
        stormLinkCd: 99,
        teleporterTimer: 99,
        teleporterWarnTimer: 0,
        teleporterDestX: pos.x,
        teleporterDestZ: pos.z,
        summonerTimer: 99,
        eventId: ev.id,
      });
    }

    if (waveNum === 2) {
      const pos = resolveDungeonCollision(ev.x, ev.z + 2.2, ev.x, ev.z, 1.4, this.dungeonLayout);
      const eliteHp = Math.round(620 * floorScale);
      this.dungeonEnemies.push({
        id: `chest_elite_${ev.id}_${this.nextEventId++}`,
        name: 'Kẻ Canh Giữ Rương Nguyền (Tinh Anh)',
        tier: 'elite',
        archetype: 'warden',
        element: el,
        x: pos.x,
        z: pos.z,
        facing: 0,
        radius: 1.4,
        hp: eliteHp,
        maxHp: eliteHp,
        attack: Math.round(30 * atkScale * this.mutatorProfile.enemyDamageMult),
        def: Math.round(22 + this.towerFloor * 3.5),
        moveSpeed: 3.3,
        aggroRadius: 20,
        attackRange: 6.2,
        attackInterval: 2.5,
        attackTimer: 1.1,
        attackSequence: 0,
        hitSequence: 0,
        auras: [],
        icd: 0,
        dots: [],
        stunned: 0,
        slowRatio: 0,
        slowTimer: 0,
        rootTimer: 0,
        blindTimer: 0,
        dmgReduction: 0,
        dmgReductionTimer: 0,
        burnStacks: 0,
        burnTimer: 0,
        frostTime: 0,
        armorShred: 0,
        armorShredTimer: 0,
        isAggro: true,
        isAlive: true,
        telegraph: null,
        phaseIndex: 0,
        posture: createPostureState(Math.round((85 + this.towerFloor * 3) * this.mutatorProfile.postureMult)),
        affixes: ['frenzied'],
        frostAegisActive: false,
        wardIndex: 0,
        wardTimer: 8,
        moltenTrailTimer: 99,
        orbitAngle: 0,
        orbitTickCd: 99,
        stormLinkCd: 99,
        teleporterTimer: 99,
        teleporterWarnTimer: 0,
        teleporterDestX: pos.x,
        teleporterDestZ: pos.z,
        summonerTimer: 99,
        eventId: ev.id,
      });
    }
  }

  private spawnArcaneMimic(ev: DungeonRoomEvent) {
    if (!this.dungeonLayout) return;
    const floorScale = 1 + (this.towerFloor - 1) * 0.24;
    const hp = Math.round(420 * floorScale);
    const pos = resolveDungeonCollision(ev.x, ev.z + 1.5, ev.x, ev.z, 1.0, this.dungeonLayout);
    this.dungeonEnemies.push({
      id: `mimic_${ev.id}_${this.nextEventId++}`,
      name: 'Arcane Mimic Kho Báu',
      tier: 'elite',
      archetype: 'swarmer',
      element: 'light',
      x: pos.x,
      z: pos.z,
      facing: 0,
      radius: 1.05,
      hp,
      maxHp: hp,
      attack: 12,
      def: 12,
      moveSpeed: 4.5,
      aggroRadius: 25,
      attackRange: 1.5,
      attackInterval: 5.0,
      attackTimer: 5.0,
      attackSequence: 0,
      hitSequence: 0,
      auras: [],
      icd: 0,
      dots: [],
      stunned: 0,
      slowRatio: 0,
      slowTimer: 0,
      rootTimer: 0,
      blindTimer: 0,
      dmgReduction: 0,
      dmgReductionTimer: 0,
      burnStacks: 0,
      burnTimer: 0,
      frostTime: 0,
      armorShred: 0,
      armorShredTimer: 0,
      isAggro: true,
      isAlive: true,
      telegraph: null,
      phaseIndex: 0,
      affixes: [],
      frostAegisActive: false,
      wardIndex: 0,
      wardTimer: 8,
      moltenTrailTimer: 99,
      orbitAngle: 0,
      orbitTickCd: 99,
      stormLinkCd: 99,
      teleporterTimer: 99,
      teleporterWarnTimer: 0,
      teleporterDestX: pos.x,
      teleporterDestZ: pos.z,
      summonerTimer: 99,
      eventId: ev.id,
      isMimic: true,
    });
  }

  private updateDungeonEvents(dt: number) {
    if (!this.dungeonLayout) return;

    // 1. Proximity detection for available events
    let nearestId: string | null = null;
    let nearestDist = Infinity;
    for (const ev of this.dungeonEvents) {
      if (ev.status === 'available') {
        const d = Math.hypot(this.playerX - ev.x, this.playerZ - ev.z);
        if (d <= ev.radius + 1.6 && d < nearestDist) {
          nearestDist = d;
          nearestId = ev.id;
        }
      } else if (ev.status === 'active') {
        if (typeof ev.timerRemaining === 'number') {
          ev.timerRemaining = Math.max(0, ev.timerRemaining - dt);
        }

        if (ev.kind === 'cursed_chest') {
          const aliveAmbush = this.dungeonEnemies.filter((e) => e.isAlive && e.eventId === ev.id);
          if (aliveAmbush.length === 0) {
            if ((ev.wavesRemaining ?? 0) > 1) {
              ev.wavesRemaining = 1;
              this.spawnCursedChestWave(ev, 2);
              this.pushLog('⚠ Rương Nguyền Rủa: Đợt phục kích cuối cùng + Tinh Anh xuất hiện!', '#f59e0b', true);
            } else {
              // Cursed Chest cleared -> guaranteed Epic+ item + Rune or Breakthrough Core!
              ev.status = 'resolved';
              ev.wavesRemaining = 0;
              const rewardRarity = this.rng.next() < 0.35 ? 'legendary' : 'epic';
              const bonusItem = generateEquipmentItem({
                rng: this.rng,
                itemLevel: Math.max(this.playerLevel, this.towerFloor * 2 + 2),
                rarity: rewardRarity,
                elementBias: this.baseBoss.element,
              });
              const runeReward = ELEMENTAL_RUNE_BY_ELEMENT[this.baseBoss.element];
              this.lootDrops.push({
                id: `loot_cursed_${this.nextEventId++}`,
                x: ev.x,
                z: ev.z,
                kind: 'equipment',
                rarity: bonusItem.rarity,
                label: `[Rương Nguyền] ${bonusItem.name} + ${RUNES[runeReward].nameVi}`,
                colorHex: RARITY_META[bonusItem.rarity].colorHex,
                sourceTier: 'elite',
                sourceName: 'Rương Nguyền Rủa',
                essence: Math.round(160 * (1 + this.towerFloor * 0.2)),
                exp: Math.round(140 * (1 + this.towerFloor * 0.2)),
                holyDust: 3,
                astralShards: 1,
                coreElement: this.baseBoss.element,
                coreAmount: 1,
                runeDrop: runeReward,
                item: bonusItem,
                age: 0,
              });
              this.emitVfx({
                type: 'level_up',
                element: 'light',
                toX: ev.x,
                toZ: ev.z,
                label: 'PHÁ GIẢI RƯƠNG NGUYỀN!',
                colorHex: '#f59e0b',
              });
              this.pushLog(
                `★ Phá giải Rương Nguyền Rủa! Rơi ${bonusItem.name} (${RARITY_META[bonusItem.rarity].label}) + ${RUNES[runeReward].nameVi}!`,
                '#fde047',
                true,
              );
            }
          } else if ((ev.timerRemaining ?? 0) <= 0) {
            ev.status = 'failed';
            for (const e of aliveAmbush) {
              e.isAlive = false;
              e.telegraph = null;
            }
            this.pushLog('Rương Nguyền Rủa đã đóng lại vì hết thời gian phục kích.', '#fb7185');
          }
        } else if (ev.kind === 'secret_rift') {
          const mimic = this.dungeonEnemies.find((e) => e.isAlive && e.eventId === ev.id && e.isMimic);
          if (!mimic) {
            ev.status = 'resolved';
          } else if ((ev.timerRemaining ?? 0) <= 0) {
            ev.status = 'failed';
            mimic.isAlive = false;
            this.pushLog('Arcane Mimic đã chạy thoát vào Khe Nứt Bí Mật!', '#c084fc');
          }
        }
      }
    }
    this.nearbyEventId = nearestId;

    // 2. Tower Mutator: elemental_storm spawns a telegraphed lightning or ice storm every 18s
    if (this.mutatorProfile.hasElementalStorm) {
      this.elementalStormTimer -= dt;
      if (this.elementalStormTimer <= 0) {
        this.elementalStormTimer = 18.0;
        const stormEl: ElementId = this.rng.next() < 0.5 ? 'lightning' : 'ice';
        const stormDmg = Math.max(24, Math.round((26 + this.towerFloor * 5) * this.mutatorProfile.enemyDamageMult));
        this.hazards.push({
          id: `hz_storm_${this.nextEventId++}`,
          x: this.playerX + this.rng.range(-1.8, 1.8),
          z: this.playerZ + this.rng.range(-1.8, 1.8),
          radius: 3.4,
          remaining: 2.2,
          maxDuration: 2.2,
          element: stormEl,
          dps: Math.round(stormDmg * 0.4),
          isPlayerOwned: false,
          hazardKind: 'death_bomb',
          explodeDamage: stormDmg,
        });
        this.pushLog(
          `⚡ Ấn Ký Bão Nguyên Tố: Cơn bão ${ELEMENTS[stormEl].name} giáng xuống đấu trường!`,
          ELEMENTS[stormEl].colorHex,
          true,
        );
      }
    }
  }

  /** Seamless zero-reset floor progression to Floor N+1 once Floor Boss is slain. */
  public advanceToNextFloor(): boolean {
    if (!this.isDungeonMode() || !this.portalUnlocked || this.pendingBranchChoices || this.pendingTowerBoons) return false;
    // Scoop any uncollected floor loot automatically when stepping through the portal so nothing is lost!
    this.collectAllRemainingLoot();
    this.initializeDungeonFloor(this.towerFloor + 1, true);
    return true;
  }

  public requestTowerRoute(): boolean {
    if (this.mode !== 'tower') return this.advanceToNextFloor();
    if (!this.portalUnlocked || this.outcome !== 'ongoing' || this.pendingBranchChoices || this.pendingTowerBoons) return false;
    this.collectAllRemainingLoot();
    this.pendingBranchChoices = getTowerBranchChoices(this.baseSeed, this.towerFloor);
    return true;
  }

  public chooseTowerRoute(choiceId: string): boolean {
    const choice = this.pendingBranchChoices?.find((entry) => entry.id === choiceId);
    if (!choice) return false;
    this.pendingBranchChoices = null;
    this.activeBranchKind = choice.kind;
    if (choice.kind === 'arcane_altar') {
      this.pendingTowerBoons = getTowerBoonChoices(this.baseSeed, this.towerFloor);
      return true;
    }
    if (choice.kind === 'forge_cache') {
      this.sessionEssenceGained += 280;
      this.pendingRewards.push({
        id: this.nextRewardId++,
        sourceTier: 'boss',
        sourceName: choice.title,
        exp: 0,
        essence: 280,
        holyDust: 3,
        astralShards: 0,
        areaId: this.areaId,
        isPickup: true,
      });
    }
    return this.advanceToNextFloor();
  }

  public chooseTowerBoon(boonId: string): boolean {
    const boon = this.pendingTowerBoons?.find((candidate) => candidate.id === boonId);
    if (!boon) return false;
    this.activeTowerBoons.push(boon);
    this.pendingTowerBoons = null;
    return this.advanceToNextFloor();
  }

  /** Revives Mage at current floor entrance keeping ALL farmed EXP, level, stats & loot. */
  public reviveOnCurrentFloor(): boolean {
    if (!this.isDungeonMode() || !this.dungeonLayout) return false;
    this.outcome = 'ongoing';
    this.playerHp = this.playerMaxHp;
    this.playerMana = this.playerMaxMana;
    this.playerShield = Math.round(this.playerMaxHp * 0.2);
    this.playerInvuln = 1.5;
    this.playerX = this.dungeonLayout.spawnX;
    this.playerZ = this.dungeonLayout.spawnZ;
    this.playerCasting = null;
    // De-aggro living enemies so player respawns safely
    for (const e of this.dungeonEnemies) {
      if (e.isAlive) {
        e.isAggro = false;
        e.telegraph = null;
      }
    }
    this.pushLog(`Hồi sinh tại ${this.dungeonLayout.floorName} — toàn bộ cấp độ và chiến lợi phẩm được giữ nguyên!`, '#4ade80', true);
    return true;
  }

  public cycleTarget(): void {
    if (!this.isDungeonMode()) return;
    const alive = this.dungeonEnemies
      .filter((e) => this.canTargetDungeonEnemy(e))
      .sort(
        (a, b) =>
          Math.hypot(a.x - this.playerX, a.z - this.playerZ) -
          Math.hypot(b.x - this.playerX, b.z - this.playerZ),
      );
    if (alive.length === 0) {
      this.targetEnemyId = null;
      return;
    }
    const idx = alive.findIndex((e) => e.id === this.targetEnemyId);
    const next = alive[(idx + 1) % alive.length];
    this.targetEnemyId = next.id;
    this.syncDungeonTargetToBossFields();
  }

  private isOpeningTowerFloor(): boolean {
    return this.mode === 'tower' && this.towerFloor === 1;
  }

  private canTargetDungeonEnemy(enemy: DungeonEnemyRuntime): boolean {
    return enemy.isAlive && (enemy.tier !== 'boss' ||
      (Boolean(this.dungeonLayout?.guardianGate.open) && this.unenteredTowerSanctum === null));
  }

  private selectNearestDungeonTarget(): DungeonEnemyRuntime | null {
    let best: DungeonEnemyRuntime | null = null;
    let bestDist = Infinity;
    for (const e of this.dungeonEnemies) {
      if (!this.canTargetDungeonEnemy(e)) continue;
      const d = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    this.targetEnemyId = best ? best.id : null;
    return best;
  }

  private getActiveDungeonTarget(): DungeonEnemyRuntime | null {
    if (!this.isDungeonMode()) return null;
    const current = this.dungeonEnemies.find((e) => e.id === this.targetEnemyId && this.canTargetDungeonEnemy(e));
    if (current) {
      // Auto-switch if current target is very far and another aggro enemy is right next to player
      const currDist = Math.hypot(current.x - this.playerX, current.z - this.playerZ);
      if (currDist > 15) {
        return this.selectNearestDungeonTarget();
      }
      return current;
    }
    return this.selectNearestDungeonTarget();
  }

  private syncDungeonTargetToBossFields() {
    if (!this.isDungeonMode()) return;
    const target =
      this.getActiveDungeonTarget() ??
      this.dungeonEnemies.find((e) => e.tier === 'boss') ??
      this.dungeonEnemies[0];
    if (!target) return;

    this.bossHp = Math.max(0, Math.round(target.hp));
    this.bossMaxHp = target.maxHp;
    this.bossX = target.x;
    this.bossZ = target.z;
    this.bossAuras = target.auras;
    this.bossStunned = target.stunned;
    this.bossArmorShred = target.armorShred;
    this.bossPhaseIndex = target.phaseIndex;
    this.bossTelegraph = target.telegraph;
  }

  private getDifficultyHpMult(): number {
    if (this.mode === 'dungeon') {
      return DUNGEON_DIFFICULTY[this.dungeonDifficulty ?? 'normal'].hp;
    }
    if (this.mode === 'survival') {
      return 0.55 + (this.wave - 1) * 0.35;
    }
    return 1.0;
  }

  private getDifficultyAtkMult(): number {
    if (this.mode === 'dungeon') {
      return DUNGEON_DIFFICULTY[this.dungeonDifficulty ?? 'normal'].attack;
    }
    if (this.mode === 'survival') {
      return 0.72 + (this.wave - 1) * 0.16;
    }
    return 1.0;
  }

  public setAutoEnabled(enabled: boolean) {
    this.autoEnabled = enabled;
  }

  public setStrategy(strategy: AutoBattleStrategy) {
    this.strategy = strategy;
  }

  public setReducedEffects(reduced: boolean) {
    this.reducedEffects = reduced;
  }

  private triggerImpactSlowMo(durationSec: number) {
    this.slowMo = triggerSlowMo(this.slowMo, durationSec, this.reducedEffects);
    this.hitstopTimer = this.slowMo.remainingRealSec;
  }

  public selectSurvivalUpgrade(upgradeId: string) {
    if (!this.pendingSurvivalUpgrades) return;
    const picked = this.pendingSurvivalUpgrades.find((u) => u.id === upgradeId);
    if (!picked) return;
    this.activeSurvivalUpgrades.push(picked);
    this.pendingSurvivalUpgrades = null;

    if (picked.effectType === 'fire_dmg') {
      this.stats.elementDamage.fire += picked.value;
    } else if (picked.effectType === 'reaction_mana') {
      this.stats.manaOnReaction += picked.value;
    } else if (picked.effectType === 'kill_shield') {
      this.playerShield += picked.value;
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + Math.round(this.playerMaxHp * 0.25));
    } else if (picked.effectType === 'crit_surge') {
      this.stats.critRate = Math.min(0.95, this.stats.critRate + picked.value);
      this.stats.critDamage += 0.4;
    } else if (picked.effectType === 'all_dmg') {
      this.stats.spellPower = Math.round(this.stats.spellPower * (1 + picked.value));
      this.stats.reactionDamage += picked.value;
    } else if (picked.effectType === 'cdr_boost') {
      this.stats.cdr = Math.min(0.55, this.stats.cdr + picked.value);
      this.stats.castSpeed += picked.value;
    }

    this.pushLog(`Nâng cấp Sinh Tồn: ${picked.name}`, picked.colorHex, true);
    this.spawnNextSurvivalWave();
  }

  private spawnNextSurvivalWave() {
    this.wave += 1;
    this.progressionArenaRooted = false;
    this.progressionArenaBurn = { count: 0, expiresAt: 0 };
    const bossIds = Object.keys(BOSSES);
    const nextBossId = bossIds[(this.wave - 1) % Math.min(bossIds.length, 6)];
    this.baseBoss = BOSSES[nextBossId];
    this.bossMaxHp = Math.round(this.baseBoss.maxHp * this.getDifficultyHpMult());
    this.bossHp = this.bossMaxHp;
    this.bossPhaseIndex = 0;
    this.bossAuras = [];
    this.bossDots = [];
    this.thermalCores = [];
    this.hazards = [];
    this.bossTelegraph = null;
    this.bossAttackTimer = 2.4;
    this.pushLog(`Đợt ${this.wave}: ${this.baseBoss.name} xuất hiện!`, '#67e8f9', true);
  }

  public drainVfxEvents(): CombatVfxEvent[] {
    if (this.pendingVfx.length === 0) return [];
    const copy = this.pendingVfx;
    this.pendingVfx = [];
    return copy;
  }

  private emitVfx(ev: Omit<CombatVfxEvent, 'id'>) {
    this.pendingVfx.push({ ...ev, id: this.nextEventId++ });
  }

  private pushLog(text: string, color: string, isImportant = false) {
    this.combatLog.unshift({
      id: this.nextLogId++,
      time: this.elapsedTime,
      text,
      color,
      isImportant,
    });
    if (this.combatLog.length > 24) {
      this.combatLog.length = 24;
    }
  }

  public step(rawDt: number, input: CombatPlayerInput = { moveX: 0, moveZ: 0 }) {
    if (this.outcome !== 'ongoing' || this.pendingSurvivalUpgrades || this.pendingBranchChoices || this.pendingTowerBoons) return;

    const realDt = Math.min(rawDt, 0.05);
    // Micro-Hitstop slow-mo (timeScale = 0.25 for 45-75ms, 1.5s ICD, disabled in reducedEffects)
    const slowRes = stepSlowMo(this.slowMo, realDt);
    this.slowMo = slowRes.nextState;
    this.hitstopTimer = this.slowMo.remainingRealSec;
    const dt = slowRes.simDt;

    this.elapsedTime += dt;

    // 1. Update timers, buffs, posture, Unique ICDs & cooldowns
    const baseCdTickMult = this.fieldInsideTailwind && this.hasKeystone('wind_endless_gale') ? 1.3 : 1.0;
    const conduitWeaveActive = this.fieldInsideFriendly && this.hasUniquePower('conduit_weave');
    for (const id of Object.keys(this.spellCooldowns)) {
      if (this.spellCooldowns[id] > 0) {
        const sp = SPELL_MAP[id];
        const conduitMult =
          conduitWeaveActive &&
          sp &&
          (sp.role === 'control' || sp.role === 'support' || sp.role === 'environment')
            ? 1.25
            : 1.0;
        this.spellCooldowns[id] = Math.max(
          0,
          this.spellCooldowns[id] - dt * baseCdTickMult * conduitMult,
        );
      }
    }
    for (const key of Object.keys(this.uniqueIcds) as UniquePowerId[]) {
      const rem = this.uniqueIcds[key] ?? 0;
      if (rem > 0) this.uniqueIcds[key] = Math.max(0, rem - dt);
    }
    if (this.playerDodgeCooldown > 0) this.playerDodgeCooldown = Math.max(0, this.playerDodgeCooldown - dt);
    if (this.playerInvuln > 0) this.playerInvuln = Math.max(0, this.playerInvuln - dt);
    this.playerSlowTimer = Math.max(0, this.playerSlowTimer - dt);
    this.progressionNatureHealTimer = Math.max(0, this.progressionNatureHealTimer - dt);
    if (this.perfectDodgeCounterTimer > 0) {
      this.perfectDodgeCounterTimer = Math.max(0, this.perfectDodgeCounterTimer - dt);
    }
    if (this.lightImmortalCd > 0) this.lightImmortalCd = Math.max(0, this.lightImmortalCd - dt);
    if (this.bossIcd > 0) this.bossIcd = Math.max(0, this.bossIcd - dt);
    if (this.bossStunned > 0) this.bossStunned = Math.max(0, this.bossStunned - dt);
    if (this.bossRootTimer > 0) this.bossRootTimer = Math.max(0, this.bossRootTimer - dt);
    if (this.bossBlindTimer > 0) this.bossBlindTimer = Math.max(0, this.bossBlindTimer - dt);
    if (this.bossBurnTimer > 0) {
      this.bossBurnTimer = Math.max(0, this.bossBurnTimer - dt);
      if (this.bossBurnTimer === 0) this.bossBurnStacks = 0;
    }
    if (this.bossDmgReductionTimer > 0) {
      this.bossDmgReductionTimer = Math.max(0, this.bossDmgReductionTimer - dt);
      if (this.bossDmgReductionTimer === 0) this.bossDmgReduction = 0;
    }
    if (this.bossSlowTimer > 0) {
      this.bossSlowTimer = Math.max(0, this.bossSlowTimer - dt);
      if (this.bossSlowTimer === 0) this.bossSlowRatio = 0;
    }
    if (this.bossArmorShredTimer > 0) {
      this.bossArmorShredTimer = Math.max(0, this.bossArmorShredTimer - dt);
      if (this.bossArmorShredTimer === 0) this.bossArmorShred = 0;
    }

    // Tick Arena Boss Posture Break 2.0 recovery
    if (!this.isDungeonMode()) {
      const pTick = tickPostureState(this.bossPosture, dt);
      this.bossPosture = pTick.state;
      if (pTick.recoveredNow) {
        this.pushLog(`${this.baseBoss.name} phục hồi Thế Phòng Thủ (${this.bossPosture.maxPosture})!`, '#fbbf24');
      }
    }

    // Tick active player buffs & HoTs
    if (this.playerBuffs.length > 0) {
      const nextBuffs: ActivePlayerBuff[] = [];
      for (const b of this.playerBuffs) {
        b.remaining -= dt;
        if (b.healPerSec && b.healPerSec > 0 && this.playerHp > 0) {
          this.playerHp = Math.min(this.playerMaxHp, this.playerHp + b.healPerSec * dt);
        }
        if (b.remaining > 0) {
          nextBuffs.push(b);
        } else if (b.id === 'keystone_lightning_overcharge') {
          this.lightningOvercharged = false;
        }
      }
      this.playerBuffs = nextBuffs;
    }

    // 2. Unified Input Buffer (140ms window, max 1 command, Dodge overrides Spell Cast)
    this.inputBuffer = tickInputBuffer(this.inputBuffer, realDt);
    if (input.castSlotIndex !== undefined && input.castSlotIndex !== null) {
      this.inputBuffer = pushInputBuffer(this.inputBuffer, { kind: 'cast', slotIndex: input.castSlotIndex, isOmega: input.castIsOmega });
    }
    if (input.ultimateJustPressed) {
      this.inputBuffer = pushInputBuffer(this.inputBuffer, { kind: 'ultimate' });
    }
    if (input.dodgeJustPressed) {
      this.inputBuffer = pushInputBuffer(this.inputBuffer, { kind: 'dodge' });
    }

    // 3. Player movement, Slide-Casting & Dodge Cancel
    const previousX = this.playerX;
    const previousZ = this.playerZ;
    this.updatePlayerMovement(dt, input);
    this.updateProgressionMomentum(dt, previousX, previousZ);
    this.updateProgressionDash(previousX, previousZ);

    // Doc 03 §2.4: Consume Rested Insight timer during active combat & decay Rift reaction combo
    if (this.restedInsightRemainingSec > 0) {
      this.restedInsightRemainingSec = Math.max(0, this.restedInsightRemainingSec - dt);
    }
    if (this.riftComboTimer > 0) {
      this.riftComboTimer = Math.max(0, this.riftComboTimer - dt);
      if (this.riftComboTimer === 0) this.riftComboCurrent = 0;
    }

    // 4. Mana regeneration & Tụ Linh channeling (Doc 03: mana_drought -30% base MP regen; shrine_infinite_mana +120 MP/s)
    const areaManaMult = this.areaId === 'origin_plains' ? 1.15 : 1.0;
    const shrineManaBonus = this.playerBuffs.some((b) => b.id === 'shrine_infinite_mana') ? 120 : 0;
    this.playerChanneling = Boolean(input.channelHeld && !this.playerCasting);
    const channelBonus = this.playerChanneling ? 26 : 0;
    this.playerMana = Math.min(
      this.playerMaxMana,
      this.playerMana +
        (this.stats.manaRegen * areaManaMult * this.mutatorProfile.manaRegenMult +
          channelBonus +
          shrineManaBonus +
          (this.isRunemasterInField() ? 4 : 0)) *
          dt,
    );
    if (this.playerChanneling) {
      this.playerShield = Math.min(
        this.playerMaxHp * 0.45,
        this.playerShield + 14 * this.getProgressionShieldPower() * dt,
      );
      if (Math.floor(this.elapsedTime * 3) !== Math.floor((this.elapsedTime - dt) * 3)) {
        this.emitVfx({
          type: 'channel_mana',
          element: 'water',
          fromX: this.playerX,
          fromZ: this.playerZ,
        });
      }
    }

    // 5. Player Ultimate & Spell Casting (Buffered Manual or Auto)
    if (this.inputBuffer.command?.kind === 'ultimate' && this.playerUltimate >= 100) {
      const consumed = consumeInputBuffer(this.inputBuffer);
      this.inputBuffer = consumed.nextState;
      this.triggerUltimate();
    }

    if (this.playerCasting) {
      this.playerCasting.elapsed += dt;
      if (this.playerCasting.elapsed >= this.playerCasting.duration) {
        const finishedSpell = this.playerCasting.spell;
        this.playerCasting = null;
        this.resolveSpellImpact(finishedSpell);
      }
    } else if (this.inputBuffer.command?.kind === 'cast' && this.inputBuffer.command.slotIndex !== undefined) {
      if (this.tryStartCast(this.inputBuffer.command.slotIndex, this.inputBuffer.command.isOmega)) {
        this.inputBuffer = consumeInputBuffer(this.inputBuffer).nextState;
      }
    } else if (this.autoEnabled && !this.playerChanneling) {
      this.autoDecisionTimer -= dt;
      if (this.autoDecisionTimer <= 0) {
        this.autoDecisionTimer = 0.22;
        this.runAutoBattleAi();
      }
    }

    this.updateFamiliar(dt);

    // 6. Tick Enemies / Boss, Dynamic Room Events & World Loot
    this.updateBiomeObjects(dt);
    this.updateRiftEffects(dt);
    if (this.isDungeonMode()) {
      if (this.portalTransitionCooldown > 0) {
        this.portalTransitionCooldown = Math.max(0, this.portalTransitionCooldown - dt);
      }
      this.updateDungeonEvents(dt);
      this.updateDungeonEnemies(dt);
      this.updateHazards(dt);
      this.updateDungeonLoot(dt);
      this.syncDungeonTargetToBossFields();

      // Seamless Next-Floor Portal Trigger when Boss is defeated
      if (this.portalUnlocked && this.dungeonLayout && this.portalTransitionCooldown <= 0) {
        const distPortal = Math.hypot(
          this.playerX - this.dungeonLayout.portalX,
          this.playerZ - this.dungeonLayout.portalZ,
        );
        if (distPortal <= 2.35) {
          this.requestTowerRoute();
          return;
        }
      }

      if (this.playerHp <= 0) {
        this.playerHp = 0;
        this.outcome = 'defeat';
        this.pushLog('Pháp Sư đã kiệt sức! Toàn bộ EXP & trang bị đã nhặt được bảo toàn.', '#fb7185', true);
      }
      return;
    }

    // Standard Arena Boss / Survival ticks
    this.bossAuras = tickAuras(this.bossAuras, dt);
    this.updateDots(dt);

    // 7. Tick Hazards (Lava, Spores, Player Aftermath, Mutated Fields)
    this.updateHazards(dt);

    // 8. Boss AI, Phases, Unique Mechanics, and Telegraphs
    if (this.bossHp > 0 && !this.trainingDummy) {
      this.updateBossAi(dt);
    }

    // 9. Check Victory / Defeat
    if (this.bossHp <= 0) {
      if (this.mode === 'survival') {
        this.triggerSurvivalWaveClear();
      } else {
        this.outcome = 'victory';
        this.pushLog(`Chiến thắng! ${this.baseBoss.name} đã bị đánh bại!`, '#4ade80', true);
      }
    } else if (this.playerHp <= 0) {
      this.playerHp = 0;
      this.outcome = 'defeat';
      this.pushLog('Pháp Sư đã kiệt sức! Hãy tinh chỉnh Build và thử lại.', '#fb7185', true);
    }
  }

  private triggerSurvivalWaveClear() {
    // Pick 3 random upgrades
    const pool = [...SURVIVAL_UPGRADES];
    const choices: SurvivalUpgradeDef[] = [];
    for (let i = 0; i < 3 && pool.length > 0; i++) {
      const idx = this.rng.int(0, pool.length - 1);
      choices.push(pool.splice(idx, 1)[0]);
    }
    this.pendingSurvivalUpgrades = choices;
    this.pushLog(`Vượt qua Đợt ${this.wave}! Chọn 1 nâng cấp nguyên tố.`, '#fde047', true);
  }

  private updatePlayerMovement(dt: number, input: CombatPlayerInput) {
    let mx = input.moveX;
    let mz = input.moveZ;
    let waypointDistance = Infinity;

    if (this.isDungeonMode() && this.dungeonLayout) {
      // Auto-navigation in Dungeon/Tower mode when autoEnabled & player not manually steering
      if (this.autoEnabled && Math.abs(mx) < 0.05 && Math.abs(mz) < 0.05) {
        const threatTg = this.dungeonEnemies.find(
          (e) => e.isAlive && e.telegraph && Math.hypot(this.playerX - e.telegraph.x, this.playerZ - e.telegraph.z) < e.telegraph.radius + 1.0,
        )?.telegraph;
        const dangerousHazard =
          this.strategy === 'survival'
            ? this.hazards.find(
                (h) =>
                  !h.isPlayerOwned &&
                  (h.hazardKind === 'molten_trail' || h.hazardKind === 'death_bomb') &&
                  Math.hypot(this.playerX - h.x, this.playerZ - h.z) < h.radius + 0.9,
              )
            : null;

        if (threatTg) {
          const dx = this.playerX - threatTg.x;
          const dz = this.playerZ - threatTg.z;
          const dist = Math.hypot(dx, dz);
          mx = dist > 0.05 ? dx / dist : 1;
          mz = dist > 0.05 ? dz / dist : 0;
          if (this.playerDodgeCooldown <= 0 && threatTg.elapsed > threatTg.duration * 0.45) {
            this.inputBuffer = pushInputBuffer(this.inputBuffer, { kind: 'dodge' }, 0.1);
          }
        } else if (dangerousHazard) {
          const dx = this.playerX - dangerousHazard.x;
          const dz = this.playerZ - dangerousHazard.z;
          const dist = Math.hypot(dx, dz);
          mx = dist > 0.05 ? dx / dist : 1;
          mz = dist > 0.05 ? dz / dist : 0;
        } else {
          const layout = this.dungeonLayout;
          const gate = layout.guardianGate;
          const nearbyLoot = this.lootDrops.find((drop) =>
            Math.hypot(drop.x - this.playerX, drop.z - this.playerZ) < 9.5 &&
            isDungeonPathClear(this.playerX, this.playerZ, drop.x, drop.z, 0, layout));
          const nearbyEnemy = this.dungeonEnemies
            .filter((enemy) => this.canTargetDungeonEnemy(enemy))
            .map((enemy) => ({ enemy, distance: Math.hypot(enemy.x - this.playerX, enemy.z - this.playerZ) }))
            .filter(({ enemy, distance }) => distance <= 13.5 &&
              isDungeonPathClear(this.playerX, this.playerZ, enemy.x, enemy.z, 0, layout))
            .sort((a, b) => a.distance - b.distance)[0]?.enemy;
          const guardian = !gate.open ? this.dungeonEnemies
            .filter((enemy) => enemy.isAlive && gate.guardianIds.includes(enemy.id))
            .sort((a, b) => Math.hypot(a.x - this.playerX, a.z - this.playerZ) -
              Math.hypot(b.x - this.playerX, b.z - this.playerZ))[0] : null;
          const boss = gate.open ? this.dungeonEnemies.find((enemy) => enemy.isAlive && enemy.tier === 'boss') : null;
          const portal = { x: layout.portalX, z: layout.portalZ };
          const goal = nearbyLoot ?? (this.portalUnlocked ? portal : nearbyEnemy ?? guardian ?? boss);
          if (nearbyEnemy) this.targetEnemyId = nearbyEnemy.id;
          if (goal && goal === nearbyEnemy && Math.hypot(goal.x - this.playerX, goal.z - this.playerZ) < 3.4) {
            mx = this.playerX - goal.x;
            mz = this.playerZ - goal.z;
          } else if (goal && (goal !== nearbyEnemy || Math.hypot(goal.x - this.playerX, goal.z - this.playerZ) > 7.8)) {
            const from = { x: this.playerX, z: this.playerZ };
            const path = this.autoDungeonPath;
            if (!path || this.elapsedTime >= path.expires ||
                Math.hypot(goal.x - path.goalX, goal.z - path.goalZ) > 0.8 ||
                (path.waypoint && Math.hypot(path.waypoint.x - from.x, path.waypoint.z - from.z) < 0.3)) {
              this.autoDungeonPath = {
                goalX: goal.x, goalZ: goal.z, expires: this.elapsedTime + 0.2,
                waypoint: getDungeonWaypoint(from, goal, layout),
              };
            }
            const waypoint = this.autoDungeonPath?.waypoint;
            if (waypoint) {
              mx = waypoint.x - from.x;
              mz = waypoint.z - from.z;
              waypointDistance = Math.hypot(mx, mz);
            }
          }
        }
      }

      const len = Math.hypot(mx, mz);
      if (len > 0.01) {
        mx /= len;
        mz /= len;
      }

      if (this.inputBuffer.command?.kind === 'dodge' && this.playerDodgeCooldown <= 0) {
        this.inputBuffer = consumeInputBuffer(this.inputBuffer).nextState;
        // Dodge Cancel: immediately cancels casting/recovery frames (early cancel forfeits MP already spent)
        if (this.playerCasting) {
          const cancelEval = evaluateDodgeCancel(this.playerCasting.elapsed, this.playerCasting.duration);
          if (cancelEval.canCancel) {
            this.playerCasting = null;
          }
        }
        this.playerDodgeCooldown = 2.6;
        this.playerInvuln = DODGE_INVULNERABILITY;
        this.perfectDodgeAwardedThisDash = false;
        this.dashTimer = 0.22;
        this.beginProgressionDash();
        const dirX = len > 0.01 ? mx : Math.sin(this.playerFacing);
        const dirZ = len > 0.01 ? mz : Math.cos(this.playerFacing);
        this.dashVelX = dirX * 16.5;
        this.dashVelZ = dirZ * 16.5;
        const timedThreat = this.dungeonEnemies.some(
          (e) => e.isAlive && isDodgeInActiveTelegraph(this.playerX, this.playerZ, e.telegraph),
        );
        this.emitVfx({
          type: 'player_dodge',
          element: 'wind',
          fromX: this.playerX,
          fromZ: this.playerZ,
        });
        if (timedThreat) {
          this.registerPerfectDodge(10);
        }
      }

      const prevX = this.playerX;
      const prevZ = this.playerZ;
      let nextX = prevX;
      let nextZ = prevZ;

      const moveSpeed = PLAYER_SPEED * (1 + this.getEffectiveMoveSpeedBonus());
      if (this.dashTimer > 0) {
        this.dashTimer = Math.max(0, this.dashTimer - dt);
        nextX += this.dashVelX * dt;
        nextZ += this.dashVelZ * dt;
      } else if (len > 0.01) {
        const moveMult = this.playerCasting ? getSlideCastSpeedMultiplier(this.playerCasting.spell.tier) : 1.0;
        const terrainMult = isInDungeonMist(prevX, prevZ, this.dungeonLayout) ? DUNGEON_MIST_MOVE_MULTIPLIER : 1;
        const step = Math.min(waypointDistance, moveSpeed * moveMult * terrainMult * dt);
        nextX += mx * step;
        nextZ += mz * step;
      }

      const resolved = resolveDungeonCollision(nextX, nextZ, prevX, prevZ, 0.85, this.dungeonLayout);
      this.playerX = resolved.x;
      this.playerZ = resolved.z;
      const sanctum = this.unenteredTowerSanctum;
      if (sanctum && this.dungeonLayout.guardianGate.open &&
          Math.abs(this.playerX - sanctum.x) <= sanctum.w / 2 &&
          Math.abs(this.playerZ - sanctum.z) <= sanctum.d / 2) {
        this.unenteredTowerSanctum = null;
      }

      // Soft separation from living enemies so Mage never clips inside monster cores
      for (const e of this.dungeonEnemies) {
        if (!e.isAlive) continue;
        const dx = this.playerX - e.x;
        const dz = this.playerZ - e.z;
        const d = Math.hypot(dx, dz);
        const minSep = e.radius + 0.72;
        if (d < minSep && d > 0.001) {
          const pushed = resolveDungeonCollision(
            e.x + (dx / d) * minSep,
            e.z + (dz / d) * minSep,
            this.playerX,
            this.playerZ,
            0.85,
            this.dungeonLayout,
          );
          this.playerX = pushed.x;
          this.playerZ = pushed.z;
        }
      }

      const target = this.getActiveDungeonTarget();
      if (target && (this.playerCasting || Math.hypot(target.x - this.playerX, target.z - this.playerZ) < 12.5)) {
        this.playerFacing = Math.atan2(target.x - this.playerX, target.z - this.playerZ);
      } else if (len > 0.01) {
        this.playerFacing = Math.atan2(mx, mz);
      }
      return;
    }

    // Arena Auto reads the visible warning with a reaction delay and keeps the chosen cast priority.
    const warning = this.bossTelegraph;
    const defensive = this.strategy === 'survival';
    if (this.autoEnabled && mx === 0 && mz === 0 && warning && warning.elapsed >= (defensive ? 0.15 : 0.36)) {
      const remaining = warning.duration - warning.elapsed;
      const shouldCheckDodge = remaining <= AUTO_DODGE_WINDOW &&
        this.elapsedTime >= this.nextArenaAutoDodgeCheckAt;
      if (shouldCheckDodge) {
        this.nextArenaAutoDodgeCheckAt = this.elapsedTime + (defensive ? 0.08 : AUTO_DODGE_RECHECK);
      }
      const canDash = shouldCheckDodge && this.playerDodgeCooldown <= 0 &&
        this.playerInvuln < remaining && (defensive || !this.playerCasting);
      const safeZone = !warning.committed && this.thermalCores.find((core) => core.kind === 'safe_zone');
      if (warning.requiresTimedDodge) {
        if (canDash) this.inputBuffer = pushInputBuffer(this.inputBuffer, { kind: 'dodge' }, 0.1);
      } else if (safeZone) {
        const dx = safeZone.x - this.playerX;
        const dz = safeZone.z - this.playerZ;
        const dist = Math.hypot(dx, dz);
        if (dist > (safeZone.radius ?? 2.8) * 0.65) {
          mx = dx;
          mz = dz;
        }
      } else {
        const dx = this.playerX - warning.x;
        const dz = this.playerZ - warning.z;
        const dist = Math.hypot(dx, dz);
        if (dist < warning.radius + 0.6) {
          // When the warning is centered underfoot, steer toward open space inside the rim.
          mx = dist > 0.05 ? dx : -this.playerX;
          mz = dist > 0.05 ? dz : -this.playerZ;
          if (mx === 0 && mz === 0) mx = 1;
          if (canDash && dist <= warning.radius) {
            this.inputBuffer = pushInputBuffer(this.inputBuffer, { kind: 'dodge' }, 0.1);
          }
        }
      }
    }

    const len = Math.hypot(mx, mz);
    if (len > 0.01) {
      mx /= len;
      mz /= len;
    }

    // Execute buffered dodge dash (with Dodge Cancel!)
    if (this.inputBuffer.command?.kind === 'dodge' && this.playerDodgeCooldown <= 0) {
      this.inputBuffer = consumeInputBuffer(this.inputBuffer).nextState;
      if (this.playerCasting) {
        const cancelEval = evaluateDodgeCancel(this.playerCasting.elapsed, this.playerCasting.duration);
        if (cancelEval.canCancel) {
          this.playerCasting = null;
        }
      }
      this.playerDodgeCooldown = 2.6;
      this.playerInvuln = DODGE_INVULNERABILITY;
      this.dodgeInvulnerableUntil = this.elapsedTime + DODGE_INVULNERABILITY;
      this.perfectDodgeAwardedThisDash = false;
      this.dashTimer = 0.22;
      this.beginProgressionDash();
      const dirX = len > 0.01 ? mx : Math.sin(this.playerFacing + Math.PI * 0.5);
      const dirZ = len > 0.01 ? mz : Math.cos(this.playerFacing + Math.PI * 0.5);
      this.dashVelX = dirX * 15.5;
      this.dashVelZ = dirZ * 15.5;
      const timedThreat = this.isArenaBossFight()
        ? isTimedDodgeInTelegraph(this.playerX, this.playerZ, this.bossTelegraph)
        : isDodgeInActiveTelegraph(this.playerX, this.playerZ, this.bossTelegraph);
      this.emitVfx({
        type: 'player_dodge',
        element: 'wind',
        fromX: this.playerX,
        fromZ: this.playerZ,
      });
      if (timedThreat) {
        this.registerPerfectDodge(10);
      }
    }

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.playerX += this.dashVelX * dt;
      this.playerZ += this.dashVelZ * dt;
    } else if (len > 0.01) {
      const moveMult = this.playerCasting ? getSlideCastSpeedMultiplier(this.playerCasting.spell.tier) : 1.0;
      const moveSpeed = PLAYER_SPEED * (1 + this.getEffectiveMoveSpeedBonus());
      this.playerX += mx * moveSpeed * moveMult * dt;
      this.playerZ += mz * moveSpeed * moveMult * dt;
    }

    // Clamp inside circular arena and prevent overlapping boss core
    const distCenter = Math.hypot(this.playerX, this.playerZ);
    if (distCenter > ARENA_RADIUS - 1.1) {
      const clampScale = (ARENA_RADIUS - 1.1) / distCenter;
      this.playerX *= clampScale;
      this.playerZ *= clampScale;
    }

    const dBossX = this.playerX - this.bossX;
    const dBossZ = this.playerZ - this.bossZ;
    const dBoss = Math.hypot(dBossX, dBossZ);
    if (dBoss < 2.4 && dBoss > 0.001) {
      this.playerX = this.bossX + (dBossX / dBoss) * 2.4;
      this.playerZ = this.bossZ + (dBossZ / dBoss) * 2.4;
    }

    // Always orient mage toward boss (or movement direction when dashing)
    this.playerFacing = Math.atan2(this.bossX - this.playerX, this.bossZ - this.playerZ);
  }

  public tryStartCast(slotIndex: number, isOmega = false): boolean {
    if (this.playerCasting || this.outcome !== 'ongoing') return false;
    if (slotIndex < 0 || slotIndex >= this.unlockedSpellSlots) return false;
    const baseSpell = this.equippedSpells[slotIndex];
    if (!baseSpell) return false;
    const progressionSpell = this.prepareProgressionSpell(baseSpell, slotIndex);
    const omegaBoon = this.getTowerBoonValue('omega_mastery');
    const spell = isOmega ? createOmegaSpell(progressionSpell, omegaBoon) : progressionSpell;
    if ((this.spellCooldowns[spell.id] ?? 0) > 0) return false;

    const effStats = this.getEffectiveCombatStats();
    const manaMultiplier = isOmega ? 1 + (OMEGA_MANA_MULTIPLIER - 1) * Math.max(0, 1 - omegaBoon * 2 / 3) : 1;
    const effectiveManaCost = spell.manaCost === 0 ? 0 : Math.max(1, Math.round(spell.manaCost * (1 - effStats.manaCostReduction) * manaMultiplier));
    if (this.playerMana < effectiveManaCost) return false;

    this.markProgressionCastStarted(spell);
    this.playerMana -= effectiveManaCost;
    if (this.trainingDummy) this.trainingManaSpent += effectiveManaCost;
    this.lastSpellManaCost = effectiveManaCost;
    const effectiveCd = Math.max(0.45, spell.cooldown * (1 - effStats.cdr));
    this.spellCooldowns[spell.id] = effectiveCd;

    const effectiveCastTime = Math.max(0.14, spell.castTime / effStats.castSpeed);
    this.playerCasting = {
      spell,
      elapsed: 0,
      duration: effectiveCastTime,
      isOmega,
    };

    const activeTarget = this.isDungeonMode() ? this.getActiveDungeonTarget() : null;
    const aimX = activeTarget ? activeTarget.x : this.bossX;
    const aimZ = activeTarget ? activeTarget.z : this.bossZ;

    // Stage 1 & 2 VFX trigger: Magic Circle + Particle Convergence
    this.emitVfx({
      type: 'spell_cast',
      element: spell.element,
      fromX: this.playerX,
      fromZ: this.playerZ,
      toX: aimX,
      toZ: aimZ,
      tier: spell.tier,
      targeting: spell.targeting,
      label: spell.name,
    });
    if (isOmega) {
      this.emitVfx({
        type: 'omega_cast',
        element: spell.element,
        fromX: this.playerX,
        fromZ: this.playerZ,
        toX: aimX,
        toZ: aimZ,
        label: '✦ OMEGA!',
        colorHex: '#fde047',
      });
    }

    return true;
  }

  private hasKeystone(id: TalentKeystoneId): boolean {
    return this.activeKeystones.has(id);
  }

  private hasAspect(id: AspectBehaviorId): boolean {
    return this.aspectBehaviors.has(id);
  }

  private prepareProgressionSpell(spell: SpellDef, slot: number): ProgressionCastSpell {
    const rune = this.progression?.slotRunes[slot] ?? null;
    const rankedSpell = applySpellRank(spell, this.progression?.spellRanks?.[spell.id]);
    const modified = applyProgressionToSpell(rankedSpell, rune, this.progression?.spellEvolutions[spell.id], {
      counter: rune === 'rune_counter' && this.progressionCounterSlots.has(slot),
      momentum: this.progressionMomentumReady,
      iceControl: spell.element === 'ice' && this.hasAspect('ice_stagger_extend'),
      earthBreak: spell.element === 'earth' && this.hasAspect('earth_stagger_crush'),
    });
    if (modified.progressionCast) modified.progressionCast.slot = slot;
    return modified;
  }

  private getTapManaCost(spell: SpellDef, slot: number): number {
    const rune = this.progression?.slotRunes[slot] ?? null;
    const cost = getProgressionManaCost(spell, rune, rune === 'rune_counter' && this.progressionCounterSlots.has(slot));
    return cost === 0 ? 0 : Math.max(1, Math.round(cost * (1 - this.stats.manaCostReduction)));
  }

  private markProgressionCastStarted(spell: ProgressionCastSpell): void {
    const modifier = spell.progressionCast;
    if (modifier?.counter && modifier.slot !== undefined) this.progressionCounterSlots.delete(modifier.slot);
    if (modifier?.momentum) {
      this.progressionMomentumReady = false;
      this.progressionMovingSec = 0;
    }
  }

  private adjustCooldowns(seconds: number, element?: ElementId): void {
    const updated = new Set<string>();
    for (const spell of this.equippedSpells) {
      if ((element && spell.element !== element) || updated.has(spell.id)) continue;
      updated.add(spell.id);
      this.spellCooldowns[spell.id] = Math.max(0, (this.spellCooldowns[spell.id] ?? 0) - seconds);
    }
  }

  private getProgressionShieldPower(): number {
    return this.stats.shieldPower * this.getBattlemageShieldMultiplier();
  }

  private getBattlemageShieldMultiplier(): number {
    return this.activeAscension === 'battlemage' ? 1.25 : 1;
  }

  private isRunemasterInField(): boolean {
    return this.activeAscension === 'runemaster' && this.hazards.some((field) =>
      field.isPlayerOwned && field.fieldKind && field.remaining > 0 &&
      Math.hypot(this.playerX - field.x, this.playerZ - field.z) <= field.radius);
  }

  private updateProgressionMomentum(dt: number, x: number, z: number): void {
    if (!this.hasAspect('wind_momentum_dmg')) return;
    const moving = Math.hypot(this.playerX - x, this.playerZ - z) > 0.015;
    this.progressionMovingSec = moving ? Math.min(2, this.progressionMovingSec + dt) : 0;
    if (this.progressionMovingSec >= 1.2) this.progressionMomentumReady = true;
  }

  private getWaterShieldMultiplier(spell: SpellDef): number {
    return spell.element === 'water' && this.hasAspect('water_shield_cleanse') ? 1.25 : 1;
  }

  private applyAspectOnCast(spell: SpellDef): void {
    const { element } = spell;
    if (element === 'water' && this.hasAspect('water_cast_heal')) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + this.playerMaxHp * 0.04);
    }
    if (element === 'water' && this.hasAspect('water_shield_cleanse') &&
      (spell.shieldAmount || spell.fieldConfig?.shieldPerSec || spell.buffConfig?.manaSacrificeRatio || this.stats.shieldOnCast)) {
      this.playerSlowTimer = 0;
    }
    if (element === 'lightning' && this.hasAspect('lightning_triple_haste') && ++this.progressionLightningCasts % 3 === 0) {
      this.addOrRefreshBuff({ id: 'aspect_lightning_haste', name: 'Siêu Tốc Lôi Điện', element,
        remaining: 4, maxDuration: 4, castSpeedBonus: 0.25 });
    }
    if (element === 'light') {
      if (this.hasAspect('light_heal_power') &&
        (spell.healAmount || spell.shieldAmount || spell.buffConfig?.healPerSec ||
          spell.fieldConfig?.healPerSec || spell.fieldConfig?.shieldPerSec)) {
        this.addOrRefreshBuff({ id: 'aspect_light_power', name: 'Thánh Quang Bảo Hộ', element,
          remaining: 4, maxDuration: 4, spellPowerBonus: 0.15 });
      }
      if (this.hasAspect('light_ult_hymn')) this.addUltimateCharge(8);
    }
  }

  private applyProgressionAura(auras: ActiveAura[], element: ElementId, stacks: number, icd: number, bonus: number) {
    const result = applyElementalAura(auras, element, stacks, icd, bonus);
    if (this.activeAscension !== 'resonance_savant' || !result.reaction || result.reaction.isTri) return result;
    const retained = auras.find((aura) => aura.remaining > 0 && aura.element !== element &&
      result.reaction?.elements.includes(aura.element));
    if (retained && !result.updatedAuras.some((aura) => aura.element === retained.element)) {
      result.updatedAuras.push({ ...retained, stacks: 1 });
    }
    return result;
  }

  private applyProgressionReaction(reaction: ReactionDef, x: number, z: number): void {
    if (this.activeAscension === 'resonance_savant') this.adjustCooldowns(0.45);
    if (reaction.elements.includes('water') && this.hasAspect('water_reaction_cdr')) this.adjustCooldowns(0.5);
    if (!reaction.isTri || !reaction.elements.includes('ice') || !this.hasAspect('ice_tri_frost_ring')) return;
    const damage = Math.round(this.getEffectiveCombatStats().spellPower * 0.45);
    if (this.isDungeonMode()) {
      for (const enemy of this.dungeonEnemies) {
        if (!enemy.isAlive || Math.hypot(enemy.x - x, enemy.z - z) > 4.5 + enemy.radius) continue;
        enemy.slowRatio = Math.max(enemy.slowRatio, 0.35);
        enemy.slowTimer = Math.max(enemy.slowTimer, 3);
        this.damageDungeonEnemy(enemy, damage, 'reaction');
      }
    } else {
      this.bossSlowRatio = Math.max(this.bossSlowRatio, 0.35);
      this.bossSlowTimer = Math.max(this.bossSlowTimer, 3);
      this.applyDamageToBoss(damage, 'reaction');
    }
    this.emitVfx({ type: 'spell_hit', element: 'ice', toX: x, toZ: z, damage, targeting: 'nova',
      label: 'LĂNG KÍNH TUYẾT', colorHex: '#67e8f9' });
  }

  private getAspectDamageModifier(element: ElementId, controlled: boolean, hpRatio: number, posture: BossPostureState | undefined, defense: number): number {
    if (element === 'ice' && controlled && this.hasAspect('ice_shatter_bonus')) return 1.3;
    if (element === 'light' && this.hasAspect('light_stagger_smite') &&
      (defense >= 75 || (posture && posture.posture / posture.maxPosture > 0.5))) return 1.25;
    if (element === 'dark' && hpRatio < 0.35 && this.hasAspect('dark_execute_reap')) return 1.35;
    return 1;
  }

  private getRuneDefenseMultiplier(spell: SpellDef): number {
    return (spell as ProgressionCastSpell).progressionCast?.rune === 'rune_pierce' ? 0.75 : 1;
  }

  private applyProgressionDirectHit(spell: SpellDef, damage: number, reactionShare: number, target?: DungeonEnemyRuntime): void {
    const rune = (spell as ProgressionCastSpell).progressionCast?.rune;
    const hit = (amount: number, share = 0) => {
      if (target) this.damageDungeonEnemy(target, amount, 'direct', share);
      else if (this.bossHp > 0) this.applyDamageToBoss(amount, 'direct', share);
    };
    if (rune === 'rune_multishot' && damage > 1) {
      const first = Math.ceil(damage / 2);
      const firstShare = Math.min(first, Math.ceil(reactionShare / 2));
      hit(first, firstShare);
      hit(damage - first, reactionShare - firstShare);
    } else hit(damage, reactionShare);

    if (rune === 'rune_siphon') {
      this.playerMana = Math.min(this.playerMaxMana, this.playerMana + 8);
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + this.playerMaxHp * 0.03);
    }
    if (rune === 'rune_echo' && (target ? target.isAlive : this.bossHp > 0) && this.rng.chance(0.32)) {
      const echoDamage = Math.max(1, Math.round(damage * 0.55));
      hit(echoDamage);
      this.emitVfx({ type: 'spell_hit', element: spell.element, toX: target?.x ?? this.bossX,
        toZ: target?.z ?? this.bossZ, damage: echoDamage, label: 'DƯ CHẤN CỔ NGỮ', colorHex: '#c084fc' });
    }
  }

  private applyAspectOnHit(spell: SpellDef, damage: number, critical: boolean, previousAuras: ActiveAura[], target?: DungeonEnemyRuntime): void {
    const { element } = spell;
    const x = target?.x ?? this.bossX;
    const z = target?.z ?? this.bossZ;
    if (element === 'earth' && this.hasAspect('earth_gravity_slow')) this.applyAspectGravity(x, z);
    if (!damage && spell.elementalApplication <= 0 && !spell.ccConfig) return;

    if (element === 'fire' && critical && this.hasAspect('fire_crit_splash')) {
      this.applyAspectAreaDamage(x, z, 3.5, Math.round(damage * 0.35), 'fire', 'BÙNG NỔ TRO TÀN');
    }
    if (damage > 0 && this.hasAspect('fire_burn_detonate') && (element === 'fire' || this.hasBurnOnHitBuff())) {
      const alreadyBurned = this.hasBurnOnHitBuff() || this.hasKeystone('fire_burn_spread');
      this.applyAspectBurn(target, alreadyBurned ? 0 : damage * 0.14);
    }
    if (element === 'lightning') {
      if (critical && this.hasAspect('lightning_crit_surge')) {
        this.playerMana = Math.min(this.playerMaxMana, this.playerMana + 6);
        this.addUltimateCharge(6);
      }
      if (target && damage > 0 && this.hasAspect('lightning_chain_arc')) {
        const victims = this.dungeonEnemies.filter((enemy) => this.canTargetDungeonEnemy(enemy) && enemy !== target &&
          Math.hypot(enemy.x - x, enemy.z - z) <= 6 + enemy.radius).sort((a, b) =>
            Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, 2);
        for (const enemy of victims) {
          enemy.isAggro = true;
          const arcDamage = Math.max(1, Math.round(damage * 0.45));
          this.damageDungeonEnemy(enemy, arcDamage);
          this.emitVfx({ type: 'spell_hit', element, fromX: x, fromZ: z, toX: enemy.x, toZ: enemy.z,
            damage: arcDamage, label: 'CHUỖI SÉT CỘNG HƯỞNG' });
        }
      }
    }
    if (element === 'wind' && target && this.hasAspect('wind_swirl_spread')) {
      for (const enemy of this.dungeonEnemies) {
        if (!enemy.isAlive || enemy === target || Math.hypot(enemy.x - x, enemy.z - z) > 4.5 + enemy.radius) continue;
        for (const aura of previousAuras) {
          if (aura.remaining <= 0 || aura.element === 'wind') continue;
          enemy.auras = applyElementalAura(enemy.auras, aura.element, aura.stacks, Infinity).updatedAuras;
        }
      }
    }
    if (element === 'nature') {
      if (damage > 0 && this.hasAspect('nature_regen_tick')) this.applyAspectNatureHeal();
      if (damage > 0 && this.hasAspect('nature_poison_burst') && (target ? target.isAlive : this.bossHp > 0)) {
        const dots = target?.dots ?? this.bossDots;
        const existing = dots.find((dot) => dot.sporeStacks !== undefined);
        const stacks = Math.min(3, (existing?.sporeStacks ?? 0) + 1);
        const dps = Math.max(1, Math.round(this.getEffectiveCombatStats().spellPower * 0.16 * stacks));
        if (existing) Object.assign(existing, { sporeStacks: stacks, remaining: 4, dps });
        else dots.push({ element: 'nature', remaining: 4, tickAccum: 0, dps, sporeStacks: stacks });
      }
      if (this.hasAspect('nature_first_root')) {
        if (target && !this.progressionRootedTargets.has(target)) {
          this.progressionRootedTargets.add(target);
          target.rootTimer = Math.max(target.rootTimer, 1.5);
        } else if (!target && !this.progressionArenaRooted) {
          this.progressionArenaRooted = true;
          this.bossRootTimer = Math.max(this.bossRootTimer, 1.5);
        }
      }
    }
    if (element === 'dark' && damage > 0 && this.hasAspect('dark_lifesteal')) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + damage * 0.08);
    }
  }

  private applyAspectAreaDamage(x: number, z: number, radius: number, damage: number, element: ElementId,
    label: string, source: keyof DamageSourceBreakdown = 'direct'): void {
    if (damage <= 0) return;
    if (this.isDungeonMode()) {
      for (const enemy of this.dungeonEnemies) {
        if (!enemy.isAlive || Math.hypot(enemy.x - x, enemy.z - z) > radius + enemy.radius) continue;
        enemy.isAggro = true;
        this.damageDungeonEnemy(enemy, damage, source);
      }
    } else if (this.bossHp > 0 && Math.hypot(this.bossX - x, this.bossZ - z) <= radius + 1.8) {
      this.applyDamageToBoss(damage, source);
    }
    this.emitVfx({ type: 'spell_hit', element, toX: x, toZ: z, damage, label, targeting: 'nova',
      colorHex: ELEMENTS[element].colorHex });
  }

  private applyAspectGravity(x: number, z: number): void {
    if (!this.dungeonLayout) {
      this.bossSlowRatio = Math.max(this.bossSlowRatio, 0.25);
      this.bossSlowTimer = Math.max(this.bossSlowTimer, 3);
      return;
    }
    for (const enemy of this.dungeonEnemies) {
      const dx = x - enemy.x;
      const dz = z - enemy.z;
      const distance = Math.hypot(dx, dz);
      if (!enemy.isAlive || distance > 4.5 + enemy.radius) continue;
      enemy.slowRatio = Math.max(enemy.slowRatio, 0.25);
      enemy.slowTimer = Math.max(enemy.slowTimer, 3);
      if (distance <= 0.6) continue;
      const step = Math.min(1.7, distance - 0.5);
      const point = resolveDungeonCollision(enemy.x + dx / distance * step, enemy.z + dz / distance * step,
        enemy.x, enemy.z, enemy.radius, this.dungeonLayout);
      enemy.x = point.x;
      enemy.z = point.z;
    }
  }

  private applyAspectNatureHeal(): void {
    if (this.progressionNatureHealTimer > 0 || !this.hasAspect('nature_regen_tick')) return;
    this.progressionNatureHealTimer = 1;
    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + this.playerMaxHp * 0.025);
  }

  private expireAspectSpore(dot: ActiveDot, x: number, z: number): void {
    if (!dot.sporeStacks) return;
    const damage = Math.round(this.getEffectiveCombatStats().spellPower * 0.4 * dot.sporeStacks);
    this.applyAspectAreaDamage(x, z, 4.5, damage, 'nature', 'BÀO TỬ KÍCH NỔ', 'dot');
  }

  private applyAspectBurn(target?: DungeonEnemyRuntime, dps = 0): void {
    if (!this.hasAspect('fire_burn_detonate')) return;
    const last = target ? this.progressionBurnStacks.get(target) : this.progressionArenaBurn;
    const count = (last && last.expiresAt > this.elapsedTime ? last.count : 0) + 1;
    const next = { count: count % 4, expiresAt: this.elapsedTime + 6 };
    if (target) this.progressionBurnStacks.set(target, next);
    else this.progressionArenaBurn = next;
    if (dps > 0 && (target ? target.isAlive : this.bossHp > 0)) {
      const dots = target?.dots ?? this.bossDots;
      dots.push({ element: 'fire', remaining: 4, tickAccum: 0, dps: Math.max(1, Math.round(dps)) });
    }
    if (count === 4) {
      this.applyAspectAreaDamage(target?.x ?? this.bossX, target?.z ?? this.bossZ, 5.4,
        Math.round(this.getEffectiveCombatStats().spellPower * 1.4), 'fire', 'TRO TÀN BẤT DIỆT', 'dot');
    }
  }

  private beginProgressionDash(): void {
    this.progressionDashActive = this.hasAspect('fire_dodge_trail') || this.activeAscension === 'battlemage';
    this.progressionDashArenaHit = false;
    this.progressionDashTargets = new WeakSet();
    this.progressionTrailDistance = 0.8;
  }

  private updateProgressionDash(x: number, z: number): void {
    if (!this.progressionDashActive) return;
    this.progressionDashActive = this.dashTimer > 0;
    const dx = this.playerX - x;
    const dz = this.playerZ - z;
    if (Math.hypot(dx, dz) <= 0.001) return;
    this.progressionTrailDistance += Math.hypot(dx, dz);
    if (this.hasAspect('fire_dodge_trail') && this.progressionTrailDistance >= 0.8) {
      this.progressionTrailDistance -= 0.8;
      this.hazards.push({ id: `hz_dash_${this.nextEventId++}`, x, z, radius: 0.85, remaining: 3, maxDuration: 3,
        element: 'fire', isPlayerOwned: true, dps: this.getEffectiveCombatStats().spellPower * 0.16,
        hazardKind: 'molten_trail' });
    }
    if (this.activeAscension !== 'battlemage') return;

    const hitsDash = (tx: number, tz: number, radius: number) => {
      const distanceAlong = Math.max(0, Math.min(1, ((tx - x) * dx + (tz - z) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(tx - x - dx * distanceAlong, tz - z - dz * distanceAlong) <= radius + 1;
    };
    const element = this.equippedSpells[0]?.element ?? 'earth';
    const damage = Math.round(this.getEffectiveCombatStats().spellPower * 1.3);
    const shock = (tx: number, tz: number, enemy?: DungeonEnemyRuntime) => {
      if (enemy) {
        enemy.isAggro = true;
        this.damageDungeonEnemy(enemy, damage);
      } else this.applyDamageToBoss(damage);
      this.emitVfx({ type: 'spell_hit', element, fromX: x, fromZ: z, toX: tx, toZ: tz,
        damage, targeting: 'nova', label: 'CHIẾN PHÁP XUNG KÍCH' });
    };
    if (this.isDungeonMode()) {
      for (const enemy of this.dungeonEnemies) {
        if (!enemy.isAlive || this.progressionDashTargets.has(enemy) || !hitsDash(enemy.x, enemy.z, enemy.radius)) continue;
        this.progressionDashTargets.add(enemy);
        shock(enemy.x, enemy.z, enemy);
      }
    } else if (this.bossHp > 0 && !this.progressionDashArenaHit && hitsDash(this.bossX, this.bossZ, 1.5)) {
      this.progressionDashArenaHit = true;
      shock(this.bossX, this.bossZ);
    }
  }

  private getFamiliarPosition(): CombatSnapshot['familiarPos'] {
    const familiar = this.progression?.familiar;
    if (!familiar?.enabled) return null;
    const angle = this.elapsedTime * 2;
    return { x: this.playerX + Math.cos(angle) * 1.25, z: this.playerZ + Math.sin(angle) * 1.25,
      element: familiar.element, level: familiar.level };
  }

  private updateFamiliar(dt: number): void {
    const familiar = this.getFamiliarPosition();
    if (!familiar) return;
    this.familiarAttackTimer = Math.max(0, this.familiarAttackTimer - dt);
    if (this.familiarAttackTimer > 0) return;
    const target = this.isDungeonMode() ? this.getActiveDungeonTarget() : null;
    if (this.isDungeonMode() ? !target : this.bossHp <= 0) return;
    const x = target?.x ?? this.bossX;
    const z = target?.z ?? this.bossZ;
    if (Math.hypot(x - this.playerX, z - this.playerZ) > 13.5) return;
    const stats = getFamiliarStats(familiar.level);
    const boon = this.getTowerBoonValue('familiar_overdrive');
    this.familiarAttackTimer = stats.attackInterval * Math.max(0.25, 1 - boon);
    const power = this.getEffectiveCombatStats();
    const element = familiar.element;
    const auraResult = this.applyProgressionAura(target?.auras ?? this.bossAuras, element, 1,
      target?.icd ?? this.bossIcd, power.auraDurationBonus ?? 0);
    const reaction = auraResult.reaction;
    const rawDamage = power.spellPower * stats.powerRatio * (1 + boon * 0.45 / 0.4);
    const defense = (target?.def ?? this.baseBoss.def) * (1 - (target?.armorShred ?? this.bossArmorShred));
    const resistances = target ? target.bossDef?.resistances : this.baseBoss.resistances;
    const modifier = 100 / (100 + defense) * (1 - (resistances?.[element] ?? 0));
    const baseDamage = Math.max(1, Math.round(rawDamage * modifier));
    const reactionBonus = reaction ? rawDamage * modifier *
      (reaction.multiplier * (1 + power.reactionDamage + (reaction.isTri ? power.triReactionBonus : 0)) - 1) : 0;
    const bonusScale = reaction?.isTri ? getTriReactionBonusScale(this.playerLevel) : 1;
    const extraDamage = Math.max(0, Math.round(reactionBonus * bonusScale));
    if (target) {
      target.auras = auraResult.updatedAuras;
      target.icd = auraResult.internalCooldown;
      target.isAggro = true;
      this.damageDungeonEnemy(target, baseDamage, 'familiar');
      if (extraDamage > 0) this.damageDungeonEnemy(target, extraDamage, 'reaction');
      if (reaction) this.applyDungeonReactionEffects(target, reaction, baseDamage + extraDamage);
    } else {
      this.bossAuras = auraResult.updatedAuras;
      this.bossIcd = auraResult.internalCooldown;
      this.applyDamageToBoss(baseDamage, 'familiar');
      if (extraDamage > 0) this.applyDamageToBoss(extraDamage, 'reaction');
      if (reaction) this.applyReactionEffects(reaction, baseDamage + extraDamage);
    }
    if (reaction) this.playerMana = Math.min(this.playerMaxMana, this.playerMana + stats.manaOnReaction);
    if (element === 'nature') this.applyAspectNatureHeal();
    this.emitVfx({ type: 'familiar_bolt', element, fromX: familiar.x, fromZ: familiar.z, toX: x, toZ: z,
      damage: baseDamage, colorHex: ELEMENTS[element].colorHex });
  }

  private hasUniquePower(id: UniquePowerId): boolean {
    return this.activeUniquePowers.has(id);
  }

  private canProcUnique(id: UniquePowerId): boolean {
    return this.hasUniquePower(id) && (this.uniqueIcds[id] ?? 0) <= 0;
  }

  private markUniqueProc(id: UniquePowerId, icdSec: number) {
    this.uniqueIcds[id] = icdSec;
    this.uniqueProcsTriggered[id] = (this.uniqueProcsTriggered[id] ?? 0) + 1;
  }

  private addUltimateCharge(rawGain: number) {
    if (rawGain <= 0) return;
    const mult = 1 + (this.stats.ultimateChargeBonus ?? 0);
    this.playerUltimate = Math.min(100, this.playerUltimate + rawGain * mult);
  }

  private getShieldCap(): number {
    return this.playerMaxHp * (this.hasKeystone('earth_bastion_regen') ? 0.9 : 0.65);
  }

  private getEffectiveMoveSpeedBonus(): number {
    let bonus = (this.stats.moveSpeedBonus ?? 0) + this.fieldMoveSpeedBonus;
    if (this.progressionMovingSec > 0) bonus += Math.min(0.16, this.progressionMovingSec * 0.08);
    if (this.playerSlowTimer > 0) bonus -= 0.25;
    for (const b of this.playerBuffs) {
      if (b.moveSpeedBonus) bonus += b.moveSpeedBonus;
    }
    return Math.min(0.75, bonus);
  }

  private getEffectiveCombatStats(): ComputedPlayerStats {
    let spellPowerMult = 1 + this.fieldDamageAmp;
    let castSpeed = this.stats.castSpeed + this.fieldCastSpeedBonus;
    let critRate = this.stats.critRate + this.fieldCritBonus;
    let critDamage = this.stats.critDamage;
    let cdr = this.stats.cdr;
    let reactionDamage = this.stats.reactionDamage;
    if (this.activeAscension === 'resonance_savant') reactionDamage += 0.2;
    if (this.isRunemasterInField()) spellPowerMult += 0.18;

    for (const b of this.playerBuffs) {
      if (b.spellPowerBonus) spellPowerMult += b.spellPowerBonus;
      if (b.castSpeedBonus) castSpeed += b.castSpeedBonus;
      if (b.critRateBonus) critRate += b.critRateBonus;
      if (b.critDamageBonus) critDamage += b.critDamageBonus;
      if (b.cdrBonus) cdr += b.cdrBonus;
      if (b.reactionBonus) reactionDamage += b.reactionBonus;
    }

    if (this.playerShield > 0 && this.hasKeystone('earth_unbreakable_fortress')) {
      spellPowerMult += 0.2;
    }

    // Doc 03: glass_cannon (+35% player damage & +30% ult charge) + Pact Altar bonuses
    spellPowerMult *= this.mutatorProfile.playerDamageMult;
    if (this.activePact) {
      reactionDamage += this.activePact.reactionDamageBonus;
      if (this.activePact.castSpeedBonus) castSpeed += this.activePact.castSpeedBonus;
    }
    const extraUltCharge =
      this.mutatorProfile.ultChargeBonus + (this.activePact?.ultGainBonus ?? 0);

    return {
      ...this.stats,
      spellPower: Math.round(this.stats.spellPower * spellPowerMult),
      shieldPower: this.getProgressionShieldPower(),
      castSpeed: Math.min(3.0, castSpeed),
      critRate: Math.min(0.96, critRate),
      critDamage: Math.min(4.8, critDamage),
      cdr: Math.min(0.62, cdr),
      reactionDamage,
      ultimateChargeBonus: (this.stats.ultimateChargeBonus ?? 0) + extraUltCharge,
    };
  }

  private addOrRefreshBuff(buff: ActivePlayerBuff) {
    const idx = this.playerBuffs.findIndex((b) => b.id === buff.id);
    if (idx >= 0) {
      this.playerBuffs[idx] = { ...buff };
    } else {
      this.playerBuffs.push({ ...buff });
    }
  }

  private spawnEnvironmentalField(spell: SpellDef, targetX: number, targetZ: number, effStats: ComputedPlayerStats) {
    const cfg = spell.fieldConfig;
    if (!cfg) return;

    const spawnX = cfg.spawnAt === 'player' ? this.playerX : targetX;
    const spawnZ = cfg.spawnAt === 'player' ? this.playerZ : targetZ;

    let duration = cfg.duration;
    let radius = cfg.radius;

    if (cfg.kind === 'lava' && this.hasKeystone('fire_inferno_lord')) {
      duration += 2.5;
    }
    if (cfg.kind === 'frost' && this.hasKeystone('ice_permafrost')) {
      duration += 2.5;
    }
    if (cfg.friendly && this.hasKeystone('mage_archmage_apex')) {
      duration = Number((duration * 1.25).toFixed(2));
    }
    if ((cfg.kind === 'spring' || cfg.kind === 'frost') && this.hasKeystone('water_ocean_sovereign')) {
      radius = Number((radius * 1.3).toFixed(2));
    }
    // Unique Power: Gravity Heart (Trái Tim Trọng Trường — +25% radius, +2.0s duration)
    if (this.hasUniquePower('gravity_heart')) {
      radius = Number((radius * 1.25).toFixed(2));
      duration = Number((duration + 2.0).toFixed(2));
    }
    if (this.activeAscension === 'runemaster') {
      radius *= 1.25;
      duration *= 1.25;
    }

    const elemMult = 1 + (effStats.elementDamage[spell.element] ?? 0);
    const infernoBonus = cfg.kind === 'lava' && this.hasKeystone('fire_inferno_lord') ? 1.35 : 1.0;
    const dps = cfg.dpsRatio
      ? Math.max(8, Math.round(effStats.spellPower * cfg.dpsRatio * elemMult * infernoBonus))
      : 0;

    // Replace existing player field of the same kind so recasting refreshes cleanly
    this.hazards = this.hazards.filter((h) => !(h.isPlayerOwned && h.fieldKind === cfg.kind));

    // Cap total player-owned fields at 6
    const playerFields = this.hazards.filter((h) => h.isPlayerOwned);
    if (playerFields.length >= 6) {
      const oldestId = playerFields[0].id;
      this.hazards = this.hazards.filter((h) => h.id !== oldestId);
    }

    this.hazards.push({
      id: `hz_f_${this.nextEventId++}`,
      x: spawnX,
      z: spawnZ,
      radius,
      remaining: duration,
      maxDuration: duration,
      element: spell.element,
      dps,
      isPlayerOwned: true,
      fieldKind: cfg.kind,
      friendly: Boolean(cfg.friendly),
      healPerSec: cfg.healPerSec ? Math.round(cfg.healPerSec * (1 + effStats.spellPower / 240)) : undefined,
      manaPerSec: cfg.manaPerSec,
      shieldPerSec: cfg.shieldPerSec ? Math.round(cfg.shieldPerSec * effStats.shieldPower * this.getWaterShieldMultiplier(spell)) : undefined,
      ultPerSec: cfg.ultPerSec,
      dmgReduction: cfg.dmgReduction,
      damageAmp: cfg.damageAmp,
      critBonus: cfg.critBonus,
      moveSpeedBonus: cfg.moveSpeedBonus,
      castSpeedBonus: cfg.castSpeedBonus,
      slowRatio: cfg.slowRatio,
      pullStrength: cfg.pullStrength,
      armorShred: cfg.armorShred,
      enemyDamageReduction: cfg.enemyDamageReduction,
      lifestealRatio: cfg.lifestealRatio,
      totemZapInterval: cfg.totemZapInterval,
      totemZapTimer: cfg.totemZapInterval ? 0.35 : undefined,
      accumulatedDamage: 0,
    });

    if (cfg.cleanse) {
      // Remove enemy hazard zones overlapping the sanctuary/spring
      this.hazards = this.hazards.filter(
        (h) => h.isPlayerOwned || Math.hypot(h.x - spawnX, h.z - spawnZ) > radius + h.radius,
      );
    }

    this.emitVfx({
      type: 'spell_hit',
      element: spell.element,
      fromX: this.playerX,
      fromZ: this.playerZ,
      toX: spawnX,
      toZ: spawnZ,
      tier: spell.tier,
      targeting: 'field',
      label: spell.name,
      colorHex: ELEMENTS[spell.element].colorHex,
    });
    this.pushLog(`Triển khai trận địa [${spell.name}] (${duration.toFixed(1)}s)!`, ELEMENTS[spell.element].colorHex);
  }

  private getActiveLifestealRatio(): number {
    let ratio = 0;
    for (const b of this.playerBuffs) {
      if (b.lifestealRatio) ratio += b.lifestealRatio;
    }
    return Math.min(0.4, ratio);
  }

  private hasBurnOnHitBuff(): boolean {
    return this.playerBuffs.some((b) => b.burnOnHit);
  }

  private resolveSpellImpact(spell: SpellDef, isEcho = false) {
    if (!isEcho) {
      this.usedSpellCounts[spell.id] = (this.usedSpellCounts[spell.id] ?? 0) + 1;
      this.recordElementUsage(spell.element);
    }
    const effStats = this.getEffectiveCombatStats();
    const healMult = 1 + (effStats.healPowerBonus ?? 0);
    if (!isEcho) this.applyAspectOnCast(spell);

    // 1. Direct heal / shield / relic shield_on_cast
    if (!isEcho && spell.healAmount) {
      const heal = Math.round(spell.healAmount * (1 + effStats.spellPower / 180) * healMult);
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + heal);
    }
    const baseShield = isEcho ? 0 : (spell.shieldAmount ?? 0) + effStats.shieldOnCast;
    if (baseShield > 0) {
      const shieldAdd = Math.round(baseShield * effStats.shieldPower * this.getWaterShieldMultiplier(spell));
      this.playerShield = Math.min(this.getShieldCap(), this.playerShield + shieldAdd);
    }

    // 2. Self-Buff spells (Support / Tactical)
    if (spell.buffConfig) {
      const bc = spell.buffConfig;
      if (bc.manaSacrificeRatio && bc.manaSacrificeRatio > 0) {
        const spentMp = Math.round(this.playerMana * bc.manaSacrificeRatio);
        this.playerMana = Math.max(0, this.playerMana - spentMp);
        if (this.trainingDummy) this.trainingManaSpent += spentMp;
        const bonusShield = Math.round(spentMp * 2.2 * effStats.shieldPower * this.getWaterShieldMultiplier(spell));
        this.playerShield = Math.min(this.getShieldCap(), this.playerShield + bonusShield);
      }
      if (bc.shieldSacrificeRatio && bc.shieldSacrificeRatio > 0 && this.playerShield > 0) {
        const sacrificed = Math.round(this.playerShield * bc.shieldSacrificeRatio);
        this.playerShield = Math.max(0, this.playerShield - sacrificed);
        this.playerMana = Math.min(this.playerMaxMana, this.playerMana + Math.round(sacrificed * 0.25));
      }
      this.addOrRefreshBuff({
        id: bc.id,
        name: bc.name,
        element: spell.element,
        remaining: bc.duration,
        maxDuration: bc.duration,
        spellPowerBonus: bc.spellPowerBonus,
        castSpeedBonus: bc.castSpeedBonus,
        moveSpeedBonus: bc.moveSpeedBonus,
        critRateBonus: bc.critRateBonus,
        critDamageBonus: bc.critDamageBonus,
        cdrBonus: bc.cdrBonus,
        healPerSec: bc.healPerSec ? Math.round(bc.healPerSec * (1 + effStats.spellPower / 240)) : undefined,
        reactionBonus: bc.reactionBonus,
        lifestealRatio: bc.lifestealRatio,
        burnOnHit: bc.burnOnHit,
      });
      this.emitVfx({
        type: 'spell_hit',
        element: spell.element,
        fromX: this.playerX,
        fromZ: this.playerZ,
        toX: this.playerX,
        toZ: this.playerZ,
        targeting: 'self',
        label: bc.name,
        colorHex: ELEMENTS[spell.element].colorHex,
      });
      this.pushLog(`Kích hoạt [${bc.name}] (${bc.duration}s)!`, ELEMENTS[spell.element].colorHex);
    }

    // 3. Cast-trigger Keystones
    if ((spell.role === 'support' || spell.role === 'environment') && this.hasKeystone('mage_eternal_flow')) {
      this.playerMana = Math.min(this.playerMaxMana, this.playerMana + 12);
      this.playerShield = Math.min(this.getShieldCap(), this.playerShield +
        Math.round(this.playerMaxHp * 0.08 * this.getBattlemageShieldMultiplier()));
    }
    if (spell.element === 'water' && this.hasKeystone('water_tidal_restore')) {
      this.playerMana = Math.min(this.playerMaxMana, this.playerMana + 10);
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + Math.round(this.playerMaxHp * 0.04));
    }
    if (spell.element === 'wind' && this.hasKeystone('wind_tempest_step')) {
      this.playerDodgeCooldown = Math.max(0, this.playerDodgeCooldown - 0.5);
      this.addOrRefreshBuff({
        id: 'keystone_wind_tempest',
        name: 'Bộ Pháp Tật Phong',
        element: 'wind',
        remaining: 3.0,
        maxDuration: 3.0,
        moveSpeedBonus: 0.22,
        castSpeedBonus: 0.15,
      });
    }

    // 4. Environmental Field deployment
    const activeTarget = this.isDungeonMode() ? this.getActiveDungeonTarget() : null;
    const fieldTargetX = activeTarget ? activeTarget.x : this.bossX;
    const fieldTargetZ = activeTarget ? activeTarget.z : this.bossZ;
    this.triggerBiomeSpellTargets(spell, fieldTargetX, fieldTargetZ, effStats.spellPower);
    this.triggerFieldCrossReactions(spell, fieldTargetX, fieldTargetZ, effStats);
    if (spell.fieldConfig) {
      this.spawnEnvironmentalField(spell, fieldTargetX, fieldTargetZ, effStats);
    }

    // Pure utility / friendly field spells with no direct hit payload finish cleanly here
    if (!hasDirectSpellImpact(spell)) {
      this.addUltimateCharge(8);
      return;
    }

    if (this.isDungeonMode()) {
      this.resolveDungeonSpellImpact(spell, effStats);
      this.maybeTriggerEchoPrism(spell, isEcho);
      return;
    }

    // --- ARENA BOSS MODE ---
    let coreDestroyed = false;
    const targetableConstruct = this.thermalCores.find((c) => c.kind !== 'safe_zone');
    if (targetableConstruct && spell.baseDamage > 0) {
      let counterBonus = 1.0;
      if (!targetableConstruct.kind || targetableConstruct.kind === 'thermal_core') {
        counterBonus = spell.element === 'water' || spell.element === 'ice' ? 2.2 : 1.0;
      } else if (targetableConstruct.kind === 'ice_wall') {
        counterBonus = spell.element === 'fire' || spell.element === 'earth' ? 2.4 : 0.7;
      } else if (targetableConstruct.kind === 'volt_pylon') {
        counterBonus = spell.element === 'earth' || spell.element === 'nature' ? 2.0 : 1.15;
      } else if (targetableConstruct.kind === 'revival_seed') {
        counterBonus = spell.element === 'fire' || spell.element === 'dark' || spell.element === 'ice' ? 2.1 : 1.2;
      }
      const coreDmg = Math.round(spell.baseDamage * (0.8 + effStats.spellPower / 90) * counterBonus);
      targetableConstruct.hp -= coreDmg;
      this.emitVfx({
        type: 'spell_hit',
        element: spell.element,
        fromX: this.playerX,
        fromZ: this.playerZ,
        toX: targetableConstruct.x,
        toZ: targetableConstruct.z,
        damage: coreDmg,
        tier: spell.tier,
        targeting: spell.targeting,
      });
      if (targetableConstruct.hp <= 0) {
        this.thermalCores = this.thermalCores.filter((c) => c.id !== targetableConstruct.id);
        coreDestroyed = true;
        this.bossArmorShred = Math.min(0.55, this.bossArmorShred + 0.15);
        this.bossArmorShredTimer = 8;
        this.triggerImpactSlowMo(0.055);
        const breakLabel =
          targetableConstruct.kind === 'volt_pylon'
            ? 'PHÁ TRỤ TỤ ĐIỆN!'
            : targetableConstruct.kind === 'ice_wall'
              ? 'PHÁ TƯỜNG BĂNG!'
              : targetableConstruct.kind === 'revival_seed'
                ? 'DIỆT HẠT HỒI SINH!'
                : 'PHÁ LÕI NHIỆT!';
        if (targetableConstruct.kind === 'volt_pylon' || targetableConstruct.kind === 'ice_wall') {
          this.applyArenaPostureHit(36, false);
        }
        this.emitVfx({
          type: 'core_break',
          element: spell.element,
          toX: targetableConstruct.x,
          toZ: targetableConstruct.z,
          label: breakLabel,
          colorHex: '#67e8f9',
        });
        this.pushLog(`Đã phá hủy ${targetableConstruct.label ?? 'Lõi Nhiệt'}! Giáp Boss suy yếu.`, '#67e8f9', true);
      }
    }

    // Glacieris Reflective Ice Wall: reflects small frost chip on non-Fire/Earth frontal attacks
    const activeIceWall = this.thermalCores.find((c) => c.kind === 'ice_wall');
    if (activeIceWall && spell.baseDamage > 0 && spell.element !== 'fire' && spell.element !== 'earth' && this.playerInvuln <= 0) {
      const reflectChip = Math.max(4, Math.round(this.baseBoss.attack * 0.12));
      this.applyDamageToPlayer(reflectChip, 'ice');
    }

    const extraStacks =
      spell.element === 'water' && this.hasKeystone('water_ocean_sovereign') ? 1 : 0;
    const previousAuras = this.bossAuras;
    const reactRes =
      spell.elementalApplication > 0
        ? this.applyProgressionAura(
            this.bossAuras,
            spell.element,
            spell.elementalApplication + extraStacks,
            this.bossIcd,
            effStats.auraDurationBonus ?? 0,
          )
        : { updatedAuras: this.bossAuras, reaction: null, internalCooldown: this.bossIcd };
    this.bossAuras = reactRes.updatedAuras;
    this.bossIcd = reactRes.internalCooldown;
    const reaction = reactRes.reaction;

    const phase = this.baseBoss.phases[this.bossPhaseIndex] ?? this.baseBoss.phases[0];
    const isOverloadTri = phase.specialMechanic === 'overload_tri' || this.baseBoss.id === 'boss_chaos_prime';

    // Dynamic keystone & construct combat modifiers
    const hostileConstructCount = this.thermalCores.filter((c) => c.kind !== 'safe_zone').length;
    let bonusMult = hostileConstructCount > 0 ? (activeIceWall && spell.element !== 'fire' && spell.element !== 'earth' ? 0.65 : 0.65) : 1.0;
    let critRateBonus = 0;
    const bossIsSlowOrStun = this.bossSlowTimer > 0 || this.bossStunned > 0 || this.bossPosture.staggered;
    const bossHasWater = this.bossAuras.some((a) => a.element === 'water');
    bonusMult *= this.getAspectDamageModifier(spell.element, bossIsSlowOrStun, this.bossHp / this.bossMaxHp,
      this.bossPosture, this.baseBoss.def);

    if (bossHasWater && reaction && this.hasKeystone('water_abyss_suppress')) {
      bonusMult *= 1.22;
    }
    if (bossIsSlowOrStun && this.hasKeystone('ice_absolute_zero')) {
      critRateBonus += 0.18;
      this.bossArmorShred = Math.min(0.65, Math.max(this.bossArmorShred, 0.15));
      this.bossArmorShredTimer = Math.max(this.bossArmorShredTimer, 4.0);
    }
    if (spell.element === 'lightning' && this.lightningOvercharged) {
      this.lightningOvercharged = false;
      this.playerBuffs = this.playerBuffs.filter((b) => b.id !== 'keystone_lightning_overcharge');
      bonusMult *= 1.45;
      this.bossStunned = Math.max(this.bossStunned, 1.2);
      this.pushLog('Quá Tải Sấm Sét kích hoạt (+45% ST & Choáng)!', '#c084fc', true);
    }
    if (spell.element === 'light' && this.hasKeystone('light_judgment_blind')) {
      bonusMult *= 1.2;
      this.bossBlindTimer = Math.max(this.bossBlindTimer, 3.0);
    }
    if (this.bossHp / Math.max(1, this.bossMaxHp) < 0.35 && this.hasKeystone('dark_reaper_execute')) {
      bonusMult *= 1.32;
    }

    const isPunishBurst = isPunishBurstEligible(this.bossPosture, Boolean(reaction?.isTri), false);
    const effectiveResistances: Partial<Record<ElementId, number>> = { ...this.baseBoss.resistances };
    if (this.bossChaosPhaseElement) {
      effectiveResistances[this.bossChaosPhaseElement] = Math.min(
        0.65,
        (effectiveResistances[this.bossChaosPhaseElement] ?? 0) + 0.35,
      );
    }

    const masteryLevel = this.spellMastery[spell.id]?.level ?? 1;
    const dmgOut =
      spell.baseDamage > 0
        ? resolveDamage({
            baseDamage: spell.baseDamage,
            playerLevel: this.playerLevel,
            spellElement: spell.element,
            masteryLevel,
            masteryBonusPerLevel: spell.masteryBonusPerLevel,
            stats: { ...effStats, critRate: Math.min(0.96, effStats.critRate + critRateBonus) },
            targetDef: this.baseBoss.def * phase.defMult * this.getRuneDefenseMultiplier(spell),
            targetArmorShred: this.bossArmorShred,
            targetResistances: effectiveResistances,
            targetElement: this.bossChaosPhaseElement ?? this.baseBoss.element,
            targetHpRatio: this.bossHp / this.bossMaxHp,
            reaction,
            bonusMultiplier: bonusMult,
            isOverloadTriVulnerable: isOverloadTri,
            isTargetStaggered: this.bossPosture.staggered,
            isPunishBurst,
            rng: this.rng,
          })
        : { finalDamage: 0, directDamage: 0, isCrit: false };

    if (dmgOut.finalDamage > 0) {
      const reactionShare = reaction ? Math.max(0, dmgOut.finalDamage - (dmgOut.directDamage ?? dmgOut.finalDamage)) : 0;
      this.applyProgressionDirectHit(spell, dmgOut.finalDamage, reactionShare);
      const ls = this.getActiveLifestealRatio();
      if (ls > 0) {
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + Math.round(dmgOut.finalDamage * ls));
      }
      if (isPunishBurst) {
        this.punishBurstsTriggered += 1;
        this.triggerImpactSlowMo(0.075);
        this.emitVfx({
          type: 'punish_burst',
          element: spell.element,
          elements: reaction?.elements,
          toX: this.bossX,
          toZ: this.bossZ,
          damage: dmgOut.finalDamage,
          isCrit: true,
          label: 'PHẢN ĐÒN KẾT LIỄU!',
          colorHex: '#fde047',
        });
        this.pushLog(`★ PUNISH BURST trúng ${this.baseBoss.name} đang Suy Yếu (${dmgOut.finalDamage} ST)!`, '#fde047', true);
      }
      this.emitVfx({
        type: 'spell_hit',
        element: spell.element,
        fromX: this.playerX,
        fromZ: this.playerZ,
        toX: this.bossX,
        toZ: this.bossZ,
        damage: dmgOut.finalDamage,
        isCrit: dmgOut.isCrit,
        additionalProjectile: (spell as ProgressionCastSpell).progressionCast?.rune === 'rune_multishot',
        tier: spell.tier,
        targeting: spell.targeting,
        colorHex: ELEMENTS[spell.element].colorHex,
      });
    }

    // Posture Break 2.0 damage calculation (scaled by Rune breakPowerBonus)
    const isChannelingBoss = Boolean(this.bossTelegraph);
    const usedCounterBuff = this.perfectDodgeCounterTimer > 0 && spell.breakPower > 0;
    const rawPostureDmg = computePostureDamage({
      baseBreakPower: Math.max(6, spell.breakPower),
      spellRole: spell.role,
      spellElement: spell.element,
      isBreakReaction: reaction?.categories.some((category) => category === 'Break' || category === 'Control'),
      isTriReaction: Boolean(reaction?.isTri),
      isPostPerfectDodgeCounter: usedCounterBuff,
      isChanneling: isChannelingBoss,
      hitsWeakness: hitsElementalWeakness(spell.element, this.bossChaosPhaseElement ?? this.baseBoss.element, effectiveResistances),
    });
    const postureDmg = Math.round(rawPostureDmg * (1 + (effStats.breakPowerBonus ?? 0)));
    if (usedCounterBuff) {
      this.perfectDodgeCounterTimer = 0;
    }
    this.applyArenaPostureHit(postureDmg, isChannelingBoss, spell.element === 'ice' && this.hasAspect('ice_stagger_extend') ? 1.3 : 1);

    // Apply CC effects on Boss
    if (spell.ccConfig) {
      const cc = spell.ccConfig;
      if (cc.stunDuration) this.bossStunned = Math.max(this.bossStunned, cc.stunDuration);
      if (cc.rootDuration) this.bossRootTimer = Math.max(this.bossRootTimer, cc.rootDuration);
      if (cc.slowRatio && cc.slowDuration) {
        this.bossSlowRatio = Math.max(this.bossSlowRatio, cc.slowRatio);
        this.bossSlowTimer = Math.max(this.bossSlowTimer, cc.slowDuration);
      }
      if (cc.blindDuration) this.bossBlindTimer = Math.max(this.bossBlindTimer, cc.blindDuration);
      if (cc.armorShredRatio && cc.armorShredDuration) {
        this.bossArmorShred = Math.min(0.65, Math.max(this.bossArmorShred, cc.armorShredRatio));
        this.bossArmorShredTimer = Math.max(this.bossArmorShredTimer, cc.armorShredDuration);
      }
    }

    this.applyAspectOnHit(spell, dmgOut.finalDamage, dmgOut.isCrit, previousAuras);

    // Offensive Keystones on Boss hit
    if (dmgOut.finalDamage > 0) {
      // Fire Burn Spread (stacks 1..5 -> explosion)
      if ((spell.element === 'fire' && this.hasKeystone('fire_burn_spread')) || this.hasBurnOnHitBuff()) {
        const infernoMult = this.hasKeystone('fire_inferno_lord') ? 1.35 : 1.0;
        this.bossBurnStacks = Math.min(5, this.bossBurnStacks + 1);
        this.bossBurnTimer = 6.0;
        this.bossDots.push({
          element: 'fire',
          dps: Math.max(10, Math.round(dmgOut.finalDamage * 0.14 * infernoMult)),
          remaining: 4.0,
          tickAccum: 0,
        });
        if (this.hasKeystone('fire_burn_spread') && this.bossBurnStacks >= 5) {
          this.bossBurnStacks = 0;
          const burstDmg = Math.round(effStats.spellPower * 1.9 * infernoMult);
          this.applyDamageToBoss(burstDmg);
          this.emitVfx({
            type: 'reaction',
            element: 'fire',
            toX: this.bossX,
            toZ: this.bossZ,
            damage: burstDmg,
            label: 'BÙNG NỔ HỎA NGỤC!',
            colorHex: '#fb923c',
          });
          this.pushLog(`Hỏa Ngục Lan Tràn bùng nổ 5 tầng thiêu đốt (${burstDmg} ST)!`, '#fb923c', true);
          if (this.hasKeystone('fire_inferno_lord')) {
            this.playerUltimate = Math.min(100, this.playerUltimate + 6);
          }
        }
      }

      // Fire Solar Crit
      if (spell.element === 'fire' && dmgOut.isCrit && this.hasKeystone('fire_solar_crit')) {
        for (const sp of this.equippedSpells) {
          if (sp.element === 'fire' && (this.spellCooldowns[sp.id] ?? 0) > 0) {
            this.spellCooldowns[sp.id] = Math.max(0, this.spellCooldowns[sp.id] - 1.0);
          }
        }
        this.bossArmorShred = Math.min(0.65, Math.max(this.bossArmorShred, 0.18));
        this.bossArmorShredTimer = Math.max(this.bossArmorShredTimer, 5.0);
      }

      // Ice Shatter Nova
      if (dmgOut.isCrit && bossIsSlowOrStun && this.hasKeystone('ice_shatter_nova')) {
        const shatterDmg = Math.round(dmgOut.finalDamage * 0.55);
        this.applyDamageToBoss(shatterDmg);
        this.emitVfx({
          type: 'spell_hit',
          element: 'ice',
          toX: this.bossX,
          toZ: this.bossZ,
          damage: shatterDmg,
          label: 'VỠ BĂNG!',
          colorHex: '#67e8f9',
        });
      }

      // Unique Power: Shatter Crown (Vương Miện Phá Toái — Crit vs Stunned/Frozen/Rooted -> 3.0m AoE 20% dmg, ICD 0.6s)
      const bossIsHardCC = this.bossStunned > 0 || this.bossRootTimer > 0 || this.bossPosture.staggered;
      if (dmgOut.isCrit && bossIsHardCC && this.canProcUnique('shatter_crown')) {
        this.markUniqueProc('shatter_crown', 0.6);
        const burst = Math.max(5, Math.round(dmgOut.finalDamage * 0.2));
        this.applyDamageToBoss(burst);
        this.emitVfx({
          type: 'spell_hit',
          element: 'ice',
          toX: this.bossX,
          toZ: this.bossZ,
          damage: burst,
          label: 'PHÁ TOÁI!',
          colorHex: '#fb923c',
        });
      }

      // Lightning Chain Arc & Sky Wrath
      if (spell.element === 'lightning') {
        if (this.hasKeystone('lightning_chain_arc')) {
          const arcDmg = Math.round(dmgOut.finalDamage * 0.3);
          this.applyDamageToBoss(arcDmg);
          if (this.spellCooldowns[spell.id] > 0) {
            this.spellCooldowns[spell.id] = Math.max(0, this.spellCooldowns[spell.id] - 0.5);
          }
        }
        if (this.hasKeystone('lightning_sky_wrath')) {
          this.lightningCastCount += 1;
          if (this.lightningCastCount >= 4) {
            this.lightningCastCount = 0;
            const wrathDmg = Math.round(effStats.spellPower * 2.1);
            this.applyDamageToBoss(wrathDmg);
            this.emitVfx({
              type: 'reaction',
              element: 'lightning',
              toX: this.bossX,
              toZ: this.bossZ,
              damage: wrathDmg,
              label: 'THIÊN LÔI GIÁNG PHẠT!',
              colorHex: '#c084fc',
            });
          }
        }
      }

      // Nature Parasite Leech
      if (spell.element === 'nature' && this.hasKeystone('nature_parasite_leech')) {
        const poisonMult = this.hasKeystone('nature_primal_life') ? 1.25 : 1.0;
        this.bossDots.push({
          element: 'nature',
          dps: Math.max(10, Math.round(dmgOut.finalDamage * 0.16 * poisonMult)),
          remaining: 5.0,
          tickAccum: 0,
          lifestealRatio: 0.35,
        });
      }

      // Dark Curse Extend
      if (spell.element === 'dark' && this.hasKeystone('dark_curse_extend')) {
        this.bossArmorShred = Math.min(0.65, Math.max(this.bossArmorShred, 0.2));
        this.bossArmorShredTimer = Math.max(this.bossArmorShredTimer, 5.0);
        for (const d of this.bossDots) {
          d.remaining = Math.min(12, d.remaining + 2.0);
        }
      }
    }

    // Survival Lightning Echo proc
    if (
      spell.element === 'lightning' &&
      dmgOut.finalDamage > 0 &&
      this.activeSurvivalUpgrades.some((u) => u.effectType === 'lightning_echo') &&
      this.rng.chance(0.35)
    ) {
      const echoDmg = Math.round(dmgOut.finalDamage * 0.6);
      this.applyDamageToBoss(echoDmg);
      this.emitVfx({
        type: 'spell_hit',
        element: 'lightning',
        fromX: this.playerX,
        fromZ: this.playerZ,
        toX: this.bossX,
        toZ: this.bossZ,
        damage: echoDmg,
        label: 'Lôi Vang',
        colorHex: '#d8b4fe',
      });
    }

    // Ultimate charge gain (scaled by Rune ultimateChargeBonus)
    const ultGain = (spell.tier === 'supreme' ? 18 : spell.tier === 'intermediate' ? 12 : 7) + (reaction?.ultimateGain ?? 0);
    this.addUltimateCharge(ultGain);

    // Interrupt Boss cast if high breakPower, Stun reaction, or Stun CC
    if (canInterruptSpellHit(this.bossTelegraph?.interruptible ?? false, false, spell, reaction)) {
      this.bossTelegraph = null;
      this.bossStunned = Math.max(this.bossStunned, 1.4);
      this.triggerImpactSlowMo(0.06);
      this.pushLog(`Ngắt chiêu Boss thành công bằng ${spell.name}!`, '#fde047', true);
    }

    // Apply Reaction side-effects
    if (reaction) {
      this.applyReactionEffects(reaction, Math.max(40, dmgOut.finalDamage), this.getIceControlMultiplier(spell));
    } else if (dmgOut.isCrit || spell.tier === 'supreme' || coreDestroyed) {
      this.triggerImpactSlowMo(0.045);
    }

    // Create a subtle player aftermath zone for classic AoE spells (non-field)
    if (!isEcho && spell.targeting === 'aoe' && !spell.fieldConfig && this.hazards.length < 6) {
      this.hazards.push({
        id: `hz_p_${this.nextEventId++}`,
        x: this.bossX,
        z: this.bossZ,
        radius: 2.3 * (spell.aoeRadiusMultiplier ?? 1),
        remaining: 3.5,
        maxDuration: 3.5,
        element: spell.element,
        dps: Math.round(Math.max(20, dmgOut.finalDamage) * 0.14),
        isPlayerOwned: true,
      });
    }

    // Unique Power: Echo Prism (every 3rd spell fires 45% echo applying full aura, strictly non-recursive)
    this.maybeTriggerEchoPrism(spell, isEcho);
  }

  private maybeTriggerEchoPrism(spell: SpellDef, isEcho: boolean) {
    if (isEcho || spell.baseDamage <= 0 || !this.hasUniquePower('echo_prism')) return;
    this.echoCastCounter += 1;
    if (this.echoCastCounter >= 3 && this.canProcUnique('echo_prism')) {
      this.echoCastCounter = 0;
      this.markUniqueProc('echo_prism', 0.25);
      const echoSpell: SpellDef = {
        ...spell,
        baseDamage: Math.max(1, Math.round(spell.baseDamage * 0.45)),
        fieldConfig: undefined,
        buffConfig: undefined,
        healAmount: 0,
        shieldAmount: 0,
      };
      this.pushLog(`✦ Lăng Kính Vọng Âm phóng bản sao [${spell.name}] (45% ST)!`, '#f472b6');
      this.resolveSpellImpact(echoSpell, true);
    }
  }

  private applyArenaPostureHit(postureDamage: number, isChanneling: boolean, staggerDurationMultiplier = 1) {
    if (postureDamage <= 0 || this.bossHp <= 0) return;
    const res = applyPostureDamage(this.bossPosture, postureDamage * (1 + this.getTowerBoonValue('stagger_break_amp')), isChanneling, staggerDurationMultiplier);
    this.bossPosture = res.state;
    if (res.brokeNow) {
      this.staggerBreaksTriggered += 1;
      if (this.bossTelegraph && !this.bossTelegraph.committed) {
        this.bossTelegraph = null;
      }
      this.bossStunned = Math.max(this.bossStunned, res.state.staggerTimer);
      this.playerMana = Math.min(this.playerMaxMana, this.playerMana + STAGGER_MANA_BONUS);
      this.playerUltimate = Math.min(100, this.playerUltimate + res.rageBonus);
      // Posture Break shatters Glacieris's Reflective Ice Wall automatically!
      this.thermalCores = this.thermalCores.filter((c) => c.kind !== 'ice_wall');
      this.triggerImpactSlowMo(0.055);
      const label = res.interruptedChannel
        ? `NGẮT CHIÊU · PHÁ THẾ! +${res.rageBonus} NỘ`
        : `PHÁ THẾ! SUY YẾU ${res.state.staggerTimer.toFixed(1)}s`;
      this.emitVfx({
        type: 'stagger_break',
        element: this.baseBoss.element,
        toX: this.bossX,
        toZ: this.bossZ,
        label,
        colorHex: '#fbbf24',
      });
      this.pushLog(
        `★ PHÁ THẾ ${this.baseBoss.name}! +${STAGGER_MANA_BONUS} Mana, +${res.rageBonus} Nộ.`,
        '#fbbf24',
        true,
      );
    }
  }

  private applyDungeonPostureHit(enemy: DungeonEnemyRuntime, postureDamage: number, isChanneling: boolean, staggerDurationMultiplier = 1) {
    if (!enemy.posture || !enemy.isAlive || postureDamage <= 0) return;
    const res = applyPostureDamage(enemy.posture, postureDamage * (1 + this.getTowerBoonValue('stagger_break_amp')), isChanneling, staggerDurationMultiplier);
    enemy.posture = res.state;
    if (res.brokeNow) {
      this.staggerBreaksTriggered += 1;
      if (enemy.telegraph && enemy.telegraph.type !== 'arena_pulse') {
        enemy.telegraph = null;
      }
      enemy.stunned = Math.max(enemy.stunned, res.state.staggerTimer);
      if (enemy.frostAegisActive) {
        enemy.frostAegisActive = false;
        this.pushLog(`Băng Giáp của ${enemy.name} đã vỡ tan nhờ Phá Thế!`, '#67e8f9', true);
      }
      this.playerUltimate = Math.min(100, this.playerUltimate + res.rageBonus);
      this.playerMana = Math.min(this.playerMaxMana, this.playerMana + STAGGER_MANA_BONUS);
      this.triggerImpactSlowMo(0.055);
      const label = res.interruptedChannel
        ? `NGẮT CHIÊU · PHÁ THẾ! +${res.rageBonus} NỘ`
        : `PHÁ THẾ! SUY YẾU ${res.state.staggerTimer.toFixed(1)}s`;
      this.emitVfx({
        type: 'stagger_break',
        element: enemy.element,
        toX: enemy.x,
        toZ: enemy.z,
        label,
        colorHex: '#fbbf24',
      });
      this.pushLog(`★ PHÁ THẾ ${enemy.name}! +${STAGGER_MANA_BONUS} Mana, +${res.rageBonus} Nộ.`, '#fbbf24', true);
    }
  }

  /**
   * Resolves Field × Spell interactions with a 2.0s cooldown per zone.
   */
  private triggerFieldCrossReactions(
    spell: SpellDef,
    impactX: number,
    impactZ: number,
    effStats: ComputedPlayerStats,
  ) {
    const selfTargeted = spell.targeting === 'self' || (spell.targeting === 'shield' && spell.baseDamage <= 0) || spell.fieldConfig?.spawnAt === 'player';
    const targetX = selfTargeted ? this.playerX : impactX;
    const targetZ = selfTargeted ? this.playerZ : impactZ;
    const impactRadius = spell.fieldConfig?.radius ?? (
      spell.targeting === 'aoe' || spell.targeting === 'nova' ? 4.8 * (spell.aoeRadiusMultiplier ?? 1) : 0
    );
    const interactionMult = this.activeAscension === 'runemaster' ? 1.3 : 1;
    const powerMult = interactionMult * (1 + this.getTowerBoonValue('field_reaction_amp'));
    let earthShieldGranted = false;
    for (const hz of this.hazards) {
      if (hz.remaining <= 0 || hz.element === spell.element) continue;
      const impactOverlaps = Math.hypot(targetX - hz.x, targetZ - hz.z) <= hz.radius + impactRadius;
      if (!impactOverlaps && !spellCrossesField(this.playerX, this.playerZ, targetX, targetZ, hz)) continue;

      const resolved = resolveFieldSpellCrossReaction(hz, spell.element);
      if (!resolved.triggered || !resolved.spec || !resolved.mutation) continue;

      const spec = resolved.spec;
      hz.fieldReactionCooldown = FIELD_REACTION_ICD_SEC;
      hz.mutation = resolved.mutation;
      hz.mutation.remainingDuration *= interactionMult;
      hz.empoweredFieldTag = spec.nameVi;
      if (hz.isPlayerOwned) {
        hz.remaining = Math.max(hz.remaining, spec.durationSec * interactionMult) + (spec.extendSec ?? 0) * interactionMult;
        hz.maxDuration = Math.max(hz.maxDuration, hz.remaining);
        hz.radius = Math.max(hz.radius, Math.min(7.5, hz.radius * spec.radiusMult));
      }
      if (spec.shieldRatio && !earthShieldGranted) {
        earthShieldGranted = true;
        this.playerShield = Math.min(this.getShieldCap(), this.playerShield +
          this.playerMaxHp * spec.shieldRatio * powerMult * this.getBattlemageShieldMultiplier());
      }
      if (spec.ultimateGain) this.addUltimateCharge(spec.ultimateGain);

      const burstBase = spec.damageMult === 0 ? 0 : Math.round(
        (spec.exactSpellPower ? effStats.spellPower : spell.baseDamage * 0.75 + effStats.spellPower * 0.9) * spec.damageMult * powerMult,
      );
      const durationMult = interactionMult * this.getIceControlMultiplier(spell);
      const immobilizeSec = Math.max(spec.stunSec ?? 0, spec.freezeSec ?? 0) * durationMult;
      const armorShred = spec.armorShred ?? (spec.id === 'crystalline_fracture' ? 0.35 : 0.22);

      // Apply specific mutation mechanics
      if (hz.fieldReactionBaseDps !== undefined) hz.dps = hz.fieldReactionBaseDps;
      hz.fieldReactionBaseDps = undefined;
      if (spec.dpsMultiplier) {
        hz.fieldReactionBaseDps = hz.dps;
        const baseDps = hz.dps || burstBase * 0.35;
        hz.dps = Math.round(baseDps * (1 + (spec.dpsMultiplier - 1) * interactionMult));
      }
      if (spec.pullStrength) hz.pullStrength = Math.max(hz.pullStrength ?? 0, spec.pullStrength * powerMult);
      if (spec.id === 'scalding_mist') {
        hz.blindRatio = 0.3;
      } else if (spec.id === 'blooming_sanctuary') {
        const baseHeal = Math.max(hz.healPerSec ?? 0, Math.round(this.playerMaxHp * 0.04));
        hz.healPerSec = baseHeal * 2;
        hz.friendly = true;
      } else if (spec.id === 'resonant_tempest') {
        if (hz.totemZapInterval && hz.totemZapInterval > 0.35) {
          hz.totemZapInterval = Math.max(0.35, hz.totemZapInterval * 0.5);
          hz.totemZapTimer = 0.05;
        }
      }

      let totalMutationDmg = 0;

      if (this.isDungeonMode()) {
        const victims = this.dungeonEnemies.filter(
          (e) => e.isAlive && Math.hypot(e.x - hz.x, e.z - hz.z) <= hz.radius + e.radius,
        );
        for (const e of victims) {
          if (spec.burnSec) {
            e.dots.push({ element: 'fire', dps: Math.max(1, Math.round(burstBase * 0.25)), remaining: spec.burnSec * interactionMult, tickAccum: 0 });
            this.applyAspectBurn(e);
          }
          if (immobilizeSec > 0) {
            e.stunned = Math.max(e.stunned, immobilizeSec);
          }
          if (spec.blindSec) {
            e.blindTimer = Math.max(e.blindTimer, spec.blindSec * durationMult);
          }
          if (spec.armorShredSec) {
            e.armorShred = Math.min(0.65, Math.max(e.armorShred, armorShred));
            e.armorShredTimer = Math.max(e.armorShredTimer, spec.armorShredSec * interactionMult);
          }
          if (burstBase > 0 && spec.id !== 'blooming_sanctuary') {
            this.damageDungeonEnemy(e, burstBase, 'field');
            totalMutationDmg += burstBase;
          }
          if (spec.postureDamage > 0) {
            const bonusPosture =
              spec.id === 'crystalline_fracture' && (e.slowTimer > 0 || e.stunned > 0)
                ? Math.round(spec.postureDamage * 1.4)
                : spec.postureDamage;
            this.applyDungeonPostureHit(e, bonusPosture * powerMult, Boolean(e.telegraph), this.getIceControlMultiplier(spell));
          }
        }
      } else if (this.bossHp > 0) {
        const dBoss = Math.hypot(this.bossX - hz.x, this.bossZ - hz.z);
        if (dBoss <= hz.radius || spec.id === 'blooming_sanctuary') {
          if (spec.burnSec) {
            this.bossDots.push({ element: 'fire', dps: Math.max(1, Math.round(burstBase * 0.25)), remaining: spec.burnSec * interactionMult, tickAccum: 0 });
            this.applyAspectBurn();
          }
          if (immobilizeSec > 0) {
            this.bossStunned = Math.max(this.bossStunned, immobilizeSec);
          }
          if (spec.blindSec) {
            this.bossBlindTimer = Math.max(this.bossBlindTimer, spec.blindSec * durationMult);
          }
          if (spec.armorShredSec) {
            this.bossArmorShred = Math.min(
              0.65,
              Math.max(this.bossArmorShred, armorShred),
            );
            this.bossArmorShredTimer = Math.max(this.bossArmorShredTimer, spec.armorShredSec * interactionMult);
          }
          if (burstBase > 0 && spec.id !== 'blooming_sanctuary') {
            this.applyDamageToBoss(burstBase, 'field');
            totalMutationDmg += burstBase;
          }
          if (spec.postureDamage > 0) {
            const bonusPosture =
              spec.id === 'crystalline_fracture' && (this.bossSlowTimer > 0 || this.bossStunned > 0)
                ? Math.round(spec.postureDamage * 1.4)
                : spec.postureDamage;
            this.applyArenaPostureHit(bonusPosture * powerMult, Boolean(this.bossTelegraph), this.getIceControlMultiplier(spell));
          }
        }
      }

      if (spec.id === 'void_eclipse' || spec.burnSec) {
        hz.remaining = Math.min(hz.remaining, 0.25);
      }

      this.fieldReactionsTriggered += 1;
      this.recordElementUsage(spell.element);
      this.recordElementUsage(hz.element);
      this.triggerImpactSlowMo(0.055);
      this.emitVfx({
        type: 'field_reaction',
        element: spell.element,
        elements: [hz.element, spell.element],
        toX: hz.x,
        toZ: hz.z,
        damage: totalMutationDmg > 0 ? totalMutationDmg : undefined,
        label: `BIẾN DỊ TRẬN: ${spec.nameVi.toUpperCase()}!`,
        colorHex: spec.color,
      });
      this.pushLog(
        `✦ Phản Ứng Địa Hình [${spec.nameVi}] kích hoạt${totalMutationDmg > 0 ? ` (${totalMutationDmg} ST)` : ''}!`,
        spec.color,
        true,
      );
    }
  }

  private getIceControlMultiplier(spell: SpellDef): number {
    return spell.element === 'ice' && this.hasAspect('ice_stagger_extend') ? 1.3 : 1;
  }

  private applyReactionEffects(reaction: ReactionDef, hitDamage: number, controlDurationMult = 1) {
    this.applyProgressionReaction(reaction, this.bossX, this.bossZ);
    this.reactionsTriggered += 1;
    for (const element of reaction.elements) this.recordElementUsage(element);
    this.applyTowerReactionBoon();
    this.discoveredReactionIds.add(reaction.id);
    if (reaction.isTri) {
      this.triReactionsTriggered += 1;
      this.triggerImpactSlowMo(0.075);
      // Unique Power: Tri Catalyst (30% Mana refund + -2.0s Dodge CD, ICD 1.5s)
      if (this.canProcUnique('tri_catalyst')) {
        this.markUniqueProc('tri_catalyst', 1.5);
        const refund = Math.max(4, Math.round(this.lastSpellManaCost * 0.3));
        this.playerMana = Math.min(this.playerMaxMana, this.playerMana + refund);
        this.playerDodgeCooldown = Math.max(0, this.playerDodgeCooldown - 2.0);
        this.pushLog(`✦ Xúc Tác Tam Nguyên: +${refund} Mana & -2.0s hồi Né!`, '#fde047');
      }
    } else {
      this.triggerImpactSlowMo(0.045);
    }

    if (this.hasKeystone('mage_tri_convergence')) {
      this.playerUltimate = Math.min(100, this.playerUltimate + 6);
      for (const id of Object.keys(this.spellCooldowns)) {
        if (this.spellCooldowns[id] > 0) {
          this.spellCooldowns[id] = Math.max(0, this.spellCooldowns[id] - 0.4);
        }
      }
    }

    if (reaction.elements.includes('nature') && this.hasKeystone('nature_bloom_bomb')) {
      const bloomDmg = Math.round(hitDamage * 0.5);
      this.applyDamageToBoss(bloomDmg, 'reaction');
      this.emitVfx({
        type: 'spell_hit',
        element: 'nature',
        toX: this.bossX,
        toZ: this.bossZ,
        damage: bloomDmg,
        label: 'NỞ HOA NỔ TUNG!',
        colorHex: '#4ade80',
      });
    }

    if (reaction.dotDamageRatio && reaction.dotDuration) {
      this.bossDots.push({
        element: reaction.elements[0],
        dps: Math.max(12, Math.round((hitDamage * reaction.dotDamageRatio) / reaction.dotDuration)),
        remaining: reaction.dotDuration,
        tickAccum: 0,
      });
      if (reaction.elements[0] === 'fire') this.applyAspectBurn();
    }
    if (reaction.stunDuration) {
      this.bossStunned = Math.max(this.bossStunned, reaction.stunDuration * controlDurationMult);
    }
    if (reaction.slowRatio) {
      this.bossSlowRatio = Math.max(this.bossSlowRatio, reaction.slowRatio);
      this.bossSlowTimer = Math.max(this.bossSlowTimer, 5 * controlDurationMult);
    }
    if (reaction.armorShredRatio && reaction.armorShredDuration) {
      this.bossArmorShred = Math.max(this.bossArmorShred, reaction.armorShredRatio);
      this.bossArmorShredTimer = Math.max(this.bossArmorShredTimer, reaction.armorShredDuration);
    }
    if (reaction.shieldRatio) {
      const gain = Math.round(this.playerMaxHp * reaction.shieldRatio * this.getProgressionShieldPower());
      this.playerShield = Math.min(this.getShieldCap(), this.playerShield + gain);
    }
    const manaBack =
      (reaction.manaRestore ?? 0) +
      this.stats.manaOnReaction +
      this.mutatorProfile.reactionManaRestore;
    if (manaBack > 0) {
      this.playerMana = Math.min(this.playerMaxMana, this.playerMana + manaBack);
    }

    this.emitVfx({
      type: reaction.isTri ? 'tri_reaction' : 'reaction',
      element: reaction.elements[0],
      elements: reaction.elements,
      toX: this.bossX,
      toZ: this.bossZ,
      damage: hitDamage,
      label: reaction.isTri ? `TAM NGUYÊN TỐ: ${reaction.name}` : reaction.name,
      colorHex: reaction.colorHex,
    });

    this.pushLog(
      `${reaction.isTri ? '★ TAM NGUYÊN TỐ' : 'Phản ứng'} [${reaction.name}] — ${hitDamage} sát thương!`,
      reaction.colorHex,
      reaction.isTri,
    );
  }

  private recordElementUsage(element: ElementId) {
    this.elementUsage[element] = (this.elementUsage[element] ?? 0) + 1;
  }

  private getElementalUltimate() {
    const equippedElements = this.equippedSpells.slice(0, this.unlockedSpellSlots)
      .flatMap((spell) => spell ? [spell.element] : []);
    return chooseElementalUltimate(this.elementUsage, equippedElements);
  }

  public triggerUltimate(): boolean {
    if (this.playerUltimate < 100 || this.outcome !== 'ongoing') return false;
    this.playerUltimate = 0;
    this.playerInvuln = Math.max(this.playerInvuln, 0.85);

    const profile = this.getElementalUltimate();
    const [leadEl] = profile.elements;
    const reaction = profile.reaction;
    const effect = profile.effect;
    const armorPierce = effect === 'freeze' ? 0.30 : 0;
    const apexUltMult = this.hasKeystone('mage_archmage_apex') ? 1.3 : 1;
    const posturePower = effect === 'overload' ? 95 : 55;
    const stun = effect === 'freeze' ? 2.8 : 1.5;
    if (effect === 'mana') this.playerMana = Math.min(this.playerMaxMana, this.playerMana + 35);
    if (effect === 'shield') {
      this.playerShield = Math.min(this.getShieldCap(), this.playerShield +
        this.playerMaxHp * 0.32 * this.getBattlemageShieldMultiplier());
    }

    if (this.isDungeonMode()) {
      const target = this.getActiveDungeonTarget();
      const centerX = target ? target.x : this.playerX + Math.sin(this.playerFacing) * 4;
      const centerZ = target ? target.z : this.playerZ + Math.cos(this.playerFacing) * 4;
      let totalUltDmg = 0;
      const victims = this.dungeonEnemies.filter(
        (e) => this.canTargetDungeonEnemy(e) && (e.id === target?.id || Math.hypot(e.x - centerX, e.z - centerZ) <= 8.2),
      );
      for (const enemy of victims) {
        const isPunish = isPunishBurstEligible(enemy.posture, false, true);
        const dmgOut = resolveDamage({
          baseDamage: 320,
          playerLevel: this.playerLevel,
          spellElement: leadEl,
          masteryLevel: 3,
          masteryBonusPerLevel: 0.08,
          stats: this.getEffectiveCombatStats(),
          targetDef: enemy.def * 0.45,
          targetArmorShred: Math.max(enemy.armorShred, armorPierce),
          targetResistances: enemy.bossDef?.resistances ?? {},
          targetElement: enemy.element,
          targetHpRatio: enemy.hp / Math.max(1, enemy.maxHp),
          reaction,
          isTrueDamage: effect === 'shield',
          bonusMultiplier: (enemy.id === target?.id ? 1.25 : 0.9) * apexUltMult,
          isTargetStaggered: Boolean(enemy.posture?.staggered),
          isPunishBurst: isPunish,
          rng: this.rng,
        });
        const guardsOpeningGate = this.isOpeningTowerFloor() &&
          this.dungeonLayout?.guardianGate.guardianIds.includes(enemy.id);
        const damageCap = guardsOpeningGate ? Math.floor(enemy.maxHp * 0.5) : Infinity;
        const damage = Math.min(dmgOut.finalDamage, damageCap);
        if (damage < dmgOut.finalDamage) {
          this.pushLog(`Giáp Giữ Ấn giảm sát thương Tuyệt Kỹ lên ${enemy.name}.`, '#fde68a', true);
        }
        totalUltDmg += damage;
        enemy.stunned = Math.max(enemy.stunned, stun);
        if (armorPierce > 0) {
          enemy.armorShred = Math.max(enemy.armorShred, armorPierce);
          enemy.armorShredTimer = Math.max(enemy.armorShredTimer, stun);
        }
        const wasChanneling = Boolean(enemy.telegraph);
        if (enemy.telegraph?.interruptible) enemy.telegraph = null;
        if (isPunish) {
          this.punishBurstsTriggered += 1;
        }
        this.damageDungeonEnemy(enemy, damage, 'direct', 0, damageCap);
        enemy.auras = addUltimateAuras(enemy.auras, profile.elements);
        if (reaction) {
          enemy.icd = Math.max(enemy.icd, 0.65);
          this.applyDungeonReactionEffects(enemy, reaction, damage);
        }
        if (enemy.posture) {
          const ultPosture = computePostureDamage({
            baseBreakPower: posturePower,
            spellElement: leadEl,
            isUltimate: true,
            isChanneling: wasChanneling,
            hitsWeakness: hitsElementalWeakness(leadEl, enemy.element, enemy.bossDef?.resistances),
          });
          this.applyDungeonPostureHit(enemy, ultPosture, wasChanneling);
        }
      }
      this.triggerImpactSlowMo(0.075);
      this.emitVfx({
        type: 'ultimate',
        element: leadEl,
        elements: profile.elements,
        fromX: this.playerX,
        fromZ: this.playerZ,
        toX: centerX,
        toZ: centerZ,
        damage: totalUltDmg,
        isCrit: true,
        label: `TUYỆT KỸ · ${profile.name}`,
        colorHex: profile.colorHex,
      });
      this.pushLog(`${profile.name} trúng ${victims.length} mục tiêu (${totalUltDmg} ST)!`, profile.colorHex, true);
      return true;
    }

    const isArenaPunish = isPunishBurstEligible(this.bossPosture, false, true);
    const dmgOut = resolveDamage({
      baseDamage: 320,
      playerLevel: this.playerLevel,
      spellElement: leadEl,
      masteryLevel: 3,
      masteryBonusPerLevel: 0.08,
      stats: this.getEffectiveCombatStats(),
      targetDef: this.baseBoss.def * 0.5,
      targetArmorShred: Math.max(this.bossArmorShred, armorPierce),
      targetResistances: this.baseBoss.resistances,
      targetElement: this.bossChaosPhaseElement ?? this.baseBoss.element,
      targetHpRatio: this.bossHp / this.bossMaxHp,
      reaction,
      isTrueDamage: effect === 'shield',
      bonusMultiplier: 1.25 * apexUltMult,
      isTargetStaggered: this.bossPosture.staggered,
      isPunishBurst: isArenaPunish,
      rng: this.rng,
    });

    this.applyDamageToBoss(dmgOut.finalDamage, 'direct', Math.max(0, dmgOut.finalDamage - dmgOut.directDamage));
    this.bossAuras = addUltimateAuras(this.bossAuras, profile.elements);
    if (reaction) {
      this.bossIcd = Math.max(this.bossIcd, 0.65);
      this.applyReactionEffects(reaction, dmgOut.finalDamage);
    }
    this.bossStunned = Math.max(this.bossStunned, stun);
    if (armorPierce > 0) {
      this.bossArmorShred = Math.max(this.bossArmorShred, armorPierce);
      this.bossArmorShredTimer = Math.max(this.bossArmorShredTimer, stun);
    }
    const wasChanneling = Boolean(this.bossTelegraph);
    if (this.bossTelegraph?.interruptible) {
      this.bossTelegraph = null;
    }
    if (isArenaPunish) {
      this.punishBurstsTriggered += 1;
      this.emitVfx({
        type: 'punish_burst',
        element: leadEl,
        elements: profile.elements,
        toX: this.bossX,
        toZ: this.bossZ,
        damage: dmgOut.finalDamage,
        isCrit: true,
        label: 'PHẢN ĐÒN KẾT LIỄU!',
        colorHex: '#fde047',
      });
    } else {
      const ultPosture = computePostureDamage({
        baseBreakPower: posturePower,
        spellElement: leadEl,
        isUltimate: true,
        isChanneling: wasChanneling,
        hitsWeakness: hitsElementalWeakness(leadEl, this.bossChaosPhaseElement ?? this.baseBoss.element, this.baseBoss.resistances),
      });
      this.applyArenaPostureHit(ultPosture, wasChanneling);
    }
    this.triggerImpactSlowMo(0.075);

    // Damage all active hostile Boss constructs heavily (keep safe zones intact)
    for (const core of this.thermalCores) {
      if (core.kind !== 'safe_zone') {
        core.hp -= Math.round(dmgOut.finalDamage * 0.8);
      }
    }
    this.thermalCores = this.thermalCores.filter((c) => c.kind === 'safe_zone' || c.hp > 0);

    this.emitVfx({
      type: 'ultimate',
      element: leadEl,
      elements: profile.elements,
      fromX: this.playerX,
      fromZ: this.playerZ,
      toX: this.bossX,
      toZ: this.bossZ,
      damage: dmgOut.finalDamage,
      isCrit: dmgOut.isCrit,
      label: `TUYỆT KỸ · ${profile.name}`,
      colorHex: profile.colorHex,
    });

    this.pushLog(`${profile.name} gây ${dmgOut.finalDamage} sát thương!`, profile.colorHex, true);
    return true;
  }

  private resolveDungeonSpellImpact(spell: SpellDef, effStats: ComputedPlayerStats) {
    const target = this.getActiveDungeonTarget();
    if (!target) return;

    target.isAggro = true;
    const extraStacks = spell.element === 'water' && this.hasKeystone('water_ocean_sovereign') ? 1 : 0;
    const previousAuras = target.auras;
    const reactRes =
      spell.elementalApplication > 0
        ? this.applyProgressionAura(
            target.auras,
            spell.element,
            spell.elementalApplication + extraStacks,
            target.icd,
            effStats.auraDurationBonus ?? 0,
          )
        : { updatedAuras: target.auras, reaction: null, internalCooldown: target.icd };
    target.auras = reactRes.updatedAuras;
    target.icd = reactRes.internalCooldown;
    const reaction = reactRes.reaction;

    if (target.tacticalShield && (spell.element === 'earth' || spell.ccConfig ||
      reaction?.categories.some((category) => category === 'Break' || category === 'Control'))) {
      target.tacticalShield = 0;
      target.tacticalShieldTimer = 0;
    }
    // Frost Aegis breaks immediately when struck by Fire!
    if (target.frostAegisActive && spell.element === 'fire') {
      target.frostAegisActive = false;
      this.emitVfx({
        type: 'core_break',
        element: 'fire',
        toX: target.x,
        toZ: target.z,
        label: 'PHÁ BĂNG GIÁP!',
        colorHex: '#fb923c',
      });
      this.pushLog(`Hỏa nguyên tố đã phá vỡ Băng Giáp của ${target.name}!`, '#fb923c', true);
    }

    // Dynamic keystone combat modifiers
    let bonusMult = 1.0;
    let critRateBonus = 0;
    const targetSlowOrStun = target.slowTimer > 0 || target.stunned > 0 || Boolean(target.posture?.staggered);
    const targetHasWater = target.auras.some((a) => a.element === 'water');
    bonusMult *= this.getAspectDamageModifier(spell.element, targetSlowOrStun, target.hp / target.maxHp,
      target.posture, target.def);

    if (targetHasWater && reaction && this.hasKeystone('water_abyss_suppress')) {
      bonusMult *= 1.22;
    }
    if (targetSlowOrStun && this.hasKeystone('ice_absolute_zero')) {
      critRateBonus += 0.18;
      target.armorShred = Math.min(0.65, Math.max(target.armorShred, 0.15));
      target.armorShredTimer = Math.max(target.armorShredTimer, 4.0);
    }
    if (spell.element === 'lightning' && this.lightningOvercharged) {
      this.lightningOvercharged = false;
      this.playerBuffs = this.playerBuffs.filter((b) => b.id !== 'keystone_lightning_overcharge');
      bonusMult *= 1.45;
      target.stunned = Math.max(target.stunned, 1.2);
      this.pushLog('Quá Tải Sấm Sét kích hoạt (+45% ST & Choáng)!', '#c084fc', true);
    }
    if (spell.element === 'light' && this.hasKeystone('light_judgment_blind')) {
      target.blindTimer = Math.max(target.blindTimer, 3.0);
      if (target.tier === 'elite' || target.tier === 'boss') {
        bonusMult *= 1.2;
      }
    }
    if (target.hp / Math.max(1, target.maxHp) < 0.35 && this.hasKeystone('dark_reaper_execute')) {
      bonusMult *= 1.32;
    }

    // Frenzied affix: below 40% HP suffers -20% DEF
    const isFrenzied = target.affixes.includes('frenzied') && target.hp / Math.max(1, target.maxHp) < 0.4;
    const effectiveTargetDef = isFrenzied ? target.def * 0.8 : target.def;
    const wardActiveEl = target.wardPair ? target.wardPair[target.wardIndex] : undefined;
    const isPunishBurst = isPunishBurstEligible(target.posture, Boolean(reaction?.isTri), false);

    const masteryLevel = this.spellMastery[spell.id]?.level ?? 1;
    const dmgOut =
      spell.baseDamage > 0
        ? resolveDamage({
            baseDamage: spell.baseDamage,
            playerLevel: this.playerLevel,
            spellElement: spell.element,
            masteryLevel,
            masteryBonusPerLevel: spell.masteryBonusPerLevel,
            stats: { ...effStats, critRate: Math.min(0.96, effStats.critRate + critRateBonus) },
            targetDef: effectiveTargetDef * this.getRuneDefenseMultiplier(spell),
            targetArmorShred: target.armorShred,
            targetResistances: target.bossDef?.resistances ?? {},
            targetElement: target.element,
            targetHpRatio: target.hp / Math.max(1, target.maxHp),
            reaction,
            bonusMultiplier: bonusMult,
            isTargetStaggered: Boolean(target.posture?.staggered),
            isPunishBurst,
            frostAegisActive: target.frostAegisActive,
            wardResistant: wardActiveEl === spell.element,
            rng: this.rng,
          })
        : { finalDamage: 0, directDamage: 0, isCrit: false };

    if (dmgOut.finalDamage > 0) {
      const reactionShare = reaction ? Math.max(0, dmgOut.finalDamage - (dmgOut.directDamage ?? dmgOut.finalDamage)) : 0;
      this.applyProgressionDirectHit(spell, dmgOut.finalDamage, reactionShare, target);
      const ls = this.getActiveLifestealRatio();
      if (ls > 0) {
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + Math.round(dmgOut.finalDamage * ls));
      }
      if (isPunishBurst) {
        this.punishBurstsTriggered += 1;
        this.triggerImpactSlowMo(0.075);
        this.emitVfx({
          type: 'punish_burst',
          element: spell.element,
          elements: reaction?.elements,
          toX: target.x,
          toZ: target.z,
          damage: dmgOut.finalDamage,
          isCrit: true,
          label: 'PHẢN ĐÒN KẾT LIỄU!',
          colorHex: '#fde047',
        });
      }
      this.emitVfx({
        type: 'spell_hit',
        element: spell.element,
        fromX: this.playerX,
        fromZ: this.playerZ,
        toX: target.x,
        toZ: target.z,
        damage: dmgOut.finalDamage,
        isCrit: dmgOut.isCrit,
        additionalProjectile: (spell as ProgressionCastSpell).progressionCast?.rune === 'rune_multishot',
        tier: spell.tier,
        targeting: spell.targeting,
        colorHex: ELEMENTS[spell.element].colorHex,
      });
      // Unique Power: Shatter Crown on Dungeon Crit vs Stunned/Frozen/Rooted (3.0m AoE 20% dmg, ICD 0.6s)
      const targetHardCC =
        target.stunned > 0 || target.rootTimer > 0 || Boolean(target.posture?.staggered);
      if (dmgOut.isCrit && targetHardCC && this.canProcUnique('shatter_crown')) {
        this.markUniqueProc('shatter_crown', 0.6);
        const burst = Math.max(5, Math.round(dmgOut.finalDamage * 0.2));
        for (const other of this.dungeonEnemies) {
          if (!other.isAlive) continue;
          if (Math.hypot(other.x - target.x, other.z - target.z) <= 3.0 + other.radius) {
            this.damageDungeonEnemy(other, burst);
          }
        }
        this.emitVfx({
          type: 'spell_hit',
          element: 'ice',
          toX: target.x,
          toZ: target.z,
          damage: burst,
          label: 'PHÁ TOÁI!',
          colorHex: '#fb923c',
        });
      }
    }

    // Posture Break 2.0 on Dungeon Elites & Bosses (scaled by Rune breakPowerBonus)
    if (target.isAlive && target.posture) {
      const isChannelingTarget = Boolean(target.telegraph);
      const usedCounterBuff = this.perfectDodgeCounterTimer > 0 && spell.breakPower > 0;
      const rawPostureDmg = computePostureDamage({
        baseBreakPower: Math.max(6, spell.breakPower),
        spellRole: spell.role,
        spellElement: spell.element,
        isBreakReaction: reaction?.categories.some((category) => category === 'Break' || category === 'Control'),
        isTriReaction: Boolean(reaction?.isTri),
        isPostPerfectDodgeCounter: usedCounterBuff,
        isChanneling: isChannelingTarget,
        hitsWeakness: hitsElementalWeakness(spell.element, target.element, target.bossDef?.resistances),
      });
      const postureDmg = Math.round(rawPostureDmg * (1 + (effStats.breakPowerBonus ?? 0)));
      if (usedCounterBuff) this.perfectDodgeCounterTimer = 0;
      this.applyDungeonPostureHit(target, postureDmg, isChannelingTarget, spell.element === 'ice' && this.hasAspect('ice_stagger_extend') ? 1.3 : 1);
    }

    // Apply CC config (stun, root, slow, blind, armorShred, pull, push, swirl spread)
    if (spell.ccConfig && this.dungeonLayout) {
      const cc = spell.ccConfig;
      const applyCcToEnemy = (en: DungeonEnemyRuntime) => {
        if (!en.isAlive) return;
        if (cc.stunDuration) en.stunned = Math.max(en.stunned, cc.stunDuration);
        if (cc.rootDuration) en.rootTimer = Math.max(en.rootTimer, cc.rootDuration);
        if (cc.slowRatio && cc.slowDuration) {
          en.slowRatio = Math.max(en.slowRatio, cc.slowRatio);
          en.slowTimer = Math.max(en.slowTimer, cc.slowDuration);
        }
        if (cc.blindDuration) en.blindTimer = Math.max(en.blindTimer, cc.blindDuration);
        if (cc.armorShredRatio && cc.armorShredDuration) {
          en.armorShred = Math.min(0.65, Math.max(en.armorShred, cc.armorShredRatio));
          en.armorShredTimer = Math.max(en.armorShredTimer, cc.armorShredDuration);
        }
      };

      applyCcToEnemy(target);

      const ccRadius = cc.pullRadius ?? cc.pushRadius ?? (spell.targeting === 'nova' || spell.targeting === 'aoe' ? 5.2 * (spell.aoeRadiusMultiplier ?? 1) : 0);
      if (ccRadius > 0) {
        const originX = cc.pushRadius ? this.playerX : target.x;
        const originZ = cc.pushRadius ? this.playerZ : target.z;
        for (const other of this.dungeonEnemies) {
          if (!other.isAlive) continue;
          const dx = other.x - originX;
          const dz = other.z - originZ;
          const d = Math.hypot(dx, dz);
          if (d <= ccRadius + other.radius) {
            other.isAggro = true;
            applyCcToEnemy(other);
            if (cc.pullRadius && cc.pullStrength && other.id !== target.id && d > 0.6) {
              const step = Math.min(d - 0.5, cc.pullStrength * 0.45);
              const res = resolveDungeonCollision(
                other.x - (dx / d) * step,
                other.z - (dz / d) * step,
                other.x,
                other.z,
                other.radius * 0.8,
                this.dungeonLayout,
              );
              other.x = res.x;
              other.z = res.z;
            }
            if (cc.pushRadius && d > 0.05) {
              const push = Math.min(3.4, cc.pushRadius * 0.65);
              const res = resolveDungeonCollision(
                other.x + (dx / d) * push,
                other.z + (dz / d) * push,
                other.x,
                other.z,
                other.radius * 0.8,
                this.dungeonLayout,
              );
              other.x = res.x;
              other.z = res.z;
            }
            if (cc.swirlSpreadAuras && other.id !== target.id && target.auras.length > 0) {
              const spreadEl = target.auras[0].element;
              const spreadRes = applyElementalAura(other.auras, spreadEl, 1, other.icd);
              other.auras = spreadRes.updatedAuras;
              other.icd = spreadRes.internalCooldown;
            }
          }
        }
      }
    }

    // Wind Vortex Swirl keystone: all Wind spells pull & spread auras in a 4.6m radius
    if (spell.element === 'wind' && this.hasKeystone('wind_vortex_swirl') && this.dungeonLayout) {
      for (const other of this.dungeonEnemies) {
        if (!other.isAlive || other.id === target.id) continue;
        const dx = other.x - target.x;
        const dz = other.z - target.z;
        const d = Math.hypot(dx, dz);
        if (d <= 4.8 && d > 0.6) {
          const res = resolveDungeonCollision(
            other.x - (dx / d) * 1.4,
            other.z - (dz / d) * 1.4,
            other.x,
            other.z,
            other.radius * 0.8,
            this.dungeonLayout,
          );
          other.x = res.x;
          other.z = res.z;
          if (target.auras.length > 0) {
            const sr = applyElementalAura(other.auras, target.auras[0].element, 1, other.icd);
            other.auras = sr.updatedAuras;
          }
        }
      }
    }

    // AoE / Nova / Elemental Reaction Splash Cleave against surrounding dungeon mobs!
    const splashRadius = (
      reaction?.isTri
        ? 5.8
        : spell.targeting === 'aoe' || spell.targeting === 'nova'
          ? 4.8
          : reaction
            ? 4.2
            : 0
    ) * (spell.aoeRadiusMultiplier ?? 1);
    if (splashRadius > 0 && dmgOut.finalDamage > 0) {
      for (const other of this.dungeonEnemies) {
        if (!other.isAlive || other.id === target.id) continue;
        if (Math.hypot(other.x - target.x, other.z - target.z) <= splashRadius + other.radius) {
          other.isAggro = true;
          const splashDmg = Math.max(1, Math.round(dmgOut.finalDamage * (reaction?.isTri ? 0.8 : 0.65)));
          const subAura = applyElementalAura(
            other.auras,
            spell.element,
            Math.max(1, spell.elementalApplication - 1),
            other.icd,
          );
          other.auras = subAura.updatedAuras;
          other.icd = subAura.internalCooldown;
          this.damageDungeonEnemy(other, splashDmg);
          this.emitVfx({
            type: 'spell_hit',
            element: spell.element,
            fromX: target.x,
            fromZ: target.z,
            toX: other.x,
            toZ: other.z,
            damage: splashDmg,
            colorHex: ELEMENTS[spell.element].colorHex,
          });
        }
      }
    }

    this.applyAspectOnHit(spell, dmgOut.finalDamage, dmgOut.isCrit, previousAuras, target);

    // Offensive Keystones in Dungeon
    if (dmgOut.finalDamage > 0) {
      if ((spell.element === 'fire' && this.hasKeystone('fire_burn_spread')) || this.hasBurnOnHitBuff()) {
        const infernoMult = this.hasKeystone('fire_inferno_lord') ? 1.35 : 1.0;
        target.burnStacks = Math.min(5, target.burnStacks + 1);
        target.burnTimer = 6.0;
        target.dots.push({
          element: 'fire',
          dps: Math.max(10, Math.round(dmgOut.finalDamage * 0.15 * infernoMult)),
          remaining: 4.0,
          tickAccum: 0,
        });
        if (this.hasKeystone('fire_burn_spread') && target.burnStacks >= 5) {
          target.burnStacks = 0;
          this.triggerFireBurnExplosion(target.x, target.z, Math.round(effStats.spellPower * 1.9 * infernoMult));
        }
      }

      if (spell.element === 'fire' && dmgOut.isCrit && this.hasKeystone('fire_solar_crit')) {
        for (const sp of this.equippedSpells) {
          if (sp.element === 'fire' && (this.spellCooldowns[sp.id] ?? 0) > 0) {
            this.spellCooldowns[sp.id] = Math.max(0, this.spellCooldowns[sp.id] - 1.0);
          }
        }
        target.armorShred = Math.min(0.65, Math.max(target.armorShred, 0.18));
        target.armorShredTimer = Math.max(target.armorShredTimer, 5.0);
      }

      if (dmgOut.isCrit && targetSlowOrStun && this.hasKeystone('ice_shatter_nova')) {
        const shatterDmg = Math.round(dmgOut.finalDamage * 0.55);
        for (const other of this.dungeonEnemies) {
          if (!other.isAlive) continue;
          if (Math.hypot(other.x - target.x, other.z - target.z) <= 5.0 + other.radius) {
            this.damageDungeonEnemy(other, shatterDmg);
          }
        }
        this.emitVfx({
          type: 'reaction',
          element: 'ice',
          toX: target.x,
          toZ: target.z,
          damage: shatterDmg,
          label: 'VỠ BĂNG!',
          colorHex: '#67e8f9',
        });
      }

      if (spell.element === 'lightning') {
        if (this.hasKeystone('lightning_chain_arc')) {
          const nearby = this.dungeonEnemies
            .filter((e) => e.isAlive && e.id !== target.id && Math.hypot(e.x - target.x, e.z - target.z) <= 7.5)
            .slice(0, 2);
          const chainDmg = Math.round(dmgOut.finalDamage * 0.45);
          for (const chainTarget of nearby) {
            chainTarget.isAggro = true;
            this.damageDungeonEnemy(chainTarget, chainDmg);
            this.emitVfx({
              type: 'spell_hit',
              element: 'lightning',
              fromX: target.x,
              fromZ: target.z,
              toX: chainTarget.x,
              toZ: chainTarget.z,
              damage: chainDmg,
              colorHex: '#c084fc',
            });
          }
          if (this.spellCooldowns[spell.id] > 0) {
            this.spellCooldowns[spell.id] = Math.max(0, this.spellCooldowns[spell.id] - 0.5);
          }
        }
        if (this.hasKeystone('lightning_sky_wrath')) {
          this.lightningCastCount += 1;
          if (this.lightningCastCount >= 4) {
            this.lightningCastCount = 0;
            const wrathDmg = Math.round(effStats.spellPower * 2.1);
            this.damageDungeonEnemy(target, wrathDmg);
            this.emitVfx({
              type: 'reaction',
              element: 'lightning',
              toX: target.x,
              toZ: target.z,
              damage: wrathDmg,
              label: 'THIÊN LÔI GIÁNG PHẠT!',
              colorHex: '#c084fc',
            });
          }
        }
      }

      if (spell.element === 'nature' && this.hasKeystone('nature_parasite_leech') && target.isAlive) {
        const poisonMult = this.hasKeystone('nature_primal_life') ? 1.25 : 1.0;
        target.dots.push({
          element: 'nature',
          dps: Math.max(10, Math.round(dmgOut.finalDamage * 0.16 * poisonMult)),
          remaining: 5.0,
          tickAccum: 0,
          lifestealRatio: 0.35,
        });
      }

      if (spell.element === 'dark' && this.hasKeystone('dark_curse_extend') && target.isAlive) {
        target.armorShred = Math.min(0.65, Math.max(target.armorShred, 0.2));
        target.armorShredTimer = Math.max(target.armorShredTimer, 5.0);
        for (const d of target.dots) {
          d.remaining = Math.min(12, d.remaining + 2.0);
        }
      }
    }

    const ultGain = (spell.tier === 'supreme' ? 18 : spell.tier === 'intermediate' ? 12 : 7) + (reaction?.ultimateGain ?? 0);
    this.playerUltimate = Math.min(100, this.playerUltimate + ultGain);

    // Interrupt enemy telegraph on breakPower, stun reaction, or stun CC
    if (canInterruptSpellHit(target.telegraph?.interruptible ?? false, true, spell, reaction)) {
      target.telegraph = null;
      target.stunned = Math.max(target.stunned, 1.6);
      this.triggerImpactSlowMo(0.05);
      this.pushLog(`Ngắt chiêu ${target.name} thành công!`, '#fde047', true);
    }

    if (reaction) {
      this.applyDungeonReactionEffects(target, reaction, Math.max(40, dmgOut.finalDamage), this.getIceControlMultiplier(spell));
    } else if (dmgOut.isCrit || spell.tier === 'supreme') {
      this.triggerImpactSlowMo(0.045);
    }

    if (spell.targeting === 'aoe' && !spell.fieldConfig && this.hazards.length < 6) {
      this.hazards.push({
        id: `hz_p_${this.nextEventId++}`,
        x: target.x,
        z: target.z,
        radius: 2.5 * (spell.aoeRadiusMultiplier ?? 1),
        remaining: 3.5,
        maxDuration: 3.5,
        element: spell.element,
        dps: Math.round(Math.max(20, dmgOut.finalDamage) * 0.16),
        isPlayerOwned: true,
      });
    }
  }

  private triggerFireBurnExplosion(cx: number, cz: number, dmg: number) {
    for (const e of this.dungeonEnemies) {
      if (!e.isAlive) continue;
      if (Math.hypot(e.x - cx, e.z - cz) <= 5.4 + e.radius) {
        e.burnStacks = Math.min(5, e.burnStacks + 2);
        e.burnTimer = 6.0;
        e.dots.push({
          element: 'fire',
          dps: Math.max(12, Math.round(dmg * 0.12)),
          remaining: 4.0,
          tickAccum: 0,
        });
        this.damageDungeonEnemy(e, dmg);
      }
    }
    if (this.hasKeystone('fire_inferno_lord')) {
      this.playerUltimate = Math.min(100, this.playerUltimate + 6);
    }
    this.emitVfx({
      type: 'reaction',
      element: 'fire',
      toX: cx,
      toZ: cz,
      damage: dmg,
      label: 'HỎA NGỤC LAN TRÀN!',
      colorHex: '#fb923c',
    });
  }

  private applyDungeonReactionEffects(enemy: DungeonEnemyRuntime, reaction: ReactionDef, hitDamage: number, controlDurationMult = 1) {
    this.applyProgressionReaction(reaction, enemy.x, enemy.z);
    this.reactionsTriggered += 1;
    for (const element of reaction.elements) this.recordElementUsage(element);
    this.applyTowerReactionBoon();
    this.discoveredReactionIds.add(reaction.id);
    if (reaction.isTri) {
      this.triReactionsTriggered += 1;
      this.triggerImpactSlowMo(0.065);
      // Unique Power: Tri Catalyst (30% Mana refund + -2.0s Dodge CD, ICD 1.5s)
      if (this.canProcUnique('tri_catalyst')) {
        this.markUniqueProc('tri_catalyst', 1.5);
        const refund = Math.max(4, Math.round(this.lastSpellManaCost * 0.3));
        this.playerMana = Math.min(this.playerMaxMana, this.playerMana + refund);
        this.playerDodgeCooldown = Math.max(0, this.playerDodgeCooldown - 2.0);
        this.pushLog(`✦ Xúc Tác Tam Nguyên: +${refund} Mana & -2.0s hồi Né!`, '#fde047');
      }
    } else {
      this.triggerImpactSlowMo(0.045);
    }

    if (this.hasKeystone('mage_tri_convergence')) {
      this.playerUltimate = Math.min(100, this.playerUltimate + 6);
      for (const id of Object.keys(this.spellCooldowns)) {
        if (this.spellCooldowns[id] > 0) {
          this.spellCooldowns[id] = Math.max(0, this.spellCooldowns[id] - 0.4);
        }
      }
    }

    if (reaction.elements.includes('nature') && this.hasKeystone('nature_bloom_bomb')) {
      const bloomDmg = Math.round(hitDamage * 0.5);
      for (const other of this.dungeonEnemies) {
        if (!other.isAlive) continue;
        if (Math.hypot(other.x - enemy.x, other.z - enemy.z) <= 5.0 + other.radius) {
          this.damageDungeonEnemy(other, bloomDmg, 'reaction');
        }
      }
      this.emitVfx({
        type: 'reaction',
        element: 'nature',
        toX: enemy.x,
        toZ: enemy.z,
        damage: bloomDmg,
        label: 'NỞ HOA NỔ TUNG!',
        colorHex: '#4ade80',
      });
    }

    if (reaction.dotDamageRatio && reaction.dotDuration && enemy.isAlive) {
      enemy.dots.push({
        element: reaction.elements[0],
        dps: Math.max(12, Math.round((hitDamage * reaction.dotDamageRatio) / reaction.dotDuration)),
        remaining: reaction.dotDuration,
        tickAccum: 0,
      });
      if (reaction.elements[0] === 'fire') this.applyAspectBurn(enemy);
    }
    if (reaction.stunDuration) enemy.stunned = Math.max(enemy.stunned, reaction.stunDuration * controlDurationMult);
    if (reaction.slowRatio) {
      enemy.slowRatio = Math.max(enemy.slowRatio, reaction.slowRatio);
      enemy.slowTimer = Math.max(enemy.slowTimer, 5 * controlDurationMult);
    }
    if (reaction.armorShredRatio && reaction.armorShredDuration) {
      enemy.armorShred = Math.max(enemy.armorShred, reaction.armorShredRatio);
      enemy.armorShredTimer = Math.max(enemy.armorShredTimer, reaction.armorShredDuration);
    }
    if (reaction.shieldRatio) {
      const gain = Math.round(this.playerMaxHp * reaction.shieldRatio * this.getProgressionShieldPower());
      this.playerShield = Math.min(this.getShieldCap(), this.playerShield + gain);
    }
    const manaBack =
      (reaction.manaRestore ?? 0) +
      this.stats.manaOnReaction +
      this.mutatorProfile.reactionManaRestore;
    if (manaBack > 0) {
      this.playerMana = Math.min(this.playerMaxMana, this.playerMana + manaBack);
    }
    // Doc 03: Track Seeded Rift Reaction Combo chain (6s window)
    this.riftComboCurrent += 1;
    this.riftComboTimer = 6.0;
    if (this.riftComboCurrent > this.riftComboMax) {
      this.riftComboMax = this.riftComboCurrent;
    }

    this.emitVfx({
      type: reaction.isTri ? 'tri_reaction' : 'reaction',
      element: reaction.elements[0],
      elements: reaction.elements,
      toX: enemy.x,
      toZ: enemy.z,
      damage: hitDamage,
      label: reaction.isTri ? `TAM NGUYÊN TỐ: ${reaction.name}` : reaction.name,
      colorHex: reaction.colorHex,
    });
  }

  private damageDungeonEnemy(
    enemy: DungeonEnemyRuntime,
    amount: number,
    source: keyof DamageSourceBreakdown = 'direct',
    reactionShare = 0,
    damageCap = Infinity,
  ) {
    if (!this.canTargetDungeonEnemy(enemy)) return;
    if (amount <= 0) return;
    if (this.activeRiftModifiers.includes('rift_overcharge')) {
      amount *= 1.4;
      reactionShare *= 1.4;
    }
    if (enemy.posture?.staggered) amount = Math.round(amount * this.getRiftStaggerDamageTakenMult());
    amount = Math.min(amount, damageCap);
    enemy.hitSequence += 1;
    if (enemy.tacticalShield) {
      const blocked = Math.min(enemy.tacticalShield, amount);
      enemy.tacticalShield -= blocked;
      amount -= blocked;
    }
    const nextPhase = enemy.bossDef?.phases[enemy.phaseIndex + 1];
    const openingBoss = enemy.tier === 'boss' && this.isOpeningTowerFloor();
    if (openingBoss && nextPhase) {
      // A single large hit can trigger Aetherion's final phase without skipping it.
      amount = Math.min(amount, Math.max(0, enemy.hp - Math.floor(enemy.maxHp * nextPhase.hpThreshold)));
    }
    this.effectiveDamageDealt += Math.min(enemy.hp, amount);
    enemy.hp = Math.max(0, enemy.hp - amount);
    if (this.trainingDummy) {
      const reactionDamage = Math.min(amount, Math.max(0, reactionShare));
      this.trainingDamage[source] += amount - reactionDamage;
      this.trainingDamage.reaction += reactionDamage;
    }
    this.totalDamageDealt += amount;

    if (enemy.tier === 'boss' && nextPhase && enemy.hp > 0 && enemy.hp <= enemy.maxHp * nextPhase.hpThreshold) {
      enemy.phaseIndex += 1;
      if (openingBoss) enemy.attackSequence += 1;
      enemy.telegraph = openingBoss ? {
        id: `tg_tower_pulse_${this.nextEventId++}`,
        type: 'arena_pulse',
        x: this.playerX,
        z: this.playerZ,
        radius: 4.0,
        elapsed: 0,
        duration: 1.35,
        damage: Math.round(enemy.attack * nextPhase.damageMult * 1.25),
        element: enemy.element,
        label: `${enemy.name}: Xung Chấn Chuyển Pha · Né khỏi vòng`,
        interruptible: false,
      } : null;
      this.emitVfx({
        type: 'phase_shift',
        element: enemy.element,
        toX: enemy.x,
        toZ: enemy.z,
        label: nextPhase.name,
        colorHex: ELEMENTS[enemy.element].colorHex,
      });
      this.pushLog(`${enemy.name} chuyển sang ${nextPhase.name}!`, '#f97316', true);
    }

    if (enemy.hp <= 0) {
      this.handleDungeonEnemyKilled(enemy);
    }
  }

  private handleDungeonEnemyKilled(enemy: DungeonEnemyRuntime) {
    enemy.isAlive = false;
    enemy.telegraph = null;
    this.sessionKills += 1;
    const layout = this.dungeonLayout;
    if (layout && !layout.guardianGate.open && layout.guardianGate.guardianIds.includes(enemy.id)) {
      this.dungeonLayout = { ...layout, guardianGate: { ...layout.guardianGate, open: true } };
      this.autoDungeonPath = null;
      this.pushLog('Đã phá ấn Tinh Anh. Cổng Tiền Điện đã mở!', '#fde68a', true);
    }
    const killBoon = this.getTowerBoonValue('kill_sustain');
    if (killBoon > 0) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + this.playerMaxHp * killBoon);
      this.playerMana = Math.min(this.playerMaxMana, this.playerMana + 15 * killBoon / 0.08);
    }
    if (enemy.archetype === 'bomber' && !enemy.bomberDetonated) {
      const atDistance = Math.hypot(this.playerX - enemy.x, this.playerZ - enemy.z) > 3.5;
      if (atDistance || enemy.rootTimer > 0 || enemy.stunned > 0) this.explodeBomber(enemy, false);
    }

    // Molten Trail Elite Affix: delayed 1.8s death explosion hazard!
    if (enemy.affixes.includes('molten_trail')) {
      this.hazards.push({
        id: `hz_bomb_${this.nextEventId++}`,
        x: enemy.x,
        z: enemy.z,
        radius: 3.1,
        remaining: 1.8,
        maxDuration: 1.8,
        element: 'fire',
        dps: Math.max(10, Math.round(enemy.attack * 0.25)),
        isPlayerOwned: false,
        hazardKind: 'death_bomb',
        explodeDamage: Math.round(enemy.attack * 1.45),
      });
      this.pushLog(`Cảnh báo: ${enemy.name} (Hỏa Tích) sắp phát nổ sau 1.8 giây!`, '#fb923c', true);
    }

    // Doc 03 §2.1: volatile_foes Mutator — normal enemies leave a 1.2s delayed explosion zone on death!
    if (this.mutatorProfile.hasVolatileFoes && enemy.tier === 'normal' && !enemy.isMimic) {
      this.hazards.push({
        id: `hz_vol_${this.nextEventId++}`,
        x: enemy.x,
        z: enemy.z,
        radius: 2.5,
        remaining: 1.2,
        maxDuration: 1.2,
        element: enemy.element,
        dps: Math.max(6, Math.round(enemy.attack * 0.2)),
        isPlayerOwned: false,
        hazardKind: 'death_bomb',
        explodeDamage: Math.max(18, Math.round(enemy.attack * 1.25)),
      });
    }

    // On-kill Keystones
    if (enemy.burnStacks > 0 && this.hasKeystone('fire_burn_spread')) {
      const infernoMult = this.hasKeystone('fire_inferno_lord') ? 1.35 : 1.0;
      const spreadDmg = Math.round(this.stats.spellPower * 1.45 * infernoMult);
      this.triggerFireBurnExplosion(enemy.x, enemy.z, spreadDmg);
    }
    if (this.hasKeystone('dark_reaper_execute')) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + Math.round(this.playerMaxHp * 0.08));
      this.playerMana = Math.min(this.playerMaxMana, this.playerMana + 12);
    }

    // Doc 03 §2.2: Secret Rift Arcane Mimic burst treasure kill!
    if (enemy.isMimic) {
      const mimicEvent = this.dungeonEvents.find((ev) => ev.id === enemy.eventId);
      if (mimicEvent) mimicEvent.status = 'resolved';
      const mimicTome = this.rng.pick(['support', 'control', 'environment'] as const);
      const mimicDust = this.rng.int(6, 11);
      const mimicShards = this.rng.int(2, 4);
      this.pendingRewards.push({
        id: this.nextRewardId++,
        sourceTier: 'elite',
        sourceName: enemy.name,
        exp: Math.round(180 * (1 + this.towerFloor * 0.2)),
        essence: Math.round(240 * (1 + this.towerFloor * 0.22)),
        holyDust: mimicDust,
        astralShards: mimicShards,
        tomeType: mimicTome,
        tomeAmount: 1,
        areaId: this.areaId,
        isKill: true,
        isMimicKill: true,
      });
      this.emitVfx({
        type: 'level_up',
        element: 'light',
        toX: enemy.x,
        toZ: enemy.z,
        label: `MIMIC BÙNG NỔ! +${mimicDust} BỤI · +${mimicShards} MẢNH`,
        colorHex: '#c084fc',
      });
      this.pushLog(
        `★ Hạ gục Arcane Mimic! Nhận +${mimicDust} Bụi Thánh Quang, +${mimicShards} Mảnh Tinh Tú & 1 ${SPELL_TOME_META[mimicTome].name}!`,
        '#c084fc',
        true,
      );
      if (this.targetEnemyId === enemy.id) this.selectNearestDungeonTarget();
      return;
    }

    const rolled = rollEnemyLootDrop({
      tier: enemy.tier,
      element: enemy.element,
      floor: this.towerFloor,
      playerLevel: this.playerLevel,
      rng: this.rng,
      bossId: enemy.tier === 'boss' ? enemy.bossDef?.id : undefined,
      difficulty: this.mode === 'dungeon' ? this.dungeonDifficulty : undefined,
      regionalAreaId: this.mode === 'dungeon' ? this.areaId : undefined,
      mutators: this.mutatorProfile.activeMutators,
      restedInsightActive: this.restedInsightRemainingSec > 0,
      contract: enemy.tier === 'boss' ? this.activeContract : null,
      branch: this.activeBranchKind,
      modifiers: this.activeRiftModifiers,
    });

    // Immediate persistent Kill EXP + Pinnacle Key notification
    this.sessionExpGained += rolled.exp;
    if (enemy.tier === 'boss') {
      this.lastFloorClearSec = Math.max(1, Number((this.elapsedTime - this.floorStartElapsed).toFixed(1)));
    }
    this.pendingRewards.push({
      id: this.nextRewardId++,
      sourceTier: enemy.tier,
      sourceName: enemy.name,
      exp: rolled.exp,
      essence: 0,
      holyDust: 0,
      astralShards: 0,
      pinnacleKeyDrop: rolled.pinnacleKeyDrop,
      floorCleared: enemy.tier === 'boss' ? this.towerFloor : undefined,
      bossId: enemy.tier === 'boss' ? enemy.bossDef?.id : undefined,
      areaId: this.areaId,
      isKill: true,
    });

    // Build clear drop label including Breakthrough Core, Spell Tome & Doc 02/03 drops!
    const dropParts: string[] = [`+${rolled.essence} Tinh Hoa`];
    if (rolled.materialAmount) dropParts.push(`+${rolled.materialAmount} NL`);
    if (rolled.coreElement && rolled.coreAmount) {
      dropParts.push(`+${rolled.coreAmount} ${BREAKTHROUGH_CORE_META[rolled.coreElement].shortName}`);
    }
    if (rolled.tomeType && rolled.tomeAmount) {
      dropParts.push(`+${rolled.tomeAmount} ${SPELL_TOME_META[rolled.tomeType].shortName}`);
    }
    if (rolled.runeDrop) {
      dropParts.push(`+${RUNES[rolled.runeDrop].nameVi}`);
    }
    if (rolled.runeHammerDrop) {
      dropParts.push('+1 Búa Cổ Ngữ');
    }
    if (rolled.restoreStoneDrop) {
      dropParts.push('+1 Tinh Thạch');
    }
    if (rolled.pinnacleKeyDrop) {
      dropParts.push('+1 Chìa Khóa Thủ Hộ');
    }

    // Spawn glowing Essence/Material/Core/Tome/Rune orb on ground
    this.lootDrops.push({
      id: `loot_${this.nextEventId++}`,
      x: enemy.x + this.rng.range(-0.85, 0.85),
      z: enemy.z + this.rng.range(-0.85, 0.85),
      kind:
        rolled.materialElement || rolled.coreElement || rolled.tomeType || rolled.runeDrop
          ? 'material'
          : 'essence',
      rarity:
        rolled.coreElement ||
        rolled.tomeType ||
        rolled.runeHammerDrop ||
        rolled.restoreStoneDrop ||
        rolled.pinnacleKeyDrop
          ? 'legendary'
          : rolled.runeDrop
            ? 'epic'
            : enemy.tier === 'boss'
              ? 'epic'
              : enemy.tier === 'elite'
                ? 'rare'
                : 'common',
      label: dropParts.join(' · '),
      colorHex:
        rolled.pinnacleKeyDrop
          ? '#38bdf8'
          : rolled.coreElement
            ? BREAKTHROUGH_CORE_META[rolled.coreElement].colorHex
            : rolled.runeDrop
              ? RUNES[rolled.runeDrop].colorHex
              : rolled.tomeType
                ? SPELL_TOME_META[rolled.tomeType].colorHex
                : rolled.essence >= 120
                  ? '#fde047'
                  : '#38bdf8',
      sourceTier: enemy.tier,
      sourceName: enemy.name,
      essence: rolled.essence,
      exp: 0,
      holyDust: rolled.holyDust,
      astralShards: rolled.astralShards,
      materialElement: rolled.materialElement,
      materialAmount: rolled.materialAmount,
      coreElement: rolled.coreElement,
      coreAmount: rolled.coreAmount,
      tomeType: rolled.tomeType,
      tomeAmount: rolled.tomeAmount,
      runeDrop: rolled.runeDrop,
      runeHammerDrop: rolled.runeHammerDrop,
      restoreStoneDrop: rolled.restoreStoneDrop,
      age: 0,
    });

    // Spawn a dedicated rarity light-beam Equipment orb if gear dropped!
    if (rolled.item) {
      this.lootDrops.push({
        id: `loot_eq_${this.nextEventId++}`,
        x: enemy.x + this.rng.range(-1.1, 1.1),
        z: enemy.z + this.rng.range(-1.1, 1.1),
        kind: 'equipment',
        rarity: rolled.item.rarity,
        label: `[${RARITY_META[rolled.item.rarity].label}] ${rolled.item.name}`,
        colorHex: RARITY_META[rolled.item.rarity].colorHex,
        sourceTier: enemy.tier,
        sourceName: enemy.name,
        essence: 0,
        exp: 0,
        holyDust: 0,
        astralShards: 0,
        item: rolled.item,
        age: 0,
      });
    }

    // Doc 03 §2.2: Pact Altar grants +1 bonus Boss Chest item drop when Floor Boss is slain!
    if (enemy.tier === 'boss' && this.activePact && this.activePact.bonusBossChestDrops > 0) {
      for (let b = 0; b < this.activePact.bonusBossChestDrops; b++) {
        const bonusGear = generateEquipmentItem({
          rng: this.rng,
          itemLevel: Math.max(this.playerLevel, this.towerFloor * 2 + 2),
          rarity: this.rng.next() < 0.35 ? 'legendary' : 'epic',
          elementBias: enemy.element,
          bossId: enemy.bossDef?.id,
        });
        this.lootDrops.push({
          id: `loot_pact_${this.nextEventId++}`,
          x: enemy.x + this.rng.range(-1.3, 1.3),
          z: enemy.z + this.rng.range(-1.3, 1.3),
          kind: 'equipment',
          rarity: bonusGear.rarity,
          label: `[Giao Kèo] ${bonusGear.name}`,
          colorHex: RARITY_META[bonusGear.rarity].colorHex,
          sourceTier: 'boss',
          sourceName: `Rương Giao Kèo · ${enemy.name}`,
          essence: 0,
          exp: 0,
          holyDust: 2,
          astralShards: 0,
          item: bonusGear,
          age: 0,
        });
      }
    }

    if (enemy.tier === 'boss') {
      this.portalUnlocked = true;
      this.portalTransitionCooldown = 0.6;
      this.hitstopTimer = 0.08;
      this.pushLog(
        `★ Đã hạ ${enemy.name}! Cổng Sang Tầng ${this.towerFloor + 1} đã mở${rolled.pinnacleKeyDrop ? ' · Rơi +1 Chìa Khóa Thủ Hộ!' : ''}${rolled.coreElement ? ` · Rơi ${BREAKTHROUGH_CORE_META[rolled.coreElement].shortName}!` : '!'}`,
        '#4ade80',
        true,
      );
    } else if (enemy.tier === 'elite') {
      this.pushLog(
        `Hạ Tinh Anh ${enemy.name} (+${rolled.exp} EXP)${rolled.coreElement ? ` · Rơi ${BREAKTHROUGH_CORE_META[rolled.coreElement].shortName}!` : ''}${rolled.item ? ` · ${rolled.item.name}` : ''}`,
        '#c084fc',
        true,
      );
    } else {
      this.pushLog(`Hạ ${enemy.name} (+${rolled.exp} EXP)`, '#9cb0cf');
    }

    if (this.targetEnemyId === enemy.id) {
      this.selectNearestDungeonTarget();
    }
  }

  private updateDungeonEnemies(dt: number) {
    if (!this.dungeonLayout) return;

    const summonedToSpawn: DungeonEnemyRuntime[] = [];

    for (const enemy of this.dungeonEnemies) {
      if (!this.canTargetDungeonEnemy(enemy)) continue;

      if (enemy.tacticalShieldTimer) {
        enemy.tacticalShieldTimer = Math.max(0, enemy.tacticalShieldTimer - dt);
        if (enemy.tacticalShieldTimer === 0) enemy.tacticalShield = 0;
      }
      if (enemy.archetype === 'bomber' && (enemy.rootTimer > 0 || enemy.stunned > 0)) {
        enemy.hp = 0;
        this.handleDungeonEnemyKilled(enemy);
        continue;
      }
      if (enemy.icd > 0) enemy.icd = Math.max(0, enemy.icd - dt);
      if (enemy.stunned > 0) enemy.stunned = Math.max(0, enemy.stunned - dt);
      if (enemy.rootTimer > 0) enemy.rootTimer = Math.max(0, enemy.rootTimer - dt);
      if (enemy.blindTimer > 0) enemy.blindTimer = Math.max(0, enemy.blindTimer - dt);
      if (enemy.burnTimer > 0) {
        enemy.burnTimer = Math.max(0, enemy.burnTimer - dt);
        if (enemy.burnTimer === 0) enemy.burnStacks = 0;
      }
      if (enemy.dmgReductionTimer > 0) {
        enemy.dmgReductionTimer = Math.max(0, enemy.dmgReductionTimer - dt);
        if (enemy.dmgReductionTimer === 0) enemy.dmgReduction = 0;
      }
      if (enemy.slowTimer > 0) {
        enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
        if (enemy.slowTimer === 0) enemy.slowRatio = 0;
      }
      if (enemy.armorShredTimer > 0) {
        enemy.armorShredTimer = Math.max(0, enemy.armorShredTimer - dt);
        if (enemy.armorShredTimer === 0) enemy.armorShred = 0;
      }
      if (enemy.posture) {
        const pTick = tickPostureState(enemy.posture, dt);
        enemy.posture = pTick.state;
      }
      enemy.auras = tickAuras(enemy.auras, dt);

      // Enemy DoT ticks (with optional Nature Parasite Leech heal!)
      const nextDots: ActiveDot[] = [];
      for (const dot of enemy.dots) {
        dot.remaining -= dt;
        dot.tickAccum += dt;
        if (dot.tickAccum >= 1.0) {
          dot.tickAccum -= 1.0;
          if (enemy.isAlive) {
            this.damageDungeonEnemy(enemy, dot.dps, 'dot');
            if (dot.element === 'nature') this.applyAspectNatureHeal();
            if (dot.lifestealRatio && dot.lifestealRatio > 0) {
              this.playerHp = Math.min(this.playerMaxHp, this.playerHp + Math.round(dot.dps * dot.lifestealRatio));
            }
            this.emitVfx({
              type: 'spell_hit',
              element: dot.element,
              toX: enemy.x,
              toZ: enemy.z,
              damage: dot.dps,
              colorHex: ELEMENTS[dot.element].colorHex,
            });
          }
        }
        if (dot.remaining > 0) nextDots.push(dot);
        else this.expireAspectSpore(dot, enemy.x, enemy.z);
      }
      enemy.dots = nextDots;
      if (!enemy.isAlive) continue;

      const dx = this.playerX - enemy.x;
      const dz = this.playerZ - enemy.z;
      const dist = Math.hypot(dx, dz);

      const hasSight = dist <= Math.max(enemy.aggroRadius, enemy.attackRange + 1.4) &&
        isDungeonPathClear(enemy.x, enemy.z, this.playerX, this.playerZ, 0, this.dungeonLayout);
      if (!enemy.isAggro && hasSight && dist <= enemy.aggroRadius) {
        enemy.isAggro = true;
      }
      if (!enemy.isAggro) continue;

      // === ELITE AFFIX RUNTIME TICKING ===
      // 1. Elemental Ward: swaps resistance element every 8s between 2 elements
      if (enemy.wardPair) {
        enemy.wardTimer -= dt;
        if (enemy.wardTimer <= 0) {
          enemy.wardTimer = 8.0;
          enemy.wardIndex = 1 - enemy.wardIndex;
        }
      }

      // 2. Mana Leech: drains 6 MP/s if Mage is within 3.2m
      if (enemy.affixes.includes('mana_leech') && dist <= 3.2) {
        this.playerMana = Math.max(0, this.playerMana - 6 * dt);
      }

      // 3. Arcane Orbit: 2 orbiting energy beams damaging nearby Mage
      if (enemy.affixes.includes('arcane_orbit')) {
        enemy.orbitAngle += dt * 2.4;
        enemy.orbitTickCd = Math.max(0, enemy.orbitTickCd - dt);
        const orbitR = enemy.radius + 1.85;
        if (enemy.orbitTickCd <= 0 && this.playerInvuln <= 0) {
          for (let k = 0; k < 2; k++) {
            const ang = enemy.orbitAngle + k * Math.PI;
            const bx = enemy.x + Math.cos(ang) * orbitR;
            const bz = enemy.z + Math.sin(ang) * orbitR;
            if (Math.hypot(this.playerX - bx, this.playerZ - bz) <= 1.05) {
              enemy.orbitTickCd = 0.75;
              this.applyDamageToPlayer(Math.max(8, Math.round(enemy.attack * 0.45)), 'dark', enemy);
              break;
            }
          }
        }
      }

      // 4. Storm Link: lightning tether to nearest alive ally within 10m; shocks Mage crossing the line
      if (enemy.affixes.includes('storm_link')) {
        enemy.stormLinkCd = Math.max(0, enemy.stormLinkCd - dt);
        if (enemy.stormLinkCd <= 0 && this.playerInvuln <= 0) {
          let nearestAlly: DungeonEnemyRuntime | null = null;
          let nearestAllyDist = 10.5;
          for (const ally of this.dungeonEnemies) {
            if (!ally.isAlive || ally.id === enemy.id) continue;
            const ad = Math.hypot(ally.x - enemy.x, ally.z - enemy.z);
            if (ad < nearestAllyDist) {
              nearestAllyDist = ad;
              nearestAlly = ally;
            }
          }
          if (nearestAlly) {
            // Distance from player to segment (enemy -> nearestAlly)
            const vx = nearestAlly.x - enemy.x;
            const vz = nearestAlly.z - enemy.z;
            const lenSq = vx * vx + vz * vz;
            const t = lenSq > 0.001 ? Math.max(0, Math.min(1, ((this.playerX - enemy.x) * vx + (this.playerZ - enemy.z) * vz) / lenSq)) : 0;
            const projX = enemy.x + t * vx;
            const projZ = enemy.z + t * vz;
            if (Math.hypot(this.playerX - projX, this.playerZ - projZ) <= 0.9) {
              enemy.stormLinkCd = 0.7;
              this.applyDamageToPlayer(Math.max(10, Math.round(enemy.attack * 0.5)), 'lightning', enemy);
            }
          }
        }
      }

      if ((enemy.stunned > 0 || enemy.posture?.staggered) && enemy.telegraph?.type !== 'arena_pulse') continue;

      // 5. Teleporter: every 7s warns 0.7s behind Mage, then blinks behind Mage
      if (enemy.affixes.includes('teleporter')) {
        if (enemy.teleporterWarnTimer > 0) {
          enemy.teleporterWarnTimer -= dt;
          if (enemy.teleporterWarnTimer <= 0) {
            const dest = resolveDungeonCollision(
              enemy.teleporterDestX,
              enemy.teleporterDestZ,
              enemy.x,
              enemy.z,
              enemy.radius * 0.8,
              this.dungeonLayout,
            );
            enemy.x = dest.x;
            enemy.z = dest.z;
            this.emitVfx({
              type: 'phase_shift',
              element: 'wind',
              toX: enemy.x,
              toZ: enemy.z,
              label: 'THUẤN DI!',
              colorHex: '#818cf8',
            });
          }
        } else {
          enemy.teleporterTimer -= dt;
          if (enemy.teleporterTimer <= 0 && dist <= 13.5) {
            enemy.teleporterTimer = 7.0;
            enemy.teleporterWarnTimer = 0.7;
            const backX = this.playerX - Math.sin(this.playerFacing) * 2.2;
            const backZ = this.playerZ - Math.cos(this.playerFacing) * 2.2;
            const clamped = resolveDungeonCollision(backX, backZ, this.playerX, this.playerZ, enemy.radius * 0.8, this.dungeonLayout);
            enemy.teleporterDestX = clamped.x;
            enemy.teleporterDestZ = clamped.z;
            this.hazards.push({
              id: `hz_tp_${this.nextEventId++}`,
              x: clamped.x,
              z: clamped.z,
              radius: 1.4,
              remaining: 0.7,
              maxDuration: 0.7,
              element: 'wind',
              dps: 0,
              isPlayerOwned: false,
              hazardKind: 'teleporter_warn',
            });
          }
        }
      }

      // 6. Summoner: every 10s summons 2 minions, strictly capped at max 4 alive minions per summoner!
      if (enemy.affixes.includes('summoner')) {
        enemy.summonerTimer -= dt;
        if (enemy.summonerTimer <= 0) {
          enemy.summonerTimer = 10.0;
          const activeMinions = this.dungeonEnemies.filter(
            (m) => m.isAlive && m.summonedById === enemy.id,
          ).length;
          const slotsLeft = Math.max(0, 4 - activeMinions);
          const toSpawn = Math.min(2, slotsLeft);
          for (let s = 0; s < toSpawn; s++) {
            const ang = (s === 0 ? -1 : 1) * 1.1 + enemy.facing;
            const sx = enemy.x + Math.cos(ang) * 2.0;
            const sz = enemy.z + Math.sin(ang) * 2.0;
            const pos = resolveDungeonCollision(sx, sz, enemy.x, enemy.z, 0.75, this.dungeonLayout);
            const minionHp = Math.max(60, Math.round(enemy.maxHp * 0.22));
            summonedToSpawn.push({
              id: `minion_${enemy.id}_${this.nextEventId++}`,
              name: 'Tiểu Linh Triệu Hồi',
              tier: 'normal',
              archetype: 'swarmer',
              element: enemy.element,
              x: pos.x,
              z: pos.z,
              facing: enemy.facing,
              radius: 0.75,
              hp: minionHp,
              maxHp: minionHp,
              attack: Math.max(8, Math.round(enemy.attack * 0.45)),
              def: Math.max(6, Math.round(enemy.def * 0.5)),
              moveSpeed: 4.1,
              aggroRadius: 15,
              attackRange: 2.1,
              attackInterval: 1.9,
              attackTimer: 1.2,
              attackSequence: 0,
              hitSequence: 0,
              auras: [],
              icd: 0,
              dots: [],
              stunned: 0,
              slowRatio: 0,
              slowTimer: 0,
              rootTimer: 0,
              blindTimer: 0,
              dmgReduction: 0,
              dmgReductionTimer: 0,
              burnStacks: 0,
              burnTimer: 0,
              frostTime: 0,
              armorShred: 0,
              armorShredTimer: 0,
              isAggro: true,
              isAlive: true,
              telegraph: null,
              phaseIndex: 0,
              affixes: [],
              frostAegisActive: false,
              wardIndex: 0,
              wardTimer: 8,
              moltenTrailTimer: 99,
              orbitAngle: 0,
              orbitTickCd: 99,
              stormLinkCd: 99,
              teleporterTimer: 99,
              teleporterWarnTimer: 0,
              teleporterDestX: pos.x,
              teleporterDestZ: pos.z,
              summonerTimer: 99,
              summonedById: enemy.id,
            });
          }
          if (toSpawn > 0) {
            this.pushLog(`${enemy.name} (Triệu Hồi Sư) gọi thêm ${toSpawn} quái con!`, '#a3e635');
          }
        }
      }

      // Doc 03 §2.2: Arcane Mimic flees away from the Mage along corridors instead of attacking!
      if (enemy.isMimic) {
        const fleeDist = Math.max(0.05, dist);
        const fleeX = (-dx / fleeDist) * enemy.moveSpeed * dt;
        const fleeZ = (-dz / fleeDist) * enemy.moveSpeed * dt;
        const nextPos = resolveDungeonCollision(
          enemy.x + fleeX,
          enemy.z + fleeZ,
          enemy.x,
          enemy.z,
          enemy.radius * 0.75,
          this.dungeonLayout,
        );
        enemy.x = nextPos.x;
        enemy.z = nextPos.z;
        enemy.facing = Math.atan2(-dx, -dz);
        continue;
      }

      enemy.facing = Math.atan2(dx, dz);
      const isFrenzied = enemy.affixes.includes('frenzied') && enemy.hp / Math.max(1, enemy.maxHp) < 0.4;
      const speedFactor = (1 - enemy.slowRatio * 0.45) * (isFrenzied ? 1.15 : 1.0);
      const atkSpeedMult = isFrenzied ? 1.35 : 1.0;

      // Active telegraph resolution
      if (enemy.telegraph) {
        enemy.telegraph.elapsed += dt * speedFactor * atkSpeedMult;
        if (enemy.telegraph.elapsed >= enemy.telegraph.duration) {
          const tg = enemy.telegraph;
          enemy.telegraph = null;
          if (enemy.archetype === 'bomber') {
            this.explodeBomber(enemy, true, tg.damage);
            enemy.hp = 0;
            this.handleDungeonEnemyKilled(enemy);
          } else {
            this.resolveBossTelegraph(tg, enemy);
          }
        }
        continue;
      }

      // Distinct AI movement policy by archetype
      const nx = dist > 0.01 ? dx / dist : 0;
      const nz = dist > 0.01 ? dz / dist : 0;
      let moveX = 0;
      let moveZ = 0;

      if (enemy.archetype === 'swarmer' || enemy.archetype === 'bomber') {
        if (dist > enemy.attackRange * 0.85) {
          moveX = nx;
          moveZ = nz;
        }
      } else if (enemy.archetype === 'ranged' || enemy.archetype === 'trapper' || enemy.archetype === 'shielder') {
        if (dist > enemy.attackRange * 0.92) {
          moveX = nx;
          moveZ = nz;
        } else if (dist < 4.5) {
          moveX = -nx * 0.7;
          moveZ = -nz * 0.7;
        }
      } else if (enemy.archetype === 'brute' || enemy.archetype === 'warden') {
        if (dist > enemy.attackRange * 0.88) {
          moveX = nx;
          moveZ = nz;
        }
      } else {
        // Boss paces deliberately inside Sanctum
        if (dist > 6.8) {
          moveX = nx * 0.75;
          moveZ = nz * 0.75;
        }
      }

      if (enemy.rootTimer <= 0 && (Math.abs(moveX) > 0.01 || Math.abs(moveZ) > 0.01)) {
        const terrainMult = isInDungeonMist(enemy.x, enemy.z, this.dungeonLayout) ? DUNGEON_MIST_MOVE_MULTIPLIER : 1;
        const stepDist = enemy.moveSpeed * speedFactor * terrainMult * dt;
        const resolved = resolveDungeonCollision(
          enemy.x + moveX * stepDist,
          enemy.z + moveZ * stepDist,
          enemy.x,
          enemy.z,
          enemy.radius * 0.8,
          this.dungeonLayout,
        );
        const moved = Math.hypot(resolved.x - enemy.x, resolved.z - enemy.z);
        enemy.x = resolved.x;
        enemy.z = resolved.z;

        // 7. Molten Trail: drops burning lava patches while moving
        if (enemy.affixes.includes('molten_trail') && moved > 0.01) {
          enemy.moltenTrailTimer -= dt;
          if (enemy.moltenTrailTimer <= 0 && this.hazards.filter((h) => h.hazardKind === 'molten_trail').length < 6) {
            enemy.moltenTrailTimer = 1.25;
            this.hazards.push({
              id: `hz_molten_${this.nextEventId++}`,
              x: enemy.x,
              z: enemy.z,
              radius: 1.55,
              remaining: 4.0,
              maxDuration: 4.0,
              element: 'fire',
              dps: Math.max(8, Math.round(enemy.attack * 0.35)),
              isPlayerOwned: false,
              hazardKind: 'molten_trail',
            });
          }
        }
      }

      // Attack countdown (Frenzied gains +35% attack speed)
      enemy.attackTimer -= dt * speedFactor * atkSpeedMult;
      if (enemy.attackTimer <= 0 && hasSight && dist <= enemy.attackRange + 1.4) {
        const openingBossPhase = enemy.tier === 'boss' && this.isOpeningTowerFloor() ? enemy.phaseIndex : -1;
        enemy.attackTimer = openingBossPhase > 0 ? enemy.attackInterval * 0.65 : enemy.attackInterval;
        enemy.attackSequence += 1;
        const enemyAtkMult =
          (1 - enemy.dmgReduction) *
          (enemy.auras.some((a) => a.element === 'water') && this.hasKeystone('water_abyss_suppress') ? 0.82 : 1.0) *
          (enemy.blindTimer > 0 ? 0.7 : 1.0);
        const effAttack = Math.max(1, Math.round(enemy.attack * enemyAtkMult));
        if (enemy.archetype === 'shielder') {
          const allies = this.dungeonEnemies.filter((target) =>
            target.isAlive && target !== enemy && Math.hypot(target.x - enemy.x, target.z - enemy.z) <= 6.5);
          for (const ally of allies) {
            ally.tacticalShield = Math.max(ally.tacticalShield ?? 0, ally.maxHp * 0.23);
            ally.tacticalShieldTimer = 4;
          }
          if (allies.length > 0) this.emitVfx({ type: 'reaction', element: enemy.element, toX: enemy.x, toZ: enemy.z, label: 'KHIÊN NGUYÊN TỐ', colorHex: ELEMENTS[enemy.element].colorHex });
        } else if (enemy.archetype === 'trapper' || enemy.archetype === 'bomber') {
          const isTrap = enemy.archetype === 'trapper';
          enemy.telegraph = {
            id: `tg_pve_${this.nextEventId++}`,
            type: 'circle',
            x: isTrap ? this.playerX : enemy.x,
            z: isTrap ? this.playerZ : enemy.z,
            radius: isTrap ? 2.6 : 3.5,
            elapsed: 0,
            duration: isTrap ? 1.55 : 1,
            damage: Math.round(effAttack * (isTrap ? 1.3 : 2.5)),
            element: enemy.element,
            label: isTrap ? 'TRẬN BẪY NGUYÊN TỐ' : 'CẢM TỬ SẮP NỔ',
            interruptible: true,
            isPveTrap: isTrap,
          };
        } else if (enemy.tier === 'normal' && enemy.archetype === 'swarmer') {
          // Crisp melee strike
          if (dist <= enemy.attackRange + 0.9) {
            if (this.playerInvuln > 0) {
              this.registerPerfectDodge(6);
            } else {
              this.applyDamageToPlayer(effAttack, enemy.element, enemy);
            }
          }
        } else if (enemy.tier === 'normal' && enemy.archetype === 'ranged') {
          enemy.telegraph = {
            id: `tg_m_${this.nextEventId++}`,
            type: 'circle',
            x: this.playerX,
            z: this.playerZ,
            radius: 1.9,
            elapsed: 0,
            duration: 0.95,
            damage: effAttack,
            element: enemy.element,
            label: `${enemy.name}: Đạn Nguyên Tố`,
            interruptible: false,
          };
        } else if (enemy.tier === 'elite') {
          enemy.telegraph = {
            id: `tg_e_${this.nextEventId++}`,
            type: 'ring',
            x: this.playerX,
            z: this.playerZ,
            radius: 3.1,
            elapsed: 0,
            duration: 1.25,
            damage: Math.round(effAttack * 1.35),
            element: enemy.element,
            label: `${enemy.name}: Địa Chấn Tinh Anh`,
            interruptible: true,
          };
        } else {
          // Floor Guardian Boss
          const phaseMult = enemy.bossDef?.phases[enemy.phaseIndex]?.damageMult ?? 1.0;
          enemy.telegraph = {
            id: `tg_b_${this.nextEventId++}`,
            type: this.rng.next() < 0.5 ? 'ring' : 'circle',
            x: this.playerX,
            z: this.playerZ,
            radius: openingBossPhase > 0 ? 4.0 : 3.6,
            elapsed: 0,
            duration: openingBossPhase === 0 ? 1.5 : openingBossPhase > 0 ? 1.2 : 1.3,
            damage: Math.round(effAttack * phaseMult * 1.25),
            element: enemy.element,
            label: `${enemy.name}: ${openingBossPhase > 0 ? 'Chấn Động Cộng Hưởng' : 'Bùng Nổ Lãnh Địa'}`,
            interruptible: true,
          };
        }
      }
    }

    if (summonedToSpawn.length > 0) {
      this.dungeonEnemies.push(...summonedToSpawn);
    }
  }

  private explodeBomber(enemy: DungeonEnemyRuntime, hitsPlayer: boolean, attack = enemy.attack * 2.5): void {
    enemy.bomberDetonated = true;
    const radius = 3.5;
    if (hitsPlayer && Math.hypot(this.playerX - enemy.x, this.playerZ - enemy.z) <= radius) {
      if (this.playerInvuln > 0) this.registerPerfectDodge(8);
      else this.applyDamageToPlayer(attack, enemy.element, enemy);
    } else if (!hitsPlayer) {
      for (const ally of this.dungeonEnemies) {
        if (ally === enemy || !ally.isAlive || Math.hypot(ally.x - enemy.x, ally.z - enemy.z) > radius + ally.radius) continue;
        this.damageDungeonEnemy(ally, attack, 'biome');
      }
    }
    this.emitVfx({
      type: 'reaction',
      element: enemy.element,
      toX: enemy.x,
      toZ: enemy.z,
      label: hitsPlayer ? 'CẢM TỬ PHÁT NỔ' : 'CẢM TỬ PHẢN PHÁO',
      colorHex: ELEMENTS[enemy.element].colorHex,
    });
  }

  private updateDungeonLoot(dt: number) {
    const remaining: WorldLootDrop[] = [];
    for (const drop of this.lootDrops) {
      drop.age += dt;
      const dx = this.playerX - drop.x;
      const dz = this.playerZ - drop.z;
      const dist = Math.hypot(dx, dz);

      // Magnetize toward Mage within 5.2m
      if (dist < 5.2 && dist > 0.01) {
        const pull = Math.min(dist, 12.5 * dt);
        drop.x += (dx / dist) * pull;
        drop.z += (dz / dist) * pull;
      }

      if (Math.hypot(this.playerX - drop.x, this.playerZ - drop.z) <= 1.35) {
        this.collectLootDrop(drop);
      } else {
        remaining.push(drop);
      }
    }
    this.lootDrops = remaining;
  }

  private collectLootDrop(drop: WorldLootDrop) {
    this.sessionLootCount += 1;
    this.sessionEssenceGained += drop.essence;
    this.pendingRewards.push({
      id: this.nextRewardId++,
      sourceTier: drop.sourceTier,
      sourceName: drop.sourceName,
      exp: drop.exp,
      essence: drop.essence,
      holyDust: drop.holyDust,
      astralShards: drop.astralShards,
      materialElement: drop.materialElement,
      materialAmount: drop.materialAmount,
      coreElement: drop.coreElement,
      coreAmount: drop.coreAmount,
      tomeType: drop.tomeType,
      tomeAmount: drop.tomeAmount,
      runeDrop: drop.runeDrop,
      runeHammerDrop: drop.runeHammerDrop,
      restoreStoneDrop: drop.restoreStoneDrop,
      item: drop.item,
      isPickup: true,
    });
    this.emitVfx({
      type: 'loot_pickup',
      element: drop.materialElement ?? 'light',
      toX: this.playerX,
      toZ: this.playerZ,
      label: drop.label,
      colorHex: drop.colorHex,
    });
  }

  public collectAllRemainingLoot() {
    for (const drop of this.lootDrops) {
      this.collectLootDrop(drop);
    }
    this.lootDrops = [];
  }

  private applyDamageToBoss(amount: number, source: keyof DamageSourceBreakdown = 'direct', reactionShare = 0) {
    if (this.activeRiftModifiers.includes('rift_overcharge')) {
      amount *= 1.4;
      reactionShare *= 1.4;
    }
    if (this.bossPosture.staggered) {
      const vulnerability = this.getRiftStaggerDamageTakenMult();
      amount = Math.round(amount * vulnerability);
      reactionShare = Math.round(reactionShare * vulnerability);
    }
    const nextPhase = this.baseBoss.phases[this.bossPhaseIndex + 1];
    if (this.isArenaBossFight() && nextPhase) {
      // Stop a burst at the phase threshold so the next mechanic can trigger.
      amount = Math.min(amount, Math.max(0, this.bossHp - Math.floor(this.bossMaxHp * nextPhase.hpThreshold)));
    }
    if (amount > 0) this.bossHitSequence++;
    this.effectiveDamageDealt += Math.min(this.bossHp, amount);
    this.bossHp = Math.max(0, this.bossHp - amount);
    if (this.trainingDummy) {
      const reactionDamage = Math.min(amount, Math.max(0, reactionShare));
      this.trainingDamage[source] += amount - reactionDamage;
      this.trainingDamage.reaction += reactionDamage;
    }
    this.totalDamageDealt += amount;
    this.checkBossPhaseTransition();
  }

  private checkBossPhaseTransition() {
    const ratio = this.bossHp / this.bossMaxHp;
    const nextIdx = this.bossPhaseIndex + 1;
    if (nextIdx < this.baseBoss.phases.length) {
      const nextPhase = this.baseBoss.phases[nextIdx];
      if (ratio <= nextPhase.hpThreshold) {
        this.bossPhaseIndex = nextIdx;
        if (!this.bossTelegraph?.committed) this.bossTelegraph = null;
        if (this.isArenaBossFight() && this.baseBoss.recommendedLevel >= 5) {
          this.pendingPhaseCounter = true;
        }
        this.triggerImpactSlowMo(0.065);
        this.emitVfx({
          type: 'phase_shift',
          element: this.baseBoss.element,
          toX: this.bossX,
          toZ: this.bossZ,
          label: nextPhase.name,
          colorHex: ELEMENTS[this.baseBoss.element].colorHex,
        });
        this.pushLog(`${this.baseBoss.name} chuyển sang ${nextPhase.name}!`, '#f97316', true);

        // IGNIS Phase 2 Eruption: Spawn 3 destroyable Thermal Cores!
        if (nextPhase.specialMechanic === 'thermal_cores') {
          const coreHp = Math.round(this.bossMaxHp * 0.085);
          this.thermalCores = [
            { id: 'core_1', x: -4.2, z: -1.2, hp: coreHp, maxHp: coreHp, element: 'fire', kind: 'thermal_core', label: 'Lõi Nhiệt I' },
            { id: 'core_2', x: 4.2, z: -1.2, hp: coreHp, maxHp: coreHp, element: 'fire', kind: 'thermal_core', label: 'Lõi Nhiệt II' },
            { id: 'core_3', x: 0, z: 1.5, hp: coreHp, maxHp: coreHp, element: 'fire', kind: 'thermal_core', label: 'Lõi Nhiệt III' },
          ];
          this.bossMechanicHint = 'Phá 3 Lõi Nhiệt (Thủy/Băng x2.2 ST)';
          this.pushLog('3 Lõi Nhiệt xuất hiện! Dùng phép Thủy/Băng phá lõi để làm yếu giáp!', '#ff8a3d', true);
        }
        if (nextPhase.specialMechanic === 'overload_tri') {
          this.thermalCores = [];
          this.bossMechanicHint = 'OVERLOAD · Tung Tam Nguyên Tố!';
          this.pushLog('OVERLOAD! Phòng thủ Boss sụp đổ — tung Tam Nguyên Tố để kết liễu!', '#fde047', true);
        }

        // Trigger Boss Guardian unique mechanic immediately on Phase 2+
        if (this.baseBoss.id === 'boss_voltaris') {
          this.spawnBossMechanicConstruct('volt_pylon');
        } else if (this.baseBoss.id === 'boss_glacieris') {
          this.spawnBossMechanicConstruct('ice_wall');
        } else if (this.baseBoss.id === 'boss_sylvanus') {
          this.spawnBossMechanicConstruct('revival_seed');
        } else if (this.baseBoss.id === 'boss_solaris' || this.baseBoss.id === 'boss_umbrax') {
          this.spawnBossMechanicConstruct('safe_zone');
        } else if (this.baseBoss.id === 'boss_chaos_prime') {
          const nextChaosEl = this.chaosPhases[Math.min(2, nextIdx)];
          this.bossChaosPhaseElement = nextChaosEl;
          this.bossMechanicHint = `Hỗn Nguyên: Pha ${ELEMENTS[nextChaosEl].name} (Khắc chế Tam Nguyên Tố)`;
          this.pushLog(`CHAOS PRIME đảo pha nguyên tố sang [${ELEMENTS[nextChaosEl].name}]!`, ELEMENTS[nextChaosEl].colorHex, true);
        }
      }
    }
  }

  private spawnBossMechanicConstruct(kind: 'volt_pylon' | 'ice_wall' | 'revival_seed' | 'safe_zone') {
    if (kind === 'volt_pylon') {
      const existing = this.thermalCores.filter((c) => c.kind === 'volt_pylon');
      if (existing.length > 0) return;
      const hp = Math.round(this.bossMaxHp * 0.07);
      this.thermalCores.push(
        { id: `pylon_1_${this.nextEventId++}`, x: -4.8, z: -1.5, hp, maxHp: hp, element: 'lightning', kind: 'volt_pylon', label: 'Trụ Tụ Điện I', charge: 0, maxCharge: 9.0 },
        { id: `pylon_2_${this.nextEventId++}`, x: 4.8, z: -1.5, hp, maxHp: hp, element: 'lightning', kind: 'volt_pylon', label: 'Trụ Tụ Điện II', charge: 0, maxCharge: 9.0 },
      );
      this.bossMechanicHint = 'Phá 2 Trụ Tụ Điện trước khi phóng sét toàn sân!';
      this.pushLog('VOLTARIS triệu hồi 2 Trụ Tụ Điện! Phá hủy trước khi tụ đầy điện áp!', '#fde047', true);
    } else if (kind === 'ice_wall') {
      if (this.thermalCores.some((c) => c.kind === 'ice_wall')) return;
      const hp = Math.round(this.bossMaxHp * 0.08);
      this.thermalCores.push({
        id: `ice_wall_${this.nextEventId++}`,
        x: this.bossX,
        z: this.bossZ + 2.2,
        hp,
        maxHp: hp,
        element: 'ice',
        kind: 'ice_wall',
        label: 'Tường Băng Phản Chiếu',
      });
      this.bossMechanicHint = 'Tường Băng Phản Chiếu: Dùng Hỏa/Thổ hoặc Phá Thế!';
      this.pushLog('GLACIERIS dựng Tường Băng Phản Chiếu! Dùng Hỏa/Thổ hoặc Phá Thế để đập vỡ!', '#67e8f9', true);
    } else if (kind === 'revival_seed') {
      if (this.thermalCores.some((c) => c.kind === 'revival_seed')) return;
      const hp = Math.round(this.bossMaxHp * 0.055);
      this.thermalCores.push(
        { id: `seed_1_${this.nextEventId++}`, x: -3.6, z: 0.8, hp, maxHp: hp, element: 'nature', kind: 'revival_seed', label: 'Hạt Hồi Sinh I', timer: 6.0, maxTimer: 6.0 },
        { id: `seed_2_${this.nextEventId++}`, x: 3.6, z: 0.8, hp, maxHp: hp, element: 'nature', kind: 'revival_seed', label: 'Hạt Hồi Sinh II', timer: 6.0, maxTimer: 6.0 },
      );
      this.bossMechanicHint = 'Diệt Hạt Hồi Sinh trong 6s tránh Boss hồi 12% HP!';
      this.pushLog('SYLVANUS gieo Hạt Giống Hồi Sinh! Tiêu diệt trong 6 giây!', '#4ade80', true);
    } else if (kind === 'safe_zone') {
      // Remove previous safe zones before spawning opposite safe zone
      this.thermalCores = this.thermalCores.filter((c) => c.kind !== 'safe_zone');
      const oppEl: ElementId = this.baseBoss.element === 'light' ? 'dark' : 'light';
      const angle = this.rng.range(0, Math.PI * 2);
      const sx = Math.cos(angle) * 4.4;
      const sz = Math.sin(angle) * 3.8 + 1.2;
      this.thermalCores.push({
        id: `safe_${this.nextEventId++}`,
        x: sx,
        z: sz,
        hp: 9999,
        maxHp: 9999,
        element: oppEl,
        kind: 'safe_zone',
        label: oppEl === 'light' ? 'Vùng An Toàn Quang Minh' : 'Vùng An Toàn Bóng Tối',
        timer: 3.2,
        maxTimer: 3.2,
        radius: 3.0,
        safeElement: oppEl,
      });
      this.bossMechanicHint = `Đứng vào ${oppEl === 'light' ? 'Vòng Sáng' : 'Vòng Tối'} để tránh Nhật Thực!`;
      this.pushLog(`Vùng An Toàn Đối Nghịch (${ELEMENTS[oppEl].name}) xuất hiện! Di chuyển vào vòng để tránh đòn!`, ELEMENTS[oppEl].colorHex, true);
    }
  }

  private updateDots(dt: number) {
    const nextDots: ActiveDot[] = [];
    for (const dot of this.bossDots) {
      dot.remaining -= dt;
      dot.tickAccum += dt;
      if (dot.tickAccum >= 1.0) {
        dot.tickAccum -= 1.0;
        if (this.bossHp > 0) {
          this.applyDamageToBoss(dot.dps, 'dot');
          if (dot.element === 'nature') this.applyAspectNatureHeal();
          if (dot.lifestealRatio && dot.lifestealRatio > 0) {
            this.playerHp = Math.min(this.playerMaxHp, this.playerHp + Math.round(dot.dps * dot.lifestealRatio));
          }
          this.emitVfx({
            type: 'spell_hit',
            element: dot.element,
            toX: this.bossX,
            toZ: this.bossZ,
            damage: dot.dps,
            colorHex: ELEMENTS[dot.element].colorHex,
          });
        }
      }
      if (dot.remaining > 0) nextDots.push(dot);
      else this.expireAspectSpore(dot, this.bossX, this.bossZ);
    }
    this.bossDots = nextDots;
  }

  private updateHazards(dt: number) {
    // Recompute active friendly field aura modifiers every tick
    this.fieldDmgReduction = 0;
    this.fieldDamageAmp = 0;
    this.fieldCritBonus = 0;
    this.fieldMoveSpeedBonus = 0;
    this.fieldCastSpeedBonus = 0;
    this.fieldInsideTailwind = false;
    this.fieldInsideSanctuary = false;
    this.fieldInsideFriendly = false;
    const labels: string[] = [];

    const FIELD_LABEL_MAP: Record<EnvironmentalFieldKind, string> = {
      lava: 'Trận Dung Nham',
      spring: 'Suối Linh Tuyền',
      frost: 'Lãnh Địa Băng Sương',
      totem: 'Lôi Trụ Dẫn Sét',
      tailwind: 'Vùng Thuận Phong',
      bulwark: 'Pháo Đài Thổ Thạch',
      briar: 'Rừng Gai Hút Máu',
      sanctuary: 'Thánh Địa Quang Minh',
      gravity: 'Vùng Trọng Lực Ám',
    };

    const next: HazardZone[] = [];
    for (const hz of this.hazards) {
      hz.remaining -= dt;
      if (hz.fieldReactionCooldown && hz.fieldReactionCooldown > 0) {
        hz.fieldReactionCooldown = Math.max(0, hz.fieldReactionCooldown - dt);
      }
      if (hz.mutation) {
        hz.mutation.remainingDuration -= dt;
        if (hz.mutation.remainingDuration <= 0) {
          hz.mutation = null;
          hz.empoweredFieldTag = undefined;
          if (hz.fieldReactionBaseDps !== undefined) {
            hz.dps = hz.fieldReactionBaseDps;
            hz.fieldReactionBaseDps = undefined;
          }
        }
      }

      if (hz.isPlayerOwned) {
        const distPlayer = Math.hypot(this.playerX - hz.x, this.playerZ - hz.z);
        const playerInside = distPlayer <= hz.radius + 0.4;

        // Show mutated field tag cleanly in activeFieldLabels when active!
        if (hz.empoweredFieldTag) {
          labels.push(`✦ ${hz.empoweredFieldTag}`);
        }

        // 1. Friendly Environmental Zone effects on Player
        if (hz.friendly && playerInside) {
          this.fieldInsideFriendly = true;
          if (hz.fieldKind && !hz.empoweredFieldTag) labels.push(FIELD_LABEL_MAP[hz.fieldKind]);
          if (hz.healPerSec) {
            const healMult = 1 + (this.stats.healPowerBonus ?? 0);
            this.playerHp = Math.min(this.playerMaxHp, this.playerHp + hz.healPerSec * healMult * dt);
          }
          if (hz.manaPerSec) {
            this.playerMana = Math.min(this.playerMaxMana, this.playerMana + hz.manaPerSec * dt);
          }
          if (hz.shieldPerSec) {
            const shieldMult = hz.fieldKind === 'bulwark' && this.hasKeystone('earth_bastion_regen') ? 2.0 : 1.0;
            this.playerShield = Math.min(this.getShieldCap(), this.playerShield + hz.shieldPerSec * shieldMult * dt);
          }
          if (hz.ultPerSec) {
            const ultMult = hz.fieldKind === 'sanctuary' && this.hasKeystone('light_sanctuary_ult') ? 2.0 : 1.0;
            this.addUltimateCharge(hz.ultPerSec * ultMult * dt);
          }
          if (hz.dmgReduction) {
            this.fieldDmgReduction = Math.min(0.55, this.fieldDmgReduction + hz.dmgReduction);
          }
          if (hz.fieldKind === 'sanctuary') {
            this.fieldInsideSanctuary = true;
            if (this.hasKeystone('light_sanctuary_ult')) {
              this.fieldDmgReduction = Math.min(0.6, this.fieldDmgReduction + 0.2);
            }
          }
          if (hz.fieldKind === 'tailwind') {
            this.fieldInsideTailwind = true;
          }
          if (hz.damageAmp) this.fieldDamageAmp += hz.damageAmp;
          if (hz.critBonus) this.fieldCritBonus += hz.critBonus;
          if (hz.moveSpeedBonus) this.fieldMoveSpeedBonus += hz.moveSpeedBonus;
          if (hz.castSpeedBonus) this.fieldCastSpeedBonus += hz.castSpeedBonus;
        }

        // Nature Primal Life bonus mana while standing near Briar field
        if (hz.fieldKind === 'briar' && playerInside && this.hasKeystone('nature_primal_life')) {
          this.playerMana = Math.min(this.playerMaxMana, this.playerMana + 6 * dt);
          labels.push('Sinh Mệnh Nguyên Sơ');
        }

        // 2. Hostile Player Environmental Zone effects on Enemies / Boss
        if (!hz.friendly || hz.mutation?.mutationId === 'electrified_pool') {
          // Lightning Totem periodic zap
          if (hz.totemZapInterval && hz.totemZapInterval > 0) {
            hz.totemZapTimer = (hz.totemZapTimer ?? hz.totemZapInterval) - dt;
            if (hz.totemZapTimer <= 0) {
              hz.totemZapTimer = hz.totemZapInterval;
              const zapDmg = Math.max(15, Math.round(hz.dps * hz.totemZapInterval * (1 + this.getTowerBoonValue('field_reaction_amp'))));
              if (this.isDungeonMode()) {
                const target = this.dungeonEnemies.find(
                  (e) => e.isAlive && Math.hypot(e.x - hz.x, e.z - hz.z) <= hz.radius + e.radius + 1.2,
                );
                if (target) {
                  this.damageDungeonEnemy(target, zapDmg);
                  const ar = applyElementalAura(target.auras, 'lightning', 1, target.icd);
                  target.auras = ar.updatedAuras;
                  this.emitVfx({
                    type: 'spell_hit',
                    element: 'lightning',
                    fromX: hz.x,
                    fromZ: hz.z,
                    toX: target.x,
                    toZ: target.z,
                    damage: zapDmg,
                    colorHex: '#c084fc',
                  });
                }
              } else if (this.bossHp > 0 && Math.hypot(this.bossX - hz.x, this.bossZ - hz.z) <= hz.radius + 2.5) {
                this.applyDamageToBoss(zapDmg, 'field');
                this.emitVfx({
                  type: 'spell_hit',
                  element: 'lightning',
                  fromX: hz.x,
                  fromZ: hz.z,
                  toX: this.bossX,
                  toZ: this.bossZ,
                  damage: zapDmg,
                  colorHex: '#c084fc',
                });
              }
            }
          }

          if (this.isDungeonMode()) {
            const pullBoost = hz.fieldKind === 'gravity' && this.hasKeystone('dark_void_sovereign') ? 1.45 : 1.0;
            for (const e of this.dungeonEnemies) {
              if (!e.isAlive) continue;
              const dx = hz.x - e.x;
              const dz = hz.z - e.z;
              const dist = Math.hypot(dx, dz);
              if (dist <= hz.radius + e.radius) {
                if (hz.dps > 0 && !hz.totemZapInterval) {
                  const rawTickDamage = hz.dps * dt * (1 + this.getTowerBoonValue('field_reaction_amp'));
                  const tickDmg = hz.hazardKind === 'molten_trail' ? rawTickDamage : Math.max(1, Math.round(rawTickDamage));
                  this.damageDungeonEnemy(e, tickDmg, 'field');
                  if (hz.element === 'nature') this.applyAspectNatureHeal();
                  hz.accumulatedDamage = (hz.accumulatedDamage ?? 0) + tickDmg;
                  if (hz.lifestealRatio && hz.lifestealRatio > 0) {
                    this.playerHp = Math.min(this.playerMaxHp, this.playerHp + tickDmg * hz.lifestealRatio);
                  }
                }
                if (hz.slowRatio) {
                  e.slowRatio = Math.max(e.slowRatio, hz.slowRatio);
                  e.slowTimer = Math.max(e.slowTimer, 0.6);
                }
                if (hz.armorShred) {
                  e.armorShred = Math.max(e.armorShred, hz.armorShred);
                  e.armorShredTimer = Math.max(e.armorShredTimer, 1.0);
                }
                if (hz.enemyDamageReduction) {
                  e.dmgReduction = Math.max(e.dmgReduction, hz.enemyDamageReduction);
                  e.dmgReductionTimer = Math.max(e.dmgReductionTimer, 1.0);
                }
                if (hz.fieldKind === 'frost' && this.hasKeystone('ice_permafrost')) {
                  e.frostTime += dt;
                  if (e.frostTime >= 2.5) {
                    e.frostTime = 0;
                    e.stunned = Math.max(e.stunned, 1.6);
                  }
                }
                if (hz.pullStrength && dist > 0.45 && this.dungeonLayout) {
                  const pull = Math.min(dist - 0.35, hz.pullStrength * pullBoost * dt);
                  const res = resolveDungeonCollision(
                    e.x + (dx / dist) * pull,
                    e.z + (dz / dist) * pull,
                    e.x,
                    e.z,
                    e.radius * 0.8,
                    this.dungeonLayout,
                  );
                  e.x = res.x;
                  e.z = res.z;
                }
              }
            }
          } else {
            const d = Math.hypot(this.bossX - hz.x, this.bossZ - hz.z);
            if (d <= hz.radius + 1.8 && this.bossHp > 0) {
              if (hz.dps > 0 && !hz.totemZapInterval) {
                const rawTickDamage = hz.dps * dt * (1 + this.getTowerBoonValue('field_reaction_amp'));
                const tickDmg = hz.hazardKind === 'molten_trail' ? rawTickDamage : Math.max(1, Math.round(rawTickDamage));
                this.applyDamageToBoss(tickDmg, 'field');
                if (hz.element === 'nature') this.applyAspectNatureHeal();
                hz.accumulatedDamage = (hz.accumulatedDamage ?? 0) + tickDmg;
                if (hz.lifestealRatio && hz.lifestealRatio > 0) {
                  this.playerHp = Math.min(this.playerMaxHp, this.playerHp + tickDmg * hz.lifestealRatio);
                }
              }
              if (hz.slowRatio) {
                this.bossSlowRatio = Math.max(this.bossSlowRatio, hz.slowRatio);
                this.bossSlowTimer = Math.max(this.bossSlowTimer, 0.6);
              }
              if (hz.armorShred) {
                this.bossArmorShred = Math.max(this.bossArmorShred, hz.armorShred);
                this.bossArmorShredTimer = Math.max(this.bossArmorShredTimer, 1.0);
              }
              if (hz.enemyDamageReduction) {
                this.bossDmgReduction = Math.max(this.bossDmgReduction, hz.enemyDamageReduction);
                this.bossDmgReductionTimer = Math.max(this.bossDmgReductionTimer, 1.0);
              }
              if (hz.pullStrength && d > 0.45 && (hz.mutation?.mutationId === 'fire_whirl' || hz.mutation?.mutationId === 'thorn_vortex')) {
                const step = Math.min(d - 0.35, hz.pullStrength * dt) / d;
                this.bossX += (hz.x - this.bossX) * step;
                this.bossZ += (hz.z - this.bossZ) * step;
              }
              if (hz.fieldKind === 'frost' && this.hasKeystone('ice_permafrost')) {
                this.bossFrostTime += dt;
                if (this.bossFrostTime >= 2.5) {
                  this.bossFrostTime = 0;
                  this.bossStunned = Math.max(this.bossStunned, 1.6);
                }
              }
            }
          }
        }
      } else {
        const d = Math.hypot(this.playerX - hz.x, this.playerZ - hz.z);
        if (hz.hazardKind !== 'teleporter_warn' && hz.dps > 0 && d <= hz.radius && this.playerInvuln <= 0) {
          this.applyDamageToPlayer(hz.dps * dt, hz.element);
        }
      }

      if (hz.remaining > 0) {
        next.push(hz);
      } else if (!hz.isPlayerOwned && hz.hazardKind === 'death_bomb' && hz.explodeDamage) {
        // Molten Trail 1.8s delayed death explosion detonation!
        const d = Math.hypot(this.playerX - hz.x, this.playerZ - hz.z);
        this.emitVfx({
          type: 'boss_hit',
          element: hz.element,
          toX: hz.x,
          toZ: hz.z,
          damage: d <= hz.radius ? hz.explodeDamage : 0,
          label: hz.id.startsWith('hz_arcane_storm_') ? 'BÃO NGUYÊN TỐ!' : 'NỔ HỎA TÍCH!',
          colorHex: ELEMENTS[hz.element].colorHex,
        });
        if (d <= hz.radius) {
          if (this.playerInvuln > 0) {
            this.registerPerfectDodge(8);
          } else {
            this.applyDamageToPlayer(hz.explodeDamage, hz.element);
          }
        }
      } else if (
        hz.isPlayerOwned &&
        hz.fieldKind === 'gravity' &&
        this.hasKeystone('dark_void_sovereign') &&
        (hz.accumulatedDamage ?? 0) > 0
      ) {
        const explodeDmg = Math.max(40, Math.round((hz.accumulatedDamage ?? 0) * 0.5));
        if (this.isDungeonMode()) {
          for (const e of this.dungeonEnemies) {
            if (e.isAlive && Math.hypot(e.x - hz.x, e.z - hz.z) <= hz.radius + e.radius + 1.2) {
              this.damageDungeonEnemy(e, explodeDmg);
            }
          }
        } else if (this.bossHp > 0) {
          this.applyDamageToBoss(explodeDmg, 'field');
        }
        this.emitVfx({
          type: 'reaction',
          element: 'dark',
          toX: hz.x,
          toZ: hz.z,
          damage: explodeDmg,
          label: 'SỤP ĐỔ HƯ KHÔNG!',
          colorHex: '#a78bfa',
        });
      }
    }
    this.hazards = next;
    this.activeFieldLabels = Array.from(new Set(labels));
  }

  private updateBossAi(dt: number) {
    // Tick Boss Mechanic Constructs (Voltaris Pylons, Sylvanus Revival Seeds, Solaris/Umbrax Safe Zones)
    this.tickBossConstructs(dt);

    // Chaos Prime periodic seeded element phase rotation
    if (this.baseBoss.id === 'boss_chaos_prime') {
      this.chaosShiftTimer -= dt;
      if (this.chaosShiftTimer <= 0) {
        this.chaosShiftTimer = 18.0;
        const currIdx = this.bossChaosPhaseElement ? this.chaosPhases.indexOf(this.bossChaosPhaseElement) : 0;
        const nextEl = this.chaosPhases[(currIdx + 1) % this.chaosPhases.length];
        this.bossChaosPhaseElement = nextEl;
        this.bossMechanicHint = `Hỗn Nguyên: Pha ${ELEMENTS[nextEl].name} (Khắc chế Tam Nguyên Tố)`;
        this.pushLog(`CHAOS PRIME xoay pha nguyên tố sang [${ELEMENTS[nextEl].name}]!`, ELEMENTS[nextEl].colorHex);
      }
    }

    const phase = this.baseBoss.phases[this.bossPhaseIndex] ?? this.baseBoss.phases[0];
    const speedFactor = 1 - this.bossSlowRatio * 0.45;
    const isEnraged = this.elapsedTime >= this.baseBoss.enrageTime;
    const enrageMult = isEnraged ? 1.65 : 1.0;

    // A queued phase counter has priority. Keep enough time for the dodge cooldown before the enrage impact.
    if (this.pendingPhaseCounter && !this.bossTelegraph?.committed) {
      this.pendingPhaseCounter = false;
      this.nextEnragePulseAt = Math.max(this.nextEnragePulseAt, this.elapsedTime + 2.65);
      this.bossAttackSequence++;
      this.bossTelegraph = {
        id: `tg_phase_${this.nextEventId++}`,
        type: 'arena_pulse',
        x: this.playerX,
        z: this.playerZ,
        radius: 4.6,
        elapsed: 0,
        duration: 1.15,
        damage: Math.round(this.baseBoss.attack * phase.damageMult * 1.05),
        element: this.bossChaosPhaseElement ?? this.baseBoss.element,
        label: 'Xung Chấn Chuyển Pha · Ra khỏi vòng!',
        interruptible: false,
        committed: true,
      };
    } else if (this.isArenaBossFight() && this.baseBoss.recommendedLevel >= 16 && isEnraged &&
        this.elapsedTime >= this.nextEnragePulseAt && !this.bossTelegraph?.committed) {
      this.nextEnragePulseAt = this.elapsedTime + 6;
      this.bossAttackSequence++;
      this.bossTelegraph = {
        id: `tg_enrage_${this.nextEventId++}`,
        type: 'arena_pulse',
        x: 0,
        z: 0,
        radius: ARENA_RADIUS,
        elapsed: 0,
        duration: 1.25,
        damage: Math.round(this.baseBoss.attack * phase.damageMult * (this.baseBoss.enragePulseDamageMult ?? 1.8)),
        element: this.bossChaosPhaseElement ?? this.baseBoss.element,
        label: 'Cuồng Nộ Toàn Sân · Né đúng nhịp!',
        interruptible: false,
        committed: true,
        requiresTimedDodge: true,
      };
    }

    if (this.bossTelegraph?.committed) {
      this.bossTelegraph.elapsed += dt;
      if (this.bossTelegraph.elapsed >= this.bossTelegraph.duration) {
        const telegraph = this.bossTelegraph;
        this.bossTelegraph = null;
        this.resolveBossTelegraph(telegraph);
      }
      return;
    }

    if (this.bossStunned > 0 || this.bossPosture.staggered) return;

    // Periodic unique mechanic trigger for Guardians with signature arena mechanics
    this.bossMechanicTimer -= dt;
    if (this.bossMechanicTimer <= 0) {
      this.bossMechanicTimer = 15.0;
      if (this.baseBoss.id === 'boss_voltaris') {
        this.spawnBossMechanicConstruct('volt_pylon');
      } else if (this.baseBoss.id === 'boss_glacieris') {
        this.spawnBossMechanicConstruct('ice_wall');
      } else if (this.baseBoss.id === 'boss_sylvanus') {
        this.spawnBossMechanicConstruct('revival_seed');
      } else if (this.baseBoss.id === 'boss_solaris' || this.baseBoss.id === 'boss_umbrax') {
        this.spawnBossMechanicConstruct('safe_zone');
      }
    }

    // Gentle boss arena presence (subtle drift around -4.2 Z)
    this.bossX = Math.sin(this.elapsedTime * 0.45 * this.riftSpeedMultiplier()) * 1.4;

    // Active telegraph countdown
    if (this.bossTelegraph) {
      this.bossTelegraph.elapsed += dt * speedFactor;
      if (this.bossTelegraph.elapsed >= this.bossTelegraph.duration) {
        const tg = this.bossTelegraph;
        this.bossTelegraph = null;
        this.resolveBossTelegraph(tg);
      }
      return;
    }

    this.bossAttackTimer -= dt * speedFactor;
    if (this.bossAttackTimer <= 0) {
      this.bossAttackTimer = phase.attackInterval * (isEnraged ? 0.78 : 1.0);
      this.startBossSkill(phase.damageMult * this.getDifficultyAtkMult() * enrageMult);
    }
  }

  private tickBossConstructs(dt: number) {
    if (this.thermalCores.length === 0) return;
    const surviving: ThermalCoreEntity[] = [];
    for (const c of this.thermalCores) {
      if (c.kind === 'volt_pylon') {
        c.charge = (c.charge ?? 0) + dt;
        const maxCharge = c.maxCharge ?? 9.0;
        if (c.charge >= maxCharge) {
          c.charge = 0;
          const shockDmg = Math.round(this.baseBoss.attack * 1.15);
          this.emitVfx({
            type: 'boss_hit',
            element: 'lightning',
            toX: this.playerX,
            toZ: this.playerZ,
            damage: shockDmg,
            label: 'SÉT QUÁ ÁP TRỤ ĐIỆN!',
            colorHex: '#fde047',
          });
          if (this.playerInvuln > 0) {
            this.registerPerfectDodge(10);
          } else {
            this.applyDamageToPlayer(shockDmg, 'lightning');
          }
          this.pushLog(`${c.label ?? 'Trụ Tụ Điện'} tích đầy và phóng sét toàn đấu trường!`, '#fde047', true);
        }
        surviving.push(c);
      } else if (c.kind === 'revival_seed') {
        c.timer = (c.timer ?? 6.0) - dt;
        if (c.timer <= 0) {
          const heal = Math.round(this.bossMaxHp * 0.12);
          this.bossHp = Math.min(this.bossMaxHp, this.bossHp + heal);
          this.emitVfx({
            type: 'phase_shift',
            element: 'nature',
            toX: this.bossX,
            toZ: this.bossZ,
            label: `HẠT NỞ HOA +${heal} HP`,
            colorHex: '#4ade80',
          });
          this.pushLog(`${c.label ?? 'Hạt Hồi Sinh'} nở hoa hồi ${heal} HP cho ${this.baseBoss.name}!`, '#4ade80', true);
        } else {
          surviving.push(c);
        }
      } else if (c.kind === 'safe_zone') {
        c.timer = (c.timer ?? 3.2) - dt;
        if (c.timer > 0) surviving.push(c);
      } else {
        surviving.push(c);
      }
    }
    this.thermalCores = surviving;
  }

  private startBossSkill(dmgMult: number) {
    this.bossAttackSequence++;
    const roll = this.rng.next();
    const atk = this.baseBoss.attack * dmgMult * this.riftAttackMultiplier();
    const el = this.bossChaosPhaseElement ?? this.baseBoss.element;

    if (roll < 0.45) {
      // Targeted ground slam telegraph under player
      this.bossTelegraph = {
        id: `tg_${this.nextEventId++}`,
        type: 'circle',
        x: this.playerX,
        z: this.playerZ,
        radius: 2.8,
        elapsed: 0,
        duration: 1.05,
        damage: Math.round(atk * 1.15),
        element: el,
        label: 'Oanh Kích Nguyên Tố',
        interruptible: false,
      };
    } else if (roll < 0.8) {
      // Interruptible Heavy Area Skill
      this.bossTelegraph = {
        id: `tg_${this.nextEventId++}`,
        type: 'ring',
        x: this.playerX * 0.65,
        z: this.playerZ * 0.65,
        radius: 3.9,
        elapsed: 0,
        duration: 1.45,
        damage: Math.round(atk * 1.55),
        element: el,
        label: 'Bùng Nổ Diện Rộng (Có thể ngắt!)',
        interruptible: true,
      };
    } else {
      // Arena Pulse + Opposite Safe Zone for Solaris/Umbrax
      if (this.baseBoss.id === 'boss_solaris' || this.baseBoss.id === 'boss_umbrax') {
        this.spawnBossMechanicConstruct('safe_zone');
      }
      this.bossTelegraph = {
        id: `tg_${this.nextEventId++}`,
        type: 'arena_pulse',
        x: this.bossX,
        z: this.bossZ,
        radius: this.baseBoss.id === 'boss_solaris' || this.baseBoss.id === 'boss_umbrax' ? 11.5 : 5.5,
        elapsed: 0,
        duration: 1.45,
        damage: Math.round(atk * 1.25),
        element: el,
        label:
          this.baseBoss.id === 'boss_solaris' || this.baseBoss.id === 'boss_umbrax'
            ? 'Nhật Thực Toàn Sân (Vào Vùng An Toàn!)'
            : 'Xung Kích Lãnh Địa',
        interruptible: true,
      };
    }
  }

  private resolveBossTelegraph(
    tg: BossTelegraph,
    sourceEnemy?: DungeonEnemyRuntime,
  ) {
    // Check Opposite Safe Zone protection (Solaris / Umbrax)
    const inSafeZone = !tg.committed && this.thermalCores.some(
      (c) => c.kind === 'safe_zone' && Math.hypot(this.playerX - c.x, this.playerZ - c.z) <= (c.radius ?? 3.0),
    );
    const dist = Math.hypot(this.playerX - tg.x, this.playerZ - tg.z);
    const hit = !inSafeZone && dist <= tg.radius;
    const invulnerable = this.playerInvuln > 0;

    this.emitVfx({
      type: 'boss_hit',
      element: tg.element,
      toX: tg.x,
      toZ: tg.z,
      damage: hit && !invulnerable ? tg.damage : 0,
      colorHex: ELEMENTS[tg.element].colorHex,
      label: hit ? undefined : inSafeZone ? 'AN TOÀN TRONG VÒNG!' : 'NÉ THÀNH CÔNG!',
    });

    if (hit) {
      if (invulnerable) {
        this.registerPerfectDodge(10);
      } else {
        this.applyDamageToPlayer(tg.damage, tg.element, sourceEnemy);
        // Vampiric Pulse Elite Affix: heals 8% max HP when telegraph hits Mage
        if (sourceEnemy && sourceEnemy.isAlive && sourceEnemy.affixes.includes('vampiric_pulse')) {
          const heal = Math.round(sourceEnemy.maxHp * 0.08);
          sourceEnemy.hp = Math.min(sourceEnemy.maxHp, sourceEnemy.hp + heal);
          this.pushLog(`${sourceEnemy.name} (Hút Sinh Lực) hồi ${heal} HP!`, '#f43f5e');
        }
      }
    }

    // Spawn lingering hazard zone on Lava / Poison / Arena Pulse skills
    const phase = this.baseBoss.phases[this.bossPhaseIndex] ?? this.baseBoss.phases[0];
    if (
      !sourceEnemy && !tg.committed &&
      (phase.specialMechanic === 'lava_zones' || phase.specialMechanic === 'poison_spores' || tg.type === 'arena_pulse') &&
      this.hazards.filter((h) => !h.isPlayerOwned).length < 3
    ) {
      this.hazards.push({
        id: `hz_b_${this.nextEventId++}`,
        x: tg.x,
        z: tg.z,
        radius: 2.2,
        remaining: 6.0,
        maxDuration: 6.0,
        element: tg.element,
        dps: Math.round(this.baseBoss.attack * 0.25),
        isPlayerOwned: false,
      });
    }
  }

  private registerPerfectDodge(ultBonus: number) {
    if (this.perfectDodgeAwardedThisDash ||
        (this.isArenaBossFight() && this.elapsedTime >= this.dodgeInvulnerableUntil)) return;
    this.perfectDodgeAwardedThisDash = true;
    this.perfectDodgeCount += 1;
    this.perfectDodgeCounterTimer = 3.5; // Next spell deals +50% Posture damage!
    this.progression?.slotRunes.forEach((rune, slot) => {
      if (rune === 'rune_counter') this.progressionCounterSlots.add(slot);
    });
    if (this.hasAspect('wind_dodge_cdr')) this.adjustCooldowns(1.5, 'wind');
    if (this.activeAscension === 'battlemage') {
      this.addOrRefreshBuff({ id: 'ascension_battlemage_crit', name: 'Chiến Pháp Phản Công',
        element: 'earth', remaining: 4, maxDuration: 4, critRateBonus: 0.25 });
    }
    this.addUltimateCharge(ultBonus);

    if (this.hasKeystone('lightning_overcharge')) {
      this.lightningOvercharged = true;
      this.addOrRefreshBuff({
        id: 'keystone_lightning_overcharge',
        name: 'Quá Tải Sấm Sét',
        element: 'lightning',
        remaining: 6.0,
        maxDuration: 6.0,
        critRateBonus: 0.15,
      });
    }

    // Unique Power: Thunder Stride (Lôi Bộ Trừng Phạt — Perfect Dodge strikes nearest foe with Lightning smite + reaction, ICD 2.0s)
    if (this.canProcUnique('thunder_stride')) {
      this.markUniqueProc('thunder_stride', 2.0);
      const smiteDmg = Math.max(25, Math.round(this.stats.spellPower * 1.45 * (1 + (this.stats.elementDamage.lightning ?? 0))));
      if (this.isDungeonMode()) {
        let nearest: DungeonEnemyRuntime | null = null;
        let bestDist = Infinity;
        for (const e of this.dungeonEnemies) {
          if (!e.isAlive) continue;
          const d = Math.hypot(e.x - this.playerX, e.z - this.playerZ);
          if (d < bestDist) {
            bestDist = d;
            nearest = e;
          }
        }
        if (nearest) {
          const ar = applyElementalAura(nearest.auras, 'lightning', 1, nearest.icd, this.stats.auraDurationBonus ?? 0);
          nearest.auras = ar.updatedAuras;
          nearest.icd = ar.internalCooldown;
          this.damageDungeonEnemy(nearest, smiteDmg);
          if (ar.reaction) {
            this.applyDungeonReactionEffects(nearest, ar.reaction, smiteDmg);
          }
          this.emitVfx({
            type: 'spell_hit',
            element: 'lightning',
            fromX: this.playerX,
            fromZ: this.playerZ,
            toX: nearest.x,
            toZ: nearest.z,
            damage: smiteDmg,
            label: 'LÔI BỘ TRỪNG PHẠT!',
            colorHex: '#a78bfa',
          });
          this.pushLog(`✦ Lôi Bộ Trừng Phạt giáng sét vào ${nearest.name} (${smiteDmg} ST)!`, '#a78bfa', true);
        }
      } else if (this.bossHp > 0) {
        const ar = applyElementalAura(this.bossAuras, 'lightning', 1, this.bossIcd, this.stats.auraDurationBonus ?? 0);
        this.bossAuras = ar.updatedAuras;
        this.bossIcd = ar.internalCooldown;
        this.applyDamageToBoss(smiteDmg);
        if (ar.reaction) {
          this.applyReactionEffects(ar.reaction, smiteDmg);
        }
        this.emitVfx({
          type: 'spell_hit',
          element: 'lightning',
          fromX: this.playerX,
          fromZ: this.playerZ,
          toX: this.bossX,
          toZ: this.bossZ,
          damage: smiteDmg,
          label: 'LÔI BỘ TRỪNG PHẠT!',
          colorHex: '#a78bfa',
        });
        this.pushLog(`✦ Lôi Bộ Trừng Phạt giáng sét vào ${this.baseBoss.name} (${smiteDmg} ST)!`, '#a78bfa', true);
      }
    }

    this.pushLog(`Né đòn hoàn hảo! +${ultBonus} Năng lượng Tuyệt Kỹ.`, '#6ee7b7');
    this.emitVfx({
      type: 'perfect_dodge',
      element: 'wind',
      fromX: this.playerX,
      fromZ: this.playerZ,
      toX: this.playerX,
      toZ: this.playerZ,
      label: `NÉ HOÀN HẢO! +${ultBonus} NỘ`,
      colorHex: '#34d399',
    });
  }

  private applyDamageToPlayer(amount: number, element: ElementId, sourceEnemy?: DungeonEnemyRuntime) {
    // Apply friendly field damage reduction + boss weakening debuffs (water_abyss_suppress, blind, bossDmgReduction)
    let mult = 1 - this.fieldDmgReduction;
    const sourceAuras = sourceEnemy?.auras ?? (this.isDungeonMode() ? [] : this.bossAuras);
    if (this.hasAspect('dark_curse_weaken') && sourceAuras.some((aura) => aura.element === 'dark')) mult *= 0.85;
    if (!this.isDungeonMode()) {
      mult *= 1 - this.bossDmgReduction;
      if (this.bossBlindTimer > 0) mult *= 0.6;
      if (this.bossAuras.some((a) => a.element === 'water') && this.hasKeystone('water_abyss_suppress')) {
        mult *= 0.82;
      }
    }

    if (this.activeRiftModifiers.includes('rift_eternal_rain') && this.playerRiftAuras.length > 0) {
      const aura = applyElementalAura(this.playerRiftAuras, element, 1, this.playerRiftAuraIcd);
      this.playerRiftAuras = aura.updatedAuras;
      this.playerRiftAuraIcd = aura.internalCooldown;
      if (aura.reaction) {
        mult *= aura.reaction.multiplier;
        this.emitVfx({
          type: 'reaction',
          element,
          toX: this.playerX,
          toZ: this.playerZ,
          label: aura.reaction.name,
          colorHex: aura.reaction.colorHex,
        });
      }
    }
    const riftMult = this.activeRiftModifiers.includes('rift_overcharge') ? 1.4 : 1;
    const dmg = Math.max(1, Math.round(amount * Math.max(0.25, mult) * riftMult));
    this.damageTaken += dmg;
    const hadShield = this.playerShield > 0;
    let remaining = dmg;
    if (this.playerShield > 0) {
      const absorbed = Math.min(this.playerShield, remaining);
      this.playerShield -= absorbed;
      remaining -= absorbed;
    }

    if (hadShield && this.hasAspect('earth_shield_thorns')) {
      const reflected = Math.round(dmg * 0.3);
      if (reflected > 0 && (sourceEnemy?.isAlive || (!this.isDungeonMode() && this.bossHp > 0))) {
        if (sourceEnemy) this.damageDungeonEnemy(sourceEnemy, reflected);
        else this.applyDamageToBoss(reflected);
        this.emitVfx({ type: 'spell_hit', element: 'earth', fromX: this.playerX, fromZ: this.playerZ,
          toX: sourceEnemy?.x ?? this.bossX, toZ: sourceEnemy?.z ?? this.bossZ, damage: reflected,
          label: 'THẠCH GIÁP PHẢN CHẤN' });
      }
    }

    // Unique Power: Phoenix Ember (Tro Tàn Phượng Hoàng — when Shield breaks to 0 -> knockback shockwave + +20% Cast Speed 4s, ICD 12s)
    if (hadShield && this.playerShield <= 0 && this.canProcUnique('phoenix_ember')) {
      this.markUniqueProc('phoenix_ember', 12.0);
      this.addOrRefreshBuff({
        id: 'unique_phoenix_ember',
        name: 'Tro Tàn Phượng Hoàng',
        element: 'fire',
        remaining: 4.0,
        maxDuration: 4.0,
        castSpeedBonus: 0.2,
      });
      if (this.isDungeonMode() && this.dungeonLayout) {
        for (const e of this.dungeonEnemies) {
          if (!e.isAlive) continue;
          const dx = e.x - this.playerX;
          const dz = e.z - this.playerZ;
          const d = Math.hypot(dx, dz);
          if (d <= 5.5 + e.radius && d > 0.05) {
            const res = resolveDungeonCollision(
              e.x + (dx / d) * 3.0,
              e.z + (dz / d) * 3.0,
              e.x,
              e.z,
              e.radius * 0.8,
              this.dungeonLayout,
            );
            e.x = res.x;
            e.z = res.z;
          }
        }
      } else if (this.bossHp > 0) {
        this.bossStunned = Math.max(this.bossStunned, 0.6);
      }
      this.emitVfx({
        type: 'reaction',
        element: 'fire',
        toX: this.playerX,
        toZ: this.playerZ,
        label: 'TRO TÀN PHƯỢNG HOÀNG! +20% TỐC NIỆM',
        colorHex: '#f97316',
      });
      this.pushLog('✦ Tro Tàn Phượng Hoàng bùng nổ đẩy lùi địch & tăng +20% Tốc Niệm (4s)!', '#f97316', true);
    }

    // Earth Thorns Quake keystone: taking a hit while shielded deals AoE Earth thorns + 15% shred!
    if (hadShield && this.hasKeystone('earth_thorns_quake')) {
      const thornsDmg = Math.max(20, Math.round(this.stats.spellPower * 0.85));
      if (this.isDungeonMode()) {
        for (const e of this.dungeonEnemies) {
          if (e.isAlive && Math.hypot(e.x - this.playerX, e.z - this.playerZ) <= 5.5 + e.radius) {
            e.armorShred = Math.max(e.armorShred, 0.15);
            e.armorShredTimer = Math.max(e.armorShredTimer, 4.0);
            this.damageDungeonEnemy(e, thornsDmg);
          }
        }
      } else if (this.bossHp > 0) {
        this.bossArmorShred = Math.max(this.bossArmorShred, 0.15);
        this.bossArmorShredTimer = Math.max(this.bossArmorShredTimer, 4.0);
        this.applyDamageToBoss(thornsDmg);
      }
      this.emitVfx({
        type: 'spell_hit',
        element: 'earth',
        toX: this.playerX,
        toZ: this.playerZ,
        damage: thornsDmg,
        label: 'PHẢN CHẤN ĐỊA!',
        colorHex: '#f59e0b',
      });
    }

    if (remaining > 0) {
      if (element === 'ice' && this.progression) this.playerSlowTimer = Math.max(this.playerSlowTimer, 1.25);
      this.playerHp = Math.max(0, this.playerHp - remaining);
      this.emitVfx({
        type: 'player_hurt',
        element,
        toX: this.playerX,
        toZ: this.playerZ,
        damage: remaining,
        colorHex: '#fb7185',
      });

      // Light Immortal Aegis keystone: below 30% HP -> emergency 35% shield + AoE stun (25s CD)
      if (
        this.playerHp > 0 &&
        this.playerHp / this.playerMaxHp < 0.3 &&
        this.lightImmortalCd <= 0 &&
        this.hasKeystone('light_immortal_aegis')
      ) {
        this.lightImmortalCd = 25;
        const emergencyShield = Math.round(this.playerMaxHp * 0.35 * this.getProgressionShieldPower());
        this.playerShield = Math.min(this.getShieldCap(), this.playerShield + emergencyShield);
        if (this.isDungeonMode()) {
          for (const e of this.dungeonEnemies) {
            if (e.isAlive && Math.hypot(e.x - this.playerX, e.z - this.playerZ) <= 6.5) {
              e.stunned = Math.max(e.stunned, 1.5);
            }
          }
        } else {
          this.bossStunned = Math.max(this.bossStunned, 1.5);
        }
        this.emitVfx({
          type: 'phase_shift',
          element: 'light',
          toX: this.playerX,
          toZ: this.playerZ,
          label: 'QUANG GIÁP BẤT TỬ!',
          colorHex: '#fde047',
        });
        this.pushLog('★ Quang Giáp Bất Tử kích hoạt! Tạo khiên 35% HP & làm choáng kẻ địch!', '#fde047', true);
      }
    }
  }

  /**
   * Auto Battle AI supporting all 5 GDD 2.0 Strategies:
   * - max_dps: highest baseDamage/castTime ready spell
   * - reaction_first: prefers spells whose element triggers a Dual or Tri-Elemental reaction with current Boss auras
   * - mana_efficient: favors low mana cost / high dmg-per-mana, channels when low
   * - survival: prioritizes shield/heal spells when HP < 75% or shield low
   * - boss_break: prioritizes high breakPower spells, especially during Boss telegraphs
   */
  private runAutoBattleAi() {
    const activeDungeonTarget = this.isDungeonMode() ? this.getActiveDungeonTarget() : null;
    if (this.isDungeonMode()) {
      if (!activeDungeonTarget || !this.dungeonLayout ||
          Math.hypot(activeDungeonTarget.x - this.playerX, activeDungeonTarget.z - this.playerZ) > 13.5 ||
          !isDungeonPathClear(this.playerX, this.playerZ, activeDungeonTarget.x, activeDungeonTarget.z, 0, this.dungeonLayout)) {
        return;
      }
    }
    if (this.isArenaBossFight() && this.strategy === 'survival' && this.bossTelegraph &&
        isTimedDodgeInTelegraph(this.playerX, this.playerZ, this.bossTelegraph)) return;

    const activePosture = this.isDungeonMode() ? activeDungeonTarget?.posture : this.bossPosture;
    const targetHpRatio = this.isDungeonMode()
      ? (activeDungeonTarget?.hp ?? 1) / Math.max(1, activeDungeonTarget?.maxHp ?? 1)
      : this.bossHp / Math.max(1, this.bossMaxHp);

    // boss_break strategy: hold Ultimate until target is STAGGERED (for PUNISH BURST) unless target is below 18% HP!
    if (this.playerUltimate >= 100) {
      const shouldHoldUlt =
        this.strategy === 'boss_break' &&
        Boolean(activePosture) &&
        !activePosture!.staggered &&
        targetHpRatio > 0.18;
      if (!shouldHoldUlt) {
        this.triggerUltimate();
        return;
      }
    }

    const readySlots: { idx: number; spell: SpellDef; score: number }[] = [];
    const activeSlotCount = Math.min(this.equippedSpells.length, this.unlockedSpellSlots);
    const activeTelegraph = this.isDungeonMode() ? activeDungeonTarget?.telegraph ?? null : this.bossTelegraph;
    const hostileConstruct = this.thermalCores.find((c) => c.kind !== 'safe_zone');

    for (let i = 0; i < activeSlotCount; i++) {
      const baseSpell = this.equippedSpells[i];
      const spell = this.prepareProgressionSpell(baseSpell, i);
      if ((this.spellCooldowns[spell.id] ?? 0) > 0) continue;
      const cost = this.getTapManaCost(baseSpell, i);
      if (this.playerMana < cost) continue;

      let score = spell.aiPriority;
      const existingEls = (this.isDungeonMode() ? activeDungeonTarget?.auras ?? [] : this.bossAuras).map(
        (a) => a.element,
      );
      const triggersTri =
        existingEls.length >= 2 &&
        !existingEls.includes(spell.element) &&
        Boolean(findReactionByElements([existingEls[0], existingEls[1], spell.element]));
      const triggersDual =
        existingEls.length >= 1 &&
        !existingEls.includes(spell.element) &&
        Boolean(findReactionByElements([existingEls[0], spell.element]));
      const triggersFieldCombo = spellTriggersActiveFieldReaction(spell.element, this.hazards);

      switch (this.strategy) {
        case 'max_dps':
          score = (spell.baseDamage / Math.max(0.2, spell.castTime)) * 1.4 + (triggersTri ? 90 : triggersDual ? 40 : 0);
          break;
        case 'reaction_first':
          score =
            (triggersTri ? 300 : triggersDual ? 190 : existingEls.includes(spell.element) ? 30 : 110) +
            (triggersFieldCombo ? 220 : 0) +
            spell.elementalApplication * 20;
          break;
        case 'mana_efficient':
          score = (spell.baseDamage / Math.max(5, cost)) * 28 + (triggersDual ? 50 : 0);
          break;
        case 'survival':
          if (this.playerHp < this.playerMaxHp * 0.78 || this.playerShield < 40) {
            score += (spell.healAmount ?? 0) * 3.5 + (spell.shieldAmount ?? 0) * 2.8;
          }
          if (hostileConstruct) {
            score += 95;
          }
          break;
        case 'boss_break':
          score =
            spell.breakPower * 4.5 +
            (activeTelegraph ? 220 : 0) +
            (spell.role === 'control' ? 95 : 0) +
            (triggersTri ? (activePosture?.staggered ? 240 : 80) : 0);
          break;
      }

      // Tactical scoring for Support buffs, Environmental fields & Crowd Control
      if (spell.buffConfig) {
        const alreadyActive = this.playerBuffs.some((b) => b.id === spell.buffConfig!.id && b.remaining > 1.5);
        score = alreadyActive ? 5 : 230 + (this.playerHp < this.playerMaxHp * 0.7 && spell.buffConfig.healPerSec ? 90 : 0);
      } else if (spell.fieldConfig) {
        const fieldActive = this.hazards.some(
          (h) => h.isPlayerOwned && h.fieldKind === spell.fieldConfig!.kind && h.remaining > 1.5,
        );
        score = fieldActive ? 10 : 215 + (spell.fieldConfig.friendly && this.playerHp < this.playerMaxHp * 0.75 ? 85 : 0);
      } else if (spell.role === 'control') {
        score += activeTelegraph?.interruptible ? 160 : 55;
      }

      // Counter-element bonus against active Boss mechanic constructs
      if (hostileConstruct) {
        if ((!hostileConstruct.kind || hostileConstruct.kind === 'thermal_core') && (spell.element === 'water' || spell.element === 'ice')) {
          score += 120;
        } else if (hostileConstruct.kind === 'ice_wall' && (spell.element === 'fire' || spell.element === 'earth')) {
          score += 140;
        } else if (hostileConstruct.kind === 'volt_pylon' && (spell.element === 'earth' || spell.element === 'nature')) {
          score += 130;
        } else if (hostileConstruct.kind === 'revival_seed' && (spell.element === 'fire' || spell.element === 'dark' || spell.element === 'ice')) {
          score += 140;
        }
      }

      readySlots.push({ idx: i, spell, score });
    }

    if (readySlots.length === 0) return;
    readySlots.sort((a, b) => b.score - a.score);
    this.tryStartCast(readySlots[0].idx);
  }

  public getSnapshot(): CombatSnapshot {
    const ultimate = this.getElementalUltimate();
    const phase = this.baseBoss.phases[this.bossPhaseIndex] ?? this.baseBoss.phases[0];
    const activeTarget = this.isDungeonMode() ? this.getActiveDungeonTarget() : null;
    const targetAuras = activeTarget?.auras ?? this.bossAuras;
    const targetTelegraph = activeTarget ? activeTarget.telegraph : this.bossTelegraph;

    let dungeon: DungeonSnapshot | undefined;
    if (this.isDungeonMode() && this.dungeonLayout) {
      const aliveEnemies = this.dungeonEnemies.filter((e) => e.isAlive);
      const bossEntity = this.dungeonEnemies.find((e) => e.tier === 'boss');
      const distPortal = Math.hypot(
        this.playerX - this.dungeonLayout.portalX,
        this.playerZ - this.dungeonLayout.portalZ,
      );
      dungeon = {
        floor: this.towerFloor,
        floorName: this.dungeonLayout.floorName,
        areaId: this.areaId,
        layout: this.dungeonLayout,
        enemies: this.dungeonEnemies.map((e) => ({
          id: e.id,
          name: e.name,
          tier: e.tier,
          archetype: e.archetype,
          element: e.element,
          bossId: e.bossDef?.id,
          bossArchetype: e.bossDef?.archetype,
          x: e.x,
          z: e.z,
          facing: e.facing,
          attackSequence: e.attackSequence,
          phaseIndex: e.phaseIndex,
          hitSequence: e.hitSequence,
          radius: e.radius,
          hp: Math.round(e.hp),
          tacticalShield: Math.round(e.tacticalShield ?? 0),
          maxHp: e.maxHp,
          stagger: e.posture?.posture,
          maxStagger: e.posture?.maxPosture,
          staggerBrokenTimer: e.posture?.staggerTimer,
          posture: e.posture ? { ...e.posture } : undefined,
          affixes: e.affixes.length > 0 ? [...e.affixes] : undefined,
          wardElement: e.wardPair ? e.wardPair[e.wardIndex] : undefined,
          frostAegisActive: e.frostAegisActive || undefined,
          isSummoned: Boolean(e.summonedById) || undefined,
          auras: e.auras.map((a) => ({ ...a })),
          stunned: e.stunned,
          armorShred: e.armorShred,
          isAggro: e.isAggro,
          isAlive: e.isAlive,
          telegraph: e.telegraph ? { ...e.telegraph } : null,
        })),
        targetEnemyId: activeTarget?.id ?? null,
        targetEnemyTier: activeTarget?.tier ?? 'boss',
        lootDrops: this.lootDrops.map((d) => ({ ...d })),
        portal: {
          x: this.dungeonLayout.portalX,
          z: this.dungeonLayout.portalZ,
          unlocked: this.portalUnlocked,
          nearPlayer: distPortal <= 6.0,
        },
        enemiesRemaining: aliveEnemies.length,
        enemiesTotal: this.dungeonEnemies.length,
        elitesRemaining: aliveEnemies.filter((e) => e.tier === 'elite').length,
        bossAlive: Boolean(bossEntity?.isAlive),
        sessionKills: this.sessionKills,
        sessionLootCount: this.sessionLootCount,
        sessionExpGained: this.sessionExpGained,
        sessionEssenceGained: this.sessionEssenceGained,
        biomeObjects: this.biomeObjects.map((object) => ({ ...object })),
        pendingBranchChoices: this.pendingBranchChoices?.map((choice) => ({ ...choice })) ?? null,
        pendingTowerBoons: this.pendingTowerBoons?.map((boon) => ({ ...boon })) ?? null,
        activeTowerBoons: this.activeTowerBoons.map((boon) => ({ ...boon })),
        activeBranchKind: this.activeBranchKind,
        events: this.dungeonEvents.map((ev) => ({ ...ev })),
        nearbyEventId: this.nearbyEventId,
        pendingEventChoice: this.pendingEventChoice ? { ...this.pendingEventChoice } : null,
        activeMutators: [...this.mutatorProfile.activeMutators],
        hazardRank: this.mutatorProfile.hazardRank,
        mutatorLootMult: this.mutatorProfile.lootMultiplier,
        activeContract: this.activeContract ? { ...this.activeContract } : null,
        activePact: this.activePact ? { ...this.activePact } : null,
        cursedChestTimer: this.dungeonEvents.find(
          (ev) => ev.kind === 'cursed_chest' && ev.status === 'active',
        )?.timerRemaining,
        mimicTimer: this.dungeonEvents.find(
          (ev) => ev.kind === 'secret_rift' && ev.status === 'active',
        )?.timerRemaining,
        riftSeedCode: this.riftSeedCode,
        riftSeedMode: this.riftSeedMode,
        riftComboCurrent: this.riftComboCurrent,
        riftComboMax: this.riftComboMax,
      };
    }

    const activePosture = activeTarget ? activeTarget.posture : this.bossPosture;

    return {
      mode: this.mode,
      areaId: this.areaId,
      bossId: activeTarget?.bossDef?.id ?? this.baseBoss.id,
      bossName: activeTarget ? activeTarget.name : this.baseBoss.name,
      bossTitle: activeTarget
        ? activeTarget.tier === 'boss'
          ? this.baseBoss.title
          : activeTarget.tier === 'elite'
            ? activeTarget.affixes.length > 0
              ? `Tinh Anh · ${activeTarget.affixes.map((a) => ELITE_AFFIXES[a].nameVi).join(' · ')}`
              : 'Quái To · Tinh Anh'
            : 'Quái Nhỏ Hầm Ngục'
        : this.baseBoss.title,
      bossElement: activeTarget ? activeTarget.element : this.bossChaosPhaseElement ?? this.baseBoss.element,
      bossArchetype: activeTarget?.bossDef?.archetype ?? this.baseBoss.archetype,
      bossHp: activeTarget ? Math.round(activeTarget.hp) : Math.round(this.bossHp),
      bossMaxHp: activeTarget ? activeTarget.maxHp : this.bossMaxHp,
      bossStagger: activePosture?.posture,
      bossMaxStagger: activePosture?.maxPosture,
      bossStaggerBroken: activePosture?.staggered ? activePosture.staggerTimer : 0,
      bossPosture: activePosture ? { ...activePosture } : undefined,
      bossActiveAffixes: activeTarget && activeTarget.affixes.length > 0 ? [...activeTarget.affixes] : undefined,
      bossWardElement: activeTarget?.wardPair ? activeTarget.wardPair[activeTarget.wardIndex] : undefined,
      bossFrostAegisActive: activeTarget?.frostAegisActive || undefined,
      bossChaosPhaseElement: !activeTarget ? this.bossChaosPhaseElement : undefined,
      bossMechanicHint: !activeTarget ? this.bossMechanicHint || undefined : undefined,
      activeSlowMo: this.slowMo.remainingRealSec > 0,
      perfectDodgeCounterReady: this.perfectDodgeCounterTimer > 0,
      staggerBreaksTriggered: this.staggerBreaksTriggered,
      fieldReactionsTriggered: this.fieldReactionsTriggered,
      dynamicUltimateLabel: ultimate.name,
      dynamicUltimateElements: ultimate.elements,
      punishBurstsTriggered: this.punishBurstsTriggered,
      bossDef: activeTarget
        ? Math.round(activeTarget.def * (1 - activeTarget.armorShred))
        : Math.round(this.baseBoss.def * phase.defMult * (1 - this.bossArmorShred)),
      bossArmorShred: activeTarget ? activeTarget.armorShred : this.bossArmorShred,
      bossPhaseIndex: activeTarget ? activeTarget.phaseIndex : this.bossPhaseIndex,
      bossAttackSequence: activeTarget ? activeTarget.attackSequence : this.bossAttackSequence,
      bossHitSequence: activeTarget ? activeTarget.hitSequence : this.bossHitSequence,
      bossPhaseName: phase.name,
      bossPhaseCount: this.baseBoss.phases.length,
      bossStunned: activeTarget ? activeTarget.stunned : this.bossStunned,
      bossEnraged: !this.isDungeonMode() && this.elapsedTime >= this.baseBoss.enrageTime,
      bossAuras: targetAuras.map((a) => ({ ...a })),
      targetReactionCooldown: activeTarget?.icd ?? this.bossIcd,
      bossTelegraph: targetTelegraph ? { ...targetTelegraph } : null,
      bossX: activeTarget ? activeTarget.x : this.bossX,
      bossZ: activeTarget ? activeTarget.z : this.bossZ,
      thermalCores: this.thermalCores.map((c) => ({ ...c })),
      biomeObjects: this.biomeObjects.map((object) => ({ ...object })),
      activeRiftModifiers: [...this.activeRiftModifiers],
      damageBreakdown: this.trainingDummy ? { ...this.trainingDamage } : undefined,
      hazards: this.hazards.map((h) => ({ ...h, mutation: h.mutation ? { ...h.mutation } : null })),
      playerHp: Math.round(this.playerHp),
      playerAuras: this.playerRiftAuras.map((aura) => ({ ...aura })),
      playerMaxHp: this.playerMaxHp,
      playerShield: Math.round(this.playerShield),
      playerMana: Math.round(this.playerMana),
      playerMaxMana: this.playerMaxMana,
      playerUltimate: Math.round(this.playerUltimate),
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerFacing: this.playerFacing,
      playerCasting: this.playerCasting
        ? {
            spellId: this.playerCasting.spell.id,
            element: this.playerCasting.spell.element,
            progress: this.playerCasting.elapsed / this.playerCasting.duration,
            duration: this.playerCasting.duration,
            isOmega: this.playerCasting.isOmega,
          }
        : null,
      playerChanneling: this.playerChanneling,
      playerDodgeCooldown: this.playerDodgeCooldown,
      playerInvuln: this.playerInvuln,
      perfectDodgeCount: this.perfectDodgeCount,
      playerBuffs: this.playerBuffs.map((b) => ({ ...b })),
      activeFieldLabels: [...this.activeFieldLabels],
      spellCooldowns: { ...this.spellCooldowns },
      spellSlotManaCosts: this.equippedSpells.map((spell, slot) => this.getTapManaCost(spell, slot)),
      spellSlotImpactProfiles: targetAuras.length > 0 || targetTelegraph?.interruptible
        ? this.equippedSpells.map((spell, slot) => this.prepareProgressionSpell(spell, slot))
        : undefined,
      familiarPos: this.getFamiliarPosition(),
      unlockedSpellSlots: this.unlockedSpellSlots,
      elapsedTime: this.elapsedTime,
      enrageRemaining: Math.max(0, this.baseBoss.enrageTime - this.elapsedTime),
      totalDamageDealt: Math.round(this.totalDamageDealt),
      damageTaken: Math.round(this.damageTaken),
      reactionsTriggered: this.reactionsTriggered,
      triReactionsTriggered: this.triReactionsTriggered,
      autoEnabled: this.autoEnabled,
      strategy: this.strategy,
      wave: this.wave,
      dungeonDifficulty: this.dungeonDifficulty,
      pendingSurvivalUpgrades: this.pendingSurvivalUpgrades,
      activeSurvivalUpgrades: this.activeSurvivalUpgrades.map((u) => u.name),
      outcome: this.outcome,
      combatLog: [...this.combatLog],
      dungeon,
      isPinnacle: this.pinnacleBossId !== null,
      pinnacleBossId: this.pinnacleBossId,
      activeMutators: [...this.mutatorProfile.activeMutators],
      hazardRank: this.mutatorProfile.hazardRank,
      mutatorLootMult: this.mutatorProfile.lootMultiplier,
      restedInsightRemainingSec: Math.floor(this.restedInsightRemainingSec),
      restedInsightActive: this.restedInsightRemainingSec > 0,
      riftSeedCode: this.riftSeedCode,
    };
  }
}

export interface HeadlessSimResult {
  victory: boolean;
  duration: number;
  totalDamage: number;
  reactionsTriggered: number;
  triReactionsTriggered: number;
  highestPhaseReached: number;
  playerHpRemaining: number;
}

/**
 * Runs a fast deterministic headless battle (GDD Rule 7 & 14.2) for Balance Testing.
 */
export function runHeadlessBattle(
  config: CombatInitConfig,
  maxDuration = 120,
  stepDt = 0.05,
): HeadlessSimResult {
  const sim = new CombatSimulation({ ...config, autoEnabled: true });
  let highestPhase = 0;
  while (sim.outcome === 'ongoing' && sim.elapsedTime < maxDuration) {
    sim.step(stepDt);
    if (sim.bossPhaseIndex > highestPhase) highestPhase = sim.bossPhaseIndex;
    sim.drainVfxEvents();
  }
  return {
    victory: sim.outcome === 'victory',
    duration: Number(sim.elapsedTime.toFixed(2)),
    totalDamage: Math.round(sim.totalDamageDealt),
    reactionsTriggered: sim.reactionsTriggered,
    triReactionsTriggered: sim.triReactionsTriggered,
    highestPhaseReached: highestPhase,
    playerHpRemaining: Math.round(sim.playerHp),
  };
}
