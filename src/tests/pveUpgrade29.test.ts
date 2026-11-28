import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { AREAS, BOSSES, getRegionalDungeonRecommendedLevel, unlockNextCampaignRegion } from '../content/areas';
import { computeRiftRewardMultipliers, getTowerBranchChoices, sanitizeRiftModifiers } from '../content/pveUpgrades';
import { SeededRandom } from '../core/random';
import { createInitialSave, migrateSaveGame } from '../persistence/saveManager';
import { computePlayerStats, expRequiredForLevel } from '../sim/characterStats';
import { CombatInitConfig, CombatSimulation } from '../sim/combatSim';
import {
  DUNGEON_MIST_MOVE_MULTIPLIER,
  generateDungeonFloor,
  isDungeonPathClear,
  isPointInDungeon,
  resolveDungeonCollision,
  rollEnemyLootDrop,
} from '../sim/dungeonMap';
import { getDungeonWaypoint } from '../sim/dungeonNavigation';
import { runTrainingDummy } from '../sim/trainingDummy';

function runSim(config: Partial<CombatInitConfig> = {}) {
  const save = createInitialSave(0);
  return new CombatSimulation({
    mode: 'tower',
    areaId: 'origin_plains',
    bossId: 'boss_aetherion',
    seed: 29,
    playerStats: computePlayerStats(save),
    equippedSpellIds: save.magic.equippedSpells,
    spellMastery: save.magic.spellMastery,
    autoEnabled: false,
    reducedEffects: true,
    strategy: 'reaction_first',
    ...config,
  });
}

function openTestPortal(sim: CombatSimulation) {
  // Isolate routing from the preceding floor combat.
  (sim as unknown as { portalUnlocked: boolean }).portalUnlocked = true;
  assert.equal(sim.requestTowerRoute(), true);
  return sim.getSnapshot().dungeon!.pendingBranchChoices!;
}

test('tower guardian stats rise across theme rotations and regional dungeons scale with the area', () => {
  const guardian = (floor: number, areaId?: string) =>
    generateDungeonFloor(floor, areaId, 0, { openingTowerFloor: floor === 1 && !areaId })
      .spawns.find((spawn) => spawn.tier === 'boss')!;
  let previous = guardian(1);
  for (let floor = 2; floor <= 33; floor++) {
    const current = guardian(floor);
    assert.ok(current.hp > previous.hp && current.attack > previous.attack && current.def > previous.def,
      `Trùm tầng ${floor} phải mạnh hơn tầng trước`);
    assert.ok(current.attackInterval <= previous.attackInterval);
    previous = current;
  }
  const commonMobHp = (areaId: string) =>
    generateDungeonFloor(1, areaId).spawns.find((spawn) => spawn.tier === 'normal')!.hp;
  assert.ok(commonMobHp(AREAS.at(-1)!.id) > commonMobHp(AREAS[0].id));
});

test('regional arena health and enrage overrides stay local to the duel', () => {
  const boss = BOSSES.boss_chaos_prime;
  const arena = runSim({ mode: 'boss', areaId: boss.areaId, bossId: boss.id });
  assert.equal(arena.bossMaxHp, boss.arena!.maxHp);
  arena.elapsedTime = boss.arena!.enrageTime!;
  arena.bossStunned = 10;
  arena.step(0.05);
  assert.ok(arena.bossTelegraph?.requiresTimedDodge);

  const dungeon = generateDungeonFloor(1, boss.areaId).spawns.find((enemy) => enemy.tier === 'boss')!;
  assert.equal(dungeon.hp, Math.round(boss.maxHp * 0.48 * 3.25));
  assert.ok(dungeon.hp < arena.bossMaxHp);
  const survival = runSim({ mode: 'survival', areaId: boss.areaId, bossId: boss.id });
  assert.ok(survival.bossMaxHp < arena.bossMaxHp);
});

