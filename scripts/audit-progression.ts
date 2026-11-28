import { writeFileSync } from 'node:fs';
import { AREAS, BOSSES, getRegionalDungeonRecommendedLevel } from '../src/content/areas';
import { QUESTS } from '../src/content/talents';
import { PINNACLE_BOSSES } from '../src/content/endgame';
import { SPELL_MAP } from '../src/content/spells';
import { SeededRandom } from '../src/core/random';
import type { AreaDef, ElementId, EquipmentSlot, ItemRarity, SaveGame } from '../src/core/types';
import { createInitialSave } from '../src/persistence/saveManager';
import {
  computeItemEffectivePower, computePlayerStats, DEFAULT_PLAYER_ATTRIBUTES, ensureUnlockedSlotsEquipped,
  expRequiredForLevel, getUnlockedSpellSlots, totalAttributePointsForLevel, totalTalentPointsForLevel,
} from '../src/sim/characterStats';
import { CombatSimulation, type CombatInitConfig, type CombatPlayerInput } from '../src/sim/combatSim';
import { generateEquipmentItem } from '../src/sim/crafting';
import { resolveDamage } from '../src/sim/damageResolver';
import { ENEMY_DROP_RATES, generateDungeonFloor, rollEnemyLootDrop } from '../src/sim/dungeonMap';
import { calculateOfflineRewards } from '../src/sim/offlineCalculator';
import { getCombatProgression } from '../src/sim/progression';
import { runTrainingDummy } from '../src/sim/trainingDummy';
import { getUiQuestProgress } from '../src/sim/uiViewModels';

const epoch = Date.UTC(2026, 10, 28);
const origin = AREAS[0];
const starters = ['fire', 'water', 'lightning'] as const;
const seeds = [11, 23, 37, 41, 59, 67, 71, 83, 97, 101, 113, 127];
const round = (value: number) => Number(value.toFixed(2));
const cumulativeExp = [0, 0];
for (let level = 1; level < 100; level++) {
  cumulativeExp.push(cumulativeExp[level] + expRequiredForLevel(level));
}
function levelAt(exp: number) {
  let level = 1;
  while (level < 100 && cumulativeExp[level + 1] <= exp) level++;
  return level;
}

function mage(level: number, element: ElementId = 'fire', allInt = false) {
  const save = createInitialSave(epoch, element);
  save.player.level = level;
  if (allInt) save.player.attributes.int = totalAttributePointsForLevel(level);
  save.magic.equippedSpells = ensureUnlockedSlotsEquipped(
    save.magic.equippedSpells, save.magic.learnedSpells, level,
  );
  return save;
}

function gearedMage(level: number, itemLevel = level, rarity: ItemRarity = 'rare') {
  const save = mage(level);
  const buildRng = new SeededRandom(126);
  const slots: EquipmentSlot[] = ['staff', 'robe', 'ring', 'core'];
  for (const slot of slots) {
    const item = generateEquipmentItem({
      rng: buildRng, itemLevel, slot, rarity, setId: 'hybrid',
    });
    save.inventory.items.push(item);
    save.inventory.equipped[slot] = item.uid;
  }
  save.player.attributes = { int: 2 * level, vit: level, wis: 0, agi: 0 };
  return save;
}

function statRow(save: SaveGame) {
  const { level } = save.player;
  const stats = computePlayerStats(save);
  return {
    level, hp: stats.maxHp, power: stats.spellPower, mana: stats.maxMana,
    regen: stats.manaRegen, critPct: round(stats.critRate * 100),
    critDamage: round(stats.critDamage), reactionPct: round(stats.reactionDamage * 100),
    firePct: round(stats.elementDamage.fire * 100), waterPct: round(stats.elementDamage.water * 100),
    shield: round(stats.shieldPower), castSpeed: round(stats.castSpeed), cdrPct: round(stats.cdr * 100),
  };
}

function floorRow(floor: number, area?: AreaDef) {
  const { spawns, boss, area: theme } = generateDungeonFloor(
    floor, area?.id, 0, { openingTowerFloor: area === undefined && floor === 1 },
  );
  const mobs = spawns.filter((enemy) => enemy.tier === 'normal');
  const elites = spawns.filter((enemy) => enemy.tier === 'elite');
  const guardian = spawns.find((enemy) => enemy.tier === 'boss')!;
  const experiences = spawns.map(({ tier, element }) =>
    rollEnemyLootDrop({ tier, element, floor, playerLevel: 1, rng: new SeededRandom(1), regionalAreaId: area?.id }).exp);
  return {
    floor, theme: theme.id, recommended: theme.recommendedLevel,
    mobCount: mobs.length, mobHp: [...new Set(mobs.map((enemy) => enemy.hp))].sort((a, b) => a - b).join('/'),
    eliteCount: elites.length, eliteHp: [...new Set(elites.map((enemy) => enemy.hp))].join('/'),
    bossHp: guardian.hp, bossAtk: guardian.attack, arenaHp: boss.arena?.maxHp ?? boss.maxHp, arenaAtk: boss.attack,
    mobExp: experiences[0], eliteExp: experiences[spawns.indexOf(elites[0])], bossExp: experiences.at(-1)!,
    fullExp: experiences.reduce((sum, exp) => sum + exp, 0),
  };
}

