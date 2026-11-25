# ELEMENTAL SAGA — Expanded Requirements v1.2 (Synced with Implementation)

**Bộ tài liệu Markdown dành cho nhóm R&D thẩm định chức năng, yêu cầu phát triển và đối chiếu với bản triển khai thực tế.**

- Phiên bản: 1.2 — Cập nhật đồng bộ tính năng đã triển khai (Mobile Landscape ARPG, Tháp Hầm Ngục, Chỉ số RPG vĩnh viễn & VFX Né Hoàn Hảo)
- Ngày cập nhật: 25/11/2026
- Định dạng: Markdown (`.md`)
- Ngôn ngữ: Tiếng Việt

## Các tính năng đã triển khai & đồng bộ tài liệu

- **Giao diện Mobile Landscape chuẩn Game ARPG** ([Mục 12](13-12-ui-ux-v-h-nh-nh.md)): Virtual Joystick góc trái, cụm 8 nút kỹ năng hình quạt (`≥ 44px`) góc phải, thanh HUD viền trên 3 vùng không chồng lấn và lớp nhắc xoay ngang (`RotateDeviceOverlay`).
- **Tháp Hầm Ngục Thám Hiểm & Bảng rơi đồ theo bậc quái** ([Mục 9](10-9-n-i-dung-pve-v-ho-t-ng.md)): Bản đồ 3D rộng nhiều phòng/hành lang có Minimap, phân cấp Quái Nhỏ (`22%` gear) / Tinh Anh (`62%` gear) / Trùm Tầng (`100%` gear), nhặt đồ trực tiếp trên sân và mở cổng sang tầng kế tiếp không reset sức mạnh.
- **Tiến trình Nhập Vai vĩnh viễn theo Cấp độ & Thuộc tính** ([Mục 7](08-7-nh-n-v-t-v-ti-n-tr-nh-ph-t-tri-n.md)): Hệ thống 4 chỉ số `INT / VIT / WIS / AGI` (`3 điểm / cấp`), mở bảng `Túi / Chỉ Số` nâng điểm & mặc đồ trực tiếp ngay giữa hầm ngục.
- **Kỹ năng Né Đúng Thời Điểm & VFX viền màn hình trên `CombatHud`** ([Mục 6](07-6-h-th-ng-chi-n-u.md), [Mục 12](13-12-ui-ux-v-h-nh-nh.md)): Phát hiện Né trong vùng cảnh báo hoặc khung i-frame né đòn, thưởng `+10 Nộ`, nhấp nháy viền lục lam + khung 4 góc + rung nhẹ viền màn hình (tôn trọng cài đặt `screenShake` & `prefers-reduced-motion`) và nhãn **Né Hoàn Hảo**.


## Cách sử dụng

Đọc lần lượt theo mục lục bên dưới. Mỗi file là một phần độc lập để thuận tiện review, comment và quản lý version bằng Git. Các bảng dữ liệu được giữ dưới dạng Markdown table.

## Trạng thái yêu cầu

- **ĐÃ CHỐT:** định hướng sản phẩm đã thống nhất.
- **ĐỀ XUẤT:** chi tiết cần R&D thẩm định.
- **CHỜ XÁC NHẬN:** quyết định cần chủ sản phẩm chốt.
- **MỤC TIÊU THAM KHẢO:** con số cần prototype/playtest.

## Mục lục

0. [Giới thiệu](00-00-gioi-thieu.md)
1. [0. Quy ước, phạm vi và trạng thái yêu cầu](01-0-quy-c-ph-m-vi-v-tr-ng-th-i-y-u-c-u.md)
2. [1. Tổng quan sản phẩm](02-1-t-ng-quan-s-n-ph-m.md)
3. [2. Nguyên tắc thiết kế cốt lõi](03-2-nguy-n-t-c-thi-t-k-c-t-l-i.md)
4. [3. Cấu trúc thế giới và Hub](04-3-c-u-tr-c-th-gi-i-v-hub.md)
5. [4. Vòng lặp gameplay](05-4-v-ng-l-p-gameplay.md)
6. [5. Hệ thống nguyên tố và phép thuật](06-5-h-th-ng-nguy-n-t-v-ph-p-thu-t.md)
7. [6. Hệ thống chiến đấu](07-6-h-th-ng-chi-n-u.md)
8. [7. Nhân vật và tiến trình phát triển](08-7-nh-n-v-t-v-ti-n-tr-nh-ph-t-tri-n.md)
9. [8. Trang bị, chế tạo và kinh tế](09-8-trang-b-ch-t-o-v-kinh-t.md)
10. [9. Nội dung PvE và hoạt động](10-9-n-i-dung-pve-v-ho-t-ng.md)
11. [10. Idle, Expedition và Offline Rewards](11-10-idle-expedition-v-offline-rewards.md)
12. [11. Cốt truyện và trình bày](12-11-c-t-truy-n-v-tr-nh-b-y.md)
13. [12. UI/UX và hình ảnh](13-12-ui-ux-v-h-nh-nh.md)
14. [13. Lưu trữ dữ liệu và trải nghiệm offline](14-13-l-u-tr-d-li-u-v-tr-i-nghi-m-offline.md)
15. [14. Kiến trúc kỹ thuật đề xuất](15-14-ki-n-tr-c-k-thu-t-xu-t.md)
16. [15. Cân bằng, hiệu năng và kiểm thử](16-15-c-n-b-ng-hi-u-n-ng-v-ki-m-th.md)
17. [16. Quy mô nội dung mục tiêu](17-16-quy-m-n-i-dung-m-c-ti-u.md)
18. [17. Lộ trình triển khai đề xuất](18-17-l-tr-nh-tri-n-khai-xu-t.md)
19. [18. Tiêu chí nghiệm thu cấp sản phẩm](19-18-ti-u-ch-nghi-m-thu-c-p-s-n-ph-m.md)
20. [19. Các quyết định còn chờ xác nhận](20-19-c-c-quy-t-nh-c-n-ch-x-c-nh-n.md)
21. [20. Câu hỏi yêu cầu nhóm R&D phản hồi](21-20-c-u-h-i-y-u-c-u-nh-m-r-d-ph-n-h-i.md)
22. [21. Ưu tiên triển khai và khuyến nghị](22-21-u-ti-n-tri-n-khai-v-khuy-n-ngh.md)
23. [Phụ lục A. Các mode từ ý tưởng gốc và cách tích hợp](23-ph-l-c-a-c-c-mode-t-t-ng-g-c-v-c-ch-t-ch-h-p.md)
24. [Phụ lục B. Trạng thái và tài nguyên từ thiết kế gốc](24-ph-l-c-b-tr-ng-th-i-v-t-i-nguy-n-t-thi-t-k-g-c.md)
25. [Phụ lục C. Định nghĩa sơ bộ các đối tượng dữ liệu](25-ph-l-c-c-nh-ngh-a-s-b-c-c-i-t-ng-d-li-u.md)
26. [Phụ lục D. Glossary](26-ph-l-c-d-glossary.md)

## Lưu ý quan trọng

Đây là tài liệu yêu cầu ở cấp sản phẩm/game design, chưa phải technical design cuối cùng. Nhóm R&D cần audit source code hiện tại, xác định phần có thể tái sử dụng/refactor/làm mới và kiểm chứng thông số bằng prototype/playtest. Những đề xuất chưa được xác nhận không được xem là quyết định cuối cùng.
