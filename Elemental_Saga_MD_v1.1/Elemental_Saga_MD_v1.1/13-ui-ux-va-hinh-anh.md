### 12.1. Art Direction

Phong cách Stylized 3D fantasy, hình khối rõ, màu sắc giàu tương phản, có thể hơi chibi nhưng không quá trẻ con. Nhân vật, quái và boss cần silhouette dễ phân biệt. Mỗi nguyên tố có ngôn ngữ hình ảnh nhất quán.

### 12.2. Combat Readability & VFX Phản Hồi Chiến Đấu (ĐÃ TRIỂN KHAI)

- Telegraph boss/quái (vòng cảnh báo đỏ dưới chân & thanh cảnh báo `⚠` phía dưới thanh HP Boss) tách biệt rõ ràng với VFX phép của người chơi.
- Status icons có màu/shape riêng, không chỉ dựa vào màu sắc.
- Hiệu ứng reaction nổi bật nhưng không che mục tiêu hoặc vùng nguy hiểm.
- **VFX Né Đúng Thời Điểm (`CombatHud` — `[data-testid="perfect-dodge-vfx"]`):**
  - Khi người chơi thực hiện thành công **Né Hoàn Hảo** (đồng bộ tức thì không độ trễ qua `perfectDodgeCount`), toàn bộ viền màn hình nhấp nháy vầng sáng lục lam (`@keyframes dodge-edge-flash`) kèm 4 khung góc phát sáng sắc nét (`540ms`).
  - Hiệu ứng rung nhẹ viền màn hình (`@keyframes dodge-edge-shake`) tạo cảm giác né đòn sắc bén, tự động tắt nếu người chơi tắt **Rung màn hình** (`screenShake`) trong Cài đặt hoặc bật `prefers-reduced-motion` trên thiết bị.
  - Nhãn **NÉ HOÀN HẢO** (`@keyframes dodge-banner-pop`) đặt gọn ở đáy giữa màn hình (`bottom-3 sm:bottom-5`) nằm trọn trong khoảng trống giữa Joystick và cụm kỹ năng, hoàn toàn không che thanh cảnh báo Boss Telegraph ở phía trên.
  - Nút **Né** trên cụm kỹ năng đồng thời phát sáng viền xanh ngọc và hiển thị chữ nổi 3D **`NÉ HOÀN HẢO! +10 NỘ`**.
- Cho phép chuyển nhanh 3 mức chất lượng **VFX** (`Cao / Vừa / Nhẹ`), tắt/bật rung màn hình (`screenShake`) và âm thanh ngay trên thanh HUD.
- Damage numbers có phân cấp: thường, critical, reaction, heal/shield và né hoàn hảo.

### 12.3. Điều hướng & Giao diện Mobile Landscape chuẩn Game ARPG (ĐÃ TRIỂN KHAI)

Giao diện được thiết kế ưu tiên chuẩn **điện thoại nằm ngang (Mobile Landscape)** giống game ARPG di động thực thụ, đồng thời tương thích mượt trên máy tính:

