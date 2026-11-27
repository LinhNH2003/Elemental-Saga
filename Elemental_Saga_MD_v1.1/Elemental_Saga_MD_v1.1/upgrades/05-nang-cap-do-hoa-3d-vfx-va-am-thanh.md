# Mục 5 — Nâng Cấp Đồ Họa 3D, VFX Nguyên Tố, Khí Quyển Vùng & Âm Thanh Đa Lớp (v1.5)

- **Trạng thái:** ĐỀ XUẤT
- **Ghi chú phạm vi:** Tài liệu này tập trung vào **khung cảnh 3D (Three.js), VFX chiến đấu, bầu khí quyển và âm thanh (Web Audio)**; không thay đổi bố cục UI/UX 2D (thuộc Mục 4 đã tạm bỏ qua).
- **Liên kết tài liệu gốc:** [15-kien-truc-ky-thuat-de-xuat.md](../15-kien-truc-ky-thuat-de-xuat.md), [16-can-bang-hieu-nang-va-kiem-thu.md](../16-can-bang-hieu-nang-va-kiem-thu.md), [art/art-direction-brief.md](../../../art/art-direction-brief.md)
- **Module dự kiến tác động:** `src/scene/GameViewport.ts`, `src/scene/vfx.ts`, `src/scene/vfxShaders.ts`, `src/scene/materials.ts`, `src/scene/meshes.ts`, `src/audio/soundEngine.ts`

---

## 1. Mục tiêu thiết kế

Nâng tầm ấn tượng nghe – nhìn của thế giới 3D **Stylized Arcane Fantasy** lên chuẩn ARPG hiện đại mà **không đánh đổi khả năng đọc tình huống (Combat Readability)** và **không hy sinh tốc độ khung hình** trên trình duyệt Desktop/Mobile.

---

## 2. Bốn trụ cột nâng cấp chi tiết

### 2.1. Phân cấp Thị giác Chiến đấu (Combat VFX Readability Hierarchy)

Trong ARPG có nhiều phép diện rộng, Vùng Môi Trường và Phản Ứng cùng lúc, nếu mọi hiệu ứng đều sáng rực như nhau sẽ gây mù mắt. Áp dụng bảng phân cấp bắt buộc 4 tầng (`renderOrder`, độ sáng emissive và độ mờ `opacity`):

| Tầng ưu tiên | Nhóm hiệu ứng 3D | Quy tắc thị giác bắt buộc |
| --- | --- | --- |
| **Tầng 1 (Cao nhất — Tuyệt đối rõ)** | **Boss Telegraph & Vùng Nguy Hiểm Quái Tinh Anh** | Viền đỏ/hổ phách sắc nét, vòng tiến độ lấp đầy tâm ra biên, `renderOrder` cao hơn mọi Vùng Môi Trường thân thiện để **không bao giờ bị che khuất**. |
| **Tầng 2 (Rõ nét)** | **Vị trí Pháp Sư, Né Hoàn Hảo & Vùng Môi Trường Tương Tác** | Vùng thân thiện có vòng viền mảnh + hạt bay lên chậm (`opacity <= 0.35` ở ruột vùng); khi xảy ra **Field × Spell Cross-Reaction**, nháy vòng cộng hưởng rõ `0.4s`. |
| **Tầng 3 (Nổi bật có tiết chế)** | **Phản Ứng Nguyên Tố (Dual / Tri-Elemental) & Phá Tư Thế** | Bùng sáng nhanh trong `0.25–0.45s` rồi rút gọn nhanh; không giữ khói đặc che khuất mô hình Boss quá `0.5s`. |
| **Tầng 4 (Nền & Hỗ trợ)** | **Đạn phép cơ bản, dư chấn mặt đất, hạt môi trường** | Tự động giảm mật độ hạt (`VFX Budget Governor`) khi số thực thể VFX hoạt động vượt ngưỡng quy định theo thiết lập `Cao / Vừa / Nhẹ`. |

### 2.2. Khí Quyển, Ánh Sáng & Dấu Ấn Mặt Sân Theo Từng Vùng (Biome Atmosphere 2.0)

Mỗi khu vực trong 11 vùng/tầng Tháp Hầm Ngục cần có cấu hình bầu khí quyển (`BiomeAtmosphereProfile`) tách biệt rõ rệt bằng dữ liệu trong `src/scene/materials.ts`:

- **Bảng ánh sáng 3 điểm + Sương mù định hướng (`FogExp2`):** Ví dụ *Hỏa Ngục* dùng ánh sáng viền cam nóng + tro bay lơ lửng; *Băng Vực* dùng ánh sáng xanh lam lạnh + tinh thể tuyết rơi; *Lôi Đình* chớp nhẹ môi trường xa theo chu kỳ; *Vực Thẳm Hỗn Nguyên* pha trộn tím hư không + vòng sao xoay chậm phía xa.
- **Vết tích chiến đấu tạm thời (Elemental Ground Scorch / Frost Decals):** Phép nổ Hỏa để lại vệt cháy xém mờ dần trong `3s`; phép Băng để lại lớp băng rạn trong `3.5s`; phép Thổ tạo vòng đá vỡ. Giới hạn tối đa `12` decal sống cùng lúc (tái sử dụng vòng tròn — ring buffer) để không tốn draw call.
- **Ánh sáng động cục bộ giới hạn (Pooled Point Lights):** Duy trì bể cố định tối đa **`3` đèn `PointLight` động** ưu tiên cho: (1) Phản Ứng Tam Nguyên Tố, (2) Vụ nổ Boss/Tuyệt Kỹ, (3) Đạn phép đang bay chính — tạo phản chiếu đẹp trên sàn đá/giáp kim loại mà không gây tụt FPS shader.

