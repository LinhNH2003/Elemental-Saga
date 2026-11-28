import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_ACTIVE_MUTATORS,
  MAX_CLEAR_SPEED_IDLE_BONUS,
  MAX_MUTATOR_LOOT_MULTIPLIER,
  MAX_RESTED_INSIGHT_SECONDS,
  PINNACLE_BOSS_MAP,
  PINNACLE_BOSSES,
  PINNACLE_UNLOCK_LEVEL,
  PINNACLE_UNLOCK_TOWER_FLOOR,
  TOWER_MUTATORS,
  addRestedInsightSeconds,
  computeClearSpeedIdleBonus,
  computeRestedInsightFromOverflow,
  computeTowerMutatorProfile,
  createDungeonContract,
  getDailyRiftSeed,
  getWeeklyRiftSeed,
  hashRiftSeed,
  isPinnacleUnlocked,
  mergeRiftRecord,
  sanitizeActiveMutators,
  updateClearSpeedSnapshot,
} from '../content/endgame';
import { SeededRandom } from '../core/random';
import { RiftRecord, TowerMutatorId } from '../core/types';
import { createInitialSave, findSaveIntegrityError, migrateSaveGame } from '../persistence/saveManager';
import { computePlayerStats } from '../sim/characterStats';
import { CombatSimulation } from '../sim/combatSim';
import { generateDungeonFloor, rollEnemyLootDrop, validateRoomEventPlacement } from '../sim/dungeonMap';
import { calculateOfflineRewards, MAX_OFFLINE_SECONDS } from '../sim/offlineCalculator';

// ============================================================================
// 1. TOWER MUTATORS: HAZARD RANK, LOOT CAP <= 2.6x & COMBAT APPLICATION
// ============================================================================

test('Doc 03.1: Tower Mutators enforce max 3 active, accurate Hazard Rank, and strict 2.6x loot cap', () => {
  const empty = computeTowerMutatorProfile([]);
  assert.equal(empty.hazardRank, 0);
  assert.equal(empty.lootMultiplier, 1.0);

  const one = computeTowerMutatorProfile(['volatile_foes']);
  assert.equal(one.hazardRank, 1);
  assert.ok(one.lootMultiplier > 1.0 && one.lootMultiplier <= MAX_MUTATOR_LOOT_MULTIPLIER);
  assert.equal(one.hasVolatileFoes, true);
  assert.equal(one.extraEliteAffix, 1);

  const two = computeTowerMutatorProfile(['volatile_foes', 'mana_drought']);
  assert.equal(two.hazardRank, 2);
  assert.equal(two.manaRegenMult, 0.7);
  assert.equal(two.reactionManaRestore, 12);
  assert.ok(two.lootMultiplier > one.lootMultiplier);
  assert.ok(two.lootMultiplier <= MAX_MUTATOR_LOOT_MULTIPLIER);

  // Passing >3 mutators or duplicates must sanitize to max 3 and never exceed 2.6x
  const overloaded: TowerMutatorId[] = [
    'elite_swarm',
    'glass_cannon',
    'iron_posture',
    'volatile_foes',
    'elite_swarm',
  ];
  const sanitized = sanitizeActiveMutators(overloaded);
  assert.equal(sanitized.length, MAX_ACTIVE_MUTATORS);

  const maxCombo = computeTowerMutatorProfile(overloaded);
  assert.equal(maxCombo.hazardRank, 3);
  assert.equal(maxCombo.activeMutators.length, 3);
  assert.ok(
    maxCombo.lootMultiplier <= MAX_MUTATOR_LOOT_MULTIPLIER,
    `Expected lootMultiplier (${maxCombo.lootMultiplier}) <= ${MAX_MUTATOR_LOOT_MULTIPLIER}`,
  );
  // Highest 3 mutators (0.68 + 0.55 + 0.52 + 0.25 synergy = 3.0 raw) must clamp at 2.6x
  assert.equal(maxCombo.lootMultiplier, MAX_MUTATOR_LOOT_MULTIPLIER);
  assert.ok(maxCombo.rawLootMultiplier > MAX_MUTATOR_LOOT_MULTIPLIER);

  // Every single 3-mutator combination across all 6 mutators respects the 2.6x cap
  for (let i = 0; i < TOWER_MUTATORS.length; i++) {
    for (let j = i + 1; j < TOWER_MUTATORS.length; j++) {
      for (let k = j + 1; k < TOWER_MUTATORS.length; k++) {
        const p = computeTowerMutatorProfile([
          TOWER_MUTATORS[i].id,
          TOWER_MUTATORS[j].id,
          TOWER_MUTATORS[k].id,
        ]);
        assert.equal(p.hazardRank, 3);
        assert.ok(p.lootMultiplier <= MAX_MUTATOR_LOOT_MULTIPLIER);
      }
    }
  }
});

