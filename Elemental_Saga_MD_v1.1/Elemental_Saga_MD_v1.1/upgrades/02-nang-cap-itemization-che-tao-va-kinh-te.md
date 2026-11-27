# Mục 2 — Nâng Cấp Itemization 2.0, Khảm Cổ Ngữ, Chế Tạo & Kinh Tế Endgame (v1.5)

- **Trạng thái:** ĐÃ TRIỂN KHAI & KIỂM THỬ (v1.5 — 27/11/2026) · Xem [Báo cáo triển khai](07-bao-cao-trien-khai-muc-01-va-02.md)
- **Liên kết tài liệu gốc:** [09-trang-bi-che-tao-va-kinh-te.md](../09-trang-bi-che-tao-va-kinh-te.md)
- **Module đã triển khai:** `src/core/types.ts`, `src/content/itemization.ts`, `src/content/equipment.ts`, `src/sim/crafting.ts`, `src/sim/characterStats.ts`, `src/sim/offlineCalculator.ts`, `src/sim/dungeonMap.ts`, `src/sim/damageResolver.ts`, `src/sim/reactionEngine.ts`, `src/sim/combatSim.ts`, `src/persistence/saveManager.ts`, `src/ui/panels/ForgeAndInventoryPanels.tsx`, `src/App.tsx`, `src/tests/itemizationUpgrade02.test.ts`

---

## 1. Mục tiêu thiết kế

Chuyển hệ thống trang bị từ mô hình **"cộng chỉ số thuần tuyến tính"** sang mô hình **Itemization 2.0 chuẩn ARPG 2025–2026**: mỗi món đồ bậc cao hay Cổ Vật phải có khả năng **định hình lối chơi**, quá trình chế tạo **có kiểm soát rủi ro minh bạch (Deterministic Crafting)**, farm hầm ngục không bị rác túi đồ nhờ **Tự Động Phân Giải thông minh**, và dòng chảy tài nguyên cân bằng từ Cấp 1 đến Cấp 100+.

---

## 2. Bốn trụ cột nâng cấp chi tiết

### 2.1. Nội Tại Biến Đổi Cơ Chế trên Đồ Mythic & Cổ Vật (Build-Defining Powers)

Mọi trang bị bậc **Mythic** và nhóm **Cổ Vật (Relics)** mới sẽ sở hữu 1 dòng **Ấn Ký Độc Quyền (`uniquePowerId`)** thay đổi hành vi chiến đấu thay vì chỉ cộng `% Pháp Lực`:

| Mã nội tại | Áp dụng cho Slot | Hiệu ứng biến đổi lối chơi |
| --- | --- | --- |
| `echo_prism` | Pháp Trượng (`staff`) | Mỗi lần tung phép thứ 3 sẽ tự động phóng thêm **1 bản sao Vọng Âm** gây `45%` sát thương và áp đầy đủ ấn nguyên tố. |
| `conduit_weave` | Pháp Bào (`robe`) | Khi đứng trong **Vùng Môi Trường thân thiện**, nhận thêm `25%` tốc độ hồi chiêu cho toàn bộ kỹ năng Khống Chế & Phụ Trợ. |
| `tri_catalyst` | Nhẫn Ấn (`ring`) | Kích hoạt **Phản Ứng Tam Nguyên Tố** hoàn trả `30%` Mana tiêu hao và làm mới `2s` hồi chiêu của kỹ năng Né. |
| `elemental_converter` | Linh Hạch (`core`) | Chuyển hóa `50%` sát thương cộng thêm của nguyên tố cao nhất sang áp dụng cho **mọi nguyên tố khác** (mở đường cho build Đa Nguyên Tố). |
| `shatter_crown` | Cổ Vật (`relic`) | Đánh chí mạng vào kẻ địch đang bị **Choáng / Đóng Băng / Trói** tạo nổ lan `3.0m` gây sát thương bằng `20%` sát thương đòn đánh. |
| `phoenix_ember` | Pháp Bào (`robe`) | Khi Hộ Thuẫn bị vỡ, bùng phát sóng chấn động đẩy lùi địch xung quanh và tăng `+20%` Tốc Niệm trong `4s` (ICD `12s`). |
| `thunder_stride` | Nhẫn Ấn (`ring`) | **Né Hoàn Hảo** tự động giáng 1 tia Lôi Phạt vào kẻ địch gần nhất và kích hoạt cộng hưởng ấn sẵn có trên mục tiêu. |
| `gravity_heart` | Linh Hạch (`core`) | Tăng `+25%` bán kính mọi **Vùng Môi Trường 3D** và kéo dài thời gian tồn tại thêm `2.0s`. |