function fireHit(save: SaveGame, boss: Pick<typeof BOSSES[string], 'def' | 'element' | 'resistances'>) {
  const spell = SPELL_MAP.fire_basic;
  const stats = computePlayerStats(save);
  const damage = (critRate: number) => resolveDamage({
    baseDamage: spell.baseDamage, spellElement: spell.element, masteryLevel: 1,
    masteryBonusPerLevel: spell.masteryBonusPerLevel, stats: { ...stats, critRate },
    targetDef: boss.def, targetArmorShred: 0, targetResistances: boss.resistances,
    targetElement: boss.element, targetHpRatio: 1, reaction: null, rng: new SeededRandom(1),
  }).finalDamage;
  const noncrit = damage(0);
  return { noncrit, expected: round(noncrit + (damage(1) - noncrit) * stats.critRate) };
}

type ManualControls = 'attack_only' | 'timed_dodge';

function manualInput(sim: CombatSimulation, spells: string[], controls: ManualControls): CombatPlayerInput {
  const input: CombatPlayerInput = { moveX: 0, moveZ: 0 };
  const warning = sim.bossTelegraph;
  if (controls === 'timed_dodge' && warning && warning.elapsed >= 0.15) {
    const remaining = warning.duration - warning.elapsed;
    const dx = sim.playerX - warning.x;
    const dz = sim.playerZ - warning.z;
    const inside = Math.hypot(dx, dz) <= warning.radius + 0.3;
    if (warning.requiresTimedDodge) {
      if (remaining <= 0.26 && sim.playerDodgeCooldown <= 0.05) input.dodgeJustPressed = true;
      if (remaining <= 0.48) return input;
    } else if (inside) {
      const safeZone = !warning.committed && sim.thermalCores.find((core) => core.kind === 'safe_zone');
      if (safeZone) {
        input.moveX = safeZone.x - sim.playerX;
        input.moveZ = safeZone.z - sim.playerZ;
      } else {
        const centered = Math.hypot(dx, dz) < 0.05;
        input.moveX = centered ? -sim.playerX || Number(sim.playerZ === 0) : dx;
        input.moveZ = centered ? -sim.playerZ : dz;
      }
      if (remaining <= 0.26 && sim.playerDodgeCooldown <= 0.05) input.dodgeJustPressed = true;
      if (remaining <= 0.48) return input;
    }
  }
  if (sim.playerCasting) return input;
  if (sim.playerUltimate >= 100) return { ...input, ultimateJustPressed: true };
  const slots = spells.map((id, index) => ({ index, spell: SPELL_MAP[id] }))
    .filter(({ spell }) => !sim.spellCooldowns[spell.id] && sim.playerMana >= spell.manaCost);
  const preferred = slots.find(({ spell }) => !sim.bossAuras.some((aura) => aura.element === spell.element));
  const slot = preferred ?? slots[0];
  if (slot) input.castSlotIndex = slot.index;
  else if (sim.playerMana < 20) input.channelHeld = true;
  return input;
}

