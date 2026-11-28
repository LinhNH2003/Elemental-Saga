export type ElementId =
  | 'fire'
  | 'water'
  | 'ice'
  | 'lightning'
  | 'wind'
  | 'earth'
  | 'nature'
  | 'light'
  | 'dark';

export type SpellTier = 'basic' | 'intermediate' | 'supreme';

export type SpellRole = 'damage' | 'support' | 'control' | 'aoe' | 'environment';

export type SpellTomeType = 'support' | 'control' | 'environment';

export type TargetingType =
  | 'projectile'
  | 'aoe'
  | 'beam'
  | 'nova'
  | 'shield'
  | 'homing'
  | 'self'
  | 'field';

export type ReactionCategory =
  | 'Amplification'
  | 'Control'
  | 'DamageOverTime'
  | 'Defense'
  | 'Energy'
  | 'Break'
  | 'Chain'
  | 'Execution';

export type AutoBattleStrategy =
  | 'max_dps'
  | 'reaction_first'
  | 'mana_efficient'
  | 'survival'
  | 'boss_break';

export type AnimationQuality = 'cinematic' | 'balanced' | 'performance';

export type BossArchetype = 'golem' | 'serpent' | 'prism' | 'archon' | 'monolith';

export type EquipmentSlot = 'staff' | 'robe' | 'ring' | 'core';

export type ItemRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type SpellRank = ItemRarity | 'uncommon';

export type EquipmentSetId = 'elemental' | 'reaction' | 'critical' | 'mana' | 'hybrid';

export type CombatMode = 'boss' | 'dungeon' | 'survival' | 'tower' | 'pinnacle' | 'rift';

export type DungeonDifficulty = 'normal' | 'hard' | 'nightmare';

export type EnemyTier = 'normal' | 'elite' | 'boss';

export type EnemyArchetype =
  | 'swarmer'
  | 'ranged'
  | 'brute'
  | 'warden'
  | 'boss'
  | 'shielder'
  | 'trapper'
  | 'bomber';

export type AscensionId = 'resonance_savant' | 'runemaster' | 'battlemage';

export type SupportRuneId =
  | 'rune_multishot'
  | 'rune_pierce'
  | 'rune_siphon'
  | 'rune_echo'
  | 'rune_expand'
  | 'rune_counter';

export type SpellEvolutionBranch = 'a' | 'b';

export type AspectBehaviorId =
  | 'fire_burn_detonate'
  | 'fire_crit_splash'
  | 'fire_dodge_trail'
  | 'water_cast_heal'
  | 'water_reaction_cdr'
  | 'water_shield_cleanse'
  | 'ice_shatter_bonus'
  | 'ice_stagger_extend'
  | 'ice_tri_frost_ring'
  | 'lightning_triple_haste'
  | 'lightning_chain_arc'
  | 'lightning_crit_surge'
  | 'wind_dodge_cdr'
  | 'wind_swirl_spread'
  | 'wind_momentum_dmg'
  | 'earth_shield_thorns'
  | 'earth_stagger_crush'
  | 'earth_gravity_slow'
  | 'nature_poison_burst'
  | 'nature_regen_tick'
  | 'nature_first_root'
  | 'light_heal_power'
  | 'light_stagger_smite'
  | 'light_ult_hymn'
  | 'dark_curse_weaken'
  | 'dark_lifesteal'
  | 'dark_execute_reap';

export type RiftModifierId =
  | 'rift_eternal_rain'
  | 'rift_overcharge'
  | 'rift_twin_elites'
  | 'rift_blood_moon'
  | 'rift_iron_guard'
  | 'rift_arcane_storm';

export type BiomeObjectKind =
  | 'sulfur_crystal'
  | 'lightning_rod'
  | 'water_pool'
  | 'spore_flower'
  | 'ice_pillar'
  | 'healing_lotus'
  | 'void_obelisk';

export type TowerBranchKind = 'elite_vault' | 'arcane_altar' | 'forge_cache' | 'boss_gauntlet';

export type TowerMutatorId =
  | 'volatile_foes'
  | 'elemental_storm'
  | 'iron_posture'
  | 'mana_drought'
  | 'elite_swarm'
  | 'glass_cannon';

export interface TowerMutatorDef {
  id: TowerMutatorId;
  nameVi: string;
  shortTag: string;
  colorHex: string;
  penaltyVi: string;
  rewardVi: string;
  lootContribution: number;
  gearDropBonus?: number;
  essenceBonus?: number;
  crystalRuneBonus?: number;
  shardCoreBonus?: number;
  expBonus?: number;
  tomeBonus?: number;
  highRarityBonus?: number;
  ultChargeBonus?: number;
  bossChestBonus?: number;
}

export interface TowerMutatorProfile {
  activeMutators: TowerMutatorId[];
  hazardRank: 0 | 1 | 2 | 3;
  rawLootMultiplier: number;
  lootMultiplier: number;
  gearDropBonus: number;
  essenceBonus: number;
  crystalRuneBonus: number;
  shardCoreBonus: number;
  expBonus: number;
  tomeBonus: number;
  highRarityBonus: number;
  ultChargeBonus: number;
  bossChestBonus: number;
  playerDamageMult: number;
  enemyDamageMult: number;
  bossDamageMult: number;
  postureMult: number;
  manaRegenMult: number;
  reactionManaRestore: number;
  extraElitePacks: number;
  extraEliteAffix: number;
  hasVolatileFoes: boolean;
  hasElementalStorm: boolean;
}

export type DungeonRoomEventKind =
  | 'elemental_shrine'
  | 'cursed_chest'
  | 'pact_altar'
  | 'secret_rift';

export type DungeonRoomEventStatus = 'available' | 'active' | 'resolved' | 'failed';

export type ShrineBlessingId = 'infinite_mana' | 'gale_haste' | 'guaranteed_crit';

export interface ShrineBlessingDef {
  id: ShrineBlessingId;
  nameVi: string;
  descriptionVi: string;
  duration: number;
  element: ElementId;
  colorHex: string;
}

