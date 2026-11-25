Kiến trúc cần phân tách simulation, rendering, UI, content và persistence. Mục tiêu là dễ mở rộng số lượng reaction/boss/item mà không làm logic gameplay phụ thuộc vào scene hoặc component UI.

| Module | Trách nhiệm và ranh giới (ĐÃ TRIỂN KHAI) |
| --- | --- |
| `src/App.tsx` | Composition root, điều phối màn hình (Title, Sanctum, Boss Arena, Tower Dungeon), đồng bộ tức thì combat snapshot (bao gồm `perfectDodgeCount`), quản lý save và âm thanh. |
| `src/core` | `types.ts` (shared domain types, `CombatSnapshot`, `DungeonSnapshot`, `PlayerAttributes`, `CombatVfxEvent`), `random.ts` (Seeded RNG). |
| `src/sim` | Pure gameplay simulation độc lập khung hình: `combatSim.ts` (Boss & Dungeon combat, `isTimedDodgeInTelegraph`, AI 5 chiến thuật), `dungeonMap.ts` (sinh bản đồ đa phòng, va chạm tường, bảng rơi đồ `ENEMY_DROP_RATES`), `characterStats.ts` (tính chỉ số RPG `INT/VIT/WIS/AGI` & cấp độ), `reactionEngine.ts`, `damageResolver.ts`, `crafting.ts`, `offlineCalculator.ts`, `touchInput.ts` (logic joystick & bố cục radial cluster). |
| `src/content` | Data-driven definitions cho 9 nguyên tố (`elements.ts`), 27 phép (`spells.ts`), 27 aspects (`aspects.ts`), 53 reactions (`reactions.ts`), 11 khu vực/boss (`areas.ts`), trang bị/set/relic (`equipment.ts`) và bảng thiên phú (`talents.ts`). |
| `src/scene` | Three.js renderer (`GameViewport.ts`), nạp mô hình GLB (`assetLoader.ts`), vật liệu (`materials.ts`), thực thể 3D (`meshes.ts`), shader & VFX (`vfx.ts`, `vfxShaders.ts`), hỗ trợ cả sân Đấu Trường lẫn Tháp Hầm Ngục đa phòng và phản hồi camera/chữ nổi 3D cho Né Hoàn Hảo. |
| `src/audio` | `soundEngine.ts` (Web Audio synthesizer cho SFX tung phép, phản ứng, nhặt đồ, lên cấp và Né Hoàn Hảo). |
| `src/persistence` | `saveManager.ts` (lưu tự động, kiểm định schema và migration save v2 → v3 bảo toàn tiến trình RPG & hành trang). |
| `src/ui` | React UI tối ưu Mobile Landscape: `combat/CombatHud.tsx` (HUD 3 vùng, Minimap, cụm kỹ năng hình quạt, VFX viền Né Hoàn Hảo), `combat/VirtualJoystick.tsx`, `hub/SanctumDock.tsx`, `panels/*`, `modals/GameModals.tsx`, `shared/RotateDeviceOverlay.tsx`, `shared/ConfirmButton.tsx`, `shared/ElementIcons.tsx`. |
| `src/tests` | `sim.test.ts` — Bộ kiểm thử tự động (`node:test`) chạy headless, tất định cho toàn bộ logic simulation, layout cảm ứng và né đúng thời điểm. |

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
