import assert from 'node:assert/strict';
import test from 'node:test';
import { ASPECTS } from '../content/aspects';
import { getFamiliarStats, SPELL_RANK_ORDER, SPELL_RANKS } from '../content/progressionUpgrades';
import { SPELL_MAP } from '../content/spells';
import { SupportRuneId } from '../core/types';
import { createInitialSave, exportSaveToJson, migrateSaveGame, parseImportedSave } from '../persistence/saveManager';
import { computePlayerStats } from '../sim/characterStats';
import { CombatSimulation, TrainingDummyKind } from '../sim/combatSim';
import { applyProgressionToSpell, applySpellRank, CombatProgression, getCombatProgression, getSpellMasteryAfterUse, getSpellTraining, updateProgression } from '../sim/progression';
import { evaluateSpellLearn } from '../sim/talentTree';

function makeCombat(spells: string[], build: Partial<CombatProgression> = {}, seed = 19, trainingDummy?: TrainingDummyKind) {
  const save = createInitialSave(1700000000000);
  save.player.level = 25;
  save.magic.equippedAspects = {};
  const sim = new CombatSimulation({
    mode: 'boss', areaId: 'origin_plains', bossId: 'boss_aetherion', playerLevel: save.player.level, seed,
    playerStats: { ...computePlayerStats(save), maxHp: 4000, maxMana: 500, manaRegen: 0, spellPower: 200, critRate: 0 },
    equippedSpellIds: spells, spellMastery: save.magic.spellMastery, strategy: 'reaction_first',
    autoEnabled: false, reducedEffects: true,
    trainingDummy,
    progression: { ...getCombatProgression(save), familiar: { enabled: false, element: 'fire', level: 1 }, ...build },
  });
  sim.bossHp = sim.bossMaxHp = 50_000;
  return sim;
}

function cast(sim: CombatSimulation, slot = 0, omega = false) {
  assert.equal(sim.tryStartCast(slot, omega), true);
  for (let i = 0; i < 75 && sim.playerCasting; i++) sim.step(0.02);
  assert.equal(sim.playerCasting, null);
}

function stepFor(sim: CombatSimulation, seconds: number) {
  for (let i = 0; i < Math.ceil(seconds / 0.05); i++) sim.step(0.05);
}

const neutralModifiers = { counter: false, momentum: false, iceControl: false, earthBreak: false };

test('Spell mastery is banked before level 7 and completed casts are drained once', () => {
  const spellId = 'fire_basic';
  const save = createInitialSave(1700000000000);
  const action = { kind: 'spell_mastery', spellId } as const;
  const sim = makeCombat([spellId]);
  cast(sim);
  const spellUses = sim.drainSpellUses();
  assert.deepEqual(spellUses, { [spellId]: 1 });
  assert.deepEqual(sim.drainSpellUses(), {});

  save.player.essence = 10_000;
  save.magic.spellMastery = getSpellMasteryAfterUse(save, 6, { ...spellUses, [spellId]: 25 });
  assert.deepEqual(save.magic.spellMastery[spellId], { level: 1, exp: 300 });
  assert.equal(updateProgression(save, action), save);

  save.player.level = 7;
  assert.deepEqual(getSpellTraining(save, spellId)?.mastery, { level: 3, exp: 0 });
  const upgraded = updateProgression(save, action);
  assert.equal(upgraded.player.essence, 9460);
  assert.deepEqual(upgraded.magic.spellMastery[spellId], { level: 4, exp: 0 });
  assert.deepEqual(getSpellMasteryAfterUse(upgraded, 7, sim.drainSpellUses())[spellId], { level: 4, exp: 0 });
  assert.equal(updateProgression(upgraded, { ...action, spellId: 'dark_sup' }), upgraded);
});