export type PactAltarOptionId = 'blood_reaction' | 'storm_overdrive' | 'decline';

export interface PactAltarOptionDef {
  id: PactAltarOptionId;
  nameVi: string;
  tradeoffVi: string;
  rewardVi: string;
  colorHex: string;
  maxHpPenaltyRatio: number;
  reactionDamageBonus: number;
  bonusBossChestDrops: number;
  castSpeedBonus?: number;
  ultGainBonus?: number;
}

export interface DungeonRoomEvent {
  id: string;
  kind: DungeonRoomEventKind;
  roomId: string;
  titleVi: string;
  subtitleVi: string;
  x: number;
  z: number;
  radius: number;
  colorHex: string;
  status: DungeonRoomEventStatus;
  timerRemaining?: number;
  maxTimer?: number;
  wavesRemaining?: number;
  chosenOptionId?: string;
}

export type DungeonContractKind = 'cursed_chest' | 'secret_rift' | 'pinnacle_key';

export interface DungeonContract {
  id: string;
  kind: DungeonContractKind;
  titleVi: string;
  descriptionVi: string;
  colorHex: string;
  createdAt: number;
}

export type PinnacleBossId = 'pinnacle_ignis' | 'pinnacle_voltaris' | 'pinnacle_chaos_prime';

export interface PinnacleBossDef {
  id: PinnacleBossId;
  baseBossId: string;
  nameVi: string;
  titleVi: string;
  trophyTitleVi: string;
  element: ElementId;
  areaId: string;
  archetype: BossArchetype;
  recommendedLevel: number;
  unlockFloor: number;
  maxHp: number;
  attack: number;
  def: number;
  enrageTime: number;
  enragePulseDamageMult?: number;
  guaranteedUniquePowerId: UniquePowerId;
  guaranteedSlot: EquipmentSlot;
  rewardAstralShards: number;
  rewardEssence: number;
  rewardExp: number;
  dropMaterial: ElementId;
  colorHex: string;
  mechanicSummaryVi: string;
  phases: BossPhaseDef[];
}

export interface PinnacleTrophyRecord {
  bossId: PinnacleBossId;
  kills: number;
  fastestClearSec: number;
  firstClearedAt: number;
  titleVi: string;
}

export type RiftSeedMode = 'daily' | 'weekly' | 'custom';

export interface RiftBuildSnapshot {
  level: number;
  equippedSpells: string[];
  activeMutators: TowerMutatorId[];
  spellPower: number;
}

export interface RiftRecord {
  seedCode: string;
  mode: RiftSeedMode;
  bestFloor: number;
  fastestClearSec: number;
  highestReactionCombo: number;
  updatedAt: number;
  buildSnapshot: RiftBuildSnapshot;
}

export interface ClearSpeedSnapshot {
  bestClearDps: number;
  fastestBossSec: number;
  fastestFloorSec: number;
  idleBonusRatio: number; // 0 .. 0.45
}

export interface RestedInsightState {
  remainingSeconds: number; // 0 .. 1800 (30 min)
  maxSeconds: number;
  expBonus: number; // 0.25
  runeDropBonus: number; // 0.15
}

export interface FamiliarState {
  element: ElementId;
  level: number; // 1..10
  enabled: boolean;
}

export interface AscensionDef {
  id: AscensionId;
  name: string;
  subtitle: string;
  unlockLevel: number;
  colorHex: string;
  description: string;
  mechanics: string[];
}

export interface SupportRuneDef {
  id: SupportRuneId;
  name: string;
  shortTag: string;
  colorHex: string;
  description: string;
  tradeoff?: string;
}

export interface RiftModifierDef {
  id: RiftModifierId;
  name: string;
  colorHex: string;
  effectText: string;
  rewardText: string;
  lootBonus: number;
  expBonus: number;
  coreBonusChance: number;
}

export interface TowerBoonDef {
  id: string;
  name: string;
  description: string;
  colorHex: string;
  effectType:
    | 'field_reaction_amp'
    | 'stagger_break_amp'
    | 'familiar_overdrive'
    | 'omega_mastery'
    | 'kill_sustain'
    | 'reaction_haste';
  value: number;
}

export interface TowerBranchChoice {
  id: string;
  kind: TowerBranchKind;
  title: string;
  subtitle: string;
  rewardHint: string;
  colorHex: string;
}

export interface BiomeInteractiveObject {
  id: string;
  kind: BiomeObjectKind;
  name: string;
  element: ElementId;
  x: number;
  z: number;
  radius: number;
  active: boolean;
  cooldown: number;
  maxCooldown: number;
}

export interface DamageSourceBreakdown {
  direct: number;
  reaction: number;
  field: number;
  dot: number;
  familiar: number;
  biome: number;
}

export type AttributeKey = 'int' | 'vit' | 'wis' | 'agi';

export interface PlayerAttributes {
  int: number; // Trí Tuệ: Pháp Lực & Sát thương Nguyên tố
  vit: number; // Thể Lực: HP tối đa & Hộ thuẫn
  wis: number; // Tinh Thần: Max Mana, Hồi Mana & Phản ứng
  agi: number; // Nhanh Nhẹn: Chí mạng, Tốc niệm, Giảm CD & Tốc chạy
}

export type IdleActivityType = 'boss_farm' | 'expedition' | 'offline_dungeon';

export type GameShellState = 'title' | 'playing' | 'paused' | 'gameover';

export type ActiveSceneMode = 'sanctum' | 'combat' | 'lab';

export type HubPanelId =
  | 'none'
  | 'world'
  | 'magic'
  | 'research'
  | 'forge'
  | 'inventory'
  | 'quests'
  | 'idle'
  | 'settings';

export interface ElementDef {
  id: ElementId;
  name: string;
  enName: string;
  identity: string;
  colorHex: string;
  colorInt: number;
  emissiveHex: string;
  auraName: string;
  auraDuration: number; // seconds
  materialName: string;
  strongAgainst: ElementId[];
  weakAgainst: ElementId[];
}

