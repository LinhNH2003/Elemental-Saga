# Tổng Quan Gói Nâng Cấp ARPG 2025–2026 — ELEMENTAL SAGA v1.5

- **Trạng thái:** ĐANG TRIỂN KHAI (Đã hoàn tất & kiểm thử **Mục 1**, **Mục 2** và **Mục 3**; **Mục 4 (UI/UX)**, **Mục 5** và **Mục 6** đã có tài liệu đặc tả ở trạng thái ĐỀ XUẤT)
- **Phiên bản mục tiêu:** v1.5 (xây dựng trực tiếp trên nền v1.4 đã triển khai)
- **Ngày cập nhật:** 27/11/2026
- **Báo cáo triển khai chi tiết:** [07-bao-cao-trien-khai-muc-01-va-02.md](07-bao-cao-trien-khai-muc-01-va-02.md) · [08-bao-cao-trien-khai-muc-03.md](08-bao-cao-trien-khai-muc-03.md)
- **Phạm vi:** Nâng tầm chiều sâu chiến đấu, itemization, vòng lặp endgame, UI/UX chuẩn ARPG, đồ họa/VFX/âm thanh 3D và kiến trúc hiệu năng theo chuẩn ARPG hiện đại 2025–2026, giữ vững nguyên tắc **Offline-first Single-player** trên nền Web/Browser.

---

## 1. Hiện trạng nền tảng v1.4 & Khoảng trống cần lấp

Phiên bản v1.4 đã hoàn thiện bộ khung cốt lõi đáng tin cậy:
- **45 phép thuật đa vai trò** (`Tấn Công`, `Phụ Trợ`, `Khống Chế`, `Diện Rộng`, `Môi Trường`), **53 phản ứng**, **27 Aspects** và **Cây Thiên Phú 5 tầng phân nhánh** (`10 nhánh / 90 nút / 30 Keystones`).
- **Tháp Hầm Ngục 3D** nhiều phòng/hành lang, 11 Boss Guardian, bảng rơi đồ 3 bậc (`Quái Nhỏ / Tinh Anh / Trùm Tầng`), **Né Hoàn Hảo** (`+10 Nộ`), **Điều Chế Lò Rèn** và **Save v4** cùng **60 unit tests** tự động (tăng từ 35 sau khi hoàn tất Mục 1, Mục 2 & Mục 3).

Tuy nhiên, đối chiếu với kỳ vọng trải nghiệm **Action RPG / Hybrid Idle ARPG giai đoạn 2025–2026** (như *Path of Exile 2*, *Last Epoch*, *Hades II*, *Diablo Immortal*, *Genshin Impact*, *Torchlight: Infinite*), gói nâng cấp tập trung lấp 6 khoảng trống trọng tâm:

1. **Chiều sâu cảm giác chiến đấu & tương tác môi trường *(Đã hoàn tất ở Mục 1)*:** *Input Buffering / Dodge Cancel / Slide-Cast / Micro-Hitstop*, *Thanh Choáng Tư Thế (Stagger/Posture Break 2.0)* thống nhất, 10 biến thể Quái Tinh Anh (*Elite Affixes*) và phản ứng dây chuyền giữa **Phép × Vùng Môi Trường 3D**.
2. **Độ sâu trang bị ở giai đoạn trung – cuối game *(Đã hoàn tất ở Mục 2)*:** 8 hiệu ứng Độc Bản biến đổi cơ chế phép trên Mythic & Cổ Vật, mốc cường hóa `+5/+10/+15`, hệ thống **Khảm Cổ Ngữ (12 Cổ Ngữ, 6 Từ Ngữ Cổ Ngữ 2 lỗ) & Tôi Luyện Định Hướng**, **Bảo Hiểm Pity (10/25)**, **Boss Target Farm 3×**, **Tự Động Phân Giải An Toàn** và vòng kinh tế Chuyển Hóa Tinh Thể / Ghép Cổ Ngữ.
3. **Vòng lặp Endgame có đánh đổi rủi ro – phần thưởng *(Đã hoàn tất ở Mục 3)*:** **Ấn Ký Hầm Ngục (6 Tower Mutators)** giới hạn 3 ấn ký/lượt với `Hazard Rank 0–3` & trần `2.6×`, **4 Sự Kiện Phòng Động 3D** (Đền Thờ, Rương Nguyền, Bàn Thờ Đánh Đổi, Khe Nứt Bí Mật), **3 Thủ Hộ Giác Tỉnh 3 pha (Pinnacle Rematch)**, **Khe Nứt Định Mệnh (Seeded Endless Rift 100% Offline)** và **Cộng Hưởng Idle × Active hai chiều** (`Clear-Speed Snapshot`, `DungeonContract`, `Tĩnh Tâm` sau mốc 8h).
4. **Trải nghiệm UI / UX chuẩn ARPG 2025–2026 *(Chờ triển khai — Mục 4, Ưu tiên P0–P1)*:** Sau khi Mục 1–2–3 bổ sung nhiều cơ chế sâu vào khung UI v1.4 cũ, cần nâng cấp **Reactive Elemental Skill Glow**, bố cục **Top-Center chống chồng đè Boss Telegraph**, **Input-Aware PC/Touch**, **Túi Đồ Grid + So sánh Delta**, **Lò Rèn 3 Tab tác vụ**, đưa **27 Aspects** về cạnh Build, **Bản Đồ 4 Tab**, **Progressive Disclosure**, **Thẻ Boon kiểu Hades** và **Keyword Tooltip**.
5. **Hiệu ứng 3D, phân cấp thị giác & phản hồi âm thanh *(Chờ triển khai — Mục 5)*:** Chưa phân cấp rõ độ ưu tiên thị giác giữa Boss Telegraph và VFX phép dày đặc ở tầng cao; chưa có bối cảnh khí quyển riêng từng vùng và nhạc/âm thanh phản ứng đa lớp theo phase Boss.
6. **Khả năng cân bằng định lượng & an toàn dữ liệu dài hạn *(Chờ triển khai — Mục 6)*:** Chưa có công cụ **Monte-Carlo Balance Simulator** chạy hàng nghìn trận headless để phát hiện build lỗi/phép yếu; Three.js cần **Object Pooling / Instancing** cho cảnh đông quái; hệ thống lưu cần nâng lên **Multi-Slot Save v5**.

---

## 2. Danh mục 6 Mục Nâng Cấp & Trạng thái Phạm vi

| Mục | Tên hạng mục nâng cấp | Trạng thái | Tài liệu chi tiết | Tài liệu gốc được đồng bộ |
| --- | --- | --- | --- | --- |
| **Mục 1** | **Nâng cấp Chiến đấu Hành động, Cảm giác Tay & Tương tác Môi trường** | **ĐÃ TRIỂN KHAI (v1.5)** | [01-nang-cap-chien-dau-va-cam-giac-tay.md](01-nang-cap-chien-dau-va-cam-giac-tay.md) | [07-he-thong-chien-dau.md](../07-he-thong-chien-dau.md), [06-he-thong-nguyen-to-va-phep-thuat.md](../06-he-thong-nguyen-to-va-phep-thuat.md) |
| **Mục 2** | **Nâng cấp Itemization 2.0, Khảm Cổ Ngữ, Chế tạo & Kinh tế Endgame** | **ĐÃ TRIỂN KHAI (v1.5)** | [02-nang-cap-itemization-che-tao-va-kinh-te.md](02-nang-cap-itemization-che-tao-va-kinh-te.md) | [09-trang-bi-che-tao-va-kinh-te.md](../09-trang-bi-che-tao-va-kinh-te.md) |
| **Mục 3** | **Nâng cấp Endgame Loop, Ấn Ký Hầm Ngục, Sự kiện Động & Cộng hưởng Idle** | **ĐÃ TRIỂN KHAI (v1.5)** | [03-nang-cap-endgame-ham-nguc-va-pve.md](03-nang-cap-endgame-ham-nguc-va-pve.md) | [10-noi-dung-pve-va-hoat-dong.md](../10-noi-dung-pve-va-hoat-dong.md), [11-idle-expedition-va-offline-rewards.md](../11-idle-expedition-va-offline-rewards.md) |
| **Mục 4** | **Nâng cấp UI / UX theo Chuẩn ARPG 2025–2026** | **ĐỀ XUẤT (Ưu tiên P0–P1)** | [04-nang-cap-ui-ux-arpg-2025-2026.md](04-nang-cap-ui-ux-arpg-2025-2026.md) | [13-ui-ux-va-hinh-anh.md](../13-ui-ux-va-hinh-anh.md) |
| **Mục 5** | **Nâng cấp Đồ họa 3D, VFX Nguyên tố, Khí quyển Vùng & Âm thanh Đa lớp** | **ĐỀ XUẤT (Ưu tiên P2)** | [05-nang-cap-do-hoa-3d-vfx-va-am-thanh.md](05-nang-cap-do-hoa-3d-vfx-va-am-thanh.md) | [15-kien-truc-ky-thuat-de-xuat.md](../15-kien-truc-ky-thuat-de-xuat.md), [16-can-bang-hieu-nang-va-kiem-thu.md](../16-can-bang-hieu-nang-va-kiem-thu.md) |
| **Mục 6** | **Nâng cấp Kiến trúc Kỹ thuật, Pooling, Balance Simulator & Save v5** | **ĐỀ XUẤT (Ưu tiên P1–P2)** | [06-nang-cap-kien-truc-hieu-nang-va-save-v5.md](06-nang-cap-kien-truc-hieu-nang-va-save-v5.md) | [14-luu-tru-du-lieu-va-trai-nghiem-offline.md](../14-luu-tru-du-lieu-va-trai-nghiem-offline.md), [15-kien-truc-ky-thuat-de-xuat.md](../15-kien-truc-ky-thuat-de-xuat.md) |
| **Báo cáo 01–02** | **Báo cáo Triển khai & Nghiệm thu Mục 01 & Mục 02** | **ĐÃ HOÀN TẤT** | [07-bao-cao-trien-khai-muc-01-va-02.md](07-bao-cao-trien-khai-muc-01-va-02.md) | Tổng hợp chi tiết code, thông số & kết quả kiểm thử `53/53` tests |
| **Báo cáo 03** | **Báo cáo Triển khai & Nghiệm thu Mục 03** | **ĐÃ HOÀN TẤT** | [08-bao-cao-trien-khai-muc-03.md](08-bao-cao-trien-khai-muc-03.md) | Tổng hợp chi tiết Endgame, Mutators, Room Events, Pinnacle, Rift, Synergy & `60/60` tests |

