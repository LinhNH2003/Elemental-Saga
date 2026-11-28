import type {
  BossPostureState,
  ElementId,
  EnvironmentalFieldKind,
  FieldMutationId,
  FieldMutationState,
  HazardZone,
  InputBufferCommand,
  InputBufferState,
  ReactionDef,
  SpellDef,
  SpellTier,
} from '../core/types';

// ============================================================================
// 1. INPUT BUFFERING (140ms window, max 1 command, Dodge overrides Spell Cast)
// ============================================================================

export const INPUT_BUFFER_WINDOW_SEC = 0.14;

export function hasDirectSpellImpact(spell: Pick<SpellDef, 'baseDamage' | 'ccConfig' | 'elementalApplication'>): boolean {
  return spell.baseDamage > 0 || Boolean(spell.ccConfig) || spell.elementalApplication > 0;
}

export function canInterruptSpellHit(
  interruptible: boolean,
  inDungeon: boolean,
  spell: Pick<SpellDef, 'breakPower' | 'ccConfig'>,
  reaction: Pick<ReactionDef, 'stunDuration'> | null,
): boolean {
  const requiredBreakPower = inDungeon ? 35 : 40;
  return interruptible && (spell.breakPower >= requiredBreakPower ||
    (spell.ccConfig?.stunDuration ?? 0) > 0 || (reaction?.stunDuration ?? 0) > 0);
}

export function createInputBuffer(): InputBufferState {
  return { command: null };
}

export function pushInputBuffer(
  state: InputBufferState,
  next: Omit<InputBufferCommand, 'expiresIn'>,
  windowSec = INPUT_BUFFER_WINDOW_SEC,
): InputBufferState {
  const incoming: InputBufferCommand = { ...next, expiresIn: windowSec };
  const existing = state.command;
  if (!existing || existing.expiresIn <= 0) {
    return { command: incoming };
  }
  // Dodge always has strictly higher priority than Spell Cast / Ultimate within the buffer window
  if (incoming.kind === 'dodge') {
    return { command: incoming };
  }
  if (existing.kind === 'dodge') {
    return state;
  }
  // Latest non-dodge command replaces the previous buffered command (max 1 entry)
  return { command: incoming };
}

export function tickInputBuffer(state: InputBufferState, dt: number): InputBufferState {
  if (!state.command) return state;
  const remaining = state.command.expiresIn - dt;
  if (remaining <= 0) {
    return { command: null };
  }
  return { command: { ...state.command, expiresIn: remaining } };
}

export function consumeInputBuffer(state: InputBufferState): {
  command: InputBufferCommand | null;
  nextState: InputBufferState;
} {
  if (!state.command || state.command.expiresIn <= 0) {
    return { command: null, nextState: { command: null } };
  }
  return { command: state.command, nextState: { command: null } };
}

// ============================================================================
// 2. SLIDE-CASTING & DODGE CANCEL
// ============================================================================

/**
 * Movement speed multiplier while casting a spell:
 * - Basic: 45%
 * - Intermediate: 20%
 * - Supreme: 0% (rooted unless cancelled by Dodge)
 */
export function getSlideCastSpeedMultiplier(tier: SpellTier): number {
  if (tier === 'basic') return 0.45;
  if (tier === 'intermediate') return 0.2;
  return 0;
}

export interface DodgeCancelEvaluation {
  canCancel: boolean;
  /** True when cancelling in the final 25% recovery tail (free cancel) */
  isRecoveryTail: boolean;
  /** Early cancel before 75% forfeits the cast's MP (already spent on cast start) */
  forfeitsCast: boolean;
}

export function evaluateDodgeCancel(castElapsed: number, castDuration: number): DodgeCancelEvaluation {
  if (castDuration <= 0) {
    return { canCancel: true, isRecoveryTail: true, forfeitsCast: false };
  }
  const ratio = Math.max(0, Math.min(1, castElapsed / castDuration));
  const isRecoveryTail = ratio >= 0.75;
  return {
    canCancel: true,
    isRecoveryTail,
    forfeitsCast: !isRecoveryTail,
  };
}

// ============================================================================
// 3. MICRO-HITSTOP SLOW-MO (timeScale = 0.25, 45–75ms, 1.5s ICD)
// ============================================================================

export const SLOW_MO_TIME_SCALE = 0.25;
export const SLOW_MO_INTERNAL_COOLDOWN = 1.5;

export interface SlowMoState {
  remainingRealSec: number;
  cooldownSec: number;
  timeScale: number;
}

export function createSlowMoState(): SlowMoState {
  return { remainingRealSec: 0, cooldownSec: 0, timeScale: 1 };
}