function fight(
  mode: 'boss' | 'tower' | 'dungeon' | 'pinnacle',
  area: AreaDef,
  save: SaveGame,
  seed: number,
  options: Pick<CombatInitConfig, 'dungeonDifficulty' | 'towerFloor' | 'pinnacleBossId'> & {
    liveLevels?: boolean;
    initialExp?: number;
    manual?: ManualControls;
    maxSeconds?: number;
    strategy?: CombatInitConfig['strategy'];
  } = {},
) {
  const { liveLevels, initialExp, manual, maxSeconds = 180, strategy = 'reaction_first', ...config } = options;
  const sim = new CombatSimulation({
    ...config, mode, areaId: area.id, bossId: area.bossId, seed,
    playerLevel: save.player.level, playerStats: computePlayerStats(save),
    equippedSpellIds: save.magic.equippedSpells, spellMastery: save.magic.spellMastery,
    progression: getCombatProgression(save), autoEnabled: !manual, strategy,
    reducedEffects: true,
  });
  let exp = initialExp ?? cumulativeExp[save.player.level];
  let killExp = 0;
  let cleared = false;
  const spells = save.magic.equippedSpells.slice(0, getUnlockedSpellSlots(save.player.level));
  const stepSeconds = 0.05;
  for (let step = 0; step < Math.ceil(maxSeconds / stepSeconds) && !cleared && sim.outcome === 'ongoing'; step++) {
    sim.step(stepSeconds, manual ? manualInput(sim, spells, manual) : undefined);
    sim.drainVfxEvents();
    for (const reward of sim.drainRewardEvents()) {
      if (reward.isKill) killExp += reward.exp;
      exp += reward.exp;
      cleared ||= Boolean(reward.floorCleared);
    }
    if (liveLevels && levelAt(exp) > save.player.level) {
      save.player.level = levelAt(exp);
      save.magic.equippedSpells = ensureUnlockedSlotsEquipped(
        save.magic.equippedSpells, save.magic.learnedSpells, save.player.level,
      );
      sim.hotUpdatePlayerStats(computePlayerStats(save), save.player.level, true, save.magic.equippedSpells);
    }
  }
  const floorBoss = sim.getSnapshot().dungeon?.enemies.find((enemy) => enemy.tier === 'boss');
  return {
    outcome: cleared ? 'victory' : sim.outcome,
    time: round(sim.elapsedTime), hpPct: round(sim.playerHp / sim.playerMaxHp * 100),
    damageTaken: Math.round(sim.damageTaken), level: save.player.level, killExp, cumulativeExp: exp,
    totalDamage: Math.round(sim.totalDamageDealt), reactions: sim.reactionsTriggered,
    bossAttacks: floorBoss?.attackSequence ?? sim.bossAttackSequence,
    bossHpPct: round(sim.bossHp / sim.bossMaxHp * 100), perfectDodges: sim.perfectDodgeCount,
    log: [...sim.combatLog].reverse().map((entry) => entry.text),
  };
}

type Result = ReturnType<typeof fight>;
function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return round((sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2);
}

function summarize(label: string, results: Result[]) {
  const wins = results.filter((result) => result.outcome === 'victory');
  return {
    label, runs: results.length, wins: wins.length,
    defeats: results.filter((result) => result.outcome === 'defeat').length,
    timeout: results.filter((result) => result.outcome === 'ongoing').length,
    winSec: median(wins.map((result) => result.time)), winHpPct: median(wins.map((result) => result.hpPct)),
    winDamageTaken: median(wins.map((result) => result.damageTaken)),
    bossAttacks: median(results.map((result) => result.bossAttacks)),
    levelEnd: median(results.map((result) => result.level)), killExp: median(results.map((result) => result.killExp)),
  };
}

function campaignMage(level: number, area: AreaDef) {
  const save = mage(level);
  for (const previous of AREAS.slice(0, AREAS.indexOf(area))) {
    const quest = QUESTS.find((entry) => entry.type === 'main' && entry.targetId === previous.bossId);
    if (quest?.rewardRelicId) {
      const id = quest.rewardRelicId;
      save.inventory.relics[id] = (save.inventory.relics[id] ?? 0) + 1;
    }
  }
  return save;
}

