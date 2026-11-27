import assert from 'node:assert/strict';
import test from 'node:test';
import { BOSSES } from '../content/areas';
import {
  BOSS_TARGET_DROPS,
  findActiveRuneWord,
  IDLE_HOLY_DUST_EFFICIENCY,
  LEGENDARY_PITY_THRESHOLD,
  MAX_TEMPER_CHARGES,
  MYTHIC_PITY_THRESHOLD,
  RUNE_CRAFT_CRYSTALS,
  RUNE_CRAFT_ESSENCE,
  TACTICAL_RUNE_DUST_COST,
  TACTICAL_RUNE_ESSENCE_COST,
  TEMPER_RECIPES,
  TRANSMUTE_CRYSTAL_IN,
  TRANSMUTE_CRYSTAL_OUT,
  TRANSMUTE_ESSENCE_COST,
} from '../content/itemization';
import { SeededRandom } from '../core/random';
import { AutoSalvageConfig, ElementId, EquipmentItem, LootPityState, SaveGame } from '../core/types';
import { createInitialSave, findSaveIntegrityError, migrateSaveGame } from '../persistence/saveManager';
import { computePlayerStats } from '../sim/characterStats';
import { CombatSimulation } from '../sim/combatSim';
import {
  addItemsWithAutoSalvage,
  addSocketWithHammer,
  ascendEquipmentRarity,
  canAddSocketWithHammer,
  canRestoreTemperCharges,
  canTemperEquipment,
  craftRune,
  enhanceEquipment,
  generateEquipmentItem,
  getRemainingTemperCharges,
  openArcaneChestWithPity,
  reforgeEquipment,
  restoreTemperCharges,
  rollBossTargetUniquePower,
  rollRarityWithPity,
  shouldAutoSalvage,
  socketRune,
  temperEquipment,
  transmuteMaterials,
  unsocketRune,
} from '../sim/crafting';
import { resolveDamage } from '../sim/damageResolver';
import { calculateOfflineRewards } from '../sim/offlineCalculator';

function createBaseItem(overrides: Partial<EquipmentItem> = {}): EquipmentItem {
  const rng = new SeededRandom(12345);
  const item = generateEquipmentItem({
    rng,
    itemLevel: 12,
    slot: 'core',
    rarity: 'epic',
    setId: 'elemental',
    elementBias: 'fire',
  });
  return { ...item, ...overrides };
}

// ============================================================================
// TEST 1: Rune Sockets, Free Removal, Rune Hammer & 2-Rune Word Resonance
// ============================================================================

