import { AREA_MAP, BOSSES, SURVIVAL_UPGRADES } from '../content/areas';
import { ELEMENTS } from '../content/elements';
import { RARITY_META } from '../content/equipment';
import { findReactionByElements } from '../content/reactions';
import { SPELL_MAP } from '../content/spells';
import { SeededRandom } from '../core/random';
import {
  ActiveAura,
  ActivePlayerBuff,
  AutoBattleStrategy,
  BossDef,
  BossTelegraph,
  CombatLogEntry,
  CombatMode,
  CombatSnapshot,
  CombatVfxEvent,
  ComputedPlayerStats,
  DungeonDifficulty,
  DungeonFloorLayout,
  DungeonRewardEvent,
  DungeonSnapshot,
  ElementId,
  EnemyArchetype,
  EnemyTier,
  EnvironmentalFieldKind,
  HazardZone,
  ReactionDef,
  SpellDef,
  SurvivalUpgradeDef,
  TalentKeystoneId,
  ThermalCoreEntity,
  WorldLootDrop,
} from '../core/types';
import { BREAKTHROUGH_CORE_META, SPELL_TOME_META } from './talentTree';
import {
  MAX_SPELL_SLOTS,
  getNewlyUnlockedSpellSlots,
  getUnlockedSpellSlots,
} from './characterStats';
import { resolveDamage } from './damageResolver';
import {
  DungeonEnemySpawn,
  generateDungeonFloor,
  resolveDungeonCollision,
  rollEnemyLootDrop,
} from './dungeonMap';
import { applyElementalAura, tickAuras } from './reactionEngine';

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
  autoEnabled: boolean;
  strategy: AutoBattleStrategy;
}

export interface CombatPlayerInput {
  moveX: number; // -1..1
  moveZ: number; // -1..1
  dodgeJustPressed?: boolean;
  castSlotIndex?: number | null; // 0..4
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
  if (!tg || tg.duration <= 0 || tg.elapsed >= tg.duration) return false;
  const dist = Math.hypot(playerX - tg.x, playerZ - tg.z);
  return dist <= tg.radius + 1.0;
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
  attack: number;
  def: number;
  moveSpeed: number;
  aggroRadius: number;
  attackRange: number;
  attackInterval: number;
  attackTimer: number;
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
}

export interface ActiveDot {
  element: ElementId;
  dps: number;
  remaining: number;
  tickAccum: number;
  lifestealRatio?: number;
}

