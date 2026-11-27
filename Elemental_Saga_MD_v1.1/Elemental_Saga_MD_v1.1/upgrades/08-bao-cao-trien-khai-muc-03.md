# Báo Cáo Triển Khai Nâng Cấp v1.5 — Mục 03 (Endgame Loop, Ấn Ký Hầm Ngục, Sự Kiện Động & Cộng Hưởng Idle)

- **Trạng thái:** ĐÃ TRIỂN KHAI & KIỂM THỬ (Hoàn tất 100% tiêu chí nghiệm thu)
- **Ngày cập nhật:** 27/11/2026
- **Phạm vi đã hoàn thành:** [Mục 3 — Nâng cấp Endgame Loop, Ấn Ký Hầm Ngục, Sự Kiện Động & Cộng Hưởng Idle](03-nang-cap-endgame-ham-nguc-va-pve.md)
- **Tài liệu gốc đã đồng bộ:** [10-noi-dung-pve-va-hoat-dong.md](../10-noi-dung-pve-va-hoat-dong.md), [11-idle-expedition-va-offline-rewards.md](../11-idle-expedition-va-offline-rewards.md), [16-can-bang-hieu-nang-va-kiem-thu.md](../16-can-bang-hieu-nang-va-kiem-thu.md), [25-phu-luc-c-dinh-nghia-so-bo-cac-doi-tuong-du-lieu.md](../25-phu-luc-c-dinh-nghia-so-bo-cac-doi-tuong-du-lieu.md)
- **Tình trạng kiểm thử:** `60/60` unit tests (`node:test`) đạt (trong đó `7/7` test mới cho Mục 3), `tsc --noEmit` (`0` lỗi), `npm run build` thành công, kiểm thử giao diện & 3D trực tiếp trên trình duyệt Chromium (`0` lỗi console).

---

## 1. Tóm tắt 4 trụ cột đã triển khai

### 1.1. Hệ thống Ấn Ký Hầm Ngục (Tower Mutators — Risk vs. Reward)
- Mở khóa từ **Tầng 5** Tháp Hầm Ngục trở đi (hoặc bật chế độ Dev); cho phép kích hoạt tối đa **`3` Ấn Ký (`TowerMutatorId`)** cùng lúc thông qua bộ chọn **Ấn Ký Hầm Ngục** tại *Bản Đồ Thế Giới*.
- Triển khai đầy đủ **6 Ấn Ký** tại `src/content/endgame.ts` và tích hợp trực tiếp vào `CombatSimulation`:
  1. `volatile_foes` (**Quái Bất Ổn**): Quái thường chết để lại vùng nổ trễ `1.2s`; Quái Tinh Anh luôn nhận thêm `+1` Affix (`+25%` rơi Đồ & `+20%` Tinh Hoa).
  2. `elemental_storm` (**Bão Nguyên Tố**): Mỗi `18s` sân đấu xuất hiện vùng Sét/Băng ngẫu nhiên có telegraph rõ (`+35%` Tinh Thể & Cổ Ngữ).
  3. `iron_posture` (**Tư Thế Thép**): Thanh Tư Thế Boss & Tinh Anh tăng `+40%`, sát thương Boss `+20%` (`+40%` Mảnh Tinh Tú & Lõi Đột Phá).
  4. `mana_drought` (**Khô Cạn Linh Lực**): Hồi Mana nền `-30%`, bù lại kích hoạt Phản Ứng hồi ngay `+12 MP` (`+30%` EXP & `+25%` Cổ Thư Phép).
  5. `elite_swarm` (**Sào Huyệt Tinh Anh**): Tăng số nhóm Quái Tinh Anh trên tầng từ `2` lên `4` nhóm (`+50%` rơi Epic/Legendary/Mythic).
  6. `glass_cannon` (**Song Kiếm Đoạt Mệnh**): Cả Pháp Sư lẫn Kẻ Địch gây `+35%` sát thương (`+30%` tốc độ nạp Nộ & `+35%` thưởng rương cuối tầng).
