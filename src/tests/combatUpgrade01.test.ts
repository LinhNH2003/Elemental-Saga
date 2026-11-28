import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_ELITE_AFFIX_IDS, getWardPairForSeed, rollEliteAffixes } from '../content/eliteAffixes';
import { REACTIONS } from '../content/reactions';
import { SeededRandom } from '../core/random';
import { ElementId, EnvironmentalFieldKind, FieldMutationId, HazardZone } from '../core/types';
import { createInitialSave } from '../persistence/saveManager';
import { computePlayerStats } from '../sim/characterStats';
import {
  applyPostureDamage,
  computePostureDamage,
  consumeInputBuffer,
  createInputBuffer,
  createPostureState,
  createSlowMoState,
  evaluateDodgeCancel,
  FIELD_CROSS_REACTIONS,
  FIELD_REACTION_ICD_SEC,
  findFieldCrossReaction,
  getSlideCastSpeedMultiplier,
  INPUT_BUFFER_WINDOW_SEC,
  isPunishBurstEligible,
  pushInputBuffer,
  resolveFieldSpellCrossReaction,
  rollChaosPrimePhases,
  SLOW_MO_INTERNAL_COOLDOWN,
  SLOW_MO_TIME_SCALE,
  spellTriggersActiveFieldReaction,
  STAGGER_DURATION_SEC,
  STAGGER_RAGE_BONUS,
  stepSlowMo,
  tickInputBuffer,
  tickPostureState,
  triggerSlowMo,
} from '../sim/combatMechanics';
import { CombatSimulation } from '../sim/combatSim';
import { resolveDamage } from '../sim/damageResolver';
import { generateDungeonFloor } from '../sim/dungeonMap';

function makeTestStats(level = 30) {
  const save = createInitialSave(1_700_000_000_000, 'fire');
  save.player.level = level;
  const stats = computePlayerStats(save);
  return {
    save,
    stats: {
      ...stats,
      maxHp: Math.max(stats.maxHp, 3500),
      maxMana: Math.max(stats.maxMana, 600),
      spellPower: Math.max(stats.spellPower, 380),
      critRate: 0, // deterministic non-crit baseline for ratio checks
    },
  };
}

test('early Tri reactions scale their extra damage and reach full power at level 15', () => {
  const { stats } = makeTestStats();
  const tri = REACTIONS.find((reaction) => reaction.isTri)!;
  const dual = REACTIONS.find((reaction) => !reaction.isTri)!;
  const hit = (playerLevel: number, reaction: typeof tri | null) => resolveDamage({
    playerLevel, reaction, stats, baseDamage: 48, spellElement: 'fire',
    masteryLevel: 1, masteryBonusPerLevel: 0.06,
    targetDef: 75, targetArmorShred: 0, targetResistances: { fire: 0.2 },
    targetElement: 'fire', targetHpRatio: 1, rng: new SeededRandom(1),
  });
  const plain = hit(3, null);
  const early = hit(3, tri);
  const full = hit(15, tri);
  assert.equal(early.directDamage, plain.finalDamage);
  assert.ok(early.finalDamage > plain.finalDamage && early.finalDamage < full.finalDamage);
  assert.ok(Math.abs((early.finalDamage - plain.finalDamage) /
    (full.finalDamage - plain.finalDamage) - 0.28) < 0.01);
  assert.ok(hit(10, tri).finalDamage > early.finalDamage);
  assert.deepEqual(full, hit(64, tri));
  assert.deepEqual(hit(3, dual), hit(15, dual));
});

// ============================================================================
// 1. ACTION COMBAT FEEL (Input Buffer, Dodge Cancel, Slide-Cast, Micro-Hitstop)
// ============================================================================