test('Rune Sockets insert/remove for free, Rune Hammer expands Epic 1->2 (cap 2), and 2-Rune Words are order-independent', () => {
  const epicCore = createBaseItem({ rarity: 'epic', sockets: [null] });
  assert.equal(epicCore.sockets?.length, 1);
  assert.equal(canAddSocketWithHammer(epicCore), true);

  // Common/Rare cannot be punched with Rune Hammer
  const rareStaff = createBaseItem({ rarity: 'rare', sockets: [] });
  assert.equal(canAddSocketWithHammer(rareStaff), false);
  assert.equal(addSocketWithHammer(rareStaff).added, false);

  // Punch 2nd socket onto Epic core
  const punched = addSocketWithHammer(epicCore);
  assert.equal(punched.added, true);
  assert.equal(punched.item.sockets?.length, 2);
  assert.equal(canAddSocketWithHammer(punched.item), false);
  assert.equal(addSocketWithHammer(punched.item).added, false);

  // Socket Fire + Wind in order A -> B
  const s1 = socketRune(punched.item, 0, 'rune_fire');
  assert.equal(s1.changed, true);
  assert.equal(s1.returnedRune, null);

  const s2 = socketRune(s1.item, 1, 'rune_wind');
  assert.equal(s2.changed, true);
  assert.equal(s2.returnedRune, null);

  // Order-independent 2-Rune Word detection (Bão Diệm)
  const rwForward = findActiveRuneWord(['rune_fire', 'rune_wind']);
  const rwReverse = findActiveRuneWord(['rune_wind', 'rune_fire']);
  assert.ok(rwForward);
  assert.ok(rwReverse);
  assert.equal(rwForward.id, 'rw_blaze_gale');
  assert.equal(rwReverse.id, 'rw_blaze_gale');
  assert.equal(rwForward.nameVi, 'Bão Diệm');

  // Verify exact stat deltas in computePlayerStats
  const saveBase = createInitialSave(1_700_000_000_000, 'fire');
  const bareItem = createBaseItem({ uid: 'eq_rune_test', rarity: 'epic', sockets: [null, null] });
  saveBase.inventory.items = [bareItem];
  saveBase.inventory.equipped = { staff: null, robe: null, ring: null, core: bareItem.uid };
  saveBase.inventory.relics = {};

  const statsWithoutRunes = computePlayerStats(saveBase);

  const saveSocketed = structuredClone(saveBase);
  saveSocketed.inventory.items = [{ ...bareItem, sockets: ['rune_wind', 'rune_fire'] }];
  const statsWithRunes = computePlayerStats(saveSocketed);

  assert.equal(statsWithRunes.activeRuneWords?.length, 1);
  assert.equal(statsWithRunes.activeRuneWords?.[0].id, 'rw_blaze_gale');
  assert.ok(Math.abs((statsWithRunes.elementDamage.fire - statsWithoutRunes.elementDamage.fire) - 0.16) < 1e-6);
  assert.ok(Math.abs((statsWithRunes.elementDamage.wind - statsWithoutRunes.elementDamage.wind) - 0.16) < 1e-6);
  assert.ok(Math.abs((statsWithRunes.reactionDamage - statsWithoutRunes.reactionDamage) - 0.12) < 1e-6);
  assert.ok(Math.abs((statsWithRunes.elementPenetration?.fire ?? 0) - 0.08) < 1e-6);
  assert.ok(Math.abs((statsWithRunes.elementPenetration?.wind ?? 0) - 0.08) < 1e-6);
  assert.ok(Math.abs((statsWithRunes.auraDurationBonus ?? 0) - 3.0) < 1e-6);

  // Swap rune returns old rune cleanly (0 loss)
  const swapped = socketRune(s2.item, 0, 'rune_breaker');
  assert.equal(swapped.changed, true);
  assert.equal(swapped.returnedRune, 'rune_fire');
  assert.equal(findActiveRuneWord(swapped.item.sockets), null);

  // Unsocket removes rune cleanly with 0 item/rune loss
  const removed = unsocketRune(swapped.item, 0);
  assert.equal(removed.changed, true);
  assert.equal(removed.removedRune, 'rune_breaker');
  assert.equal(removed.item.sockets?.[0], null);
  assert.equal(removed.item.sockets?.[1], 'rune_wind');
});

// ============================================================================
// TEST 2: Deterministic Tempering, Reforge Preservation & 1-Time Restore Stone
// ============================================================================