test('campaign regions open via arena and regional dungeon only, without reopening cleared regions', () => {
  const initial = [AREAS[0].id];
  const unlocked = [AREAS[0].id, AREAS[1].id];
  assert.deepEqual(unlockNextCampaignRegion(initial, initial[0], 'dungeon'), unlocked);
  assert.deepEqual(unlockNextCampaignRegion(initial, initial[0], 'boss'), unlocked);
  assert.equal(unlockNextCampaignRegion(initial, initial[0], 'tower'), initial);
  assert.equal(unlockNextCampaignRegion(initial, initial[0], 'survival'), initial);
  assert.equal(unlockNextCampaignRegion(initial, initial[0], 'rift'), initial);
  assert.equal(unlockNextCampaignRegion(initial, AREAS[3].id, 'boss'), initial);
  assert.equal(unlockNextCampaignRegion(unlocked, initial[0], 'dungeon'), unlocked);
  const origin = AREAS[0];
  const final = AREAS.at(-1)!;
  assert.equal(getRegionalDungeonRecommendedLevel(origin, 'normal'), 1);
  assert.ok(getRegionalDungeonRecommendedLevel(final, 'normal') > getRegionalDungeonRecommendedLevel(origin, 'nightmare'));
  assert.ok(getRegionalDungeonRecommendedLevel(final, 'nightmare') > getRegionalDungeonRecommendedLevel(final, 'hard'));
});

test('opening floor EXP stays below level 3 and regional dungeon rewards follow difficulty and area', () => {
  const { spawns } = generateDungeonFloor(1, undefined, 0, { openingTowerFloor: true });
  const total = spawns.reduce((exp, { tier, element }) =>
    exp + rollEnemyLootDrop({ tier, element, floor: 1, playerLevel: 1, rng: new SeededRandom(29) }).exp, 0);
  assert.ok(total >= expRequiredForLevel(1) && total < expRequiredForLevel(1) + expRequiredForLevel(2));
  const dungeonBossExp = (regionalAreaId: string, difficulty: 'normal' | 'nightmare') =>
    rollEnemyLootDrop({
      tier: 'boss', element: 'earth', floor: 1, playerLevel: 1, rng: new SeededRandom(29),
      regionalAreaId, difficulty,
    }).exp;
  assert.ok(dungeonBossExp(AREAS[0].id, 'nightmare') > dungeonBossExp(AREAS[0].id, 'normal'));
  assert.ok(dungeonBossExp(AREAS[1].id, 'normal') > dungeonBossExp(AREAS[0].id, 'normal'));
});

test('the arena enrage pulse resolves through crowd control and is avoidable with a timed dodge', () => {
  const boss = BOSSES.boss_leviatha;
  for (const dodge of [false, true]) {
    const sim = runSim({
      mode: 'boss', areaId: boss.areaId, bossId: boss.id,
      playerStats: { ...computePlayerStats(createInitialSave(0)), maxHp: 3000 },
    });
    sim.elapsedTime = boss.enrageTime;
    sim.bossStunned = 10;
    sim.step(0.05);
    const warning = sim.bossTelegraph;
    assert.ok(warning?.requiresTimedDodge);
    assert.equal(warning.interruptible, false);
    while (warning.duration - warning.elapsed > 0.25) sim.step(0.05);
    sim.step(0.05, { moveX: 0, moveZ: 0, dodgeJustPressed: dodge });
    for (let step = 0; step < 7; step++) sim.step(0.05);
    assert.equal(sim.damageTaken, dodge ? 0 : warning.damage);
    assert.equal(sim.bossTelegraph, null);
  }
});

test('the arena phase counter has a visible warning and can be escaped on foot', () => {
  const boss = BOSSES.boss_leviatha;
  for (const moveX of [0, 1]) {
    const sim = runSim({ mode: 'boss', areaId: boss.areaId, bossId: boss.id });
    sim.bossHp = Math.floor(sim.bossMaxHp * boss.phases[1].hpThreshold) + 1;
    sim.bossStunned = 10;
    assert.ok(sim.tryStartCast(0));
    for (let step = 0; step < 20 && !sim.bossTelegraph; step++) sim.step(0.05);
    const warning = sim.bossTelegraph;
    assert.ok(warning?.committed);
    assert.equal(warning.interruptible, false);
    assert.equal(warning.requiresTimedDodge, undefined);
    for (let step = 0; step < 25; step++) sim.step(0.05, { moveX, moveZ: 0 });
    assert.equal(sim.damageTaken, moveX ? 0 : warning.damage);
    assert.equal(sim.bossTelegraph, null);
  }
});

