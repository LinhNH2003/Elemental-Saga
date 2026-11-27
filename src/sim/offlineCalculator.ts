import { AREA_MAP, BOSSES } from '../content/areas';
import { ELEMENT_IDS } from '../content/elements';
import {
  computeClearSpeedIdleBonus,
  computeRestedInsightFromOverflow,
  MAX_CLEAR_SPEED_IDLE_BONUS,
  rollExpeditionContract,
} from '../content/endgame';
import { IDLE_HOLY_DUST_EFFICIENCY } from '../content/itemization';
import { SeededRandom } from '../core/random';
import {
  DungeonContract,
  ElementId,
  EquipmentItem,
  OfflineReport,
  SaveGame,
} from '../core/types';
import { computePlayerStats } from './characterStats';
import { generateEquipmentItem } from './crafting';

export const MAX_OFFLINE_SECONDS = 8 * 3600; // 8-hour cap (GDD 10.2)

/**
 * Calculates deterministic Offline Idle rewards without frame-by-frame simulation (GDD 10.2)
 * plus Doc 03 §2.4 Active x Idle Bidirectional Synergy:
 * - Clear-Speed Snapshot bonus (capped at +45%)
 * - DungeonContract reward from Expeditions / multi-cycle idle runs
 * - Rested Insight conversion for elapsed time beyond the 8-hour cap (capped at 30 minutes)
 */
export function calculateOfflineRewards(
  save: SaveGame,
  nowMs: number,
  minElapsedSeconds = 60,
): OfflineReport | null {
  const rawElapsedSec = Math.floor((nowMs - save.idle.lastLogoutAt) / 1000);
  if (rawElapsedSec < minElapsedSeconds) return null;

  const cappedSeconds = Math.min(MAX_OFFLINE_SECONDS, Math.max(0, rawElapsedSec));
  const stats = computePlayerStats(save);

  // Doc 03 §2.4: Active -> Idle Clear-Speed Snapshot (capped at +45%)
  const clearSpeedRaw =
    typeof save.progression.clearSpeed?.idleBonusRatio === 'number' &&
    save.progression.clearSpeed.idleBonusRatio > 0
      ? save.progression.clearSpeed.idleBonusRatio
      : computeClearSpeedIdleBonus(save.progression.clearSpeed?.bestClearDps ?? 0);
  const clearSpeedBonusRatio = Math.min(MAX_CLEAR_SPEED_IDLE_BONUS, Math.max(0, clearSpeedRaw));

  const bonusMult = (1 + stats.offlineBonus) * (1 + clearSpeedBonusRatio);
  const rng = new SeededRandom((save.idle.lastLogoutAt ^ nowMs) >>> 0);

  const activity = save.idle.activity;
  const area = AREA_MAP[save.idle.targetAreaId] ?? AREA_MAP['origin_plains'];
  const boss = BOSSES[save.idle.targetBossId] ?? BOSSES['boss_aetherion'];

  let targetName = area.name;
  let cycleDuration = 120; // seconds per cycle
  let essencePerCycle = 180;
  let expPerCycle = 140;
  let dustPerCycle = 1.2;
  let primaryMaterial: ElementId =
    area.element === 'mixed' || area.element === 'chaos' ? 'fire' : area.element;
  let maxItems = 3;

  if (activity === 'boss_farm') {
    const bossDefeated = (save.progression.defeatedBosses[boss.id] ?? 0) > 0;
    const effectiveBoss = bossDefeated ? boss : BOSSES['boss_aetherion'];
    targetName = `Farm Boss: ${effectiveBoss.name}`;
    cycleDuration = 95;
    essencePerCycle = effectiveBoss.rewardEssence * 0.42;
    expPerCycle = effectiveBoss.rewardExp * 0.38;
    dustPerCycle = 1.5;
    primaryMaterial = effectiveBoss.dropMaterial;
    maxItems = 4;
  } else if (
    activity === 'expedition' ||
    // Offline dungeons only for areas whose dungeon was proven cleared (GDD 10.2)
    (save.progression.clearedDungeons?.[area.id] ?? []).length === 0
  ) {
    targetName = `Thám Hiểm: ${area.name}`;
    cycleDuration = 110;
    essencePerCycle = (200 + area.recommendedLevel * 28) * 0.55;
    expPerCycle = (160 + area.recommendedLevel * 22) * 0.5;
    dustPerCycle = 2.0;
    maxItems = 3;
  } else {
    targetName = `Hầm Ngục Ngoại Tuyến: ${area.name}`;
    cycleDuration = 150;
    essencePerCycle = (280 + area.recommendedLevel * 38) * 0.65;
    expPerCycle = (220 + area.recommendedLevel * 30) * 0.6;
    dustPerCycle = 2.4;
    maxItems = 4;
  }

  const cyclesCompleted = Math.max(1, Math.floor(cappedSeconds / cycleDuration));
  const essence = Math.round(cyclesCompleted * essencePerCycle * bonusMult);
  const exp = Math.round(cyclesCompleted * expPerCycle * bonusMult);
  const holyDust = Math.max(
    1,
    Math.round(cyclesCompleted * dustPerCycle * bonusMult * IDLE_HOLY_DUST_EFFICIENCY),
  );

  const materials: Partial<Record<ElementId, number>> = {};
  materials[primaryMaterial] = Math.max(1, Math.round(cyclesCompleted * 0.75 * bonusMult));
  if (cyclesCompleted >= 6) {
    const secondary = rng.pick(ELEMENT_IDS);
    materials[secondary] = (materials[secondary] ?? 0) + Math.floor(cyclesCompleted * 0.25);
  }

  const dropCount = Math.min(maxItems, Math.floor(cyclesCompleted / 12));
  const droppedItems: EquipmentItem[] = [];
  for (let i = 0; i < dropCount; i++) {
    droppedItems.push(
      generateEquipmentItem({
        rng,
        itemLevel: Math.max(1, Math.min(save.player.level + 2, area.recommendedLevel + 2)),
      }),
    );
  }

  // Doc 03 §2.4: Idle -> Active DungeonContract reward from Expeditions or >= 4 idle cycles
  let awardedContract: DungeonContract | null = null;
  if ((activity === 'expedition' && cyclesCompleted >= 2) || cyclesCompleted >= 4) {
    awardedContract = rollExpeditionContract(rng, area.recommendedLevel, nowMs);
  }

  // Optional Pinnacle Key from high-tier long offline runs
  let pinnacleKeyDropped = 0;
  if (area.recommendedLevel >= 30 && cyclesCompleted >= 6 && rng.next() < 0.35) {
    pinnacleKeyDropped = 1;
  }

  // Doc 03 §2.4: Post-8h overflow converted into Rested Insight active buff (max 30 minutes)
  const restedInsightSecondsAdded = computeRestedInsightFromOverflow(
    rawElapsedSec,
    MAX_OFFLINE_SECONDS,
  );

  return {
    elapsedSeconds: rawElapsedSec,
    cappedSeconds,
    activity,
    targetName,
    cyclesCompleted,
    essence,
    exp,
    holyDust,
    materials,
    droppedItems,
    clearSpeedBonusRatio,
    awardedContract,
    restedInsightSecondsAdded,
    pinnacleKeyDropped: pinnacleKeyDropped > 0 ? pinnacleKeyDropped : undefined,
  };
}