function auditClearThresholds() {
  const validationSeeds = [139, 149, 163, 173, 181, 193, 199, 211, 229, 241, 251, 263];
  const difficulties = ['normal', 'hard', 'nightmare'] as const;
  type Mode = Parameters<typeof fight>[0];
  type Options = NonNullable<Parameters<typeof fight>[4]>;
  const rows: object[] = [];

  function measure(
    id: string, mode: Mode, area: AreaDef, profile: string,
    build: (level: number) => SaveGame, options: Options = {},
  ) {
    function sample(level: number, sampleSeeds: number[], stopOnFailure = false) {
      const results: Result[] = [];
      let failures = 0;
      for (const seed of sampleSeeds) {
        const result = fight(mode, area, build(level), seed, options);
        results.push(result);
        if (result.outcome !== 'victory') failures++;
        if (stopOnFailure && failures > 1) break;
      }
      return results;
    }
    function wins(results: Result[]) {
      return results.filter((result) => result.outcome === 'victory').length;
    }

    for (let level = 1; level <= 100; level++) {
      const pilot = sample(level, seeds, true);
      if (wins(pilot) < 11) continue;
      const validation = sample(level, validationSeeds, true);
      if (wins(validation) < 11) continue;

      const previousWins = level === 1 ? null : [
        wins(sample(level - 1, seeds)),
        wins(sample(level - 1, validationSeeds)),
      ];
      rows.push({
        id, mode, profile, ...statRow(build(level)), previousWins,
        pilotWins: wins(pilot), validationWins: wins(validation),
        ...summarize(id, [...pilot, ...validation]),
      });
      return;
    }
    rows.push({ id, mode, profile, level: null });
  }

  let campaignExp = 0;
  const route = [];
  const encounters = [];
  const buildComparisons = [];
  for (const area of AREAS) {
    const boss = BOSSES[area.bossId];
    const routeLevel = levelAt(campaignExp);
    const save = campaignMage(routeLevel, area);
    const quest = QUESTS.find((entry) => entry.type === 'main' && entry.targetId === area.bossId);
    campaignExp += boss.rewardExp + (quest?.rewardExp ?? 0);
    encounters.push({
      id: boss.id, name: boss.name, recommended: area.recommendedLevel,
      hp: boss.arena?.maxHp ?? boss.maxHp, atk: boss.attack, def: boss.def,
      enrage: boss.arena?.enrageTime ?? boss.enrageTime,
      rewardExp: boss.rewardExp, questExp: quest?.rewardExp ?? 0,
    });
    const routeProfiles = [
      { profile: 'starter_auto', options: {} },
      { profile: 'starter_stationary', options: { manual: 'attack_only' } },
      { profile: 'starter_timed_dodge', options: { manual: 'timed_dodge' } },
    ] as const;
    for (const { profile, options } of routeProfiles) {
      route.push({
        id: boss.id, profile, ...statRow(save), levelAfter: levelAt(campaignExp), campaignExp,
        ...summarize(boss.id, seeds.map((seed) => fight('boss', area, save, seed, options))),
      });
    }
    const allocated = campaignMage(routeLevel, area);
    allocated.player.attributes = { int: 2 * routeLevel, vit: routeLevel, wis: 0, agi: 0 };
    const comparisonBuilds = [
      { profile: 'route_starter_with_points', save: allocated },
      { profile: 'route_rare', save: gearedMage(routeLevel) },
      { profile: 'recommended_rare', save: gearedMage(area.recommendedLevel) },
    ];
    for (const { profile, save: candidate } of comparisonBuilds) {
      buildComparisons.push({
        id: boss.id, profile, ...statRow(candidate),
        ...summarize(boss.id, seeds.map((seed) => fight('boss', area, candidate, seed))),
      });
    }
    measure(boss.id, 'boss', area, 'starter_auto', (level) => campaignMage(level, area));
    measure(boss.id, 'boss', area, 'rare_auto', gearedMage);
    measure(boss.id, 'boss', area, 'rare_stationary', gearedMage, { manual: 'attack_only' });
    for (const dungeonDifficulty of difficulties) {
      measure(area.id, 'dungeon', area, dungeonDifficulty, gearedMage, { dungeonDifficulty });
    }
  }
  for (const towerFloor of [...Array.from({ length: 15 }, (_, index) => index + 1), 20, 30, 50]) {
    measure(`tower_${towerFloor}`, 'tower', origin, 'rare_auto', gearedMage, { towerFloor });
  }
  for (const boss of PINNACLE_BOSSES) {
    const area = AREAS.find((entry) => entry.bossId === boss.baseBossId)!;
    encounters.push({
      id: boss.id, name: boss.nameVi, recommended: boss.recommendedLevel,
      hp: boss.maxHp, atk: boss.attack, def: boss.def, enrage: boss.enrageTime,
      rewardExp: boss.rewardExp, questExp: 0,
    });
    measure(boss.id, 'pinnacle', area, 'rare_auto', gearedMage, { pinnacleBossId: boss.id });
    measure(boss.id, 'pinnacle', area, 'rare_stationary', gearedMage, {
      pinnacleBossId: boss.id, manual: 'attack_only',
    });
  }
  writeFileSync(1, JSON.stringify({ encounters, route, buildComparisons, thresholds: rows }, null, 2) + '\n');
}

if (process.argv.includes('--clear-thresholds')) {
  auditClearThresholds();
  process.exit(0);
}