export type EnvironmentalFieldKind =
  | 'lava'
  | 'spring'
  | 'frost'
  | 'totem'
  | 'tailwind'
  | 'bulwark'
  | 'briar'
  | 'sanctuary'
  | 'gravity';

export type EnemyAffixId =
  | 'molten_trail'
  | 'arcane_orbit'
  | 'storm_link'
  | 'frost_aegis'
  | 'vampiric_pulse'
  | 'teleporter'
  | 'mana_leech'
  | 'frenzied'
  | 'elemental_ward'
  | 'summoner';

export interface EnemyAffixDef {
  id: EnemyAffixId;
  nameVi: string;
  shortTag: string;
  color: string;
  descriptionVi: string;
  element: ElementId;
}

export interface BossPostureState {
  posture: number;
  maxPosture: number;
  baseMaxPosture: number;
  staggered: boolean;
  staggerTimer: number;
  staggerDuration?: number;
  breakCount: number;
  interruptBonusActive: boolean;
}

export type FieldMutationId =
  | 'electrified_pool'
  | 'shattered_rink'
  | 'fire_whirl'
  | 'scalding_mist'
  | 'blazing_brambles'
  | 'blooming_sanctuary'
  | 'crystalline_fracture'
  | 'resonant_tempest'
  | 'void_eclipse'
  | 'steam_burst'
  | 'thorn_vortex'
  | 'tectonic_barrier';

export interface FieldMutationState {
  mutationId: FieldMutationId;
  nameVi: string;
  triggerElement: ElementId;
  remainingDuration: number;
  color: string;
}

export interface InputBufferCommand {
  kind: 'dodge' | 'cast' | 'ultimate';
  slotIndex?: number;
  isOmega?: boolean;
  expiresIn: number;
}

export interface InputBufferState {
  command: InputBufferCommand | null;
}

export type BossConstructKind =
  | 'thermal_core'
  | 'volt_pylon'
  | 'ice_wall'
  | 'revival_seed'
  | 'safe_zone';

export interface SpellFieldConfig {
  kind: EnvironmentalFieldKind;
  radius: number;
  duration: number;
  spawnAt: 'player' | 'target';
  friendly?: boolean;
  dpsRatio?: number;
  healPerSec?: number;
  manaPerSec?: number;
  shieldPerSec?: number;
  ultPerSec?: number;
  dmgReduction?: number;
  damageAmp?: number;
  critBonus?: number;
  moveSpeedBonus?: number;
  castSpeedBonus?: number;
  slowRatio?: number;
  rootOnEnter?: number;
  pullStrength?: number;
  armorShred?: number;
  enemyDamageReduction?: number;
  lifestealRatio?: number;
  cleanse?: boolean;
  totemZapInterval?: number;
}

export interface SpellBuffConfig {
  id: string;
  name: string;
  duration: number;
  spellPowerBonus?: number;
  castSpeedBonus?: number;
  moveSpeedBonus?: number;
  critRateBonus?: number;
  critDamageBonus?: number;
  cdrBonus?: number;
  healPerSec?: number;
  reactionBonus?: number;
  lifestealRatio?: number;
  burnOnHit?: boolean;
  manaSacrificeRatio?: number;
  shieldSacrificeRatio?: number;
}

export interface SpellCcConfig {
  stunDuration?: number;
  rootDuration?: number;
  slowRatio?: number;
  slowDuration?: number;
  blindDuration?: number;
  pullRadius?: number;
  pullStrength?: number;
  pushRadius?: number;
  armorShredRatio?: number;
  armorShredDuration?: number;
  swirlSpreadAuras?: boolean;
}

export interface SpellLearnRequirement {
  essence: number;
  tomeType?: SpellTomeType;
  tomeCount?: number;
  materialElement?: ElementId;
  materialCount?: number;
}

export interface SpellDef {
  id: string;
  name: string;
  element: ElementId;
  tier: SpellTier;
  role: SpellRole;
  secondaryRole?: SpellRole;
  description: string;
  manaCost: number;
  cooldown: number; // seconds
  castTime: number; // seconds
  baseDamage: number;
  projectileCount: number;
  elementalApplication: number; // stacks applied
  targeting: TargetingType;
  aoeRadiusMultiplier?: number;
  aiPriority: number;
  shieldAmount?: number;
  healAmount?: number;
  breakPower: number;
  unlockLevel: number;
  masteryBonusPerLevel: number; // e.g. 0.06 = +6% damage per mastery level
  learnRequirement?: SpellLearnRequirement;
  fieldConfig?: SpellFieldConfig;
  buffConfig?: SpellBuffConfig;
  ccConfig?: SpellCcConfig;
}

export interface ElementalAspectDef {
  id: string;
  element: ElementId;
  name: string;
  playstyle: string;
  description: string;
  statType:
    | 'elementDamage'
    | 'reactionDamage'
    | 'critRate'
    | 'critDamage'
    | 'manaRegen'
    | 'manaCostReduction'
    | 'castSpeed'
    | 'cdr'
    | 'shieldPower'
    | 'triReactionBonus'
    | 'manaOnReaction'
    | 'shieldOnCast';
  value: number;
  secondaryStatType?:
    | 'elementDamage'
    | 'reactionDamage'
    | 'critRate'
    | 'critDamage'
    | 'manaRegen'
    | 'castSpeed'
    | 'cdr'
    | 'shieldPower';
  secondaryValue?: number;
  behaviorId?: AspectBehaviorId;
  behaviorText?: string;
}

export interface ReactionDef {
  id: string;
  name: string;
  elements: ElementId[]; // 2 for Dual, 3 for Tri-Elemental
  isTri: boolean;
  categories: ReactionCategory[];
  multiplier: number;
  bonusFlatDamage: number;
  dotDamageRatio?: number;
  dotDuration?: number;
  stunDuration?: number;
  slowRatio?: number;
  shieldRatio?: number;
  manaRestore?: number;
  ultimateGain?: number;
  armorShredRatio?: number;
  armorShredDuration?: number;
  executeThreshold?: number;
  consumesAllAuras: boolean;
  description: string;
  colorHex: string;
}