test('Deterministic Tempering deducts 5 charges, rejects 6th, survives Reforge, and Restore Stone works strictly once', () => {
  const rng = new SeededRandom(424242);
  let item = createBaseItem({
    uid: 'eq_temper_test',
    rarity: 'epic',
    sockets: ['rune_fire', 'rune_wind'],
    uniquePowerId: 'gravity_heart',
    locked: true,
    temperCharges: MAX_TEMPER_CHARGES,
    temperRestored: false,
  });

  assert.equal(getRemainingTemperCharges(item), 5);
  assert.equal(canTemperEquipment(item), true);

  const burnRecipe = TEMPER_RECIPES.burn;
  const burnStats = new Set(burnRecipe.pool.map((p) => p.stat));

  // Exhaust all 5 charges
  for (let i = 0; i < 5; i++) {
    const res = temperEquipment(item, 'burn', rng);
    assert.ok(res, `Temper #${i + 1} must succeed`);
    assert.ok(burnStats.has(res.rolled.stat));
    const poolDef = burnRecipe.pool.find((p) => p.stat === res.rolled.stat)!;
    assert.ok(
      res.rolled.value >= poolDef.min && res.rolled.value <= poolDef.max,
      `Rolled value ${res.rolled.value} must be within [${poolDef.min}, ${poolDef.max}]`,
    );
    item = res.item;
    assert.equal(getRemainingTemperCharges(item), 4 - i);
  }

  // 6th temper must be rejected
  assert.equal(canTemperEquipment(item), false);
  assert.equal(temperEquipment(item, 'burn', rng), null);

  // Verify temperAffix is included in computePlayerStats
  const save = createInitialSave(1_700_000_000_000, 'fire');
  save.inventory.relics = {};
  const withoutTemper: EquipmentItem = { ...item, temperAffix: undefined };
  save.inventory.items = [withoutTemper];
  save.inventory.equipped = { staff: null, robe: null, ring: null, core: withoutTemper.uid };
  const statsBeforeTemper = computePlayerStats(save);

  save.inventory.items = [item];
  const statsAfterTemper = computePlayerStats(save);
  const rolled = item.temperAffix!;
  if (rolled.stat === 'spellPower') {
    assert.ok(statsAfterTemper.spellPower > statsBeforeTemper.spellPower);
  } else if (rolled.stat === 'reactionDamage') {
    assert.ok(statsAfterTemper.reactionDamage > statsBeforeTemper.reactionDamage);
  } else if (rolled.stat === 'elementDamage') {
    assert.ok(statsAfterTemper.elementDamage.fire > statsBeforeTemper.elementDamage.fire);
  }

  // Reforge preserves temperAffix, sockets, uniquePowerId, and locked status
  const reforged = reforgeEquipment(item, rng);
  assert.deepEqual(reforged.temperAffix, item.temperAffix);
  assert.deepEqual(reforged.sockets, item.sockets);
  assert.equal(reforged.uniquePowerId, item.uniquePowerId);
  assert.equal(reforged.locked, true);

  // One-time Restore Stone resets charges to 5 once, then rejects second use
  assert.equal(canRestoreTemperCharges(reforged), true);
  const restoredOnce = restoreTemperCharges(reforged);
  assert.equal(restoredOnce.restored, true);
  assert.equal(getRemainingTemperCharges(restoredOnce.item), MAX_TEMPER_CHARGES);
  assert.equal(restoredOnce.item.temperRestored, true);

  // Spend 1 charge after restore -> cannot restore a second time
  const postRestoreTemper = temperEquipment(restoredOnce.item, 'crit', rng);
  assert.ok(postRestoreTemper);
  assert.equal(getRemainingTemperCharges(postRestoreTemper.item), 4);
  assert.equal(canRestoreTemperCharges(postRestoreTemper.item), false);
  const restoredTwice = restoreTemperCharges(postRestoreTemper.item);
  assert.equal(restoredTwice.restored, false);
  assert.equal(getRemainingTemperCharges(restoredTwice.item), 4);
});

// ============================================================================
// TEST 3: Deterministic Pity (10 Legendary / 25 Mythic) & Boss 3x Target Farm
// ============================================================================

