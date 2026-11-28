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
- Menu `⋯` trong trận cho đổi mức hiệu ứng `Điện ảnh / Cân bằng / Nhẹ`, bật/tắt âm thanh và mở nhật ký. Tùy chọn **Rung màn hình** nằm trong Cài Đặt.
- Damage numbers có phân cấp: thường, critical, reaction, heal/shield và né hoàn hảo.

### 12.3. Điều hướng & Giao diện Mobile Landscape chuẩn Game ARPG (ĐÃ TRIỂN KHAI)

Giao diện được thiết kế ưu tiên chuẩn **điện thoại nằm ngang (Mobile Landscape)** giống game ARPG di động thực thụ, đồng thời tương thích mượt trên máy tính:

- **Màn hình Tiêu Đề (`TitleScreen`):** Cho phép người chơi mới chọn **Nguyên Tố Khởi Nguyên** (**Hỏa** / **Thủy** / **Lôi**) dạng `radiogroup` 3 thẻ gọn sắc nét hiển thị rõ lộ trình mở Ô `3 / 4 / 5` tại Cấp `3 · 6 · 10`, đồng thời giữ góc nhìn Thánh Điện 3D sống động phía sau thông thoáng.
- **Lớp nhắc xoay ngang (`RotateDeviceOverlay`):** Điện thoại đang cầm dọc hiện màn nhắc xoay ngang. Nếu đang giao chiến, xoay về dọc sẽ tự tạm dừng trận.
- **HUD trong trận (`CombatHud`):**
  - *Trái* có bốn thanh Máu, Mana, Nộ và EXP với độ dày khác nhau. Máu và Mana hiện số như `35/35`, Nộ và EXP hiện phần trăm. Các số căn phải trên một dòng, nhãn chỉ có trong thông tin trợ năng hoặc khi di chuột. Nút Auto và các biểu tượng hiệu ứng của nhân vật nằm phía dưới.
  - *Giữa* có tên, biểu tượng hệ, thanh máu kèm số hiện tại/tối đa, biểu tượng giáp và các biểu tượng trạng thái. Bấm biểu tượng để xem chi tiết. Mục tiêu có Thế Thủ hiện thêm thanh mảnh dưới thanh máu. Cảnh báo đòn và nút tương tác trận địa nằm dưới khung mục tiêu.
  - *Phải* có nút đổi mục tiêu khi hầm ngục còn nhiều địch, **Túi đồ**, **Tạm dừng** và menu `⋯`. Bản đồ nhỏ ở ngay dưới cụm nút. Phím tắt của HUD được ghi trong [hệ thống chiến đấu](07-he-thong-chien-dau.md).
- **Điều khiển cảm ứng 2 ngón tay:**
  - *Góc dưới trái:* `VirtualJoystick` bán trong suốt mượt mà.
  - *Góc dưới phải:* Cụm 8 nút kỹ năng bố trí hình quạt (`Radial Skill Cluster`) gồm 5 ô phép, **Tụ Linh**, **Né** và **Tuyệt Kỹ** — toàn bộ nút đạt chuẩn chạm `≥ 44px`, nằm gọn trong vùng an toàn (`safe-area-inset`) và đã kiểm thử tự động đảm bảo không chồng lấn. Các ô phép chưa mở khóa hiển thị dạng huy hiệu niêm phong viền nét đứt kèm biểu tượng ổ khóa, số thứ tự ô và mốc `Lv.3 / Lv.6 / Lv.10` gọn gàng bên trong vòng tròn.