export interface BossPhaseDef {
  name: string;
  hpThreshold: number; // 1.0 -> 0.65 -> 0.30
  damageMult: number;
  defMult: number;
  attackInterval: number;
  specialMechanic?: 'lava_zones' | 'thermal_cores' | 'overload_tri' | 'poison_spores' | 'tidal_surge' | 'frost_armor' | 'chain_pylons' | 'gale_push' | 'eclipse_curse' | 'chaos_shift';
  description: string;
}

export interface BossDef {
  id: string;
  name: string;
  title: string;
  areaId: string;
  tier: 'guardian' | 'elite' | 'legendary';
  archetype: BossArchetype;
  element: ElementId;
  recommendedLevel: number;
  maxHp: number;
  arena?: Pick<BossDef, 'maxHp'> & Partial<Pick<BossDef, 'enrageTime' | 'enragePulseDamageMult'>>;
  attack: number;
  def: number;
  resistances: Partial<Record<ElementId, number>>; // -0.35 weakness to +0.45 resistance
  enrageTime: number; // seconds
  enragePulseDamageMult?: number;
  weakReactionHint: string;
  phases: BossPhaseDef[];
  lore: string;
  rewardEssence: number;
  rewardExp: number;
  dropMaterial: ElementId;
}

export interface AreaDef {
  id: string;
  index: number;
  name: string;
  element: ElementId | 'mixed' | 'chaos';
  mechanic: string;
  recommendedLevel: number;
  bossId: string;
  skyTopHex: string;
  skyFogHex: string;
  groundColorHex: string;
  accentColorHex: string;
  ambientElementEffect: string;
}

export interface AffixStat {
  id: string;
  stat:
    | 'spellPower'
    | 'critRate'
    | 'critDamage'
    | 'elementDamage'
    | 'reactionDamage'
    | 'maxMana'
    | 'manaRegen'
    | 'castSpeed'
    | 'cdr'
    | 'shieldPower'
    | 'maxHp';
  label: string;
  value: number;
  isPercent: boolean;
  locked?: boolean;
  /** Number of +5/+10/+15 enhancement milestone amplifications (+25% each). */
  milestoneBoosts?: number;
}

export type UniquePowerId =
  | 'echo_prism'
  | 'conduit_weave'
  | 'tri_catalyst'
  | 'elemental_converter'
  | 'shatter_crown'
  | 'phoenix_ember'
  | 'thunder_stride'
  | 'gravity_heart';

export interface UniquePowerDef {
  id: UniquePowerId;
  nameVi: string;
  slot: EquipmentSlot | 'relic';
  colorHex: string;
  icdSec?: number;
  descriptionVi: string;
}

export type RuneId =
  | 'rune_fire'
  | 'rune_water'
  | 'rune_ice'
  | 'rune_lightning'
  | 'rune_wind'
  | 'rune_earth'
  | 'rune_nature'
  | 'rune_light'
  | 'rune_dark'
  | 'rune_breaker'
  | 'rune_fury'
  | 'rune_aegis';

export interface RuneDef {
  id: RuneId;
  nameVi: string;
  shortTag: string;
  category: 'elemental' | 'tactical';
  element?: ElementId;
  colorHex: string;
  descriptionVi: string;
  penBonus?: number; // +0.08 elemental PEN
  auraDurationBonus?: number; // +1.5s aura duration
  breakPowerBonus?: number; // +0.18 break power
  ultimateChargeBonus?: number; // +0.15 ult charge rate
  shieldHealBonus?: number; // +0.12 shield & heal power
}

export interface RuneWordDef {
  id: string;
  nameVi: string;
  pair: [RuneId, RuneId];
  colorHex: string;
  descriptionVi: string;
  bonuses: {
    elementDamage?: Partial<Record<ElementId, number>>;
    reactionDamage?: number;
    castSpeed?: number;
    shieldPower?: number;
    maxHp?: number;
    critDamage?: number;
    breakPowerBonus?: number;
    manaRegen?: number;
    healPowerBonus?: number;
    ultimateChargeBonus?: number;
  };
}

export type TemperRecipeId = 'burn' | 'crit' | 'field' | 'survival' | 'speed';

export interface TemperAffixStat extends AffixStat {
  recipeId: TemperRecipeId;
}

export interface TemperRecipeDef {
  id: TemperRecipeId;
  nameVi: string;
  colorHex: string;
  descriptionVi: string;
  pool: {
    stat: AffixStat['stat'];
    label: string;
    min: number;
    max: number;
    isPercent: boolean;
  }[];
}

export interface AutoSalvageConfig {
  enabled: boolean;
  /** Maximum rarity eligible for auto-salvage; Epic+ are always protected. */
  maxRarity: 'common' | 'rare';
  /** Only salvage items whose itemLevel < playerLevel - minLevelDelta (0 = all within maxRarity). */
  minLevelDelta: number;
  /** Keep any item whose effectivePower exceeds the currently equipped item in the same slot. */
  keepUpgrades: boolean;
  /** Equipment sets pinned by the player to never auto-salvage. */
  keepPreferredSets: EquipmentSetId[];
}

export interface LootPityState {
  legendaryMisses: number;
  mythicMisses: number;
}

