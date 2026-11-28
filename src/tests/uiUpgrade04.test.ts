import assert from 'node:assert/strict';
import test from 'node:test';
import { STARTER_EQUIPMENT } from '../content/equipment';
import { REACTIONS } from '../content/reactions';
import { SPELL_MAP, SPELLS } from '../content/spells';
import { QUESTS } from '../content/talents';
import type { BossTelegraph, ElementId, EquipmentItem } from '../core/types';
import { createInitialSave, migrateSaveGame } from '../persistence/saveManager';
import { computePlayerStats, totalAttributePointsForLevel } from '../sim/characterStats';
import { CombatSimulation } from '../sim/combatSim';
import { getCombatProgression } from '../sim/progression';
import {
  compareEquipmentItems,
  computeNextStepGoal,
  computeUiUnlockStage,
  evaluateRuneWordMatches,
  evaluateSkillReactionHints,
  filterAndSortInventory,
} from '../sim/uiViewModels';

test('UI reaction hints prioritize tri over dual and respect cooldown, mana and slot availability', () => {
  const tri = REACTIONS.find((reaction) => reaction.isTri)!;
  const spell = SPELLS.find((entry) => entry.element === tri.elements[2] && entry.elementalApplication > 0)!;
  const config = {
    targetAuras: tri.elements.slice(0, 2),
    equippedSpells: [spell.id, spell.id],
    unlockedSlots: 1,
    spellCooldowns: { [spell.id]: 0.49 },
    playerMana: spell.manaCost,
    interruptible: true,
  };
  const [hint, locked] = evaluateSkillReactionHints(config);
  assert.equal(hint?.tier, 'tri');
  assert.equal(hint?.label, tri.name);
  assert.equal(locked, null);
  assert.equal(evaluateSkillReactionHints({ ...config, spellCooldowns: { [spell.id]: 0.5 } })[0], null);
  const [expensive, affordable] = evaluateSkillReactionHints({
    ...config, unlockedSlots: 2, spellSlotManaCosts: [spell.manaCost + 1, spell.manaCost],
  });
  assert.equal(expensive, null);
  assert.equal(affordable?.tier, 'tri');
  const dual = REACTIONS.find((reaction) => !reaction.isTri && reaction.elements.includes(spell.element))!;
  assert.equal(evaluateSkillReactionHints({ ...config, targetAuras: dual.elements.filter((id) => id !== spell.element) })[0]?.tier, 'dual');
  const control = SPELLS.find((entry) => (entry.ccConfig?.stunDuration ?? 0) > 0)!;
  assert.deepEqual(evaluateSkillReactionHints({
    ...config, targetAuras: [], equippedSpells: [control.id], spellCooldowns: {}, playerMana: 500,
  })[0], { tier: undefined, label: undefined, colorHex: undefined, interrupt: true });
});

test('HUD distinguishes vaporize, stun, and the different direct interrupt thresholds', () => {
  const hints = (spellId: string, targetAuras: ElementId[], inDungeon = false) =>
    evaluateSkillReactionHints({
      targetAuras, equippedSpells: [spellId], unlockedSlots: 1,
      spellCooldowns: {}, playerMana: 1000, interruptible: true, inDungeon,
    })[0];
  for (const dungeon of [false, true]) {
    assert.equal(hints('fire_basic', ['water'], dungeon)?.label, 'Bốc Hơi');
    assert.equal(hints('fire_basic', ['water'], dungeon)?.interrupt, false);
    assert.equal(hints('fire_basic', ['lightning'], dungeon)?.interrupt, true);
  }
  assert.equal(hints('light_mid', []), null); // 38 break power is below the arena threshold.
  assert.equal(hints('light_mid', [], true)?.interrupt, true);
  const root = SPELLS.find((spell) => spell.ccConfig?.rootDuration && !spell.ccConfig.stunDuration && spell.breakPower < 35)!;
  assert.equal(hints(root.id, [], true), null);
  assert.equal(evaluateSkillReactionHints({
    targetAuras: ['lightning'], equippedSpells: ['fire_basic'], unlockedSlots: 1,
    spellCooldowns: {}, playerMana: 1000, interruptible: true, targetReactionCooldown: 0.65,
  })[0], null);
});

