import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { REACTIONS, findReactionByElements } from '../content/reactions';
import { SPELLS } from '../content/spells';
import { ELEMENT_LIST } from '../content/elements';
import { AREAS, BOSSES } from '../content/areas';
import { ASPECTS } from '../content/aspects';
import { RARITY_META, RELICS, SLOT_LABELS } from '../content/equipment';
import {
  ARCANE_CHEST_ASSET,
  EQUIPMENT_SLOT_ASSETS,
  RELIC_ASSETS,
  formatRelicBonusValue,
  getEquipmentAsset,
  getRarityFrameStyle,
  getRelicAsset,
} from '../content/itemAssets';
import {
  COMBAT_SKILL_ART,
  CURRENCY_ASSETS,
  CURRENCY_LIST,
  SPELL_ELEMENT_ART,
  SPELL_TIER_FRAME,
  getCombatSkillAsset,
  getCurrencyAsset,
  getMaterialAsset,
  getSpellAsset,
} from '../content/spellAndItemAssets';
import { ACHIEVEMENTS } from '../content/talents';
import { SeededRandom } from '../core/random';
import { createInitialSave, migrateSaveGame } from '../persistence/saveManager';
import {
  MAX_SPELL_SLOTS,
  SPELL_SLOT_UNLOCK_LEVELS,
  computePlayerStats,
  computeItemEffectivePower,
  ensureUnlockedSlotsEquipped,
  getNewlyUnlockedSpellSlots,
  getNextSpellSlotUnlock,
  getUnlockedSpellSlots,
  isSpellSlotUnlocked,
  spentAttributePoints,
  totalAttributePointsForLevel,
} from '../sim/characterStats';
import { resolveDamage } from '../sim/damageResolver';
import { applyElementalAura } from '../sim/reactionEngine';
import { CombatSimulation, isTimedDodgeInTelegraph, runHeadlessBattle } from '../sim/combatSim';
import {
  ENEMY_DROP_RATES,
  generateDungeonFloor,
  isPointInDungeon,
  resolveDungeonCollision,
  rollEnemyLootDrop,
} from '../sim/dungeonMap';
import {
  ARCANE_CHEST_COST,
  MAX_INVENTORY_CAPACITY,
  enhanceEquipment,
  generateEquipmentItem,
  getDismantleYield,
  openArcaneChest,
  reforgeEquipment,
  transferEnhancement,
} from '../sim/crafting';
import { calculateOfflineRewards, MAX_OFFLINE_SECONDS } from '../sim/offlineCalculator';
import {
  computeCooldownRatio,
  computeJoystickVector,
  computeMobileSkillClusterLayout,
} from '../sim/touchInput';

test('content scope matches expanded catalog: 9 elements, 45 spells, 27 aspects, 53 reactions, 11 areas & 11 bosses', () => {
  assert.equal(ELEMENT_LIST.length, 9);
  assert.equal(SPELLS.length, 45);
  assert.equal(ASPECTS.length, 27);
  assert.equal(REACTIONS.length, 53);
  assert.equal(AREAS.length, 11);
  assert.equal(Object.keys(BOSSES).length, 11);
  assert.equal(ACHIEVEMENTS.length, 8);
  assert.equal(REACTIONS.filter((r) => !r.isTri).length, 36);
  assert.equal(REACTIONS.filter((r) => r.isTri).length, 17);
  // Verify distinct Earth, Light, Dark, Chaos bosses
  assert.ok(BOSSES['boss_terranos']);
  assert.ok(BOSSES['boss_solaris']);
  assert.ok(BOSSES['boss_umbrax']);
  assert.ok(BOSSES['boss_chaos_prime']);
});

test('elemental aspects modify computed player stats accurately', () => {
  const baseSave = createInitialSave(1_700_000_000_000);
  baseSave.magic.equippedAspects = {};
  const statsNoAspects = computePlayerStats(baseSave);

  const aspectSave = createInitialSave(1_700_000_000_000);
  aspectSave.magic.equippedAspects = {
    fire: 'asp_fire_detonate', // +25% critDamage, +8% critRate
    earth: 'asp_earth_bastion', // +26 shieldOnCast, +18% shieldPower
    dark: 'asp_dark_void', // +28% triReactionBonus, +16% reactionDamage
  };
  const statsWithAspects = computePlayerStats(aspectSave);

  assert.ok(statsWithAspects.critRate > statsNoAspects.critRate);
  assert.ok(statsWithAspects.critDamage > statsNoAspects.critDamage);
  assert.ok(statsWithAspects.shieldOnCast >= statsNoAspects.shieldOnCast + 26);
  assert.ok(statsWithAspects.triReactionBonus > statsNoAspects.triReactionBonus);
});