function auditLevelAndGear() {
  const levels = [3, 10, 20, 40, 64];
  const itemLevels = [1, 5, 10, 20, 40, 64];
  const rarities = ['common', 'rare', 'epic', 'legendary', 'mythic'] as const;
  const armoredDummy = (level: number, itemLevel: number, rarity: ItemRarity = 'rare') => {
    const save = gearedMage(level, itemLevel, rarity);
    save.player.attributes = { ...DEFAULT_PLAYER_ATTRIBUTES };
    save.magic.equippedSpells = save.magic.equippedSpells.slice(0, 3);
    return {
      itemLevel, rarity, ...statRow(save),
      dps: round(runTrainingDummy(save, 'armored', 30).dps),
    };
  };
  const powerGrid = levels.flatMap((level) => itemLevels.map((ilvl) => armoredDummy(level, ilvl)));
  const rarityGrid = rarities.map((rarity) => armoredDummy(10, 10, rarity));
  const weaponGrid = [...new Set([...itemLevels, 15])].sort((a, b) => a - b).flatMap((itemLevel) =>
    rarities.map((rarity) => {
      const staff = generateEquipmentItem({ rng: new SeededRandom(11), itemLevel, rarity, slot: 'staff' });
      return { itemLevel, rarity, power: computeItemEffectivePower(staff) };
    }));

  const trials: object[] = [];
  type Mode = Parameters<typeof fight>[0];
  type Options = NonNullable<Parameters<typeof fight>[4]>;
  function compare(
    id: string, mode: Mode, area: AreaDef, pairs: [number, number][], options: Options = {},
  ) {
    for (const [level, ilvl] of pairs) {
      const save = ilvl === 0 ? campaignMage(level, area) : gearedMage(level, ilvl);
      const results = seeds.map((seed) => fight(mode, area, save, seed, options));
      trials.push({
        id, itemLevel: ilvl, control: options.manual ?? options.strategy ?? 'reaction_first',
        maxSeconds: options.maxSeconds ?? 180, ...statRow(save), ...summarize(id, results),
        bossHpOnNonWinPct: mode === 'boss'
          ? median(results.filter((result) => result.outcome !== 'victory').map((result) => result.bossHpPct))
          : null,
      });
    }
  }

  const voltaris = AREAS[5];
  const umbrax = AREAS[9];
  const chaos = AREAS[10];
  compare('voltaris', 'boss', voltaris, [[7, 0], [7, 1], [7, 7], [7, 10], [15, 1], [30, 1]]);
  compare('umbrax', 'boss', umbrax, [[11, 0], [11, 11], [11, 20], [11, 30], [20, 11], [22, 22], [56, 1]]);
  const chaosPairs: [number, number][] = [[13, 0], [13, 13], [13, 20], [13, 30], [13, 40], [13, 64], [20, 20], [40, 13], [51, 51], [64, 13], [64, 64]];
  compare('chaos_prime', 'boss', chaos, chaosPairs);
  compare('chaos_prime', 'boss', chaos, chaosPairs, { strategy: 'survival', maxSeconds: 360 });
  compare('chaos_prime', 'boss', chaos, [[13, 0], [13, 13], [13, 20], [13, 30], [13, 40], [20, 20], [40, 13], [51, 51]], {
    manual: 'timed_dodge', maxSeconds: 360,
  });
  compare('nightmare_chaos', 'dungeon', chaos, [[1, 0], [1, 1], [3, 0], [3, 1], [3, 3], [10, 1], [13, 13]], {
    dungeonDifficulty: 'nightmare',
  });
  compare('tower_15', 'tower', origin, [[3, 0], [3, 3], [8, 0], [8, 5], [13, 13]], { towerFloor: 15 });
  compare('tower_50', 'tower', origin, [[10, 10], [13, 13], [13, 30], [15, 15], [19, 19], [30, 13]], { towerFloor: 50 });

  let campaignExp = 0;
  const arenaAccess = AREAS.map((area) => {
    const entry = { id: area.bossId, earnedExp: campaignExp, minLevel: levelAt(campaignExp) };
    campaignExp += BOSSES[area.bossId].rewardExp;
    return entry;
  });
  const towerFloors = [1, 5, 10, 15, 20, 30, 50];
  let earnedBossExp = 0;
  const towerAccess = [];
  for (let floor = 1; floor <= 50; floor++) {
    if (towerFloors.includes(floor)) {
      towerAccess.push({ floor, earnedBossExp, minLevel: levelAt(earnedBossExp) });
    }
    earnedBossExp += floorRow(floor).bossExp;
  }

  const dungeonCampaign = [false, true].map((allocate) => {
    const nightmareRuns: Result[] = [];
    const runs = seeds.map((seed) => {
      const save = mage(1);
      let exp = 0;
      const stages = [];
      for (const area of AREAS) {
        const entry = statRow(save);
        if (area === chaos) {
          nightmareRuns.push(fight('dungeon', area, structuredClone(save), seed, {
            dungeonDifficulty: 'nightmare', liveLevels: true, initialExp: exp,
          }));
        }
        const result = fight('dungeon', area, save, seed, {
          dungeonDifficulty: 'normal', liveLevels: true, initialExp: exp,
        });
        exp = result.cumulativeExp;
        stages.push({ id: area.id, entry, result });
        if (result.outcome !== 'victory') break;
        if (allocate) {
          const level = save.player.level;
          save.player.attributes = { int: level * 2, vit: level, wis: 0, agi: 0 };
        }
      }
      return stages;
    });
    return {
      allocate,
      nightmareAtFinalEntry: summarize(chaos.id, nightmareRuns),
      stages: AREAS.map((area, index) => {
        const stages = runs.flatMap((run) => run[index] ? [run[index]] : []);
        return {
          id: area.id,
          entryLevel: median(stages.map((stage) => stage.entry.level)),
          entryPower: median(stages.map((stage) => stage.entry.power)),
          entryHp: median(stages.map((stage) => stage.entry.hp)),
          ...summarize(area.id, stages.map((stage) => stage.result)),
        };
      }),
    };
  });

  const regionalPrepared = AREAS.flatMap((area) =>
    (['normal', 'hard', 'nightmare'] as const).map((dungeonDifficulty) => {
      const level = getRegionalDungeonRecommendedLevel(area, dungeonDifficulty);
      const save = level === 1 ? mage(1) : gearedMage(level);
      return {
        id: area.id, dungeonDifficulty, level,
        ...summarize(area.id, seeds.map((seed) => fight('dungeon', area, save, seed, { dungeonDifficulty }))),
      };
    }),
  );
  const report = { powerGrid, rarityGrid, weaponGrid, trials, arenaAccess, towerAccess, dungeonCampaign, regionalPrepared };
  writeFileSync(1, JSON.stringify(report, null, 2) + '\n');
}