### 2.3. Nâng cấp Trình diễn Thực thể & Hoạt ảnh (Entity Juice & Hit Feedback)

- **Phản hồi trúng đòn & Trạng thái trên mô hình 3D (`meshes.ts`):**
  - **Hit-Flash & Rim-Glow theo nguyên tố:** Quái trúng đòn nháy sáng màu nguyên tố trong `90ms`, kèm độ nảy tỷ lệ nhỏ (`squash & stretch` 6%) giúp đòn đánh có trọng lượng vật lý.
  - **Hiệu ứng trạng thái trực quan:** Địch bị *Đóng Băng* phủ lớp băng bóng mờ; bị *Thiêu Đốt* có đốm lửa nhỏ bám thân; bị *Phá Tư Thế (`STAGGERED`)* cúi thấp thân + vòng sao choáng xoay trên đầu; Quái Tinh Anh hiển thị **vòng hào quang Affix dưới chân** để nhận diện từ xa.
- **Camera Động tinh tế (Dynamic Framing):**
  - Giãn nhẹ khoảng cách camera (`+8%`) khi đối đầu Boss khổng lồ hoặc khi Boss bước vào Phase 2/3 để tăng tầm nhìn né Telegraph.
  - Rung camera có hướng (*directional micro-shake*) theo hướng va chạm thay vì rung ngẫu nhiên, và **luôn tuân thủ tuyệt đối** cài đặt tắt rung (`screenShake: false`) cùng `prefers-reduced-motion`.

### 2.4. Hệ thống Âm thanh Phản hồi Đa lớp & Nhạc Nền Thích Ứng (Layered Web Audio)

Mở rộng `src/audio/soundEngine.ts` (giữ nguyên ưu điểm 100% Web Audio procedural — không phụ thuộc file tải nặng, chạy mượt offline):

1. **Âm thanh phân lớp theo 4 giai đoạn phép thuật:**
   - *Tụ lực (Charge):* Tiếng ngân cao độ tăng dần theo đặc trưng nguyên tố.
   - *Phóng phép (Cast):* Tiếng rít gió / lách tách điện / bùng lửa.
   - *Va chạm (Impact) & Chí mạng (Crit):* Tách riêng lớp trầm (*sub-thump*) cho va chạm và âm chuông pha lê sắc nét khi nổ Chí Mạng hoặc Phá Tư Thế.
   - *Phản Ứng (Reaction):* Chồng hòa âm đặc thù cho Dual Reaction và hợp âm vang trầm cho Tri-Elemental Reaction.
2. **Chống nghẽn tiếng (Audio Voice Limiting & Pitch Variance):**
   - Giới hạn tối đa `10` kênh SFX phát đồng thời + cooldown `45ms` cho cùng loại âm thanh; tự biến thiên cao độ (`±6% pitch jitter`) để spam phép hay đánh bầy quái nghe tự nhiên, không bị chói tai.
3. **Nhạc nền Thích ứng theo Ngữ cảnh (Adaptive Procedural Stems):**
   - **Thánh Điện (Sanctum):** Hợp âm chậm ấm áp, tạo cảm giác nghỉ ngơi và chuẩn bị build.
   - **Tháp Hầm Ngục (Exploration):** Nhịp nền đều, bí ẩn; tăng lớp bộ gõ khi giao tranh với Quái Tinh Anh.
   - **Đấu Trường Boss (Phase 1 → Phase 2/3):** Chuyển lớp bass & tiết tấu mượt (*crossfade 1.2s*) khi Boss xuống dưới `50% HP` hoặc vào trạng thái Enrage.
   - Bổ sung thanh điều chỉnh độc lập: **Âm lượng Nhạc nền (`musicVolume`)** và **Âm lượng Hiệu ứng (`sfxVolume`)**.

---

## 3. Ngân sách Hiệu năng & Tiêu chí Kiểm chứng

| Mức chất lượng (`vfxQuality`) | Trần hạt (Particles) | Đèn động (PointLights) | Ground Decals | Bóng đổ (Shadows) | Mục tiêu FPS |
| --- | --- | --- | --- | --- | --- |
| **Cao (`cinematic`)** | `320` | `3` | `12` | Bật (`PCFSoft`) | Desktop `60 FPS` |
| **Vừa (`balanced`)** | `160` | `2` | `6` | Bật (độ phân giải trung bình) | Desktop `60 FPS` / Mobile `45–60 FPS` |
| **Nhẹ (`performance`)** | `60` | `0` | `0` | Tắt | Mobile tầm trung ổn định `30–60 FPS` |

- **Tiêu chí kiểm chứng:** Không rò rỉ tài nguyên WebGL (`geometry / material / texture` được `dispose()` sạch khi chuyển cảnh), không vỡ tiếng khi kích hoạt cùng lúc 5 phép AOE + 3 phản ứng, và Boss Telegraph luôn nhìn thấy rõ qua mọi Vùng Môi Trường 3D.
