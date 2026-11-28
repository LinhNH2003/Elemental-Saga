import assert from 'node:assert/strict';
import test from 'node:test';
import { ELEMENT_LIST } from '../content/elements';
import { SPELLS, SPELL_MAP } from '../content/spells';
import { TALENT_NODES, TALENT_NODE_MAP, getTalentBranchNodes } from '../content/talents';
import { ElementId } from '../core/types';
import { createInitialSave, migrateSaveGame, parseImportedSave } from '../persistence/saveManager';
import { computePlayerStats, equipLearnedSpell, spentTalentPoints } from './characterStats';
import { CombatSimulation } from './combatSim';
import {
  SYNTH_CORE_RECIPE,
  SYNTH_TOME_RECIPE,
  evaluateSpellLearn,
  evaluateTalentNode,
  getPlayerBreakthroughCores,
  getPlayerSpellTomes,
  learnSpellWithItems,
  resetTalentPoints,
  synthesizeBreakthroughCore,
  synthesizeSpellTome,
  upgradeTalentNode,
} from './talentTree';

test('Talent catalog has 10 branches x 9 nodes = 90 nodes with valid prerequisites & 30 keystones', () => {
  assert.equal(TALENT_NODES.length, 90);

  const branches: ('mage' | ElementId)[] = ['mage', ...ELEMENT_LIST.map((e) => e.id)];
  let keystoneCount = 0;

  for (const branch of branches) {
    const nodes = getTalentBranchNodes(branch);
    assert.equal(nodes.length, 9, `Branch ${branch} must have 9 nodes`);
    const tier4 = nodes.filter((n) => n.tier === 4);
    const tier5 = nodes.filter((n) => n.tier === 5);
    assert.equal(tier4.length, 2, `Branch ${branch} must have 2 Tier 4 Breakthrough nodes`);
    assert.equal(tier5.length, 1, `Branch ${branch} must have 1 Tier 5 Apex node`);
    assert.ok(
      tier4[0].exclusiveWith?.includes(tier4[1].id) &&
        tier4[1].exclusiveWith?.includes(tier4[0].id),
      `Branch ${branch} Tier 4 nodes must be mutually exclusive`,
    );

    for (const node of nodes) {
      for (const prereq of node.requires ?? []) {
        assert.ok(TALENT_NODE_MAP[prereq], `Missing prereq ${prereq} on ${node.id}`);
      }
      if (node.keystoneId) keystoneCount += 1;
    }
  }

  assert.equal(keystoneCount, 30, 'All 10 branches should expose 30 keystones (2 T4 + 1 T5 each)');
});

test('Spell catalog has 45 spells (5 per element) with 18 item-gated tactical spells', () => {
  assert.equal(SPELLS.length, 45);
  for (const el of ELEMENT_LIST) {
    const elSpells = SPELLS.filter((s) => s.element === el.id);
    assert.equal(elSpells.length, 5, `Element ${el.id} must have 5 spells`);
  }

  const tacticalSpells = SPELLS.filter((s) => Boolean(s.learnRequirement));
  assert.equal(tacticalSpells.length, 18, '18 tactical spells should have item learnRequirement');
  for (const sp of tacticalSpells) {
    assert.ok(sp.learnRequirement?.tomeType, `${sp.id} must require a Spell Tome`);
    assert.ok(sp.learnRequirement?.materialElement, `${sp.id} must require Elemental Crystals`);
  }
});

