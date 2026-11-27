# Mục 1 — Nâng Cấp Chiến Đấu Hành Động, Cảm Giác Tay & Tương Tác Môi Trường (v1.5)

- **Trạng thái:** ĐÃ TRIỂN KHAI & KIỂM THỬ (v1.5 — 27/11/2026) · Xem [Báo cáo triển khai](07-bao-cao-trien-khai-muc-01-va-02.md)
- **Liên kết tài liệu gốc:** [07-he-thong-chien-dau.md](../07-he-thong-chien-dau.md), [06-he-thong-nguyen-to-va-phep-thuat.md](../06-he-thong-nguyen-to-va-phep-thuat.md)
- **Module đã triển khai:** `src/core/types.ts`, `src/sim/combatMechanics.ts`, `src/content/eliteAffixes.ts`, `src/sim/combatSim.ts`, `src/sim/reactionEngine.ts`, `src/sim/damageResolver.ts`, `src/sim/dungeonMap.ts`, `src/ui/CombatHud.tsx`, `src/tests/combatUpgrade01.test.ts`

---

## 1. Mục tiêu thiết kế

Đưa nhịp chiến đấu của **Elemental Saga** tiệm cận chuẩn ARPG hiện đại 2025–2026: **phản hồi tức thì theo từng mili-giây**, **phá cơ chế Boss có chủ đích**, **quái Tinh Anh buộc đổi chiến thuật** và **Vùng Môi Trường 3D tương tác trực tiếp với phép thuật**, đồng thời vẫn bảo đảm chế độ **Auto Combat** khai thác thông minh toàn bộ cơ chế mới.

---

## 2. Bốn trụ cột nâng cấp chi tiết

### 2.1. Cảm giác điều khiển chuẩn ARPG (Combat Feel & Responsiveness)

| Cơ chế | Đặc tả hành vi đề xuất | Thông số tham khảo |
| --- | --- | --- |
| **Input Buffering (Hàng đợi lệnh)** | Khi người chơi bấm tung phép hoặc Né trong lúc animation hiện tại sắp kết thúc, hệ thống giữ lệnh trong bộ đệm và tự thực thi ngay khung hình hợp lệ đầu tiên — loại bỏ cảm giác "bấm không ăn phím". | Cửa sổ đệm `140ms` (`0.14s`), giữ tối đa 1 lệnh mới nhất (ưu tiên **Né** ghi đè lệnh tung phép). |
| **Dodge Cancel (Hủy hậu kỳ bằng Né)** | Cho phép dùng kỹ năng **Né (Dodge)** để ngắt ngay phần hậu kỳ (*recovery frames*) của mọi phép bậc Cơ Bản/Trung Cấp, hoặc hủy sớm phép đang tụ lực khi thấy Boss Telegraph. | Hủy tức thì sau `castTime × 0.75` (hoặc bất kỳ lúc nào với phạt không hoàn MP nếu hủy giữa chừng). |
| **Micro-Hitstop & Impact Slow-mo** | Khi kích hoạt **Phản Ứng Tam Nguyên Tố**, **Phá Tư Thế Boss** hoặc **Chí Mạng kết liễu Tinh Anh**, mô phỏng giảm tốc cục bộ nhẹ (`timeScale`) để tạo cảm giác "nặng đòn" mà không làm giật nhịp game. | Hitstop `45–75ms` (`timeScale = 0.25`) với cooldown nội bộ `1.5s` để tránh lạm dụng; tự tắt nếu người chơi bật chế độ giảm hiệu ứng. |
| **Slide-Cast (Vừa lướt vừa niệm)** | Phép bậc Cơ Bản cho phép nhân vật giữ một phần tốc độ di chuyển trong lúc niệm phép, giúp lối chơi thả diều (*kiting*) mượt như ARPG 2025–2026. | Giữ `45%` tốc độ di chuyển khi niệm phép Cơ Bản; `20%` với Trung Cấp; đứng vững `0%` với Thượng Cấp/Tuyệt Kỹ. |

### 2.2. Hệ thống Phá Tư Thế Boss 2.0 (Stagger / Posture Break)

Nâng cấp thuộc tính `breakPower` hiện có trên `SpellDef` thành vòng lặp phá cơ chế chiến thuật rõ ràng cho toàn bộ 11 Boss Guardian và Quái Tinh Anh:

1. **Thanh Tư Thế (`posture / maxPosture`):** Boss và Tinh Anh sở hữu thanh Tư Thế bên cạnh HP. Đòn thuộc nhóm **Break Reaction**, kỹ năng **Khống Chế (`control`)**, **Thổ/Băng/Lôi** và đòn phản công sau **Né Hoàn Hảo** gây sát thương Tư Thế cao.
2. **Ngắt Chiêu Tụ Lực (Interrupt Window):** Khi Boss bước vào trạng thái tụ lực kỹ năng diện rộng (*Channeling Telegraph*), sát thương Tư Thế nhận vào tăng **`+60%`**. Phá vỡ Tư Thế ngay lúc này sẽ **ngắt chiêu Boss** và thưởng thêm `+15 Nộ`.
3. **Cửa sổ Suy Yếu (`STAGGERED` — 4.5 giây):**
   - Boss quỵ xuống/bất động trong `4.5s`, mất toàn bộ giáp phòng ngự (`-30% DEF`) và chịu thêm **`+35%` sát thương Phản Ứng**.
   - Nếu người chơi tung **Phản Ứng Tam Nguyên Tố** hoặc **Tuyệt Kỹ** trong cửa sổ này sẽ kích hoạt đòn **Phản Kích Trừng Phạt (`PUNISH BURST`)**.
4. **Hồi phục & Kháng cộng dồn:** Sau khi thoát trạng thái `STAGGERED`, Boss hồi đầy thanh Tư Thế với ngưỡng `maxPosture × 1.25` (tối đa `2.0×`) để tránh khóa chết Boss vĩnh viễn.

### 2.3. Biến thể Quái Tinh Anh (Elite Affix Modifiers)

Thay vì Quái Tinh Anh (`warden` / `elite`) chỉ tăng HP và kích thước, mỗi Quái Tinh Anh trong Tháp Hầm Ngục sẽ nhận **1 Affix (Tầng 1–10)** hoặc **2 Affix (Tầng 11+)** từ bể 10 biến thể chiến thuật (khai báo data-driven trong `src/content/`):

| Mã Affix | Tên hiển thị | Cơ chế buộc người chơi phản ứng | Khắc chế gợi ý |
| --- | --- | --- | --- |
| `molten_trail` | **Hỏa Tích** | Để lại vệt dung nham cháy sau lưng khi di chuyển và phát nổ chậm sau khi chết `1.8s`. | Giữ khoảng cách, dùng Băng/Thủy. |
| `arcane_orbit` | **Quỹ Đạo Cổ Ngữ** | Xoay 2 tia năng lượng quanh thân gây sát thương nếu áp sát thiếu tính toán. | Né qua khe hở hoặc Trói Chân từ xa. |
| `storm_link` | **Lôi Liên** | Nối dây sét với quái gần nhất; gây sát thương cho Pháp Sư đi cắt ngang tia nối. | Dùng Hút Gom/Đẩy Lùi tách đội hình. |
| `frost_aegis` | **Băng Giáp** | Khởi đầu với khiên băng giảm `40%` sát thương trực tiếp cho đến khi bị phá bằng Hỏa hoặc Phá Tư Thế. | Phản ứng Tan Chảy / Bốc Hơi / Thổ. |
| `vampiric_pulse` | **Hút Sinh Lực** | Hồi `8%` máu tối đa khi đánh trúng người chơi bằng đòn Telegraph. | Né Hoàn Hảo hoặc Gây Mù / Choáng. |
| `teleporter` | **Thuấn Di** | Dịch chuyển ra sau lưng Pháp Sư mỗi `7s` kèm vùng cảnh báo ngắn `0.7s`. | Đặt Vùng Môi Trường quanh bản thân. |
| `mana_leech` | **Nhiễu Linh** | Tạo vòng hút `6 MP/s` nếu đứng quá gần trong bán kính `3.2m`. | Đánh tầm xa hoặc ngắt bằng Khống Chế. |
| `frenzied` | **Cuồng Bạo** | Dưới `40% HP` tăng `+35%` tốc độ đánh nhưng giảm `-20% DEF`. | Dồn sát thương kết liễu hoặc Đóng Băng. |
| `elemental_ward` | **Kháng Hệ Luân Phiên** | Đổi kháng nguyên tố mỗi `8s` giữa 2 hệ; hiển thị vòng màu rõ quanh chân. | Bộ 5 phép đa nguyên tố. |
| `summoner` | **Triệu Hồi Sư** | Triệu hồi 2 tiểu yêu mỗi `10s` (tối đa 4 con sống cùng lúc). | Phép Diện Rộng (`aoe`) & Lan Độc/Thiêu Đốt. |

### 2.4. Phản Ứng Phép × Vùng Môi Trường 3D (Field × Spell Cross-Reactions)

Khai thác tối đa **9 Vùng Trận Địa 3D (`ActiveFieldZone`)** đã xây dựng ở v1.4 bằng quy tắc **Cộng Hưởng Trận Địa**: khi phép thuật đánh trúng hoặc đi xuyên qua một Vùng Môi Trường đang tồn tại trên sân, toàn bộ vùng đó có thể biến hóa (có ICD `2.0s` cho mỗi vùng để cân bằng):