test('unified damage resolver computes defense and resistance mitigation accurately', () => {
  const save = createInitialSave(1_700_000_000_000);
  const stats = computePlayerStats(save);
  const rng1 = new SeededRandom(42);
  const rng2 = new SeededRandom(42);

  const normalHit = resolveDamage({
    baseDamage: 100,
    spellElement: 'fire',
    masteryLevel: 1,
    masteryBonusPerLevel: 0.06,
    stats,
    targetDef: 100, // 100/(100+100) = 0.5x
    targetArmorShred: 0,
    targetResistances: { fire: 0 },
    targetElement: 'wind',
    targetHpRatio: 0.8,
    reaction: null,
    rng: rng1,
  });

  const shredHit = resolveDamage({
    baseDamage: 100,
    spellElement: 'fire',
    masteryLevel: 1,
    masteryBonusPerLevel: 0.06,
    stats,
    targetDef: 100,
    targetArmorShred: 0.5, // DEF -> 50 => 100/150 = 0.666x
    targetResistances: { fire: 0 },
    targetElement: 'wind',
    targetHpRatio: 0.8,
    reaction: null,
    rng: rng2,
  });

  assert.equal(normalHit.defMitigation, 0.5);
  assert.ok(shredHit.finalDamage > normalHit.finalDamage);
});

test('reaction engine triggers Dual and Tri-Elemental reactions and enforces ICD', () => {
  // Dual: Fire + Water -> Bốc Hơi
  let r1 = applyElementalAura([], 'fire', 1, 0);
  assert.equal(r1.reaction, null);
  assert.equal(r1.updatedAuras.length, 1);

  let r2 = applyElementalAura(r1.updatedAuras, 'water', 1, 0);
  assert.ok(r2.reaction);
  assert.equal(r2.reaction.id, 'r_fire_water');
  assert.equal(r2.reaction.isTri, false);
  assert.ok(r2.internalCooldown > 0);

  // Tri-Elemental: Fire + Water + Ice -> Đại Địa Chấn Nhiệt
  const auras = [
    { element: 'fire' as const, stacks: 1, remaining: 5, maxDuration: 7 },
    { element: 'water' as const, stacks: 1, remaining: 5, maxDuration: 8 },
  ];
  const rTri = applyElementalAura(auras, 'ice', 1, 0);
  assert.ok(rTri.reaction);
  assert.equal(rTri.reaction.id, 'tri_thermal_cataclysm');
  assert.equal(rTri.reaction.isTri, true);

  assert.ok(findReactionByElements(['light', 'dark']));
  assert.ok(findReactionByElements(['fire', 'lightning', 'wind']));
});

test('deterministic headless combat produces identical results for the same seed and IGNIS transitions phases', () => {
  const save = createInitialSave(1_700_000_000_000);
  save.player.level = 14;
  const stats = computePlayerStats(save);
  const cfg = {
    mode: 'boss' as const,
    areaId: 'inferno_abyss',
    bossId: 'boss_ignis',
    seed: 1337,
    playerStats: stats,
    equippedSpellIds: ['fire_basic', 'water_basic', 'ice_basic', 'lightning_basic', 'earth_basic'],
    spellMastery: save.magic.spellMastery,
    autoEnabled: true,
    strategy: 'reaction_first' as const,
  };

  const runA = runHeadlessBattle(cfg, 90, 0.05);
  const runB = runHeadlessBattle(cfg, 90, 0.05);

  assert.deepEqual(runA, runB);
  assert.ok(runA.totalDamage > 1000);
  assert.ok(runA.reactionsTriggered >= 3);
  assert.ok(runA.highestPhaseReached >= 1);
});

test('all 5 auto-battle strategies execute cleanly in headless combat', () => {
  const save = createInitialSave(1_700_000_000_000);
  save.player.level = 4;
  const stats = computePlayerStats(save);
  const strategies = ['max_dps', 'reaction_first', 'mana_efficient', 'survival', 'boss_break'] as const;

  for (const strategy of strategies) {
    const res = runHeadlessBattle(
      {
        mode: 'boss',
        areaId: 'origin_plains',
        bossId: 'boss_aetherion',
        seed: 555,
        playerStats: stats,
        equippedSpellIds: save.magic.equippedSpells,
        spellMastery: save.magic.spellMastery,
        autoEnabled: true,
        strategy,
      },
      90,
      0.05,
    );
    assert.ok(res.totalDamage > 0, `Strategy ${strategy} should deal damage`);
    assert.ok(res.duration > 0);
  }
});

test('IGNIS stops a lethal burst at Phase 2 and spawns 3 Thermal Cores', () => {
  const save = createInitialSave(1_700_000_000_000);
  const stats = computePlayerStats(save);
  const sim = new CombatSimulation({
    mode: 'boss',
    areaId: 'inferno_abyss',
    bossId: 'boss_ignis',
    seed: 99,
    playerStats: { ...stats, spellPower: 100_000 },
    equippedSpellIds: ['water_basic', 'ice_basic', 'fire_basic'],
    spellMastery: save.magic.spellMastery,
    autoEnabled: false,
    strategy: 'max_dps',
  });

  assert.equal(sim.bossPhaseIndex, 0);
  sim.tryStartCast(0);
  for (let i = 0; i < 20; i++) sim.step(0.05);
  assert.equal(sim.bossPhaseIndex, 1);
  assert.equal(sim.bossHp, Math.floor(sim.bossMaxHp * BOSSES['boss_ignis'].phases[1].hpThreshold));
  assert.equal(sim.thermalCores.length, 3);
});