test('Talent tree enforces prerequisites, item costs, Tier 4 mutual exclusion, and preserves item unlocks on reset', () => {
  let save = createInitialSave(Date.now(), 'fire');
  save.player.level = 15;
  save.player.essence = 5000;
  save.player.astralShards = 5;
  save.inventory.materials.fire = 25;
  save.inventory.breakthroughCores = { ...getPlayerBreakthroughCores(save), fire: 2 };

  // Cannot skip straight to Tier 4A without prereqs
  const blockedT4 = upgradeTalentNode(save, 't_fire_t4_a');
  assert.equal(blockedT4.ok, false);

  // Unlock T1 -> T2A -> T3A
  for (const id of ['t_fire_t1_root', 't_fire_t2_a', 't_fire_t3_a']) {
    const step = upgradeTalentNode(save, id);
    assert.equal(step.ok, true, `${id}: ${step.error}`);
    assert.ok(step.save);
    save = step.save;
  }

  const coresBefore = getPlayerBreakthroughCores(save).fire;
  const fireMatsBefore = save.inventory.materials.fire;

  // Unlock Tier 4A Breakthrough (consumes Breakthrough Core + Crystals)
  const r = upgradeTalentNode(save, 't_fire_t4_a');
  assert.equal(r.ok, true, r.error);
  assert.equal(r.breakthroughUnlocked, true);
  assert.ok(r.save);
  save = r.save;

  assert.equal(getPlayerBreakthroughCores(save).fire, coresBefore - 1);
  assert.ok(save.inventory.materials.fire < fireMatsBefore);
  assert.ok(save.player.unlockedTalentNodes?.includes('t_fire_t4_a'));

  // Active keystones in computed stats must include fire_burn_spread
  const stats = computePlayerStats(save);
  assert.ok(stats.activeKeystones?.includes('fire_burn_spread'));

  // Tier 4B must now be mutually excluded
  const eval4b = evaluateTalentNode(save, 't_fire_t4_b');
  assert.ok(eval4b);
  assert.equal(eval4b.canUpgrade, false);
  assert.equal(eval4b.isExclusiveLocked, true);

  // Resetting talent points refunds all spent points BUT keeps t_fire_t4_a permanently unlocked
  save = resetTalentPoints(save);
  assert.equal(spentTalentPoints(save.player.talents), 0);
  assert.ok(save.player.unlockedTalentNodes?.includes('t_fire_t4_a'));

  // Re-investing up to T4A should NOT consume another Breakthrough Core
  const coresAfterReset = getPlayerBreakthroughCores(save).fire;
  for (const id of ['t_fire_t1_root', 't_fire_t2_a', 't_fire_t3_a', 't_fire_t4_a']) {
    const step = upgradeTalentNode(save, id);
    assert.equal(step.ok, true, `Re-invest ${id}: ${step.error}`);
    assert.ok(step.save);
    save = step.save;
  }
  assert.equal(
    getPlayerBreakthroughCores(save).fire,
    coresAfterReset,
    'Re-selecting previously unlocked Breakthrough node must not consume a second Core',
  );
});

test('Item-gated tactical spells require Spell Tomes + Crystals + Essence + Level', () => {
  let save = createInitialSave(Date.now(), 'fire');
  const spellId = 'fire_sup_surge';
  const spell = SPELL_MAP[spellId];
  assert.ok(spell);

  // Blocked by level initially (Lv.1 < unlockLevel)
  let ev = evaluateSpellLearn(save, spellId);
  assert.ok(ev);
  assert.equal(ev.canLearn, false);
  assert.equal(ev.missingLevel, true);

  // Meet level & essence, clear materials & tomes to verify item gating
  save.player.level = 12;
  save.player.essence = 2000;
  save.inventory.materials.fire = 0;
  save.inventory.spellTomes = { support: 0, control: 0, environment: 0 };
  ev = evaluateSpellLearn(save, spellId);
  assert.ok(ev);
  assert.equal(ev.canLearn, false);
  assert.equal(ev.missingLevel, false);
  assert.ok(ev.missingTomeCount > 0);
  assert.ok(ev.missingMaterialCount > 0);

  // Grant crystals & support tome
  const needMat = spell.learnRequirement?.materialCount ?? 4;
  save.inventory.materials.fire = needMat + 2;
  save.inventory.spellTomes = { support: 1, control: 0, environment: 0 };

  const learned = learnSpellWithItems(save, spellId);
  assert.equal(learned.ok, true, learned.error);
  assert.ok(learned.save);
  save = learned.save;
  assert.ok(save.magic.learnedSpells.includes(spellId));
  assert.equal(getPlayerSpellTomes(save).support, 0);
  assert.equal(save.inventory.materials.fire, 2);
});

test('ordinary spell learning is staggered by tier with an enforced boundary for all 45 spells', () => {
  for (const spell of SPELLS) {
    const range = spell.learnRequirement ? [10, 28] : {
      basic: [1, 9], intermediate: [8, 26], supreme: [25, 45],
    }[spell.tier];
    assert.ok(spell.unlockLevel >= range[0] && spell.unlockLevel <= range[1], spell.id);

    const save = createInitialSave(1);
    save.magic.learnedSpells = [];
    save.player.essence = 2000;
    for (const element of ELEMENT_LIST) save.inventory.materials[element.id] = 20;
    save.inventory.spellTomes = { support: 3, control: 3, environment: 3 };
    if (spell.unlockLevel > 1) {
      save.player.level = spell.unlockLevel - 1;
      assert.equal(evaluateSpellLearn(save, spell.id)?.missingLevel, true, spell.id);
      assert.equal(learnSpellWithItems(save, spell.id).ok, false, spell.id);
    }
    save.player.level = spell.unlockLevel;
    assert.equal(learnSpellWithItems(save, spell.id).ok, true, spell.id);
  }
});