test('arena Auto survival can interrupt a cast to dodge while reaction-first stays committed', () => {
  for (const strategy of ['reaction_first', 'survival'] as const) {
    const sim = runSim({ mode: 'boss', autoEnabled: true, strategy });
    sim.bossTelegraph = {
      id: 'test-pulse', type: 'arena_pulse', x: 0, z: 0, radius: 10.5,
      elapsed: 1.22, duration: 1.25, damage: 120, element: 'earth',
      label: 'Cuồng Nộ', interruptible: false, committed: true, requiresTimedDodge: true,
    };
    assert.ok(sim.tryStartCast(0));
    sim.step(0.05);
    assert.equal(sim.damageTaken, strategy === 'survival' ? 0 : 120);
    assert.equal(sim.perfectDodgeCount, strategy === 'survival' ? 1 : 0);
  }
});

test('arena Ultimate invulnerability prevents a hit without awarding perfect dodge charge', () => {
  const sim = runSim({ mode: 'boss' });
  sim.playerUltimate = 100;
  assert.ok(sim.triggerUltimate());
  sim.bossTelegraph = {
    id: 'test-pulse', type: 'arena_pulse', x: 0, z: 0, radius: 10.5,
    elapsed: 1.22, duration: 1.25, damage: 120, element: 'earth',
    label: 'Cuồng Nộ', interruptible: false, committed: true, requiresTimedDodge: true,
  };
  const charge = sim.playerUltimate;
  sim.step(0.05);
  assert.equal(sim.damageTaken, 0);
  assert.equal(sim.perfectDodgeCount, 0);
  assert.equal(sim.playerUltimate, charge);
});

test('clear-speed DPS measures HP removed and excludes overkill', () => {
  const sim = runSim({
    mode: 'boss',
    playerStats: { ...computePlayerStats(createInitialSave(0)), spellPower: 5000 },
  });
  sim.elapsedTime = 1;
  sim.bossPhaseIndex = 1;
  sim.bossHp = 40;
  assert.ok(sim.tryStartCast(0));
  for (let step = 0; step < 20 && sim.outcome === 'ongoing'; step++) sim.step(0.05);
  assert.equal(sim.outcome, 'victory');
  assert.ok(sim.totalDamageDealt > 40);
  assert.equal(sim.getAverageDps(), Math.round(40 / sim.elapsedTime));
});

test('all 11 biomes generate deterministic interactables on valid floor space and mixed tactical packs', () => {
  const allKinds = new Set<string>();
  for (const area of AREAS) {
    const normal = generateDungeonFloor(5, area.id, 29);
    const storm = generateDungeonFloor(5, area.id, 29, { modifiers: ['rift_arcane_storm'] });
    assert.deepEqual(normal.biomeObjects, generateDungeonFloor(5, area.id, 29).biomeObjects);
    assert.ok(storm.biomeObjects.length > normal.biomeObjects.length);
    for (const obj of normal.biomeObjects) {
      allKinds.add(obj.kind);
      assert.ok(isPointInDungeon(obj.x, obj.z, 0, normal.layout), obj.id);
    }
    for (const archetype of ['shielder', 'trapper', 'bomber']) {
      assert.ok(normal.spawns.some((mob) => mob.archetype === archetype), archetype);
    }
  }
  assert.equal(allKinds.size, 7);
});

