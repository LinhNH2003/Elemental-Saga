import assert from 'node:assert/strict';
import test from 'node:test';
import { ELEMENTS } from '../content/elements';
import { SPELL_MAP } from '../content/spells';
import type { ElementId, HazardZone } from '../core/types';
import { createInitialSave } from '../persistence/saveManager';
import { computePlayerStats } from '../sim/characterStats';
import { computePostureDamage } from '../sim/combatMechanics';
import { CombatSimulation } from '../sim/combatSim';
import { chooseElementalUltimate, createOmegaSpell, hitsElementalWeakness, isOmegaHold, spellCrossesField } from '../sim/systemicMagic';

const stationary = { moveX: 0, moveZ: 0 };

function makeArena(equippedSpellIds: string[], areaId = 'origin_plains', bossId = 'boss_aetherion') {
  const save = createInitialSave(1_700_000_000_000, 'fire');
  save.player.level = 30;
  const baseStats = computePlayerStats(save);
  const sim = new CombatSimulation({
    mode: 'boss', areaId, bossId, seed: 482, playerLevel: 30,
    playerStats: { ...baseStats, spellPower: 100, maxMana: 500, critRate: 0, manaRegen: 0 },
    equippedSpellIds, spellMastery: {}, autoEnabled: false, strategy: 'reaction_first', reducedEffects: true,
  });
  sim.bossMaxHp = sim.bossHp = 50000;
  sim.bossAttackTimer = 100;
  return sim;
}

function cast(sim: CombatSimulation, slotIndex: number, castIsOmega = false) {
  sim.step(0.05, { ...stationary, castSlotIndex: slotIndex, castIsOmega });
  assert.ok(sim.playerCasting);
  while (sim.playerCasting) sim.step(0.05, stationary);
}

function zone(overrides: Partial<HazardZone> = {}): HazardZone {
  return { id: 'spring', x: 0, z: -4.2, radius: 2.5, element: 'water', remaining: 10, maxDuration: 10, dps: 0, isPlayerOwned: true, friendly: true, fieldKind: 'spring', ...overrides };
}

test('Omega obeys the hold threshold, buffer, mana, damage, stacks, posture and field radius', () => {
  assert.equal(isOmegaHold(0.449), false);
  assert.equal(isOmegaHold(0.45), true);
  const field = SPELL_MAP.fire_env_lava;
  assert.ok(field?.fieldConfig);
  const poweredField = createOmegaSpell(field);
  assert.equal(poweredField.fieldConfig?.radius, field.fieldConfig.radius * 1.25);
  assert.equal(poweredField.fieldConfig?.dpsRatio, (field.fieldConfig.dpsRatio ?? 0) * 1.55);

  const tap = makeArena(['fire_basic']);
  const omega = makeArena(['fire_basic']);
  const mana = omega.playerMana;
  cast(tap, 0);
  cast(omega, 0, true);
  assert.equal(mana - omega.playerMana, Math.round(SPELL_MAP.fire_basic.manaCost * 1.35));
  assert.ok(Math.abs(omega.totalDamageDealt / tap.totalDamageDealt - 1.55) < 0.03);
  assert.equal(omega.bossAuras[0].stacks, tap.bossAuras[0].stacks + 1);
  assert.ok(omega.bossPosture.posture < tap.bossPosture.posture);
  assert.equal(omega.drainVfxEvents().find((event) => event.type === 'omega_cast')?.label, '✦ OMEGA!');
  omega.spellCooldowns.fire_basic = 0;
  omega.playerMana = SPELL_MAP.fire_basic.manaCost;
  assert.equal(omega.tryStartCast(0, true), false);
  assert.equal(omega.playerCasting, null);
});

test('field geometry detects projectiles passing through a zone and excludes distant misses', () => {
  const puddle = zone({ x: 3, z: 0, radius: 1 });
  assert.equal(spellCrossesField(0, 0, 6, 0, puddle), true);
  assert.equal(spellCrossesField(0, 2, 6, 2, puddle), false);
  assert.equal(spellCrossesField(0, 0, 1, 0, puddle), false);
  assert.equal(spellCrossesField(3, 0, 3, 0, puddle), true);
});

test('electric Spring stuns, deals 135% spell power, stays damaging, and respects its cooldown', () => {
  const sim = makeArena(['lightning_basic']);
  sim.hazards = [zone()];
  cast(sim, 0);
  const hazard = sim.hazards[0];
  assert.equal(hazard.mutation?.mutationId, 'electrified_pool');
  assert.ok(hazard.fieldReactionCooldown && hazard.fieldReactionCooldown <= 2);
  assert.ok(hazard.dps > 0);
  assert.ok(sim.bossStunned > 0.65);
  const fieldEvent = sim.drainVfxEvents().find((event) => event.type === 'field_reaction');
  assert.equal(fieldEvent?.damage, 135);
  sim.spellCooldowns.lightning_basic = 0;
  cast(sim, 0);
  assert.equal(sim.fieldReactionsTriggered, 1);
});

