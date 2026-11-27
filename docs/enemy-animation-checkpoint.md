# Quái thường và Tinh Anh — 2026-11-27

Trạng thái: hoàn thành.

- Thêm 7 model GLB theo archetype, 35 clip hoạt ảnh xương, phụ kiện theo tay và texture nhúng. Tìm/tải thêm Minion, Rogue, Warrior, gậy, nỏ, khiên và kiếm từ kho KayKit Skeletons chính thức, ghim commit và giữ giấy phép CC0. Tái sử dụng nguồn KayKit Medium/Large hiện có cho Brute, Warden và Bomber.
- Dùng Blender MCP 5.3 để kiểm tra rig/pose, chỉnh cách cầm gậy, lấy mẫu chân và lưu nguồn chỉnh sửa tại `art/blender/enemy_assets.blend`. Không thay file Blender gốc. Root-height curves sửa xuyên sàn mà không đổi chuyển động chiến đấu.
- `src/content/enemyAssets.ts`: ánh xạ model và kích thước. `src/scene/enemyAnimation.ts`: bộ điều khiển Idle/Walk/Attack/Hit/Death, đồng bộ telegraph, ưu tiên chết và giữ pose rồi fade. `assetLoader.ts`, `meshes.ts`, `GameViewport.ts`: nạp/clone rig độc lập, thay placeholder, tô màu hệ, giữ xác và giải phóng tài nguyên. `types.ts`, `combatSim.ts`: bộ đếm tấn công/trúng đòn tạm thời cho snapshot; không đổi save schema, AI, sát thương hoặc loot.
- `art/scripts/` chứa compiler và hướng dẫn dựng lại, preview và đo chuyển động. Danh mục được bổ sung vào `art/asset-manifest.json`; nguồn tải được ghi trong `art/cc0_sources/enemies/source.json`.

Kiểm chứng cuối:

- `npm run lint`: qua.
- `npm run build`: qua; còn cảnh báo Vite hiện có về `__dirname` và kích thước bundle.
- `node --import tsx --test src/tests/*.test.ts src/sim/*.test.ts`: 58/58 qua, gồm 5 test mới cho state, telegraph, ưu tiên chết, tính độc lập, asset xương/texture và tín hiệu từ mô phỏng thực.
- Browser: vào Tháp từ màn hình tiêu đề, bật Auto, đã đi từ tầng 1 sang tầng 2 và quan sát đi/đánh/trúng/chết. Fixture dùng chính `GameViewportEngine` kiểm tra cả 7 archetype qua 5 trạng thái, giữ 7 xác khi đang chết rồi gỡ hết sau clip/fade. Góc khớp thay đổi thực ở cả 7 model. Kết quả: `art/previews/enemy_runtime_checks.json`.
- Blender: lấy mẫu 35 clip; các khung đi bộ đã kiểm tra có đáy mesh ở mặt sàn (sai số làm tròn gần 0). Kết quả: `art/previews/enemy_motion_checks.json`; ảnh: `art/previews/enemy_lineup.png`.
- `git diff --check`: qua. Giữ nguyên các thay đổi người dùng có sẵn ở `.mcp.json`, `.codex/`, `docs/` và file zip.

Không còn việc bắt buộc trong phạm vi này. Chưa benchmark trên thiết bị di động thật hoặc đánh giá mọi khung hình của mọi clip.