- **Bậc Mạo Hiểm (`Hazard Rank 0–3`) & Trần Kinh Tế:** `computeTowerMutatorProfile` tự động khử trùng lặp, giới hạn tối đa 3 Ấn Ký và khóa cứng hệ số thưởng tại trần **`maxLootMultiplier = 2.6×`** để bảo vệ cân bằng kinh tế.

### 1.2. Sự Kiện Phòng Động 3D trong Tháp Hầm Ngục (Dynamic Dungeon Events)
- Mỗi bản đồ tầng (`generateDungeonFloor`) sinh tất định **`1–2` Sự Kiện Phòng (`DungeonRoomEvent`)** theo seed và **chỉ đặt tại các sảnh nhánh (`wing_w`, `wing_e`)** — tuyệt đối không bao giờ đè lên sảnh khởi đầu (`entry`) hoặc Thánh Sảnh Trùm (`sanctum`).
- Triển khai đủ **4 loại sự kiện** kèm trụ hiệu ứng 3D phát sáng (`GameViewport.ts`), chấm kim cương màu trên **Minimap**, nút tương tác nhanh / phím **`E`** và hộp thoại lựa chọn trên `CombatHud`:
  1. **Đền Thờ Nguyên Tố (`elemental_shrine`):** Chọn 1 trong 3 phúc lành tạm thời (*Vô Hạn Năng Lượng 25s*, *Tốc Độ Thần Phong*, *Mọi Đòn Kèm Chí Mạng 20s*).
  2. **Rương Nguyền Rủa (`cursed_chest`):** Triệu hồi 2 đợt quái phục kích + 1 Tinh Anh trong bộ đếm `30s`; dọn sạch để nhận bảo đảm `1` trang bị bậc `Epic+` cùng Cổ Ngữ hoặc Lõi Đột Phá.
  3. **Bàn Thờ Đánh Đổi (`pact_altar`):** Giao kèo Roguelite chọn giữa hy sinh `-25% HP tối đa` trong tầng để nhận `+45%` Sát Thương Phản Ứng + `+1` Rương Thưởng sau Boss, hoặc giao kèo mạo hiểm khác.
  4. **Khe Nứt Bí Mật (`secret_rift`):** Tỉ lệ `18%` tự nhiên (hoặc chắc chắn xuất hiện khi kích hoạt *Khế Ước*) triệu hồi **Quái Kho Báu (Arcane Mimic)** bỏ chạy trong `15s`; hạ gục trước khi tẩu thoát rơi lượng lớn Bụi Thánh, Mảnh Tinh Tú và Cổ Thư Phép.

### 1.3. Chế Độ Thử Thách Đỉnh Cao (Pinnacle Boss Rematch & Seeded Endless Rift)
- **Tái Đấu Thủ Hộ Giác Tỉnh (`PinnacleBossId`):**
  - Mở khóa ở **Cấp 50+** hoặc **Tháp Tầng 15+**, tiêu thụ **`1 Chìa Khóa Thủ Hộ (PinnacleKey)`** mỗi lượt (nhặt từ Trùm Tầng Tháp hoặc Expedition).
  - Gồm 3 Boss giác tỉnh **3 giai đoạn** tốc độ cao với cơ chế kép: **IGNIS Giác Tỉnh** (Lõi Nhiệt + Vòng Lửa Kép), **Voltaris Giác Tỉnh** (Trụ Sét Liên Kết + Sấm Phán Xét) và **Chaos Prime Tuyệt Đối** (Luân Chuyển Nguyên Tố + Vòng An Toàn).
  - Phần thưởng: Bảo đảm rơi trang bị **Thần Thoại (Mythic)** mang `uniquePowerId` đặc trưng của Boss, lượng lớn **Mảnh Tinh Tú**, cùng **Chiến Tích & Danh Hiệu** lưu vĩnh viễn và trưng bày tại *Nhiệm Vụ → Phòng Trưng Bày*.