test('field combinations apply freeze, steam, vortex, wildfire and eclipse effects', () => {
  const freeze = makeArena(['ice_basic']);
  freeze.hazards = [zone()];
  cast(freeze, 0);
  assert.ok(freeze.bossStunned > 2);
  assert.equal(freeze.bossArmorShred, 0.18);

  const steam = makeArena(['fire_basic']);
  steam.hazards = [zone({ fieldKind: 'frost', element: 'ice', friendly: false })];
  cast(steam, 0);
  assert.ok(steam.bossBlindTimer > 2.6);
  assert.equal(steam.drainVfxEvents().find((event) => event.type === 'field_reaction')?.damage, 160);

  for (const [fieldKind, element] of [['lava', 'fire'], ['briar', 'nature']] as const) {
    const vortex = makeArena(['wind_basic']);
    vortex.hazards = [zone({ fieldKind, element, x: 1, dps: 25, friendly: false })];
    cast(vortex, 0);
    assert.equal(vortex.hazards[0].dps, 40);
    assert.ok(vortex.hazards[0].remaining > 11);
    assert.ok(vortex.bossX > 0);
  }

  const wildfire = makeArena(['fire_basic']);
  wildfire.hazards = [zone({ fieldKind: 'briar', element: 'nature', friendly: false })];
  cast(wildfire, 0);
  assert.ok(wildfire.bossDots.some((dot) => dot.element === 'fire' && dot.remaining > 3.9));
  assert.equal(wildfire.drainVfxEvents().find((event) => event.type === 'field_reaction')?.damage, 175);

  const eclipse = makeArena(['light_basic']);
  const plainLight = makeArena(['light_basic']);
  eclipse.hazards = [zone({ fieldKind: 'gravity', element: 'dark', friendly: false })];
  cast(eclipse, 0);
  cast(plainLight, 0);
  assert.equal(eclipse.playerUltimate - plainLight.playerUltimate, 14);
  assert.equal(eclipse.drainVfxEvents().find((event) => event.type === 'field_reaction')?.damage, 185);
});

test('Earth intercepts hostile hazards and breaks stance with an all-damage vulnerability window', () => {
  const sim = makeArena(['earth_basic']);
  const base = sim.bossPosture.maxPosture;
  sim.bossPosture.posture = 1;
  sim.bossTelegraph = { id: 'test', type: 'circle', x: 0, z: 0, radius: 2, elapsed: 0, duration: 9, damage: 1, element: 'water', label: 'Test', interruptible: true };
  sim.hazards = [zone({ fieldKind: undefined, isPlayerOwned: false, friendly: false })];
  const startMana = sim.playerMana - 80;
  sim.playerMana = startMana;
  cast(sim, 0);
  assert.equal(sim.hazards[0].mutation?.mutationId, 'tectonic_barrier');
  assert.ok(sim.playerShield >= sim.playerMaxHp * 0.16);
  assert.equal(sim.bossTelegraph, null);
  assert.equal(sim.bossPosture.staggered, true);
  assert.equal(sim.bossPosture.staggerDuration, 4);
  assert.equal(sim.playerMana, startMana - SPELL_MAP.earth_basic.manaCost + 25);
  assert.ok(sim.drainVfxEvents().some((event) => event.type === 'stagger_break' && event.label?.includes('+12 NỘ')));
  sim.bossDots.push({ element: 'fire', dps: 100, remaining: 1, tickAccum: 0.9 });
  const before = sim.totalDamageDealt;
  for (let i = 0; i < 3; i += 1) sim.step(0.05, stationary);
  assert.equal(sim.totalDamageDealt - before, 140);
  for (let i = 0; i < 82; i += 1) sim.step(0.05, stationary);
  assert.equal(sim.bossPosture.staggered, false);
  assert.equal(sim.bossPosture.maxPosture, Math.round(base * 1.15));
  assert.equal(hitsElementalWeakness('water', 'fire', { water: -0.35 }), true);
  assert.equal(computePostureDamage({ baseBreakPower: 100, hitsWeakness: true }), 160);
});

test('ultimate picks two used elements, marks both and triggers their reaction immediately', () => {
  const sim = makeArena(['dark_basic', 'fire_basic', 'water_basic']);
  cast(sim, 1);
  cast(sim, 2);
  assert.equal(sim.getSnapshot().dynamicUltimateLabel, 'Thiên Thạch Hơi Nước');
  const previousReactions = sim.reactionsTriggered;
  sim.playerMana = 0;
  sim.playerUltimate = 100;
  assert.equal(sim.triggerUltimate(), true);
  assert.ok(sim.playerMana >= 35);
  assert.ok(sim.reactionsTriggered > previousReactions);
  assert.deepEqual(sim.bossAuras.map((aura) => aura.element).sort(), ['fire', 'water']);
  assert.deepEqual(sim.drainVfxEvents().find((event) => event.type === 'ultimate')?.elements?.sort(), ['fire', 'water']);
  const elements = Object.keys(ELEMENTS) as ElementId[];
  for (let i = 0; i < elements.length; i += 1) {
    for (let j = i + 1; j < elements.length; j += 1) {
      assert.ok(chooseElementalUltimate({}, [elements[i], elements[j]]).reaction);
    }
  }
});