test('Spell breakthroughs advance one rank at a time and atomically spend exact costs', () => {
  const spellId = 'fire_basic';
  let save = createInitialSave(1700000000000);
  assert.equal(getSpellTraining(save, spellId)?.rank, 'common');
  const action = { kind: 'spell_breakthrough', spellId } as const;
  for (const rank of SPELL_RANK_ORDER.slice(1)) {
    const cost = SPELL_RANKS[rank];
    save.player.level = cost.playerLevel - 1;
    save.player.essence = cost.essence;
    save.player.astralShards = cost.shards;
    save.inventory.materials.fire = cost.crystals;
    save.inventory.breakthroughCores!.fire = cost.cores;
    save.magic.spellMastery[spellId] = { level: cost.masteryLevel, exp: 0 };
    assert.equal(updateProgression(save, action), save);
    save.player.level += 1;
    save.magic.spellMastery[spellId].level -= 1;
    assert.equal(updateProgression(save, action), save);
    save.magic.spellMastery[spellId].level += 1;
    save.inventory.materials.fire -= 1;
    assert.equal(updateProgression(save, action), save);
    save.inventory.materials.fire += 1;

    const ranked = updateProgression(save, action);
    assert.equal(getSpellTraining(ranked, spellId)?.rank, rank);
    assert.equal(ranked.player.essence, 0);
    assert.equal(ranked.player.astralShards, 0);
    assert.equal(ranked.inventory.materials.fire, 0);
    assert.equal(ranked.inventory.breakthroughCores?.fire, 0);
    assert.equal(getSpellTraining(ranked, 'water_basic')?.rank, 'common');
    save = ranked;
  }
  assert.equal(getSpellTraining(save, spellId)?.nextRank, undefined);
  assert.equal(updateProgression(save, action), save);
  const restored = parseImportedSave(exportSaveToJson(save));
  assert.equal(restored.save?.magic.spellRanks?.[spellId], 'mythic');
  assert.deepEqual(restored.save?.magic.spellMastery[spellId], { level: 18, exp: 0 });
  assert.equal(parseImportedSave(JSON.stringify({ ...save, magic: { ...save.magic, spellRanks: { [spellId]: 'bad_rank' } } })).save, null);
});

test('Rank affects live cast damage and scales support without changing casting costs', () => {
  const spellId = 'fire_basic';
  const plain = makeCombat([spellId], {}, 19, 'normal');
  const ranked = makeCombat([spellId], { spellRanks: { [spellId]: 'mythic' } }, 19, 'normal');
  cast(plain);
  cast(ranked);
  assert.ok(ranked.totalDamageDealt > plain.totalDamageDealt);
  assert.equal(ranked.playerMana, plain.playerMana);
  assert.equal(ranked.spellCooldowns[spellId], plain.spellCooldowns[spellId]);

  const spring = SPELL_MAP.water_env_spring;
  assert.equal(applySpellRank(spring), spring);
  const enhanced = applySpellRank(spring, 'mythic');
  assert.equal(enhanced.fieldConfig?.healPerSec, spring.fieldConfig!.healPerSec! * 1.2);
  assert.equal(enhanced.fieldConfig?.duration, spring.fieldConfig!.duration * 1.1);
  assert.equal(enhanced.manaCost, spring.manaCost);
});

test('Save v4 migrates progression defaults and validates each slot, branch and familiar', () => {
  const oldSave = createInitialSave(1700000000000, 'water');
  delete oldSave.player.familiar;
  delete oldSave.player.ascension;
  delete oldSave.magic.slotRunes;
  delete oldSave.magic.spellEvolutions;
  const migrated = migrateSaveGame(oldSave);
  assert.equal(migrated.metadata.saveVersion, 4);
  assert.deepEqual(migrated.player.familiar, { element: 'water', level: 1, enabled: true });
  assert.deepEqual(migrated.magic.slotRunes, [null, null, null, null, null]);

  const edited = { ...migrated, player: { ...migrated.player, level: 15, ascension: 'runemaster' as const,
    familiar: { level: 42, element: 'light' as const, enabled: false } } };
  edited.magic.spellMastery.water_basic.level = 3;
  edited.magic.spellEvolutions = { water_basic: 'a', fire_basic: 'b' };
  edited.magic.slotRunes = ['rune_multishot', 'bogus' as SupportRuneId, null, null, 'rune_echo', 'rune_siphon'];
  const restored = migrateSaveGame(edited);
  assert.equal(restored.player.ascension, 'runemaster');
  assert.deepEqual(restored.player.familiar, { element: 'light', level: 10, enabled: false });
  assert.deepEqual(restored.magic.spellEvolutions, { water_basic: 'a' });
  assert.deepEqual(restored.magic.slotRunes, ['rune_multishot', null, null, null, 'rune_echo']);
});