test('crafting lock-affix reforge, dismantle yield, arcane chest, and enhancement transfer', () => {
  assert.equal(MAX_INVENTORY_CAPACITY, 40);
  assert.equal(ARCANE_CHEST_COST, 60);

  const rng = new SeededRandom(777);
  const highBlue = generateEquipmentItem({ rng, itemLevel: 50, rarity: 'rare', slot: 'staff' });
  const lowLeg = generateEquipmentItem({ rng, itemLevel: 10, rarity: 'legendary', slot: 'staff' });
  assert.ok(
    computeItemEffectivePower(highBlue) > computeItemEffectivePower(lowLeg),
    'High-level Rare should outscale low-level Legendary base power (GDD 8.4)',
  );

  // Lock first affix and reforge
  lowLeg.affixes[0].locked = true;
  const lockedSnapshot = { ...lowLeg.affixes[0] };
  const reforged = reforgeEquipment(lowLeg, rng);
  assert.deepEqual(reforged.affixes[0], lockedSnapshot);

  // Enhance & Transfer Enhancement
  let oldStaff = lowLeg;
  for (let i = 0; i < 8; i++) oldStaff = enhanceEquipment(oldStaff);
  assert.equal(oldStaff.enhanceLevel, 8);

  const transferRes = transferEnhancement(oldStaff, highBlue);
  assert.equal(transferRes.source.enhanceLevel, 0);
  assert.equal(transferRes.target.enhanceLevel, 6); // 75% of 8

  // Dismantle yield scales with rarity & enhancement
  const yld = getDismantleYield(transferRes.target);
  assert.ok(yld.essence > 100);
  assert.ok(yld.holyDust >= 2);

  // Arcane Chest rolls valid level-matched item
  const chestItem = openArcaneChest(rng, 12);
  assert.equal(chestItem.itemLevel, 12);
  assert.ok(chestItem.affixes.length >= 2);
});

test('save v2 -> v3 migration upgrades to 5 builds, splits eclipse_sanctum, and seeds aspects', () => {
  const legacyV2 = createInitialSave(1_700_000_000_000);
  legacyV2.metadata.saveVersion = 2;
  legacyV2.player.savedBuilds = legacyV2.player.savedBuilds.slice(0, 3);
  legacyV2.progression.unlockedAreas = ['origin_plains', 'eclipse_sanctum'];
  // @ts-expect-error testing missing v3 fields
  delete legacyV2.magic.equippedAspects;
  // @ts-expect-error testing missing v3 fields
  delete legacyV2.settings.sfxVolume;

  const migrated = migrateSaveGame(legacyV2);
  assert.equal(migrated.metadata.saveVersion, 4);
  assert.equal(migrated.player.savedBuilds.length, 5);
  assert.ok(migrated.progression.unlockedAreas.includes('light_sanctuary'));
  assert.ok(migrated.progression.unlockedAreas.includes('dark_realm'));
  assert.ok(!migrated.progression.unlockedAreas.includes('eclipse_sanctum'));
  assert.ok(Object.keys(migrated.magic.equippedAspects).length >= 3);
  assert.equal(migrated.settings.sfxVolume, 0.85);
  assert.equal(migrated.settings.screenShake, true);
});

test('offline calculator enforces 8-hour cap and calculates rewards cleanly', () => {
  const t0 = 1_700_000_000_000;
  const save = createInitialSave(t0);
  save.idle.lastLogoutAt = t0;

  // 12 hours elapsed -> should cap at 8 hours (28800s)
  const report = calculateOfflineRewards(save, t0 + 12 * 3600 * 1000);
  assert.ok(report);
  assert.equal(report.cappedSeconds, MAX_OFFLINE_SECONDS);
  assert.ok(report.essence > 0);
  assert.ok(report.exp > 0);
  assert.ok(report.cyclesCompleted > 10);

  // Under 60s returns null
  assert.equal(calculateOfflineRewards(save, t0 + 20 * 1000), null);
});

test('touch virtual joystick enforces deadzone, circular clamp, and smooth directional output', () => {
  const dead = computeJoystickVector(3, -2, 44, 0.14);
  assert.equal(dead.x, 0);
  assert.equal(dead.z, 0);
  assert.equal(dead.magnitude, 0);

  const clamped = computeJoystickVector(120, 90, 44, 0.14);
  assert.ok(Math.abs(clamped.magnitude - 1) < 1e-6);
  assert.ok(Math.hypot(clamped.x, clamped.z) <= 1.0001);
  assert.ok(Math.hypot(clamped.knobX, clamped.knobY) <= 44.0001);
  assert.ok(clamped.x > 0.7 && clamped.z > 0.5);

  const up = computeJoystickVector(0, -44, 44, 0.14);
  assert.equal(up.x, 0);
  assert.ok(Math.abs(up.z + 1) < 1e-6);
});

