### 13.1. Lưu cục bộ

IndexedDB được đề xuất làm kho save chính vì hỗ trợ dữ liệu có cấu trúc và dung lượng lớn hơn LocalStorage. LocalStorage chỉ nên dùng cho tùy chọn nhỏ nếu cần. Persistence layer phải độc lập với UI và simulation.

### 13.2. Save Schema (v4 — ĐÃ TRIỂN KHAI)

| Nhóm dữ liệu | Nội dung |
| --- | --- |
| metadata | `saveVersion` (`4`), createdAt, updatedAt, playTime, lastOfflineTimestamp. |
| player | Level, EXP, `attributes` (`int/vit/wis/agi`), `starterElement`, `talents` (90 nút thiên phú), `unlockedTalentNodes` (danh sách nút đã khai mở vĩnh viễn bằng vật phẩm), currencies (`essence`, `holyDust`, `astralShards`). |
| progression | Unlocked zones, bosses, dungeons, quests (bao gồm thưởng Lõi Đột Phá & Cổ Thư), achievements, `pityCounters`, **`activeTowerMutators`**, **`selectedContractId`**, **`pinnacleTrophies`**, **`riftRecords`**, **`clearSpeed`**, **`restedInsight`**. |
| magic | Unlocked spells (tới 45 phép), equipped spells (`2..5` ô theo cấp), mastery, aspects, reaction journal. |
| inventory | Items (gồm `uniquePowerId`, `sockets`, `temperAffix`, `temperCharges`, `locked`), equipment slots, 9 elemental `materials`, **9 `breakthroughCores`**, **3 `spellTomes`** (`support/control/environment`), **`runes`**, **`runeHammers`**, **`restoreStones`**, **`pinnacleKeys`**, **`dungeonContracts`**, relics. |
| idle | Active expeditions, selected farming activity, last claim state. |
| settings | Audio (`soundEnabled`, `sfxVolume`), graphics (`vfxQuality`), `screenShake`, `autoSalvage`, control preferences, language. |

### 13.3. Autosave và transaction

Autosave tại các mốc quan trọng: nhận thưởng, nâng cấp, thay trang bị, mở khóa thiên phú/phép, điều chế tại Lò Rèn, hoàn thành quest và thay đổi cài đặt. Với thao tác tiêu hao tài nguyên, cập nhật inventory và currency cần được ghi theo transaction để tránh trường hợp trừ tiền nhưng không nhận vật phẩm.

### 13.4. Export/Import

- Export tạo file JSON có version và metadata.

- Import phải validate schema, kiểm tra dữ liệu bắt buộc và cảnh báo nếu save không tương thích.

- Trước khi import cần tạo backup save hiện tại.

- Không chấp nhận object có giá trị âm, ID trùng hoặc item không hợp lệ.

- Hiển thị lỗi dễ hiểu và không ghi đè save tốt nếu import thất bại.

### 13.5. Migration và phục hồi (ĐÃ TRIỂN KHAI `v2 → v3 → v4`)

Mỗi phiên bản save có hàm migration kế tiếp tại `src/persistence/saveManager.ts`:
- `v2 → v3`: Mở rộng 5 Build Presets, tách `eclipse_sanctum`, khởi tạo Aspects và thuộc tính RPG.
- `v3 → v4`: Giữ nguyên toàn bộ cấp độ, trang bị, phép và tiến trình; tự động khởi tạo kho `breakthroughCores` (tặng kèm 1 Lõi theo nguyên tố khởi đầu), `spellTomes` (mặc định 1 Thư Phụ Trợ + 1 Thư Môi Trường), `unlockedTalentNodes` và làm sạch các ID thiên phú cũ để tương thích cây 90 nút 5 tầng.
Nếu dữ liệu hỏng, hệ thống thử bản sao lưu gần nhất và thông báo rõ; không tự âm thầm reset tiến trình.

### 13.6. Save Slot

CHỜ XÁC NHẬN số lượng save slot. R&D cần đề xuất cách lưu nhiều profile, cách đặt tên, xóa slot và backup. Việc reset phải có xác nhận hai bước hoặc yêu cầu nhập từ khóa để tránh thao tác nhầm.

### 13.7. Dự thảo Save Schema v5 & Đa Hồ Sơ (v1.5 — ĐỀ XUẤT)

Chi tiết đặc tả đầy đủ tại [Mục 6 — Nâng cấp Kiến trúc Kỹ thuật & Save v5](upgrades/06-nang-cap-kien-truc-hieu-nang-va-save-v5.md):

- **Đa hồ sơ (`3` Save Slots):** Mỗi ô lưu có metadata tóm tắt riêng (`slotName`, `level`, `starterElement`, `highestTowerFloor`, `playTime`, `updatedAt`), hỗ trợ nhân bản (*Clone Slot*) để thử nghiệm build và xóa có xác nhận an toàn.
- **Migration `v4 → v5` tương thích ngược 100%:** Mở rộng `inventory` (`runes`, `temperManuals`, `pinnacleKeys`, `dungeonContracts`, thuộc tính `uniquePowerId / sockets / temperAffix / temperCharges` trên trang bị), `progression` (`pityCounters`, `bestClearDpsByActivity`, `riftRecords`, `unlockedMutators`), `idle` (`restedInsightSeconds`) và `settings` (`autoSalvage`, `musicVolume`, `sfxVolume`).
- **Bảo vệ chống hỏng dữ liệu:** Tự động sao lưu `backup_pre_v5` trước migration, ghi theo cơ chế *double-buffer* và gắn `schemaChecksum` kiểm định toàn vẹn khi Export/Import JSON.
