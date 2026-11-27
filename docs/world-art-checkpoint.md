# Vật phẩm rơi, vùng phép và hầm ngục — 2026-11-27

Trạng thái: hoàn thành cả ba phần.

- Ưu tiên asset có sẵn theo yêu cầu: tải 6 mẫu kiến trúc/đạo cụ từ kho chính thức KayKit Dungeon Remastered và 5 mẫu cây/bụi/nấm/đá từ Kenney Nature Kit 2.1. Giữ giấy phép CC0, commit KayKit và SHA-256 gói Kenney trong `art/cc0_sources/dungeon/`, `art/cc0_sources/nature/`. Không lưu đường dẫn tải có chữ ký hay phiên truy cập.
- Blender MCP dùng để nhập, chuẩn hóa kích thước, phối màu lá theo palette game, dựng các tài nguyên đặc thù còn thiếu, kiểm tra và xuất ba thư viện. `art/blender/world_assets.blend` là nguồn chỉnh sửa riêng, không ghi đè các file Blender trước đó.
- Loot: dùng 4 model trang bị và 9 tinh thể đã có, bổ sung 10 model tài nguyên. Chọn model theo nội dung gói thưởng, có xuất hiện, lơ lửng, xoay và bay về nhân vật khi nhặt. Không đổi tỉ lệ rơi, phần thưởng hoặc phạm vi nhặt.
- Vùng phép: 9 kiểu theo `EnvironmentalFieldKind`, model 3D, mặt shader động, cảnh báo ranh giới đúng bán kính, chuyển động Spin/Float/Pulse, hỗ trợ màu mutation, fade và chế độ performance. Không đổi sát thương, thời gian hoặc trạng thái phép.
- Cảnh quan: 16 mẫu, 11 theme theo khu vực, bố trí có seed ngoài footprint di chuyển/cổng. Thêm nền nước/dung nham và hạt môi trường. Batch các mesh tĩnh lặp lại bằng InstancedMesh; vật thể nổi vẫn chuyển động độc lập. Asset/mixer của quái từ phần trước được giữ nguyên.
- File chính: `src/content/worldVisualAssets.ts`, `src/scene/lootVisuals.ts`, `environmentFieldVisuals.ts`, `dungeonScenery.ts`, cùng kết nối trong `assetLoader.ts`, `meshes.ts`, `vfx.ts`, `GameViewport.ts`. Không thay schema save hoặc mô phỏng chiến đấu trong phần này.

Kiểm chứng:

- `npm run lint`: qua.
- `npm run build`: qua; còn cảnh báo Vite sẵn có về `__dirname` và bundle lớn.
- `node --import tsx --test src/tests/*.test.ts src/sim/*.test.ts`: 63/63 qua, gồm 5 test mới về chọn loot, phạm vi asset, bố trí cả 11 khu vực, vòng đời vùng phép và nhặt loot.
- Luồng chơi thật: bắt đầu Tháp từ màn hình tiêu đề, bật Auto; quan sát đến tầng 3, có model loot Core/gear/tinh thể/Essence và cảnh quan mới.
- Fixture dùng chính GameViewportEngine: 23/23 loại loot và 9/9 vùng phép nạp model; cả 9 có chuyển động đo từ ma trận; kiểm tra 11/11 theme, mỗi lần chỉ có một root cảnh quan; performance ẩn model vùng phép nhưng giữ mặt/boundary; nhặt loot giữ rồi gỡ sau hiệu ứng. Sau đổi cảnh, loot/field/scenery đều về 0. Không ghi nhận lỗi shader trong fixture. Kết quả tại `art/previews/world_runtime_checks.json`.
- `git diff --check`: qua. Giữ các thay đổi người dùng và phần quái trước đó.

Ảnh xuất từ các thư viện GLB thực: `art/previews/loot_props_preview.png`, `vfx_fields_preview.png`, `dungeon_scenery_preview.png`.

Không còn việc bắt buộc trong phạm vi này. Chưa benchmark trên điện thoại thật; số draw call trong report là phép đo của fixture desktop, không phải chỉ số FPS.