export interface EquipmentItem {
  uid: string;
  name: string;
  slot: EquipmentSlot;
  rarity: ItemRarity;
  itemLevel: number;
  enhanceLevel: number;
  setId: EquipmentSetId;
  elementBias?: ElementId;
  basePower: number;
  affixes: AffixStat[];
  engraving?: {
    element: ElementId;
    bonusPercent: number;
  };
  legendaryPassive?: string;
  /** Build-defining unique power on Mythic items (Doc 02 §2.1). */
  uniquePowerId?: UniquePowerId;
  /** Socket slots: Epic = 1, Legendary/Mythic = 2 (expandable to 2 via Rune Hammer). */
  sockets?: (RuneId | null)[];
  /** Deterministic Tempering affix (separate from RNG reforge pool). */
  temperAffix?: TemperAffixStat;
  /** Remaining temper rolls (max 5; restorable once via Restore Stone). */
  temperCharges?: number;
  /** True once a Restore Stone has refreshed temperCharges on this item. */
  temperRestored?: boolean;
  /** Player lock protecting item from auto-salvage and accidental dismantle. */
  locked?: boolean;
}

export interface RelicDef {
  id: string;
  name: string;
  rarity: ItemRarity;
  description: string;
  bonusType:
    | 'reaction_damage'
    | 'mana_on_reaction'
    | 'crit_damage'
    | 'shield_on_cast'
    | 'tri_element_boost'
    | 'spell_power'
    | 'cast_speed'
    | 'offline_bonus';
  baseValue: number;
  perLevelValue: number;
  colorHex: string;
  uniquePowerId?: UniquePowerId;
}

export type TalentTier = 1 | 2 | 3 | 4 | 5;

export type TalentKeystoneId =
  // Mage Core
  | 'mage_tri_convergence'
  | 'mage_eternal_flow'
  | 'mage_archmage_apex'
  // Fire
  | 'fire_burn_spread'
  | 'fire_solar_crit'
  | 'fire_inferno_lord'
  // Water
  | 'water_tidal_restore'
  | 'water_abyss_suppress'
  | 'water_ocean_sovereign'
  // Ice
  | 'ice_shatter_nova'
  | 'ice_permafrost'
  | 'ice_absolute_zero'
  // Lightning
  | 'lightning_chain_arc'
  | 'lightning_overcharge'
  | 'lightning_sky_wrath'
  // Wind
  | 'wind_vortex_swirl'
  | 'wind_tempest_step'
  | 'wind_endless_gale'
  // Earth
  | 'earth_thorns_quake'
  | 'earth_bastion_regen'
  | 'earth_unbreakable_fortress'
  // Nature
  | 'nature_parasite_leech'
  | 'nature_bloom_bomb'
  | 'nature_primal_life'
  // Light
  | 'light_sanctuary_ult'
  | 'light_judgment_blind'
  | 'light_immortal_aegis'
  // Dark
  | 'dark_reaper_execute'
  | 'dark_curse_extend'
  | 'dark_void_sovereign';

export interface TalentItemCost {
  materialElement?: ElementId;
  materialCount?: number;
  coreElement?: ElementId;
  coreCount?: number;
  astralShards?: number;
  essence?: number;
}

export interface TalentNodeDef {
  id: string;
  branch: 'mage' | ElementId;
  subBranch: string;
  tier: TalentTier;
  col: number; // 0..4 column coordinate for visual tree layout
  name: string;
  description: string;
  mechanicText?: string;
  maxRank: number;
  stat:
    | 'spellPowerPct'
    | 'critRate'
    | 'critDamage'
    | 'elementDamage'
    | 'reactionDamage'
    | 'maxMana'
    | 'manaRegen'
    | 'castSpeed'
    | 'cdr'
    | 'shieldPower';
  valuePerRank: number;
  elementTarget?: ElementId;
  requires?: string[];
  requireAny?: boolean; // true = any single node in requires suffices (used for T5 Capstone)
  minBranchPoints?: number;
  exclusiveWith?: string[];
  isBreakthrough?: boolean;
  isApex?: boolean;
  keystoneId?: TalentKeystoneId;
  itemCost?: TalentItemCost;
  dropHint?: string;
}

export interface QuestDef {
  id: string;
  type: 'main' | 'side' | 'daily';
  title: string;
  description: string;
  targetType:
    | 'defeat_boss'
    | 'discover_reactions'
    | 'enhance_item'
    | 'trigger_reaction'
    | 'reach_level'
    | 'clear_dungeon'
    | 'survival_wave'
    | 'dismantle_item'
    | 'equip_aspects';
  targetId?: string;
  targetCount: number;
  rewardEssence: number;
  rewardExp: number;
  rewardShards: number;
  rewardRelicId?: string;
  rewardCoreElement?: ElementId;
  rewardCoreCount?: number;
  rewardTomeType?: SpellTomeType;
  rewardTomeCount?: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  category: 'combat' | 'collection' | 'progression';
  targetType:
    | 'boss_kills_total'
    | 'unique_bosses'
    | 'discover_reactions'
    | 'total_reactions'
    | 'reach_level'
    | 'survival_wave'
    | 'relic_count'
    | 'enhance_total';
  targetCount: number;
  rewardEssence: number;
  rewardShards: number;
}

export interface SurvivalUpgradeDef {
  id: string;
  name: string;
  description: string;
  effectType: 'fire_dmg' | 'reaction_mana' | 'lightning_echo' | 'kill_shield' | 'crit_surge' | 'all_dmg' | 'cdr_boost';
  value: number;
  colorHex: string;
}

export interface SavedLabExperiment {
  id: string;
  elements: ElementId[];
  reactionId: string | null;
  reactionName: string;
  createdAt: number;
}

export interface ComputedPlayerStats {
  maxHp: number;
  spellPower: number;
  critRate: number; // 0.05..0.95
  critDamage: number; // 1.5..4.0
  elementDamage: Record<ElementId, number>; // multiplier bonus e.g. 0.25
  reactionDamage: number; // multiplier bonus
  triReactionBonus: number;
  maxMana: number;
  manaRegen: number; // per second
  manaCostReduction: number; // 0..0.45
  castSpeed: number; // multiplier >= 1.0
  cdr: number; // 0..0.5
  shieldPower: number; // multiplier >= 1.0
  moveSpeedBonus: number; // 0..0.35
  manaOnReaction: number;
  shieldOnCast: number;
  offlineBonus: number;
  activeSets: { setId: EquipmentSetId; count: number; bonusText: string }[];
  activeKeystones?: TalentKeystoneId[];
  activeAscension?: AscensionId | null;
  activeAspectBehaviors?: AspectBehaviorId[];
  /** Itemization 2.0 combat modifiers (Doc 02). */
  elementPenetration?: Partial<Record<ElementId, number>>;
  auraDurationBonus?: number;
  breakPowerBonus?: number;
  ultimateChargeBonus?: number;
  healPowerBonus?: number;
  activeUniquePowers?: UniquePowerId[];
  activeRuneWords?: { id: string; nameVi: string; descriptionVi: string; colorHex: string; itemUid: string }[];
}