> **Nguyên tắc chống lạm phát:** Mỗi `uniquePowerId` chỉ kích hoạt **1 lần** ngay cả khi trùng lặp, không tạo vòng lặp tự kích hoạt vô hạn và luôn ghi rõ giới hạn ICD trong mô tả.

### 2.2. Hệ thống Khảm Cổ Ngữ & Tôi Luyện Định Hướng (Rune Sockets & Tempering)

Lấy cảm hứng từ chế tạo định hướng ARPG hiện đại (*Last Epoch Forging Potential* & *Diablo IV Tempering*) nhưng tinh gọn để hợp với vòng lặp chơi 10–20 phút:

#### A. Lỗ Khảm Cổ Ngữ (`sockets`)
- Trang bị bậc **Epic** có `1` lỗ khảm; **Legendary / Mythic** có `2` lỗ khảm (có thể đục thêm lỗ thứ 2 bằng vật phẩm *Búa Cổ Ngữ* rơi từ Boss Tầng 10+).
- **12 loại Cổ Ngữ Nguyên Tố & Chiến Thuật** (gắn vào và tháo miễn phí tại Lò Rèn, không làm vỡ đồ):
  - *9 Cổ Ngữ Nguyên Tố:* Cộng xuyên kháng nguyên tố (`+8% PEN`) hoặc kéo dài thời lượng ấn (`+1.5s`).
  - *3 Cổ Ngữ Chiến Thuật:* **Cổ Ngữ Phá Giáp** (`+18% Break Power`), **Cổ Ngữ Tụ Nộ** (`+15%` tốc độ nạp Tuyệt Kỹ), **Cổ Ngữ Bảo Hộ** (`+12%` hiệu quả Khiên & Hồi Máu).
- **Cổ Ngữ Cộng Hưởng (2-Rune Word):** Khi khảm đúng 2 Cổ Ngữ tương sinh lên cùng 1 món đồ Legendary/Mythic (ví dụ: *Hỏa + Phong* = **Bão Diệm**; *Thủy + Lôi* = **Tụ Điện**; *Quang + Thổ* = **Thánh Lũy**), kích hoạt thêm 1 dòng phụ thưởng đặc biệt.

#### B. Tôi Luyện Hữu Hạn (`temperingSlots` & `temperCharges`)
- Mỗi món đồ Epic+ cho phép chọn **1 Công thức Tôi Luyện (Temper Manual)** theo nhóm build (*Đốt Cháy / Bạo Kích / Vùng Môi Trường / Sinh Tồn / Tốc Độ*) để khắc thêm **1 dòng Affix định hướng** không bị trộn lẫn trong bể RNG chung.
- Mỗi món đồ có tối đa **`5` lượt Tôi Luyện (`temperCharges`)** để roll lại giá trị tốt hơn; khi hết lượt, món đồ giữ nguyên dòng tốt nhất gần nhất (hoặc dùng *Tinh Thạch Phục Hồi* hiếm để làm mới 1 lần duy nhất).

### 2.3. Chuẩn hóa Phẩm chất, Điểm Sức Mạnh & Chống Xui RNG (Smart Loot + Pity)

1. **Tách bạch `itemLevel` và `rarity`:**
   - `itemLevel` (1–100) quyết định `baseStat` theo công thức tuyến tính ổn định; `rarity` (`Common → Rare → Epic → Legendary → Mythic`) quyết định số dòng Affix (`1 / 2 / 3 / 4 / 4 + Unique Power`) và số lỗ khảm.
   - Đổi công thức Cường hóa `+0 → +15` từ nhân lũy tiến sang **cộng tuyến tính có mốc đột phá**: mỗi cấp `+8%` chỉ số nền, riêng các mốc `+5 / +10 / +15` khuếch đại **`+25%` một dòng Affix ngẫu nhiên** (tạo cảm giác "đập đồ" thú vị mà không phá vỡ đường cong cân bằng).