| Vùng Môi Trường (`kind`) | Phép kích hoạt vào vùng | Biến hóa Cộng Hưởng Trận Địa |
| --- | --- | --- |
| `spring` (**Suối Nguồn Thủy**) | **Lôi** | Biến thành **Hồ Điện Dẫn** trong `3.5s`: giật sét toàn bộ địch trong vùng và giảm giáp Lôi. |
| `spring` (**Suối Nguồn Thủy**) | **Băng** | Đóng cứng mặt nước thành **Sân Băng Vỡ**: đóng băng tức thì địch bên trong `1.5s`. |
| `lava` (**Dung Nham Hỏa**) | **Phong** | Thổi bùng **Lốc Lửa Lan Rộng**: mở rộng bán kính vùng `+35%` và hút nhẹ địch vào tâm. |
| `lava` (**Dung Nham Hỏa**) | **Thủy** | Kích hoạt **Sương Mù Bốc Hơi**: nổ sát thương Bốc Hơi diện rộng và tạo màn sương giảm độ chính xác địch `30%`. |
| `briar` (**Rừng Gai Thảo**) | **Hỏa** | Thiêu cháy thành **Biển Gai Lửa**: chuyển toàn bộ độc còn lại thành sát thương bùng nổ tức thời. |
| `briar` (**Rừng Gai Thảo**) | **Thủy** | **Nở Hoa Sinh Mệnh**: nhân đôi tốc độ hồi HP cho Pháp Sư đứng trong vùng trong `4s`. |
| `frost` (**Băng Vực**) | **Thổ** | **Nứt Vỡ Băng Tinh**: gây sát thương Phá Giáp & Phá Tư Thế cực mạnh lên mọi địch đang bị Làm Chậm/Đóng Băng. |
| `totem` (**Cột Thu Lôi**) | **Phong** | **Lôi Bão Cộng Hưởng**: tăng gấp đôi tần suất giật sét của Lôi Trụ trong `4s`. |
| `gravity` (**Hố Đen Ám**) | **Quang** | **Nhật Thực Hư Không**: kết thúc sớm hố đen bằng một vụ nổ chuẩn hóa sát thương theo tổng máu địch đã kéo vào. |

### 2.5. Nâng cấp Cơ chế Đặc thù cho đủ 11 Boss Guardian

Mở rộng mô hình **3 Thermal Cores** của Boss Hỏa *IGNIS* thành cơ chế tương tác riêng cho từng nhóm nguyên tố Boss:
- **Voltaris (Lôi):** Sinh *2 Trụ Tụ Điện* — phá trụ trước khi nạp đầy để tránh bão sét toàn sân.
- **Glacieris (Băng):** Dựng *Tường Băng Phản Chiếu* — cần đi vòng hoặc dùng Hỏa/Thổ phá vỡ.
- **Sylvanus (Thảo):** Mọc *Hạt Giống Hồi Sinh* — phải dọn hạt trong `6s` nếu không Boss hồi `12% HP`.
- **Solaris / Umbrax (Quang / Ám):** Cơ chế *Vùng An Toàn Đối Nghịch* — đứng vào vòng Quang khi Ám bùng nổ và ngược lại.
- **Chaos Prime (Endgame):** Luân chuyển 3 pha nguyên tố ngẫu nhiên theo seed, kết hợp kiểm tra phản ứng Tam Nguyên Tố.

### 2.6. Cập nhật Auto AI cho cơ chế mới

Bổ sung trọng số đánh giá trong 5 chiến thuật Auto AI (`src/sim/combatSim.ts`):
- **Boss Break:** Tự động ưu tiên kỹ năng có `breakPower` cao khi Boss đang ở trạng thái *Channeling Telegraph*; tự giữ Tuyệt Kỹ để xả vào cửa sổ `STAGGERED`.
- **Reaction First:** Nhận diện `ActiveFieldZone` đang mở trên sân để ưu tiên tung phép kích hoạt **Cộng Hưởng Trận Địa**.
- **Survival:** Tự động tránh vệt `molten_trail`, né nổ sau chết của Tinh Anh và ưu tiên phá lõi cơ chế Boss khi có nguy cơ tử vong.

---

## 3. Ảnh hưởng dữ liệu & Tiêu chí kiểm chứng

- **Bổ sung kiểu dữ liệu (`src/core/types.ts`):** `EnemyAffixId`, `BossPostureState`, `FieldMutationState`, `InputBufferEntry`.
- **Kiểm thử tự động bắt buộc (headless `node:test`):**
  1. Input buffer kích hoạt chính xác lệnh trong cửa sổ `140ms` và ưu tiên Dodge.
  2. Boss `posture` giảm đúng theo `breakPower`, nhận `+60%` khi đang channeling, kích hoạt `STAGGERED` `4.5s` và tăng ngưỡng lần sau.
  3. Toàn bộ 9 tổ hợp **Field × Spell Cross-Reaction** kích hoạt đúng biến hóa và tuân thủ ICD `2.0s`.
  4. Không có Affix Quái Tinh Anh nào gây kẹt bất tử hoặc vô hạn triệu hồi.
