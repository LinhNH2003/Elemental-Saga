import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { AREAS } from '../content/areas';
import { computeRiftRewardMultipliers, getTowerBranchChoices, sanitizeRiftModifiers } from '../content/pveUpgrades';
import { SeededRandom } from '../core/random';
import { createInitialSave, migrateSaveGame } from '../persistence/saveManager';
import { computePlayerStats } from '../sim/characterStats';
import { CombatInitConfig, CombatSimulation } from '../sim/combatSim';
import { generateDungeonFloor, isPointInDungeon, rollEnemyLootDrop } from '../sim/dungeonMap';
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