test('mobile landscape radial skill cluster keeps all 8 buttons >= 44px, in bounds, and non-overlapping', () => {
  for (const compact of [false, true]) {
    const layout = computeMobileSkillClusterLayout(compact);
    const allButtons = [
      layout.primary,
      ...layout.arcSkills,
      layout.dodge,
      layout.channel,
      layout.ultimate,
    ];
    assert.equal(allButtons.length, 8);

    for (const btn of allButtons) {
      const r = btn.size / 2;
      assert.ok(btn.size >= 44, `${btn.id} (compact=${compact}) should be >= 44px, got ${btn.size}`);
      assert.ok(btn.cx - r >= 0 && btn.cx + r <= layout.width, `${btn.id} X out of bounds`);
      assert.ok(btn.cy - r >= 0 && btn.cy + r <= layout.height, `${btn.id} Y out of bounds`);
    }

    for (let i = 0; i < allButtons.length; i++) {
      for (let j = i + 1; j < allButtons.length; j++) {
        const a = allButtons[i];
        const b = allButtons[j];
        const dist = Math.hypot(a.cx - b.cx, a.cy - b.cy);
        const minClear = a.size / 2 + b.size / 2 + 4;
        assert.ok(
          dist >= minClear,
          `Overlap between ${a.id} and ${b.id} (compact=${compact}): dist=${dist.toFixed(1)} < ${minClear.toFixed(1)}`,
        );
      }
    }
  }
});

test('cooldown ratio clamps cleanly into [0, 1]', () => {
  assert.equal(computeCooldownRatio(0, 5), 0);
  assert.equal(computeCooldownRatio(-1, 5), 0);
  assert.equal(computeCooldownRatio(2.5, 5), 0.5);
  assert.equal(computeCooldownRatio(9, 5), 1);
  assert.equal(computeCooldownRatio(2, 0), 0);
});

test('dungeon floor generator creates wide multi-room map with small mobs, big elites, and floor boss', () => {
  const gen = generateDungeonFloor(1, undefined, 42);
  assert.ok(gen.layout.rooms.length >= 7, 'Should have connected halls, corridors, wings, and boss sanctum');
  assert.ok(gen.layout.maxX - gen.layout.minX >= 40, 'Map width should be wide (>=40m)');
  assert.ok(gen.layout.maxZ - gen.layout.minZ >= 45, 'Map depth should be wide (>=45m)');

  const smalls = gen.spawns.filter((s) => s.tier === 'normal');
  const elites = gen.spawns.filter((s) => s.tier === 'elite');
  const bosses = gen.spawns.filter((s) => s.tier === 'boss');

  assert.ok(smalls.length >= 8, `Expected >=8 small mobs, got ${smalls.length}`);
  assert.ok(elites.length >= 2, `Expected >=2 big elites, got ${elites.length}`);
  assert.equal(bosses.length, 1, 'Expected exactly 1 floor boss');
  assert.ok(elites[0].hp > smalls[0].hp * 2, 'Elites should have much higher HP than small mobs');
  assert.ok(bosses[0].hp > elites[0].hp * 1.5, 'Boss should have higher HP than elites');

  // Spawn and portal points must be walkable
  assert.equal(isPointInDungeon(gen.layout.spawnX, gen.layout.spawnZ, 0.5, gen.layout), true);
  assert.equal(isPointInDungeon(gen.layout.portalX, gen.layout.portalZ, 0.5, gen.layout), true);
});

test('dungeon wall collision keeps player inside walkable chambers and allows corridor traversal', () => {
  const { layout } = generateDungeonFloor(1, undefined, 7);
  // Attempting to walk through solid outer wall stays inside bounds
  const blocked = resolveDungeonCollision(100, 100, layout.spawnX, layout.spawnZ, 0.55, layout);
  assert.equal(isPointInDungeon(blocked.x, blocked.z, 0.55, layout), true);

  // Walking straight north from spawn along central axis reaches central atrium
  let x = layout.spawnX;
  let z = layout.spawnZ;
  for (let i = 0; i < 60; i++) {
    const next = resolveDungeonCollision(x, z - 0.5, x, z, 0.55, layout);
    x = next.x;
    z = next.z;
  }
  assert.ok(z < 5, `Player should traverse north corridor into atrium, ended at z=${z}`);
});

