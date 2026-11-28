### 13.1. Lưu cục bộ

Game lưu một hồ sơ **Save v4** trên thiết bị. IndexedDB là kho chính. Game dùng `localStorage` để giữ bản phản chiếu khi khả dụng và làm kho dự phòng khi IndexedDB không ghi được. Nếu kho dự phòng có bản mới hơn, game ưu tiên bản đó khi đọc. [Tầng lưu trữ](../../src/persistence/saveStorage.ts)

### 13.2. Save Schema (v4 — ĐÃ TRIỂN KHAI)

| Nhóm dữ liệu | Nội dung |
| --- | --- |
| metadata | `saveVersion` (`4`), `createdAt`, `updatedAt`, `playTimeSeconds`. |
| player | Cấp, EXP, `attributes` (`int/vit/wis/agi`), nguyên tố khởi đầu, thiên phú, các nút đã khai mở bằng vật phẩm, bộ phép đã lưu, Thăng Hoa, Tinh Linh và tiền tệ. |
| progression | Unlocked zones, bosses, dungeons, quests (bao gồm thưởng Lõi Đột Phá & Cổ Thư), achievements, `pityCounters`, **`activeTowerMutators`**, **`selectedContractId`**, **`pinnacleTrophies`**, **`riftRecords`**, **`clearSpeed`**, **`restedInsight`**. |
| magic | Phép đã học, phép trang bị và Cổ Ngữ Hỗ Trợ theo ô, Thông Thạo, Tiến Hóa, bậc Đột Phá (`spellRanks`), Khía Cạnh, nhật ký phản ứng và thí nghiệm đã lưu. [Tiến trình chiêu thức](32-nang-cap-va-dot-pha-chieu-thuc.md) |
| inventory | Items (gồm `uniquePowerId`, `sockets`, `temperAffix`, `temperCharges`, `locked`), equipment slots, 9 elemental `materials`, **9 `breakthroughCores`**, **3 `spellTomes`** (`support/control/environment`), **`runes`**, **`runeHammers`**, **`restoreStones`**, **`pinnacleKeys`**, **`dungeonContracts`**, relics. |
| idle | Hoạt động, khu vực hoặc Boss được chọn và mốc tính thời gian offline `lastLogoutAt`. |
| settings | `muted`, `sfxVolume`, `animationQuality`, `screenShake`, `hudScale`, gợi ý phản ứng, tùy chọn joystick, tự động chiến đấu và tự phân giải đồ. |

Xem [kiểu dữ liệu SaveGame](../../src/core/types.ts) để biết trường bắt buộc và tùy chọn.

### 13.3. Autosave và transaction

- Game tự lưu khi tiến trình thay đổi, khi tạm dừng, khi trang bị ẩn hoặc rời trang và mỗi 60 giây trong phiên chơi đang hiển thị. Mỗi lần ghi lưu chung tiến trình, vật phẩm và tiền tệ.
- Nếu tab khác đã ghi tiến trình mới hơn, tab hiện tại báo xung đột. Nếu ghi thất bại, game giữ dữ liệu trong phiên và cung cấp nút xuất JSON trên màn tạm dừng.
- Phần thưởng offline và mốc thời gian nhận thưởng được lưu cùng nhau. Báo cáo chỉ hiện sau khi ghi thành công. Nếu lượt ghi thất bại, phần thưởng chưa nhận vẫn có thể được tính lại lần tải tiếp theo.

### 13.4. Export/Import

- Trong **Cài Đặt**, có thể xuất JSON kèm phiên bản, chọn tệp để nhập hoặc dán nội dung JSON.
- Game kiểm tra phiên bản, các trường bắt buộc và dữ liệu như tài nguyên âm, ID vật phẩm trùng hoặc tham chiếu trang bị sai ô. Chỉ báo nhập thành công khi bản mới và bản sao của tiến trình trước đó đã được ghi.
- **Khôi Phục Bản Sao Trước Khi Nhập** nạp lại bản trước lần nhập hoặc khôi phục gần nhất. Khi khôi phục thành công, tiến trình vừa thay thế trở thành bản sao kế tiếp.

### 13.5. Migration và phục hồi (ĐÃ TRIỂN KHAI `v2 → v3 → v4`)

Mỗi phiên bản save có hàm migration kế tiếp tại `src/persistence/saveManager.ts`:
- `v2 → v3`: Mở rộng 5 Build Presets, tách `eclipse_sanctum`, khởi tạo Aspects và thuộc tính RPG.
- `v3 → v4`: Giữ nguyên toàn bộ cấp độ, trang bị, phép và tiến trình; tự động khởi tạo kho `breakthroughCores` (tặng kèm 1 Lõi theo nguyên tố khởi đầu), `spellTomes` (mặc định 1 Thư Phụ Trợ + 1 Thư Môi Trường), `unlockedTalentNodes` và làm sạch các ID thiên phú cũ để tương thích cây 90 nút 5 tầng.

Trước khi nâng phiên bản, game giữ bản gốc để phục hồi. Khi bản chính thiếu hoặc hỏng, game lần lượt thử bản chính ở kho còn lại, bản trước khi nhập hoặc khôi phục, rồi bản trước khi nâng phiên bản. Nếu có bản lỗi và không tìm được bản hợp lệ, màn phục hồi cho xuất dữ liệu gốc hoặc xác nhận tạo tiến trình mới. Khi tạo tiến trình mới, game cất bản lỗi trong cùng lần ghi. Nếu việc phục hồi gặp lỗi ghi hoặc bản lưu đến từ phiên bản game mới hơn, màn phục hồi chỉ cho xuất dữ liệu.

### 13.6. Save Slot

Game hiện dùng một hồ sơ. Đặt lại tiến trình trong Cài Đặt cần xác nhận. Thiết kế nhiều hồ sơ được mô tả ở mục dự thảo bên dưới.

### 13.7. Dự thảo Save Schema v5 & Đa Hồ Sơ (v1.5 — ĐỀ XUẤT)

Chi tiết đặc tả đầy đủ tại [Mục 6 — Nâng cấp Kiến trúc Kỹ thuật & Save v5](upgrades/06-nang-cap-kien-truc-hieu-nang-va-save-v5.md):

- **Đa hồ sơ (`3` Save Slots):** Mỗi ô lưu có metadata tóm tắt riêng (`slotName`, `level`, `starterElement`, `highestTowerFloor`, `playTime`, `updatedAt`), hỗ trợ nhân bản (*Clone Slot*) để thử nghiệm build và xóa có xác nhận an toàn.
- **Migration `v4 → v5` tương thích ngược 100%:** Mở rộng `inventory` (`runes`, `temperManuals`, `pinnacleKeys`, `dungeonContracts`, thuộc tính `uniquePowerId / sockets / temperAffix / temperCharges` trên trang bị), `progression` (`pityCounters`, `bestClearDpsByActivity`, `riftRecords`, `unlockedMutators`), `idle` (`restedInsightSeconds`) và `settings` (`autoSalvage`, `musicVolume`, `sfxVolume`).
- **Bảo vệ chống hỏng dữ liệu:** Tự động sao lưu `backup_pre_v5` trước migration, ghi theo cơ chế *double-buffer* và gắn `schemaChecksum` kiểm định toàn vẹn khi Export/Import JSON.