export const ARENA_RADIUS = 10.5;
const PLAYER_SPEED = 5.8;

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
  public bossTelegraph: BossTelegraph | null = null;
  public bossX = 0;
  public bossZ = -4.2;
  public bossDots: ActiveDot[] = [];
  public thermalCores: ThermalCoreEntity[] = [];
  public hazards: HazardZone[] = [];

  // Active Tactical Buffs, Friendly Field Auras & Talent Keystones
  public playerBuffs: ActivePlayerBuff[] = [];
  private activeKeystones: Set<TalentKeystoneId> = new Set();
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
  private activeFieldLabels: string[] = [];

  // Dungeon / Tower Exploration state (active when mode === 'tower' | 'dungeon')
  public towerFloor = 1;
  private dungeonLayout: DungeonFloorLayout | null = null;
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
  } | null = null;
  public playerChanneling = false;
  public playerDodgeCooldown = 0;
  public playerInvuln = 0;
  public perfectDodgeCount = 0;
  private perfectDodgeAwardedThisDash = false;
  private dodgeBufferTimer = 0;
  private castBufferSlot: number | null = null;
  private castBufferTimer = 0;
  private dashVelX = 0;
  private dashVelZ = 0;
  private dashTimer = 0;

  public spellCooldowns: Record<string, number> = {};
  public autoEnabled: boolean;
  public strategy: AutoBattleStrategy;
  private autoDecisionTimer = 0.25;

  public elapsedTime = 0;
  public totalDamageDealt = 0;
  public damageTaken = 0;
  public reactionsTriggered = 0;
  public triReactionsTriggered = 0;
  public discoveredReactionIds: Set<string> = new Set();
  public usedSpellCounts: Record<string, number> = {};
  public wave = 1;
  public pendingSurvivalUpgrades: SurvivalUpgradeDef[] | null = null;
  public activeSurvivalUpgrades: SurvivalUpgradeDef[] = [];
  public outcome: 'ongoing' | 'victory' | 'defeat' = 'ongoing';

  // Hitstop (real-time rendering continues while sim pauses briefly on heavy impacts)
  public hitstopTimer = 0;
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
    this.rng = new SeededRandom(config.seed);
    this.stats = {
      ...config.playerStats,
      elementDamage: { ...config.playerStats.elementDamage },
      activeKeystones: [...(config.playerStats.activeKeystones ?? [])],
    };
    this.activeKeystones = new Set(this.stats.activeKeystones ?? []);
    this.baseBoss = BOSSES[config.bossId] ?? BOSSES['boss_aetherion'];
    this.spellMastery = config.spellMastery;
    this.autoEnabled = config.autoEnabled;
    this.strategy = config.strategy;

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
    this.bossMaxHp = Math.round(this.baseBoss.maxHp * diffMult);
    this.bossHp = this.bossMaxHp;

    this.playerMaxHp = this.stats.maxHp;
    this.playerHp = this.playerMaxHp;
    this.playerMaxMana = this.stats.maxMana;
    this.playerMana = this.playerMaxMana;

    if (this.isDungeonMode()) {
      this.initializeDungeonFloor(this.towerFloor, false);
    } else {
      this.pushLog(
        `Bước vào ${AREA_MAP[this.areaId]?.name ?? 'Đấu Trường'} — đối đầu ${this.baseBoss.name}!`,
        '#fde047',
        true,
      );
    }
  }

  public isDungeonMode(): boolean {
    return this.mode === 'tower' || this.mode === 'dungeon';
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
      activeKeystones: [...(newStats.activeKeystones ?? [])],
    };
    this.activeKeystones = new Set(this.stats.activeKeystones ?? []);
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
      // Generous level-up restoration + celebratory burst VFX without resetting dungeon progress
      this.playerHp = Math.min(this.playerMaxHp, Math.round(this.playerHp + this.playerMaxHp * 0.45));
      this.playerMana = Math.min(this.playerMaxMana, Math.round(this.playerMana + this.playerMaxMana * 0.6));
      this.playerShield = Math.min(this.playerMaxHp * 0.5, this.playerShield + Math.round(this.playerMaxHp * 0.18));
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

  private initializeDungeonFloor(floor: number, carryResources: boolean) {
    this.towerFloor = Math.max(1, floor);
    const forcedArea = this.mode === 'dungeon' ? this.initialForcedAreaId : undefined;
    const generated = generateDungeonFloor(this.towerFloor, forcedArea, this.baseSeed % 1000);
    this.dungeonLayout = generated.layout;
    this.areaId = generated.area.id;
    this.baseBoss = generated.boss;

    const hpMult = this.mode === 'dungeon' ? this.getDifficultyHpMult() : 1.0;
    const atkMult = this.mode === 'dungeon' ? this.getDifficultyAtkMult() : 1.0;

    this.dungeonEnemies = generated.spawns.map((sp: DungeonEnemySpawn) => {
      const maxHp = Math.round(sp.hp * hpMult);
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
        attack: Math.round(sp.attack * atkMult),
        def: sp.def,
        moveSpeed: sp.moveSpeed,
        aggroRadius: sp.aggroRadius,
        attackRange: sp.attackRange,
        attackInterval: sp.attackInterval,
        attackTimer: 1.2 + this.rng.range(0, 1.1),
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
      this.playerHp = Math.min(this.playerMaxHp, Math.round(this.playerHp + this.playerMaxHp * 0.4));
      this.playerMana = Math.min(this.playerMaxMana, Math.round(this.playerMana + this.playerMaxMana * 0.6));
    }

    this.selectNearestDungeonTarget();
    this.syncDungeonTargetToBossFields();

    const smallCount = this.dungeonEnemies.filter((e) => e.tier === 'normal').length;
    const eliteCount = this.dungeonEnemies.filter((e) => e.tier === 'elite').length;
    this.pushLog(
      `Khám phá ${generated.layout.floorName} (${smallCount} Quái Nhỏ · ${eliteCount} Tinh Anh · 1 Trùm Tầng)!`,
      '#67e8f9',
      true,
    );
  }

  /** Seamless zero-reset floor progression to Floor N+1 once Floor Boss is slain. */
  public advanceToNextFloor(): boolean {
    if (!this.isDungeonMode() || !this.portalUnlocked) return false;
    // Scoop any uncollected floor loot automatically when stepping through the portal so nothing is lost!
    this.collectAllRemainingLoot();
    this.initializeDungeonFloor(this.towerFloor + 1, true);
    return true;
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
      .filter((e) => e.isAlive)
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

  private selectNearestDungeonTarget(): DungeonEnemyRuntime | null {
    let best: DungeonEnemyRuntime | null = null;
    let bestDist = Infinity;
    for (const e of this.dungeonEnemies) {
      if (!e.isAlive) continue;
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
    const current = this.dungeonEnemies.find((e) => e.id === this.targetEnemyId && e.isAlive);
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
      if (this.dungeonDifficulty === 'hard') return 1.45;
      if (this.dungeonDifficulty === 'nightmare') return 2.1;
      return 1.1;
    }
    if (this.mode === 'survival') {
      return 0.55 + (this.wave - 1) * 0.35;
    }
    return 1.0;
  }

  private getDifficultyAtkMult(): number {
    if (this.mode === 'dungeon') {
      if (this.dungeonDifficulty === 'hard') return 1.25;
      if (this.dungeonDifficulty === 'nightmare') return 1.55;
      return 1.05;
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
    if (this.outcome !== 'ongoing' || this.pendingSurvivalUpgrades) return;

    const dt = Math.min(rawDt, 0.05);
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    this.elapsedTime += dt;

    // 1. Update timers, buffs & cooldowns
    const cdTickMult = this.fieldInsideTailwind && this.hasKeystone('wind_endless_gale') ? 1.3 : 1.0;
    for (const id of Object.keys(this.spellCooldowns)) {
      if (this.spellCooldowns[id] > 0) {
        this.spellCooldowns[id] = Math.max(0, this.spellCooldowns[id] - dt * cdTickMult);
      }
    }
    if (this.playerDodgeCooldown > 0) this.playerDodgeCooldown = Math.max(0, this.playerDodgeCooldown - dt);
    if (this.playerInvuln > 0) this.playerInvuln = Math.max(0, this.playerInvuln - dt);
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

    // 2. Buffer inputs (0.12s input buffering for dodge & spell cast)
    if (input.dodgeJustPressed) this.dodgeBufferTimer = 0.14;
    else if (this.dodgeBufferTimer > 0) this.dodgeBufferTimer = Math.max(0, this.dodgeBufferTimer - dt);

    if (input.castSlotIndex !== undefined && input.castSlotIndex !== null) {
      this.castBufferSlot = input.castSlotIndex;
      this.castBufferTimer = 0.14;
    } else if (this.castBufferTimer > 0) {
      this.castBufferTimer = Math.max(0, this.castBufferTimer - dt);
      if (this.castBufferTimer === 0) this.castBufferSlot = null;
    }

    // 3. Player movement & dodge dash
    this.updatePlayerMovement(dt, input);

    // 4. Mana regeneration & Tụ Linh channeling
    const areaManaMult = this.areaId === 'origin_plains' ? 1.15 : 1.0;
    this.playerChanneling = Boolean(input.channelHeld && !this.playerCasting);
    const channelBonus = this.playerChanneling ? 26 : 0;
    this.playerMana = Math.min(
      this.playerMaxMana,
      this.playerMana + (this.stats.manaRegen * areaManaMult + channelBonus) * dt,
    );
    if (this.playerChanneling) {
      this.playerShield = Math.min(
        this.playerMaxHp * 0.45,
        this.playerShield + 14 * this.stats.shieldPower * dt,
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

    // 5. Player Ultimate & Spell Casting (Manual or Auto)
    if (input.ultimateJustPressed && this.playerUltimate >= 100) {
      this.triggerUltimate();
    }

    if (this.playerCasting) {
      this.playerCasting.elapsed += dt;
      if (this.playerCasting.elapsed >= this.playerCasting.duration) {
        const finishedSpell = this.playerCasting.spell;
        this.playerCasting = null;
        this.resolveSpellImpact(finishedSpell);
      }
    } else if (this.castBufferSlot !== null) {
      if (this.tryStartCast(this.castBufferSlot)) {
        this.castBufferSlot = null;
        this.castBufferTimer = 0;
      }
    } else if (this.autoEnabled && !this.playerChanneling) {
      this.autoDecisionTimer -= dt;
      if (this.autoDecisionTimer <= 0) {
        this.autoDecisionTimer = 0.22;
        this.runAutoBattleAi();
      }
    }

    // 6. Tick Enemies / Boss & World Loot
    if (this.isDungeonMode()) {
      if (this.portalTransitionCooldown > 0) {
        this.portalTransitionCooldown = Math.max(0, this.portalTransitionCooldown - dt);
      }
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
          this.advanceToNextFloor();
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

    // 7. Tick Hazards (Lava, Spores, Player Aftermath)
    this.updateHazards(dt);

    // 8. Boss AI, Phases, and Telegraphs
    if (this.bossHp > 0) {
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

    if (this.isDungeonMode() && this.dungeonLayout) {
      // Auto-navigation in Dungeon/Tower mode when autoEnabled & player not manually steering
      if (this.autoEnabled && Math.abs(mx) < 0.05 && Math.abs(mz) < 0.05) {
        const threatTg = this.dungeonEnemies.find(
          (e) => e.isAlive && e.telegraph && Math.hypot(this.playerX - e.telegraph.x, this.playerZ - e.telegraph.z) < e.telegraph.radius + 1.0,
        )?.telegraph;

        if (threatTg) {
          const dx = this.playerX - threatTg.x;
          const dz = this.playerZ - threatTg.z;
          const dist = Math.hypot(dx, dz);
          mx = dist > 0.05 ? dx / dist : 1;
          mz = dist > 0.05 ? dz / dist : 0;
          if (this.playerDodgeCooldown <= 0 && threatTg.elapsed > threatTg.duration * 0.45) {
            this.dodgeBufferTimer = 0.1;
          }
        } else {
          const wingZ = this.dungeonLayout.rooms.find((r) => r.id === 'corr_e')?.z ?? 2;
          const zoneOf = (x: number, z: number): 'wing_w' | 'wing_e' | 'entry' | 'sanctum' | 'atrium' => {
            if (x < -9.2) return 'wing_w';
            if (x > 9.2) return 'wing_e';
            if (z > 10.2) return 'entry';
            if (z < -6.2) return 'sanctum';
            return 'atrium';
          };
          const routeToGoal = (gx: number, gz: number): { vx: number; vz: number } => {
            const pZone = zoneOf(this.playerX, this.playerZ);
            const gZone = zoneOf(gx, gz);
            let wx = gx;
            let wz = gz;
            if (pZone !== gZone) {
              if (pZone === 'wing_w') {
                if (Math.abs(this.playerZ - wingZ) > 1.4) {
                  wx = this.playerX;
                  wz = wingZ;
                } else {
                  wx = 0;
                  wz = wingZ;
                }
              } else if (pZone === 'wing_e') {
                if (Math.abs(this.playerZ - wingZ) > 1.4) {
                  wx = this.playerX;
                  wz = wingZ;
                } else {
                  wx = 0;
                  wz = wingZ;
                }
              } else if (pZone === 'entry') {
                if (Math.abs(this.playerX) > 2.2) {
                  wx = 0;
                  wz = this.playerZ;
                } else {
                  wx = 0;
                  wz = 4;
                }
              } else if (pZone === 'sanctum') {
                if (Math.abs(this.playerX) > 2.2) {
                  wx = 0;
                  wz = this.playerZ;
                } else {
                  wx = 0;
                  wz = 2;
                }
              } else {
                // Inside central atrium -> align cleanly to target corridor centerline first
                if (gZone === 'wing_w') {
                  if (Math.abs(this.playerZ - wingZ) > 1.4) {
                    wx = Math.min(this.playerX, -4);
                    wz = wingZ;
                  } else {
                    wx = -16;
                    wz = wingZ;
                  }
                } else if (gZone === 'wing_e') {
                  if (Math.abs(this.playerZ - wingZ) > 1.4) {
                    wx = Math.max(this.playerX, 4);
                    wz = wingZ;
                  } else {
                    wx = 16;
                    wz = wingZ;
                  }
                } else if (gZone === 'sanctum') {
                  if (Math.abs(this.playerX) > 2.2) {
                    wx = 0;
                    wz = Math.min(this.playerZ, -1.5);
                  } else {
                    wx = 0;
                    wz = -16;
                  }
                } else if (gZone === 'entry') {
                  if (Math.abs(this.playerX) > 2.2) {
                    wx = 0;
                    wz = Math.max(this.playerZ, 5);
                  } else {
                    wx = 0;
                    wz = 18;
                  }
                }
              }
            }
            return { vx: wx - this.playerX, vz: wz - this.playerZ };
          };

          // Scoop nearby loot orbs first
          const nearLoot = this.lootDrops.find(
            (d) => Math.hypot(d.x - this.playerX, d.z - this.playerZ) < 9.5,
          );
          const target = this.getActiveDungeonTarget();
          if (nearLoot) {
            const v = routeToGoal(nearLoot.x, nearLoot.z);
            mx = v.vx;
            mz = v.vz;
          } else if (target) {
            const dx = target.x - this.playerX;
            const dz = target.z - this.playerZ;
            const dist = Math.hypot(dx, dz);
            if (dist > 7.8) {
              const v = routeToGoal(target.x, target.z);
              mx = v.vx;
              mz = v.vz;
            } else if (dist < 3.4) {
              mx = -dx;
              mz = -dz;
            }
          } else if (this.portalUnlocked) {
            const v = routeToGoal(this.dungeonLayout.portalX, this.dungeonLayout.portalZ);
            mx = v.vx;
            mz = v.vz;
          }
        }
      }

      const len = Math.hypot(mx, mz);
      if (len > 0.01) {
        mx /= len;
        mz /= len;
      }

      if (this.dodgeBufferTimer > 0 && this.playerDodgeCooldown <= 0) {
        this.dodgeBufferTimer = 0;
        this.playerDodgeCooldown = 2.6;
        this.playerInvuln = 0.48;
        this.perfectDodgeAwardedThisDash = false;
        this.dashTimer = 0.22;
        const dirX = len > 0.01 ? mx : Math.sin(this.playerFacing);
        const dirZ = len > 0.01 ? mz : Math.cos(this.playerFacing);
        this.dashVelX = dirX * 16.5;
        this.dashVelZ = dirZ * 16.5;
        const timedThreat = this.dungeonEnemies.some(
          (e) => e.isAlive && isTimedDodgeInTelegraph(this.playerX, this.playerZ, e.telegraph),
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
        const moveMult = this.playerCasting ? 0.62 : 1.0;
        nextX += mx * moveSpeed * moveMult * dt;
        nextZ += mz * moveSpeed * moveMult * dt;
      }

      const resolved = resolveDungeonCollision(nextX, nextZ, prevX, prevZ, 0.85, this.dungeonLayout);
      this.playerX = resolved.x;
      this.playerZ = resolved.z;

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

    // Auto-dodge in Auto Battle when standing inside a boss telegraph!
    if (this.autoEnabled && mx === 0 && mz === 0 && this.bossTelegraph) {
      const dx = this.playerX - this.bossTelegraph.x;
      const dz = this.playerZ - this.bossTelegraph.z;
      const dist = Math.hypot(dx, dz);
      if (dist < this.bossTelegraph.radius + 1.0) {
        const nx = dist > 0.05 ? dx / dist : 1;
        const nz = dist > 0.05 ? dz / dist : 0;
        mx = nx;
        mz = nz;
        if (this.playerDodgeCooldown <= 0 && this.bossTelegraph.elapsed > this.bossTelegraph.duration * 0.45) {
          this.dodgeBufferTimer = 0.1;
        }
      }
    }

    const len = Math.hypot(mx, mz);
    if (len > 0.01) {
      mx /= len;
      mz /= len;
    }

    // Execute buffered dodge dash
    if (this.dodgeBufferTimer > 0 && this.playerDodgeCooldown <= 0) {
      this.dodgeBufferTimer = 0;
      this.playerDodgeCooldown = 2.6;
      this.playerInvuln = 0.48;
      this.perfectDodgeAwardedThisDash = false;
      this.dashTimer = 0.22;
      const dirX = len > 0.01 ? mx : Math.sin(this.playerFacing + Math.PI * 0.5);
      const dirZ = len > 0.01 ? mz : Math.cos(this.playerFacing + Math.PI * 0.5);
      this.dashVelX = dirX * 15.5;
      this.dashVelZ = dirZ * 15.5;
      const timedThreat = isTimedDodgeInTelegraph(this.playerX, this.playerZ, this.bossTelegraph);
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
      const moveMult = this.playerCasting ? 0.55 : 1.0;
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

  public tryStartCast(slotIndex: number): boolean {
    if (this.playerCasting || this.outcome !== 'ongoing') return false;
    if (slotIndex < 0 || slotIndex >= this.unlockedSpellSlots) return false;
    const spell = this.equippedSpells[slotIndex];
    if (!spell) return false;
    if ((this.spellCooldowns[spell.id] ?? 0) > 0) return false;

    const effStats = this.getEffectiveCombatStats();
    const effectiveManaCost = Math.max(1, Math.round(spell.manaCost * (1 - effStats.manaCostReduction)));
    if (this.playerMana < effectiveManaCost) return false;

    this.playerMana -= effectiveManaCost;
    const effectiveCd = Math.max(0.45, spell.cooldown * (1 - effStats.cdr));
    this.spellCooldowns[spell.id] = effectiveCd;

    const effectiveCastTime = Math.max(0.14, spell.castTime / effStats.castSpeed);
    this.playerCasting = {
      spell,
      elapsed: 0,
      duration: effectiveCastTime,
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

    return true;
  }

  private hasKeystone(id: TalentKeystoneId): boolean {
    return this.activeKeystones.has(id);
  }

  private getShieldCap(): number {
    return this.playerMaxHp * (this.hasKeystone('earth_bastion_regen') ? 0.9 : 0.65);
  }

  private getEffectiveMoveSpeedBonus(): number {
    let bonus = (this.stats.moveSpeedBonus ?? 0) + this.fieldMoveSpeedBonus;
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

    return {
      ...this.stats,
      spellPower: Math.round(this.stats.spellPower * spellPowerMult),
      castSpeed: Math.min(3.0, castSpeed),
      critRate: Math.min(0.96, critRate),
      critDamage: Math.min(4.8, critDamage),
      cdr: Math.min(0.62, cdr),
      reactionDamage,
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
      shieldPerSec: cfg.shieldPerSec ? Math.round(cfg.shieldPerSec * effStats.shieldPower) : undefined,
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

  private resolveSpellImpact(spell: SpellDef) {
    this.usedSpellCounts[spell.id] = (this.usedSpellCounts[spell.id] ?? 0) + 1;
    const effStats = this.getEffectiveCombatStats();

    // 1. Direct heal / shield / relic shield_on_cast
    if (spell.healAmount) {
      const heal = Math.round(spell.healAmount * (1 + effStats.spellPower / 180));
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + heal);
    }
    const baseShield = (spell.shieldAmount ?? 0) + effStats.shieldOnCast;
    if (baseShield > 0) {
      const shieldAdd = Math.round(baseShield * effStats.shieldPower);
      this.playerShield = Math.min(this.getShieldCap(), this.playerShield + shieldAdd);
    }

    // 2. Self-Buff spells (Support / Tactical)
    if (spell.buffConfig) {
      const bc = spell.buffConfig;
      if (bc.manaSacrificeRatio && bc.manaSacrificeRatio > 0) {
        const spentMp = Math.round(this.playerMana * bc.manaSacrificeRatio);
        this.playerMana = Math.max(0, this.playerMana - spentMp);
        const bonusShield = Math.round(spentMp * 2.2 * effStats.shieldPower);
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
      this.playerShield = Math.min(this.getShieldCap(), this.playerShield + Math.round(this.playerMaxHp * 0.08));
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
    if (spell.fieldConfig) {
      this.spawnEnvironmentalField(spell, fieldTargetX, fieldTargetZ, effStats);
    }

    // Pure utility / friendly field spells with no direct hit payload finish cleanly here
    if (spell.baseDamage <= 0 && !spell.ccConfig && spell.elementalApplication <= 0) {
      this.playerUltimate = Math.min(100, this.playerUltimate + 8);
      return;
    }

    if (this.isDungeonMode()) {
      this.resolveDungeonSpellImpact(spell, effStats);
      return;
    }

    // --- ARENA BOSS MODE ---
    let coreDestroyed = false;
    if (this.thermalCores.length > 0 && spell.baseDamage > 0) {
      const targetCore = this.thermalCores[0];
      const counterBonus = spell.element === 'water' || spell.element === 'ice' ? 2.2 : 1.0;
      const coreDmg = Math.round(spell.baseDamage * (0.8 + effStats.spellPower / 90) * counterBonus);
      targetCore.hp -= coreDmg;
      this.emitVfx({
        type: 'spell_hit',
        element: spell.element,
        fromX: this.playerX,
        fromZ: this.playerZ,
        toX: targetCore.x,
        toZ: targetCore.z,
        damage: coreDmg,
        tier: spell.tier,
        targeting: spell.targeting,
      });
      if (targetCore.hp <= 0) {
        this.thermalCores.shift();
        coreDestroyed = true;
        this.bossArmorShred = Math.min(0.55, this.bossArmorShred + 0.15);
        this.bossArmorShredTimer = 8;
        this.hitstopTimer = 0.055;
        this.emitVfx({
          type: 'core_break',
          element: spell.element,
          toX: targetCore.x,
          toZ: targetCore.z,
          label: 'PHÁ LÕI NHIỆT!',
          colorHex: '#67e8f9',
        });
        this.pushLog('Đã phá hủy 1 Lõi Nhiệt! Giáp Boss suy yếu.', '#67e8f9', true);
      }
    }

    const extraStacks =
      spell.element === 'water' && this.hasKeystone('water_ocean_sovereign') ? 1 : 0;
    const reactRes =
      spell.elementalApplication > 0
        ? applyElementalAura(
            this.bossAuras,
            spell.element,
            spell.elementalApplication + extraStacks,
            this.bossIcd,
          )
        : { updatedAuras: this.bossAuras, reaction: null, internalCooldown: this.bossIcd };
    this.bossAuras = reactRes.updatedAuras;
    this.bossIcd = reactRes.internalCooldown;
    const reaction = reactRes.reaction;

    const phase = this.baseBoss.phases[this.bossPhaseIndex] ?? this.baseBoss.phases[0];
    const isOverloadTri = phase.specialMechanic === 'overload_tri';

    // Dynamic keystone combat modifiers
    let bonusMult = this.thermalCores.length > 0 ? 0.65 : 1.0;
    let critRateBonus = 0;
    const bossIsSlowOrStun = this.bossSlowTimer > 0 || this.bossStunned > 0;
    const bossHasWater = this.bossAuras.some((a) => a.element === 'water');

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

    const masteryLevel = this.spellMastery[spell.id]?.level ?? 1;
    const dmgOut =
      spell.baseDamage > 0
        ? resolveDamage({
            baseDamage: spell.baseDamage,
            spellElement: spell.element,
            masteryLevel,
            masteryBonusPerLevel: spell.masteryBonusPerLevel,
            stats: { ...effStats, critRate: Math.min(0.96, effStats.critRate + critRateBonus) },
            targetDef: this.baseBoss.def * phase.defMult,
            targetArmorShred: this.bossArmorShred,
            targetResistances: this.baseBoss.resistances,
            targetElement: this.baseBoss.element,
            targetHpRatio: this.bossHp / this.bossMaxHp,
            reaction,
            bonusMultiplier: bonusMult,
            isOverloadTriVulnerable: isOverloadTri,
            rng: this.rng,
          })
        : { finalDamage: 0, isCrit: false };

    if (dmgOut.finalDamage > 0) {
      this.applyDamageToBoss(dmgOut.finalDamage);
      const ls = this.getActiveLifestealRatio();
      if (ls > 0) {
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + Math.round(dmgOut.finalDamage * ls));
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
        tier: spell.tier,
        targeting: spell.targeting,
        colorHex: ELEMENTS[spell.element].colorHex,
      });
    }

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

    // Ultimate charge gain
    const ultGain = (spell.tier === 'supreme' ? 18 : spell.tier === 'intermediate' ? 12 : 7) + (reaction?.ultimateGain ?? 0);
    this.playerUltimate = Math.min(100, this.playerUltimate + ultGain);

    // Interrupt Boss cast if high breakPower, Stun reaction, or Stun CC
    if (
      this.bossTelegraph &&
      this.bossTelegraph.interruptible &&
      (spell.breakPower >= 40 || Boolean(reaction?.stunDuration) || Boolean(spell.ccConfig?.stunDuration))
    ) {
      this.bossTelegraph = null;
      this.bossStunned = Math.max(this.bossStunned, 1.4);
      this.hitstopTimer = 0.06;
      this.pushLog(`Ngắt chiêu Boss thành công bằng ${spell.name}!`, '#fde047', true);
    }

    // Apply Reaction side-effects
    if (reaction) {
      this.applyReactionEffects(reaction, Math.max(40, dmgOut.finalDamage));
    } else if (dmgOut.isCrit || spell.tier === 'supreme' || coreDestroyed) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.035);
    }

    // Create a subtle player aftermath zone for classic AoE spells (non-field)
    if (spell.targeting === 'aoe' && !spell.fieldConfig && this.hazards.length < 6) {
      this.hazards.push({
        id: `hz_p_${this.nextEventId++}`,
        x: this.bossX,
        z: this.bossZ,
        radius: 2.3,
        remaining: 3.5,
        maxDuration: 3.5,
        element: spell.element,
        dps: Math.round(Math.max(20, dmgOut.finalDamage) * 0.14),
        isPlayerOwned: true,
      });
    }
  }

  private applyReactionEffects(reaction: ReactionDef, hitDamage: number) {
    this.reactionsTriggered += 1;
    this.discoveredReactionIds.add(reaction.id);
    if (reaction.isTri) {
      this.triReactionsTriggered += 1;
      this.hitstopTimer = 0.075;
    } else {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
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
      this.applyDamageToBoss(bloomDmg);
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
    }
    if (reaction.stunDuration) {
      this.bossStunned = Math.max(this.bossStunned, reaction.stunDuration);
    }
    if (reaction.slowRatio) {
      this.bossSlowRatio = Math.max(this.bossSlowRatio, reaction.slowRatio);
      this.bossSlowTimer = 5.0;
    }
    if (reaction.armorShredRatio && reaction.armorShredDuration) {
      this.bossArmorShred = Math.max(this.bossArmorShred, reaction.armorShredRatio);
      this.bossArmorShredTimer = Math.max(this.bossArmorShredTimer, reaction.armorShredDuration);
    }
    if (reaction.shieldRatio) {
      const gain = Math.round(this.playerMaxHp * reaction.shieldRatio * this.stats.shieldPower);
      this.playerShield = Math.min(this.getShieldCap(), this.playerShield + gain);
    }
    const manaBack = (reaction.manaRestore ?? 0) + this.stats.manaOnReaction;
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

  public triggerUltimate(): boolean {
    if (this.playerUltimate < 100 || this.outcome !== 'ongoing') return false;
    this.playerUltimate = 0;
    this.playerInvuln = Math.max(this.playerInvuln, 0.85);

    const leadEl = this.equippedSpells[0]?.element ?? 'fire';
    const secondEl = this.equippedSpells[1]?.element ?? 'water';
    const thirdEl = this.equippedSpells[2]?.element ?? 'lightning';
    const triCheck = findReactionByElements([leadEl, secondEl, thirdEl]);

    if (this.isDungeonMode()) {
      const target = this.getActiveDungeonTarget();
      const centerX = target ? target.x : this.playerX + Math.sin(this.playerFacing) * 4;
      const centerZ = target ? target.z : this.playerZ + Math.cos(this.playerFacing) * 4;
      let totalUltDmg = 0;
      const victims = this.dungeonEnemies.filter(
        (e) => e.isAlive && (e.id === target?.id || Math.hypot(e.x - centerX, e.z - centerZ) <= 8.2),
      );
      for (const enemy of victims) {
        const apexUltMult = this.hasKeystone('mage_archmage_apex') ? 1.3 : 1.0;
        const dmgOut = resolveDamage({
          baseDamage: 320,
          spellElement: leadEl,
          masteryLevel: 3,
          masteryBonusPerLevel: 0.08,
          stats: this.getEffectiveCombatStats(),
          targetDef: enemy.def * 0.45,
          targetArmorShred: Math.max(enemy.armorShred, 0.3),
          targetResistances: enemy.bossDef?.resistances ?? {},
          targetElement: enemy.element,
          targetHpRatio: enemy.hp / Math.max(1, enemy.maxHp),
          reaction: triCheck,
          bonusMultiplier: (enemy.id === target?.id ? 1.25 : 0.9) * apexUltMult,
          rng: this.rng,
        });
        totalUltDmg += dmgOut.finalDamage;
        enemy.stunned = Math.max(enemy.stunned, 1.8);
        if (enemy.telegraph?.interruptible) enemy.telegraph = null;
        this.damageDungeonEnemy(enemy, dmgOut.finalDamage);
      }
      this.hitstopTimer = 0.08;
      this.emitVfx({
        type: 'ultimate',
        element: leadEl,
        elements: [leadEl, secondEl, thirdEl],
        fromX: this.playerX,
        fromZ: this.playerZ,
        toX: centerX,
        toZ: centerZ,
        damage: totalUltDmg,
        isCrit: true,
        label: triCheck ? `TUYỆT KỸ · ${triCheck.name}` : 'TUYỆT KỸ NGUYÊN TỐ',
        colorHex: '#fde047',
      });
      this.pushLog(`Kích hoạt Tuyệt Kỹ Nguyên Tố trúng ${victims.length} mục tiêu (${totalUltDmg} ST)!`, '#fde047', true);
      return true;
    }

    const apexUltMult = this.hasKeystone('mage_archmage_apex') ? 1.3 : 1.0;
    const dmgOut = resolveDamage({
      baseDamage: 320,
      spellElement: leadEl,
      masteryLevel: 3,
      masteryBonusPerLevel: 0.08,
      stats: this.getEffectiveCombatStats(),
      targetDef: this.baseBoss.def * 0.5,
      targetArmorShred: Math.max(this.bossArmorShred, 0.3),
      targetResistances: this.baseBoss.resistances,
      targetElement: this.baseBoss.element,
      targetHpRatio: this.bossHp / this.bossMaxHp,
      reaction: triCheck,
      bonusMultiplier: 1.25 * apexUltMult,
      rng: this.rng,
    });

    this.applyDamageToBoss(dmgOut.finalDamage);
    this.bossStunned = Math.max(this.bossStunned, 1.5);
    if (this.bossTelegraph?.interruptible) {
      this.bossTelegraph = null;
    }
    this.hitstopTimer = 0.08;

    // Damage all active Thermal Cores heavily
    for (const core of this.thermalCores) {
      core.hp -= Math.round(dmgOut.finalDamage * 0.8);
    }
    this.thermalCores = this.thermalCores.filter((c) => c.hp > 0);

    this.emitVfx({
      type: 'ultimate',
      element: leadEl,
      elements: [leadEl, secondEl, thirdEl],
      fromX: this.playerX,
      fromZ: this.playerZ,
      toX: this.bossX,
      toZ: this.bossZ,
      damage: dmgOut.finalDamage,
      isCrit: dmgOut.isCrit,
      label: triCheck ? `TUYỆT KỸ · ${triCheck.name}` : 'TUYỆT KỸ NGUYÊN TỐ',
      colorHex: '#fde047',
    });

    this.pushLog(`Kích hoạt Tuyệt Kỹ Nguyên Tố gây ${dmgOut.finalDamage} sát thương!`, '#fde047', true);
    return true;
  }

  private resolveDungeonSpellImpact(spell: SpellDef, effStats: ComputedPlayerStats) {
    const target = this.getActiveDungeonTarget();
    if (!target) return;

    target.isAggro = true;
    const extraStacks = spell.element === 'water' && this.hasKeystone('water_ocean_sovereign') ? 1 : 0;
    const reactRes =
      spell.elementalApplication > 0
        ? applyElementalAura(target.auras, spell.element, spell.elementalApplication + extraStacks, target.icd)
        : { updatedAuras: target.auras, reaction: null, internalCooldown: target.icd };
    target.auras = reactRes.updatedAuras;
    target.icd = reactRes.internalCooldown;
    const reaction = reactRes.reaction;

    // Dynamic keystone combat modifiers
    let bonusMult = 1.0;
    let critRateBonus = 0;
    const targetSlowOrStun = target.slowTimer > 0 || target.stunned > 0;
    const targetHasWater = target.auras.some((a) => a.element === 'water');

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

    const masteryLevel = this.spellMastery[spell.id]?.level ?? 1;
    const dmgOut =
      spell.baseDamage > 0
        ? resolveDamage({
            baseDamage: spell.baseDamage,
            spellElement: spell.element,
            masteryLevel,
            masteryBonusPerLevel: spell.masteryBonusPerLevel,
            stats: { ...effStats, critRate: Math.min(0.96, effStats.critRate + critRateBonus) },
            targetDef: target.def,
            targetArmorShred: target.armorShred,
            targetResistances: target.bossDef?.resistances ?? {},
            targetElement: target.element,
            targetHpRatio: target.hp / Math.max(1, target.maxHp),
            reaction,
            bonusMultiplier: bonusMult,
            rng: this.rng,
          })
        : { finalDamage: 0, isCrit: false };

    if (dmgOut.finalDamage > 0) {
      this.damageDungeonEnemy(target, dmgOut.finalDamage);
      const ls = this.getActiveLifestealRatio();
      if (ls > 0) {
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + Math.round(dmgOut.finalDamage * ls));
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
        tier: spell.tier,
        targeting: spell.targeting,
        colorHex: ELEMENTS[spell.element].colorHex,
      });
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

      const ccRadius = cc.pullRadius ?? cc.pushRadius ?? (spell.targeting === 'nova' || spell.targeting === 'aoe' ? 5.2 : 0);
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
    const splashRadius =
      reaction?.isTri
        ? 5.8
        : spell.targeting === 'aoe' || spell.targeting === 'nova'
          ? 4.8
          : reaction
            ? 4.2
            : 0;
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
    if (
      target.telegraph &&
      target.telegraph.interruptible &&
      (spell.breakPower >= 35 || Boolean(reaction?.stunDuration) || Boolean(spell.ccConfig?.stunDuration))
    ) {
      target.telegraph = null;
      target.stunned = Math.max(target.stunned, 1.6);
      this.hitstopTimer = 0.05;
      this.pushLog(`Ngắt chiêu ${target.name} thành công!`, '#fde047', true);
    }

    if (reaction) {
      this.applyDungeonReactionEffects(target, reaction, Math.max(40, dmgOut.finalDamage));
    } else if (dmgOut.isCrit || spell.tier === 'supreme') {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.025);
    }

    if (spell.targeting === 'aoe' && !spell.fieldConfig && this.hazards.length < 6) {
      this.hazards.push({
        id: `hz_p_${this.nextEventId++}`,
        x: target.x,
        z: target.z,
        radius: 2.5,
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

  private applyDungeonReactionEffects(enemy: DungeonEnemyRuntime, reaction: ReactionDef, hitDamage: number) {
    this.reactionsTriggered += 1;
    this.discoveredReactionIds.add(reaction.id);
    if (reaction.isTri) {
      this.triReactionsTriggered += 1;
      this.hitstopTimer = 0.065;
    } else {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.035);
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
          this.damageDungeonEnemy(other, bloomDmg);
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
    }
    if (reaction.stunDuration) enemy.stunned = Math.max(enemy.stunned, reaction.stunDuration);
    if (reaction.slowRatio) {
      enemy.slowRatio = Math.max(enemy.slowRatio, reaction.slowRatio);
      enemy.slowTimer = 5.0;
    }
    if (reaction.armorShredRatio && reaction.armorShredDuration) {
      enemy.armorShred = Math.max(enemy.armorShred, reaction.armorShredRatio);
      enemy.armorShredTimer = Math.max(enemy.armorShredTimer, reaction.armorShredDuration);
    }
    if (reaction.shieldRatio) {
      const gain = Math.round(this.playerMaxHp * reaction.shieldRatio * this.stats.shieldPower);
      this.playerShield = Math.min(this.getShieldCap(), this.playerShield + gain);
    }
    const manaBack = (reaction.manaRestore ?? 0) + this.stats.manaOnReaction;
    if (manaBack > 0) {
      this.playerMana = Math.min(this.playerMaxMana, this.playerMana + manaBack);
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

  private damageDungeonEnemy(enemy: DungeonEnemyRuntime, amount: number) {
    if (!enemy.isAlive) return;
    enemy.hp = Math.max(0, enemy.hp - amount);
    this.totalDamageDealt += amount;

    if (enemy.tier === 'boss' && enemy.bossDef && enemy.hp > 0) {
      const ratio = enemy.hp / Math.max(1, enemy.maxHp);
      const nextIdx = enemy.phaseIndex + 1;
      if (nextIdx < enemy.bossDef.phases.length && ratio <= enemy.bossDef.phases[nextIdx].hpThreshold) {
        enemy.phaseIndex = nextIdx;
        enemy.telegraph = null;
        this.emitVfx({
          type: 'phase_shift',
          element: enemy.element,
          toX: enemy.x,
          toZ: enemy.z,
          label: enemy.bossDef.phases[nextIdx].name,
          colorHex: ELEMENTS[enemy.element].colorHex,
        });
        this.pushLog(`${enemy.name} chuyển sang ${enemy.bossDef.phases[nextIdx].name}!`, '#f97316', true);
      }
    }

    if (enemy.hp <= 0) {
      this.handleDungeonEnemyKilled(enemy);
    }
  }

  private handleDungeonEnemyKilled(enemy: DungeonEnemyRuntime) {
    enemy.isAlive = false;
    enemy.telegraph = null;
    this.sessionKills += 1;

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

    const rolled = rollEnemyLootDrop({
      tier: enemy.tier,
      element: enemy.element,
      floor: this.towerFloor,
      playerLevel: this.playerLevel,
      rng: this.rng,
    });

    // Immediate persistent Kill EXP so player levels up live inside the dungeon!
    this.sessionExpGained += rolled.exp;
    this.pendingRewards.push({
      id: this.nextRewardId++,
      sourceTier: enemy.tier,
      sourceName: enemy.name,
      exp: rolled.exp,
      essence: 0,
      holyDust: 0,
      astralShards: 0,
      floorCleared: enemy.tier === 'boss' ? this.towerFloor : undefined,
      bossId: enemy.tier === 'boss' ? enemy.bossDef?.id : undefined,
      areaId: this.areaId,
      isKill: true,
    });

    // Build clear drop label including Breakthrough Core & Spell Tome!
    const dropParts: string[] = [`+${rolled.essence} Tinh Hoa`];
    if (rolled.materialAmount) dropParts.push(`+${rolled.materialAmount} NL`);
    if (rolled.coreElement && rolled.coreAmount) {
      dropParts.push(`+${rolled.coreAmount} ${BREAKTHROUGH_CORE_META[rolled.coreElement].shortName}`);
    }
    if (rolled.tomeType && rolled.tomeAmount) {
      dropParts.push(`+${rolled.tomeAmount} ${SPELL_TOME_META[rolled.tomeType].shortName}`);
    }

    // Spawn glowing Essence/Material/Core/Tome orb on ground
    this.lootDrops.push({
      id: `loot_${this.nextEventId++}`,
      x: enemy.x + this.rng.range(-0.85, 0.85),
      z: enemy.z + this.rng.range(-0.85, 0.85),
      kind: rolled.materialElement || rolled.coreElement || rolled.tomeType ? 'material' : 'essence',
      rarity:
        rolled.coreElement || rolled.tomeType
          ? 'legendary'
          : enemy.tier === 'boss'
            ? 'epic'
            : enemy.tier === 'elite'
              ? 'rare'
              : 'common',
      label: dropParts.join(' · '),
      colorHex:
        rolled.coreElement
          ? BREAKTHROUGH_CORE_META[rolled.coreElement].colorHex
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

    if (enemy.tier === 'boss') {
      this.portalUnlocked = true;
      this.portalTransitionCooldown = 0.6;
      this.hitstopTimer = 0.08;
      this.pushLog(
        `★ Đã hạ ${enemy.name}! Cổng Sang Tầng ${this.towerFloor + 1} đã mở${rolled.coreElement ? ` · Rơi ${BREAKTHROUGH_CORE_META[rolled.coreElement].name}!` : '!'}`,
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

    for (const enemy of this.dungeonEnemies) {
      if (!enemy.isAlive) continue;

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
      enemy.auras = tickAuras(enemy.auras, dt);

      // Enemy DoT ticks (with optional Nature Parasite Leech heal!)
      const nextDots: ActiveDot[] = [];
      for (const dot of enemy.dots) {
        dot.remaining -= dt;
        dot.tickAccum += dt;
        if (dot.tickAccum >= 1.0) {
          dot.tickAccum -= 1.0;
          if (enemy.isAlive) {
            this.damageDungeonEnemy(enemy, dot.dps);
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
      }
      enemy.dots = nextDots;
      if (!enemy.isAlive || enemy.stunned > 0) continue;

      const dx = this.playerX - enemy.x;
      const dz = this.playerZ - enemy.z;
      const dist = Math.hypot(dx, dz);

      if (!enemy.isAggro && dist <= enemy.aggroRadius) {
        enemy.isAggro = true;
      }
      if (!enemy.isAggro) continue;

      enemy.facing = Math.atan2(dx, dz);
      const speedFactor = 1 - enemy.slowRatio * 0.45;

      // Active telegraph resolution
      if (enemy.telegraph) {
        enemy.telegraph.elapsed += dt * speedFactor;
        if (enemy.telegraph.elapsed >= enemy.telegraph.duration) {
          const tg = enemy.telegraph;
          enemy.telegraph = null;
          this.resolveBossTelegraph(tg, 1.0);
        }
        continue;
      }

      // Distinct AI movement policy by archetype
      const nx = dist > 0.01 ? dx / dist : 0;
      const nz = dist > 0.01 ? dz / dist : 0;
      let moveX = 0;
      let moveZ = 0;

      if (enemy.archetype === 'swarmer') {
        if (dist > enemy.attackRange * 0.85) {
          moveX = nx;
          moveZ = nz;
        }
      } else if (enemy.archetype === 'ranged') {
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
        const stepDist = enemy.moveSpeed * speedFactor * dt;
        const resolved = resolveDungeonCollision(
          enemy.x + moveX * stepDist,
          enemy.z + moveZ * stepDist,
          enemy.x,
          enemy.z,
          enemy.radius * 0.8,
          this.dungeonLayout,
        );
        enemy.x = resolved.x;
        enemy.z = resolved.z;
      }

      // Attack countdown
      enemy.attackTimer -= dt * speedFactor;
      if (enemy.attackTimer <= 0 && dist <= enemy.attackRange + 1.4) {
        enemy.attackTimer = enemy.attackInterval;
        const enemyAtkMult =
          (1 - enemy.dmgReduction) *
          (enemy.auras.some((a) => a.element === 'water') && this.hasKeystone('water_abyss_suppress') ? 0.82 : 1.0) *
          (enemy.blindTimer > 0 ? 0.55 : 1.0);
        const effAttack = Math.max(1, Math.round(enemy.attack * enemyAtkMult));
        if (enemy.tier === 'normal' && enemy.archetype === 'swarmer') {
          // Crisp melee strike
          if (dist <= enemy.attackRange + 0.9) {
            if (this.playerInvuln > 0) {
              this.registerPerfectDodge(6);
            } else {
              this.applyDamageToPlayer(effAttack, enemy.element);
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
            damage: enemy.attack,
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
            damage: Math.round(enemy.attack * 1.35),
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
            radius: 3.6,
            elapsed: 0,
            duration: 1.3,
            damage: Math.round(enemy.attack * phaseMult * 1.25),
            element: enemy.element,
            label: `${enemy.name}: Bùng Nổ Lãnh Địa`,
            interruptible: true,
          };
        }
      }
    }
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

  private applyDamageToBoss(amount: number) {
    this.bossHp = Math.max(0, this.bossHp - amount);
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
        this.bossTelegraph = null;
        this.hitstopTimer = 0.065;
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
          this.thermalCores = [
            { id: 'core_1', x: -4.2, z: -1.2, hp: Math.round(this.bossMaxHp * 0.085), maxHp: Math.round(this.bossMaxHp * 0.085), element: 'fire' },
            { id: 'core_2', x: 4.2, z: -1.2, hp: Math.round(this.bossMaxHp * 0.085), maxHp: Math.round(this.bossMaxHp * 0.085), element: 'fire' },
            { id: 'core_3', x: 0, z: 1.5, hp: Math.round(this.bossMaxHp * 0.085), maxHp: Math.round(this.bossMaxHp * 0.085), element: 'fire' },
          ];
          this.pushLog('3 Lõi Nhiệt xuất hiện! Dùng phép Thủy/Băng phá lõi để làm yếu giáp!', '#ff8a3d', true);
        }
        if (nextPhase.specialMechanic === 'overload_tri') {
          this.thermalCores = [];
          this.pushLog('OVERLOAD! Phòng thủ Boss sụp đổ — tung Tam Nguyên Tố để kết liễu!', '#fde047', true);
        }
      }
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
          this.applyDamageToBoss(dot.dps);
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

      if (hz.isPlayerOwned) {
        const distPlayer = Math.hypot(this.playerX - hz.x, this.playerZ - hz.z);
        const playerInside = distPlayer <= hz.radius + 0.4;

        // 1. Friendly Environmental Zone effects on Player
        if (hz.friendly && playerInside) {
          if (hz.fieldKind) labels.push(FIELD_LABEL_MAP[hz.fieldKind]);
          if (hz.healPerSec) {
            this.playerHp = Math.min(this.playerMaxHp, this.playerHp + hz.healPerSec * dt);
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
            this.playerUltimate = Math.min(100, this.playerUltimate + hz.ultPerSec * ultMult * dt);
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
        if (!hz.friendly) {
          // Lightning Totem periodic zap
          if (hz.totemZapInterval && hz.totemZapInterval > 0) {
            hz.totemZapTimer = (hz.totemZapTimer ?? hz.totemZapInterval) - dt;
            if (hz.totemZapTimer <= 0) {
              hz.totemZapTimer = hz.totemZapInterval;
              const zapDmg = Math.max(15, Math.round(hz.dps * hz.totemZapInterval));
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
                this.applyDamageToBoss(zapDmg);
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
                  const tickDmg = Math.max(1, Math.round(hz.dps * dt));
                  this.damageDungeonEnemy(e, tickDmg);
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
                const tickDmg = Math.max(1, Math.round(hz.dps * dt));
                this.applyDamageToBoss(tickDmg);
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
        if (d <= hz.radius && this.playerInvuln <= 0) {
          this.applyDamageToPlayer(hz.dps * dt, hz.element);
        }
      }

      if (hz.remaining > 0) {
        next.push(hz);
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
          this.applyDamageToBoss(explodeDmg);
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
    if (this.bossStunned > 0) return;

    const phase = this.baseBoss.phases[this.bossPhaseIndex] ?? this.baseBoss.phases[0];
    const speedFactor = 1 - this.bossSlowRatio * 0.45;
    const isEnraged = this.elapsedTime >= this.baseBoss.enrageTime;
    const enrageMult = isEnraged ? 1.65 : 1.0;

    // Gentle boss arena presence (subtle drift around -4.2 Z)
    this.bossX = Math.sin(this.elapsedTime * 0.45) * 1.4;

    // Active telegraph countdown
    if (this.bossTelegraph) {
      this.bossTelegraph.elapsed += dt * speedFactor;
      if (this.bossTelegraph.elapsed >= this.bossTelegraph.duration) {
        const tg = this.bossTelegraph;
        this.bossTelegraph = null;
        this.resolveBossTelegraph(tg, enrageMult);
      }
      return;
    }

    this.bossAttackTimer -= dt * speedFactor;
    if (this.bossAttackTimer <= 0) {
      this.bossAttackTimer = phase.attackInterval * (isEnraged ? 0.78 : 1.0);
      this.startBossSkill(phase.damageMult * this.getDifficultyAtkMult() * enrageMult);
    }
  }

  private startBossSkill(dmgMult: number) {
    const roll = this.rng.next();
    const atk = this.baseBoss.attack * dmgMult;
    const el = this.baseBoss.element;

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
      // Arena Pulse + spawn persistent elemental hazard zone
      this.bossTelegraph = {
        id: `tg_${this.nextEventId++}`,
        type: 'arena_pulse',
        x: this.bossX,
        z: this.bossZ,
        radius: 5.5,
        elapsed: 0,
        duration: 1.25,
        damage: Math.round(atk * 1.25),
        element: el,
        label: 'Xung Kích Lãnh Địa',
        interruptible: true,
      };
    }
  }

  private resolveBossTelegraph(tg: BossTelegraph, enrageMult: number) {
    const dist = Math.hypot(this.playerX - tg.x, this.playerZ - tg.z);
    const hit = dist <= tg.radius;

    this.emitVfx({
      type: 'boss_hit',
      element: tg.element,
      toX: tg.x,
      toZ: tg.z,
      damage: hit ? tg.damage : 0,
      colorHex: ELEMENTS[tg.element].colorHex,
      label: hit ? undefined : 'NÉ THÀNH CÔNG!',
    });

    if (hit) {
      if (this.playerInvuln > 0) {
        this.registerPerfectDodge(10);
      } else {
        this.applyDamageToPlayer(tg.damage * enrageMult, tg.element);
      }
    }

    // Spawn lingering hazard zone on Lava / Poison / Arena Pulse skills
    const phase = this.baseBoss.phases[this.bossPhaseIndex] ?? this.baseBoss.phases[0];
    if (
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
    if (this.perfectDodgeAwardedThisDash) return;
    this.perfectDodgeAwardedThisDash = true;
    this.perfectDodgeCount += 1;
    this.playerUltimate = Math.min(100, this.playerUltimate + ultBonus);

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

  private applyDamageToPlayer(amount: number, element: ElementId) {
    // Apply friendly field damage reduction + boss weakening debuffs (water_abyss_suppress, blind, bossDmgReduction)
    let mult = 1 - this.fieldDmgReduction;
    if (!this.isDungeonMode()) {
      mult *= 1 - this.bossDmgReduction;
      if (this.bossBlindTimer > 0) mult *= 0.6;
      if (this.bossAuras.some((a) => a.element === 'water') && this.hasKeystone('water_abyss_suppress')) {
        mult *= 0.82;
      }
    }

    const dmg = Math.max(1, Math.round(amount * Math.max(0.25, mult)));
    this.damageTaken += dmg;
    const hadShield = this.playerShield > 0;
    let remaining = dmg;
    if (this.playerShield > 0) {
      const absorbed = Math.min(this.playerShield, remaining);
      this.playerShield -= absorbed;
      remaining -= absorbed;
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
        const emergencyShield = Math.round(this.playerMaxHp * 0.35 * this.stats.shieldPower);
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
    if (this.isDungeonMode()) {
      const target = this.getActiveDungeonTarget();
      if (!target || Math.hypot(target.x - this.playerX, target.z - this.playerZ) > 13.5) {
        return;
      }
    }

    if (this.playerUltimate >= 100) {
      this.triggerUltimate();
      return;
    }

    const readySlots: { idx: number; spell: SpellDef; score: number }[] = [];
    const activeSlotCount = Math.min(this.equippedSpells.length, this.unlockedSpellSlots);
    for (let i = 0; i < activeSlotCount; i++) {
      const spell = this.equippedSpells[i];
      if ((this.spellCooldowns[spell.id] ?? 0) > 0) continue;
      const cost = Math.max(1, Math.round(spell.manaCost * (1 - this.stats.manaCostReduction)));
      if (this.playerMana < cost) continue;

      let score = spell.aiPriority;
      const existingEls = this.bossAuras.map((a) => a.element);
      const triggersTri =
        existingEls.length >= 2 &&
        !existingEls.includes(spell.element) &&
        Boolean(findReactionByElements([existingEls[0], existingEls[1], spell.element]));
      const triggersDual =
        existingEls.length >= 1 &&
        !existingEls.includes(spell.element) &&
        Boolean(findReactionByElements([existingEls[0], spell.element]));

      switch (this.strategy) {
        case 'max_dps':
          score = (spell.baseDamage / Math.max(0.2, spell.castTime)) * 1.4 + (triggersTri ? 90 : triggersDual ? 40 : 0);
          break;
        case 'reaction_first':
          score =
            (triggersTri ? 300 : triggersDual ? 190 : existingEls.includes(spell.element) ? 30 : 110) +
            spell.elementalApplication * 20;
          break;
        case 'mana_efficient':
          score = (spell.baseDamage / Math.max(5, cost)) * 28 + (triggersDual ? 50 : 0);
          break;
        case 'survival':
          if (this.playerHp < this.playerMaxHp * 0.78 || this.playerShield < 40) {
            score += (spell.healAmount ?? 0) * 3.5 + (spell.shieldAmount ?? 0) * 2.8;
          }
          break;
        case 'boss_break':
          score = spell.breakPower * 4 + (this.bossTelegraph?.interruptible ? 140 : 0) + (triggersTri ? 80 : 0);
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
        score += this.bossTelegraph?.interruptible ? 160 : 55;
      }

      // Bonus for Water/Ice when Thermal Cores exist
      if (this.thermalCores.length > 0 && (spell.element === 'water' || spell.element === 'ice')) {
        score += 120;
      }

      readySlots.push({ idx: i, spell, score });
    }

    if (readySlots.length === 0) return;
    readySlots.sort((a, b) => b.score - a.score);
    this.tryStartCast(readySlots[0].idx);
  }

  public getSnapshot(): CombatSnapshot {
    const phase = this.baseBoss.phases[this.bossPhaseIndex] ?? this.baseBoss.phases[0];
    const activeTarget = this.isDungeonMode() ? this.getActiveDungeonTarget() : null;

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
          radius: e.radius,
          hp: Math.round(e.hp),
          maxHp: e.maxHp,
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
      };
    }

    return {
      mode: this.mode,
      areaId: this.areaId,
      bossId: activeTarget?.bossDef?.id ?? this.baseBoss.id,
      bossName: activeTarget ? activeTarget.name : this.baseBoss.name,
      bossTitle: activeTarget
        ? activeTarget.tier === 'boss'
          ? this.baseBoss.title
          : activeTarget.tier === 'elite'
            ? 'Quái To · Tinh Anh'
            : 'Quái Nhỏ Hầm Ngục'
        : this.baseBoss.title,
      bossElement: activeTarget ? activeTarget.element : this.baseBoss.element,
      bossArchetype: activeTarget?.bossDef?.archetype ?? this.baseBoss.archetype,
      bossHp: activeTarget ? Math.round(activeTarget.hp) : Math.round(this.bossHp),
      bossMaxHp: activeTarget ? activeTarget.maxHp : this.bossMaxHp,
      bossDef: activeTarget
        ? Math.round(activeTarget.def * (1 - activeTarget.armorShred))
        : Math.round(this.baseBoss.def * phase.defMult * (1 - this.bossArmorShred)),
      bossArmorShred: activeTarget ? activeTarget.armorShred : this.bossArmorShred,
      bossPhaseIndex: activeTarget ? activeTarget.phaseIndex : this.bossPhaseIndex,
      bossPhaseName: phase.name,
      bossPhaseCount: this.baseBoss.phases.length,
      bossStunned: activeTarget ? activeTarget.stunned : this.bossStunned,
      bossEnraged: !this.isDungeonMode() && this.elapsedTime >= this.baseBoss.enrageTime,
      bossAuras: (activeTarget ? activeTarget.auras : this.bossAuras).map((a) => ({ ...a })),
      bossTelegraph: (activeTarget ? activeTarget.telegraph : this.bossTelegraph)
        ? { ...(activeTarget ? activeTarget.telegraph! : this.bossTelegraph!) }
        : null,
      bossX: activeTarget ? activeTarget.x : this.bossX,
      bossZ: activeTarget ? activeTarget.z : this.bossZ,
      thermalCores: this.thermalCores.map((c) => ({ ...c })),
      hazards: this.hazards.map((h) => ({ ...h })),
      playerHp: Math.round(this.playerHp),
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
          }
        : null,
      playerChanneling: this.playerChanneling,
      playerDodgeCooldown: this.playerDodgeCooldown,
      playerInvuln: this.playerInvuln,
      perfectDodgeCount: this.perfectDodgeCount,
      playerBuffs: this.playerBuffs.map((b) => ({ ...b })),
      activeFieldLabels: [...this.activeFieldLabels],
      spellCooldowns: { ...this.spellCooldowns },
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