test('Deterministic Pity guarantees Legendary at 10 misses, Mythic at 25 misses, and Boss 3x target weighting works', () => {
  let pity: LootPityState = { legendaryMisses: 0, mythicMisses: 0 };

  // 9 consecutive Common misses
  for (let i = 1; i <= LEGENDARY_PITY_THRESHOLD - 1; i++) {
    const out = rollRarityWithPity('common', pity);
    assert.equal(out.rarity, 'common');
    assert.equal(out.pityTriggered, null);
    assert.equal(out.nextPity.legendaryMisses, i);
    assert.equal(out.nextPity.mythicMisses, i);
    pity = out.nextPity;
  }

  // 10th roll forces Legendary and resets legendaryMisses (mythicMisses keeps climbing)
  const roll10 = rollRarityWithPity('common', pity);
  assert.equal(roll10.rarity, 'legendary');
  assert.equal(roll10.pityTriggered, 'legendary');
  assert.equal(roll10.nextPity.legendaryMisses, 0);
  assert.equal(roll10.nextPity.mythicMisses, 10);
  pity = roll10.nextPity;

  // Continue common misses up to 24 (including 20th triggering Legendary pity again)
  for (let step = 11; step < MYTHIC_PITY_THRESHOLD; step++) {
    const out = rollRarityWithPity('common', pity);
    if (step === 20) {
      assert.equal(out.rarity, 'legendary');
      assert.equal(out.pityTriggered, 'legendary');
      assert.equal(out.nextPity.legendaryMisses, 0);
    } else {
      assert.equal(out.rarity, 'common');
    }
    assert.equal(out.nextPity.mythicMisses, step);
    pity = out.nextPity;
  }

  // 25th roll forces Mythic and resets BOTH counters to 0
  const roll25 = rollRarityWithPity('common', pity);
  assert.equal(roll25.rarity, 'mythic');
  assert.equal(roll25.pityTriggered, 'mythic');
  assert.equal(roll25.nextPity.legendaryMisses, 0);
  assert.equal(roll25.nextPity.mythicMisses, 0);

  // Natural Mythic resets both counters immediately
  const naturalMythic = rollRarityWithPity('mythic', { legendaryMisses: 7, mythicMisses: 18 });
  assert.equal(naturalMythic.rarity, 'mythic');
  assert.equal(naturalMythic.pityTriggered, null);
  assert.deepEqual(naturalMythic.nextPity, { legendaryMisses: 0, mythicMisses: 0 });

  // openArcaneChestWithPity respects pity at 24 misses
  const chestRes = openArcaneChestWithPity(new SeededRandom(77), 15, {
    legendaryMisses: 4,
    mythicMisses: 24,
  });
  assert.equal(chestRes.item.rarity, 'mythic');
  assert.ok(chestRes.item.uniquePowerId);
  assert.equal(chestRes.nextPity.mythicMisses, 0);

  // Statistical Boss 3x target farming verification (boss_ignis -> phoenix_ember, echo_prism)
  const rng = new SeededRandom(998877);
  const counts: Record<string, number> = {};
  const trials = 2000;
  for (let i = 0; i < trials; i++) {
    const power = rollBossTargetUniquePower('boss_ignis', rng);
    counts[power] = (counts[power] ?? 0) + 1;
  }
  const featured = BOSS_TARGET_DROPS.boss_ignis.featuredPowers;
  const featuredSum = (counts[featured[0]] ?? 0) + (counts[featured[1]] ?? 0);
  // Theoretical share: (3 + 3) / (3 + 3 + 6*1) = 6 / 12 = 50% (vs uniform 25%)
  const featuredRate = featuredSum / trials;
  assert.ok(
    featuredRate > 0.44 && featuredRate < 0.56,
    `Boss featured Unique Power rate should be ~50%, got ${(featuredRate * 100).toFixed(1)}%`,
  );
});

// ============================================================================
// TEST 4: Auto-Salvage Safety Rules
// ============================================================================

test('Auto-Salvage respects all safety guards (equipped, locked, Epic+, preferred set, upgrades, level delta) and salvages eligible junk', () => {
  const equippedStaff = createBaseItem({
    uid: 'eq_equipped_staff',
    slot: 'staff',
    rarity: 'epic',
    itemLevel: 15,
    basePower: 80,
    enhanceLevel: 4,
  });

  const config: AutoSalvageConfig = {
    enabled: true,
    maxRarity: 'rare',
    minLevelDelta: 3,
    keepUpgrades: true,
    keepPreferredSets: ['reaction'],
  };

  const baseCtx = {
    equippedBySlot: { staff: equippedStaff },
    equippedUids: new Set([equippedStaff.uid]),
    playerLevel: 15,
    config,
  };

  // Eligible weak old Rare item -> MUST auto-salvage
  const weakJunk = createBaseItem({
    uid: 'eq_junk',
    slot: 'staff',
    rarity: 'rare',
    setId: 'elemental',
    itemLevel: 10,
    basePower: 30,
    locked: false,
  });
  assert.equal(shouldAutoSalvage(weakJunk, baseCtx), true);

  // Guard 1: Locked item -> NEVER salvage
  assert.equal(shouldAutoSalvage({ ...weakJunk, uid: 'eq_locked', locked: true }, baseCtx), false);

  // Guard 2: Equipped item -> NEVER salvage
  assert.equal(shouldAutoSalvage({ ...weakJunk, uid: equippedStaff.uid }, baseCtx), false);

  // Guard 3: Epic / Legendary / Mythic -> NEVER salvage
  assert.equal(shouldAutoSalvage({ ...weakJunk, uid: 'eq_epic', rarity: 'epic' }, baseCtx), false);
  assert.equal(shouldAutoSalvage({ ...weakJunk, uid: 'eq_leg', rarity: 'legendary' }, baseCtx), false);
  assert.equal(shouldAutoSalvage({ ...weakJunk, uid: 'eq_myth', rarity: 'mythic' }, baseCtx), false);

  // Guard 4: Preferred set -> NEVER salvage
  assert.equal(shouldAutoSalvage({ ...weakJunk, uid: 'eq_pref_set', setId: 'reaction' }, baseCtx), false);

  // Guard 5: Stronger than equipped when keepUpgrades = true -> NEVER salvage
  assert.equal(
    shouldAutoSalvage({ ...weakJunk, uid: 'eq_upgrade', basePower: 400, itemLevel: 10 }, baseCtx),
    false,
  );

  // Guard 6: Within minLevelDelta (itemLevel 14 > 15 - 3 = 12) -> NEVER salvage
  assert.equal(shouldAutoSalvage({ ...weakJunk, uid: 'eq_recent', itemLevel: 14 }, baseCtx), false);

  // Batch addItemsWithAutoSalvage converts junk into resources & retains protected items
  const lockedCopy = { ...weakJunk, uid: 'eq_locked_batch', locked: true };
  const epicDrop = { ...weakJunk, uid: 'eq_epic_batch', rarity: 'epic' as const };
  const batch = addItemsWithAutoSalvage(
    [equippedStaff],
    [weakJunk, lockedCopy, epicDrop],
    { staff: equippedStaff.uid },
    15,
    config,
  );
  assert.equal(batch.salvaged.names.length, 1);
  assert.equal(batch.salvaged.names[0], weakJunk.name);
  assert.ok(batch.salvaged.essence > 0);
  assert.ok(batch.salvaged.holyDust >= 1);
  assert.equal(batch.items.length, 3); // equipped + locked + epic
});

