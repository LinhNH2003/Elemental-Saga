import assert from 'node:assert/strict';
import test from 'node:test';
import { SeededRandom } from '../core/random';
import type { EquipmentItem } from '../core/types';
import { createInitialSave } from '../persistence/saveManager';
import { computeItemEffectivePower, computePlayerStats } from '../sim/characterStats';
import { generateEquipmentItem } from '../sim/crafting';
import { getEquipmentCandidates, getStatsWithoutEquipment } from '../sim/equipmentLoadout';

test('equipment options stay in the requested slot and project the actual set and stat changes', () => {
  const save = createInitialSave();
  const staff = save.inventory.items.find((item) => item.uid === save.inventory.equipped.staff)!;
  const robe = save.inventory.items.find((item) => item.uid === save.inventory.equipped.robe)!;
  robe.setId = staff.setId;
  const candidate: EquipmentItem = {
    ...staff,
    uid: 'mana-staff',
    setId: 'mana',
    affixes: [{ id: 'mana', stat: 'maxMana', value: 30, label: 'Mana', isPercent: false }],
  };
  save.inventory.items.unshift(candidate);
  const current = computePlayerStats(save);
  const choices = getEquipmentCandidates(save, 'staff', current);
  assert.deepEqual(choices.map((entry) => [entry.item.uid, entry.equipped]), [
    [candidate.uid, false],
    [staff.uid, true],
  ]);
  assert.equal(choices[1].stats, current);
  assert.equal(save.inventory.equipped.staff, staff.uid);
  assert.ok(current.activeSets.some(({ setId }) => setId === 'hybrid'));
  assert.ok(!choices[0].stats.activeSets.some(({ setId }) => setId === 'hybrid'));
  assert.deepEqual(choices[0].stats, computePlayerStats({
    ...save,
    inventory: { ...save.inventory, equipped: { ...save.inventory.equipped, staff: candidate.uid } },
  }));
});

test('the equipment contribution baseline keeps progression and never mutates the loadout', () => {
  const save = createInitialSave();
  save.player.attributes.vit = 4;
  const original = { ...save.inventory.equipped };
  const base = getStatsWithoutEquipment(save);
  const naked = computePlayerStats({
    ...save,
    inventory: { ...save.inventory, equipped: { staff: null, robe: null, ring: null, core: null } },
  });
  assert.deepEqual(base, naked);
  assert.deepEqual(save.inventory.equipped, original);
  assert.ok(computePlayerStats(save).maxHp > base.maxHp);
  assert.ok(base.maxHp > getStatsWithoutEquipment(createInitialSave()).maxHp);
});

test('generated base power accounts for item level once across rarity and enhancement', () => {
  const rng = new SeededRandom(11);
  const level10 = generateEquipmentItem({ rng, itemLevel: 10, rarity: 'rare', slot: 'staff' });
  const level64 = generateEquipmentItem({ rng, itemLevel: 64, rarity: 'rare', slot: 'staff' });
  assert.equal(computeItemEffectivePower(level10), 73);
  assert.equal(computeItemEffectivePower(level64), 271);
  assert.equal(computeItemEffectivePower({ ...level64, enhanceLevel: 5 }), 379);
  assert.ok(computeItemEffectivePower({ ...level64, rarity: 'legendary' }) > computeItemEffectivePower(level64));
});

test('core power improves mana and regeneration in the actual equipment preview', () => {
  const save = createInitialSave();
  const core = save.inventory.items.find((item) => item.uid === save.inventory.equipped.core)!;
  const candidate = { ...core, uid: 'stronger-core', basePower: core.basePower + 100 };
  save.inventory.items.unshift(candidate);
  const stats = computePlayerStats(save);
  const preview = getEquipmentCandidates(save, 'core', stats).find(({ item }) => item.uid === candidate.uid)!;
  assert.equal(preview.stats.maxMana - stats.maxMana, 35);
  assert.ok(Math.abs(preview.stats.manaRegen - stats.manaRegen - 1.2) < 1e-6);
  assert.equal(preview.stats.spellPower - stats.spellPower, 45);
});