test('expanded seeded floors connect both wings to the gate and keep terrain clear of spawns', () => {
  for (const seed of [11, 12, 13, 14, 15, 16]) {
    const options = {
      customSeed: seed,
      mutators: ['elite_swarm'],
      branch: 'elite_vault',
      modifiers: ['rift_twin_elites'],
    } satisfies NonNullable<Parameters<typeof generateDungeonFloor>[3]>;
    const { layout, spawns } = generateDungeonFloor(1, undefined, 0, options);
    assert.deepEqual(layout, generateDungeonFloor(1, undefined, 0, options).layout);
    assert.ok(layout.maxX - layout.minX >= 78);
    assert.ok(layout.maxZ - layout.minZ >= 100);
    const { guardianGate: gate } = layout;
    const openLayout = { ...layout, guardianGate: { ...gate, open: true } };
    const south = { x: gate.x, z: gate.z + 2 };
    const north = { x: gate.x, z: gate.z - 2 };
    assert.deepEqual(resolveDungeonCollision(north.x, north.z, south.x, south.z, 0.85, layout), south);
    assert.deepEqual(resolveDungeonCollision(north.x, north.z, south.x, south.z, 0.85, openLayout), north);
    for (const spawn of spawns) {
      assert.ok(isPointInDungeon(spawn.x, spawn.z, spawn.radius, layout), spawn.id);
    }
    for (const guardianId of gate.guardianIds) {
      let position = spawns.find((spawn) => spawn.id === guardianId)!;
      for (let step = 0; step < 10 && position.z !== south.z; step++) {
        const waypoint = getDungeonWaypoint(position, south, layout);
        assert.ok(waypoint && (waypoint.x !== position.x || waypoint.z !== position.z), guardianId);
        assert.ok(isDungeonPathClear(position.x, position.z, waypoint.x, waypoint.z, 0.85, layout));
        position = { ...position, ...waypoint };
      }
      assert.equal(position.x, south.x);
      assert.equal(position.z, south.z);
    }
  }
});

test('either wing guardian opens the gate, while the portal still requires the boss', () => {
  for (const guardianIndex of [0, 1]) {
    const save = createInitialSave(0);
    const sim = runSim({ playerStats: { ...computePlayerStats(save), spellPower: 8000 } });
    const start = sim.getSnapshot().dungeon!;
    const gate = start.layout.guardianGate;
    assert.equal(sim.advanceToNextFloor(), false);
    const guardian = start.enemies.find(({ id }) => id === gate.guardianIds[guardianIndex])!;
    sim.playerX = guardian.x;
    sim.playerZ = guardian.z - 3;
    for (let i = 0; i < start.enemies.length && sim.getSnapshot().dungeon!.targetEnemyId !== guardian.id; i++) {
      sim.cycleTarget();
    }
    assert.equal(sim.getSnapshot().dungeon!.targetEnemyId, guardian.id);
    assert.ok(sim.tryStartCast(0));
    for (let i = 0; i < 30; i++) sim.step(0.05);
    const after = sim.getSnapshot().dungeon!;
    assert.equal(after.layout.guardianGate.open, true);
    assert.ok(after.enemies.find(({ id }) => id === gate.guardianIds[1 - guardianIndex])?.isAlive);
    assert.ok(after.bossAlive);
    assert.equal(after.portal.unlocked, false);
  }
});

test('the opening tower keeps the gate and phase two playable through a burst hit, and the pulse can be dodged', () => {
  const save = createInitialSave(0);
  const playerStats = { ...computePlayerStats(save), spellPower: 8000 };
  const damageByResponse: number[] = [];

  for (const dodge of [false, true]) {
    const sim = runSim({ playerLevel: 1, playerStats, activeRiftModifiers: ['rift_overcharge'] });
    const dungeon = () => sim.getSnapshot().dungeon!;
    const boss = () => dungeon().enemies.find((enemy) => enemy.tier === 'boss')!;
    const target = (id: string) => {
      for (let i = 0; i < dungeon().enemies.length && dungeon().targetEnemyId !== id; i++) sim.cycleTarget();
      assert.equal(dungeon().targetEnemyId, id);
    };
    const gate = dungeon().layout.guardianGate;
    const guardian = () => dungeon().enemies.find(({ id }) => id === gate.guardianIds[0])!;
    sim.playerX = guardian().x;
    sim.playerZ = guardian().z - 3;
    target(guardian().id);
    sim.playerUltimate = 100;
    assert.ok(sim.triggerUltimate());
    assert.equal(guardian().maxHp - guardian().hp, Math.floor(guardian().maxHp * 0.5));
    assert.equal(dungeon().layout.guardianGate.open, false);

    assert.ok(sim.tryStartCast(0));
    for (let i = 0; i < 20; i++) sim.step(0.05);
    assert.equal(dungeon().layout.guardianGate.open, true);

    const sanctum = dungeon().layout.rooms.find((room) => room.role === 'sanctum')!;
    sim.playerX = sanctum.x;
    sim.playerZ = sanctum.z + sanctum.d / 2 + 1;
    sim.step(0.05);
    sim.playerUltimate = 100;
    assert.ok(sim.triggerUltimate());
    assert.equal(boss().hp, boss().maxHp);

    sim.playerZ -= 4;
    sim.step(0.05);
    target(boss().id);
    assert.ok(sim.tryStartCast(1));
    for (let i = 0; i < 20 && !boss().phaseIndex; i++) sim.step(0.05);
    assert.ok(boss().isAlive);
    assert.equal(boss().hp, Math.floor(boss().maxHp * 0.55));
    assert.equal(boss().telegraph?.type, 'arena_pulse');
    assert.equal(boss().telegraph?.interruptible, false);
    assert.equal(dungeon().portal.unlocked, false);

    for (let i = 0; i < 30 && (boss().telegraph?.elapsed ?? 1) < 0.95; i++) sim.step(0.05);
    assert.ok((boss().telegraph?.elapsed ?? 0) >= 0.95);
    const damageBefore = sim.damageTaken;
    sim.step(0.05, { moveX: dodge ? 1 : 0, moveZ: 0, dodgeJustPressed: dodge });
    for (let i = 0; i < 10; i++) sim.step(0.05, { moveX: dodge ? 1 : 0, moveZ: 0 });
    damageByResponse.push(sim.damageTaken - damageBefore);
  }
  assert.ok(damageByResponse[0] > 0);
  assert.equal(damageByResponse[1], 0);
});

