# Nâng Cấp 3 — Nội Dung & Môi Trường PvE Chuyên Sâu (v1.5)

**Trạng thái:** ĐÃ TRIỂN KHAI & ĐỒNG BỘ MÃ NGUỒN  
**Phạm vi:** Nâng cấp Tháp Hầm Ngục, môi trường tương tác theo Biome, sinh thái quái chiến thuật, Bùa Biến Dị Endgame và Bù Nhìn Đo DPS tại Viện Nghiên Cứu.

[Kết quả triển khai và kiểm chứng ngày 27/11/2026](../../docs/v1.5-upgrade-implementation.md#29--nội-dung-và-môi-trường-pve).

---

## 1. Vật Thể Môi Trường Tương Tác Theo 11 Biome (Interactive Biome Objects)

Biến các sàn đấu & phòng Tháp Hầm Ngục thành **vũ khí chiến thuật sống** thông qua hệ thống `BiomeInteractiveObject` (`src/sim/dungeonMap.ts` & `src/sim/combatSim.ts`), hiển thị bằng mô hình 3D composite nhiều khối trong `GameViewport`:

| Vật thể (`kind`) | Biome xuất hiện | Cách kích hoạt & Tác động thực chiến |
| --- | --- | --- |
| **Tinh Thể Lưu Huỳnh** (`sulfur_crystal`) | Hỏa Ngục, Vực Hỗn Nguyên | Khi dính phép **Hỏa** (hoặc bị đánh vỡ), phát nổ diện rộng (`R=5.5m`) gây `220%` Pháp Lực + Thiêu Đốt toàn bộ địch gần đó. |
| **Cột Thu Lôi** (`lightning_rod`) | Lôi Đình, Vực Hỗn Nguyên | Khi dính phép **Lôi**, phóng chuỗi sét nảy tối đa 3 kẻ địch (`R=7.5m`) gây `175%` Pháp Lực + phá mạnh thanh Định Lực. |
| **Vũng Nước Dẫn Truyền** (`water_pool`) | Thủy Cung, Đồng Bằng | Bắn **Lôi** vào → giật điện toàn vùng; bắn **Băng** vào → đóng băng toàn bộ kẻ địch đang đứng trong vũng (`2.2s`). |
| **Hoa Bào Tử Độc** (`spore_flower`) | Rừng Sinh Mệnh | Đánh trúng giải phóng mây độc AoE; nếu kích bằng **Hỏa**, bùng nổ dây chuyền Cháy Rừng (`240%` Pháp Lực). |
| **Cột Tinh Băng** (`ice_pillar`) | Băng Vực | Đánh vỡ giải phóng mảnh băng sắc (`R=5.2m`), gây sát thương Băng + Làm Chậm `40%` trong `3.5s`. |
| **Đài Sen Quang Minh** (`healing_lotus`) | Thánh Điện, Rừng, Đồng Bằng | Đứng gần hoặc kích hoạt bằng phép hồi ngay `22%` HP + `30` Mana và thanh tẩy debuff (hồi lại sau `18s`). |
| **Cột Ấn Hư Không** (`void_obelisk`) | Lãnh Địa Ám, Địa Vực | Đánh vỡ để nhận `+20 Nộ`, Khiên hấp thụ và làm suy yếu giáp kẻ địch xung quanh (`-20% DEF`). |

---

## 2. Hầm Ngục Phân Nhánh Chọn Lộ Trình & Phúc Lợi Tháp (Roguelite Branching Portals)

Sau khi hạ Trùm Tầng và bước vào Cổng Tầng (hoặc bấm nút chuyển tầng), thay vì tiến tuyến tính cố định, người chơi được chọn **1 trong 3 Nhánh Cổng** (`pendingBranchChoices`) để định hướng chiến lược cho tầng kế tiếp:

| Loại Cổng (`TowerBranchKind`) | Biểu tượng & Đặc trưng | Phần thưởng / Biến đổi tầng sau |
| --- | --- | --- |
| **Sảnh Tinh Anh** (`elite_vault`) | Bổ sung `+2` Quái Tinh Anh bảo vệ sảnh nhánh | Bảo đảm rơi thêm **Lõi Đột Phá** hoặc **Cổ Thư Phép** + `+35%` EXP. |
| **Đàn Tế Cổ Ngữ** (`arcane_altar`) | Mở ngay **Chọn 1 trong 3 Phúc Lợi Tháp** (cộng dồn suốt lượt leo tháp) | Vd: *+35% ST Tương Tác Trận Địa*, *+60% Lực Phá Định Lực*, *Tinh Linh đánh nhanh hơn 40%*, *Mỗi lần hạ địch hồi 8% HP & 15 Mana*. |
| **Kho Báu Lò Rèn** (`forge_cache`) | Sảnh kho báu giàu tài nguyên | Thưởng ngay `+280 Tinh Hoa`, `+3 Bụi Thánh` và tăng `+40%` tỉ lệ trang bị Tím/Huyền Thoại ở tầng tiếp theo. |
| **Lò Luyện Thủ Hộ** (`boss_gauntlet`) | Kẻ địch mạnh hơn `+20%` HP/ATK | Nhân **`1.5×` EXP**, tăng mạnh tỉ lệ rơi **Mảnh Tinh Tú** & trang bị **Thần Thoại**. |

---

## 3. Mở Rộng Sinh Thái Quái & Tổ Hợp Chiến Thuật (Enemy Archetypes & Synergy Packs)

Bổ sung **3 mẫu hành vi quái mới** vào `dungeonMap.ts` và `combatSim.ts` (nâng tổng lên 6 mẫu hành vi khác biệt rõ rệt, kết hợp thành Tổ Hợp Song Nguyên ở Đại Sảnh):

- **Hộ Pháp Gắn Khiên (`shielder`):** Đứng tuyến giữa, định kỳ tạo **Khiên Nguyên Tố** cho đồng minh xung quanh — buộc người chơi ưu tiên hạ trước hoặc dùng phép Phá Giáp/Khống Chế.
- **Pháp Sư Trận Bẫy (`trapper`):** Giữ khoảng cách và rải **Vùng Bẫy Nguyên Tố** có cảnh báo đỏ tại vị trí người chơi đứng — khuyến khích di chuyển, Né Hoàn Hảo hoặc dùng phép Thổ/Quang hóa giải.
- **Cảm Tử Nguyên Tố (`bomber`):** Di chuyển tốc độ cao lao vào Pháp Sư và kích hoạt vòng cảnh báo tự nổ (`telegraph`) — nếu bị Trói/Choáng hoặc hạ gục từ xa sẽ phát nổ gây sát thương lan lên chính đồng đội của nó!

---

## 4. Bùa Biến Dị Hầm Ngục — Endgame Modifiers (Corrupted Rifts)

Tại **Bản Đồ Thế Giới (`WorldMapPanel`)**, người chơi có thể kích hoạt từ **0 đến 3 Bùa Biến Dị (`activeRiftModifiers`)** trước khi vào Tháp Hầm Ngục, Đấu Trường Boss hoặc Hầm Ngục để tự tăng rủi ro đổi lấy hệ số rơi đồ/EXP/Lõi cực cao:

| Mã Bùa | Tên Bùa Biến Dị | Hiệu ứng chiến trường | Hệ số thưởng |
| --- | --- | --- | --- |
| `rift_eternal_rain` | **Mưa Vĩnh Cửu** | Toàn bộ sân đấu định kỳ gắn ấn **Thủy** lên cả hai phía; quái `+15%` HP. | **`+30%` Loot & EXP** |
| `rift_overcharge` | **Cộng Hưởng Quá Tải** | Cả Pháp Sư lẫn Kẻ Địch đều tăng `+40%` sát thương Phản Ứng / Nguyên tố. | **`+35%` Loot & EXP** |
| `rift_twin_elites` | **Tinh Anh Song Hành** | Tăng thêm Quái Tinh Anh xuất hiện trong các sảnh hầm ngục. | **`+45%` Loot & +Tỉ lệ Cổ Thư** |
| `rift_blood_moon` | **Huyết Nguyệt Cuồng Nộ** | Quái tăng `+25%` tấn công & `+15%` tốc độ di chuyển. | **`+40%` Mảnh Tinh Tú & Đồ Hiếm** |
| `rift_iron_guard` | **Giáp Thạch Cổ Đại** | Thanh Định Lực của Tinh Anh/Boss dày hơn `+40%`, nhưng khi Vỡ Giáp nhận `+55%` sát thương. | **`+45%` Tỉ lệ Lõi Đột Phá** |
| `rift_arcane_storm` | **Bão Nguyên Tố** | Xuất hiện nhiều Vật Thể Môi Trường tương tác & vùng nguy hiểm định kỳ trên sân. | **`+35%` Tinh Hoa & Nguyên Liệu** |

---

## 5. Bù Nhìn Đo DPS Tại Viện Nghiên Cứu (Training Dummy Lab)

Mô-đun đo sức mạnh build (`src/sim/trainingDummy.ts`) mở từ tab **Bù Nhìn DPS** trong **Viện Nghiên Cứu Nguyên Tố (`ElementalResearchPanel`)**. Viện có bốn tab sau khi chuyển Khía Cạnh sang Thư Viện Pháp Thuật theo mục UI/UX.

- Cho phép chọn mục tiêu thử nghiệm (**Bù Nhìn Thường**, **Bù Nhìn Giáp Cao**, **Bù Nhìn Khắc Chế / Định Lực**) và chạy phiên kiểm tra `15s` hoặc `30s` theo đúng bộ phép, Aspects, Cổ Ngữ, Chức nghiệp, Tinh Linh và Cây Thiên Phú hiện tại của người chơi.
- Trả về bảng phân tích trực quan: **DPS trung bình**, **Tổng sát thương**, **Số Phản Ứng & Tam Nguyên kích hoạt**, **Số lần Vỡ Giáp**, **Chi phí Mana/s**, và **tỷ trọng % sát thương theo từng nguồn** (*Phép trực tiếp / Phản Ứng / Vùng Trận Địa / DoT / Tinh Linh*).
