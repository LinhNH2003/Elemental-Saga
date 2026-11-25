import { AREA_MAP, BOSSES, SURVIVAL_UPGRADES } from '../content/areas';
import { ELEMENTS } from '../content/elements';
import { findReactionByElements } from '../content/reactions';
import { SPELL_MAP } from '../content/spells';
import { SeededRandom } from '../core/random';
import {
  ActiveAura,
  AutoBattleStrategy,
  BossDef,
  BossTelegraph,
  CombatLogEntry,
  CombatMode,
  CombatSnapshot,
  CombatVfxEvent,
  ComputedPlayerStats,
  DungeonDifficulty,
  ElementId,
  HazardZone,
  ReactionDef,
  SpellDef,
  SurvivalUpgradeDef,
  ThermalCoreEntity,
} from '../core/types';
import { resolveDamage } from './damageResolver';
import { applyElementalAura, tickAuras } from './reactionEngine';

export interface CombatInitConfig {
  mode: CombatMode;
  areaId: string;
  bossId: string;
  dungeonDifficulty?: DungeonDifficulty;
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

export interface ActiveDot {
  element: ElementId;
  dps: number;
  remaining: number;
  tickAccum: number;
}

export const ARENA_RADIUS = 10.5;
const PLAYER_SPEED = 5.8;

/**
 * Pure deterministic combat simulation (zero React / Three.js dependencies).
 * Supports both 60fps real-time play and fast headless balance simulations.
 */
export class CombatSimulation {
  readonly mode: CombatMode;
  readonly areaId: string;
  readonly dungeonDifficulty?: DungeonDifficulty;
  private rng: SeededRandom;
  private stats: ComputedPlayerStats;
  private baseBoss: BossDef;
  private equippedSpells: SpellDef[];
  private spellMastery: Record<string, { level: number; exp: number }>;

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
  public bossAttackTimer = 2.6;
  public bossTelegraph: BossTelegraph | null = null;
  public bossX = 0;
  public bossZ = -4.2;
  public bossDots: ActiveDot[] = [];
  public thermalCores: ThermalCoreEntity[] = [];
  public hazards: HazardZone[] = [];

  public playerHp: number;
  public playerMaxHp: number;
  public playerShield = 0;
  public playerMana: number;
  public playerMaxMana: number;
  public playerUltimate = 25;
  public playerX = 0;
  public playerZ = 4.8;
  public playerFacing = Math.PI; // Facing -Z (towards boss)
  public playerCasting: {
    spell: SpellDef;
    elapsed: number;
    duration: number;
  } | null = null;
  public playerChanneling = false;
  public playerDodgeCooldown = 0;
  public playerInvuln = 0;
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
    this.rng = new SeededRandom(config.seed);
    this.stats = { ...config.playerStats, elementDamage: { ...config.playerStats.elementDamage } };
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

    this.pushLog(
      `Bước vào ${AREA_MAP[this.areaId]?.name ?? 'Đấu Trường'} — đối đầu ${this.baseBoss.name}!`,
      '#fde047',
      true,
    );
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

    // 1. Update timers
    for (const id of Object.keys(this.spellCooldowns)) {
      if (this.spellCooldowns[id] > 0) {
        this.spellCooldowns[id] = Math.max(0, this.spellCooldowns[id] - dt);
      }
    }
    if (this.playerDodgeCooldown > 0) this.playerDodgeCooldown = Math.max(0, this.playerDodgeCooldown - dt);
    if (this.playerInvuln > 0) this.playerInvuln = Math.max(0, this.playerInvuln - dt);
    if (this.bossIcd > 0) this.bossIcd = Math.max(0, this.bossIcd - dt);
    if (this.bossStunned > 0) this.bossStunned = Math.max(0, this.bossStunned - dt);
    if (this.bossSlowTimer > 0) {
      this.bossSlowTimer = Math.max(0, this.bossSlowTimer - dt);
      if (this.bossSlowTimer === 0) this.bossSlowRatio = 0;
    }
    if (this.bossArmorShredTimer > 0) {
      this.bossArmorShredTimer = Math.max(0, this.bossArmorShredTimer - dt);
      if (this.bossArmorShredTimer === 0) this.bossArmorShred = 0;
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

    // 6. Tick Elemental Auras & DoTs on Boss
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
      this.dashTimer = 0.22;
      const dirX = len > 0.01 ? mx : Math.sin(this.playerFacing + Math.PI * 0.5);
      const dirZ = len > 0.01 ? mz : Math.cos(this.playerFacing + Math.PI * 0.5);
      this.dashVelX = dirX * 15.5;
      this.dashVelZ = dirZ * 15.5;
      this.emitVfx({
        type: 'player_dodge',
        element: 'wind',
        fromX: this.playerX,
        fromZ: this.playerZ,
      });
    }

