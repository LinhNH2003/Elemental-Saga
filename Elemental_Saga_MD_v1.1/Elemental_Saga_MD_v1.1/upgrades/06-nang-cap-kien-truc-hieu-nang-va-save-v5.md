# Mục 6 — Nâng Cấp Kiến Trúc Kỹ Thuật, Hiệu Năng, Balance Simulator & Save v5 (v1.5)

- **Trạng thái:** ĐỀ XUẤT
- **Liên kết tài liệu gốc:** [14-luu-tru-du-lieu-va-trai-nghiem-offline.md](../14-luu-tru-du-lieu-va-trai-nghiem-offline.md), [15-kien-truc-ky-thuat-de-xuat.md](../15-kien-truc-ky-thuat-de-xuat.md), [16-can-bang-hieu-nang-va-kiem-thu.md](../16-can-bang-hieu-nang-va-kiem-thu.md)
- **Module dự kiến tác động:** `src/persistence/saveManager.ts`, `src/scene/vfx.ts`, `src/scene/GameViewport.ts`, `src/sim/*`, `src/tests/*`

---

## 1. Mục tiêu thiết kế

Gia cố nền tảng kỹ thuật để **Elemental Saga** vận hành ổn định khi mở rộng lên 100+ tầng Tháp, hàng trăm hiệu ứng đồng thời, nhiều nhánh build phức tạp và hàng chục giờ lưu trữ cục bộ: **mô phỏng cân bằng bằng số liệu định lượng**, **chấm dứt giật khung hình do Garbage Collection**, **nâng cấp Save v5 hỗ trợ đa hồ sơ an toàn**, và **duy trì kỷ luật kiến trúc phân tách thuần**.

---

## 2. Bốn trụ cột nâng cấp chi tiết

### 2.1. Công cụ Mô phỏng Cân bằng Headless (Monte-Carlo Balance Simulator)

Hiện thực hóa mục tiêu tại [16-can-bang-hieu-nang-va-kiem-thu.md](../16-can-bang-hieu-nang-va-kiem-thu.md) bằng một kịch bản chạy thuần Node (`src/tools/balanceSim.ts`, không import React hay Three.js):

- **Khả năng chạy hàng loạt (`batchRun`):** Cho phép cấu hình danh sách build (theo 9 nguyên tố, nhánh Đột Phá Tầng 4, Cổ Vật/Unique Power, chiến thuật Auto AI) và chạy `500–2.000` trận đấu tất định theo seed chỉ trong vài giây.
- **Báo cáo chỉ số cân bằng tự động (JSON / Markdown Summary):**
  - **TTK (Time-To-Kill)** trung bình & phân vị P90 theo từng mốc Cấp (`Lv.10 / 25 / 50 / 80 / 100`) và từng Boss.
  - **Phân rã nguồn sát thương:** Tỉ lệ `% Direct Hit` vs `% DoT` vs `% Reaction` vs `% Field Cross-Reaction` vs `% Keystone`.
  - **Hiệu suất tài nguyên:** Tỉ lệ thời gian cạn MP (`manaStarvationRatio`), tỉ lệ sử dụng từng phép trong 45 phép (phát hiện phép "chết" hoặc phép quá bá).
  - **Kiểm tra ngưỡng báo động (Balance Assertions):** Tự gắn cờ đỏ nếu một nguyên tố vượt quá `+35%` hoặc tụt dưới `-30%` so với trung vị DPS toàn bảng ở cùng mức trang bị.

### 2.2. Tối ưu Hiệu năng 3D: Object Pooling, InstancedMesh & Asset Budget

Khi leo Tháp tầng cao với Ấn Ký `elite_swarm` + `Field × Spell Cross-Reaction` + nhiều `World Loot Orbs`, việc tạo/hủy `THREE.Mesh` liên tục sẽ gây khựng GC trên trình duyệt:

| Thành phần 3D | Vấn đề ở tải cao | Giải pháp kỹ thuật v1.5 |
| --- | --- | --- |
| **Đạn phép, Hạt nổ & Dư chấn** | Tạo/hủy mesh & geometry mỗi lần cast | **Object Pool cố định** (khởi tạo sẵn theo mức `vfxQuality`, tái sử dụng qua trạng thái `active/visible`, `0` allocation trong vòng lặp chiến đấu). |
| **Quái Nhỏ số lượng lớn & Cầu Chiến Lợi Phẩm** | Draw call tăng tuyến tính theo số quái/orb | Dùng **`THREE.InstancedMesh`** cho nhóm hạt, cầu loot và các mảng trụ/vật thể trang trí phòng hầm ngục, giữ tổng draw call mục tiêu **`< 120` trên Mobile** và **`< 220` trên Desktop**. |
| **Tải mô hình GLB (`assetLoader.ts`)** | Chậm tải khi vào trận đầu tiên | Preload theo cụm ưu tiên: **Tier 0** (Pháp Sư + Hub) tải ngay; **Tier 1** (Boss & Vùng hiện tại) tải trước khi mở cổng; **Tier 2** (Boss khác) tải nền rảnh rỗi (*idle prefetch*) có bộ nhớ đệm LRU. |
| **Cập nhật React ↔ Simulation** | Re-render React quá dày mỗi frame | Giữ nhịp đồng bộ snapshot HUD cố định (`15–20 Hz` cho thanh số liệu, tức thời cho sự kiện quan trọng như Né Hoàn Hảo/Lên Cấp), tách rạch ròi với vòng lặp 3D `60 Hz`. |

### 2.3. Nâng cấp Lưu trữ Cục bộ: Save Schema v5 & Đa Hồ Sơ (Multi-Slot Profiles)

Đề xuất mở rộng tầng lưu cho Save v5. Game hiện dùng Save v4 với IndexedDB làm kho chính và `localStorage` làm kho dự phòng. Xem [luồng lưu và phục hồi hiện tại](../14-luu-tru-du-lieu-va-trai-nghiem-offline.md).

1. **Hỗ trợ 3 Ô Lưu (Save Slots `1..3`):**
   - Mỗi slot lưu metadata tóm tắt riêng (`slotName`, `level`, `starterElement`, `highestTowerFloor`, `playTime`, `updatedAt`) để chọn nhanh hồ sơ mà không cần giải mã toàn bộ dữ liệu.
   - Hỗ trợ đặt tên hồ sơ, nhân bản (*Clone Slot* để thử nghiệm build mạo hiểm) và xóa hồ sơ có xác nhận an toàn.
2. **Mở rộng Schema `v4 → v5` (tương thích ngược 100%):**
   - `inventory`: bổ sung `runes` (kho Cổ Ngữ), `temperManuals` (Công thức Tôi Luyện), `pinnacleKeys`, `dungeonContracts`; mở rộng từng `EquipmentItem` thêm `uniquePowerId`, `sockets`, `temperAffix`, `temperCharges`.
   - `progression`: bổ sung `pityCounters`, `bestClearDpsByActivity`, `riftRecords`, `unlockedMutators`.
   - `idle`: bổ sung `restedInsightSeconds`.
   - `settings`: bổ sung `autoSalvage` (`AutoSalvageConfig`), `musicVolume`, `sfxVolume`.
3. **Bảo vệ dữ liệu chống hỏng (Atomic Backup & Checksum):**
   - Tự động lưu bản sao dự phòng **trước khi chạy migration `v4 → v5`** (`backup_pre_v5`) và lưu theo kiểu *double-buffer* (giữ lại bản lưu hợp lệ ngay trước đó nếu tab trình duyệt bị đóng đột ngột giữa lúc ghi).
   - Gắn mã kiểm tra toàn vẹn (`schemaChecksum`) khi Export/Import file JSON; từ chối nạp dữ liệu bị thiếu trường, có giá trị âm/NaN hoặc ID trùng lặp, luôn giữ nguyên save hiện tại nếu Import lỗi.

### 2.4. Mở rộng Bộ Kiểm Thử Tự Động & Kỷ luật Tách Module

1. **Giữ vững 6 quy tắc ranh giới kiến trúc:** `src/sim/` tuyệt đối không import React/Three.js/DOM; mọi cơ chế mới của Mục 1, 2, 3 đều viết thuần trong `src/sim/` trước khi nối vào `src/scene/` và `src/App.tsx`.
2. **Tách nhỏ `src/sim/combatSim.ts` khi bổ sung tính năng:** Để tránh file mô phỏng phình to khó bảo trì, đề xuất tách theo miền chức năng rõ ràng:
   - `src/sim/combat/postureSystem.ts` (Phá Tư Thế & Interrupt)
   - `src/sim/combat/fieldInteractions.ts` (Cộng Hưởng Phép × Vùng Môi Trường)
   - `src/sim/combat/eliteAffixes.ts` (10 biến thể Quái Tinh Anh)
   - `src/sim/combat/autoAi.ts` (5 chiến thuật Auto AI)
3. **Mục tiêu bao phủ kiểm thử tự động:** Nâng từ **35 unit tests** (v1.4) lên **`≥ 60` unit & contract tests** (`node:test` qua `tsx --test`), bao phủ toàn bộ logic mới, tính tất định theo seed, migration `v2 → v3 → v4 → v5` và kịch bản cân bằng cốt lõi.