export interface SaveGame {
  metadata: {
    saveVersion: number;
    createdAt: number;
    updatedAt: number;
    playTimeSeconds: number;
  };
  player: {
    name: string;
    starterElement?: ElementId;
    level: number;
    exp: number;
    essence: number; // Tinh Hoa
    holyDust: number; // Bụi Thánh Quang
    astralShards: number; // Mảnh Tinh Thể
    attributes: PlayerAttributes;
    ascension?: AscensionId | null;
    familiar?: FamiliarState;
    talents: Record<string, number>;
    unlockedTalentNodes?: string[]; // Permanently item-unlocked breakthrough nodes preserved on reset
    activeBuildIndex: number;
    savedBuilds: {
      name: string;
      equippedSpells: string[];
      strategy: AutoBattleStrategy;
      equippedAspects?: Partial<Record<ElementId, string>>;
    }[];
  };
  progression: {
    unlockedAreas: string[];
    defeatedBosses: Record<string, number>; // bossId -> kill count
    clearedDungeons: Record<string, DungeonDifficulty[]>;
    bestSurvivalWave: number;
    highestTowerFloor: number;
    totalMonstersSlain: number;
    completedQuests: string[];
    claimedQuests: string[];
    claimedAchievements: string[];
    questProgress: Record<string, number>;
    totalReactionsTriggered: number;
    totalEnhances: number;
    totalDismantles: number;
    activeRiftModifiers?: RiftModifierId[];
    pityCounters?: LootPityState;
    /** Doc 03: Active Tower Mutators (0..3). */
    activeTowerMutators?: TowerMutatorId[];
    /** Doc 03: Equipped DungeonContract consumed on next Tower run. */
    selectedContractId?: string | null;
    /** Doc 03: Pinnacle Boss trophies & clears. */
    pinnacleTrophies?: Partial<Record<PinnacleBossId, PinnacleTrophyRecord>>;
    /** Doc 03: Deterministic Seeded Rift personal best records by seedCode. */
    riftRecords?: Record<string, RiftRecord>;
    /** Doc 03: Active -> Idle clear speed snapshot (up to +45% idle yield). */
    clearSpeed?: ClearSpeedSnapshot;
    /** Doc 03: Post-8h offline overflow converted into up to 30m active combat buff. */
    restedInsight?: RestedInsightState;
  };
  magic: {
    learnedSpells: string[];
    equippedSpells: string[]; // 5 slots
    slotRunes?: (SupportRuneId | null)[]; // 5 slots
    spellEvolutions?: Record<string, SpellEvolutionBranch>;
    milestoneSpells?: Partial<Record<6 | 10, string>>;
    spellMastery: Record<string, { level: number; exp: number }>;
    spellRanks?: Partial<Record<string, SpellRank>>;
    equippedAspects: Partial<Record<ElementId, string>>;
    discoveredReactions: string[];
    savedExperiments: SavedLabExperiment[];
  };
  inventory: {
    equipped: Record<EquipmentSlot, string | null>;
    items: EquipmentItem[];
    relics: Record<string, number>; // relicId -> level (0 or missing = locked)
    materials: Record<ElementId, number>;
    breakthroughCores?: Record<ElementId, number>;
    spellTomes?: Record<SpellTomeType, number>;
    runes?: Partial<Record<RuneId, number>>;
    runeHammers?: number;
    restoreStones?: number;
    /** Doc 03: Keys required to challenge Pinnacle Awakened Bosses. */
    pinnacleKeys?: number;
    /** Doc 03: Contracts awarded by Expeditions/Offline runs to force Tower events/drops. */
    dungeonContracts?: DungeonContract[];
  };
  idle: {
    activity: IdleActivityType;
    targetAreaId: string;
    targetBossId: string;
    lastLogoutAt: number;
  };
  settings: {
    animationQuality: AnimationQuality;
    hudScale?: 'compact' | 'normal' | 'large';
    showReactionHints?: boolean;
    autoHideJoystickOnKeyboard?: boolean;
    showAllSystems?: boolean;
    muted: boolean;
    sfxVolume: number; // 0..1
    screenShake: boolean;
    autoStrategy: AutoBattleStrategy;
    autoBattleEnabled: boolean;
    autoSalvage?: AutoSalvageConfig;
  };
}

export interface OfflineReport {
  elapsedSeconds: number;
  cappedSeconds: number;
  activity: IdleActivityType;
  targetName: string;
  cyclesCompleted: number;
  essence: number;
  exp: number;
  holyDust: number;
  materials: Partial<Record<ElementId, number>>;
  droppedItems: EquipmentItem[];
  /** Drops that did not fit the bag and were auto-dismantled on claim. */
  autoDismantled?: AutoDismantleSummary;
  /** Doc 03: Active -> Idle Clear-Speed Snapshot multiplier bonus (0..0.45). */
  clearSpeedBonusRatio?: number;
  /** Doc 03: DungeonContract awarded from Expeditions / long Idle sessions. */
  awardedContract?: DungeonContract | null;
  /** Doc 03: Post-8h offline overflow converted into Rested Insight seconds. */
  restedInsightSecondsAdded?: number;
  /** Doc 03: Bonus Pinnacle Key rolled from high-tier expeditions. */
  pinnacleKeyDropped?: number;
}