test('Input Buffer holds 1 command for 140ms and Dodge strictly overrides Spell/Ultimate', () => {
  let buf = createInputBuffer();
  buf = pushInputBuffer(buf, { kind: 'cast', slotIndex: 2 });
  assert.equal(buf.command?.kind, 'cast');
  assert.equal(buf.command?.expiresIn, INPUT_BUFFER_WINDOW_SEC);

  // Dodge overrides queued cast
  buf = pushInputBuffer(buf, { kind: 'dodge' });
  assert.equal(buf.command?.kind, 'dodge');

  // Spell cast cannot overwrite a queued Dodge
  buf = pushInputBuffer(buf, { kind: 'cast', slotIndex: 0 });
  assert.equal(buf.command?.kind, 'dodge');

  // Ultimate cannot overwrite a queued Dodge
  buf = pushInputBuffer(buf, { kind: 'ultimate' });
  assert.equal(buf.command?.kind, 'dodge');

  // Consumes cleanly before expiry
  buf = tickInputBuffer(buf, 0.1);
  assert.ok((buf.command?.expiresIn ?? 0) > 0);
  const consumed = consumeInputBuffer(buf);
  assert.equal(consumed.command?.kind, 'dodge');
  assert.equal(consumed.nextState.command, null);

  // Expires cleanly past 140ms
  buf = pushInputBuffer(consumed.nextState, { kind: 'cast', slotIndex: 1 });
  buf = tickInputBuffer(buf, 0.15);
  assert.equal(buf.command, null);
});

test('Slide-Cast speed multipliers and Dodge Cancel recovery-tail window match Doc 01', () => {
  assert.equal(getSlideCastSpeedMultiplier('basic'), 0.45);
  assert.equal(getSlideCastSpeedMultiplier('intermediate'), 0.2);
  assert.equal(getSlideCastSpeedMultiplier('supreme'), 0);

  const earlyCancel = evaluateDodgeCancel(0.15, 0.4);
  assert.equal(earlyCancel.isRecoveryTail, false);
  assert.equal(earlyCancel.forfeitsCast, true);

  const lateCancel = evaluateDodgeCancel(0.32, 0.4); // 80% >= 75%
  assert.equal(lateCancel.isRecoveryTail, true);
  assert.equal(lateCancel.forfeitsCast, false);
});

test('Micro-Hitstop slow-mo runs at 0.25x for 45-75ms with 1.5s ICD and respects reducedEffects', () => {
  let sm = createSlowMoState();
  // Blocked when reducedEffects is enabled
  sm = triggerSlowMo(sm, 0.06, true);
  assert.equal(sm.remainingRealSec, 0);
  const noOp = stepSlowMo(sm, 0.016);
  assert.equal(noOp.active, false);
  assert.equal(noOp.simDt, 0.016);

  // Triggers normally when reducedEffects is false
  sm = triggerSlowMo(sm, 0.06, false);
  assert.equal(sm.remainingRealSec, 0.06);
  assert.equal(sm.cooldownSec, SLOW_MO_INTERNAL_COOLDOWN);
  assert.equal(sm.timeScale, SLOW_MO_TIME_SCALE);

  const mid = stepSlowMo(sm, 0.02);
  assert.equal(mid.active, true);
  assert.ok(Math.abs(mid.simDt - 0.02 * SLOW_MO_TIME_SCALE) < 1e-6);

  // Blocked by internal cooldown even after active slow-mo finishes
  const after = stepSlowMo(mid.nextState, 0.05);
  assert.equal(after.active, false);
  const blocked = triggerSlowMo(after.nextState, 0.06, false);
  assert.equal(blocked.remainingRealSec, 0);

  // Available again after 1.5s ICD passes
  const ready = stepSlowMo(blocked, 1.5);
  const again = triggerSlowMo(ready.nextState, 0.055, false);
  assert.equal(again.remainingRealSec, 0.055);
});

