Kiến trúc cần phân tách simulation, rendering, UI, content và persistence. Mục tiêu là dễ mở rộng số lượng reaction/boss/item mà không làm logic gameplay phụ thuộc vào scene hoặc component UI.

| Module | Trách nhiệm và ranh giới |
| --- | --- |
| src/app | Composition root, route/screen orchestration, bootstrap. |
| src/core | EventBus, CommandBus, clock, configuration, seeded random, shared types. |
| src/sim | Pure gameplay rules: combat, boss, spells, elements, reactions, character, progression, equipment, crafting, relic, dungeon, quest, expedition, idle, economy. |
| src/content | Data-driven definitions cho spell, element, reaction, boss, zone, quest, item, relic và balance tables. |
| src/scene | Three.js renderer, entities, animation, camera, environment, VFX, shaders. |
| src/audio | Audio manager, sound definitions, spatial/positional audio nếu cần. |
| src/persistence | IndexedDB adapter, SaveManager, schema validation, migration, offline calculator. |
| src/ui | React UI theo feature; phát command và subscribe state/events. |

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
