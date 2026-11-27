# Tổng Quan Gói Nâng Cấp ARPG 2025–2026 — ELEMENTAL SAGA v1.5

- **Trạng thái:** ĐỀ XUẤT (Tài liệu thiết kế nâng cấp — chưa triển khai code)
- **Phiên bản mục tiêu:** v1.5 (xây dựng trực tiếp trên nền v1.4 đã triển khai)
- **Ngày lập:** 26/11/2026
- **Phạm vi:** Nâng tầm chiều sâu chiến đấu, itemization, vòng lặp endgame, đồ họa/VFX/âm thanh 3D và kiến trúc hiệu năng theo chuẩn ARPG hiện đại 2025–2026, giữ vững nguyên tắc **Offline-first Single-player** trên nền Web/Browser.

---

## 1. Hiện trạng nền tảng v1.4 & Khoảng trống cần lấp

Phiên bản v1.4 đã hoàn thiện bộ khung cốt lõi đáng tin cậy:
- **45 phép thuật đa vai trò** (`Tấn Công`, `Phụ Trợ`, `Khống Chế`, `Diện Rộng`, `Môi Trường`), **53 phản ứng**, **27 Aspects** và **Cây Thiên Phú 5 tầng phân nhánh** (`10 nhánh / 90 nút / 30 Keystones`).
- **Tháp Hầm Ngục 3D** nhiều phòng/hành lang, 11 Boss Guardian, bảng rơi đồ 3 bậc (`Quái Nhỏ / Tinh Anh / Trùm Tầng`), **Né Hoàn Hảo** (`+10 Nộ`), **Điều Chế Lò Rèn** và **Save v4** cùng **35 unit tests** tự động.

Tuy nhiên, đối chiếu với kỳ vọng trải nghiệm **Action RPG / Hybrid Idle ARPG giai đoạn 2025–2026** (như *Path of Exile 2*, *Last Epoch*, *Hades II*, *Diablo IV Vessel of Hatred* ở khía cạnh nhịp chiến đấu, chế tạo có định hướng và endgame nhiều lựa chọn), bản v1.4 còn 5 khoảng trống trọng tâm:

1. **Chiều sâu cảm giác chiến đấu & tương tác môi trường:** Chưa có cơ chế *Input Buffering / Animation Cancel*, *Thanh Choáng Tư Thế (Stagger/Posture Break 2.0)* thống nhất, biến thể thuộc tính Quái Tinh Anh (*Elite Affixes*) và phản ứng dây chuyền giữa **Phép × Vùng Môi Trường 3D**.
2. **Độ sâu trang bị ở giai đoạn trung – cuối game:** Trang bị Mythic/Legendary hiện thiên về cộng chỉ số tuyến tính; thiếu hiệu ứng **biến đổi cơ chế phép** (*Skill-Altering Affixes*), hệ thống **Khảm Cổ Ngữ & Tôi Luyện (Sockets & Tempering)** và quy tắc **Tự Động Phân Giải / Lọc Loot** khi cày Tháp sâu.
3. **Vòng lặp Endgame có đánh đổi rủi ro – phần thưởng:** Các tầng Tháp Hầm Ngục mới tăng chỉ số tuyến tính; thiếu **Ấn Ký Hầm Ngục (Tower Mutators)** cho phép người chơi tự chọn độ khó đổi lấy thưởng hiếm, thiếu **Sự Kiện Phòng Động** (Đền Thờ, Rương Nguyền, Phòng Bí Mật) và thiếu **cộng hưởng hai chiều giữa Idle và Active**.
4. **Hiệu ứng 3D, phân cấp thị giác & phản hồi âm thanh:** Chưa phân cấp rõ độ ưu tiên thị giác giữa Boss Telegraph và VFX phép dày đặc ở tầng cao; chưa có bối cảnh khí quyển riêng từng vùng và nhạc/âm thanh phản ứng đa lớp theo phase Boss.
5. **Khả năng cân bằng định lượng & an toàn dữ liệu dài hạn:** Chưa có công cụ **Monte-Carlo Balance Simulator** chạy hàng nghìn trận headless để phát hiện build lỗi/phép yếu; Three.js cần **Object Pooling / Instancing** cho cảnh đông quái; hệ thống lưu cần nâng lên **Multi-Slot Save v5**.

---

## 2. Danh mục 6 Mục Nâng Cấp & Trạng thái Phạm vi