test('per-tier enemy drop tables produce distinct gear drop rates (Boss 100% > Elite ~62% > Normal ~22%)', () => {
  assert.equal(ENEMY_DROP_RATES.boss.gearChance, 1);
  assert.ok(ENEMY_DROP_RATES.elite.gearChance > ENEMY_DROP_RATES.normal.gearChance);

  const rng = new SeededRandom(2026);
  let normalGear = 0;
  let eliteGear = 0;
  let bossGear = 0;
  const trials = 300;

  for (let i = 0; i < trials; i++) {
    const n = rollEnemyLootDrop({ rng, tier: 'normal', floor: 3, playerLevel: 8, element: 'fire' });
    const e = rollEnemyLootDrop({ rng, tier: 'elite', floor: 3, playerLevel: 8, element: 'fire' });
    const b = rollEnemyLootDrop({ rng, tier: 'boss', floor: 3, playerLevel: 8, element: 'fire' });
    if (n.item) normalGear++;
    if (e.item) eliteGear++;
    if (b.item) bossGear++;
    assert.ok(b.exp > e.exp && e.exp > n.exp);
    assert.ok(b.essence > e.essence && e.essence > n.essence);
  }

  assert.equal(bossGear, trials, 'Floor Boss must drop equipment 100% of the time');
  assert.ok(eliteGear > normalGear + 70, `Elite drops (${eliteGear}) must significantly exceed normal drops (${normalGear})`);
  assert.ok(normalGear > 35 && normalGear < 110, `Normal gear drops (${normalGear}/${trials}) should be near 22%`);
});

test('RPG attributes (INT, VIT, WIS, AGI) scale character power and movement speed persistently', () => {
  const base = createInitialSave(1_700_000_000_000);
  base.player.level = 10;
  base.player.attributes = { int: 0, vit: 0, wis: 0, agi: 0 };
  const s0 = computePlayerStats(base);

  const invested = createInitialSave(1_700_000_000_000);
  invested.player.level = 10;
  invested.player.attributes = { int: 10, vit: 8, wis: 6, agi: 6 };
  const s1 = computePlayerStats(invested);

  assert.equal(totalAttributePointsForLevel(10), 30);
  assert.equal(spentAttributePoints(invested.player.attributes), 30);
  assert.ok(s1.spellPower > s0.spellPower);
  assert.ok(s1.maxHp > s0.maxHp);
  assert.ok(s1.maxMana > s0.maxMana);
  assert.ok(s1.manaRegen > s0.manaRegen);
  assert.ok(s1.critRate > s0.critRate);
  assert.ok(s1.castSpeed > s0.castSpeed);
  assert.ok(s1.moveSpeedBonus > s0.moveSpeedBonus);
});

test('tower dungeon supports live mid-floor stat upgrades, loot drops, boss portal unlock, and zero-reset Floor 1 -> 2 transition', () => {
  const save = createInitialSave(1_700_000_000_000);
  save.player.level = 18;
  save.player.attributes = { int: 28, vit: 12, wis: 8, agi: 6 };
  const stats = computePlayerStats(save);

  const sim = new CombatSimulation({
    mode: 'tower',
    areaId: 'origin_plains',
    bossId: 'boss_aetherion',
    towerFloor: 1,
    playerLevel: save.player.level,
    seed: 12345,
    playerStats: stats,
    equippedSpellIds: ['fire_basic', 'water_basic', 'ice_basic', 'lightning_basic', 'earth_basic'],
    spellMastery: save.magic.spellMastery,
    autoEnabled: true,
    strategy: 'reaction_first',
  });

  const snap0 = sim.getSnapshot();
  assert.ok(snap0.dungeon);
  assert.equal(snap0.dungeon.floor, 1);
  assert.equal(snap0.dungeon.portal.unlocked, false);

  // Mid-floor live stat hot-update (e.g. spending attribute points) must NOT reset floor or position
  const posBeforeX = snap0.playerX;
  const posBeforeZ = snap0.playerZ;
  const boostedStats = { ...stats, spellPower: stats.spellPower + 120, maxHp: stats.maxHp + 300 };
  sim.hotUpdatePlayerStats(boostedStats, 19, true);
  assert.equal(sim.playerMaxHp, boostedStats.maxHp);
  assert.equal(sim.playerX, posBeforeX);
  assert.equal(sim.playerZ, posBeforeZ);

  // Run autonomous dungeon clearing until Floor Boss falls and portal unlocks
  let totalRewardEvents = 0;
  let portalUnlocked = false;
  for (let i = 0; i < 1600; i++) {
    sim.step(0.05);
    const evs = sim.drainRewardEvents();
    totalRewardEvents += evs.length;
    const s = sim.getSnapshot();
    if (s.dungeon?.portal.unlocked) {
      portalUnlocked = true;
      break;
    }
  }

  assert.ok(totalRewardEvents >= 3, `Expected live kill/loot reward events, got ${totalRewardEvents}`);
  assert.equal(portalUnlocked, true, 'Defeating Floor Boss must unlock the Next-Floor Portal');

  const killsBeforeAdvance = sim.getSnapshot().dungeon!.sessionKills;
  const ultBeforeAdvance = sim.playerUltimate;
  const advanced = sim.advanceToNextFloor();
  assert.equal(advanced, true);

  const snapFloor2 = sim.getSnapshot();
  assert.equal(snapFloor2.dungeon?.floor, 2, 'Should seamlessly transition to Floor 2');
  assert.equal(sim.playerMaxHp, boostedStats.maxHp, 'Boosted stats must persist with ZERO reset on Floor 2');
  assert.equal(sim.playerUltimate, ultBeforeAdvance, 'Ultimate charge must persist across floors');
  assert.equal(snapFloor2.dungeon?.sessionKills, killsBeforeAdvance, 'Session kills must carry across floors');
});

