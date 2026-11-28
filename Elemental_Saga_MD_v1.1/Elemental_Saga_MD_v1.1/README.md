# ELEMENTAL SAGA — Expanded Requirements v1.5 (Synced with Implementation + Upgrade Specs)

**Bộ tài liệu Markdown dành cho nhóm R&D thẩm định chức năng, yêu cầu phát triển, gói nâng cấp ARPG 2025–2026 và đối chiếu với bản triển khai thực tế.**

- Phiên bản 1.5 đã triển khai và kiểm thử các mục 1–4 của gói nâng cấp ARPG, cùng ba tài liệu 27–29 về phát triển nhân vật, hệ phép và PvE. Mục 5 và 6 đang ở giai đoạn đề xuất. [Báo cáo tích hợp và kiểm chứng](../../docs/v1.5-upgrade-implementation.md)
- Ngày cập nhật: 27/11/2026
- Định dạng: Markdown (`.md`)
- Ngôn ngữ: Tiếng Việt

## Các tính năng đã triển khai & đồng bộ tài liệu (v1.4 → v1.5)

- **[Mục 1 — v1.5] Chiến Đấu Hành Động, Cảm Giác Tay & Tương Tác Môi Trường** ([Báo cáo triển khai](upgrades/07-bao-cao-trien-khai-muc-01-va-02.md), [Mục 1](upgrades/01-nang-cap-chien-dau-va-cam-giac-tay.md)): Input Buffering (`140ms`), Dodge Cancel, Slide-Cast, Micro-Hitstop Slow-mo (`0.25×`), Phá Tư Thế Boss 2.0 (`posture / maxPosture` + Choáng Phá Thế + Punish Burst), Phản ứng Phép × Vùng Môi Trường 3D, 10 Biến thể Quái Tinh Anh, Chaos Prime xoay pha động và Auto-Battle AI thông minh.
- **[Mục 2 — v1.5] Itemization 2.0, Khảm Cổ Ngữ, Tôi Luyện & Kinh Tế Endgame** ([Báo cáo triển khai](upgrades/07-bao-cao-trien-khai-muc-01-va-02.md), [Mục 2](upgrades/02-nang-cap-itemization-che-tao-va-kinh-te.md)): 8 Hiệu Ứng Độc Bản định hình build cho đồ Thần Thoại & 6 Cổ Vật, mốc cường hóa `+5/+10/+15` (`+25%` 1 dòng), Khảm Cổ Ngữ miễn phí tháo lắp với 12 Cổ Ngữ & 6 Từ Ngữ Cổ Ngữ 2 lỗ + Búa Cổ Ngữ, Tôi Luyện Định Hướng (5 Bí Kíp, `5` lượt + Tinh Thạch Phục Hồi 1 lần/món), Bảo Hiểm Pity (`10` Huyền Thoại / `25` Thần Thoại), Boss Target Farm `3×`, Bộ Lọc Tự Động Phân Giải an toàn có nút Khóa đồ, Chuyển Hóa Tinh Thể (`3 → 2`), Ghép Cổ Ngữ và hiệu suất Bụi Thánh ngoại tuyến `60%`.
- **[Mục 3 — v1.5] Endgame Loop, Ấn Ký Hầm Ngục, Sự Kiện Động & Cộng Hưởng Idle** ([Báo cáo triển khai](upgrades/08-bao-cao-trien-khai-muc-03.md), [Mục 3](upgrades/03-nang-cap-endgame-ham-nguc-va-pve.md)): 6 **Ấn Ký Hầm Ngục** (chọn tối đa 3 từ Tầng 5+, `Hazard Rank 0–3`, trần thưởng `2.6×`), 4 **Sự Kiện Phòng Động 3D** (*Đền Thờ Nguyên Tố, Rương Nguyền Rủa 2 đợt 30s, Bàn Thờ Đánh Đổi, Khe Nứt Bí Mật + Arcane Mimic 15s*) tại các sảnh nhánh kèm Minimap & tương tác phím `E`, 3 **Thủ Hộ Giác Tỉnh 3 pha** (dùng `PinnacleKey`, chắc chắn rơi Mythic Độc Bản + Chiến Tích Phòng Trưng Bày), **Khe Nứt Định Mệnh** theo Seed Ngày/Tuần/Tự chọn 100% offline lưu kỷ lục cá nhân không ghi đè giảm, và **Cộng Hưởng Active × Idle hai chiều** (`Clear-Speed Snapshot` tối đa `+45%`, `DungeonContract`, buff **Tĩnh Tâm** tối đa `30 phút` sau mốc 8h).
- **Cây Thiên Phú 5 Tầng Phân Nhánh & Đột Phá theo Vật Phẩm** ([Mục 7](08-nhan-vat-va-tien-trinh-phat-trien.md), [Mục 12](13-ui-ux-va-hinh-anh.md)): 10 nhánh độc lập (**Cốt Lõi** + **9 Nguyên Tố**, tổng **90 nút thiên phú** với **30 hiệu ứng Đột Phá / Tối Thượng** thực chiến). Tầng 4 phân nhánh đối lập (chọn 1 trong 2 nhánh chiến lược), yêu cầu thu thập **Tinh Thể**, **Lõi Đột Phá** và **Mảnh Tinh Tú** để khai mở; hỗ trợ **Tẩy Điểm Miễn Phí** mà vẫn bảo toàn vĩnh viễn các đột phá đã nộp vật phẩm (`unlockedTalentNodes`).
- **Khung Giao Diện Cây Thiên Phú Nguyên Tố (`MagicLibraryPanel` / `TalentTreeView`)** ([Mục 12](13-ui-ux-va-hinh-anh.md)): Khung cửa sổ mở rộng (`xl`) trực quan hóa đủ **5 tầng** kèm thanh mốc tiến trình bên trái, đường nối phụ thuộc SVG tự phát sáng theo đường tổ tiên/con khi di chuột hoặc chọn nút, hiển thị **số lượng vật phẩm đột phá trực tiếp trên từng nút**, nút nhảy nhanh tiên quyết và bảng chi tiết thẻ vật phẩm trực quan.
- **Mở Rộng 45 Phép Thuật Đa Vai Trò & Học Phép Theo Cổ Thư** ([Mục 5](06-he-thong-nguyen-to-va-phep-thuat.md), [Mục 6](07-he-thong-chien-dau.md)): Bổ sung **18 phép chiến thuật mới** (5 phép/nguyên tố, tổng **45 phép**) phân theo 5 vai trò (**Tấn Công, Phụ Trợ, Khống Chế, Diện Rộng, Môi Trường**) có Buff/Khiên, Khống Chế (`Choáng / Trói Chân / Đẩy Lùi / Hút Gom / Gây Mù`), Vùng Trận Địa 3D duy trì trên sân và dải hiển thị Buff/Vùng sống trên `CombatHud`; học phép chiến thuật yêu cầu **Cổ Thư Phụ Trợ / Khống Chế / Môi Trường** + Tinh Thể.
- **Kinh Tế Vật Phẩm Đột Phá, Điều Chế Lò Rèn & Save v4** ([Mục 8](09-trang-bi-che-tao-va-kinh-te.md), [Mục 13](14-luu-tru-du-lieu-va-trai-nghiem-offline.md)): 9 **Lõi Đột Phá** & 3 **Cổ Thư Phép** rơi từ Quái Tinh Anh, Boss, Nhiệm Vụ hoặc tự **Điều Chế tại Lò Rèn**, trưng bày đầy đủ tại **Trang Bị → Vật Phẩm**; nâng cấp lưu trữ lên **Save v4** (tự động migrate từ v3).
- **Tiến trình Khởi Đầu Cấp 1 & Mở Khóa Dần 5 Ô Phép** ([Mục 5](06-he-thong-nguyen-to-va-phep-thuat.md), [Mục 6](07-he-thong-chien-dau.md), [Mục 7](08-nhan-vat-va-tien-trinh-phat-trien.md), [Mục 12](13-ui-ux-va-hinh-anh.md)): Chọn **Nguyên Tố Khởi Nguyên** (**Hỏa** / **Thủy** / **Lôi**) khi bắt đầu hành trình Cấp 1 với `2/5` ô phép mở sẵn; mở khóa dần **Ô 3 (Cấp 3)**, **Ô 4 (Cấp 6)** và **Ô 5 (Cấp 10)** trực tiếp ngay trong trận, kiểm soát điều kiện `unlockLevel` khi học phép và bổ sung nhiệm vụ mốc Cấp 3 & Cấp 6.
- **Giao diện Mobile Landscape chuẩn Game ARPG** ([Mục 12](13-ui-ux-va-hinh-anh.md)): Virtual Joystick góc trái, cụm 8 nút kỹ năng hình quạt (`≥ 44px`) góc phải, thanh HUD viền trên 3 vùng không chồng lấn và lớp nhắc xoay ngang (`RotateDeviceOverlay`).
- **Tháp Hầm Ngục Thám Hiểm & Bảng rơi đồ theo bậc quái** ([Mục 9](10-noi-dung-pve-va-hoat-dong.md)): Bản đồ 3D rộng nhiều phòng/hành lang có Minimap, phân cấp Quái Nhỏ (`22%` gear) / Tinh Anh (`62%` gear) / Trùm Tầng (`100%` gear), nhặt đồ trực tiếp trên sân và mở cổng sang tầng kế tiếp không reset sức mạnh.
- **Tiến trình Nhập Vai vĩnh viễn theo Cấp độ & Thuộc tính** ([Mục 7](08-nhan-vat-va-tien-trinh-phat-trien.md)): Hệ thống 4 chỉ số `INT / VIT / WIS / AGI` (`3 điểm / cấp`), mở bảng `Túi / Chỉ Số` nâng điểm & mặc đồ trực tiếp ngay giữa hầm ngục.
- **Kỹ năng Né Đúng Thời Điểm & VFX viền màn hình trên `CombatHud`** ([Mục 6](07-he-thong-chien-dau.md), [Mục 12](13-ui-ux-va-hinh-anh.md)): Phát hiện Né trong vùng cảnh báo hoặc khung i-frame né đòn, thưởng `+10 Nộ`, nhấp nháy viền lục lam + khung 4 góc + rung nhẹ viền màn hình (tôn trọng cài đặt `screenShake` & `prefers-reduced-motion`) và nhãn **Né Hoàn Hảo**.