test('rubble blocks movement and bridge mist slows walking but preserves dodge distance', () => {
  const sim = runSim();
  const layout = sim.getSnapshot().dungeon!.layout;
  const rubble = layout.terrain.find(({ kind }) => kind === 'rubble')!;
  assert.equal(isPointInDungeon(rubble.x, rubble.z, 0.85, layout), false);
  const mist = layout.terrain.find(({ kind }) => kind === 'mist')!;
  const dry = runSim();
  sim.playerX = mist.x;
  dry.playerX = mist.x + mist.w / 2 + 1;
  sim.playerZ = dry.playerZ = mist.z;
  sim.step(0.05, { moveX: 0, moveZ: -1 });
  dry.step(0.05, { moveX: 0, moveZ: -1 });
  const ratio = (mist.z - sim.playerZ) / (mist.z - dry.playerZ);
  assert.ok(Math.abs(ratio - DUNGEON_MIST_MOVE_MULTIPLIER) < 0.0001);
  const mistZ = sim.playerZ;
  const dryZ = dry.playerZ;
  sim.step(0.05, { moveX: 0, moveZ: -1, dodgeJustPressed: true });
  dry.step(0.05, { moveX: 0, moveZ: -1, dodgeJustPressed: true });
  assert.ok(Math.abs((mistZ - sim.playerZ) - (dryZ - dry.playerZ)) < 0.0001);
});

test('a player on a lotus recovers HP and mana, consumes it once, and waits through the cooldown', () => {
  const sim = runSim({ mode: 'boss', activeRiftModifiers: ['rift_eternal_rain'] });
  const lotus = sim.getSnapshot().biomeObjects?.find((obj) => obj.kind === 'healing_lotus');
  assert.ok(lotus);
  sim.playerHp = 1;
  sim.playerMana = 1;
  sim.playerX = lotus.x;
  sim.playerZ = lotus.z;
  sim.step(0.05);
  const first = sim.getSnapshot();
  assert.ok(first.playerHp >= first.playerMaxHp * 0.22);
  assert.ok(first.playerMana >= 31);
  const consumed = first.biomeObjects?.find((obj) => obj.id === lotus.id);
  assert.equal(consumed?.active, false);
  assert.equal(consumed?.cooldown, 18);
  sim.step(0.05);
  assert.equal(sim.getSnapshot().biomeObjects?.find((obj) => obj.id === lotus.id)?.active, false);
});