test('timed dodge triggers perfectDodgeCount, emits perfect_dodge VFX, and avoids double-counting', () => {
  // 1. Pure predicate checks
  assert.equal(isTimedDodgeInTelegraph(0, 0, null), false);
  const expiredTg = {
    id: 'tg_1',
    type: 'circle' as const,
    x: 0,
    z: 4.8,
    radius: 3.0,
    elapsed: 1.0,
    duration: 1.0,
    damage: 100,
    element: 'fire' as const,
    label: 'Test',
    interruptible: false,
  };
  assert.equal(isTimedDodgeInTelegraph(0, 4.8, expiredTg), false, 'Expired telegraph must not count as timed dodge');
  assert.equal(isTimedDodgeInTelegraph(0, 4.8, { ...expiredTg, elapsed: 0.15 }), false,
    'Dodging before the immunity window must not award a perfect dodge');
  const activeTg = { ...expiredTg, elapsed: 0.75 };
  assert.equal(isTimedDodgeInTelegraph(0, 4.8, activeTg), true, 'Dodging shortly before impact must count');
  assert.equal(isTimedDodgeInTelegraph(12, 4.8, activeTg), false, 'Far outside telegraph must not count');

  // 2. Simulation integration: dodging without threat stays 0; dodging inside imminent telegraph increments once
  const save = createInitialSave(1_700_000_000_000);
  const stats = computePlayerStats(save);
  const sim = new CombatSimulation({
    mode: 'boss',
    areaId: 'origin_plains',
    bossId: 'boss_aetherion',
    seed: 99,
    playerStats: stats,
    equippedSpellIds: ['fire_basic', 'water_basic', 'ice_basic', 'lightning_basic', 'earth_basic'],
    spellMastery: save.magic.spellMastery,
    autoEnabled: false,
    strategy: 'reaction_first',
  });

  // Dodge with no active telegraph -> normal dash only, perfectDodgeCount remains 0
  sim.step(0.05, { moveX: 1, moveZ: 0, dodgeJustPressed: true });
  assert.equal(sim.getSnapshot().perfectDodgeCount, 0);
  sim.drainVfxEvents();

  // Wait for dodge cooldown to expire and inject an imminent telegraph directly on the player
  sim.playerDodgeCooldown = 0;
  sim.bossTelegraph = {
    id: 'tg_test_perfect',
    type: 'circle',
    x: sim.playerX,
    z: sim.playerZ,
    radius: 4.0,
    elapsed: 0.9,
    duration: 1.0,
    damage: 180,
    element: 'fire',
    label: 'Hỏa Bạo',
    interruptible: false,
  };
  const ultBefore = sim.playerUltimate;
  sim.step(0.05, { moveX: 0, moveZ: 0, dodgeJustPressed: true });
  const vfxAfterDodge = sim.drainVfxEvents();
  assert.equal(sim.getSnapshot().perfectDodgeCount, 1, 'Timed dodge inside imminent telegraph must increment perfectDodgeCount');
  assert.equal(sim.playerUltimate, Math.min(100, ultBefore + 10), 'Timed dodge must award +10 Ultimate');
  assert.ok(
    vfxAfterDodge.some((ev) => ev.type === 'perfect_dodge'),
    'Timed dodge must emit a perfect_dodge VFX event',
  );

  // Step through telegraph impact during the same invuln window -> must NOT double-count!
  sim.step(0.08, { moveX: 0, moveZ: 0 });
  sim.step(0.08, { moveX: 0, moveZ: 0 });
  assert.equal(sim.getSnapshot().perfectDodgeCount, 1, 'Same dodge dash must never double-count on impact');
});

test('progressive spell slot thresholds unlock slots 1-5 at levels [1, 1, 3, 6, 10]', () => {
  assert.deepEqual([...SPELL_SLOT_UNLOCK_LEVELS], [1, 1, 3, 6, 10]);
  assert.equal(getUnlockedSpellSlots(1), 2);
  assert.equal(getUnlockedSpellSlots(2), 2);
  assert.equal(getUnlockedSpellSlots(3), 3);
  assert.equal(getUnlockedSpellSlots(5), 3);
  assert.equal(getUnlockedSpellSlots(6), 4);
  assert.equal(getUnlockedSpellSlots(9), 4);
  assert.equal(getUnlockedSpellSlots(10), MAX_SPELL_SLOTS);
  assert.equal(getUnlockedSpellSlots(50), MAX_SPELL_SLOTS);

  assert.equal(isSpellSlotUnlocked(0, 1), true);
  assert.equal(isSpellSlotUnlocked(1, 1), true);
  assert.equal(isSpellSlotUnlocked(2, 1), false);
  assert.equal(isSpellSlotUnlocked(2, 3), true);
  assert.equal(isSpellSlotUnlocked(3, 6), true);
  assert.equal(isSpellSlotUnlocked(4, 10), true);

  assert.deepEqual(getNextSpellSlotUnlock(1), { slotIndex: 2, requiredLevel: 3 });
  assert.deepEqual(getNextSpellSlotUnlock(3), { slotIndex: 3, requiredLevel: 6 });
  assert.deepEqual(getNextSpellSlotUnlock(6), { slotIndex: 4, requiredLevel: 10 });
  assert.equal(getNextSpellSlotUnlock(10), null);

  assert.deepEqual(getNewlyUnlockedSpellSlots(1, 2), []);
  assert.deepEqual(getNewlyUnlockedSpellSlots(2, 3), [2]);
  assert.deepEqual(getNewlyUnlockedSpellSlots(1, 10), [2, 3, 4]);

  // ensureUnlockedSlotsEquipped guarantees unlocked slots always hold learned spells
  const sanitized = ensureUnlockedSlotsEquipped(
    ['fire_sup', 'water_sup', 'ice_basic', 'lightning_basic', 'earth_basic'],
    ['fire_basic', 'water_basic', 'ice_basic'],
    3,
  );
  assert.equal(sanitized.length, MAX_SPELL_SLOTS);
  assert.equal(sanitized[0], 'fire_basic');
  assert.equal(sanitized[1], 'water_basic');
  assert.equal(sanitized[2], 'ice_basic');
});