test('CombatSimulation executes Slide-Casting, Dodge Cancel, and buffered commands live', () => {
  const { save, stats } = makeTestStats(30);
  const sim = new CombatSimulation({
    mode: 'boss',
    areaId: 'origin_plains',
    bossId: 'boss_aetherion',
    playerLevel: 30,
    seed: 101,
    playerStats: stats,
    equippedSpellIds: ['fire_basic', 'fire_mid', 'fire_sup', 'water_basic'],
    spellMastery: save.magic.spellMastery,
    autoEnabled: false,
    strategy: 'reaction_first',
    reducedEffects: false,
  });

  const startX = sim.getSnapshot().playerX;
  // Cast Basic spell (fire_basic) while holding right movement -> should slide-cast (move > 0)
  sim.step(0.05, { castSlotIndex: 0, moveX: 1, moveZ: 0 });
  sim.step(0.05, { moveX: 1, moveZ: 0 });
  const afterBasicSlide = sim.getSnapshot();
  assert.ok(afterBasicSlide.playerX > startX + 0.05, 'Basic spell must allow 45% slide-casting movement');

  // Let basic cast complete, then cast Supreme spell (fire_sup) -> should root at 0% speed while casting
  for (let i = 0; i < 20; i++) sim.step(0.05, { moveX: 0, moveZ: 0 });
  sim.step(0.05, { castSlotIndex: 2, moveX: 0, moveZ: 0 });
  assert.equal(sim.playerCasting?.spell.tier, 'supreme', 'Supreme spell cast should be active');
  const preSupX = sim.getSnapshot().playerX;
  sim.step(0.05, { moveX: 1, moveZ: 0 });
  assert.equal(sim.getSnapshot().playerX, preSupX, 'Supreme spell must root player (0% slide-cast)');

  // Press Dodge mid-cast -> immediately cancels cast and dashes
  sim.step(0.05, { dodgeJustPressed: true, moveX: -1, moveZ: 0 });
  const afterCancel = sim.getSnapshot();
  assert.equal(sim.playerCasting, null, 'Dodge must immediately cancel active cast');
  assert.ok(afterCancel.playerDodgeCooldown > 0, 'Dodge Cancel must trigger dodge dash');
});

// ============================================================================
// 2. POSTURE BREAK (Channel Interrupt, STAGGERED, PUNISH BURST)
// ============================================================================

test('Posture Break applies +60% channel bonus, +12 Rage, PUNISH BURST, and 1.15x recovery scaling', () => {
  const baseDmg = computePostureDamage({
    baseBreakPower: 100,
    spellElement: 'fire',
    spellRole: 'damage',
    isChanneling: false,
  });
  const channelDmg = computePostureDamage({
    baseBreakPower: 100,
    spellElement: 'fire',
    spellRole: 'damage',
    isChanneling: true,
  });
  assert.ok(Math.abs(channelDmg / baseDmg - 1.6) < 0.01, 'Channeling target must take +60% posture damage');

  const counterEarthControl = computePostureDamage({
    baseBreakPower: 100,
    spellElement: 'earth',
    spellRole: 'control',
    isChanneling: false,
    isPostPerfectDodgeCounter: true,
  });
  assert.ok(counterEarthControl > baseDmg * 2.5, 'Control + Earth + Perfect Dodge Counter should stack posture damage');

  let posture = createPostureState(200);
  const res = applyPostureDamage(posture, 250, true);
  posture = res.state;
  assert.equal(res.brokeNow, true);
  assert.equal(res.interruptedChannel, true);
  assert.equal(res.rageBonus, STAGGER_RAGE_BONUS);
  assert.equal(posture.staggered, true);
  assert.equal(posture.staggerTimer, STAGGER_DURATION_SEC);

  // Punish burst eligible only for Tri-Elemental or Ultimate during STAGGERED
  assert.equal(isPunishBurstEligible(posture, true, false), true);
  assert.equal(isPunishBurstEligible(posture, false, true), true);
  assert.equal(isPunishBurstEligible(posture, false, false), false);

  // Damage Resolver retains +45% PUNISH BURST; the simulation applies shared vulnerability at its damage sinks.
  const { stats } = makeTestStats(30);
  const reaction = REACTIONS.find((r) => r.id === 'r_fire_water')!;
  const normalHit = resolveDamage({
    baseDamage: 120,
    spellElement: 'water',
    masteryLevel: 1,
    masteryBonusPerLevel: 0.06,
    stats,
    targetDef: 240,
    targetArmorShred: 0,
    targetResistances: {},
    targetElement: 'fire',
    targetHpRatio: 0.8,
    reaction,
    rng: new SeededRandom(1),
    isTargetStaggered: false,
    isPunishBurst: false,
  });
  const staggeredHit = resolveDamage({
    baseDamage: 120,
    spellElement: 'water',
    masteryLevel: 1,
    masteryBonusPerLevel: 0.06,
    stats,
    targetDef: 240,
    targetArmorShred: 0,
    targetResistances: {},
    targetElement: 'fire',
    targetHpRatio: 0.8,
    reaction,
    rng: new SeededRandom(1),
    isTargetStaggered: true,
    isPunishBurst: false,
  });
  const punishHit = resolveDamage({
    baseDamage: 120,
    spellElement: 'water',
    masteryLevel: 1,
    masteryBonusPerLevel: 0.06,
    stats,
    targetDef: 240,
    targetArmorShred: 0,
    targetResistances: {},
    targetElement: 'fire',
    targetHpRatio: 0.8,
    reaction,
    rng: new SeededRandom(1),
    isTargetStaggered: true,
    isPunishBurst: true,
  });
  assert.equal(staggeredHit.finalDamage, normalHit.finalDamage);
  assert.ok(
    Math.abs(punishHit.finalDamage / staggeredHit.finalDamage - 1.45) < 0.03,
    'PUNISH BURST must deal +45% extra damage over staggered hit',
  );

  // Recovery scales by 15% each break in the same fight.
  const rec1 = tickPostureState(posture, 4.6);
  posture = rec1.state;
  assert.equal(rec1.recoveredNow, true);
  assert.equal(posture.staggered, false);
  assert.equal(posture.maxPosture, 230);

  for (let cycle = 0; cycle < 6; cycle++) {
    const previousMax: number = posture.maxPosture;
    posture = applyPostureDamage(posture, 999, false).state;
    posture = tickPostureState(posture, 4.6).state;
    assert.equal(posture.maxPosture, Math.round(previousMax * 1.15));
  }
});