// ============================================================================
// TEST 5: Enhancement Milestones (+5/+10/+15), Ascension, Economy Sinks & Idle Dust Cap
// ============================================================================

test('Enhancement +5/+10/+15 milestones boost affixes, Ascension preserves Runes, Economy Sinks & 60% Idle Dust cap work', () => {
  const rng = new SeededRandom(5150);
  let item = createBaseItem({ rarity: 'epic', enhanceLevel: 0, sockets: ['rune_fire'] });
  const initialTotalAffixVal = item.affixes.reduce((s, a) => s + a.value, 0);

  for (let lvl = 1; lvl <= 15; lvl++) {
    item = enhanceEquipment(item, rng);
    assert.equal(item.enhanceLevel, lvl);
  }

  const totalMilestoneBoosts = item.affixes.reduce((s, a) => s + (a.milestoneBoosts ?? 0), 0);
  const finalTotalAffixVal = item.affixes.reduce((s, a) => s + a.value, 0);
  assert.equal(totalMilestoneBoosts, 3, 'Milestones at +5, +10, and +15 must trigger exactly 3 boosts');
  assert.ok(finalTotalAffixVal > initialTotalAffixVal, 'Affix values must increase after milestone boosts');

  // Ascending Epic -> Legendary -> Mythic preserves already-socketed Rune & expands to 2 sockets & adds Unique Power
  const ascendedLeg = ascendEquipmentRarity(item, rng);
  assert.equal(ascendedLeg.rarity, 'legendary');
  assert.equal(ascendedLeg.sockets?.length, 2);
  assert.equal(ascendedLeg.sockets?.[0], 'rune_fire');
  const ascendedMyth = ascendEquipmentRarity(ascendedLeg, rng);
  assert.equal(ascendedMyth.rarity, 'mythic');
  assert.ok(ascendedMyth.uniquePowerId);
  assert.equal(ascendedMyth.sockets?.[0], 'rune_fire');

  // Crystal Transmutation (3 -> 2 + 80 Essence)
  const mats: Record<ElementId, number> = {
    fire: 5,
    water: 1,
    ice: 0,
    lightning: 0,
    wind: 0,
    earth: 0,
    nature: 0,
    light: 0,
    dark: 0,
  };
  assert.equal(transmuteMaterials(mats, 500, 'fire', 'fire'), null);
  assert.equal(transmuteMaterials(mats, TRANSMUTE_ESSENCE_COST - 1, 'fire', 'water'), null);
  const transmuted = transmuteMaterials(mats, 200, 'fire', 'water');
  assert.ok(transmuted);
  assert.equal(transmuted.materials.fire, 5 - TRANSMUTE_CRYSTAL_IN);
  assert.equal(transmuted.materials.water, 1 + TRANSMUTE_CRYSTAL_OUT);
  assert.equal(transmuted.essence, 200 - TRANSMUTE_ESSENCE_COST);

  // Rune Crafting (Elemental & Tactical)
  const craftedElem = craftRune({ ...mats, fire: RUNE_CRAFT_CRYSTALS }, RUNE_CRAFT_ESSENCE, 0, 'rune_fire');
  assert.ok(craftedElem);
  assert.equal(craftedElem.materials.fire, 0);
  assert.equal(craftedElem.essence, 0);

  const craftedTact = craftRune(mats, TACTICAL_RUNE_ESSENCE_COST, TACTICAL_RUNE_DUST_COST, 'rune_breaker');
  assert.ok(craftedTact);
  assert.equal(craftedTact.holyDust, 0);
  assert.equal(craftedTact.essence, 0);

  // Offline Calculator 60% Holy Dust cap verification
  const save = createInitialSave(1_700_000_000_000, 'fire');
  save.inventory.relics = {}; // zero offlineBonus
  save.idle.activity = 'expedition';
  save.idle.lastLogoutAt = 1_700_000_000_000;
  const elapsedSec = 110 * 10; // exactly 10 expedition cycles (dustPerCycle = 2.0)
  const report = calculateOfflineRewards(save, save.idle.lastLogoutAt + elapsedSec * 1000);
  assert.ok(report);
  assert.equal(report.cyclesCompleted, 10);
  assert.equal(report.holyDust, Math.round(10 * 2.0 * IDLE_HOLY_DUST_EFFICIENCY)); // 12 instead of 20

  // Save migration & integrity validation for Doc 02 fields
  const freshSave = createInitialSave(1_700_000_000_000, 'fire');
  assert.equal(findSaveIntegrityError(freshSave), null);
  const legacySave = structuredClone(freshSave) as unknown as Record<string, unknown>;
  delete (legacySave.progression as Record<string, unknown>).pityCounters;
  delete (legacySave.inventory as Record<string, unknown>).runes;
  delete (legacySave.settings as Record<string, unknown>).autoSalvage;
  const migrated = migrateSaveGame(legacySave as unknown as SaveGame);
  assert.ok(migrated);
  assert.equal(findSaveIntegrityError(migrated), null);
  assert.deepEqual(migrated.progression.pityCounters, { legendaryMisses: 0, mythicMisses: 0 });
  assert.ok(migrated.settings.autoSalvage);
});

