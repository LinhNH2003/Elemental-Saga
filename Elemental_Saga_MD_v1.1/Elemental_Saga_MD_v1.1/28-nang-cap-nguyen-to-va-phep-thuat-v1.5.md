# Nâng Cấp 2 — Hệ Thống Nguyên Tố & Phép Thuật Tương Tác (v1.5)

**Trạng thái:** ĐÃ TRIỂN KHAI & ĐỒNG BỘ MÃ NGUỒN  
**Phạm vi:** Nâng cấp chiều sâu tương tác phép thuật (Systemic Magic) dựa trên nền tảng 9 nguyên tố, 45 phép và 53 phản ứng sẵn có.

[Kết quả triển khai và kiểm chứng ngày 27/11/2026](../../docs/v1.5-upgrade-implementation.md#28--nguyên-tố-và-phép-thuật).

---

## 1. Tương Tác Phép × Vùng Trận Địa 3D (Systemic Field Reactions)

Toàn bộ **9 Vùng Môi Trường 3D (`ActiveFieldZone`)** trên sân đấu không còn tồn tại độc lập mà sẽ **phản ứng trực tiếp khi người chơi bắn phép nguyên tố khác đi qua hoặc nổ vào trong vùng** (`src/sim/fieldReactions.ts`):

| Phép kích hoạt | Vùng Môi Trường đang có | Phản Ứng Trận Địa | Hiệu ứng thực chiến |
| --- | --- | --- | --- |
| **Lôi** | Vùng **Thủy** (`spring`) | **Vùng Nhiễm Điện** (*Electrified Field*) | Giật sét toàn bộ địch trong vùng (`+135%` Pháp Lực), tăng `+70%` DPS vùng và làm choáng `0.9s`. |
| **Phong** | Vùng **Hỏa** (`lava`) / **Thảo** (`briar`) | **Lốc Nguyên Tố** (*Elemental Vortex*) | Hút gom kẻ địch vào tâm vùng, tăng `+60%` DPS và kéo dài vùng thêm `+2.0s`. |
| **Hỏa** | Vùng **Băng** (`frost`) | **Sương Hơi Bùng Nổ** (*Steam Burst*) | Kích nổ hơi nước diện rộng (`+160%` Pháp Lực) và gây **Mù (`blind`) `2.8s`** lên kẻ địch. |
| **Băng** | Vùng **Thủy** (`spring`) | **Đóng Băng Tức Thì** (*Flash Freeze*) | Trói cứng / Đóng băng toàn bộ địch trong vùng `2.2s` và giảm giáp `18%`. |
| **Thổ** | Bất kỳ vùng nguy hiểm / trận địa nào | **Địa Chấn Kết Tinh** (*Tectonic Barrier*) | Tạo Khiên hấp thụ cho Pháp Sư (`+16%` HP tối đa) và phá mạnh thanh Định Lực địch trong vùng. |
| **Quang** | Vùng **Ám** (`gravity`) | **Nhật Thực Sụp Đổ** (*Eclipse Collapse*) | Gây sát thương chuẩn diện rộng (`+185%` Pháp Lực) và nạp ngay `+14 Nộ`. |
| **Hỏa** | Vùng **Thảo** (`briar`) | **Bùng Cháy Rừng Gai** (*Wildfire Ignition*) | Đốt rụi vùng gai tạo vụ nổ Thiêu Đốt cực mạnh (`+175%` Pháp Lực) kèm DoT 4s. |

- Mỗi vùng có **thời gian hồi tương tác (`fieldReactionCooldown = 2.0s`)** để tránh vòng lặp vô hạn nhưng vẫn thưởng đậm cho người chơi biết đặt trận địa rồi kích nổ theo thứ tự.

---

## 2. Niệm Nhanh vs Giữ Nút Cường Hóa (Hold-to-Cast — Omega Cast)

Lấy cảm hứng từ cơ chế *Omega Moves* (*Hades II*), giúp tăng chiều sâu điều khiển trên cả **Mobile Landscape** lẫn **Desktop** mà **không cần thêm bất kỳ nút bấm nào**:

- **Niệm Nhanh (Tap / bấm nhanh phím `1–5`):** Thi triển phép tiêu chuẩn như hiện hành.
- **Giữ Nút Cường Hóa (`>= 0.45s` — giữ nút kỹ năng hoặc giữ phím `1–5` kèm `Shift` / giữ phím `1–5` rồi thả):**
  - Chi phí: `+35%` Mana.
  - Uy lực: **`1.55×` Sát thương**, gắn **`+1` tầng ấn nguyên tố phụ**, tăng **`+45%` lực Phá Định Lực (Stagger Break)**, và mở rộng **`+25%` bán kính AoE / Vùng Môi Trường**.
  - Phản hồi: Hào quang vàng **OMEGA** quanh Pháp Sư, chữ nổi **`✦ OMEGA!`** và xung chấn mạnh hơn.

---

## 3. Thanh Định Lực & Phá Giáp Nguyên Tố (Elemental Stagger Gauge)

Quái **Tinh Anh (`elite`)** và **Trùm (`boss`)** sở hữu thêm **Thanh Định Lực (`stagger / maxStagger`)** hiển thị ngay dưới thanh máu mục tiêu:

- **Cách bào mòn Định Lực:**
  - Mọi phép đều có chỉ số `breakPower` đóng góp vào sát thương Định Lực.
  - Dùng **Nguyên tố khắc chế điểm yếu của Boss** nhân **`1.6×`** lực phá giáp.
  - Kích hoạt **Phản Ứng thuộc nhóm `Break` / `Control`**, dùng **Cổ Ngữ Xuyên Phá**, **Omega Cast** hoặc đòn **Trọng Chấn Thổ** bào mòn Định Lực cực nhanh.
- **Khi Định Lực về `0` — VỠ GIÁP (`STAGGER BREAK!`):**
  - Ngắt lập tức đòn cảnh báo Boss Telegraph đang niệm.
  - Mục tiêu rơi vào trạng thái **Vỡ Giáp (`staggerBrokenTimer = 4.0s`)**: bị Choáng không thể hành động và **nhận `+40%` sát thương từ mọi nguồn**.
  - Pháp Sư được thưởng ngay **`+25 Mana`**, **`+12 Nộ`**, hiệu ứng Hitstop (`0.055s`) và rung chấn màn hình.
  - Sau `4.0s`, thanh Định Lực hồi đầy với ngưỡng cao hơn nhẹ (`+15%` mỗi lần vỡ giáp trong cùng trận để cân bằng).

---

## 4. Tuyệt Kỹ Biến Hóa Theo Nguyên Tố (Dynamic Elemental Ultimate)

Thay vì một Tuyệt Kỹ cố định giống nhau ở mọi build, `CombatSimulation` theo dõi **2 nguyên tố được người chơi sử dụng / kích phản ứng nhiều nhất** trong trận (`elementUsageTracker`) để tự động tổng hợp **Tuyệt Kỹ Song Nguyên đặc trưng**:

- **Ví dụ tổ hợp đặc trưng:**
  - *Hỏa + Thủy* → **Thiên Thạch Hơi Nước** (nổ bốc hơi diện rộng + hồi Mana).
  - *Lôi + Băng* → **Bão Tuyết Siêu Dẫn** (đóng băng + phá giáp 30%).
  - *Hỏa + Lôi* → **Sấm Sét Hỏa Ngục** (bạo phát Quá Tải + sát thương Định Lực cực lớn).
  - *Quang + Ám* → **Phán Quyết Nhật Thực** (sát thương chuẩn + tạo Khiên bảo hộ lớn).
  - Mọi cặp nguyên tố khác đều tự sinh tên gọi, màu sắc VFX kép, áp ấn cả 2 nguyên tố và kích hoạt tức thì **Phản Ứng tương ứng** trên toàn bộ mục tiêu trong tầm ảnh hưởng.