// ============================================================================
// 3. FIELD × SPELL CROSS-REACTIONS + 2.0s ICD
// ============================================================================

test('Field x Spell Cross-Reactions resolve exact mutations and enforce 2.0s ICD per field', () => {
  const expectedPairs: Array<[EnvironmentalFieldKind | undefined, ElementId, FieldMutationId]> = [
    ['spring', 'lightning', 'electrified_pool'],
    ['spring', 'ice', 'shattered_rink'],
    ['lava', 'wind', 'fire_whirl'],
    ['briar', 'wind', 'thorn_vortex'],
    ['lava', 'water', 'scalding_mist'],
    ['frost', 'fire', 'steam_burst'],
    ['briar', 'fire', 'blazing_brambles'],
    ['briar', 'water', 'blooming_sanctuary'],
    ['frost', 'earth', 'crystalline_fracture'],
    ['totem', 'wind', 'resonant_tempest'],
    ['gravity', 'light', 'void_eclipse'],
    [undefined, 'earth', 'tectonic_barrier'],
  ];
  assert.equal(FIELD_CROSS_REACTIONS.length, expectedPairs.length);

  for (const [fieldKind, spellElement, expectedMutation] of expectedPairs) {
    const def = findFieldCrossReaction(fieldKind, spellElement);
    assert.ok(def, `Missing Field x Spell cross-reaction for ${fieldKind} + ${spellElement}`);
    assert.equal(def.id, expectedMutation);

    const zone: HazardZone = {
      id: `hz_${fieldKind}`,
      element: 'water',
      x: 0,
      z: 0,
      radius: 4,
      remaining: 8,
      maxDuration: 8,
      dps: 10,
      friendly: fieldKind === 'spring',
      isPlayerOwned: true,
      fieldKind,
      fieldReactionCooldown: 0,
    };

    // First trigger succeeds
    const first = resolveFieldSpellCrossReaction(zone, spellElement);
    assert.equal(first.triggered, true, `Expected trigger for ${fieldKind} + ${spellElement}`);
    assert.equal(first.mutation?.mutationId, expectedMutation);

    // Setting 2.0s ICD blocks immediate re-trigger
    zone.fieldReactionCooldown = FIELD_REACTION_ICD_SEC;
    const blocked = resolveFieldSpellCrossReaction(zone, spellElement);
    assert.equal(blocked.triggered, false, `ICD of ${FIELD_REACTION_ICD_SEC}s must block immediate re-trigger`);

    // Once ICD reaches 0, trigger succeeds again
    zone.fieldReactionCooldown = 0;
    const second = resolveFieldSpellCrossReaction(zone, spellElement);
    assert.equal(second.triggered, true, 'Trigger after 2.0s ICD must succeed');
  }
});