- **Khe Nứt Định Mệnh (`Seeded Endless Rift` — 100% Offline):**
  - Hỗ trợ 3 chế độ Seed hoàn toàn ngoại tuyến: **Seed Hằng Ngày (`DAY-YYYYMMDD`)**, **Seed Hằng Tuần (`WK-YYYY-WXX`)** và **Seed Tự Nhập**.
  - Cùng một mã Seed luôn tái tạo chính xác bố cục phòng, danh sách quái và sự kiện phòng giống hệt nhau để so sánh hiệu năng giữa các build.
  - Tự động ghi nhận kỷ lục cá nhân cục bộ (`RiftRecord`: *Best Floor*, *Fastest Clear*, *Highest Reaction Combo*, *Build Snapshot*) thông qua hàm `mergeRiftRecord` **không bao giờ ghi đè giảm thành tích cao hơn**, đồng thời hiển thị bảng kỷ lục tại cả *Bản Đồ → Khe Nứt Định Mệnh* lẫn *Phòng Trưng Bày*.

### 1.4. Cộng Hưởng Hai Chiều Active × Idle (Active × Idle Synergy)
- **Active → Idle (`Clear-Speed Snapshot`):** Đánh tay vượt Boss hoặc Tầng Tháp nhanh sẽ cập nhật `bestClearDps` qua `updateClearSpeedSnapshot`, cộng thưởng trực tiếp hiệu suất thu hoạch ngoại tuyến lên tới trần **`+45%` (`1.45×`)**.
- **Idle → Active (`DungeonContract` & `PinnacleKey`):** Các tuyến Expedition / thu hoạch ngoại tuyến có tỉ lệ mang về **Khế Ước Hầm Ngục** (3 loại: ép xuất hiện *Rương Nguyền*, *Khe Nứt Bí Mật*, hoặc đảm bảo *Chìa Khóa Thủ Hộ* trên lượt leo Tháp kế tiếp) và **Chìa Khóa Thủ Hộ**.
- **Tĩnh Tâm (`Rested Insight`):** Thời gian ngoại tuyến vượt trần `8 giờ` không bị mất trắng mà chuyển hóa thành tối đa **`30 phút` (`1800s`)** buff **Tĩnh Tâm** (`+25% EXP` và `+15%` tỉ lệ rơi Cổ Ngữ) tiêu hao dần trong lúc chiến đấu chủ động và hiển thị trực tiếp trên `CombatHud`, `IdlePanel` và `OfflineReportModal`.

---

## 2. Các module đã tạo / cập nhật (Mục 03)

