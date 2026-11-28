import { AREAS } from '../src/content/areas';
import { ELEMENTS } from '../src/content/elements';
import { EQUIPMENT_SETS, RARITY_META, SLOT_LABELS } from '../src/content/equipment';
import { getDefaultSocketCount } from '../src/content/itemization';
import { SPELLS, SPELL_MAP, SPELL_ROLE_META } from '../src/content/spells';
import { QUESTS } from '../src/content/talents';
import { SeededRandom } from '../src/core/random';
import type { AreaDef, EquipmentSlot, ItemRarity, SaveGame } from '../src/core/types';
import { createInitialSave } from '../src/persistence/saveManager';
import { computeItemEffectivePower, computePlayerStats, ensureUnlockedSlotsEquipped } from '../src/sim/characterStats';
import { CombatSimulation } from '../src/sim/combatSim';
import { generateEquipmentItem } from '../src/sim/crafting';
import { getCombatProgression } from '../src/sim/progression';
import { getSpellLearnCost } from '../src/sim/talentTree';
import { runTrainingDummy } from '../src/sim/trainingDummy';

const epoch = Date.UTC(2026, 10, 28);
const seeds = [11, 23, 37, 41, 59, 67, 71, 83, 97, 101, 113, 127];
const slots = ['staff', 'robe', 'ring', 'core'] as const;
const rarities = Object.keys(RARITY_META) as ItemRarity[];
const origin = AREAS[0];
const round = (value: number, digits = 2) => Number(value.toFixed(digits));

function mage(level: number, element: 'fire' | 'water' | 'lightning' = 'fire') {
  const save = createInitialSave(epoch, element);
  save.player.level = level;
  save.magic.equippedSpells = ensureUnlockedSlotsEquipped(save.magic.equippedSpells, save.magic.learnedSpells, level);
  return save;
}

function equipGeneratedGear(save: SaveGame, itemLevel: number) {
  const rng = new SeededRandom(126);
  for (const slot of slots) {
    const item = generateEquipmentItem({ rng, itemLevel, slot, rarity: 'rare', setId: 'hybrid' });
    save.inventory.items.push(item);
    save.inventory.equipped[slot] = item.uid;
  }
}

function statRow(save: SaveGame) {
  const stats = computePlayerStats(save);
  return {
    level: save.player.level,
    hp: stats.maxHp,
    spellPower: stats.spellPower,
    mana: stats.maxMana,
    manaRegen: stats.manaRegen,
    critPct: round(stats.critRate * 100),
    critFactor: round(stats.critDamage),
    reactionPct: round(stats.reactionDamage * 100),
    firePct: round(stats.elementDamage.fire * 100),
    waterPct: round(stats.elementDamage.water * 100),
    icePct: round(stats.elementDamage.ice * 100),
    lightningPct: round(stats.elementDamage.lightning * 100),
    windPct: round(stats.elementDamage.wind * 100),
    shieldFactor: round(stats.shieldPower),
    castSpeed: round(stats.castSpeed),
    cdrPct: round(stats.cdr * 100),
    shieldOnCast: stats.shieldOnCast,
  };
}

function starterGear() {
  const save = mage(1);
  const full = statRow(save);
  return slots.map((slot) => {
    const item = save.inventory.items.find((entry) => entry.uid === save.inventory.equipped[slot])!;
    const without = statRow({ ...save, inventory: { ...save.inventory, equipped: { ...save.inventory.equipped, [slot]: null } } });
    return {
      item: item.name,
      slot: SLOT_LABELS[slot],
      basePower: item.basePower,
      power: computeItemEffectivePower(item),
      set: EQUIPMENT_SETS[item.setId].name,
      affix: `${item.affixes[0].label} +${item.affixes[0].value}${item.affixes[0].isPercent ? '%' : ''}`,
      hp: full.hp - without.hp,
      spellPower: full.spellPower - without.spellPower,
      mana: full.mana - without.mana,
      reactionPp: round(full.reactionPct - without.reactionPct),
      waterPp: round(full.waterPct - without.waterPct),
    };
  });
}

function generatedItem(slot: EquipmentSlot, itemLevel: number, rarity: ItemRarity) {
  return generateEquipmentItem({ rng: new SeededRandom(11), itemLevel, slot, rarity, setId: 'hybrid' });
}

function dummyRow(save: SaveGame) {
  const normal = runTrainingDummy(save, 'normal', 30);
  const armored = runTrainingDummy(save, 'armored', 30);
  return {
    ...statRow(save),
    dps: round(normal.dps, 1),
    armoredDps: round(armored.dps, 1),
    manaPerSec: round(normal.manaPerSecond),
    reactions: normal.reactions,
    triReactions: normal.triReactions,
    reactionPctOfDamage: round(normal.damage.reaction * 100 / normal.totalDamage, 1),
  };
}