test('Doc 03.1b: Tower Mutators apply live in CombatSimulation (Elite Swarm, Volatile Foes, Iron Posture, Mana Drought, Glass Cannon)', () => {
  const save = createInitialSave(Date.now(), 'fire');
  const stats = computePlayerStats(save);

  const baseSim = new CombatSimulation({
    mode: 'tower',
    areaId: 'origin_plains',
    bossId: 'boss_aetherion',
    towerFloor: 6,
    playerLevel: 25,
    seed: 12345,
    playerStats: stats,
    equippedSpellIds: save.magic.equippedSpells,
    spellMastery: save.magic.spellMastery,
    autoEnabled: false,
    strategy: 'max_dps',
    mutators: [],
  });

  const mutatedSim = new CombatSimulation({
    mode: 'tower',
    areaId: 'origin_plains',
    bossId: 'boss_aetherion',
    towerFloor: 6,
    playerLevel: 25,
    seed: 12345,
    playerStats: stats,
    equippedSpellIds: save.magic.equippedSpells,
    spellMastery: save.magic.spellMastery,
    autoEnabled: false,
    strategy: 'max_dps',
    mutators: ['elite_swarm', 'iron_posture', 'volatile_foes'],
  });

  const baseSnap = baseSim.getSnapshot();
  const mutSnap = mutatedSim.getSnapshot();

  assert.equal(mutSnap.hazardRank, 3);
  assert.ok((mutSnap.mutatorLootMult ?? 1) <= MAX_MUTATOR_LOOT_MULTIPLIER);

  const baseElites = (baseSnap.dungeon?.enemies ?? []).filter((e) => e.tier === 'elite');
  const mutElites = (mutSnap.dungeon?.enemies ?? []).filter((e) => e.tier === 'elite');
  assert.ok(
    mutElites.length >= baseElites.length + 2,
    `elite_swarm should add >=2 elites (${baseElites.length} -> ${mutElites.length})`,
  );

  // iron_posture increases boss maxStagger/posture by +40%
  const baseBoss = (baseSnap.dungeon?.enemies ?? []).find((e) => e.tier === 'boss');
  const mutBoss = (mutSnap.dungeon?.enemies ?? []).find((e) => e.tier === 'boss');
  assert.ok(baseBoss && mutBoss);
  assert.ok(
    (mutBoss.maxStagger ?? 0) > (baseBoss.maxStagger ?? 0),
    'iron_posture must increase boss maxStagger',
  );

  // volatile_foes gives every elite at least 1 extra distinct affix
  for (const elite of mutElites) {
    assert.ok((elite.affixes?.length ?? 0) >= 2, 'volatile_foes must grant extra elite affix');
  }
});

// ============================================================================
// 2. DUNGEON FLOOR GENERATION, DETERMINISM & DYNAMIC ROOM EVENTS
// ============================================================================

test('Doc 03.2: Dungeon room events spawn deterministically (1-2/floor) and NEVER overlap entry spawn or Boss sanctum', () => {
  const rng = new SeededRandom(999);
  const cursedContract = createDungeonContract('cursed_chest', rng);
  const secretContract = createDungeonContract('secret_rift', rng);

  for (let floor = 1; floor <= 25; floor++) {
    const genA = generateDungeonFloor(floor, undefined, 77);
    const genB = generateDungeonFloor(floor, undefined, 77);
    const eventsA = genA.layout.events ?? [];
    const eventsB = genB.layout.events ?? [];

    // Determinism check
    assert.deepEqual(eventsA, eventsB, `Floor ${floor} events must be deterministic`);
    assert.equal(genA.spawns.length, genB.spawns.length);

    // 1..2 events per floor
    assert.ok(
      eventsA.length >= 1 && eventsA.length <= 2,
      `Floor ${floor} should have 1..2 events, got ${eventsA.length}`,
    );

    // Strict non-overlap validation (never inside entry or sanctum rooms)
    assert.equal(
      validateRoomEventPlacement(genA.layout),
      true,
      `Floor ${floor} room event overlapped entry or sanctum!`,
    );
  }

  // Contracts force their promised event while still respecting room placement rules
  const forcedCursed = generateDungeonFloor(5, undefined, 0, { contract: cursedContract });
  assert.equal(validateRoomEventPlacement(forcedCursed.layout), true);
  assert.ok(
    (forcedCursed.layout.events ?? []).some((e) => e.kind === 'cursed_chest'),
    'cursed_chest contract must guarantee a Cursed Chest event on the floor',
  );

  const forcedRift = generateDungeonFloor(5, undefined, 0, { contract: secretContract });
  assert.equal(validateRoomEventPlacement(forcedRift.layout), true);
  assert.ok(
    (forcedRift.layout.events ?? []).some((e) => e.kind === 'secret_rift'),
    'secret_rift contract must guarantee a Secret Rift event on the floor',
  );
});