- **Thư Viện Pháp Thuật (`MagicLibraryPanel`) & Khung Giao Diện Cây Thiên Phú 5 Tầng (`TalentTreeView`):**
  - *Tab Phép* dùng danh sách phẳng với ba cột **Chiêu thức · Mana · Hồi chiêu** và bộ lọc theo nguyên tố, vai trò. Mana và hồi chiêu trong danh sách là giá trị cơ bản của phép. Khi chọn phép, khung bên cạnh hiện mô tả, chỉ số và điều kiện học. Với phép đã học, chọn một ô đã mở rồi bấm **Gắn vào ô** ngay dưới tên phép. Đổi ô giữ nguyên phép đang xem.
  - *Tab Cây Thiên Phú Nguyên Tố (mở rộng khung `xl` `max-w-6xl`):* Thanh chọn 10 nhánh (`Cốt Lõi` + 9 Nguyên Tố) hiển thị số điểm đầu tư & dấu `◆` Đột Phá; **khung cây 5 tầng trực quan** chia rõ **Thanh Mốc 5 Tầng bên trái** (`Tầng 1 Khởi Nguồn` → `Tầng 5 Tối Thượng`) và **Vùng Sơ Đồ Chòm Sao SVG bên phải** hiển thị đồng thời cả 5 tầng không chồng lấn.
  - *Trực quan hóa yêu cầu vật phẩm đột phá & đường liên kết:* Mỗi nút thiên phú hiển thị trực tiếp **biểu tượng + tỷ lệ sở hữu/yêu cầu vật phẩm** (Tinh Thể, Lõi Đột Phá lục giác, Mảnh Tinh Tú, hoặc `✓ Đã khai mở`). Di chuột hoặc chọn nút sẽ làm sáng toàn bộ chuỗi đường nối tổ tiên (vàng) và nhánh con (xanh lam); bảng chi tiết bên phải hiển thị **thẻ vật phẩm đột phá trực quan (`Đủ ✓` / `Thiếu N`)**, nút bấm nhảy nhanh tới **Thiên Phú tiên quyết**, thanh tiến độ **Điểm nhánh**, nguồn săn vật phẩm và nút **Tẩy Điểm Miễn Phí**.
- **Túi đồ (`InventoryRelicPanel`)** mở mặc định ở **Nhân vật**, có chân dung, bốn ô trang bị xung quanh và bảng **Tổng hợp chỉ số** bên cạnh. Chọn ô để mở danh sách đồ cùng loại. Có thể lọc theo phẩm chất hoặc **Lực cao hơn**, rồi sắp theo lực, chỉ số nhân vật sau khi mặc, cấp đồ hoặc mới nhất. Khung chi tiết hiện chênh lệch khi thay đồ. Sau khi bấm **Mặc trang bị**, ô trang bị và bảng tổng cập nhật ngay.
- **Thanh truy cập Thánh Điện (`SanctumDock`) & Bảng Kết Quả Trận.** Thanh trạng thái dẫn tới Thư Viện Pháp Thuật qua dòng tiến độ ô phép. Thánh Điện có gợi ý bước tiếp theo và nút vào nhanh tầng Tháp cao nhất đã mở. Bảng kết quả làm nổi bật việc lên cấp và mở ô phép mới.

### 12.4. UX state

- Locked: hiển thị điều kiện mở khóa.
- Available: có thể thao tác.
- New: có nội dung mới chưa xem (ví dụ badge `+N` điểm thuộc tính trên nút **Túi / Chỉ Số**).
- Insufficient Resource: hiển thị thiếu gì và số lượng cần.
- Invalid Action: giải thích vì sao không thể thực hiện.
- Confirmation: yêu cầu xác nhận với thao tác tiêu hao lớn hoặc không thể hoàn tác (`ConfirmButton`).

### 12.5. Accessibility và thiết lập (ĐÃ TRIỂN KHAI)

Các nút và mục menu có viền focus khi dùng bàn phím. Cài Đặt có tùy chọn cỡ HUD, gợi ý phản ứng, ẩn joystick khi dùng bàn phím, chất lượng VFX, âm thanh và rung màn hình. Các hiệu ứng giao diện có hỗ trợ `prefers-reduced-motion`.

### 12.6. Gói nâng cấp UI/UX ARPG 2025–2026

Gói nâng cấp đưa Khía Cạnh vào Thư Viện Pháp Thuật, chia Bản Đồ thành bốn tab và Lò Rèn thành ba nhóm tác vụ. Có thể mở đúng món từ khung chi tiết trang bị sang Lò Rèn tại Thánh Điện. Xem [đề án ban đầu](upgrades/04-nang-cap-ui-ux-arpg-2025-2026.md) và [báo cáo kiểm chứng](../../docs/v1.5-upgrade-implementation.md).