test('Progression actions respect level, mastery and atomic familiar cost', () => {
  let save = createInitialSave(1700000000000, 'fire');
  assert.equal(updateProgression(save, { kind: 'ascension', id: 'battlemage' }), save);
  assert.equal(updateProgression(save, { kind: 'rune', slot: 4, id: 'rune_pierce' }), save);
  assert.equal(updateProgression(save, { kind: 'evolution', spellId: 'fire_basic', branch: 'a' }), save);
  assert.equal(updateProgression(save, { kind: 'familiar_upgrade' }), save);

  save.player.level = 15;
  save.player.essence = 500;
  save.magic.spellMastery.fire_basic.level = 3;
  save = updateProgression(save, { kind: 'ascension', id: 'battlemage' });
  save = updateProgression(save, { kind: 'rune', slot: 4, id: 'rune_pierce' });
  save = updateProgression(save, { kind: 'evolution', spellId: 'fire_basic', branch: 'a' });
  save = updateProgression(save, { kind: 'familiar_element', element: 'dark' });
  assert.equal(updateProgression(save, { kind: 'familiar_upgrade' }), save);
  save.inventory.materials.dark = 3;
  save = updateProgression(save, { kind: 'familiar_upgrade' });
  assert.equal(save.player.essence, 180);
  assert.equal(save.inventory.materials.dark, 0);
  assert.deepEqual(save.player.familiar, { element: 'dark', level: 2, enabled: true });
  const combat = getCombatProgression(save);
  assert.equal(combat.ascension, 'battlemage');
  assert.equal(combat.slotRunes[4], 'rune_pierce');
  assert.equal(combat.spellEvolutions.fire_basic, 'a');
  assert.equal(getFamiliarStats(1).attackInterval, 3.4);
  assert.equal(getFamiliarStats(1).powerRatio, 0.35);
  assert.equal(getFamiliarStats(10).attackInterval, 1.9);
  assert.equal(getFamiliarStats(10).powerRatio, 0.9);
});

test('spell milestones grant one valid choice each and persist the active loadout', () => {
  let save = createInitialSave(1700000000000);
  delete save.magic.milestoneSpells;
  save = migrateSaveGame(save);
  const first = { kind: 'milestone_spell', level: 6, spellId: 'water_env_spring' } as const;
  const second = { kind: 'milestone_spell', level: 10, spellId: 'earth_cc_quake' } as const;
  save.player.level = 5;
  assert.equal(updateProgression(save, first), save);
  save.player.level = 6;
  assert.equal(evaluateSpellLearn(save, first.spellId)?.missingLevel, true);
  assert.equal(updateProgression(save, second), save);
  assert.equal(updateProgression(save, { ...first, spellId: 'dark_mid' }), save);

  const chosen = updateProgression(save, first);
  assert.equal(chosen.player.essence, save.player.essence);
  assert.ok(!save.magic.learnedSpells.includes(first.spellId));
  assert.ok(chosen.magic.learnedSpells.includes(first.spellId));
  assert.deepEqual(chosen.magic.spellMastery[first.spellId], { level: 1, exp: 0 });
  assert.equal(chosen.magic.equippedSpells[3], first.spellId);
  assert.equal(chosen.player.savedBuilds[0].equippedSpells[3], first.spellId);
  assert.equal(updateProgression(chosen, { ...first, spellId: 'ice_mid' }), chosen);

  chosen.player.level = 10;
  assert.equal(evaluateSpellLearn(chosen, second.spellId)?.missingLevel, true);
  const restored = migrateSaveGame(updateProgression(chosen, second));
  assert.deepEqual(restored.magic.milestoneSpells, { 6: first.spellId, 10: second.spellId });
  assert.equal(restored.magic.equippedSpells[4], second.spellId);
  assert.equal(updateProgression(restored, second), restored);
});

test('All 27 aspects map to distinct runtime behavior IDs with descriptions', () => {
  assert.equal(ASPECTS.length, 27);
  assert.equal(new Set(ASPECTS.map((aspect) => aspect.behaviorId)).size, 27);
  for (const aspect of ASPECTS) {
    const save = createInitialSave(1700000000000);
    save.magic.equippedAspects = { [aspect.element]: aspect.id };
    assert.deepEqual(getCombatProgression(save).behaviors, [aspect.behaviorId]);
    assert.ok(aspect.behaviorText);
  }
});