export interface AutoDismantleSummary {
  essence: number;
  holyDust: number;
  materials: Partial<Record<ElementId, number>>;
  names: string[];
}

export interface CombatLogEntry {
  id: number;
  time: number;
  text: string;
  color: string;
  isImportant?: boolean;
}

export interface ActiveAura {
  element: ElementId;
  stacks: number;
  remaining: number;
  maxDuration: number;
}

export interface ThermalCoreEntity {
  id: string;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  element: ElementId;
  kind?: BossConstructKind;
  label?: string;
  charge?: number;
  maxCharge?: number;
  timer?: number;
  maxTimer?: number;
  radius?: number;
  safeElement?: ElementId;
}

export interface ActivePlayerBuff {
  id: string;
  name: string;
  element: ElementId;
  remaining: number;
  maxDuration: number;
  spellPowerBonus?: number;
  castSpeedBonus?: number;
  moveSpeedBonus?: number;
  critRateBonus?: number;
  critDamageBonus?: number;
  cdrBonus?: number;
  healPerSec?: number;
  reactionBonus?: number;
  lifestealRatio?: number;
  burnOnHit?: boolean;
}

export interface HazardZone {
  id: string;
  x: number;
  z: number;
  radius: number;
  remaining: number;
  maxDuration: number;
  element: ElementId;
  dps: number;
  isPlayerOwned: boolean;
  fieldKind?: EnvironmentalFieldKind;
  friendly?: boolean;
  healPerSec?: number;
  manaPerSec?: number;
  shieldPerSec?: number;
  ultPerSec?: number;
  dmgReduction?: number;
  damageAmp?: number;
  critBonus?: number;
  moveSpeedBonus?: number;
  castSpeedBonus?: number;
  slowRatio?: number;
  pullStrength?: number;
  armorShred?: number;
  enemyDamageReduction?: number;
  lifestealRatio?: number;
  totemZapInterval?: number;
  totemZapTimer?: number;
  accumulatedDamage?: number;
  fieldReactionCooldown?: number;
  fieldReactionBaseDps?: number;
  empoweredFieldTag?: string;
  mutation?: FieldMutationState | null;
  hazardKind?: 'normal' | 'molten_trail' | 'death_bomb' | 'safe_zone' | 'teleporter_warn';
  explodeDamage?: number;
  blindRatio?: number;
}

export interface BossTelegraph {
  isPveTrap?: boolean;
  committed?: boolean;
  requiresTimedDodge?: boolean;
  id: string;
  type: 'circle' | 'ring' | 'line' | 'arena_pulse';
  x: number;
  z: number;
  radius: number;
  elapsed: number;
  duration: number;
  damage: number;
  element: ElementId;
  label: string;
  interruptible: boolean;
}

export interface CombatVfxEvent {
  id: number;
  type:
    | 'spell_cast'
    | 'spell_hit'
    | 'reaction'
    | 'tri_reaction'
    | 'field_reaction'
    | 'stagger_break'
    | 'punish_burst'
    | 'omega_cast'
    | 'familiar_bolt'
    | 'biome_trigger'
    | 'boss_hit'
    | 'player_hurt'
    | 'player_dodge'
    | 'perfect_dodge'
    | 'channel_mana'
    | 'phase_shift'
    | 'core_break'
    | 'ultimate'
    | 'level_up'
    | 'loot_pickup';
  element: ElementId;
  elements?: ElementId[];
  fromX?: number;
  fromZ?: number;
  toX?: number;
  toZ?: number;
  damage?: number;
  additionalProjectile?: boolean;
  isCrit?: boolean;
  label?: string;
  colorHex?: string;
  tier?: SpellTier;
  targeting?: TargetingType;
}