test('new saves start at Level 1 with chosen starter elemental path and locked progression', () => {
  const fireSave = createInitialSave(1_700_000_000_000, 'fire');
  const waterSave = createInitialSave(1_700_000_000_000, 'water');
  const lightningSave = createInitialSave(1_700_000_000_000, 'lightning');

  for (const s of [fireSave, waterSave, lightningSave]) {
    assert.equal(s.player.level, 1);
    assert.equal(s.player.exp, 0);
    assert.deepEqual(s.progression.unlockedAreas, ['origin_plains']);
    assert.equal(totalAttributePointsForLevel(s.player.level) - spentAttributePoints(s.player.attributes), 3);
    assert.equal(s.magic.learnedSpells.length, 3);
    assert.equal(Object.keys(s.magic.equippedAspects).length, 3);
  }

  assert.equal(fireSave.player.starterElement, 'fire');
  assert.equal(fireSave.magic.equippedSpells[0], 'fire_basic');
  assert.equal(waterSave.player.starterElement, 'water');
  assert.equal(waterSave.magic.equippedSpells[0], 'water_basic');
  assert.equal(lightningSave.player.starterElement, 'lightning');
  assert.equal(lightningSave.magic.equippedSpells[0], 'lightning_basic');
});

test('CombatSimulation enforces locked spell slots at Lv.1 and unlocks Slot 3 live on level-up to Lv.3', () => {
  const save = createInitialSave(1_700_000_000_000, 'fire');
  const stats = computePlayerStats(save);

  const sim = new CombatSimulation({
    mode: 'boss',
    areaId: 'inferno_abyss',
    bossId: 'boss_ignis',
    playerLevel: 1,
    seed: 2026,
    playerStats: stats,
    equippedSpellIds: ['fire_basic', 'water_basic', 'ice_basic', 'lightning_basic', 'earth_basic'],
    spellMastery: save.magic.spellMastery,
    autoEnabled: false,
    strategy: 'reaction_first',
  });

  assert.equal(sim.getSnapshot().unlockedSpellSlots, 2);
  // Locked slots 2, 3, 4 must be rejected
  assert.equal(sim.tryStartCast(2), false);
  assert.equal(sim.tryStartCast(3), false);
  assert.equal(sim.tryStartCast(4), false);
  // Unlocked slot 0 must cast cleanly
  assert.equal(sim.tryStartCast(0), true);

  // Let auto-battle run briefly at Lv.1 -> must never cast spells in slots 2..4
  sim.setAutoEnabled(true);
  for (let i = 0; i < 80; i++) {
    sim.step(0.05);
    sim.drainVfxEvents();
  }
  assert.equal(sim.usedSpellCounts['ice_basic'] ?? 0, 0, 'Auto-AI must not cast locked slot 3 at Lv.1');
  assert.equal(sim.usedSpellCounts['lightning_basic'] ?? 0, 0, 'Auto-AI must not cast locked slot 4 at Lv.1');
  assert.equal(sim.usedSpellCounts['earth_basic'] ?? 0, 0, 'Auto-AI must not cast locked slot 5 at Lv.1');

  // Level up live to Lv.3 -> Slot 3 (index 2) unlocks immediately!
  sim.setAutoEnabled(false);
  sim.playerCasting = null;
  sim.playerMana = sim.playerMaxMana;
  sim.hotUpdatePlayerStats(stats, 3, true, save.magic.equippedSpells);
  assert.equal(sim.getSnapshot().unlockedSpellSlots, 3);
  assert.equal(sim.tryStartCast(2), true, 'Slot 3 must be castable immediately after reaching Lv.3');
  assert.equal(sim.tryStartCast(3), false, 'Slot 4 must remain locked until Lv.6');
});