test('CombatSimulation triggers Field x Spell Cross-Reaction live (Spring + Lightning -> Electrified Pool)', () => {
  const { save, stats } = makeTestStats(30);
  const sim = new CombatSimulation({
    mode: 'boss',
    areaId: 'origin_plains',
    bossId: 'boss_aetherion',
    playerLevel: 30,
    seed: 202,
    playerStats: stats,
    equippedSpellIds: ['water_env_spring', 'lightning_basic', 'fire_basic', 'ice_basic'],
    spellMastery: save.magic.spellMastery,
    autoEnabled: false,
    strategy: 'reaction_first',
    reducedEffects: true,
  });

  // Cast Healing Spring (slot 0)
  sim.step(0.05, { castSlotIndex: 0, moveX: 0, moveZ: 0 });
  for (let i = 0; i < 20; i++) sim.step(0.05, { moveX: 0, moveZ: 0 });
  const afterSpring = sim.getSnapshot();
  const springZone = afterSpring.hazards.find((h) => h.isPlayerOwned && h.fieldKind === 'spring');
  assert.ok(springZone, 'Healing Spring field should be active on arena');

  // Verify Auto-AI helper detects lightning triggers active spring reaction
  assert.equal(spellTriggersActiveFieldReaction('lightning', afterSpring.hazards), true);
  assert.equal(spellTriggersActiveFieldReaction('earth', afterSpring.hazards), true);

  // Cast Lightning Basic (slot 1) -> mutates Spring into electrified_pool
  sim.step(0.05, { castSlotIndex: 1, moveX: 0, moveZ: 0 });
  let sawFieldReaction = false;
  for (let i = 0; i < 20; i++) {
    sim.step(0.05, { moveX: 0, moveZ: 0 });
    const snap = sim.getSnapshot();
    if (snap.hazards.some((h) => h.mutation?.mutationId === 'electrified_pool')) {
      sawFieldReaction = true;
      break;
    }
  }
  assert.equal(sawFieldReaction, true, 'Casting Lightning with active Spring should mutate it into electrified_pool');
  assert.ok(sim.fieldReactionsTriggered >= 1);
});

// ============================================================================
// 4. ALL 10 ELITE AFFIXES (Floor 1-10 -> 1, Floor 11+ -> 2, Summoner Cap <= 4)
// ============================================================================

