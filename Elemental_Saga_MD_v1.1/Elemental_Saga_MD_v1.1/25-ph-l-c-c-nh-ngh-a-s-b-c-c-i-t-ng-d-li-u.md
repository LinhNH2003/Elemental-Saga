| Entity | Trường dữ liệu cốt lõi gợi ý |
| --- | --- |
| Spell | id, name, elementId, tier, manaCost, cooldown, castTime, targeting, damageProfile, statusEffects, vfxId, audioId, masteryTrack, tags. |
| ElementStatus | id, elementId, duration, stackLimit, refreshRule, consumeRule, intensity, immunityTags. |
| Reaction | id, inputStatuses, priority, consumePolicy, effectProfile, damageProfile, duration, discoveryReward, vfxId. |
| Boss | id, zoneId, affinity, resistances, phases, patterns, mechanics, rewardTable, unlockCondition. |
| Item | id, slot, itemLevel, rarity, baseStats, affixes, imprint, upgradeLevel, setId. |
| Quest | id, type, prerequisites, objectives, progressRules, rewards, unlocks. |
| SaveGame | version, metadata, player, progression, magic, inventory, idle, settings. |

Các entity trên chỉ là gợi ý để R&D chuẩn hóa theo codebase. Cần dùng ID ổn định, schema versioning và validation để nội dung cũ không bị hỏng khi cập nhật.
