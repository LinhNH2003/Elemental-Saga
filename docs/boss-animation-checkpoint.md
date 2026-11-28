# Boss models và hoạt ảnh — 2026-11-27

Trạng thái: hoàn thành.

- Nâng cấp đủ 11 Boss với 88 clip: Idle, Walk, Attack, Cast, Hit, Stagger, Phase, Death.
- Tải 7 model có rig từ Quaternius Ultimate Monsters: Mushroom King (Sylvanus), Demon (Ignis), Squidle (Leviatha), Birb (Voltaris), Dragon (Zephyra), Goleling Evolved (Terranos), Dragon Evolved (Chaos Prime). Giữ và bổ sung clip cho 4 model KayKit Aetherion, Glacieris, Solaris, Umbrax.
- Nguồn chính thức: https://quaternius.com/packs/ultimatemonsters.html ; bản tác giả phát hành: https://poly.pizza/bundle/Ultimate-Monsters-Bundle-5oyGWAmOB6 . CC0; URL tải và SHA-256 ở `art/cc0_sources/bosses/source.json`, giấy phép kèm nguồn trong cùng thư mục. Google Drive chính thức giới hạn lượt tải; dùng bản phân phối Poly Pizza của tác giả.
- Blender MCP 5.3 đã nhập, kiểm tra rig/pose, chỉnh màu hệ, thêm crest theo xương đầu, chuẩn hóa và xuất GLB. File chỉnh sửa riêng: `art/blender/boss_assets.blend`. Không thay file Blender gốc.
- Compiler điền TRS tĩnh cho các xương không có key trong clip nguồn. Điều này tránh Blender giữ pose của clip trước khi chuyển các NLA track thưa key. Khi kiểm tra clip rời, reset pose trước khi gán action và kiểm tra lại bản GLB bằng renderer game.
- `BossAnimationController` nối hoạt ảnh với cả đấu trường và hầm ngục: di chuyển, hướng nhìn, tiến độ telegraph, trúng đòn có giới hạn tần suất, choáng/vỡ thế, chuyển phase và chết. Chết ưu tiên cao nhất; giữ pose rồi fade. Tín hiệu attack/hit/phase chỉ bổ sung snapshot, không đổi save schema hoặc thời điểm gây sát thương.
- Đo kích thước trong không gian model trước khi gắn vào actor để tránh model bị kéo về tâm map. Kích thước lấy từ thân thay vì vũ khí/crest. Đường hiệu chỉnh sàn lấy mẫu 120 Hz từ GLB cuối trong Three.js; trộn theo các action thực sự đang được lên lịch, giữ chuyển động bay riêng.
- Hiển thị chiến thắng thêm 2.2 giây để clip chết dài nhất và fade hoàn tất. Khi đánh lại cùng Boss, tạo controller/material mới. Hủy tải trễ khi actor bị dispose; chỉ giải phóng material/skeleton của bản clone và geometry của placeholder, giữ cache dùng chung.

## Dựng lại

1. Từ root chạy `node art/scripts/build-boss-assets.mjs`.
2. Qua Blender MCP chạy `art/scripts/finish-boss-assets.py`.
3. Chạy `npm run dev` và `python art/scripts/serve-boss-qa.py`; mở `http://localhost:3011/art/previews/boss-qa.html`. Trang QA dùng renderer thật nhưng không nhận HMR để tránh bị ngắt bởi công việc khác trong workspace.
4. `sampleBossGrounding` trong `art/scripts/sample-boss-grounding.js` đo các GLB đã normalize. Ghi `curves` vào `src/content/bossGrounding.json`, tải lại trang, rồi chạy `validateBossGrounding`. Luôn kiểm tra sample hữu hạn; không dùng tab QA cũ sau khi thay assetLoader hoặc model.

## Kiểm chứng

- Renderer thật: đủ 11 Boss trong đấu trường và 11 Boss hầm ngục; chuyển trạng thái, thời gian telegraph, biến đổi xương, giữ 11 xác rồi dọn hết. Report: `art/previews/boss-runtime-checks.json`.
- Lấy mẫu lại 56 clip đứng đất ở 60 Hz: không clip nào xuyên quá 2 cm, sai số lớn nhất khoảng 2.7 mm. Các Boss bay giữ độ cao lơ lửng. Báo cáo clip/pose ở `art/previews/boss-motion-report.json`; đường sàn ở `art/previews/boss-grounding-report.json`.
- Ảnh trực tiếp trong renderer: `art/previews/boss-lineup-preview.jpg`.
- Kiểm tra đánh lại cùng Boss tạo rig mới, rig cũ đã dispose; tải model hoàn tất trễ không gắn lại vào actor đã hủy. Khi kết thúc: không còn dungeon rig và arena rig đã dispose.
- `npm run lint`: qua. `node --import tsx --test src/tests/*.test.ts src/sim/*.test.ts`: 109/109 qua, gồm 4 test Boss. Test Boss bổ sung kiểm tra đủ TRS ở mọi joint, thời gian hiển thị chiến thắng đủ cho Death/fade và loại action đã dừng khỏi đường hiệu chỉnh sàn.
- `npm run build`: qua; còn cảnh báo Vite về `__dirname`, bundle lớn và thời gian plugin. `git diff --check`: qua, chỉ có cảnh báo quy đổi LF/CRLF.
- Giữ nguyên các thay đổi tiến triển nhân vật, phép thuật, PvE và UI đang được thực hiện song song trong workspace.
- Chưa benchmark trên thiết bị di động thật hoặc kiểm tra mọi tổ hợp crossfade dưới mọi hiệu ứng chiến đấu.

Không còn việc bắt buộc trong phạm vi này.

## Kiểm tra trước commit — 2026-11-28

Chỉ stage phần Boss, tách các hunk trong App, types, viewport và simulation khỏi công việc nhân vật/phép thuật/PvE/UI khác. Xuất đúng Git index ra thư mục tạm để kiểm tra độc lập: `npm run lint` qua, 74/74 test qua (gồm 4 test Boss), `npm run build` qua với các cảnh báo Vite đã ghi ở trên. Con số 109 ở lần kiểm chứng trước bao gồm các test của công việc song song trong workspace.