// ============================================================================
// TEST 6: Live Combat Unique Powers (All 8 + Deduplication + Anti-Loop ICD + Penetration)
// ============================================================================

test('Unique Power deduplication (elemental_converter) and Element Penetration math work cleanly', () => {
  const save = createInitialSave(1_700_000_000_000, 'fire');
  save.magic.equippedAspects = {};
  const mythicCore = createBaseItem({
    uid: 'eq_myth_conv',
    slot: 'core',
    rarity: 'mythic',
    elementBias: 'fire',
    uniquePowerId: 'elemental_converter',
    affixes: [],
    sockets: [],
  });
  save.inventory.items = [mythicCore];
  save.inventory.equipped = { staff: null, robe: null, ring: null, core: mythicCore.uid };
  // Equip BOTH Mythic Core (elemental_converter) AND Prism Heart Relic (also elemental_converter)
  save.inventory.relics = { relic_prism_heart: 1 };

  const statsBoth = computePlayerStats(save);
  assert.deepEqual(statsBoth.activeUniquePowers, ['elemental_converter']);

  // Compare against only having the Mythic Core (without the Relic) — conversion must be IDENTICAL (deduplicated)
  const saveSingle = structuredClone(save);
  saveSingle.inventory.relics = {};
  const statsSingle = computePlayerStats(saveSingle);
  assert.ok(
    Math.abs(statsBoth.elementDamage.water - statsSingle.elementDamage.water) < 1e-6,
    'Duplicate elemental_converter sources must NOT double-convert',
  );
  // Water should receive 50% of Fire's elementDamage bonus (since aspects are cleared)
  assert.ok(
    Math.abs(statsSingle.elementDamage.water - statsSingle.elementDamage.fire * 0.5) < 1e-6,
    `Expected water=${statsSingle.elementDamage.fire * 0.5}, got ${statsSingle.elementDamage.water}`,
  );

  // Element Penetration increases resolved damage against resistant enemies
  const statsNoPen = { ...statsSingle, critRate: 0, elementPenetration: { ...statsSingle.elementPenetration!, fire: 0 } };
  const statsWithPen = { ...statsSingle, critRate: 0, elementPenetration: { ...statsSingle.elementPenetration!, fire: 0.24 } };
  const dmgNoPen = resolveDamage({
    baseDamage: 100,
    spellElement: 'fire',
    masteryLevel: 1,
    masteryBonusPerLevel: 0.08,
    stats: statsNoPen,
    targetDef: 40,
    targetArmorShred: 0,
    targetResistances: { fire: 0.4 },
    targetElement: 'fire',
    targetHpRatio: 1,
    reaction: null,
    rng: new SeededRandom(1),
  });
  const dmgWithPen = resolveDamage({
    baseDamage: 100,
    spellElement: 'fire',
    masteryLevel: 1,
    masteryBonusPerLevel: 0.08,
    stats: statsWithPen,
    targetDef: 40,
    targetArmorShred: 0,
    targetResistances: { fire: 0.4 },
    targetElement: 'fire',
    targetHpRatio: 1,
    reaction: null,
    rng: new SeededRandom(1),
  });
  assert.ok(dmgWithPen.finalDamage > dmgNoPen.finalDamage, 'Element penetration must increase damage vs resistant target');
});