test('Runes and evolution compose mana, damage, cooldown, mark, duration and area without mutating the base spell', () => {
  const base = SPELL_MAP.fire_env_lava;
  const expanded = applyProgressionToSpell(base, 'rune_expand', 'b', neutralModifiers);
  assert.equal(expanded.manaCost, base.manaCost * 1.1);
  assert.equal(expanded.cooldown, base.cooldown * 0.85);
  assert.equal(expanded.fieldConfig?.radius, base.fieldConfig!.radius * (1.3 * 1.25));
  assert.equal(expanded.fieldConfig?.duration, base.fieldConfig!.duration * (1.25 * 1.25));
  assert.equal(expanded.elementalApplication, base.elementalApplication + 1);

  const fire = SPELL_MAP.fire_basic;
  const multi = applyProgressionToSpell(fire, 'rune_multishot', 'a', neutralModifiers);
  assert.equal(multi.baseDamage, fire.baseDamage * (1.24 * 1.22));
  assert.equal(multi.projectileCount, fire.projectileCount + 1);
  assert.equal(multi.breakPower, fire.breakPower * 1.25);
  const pierce = applyProgressionToSpell(fire, 'rune_pierce', 'a', neutralModifiers);
  assert.equal(pierce.breakPower, fire.breakPower * 1.25 * 1.3);
  assert.equal(applyProgressionToSpell(fire, 'rune_echo', undefined, neutralModifiers).cooldown, fire.cooldown + 0.6);
  assert.equal(applyProgressionToSpell(fire, 'rune_siphon', undefined, neutralModifiers).baseDamage, fire.baseDamage * 0.92);
  assert.equal(fire.projectileCount, 1);
});

test('duplicate spell slots show their own rune-adjusted mana cost and pay it on cast', () => {
  const slotRunes = ['rune_multishot', null, null, null, null] satisfies (SupportRuneId | null)[];
  const build = { slotRunes };
  const config = ['fire_basic', 'fire_basic'];
  const withRune = makeCombat(config, build);
  const noRune = makeCombat(config, build);
  const [first, second] = withRune.getSnapshot().spellSlotManaCosts ?? [];
  assert.ok(first > second);
  const firstMana = withRune.playerMana;
  const secondMana = noRune.playerMana;
  assert.equal(withRune.tryStartCast(0), true);
  assert.equal(noRune.tryStartCast(1), true);
  assert.equal(firstMana - withRune.playerMana, first);
  assert.equal(secondMana - noRune.playerMana, second);
});

test('Multishot splits the live attack and Siphon refunds resources on a valid hit', () => {
  const base = makeCombat(['fire_basic']);
  const multi = makeCombat(['fire_basic'], { slotRunes: ['rune_multishot'] });
  const siphon = makeCombat(['fire_basic'], { slotRunes: ['rune_siphon'] });
  const pierce = makeCombat(['fire_basic'], { slotRunes: ['rune_pierce'] });
  siphon.playerHp -= 300;
  siphon.playerMana -= 100;
  const cost = siphon.getSnapshot().spellSlotManaCosts![0];
  cast(base);
  cast(multi);
  cast(siphon);
  cast(pierce);
  assert.equal(multi.getSnapshot().bossHitSequence, 2);
  assert.ok(multi.totalDamageDealt >= base.totalDamageDealt * 1.2);
  assert.ok(multi.drainVfxEvents().some((event) => event.additionalProjectile));
  assert.ok(multi.playerMana < base.playerMana);
  assert.equal(siphon.playerMana, 400 - cost + 8);
  assert.equal(siphon.playerHp, 3820);
  assert.ok(siphon.totalDamageDealt < base.totalDamageDealt);
  assert.ok(pierce.totalDamageDealt > base.totalDamageDealt);
  assert.ok(pierce.bossPosture.posture < base.bossPosture.posture);
});

