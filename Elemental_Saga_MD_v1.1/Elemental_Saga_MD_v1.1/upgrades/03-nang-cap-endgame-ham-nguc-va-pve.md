# Mục 3 — Nâng Cấp Endgame Loop, Ấn Ký Hầm Ngục, Sự Kiện Động & Cộng Hưởng Idle (v1.5)

- **Trạng thái:** ĐÃ TRIỂN KHAI & KIỂM THỬ (v1.5 — 60/60 unit tests & browser verified)
- **Liên kết tài liệu gốc:** [10-noi-dung-pve-va-hoat-dong.md](../10-noi-dung-pve-va-hoat-dong.md), [11-idle-expedition-va-offline-rewards.md](../11-idle-expedition-va-offline-rewards.md)
- **Module đã triển khai:** `src/core/types.ts`, `src/content/endgame.ts`, `src/sim/dungeonMap.ts`, `src/sim/combatSim.ts`, `src/sim/offlineCalculator.ts`, `src/persistence/saveManager.ts`, `src/scene/GameViewport.ts`, `src/ui/panels/WorldAndIdlePanels.tsx`, `src/ui/combat/CombatHud.tsx`, `src/ui/modals/GameModals.tsx`, `src/App.tsx`, `src/tests/endgameUpgrade03.test.ts`

---

## 1. Mục tiêu thiết kế

Biến Tháp Hầm Ngục và hệ thống hoạt động PvE của **Elemental Saga** thành một vòng lặp **Endgame có chiều sâu 30–50+ giờ** theo chuẩn ARPG 2025–2026: người chơi chủ động **đánh đổi Rủi ro ↔ Phần thưởng**, mỗi tầng hầm ngục có **sự kiện bất ngờ thay đổi nhịp đi**, có **đỉnh thử thách Pinnacle Boss** để kiểm chứng build hoàn thiện, và **Idle ↔ Active hỗ trợ lẫn nhau** thay vì tách rời.

---

## 2. Bốn trụ cột nâng cấp chi tiết

### 2.1. Hệ thống Ấn Ký Hầm Ngục (Tower Mutators — Risk vs. Reward)

Trước khi bước vào mỗi chặng 3 tầng của Tháp Hầm Ngục (mở từ Tầng 5 trở đi), người chơi có thể kích hoạt tối đa **`3` Ấn Ký Thử Thách (`TowerMutatorId`)**. Mỗi Ấn Ký tăng độ khó bằng cơ chế cụ thể và cộng dồn **Hệ số Thưởng Hiếm (`lootBonus`)**:

| Ấn Ký (`TowerMutatorId`) | Hiệu ứng thử thách | Hệ số thưởng cộng thêm |
| --- | --- | --- |
| `volatile_foes` (**Quái Bất Ổn**) | Quái thường khi chết để lại vùng nổ chậm `1.2s`; Quái Tinh Anh luôn có `+1` Affix. | `+25%` Tỉ lệ rơi Đồ & `+20%` Tinh Hoa |
| `elemental_storm` (**Bão Nguyên Tố**) | Mỗi `18s` sân đấu xuất hiện sét hoặc mưa băng ngẫu nhiên (có telegraph rõ). | `+35%` Tỉ lệ rơi Tinh Thể & Cổ Ngữ |
| `iron_posture` (**Tư Thế Thép**) | Thanh Tư Thế Boss & Tinh Anh tăng `+40%`, sát thương Boss `+20%`. | `+40%` Tỉ lệ rơi **Mảnh Tinh Tú** & **Lõi Đột Phá** |
| `mana_drought` (**Khô Cạn Linh Lực**) | Tốc độ hồi MP nền giảm `-30%`, bù lại kích hoạt Phản Ứng hồi thêm `+12 MP`. | `+30%` EXP & `+25%` Tỉ lệ rơi **Cổ Thư Phép** |
| `elite_swarm` (**Sào Huyệt Tinh Anh**) | Tăng số nhóm Quái Tinh Anh trên tầng từ `2` lên `4` nhóm. | `+50%` Tỉ lệ rơi Epic/Legendary/Mythic |
| `glass_cannon` (**Song Kiếm Đoạt Mệnh**) | Cả Pháp Sư lẫn Kẻ Địch đều gây thêm `+35%` sát thương. | `+30%` Tốc độ tích lũy Nộ & `+35%` thưởng rương cuối tầng |