| Mục | Tên hạng mục nâng cấp | Trạng thái | Tài liệu chi tiết | Tài liệu gốc được đồng bộ |
| --- | --- | --- | --- | --- |
| **Mục 1** | **Nâng cấp Chiến đấu Hành động, Cảm giác Tay & Tương tác Môi trường** | **ĐỀ XUẤT (Ưu tiên P1)** | [01-nang-cap-chien-dau-va-cam-giac-tay.md](01-nang-cap-chien-dau-va-cam-giac-tay.md) | [07-he-thong-chien-dau.md](../07-he-thong-chien-dau.md), [06-he-thong-nguyen-to-va-phep-thuat.md](../06-he-thong-nguyen-to-va-phep-thuat.md) |
| **Mục 2** | **Nâng cấp Itemization 2.0, Khảm Cổ Ngữ, Chế tạo & Kinh tế Endgame** | **ĐỀ XUẤT (Ưu tiên P1)** | [02-nang-cap-itemization-che-tao-va-kinh-te.md](02-nang-cap-itemization-che-tao-va-kinh-te.md) | [09-trang-bi-che-tao-va-kinh-te.md](../09-trang-bi-che-tao-va-kinh-te.md) |
| **Mục 3** | **Nâng cấp Endgame Loop, Ấn Ký Hầm Ngục, Sự kiện Động & Cộng hưởng Idle** | **ĐỀ XUẤT (Ưu tiên P2)** | [03-nang-cap-endgame-ham-nguc-va-pve.md](03-nang-cap-endgame-ham-nguc-va-pve.md) | [10-noi-dung-pve-va-hoat-dong.md](../10-noi-dung-pve-va-hoat-dong.md), [11-idle-expedition-va-offline-rewards.md](../11-idle-expedition-va-offline-rewards.md) |
| **Mục 4** | **Nâng cấp UI / UX theo Xu hướng ARPG 2025–2026** | **TẠM BỎ QUA (DEFERRED)** | *Không tạo tài liệu triển khai ở đợt này theo chỉ đạo chủ sản phẩm.* | Giữ nguyên hiện trạng [13-ui-ux-va-hinh-anh.md](../13-ui-ux-va-hinh-anh.md) |
| **Mục 5** | **Nâng cấp Đồ họa 3D, VFX Nguyên tố, Khí quyển Vùng & Âm thanh Đa lớp** | **ĐỀ XUẤT (Ưu tiên P2)** | [05-nang-cap-do-hoa-3d-vfx-va-am-thanh.md](05-nang-cap-do-hoa-3d-vfx-va-am-thanh.md) | [15-kien-truc-ky-thuat-de-xuat.md](../15-kien-truc-ky-thuat-de-xuat.md), [16-can-bang-hieu-nang-va-kiem-thu.md](../16-can-bang-hieu-nang-va-kiem-thu.md) |
| **Mục 6** | **Nâng cấp Kiến trúc Kỹ thuật, Pooling, Balance Simulator & Save v5** | **ĐỀ XUẤT (Ưu tiên P1–P2)** | [06-nang-cap-kien-truc-hieu-nang-va-save-v5.md](06-nang-cap-kien-truc-hieu-nang-va-save-v5.md) | [14-luu-tru-du-lieu-va-trai-nghiem-offline.md](../14-luu-tru-du-lieu-va-trai-nghiem-offline.md), [15-kien-truc-ky-thuat-de-xuat.md](../15-kien-truc-ky-thuat-de-xuat.md) |

> **Lưu ý quan trọng về Mục 4:** Hạng mục **4. Nâng cấp UI / UX theo Xu hướng ARPG 2025–2026** (ví dụ: đại tu bố cục HUD diegetic, so sánh tooltip nâng cao, điều hướng mới) **tạm thời bỏ qua** trong gói v1.5 để tập trung toàn lực vào chiều sâu gameplay cốt lõi, itemization, endgame, đồ họa 3D/âm thanh và nền tảng kỹ thuật. Mọi hạng mục khác trong gói v1.5 đều được thiết kế để gắn vừa khít vào cấu trúc UI hiện hành mà không đòi hỏi đại tu giao diện.

---

## 3. Trình tự triển khai đề xuất (Khi bắt đầu vào code)

| Đợt triển khai | Hạng mục bao gồm | Lý do sắp xếp & Điểm chốt kiểm chứng |
| --- | --- | --- |
| **Wave A — Nền tảng Simulation & Lưu trữ** | Mục 6 (Save v5 + Balance Simulator) + Mục 1 (Input Buffer, Posture Break 2.0, Field×Spell Cross-Reactions, Elite Affixes) | Chốt schema dữ liệu trước để tránh migrate nhiều lần; kiểm chứng ngay độ "sướng tay" và cân bằng DPS bằng headless simulation. |
| **Wave B — Kinh tế & Vòng lặp Endgame** | Mục 2 (Unique Affixes, Rune Sockets, Tempering, Auto-Salvage) + Mục 3 (Tower Mutators, Dynamic Room Events, Pinnacle Boss Rush, Idle×Active Synergy) | Tạo động lực farm dài hạn từ tầng 10 → 100+ và hoàn thiện vòng lặp Risk-vs-Reward. |
| **Wave C — Trình diễn 3D & Tối ưu Hiệu năng** | Mục 5 (Biome Atmosphere, VFX Readability Hierarchy, Layered Web Audio) + Mục 6 (Object Pooling / Instancing) | Nâng chất lượng nghe – nhìn mà vẫn giữ chuẩn `60 FPS` desktop và mượt ổn định trên mobile. |