test('Live Combat Unique Powers (echo_prism, gravity_heart, conduit_weave, tri_catalyst, shatter_crown, phoenix_ember, thunder_stride) trigger with ICD & zero recursion', () => {
  const save = createInitialSave(1_700_000_000_000, 'fire');
  save.player.level = 30;
  const baseStats = computePlayerStats(save);
  const fullPowerStats = {
    ...baseStats,
    maxHp: 5000,
    maxMana: 800,
    manaRegen: 80,
    spellPower: 420,
    critRate: 1.0, // force crits for shatter_crown test
    castSpeed: 2.0,
  };

  const sim = new CombatSimulation({
    mode: 'boss',
    areaId: 'chaos_rift',
    bossId: 'boss_chaos_prime',
    seed: 202602,
    playerStats: {
      ...fullPowerStats,
      activeUniquePowers: [
        'echo_prism',
        'conduit_weave',
        'tri_catalyst',
        'elemental_converter',
        'shatter_crown',
        'phoenix_ember',
        'thunder_stride',
        'gravity_heart',
      ],
    },
    equippedSpellIds: ['fire_basic', 'water_basic', 'lightning_basic', 'water_env_spring', 'water_cc_prison'],
    spellMastery: {},
    autoEnabled: false,
    strategy: 'reaction_first',
    playerLevel: 30,
  });

  // 1) Echo Prism: 3 casts -> exactly 1 echo proc (strictly non-recursive)
  sim.bossX = 0;
  sim.bossZ = -3;
  sim.playerX = 0;
  sim.playerZ = 3;
  for (let i = 0; i < 3; i++) {
    sim.bossHp = sim.bossMaxHp;
    sim.spellCooldowns['fire_basic'] = 0;
    sim.playerCasting = null;
    assert.equal(sim.tryStartCast(0), true);
    for (let f = 0; f < 16; f++) sim.step(0.05);
  }
  assert.equal(
    sim.uniqueProcsTriggered.echo_prism,
    1,
    'Echo Prism must trigger exactly once after 3 casts (no infinite loop)',
  );

  // 2) Gravity Heart + Conduit Weave: water_env_spring spawns larger/longer friendly field, standing inside accelerates control CD by 1.25x
  sim.bossHp = sim.bossMaxHp;
  sim.spellCooldowns['water_env_spring'] = 0;
  sim.playerCasting = null;
  assert.equal(sim.tryStartCast(3), true); // casts water_env_spring (spring friendly field)
  for (let f = 0; f < 20; f++) sim.step(0.05);
  const spawnedField = sim.hazards.find((h) => h.isPlayerOwned && h.fieldKind === 'spring');
  assert.ok(spawnedField, 'Friendly environmental field must spawn');
  // Base spring radius is 4.2 -> * 1.25 = 5.25; base duration 7.0 -> +2.0 = 9.0
  assert.ok(
    spawnedField.radius >= 5.0,
    `Gravity Heart must increase field radius by +25% (got ${spawnedField.radius})`,
  );
  assert.ok(
    spawnedField.maxDuration >= 8.9,
    `Gravity Heart must add +2.0s field duration (got ${spawnedField.maxDuration})`,
  );

  // Place player inside friendly field and check control skill CD acceleration
  sim.playerX = spawnedField.x;
  sim.playerZ = spawnedField.z;
  sim.step(0.05); // update fieldInsideFriendly
  sim.spellCooldowns['water_cc_prison'] = 10.0;
  for (let f = 0; f < 20; f++) sim.step(0.05); // 1.0s elapsed
  // Without Conduit Weave CD would be 9.0; with +25% tick rate it should be ~8.75
  assert.ok(
    sim.spellCooldowns['water_cc_prison'] < 8.85,
    `Conduit Weave must accelerate control/support CD inside friendly field (got ${sim.spellCooldowns['water_cc_prison']})`,
  );

  // 3) Shatter Crown: Crit vs stunned boss procs AoE explosion
  sim.bossHp = sim.bossMaxHp;
  sim.bossStunned = 4.0;
  sim.spellCooldowns['fire_basic'] = 0;
  sim.playerCasting = null;
  assert.equal(sim.tryStartCast(0), true);
  for (let f = 0; f < 20; f++) sim.step(0.05);
  assert.ok((sim.uniqueProcsTriggered.shatter_crown ?? 0) >= 1, 'Shatter Crown must proc on Crit vs stunned boss');

  // 4) Tri-Catalyst: Triggering a Tri-Elemental Reaction (Fire + Wind + Lightning) refunds Mana & reduces dodge CD
  sim.bossHp = sim.bossMaxHp;
  sim.bossAuras = [
    { element: 'fire', stacks: 1, remaining: 8, maxDuration: 8 },
    { element: 'wind', stacks: 1, remaining: 8, maxDuration: 8 },
  ];
  sim.bossIcd = 0;
  sim.playerDodgeCooldown = 3.0;
  sim.playerMana = 400;
  sim.spellCooldowns['lightning_basic'] = 0;
  sim.playerCasting = null;
  assert.equal(sim.tryStartCast(2), true); // lightning hits fire+water -> Tri-Reaction
  for (let f = 0; f < 20; f++) sim.step(0.05);
  assert.ok((sim.uniqueProcsTriggered.tri_catalyst ?? 0) >= 1, 'Tri-Catalyst must proc on Tri-Elemental Reaction');
  assert.ok(
    sim.playerDodgeCooldown < 1.5,
    `Tri-Catalyst must reduce Dodge CD by 2.0s (got ${sim.playerDodgeCooldown})`,
  );

  // 5) Phoenix Ember: Breaking player shield triggers shockwave + 20% cast speed buff (12s ICD)
  sim.bossStunned = 0;
  sim.playerShield = 50;
  sim.playerInvuln = 0;
  sim.hazards = [];
  sim.bossTelegraph = {
    id: 'tg_phoenix_test',
    type: 'circle',
    x: sim.playerX,
    z: sim.playerZ,
    radius: 3.5,
    elapsed: 0.96,
    duration: 1.0,
    damage: 140,
    element: 'fire',
    label: 'Test Impact',
    interruptible: false,
  };
  sim.step(0.05);
  assert.equal(sim.uniqueProcsTriggered.phoenix_ember, 1, 'Phoenix Ember must proc when shield breaks');
  assert.ok(
    sim.playerBuffs.some((b) => b.id === 'unique_phoenix_ember'),
    'Phoenix Ember cast speed buff must be active',
  );

  // 6) Thunder Stride: Perfect Dodge triggers lightning strike on boss
  sim.playerDodgeCooldown = 0;
  sim.playerInvuln = 0;
  sim.bossTelegraph = {
    id: 'tg_thunder_test',
    type: 'circle',
    x: sim.playerX,
    z: sim.playerZ,
    radius: 3.5,
    elapsed: 0.78,
    duration: 1.0,
    damage: 120,
    element: 'lightning',
    label: 'Test Strike',
    interruptible: false,
  };
  sim.step(0.05, { dodgeJustPressed: true, moveX: 1, moveZ: 0 });
  assert.equal(sim.perfectDodgeCount, 1, 'Timed dodge inside imminent telegraph must register Perfect Dodge');
  assert.equal(sim.uniqueProcsTriggered.thunder_stride, 1, 'Thunder Stride must proc on Perfect Dodge');
});