## Bộ Tài Liệu Nâng Cấp ARPG 2025–2026 (v1.5)

- [00. Tổng quan Gói Nâng Cấp ARPG 2025–2026](upgrades/00-tong-quan-nang-cap-arpg-2025-2026.md)
- [Báo cáo Triển khai & Nghiệm thu Mục 01 & Mục 02](upgrades/07-bao-cao-trien-khai-muc-01-va-02.md) — **`ĐÃ HOÀN TẤT (53/53 tests PASS)`**
- [Báo cáo Triển khai & Nghiệm thu Mục 03](upgrades/08-bao-cao-trien-khai-muc-03.md) — **`ĐÃ HOÀN TẤT (60/60 tests PASS)`**
- [Mục 1. Nâng cấp Chiến đấu Hành động, Cảm giác Tay & Tương tác Môi trường](upgrades/01-nang-cap-chien-dau-va-cam-giac-tay.md) — **`ĐÃ TRIỂN KHAI (v1.5)`**
- [Mục 2. Nâng cấp Itemization 2.0, Khảm Cổ Ngữ, Chế tạo & Kinh tế Endgame](upgrades/02-nang-cap-itemization-che-tao-va-kinh-te.md) — **`ĐÃ TRIỂN KHAI (v1.5)`**
- [Mục 3. Nâng cấp Endgame Loop, Ấn Ký Hầm Ngục, Sự kiện Động & Cộng hưởng Idle](upgrades/03-nang-cap-endgame-ham-nguc-va-pve.md) — **`ĐÃ TRIỂN KHAI (v1.5)`**
- [Mục 4. Nâng cấp UI / UX theo Chuẩn ARPG 2025–2026](upgrades/04-nang-cap-ui-ux-arpg-2025-2026.md) — **`ĐÃ TRIỂN KHAI (v1.5)`**
- [Mục 5. Nâng cấp Đồ họa 3D, VFX Nguyên tố, Khí quyển Vùng & Âm thanh Đa lớp](upgrades/05-nang-cap-do-hoa-3d-vfx-va-am-thanh.md) — **`ĐỀ XUẤT`**
- [Mục 6. Nâng cấp Kiến trúc Kỹ thuật, Pooling, Balance Simulator & Save v5](upgrades/06-nang-cap-kien-truc-hieu-nang-va-save-v5.md) — **`ĐỀ XUẤT`**

