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
| DungeonFloorLayout | `floor`, `floorName`, `rooms` (sảnh & hành lang), `portal` (`x`, `z`, `unlocked`), `props`, `minX/maxX/minZ/maxZ`, `spawns` theo bậc `normal / elite / boss`. |
| EnemyDropRateProfile | `tier`, `gearChance`, `materialChance`, `expMult`, `essenceMult`, `holyDustRange`, `astralShardChance`, `rarityWeights` (kèm tỉ lệ rơi Lõi Đột Phá & Cổ Thư cho Tinh Anh/Boss). |
| CombatSnapshot | trạng thái nhân vật/mục tiêu, `unlockedSpellSlots` (`2..5`), **`activeBuffs` (`ActivePlayerBuff[]`), `activeFields` (`ActiveFieldZone[]`)**, `bossTelegraph`, `playerInvuln`, `perfectDodgeCount`, `dungeon` (`DungeonSnapshot`), và `CombatVfxEvent` (bao gồm `'perfect_dodge'`, `'self'`, `'field'`). |
| SaveGame | `saveVersion` (**v4**), metadata, player (`level`, `exp`, `attributes`, `starterElement`, `talents`, **`unlockedTalentNodes`**), progression, magic, inventory (`materials`, **`breakthroughCores`**, **`spellTomes`**, items, relics), idle, settings (`vfxQuality`, `screenShake`, `soundEnabled`). |

Các entity trên đã được chuẩn hóa theo codebase (`src/core/types.ts`). Sử dụng ID ổn định, schema versioning và migration (`saveManager.ts`) để nội dung cũ không bị hỏng khi cập nhật.

