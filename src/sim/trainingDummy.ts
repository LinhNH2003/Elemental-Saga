import { SaveGame } from '../core/types';
import { computePlayerStats } from './characterStats';
import { CombatSimulation, TrainingDummyKind } from './combatSim';
import { getCombatProgression, getSpellMasteryAfterUse } from './progression';

export type TrainingDuration = 15 | 30;

export function runTrainingDummy(save: SaveGame, kind: TrainingDummyKind, duration: TrainingDuration) {
  const sim = new CombatSimulation({
    mode: 'boss',
    areaId: 'origin_plains',
    bossId: 'boss_aetherion',
    playerLevel: save.player.level,
    seed: 22029,
    playerStats: computePlayerStats(save),
    progression: getCombatProgression(save),
    equippedSpellIds: save.magic.equippedSpells,
    spellMastery: getSpellMasteryAfterUse(save),
    autoEnabled: true,
    strategy: save.settings.autoStrategy,
    reducedEffects: true,
    trainingDummy: kind,
  });

  // Fixed step and seed make build comparisons reproducible. There are no save mutations.
  const dt = 0.05;
  for (let i = 0; i < duration / dt; i++) {
    if (sim.playerUltimate >= 100) sim.triggerUltimate();
    sim.step(dt);
    sim.drainVfxEvents();
  }

  const { damage, manaSpent } = sim.getTrainingMetrics();
  return {
    duration,
    kind,
    totalDamage: Math.round(sim.totalDamageDealt),
    dps: sim.totalDamageDealt / duration,
    reactions: sim.reactionsTriggered,
    triReactions: sim.triReactionsTriggered,
    staggerBreaks: sim.staggerBreaksTriggered,
    manaPerSecond: manaSpent / duration,
    damage,
  };
}