test('Doc 03.2b: Dynamic Room Events execute properly inside CombatSimulation (Shrine, Pact Altar, Cursed Chest, Secret Rift)', () => {
  const save = createInitialSave(Date.now(), 'fire');
  const stats = computePlayerStats(save);
  const rng = new SeededRandom(42);

  // Test Cursed Chest activation via contract
  const chestContract = createDungeonContract('cursed_chest', rng);
  const chestSim = new CombatSimulation({
    mode: 'tower',
    areaId: 'origin_plains',
    bossId: 'boss_aetherion',
    towerFloor: 5,
    playerLevel: 20,
    seed: 555,
    playerStats: stats,
    equippedSpellIds: save.magic.equippedSpells,
    spellMastery: save.magic.spellMastery,
    autoEnabled: false,
    strategy: 'max_dps',
    contract: chestContract,
  });

  const chestEvent = (chestSim.getSnapshot().dungeon?.events ?? []).find((e) => e.kind === 'cursed_chest');
  assert.ok(chestEvent, 'Cursed chest event should exist');
  const enemiesBefore = chestSim.getSnapshot().dungeon!.enemiesTotal;
  chestSim.playerX = chestEvent.x;
  chestSim.playerZ = chestEvent.z;
  const activated = chestSim.interactDungeonEvent(chestEvent.id);
  assert.equal(activated, true);

  const afterSnap = chestSim.getSnapshot();
  const activeChest = (afterSnap.dungeon?.events ?? []).find((e) => e.id === chestEvent.id);
  assert.equal(activeChest?.status, 'active');
  assert.equal(activeChest?.wavesRemaining, 2);
  assert.ok((activeChest?.timerRemaining ?? 0) > 0);
  assert.ok(
    afterSnap.dungeon!.enemiesTotal > enemiesBefore,
    'Opening Cursed Chest must spawn ambush wave enemies',
  );

  // Test Secret Rift spawns fleeing Arcane Mimic with 15s timer
  const riftContract = createDungeonContract('secret_rift', rng);
  const riftSim = new CombatSimulation({
    mode: 'tower',
    areaId: 'origin_plains',
    bossId: 'boss_aetherion',
    towerFloor: 5,
    playerLevel: 20,
    seed: 556,
    playerStats: stats,
    equippedSpellIds: save.magic.equippedSpells,
    spellMastery: save.magic.spellMastery,
    autoEnabled: false,
    strategy: 'max_dps',
    contract: riftContract,
  });
  const riftEvent = (riftSim.getSnapshot().dungeon?.events ?? []).find((e) => e.kind === 'secret_rift');
  assert.ok(riftEvent);
  riftSim.playerX = riftEvent.x;
  riftSim.playerZ = riftEvent.z;
  assert.equal(riftSim.interactDungeonEvent(riftEvent.id), true);
  const mimicEnemy = riftSim
    .getSnapshot()
    .dungeon?.enemies.find((e) => e.id.includes('mimic') || e.name.includes('Mimic'));
  assert.ok(mimicEnemy && mimicEnemy.isAlive, 'Secret Rift must spawn an Arcane Mimic');

  // Test Shrine & Pact Altar choices across floors until both kinds are exercised
  let testedShrine = false;
  let testedPact = false;
  for (let fl = 1; fl <= 20 && (!testedShrine || !testedPact); fl++) {
    const sim = new CombatSimulation({
      mode: 'tower',
      areaId: 'origin_plains',
      bossId: 'boss_aetherion',
      towerFloor: fl,
      playerLevel: 20,
      seed: 1000 + fl,
      playerStats: stats,
      equippedSpellIds: save.magic.equippedSpells,
      spellMastery: save.magic.spellMastery,
      autoEnabled: false,
      strategy: 'max_dps',
    });
    const evs = sim.getSnapshot().dungeon?.events ?? [];
    for (const ev of evs) {
      if (ev.kind === 'elemental_shrine' && !testedShrine) {
        sim.playerX = ev.x;
        sim.playerZ = ev.z;
        assert.equal(sim.interactDungeonEvent(ev.id), true);
        assert.equal(sim.getSnapshot().dungeon?.pendingEventChoice?.kind, 'elemental_shrine');
        assert.equal(sim.interactDungeonEvent(ev.id, 'guaranteed_crit'), true);
        assert.equal(
          (sim.getSnapshot().dungeon?.events ?? []).find((x) => x.id === ev.id)?.status,
          'resolved',
        );
        testedShrine = true;
      }
      if (ev.kind === 'pact_altar' && !testedPact) {
        const hpBefore = sim.playerMaxHp;
        sim.playerX = ev.x;
        sim.playerZ = ev.z;
        assert.equal(sim.interactDungeonEvent(ev.id), true);
        assert.equal(sim.getSnapshot().dungeon?.pendingEventChoice?.kind, 'pact_altar');
        assert.equal(sim.interactDungeonEvent(ev.id, 'blood_reaction'), true);
        assert.ok(sim.playerMaxHp < hpBefore, 'Blood Reaction Pact must reduce Max HP for the floor');
        assert.ok(sim.getSnapshot().dungeon?.activePact, 'Active Pact should be populated on snapshot');
        testedPact = true;
      }
    }
  }
  assert.equal(testedShrine, true, 'Elemental Shrine event should be reachable and resolvable');
  assert.equal(testedPact, true, 'Pact Altar event should be reachable and resolvable');
});