test('spells learned on an older save can still be equipped below the new learning level', () => {
  const save = createInitialSave(1);
  save.player.level = 18;
  save.magic.learnedSpells.push('dark_sup');
  save.magic.spellMastery.dark_sup = { level: 4, exp: 12 };
  const restored = migrateSaveGame(save);
  const evaluation = evaluateSpellLearn(restored, 'dark_sup');
  assert.equal(evaluation?.alreadyLearned, true);
  assert.equal(evaluation?.missingLevel, false);
  assert.deepEqual(restored.magic.spellMastery.dark_sup, { level: 4, exp: 12 });
  assert.equal(equipLearnedSpell(restored, 0, 'dark_sup').magic.equippedSpells[0], 'dark_sup');
});

test('Forge synthesis creates Breakthrough Cores and Spell Tomes from resources', () => {
  let save = createInitialSave(Date.now(), 'water');
  save.player.essence = 1000;
  save.player.holyDust = 20;
  save.inventory.materials.water = 15;
  const coresBefore = getPlayerBreakthroughCores(save).water;
  const tomesBefore = getPlayerSpellTomes(save).environment;

  const coreRes = synthesizeBreakthroughCore(save, 'water');
  assert.equal(coreRes.ok, true, coreRes.error);
  assert.ok(coreRes.save);
  save = coreRes.save;
  assert.equal(getPlayerBreakthroughCores(save).water, coresBefore + 1);
  assert.equal(save.player.essence, 1000 - SYNTH_CORE_RECIPE.essence);
  assert.equal(save.inventory.materials.water, 15 - SYNTH_CORE_RECIPE.materialCount);

  const tomeRes = synthesizeSpellTome(save, 'environment', 'water');
  assert.equal(tomeRes.ok, true, tomeRes.error);
  assert.ok(tomeRes.save);
  save = tomeRes.save;
  assert.equal(getPlayerSpellTomes(save).environment, tomesBefore + 1);
  assert.equal(
    save.inventory.materials.water,
    15 - SYNTH_CORE_RECIPE.materialCount - SYNTH_TOME_RECIPE.materialCount,
  );
});

test('Save migration v3 -> v4 preserves progress and initializes Cores, Tomes, and clean Talents', () => {
  const legacyV3 = createInitialSave(Date.now(), 'lightning');
  legacyV3.metadata.saveVersion = 3;
  legacyV3.player.talents = { old_flat_node: 3 };
  delete legacyV3.player.unlockedTalentNodes;
  delete legacyV3.inventory.breakthroughCores;
  delete legacyV3.inventory.spellTomes;

  const { save, error } = parseImportedSave(JSON.stringify(legacyV3));
  assert.equal(error, undefined);
  assert.ok(save);
  assert.equal(save.metadata.saveVersion, 4);
  assert.deepEqual(save.player.talents, {}); // legacy invalid talent IDs stripped so points are refunded
  assert.deepEqual(save.player.unlockedTalentNodes, []);
  assert.equal(save.inventory.breakthroughCores?.fire, 0);
  assert.ok((save.inventory.spellTomes?.support ?? 0) >= 0);
});