- **Bậc Mạo Hiểm (Hazard Rank 0–3):** Số Ấn Ký đang kích hoạt tự tính ra `Hazard Rank`, bảo đảm thưởng tăng tương xứng nhưng có trần an toàn (`maxLootMultiplier = 2.6×`) để không phá vỡ kinh tế.

### 2.2. Sự Kiện Phòng Động trong Tháp Hầm Ngục (Dynamic Dungeon Events)

Mỗi bản đồ tầng (`generateDungeonFloor` trong `src/sim/dungeonMap.ts`) sẽ sinh ngẫu nhiên **`1–2` Sự Kiện Phòng (`DungeonRoomEvent`)** tại các sảnh nhánh để việc khám phá bản đồ luôn đáng giá thay vì chạy thẳng lên phòng Boss:

| Loại sự kiện | Mô tả tương tác | Phần thưởng đặc thù |
| --- | --- | --- |
| **Đền Thờ Nguyên Tố (`elemental_shrine`)** | Chạm vào trụ đền để nhận 1 trong 3 phúc lành tạm thời trong tầng (ví dụ: *Vô Hạn Năng Lượng 25s*, *Tốc Độ Thần Phong*, *Mọi Đòn Kèm Chí Mạng 20s*). | Tăng tốc độ càn quét tầng & tạo cảm giác cao trào ngắn hạn. |
| **Rương Nguyền Rủa (`cursed_chest`)** | Mở rương sẽ khóa cửa phòng trong `30s` và triệu hồi 2 đợt quái + 1 Tinh Anh; sống sót/dọn sạch để mở khóa toàn bộ chiến lợi phẩm. | Bảo đảm rơi `1` vật phẩm `Epic+` + Cổ Ngữ hoặc Lõi Đột Phá. |
| **Bàn Thờ Đánh Đổi (`pact_altar`)** | Đề nghị giao kèo Roguelite trong lượt leo: ví dụ *giảm 25% HP tối đa trong tầng này để nhận `+45%` Sát Thương Phản Ứng và `+1` Rương Thưởng sau Boss*. | Tạo quyết định chiến thuật ngay giữa hành trình. |
| **Khe Nứt Bí Mật (`secret_rift`)** | Tỉ lệ `18%` xuất hiện một bức tường nứt/cổng phụ dẫn vào phòng kho báu chứa **Quái Kho Báu (Arcane Mimic)** chạy trốn trong `15s`. | Rơi lượng lớn Bụi Thánh, Mảnh Tinh Tú và Cổ Thư Phép. |

### 2.3. Chế độ Thử Thách Đỉnh Cao (Pinnacle Boss Rush & Seeded Rift Trials)

Bổ sung 2 mục tiêu Endgame rõ ràng sau khi người chơi đạt Cấp 50+ hoặc vượt Tầng 15 Tháp Hầm Ngục:

1. **Pinnacle Guardian Rematch (Thủ Hộ Giác Tỉnh):**
   - Phiên bản giác Tỉnh của các Boss chủ chốt (*IGNIS Giác Tỉnh*, *Voltaris Giác Tỉnh*, *Chaos Prime Tuyệt Đối*) với **3 pha hoàn chỉnh**, tốc độ ra chiêu nhanh hơn và cơ chế kép (ví dụ phá lõi kết hợp né vòng nguyên tố).
   - Yêu cầu tiêu thụ **Chìa Khóa Thử Thách (`PinnacleKey`)** kiếm được từ Tháp Hầm Ngục hoặc Expedition.
   - Phần thưởng: Bảo đảm rơi trang bị **Mythic** có `uniquePowerId`, **Mảnh Tinh Tú**, danh hiệu & chiến tích trưng bày tại Thánh Điện.