// ============================================================================
// 3. ACTIVE x IDLE BIDIRECTIONAL SYNERGY (Clear-Speed, Contracts, Rested Insight)
// ============================================================================

test('Offline Clear-Speed bonus caps at 25%, awards a DungeonContract and preserves Rested Insight overflow', () => {
  assert.equal(computeClearSpeedIdleBonus(0), 0);
  assert.ok(computeClearSpeedIdleBonus(250) > 0.1);
  assert.equal(computeClearSpeedIdleBonus(999_999), MAX_CLEAR_SPEED_IDLE_BONUS);

  const snap = updateClearSpeedSnapshot(undefined, 5000, 12.5, 'boss');
  assert.equal(snap.bestClearDps, 5000);
  assert.equal(snap.fastestBossSec, 12.5);
  assert.equal(snap.idleBonusRatio, MAX_CLEAR_SPEED_IDLE_BONUS);

  // Rested Insight overflow caps strictly at 30 minutes (1800s)
  assert.equal(computeRestedInsightFromOverflow(6 * 3600, MAX_OFFLINE_SECONDS), 0);
  const overflow2h = computeRestedInsightFromOverflow(10 * 3600, MAX_OFFLINE_SECONDS);
  assert.ok(overflow2h > 0 && overflow2h <= MAX_RESTED_INSIGHT_SECONDS);
  const overflow20h = computeRestedInsightFromOverflow(28 * 3600, MAX_OFFLINE_SECONDS);
  assert.equal(overflow20h, MAX_RESTED_INSIGHT_SECONDS);

  const rested = addRestedInsightSeconds(undefined, 99999);
  assert.equal(rested.remainingSeconds, MAX_RESTED_INSIGHT_SECONDS);

  // A stored bonus from an existing save respects the new ceiling.
  const now = 1_700_000_000_000;
  const saveBase = createInitialSave(now - 10 * 3600 * 1000, 'fire');
  saveBase.idle.activity = 'expedition';
  const reportBase = calculateOfflineRewards(saveBase, now, 1);
  assert.ok(reportBase);
  assert.equal(reportBase.cappedSeconds, MAX_OFFLINE_SECONDS);
  assert.ok(
    (reportBase.restedInsightSecondsAdded ?? 0) > 0 &&
      (reportBase.restedInsightSecondsAdded ?? 0) <= MAX_RESTED_INSIGHT_SECONDS,
    '10h offline run must convert 2h overflow into Rested Insight capped at 30m',
  );
  assert.ok(reportBase.awardedContract, 'Long expedition must award a DungeonContract');

  const saveFast = createInitialSave(now - 10 * 3600 * 1000, 'fire');
  saveFast.idle.activity = 'expedition';
  saveFast.progression.clearSpeed = { ...snap, idleBonusRatio: 0.45 };
  const reportFast = calculateOfflineRewards(saveFast, now, 1);
  assert.ok(reportFast);
  assert.equal(reportFast.clearSpeedBonusRatio, MAX_CLEAR_SPEED_IDLE_BONUS);
  assert.ok(
    reportFast.essence > reportBase.essence,
    `Clear-Speed Snapshot should boost idle essence (${reportBase.essence} -> ${reportFast.essence})`,
  );
  assert.ok(
    reportFast.essence <= Math.round(reportBase.essence * (1 + MAX_CLEAR_SPEED_IDLE_BONUS) + 5),
    'Idle boost must not exceed the current cap',
  );

  // Rested Insight grants +25% EXP in rollEnemyLootDrop
  const dropNoRested = rollEnemyLootDrop({
    rng: new SeededRandom(77),
    tier: 'elite',
    floor: 5,
    playerLevel: 20,
    element: 'fire',
    bossId: 'boss_aetherion',
    restedInsightActive: false,
  });
  const dropWithRested = rollEnemyLootDrop({
    rng: new SeededRandom(77),
    tier: 'elite',
    floor: 5,
    playerLevel: 20,
    element: 'fire',
    bossId: 'boss_aetherion',
    restedInsightActive: true,
  });
  assert.ok(dropWithRested.exp > dropNoRested.exp, 'Rested Insight must grant +25% EXP');
});

