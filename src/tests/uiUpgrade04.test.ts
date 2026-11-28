import assert from 'node:assert/strict';
import test from 'node:test';
import { STARTER_EQUIPMENT } from '../content/equipment';
import { REACTIONS } from '../content/reactions';
import { SPELLS } from '../content/spells';
import { QUESTS } from '../content/talents';
import type { EquipmentItem } from '../core/types';
import { createInitialSave, migrateSaveGame } from '../persistence/saveManager';
import { totalAttributePointsForLevel } from '../sim/characterStats';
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
  assert.equal(hint?.interrupt, true);
  assert.equal(locked, null);
  assert.equal(evaluateSkillReactionHints({ ...config, spellCooldowns: { [spell.id]: 0.5 } })[0], null);
  const [expensive, affordable] = evaluateSkillReactionHints({
    ...config, unlockedSlots: 2, spellSlotManaCosts: [spell.manaCost + 1, spell.manaCost],
  });
  assert.equal(expensive, null);
  assert.equal(affordable?.tier, 'tri');
  const dual = REACTIONS.find((reaction) => !reaction.isTri && reaction.elements.includes(spell.element))!;
  assert.equal(evaluateSkillReactionHints({ ...config, targetAuras: dual.elements.filter((id) => id !== spell.element) })[0]?.tier, 'dual');
  const control = SPELLS.find((entry) => entry.role === 'control')!;
  assert.deepEqual(evaluateSkillReactionHints({
    ...config, targetAuras: [], equippedSpells: [control.id], spellCooldowns: {}, playerMana: 500,
  })[0], { tier: undefined, label: undefined, colorHex: undefined, interrupt: true });
});

test('equipment comparison reports base and affix deltas and both set thresholds', () => {
  const original = STARTER_EQUIPMENT[0];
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
    { ...base, uid: 'older', itemLevel: 5 },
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