test('HUD prediction matches actual direct interrupts in the arena and Tower, including modified break power', () => {
  const telegraph: BossTelegraph = {
    id: 'interrupt-test', type: 'circle', x: 0, z: 0, radius: 3, elapsed: 0,
    duration: 3, damage: 10, element: 'earth', label: 'Test', interruptible: true,
  };
  const cases = [
    { mode: 'boss', id: 'fire_basic', aura: 'water', interrupts: false },
    { mode: 'tower', id: 'fire_basic', aura: 'water', interrupts: false },
    { mode: 'boss', id: 'fire_basic', aura: 'lightning', interrupts: true },
    { mode: 'tower', id: 'fire_basic', aura: 'lightning', interrupts: true },
    { mode: 'boss', id: 'light_mid', aura: null, interrupts: false },
    { mode: 'tower', id: 'light_mid', aura: null, interrupts: true },
    { mode: 'boss', id: 'light_mid', aura: null, evolved: true, interrupts: true },
  ] as const;
  for (const entry of cases) {
    const { mode, id, aura, interrupts } = entry;
    const save = createInitialSave();
    const progression = getCombatProgression(save);
    if ('evolved' in entry) progression.spellEvolutions[id] = 'a';
    const sim = new CombatSimulation({
      mode, areaId: 'origin_plains', bossId: 'boss_aetherion', playerLevel: 15, seed: 12,
      playerStats: computePlayerStats(save), progression, equippedSpellIds: [id],
      spellMastery: {}, autoEnabled: false, strategy: 'reaction_first',
    });
    const auras = aura ? [{ element: aura, stacks: 1, remaining: 4, maxDuration: 4 }] : [];
    const target = sim.isDungeonMode() ? sim['getActiveDungeonTarget']() : null;
    if (target) {
      target.hp = target.maxHp = 100_000;
      target.auras = auras;
      target.telegraph = { ...telegraph };
    } else {
      sim.bossHp = 100_000;
      sim.bossAuras = auras;
      sim.bossTelegraph = { ...telegraph };
    }

    const snapshot = sim.getSnapshot();
    const [hint] = evaluateSkillReactionHints({
      targetAuras: snapshot.bossAuras, equippedSpells: [id], unlockedSlots: snapshot.unlockedSpellSlots,
      spellCooldowns: snapshot.spellCooldowns, playerMana: snapshot.playerMana,
      spellSlotManaCosts: snapshot.spellSlotManaCosts, spellSlotImpactProfiles: snapshot.spellSlotImpactProfiles,
      targetReactionCooldown: snapshot.targetReactionCooldown, interruptible: snapshot.bossTelegraph?.interruptible,
      inDungeon: Boolean(snapshot.dungeon),
    });
    assert.equal(hint?.interrupt ?? false, interrupts, `${mode}/${id}/${aura}`);
    sim['resolveSpellImpact'](sim['prepareProgressionSpell'](SPELL_MAP[id], 0));
    assert.equal(sim.getSnapshot().bossTelegraph === null, interrupts, `${mode}/${id}/${aura}`);
  }
});

test('equipment comparison reports base and affix deltas and both set thresholds', () => {
  const original = { ...STARTER_EQUIPMENT[0], enhanceLevel: 1 };
  const upgraded: EquipmentItem = {
    ...original, uid: 'candidate', basePower: original.basePower + 10,
    setId: 'reaction', affixes: [{ id: 'crit-new', stat: 'critRate', value: 4, label: 'Chí Mạng', isPercent: true }],
  };
  const previous = { ...original, setId: 'hybrid' as const, affixes: [] };
  const robe = { ...STARTER_EQUIPMENT[1], setId: previous.setId };
  const ring = { ...STARTER_EQUIPMENT[2], setId: upgraded.setId };
  const result = compareEquipmentItems(upgraded, previous, [previous, robe, ring]);
  assert.ok(result.powerDelta > 0);
  assert.equal(result.statDeltas.find((delta) => delta.stat === 'critRate')?.delta, 4.2);
  assert.ok((result.statDeltas.find((delta) => delta.stat === 'spellPower')?.delta ?? 0) > 0);
  assert.deepEqual(result.setChanges.map(({ setId, threshold, active }) => [setId, threshold, active]), [
    ['reaction', 2, true], ['hybrid', 2, false],
  ]);
  const threeMatching = STARTER_EQUIPMENT.slice(1).map((item) => ({ ...item, setId: upgraded.setId }));
  assert.deepEqual(compareEquipmentItems(upgraded, previous, [previous, ...threeMatching]).setChanges,
    [{ setId: 'reaction', threshold: 4, active: true, afterCount: 4 }]);
  assert.equal(compareEquipmentItems(previous, previous, [previous]).powerDelta, 0);
});