export function triggerSlowMo(
  state: SlowMoState,
  durationRealSec: number,
  reducedEffects: boolean,
): SlowMoState {
  if (reducedEffects) return state;
  if (state.cooldownSec > 0 || state.remainingRealSec > 0) return state;
  const clamped = Math.max(0.045, Math.min(0.075, durationRealSec));
  return {
    remainingRealSec: clamped,
    cooldownSec: SLOW_MO_INTERNAL_COOLDOWN,
    timeScale: SLOW_MO_TIME_SCALE,
  };
}

export function stepSlowMo(
  state: SlowMoState,
  realDt: number,
): { nextState: SlowMoState; simDt: number; active: boolean } {
  const nextCooldown = Math.max(0, state.cooldownSec - realDt);
  if (state.remainingRealSec <= 0) {
    return {
      nextState: { remainingRealSec: 0, cooldownSec: nextCooldown, timeScale: 1 },
      simDt: realDt,
      active: false,
    };
  }
  const activeSlice = Math.min(realDt, state.remainingRealSec);
  const normalSlice = Math.max(0, realDt - activeSlice);
  const simDt = activeSlice * state.timeScale + normalSlice;
  const nextRemaining = Math.max(0, state.remainingRealSec - realDt);
  return {
    nextState: {
      remainingRealSec: nextRemaining,
      cooldownSec: nextCooldown,
      timeScale: nextRemaining > 0 ? SLOW_MO_TIME_SCALE : 1,
    },
    simDt,
    active: nextRemaining > 0,
  };
}

// ============================================================================
// 4. POSTURE BREAK 2.0 (Stagger Gauge, Channel Interrupt, Punish Burst)
// ============================================================================

export const STAGGER_DURATION_SEC = 4;
export const STAGGER_CHANNEL_BONUS = 1.6; // +60% posture damage during channeling telegraph
export const STAGGER_RECOVERY_MULT = 1.15;
export const STAGGER_RAGE_BONUS = 12;
export const STAGGER_MANA_BONUS = 25;

export function createPostureState(baseMaxPosture: number): BossPostureState {
  const base = Math.max(40, Math.round(baseMaxPosture));
  return {
    posture: base,
    maxPosture: base,
    baseMaxPosture: base,
    staggered: false,
    staggerTimer: 0,
    breakCount: 0,
    interruptBonusActive: false,
  };
}

export interface PostureDamageInput {
  baseBreakPower: number;
  spellRole?: SpellDef['role'];
  spellElement?: ElementId;
  isBreakReaction?: boolean;
  isTriReaction?: boolean;
  isUltimate?: boolean;
  isPostPerfectDodgeCounter?: boolean;
  isChanneling?: boolean;
  hitsWeakness?: boolean;
}

export function computePostureDamage(input: PostureDamageInput): number {
  let dmg = Math.max(0, input.baseBreakPower);
  if (input.spellRole === 'control') dmg *= 1.45;
  if (input.spellElement === 'earth' || input.spellElement === 'ice' || input.spellElement === 'lightning') {
    dmg *= 1.3;
  }
  if (input.isBreakReaction) dmg *= 1.6;
  if (input.isTriReaction) dmg *= 1.4;
  if (input.isUltimate) dmg *= 1.35;
  if (input.isPostPerfectDodgeCounter) dmg *= 1.5;
  if (input.isChanneling) dmg *= STAGGER_CHANNEL_BONUS;
  if (input.hitsWeakness) dmg *= 1.6;
  return Math.round(dmg);
}

export interface PostureApplyResult {
  state: BossPostureState;
  brokeNow: boolean;
  interruptedChannel: boolean;
  rageBonus: number;
  appliedDamage: number;
}

export function applyPostureDamage(
  state: BossPostureState,
  rawPostureDamage: number,
  isChanneling: boolean,
  staggerDurationMultiplier = 1,
): PostureApplyResult {
  if (state.staggered || rawPostureDamage <= 0) {
    return {
      state,
      brokeNow: false,
      interruptedChannel: false,
      rageBonus: 0,
      appliedDamage: 0,
    };
  }
  const applied = Math.max(1, Math.round(rawPostureDamage));
  const nextPosture = Math.max(0, state.posture - applied);
  if (nextPosture <= 0) {
    return {
      state: {
        ...state,
        posture: 0,
        staggered: true,
        staggerTimer: STAGGER_DURATION_SEC * staggerDurationMultiplier,
        staggerDuration: STAGGER_DURATION_SEC * staggerDurationMultiplier,
        breakCount: state.breakCount + 1,
        interruptBonusActive: isChanneling,
      },
      brokeNow: true,
      interruptedChannel: isChanneling,
      rageBonus: STAGGER_RAGE_BONUS,
      appliedDamage: applied,
    };
  }
  return {
    state: {
      ...state,
      posture: nextPosture,
    },
    brokeNow: false,
    interruptedChannel: false,
    rageBonus: 0,
    appliedDamage: applied,
  };
}