- `src/content/endgame.ts` — Danh mục 6 Tower Mutators & `computeTowerMutatorProfile`, định nghĩa Shrine/Pact/Contracts, 3 Pinnacle Bosses, bộ sinh Seed Daily/Weekly offline, `mergeRiftRecord`, `updateClearSpeedSnapshot`, `computeClearSpeedIdleBonus`, `addRestedInsightSeconds`.
- `src/core/types.ts` & `src/persistence/saveManager.ts` — Bổ sung đầy đủ kiểu dữ liệu Mục 3 (`TowerMutatorId`, `DungeonRoomEvent`, `DungeonContract`, `PinnacleBossId`, `PinnacleTrophyRecord`, `RiftRecord`, `ClearSpeedSnapshot`, `RestedInsightState`) và hydrate an toàn trên **Save v4** (`CURRENT_SAVE_VERSION = 4`).
- `src/sim/dungeonMap.ts` — Sinh tất định `DungeonRoomEvent` tại sảnh nhánh (`wing_w`, `wing_e`), áp dụng `elite_swarm` (+2 nhóm Tinh Anh) và `volatile_foes` (+1 Affix cho Tinh Anh), hỗ trợ ép sự kiện theo `DungeonContract`.
- `src/sim/combatSim.ts` — Thực thi đầy đủ hiệu ứng 6 Mutators, tương tác 4 loại Sự Kiện Phòng Động (Shrine, Cursed Chest 2 đợt 30s, Pact Altar, Arcane Mimic 15s), chiến đấu 3 Pinnacle Boss 3 pha, chế độ `rift` theo seed + chuỗi Combo Phản Ứng và tiêu thụ/cộng thưởng buff `Tĩnh Tâm`.
- `src/sim/offlineCalculator.ts` — Tích hợp thưởng `Clear-Speed Snapshot` (trần `+45%`), rơi `DungeonContract` / `PinnacleKey`, và chuyển hóa thời gian vượt cap 8h thành `Rested Insight` (trần `30 phút`).
- `src/scene/GameViewport.ts` — Dựng trụ 3D phát sáng cho 4 loại Sự Kiện Phòng Động trên sàn hầm ngục và tối ưu tốc độ khung hình trên Software WebGL.
- `src/ui/panels/WorldAndIdlePanels.tsx`, `src/ui/combat/CombatHud.tsx`, `src/ui/modals/GameModals.tsx`, `src/App.tsx` — Giao diện chọn Ấn Ký & Khế Ước, 3 tab *Tháp / Thủ Hộ Giác Tỉnh / Khe Nứt Định Mệnh*, thẻ Cộng Hưởng Active × Idle, Phòng Trưng Bày Chiến Tích & Kỷ Lục Rift, HUD chiến đấu (huy hiệu Seed/Mutator/Tĩnh Tâm/Pinnacle, chấm sự kiện Minimap, tương tác phím `E` & modal chọn Shrine/Pact).
- `src/tests/endgameUpgrade03.test.ts` — `7` bộ test tự động bao phủ toàn bộ tiêu chí kiểm chứng của Doc 03 §3.

---

## 3. Kết quả kiểm chứng (Verification Summary)

| Hạng mục kiểm chứng | Kết quả | Chi tiết |
| --- | --- | --- |
| **Unit Tests (`node:test`)** | **60 / 60 PASS** | Toàn bộ 6 file test (`sim.test.ts`, `talentTree.test.ts`, `talentTreeViewModel.test.ts`, `combatUpgrade01.test.ts`, `itemizationUpgrade02.test.ts`, `endgameUpgrade03.test.ts`) đạt `100%`. |
| **TypeScript Check (`tsc --noEmit`)** | **0 lỗi** | Không còn lỗi kiểu dữ liệu hay import thiếu trên toàn bộ dự án. |
| **Production Build (`npm run build`)** | **Thành công** | Biên dịch sạch toàn bộ bundle Vite/React/Three.js. |
| **Kiểm thử trình duyệt (Chromium 1440×900)** | **0 lỗi console** | Xác minh trực tiếp: bật 2–3 Ấn Ký Hầm Ngục (`Bậc 3 · Loot ×2.60`), vào **Khe Nứt Định Mệnh** hiển thị hầm ngục 3D với `17/17` quái (`elite_swarm`), chấm sự kiện ở 2 sảnh nhánh trên Minimap & huy hiệu `Seed DAY-...`, vào trận 3D **IGNIS Giác Tỉnh** với thanh Thế Thủ & nhãn `★ THỦ HỘ GIÁC TỈNH`, tua offline 10 giờ chuyển hóa `+18 phút Tĩnh Tâm` + rơi `Khế Ước: Khe Nứt Bí Mật`, và kiểm tra **Phòng Trưng Bày** hiển thị Chiến Tích Pinnacle & Kỷ Lục Rift. |

---

## 4. Hạng mục tiếp theo (Chưa triển khai)

- **[Mục 5 — Đồ họa 3D, VFX, Khí quyển Vùng & Âm thanh Đa lớp](05-nang-cap-do-hoa-3d-vfx-va-am-thanh.md)**
- **[Mục 6 — Kiến trúc Kỹ thuật, Pooling, Balance Simulator & Save v5](06-nang-cap-kien-truc-hieu-nang-va-save-v5.md)**