test('a live fire cast ignites sulfur through its projectile path', () => {
  const sim = runSim({ mode: 'boss', areaId: 'inferno_abyss', bossId: 'boss_ignis' });
  const object = sim.getSnapshot().biomeObjects?.find((entry) => entry.kind === 'sulfur_crystal');
  assert.ok(object);
  sim.playerX = object.x;
  sim.playerZ = object.z + 2;
  assert.equal(sim.tryStartCast(0), true);
  for (let i = 0; i < 20; i++) sim.step(0.05);
  assert.equal(sim.getSnapshot().biomeObjects?.find((entry) => entry.id === object.id)?.active, false);
  assert.ok(sim.drainVfxEvents().some((event) => event.label === object.name));
});

test('archetype behavior shields allies, creates traps, and turns controlled bombers against nearby allies', () => {
  const sim = runSim();
  type Enemy = {
    archetype: string; tier: string; name: string; x: number; z: number;
    attackTimer: number; hp: number; rootTimer: number;
  };
  const foes = (sim as unknown as { dungeonEnemies: Enemy[] }).dungeonEnemies;
  for (const foe of foes) foe.attackTimer = 100;
  const shielder = foes.find((foe) => foe.archetype === 'shielder')!;
  const trapper = foes.find((foe) => foe.archetype === 'trapper')!;
  const bomber = foes.find((foe) => foe.archetype === 'bomber')!;
  const brute = foes.find((foe) => foe.archetype === 'brute')!;
  sim.playerX = 1;
  sim.playerZ = 2;
  shielder.attackTimer = 0;
  trapper.attackTimer = 0;
  sim.step(0.05);
  assert.ok(sim.getSnapshot().dungeon?.enemies.some((enemy) => (enemy.tacticalShield ?? 0) > 0));
  assert.ok(sim.getSnapshot().dungeon?.enemies.find((enemy) => enemy.name === trapper.name)?.telegraph?.isPveTrap);
  const hp = brute.hp;
  bomber.x = brute.x;
  bomber.z = brute.z - 0.35;
  bomber.rootTimer = 1;
  for (let i = 0; i < 2; i++) sim.step(0.05);
  assert.equal(bomber.hp, 0);
  assert.ok(brute.hp < hp || sim.drainVfxEvents().some((event) => event.label === 'CẢM TỬ PHẢN PHÁO'));
});

test('Tower routing opens one deterministic choice, validates IDs, and persists altar boon to the next floor', () => {
  const seed = [0, 1, 2, 3, 4].find((value) => getTowerBranchChoices(value, 1).some((choice) => choice.kind === 'arcane_altar'))!;
  const sim = runSim({ seed });
  const choices = openTestPortal(sim);
  assert.equal(new Set(choices.map((choice) => choice.id)).size, 3);
  assert.deepEqual(choices, getTowerBranchChoices(seed, 1));
  assert.equal(sim.towerFloor, 1);
  assert.equal(sim.requestTowerRoute(), false);
  assert.equal(sim.chooseTowerRoute('invalid-choice'), false);
  assert.equal(sim.chooseTowerRoute(choices.find((choice) => choice.kind === 'arcane_altar')!.id), true);
  const boons = sim.getSnapshot().dungeon?.pendingTowerBoons;
  assert.equal(boons?.length, 3);
  assert.equal(sim.towerFloor, 1);
  assert.equal(sim.chooseTowerBoon(boons![0].id), true);
  assert.equal(sim.chooseTowerBoon(boons![0].id), false);
  assert.equal(sim.towerFloor, 2);
  assert.equal(sim.getSnapshot().dungeon?.activeTowerBoons?.[0].id, boons![0].id);
});

test('the physical Tower portal presents routes before initializing the next floor', () => {
  const sim = runSim();
  const portal = sim.getSnapshot().dungeon!.portal;
  sim.playerX = portal.x;
  sim.playerZ = portal.z;
  Object.assign(sim, { portalUnlocked: true, portalTransitionCooldown: 0 });
  sim.step(0.05);
  assert.equal(sim.towerFloor, 1);
  assert.equal(sim.getSnapshot().dungeon?.pendingBranchChoices?.length, 3);
});

