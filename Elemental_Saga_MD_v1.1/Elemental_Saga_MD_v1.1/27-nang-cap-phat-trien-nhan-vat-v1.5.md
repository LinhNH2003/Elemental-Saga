# Nâng Cấp 1 — Cơ Chế Phát Triển Nhân Vật Chuyên Sâu (v1.5)

**Trạng thái:** ĐÃ TRIỂN KHAI & ĐỒNG BỘ MÃ NGUỒN  
**Phạm vi:** Nâng cấp chiều sâu xây dựng lối chơi (Buildcraft) theo chiều ngang — chuyển trọng tâm từ "cộng % chỉ số thuần túy" sang "biến đổi cơ chế chiến đấu thực chiến".

[Kết quả triển khai và kiểm chứng ngày 27/11/2026](../../docs/v1.5-upgrade-implementation.md#27--phát-triển-nhân-vật).

Mốc tiếp cận các hệ thống trong đợt nâng cấp tiếp theo được quy định trong [đặc tả mở khóa theo cấp nhân vật](31-mo-khoa-he-thong-nang-cap-theo-cap-nhan-vat.md).

---

## 1. Nâng Cấp 27 Khía Cạnh Nguyên Tố Thành Cơ Chế Thực Chiến (Behavioral Aspects)

Thay vì chỉ cộng chỉ số phẳng (`+18% ST Nguyên tố`), mỗi trong **27 Elemental Aspects** (3 nhánh × 9 nguyên tố) nay mang thêm **Hiệu Ứng Hành Vi Riêng (`behaviorId` / `behaviorText`)** thực thi trực tiếp trong `CombatSimulation`:

| Nguyên tố | Nhánh 1 | Nhánh 2 | Nhánh 3 |
| --- | --- | --- | --- |
| **Hỏa** | *Tro Tàn Bất Diệt*: Đủ 4 tầng Thiêu Đốt tự kích nổ AoE (140% Pháp Lực). | *Bùng Nổ Tro Tàn*: Đòn Chí Mạng Hỏa nổ lan thêm 35% sát thương chuẩn. | *Hỏa Diễm Lan Tỏa*: Né (Dodge) để lại vệt dung nham đốt địch 3s. |
| **Thủy** | *Thanh Lưu Vô Tận*: Niệm phép Thủy hồi thêm 4% HP tối đa. | *Chất Xúc Tác Đại Dương*: Kích hoạt phản ứng Thủy giảm 0.5s hồi chiêu mọi phép. | *Thủy Mạc Hộ Thân*: Hộ Thuẫn Thủy tăng thêm 25% hiệu lực & thanh tẩy làm chậm. |
| **Băng** | *Hàn Băng Giòn Vỡ*: Đánh mục tiêu đang Làm Chậm/Đóng Băng gây thêm +30% sát thương Phá Băng. | *Vĩnh Đông Khống Chế*: Phép Băng kéo dài thời gian Khống Chế/Định Lực thêm +30%. | *Lăng Kính Tuyết*: Kích phản ứng Tam Nguyên có Băng nổ vòng sương băng xung quanh mục tiêu. |
| **Lôi** | *Siêu Tốc Lôi Điện*: Mỗi 3 phép Lôi tăng +25% Tốc Độ Niệm trong 4s. | *Chuỗi Sét Cộng Hưởng*: Phép Lôi tự nảy hồ quang sang tối đa 2 mục tiêu gần kề (45% sát thương). | *Hồ Quang Chí Mạng*: Chí mạng Lôi phục hồi +6 Nộ & +6 Mana. |
| **Phong** | *Cơn Lốc Lưu Chuyển*: Né Đúng Thời Điểm (Né Hoàn Hảo) giảm ngay 1.5s hồi chiêu phép Phong. | *Cuồng Phong Khuếch Tán*: Phép Phong lan ấn nguyên tố từ mục tiêu chính sang kẻ địch trong bán kính 4.5m. | *Linh Phong Thanh Thoát*: Di chuyển liên tục tích tốc độ chạy & +12% sát thương đòn kế. |
| **Thổ** | *Thạch Giáp Bất Hoại*: Khi có Hộ Thuẫn, phản lại 30% sát thương địch đánh vào. | *Chấn Động Phá Giáp*: Phép Thổ gây thêm +35% sát thương Định Lực (Stagger Break). | *Trọng Lực Địa Chấn*: Phép Thổ làm chậm địch 25% và kéo gần tâm va chạm. |
| **Thực vật** | *Độc Bào Tử Tích Tụ*: Độc Thảo cộng dồn tối đa 3 tầng, nổ độc khi hết thời lượng. | *Sinh Trưởng Mạnh Mẽ*: Mỗi giây gây sát thương Thảo hồi 2.5% HP. | *Dây Leo Trói Buộc*: Phép Thảo đầu tiên lên mỗi địch gây Trói Chân 1.5s. |
| **Quang** | *Thánh Quang Bảo Hộ*: Hồi phục/Tạo Khiên bằng phép Quang tăng +15% Pháp Lực trong 4s. | *Ánh Sáng Phán Xét*: Phép Quang gây thêm +25% sát thương lên mục tiêu có Giáp/Định Lực cao. | *Thánh Ca Năng Lượng*: Tung phép Quang hồi thêm +8 Nộ cho Tuyệt Kỹ. |
| **Ám** | *Lời Nguyền Hư Không*: Địch dính ấn Ám bị giảm 15% sát thương gây ra. | *Huyết Ma Hút Hồn*: Phép Ám hút sinh lực tương đương 8% sát thương gây ra. | *Nhật Thực Hủy Diệt*: Gây thêm +35% sát thương kết liễu mục tiêu dưới 35% HP. |

---

## 2. Chuyển Chức / Thăng Hoa Pháp Sư (Archmage Ascension)

Mở khóa chuyên môn hóa định hình lối chơi từ **Cấp 15** (cho phép xem trước ngay từ Cấp 1 và chuyển đổi tự do tại Thư Viện Pháp Thuật ở Thánh Điện):

| Chức nghiệp (`AscensionId`) | Bản sắc lối chơi | Cơ chế đặc thù |
| --- | --- | --- |
| **Cộng Hưởng Sư** (`resonance_savant`) | Chuyên gia Phản Ứng 2–3 Nguyên Tố | `+20%` Sát thương Phản Ứng; mỗi phản ứng giảm `0.45s` hồi chiêu mọi phép và giữ lại 1 tầng ấn nguyên tố nền để dễ nối chuỗi Tam Nguyên. |
| **Trận Pháp Sư** (`runemaster`) | Bậc thầy Vùng Môi Trường 3D | `+25%` Bán kính & Thời lượng Vùng Trận Địa 3D; đứng trong vùng của mình tăng `+18%` Pháp Lực & `+4 Mana/s`; mở rộng hiệu lực Tương Tác Trận Địa thêm `+30%`. |
| **Chiến Pháp Sư** (`battlemage`) | Pháp sư cận chiến & Né phản công | Lướt Né gây xung kích nguyên tố (`130%` Pháp Lực) lên địch trên đường lướt; `+25%` Sức mạnh Hộ Thuẫn; **Né Hoàn Hảo** ban thưởng `+25%` Tỷ lệ Chí Mạng trong `4s`. |

---

## 3. Cổ Ngữ Hỗ Trợ Gắn Ô Phép (Support Runes)

Mỗi trong **5 Ô Phép** trang bị được gắn tối đa **1 Cổ Ngữ Hỗ Trợ** (`save.magic.slotRunes[0..4]`) để tùy biến trực tiếp cách hoạt động của phép đặt trong ô đó:

| Mã Cổ Ngữ | Tên hiển thị | Tác động cơ chế | Đánh đổi / Điều kiện |
| --- | --- | --- | --- |
| `rune_multishot` | **Cổ Ngữ Đa Tiễn** | Bắn thêm `+1` tia/đạn và tăng `+22%` tổng sát thương chia đợt. | Tăng `+15%` tiêu hao Mana. |
| `rune_pierce` | **Cổ Ngữ Xuyên Phá** | Bỏ qua `25%` Phòng Thủ mục tiêu và tăng `+30%` lực Phá Định Lực (Stagger). | — |
| `rune_siphon` | **Cổ Ngữ Hút Linh** | Đánh trúng địch hồi `+8` Mana và `3%` HP tối đa. | Giảm `8%` sát thương gốc của phép. |
| `rune_echo` | **Cổ Ngữ Dư Chấn** | `32%` xác suất kích hoạt thêm một đòn Dư Chấn tức thì (`55%` uy lực). | Tăng `+0.6s` hồi chiêu. |
| `rune_expand` | **Cổ Ngữ Khuếch Đại** | Tăng `+30%` bán kính AoE/Vùng Môi Trường & `+25%` thời lượng tồn tại. | Tăng `+10%` tiêu hao Mana. |
| `rune_counter` | **Cổ Ngữ Phản Kích** | Sau khi **Né Hoàn Hảo**, lần niệm kế tiếp của ô phép này tốn `0 Mana` và gây `+45%` sát thương. | Yêu cầu canh Né chuẩn. |

---

## 4. Tiến Hóa Phép Theo Thông Thạo (Skill Evolution — Mastery Lv.3)

Khi một phép đạt **Thông Thạo Cấp 3 (`mastery.level >= 3`)**, người chơi có thể chọn **1 trong 2 Nhánh Tiến Hóa** (`a` hoặc `b`, lưu tại `save.magic.spellEvolutions[spellId]`) ngay trong Thư Viện Pháp Thuật:

- **Nhánh A — Bạo Phát Tập Trung (`Focused Burst`):** `+24%` sát thương đơn/chí mạng, `+25%` lực Phá Định Lực, phù hợp hạ Boss nhanh.
- **Nhánh B — Lan Truyền Cộng Hưởng (`Resonant Spread`):** Giảm `15%` hồi chiêu, mở rộng `+25%` tầm ảnh hưởng/thời lượng Vùng hoặc Buff và gắn thêm `+1` tầng ấn nguyên tố, phù hợp càn quét Tháp Hầm Ngục & kích chuỗi Phản Ứng.

---

## 5. Tinh Linh Nguyên Tố Đồng Hành (Elemental Familiar)

Người chơi sở hữu một **Tinh Linh Nguyên Tố** bay xoay quanh Pháp Sư trong cả Thánh Điện lẫn Chiến Đấu 3D (`save.player.familiar`):

- **Tự do đổi hệ (9 Nguyên Tố):** Cho phép chọn bất kỳ nguyên tố nào làm nguồn **"mồi ấn" tự động (Auto-Primer)** để phối hợp với bộ 5 phép chính (ví dụ: cầm phép Hỏa/Lôi và mang Tinh Linh Thủy để liên tục kích Bốc Hơi / Điện Giật).
- **Nâng cấp Cấp 1 → 10:** Tiêu tốn **Tinh Hoa + Tinh Thể nguyên tố** để rút ngắn chu kỳ tấn công (`3.4s → 1.9s`), tăng sát thương phụ trợ (`35% → 90%` Pháp Lực) và tăng lượng Mana hồi cho chủ nhân mỗi lần Tinh Linh kích hoạt Phản Ứng.
- **Tích hợp 3D & Headless Sim:** Tinh Linh hoạt động tất định trong `CombatSimulation` và hiển thị bằng khối tinh thể 3D bay theo quỹ đạo quanh Pháp Sư trong `GameViewport`.
