| Entity | Trường dữ liệu cốt lõi gợi ý & đã triển khai |
| --- | --- |
| Spell | id, name, elementId, tier, `unlockLevel`, manaCost, cooldown, castTime, targeting, damageProfile, statusEffects, vfxId, audioId, masteryTrack, tags. |
| ElementStatus | id, elementId, duration, stackLimit, refreshRule, consumeRule, intensity, immunityTags. |
| Reaction | id, inputStatuses, priority, consumePolicy, effectProfile, damageProfile, duration, discoveryReward, vfxId. |
| Boss | id, zoneId, affinity, resistances, phases, patterns, mechanics, rewardTable, unlockCondition. |
| Item | id, slot, itemLevel, rarity, baseStats, affixes, imprint, upgradeLevel, setId. |
| Quest | id, type, prerequisites, objectives, progressRules, rewards, unlocks. |
| PlayerAttributes | `int` (Trí Tuệ), `vit` (Thể Lực), `wis` (Tinh Thần), `agi` (Nhanh Nhẹn) — bảo toàn vĩnh viễn theo `SaveGame.player.attributes`. |
| DungeonFloorLayout | `floor`, `floorName`, `rooms` (sảnh & hành lang), `portal` (`x`, `z`, `unlocked`), `props`, `minX/maxX/minZ/maxZ`, `spawns` theo bậc `normal / elite / boss`. |
| EnemyDropRateProfile | `tier`, `gearChance`, `materialChance`, `expMult`, `essenceMult`, `holyDustRange`, `astralShardChance`, `rarityWeights`. |
| CombatSnapshot | trạng thái nhân vật/mục tiêu, `unlockedSpellSlots` (`2..5` theo cấp độ), `bossTelegraph`, `playerInvuln`, `perfectDodgeCount` (kích hoạt VFX viền `CombatHud`), `dungeon` (`DungeonSnapshot`), và `CombatVfxEvent` (bao gồm `'perfect_dodge'`). |
| SaveGame | version (v3), metadata, player (`level`, `exp`, `attributes`, `starterElement`), progression, magic, inventory, idle, settings (`vfxQuality`, `screenShake`, `soundEnabled`). |

Các entity trên đã được chuẩn hóa theo codebase (`src/core/types.ts`). Sử dụng ID ổn định, schema versioning và migration (`saveManager.ts`) để nội dung cũ không bị hỏng khi cập nhật.