test('Rune Counter arms from a live perfect dodge and remains free when combined with Omega', () => {
  const sim = makeCombat(['wind_basic', 'fire_basic'], { slotRunes: [null, 'rune_counter'],
    ascension: 'battlemage', behaviors: ['wind_dodge_cdr'] });
  sim.spellCooldowns.wind_basic = 3;
  sim.bossTelegraph = { id: 'test_timed_dodge', type: 'circle', x: sim.playerX, z: sim.playerZ,
    radius: 2, elapsed: 0.9, duration: 1, damage: 200, element: 'light', label: 'Dodge', interruptible: true };
  sim.step(0.05, { moveX: 1, moveZ: 0, dodgeJustPressed: true });
  assert.equal(sim.perfectDodgeCount, 1);
  assert.ok(sim.spellCooldowns.wind_basic < 1.6);
  assert.ok(sim.playerBuffs.some((buff) => buff.critRateBonus === 0.25));
  assert.equal(sim.getSnapshot().spellSlotManaCosts?.[1], 0);
  const mana = sim.playerMana;
  cast(sim, 1, true);
  assert.equal(sim.playerMana, mana);
  assert.ok((sim.getSnapshot().spellSlotManaCosts?.[1] ?? 0) > 0);
});

test('Resonance retains the primer and reduces cooldown after a dual reaction', () => {
  const base = makeCombat(['water_basic', 'fire_basic']);
  const savant = makeCombat(['water_basic', 'fire_basic'], { ascension: 'resonance_savant', behaviors: ['water_reaction_cdr'] });
  for (const sim of [base, savant]) { cast(sim); cast(sim, 1); }
  assert.equal(savant.reactionsTriggered, 1);
  assert.ok(savant.totalDamageDealt > base.totalDamageDealt);
  assert.equal(savant.bossAuras.find((aura) => aura.element === 'water')?.stacks, 1);
  assert.ok(base.spellCooldowns.water_basic - savant.spellCooldowns.water_basic >= 0.4);
});

test('Runemaster scales deployed field and restores Mana while the player stays inside', () => {
  const base = makeCombat(['water_env_spring']);
  const rune = makeCombat(['water_env_spring'], { ascension: 'runemaster' });
  for (const sim of [base, rune]) { sim.playerMana = 200; cast(sim); stepFor(sim, 0.8); }
  const baseField = base.getSnapshot().hazards.find((field) => field.fieldKind === 'spring')!;
  const runeField = rune.getSnapshot().hazards.find((field) => field.fieldKind === 'spring')!;
  assert.equal(runeField.radius, baseField.radius * 1.25);
  assert.equal(runeField.maxDuration, baseField.maxDuration * 1.25);
  assert.ok(rune.playerMana - base.playerMana > 3);
});

test('Familiar primes and triggers reactions on the same seeded cadence with a separate damage source', () => {
  const build = { familiar: { element: 'water' as const, enabled: true, level: 10 } };
  const first = makeCombat(['fire_basic'], build, 19, 'normal');
  const second = makeCombat(['fire_basic'], build, 19, 'normal');
  for (const sim of [first, second]) {
    cast(sim);
    stepFor(sim, 1.9);
    assert.ok(sim.drainVfxEvents().some((event) => event.type === 'familiar_bolt'));
    assert.ok((sim.getSnapshot().damageBreakdown?.familiar ?? 0) > 0);
    assert.equal(sim.reactionsTriggered, 1);
    assert.equal(sim.getSnapshot().familiarPos?.element, 'water');
  }
  assert.equal(first.totalDamageDealt, second.totalDamageDealt);
  assert.equal(first.playerMana, second.playerMana);
});

test('Elemental aspects run in combat through damage, healing, movement, and expiring poison', () => {
  const burn = makeCombat(['fire_basic'], { behaviors: ['fire_burn_detonate'] });
  for (let i = 0; i < 4; i++) {
    burn.spellCooldowns.fire_basic = 0;
    cast(burn);
  }
  assert.ok(burn.drainVfxEvents().some((event) => event.label === 'TRO TÀN BẤT DIỆT' && event.damage === 280));

  const water = makeCombat(['water_basic'], { behaviors: ['water_cast_heal'] });
  const base = makeCombat(['water_basic']);
  for (const sim of [water, base]) { sim.playerHp = 2000; cast(sim); }
  assert.equal(water.playerHp - base.playerHp, 160);

  const movement = makeCombat(['fire_basic'], { behaviors: ['fire_dodge_trail', 'wind_momentum_dmg'] });
  movement.step(0.05, { moveX: 1, moveZ: 0, dodgeJustPressed: true });
  assert.ok(movement.getSnapshot().hazards.some((field) => field.isPlayerOwned && field.hazardKind === 'molten_trail'));

  const nature = makeCombat(['nature_basic'], { behaviors: ['nature_poison_burst', 'nature_first_root'] });
  for (let i = 0; i < 3; i++) {
    nature.spellCooldowns.nature_basic = 0;
    cast(nature);
  }
  assert.equal(nature.bossDots.find((dot) => dot.sporeStacks)?.sporeStacks, 3);
  assert.ok(nature.bossRootTimer > 0 && nature.bossRootTimer < 1.5);
  stepFor(nature, 4.25);
  assert.ok(nature.drainVfxEvents().some((event) => event.label === 'BÀO TỬ KÍCH NỔ' && event.damage === 240));
});

