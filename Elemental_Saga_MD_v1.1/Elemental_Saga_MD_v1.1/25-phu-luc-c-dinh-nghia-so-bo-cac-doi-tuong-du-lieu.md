| Entity | Trường dữ liệu cốt lõi gợi ý & đã triển khai |
| --- | --- |
| Spell | id, name, elementId, tier, `unlockLevel`, **`role`, `secondaryRole`, `learnRequirement` (`essence`, `materialElement`, `materialCount`, `tomeType`, `tomeCount`), `buff`, `field`, `cc`**, manaCost, cooldown, castTime, targeting (`single/aoe/cone/chain/field/self`), damageProfile, statusEffects, vfxId, audioId, masteryTrack, tags. |
| TalentNodeDef | `id`, `name`, `branch` (`'mage' \| ElementId`), `subBranch`, `tier` (`1..5`), `col` (`0..4`), `maxRank`, `requires`, `requireAny`, `minBranchPoints`, `exclusiveWith`, `itemCost` (`TalentItemCost`: `coreElement`, `coreCount`, `materialElement`, `materialCount`, `astralShards`, `essence`), `keystoneId`, `isBreakthrough`, `isApex`, `mechanicText`, `dropHint`, `statBonus`. |
| ElementStatus | id, elementId, duration, stackLimit, refreshRule, consumeRule, intensity, immunityTags. |
| Reaction | id, inputStatuses, priority, consumePolicy, effectProfile, damageProfile, duration, discoveryReward, vfxId. |
| Boss | id, zoneId, affinity, resistances, phases, patterns, mechanics, rewardTable, unlockCondition. |
| Item | id, slot, itemLevel, rarity, baseStats, affixes, imprint, upgradeLevel, setId. |
| Quest | id, type, prerequisites, objectives, progressRules, rewards (bao gồm `breakthroughCoreElement`, `spellTomeType`), unlocks. |
| PlayerAttributes | `int` (Trí Tuệ), `vit` (Thể Lực), `wis` (Tinh Thần), `agi` (Nhanh Nhẹn) — bảo toàn vĩnh viễn theo `SaveGame.player.attributes`. |
| DungeonFloorLayout | `floor`, `floorName`, `rooms` (sảnh & hành lang), `portal` (`x`, `z`, `unlocked`), `props`, `minX/maxX/minZ/maxZ`, `spawns` theo bậc `normal / elite / boss`, **`events` (`DungeonRoomEvent[]`)**. |
| EnemyDropRateProfile | `tier`, `gearChance`, `materialChance`, `expMult`, `essenceMult`, `holyDustRange`, `astralShardChance`, `rarityWeights` (kèm tỉ lệ rơi Lõi Đột Phá & Cổ Thư cho Tinh Anh/Boss). |
| TowerMutatorProfile | `activeMutators` (`TowerMutatorId[]`, tối đa 3), `hazardRank` (`0..3`), `lootMultiplier` (khóa trần `2.6×`), `expMult`, `essenceMult`, `materialMult`, `runeMult`, `astralMult`, `postureMult`, `playerDmgMult`, `enemyDmgMult`, `manaRegenMult`, `rageGainMult`, `extraElitePacks`. |
| DungeonRoomEvent | `id`, `kind` (`elemental_shrine` \| `cursed_chest` \| `pact_altar` \| `secret_rift`), `roomId` (`wing_w` \| `wing_e`), `x`, `z`, `titleVi`, `descriptionVi`, `colorHex`, `status` (`ready` \| `active` \| `resolved` \| `failed`), `timerRemaining`, `wavesRemaining`. |
| DungeonContract | `id`, `kind` (`forced_cursed_chest` \| `forced_secret_rift` \| `guaranteed_pinnacle_key`), `titleVi`, `descriptionVi`, `rarity`, `createdAt`. |
| PinnacleTrophyRecord | `bossId` (`PinnacleBossId`: `pinnacle_ignis` \| `pinnacle_voltaris` \| `pinnacle_chaos_prime`), `kills`, `fastestClearSec`, `firstClearedAt`, `titleVi`. |
| RiftRecord | `seedCode`, `mode` (`daily` \| `weekly` \| `custom`), `bestFloor`, `fastestClearSec`, `highestReactionCombo`, `updatedAt`, `buildSnapshot` (`level`, `equippedSpells`, `activeMutators`, `spellPower`). |
| ClearSpeed & RestedInsight | `ClearSpeedSnapshot` (`bestClearDps`, `bestBossClearSec`, `bestFloorClearSec`, `updatedAt`) cộng tối đa `+45%` thưởng Idle; `RestedInsightState` (`remainingSeconds` tối đa `1800s`, `expBonusPct: 0.25`, `runeDropBonusPct: 0.15`). |
| CombatSnapshot | trạng thái nhân vật/mục tiêu, `unlockedSpellSlots` (`2..5`), `activeBuffs`, `activeFields`, `bossTelegraph`, `bossPosture`, `playerInvuln`, `perfectDodgeCount`, **`activeMutators`, `mutatorHazardRank`, `mutatorLootMult`, `pinnacleBossId`, `riftSeedCode`, `restedInsightRemainingSec`**, `dungeon` (`DungeonSnapshot` kèm `events`, `nearbyEventId`, `pendingEventChoice`, `activePact`, `riftComboCurrent`, `riftComboMax`), và `CombatVfxEvent`. |
| SaveGame | `saveVersion` (**v4**), metadata, player (`level`, `exp`, `attributes`, `starterElement`, `talents`, `unlockedTalentNodes`), progression (`pityCounters`, **`activeTowerMutators`, `selectedContractId`, `pinnacleTrophies`, `riftRecords`, `clearSpeed`, `restedInsight`**), magic, inventory (`materials`, `breakthroughCores`, `spellTomes`, `runes`, `runeHammers`, `restoreStones`, **`pinnacleKeys`, `dungeonContracts`**, items, relics), idle, settings (`vfxQuality`, `screenShake`, `soundEnabled`, `autoSalvage`). |

Các entity trên đã được chuẩn hóa theo codebase (`src/core/types.ts`). Sử dụng ID ổn định, schema versioning và migration (`saveManager.ts`) để nội dung cũ không bị hỏng khi cập nhật.