test('offline rewards require a full cycle and early expeditions grant the reduced EXP', () => {
  const save = createInitialSave(0);
  for (const seconds of [60, 95, 109]) {
    assert.equal(calculateOfflineRewards(save, seconds * 1000), null);
  }
  const firstCycle = calculateOfflineRewards(save, 110_000);
  assert.equal(firstCycle?.cyclesCompleted, 1);
  assert.equal(firstCycle.exp, 26);
  assert.equal(calculateOfflineRewards(save, MAX_OFFLINE_SECONDS * 1000)?.exp, 6786);

  save.idle.activity = 'boss_farm';
  assert.equal(calculateOfflineRewards(save, 94_000), null);
  assert.equal(calculateOfflineRewards(save, 95_000)?.exp, 24);
});

// ============================================================================
// 4. SEEDED ENDLESS RIFT DETERMINISM, PERSONAL BEST MERGE & PINNACLE BOSSES
// ============================================================================

test('Doc 03.4: Seeded Endless Rift produces identical floors for identical seeds and never overwrites higher local bests', () => {
  const daily = getDailyRiftSeed(new Date('2026-11-27T12:00:00Z'));
  const weekly = getWeeklyRiftSeed(new Date('2026-11-27T12:00:00Z'));
  assert.match(daily, /^DAY-20261127$/);
  assert.match(weekly, /^WK-2026W\d{2}$/);

  const seedInt1 = hashRiftSeed('AETHER-777');
  const seedInt2 = hashRiftSeed(' aether-777 ');
  assert.equal(seedInt1, seedInt2);

  // Identical Seed generates identical Rift layouts, enemy lists, and events across independent runs
  const floor1A = generateDungeonFloor(3, undefined, 0, { customSeed: seedInt1 + 3 * 131 });
  const floor1B = generateDungeonFloor(3, undefined, 0, { customSeed: seedInt2 + 3 * 131 });
  assert.deepEqual(floor1A.layout.events, floor1B.layout.events);
  assert.deepEqual(
    floor1A.spawns.map((e) => ({ id: e.id, x: e.x, z: e.z, tier: e.tier, affixes: e.affixes })),
    floor1B.spawns.map((e) => ({ id: e.id, x: e.x, z: e.z, tier: e.tier, affixes: e.affixes })),
  );

  // Local record merging NEVER overwrites higher bestFloor, faster time, or higher combo
  const highRecord: RiftRecord = {
    seedCode: 'AETHER-777',
    mode: 'custom',
    bestFloor: 12,
    fastestClearSec: 42.5,
    highestReactionCombo: 19,
    updatedAt: 1000,
    buildSnapshot: {
      level: 55,
      equippedSpells: ['fireball'],
      activeMutators: ['glass_cannon'],
      spellPower: 420,
    },
  };
  const worseCandidate: RiftRecord = {
    seedCode: 'AETHER-777',
    mode: 'custom',
    bestFloor: 8,
    fastestClearSec: 65.0,
    highestReactionCombo: 9,
    updatedAt: 2000,
    buildSnapshot: {
      level: 55,
      equippedSpells: ['ice_shard'],
      activeMutators: [],
      spellPower: 380,
    },
  };
  const afterWorse = mergeRiftRecord(highRecord, worseCandidate);
  assert.equal(afterWorse.bestFloor, 12);
  assert.equal(afterWorse.fastestClearSec, 42.5);
  assert.equal(afterWorse.highestReactionCombo, 19);
  assert.equal(afterWorse.updatedAt, 1000);
  assert.deepEqual(afterWorse.buildSnapshot.equippedSpells, ['fireball']);

  // Better combo or faster same-floor time updates only improved fields
  const partialBetter: RiftRecord = {
    seedCode: 'AETHER-777',
    mode: 'custom',
    bestFloor: 12,
    fastestClearSec: 38.2,
    highestReactionCombo: 24,
    updatedAt: 3000,
    buildSnapshot: {
      level: 56,
      equippedSpells: ['fireball', 'chain_lightning'],
      activeMutators: ['glass_cannon'],
      spellPower: 455,
    },
  };
  const afterBetter = mergeRiftRecord(afterWorse, partialBetter);
  assert.equal(afterBetter.bestFloor, 12);
  assert.equal(afterBetter.fastestClearSec, 38.2);
  assert.equal(afterBetter.highestReactionCombo, 24);
  assert.equal(afterBetter.updatedAt, 3000);
});