function arenaRow(save: SaveGame, area: AreaDef, stationary: boolean) {
  const runs = seeds.map((seed) => {
    const sim = new CombatSimulation({
      mode: 'boss', areaId: area.id, bossId: area.bossId, seed,
      playerLevel: save.player.level, playerStats: computePlayerStats(save),
      equippedSpellIds: save.magic.equippedSpells, spellMastery: save.magic.spellMastery,
      progression: getCombatProgression(save), autoEnabled: true, strategy: 'reaction_first', reducedEffects: true,
    });
    // The arena skips Auto steering for nonzero input, but only moves above 0.01.
    const input = { moveX: stationary ? 0.001 : 0, moveZ: 0 };
    for (let step = 0; step < 3600 && sim.outcome === 'ongoing'; step++) {
      sim.step(0.05, input);
      sim.drainVfxEvents();
    }
    return {
      outcome: sim.outcome, time: sim.elapsedTime, attacks: sim.bossAttackSequence,
      taken: sim.damageTaken, hpPct: sim.playerHp * 100 / sim.playerMaxHp,
      perfectDodges: sim.perfectDodgeCount,
    };
  });
  const wins = runs.filter((run) => run.outcome === 'victory');
  const median = (numbers: number[]) => {
    if (!numbers.length) return null;
    const sorted = [...numbers].sort((a, b) => a - b);
    return round((sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2);
  };
  return {
    area: area.id, level: save.player.level, stationary,
    wins: wins.length, defeats: runs.filter((run) => run.outcome === 'defeat').length, runs: runs.length,
    winSec: median(wins.map((run) => run.time)),
    damageTaken: median(runs.map((run) => run.taken)), hpPct: median(runs.map((run) => run.hpPct)),
    attacks: median(runs.map((run) => run.attacks)), perfectDodges: median(runs.map((run) => run.perfectDodges)),
  };
}

const starterBuilds = (['fire', 'water', 'lightning'] as const).flatMap((element) => [1, 3].map((level) => {
  const save = mage(level, element);
  return { element, spells: save.magic.equippedSpells.slice(0, level === 1 ? 2 : 3).map((id) => SPELL_MAP[id].name), ...dummyRow(save) };
}));

const profileLevels = [10, 30, 64];
const profiles = ['starter', 'attributes', 'gear', 'both'] as const;
const builds = profileLevels.flatMap((level) => profiles.map((profile) => {
  const save = mage(level);
  if (profile === 'attributes' || profile === 'both') {
    save.player.attributes = { int: level * 2, vit: level, agi: 0, wis: 0 };
  }
  if (profile === 'gear' || profile === 'both') equipGeneratedGear(save, level);
  return { profile, ...dummyRow(save) };
}));

const slotAndFamiliar = (['fire', 'water', 'lightning'] as const).flatMap((element) =>
  ['twoSlots', 'threeSlots', 'threeSlotsNoFamiliar'].map((profile) => {
    const save = mage(3, element);
    if (profile === 'twoSlots') save.magic.equippedSpells = save.magic.equippedSpells.slice(0, 2);
    if (profile === 'threeSlotsNoFamiliar') save.player.familiar!.enabled = false;
    return { element, profile, ...dummyRow(save) };
  }),
);

const arena = [AREAS[0], AREAS[3], AREAS[10]].flatMap((area, index) => {
  const save = mage([1, 4, 13][index]);
  for (const previous of AREAS.slice(0, area.index - 1)) {
    const relic = QUESTS.find((quest) => quest.type === 'main' && quest.targetId === previous.bossId)?.rewardRelicId;
    if (relic) save.inventory.relics[relic] = (save.inventory.relics[relic] ?? 0) + 1;
  }
  return [false, true].map((stationary) => arenaRow(save, area, stationary));
});

const gearByLevel = [1, 4, 10, 20, 40, 64, 100].map((itemLevel) => ({
  itemLevel,
  ...Object.fromEntries(rarities.map((rarity) => [rarity, computeItemEffectivePower(generatedItem('staff', itemLevel, rarity))])),
  staffRarePlus5: computeItemEffectivePower({ ...generatedItem('staff', itemLevel, 'rare'), enhanceLevel: 5 }),
  ...Object.fromEntries(slots.slice(1).map((slot) => [slot, computeItemEffectivePower(generatedItem(slot, itemLevel, 'rare'))])),
}));

const spellRows = SPELLS.map((spell) => {
  const cost = getSpellLearnCost(spell);
  return {
    id: spell.id, name: spell.name, element: ELEMENTS[spell.element].name, tier: spell.tier,
    role: SPELL_ROLE_META[spell.role].label, level: spell.unlockLevel,
    mana: spell.manaCost, cd: spell.cooldown, cast: spell.castTime, base: spell.baseDamage,
    dpm: round(spell.baseDamage / spell.manaCost), basePerSec: round(spell.baseDamage / spell.cooldown),
    breakPower: spell.breakPower, aura: spell.elementalApplication, masteryPct: round(spell.masteryBonusPerLevel * 100),
    learnCost: cost,
  };
});

console.log(JSON.stringify({
  starterBuilds, slotAndFamiliar, builds, arena, starterGear: starterGear(), gearByLevel,
  rarity: rarities.map((rarity) => ({ ...RARITY_META[rarity], sockets: getDefaultSocketCount(rarity) })),
  sets: Object.values(EQUIPMENT_SETS), spells: spellRows,
}, null, 2));