if (process.argv.includes('--level-gear-gap')) {
  auditLevelAndGear();
  process.exit(0);
}

console.log('EXP, milestones and stats with unchanged starter loadout');
console.table([1, 2, 3, 4, 5, 6, 10, 15, 22, 30, 44, 50, 64, 100].map((level) => ({
  level, nextExp: level < 100 ? expRequiredForLevel(level) : null, cumulative: cumulativeExp[level],
  attributes: totalAttributePointsForLevel(level), talents: totalTalentPointsForLevel(level),
  slots: getUnlockedSpellSlots(level), ...Object.fromEntries(
    Object.entries(statRow(mage(level))).filter(([key]) => ['hp', 'power', 'mana', 'regen'].includes(key)),
  ),
})));
const baseline = mage(1);
const bare = mage(1);
bare.inventory.equipped = { staff: null, robe: null, ring: null, core: null };
bare.inventory.relics = {};
bare.magic.equippedAspects = {};
bare.magic.discoveredReactions = [];
console.table([bare, ...starters.map((element) => mage(1, element)), mage(3, 'fire', true), mage(10, 'fire', true)].map(statRow));
console.table(QUESTS.map((quest) => ({
  quest: quest.id, exp: quest.rewardExp, readyOnNewSave: getUiQuestProgress(baseline, quest) >= quest.targetCount,
})));

console.log('Base routes and full floor rewards (no events, branches or modifiers)');
const floors = Array.from({ length: 23 }, (_, index) => floorRow(index + 1));
const firstFloor = generateDungeonFloor(1);
console.table(Object.values(ENEMY_DROP_RATES).map((rate) => {
  const count = firstFloor.spawns.filter((enemy) => enemy.tier === rate.tier).length;
  const { epic, legendary, mythic } = rate.rarityWeights;
  return {
    tier: rate.tier, count, gearPct: rate.gearChance * 100,
    epicOrHigherPctPerKill: round(rate.gearChance * (epic + legendary + mythic) * 100),
    expectedGear: round(count * rate.gearChance),
  };
}));
let towerExp = 0;
console.table(floors.map((row) => ({
  ...row, levelBefore: levelAt(towerExp), levelAfter: levelAt(towerExp += row.fullExp),
})));
console.table(AREAS.map((area) => floorRow(1, area)));
console.table(AREAS.map((area) => {
  const boss = BOSSES[area.bossId];
  const save = mage(area.recommendedLevel);
  const stats = computePlayerStats(save);
  const hit = fireHit(save, boss);
  const hp = boss.arena?.maxHp ?? boss.maxHp;
  return {
    area: area.id, level: area.recommendedLevel, bossLevel: boss.recommendedLevel,
    hp, atk: boss.attack, def: boss.def, exp: boss.rewardExp,
    atkPctPlayerHp: round(boss.attack / stats.maxHp * 100), fireHit: hit.noncrit,
    hitsByExpectedDamage: Math.ceil(hp / hit.expected),
  };
}));
console.table(PINNACLE_BOSSES.map((boss) => ({
  boss: boss.id, level: boss.recommendedLevel, hp: boss.maxHp, atk: boss.attack, exp: boss.rewardExp,
})));