test('Contextual Ice, Light, Earth and Dark aspects alter the actual enemy damage and posture', () => {
  const compare = (spell: string, behavior: NonNullable<CombatProgression['behaviors'][number]>,
    setup: (sim: CombatSimulation) => void = () => {}) => {
    const baseline = makeCombat([spell]);
    const aspect = makeCombat([spell], { behaviors: [behavior] });
    for (const sim of [baseline, aspect]) { setup(sim); cast(sim); }
    return { baseline, aspect };
  };
  const ice = compare('ice_basic', 'ice_shatter_bonus', (sim) => { sim.bossSlowTimer = 2; });
  assert.ok(ice.aspect.totalDamageDealt > ice.baseline.totalDamageDealt * 1.28);
  const light = compare('light_basic', 'light_stagger_smite');
  assert.ok(light.aspect.totalDamageDealt > light.baseline.totalDamageDealt * 1.23);
  const earth = compare('earth_basic', 'earth_stagger_crush');
  assert.ok(earth.aspect.bossPosture.posture < earth.baseline.bossPosture.posture);
  const dark = compare('dark_basic', 'dark_execute_reap', (sim) => {
    sim.bossPhaseIndex = 1;
    sim.bossHp = sim.bossMaxHp * 0.3;
  });
  assert.ok(dark.aspect.totalDamageDealt > dark.baseline.totalDamageDealt * 1.33);
});

test('Lightning, Wind and Light aspects add temporary cast, movement and resource benefits', () => {
  const lightning = makeCombat(['lightning_basic'], { behaviors: ['lightning_triple_haste'] });
  for (let i = 0; i < 3; i++) {
    lightning.spellCooldowns.lightning_basic = 0;
    cast(lightning);
  }
  assert.ok(lightning.playerBuffs.some((buff) => buff.castSpeedBonus === 0.25 && buff.maxDuration === 4));

  const baseline = makeCombat(['fire_basic']);
  const wind = makeCombat(['fire_basic'], { behaviors: ['wind_momentum_dmg'] });
  for (const sim of [baseline, wind]) {
    for (let i = 0; i < 26; i++) sim.step(0.05, { moveX: 1, moveZ: 0 });
    cast(sim);
  }
  assert.ok(wind.playerX > baseline.playerX);
  assert.ok(wind.totalDamageDealt > baseline.totalDamageDealt * 1.1);

  const baseLight = makeCombat(['light_basic']);
  const boostedLight = makeCombat(['light_basic'], { behaviors: ['light_heal_power', 'light_ult_hymn'] });
  cast(baseLight);
  cast(boostedLight);
  assert.ok(boostedLight.playerBuffs.some((buff) => buff.spellPowerBonus === 0.15 && buff.maxDuration === 4));
  assert.equal(boostedLight.playerUltimate - baseLight.playerUltimate, 8);
});

test('Shield thorns targets the attacker, while Dark curse lowers the marked attacker damage', () => {
  const attack = (sim: CombatSimulation) => {
    sim.bossTelegraph = { id: 'test_hit', type: 'circle', x: sim.playerX, z: sim.playerZ, radius: 2,
      elapsed: 0.99, duration: 1, damage: 150, element: 'light', label: 'Test', interruptible: false };
    stepFor(sim, 0.05);
  };
  const thorns = makeCombat(['earth_basic'], { behaviors: ['earth_shield_thorns'] });
  thorns.playerShield = 300;
  attack(thorns);
  assert.equal(thorns.totalDamageDealt, 45);
  assert.equal(thorns.playerShield, 150);

  const base = makeCombat(['dark_basic']);
  const curse = makeCombat(['dark_basic'], { behaviors: ['dark_curse_weaken'] });
  for (const sim of [base, curse]) { cast(sim); attack(sim); }
  assert.equal(base.damageTaken, 150);
  assert.equal(curse.damageTaken, Math.round(150 * 0.85));
});