test('All 10 Elite Affixes exist, roll 1 on Floors 1-10 and 2 distinct on Floors 11+, and Ward never creates immortality', () => {
  assert.equal(ALL_ELITE_AFFIX_IDS.length, 10);

  const rng = new SeededRandom(777);
  for (let floor = 1; floor <= 10; floor++) {
    const rolled = rollEliteAffixes(floor, () => rng.next());
    assert.equal(rolled.length, 1, `Floor ${floor} elites must have exactly 1 affix`);
  }
  for (let floor = 11; floor <= 20; floor++) {
    const rolled = rollEliteAffixes(floor, () => rng.next());
    assert.equal(rolled.length, 2, `Floor ${floor} elites must have 2 affixes`);
    assert.notEqual(rolled[0], rolled[1], 'Floor 11+ elite affixes must be distinct');
  }

  // Dungeon map generator wires affixes onto every Elite spawn
  const floor3 = generateDungeonFloor(3, undefined, 42);
  const floor3Elites = floor3.spawns.filter((e) => e.tier === 'elite');
  assert.ok(floor3Elites.length > 0);
  for (const e of floor3Elites) {
    assert.equal(e.affixes?.length, 1);
  }

  const floor12 = generateDungeonFloor(12, undefined, 42);
  const floor12Elites = floor12.spawns.filter((e) => e.tier === 'elite');
  assert.ok(floor12Elites.length > 0);
  for (const e of floor12Elites) {
    assert.equal(e.affixes?.length, 2);
    assert.notEqual(e.affixes![0], e.affixes![1]);
  }

  // Frost Aegis (-40% direct unless Fire/Staggered) and Elemental Ward (+45% capped at 75% so never immortal)
  const { stats } = makeTestStats(30);
  const baseWater = resolveDamage({
    baseDamage: 100,
    spellElement: 'water',
    masteryLevel: 1,
    masteryBonusPerLevel: 0.06,
    stats,
    targetDef: 150,
    targetArmorShred: 0,
    targetResistances: {},
    targetElement: 'ice',
    targetHpRatio: 1,
    reaction: null,
    rng: new SeededRandom(5),
  });
  const aegisWater = resolveDamage({
    baseDamage: 100,
    spellElement: 'water',
    masteryLevel: 1,
    masteryBonusPerLevel: 0.06,
    stats,
    targetDef: 150,
    targetArmorShred: 0,
    targetResistances: {},
    targetElement: 'ice',
    targetHpRatio: 1,
    reaction: null,
    rng: new SeededRandom(5),
    frostAegisActive: true,
  });
  const aegisFire = resolveDamage({
    baseDamage: 100,
    spellElement: 'fire',
    masteryLevel: 1,
    masteryBonusPerLevel: 0.06,
    stats,
    targetDef: 150,
    targetArmorShred: 0,
    targetResistances: {},
    targetElement: 'ice',
    targetHpRatio: 1,
    reaction: null,
    rng: new SeededRandom(5),
    frostAegisActive: true,
  });
  const noAegisFire = resolveDamage({
    baseDamage: 100,
    spellElement: 'fire',
    masteryLevel: 1,
    masteryBonusPerLevel: 0.06,
    stats,
    targetDef: 150,
    targetArmorShred: 0,
    targetResistances: {},
    targetElement: 'ice',
    targetHpRatio: 1,
    reaction: null,
    rng: new SeededRandom(5),
    frostAegisActive: false,
  });
  assert.ok(aegisWater.finalDamage < baseWater.finalDamage * 0.65, 'Frost Aegis must reduce non-Fire direct damage by 40%');
  assert.equal(aegisFire.finalDamage, noAegisFire.finalDamage, 'Fire attacks bypass Frost Aegis reduction');

  const wardHit = resolveDamage({
    baseDamage: 100,
    spellElement: 'fire',
    masteryLevel: 1,
    masteryBonusPerLevel: 0.06,
    stats,
    targetDef: 150,
    targetArmorShred: 0,
    targetResistances: { fire: 0.5 },
    targetElement: 'fire',
    targetHpRatio: 1,
    reaction: null,
    rng: new SeededRandom(5),
    wardResistant: true,
  });
  assert.ok(wardHit.finalDamage >= 1, 'Elemental Ward must never create an immortal 0-damage lock');
  assert.ok(wardHit.resMitigation >= 0.25, 'Resistance must be capped at 75% (resMitigation >= 0.25)');

  const [wA, wB] = getWardPairForSeed(12345);
  assert.notEqual(wA, wB);
});

test('Tower Dungeon Elites run Affixes cleanly and Summoner never exceeds 4 alive minions per summoner', () => {
  const { save, stats } = makeTestStats(25);
  const sim = new CombatSimulation({
    mode: 'tower',
    areaId: 'origin_plains',
    bossId: 'boss_aetherion',
    towerFloor: 12,
    playerLevel: 25,
    seed: 909,
    playerStats: { ...stats, maxHp: 99999 },
    equippedSpellIds: ['fire_basic', 'water_basic', 'lightning_basic', 'wind_basic'],
    spellMastery: save.magic.spellMastery,
    autoEnabled: false,
    strategy: 'survival',
    reducedEffects: true,
  });

  // Step 45 seconds of combat ticks so any Summoner elites tick multiple times
  for (let i = 0; i < 450; i++) {
    sim.step(0.1, { moveX: 0, moveZ: 0 });
    const dSnap = sim.getSnapshot().dungeon;
    assert.ok(dSnap);
    const summonerCount = Math.max(
      1,
      dSnap.enemies.filter((e) => e.isAlive && e.affixes?.includes('summoner')).length,
    );
    const summonedAlive = dSnap.enemies.filter((e) => e.isAlive && e.isSummoned).length;
    assert.ok(
      summonedAlive <= summonerCount * 4,
      `Summoned minions (${summonedAlive}) must never exceed 4 per summoner (${summonerCount * 4})`,
    );
  }
  const finalSnap = sim.getSnapshot();
  assert.ok(Number.isFinite(finalSnap.playerHp) && Number.isFinite(finalSnap.playerMana));
});