---

## 3. Trình tự triển khai & Tiến độ thực tế

| Đợt triển khai | Hạng mục bao gồm | Trạng thái |
| --- | --- | --- |
| **Đợt 1 — Chiến đấu & Cảm giác tay** | **Mục 1** (Input Buffer, Dodge Cancel, Slide-Cast, Micro-Hitstop, Posture Break 2.0, Field×Spell Cross-Reactions, 10 Elite Affixes, Chaos Prime, Smart Auto AI) | **ĐÃ HOÀN TẤT & KIỂM THỬ** |
| **Đợt 2 — Itemization 2.0 & Kinh tế** | **Mục 2** (8 Unique Powers, +5/+10/+15 Milestones, 12 Cổ Ngữ & 6 Từ Ngữ Cổ Ngữ, Búa Cổ Ngữ, Tôi Luyện Định Hướng & Tinh Thạch Phục Hồi, Pity 10/25, Boss 3× Target Farm, Auto-Salvage An Toàn, Chuyển Hóa Tinh Thể 3→2, Ghép Cổ Ngữ, 60% Idle Dust) | **ĐÃ HOÀN TẤT & KIỂM THỬ** |
| **Đợt 3 — Endgame Loop & PvE** | **Mục 3** (6 Tower Mutators, 4 Dynamic Room Events 3D, 3 Pinnacle Boss Rematch, Seeded Endless Rift Offline, Idle×Active Synergy) | **ĐÃ HOÀN TẤT & KIỂM THỬ** |
| **Đợt 4 — Nâng tầm UI/UX ARPG** | **Mục 4** (4A: Reactive Skill Glow, Top-Center chống đè, Input-Aware PC/Touch, sửa căn giữa Túi giữa trận · 4B: Túi Đồ Grid + Delta Compare, Lò Rèn 3 Tab · 4C: Aspects trong Pháp Thuật, WorldMap 4 Tab, Progressive Disclosure, Custom Selectors, Thẻ Boon kiểu Hades, Keyword Tooltip) | **KẾ TIẾP (ĐÃ CÓ ĐẶC TẢ)** |
| **Đợt 5 — Trình diễn 3D & Nền tảng** | **Mục 5** (Biome Atmosphere, VFX Readability, Layered Web Audio) + **Mục 6** (Pooling/Instancing, Balance Simulator, Save v5) | **ĐỀ XUẤT** |