- **Màn hình Tiêu Đề (`TitleScreen`):** Cho phép người chơi mới chọn **Nguyên Tố Khởi Nguyên** (**Hỏa** / **Thủy** / **Lôi**) dạng `radiogroup` 3 thẻ gọn sắc nét hiển thị rõ lộ trình mở Ô `3 / 4 / 5` tại Cấp `3 · 6 · 10`, đồng thời giữ góc nhìn Thánh Điện 3D sống động phía sau thông thoáng.
- **Lớp nhắc xoay ngang (`RotateDeviceOverlay`):** Tự động gợi ý xoay ngang màn hình khi mở trên thiết bị cầm tay ở hướng dọc (có tùy chọn bỏ qua nếu người chơi muốn tiếp tục).
- **Thanh HUD viền trên 3 vùng không chồng lấn (`CombatHud`):**
  - *Trái:* Nút rút về Thánh Điện, huy hiệu cấp độ (`L#`), thanh HP (có vệt trắng báo sát thương trễ), MP, Nộ, thanh EXP trực tiếp, nút chuyển nhanh `ĐÁNH TAY / TỰ ĐÁNH` + chiến thuật AI, và **dải Trạng Thái Buff & Vùng Môi Trường 3D** sống ngay bên dưới (hiển thị tên + thời gian đếm ngược của Buff cá nhân và Vùng Trận Địa đang hoạt động, không dùng `backdrop-blur` trên WebGL).
  - *Giữa:* Thanh máu mục tiêu/Boss/Tinh Anh, huy hiệu bậc quái (`Quái Nhỏ`, `Tinh Anh`, `Trùm Tầng`), trạng thái nguyên tố gắn trên mục tiêu, tiến độ tầng và nút mở cổng sang tầng kế tiếp. Thông báo hành động (`Toast`) trong trận được đặt tách xuống dưới (`top-20 sm:top-24`) để không bao giờ che thanh máu mục tiêu.
  - *Phải:* Nút mở nhanh **Túi / Chỉ Số** (hiển thị badge số điểm thuộc tính chưa cộng và dòng tiến độ `Ô Phép Đã Mở: X/5` trong ngăn Nhân Vật), chuyển mức `VFX`, `Log`, `Âm thanh`, `Tạm dừng`, và **Minimap Tháp Hầm Ngục** thu gọn ngay phía dưới.
- **Điều khiển cảm ứng 2 ngón tay:**
  - *Góc dưới trái:* `VirtualJoystick` bán trong suốt mượt mà.
  - *Góc dưới phải:* Cụm 8 nút kỹ năng bố trí hình quạt (`Radial Skill Cluster`) gồm 5 ô phép, **Tụ Linh**, **Né** và **Tuyệt Kỹ** — toàn bộ nút đạt chuẩn chạm `≥ 44px`, nằm gọn trong vùng an toàn (`safe-area-inset`) và đã kiểm thử tự động đảm bảo không chồng lấn. Các ô phép chưa mở khóa hiển thị dạng huy hiệu niêm phong viền nét đứt kèm biểu tượng ổ khóa, số thứ tự ô và mốc `Lv.3 / Lv.6 / Lv.10` gọn gàng bên trong vòng tròn.
- **Thư Viện Pháp Thuật (`MagicLibraryPanel`) & Khung Giao Diện Cây Thiên Phú 5 Tầng (`TalentTreeView`):**
  - *Tab 45 Phép Thuật:* Thanh lọc kép theo **5 Vai Trò** (`Tất Cả / Tấn Công / Phụ Trợ / Khống Chế / Diện Rộng / Môi Trường`) và **9 Nguyên Tố**, kèm dải số lượng **3 Cổ Thư Phép** sở hữu và thẻ yêu cầu vật phẩm trực tiếp (`Tinh Thể + Cổ Thư`) trên từng phép chiến thuật.
  - *Tab Cây Thiên Phú Nguyên Tố (mở rộng khung `xl` `max-w-6xl`):* Thanh chọn 10 nhánh (`Cốt Lõi` + 9 Nguyên Tố) hiển thị số điểm đầu tư & dấu `◆` Đột Phá; **khung cây 5 tầng trực quan** chia rõ **Thanh Mốc 5 Tầng bên trái** (`Tầng 1 Khởi Nguồn` → `Tầng 5 Tối Thượng`) và **Vùng Sơ Đồ Chòm Sao SVG bên phải** hiển thị đồng thời cả 5 tầng không chồng lấn.
  - *Trực quan hóa yêu cầu vật phẩm đột phá & đường liên kết:* Mỗi nút thiên phú hiển thị trực tiếp **biểu tượng + tỷ lệ sở hữu/yêu cầu vật phẩm** (Tinh Thể, Lõi Đột Phá lục giác, Mảnh Tinh Tú, hoặc `✓ Đã khai mở`). Di chuột hoặc chọn nút sẽ làm sáng toàn bộ chuỗi đường nối tổ tiên (vàng) và nhánh con (xanh lam); bảng chi tiết bên phải hiển thị **thẻ vật phẩm đột phá trực quan (`Đủ ✓` / `Thiếu N`)**, nút bấm nhảy nhanh tới **Thiên Phú tiên quyết**, thanh tiến độ **Điểm nhánh**, nguồn săn vật phẩm và nút **Tẩy Điểm Miễn Phí**.
