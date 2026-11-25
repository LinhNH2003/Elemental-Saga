| Nhóm | Dữ liệu đã xuất hiện trong ý tưởng | Việc R&D cần làm rõ |
| --- | --- | --- |
| Player | Level, EXP, currency, mana, shield, upgrades. | HP/defense, stat source, level curve, reset behavior. |
| Combat | Spells, cooldowns, boss HP, elemental counter, marks, DoT, debuff, mana drain. | Status schema, boss phase, damage resolver, effect stacking. |
| Collection | Equipment, inventory 40 slots, aspects, discovered reactions. | Inventory expansion, item identity, duplicate rules, storage schema. |
| Equipment | 4 slots, rarity, 8 affix groups, imprint, +0 to +15, reroll, rarity upgrade, chest, dismantle. | Rarity naming, affix pool, cost curve, failure rules. |
| Economy | Essence, Holy Light Dust, 9 elemental materials. | Source/sink, caps, loot rates, crafting recipes. |
| Architecture | src/sim, src/scene, src/audio, React UI/App. | Audit actual source, dependency boundaries, migration plan. |

Inventory 40 slot là thông số từ thiết kế gốc. Cần xác nhận đây là giới hạn cứng, giới hạn ban đầu hay có thể mở rộng; khi đầy inventory cần có quy tắc xử lý loot (tự động dismantle, gửi kho, hoặc không nhận).