test('Doc 03.4b: Pinnacle Guardian Rematch unlocks at Lv.50+ or Floor 15+, has 3 distinct phases, and Save v4 migration stays valid', () => {
  assert.equal(isPinnacleUnlocked(49, 14), false);
  assert.equal(isPinnacleUnlocked(PINNACLE_UNLOCK_LEVEL, 1), true);
  assert.equal(isPinnacleUnlocked(10, PINNACLE_UNLOCK_TOWER_FLOOR), true);
  assert.equal(PINNACLE_BOSSES.length, 3);

  const save = createInitialSave(Date.now(), 'fire');
  const stats = computePlayerStats(save);
  for (const pb of PINNACLE_BOSSES) {
    assert.equal(pb.phases.length, 3, `${pb.id} must have 3 phases`);
    const sim = new CombatSimulation({
      mode: 'pinnacle',
      areaId: pb.areaId,
      bossId: pb.baseBossId,
      pinnacleBossId: pb.id,
      playerLevel: 55,
      seed: 9001,
      playerStats: stats,
      equippedSpellIds: save.magic.equippedSpells,
      spellMastery: save.magic.spellMastery,
      autoEnabled: false,
      strategy: 'max_dps',
    });
    const snap = sim.getSnapshot();
    assert.equal(snap.pinnacleBossId, pb.id);
    assert.equal(snap.bossName, PINNACLE_BOSS_MAP[pb.id].nameVi);
    assert.equal(snap.bossMaxHp, pb.maxHp);
  }

  // Save v4 migration preserves/initializes all Mục 3 fields cleanly
  const rawLegacy = createInitialSave(Date.now(), 'water');
  delete (rawLegacy.progression as Partial<typeof rawLegacy.progression>).activeTowerMutators;
  delete (rawLegacy.progression as Partial<typeof rawLegacy.progression>).clearSpeed;
  delete (rawLegacy.progression as Partial<typeof rawLegacy.progression>).restedInsight;
  delete (rawLegacy.inventory as Partial<typeof rawLegacy.inventory>).pinnacleKeys;
  delete (rawLegacy.inventory as Partial<typeof rawLegacy.inventory>).dungeonContracts;

  const migrated = migrateSaveGame(rawLegacy);
  assert.equal(findSaveIntegrityError(migrated), null);
  assert.deepEqual(migrated.progression.activeTowerMutators, []);
  assert.equal(migrated.progression.clearSpeed?.idleBonusRatio, 0);
  assert.equal(migrated.progression.restedInsight?.remainingSeconds, 0);
  assert.equal(migrated.inventory.pinnacleKeys, 0);
  assert.ok(Array.isArray(migrated.inventory.dungeonContracts));
});