- **Thanh truy cập Thánh Điện (`SanctumDock`) & Bảng Kết Quả Trận:** Thanh trạng thái góc trên trái hiển thị `LV # · Ô Phép X/5 (Cấp Y mở Ô Z)` bấm nhanh mở Thư Viện Phép; `BattleOutcomeModal` nổi bật khối vinh danh khi người chơi vừa thăng cấp và khai mở ô phép mới.

### 12.4. UX state

- Locked: hiển thị điều kiện mở khóa.
- Available: có thể thao tác.
- New: có nội dung mới chưa xem (ví dụ badge `+N` điểm thuộc tính trên nút **Túi / Chỉ Số**).
- Insufficient Resource: hiển thị thiếu gì và số lượng cần.
- Invalid Action: giải thích vì sao không thể thực hiện.
- Confirmation: yêu cầu xác nhận với thao tác tiêu hao lớn hoặc không thể hoàn tác (`ConfirmButton`).

### 12.5. Accessibility và thiết lập (ĐÃ TRIỂN KHAI)

Hỗ trợ tùy chọn 3 mức chất lượng VFX (`Nhẹ / Vừa / Cao`), bật/tắt âm thanh (SFX), bật/tắt **Rung màn hình (`screenShake`)** áp dụng cho cả camera 3D lẫn hiệu ứng rung viền `CombatHud`, và tuân thủ `prefers-reduced-motion` của hệ điều hành. Toàn bộ cơ chế chiến đấu kết hợp đồng thời màu sắc, biểu tượng hình học, văn bản và chuyển động.

### 12.6. Gói Nâng Cấp UI / UX chuẩn ARPG 2025–2026 (Mục 4 — ĐỀ XUẤT)

Chi tiết đặc tả kỹ thuật, phân đợt triển khai và tiêu chí nghiệm thu được quy định tại [Mục 4 — Nâng Cấp UI / UX theo Chuẩn ARPG 2025–2026](upgrades/04-nang-cap-ui-ux-arpg-2025-2026.md), tập trung vào 4 trụ cột:
1. **Combat HUD Thông Minh (P0):** *Reactive Elemental Skill Glow* gợi ý Phản Ứng / Tam Nguyên Tố trực tiếp trên 5 nút phép, tái cấu trúc Top-Center chống chồng đè **Boss Telegraph**, thu gọn Endgame Chips sang góc phải, thích ứng thiết bị **Touch ↔ PC Keyboard** và sửa căn giữa cửa sổ Túi Đồ mở giữa trận.
2. **Túi Đồ Grid + So Sánh Delta & Lò Rèn 3 Tab (P0):** Lưới icon trang bị có lọc/sắp xếp, mũi tên `▲` nâng cấp lực chiến, thẻ so sánh chênh lệch trực tiếp kèm nút 1 chạm `Tới Lò Rèn`; tách Lò Rèn thành 3 tab tác vụ (*Cường Hóa & Tẩy Luyện*, *Cổ Ngữ & Tôi Luyện*, *Rương & Điều Chế*).
3. **Điều Hướng Build & Progressive Disclosure (P1):** Đưa **27 Khía Cạnh (Aspects)** về làm tab thứ 3 trong `Pháp Thuật`, tách `Bản Đồ Thế Giới` thành 4 tab rõ vai trò, mở khóa UI theo tiến độ cấp/tầng và thêm dòng **Next-Step Goal Tracker** tại Thánh Điện.
4. **Game Feel & Trợ Năng (P2):** Thay `<select>` hệ thống bằng bộ chọn tùy biến có icon, thẻ Boon kiểu *Hades* cho Đền Thờ / Bàn Thờ / Sinh Tồn, hiệu ứng mở Rương & mốc `+5/+10/+15`, **Keyword Tooltip** giải thích thuật ngữ tại chỗ và tùy chọn `hudScale` / `showReactionHints`.