2. **Bảo hiểm chống xui (Deterministic Pity):**
   - **Pity Rương Cổ Ngữ & Boss:** Mở `10` lần không ra Legendary hoặc `25` lần không ra Mythic sẽ bảo đảm rơi ở lần kế tiếp (`pityCounters` lưu bền vững trong save).
   - **Target Farming theo Vùng & Boss:** Mỗi Guardian Boss có **2 món Unique/Relic đặc trưng** với tỉ lệ rơi ưu tiên cao gấp `3×` khi farm đúng Boss đó.
3. **Quy tắc Tự Động Phân Giải / Lọc Loot (`AutoSalvageConfig`):**
   - Cho phép người chơi thiết lập quy tắc gọn nhẹ trước khi leo Tháp: ví dụ *tự động tháo dỡ toàn bộ đồ `Common` & `Rare` thấp hơn `level - 5` thành Tinh Hoa + Bụi Thánh ngay khi nhặt*, tự giữ lại mọi đồ `Epic+`, đồ có chỉ số cao hơn đồ đang mặc hoặc thuộc Bộ Trang Bị đang đánh dấu.
   - Mục tiêu: không bao giờ bị đầy túi rác giữa chuỗi leo 5–10 tầng liên tục.

### 2.4. Cân bằng Nguồn – Tiêu hao Kinh tế (Economy Sink & Source Matrix)

| Tài nguyên | Nguồn thu chính (Sources) | Điểm tiêu hao có ý nghĩa (Sinks) | Biện pháp chống lạm phát |
| --- | --- | --- | --- |
| **Tinh Hoa (`Essence`)** | Quái, Boss, Tự động tháo dỡ, Idle | Cường hóa `+0..+15`, Điều Chế, Tẩy Luyện, Mở Rương | Chi phí tẩy luyện tăng nhẹ theo số lần khóa Affix; thêm sink **Chuyển Hóa Tinh Thể** & **Tôi Luyện**. |
| **Bụi Thánh (`Holy Dust`)** | Tinh Anh, Boss, Tháo dỡ Epic+, Quest | Khóa Affix, Tôi Luyện (Tempering), Điều Chế Lõi/Cổ Thư | Giới hạn tỉ lệ rơi Idle ở mức `60%` so với farm chủ động để khuyến khích đánh Tháp. |
| **Mảnh Tinh Tú (`Astral Shards`)** | Boss Tầng, Ấn Ký Hầm Ngục, Pinnacle Boss | Mở Thiên Phú Tầng 5, Thăng phẩm Legendary → Mythic, Đục lỗ Cổ Ngữ | Gắn trực tiếp với độ khó Ấn Ký (Mutator Tier) ở endgame. |
| **9 Tinh Thể Nguyên Tố** | Quái/Boss cùng hệ, Expedition | Khắc Ấn, Học phép, Điều Chế Lõi Đột Phá, Ghép Cổ Ngữ | Bổ sung **Chuyển Hóa Nguyên Tố** (`3 Tinh Thể bất kỳ + 80 Tinh Hoa → 2 Tinh Thể hệ chọn`) để tránh thừa hệ không dùng. |

---

## 3. Ảnh hưởng dữ liệu & Tiêu chí kiểm chứng

- **Bổ sung kiểu dữ liệu (`src/core/types.ts`):** `UniquePowerId`, `RuneId`, `TemperRecipeId`, `AutoSalvageConfig`, `LootPityState`; mở rộng `EquipmentItem` thêm `uniquePowerId?`, `sockets: (RuneId | null)[]`, `temperAffix?`, `temperCharges?`.
- **Kiểm thử tự động bắt buộc (headless `node:test`):**
  1. Cộng hưởng 2 Cổ Ngữ (`Rune Word`) kích hoạt đúng chỉ số và tháo lắp không làm mất vật phẩm.
  2. Tôi Luyện trừ đúng `temperCharges`, không vượt trần 5 lượt và chỉ roll trong nhóm công thức đã chọn.
  3. Bộ đếm `pityCounters` bảo đảm kích hoạt Legendary/Mythic đúng ngưỡng và reset sạch sau khi nổ.
  4. `AutoSalvageConfig` không bao giờ tự phân giải đồ đang mặc, đồ bị khóa (`locked`) hoặc đồ vượt ngưỡng phẩm chất cấu hình.