console.log('Offline reports and levels from EXP only');
console.table(
  [origin, AREAS[1], AREAS.at(-1)!].flatMap((area) =>
    (['expedition', 'offline_dungeon', 'boss_farm'] as const).flatMap((activity) => {
      const save = mage(area.recommendedLevel);
      save.idle = { activity, targetAreaId: area.id, targetBossId: area.bossId, lastLogoutAt: epoch };
      save.progression.defeatedBosses[area.bossId] = 1;
      save.progression.clearedDungeons[area.id] = ['normal'];
      return [60, 3600, 28800].map((seconds) => {
        const report = calculateOfflineRewards(save, epoch + seconds * 1000);
        return {
          area: area.id, activity, seconds, exp: report?.exp ?? 0, essence: report?.essence ?? 0,
          levelFromAreaRecommendation: levelAt(cumulativeExp[save.player.level] + (report?.exp ?? 0)),
        };
      });
    }),
  ),
);
const boostedOffline = mage(1);
boostedOffline.inventory.relics.relic_chrono_hourglass = 1;
boostedOffline.progression.clearSpeed!.idleBonusRatio = 0.45;
const boostedReport = calculateOfflineRewards(boostedOffline, epoch + 28_800_000)!;
console.log('Origin expedition with Chrono relic + capped clear-speed bonus', {
  exp: boostedReport.exp, essence: boostedReport.essence, level: levelAt(boostedReport.exp),
});

console.log('Generated staffs, same seed and set, effective power only');
console.table([1, 3, 5, 6, 10, 20, 40, 64].map((itemLevel) => {
  const item = generateEquipmentItem({
    rng: new SeededRandom(11), itemLevel, slot: 'staff', rarity: 'rare', setId: 'hybrid',
  });
  return { itemLevel, basePower: item.basePower, plus0: computeItemEffectivePower(item),
    plus5: computeItemEffectivePower({ ...item, enhanceLevel: 5 }) };
}));

console.log('Auto combat, fixed 50 ms steps, 180 s cap, no revival or new gear');
console.table([
  ...starters.map((element) => summarize(`Arena Aetherion Lv1 ${element}`,
    seeds.map((seed) => fight('boss', origin, mage(1, element), seed)))),
  summarize('Arena Aetherion Lv1 fire without equipment', seeds.map((seed) => {
    const save = mage(1);
    save.inventory.equipped = { staff: null, robe: null, ring: null, core: null };
    return fight('boss', origin, save, seed);
  })),
  summarize('Arena Sylvanus Lv4 fire', seeds.map((seed) => fight('boss', AREAS[1], mage(4), seed))),
  ...AREAS.slice(1).map((area) => summarize(`Arena ${area.id} Lv${area.recommendedLevel} fire`,
    seeds.map((seed) => fight('boss', area, mage(area.recommendedLevel), seed)))),
  summarize('Tower F1 Lv1 fire fixed level', seeds.map((seed) => fight('tower', origin, mage(1), seed))),
  summarize('Tower F1 Lv1 fire live levels', seeds.map((seed) => fight('tower', origin, mage(1), seed, { liveLevels: true }))),
  ...(['normal', 'hard', 'nightmare'] as const).flatMap((dungeonDifficulty) => [1, 6].map((level) =>
    summarize(`Dungeon Origin ${dungeonDifficulty} Lv${level} fire`,
      seeds.map((seed) => fight('dungeon', origin, mage(level), seed, { dungeonDifficulty, liveLevels: true }))))),
]);
console.log('Arena Aetherion Lv1 fire, seed 11', fight('boss', origin, mage(1), 11));
console.log('Geared build with Rare equipment at player level and 2 INT / 1 VIT per level');
console.table([
  ...[1, 3, 6, 10].map((index) => {
    const area = AREAS[index];
    return summarize(`Arena ${area.id} geared Lv${area.recommendedLevel}`,
      seeds.map((seed) => fight('boss', area, gearedMage(area.recommendedLevel), seed)));
  }),
  ...[[2, 3], [5, 8], [11, 20], [12, 20]].map(([floor, level]) =>
    summarize(`Tower F${floor} geared Lv${level}`,
      seeds.map((seed) => fight('tower', origin, gearedMage(level), seed, { towerFloor: floor })))),
  ...PINNACLE_BOSSES.map((boss) => {
    const area = AREAS.find((candidate) => candidate.bossId === boss.baseBossId)!;
    return summarize(`${boss.id} geared Lv${boss.recommendedLevel}`,
      seeds.map((seed) => fight('pinnacle', area, gearedMage(boss.recommendedLevel), seed, { pinnacleBossId: boss.id })));
  }),
]);