test('inventory filters and sorts ties stably, with newest additions first', () => {
  const save = createInitialSave(1);
  const base = STARTER_EQUIPMENT[0];
  const items: EquipmentItem[] = [
    { ...base, uid: 'newer', itemLevel: 3 },
    { ...base, uid: 'older', itemLevel: 5, basePower: base.basePower + 1 },
    { ...STARTER_EQUIPMENT[1], uid: 'robe', rarity: 'mythic' },
  ];
  const view = (mode: 'power' | 'rarity' | 'level' | 'recent') =>
    filterAndSortInventory(items, { ...save.inventory.equipped, staff: 'older' }, 'staff', mode);
  assert.deepEqual(view('level').map(({ item, equipped }) => [item.uid, equipped]), [['older', true], ['newer', false]]);
  assert.deepEqual(view('recent').map(({ item }) => item.uid), ['newer', 'older']);
  assert.deepEqual(view('power').map(({ item }) => item.uid), ['older', 'newer']);
  assert.deepEqual(view('rarity').map(({ item }) => item.uid), ['newer', 'older']);
  assert.equal(filterAndSortInventory(items, save.inventory.equipped, 'all', 'rarity', 'mythic')[0].item.uid, 'robe');
});

test('rune word previews combine inventory and returned socket runes without mutating stock', () => {
  const stock = { rune_fire: 1 };
  const view = (word: string, sockets?: ['rune_wind', null]) =>
    evaluateRuneWordMatches(stock, sockets).find((entry) => entry.id === word)?.ready;
  assert.equal(view('rw_blaze_gale'), false);
  assert.equal(view('rw_blaze_gale', ['rune_wind', null]), true);
  assert.deepEqual(stock, { rune_fire: 1 });
});

test('unlock stages and next-step priority reflect early, mid and late game', () => {
  const save = createInitialSave(1);
  save.progression.claimedQuests = QUESTS.map((quest) => quest.id);
  assert.equal(computeUiUnlockStage(save).stage, 1);
  assert.equal(computeUiUnlockStage(save).forgeRunes, true);
  save.inventory.runes = {};
  save.inventory.items = save.inventory.items.filter((item) => item.rarity === 'common' || item.rarity === 'rare');
  assert.equal(computeUiUnlockStage(save).forgeRunes, false);
  save.player.attributes.int += totalAttributePointsForLevel(1);
  assert.equal(computeNextStepGoal(save)?.panel, 'magic');
  save.player.level = 5;
  assert.equal(computeUiUnlockStage(save).stage, 2);
  assert.equal(computeUiUnlockStage(save).autoSalvage, true);
  assert.equal(computeUiUnlockStage(save).forgeRunes, true);
  assert.equal(computeNextStepGoal(save)?.panel, 'inventory');
  save.player.attributes.int += totalAttributePointsForLevel(5);
  save.progression.claimedQuests = save.progression.claimedQuests.filter((id) => id !== 'sq_reach_lv3_slot3');
  assert.equal(computeNextStepGoal(save)?.panel, 'quests');
  save.player.level = 15;
  assert.deepEqual(computeNextStepGoal(save), { panel: 'magic', label: 'Chọn phép miễn phí cho ô 4' });
  save.progression.highestTowerFloor = 15;
  assert.equal(computeUiUnlockStage(save).stage, 3);
  assert.equal(computeUiUnlockStage(save).rift, true);
  assert.equal(computeUiUnlockStage(save).pinnacle, true);
});

test('save v4 with legacy settings gets HUD defaults and preserves explicit new preferences', () => {
  const save = createInitialSave(1);
  delete save.settings.hudScale;
  delete save.settings.showReactionHints;
  delete save.settings.autoHideJoystickOnKeyboard;
  assert.equal(migrateSaveGame(save).settings.hudScale, 'normal');
  assert.equal(migrateSaveGame(save).settings.showReactionHints, true);
  assert.equal(migrateSaveGame(save).settings.autoHideJoystickOnKeyboard, true);
  save.settings.hudScale = 'large';
  save.settings.showReactionHints = false;
  save.settings.autoHideJoystickOnKeyboard = false;
  assert.equal(migrateSaveGame(save).settings.hudScale, 'large');
  assert.equal(migrateSaveGame(save).settings.showReactionHints, false);
  assert.equal(migrateSaveGame(save).settings.autoHideJoystickOnKeyboard, false);
});
