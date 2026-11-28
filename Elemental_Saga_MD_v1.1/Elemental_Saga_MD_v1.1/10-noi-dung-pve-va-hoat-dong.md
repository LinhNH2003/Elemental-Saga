Phần này mô tả bản đang triển khai. Định hướng cho đợt nâng cấp tiếp theo nằm trong [đặc tả Tháp Hầm Ngục và phần thưởng](30-nang-cap-thap-ham-nguc-va-phan-thuong.md).

### 9.1. Quái Nhỏ, Quái To (Tinh Anh) và Bảng Tỉ Lệ Rơi Đồ (ĐÃ TRIỂN KHAI)

Mỗi tầng hầm ngục gồm nhiều nhóm quái phân bậc rõ rệt cả về kích thước, hành vi chiến đấu lẫn tỉ lệ rơi trang bị (`ENEMY_DROP_RATES` trong `src/sim/dungeonMap.ts`):

- **Quái Nhỏ (`normal` — Swarmer cận chiến & Ranged tầm xa):** Xuất hiện theo bầy trong các sảnh và hành lang phụ, tạo nhịp farm EXP/Essence liên tục.
- **Quái To · Tinh Anh (`elite` — Warden):** Kích thước lớn, máu dày, có vùng cảnh báo tấn công diện rộng (telegraph), bảo vệ các sảnh nhánh và kho báu.
- **Trùm Tầng (`boss` — Floor Boss):** Trấn giữ Thánh Sảnh Boss ở phía Bắc bản đồ; sử dụng kỹ năng nhiều phase và mở khóa **Cổng Sang Tầng Kế Tiếp** khi bị hạ gục.

| Bậc Quái | Tỉ lệ rơi Trang bị | Phân bổ Phẩm chất Trang bị | Nguyên liệu Nguyên tố | Hệ số EXP / Essence | Holy Light Dust | Tỉ lệ Astral Shard |
| --- | --- | --- | --- | --- | --- | --- |
| **Quái Nhỏ (`normal`)** | **22%** | Common 64% · Rare 30% · Epic 6% | 32% | `1.0×` / `1.0×` | 0 | 0% |
| **Quái To · Tinh Anh (`elite`)** | **62%** | Rare 44% · Epic 40% · Legendary 14% · Mythic 2% | 100% | `3.6×` / `3.5×` | 1–3 | 8% |
| **Trùm Tầng (`boss`)** | **100%** | Rare 16% · Epic 44% · Legendary 30% · Mythic 10% | 100% | `8.5×` / `8.2×` | 3–6 | 65% |

Vật phẩm rơi ra xuất hiện trực tiếp dưới dạng **Cầu Chiến Lợi Phẩm 3D (World Loot Orbs)** có màu theo phẩm chất trên mặt sàn hầm ngục; người chơi di chuyển lại gần để tự động hút nhặt và nhận thông báo trực tiếp trên bảng **Loot/EXP Feed**.

### 9.2. Boss và Guardian

Boss là điểm mốc tiến trình vùng và tầng tháp. Mỗi boss có theme, lore, nguyên tố chủ đạo, phase, pattern, vùng telegraph cảnh báo và phần thưởng riêng. Bên cạnh chế độ Tháp Hầm Ngục, người chơi vẫn có thể vào trực tiếp **Đấu Trường Boss** để khiêu chiến từng Guardian độc lập.

### 9.3. Tháp Hầm Ngục Thám Hiểm — Explorable Tower Dungeon (ĐÃ TRIỂN KHAI)

Thế giới PvE chính được nâng cấp thành **Tháp Hầm Ngục 3D nhiều tầng** với bản đồ rộng cho từng màn chơi:

- **Bản đồ rộng đa phòng & hành lang:** Mỗi tầng (`generateDungeonFloor`) trải trên khoảng 78 × 101 đơn vị, với 14 phòng và hành lang. Từ Sảnh Trung Tâm, hai cánh Đông và Tây đều có cầu dẫn lên Tiền Điện Cổ Ngữ. Chỉ cần hạ một trong hai **Tinh Anh giữ ấn** để mở khóa lối vào Điện Thủ Hộ.
- **Địa hình và bản đồ nhỏ:** Đá chắn buộc nhân vật và quái đi vòng. Sương trên một cây cầu làm tốc độ đi bộ giảm 42%. Người chơi có thể né xuyên dải sương hoặc đi sát phần cầu khô. Bản đồ nhỏ có thể phóng to để xem chú giải, hai Tinh Anh giữ ấn và trạng thái cổng. HUD đổi mục tiêu khi cổng mở và báo làm chậm khi người chơi đi vào sương.
- **Nhịp thử thách ở tầng 1 của Tháp:** Quái ở hành lang đầu là cơ hội thử hai phép khởi đầu. Tinh Anh giữ ấn có đòn địa chấn báo trước và giáp giới hạn sát thương mỗi Tuyệt Kỹ ở 50% máu tối đa của chúng. Aetherion bắt đầu giao chiến khi người chơi đã vào điện. Ở 55% máu, Trùm chuyển pha và tạo xung chấn có cảnh báo. Người chơi cần né khỏi vòng xung chấn, sau đó đối phó với các đòn đánh dồn dập hơn.
- **Thám hiểm & Farm đồ liên mạch (Zero-Reset):** Người chơi có thể mở bảng **Túi / Chỉ Số** ngay giữa hầm ngục để trang bị ngay món đồ vừa nhặt, cộng điểm `INT / VIT / WIS / AGI`, rồi tiếp tục càn quét.
- **Chuyển tầng không reset:** Sau khi hạ gục Trùm Tầng, **Cổng Sang Tầng `N+1`** mở ra ở phía Bắc (hoặc bấm nút chuyển tầng trên HUD). Toàn bộ cấp độ, EXP, chỉ số RPG, trang bị và tài nguyên được giữ nguyên khi tiến lên tầng sâu hơn với độ khó và phẩm chất rơi đồ cao hơn.

### 9.4. Survival Arena

Survival là chế độ vượt wave. Sau mỗi cụm wave, người chơi chọn một trong ba buff ngẫu nhiên. Buff chỉ có hiệu lực trong lượt chạy hiện tại, tạo build tạm thời và khiến mỗi lượt khác nhau. Kết quả có thể dựa trên wave cao nhất, thời gian sống và mục tiêu phụ.

### 9.5. Quest

| Loại nhiệm vụ | Mục tiêu thiết kế | Ví dụ |
| --- | --- | --- |
| Main Quest | Dẫn dắt story và mở khóa | Đánh bại Guardian vùng Hỏa. |
| Side Quest | Khuyến khích thử cơ chế/build | Kích hoạt 3 reaction khác nhau trong một encounter. |
| Daily/Rotating | Tạo mục tiêu ngắn hạn; không bắt buộc online liên tục | Hoàn thành 2 dungeon đã mở. |
| Achievement | Ghi nhận cột mốc dài hạn | Khám phá đủ reaction hoặc mastery một phép. |

Quest objective cần có progress event rõ ràng. Nhiệm vụ không nên yêu cầu thao tác mơ hồ; cần hiển thị tiến độ, điều kiện hoàn thành và phần thưởng trước khi nhận.

### 9.6. Quy mô nội dung mục tiêu

Mục tiêu đầy đủ đề xuất: 18–24 main boss, 15–20 sub-boss, 25–35 quái thường, 12–15 dungeon, 35–45 main quest, 50–70 side quest, 60–80 achievement. Đây là quy mô dài hạn, không phải phạm vi MVP.

### 9.7. Gói Nâng Cấp Endgame, Ấn Ký Hầm Ngục & Sự Kiện Động v1.5 (ĐÃ TRIỂN KHAI)