test('CombatSimulation executes Self-Buff, Friendly Environmental Field, Hostile Field, and CC spells', () => {
  const save = createInitialSave(Date.now(), 'fire');
  save.player.level = 15;
  const stats = computePlayerStats(save);

  const sim = new CombatSimulation({
    mode: 'boss',
    areaId: 'inferno_abyss',
    bossId: 'boss_ignis',
    seed: 1337,
    playerLevel: 15,
    playerStats: stats,
    equippedSpellIds: [
      'fire_sup_surge',
      'water_env_spring',
      'fire_env_lava',
      'earth_cc_quake',
      'lightning_env_totem',
    ],
    spellMastery: {},
    autoEnabled: false,
    strategy: 'max_dps',
  });

  // Lower player HP & Mana slightly so Water Field healing/mana recovery is observable
  sim.playerHp = Math.round(sim.playerMaxHp * 0.6);
  sim.playerMana = Math.round(sim.playerMaxMana * 0.85);
  const hpBefore = sim.playerHp;

  // Cast slot 0: fire_sup_surge (self buff)
  sim.step(0.05, { moveX: 0, moveZ: 0, castSlotIndex: 0 });
  for (let i = 0; i < 8; i += 1) sim.step(0.05);
  let snap = sim.getSnapshot();
  assert.ok(
    snap.playerBuffs && snap.playerBuffs.length > 0,
    'Casting fire_sup_surge must add active playerBuff to CombatSnapshot',
  );

  // Cast slot 1: water_env_spring (friendly heal + mana field around player)
  sim.step(0.05, { moveX: 0, moveZ: 0, castSlotIndex: 1 });
  for (let i = 0; i < 36; i += 1) sim.step(0.05); // 1.8s inside healing spring

  snap = sim.getSnapshot();
  assert.ok(
    snap.activeFieldLabels && snap.activeFieldLabels.length > 0,
    'Standing inside water_env_spring must report activeFieldLabels',
  );
  assert.ok(sim.playerHp > hpBefore, 'Water environmental field must heal the player over time');

  // Cast slot 2: fire_env_lava (hostile lava zone under boss)
  sim.playerMana = sim.playerMaxMana;
  const bossHpBeforeLava = sim.bossHp;
  sim.step(0.05, { moveX: 0, moveZ: 0, castSlotIndex: 2 });
  for (let i = 0; i < 40; i += 1) sim.step(0.05);
  assert.ok(sim.bossHp < bossHpBeforeLava, 'Lava environmental field must deal damage to the boss');

  // Cast slot 3: earth_cc_quake (stun + armor shred)
  sim.playerMana = sim.playerMaxMana;
  sim.step(0.05, { moveX: 0, moveZ: 0, castSlotIndex: 3 });
  for (let i = 0; i < 20; i += 1) sim.step(0.05);
  snap = sim.getSnapshot();
  assert.ok(snap.bossStunned > 0, 'Earth CC spell must stun the boss');
});

test('CombatSimulation triggers Breakthrough Keystones (fire_burn_spread & light_immortal_aegis)', () => {
  const save = createInitialSave(Date.now(), 'fire');
  save.player.level = 15;
  const stats = computePlayerStats(save);
  stats.activeKeystones = ['fire_burn_spread', 'light_immortal_aegis'];

  const sim = new CombatSimulation({
    mode: 'boss',
    areaId: 'inferno_abyss',
    bossId: 'boss_ignis',
    seed: 42,
    playerLevel: 15,
    playerStats: stats,
    equippedSpellIds: ['fire_basic', 'fire_mid', 'fire_sup'],
    spellMastery: {},
    autoEnabled: false,
    strategy: 'max_dps',
  });

  // Cast fire_basic 5 times to stack burn and trigger Hỏa Ngục Lan Tràn explosion
  let burnExplosionSeen = false;
  for (let casts = 0; casts < 6; casts += 1) {
    sim.playerMana = sim.playerMaxMana;
    sim.step(0.05, { moveX: 0, moveZ: 0, castSlotIndex: 0 });
    for (let t = 0; t < 30; t += 1) {
      sim.step(0.05);
      const events = sim.drainVfxEvents();
      if (events.some((ev) => ev.label?.includes('HỎA NGỤC'))) {
        burnExplosionSeen = true;
      }
    }
  }
  assert.equal(burnExplosionSeen, true, 'fire_burn_spread must trigger burn explosion at 5 stacks');

  // Drop player to 28% HP and let boss attack land to trigger light_immortal_aegis emergency shield
  sim.playerHp = Math.round(sim.playerMaxHp * 0.28);
  sim.playerShield = 0;
  let aegisTriggered = false;
  for (let t = 0; t < 160; t += 1) {
    sim.step(0.05);
    if (sim.playerShield > 0) {
      aegisTriggered = true;
      break;
    }
    if (sim.playerHp < sim.playerMaxHp * 0.15) {
      sim.playerHp = Math.round(sim.playerMaxHp * 0.28);
    }
  }
  assert.equal(
    aegisTriggered,
    true,
    'light_immortal_aegis keystone must grant emergency shield when taking damage below 30% HP',
  );
});
