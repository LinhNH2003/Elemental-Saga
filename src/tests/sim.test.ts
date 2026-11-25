import test from 'node:test';
import assert from 'node:assert/strict';
import { REACTIONS, findReactionByElements } from '../content/reactions';
import { SPELLS } from '../content/spells';
import { ELEMENT_LIST } from '../content/elements';
import { AREAS, BOSSES } from '../content/areas';
import { ASPECTS } from '../content/aspects';
import { ACHIEVEMENTS } from '../content/talents';
import { SeededRandom } from '../core/random';
import { createInitialSave, migrateSaveGame } from '../persistence/saveManager';
import { computePlayerStats, computeItemEffectivePower } from '../sim/characterStats';
import { resolveDamage } from '../sim/damageResolver';
import { applyElementalAura } from '../sim/reactionEngine';
import { CombatSimulation, runHeadlessBattle } from '../sim/combatSim';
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
import { computeJoystickVector } from '../sim/touchInput';

test('content scope matches GDD 2.0: 9 elements, 27 spells, 27 aspects, 53 reactions, 11 areas & 11 bosses', () => {
  assert.equal(ELEMENT_LIST.length, 9);
  assert.equal(SPELLS.length, 27);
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

test('IGNIS spawns 3 Thermal Cores on Phase 2 Eruption', () => {
  const save = createInitialSave(1_700_000_000_000);
  const stats = computePlayerStats(save);
  const sim = new CombatSimulation({
    mode: 'boss',
    areaId: 'inferno_abyss',
    bossId: 'boss_ignis',
    seed: 99,
    playerStats: stats,
    equippedSpellIds: ['water_basic', 'ice_basic', 'fire_basic'],
    spellMastery: save.magic.spellMastery,
    autoEnabled: false,
    strategy: 'max_dps',
  });

  // Drop boss HP below 65% threshold and trigger a hit
  sim.bossHp = Math.round(sim.bossMaxHp * 0.66);
  assert.equal(sim.bossPhaseIndex, 0);
  sim.tryStartCast(0);
  for (let i = 0; i < 20; i++) sim.step(0.05);
  assert.equal(sim.bossPhaseIndex, 1);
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
  assert.equal(migrated.metadata.saveVersion, 3);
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