2. **Khe Nứt Định Mệnh (Seeded Endless Rift — Offline Challenge):**
   - Sinh chuỗi thử thách theo **mã Seed cố định theo tuần/ngày cục bộ** (tính từ lịch ngày hệ thống, 100% offline, không cần server) hoặc cho phép người chơi tự nhập Seed để đấu lại cùng 1 kịch bản với các build khác nhau.
   - Lưu bảng kỷ lục cá nhân cục bộ (*Best Floor*, *Fastest Clear*, *Highest Reaction Combo*, *Build Snapshot* dùng để đạt kỷ lục).

### 2.4. Cộng hưởng Hai Chiều giữa Idle và Active (Active × Idle Synergy)

Khắc phục điểm yếu phổ biến của Hybrid Idle RPG (Idle và Active tách rời nhau):

| Chiều tương tác | Cơ chế cụ thể | Giá trị gameplay |
| --- | --- | --- |
| **Active → Idle (`Clear-Speed Snapshot`)** | Khi người chơi đánh tay vượt Boss hoặc Tầng Tháp nhanh hơn kỷ lục cũ, hệ thống lưu lại `bestClearDps` và tăng hiệu suất thưởng Offline/Boss Farm tương ứng (tối đa `+45%`). | Tối ưu build và đánh tay giỏi giúp treo máy lời hơn rõ rệt. |
| **Idle → Active (`Expedition Intel & Contracts`)** | Hoàn thành tuyến **Expedition** ngoài tài nguyên cơ bản còn mang về **Khế Ước Hầm Ngục (`DungeonContract`)** — vật phẩm kích hoạt tầng Tháp đặc biệt có sẵn *Rương Nguyền*, *Khe Nứt Bí Mật* hoặc *Chìa Khóa Pinnacle Boss*. | Quay lại game sau giờ làm việc luôn có một trận chiến "ngon" để chơi chủ động ngay. |
| **Tích trữ Năng Lượng Nghỉ Ngơi (`Rested Insight`)** | Thời gian offline vượt trần `8 giờ` không mất trắng hoàn toàn mà chuyển hóa thành tối đa `30 phút` buff **Tĩnh Tâm** (`+25% EXP` & `+15%` tỉ lệ rơi Cổ Ngữ) cho phiên chơi tay kế tiếp. | Giảm áp lực FOMO, đúng tinh thần *Offline-first thân thiện*. |

---

## 3. Ảnh hưởng dữ liệu & Tiêu chí kiểm chứng

- **Bổ sung kiểu dữ liệu (`src/core/types.ts`):** `TowerMutatorId`, `DungeonRoomEvent`, `DungeonContract`, `PinnacleBossId`, `RiftRecord`, `RestedInsightState`.
- **Kiểm thử tự động bắt buộc (headless `node:test`):**
  1. Tổ hợp `TowerMutatorId` tính đúng `Hazard Rank`, không vượt trần `maxLootMultiplier = 2.6×` và áp dụng đúng vào simulation.
  2. `generateDungeonFloor` với cùng seed luôn sinh ra cùng bố cục phòng và `DungeonRoomEvent` hợp lệ (không đè lên phòng khởi đầu hoặc phòng Boss).
  3. `offlineCalculator.ts` tính chính xác thưởng `Clear-Speed Snapshot`, cấp `DungeonContract` và chuyển hóa thời gian vượt cap 8h thành `RestedInsight` (có trần tối đa `30 phút`).
  4. Kỷ lục Seeded Rift lưu đúng không ghi đè thành tích cao hơn và giữ nguyên tính tất định theo seed.