    if (this.dashTimer > 0) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.playerX += this.dashVelX * dt;
      this.playerZ += this.dashVelZ * dt;
    } else if (len > 0.01) {
      const moveMult = this.playerCasting ? 0.55 : 1.0;
      this.playerX += mx * PLAYER_SPEED * moveMult * dt;
      this.playerZ += mz * PLAYER_SPEED * moveMult * dt;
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
    const spell = this.equippedSpells[slotIndex];
    if (!spell) return false;
    if ((this.spellCooldowns[spell.id] ?? 0) > 0) return false;

    const effectiveManaCost = Math.max(1, Math.round(spell.manaCost * (1 - this.stats.manaCostReduction)));
    if (this.playerMana < effectiveManaCost) return false;

    this.playerMana -= effectiveManaCost;
    const effectiveCd = Math.max(0.45, spell.cooldown * (1 - this.stats.cdr));
    this.spellCooldowns[spell.id] = effectiveCd;

    const effectiveCastTime = Math.max(0.14, spell.castTime / this.stats.castSpeed);
    this.playerCasting = {
      spell,
      elapsed: 0,
      duration: effectiveCastTime,
    };

    // Stage 1 & 2 VFX trigger: Magic Circle + Particle Convergence
    this.emitVfx({
      type: 'spell_cast',
      element: spell.element,
      fromX: this.playerX,
      fromZ: this.playerZ,
      toX: this.bossX,
      toZ: this.bossZ,
      tier: spell.tier,
      targeting: spell.targeting,
      label: spell.name,
    });

    return true;
  }

  private resolveSpellImpact(spell: SpellDef) {
    this.usedSpellCounts[spell.id] = (this.usedSpellCounts[spell.id] ?? 0) + 1;

    // Player self-buffs (heal / shield / relic shield_on_cast)
    if (spell.healAmount) {
      const heal = Math.round(spell.healAmount * (1 + this.stats.spellPower / 180));
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + heal);
    }
    const baseShield = (spell.shieldAmount ?? 0) + this.stats.shieldOnCast;
    if (baseShield > 0) {
      const shieldAdd = Math.round(baseShield * this.stats.shieldPower);
      this.playerShield = Math.min(this.playerMaxHp * 0.65, this.playerShield + shieldAdd);
    }

    // If IGNIS Phase 2 Thermal Cores are active, hit the nearest active core AND cleave Boss!
    let coreDestroyed = false;
    if (this.thermalCores.length > 0) {
      const targetCore = this.thermalCores[0];
      const counterBonus = spell.element === 'water' || spell.element === 'ice' ? 2.2 : 1.0;
      const coreDmg = Math.round(spell.baseDamage * (0.8 + this.stats.spellPower / 90) * counterBonus);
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

    // Apply Elemental Status & evaluate Dual / Tri-Elemental Reaction
    const reactRes = applyElementalAura(
      this.bossAuras,
      spell.element,
      spell.elementalApplication,
      this.bossIcd,
    );
    this.bossAuras = reactRes.updatedAuras;
    this.bossIcd = reactRes.internalCooldown;
    const reaction = reactRes.reaction;

    const phase = this.baseBoss.phases[this.bossPhaseIndex] ?? this.baseBoss.phases[0];
    const isOverloadTri = phase.specialMechanic === 'overload_tri';

    // Core damage calculation via Unified Damage Resolver
    const masteryLevel = this.spellMastery[spell.id]?.level ?? 1;
    const coreShieldPenalty = this.thermalCores.length > 0 ? 0.65 : 1.0;
    const dmgOut = resolveDamage({
      baseDamage: spell.baseDamage,
      spellElement: spell.element,
      masteryLevel,
      masteryBonusPerLevel: spell.masteryBonusPerLevel,
      stats: this.stats,
      targetDef: this.baseBoss.def * phase.defMult,
      targetArmorShred: this.bossArmorShred,
      targetResistances: this.baseBoss.resistances,
      targetElement: this.baseBoss.element,
      targetHpRatio: this.bossHp / this.bossMaxHp,
      reaction,
      bonusMultiplier: coreShieldPenalty,
      isOverloadTriVulnerable: isOverloadTri,
      rng: this.rng,
    });

    this.applyDamageToBoss(dmgOut.finalDamage);

    // Stage 3 & 4 VFX: Projectile Impact + Aftermath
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

    // Survival Lightning Echo proc
    if (
      spell.element === 'lightning' &&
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

    // Interrupt Boss cast if high breakPower or Stun reaction
    if (this.bossTelegraph && this.bossTelegraph.interruptible && (spell.breakPower >= 40 || (reaction && reaction.stunDuration))) {
      this.bossTelegraph = null;
      this.bossStunned = Math.max(this.bossStunned, 1.4);
      this.hitstopTimer = 0.06;
      this.pushLog(`Ngắt chiêu Boss thành công bằng ${spell.name}!`, '#fde047', true);
    }

    // Apply Reaction side-effects
    if (reaction) {
      this.applyReactionEffects(reaction, dmgOut.finalDamage);
    } else if (dmgOut.isCrit || spell.tier === 'supreme' || coreDestroyed) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.035);
    }