// ============================================================================
// 5. BOSS GUARDIAN UNIQUE MECHANICS & UPDATED AUTO-BATTLE AI
// ============================================================================

test('Boss Guardians spawn their signature mechanics (Voltaris, Glacieris, Sylvanus, Solaris, Chaos Prime)', () => {
  // Chaos Prime rolls 3 distinct deterministic phase elements
  const rng = new SeededRandom(55);
  const chaosPhases = rollChaosPrimePhases(() => rng.next());
  assert.equal(chaosPhases.length, 3);
  assert.equal(new Set(chaosPhases).size, 3);

  const cases: Array<{ bossId: string; areaId: string; expectedKind: string }> = [
    { bossId: 'boss_voltaris', areaId: 'thunder_peak', expectedKind: 'volt_pylon' },
    { bossId: 'boss_glacieris', areaId: 'frost_citadel', expectedKind: 'ice_wall' },
    { bossId: 'boss_sylvanus', areaId: 'verdant_grove', expectedKind: 'revival_seed' },
    { bossId: 'boss_solaris', areaId: 'radiant_spire', expectedKind: 'safe_zone' },
  ];

  const { save, stats } = makeTestStats(40);
  for (const tc of cases) {
    const sim = new CombatSimulation({
      mode: 'boss',
      areaId: tc.areaId,
      bossId: tc.bossId,
      playerLevel: 40,
      seed: 303,
      playerStats: { ...stats, maxHp: 99999, spellPower: 140 },
      equippedSpellIds: ['fire_basic', 'water_basic', 'lightning_basic', 'ice_basic'],
      spellMastery: save.magic.spellMastery,
      autoEnabled: false,
      strategy: 'boss_break',
      reducedEffects: true,
    });

    let sawConstruct = false;
    for (let i = 0; i < 260; i++) {
      sim.step(0.1, { moveX: 0, moveZ: 0 });
      const snap = sim.getSnapshot();
      if (snap.thermalCores.some((c) => c.kind === tc.expectedKind)) {
        sawConstruct = true;
        break;
      }
      if (snap.outcome !== 'ongoing') break;
    }
    assert.equal(sawConstruct, true, `Boss ${tc.bossId} must spawn signature construct '${tc.expectedKind}'`);
  }
});

test('Auto-Battle AI strategies (boss_break, reaction_first, survival) run deterministically and cleanly', () => {
  const { save, stats } = makeTestStats(35);
  for (const strategy of ['boss_break', 'reaction_first', 'survival'] as const) {
    const sim = new CombatSimulation({
      mode: 'boss',
      areaId: 'inferno_abyss',
      bossId: 'boss_ignis',
      playerLevel: 35,
      seed: 404,
      playerStats: stats,
      equippedSpellIds: ['water_env_spring', 'lightning_basic', 'ice_basic', 'fire_mid'],
      spellMastery: save.magic.spellMastery,
      autoEnabled: true,
      strategy,
      reducedEffects: true,
    });

    for (let i = 0; i < 160; i++) {
      sim.step(0.1, { moveX: 0, moveZ: 0 });
      if (sim.getSnapshot().outcome !== 'ongoing') break;
    }
    const snap = sim.getSnapshot();
    assert.ok(snap.totalDamageDealt > 0, `Auto-AI (${strategy}) must deal damage`);
    assert.ok(snap.bossPosture !== undefined, 'Boss snapshot must expose bossPosture state');
  }
});