export function tickPostureState(state: BossPostureState, dt: number): {
  state: BossPostureState;
  recoveredNow: boolean;
} {
  if (!state.staggered) {
    return { state, recoveredNow: false };
  }
  const nextTimer = state.staggerTimer - dt;
  if (nextTimer <= 0) {
    const scaledMax = Math.round(state.maxPosture * STAGGER_RECOVERY_MULT);
    return {
      state: {
        ...state,
        maxPosture: scaledMax,
        posture: scaledMax,
        staggered: false,
        staggerTimer: 0,
        staggerDuration: undefined,
        interruptBonusActive: false,
      },
      recoveredNow: true,
    };
  }
  return {
    state: {
      ...state,
      staggerTimer: nextTimer,
    },
    recoveredNow: false,
  };
}

export function isPunishBurstEligible(
  posture: BossPostureState | undefined,
  isTriReaction: boolean,
  isUltimate: boolean,
): boolean {
  return Boolean(posture?.staggered && (isTriReaction || isUltimate));
}

// ============================================================================
// 5. FIELD × SPELL CROSS-REACTIONS (9 combos, strict 2.0s ICD per field)
// ============================================================================

export const FIELD_REACTION_ICD_SEC = 2.0;

export interface FieldCrossReactionSpec {
  id: FieldMutationId;
  fieldKind?: EnvironmentalFieldKind;
  triggerElement: ElementId;
  nameVi: string;
  color: string;
  durationSec: number;
  radiusMult: number;
  damageMult: number;
  postureDamage: number;
  freezeSec?: number;
  pullStrength?: number;
  blindSec?: number;
  healRegenMult?: number;
  armorShredSec?: number;
  totemRateMult?: number;
  exactSpellPower?: boolean;
  stunSec?: number;
  armorShred?: number;
  dpsMultiplier?: number;
  extendSec?: number;
  shieldRatio?: number;
  ultimateGain?: number;
  burnSec?: number;
}

export const FIELD_CROSS_REACTIONS: FieldCrossReactionSpec[] = [
  {
    id: 'electrified_pool',
    fieldKind: 'spring',
    triggerElement: 'lightning',
    nameVi: 'Vùng Nhiễm Điện',
    color: '#fde047',
    durationSec: 3.5,
    radiusMult: 1.08,
    damageMult: 1.35,
    postureDamage: 24,
    armorShredSec: 3.5,
    exactSpellPower: true,
    stunSec: 0.9,
    dpsMultiplier: 1.7,
  },
  {
    id: 'shattered_rink',
    fieldKind: 'spring',
    triggerElement: 'ice',
    nameVi: 'Đóng Băng Tức Thì',
    color: '#67e8f9',
    durationSec: 2.5,
    radiusMult: 1.05,
    damageMult: 0,
    postureDamage: 32,
    freezeSec: 2.2,
    armorShred: 0.18,
    armorShredSec: 2.2,
  },
  {
    id: 'fire_whirl',
    fieldKind: 'lava',
    triggerElement: 'wind',
    nameVi: 'Lốc Nguyên Tố',
    color: '#fb923c',
    durationSec: 4.0,
    radiusMult: 1.35,
    damageMult: 0,
    postureDamage: 18,
    pullStrength: 3.4,
    dpsMultiplier: 1.6,
    extendSec: 2,
  },
  {
    id: 'thorn_vortex',
    fieldKind: 'briar',
    triggerElement: 'wind',
    nameVi: 'Lốc Nguyên Tố',
    color: '#4ade80',
    durationSec: 4,
    radiusMult: 1.35,
    damageMult: 0,
    postureDamage: 18,
    pullStrength: 3.4,
    dpsMultiplier: 1.6,
    extendSec: 2,
  },
  {
    id: 'steam_burst',
    fieldKind: 'frost',
    triggerElement: 'fire',
    nameVi: 'Sương Hơi Bùng Nổ',
    color: '#bae6fd',
    durationSec: 2.8,
    radiusMult: 1.2,
    damageMult: 1.6,
    postureDamage: 20,
    blindSec: 2.8,
    exactSpellPower: true,
  },
  {
    id: 'scalding_mist',
    fieldKind: 'lava',
    triggerElement: 'water',
    nameVi: 'Sương Mù Bốc Hơi',
    color: '#bae6fd',
    durationSec: 4.0,
    radiusMult: 1.2,
    damageMult: 1.55,
    postureDamage: 20,
    blindSec: 4.0,
  },
  {
    id: 'blazing_brambles',
    fieldKind: 'briar',
    triggerElement: 'fire',
    nameVi: 'Bùng Cháy Rừng Gai',
    color: '#f97316',
    durationSec: 3.0,
    radiusMult: 1.15,
    damageMult: 1.75,
    postureDamage: 22,
    exactSpellPower: true,
    burnSec: 4,
  },
  {
    id: 'blooming_sanctuary',
    fieldKind: 'briar',
    triggerElement: 'water',
    nameVi: 'Nở Hoa Sinh Mệnh',
    color: '#4ade80',
    durationSec: 4.0,
    radiusMult: 1.15,
    damageMult: 0.9,
    postureDamage: 0,
    healRegenMult: 2.0,
  },
  {
    id: 'crystalline_fracture',
    fieldKind: 'frost',
    triggerElement: 'earth',
    nameVi: 'Địa Chấn Kết Tinh',
    color: '#d97706',
    durationSec: 3.0,
    radiusMult: 1.1,
    damageMult: 1.6,
    postureDamage: 48,
    armorShredSec: 4.5,
    shieldRatio: 0.16,
  },
  {
    id: 'tectonic_barrier',
    triggerElement: 'earth',
    nameVi: 'Địa Chấn Kết Tinh',
    color: '#d97706',
    durationSec: 2,
    radiusMult: 1,
    damageMult: 0,
    postureDamage: 48,
    shieldRatio: 0.16,
  },
  {
    id: 'resonant_tempest',
    fieldKind: 'totem',
    triggerElement: 'wind',
    nameVi: 'Lôi Bão Cộng Hưởng',
    color: '#a78bfa',
    durationSec: 4.0,
    radiusMult: 1.2,
    damageMult: 1.3,
    postureDamage: 28,
    totemRateMult: 2.0,
  },
  {
    id: 'void_eclipse',
    fieldKind: 'gravity',
    triggerElement: 'light',
    nameVi: 'Nhật Thực Sụp Đổ',
    color: '#fef08a',
    durationSec: 1.8,
    radiusMult: 1.25,
    damageMult: 1.85,
    postureDamage: 40,
    exactSpellPower: true,
    ultimateGain: 14,
  },
];