console.log('Campaign route, one Arena win per area, main quests only');
const campaign = seeds.map((seed) => {
  const save = mage(1);
  let exp = 0;
  const stages: { startLevel: number; endLevel: number; result: Result }[] = [];
  for (const area of AREAS) {
    const startLevel = save.player.level;
    const result = fight('boss', area, save, seed);
    if (result.outcome === 'victory') {
      const quest = QUESTS.find((entry) => entry.type === 'main' && entry.targetId === area.bossId);
      exp += BOSSES[area.bossId].rewardExp + (quest?.rewardExp ?? 0);
      if (quest?.rewardRelicId) {
        const id = quest.rewardRelicId;
        save.inventory.relics[id] = (save.inventory.relics[id] ?? 0) + 1;
      }
      save.player.level = levelAt(exp);
      save.magic.equippedSpells = ensureUnlockedSlotsEquipped(
        save.magic.equippedSpells, save.magic.learnedSpells, save.player.level,
      );
    }
    stages.push({ startLevel, endLevel: save.player.level, result });
    if (result.outcome !== 'victory') break;
  }
  return stages;
});
console.table(AREAS.map((area, index) => {
  const stages = campaign.flatMap((run) => run[index] ? [run[index]] : []);
  return {
    ...summarize(area.id, stages.map((stage) => stage.result)),
    recommended: area.recommendedLevel, startLevel: median(stages.map((stage) => stage.startLevel)),
    endLevel: median(stages.map((stage) => stage.endLevel)),
  };
}));

console.log('Arena controls comparison, identical starting builds per control, weak builds carry prior main-quest relics');
const controls = [
  ['Auto reaction', {}],
  ['Auto survival', { strategy: 'survival' }],
  ['Manual attack only', { manual: 'attack_only' }],
  ['Manual timed dodge', { manual: 'timed_dodge' }],
] as const;

if (process.argv.includes('--arena-balance')) {
  const comparison = [
    ...AREAS.map((area) => ({
      mode: 'boss' as const, area, level: area.recommendedLevel, id: area.bossId, pinnacleBossId: undefined,
    })),
    ...PINNACLE_BOSSES.map((boss) => ({
      mode: 'pinnacle' as const, area: AREAS.find((area) => area.bossId === boss.baseBossId)!,
      level: boss.recommendedLevel, id: boss.id, pinnacleBossId: boss.id,
    })),
  ].flatMap(({ mode, area, level, id, pinnacleBossId }) => {
    const save = level === 1 ? mage(level) : gearedMage(level);
    return controls.map(([control, options]) => ({
      id, level, control,
      ...summarize(control, seeds.map((seed) => fight(mode, area, save, seed, {
        ...options, pinnacleBossId,
      }))),
    }));
  });
  console.log('Arena balance JSON ' + JSON.stringify(comparison));
}

console.table([
  { area: origin, level: 1 },
  { area: AREAS[3], level: 4 },
  { area: AREAS[9], level: 11 },
  { area: AREAS[10], level: 13 },
  { area: AREAS[10], level: 64, geared: true },
].flatMap(({ area, level, geared }) => controls.map(([control, options]) => {
  const results = seeds.map((seed) => {
    const save = geared ? gearedMage(level) : mage(level);
    if (!geared) {
      for (const previous of AREAS.slice(0, area.index - 1)) {
        const quest = QUESTS.find((quest) => quest.type === 'main' && quest.targetId === previous.bossId);
        if (quest?.rewardRelicId) {
          save.inventory.relics[quest.rewardRelicId] = (save.inventory.relics[quest.rewardRelicId] ?? 0) + 1;
        }
      }
    }
    return fight('boss', area, save, seed, options);
  });
  const summary = summarize(`${BOSSES[area.bossId].name} L${level} ${control}`, results);
  return {
    label: summary.label, wins: summary.wins, defeats: summary.defeats, timeout: summary.timeout,
    winSec: summary.winSec, damageTaken: median(results.map((result) => result.damageTaken)),
    perfectDodges: median(results.map((result) => result.perfectDodges)),
    bossHpOnLossPct: median(results.filter((result) => result.outcome !== 'victory').map(({ bossHpPct }) => bossHpPct)),
  };
})));
