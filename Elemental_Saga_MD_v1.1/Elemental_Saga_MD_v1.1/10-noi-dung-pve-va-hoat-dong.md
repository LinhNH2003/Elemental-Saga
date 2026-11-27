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

- **Bản đồ rộng đa phòng & hành lang:** Mỗi tầng (`generateDungeonFloor`) sinh ra nhiều đại sảnh nối liền bằng hành lang (Sảnh Khởi Đầu, Sảnh Trung Tâm, các Sảnh Nhánh chứa Quái Tinh Anh và Thánh Sảnh Trùm ở phía Bắc) có va chạm tường chính xác và **Minimap góc phải trên** hiển thị vị trí người chơi, quái theo bậc, vật phẩm rơi và cổng tầng.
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

### 9.7. Gói Nâng Cấp Endgame, Ấn Ký Hầm Ngục & Sự Kiện Động v1.5 (ĐỀ XUẤT)

Chi tiết đặc tả đầy đủ tại [Mục 3 — Nâng cấp Endgame Loop, Ấn Ký Hầm Ngục & Sự kiện Động](upgrades/03-nang-cap-endgame-ham-nguc-va-pve.md):

- **Ấn Ký Hầm Ngục (`TowerMutatorId`):** Chọn tối đa `3` biến thể độ khó (*Quái Bất Ổn, Bão Nguyên Tố, Tư Thế Thép, Khô Cạn Linh Lực, Sào Huyệt Tinh Anh, Song Kiếm Đoạt Mệnh*) để tăng hệ số thưởng hiếm lên tới trần `2.6×`.
- **Sự Kiện Phòng Động (`DungeonRoomEvent`):** Mỗi tầng Tháp sinh `1–2` sự kiện tại sảnh nhánh gồm **Đền Thờ Nguyên Tố**, **Rương Nguyền Rủa**, **Bàn Thờ Đánh Đổi (Pact Altar)** và **Khe Nứt Bí Mật (Arcane Mimic)**.
- **Thử Thách Đỉnh Cao:** **Pinnacle Guardian Rematch** (dùng `PinnacleKey`, bảo đảm rơi Mythic & Mảnh Tinh Tú) và **Khe Nứt Định Mệnh (Seeded Endless Rift)** chạy 100% offline theo seed tuần/ngày hoặc seed tự chọn kèm lưu kỷ lục cá nhân.