test('equipment, relic, and arcane chest UI assets exist on disk with valid rarity frames and bonus labels', () => {
  const cwd = process.cwd();

  for (const slot of Object.keys(SLOT_LABELS) as (keyof typeof SLOT_LABELS)[]) {
    const asset = getEquipmentAsset(slot);
    assert.ok(asset.imageUrl.startsWith('/src/assets/images/'), `Invalid asset URL for slot ${slot}`);
    assert.ok(asset.alt.length > 5, `Missing alt text for slot ${slot}`);
    const absPath = path.join(cwd, asset.imageUrl.replace(/^\//, ''));
    assert.equal(fs.existsSync(absPath), true, `Missing image file on disk for slot ${slot}: ${absPath}`);
  }
  assert.equal(Object.keys(EQUIPMENT_SLOT_ASSETS).length, 4);

  for (const relic of RELICS) {
    const asset = getRelicAsset(relic.id);
    assert.ok(RELIC_ASSETS[relic.id], `Missing dedicated relic asset entry for ${relic.id}`);
    assert.ok(asset.imageUrl.startsWith('/src/assets/images/'), `Invalid asset URL for relic ${relic.id}`);
    const absPath = path.join(cwd, asset.imageUrl.replace(/^\//, ''));
    assert.equal(fs.existsSync(absPath), true, `Missing image file on disk for relic ${relic.id}: ${absPath}`);

    const lv1Text = formatRelicBonusValue(relic, 1);
    const lv2Text = formatRelicBonusValue(relic, 2);
    assert.ok(lv1Text.startsWith('+'), `Relic ${relic.id} Lv.1 bonus must start with +`);
    assert.notEqual(lv1Text, lv2Text, `Relic ${relic.id} bonus must scale between Lv.1 and Lv.2`);
  }

  const chestAbsPath = path.join(cwd, ARCANE_CHEST_ASSET.imageUrl.replace(/^\//, ''));
  assert.equal(fs.existsSync(chestAbsPath), true, `Missing arcane chest image file: ${chestAbsPath}`);

  for (const rarity of Object.keys(RARITY_META) as (keyof typeof RARITY_META)[]) {
    const frame = getRarityFrameStyle(rarity);
    assert.equal(frame.rarity, rarity);
    assert.ok(frame.borderHex.startsWith('#'));
    assert.ok(frame.label.length > 0);
  }
});

test('all 27 spells, 3 combat skills, 3 currencies, and 9 elemental materials have valid UI assets on disk', () => {
  const cwd = process.cwd();

  // 9 elemental spell artworks & all 27 spells
  assert.equal(Object.keys(SPELL_ELEMENT_ART).length, 9);
  assert.equal(Object.keys(SPELL_TIER_FRAME).length, 3);
  for (const spell of SPELLS) {
    const resolved = getSpellAsset(spell);
    assert.equal(resolved.spellId, spell.id);
    assert.ok(resolved.imageUrl.startsWith('/src/assets/images/'), `Invalid spell art URL for ${spell.id}`);
    assert.ok(resolved.alt.includes(spell.name), `Spell alt must mention spell name for ${spell.id}`);
    const absPath = path.join(cwd, resolved.imageUrl.replace(/^\//, ''));
    assert.equal(fs.existsSync(absPath), true, `Missing spell image file on disk for ${spell.id}: ${absPath}`);
  }

  // 3 core combat skills: channel (Tụ Linh), dodge (Né), ultimate (Tuyệt Kỹ)
  const skillIds = Object.keys(COMBAT_SKILL_ART) as (keyof typeof COMBAT_SKILL_ART)[];
  assert.equal(skillIds.length, 3);
  for (const id of skillIds) {
    const meta = getCombatSkillAsset(id);
    assert.ok(meta.imageUrl.startsWith('/src/assets/images/'));
    assert.ok(meta.alt.length > 5);
    const absPath = path.join(cwd, meta.imageUrl.replace(/^\//, ''));
    assert.equal(fs.existsSync(absPath), true, `Missing combat skill image on disk for ${id}: ${absPath}`);
  }

  // 3 core currencies: essence, holyDust, astralShards
  assert.equal(CURRENCY_LIST.length, 3);
  for (const id of Object.keys(CURRENCY_ASSETS) as (keyof typeof CURRENCY_ASSETS)[]) {
    const meta = getCurrencyAsset(id);
    assert.ok(meta.imageUrl.startsWith('/src/assets/images/'));
    assert.ok(meta.name.length > 3);
    assert.ok(meta.usageHint.length > 5);
    const absPath = path.join(cwd, meta.imageUrl.replace(/^\//, ''));
    assert.equal(fs.existsSync(absPath), true, `Missing currency image on disk for ${id}: ${absPath}`);
  }

  // 9 elemental crafting crystal materials (Hỏa Tinh .. Ám Tinh)
  for (const el of ELEMENT_LIST) {
    const mat = getMaterialAsset(el.id);
    assert.equal(mat.element, el.id);
    assert.equal(mat.materialName, el.materialName);
    assert.ok(mat.colorHex.startsWith('#'));
    assert.ok(mat.usageHint.includes(el.materialName));
  }
});

