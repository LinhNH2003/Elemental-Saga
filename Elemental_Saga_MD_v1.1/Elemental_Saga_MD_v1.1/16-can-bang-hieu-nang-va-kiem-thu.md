### 15.1. Balance methodology

Không cân bằng chỉ dựa vào cảm giác của người thiết kế. R&D cần tạo công cụ chạy mô phỏng nhiều build, boss và điều kiện để so sánh clear time, win rate, mana efficiency, damage contribution và survivability.

### 15.2. Chỉ số cần theo dõi

- Thời gian trung bình để clear boss theo level/build.

- Tỷ lệ thắng theo nguyên tố và chiến thuật Auto.

- Damage contribution của direct hit, DoT và reaction.

- Mana downtime và số lần không thể cast.

- Tỷ lệ sử dụng từng phép/aspect/relic.

- Số lần chết và nguyên nhân chính.

- Giá trị tài nguyên kiếm/tiêu theo giờ.

- Thời gian để mở khóa các mốc tiến trình.

### 15.3. Mục tiêu thời lượng tham khảo

| Mốc tiến trình | Thời lượng tham khảo | Điều kiện đánh giá |
| --- | --- | --- |
| Tutorial | 0–2 giờ | Người chơi hiểu Hub, phép, reaction và Auto/Manual. |
| Chapter đầu | 2–5 giờ | Mở được một số vùng và boss mới. |
| Khám phá nguyên tố | 5–12 giờ | Người chơi thử nhiều nguyên tố/reaction. |
| Build cơ bản | 12–20 giờ | Có build có chủ đích, mastery và gear. |
| Dungeon cao | 20–30 giờ | Người chơi cần tối ưu build và cơ chế. |
| Hoàn thành story | 30–40 giờ | Campaign và boss chính hoàn tất. |
| Collection/endgame | 40–50 giờ | Mục tiêu sưu tầm và thử thách dài hạn. |

Các con số là mục tiêu định hướng, không phải cam kết. Cần kiểm chứng qua playtest; nếu thời lượng tăng nhưng quyết định gameplay không tăng thì đó không phải tiến triển tốt.

### 15.4. QA và test cases (ĐÃ TRIỂN KHAI 22 UNIT TESTS TỰ ĐỘNG)

Bộ test tự động headless tại `src/tests/sim.test.ts` (`npx tsx --test src/tests/sim.test.ts`) đã bao phủ 22 nhóm kiểm thử tất định:

- Kiểm chứng quy mô nội dung (9 nguyên tố, 27 phép, 27 aspects, 53 reactions, 11 vùng/boss), ảnh hưởng của Aspects, Damage Resolver (DEF/RES) và Reaction Engine (2/3 nguyên tố + ICD).
- Mô phỏng chiến đấu tất định theo seed, chuyển phase IGNIS + sinh 3 Thermal Cores và chạy ổn định toàn bộ 5 chiến thuật Auto AI.
- Chế tạo & kinh tế (khóa affix khi reforge, tháo dỡ, mở rương, chuyển cấp nâng cấp), nâng cấp dữ liệu save v2 → v3 và tính thưởng offline có trần 8 giờ.
- Điều khiển Mobile Landscape: vùng chết/kẹp biên tròn của `VirtualJoystick`, bố cục 8 nút hình quạt (`≥ 44px`, nằm trong màn hình, không chồng lấn) và chuẩn hóa tỉ lệ cooldown `[0, 1]`.
- Tháp Hầm Ngục & RPG vĩnh viễn: sinh bản đồ đa phòng, va chạm tường hầm ngục, xác thực tỉ lệ rơi đồ phân bậc (Boss 100% > Tinh Anh ~62% > Quái Nhỏ ~22%), tỉ lệ tăng sức mạnh từ `INT / VIT / WIS / AGI`, và chuyển tầng `1 → 2` giữ nguyên cấp độ & trang bị (zero-reset).
- **Né Đúng Thời Điểm (`isTimedDodgeInTelegraph` & `CombatSimulation`):** Xác nhận tăng `perfectDodgeCount`, phát sự kiện `perfect_dodge`, cộng `+10 Nộ`, không cộng trùng trong cùng một lần lướt và không kích hoạt nhầm ngoài vùng nguy hiểm.
- **Tiến trình Khởi Đầu & Mở Khóa Dần 5 Ô Phép:** Kiểm chứng mốc mở khóa `[1, 1, 3, 6, 10]` và chuẩn hóa `ensureUnlockedSlotsEquipped`; xác nhận save mới khởi đầu ở Cấp 1 theo cả 3 nhánh Nguyên Tố Khởi Nguyên (**Hỏa / Thủy / Lôi**); và kiểm chứng `CombatSimulation` chặn thi triển ô khóa (cả Manual lẫn Auto AI) ở Cấp 1 rồi tự mở khóa Ô 3 trực tiếp khi thăng lên Cấp 3 giữa trận.

### 15.5. Performance

Mục tiêu desktop 60 FPS là mục tiêu tham khảo, cần xác định cấu hình máy và trình duyệt chuẩn. Hệ thống đã triển khai 3 mức chất lượng **VFX (`Cao / Vừa / Nhẹ`)** cho phép tắt bóng đổ và hạ pixel ratio mượt trên thiết bị di động, dùng hoạt ảnh CSS thuần GPU (`transform` / `opacity`, không dùng `backdrop-filter` nặng) cho hiệu ứng viền **Né Hoàn Hảo** trên `CombatHud`, kết hợp dọn tài nguyên GPU khi chuyển cảnh.

