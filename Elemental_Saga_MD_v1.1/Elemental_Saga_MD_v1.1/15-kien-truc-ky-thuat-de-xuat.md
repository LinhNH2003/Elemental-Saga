Kiến trúc cần phân tách simulation, rendering, UI, content và persistence. Mục tiêu là dễ mở rộng số lượng reaction/boss/item mà không làm logic gameplay phụ thuộc vào scene hoặc component UI.

| Module | Trách nhiệm và ranh giới (ĐÃ TRIỂN KHAI) |
| --- | --- |
| `src/App.tsx` | Composition root, điều phối màn hình (Title, Sanctum, Boss Arena, Tower Dungeon), nối hành động Cây Thiên Phú (`upgradeTalentNode`, `resetTalentPoints`), học phép bằng Cổ Thư (`learnSpellWithItems`), Điều Chế Lò Rèn (`synthesizeBreakthroughCore`, `synthesizeSpellTome`), thưởng Lõi/Cổ Thư từ Boss/Tháp/Quest và đồng bộ tức thì combat snapshot. |
| `src/core` | `types.ts` (shared domain types: `TalentNodeDef`, `TalentItemCost`, `SpellRole`, `SpellLearnRequirement`, `ActivePlayerBuff`, `ActiveFieldZone`, `CombatSnapshot`, `DungeonSnapshot`, `PlayerAttributes`, `CombatVfxEvent`), `random.ts` (Seeded RNG). |
| `src/sim` | Pure gameplay simulation độc lập khung hình: `talentTree.ts` (luật cây 5 tầng, kiểm tra vật phẩm, loại trừ Tầng 4, tẩy điểm giữ mở khóa, học phép theo Cổ Thư & Điều Chế), `talentTreeViewModel.ts` (view-model yêu cầu vật phẩm từng nút, tiến độ 5 tầng & truy vết đường nối tổ tiên/con), `combatSim.ts` (Boss & Dungeon combat, Buff/Khiên, 9 Vùng Môi Trường 3D, CC, 30 Keystones, `isTimedDodgeInTelegraph`, AI 5 chiến thuật đa vai trò), `dungeonMap.ts` (sinh bản đồ đa phòng, va chạm tường, bảng rơi đồ + Lõi Đột Phá/Cổ Thư), `characterStats.ts`, `reactionEngine.ts`, `damageResolver.ts`, `crafting.ts`, `offlineCalculator.ts`, `touchInput.ts`. |
| `src/content` | Data-driven definitions cho 9 nguyên tố (`elements.ts`), **45 phép đa vai trò** (`spells.ts` + `SPELL_ROLE_META`), 27 aspects (`aspects.ts`), 53 reactions (`reactions.ts`), 11 khu vực/boss (`areas.ts`), trang bị/set/relic (`equipment.ts`) và **90 nút Thiên Phú 5 tầng / 10 nhánh** (`talents.ts`). |
| `src/scene` | Three.js renderer (`GameViewport.ts`), nạp mô hình GLB (`assetLoader.ts`), vật liệu (`materials.ts`), thực thể 3D (`meshes.ts`), shader & VFX (`vfx.ts`, `vfxShaders.ts` — hỗ trợ vòng sáng tự cường hóa, vùng trận địa môi trường 3D, Lôi Trụ nổi và phản hồi Né Hoàn Hảo). |
| `src/audio` | `soundEngine.ts` (Web Audio synthesizer cho SFX tung phép, phản ứng, nhặt đồ, lên cấp và Né Hoàn Hảo). |
| `src/persistence` | `saveManager.ts` (lưu tự động, kiểm định schema và migration save **v2 → v3 → v4** bảo toàn tiến trình RPG, hành trang, Lõi Đột Phá, Cổ Thư và mở khóa thiên phú). |
| `src/ui` | React UI tối ưu Desktop & Mobile Landscape: `panels/TalentTreeView.tsx` (khung Cây Thiên Phú 5 tầng với Thanh Mốc bên trái, SVG path tracing, vật phẩm đột phá trên từng nút & Inspector), `panels/MagicAndLabPanels.tsx` (`MagicLibraryPanel` khung `xl`, lọc 5 vai trò & 9 nguyên tố), `panels/ForgeAndInventoryPanels.tsx` (Điều Chế Lõi/Cổ Thư & trưng bày Vật Phẩm), `combat/CombatHud.tsx` (HUD 3 vùng, dải Buff & Vùng Môi Trường sống, Minimap, cụm kỹ năng hình quạt, VFX viền Né Hoàn Hảo), `combat/VirtualJoystick.tsx`, `hub/SanctumDock.tsx`, `modals/GameModals.tsx`, `shared/*`. |
| `src/tests` & `src/sim/*.test.ts` | Bộ **35 unit tests** tự động (`node:test` qua `tsx --test`): `src/tests/sim.test.ts` (24 tests), `src/sim/talentTree.test.ts` (8 tests) và `src/sim/talentTreeViewModel.test.ts` (3 tests). |