export function findFieldCrossReaction(
  fieldKind: EnvironmentalFieldKind | undefined,
  spellElement: ElementId,
): FieldCrossReactionSpec | null {
  return (
    FIELD_CROSS_REACTIONS.find((spec) => spec.fieldKind === fieldKind && spec.triggerElement === spellElement) ??
    FIELD_CROSS_REACTIONS.find((spec) => spec.fieldKind === undefined && spec.triggerElement === spellElement) ?? null
  );
}

export function resolveFieldSpellCrossReaction(
  zone: HazardZone,
  spellElement: ElementId,
): {
  triggered: boolean;
  spec: FieldCrossReactionSpec | null;
  mutation: FieldMutationState | null;
} {
  if (!zone.isPlayerOwned && (spellElement !== 'earth' || zone.hazardKind === 'safe_zone')) {
    return { triggered: false, spec: null, mutation: null };
  }
  if ((zone.fieldReactionCooldown ?? 0) > 0) {
    return { triggered: false, spec: null, mutation: null };
  }
  const spec = findFieldCrossReaction(zone.fieldKind, spellElement);
  if (!spec) {
    return { triggered: false, spec: null, mutation: null };
  }
  const mutation: FieldMutationState = {
    mutationId: spec.id,
    nameVi: spec.nameVi,
    triggerElement: spellElement,
    remainingDuration: spec.durationSec,
    color: spec.color,
  };
  return { triggered: true, spec, mutation };
}

// ============================================================================
// 6. BOSS GUARDIAN MECHANIC HELPERS (Deterministic Chaos Prime phases)
// ============================================================================

const CHAOS_PHASE_POOL: ElementId[] = [
  'fire',
  'water',
  'ice',
  'lightning',
  'earth',
  'wind',
  'nature',
  'light',
  'dark',
];

export function rollChaosPrimePhases(rng: () => number): [ElementId, ElementId, ElementId] {
  const pool = [...CHAOS_PHASE_POOL];
  const picked: ElementId[] = [];
  for (let i = 0; i < 3; i++) {
    const idx = Math.floor(rng() * pool.length) % pool.length;
    picked.push(pool.splice(idx, 1)[0]);
  }
  return [picked[0], picked[1], picked[2]];
}

/**
 * Checks whether a spell's element triggers any active player Field Cross-Reaction
 * (used by Auto-Battle `reaction_first` strategy).
 */
export function spellTriggersActiveFieldReaction(
  spellElement: ElementId,
  hazards: HazardZone[],
): boolean {
  for (const h of hazards) {
    if (h.remaining > 0 && h.element !== spellElement && resolveFieldSpellCrossReaction(h, spellElement).triggered) return true;
  }
  return false;
}