Chi tiết đặc tả & báo cáo nghiệm thu tại [Mục 3 — Nâng cấp Endgame Loop, Ấn Ký Hầm Ngục & Sự kiện Động](upgrades/03-nang-cap-endgame-ham-nguc-va-pve.md) và [Báo cáo Triển khai Mục 03](upgrades/08-bao-cao-trien-khai-muc-03.md):

- **Ấn Ký Hầm Ngục (`TowerMutatorId` — mở từ Tầng 5+):** Cho phép kích hoạt tối đa `3` trong `6` biến thể thử thách (*Quái Bất Ổn `volatile_foes`, Bão Nguyên Tố `elemental_storm`, Tư Thế Thép `iron_posture`, Khô Cạn Linh Lực `mana_drought`, Sào Huyệt Tinh Anh `elite_swarm`, Song Kiếm Đoạt Mệnh `glass_cannon`*). Hệ thống tự tính **Bậc Mạo Hiểm (`Hazard Rank 0–3`)** và khóa trần hệ số thưởng ở **`maxLootMultiplier = 2.6×`**.
- **Sự Kiện Phòng Động 3D (`DungeonRoomEvent`):** Mỗi tầng Tháp sinh tất định `1–2` sự kiện theo seed và **chỉ đặt tại các sảnh nhánh (`wing_w`, `wing_e`)** (không đè lên phòng khởi đầu hay Thánh Sảnh Boss), hiển thị trụ 3D phát sáng, chấm kim cương trên Minimap và nút tương tác / phím `E`:
  - **Đền Thờ Nguyên Tố (`elemental_shrine`):** Chọn 1 trong 3 phúc lành tạm thời (*Vô Hạn Năng Lượng 25s*, *Tốc Độ Thần Phong*, *Chí Mạng Tuyệt Đối 20s*).
  - **Rương Nguyền Rủa (`cursed_chest`):** Triệu hồi 2 đợt phục kích + 1 Tinh Anh trong `30s`; dọn sạch nhận chắc chắn `1` trang bị `Epic+` cùng Cổ Ngữ hoặc Lõi Đột Phá.
  - **Bàn Thờ Đánh Đổi (`pact_altar`):** Chọn giao kèo Roguelite (ví dụ `-25% HP tối đa` đổi `+45%` ST Phản Ứng & `+1` Rương Thưởng sau Boss).
  - **Khe Nứt Bí Mật (`secret_rift`):** Tỉ lệ `18%` (hoặc ép bằng Khế Ước) triệu hồi **Arcane Mimic** bỏ chạy `15s`; hạ gục rơi nhiều Bụi Thánh, Mảnh Tinh Tú và Cổ Thư Phép.
- **Tái Đấu Thủ Hộ Giác Tỉnh (`PinnacleBossId`):** Mở khóa từ Cấp 50+ hoặc Tháp Tầng 15+, tiêu thụ `1 Chìa Khóa Thủ Hộ (PinnacleKey)` để đấu 3 Boss 3 pha (*IGNIS Giác Tỉnh*, *Voltaris Giác Tỉnh*, *Chaos Prime Tuyệt Đối*); bảo đảm rơi trang bị **Thần Thoại** có `uniquePowerId`, Mảnh Tinh Tú và lưu **Chiến Tích / Danh Hiệu** trưng bày tại *Phòng Trưng Bày*.
- **Khe Nứt Định Mệnh (`Seeded Endless Rift` — 100% Offline):** Hỗ trợ Seed Hằng Ngày (`DAY-YYYYMMDD`), Seed Hằng Tuần (`WK-YYYY-WXX`) và Seed Tự Nhập; cùng seed tái tạo chính xác bố cục/quái/sự kiện và lưu kỷ lục cá nhân cục bộ (`RiftRecord`: *Best Floor*, *Fastest Clear*, *Highest Reaction Combo*, *Build Snapshot*) theo nguyên tắc không bao giờ ghi đè giảm thành tích cao hơn.