    // Create a subtle player aftermath zone for AoE spells
    if (spell.targeting === 'aoe' && this.hazards.length < 4) {
      this.hazards.push({
        id: `hz_p_${this.nextEventId++}`,
        x: this.bossX,
        z: this.bossZ,
        radius: 2.3,
        remaining: 3.5,
        maxDuration: 3.5,
        element: spell.element,
        dps: Math.round(dmgOut.finalDamage * 0.14),
        isPlayerOwned: true,
      });
    }
  }

  private applyReactionEffects(reaction: ReactionDef, hitDamage: number) {
    this.reactionsTriggered += 1;
    this.discoveredReactionIds.add(reaction.id);
    if (reaction.isTri) {
      this.triReactionsTriggered += 1;
      this.hitstopTimer = 0.075; // Heavy celebratory hitstop on Tri-Elemental Reaction
    } else {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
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
      this.playerShield = Math.min(this.playerMaxHp * 0.7, this.playerShield + gain);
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
    this.playerInvuln = Math.max(this.playerInvuln, 0.8);

    const leadEl = this.equippedSpells[0]?.element ?? 'fire';
    const secondEl = this.equippedSpells[1]?.element ?? 'water';
    const thirdEl = this.equippedSpells[2]?.element ?? 'lightning';

    const triCheck = findReactionByElements([leadEl, secondEl, thirdEl]);
    const dmgOut = resolveDamage({
      baseDamage: 320,
      spellElement: leadEl,
      masteryLevel: 3,
      masteryBonusPerLevel: 0.08,
      stats: this.stats,
      targetDef: this.baseBoss.def * 0.5,
      targetArmorShred: Math.max(this.bossArmorShred, 0.3),
      targetResistances: this.baseBoss.resistances,
      targetElement: this.baseBoss.element,
      targetHpRatio: this.bossHp / this.bossMaxHp,
      reaction: triCheck,
      bonusMultiplier: 1.25,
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
    const next: HazardZone[] = [];
    for (const hz of this.hazards) {
      hz.remaining -= dt;
      if (hz.isPlayerOwned) {
        const d = Math.hypot(this.bossX - hz.x, this.bossZ - hz.z);
        if (d <= hz.radius + 1.8 && this.bossHp > 0) {
          this.applyDamageToBoss(Math.round(hz.dps * dt));
        }
      } else {
        const d = Math.hypot(this.playerX - hz.x, this.playerZ - hz.z);
        if (d <= hz.radius && this.playerInvuln <= 0) {
          this.applyDamageToPlayer(hz.dps * dt, hz.element);
        }
      }
      if (hz.remaining > 0) next.push(hz);
    }
    this.hazards = next;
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
        this.playerUltimate = Math.min(100, this.playerUltimate + 10);
        this.pushLog('Né đòn hoàn hảo! +10 Năng lượng Tuyệt Kỹ.', '#6ee7b7');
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

  private applyDamageToPlayer(amount: number, element: ElementId) {
    const dmg = Math.max(1, Math.round(amount));
    this.damageTaken += dmg;
    let remaining = dmg;
    if (this.playerShield > 0) {
      const absorbed = Math.min(this.playerShield, remaining);
      this.playerShield -= absorbed;
      remaining -= absorbed;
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
    if (this.playerUltimate >= 100) {
      this.triggerUltimate();
      return;
    }

    const readySlots: { idx: number; spell: SpellDef; score: number }[] = [];
    for (let i = 0; i < this.equippedSpells.length; i++) {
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
    return {
      mode: this.mode,
      areaId: this.areaId,
      bossId: this.baseBoss.id,
      bossName: this.baseBoss.name,
      bossTitle: this.baseBoss.title,
      bossElement: this.baseBoss.element,
      bossArchetype: this.baseBoss.archetype,
      bossHp: Math.round(this.bossHp),
      bossMaxHp: this.bossMaxHp,
      bossDef: Math.round(this.baseBoss.def * phase.defMult * (1 - this.bossArmorShred)),
      bossArmorShred: this.bossArmorShred,
      bossPhaseIndex: this.bossPhaseIndex,
      bossPhaseName: phase.name,
      bossPhaseCount: this.baseBoss.phases.length,
      bossStunned: this.bossStunned,
      bossEnraged: this.elapsedTime >= this.baseBoss.enrageTime,
      bossAuras: this.bossAuras.map((a) => ({ ...a })),
      bossTelegraph: this.bossTelegraph ? { ...this.bossTelegraph } : null,
      bossX: this.bossX,
      bossZ: this.bossZ,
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
      spellCooldowns: { ...this.spellCooldowns },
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