test('forge route rewards are emitted once; elite vault stacks with the twin elite rift', () => {
  const seed = [0, 1, 2, 3, 4].find((value) => getTowerBranchChoices(value, 1).some((choice) => choice.kind === 'forge_cache'))!;
  const sim = runSim({ seed });
  const forge = openTestPortal(sim).find((choice) => choice.kind === 'forge_cache')!;
  assert.equal(sim.chooseTowerRoute(forge.id), true);
  assert.equal(sim.chooseTowerRoute(forge.id), false);
  assert.equal(sim.getSnapshot().dungeon?.activeBranchKind, 'forge_cache');
  const [reward] = sim.drainRewardEvents();
  assert.deepEqual({ essence: reward.essence, dust: reward.holyDust }, { essence: 280, dust: 3 });
  assert.deepEqual(sim.drainRewardEvents(), []);

  const eliteCount = (options?: Parameters<typeof generateDungeonFloor>[3]) =>
    generateDungeonFloor(3, undefined, 0, options).spawns.filter((spawn) => spawn.tier === 'elite').length;
  assert.equal(eliteCount({ branch: 'elite_vault', modifiers: ['rift_twin_elites'] }) - eliteCount(), 4);
  const loot = rollEnemyLootDrop({ tier: 'boss', element: 'fire', floor: 3, playerLevel: 10, rng: new SeededRandom(29), branch: 'elite_vault' });
  assert.ok((loot.coreAmount ?? 0) > 1 || (loot.tomeAmount ?? 0) > 1);
});

test('Rift modifiers sanitize Save v4 and change initial HP, posture and periodic auras', () => {
  const save = createInitialSave(0);
  const modifiers = ['rift_eternal_rain', 'rift_iron_guard', 'rift_arcane_storm'] as const;
  save.progression.activeRiftModifiers = ['bad', modifiers[0], modifiers[0], modifiers[1], modifiers[2], 'rift_blood_moon'] as typeof save.progression.activeRiftModifiers;
  assert.deepEqual(migrateSaveGame(save).progression.activeRiftModifiers, modifiers);
  assert.deepEqual(sanitizeRiftModifiers(null), []);
  assert.deepEqual(computeRiftRewardMultipliers(['rift_eternal_rain', 'rift_overcharge', 'rift_iron_guard']), {
    lootMult: 1.65, expMult: 1.65, coreBonusChance: 0.45,
  });
  const base = runSim({ mode: 'boss' }).getSnapshot();
  const altered = runSim({ mode: 'boss', activeRiftModifiers: [...modifiers] });
  const initial = altered.getSnapshot();
  assert.equal(initial.bossMaxHp, Math.round(base.bossMaxHp * 1.15));
  assert.equal(initial.bossMaxStagger, Math.round(base.bossMaxStagger! * 1.4));
  altered.step(0.05);
  assert.ok(altered.getSnapshot().bossAuras.some((aura) => aura.element === 'water'));
  assert.ok(altered.getSnapshot().playerAuras?.some((aura) => aura.element === 'water'));
});

test('training uses fixed windows, reports source totals, and leaves saves unchanged', () => {
  const save = createInitialSave(0);
  const before = JSON.stringify(save);
  const normal = runTrainingDummy(save, 'normal', 15);
  assert.deepEqual(normal, runTrainingDummy(save, 'normal', 15));
  const armored = runTrainingDummy(save, 'armored', 15);
  const stagger = runTrainingDummy(save, 'stagger', 30);
  assert.ok(normal.totalDamage > armored.totalDamage);
  assert.ok(normal.manaPerSecond > 0);
  assert.ok(stagger.totalDamage > 0);
  assert.equal(Math.round(Object.values(normal.damage).reduce((a, b) => a + b, 0)), normal.totalDamage);
  assert.equal(JSON.stringify(save), before);
});

test('training attributes direct, reaction, field, DoT and familiar to the active loadout', () => {
  const save = createInitialSave(0);
  save.player.level = 20;
  save.player.familiar = { element: 'water', level: 5, enabled: true };
  save.magic.equippedSpells = ['fire_env_lava', 'fire_basic', 'water_basic', 'nature_mid', 'nature_env_briar'];
  const report = runTrainingDummy(save, 'normal', 30);
  for (const source of ['direct', 'reaction', 'field', 'dot', 'familiar'] as const) {
    assert.ok(report.damage[source] > 0, source);
  }
  assert.ok(report.reactions > 0 && report.triReactions > 0);
  assert.equal(Math.round(Object.values(report.damage).reduce((sum, amount) => sum + amount, 0)), report.totalDamage);
});