export interface DungeonRoomRect {
  id: string;
  name: string;
  role: 'entry' | 'corridor' | 'wing' | 'atrium' | 'sanctum';
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface DungeonProp {
  x: number;
  z: number;
  kind: 'pillar' | 'brazier' | 'crystal';
}

export interface DungeonTerrainRect {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface DungeonTerrain extends DungeonTerrainRect {
  id: string;
  kind: 'rubble' | 'mist';
}

export interface DungeonGuardianGate extends DungeonTerrainRect {
  guardianIds: string[];
  open: boolean;
}

export interface DungeonFloorLayout {
  floor: number;
  areaId: string;
  floorName: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  rooms: DungeonRoomRect[];
  props: DungeonProp[];
  terrain: DungeonTerrain[];
  guardianGate: DungeonGuardianGate;
  spawnX: number;
  spawnZ: number;
  portalX: number;
  portalZ: number;
  /** Doc 03: Deterministic dynamic room events (never on entry or sanctum). */
  events?: DungeonRoomEvent[];
}

export interface DungeonEnemySnapshot {
  phaseIndex?: number;
  id: string;
  name: string;
  tier: EnemyTier;
  archetype: EnemyArchetype;
  element: ElementId;
  bossId?: string;
  bossArchetype?: BossArchetype;
  x: number;
  z: number;
  facing: number;
  /** Monotonic visual signals; independent of damage, loot and simulation timing. */
  attackSequence?: number;
  hitSequence?: number;
  radius: number;
  hp: number;
  tacticalShield?: number;
  maxHp: number;
  shield?: number;
  stagger?: number;
  maxStagger?: number;
  staggerBrokenTimer?: number;
  posture?: BossPostureState;
  affixes?: EnemyAffixId[];
  wardElement?: ElementId;
  frostAegisActive?: boolean;
  isSummoned?: boolean;
  auras: ActiveAura[];
  stunned: number;
  armorShred: number;
  isAggro: boolean;
  isAlive: boolean;
  telegraph: BossTelegraph | null;
}

export interface WorldLootDrop {
  id: string;
  x: number;
  z: number;
  kind: 'equipment' | 'essence' | 'material';
  rarity: ItemRarity;
  label: string;
  colorHex: string;
  sourceTier: EnemyTier;
  sourceName: string;
  essence: number;
  exp: number;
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
  item?: EquipmentItem;
  age: number;
}

export interface DungeonRewardEvent {
  id: number;
  sourceTier: EnemyTier;
  sourceName: string;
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
  contractDrop?: DungeonContract;
  item?: EquipmentItem;
  floorCleared?: number;
  bossId?: string;
  areaId?: string;
  isKill?: boolean;
  isPickup?: boolean;
  isMimicKill?: boolean;
  isCursedChestClear?: boolean;
}

export interface DungeonSnapshot {
  floor: number;
  floorName: string;
  areaId: string;
  layout: DungeonFloorLayout;
  enemies: DungeonEnemySnapshot[];
  targetEnemyId: string | null;
  targetEnemyTier: EnemyTier;
  lootDrops: WorldLootDrop[];
  portal: {
    x: number;
    z: number;
    unlocked: boolean;
    nearPlayer: boolean;
  };
  enemiesRemaining: number;
  enemiesTotal: number;
  elitesRemaining: number;
  bossAlive: boolean;
  sessionKills: number;
  sessionLootCount: number;
  sessionExpGained: number;
  sessionEssenceGained: number;
  biomeObjects?: BiomeInteractiveObject[];
  pendingBranchChoices?: TowerBranchChoice[] | null;
  pendingTowerBoons?: TowerBoonDef[] | null;
  activeTowerBoons?: TowerBoonDef[];
  activeBranchKind?: TowerBranchKind | null;
  /** Doc 03: Dynamic Room Events & Tower Mutators state. */
  events?: DungeonRoomEvent[];
  nearbyEventId?: string | null;
  pendingEventChoice?: {
    eventId: string;
    kind: 'elemental_shrine' | 'pact_altar';
    titleVi: string;
    subtitleVi: string;
  } | null;
  activeMutators?: TowerMutatorId[];
  hazardRank?: 0 | 1 | 2 | 3;
  mutatorLootMult?: number;
  activeContract?: DungeonContract | null;
  activePact?: PactAltarOptionDef | null;
  cursedChestTimer?: number;
  mimicTimer?: number;
  riftSeedCode?: string | null;
  riftSeedMode?: RiftSeedMode | null;
  riftComboCurrent?: number;
  riftComboMax?: number;
}

export interface CombatSnapshot {
  bossAttackSequence?: number;
  bossHitSequence?: number;
  mode: CombatMode;
  areaId: string;
  bossId: string;
  bossName: string;
  bossTitle: string;
  bossElement: ElementId;
  bossArchetype: BossArchetype;
  bossHp: number;
  bossMaxHp: number;
  bossStagger?: number;
  bossMaxStagger?: number;
  bossStaggerBroken?: number;
  bossPosture?: BossPostureState;
  bossActiveAffixes?: EnemyAffixId[];
  bossWardElement?: ElementId;
  bossFrostAegisActive?: boolean;
  bossChaosPhaseElement?: ElementId;
  bossMechanicHint?: string;
  activeSlowMo?: boolean;
  perfectDodgeCounterReady?: boolean;
  punishBurstsTriggered?: number;
  bossDef: number;
  bossArmorShred: number;
  bossPhaseIndex: number;
  bossPhaseName: string;
  bossPhaseCount: number;
  bossStunned: number;
  bossEnraged: boolean;
  bossAuras: ActiveAura[];
  targetReactionCooldown?: number;
  bossTelegraph: BossTelegraph | null;
  bossX: number;
  bossZ: number;
  thermalCores: ThermalCoreEntity[];
  hazards: HazardZone[];
  biomeObjects?: BiomeInteractiveObject[];
  familiarPos?: { x: number; z: number; element: ElementId; level: number } | null;
  dynamicUltimateLabel?: string;
  dynamicUltimateElements?: [ElementId, ElementId];
  activeRiftModifiers?: RiftModifierId[];
  damageBreakdown?: DamageSourceBreakdown;
  staggerBreaksTriggered?: number;
  fieldReactionsTriggered?: number;
  playerHp: number;
  playerAuras?: ActiveAura[];
  playerMaxHp: number;
  playerShield: number;
  playerMana: number;
  playerMaxMana: number;
  playerUltimate: number; // 0..100
  playerX: number;
  playerZ: number;
  playerFacing: number;
  playerCasting: { spellId: string; element: ElementId; progress: number; duration: number; isOmega?: boolean } | null;
  playerChanneling: boolean;
  playerDodgeCooldown: number;
  playerInvuln: number;
  perfectDodgeCount: number;
  playerBuffs?: ActivePlayerBuff[];
  activeFieldLabels?: string[];
  unlockedSpellSlots: number;
  spellCooldowns: Record<string, number>;
  spellSlotManaCosts?: number[];
  spellSlotImpactProfiles?: Pick<SpellDef, 'id' | 'element' | 'elementalApplication' | 'baseDamage' | 'breakPower' | 'ccConfig'>[];
  elapsedTime: number;
  enrageRemaining: number;
  totalDamageDealt: number;
  damageTaken: number;
  reactionsTriggered: number;
  triReactionsTriggered: number;
  autoEnabled: boolean;
  strategy: AutoBattleStrategy;
  wave: number;
  dungeonDifficulty?: DungeonDifficulty;
  pendingSurvivalUpgrades: SurvivalUpgradeDef[] | null;
  activeSurvivalUpgrades: string[];
  outcome: 'ongoing' | 'victory' | 'defeat';
  combatLog: CombatLogEntry[];
  dungeon?: DungeonSnapshot;
  /** Doc 03: Pinnacle Boss, Active Mutators, and Rested Insight status. */
  isPinnacle?: boolean;
  pinnacleBossId?: PinnacleBossId | null;
  activeMutators?: TowerMutatorId[];
  hazardRank?: 0 | 1 | 2 | 3;
  mutatorLootMult?: number;
  restedInsightRemainingSec?: number;
  restedInsightActive?: boolean;
  riftSeedCode?: string | null;
}