## Cách sử dụng

Đọc lần lượt theo mục lục bên dưới. Mỗi file là một phần độc lập để thuận tiện review, comment và quản lý version bằng Git. Các bảng dữ liệu được giữ dưới dạng Markdown table.

## Trạng thái yêu cầu

- **ĐÃ CHỐT:** định hướng sản phẩm đã thống nhất.
- **ĐỀ XUẤT:** chi tiết cần R&D thẩm định.
- **CHỜ XÁC NHẬN:** quyết định cần chủ sản phẩm chốt.
- **MỤC TIÊU THAM KHẢO:** con số cần prototype/playtest.
- **TẠM BỎ QUA:** hạng mục chủ động hoãn sang đợt nâng cấp sau.

## Mục lục

0. [Giới thiệu](00-gioi-thieu.md)
1. [0. Quy ước, phạm vi và trạng thái yêu cầu](01-quy-uoc-pham-vi-va-trang-thai-yeu-cau.md)
2. [1. Tổng quan sản phẩm](02-tong-quan-san-pham.md)
3. [2. Nguyên tắc thiết kế cốt lõi](03-nguyen-tac-thiet-ke-cot-loi.md)
4. [3. Cấu trúc thế giới và Hub](04-cau-truc-the-gioi-va-hub.md)
5. [4. Vòng lặp gameplay](05-vong-lap-gameplay.md)
6. [5. Hệ thống nguyên tố và phép thuật](06-he-thong-nguyen-to-va-phep-thuat.md)
7. [6. Hệ thống chiến đấu](07-he-thong-chien-dau.md)
8. [7. Nhân vật và tiến trình phát triển](08-nhan-vat-va-tien-trinh-phat-trien.md)
9. [8. Trang bị, chế tạo và kinh tế](09-trang-bi-che-tao-va-kinh-te.md)
10. [9. Nội dung PvE và hoạt động](10-noi-dung-pve-va-hoat-dong.md)
11. [10. Idle, Expedition và Offline Rewards](11-idle-expedition-va-offline-rewards.md)
12. [11. Cốt truyện và trình bày](12-cot-truyen-va-trinh-bay.md)
13. [12. UI/UX và hình ảnh](13-ui-ux-va-hinh-anh.md)
14. [13. Lưu trữ dữ liệu và trải nghiệm offline](14-luu-tru-du-lieu-va-trai-nghiem-offline.md)
15. [14. Kiến trúc kỹ thuật đề xuất](15-kien-truc-ky-thuat-de-xuat.md)
16. [15. Cân bằng, hiệu năng và kiểm thử](16-can-bang-hieu-nang-va-kiem-thu.md)
17. [16. Quy mô nội dung mục tiêu](17-quy-mo-noi-dung-muc-tieu.md)
18. [17. Lộ trình triển khai đề xuất](18-lo-trinh-trien-khai-de-xuat.md)
19. [18. Tiêu chí nghiệm thu cấp sản phẩm](19-tieu-chi-nghiem-thu-cap-san-pham.md)
20. [19. Các quyết định còn chờ xác nhận](20-cac-quyet-dinh-con-cho-xac-nhan.md)
21. [20. Câu hỏi yêu cầu nhóm R&D phản hồi](21-cau-hoi-yeu-cau-nhom-rd-phan-hoi.md)
22. [21. Ưu tiên triển khai và khuyến nghị](22-uu-tien-trien-khai-va-khuyen-nghi.md)
23. [Phụ lục A. Các mode từ ý tưởng gốc và cách tích hợp](23-phu-luc-a-cac-mode-tu-y-tuong-goc-va-cach-tich-hop.md)
24. [Phụ lục B. Trạng thái và tài nguyên từ thiết kế gốc](24-phu-luc-b-trang-thai-va-tai-nguyen-tu-thiet-ke-goc.md)
25. [Phụ lục C. Định nghĩa sơ bộ các đối tượng dữ liệu](25-phu-luc-c-dinh-nghia-so-bo-cac-doi-tuong-du-lieu.md)
26. [Phụ lục D. Glossary](26-phu-luc-d-glossary.md)
27. [Gói Nâng Cấp ARPG 2025–2026 (v1.5)](upgrades/00-tong-quan-nang-cap-arpg-2025-2026.md)
28. [Nâng cấp PvE — Tháp Hầm Ngục và phần thưởng](30-nang-cap-thap-ham-nguc-va-phan-thuong.md) — **Chưa triển khai**
29. [Nâng cấp tiến trình — Mở khóa hệ thống theo cấp nhân vật](31-mo-khoa-he-thong-nang-cap-theo-cap-nhan-vat.md) — **Triển khai một phần**
30. [Nâng cấp và Đột Phá Chiêu Thức](32-nang-cap-va-dot-pha-chieu-thuc.md) — **Đã triển khai**
31. [Vũ khí và Trang Bị — Nguồn rơi, Cường Hóa và Thăng Phẩm](33-vu-khi-va-trang-bi.md) — **Đối chiếu bản triển khai**

## Lưu ý quan trọng

Đây là tài liệu yêu cầu ở cấp sản phẩm/game design, chưa phải technical design cuối cùng. Nhóm R&D cần audit source code hiện tại, xác định phần có thể tái sử dụng/refactor/làm mới và kiểm chứng thông số bằng prototype/playtest. Những đề xuất chưa được xác nhận không được xem là quyết định cuối cùng.