### 14.1. Quy tắc phụ thuộc

- sim không import React, Three.js hoặc browser-specific rendering code.

- scene nhận state/event từ simulation và chỉ hiển thị; không quyết định damage/loot.

- content không chứa logic thực thi; chỉ chứa dữ liệu cấu hình.

- persistence là cổng duy nhất đọc/ghi save.

- UI không sửa trực tiếp domain state; thao tác thông qua command/use case.

- Core không được trở thành nơi chứa mọi logic; chỉ giữ primitive dùng chung.

### 14.2. Simulation và fast-forward

Simulation nên có thể chạy theo tick hoặc bước thời gian độc lập với FPS. Với offline, hệ thống có thể chạy mô phỏng rút gọn hoặc công thức thống kê. Cần có interface thống nhất nhận config gồm seed, deltaTime và maxDuration; trả về kết quả gồm victory, duration, totalDamage, reactionsTriggered và rewards.

### 14.3. Seeded RNG

Các hệ thống loot, crit, random buff và simulation test nên dùng RNG có seed. Điều này cho phép tái lập bug, so sánh balance trước/sau và chạy batch simulation.

### 14.4. Observability

Dù là game offline, cần log/debug overlay cho combat event, reaction trigger, reward calculation, save migration và performance. Có thể tắt ở production hoặc chỉ bật qua developer mode.

### 14.5. Nâng Cấp Kiến Trúc, Đồ Họa 3D/VFX, Pooling & Balance Simulator (v1.5 — ĐỀ XUẤT)

Chi tiết đặc tả đầy đủ tại [Mục 5 — Đồ họa 3D, VFX & Âm thanh](upgrades/05-nang-cap-do-hoa-3d-vfx-va-am-thanh.md) và [Mục 6 — Kiến trúc, Hiệu năng & Save v5](upgrades/06-nang-cap-kien-truc-hieu-nang-va-save-v5.md):

- **Tách miền `src/sim/combat/*`:** Chuẩn bị tách `postureSystem.ts`, `fieldInteractions.ts`, `eliteAffixes.ts`, `autoAi.ts` để giữ simulation thuần, sạch và dễ bảo trì.
- **Công cụ cân bằng Headless (`src/tools/balanceSim.ts`):** Chạy batch `500–2.000` trận đấu tất định theo seed để xuất báo cáo TTK, nguồn sát thương, tỉ lệ cạn MP và phát hiện sai lệch cân bằng giữa 9 nguyên tố.
- **Tối ưu Three.js (`Object Pool` + `InstancedMesh`):** Bể tái sử dụng cố định cho đạn/hạt/đèn `PointLight` (tối đa `3`), `InstancedMesh` cho vật thể lặp & cầu loot, phân cấp 4 tầng VFX ưu tiên Boss Telegraph, khí quyển 11 vùng (`BiomeAtmosphereProfile`) và Web Audio đa lớp thích ứng theo phase Boss.
- **Kiểm thử mở rộng:** Nâng từ `35` lên `≥ 60` unit & contract tests tự động (`node:test`).
