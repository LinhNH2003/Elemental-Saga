# Mục 4 — Nâng Cấp UI / UX theo Chuẩn ARPG 2025–2026 (v1.5)

- **Trạng thái:** ĐÃ TRIỂN KHAI · [Kết quả kiểm chứng ngày 27/11/2026](../../../docs/v1.5-upgrade-implementation.md#04--uiux)
- **Cập nhật 28/11/2026.** Phần dưới ghi lại đề án ban đầu. Mẫu lưới đã được thay bằng màn Nhân vật và danh sách đồ theo ô. Bố cục HUD và Thư Viện mới được mô tả trong [giao diện hiện tại](../13-ui-ux-va-hinh-anh.md) và [kết quả kiểm chứng](../../../docs/v1.5-upgrade-implementation.md).
- **Liên kết tài liệu gốc:** [13-ui-ux-va-hinh-anh.md](../13-ui-ux-va-hinh-anh.md), [00-tong-quan-nang-cap-arpg-2025-2026.md](00-tong-quan-nang-cap-arpg-2025-2026.md)
- **Module dự kiến tác động:** `src/core/types.ts`, `src/sim/uiViewModels.ts` *(mới — pure logic cho Reactive Skill Glow, Item Delta Compare, Forge Rune Word Hint, Progressive Disclosure & Next-Step Tracker)*, `src/ui/combat/CombatHud.tsx`, `src/ui/hub/SanctumDock.tsx`, `src/ui/panels/ForgeAndInventoryPanels.tsx`, `src/ui/panels/MagicAndLabPanels.tsx`, `src/ui/panels/WorldAndIdlePanels.tsx`, `src/ui/shared/panelLayout.ts`, `src/ui/shared/CustomSelectors.tsx` *(mới)*, `src/ui/shared/KeywordTooltip.tsx` *(mới)*, `src/App.tsx`, `src/tests/uiUpgrade04.test.ts` *(mới)*

---

## 1. Bối cảnh, Rà soát Hiện trạng & Chuẩn Đối Chiếu

Sau khi hoàn tất **Mục 1 (Chiến đấu & Cảm giác tay)**, **Mục 2 (Itemization 2.0, Cổ Ngữ, Tôi Luyện & Kinh tế)** và **Mục 3 (Endgame Loop, Ấn Ký, Sự Kiện Động, Pinnacle & Khe Nứt)**, chiều sâu gameplay của **Elemental Saga** đã đạt chuẩn ARPG hiện đại, nhưng khung giao diện v1.4 cũ đang bộc lộ **6 nút thắt UX thực tế**:

1. **Lò Rèn (`ForgePanel`) quá tải nhận thức:** Nhồi khoảng 10 chức năng (danh sách đồ, Rương + Pity, Rèn mục tiêu, Chuyển hóa tinh thể, Ghép Cổ Ngữ, Điều chế Lõi/Cổ Thư, Cường hóa, Tẩy luyện, Thăng phẩm, Khảm Cổ Ngữ, Tôi luyện, Khắc ấn, Chuyển cường hóa, Tháo dỡ) vào chung một màn hình 2 cột cuộn dài, lạm dụng `<select>` mặc định của trình duyệt.
2. **Túi Đồ (`InventoryRelicPanel`) thiếu so sánh trực quan & công cụ quản lý:** Danh sách dọc tối đa 40 món chưa có bộ lọc ô/phẩm chất, chưa có nút sắp xếp và chưa có **so sánh chênh lệch chỉ số (Delta Compare)** với món đang mặc cùng ô. Ngoài ra khi mở `Túi / Chỉ Số` giữa trận (`inDungeonBagOpen`), panel vẫn chừa lề trái của `SanctumDock` khiến khung bị lệch phải.
3. **HUD Chiến Đấu (`CombatHud`) chưa làm nổi bật 53 Phản Ứng & có nguy cơ chồng đè vùng Top-Center:**
   - Nút kỹ năng ở góc phải dưới chưa phát sáng gợi ý khi mục tiêu đang dính Aura có thể kích nổ Phản Ứng / Tam Nguyên Tố.
   - Khi đi Seeded Rift + Ấn Ký + Tĩnh Tâm + Quái Tinh Anh (Affixes) + Thanh Thế Thủ, dải badge Top-Center kéo dài quá `95–115px`, dễ chồng lên thanh cảnh báo **Boss Telegraph** đang cố định ở `top-[74px] sm:top-[84px]`.
   - Trên màn hình PC rộng, Virtual Joystick và cụm nút cảm ứng vẫn hiển thị cứng như điện thoại.
4. **Phân mảnh luồng chỉnh Build:** Người chơi phải đi qua 4 panel tách biệt (`Trang Bị` → `Lò Rèn` → `Pháp Thuật` → `Nghiên Cứu`) do **27 Khía Cạnh (Aspects)** bị đặt trong Viện Nghiên Cứu; từ Túi Đồ chưa có nút nhảy nhanh sang Lò Rèn cho món đang chọn.
5. **Thiếu Progressive Disclosure & hướng dẫn đầu game:** Người chơi Cấp 1 vừa mở Túi/Lò Rèn đã thấy toàn bộ cơ chế Endgame (Auto-Salvage, Tempering, Cổ Ngữ, Pity, Thủ Hộ Giác Tỉnh…), và thiếu giải thích nhanh cho các thuật ngữ chuyên môn.
6. **Thiếu "Game Feel" ở khoảnh khắc chọn thưởng & chế tạo:** Thẻ chọn Đền Thờ / Bàn Thờ Đánh Đổi / Sinh Tồn và kết quả mở Rương Cổ Ngữ / mốc cường hóa `+5/+10/+15` còn phẳng, ít phản hồi thị giác.

### Chuẩn đối chiếu từ các tựa ARPG & Elemental tương đồng (2025–2026)

| Tựa game tham chiếu | Chuẩn UX áp dụng cho Elemental Saga |
| --- | --- |
| **Genshin Impact / Zenless Zone Zero** | Biểu tượng Aura nguyên tố dễ quét bằng mắt; **Reactive Skill Highlight** gợi ý combo nguyên tố tức thì; tự chuyển hiển thị phím tắt giữa Cảm ứng và Bàn phím/Chuột. |
| **Hades / Hades II** | Nguyên tắc **"Clear Center"** (giữa sân tuyệt đối thoáng); thanh Boss Telegraph luôn ưu tiên thị giác tối đa; thẻ chọn Boon/Phúc Lợi trực quan phân rõ màu Lợi ích ↔ Rủi ro. |
| **Last Epoch** | Lò Rèn tách theo **tác vụ từng bước**, preview rõ trước khi bấm rèn; kho nguyên liệu tách biệt khỏi túi đồ; công thức nâng cao dễ tra cứu ngay trong màn rèn. |
| **Diablo Immortal / Torchlight: Infinite** | Túi đồ **Lưới Icon (Grid)** tối ưu cho Mobile Landscape + bảng So Sánh Delta xanh/đỏ cạnh bên; mũi tên xanh `▲` báo đồ nâng cấp lực chiến; dòng mục tiêu kế tiếp ở Hub. |
| **Path of Exile 2** | **Keyword Tooltip** giải thích tại chỗ các thuật ngữ cơ chế (*Phá Thế, Tĩnh Tâm, Từ Ngữ Cổ Ngữ, Ấn Ký*); bảng chỉ số minh bạch nguồn cộng dồn. |

---

## 2. Bốn trụ cột nâng cấp UI / UX chi tiết

### Trụ cột 1 (P0) — Combat HUD Thông Minh, Reactive Elemental Skill Glow & Chống Chồng Đè

#### 1.1. Reactive Elemental Skill Glow (Gợi ý Phản Ứng Thời Gian Thực trên Nút Phép)
Mục tiêu: giúp người chơi **tự nhiên kết hợp 53 phản ứng nguyên tố** bằng trực giác ngay trong nhịp chiến đấu nhanh mà không phải ghi nhớ bảng công thức.

- **Pure Resolver (`evaluateSkillReactionHints` trong `src/sim/uiViewModels.ts`):**
  - Đầu vào: `targetAuras: ElementId[]` (từ `snapshot.bossAuras`), `equippedSpells: string[]`, `unlockedSlots: number`, `spellCooldowns`, `playerMana`.
  - Với mỗi ô phép đã mở khóa, đang sẵn sàng (hoặc sắp hồi `< 0.5s`) và đủ mana:
    - Nếu mục tiêu đang mang **2 Aura khác nhau** và nguyên tố của ô phép khớp tạo ra **Tam Nguyên Tố (`isTri === true`)** → gắn trạng thái `tier: 'tri'`, nhãn mini `★ <Tên PỨ>`, viền phát sáng **vàng-tím cầu vồng (`#fde047` / `#c084fc`)**.
    - Nếu mục tiêu đang mang **1 Aura** (hoặc 2 Aura nhưng chưa khớp Tam Nguyên) và nguyên tố của ô phép kích nổ **Song Phản Ứng** → gắn trạng thái `tier: 'dual'`, nhãn mini `<Tên PỨ rút gọn>`, viền phát sáng **màu phản ứng (`reaction.colorHex`)**.
    - Nếu mục tiêu đang `bossTelegraph.interruptible === true` và phép có thể gây Phản Ứng hoặc Khống Chế → gắn thêm dấu ưu tiên `⚡ NGẮT`!
- **Thể hiện trực quan trên `CombatHud`:**
  - Vòng hào quang mảnh xoay/nhịp thở quanh nút phép (`animate-skill-ready` với màu phản ứng), kèm 1 nhãn micro gọn phía trên hoặc đáy nút (tối đa 10–12 ký tự, không làm tăng kích thước cụm kỹ năng, không gây chồng nút trên màn hình `844×390`).
  - Có thể bật/tắt trong Cài Đặt (`settings.showReactionHints`, mặc định `true`).

#### 1.2. Tái bố cục vùng Top-Center chống chồng đè 100%
- **Tách hoàn toàn Boss Telegraph khỏi tọa độ cố định `top-[74px]`:** Đưa thanh cảnh báo `⚠ Boss Telegraph` vào **luồng dọc (flex column)** nằm ngay dưới thẻ Boss HP, luôn có khoảng đệm `mt-1.5` — bảo đảm **không bao giờ đè lên** thanh Thế Thủ, Affix hay bất kỳ chip nào dù ở màn hình thấp `390px`.
- **Thu gọn Endgame Context Chips:**
  - Di chuyển cụm chip ngữ cảnh (*Seeded Rift, Ấn Ký Bậc X, Tĩnh Tâm, Khế Ước, Thủ Hộ Giác Tỉnh*) ra khỏi Top-Center, chuyển thành **1 dải chip siêu gọn (compact icon strip)** nằm ngay dưới hoặc bên trái **Minimap** ở góc trên phải.
  - Khi người chơi chạm/di chuột vào chip mới hiện popover ngắn mô tả chi tiết (tên các Ấn Ký đang bật, thời gian Tĩnh Tâm còn lại, Combo PỨ Rift).
- **Vùng Top-Center tinh gọn chuẩn Hades:** Chỉ giữ những gì cần đọc trong `0.3 giây`: `Tên & Hệ Mục Tiêu` · `Thanh HP (+ ghost bar)` · `Thanh Thế Thủ / Suy Yếu` · `Biểu tượng Aura Nguyên Tố (phóng to rõ hơn 25%)` · `Tag Elite Affixes (tối đa 2 tag gọn)`.

#### 1.3. Điều khiển thích ứng thiết bị (Input-Aware Controls: Touch ↔ Desktop)
- Theo dõi `lastInputMode: 'touch' | 'keyboard'` trong phiên chơi:
  - **Chế độ Touch (mặc định trên `pointer: coarse` hoặc ngay khi chạm màn hình):** Hiển thị đầy đủ `VirtualJoystick` góc dưới trái + Cụm 8 nút tròn hình quạt góc dưới phải (chuẩn `≥ 44px`).
  - **Chế độ Keyboard/Mouse (khi nhấn `WASD` / `1-5` / `Space` / `Q` / `R` trên thiết bị màn hình rộng `≥ 1024px`):**
    - Ẩn/làm mờ nhẹ `VirtualJoystick` (`opacity-15 hover:opacity-80`) để mở rộng góc nhìn bản đồ 3D bên trái dưới.
    - Nổi bật huy hiệu phím tắt (`1`, `2`, `3`, `4`, `5`, `Space`, `Q`, `R`, `E`, `Tab`, `C`) sắc nét hơn trên cụm kỹ năng (hoặc tùy chọn thanh Action Bar ngang ở Cài Đặt).
    - Chạm màn hình bất kỳ lúc nào sẽ phục hồi ngay `touch` mode không cần reload.

#### 1.4. Sửa bố cục Túi Đồ giữa trận (`inDungeonBagOpen`)
- Khi `InventoryRelicPanel` được mở với `inDungeon={true}` (lúc `SanctumDock` không hiện diện), dùng lớp căn giữa toàn màn hình (`PANEL_COMBAT_OVERLAY_CLASS` với padding trái/phải đối xứng `px-3 sm:px-6`) thay vì `PANEL_OVERLAY_CLASS` vốn chừa `6.25rem` cho thanh menu Thánh Điện.

---

### Trụ cột 2 (P0) — Tái Cấu Trúc Túi Đồ (Grid + Delta Compare) & Lò Rèn 3 Tab Tác Vụ

#### 2.1. Túi Đồ Lưới Icon (Inventory Grid) + So Sánh Trực Tiếp (Delta Compare)
Thiết kế lại tab `Chỉ Số & Đồ` trong `InventoryRelicPanel` theo chuẩn *Diablo Immortal / Last Epoch*:

- **Thanh công cụ Túi Đồ (Filter & Sort Bar):**
  - Lọc theo ô trang bị: `Tất Cả` · `Pháp Trượng` · `Pháp Bào` · `Nhẫn Ấn` · `Linh Hạch`.
  - Sắp xếp nhanh (cycle hoặc segmented): `Lực Chiến ↓` · `Phẩm Chất ↓` · `Cấp Độ ↓` · `Mới Nhất`.
  - Bộ lọc **Auto-Salvage** thu gọn thành 1 thanh 1 dòng (`Auto-Salvage: Bật · ≤ Lam · -5 cấp`) kèm nút `Cấu Hình ▾` mở rộng khi cần thay vì chiếm cố định 100px chiều cao màn hình.
- **Lưới Icon Trang Bị (4–5 cột responsive):**
  - Tận dụng tối đa bộ Artwork trang bị (`EquipmentIconFrame`) hiện có: mỗi ô vuông hiển thị ảnh trang bị, khung màu phẩm chất, badge `+N`, chấm màu bộ trang bị, biểu tượng ổ khóa `🔒`, nhãn `Đang Đeo`, và **mũi tên xanh `▲`** ở góc trên phải nếu `effectivePower` cao hơn món đang mặc cùng ô (hoặc ô đó đang trống).
- **Thẻ So Sánh Trực Tiếp (Inline Comparison Inspector):**
  - Khi chọn 1 món trong lưới (hoặc chạm vào 1 trong 4 ô đang mặc ở trên), hiển thị bảng chi tiết gọn kèm **so sánh chênh lệch trực tiếp với món đang mặc ở cùng ô** (tính bởi pure helper `compareEquipmentItems` trong `src/sim/uiViewModels.ts`):
    - Chênh lệch Lực Chiến: ví dụ `Lực 112 (+34 ▲)` màu xanh lá hoặc `(-12 ▼)` màu đỏ nhạt.
    - Chênh lệch từng chỉ số chính: `+18 Pháp Lực ▲`, `+4% Chí Mạng ▲`, `-120 HP ▼`.
    - Dự báo thay đổi hiệu ứng Bộ Trang Bị (vd: *"Mặc món này sẽ kích hoạt Bộ Cộng Hưởng (2/4)"* hoặc *"Mất thưởng Bộ Thánh Điện (2/4)"*).
    - Đầy đủ thông tin: Thuộc tính (kèm sao mốc `★`), Tôi luyện (`✦`), Cổ Ngữ & Từ Ngữ Cổ Ngữ, Nội tại Độc Bản (`★`).
  - **Thanh hành động 1 chạm:** `Trang Bị` · `Tới Lò Rèn` *(mở ngay `ForgePanel` và chọn sẵn `uid` của món đó!)* · `Khóa` · `Tháo Dỡ`.

#### 2.2. Lò Rèn 3 Tab Tác Vụ (Task-Oriented Forge)
Chia `ForgePanel` từ 1 trang cuộn dài 10 khối thành **3 Sub-tab mạch lạc** trên thanh tiêu đề, giữ cột trái **Danh sách/Lưới chọn trang bị gọn có lọc ô** cho Tab 1 & Tab 2:

| Tab Lò Rèn | Phạm vi chức năng | Điểm nâng cấp UX trọng tâm |
| --- | --- | --- |
| **Tab 1: Cường Hóa & Tẩy Luyện** | Cường Hóa `+1..+15`, Khóa dòng & Tẩy Luyện, Thăng Phẩm, Khắc Ấn Nguyên Tố, Chuyển Cường Hóa `75%`, Tháo Dỡ. | Thêm **thanh tiến độ mốc `+5 / +10 / +15`** trực quan ngay cạnh nút Cường Hóa (báo rõ *"Còn 2 cấp tới mốc +5: +25% 1 dòng ngẫu nhiên"*); preview chi phí & sức mạnh tăng trước khi bấm; bỏ `<select>` Khắc Ấn/Chuyển Cường Hóa sang bộ chọn gọn có icon. |
| **Tab 2: Cổ Ngữ & Tôi Luyện** | Khảm / Tháo Cổ Ngữ miễn phí, Đục Lỗ bằng Búa Cổ Ngữ, **6 Từ Ngữ Cổ Ngữ**, **Tôi Luyện Định Hướng (Tempering)** & Tinh Thạch Phục Hồi. | Hiển thị **2 lỗ khảm dạng viên ngọc tròn lớn** nằm cạnh nhau có đường nối kích hoạt khi ghép thành Từ Ngữ; chọn Cổ Ngữ bằng **lưới icon 12 Cổ Ngữ** (có số lượng `×N` và hiệu ứng, bỏ dropdown); thêm khung **Tra cứu nhanh 6 Từ Ngữ Cổ Ngữ** tự động tô sáng xanh công thức nào đủ Cổ Ngữ; hiển thị **5 Bí Kíp Tôi Luyện dạng thẻ chọn** kèm preview khoảng chỉ số có thể ra. |
| **Tab 3: Rương & Điều Chế** | Mở Rương Cổ Ngữ + Bảo Hiểm Pity, Chế Tạo Có Mục Tiêu, Chuyển Hóa Tinh Thể (`3→2`), Ghép Cổ Ngữ, Điều Chế Lõi Đột Phá & Cổ Thư. | Bố cục lưới 2×2 sạch sẽ; **Rương Cổ Ngữ** có thanh tiến độ trực quan **Pity Huyền Thoại (`X/10`)** và **Pity Thần Thoại (`Y/25`)**; các bộ chọn Nguyên Tố/Bộ/Cổ Thư dùng thẻ icon trực quan thay `<select>`. |

---

### Trụ cột 3 (P1) — Gắn Kết Điều Hướng Build, Bản Đồ 4 Tab & Progressive Disclosure

#### 3.1. Gắn kết luồng Build (`Pháp Thuật` ↔ `Trang Bị` ↔ `Lò Rèn`)
- **Đưa `27 Khía Cạnh (Aspects)` vào `MagicLibraryPanel`:**
  - `MagicLibraryPanel` trở thành trung tâm tùy biến kỹ năng hoàn chỉnh với **3 tab**: `45 Phép Thuật` · `Cây Thiên Phú` · `27 Khía Cạnh (Aspects)`.
  - Trong thẻ phép hoặc bộ lọc nguyên tố, người chơi biết ngay Khía Cạnh nào đang kích hoạt cho nguyên tố đó (ví dụ badge nhỏ bên cạnh tên hệ: *Hỏa · Đang dùng: Hỏa Ngục Lan Truyền*).
- **`ElementalResearchPanel` tập trung vào thử nghiệm phép và build:**
  - Gồm **4 tab** sau khi tích hợp mục 29: `Va Chạm 3D` (Song/Tam Pháp) · `Tự Do Thi Triển` · `Bù Nhìn DPS` · `Sổ 53 Phản Ứng` (kèm các thí nghiệm đã lưu).
  - Thêm nút tiện ích **"Thử ngay bộ phép đang mặc"** trong Tự Do Thi Triển để kiểm tra combo hiện hành trong 1 chạm.
- **Liên kết chéo 1 chạm (Cross-Panel Deep Link):**
  - `InventoryRelicPanel` → bấm **`Tới Lò Rèn`** mở `ForgePanel` chọn đúng món đồ đó (`initialForgeItemUid`).
  - `TalentTreeView` → khi thiếu Lõi Đột Phá hoặc Tinh Thể, hiển thị nút phụ **`Điều Chế Tại Lò Rèn →`** nhảy thẳng sang `ForgePanel` Tab 3 (`Rương & Điều Chế`).
  - `MagicLibraryPanel` → khi thiếu Cổ Thư Phép, có lối tắt tương tự sang `ForgePanel` Tab 3.

#### 3.2. Tách 4 Tab rõ vai trò trong `WorldMapPanel`
Tách tab đầu tiên hiện đang gộp cả Tháp lẫn 11 Khu Vực thành **4 tab tách bạch**:
1. **`Tháp Hầm Ngục`:** Trung tâm leo tầng vô tận không reset — chọn tầng, cấu hình **Ấn Ký Hầm Ngục** (tối đa 3), chọn **Khế Ước Hầm Ngục** từ Idle, xem tỷ lệ rơi 3 bậc quái & nút xuất chiến lớn.
2. **`11 Vùng & Boss`:** Hành trình Chiến Dịch 11 chương — chọn khu vực, xem cơ chế Phase Boss, chọn **Khiêu Chiến Boss**, **Hầm Ngục (Normal/Hard/Nightmare)** hoặc **Đấu Trường Sinh Tồn**.
3. **`Thủ Hộ Giác Tỉnh`:** 3 Boss Pinnacle 3 pha, số Chìa Khóa Thủ Hộ, trang bị Mythic Độc Bản chắc chắn rơi.
4. **`Khe Nứt Định Mệnh`:** Seed Ngày / Tuần / Tự nhập 100% Offline + Bảng kỷ lục cá nhân.

#### 3.3. Progressive Disclosure (Mở khóa UI theo tiến độ) & Next-Step Tracker
Giảm tải thông tin cho người chơi mới ở Cấp 1–10 bằng hàm thuần `computeUiUnlockStage(save)` trong `src/sim/uiViewModels.ts` *(luôn có nút "Hiện tất cả" hoặc tự mở khi `?dev=1`)*:

| Giai đoạn người chơi | Nội dung hiển thị nổi bật | Nội dung ẩn gọn / khóa có mốc |
| --- | --- | --- |
| **Giai đoạn 1 — Khởi Nguyên (Cấp 1–3)** | 2–3 Ô Phép, Chỉ số `INT/VIT/WIS/AGI`, 4 ô Trang Bị, Cường Hóa + Rương Cổ Ngữ, Tháp Tầng 1–2 & Boss Aetherion, Nhiệm Vụ đầu game. | Khóa gọn có chú thích mốc cho: *Auto-Salvage* (mở từ Cấp 4 hoặc khi túi ≥ 8 món), *Tab Cổ Ngữ & Tôi Luyện* (mở từ Cấp 5 hoặc khi có đồ Sử Thi+ / Cổ Ngữ đầu tiên), *Thủ Hộ Giác Tỉnh* & *Khe Nứt* (mở nhãn khóa nhẹ kèm mốc Cấp/Tầng). |
| **Giai đoạn 2 — Mở Rộng Build (Cấp 4–9)** | Mở Ô Phép 3–4, Cây Thiên Phú Tầng 1–3, 27 Khía Cạnh, Auto-Salvage, Cổ Ngữ & Tôi Luyện, Ấn Ký Hầm Ngục (từ Tầng 5+). | Giữ khóa có chỉ dẫn mốc cho *Thủ Hộ Giác Tỉnh* (Cấp 50 / Tầng 15) và *Thiên Phú Đột Phá Tầng 4–5*. |
| **Giai đoạn 3 — Chuyên Sâu & Endgame (Cấp 10+ / Tầng 5+)** | Mở toàn bộ 5/5 Ô Phép, full Lò Rèn 3 Tab, Ấn Ký Hầm Ngục, Khế Ước, Khe Nứt Định Mệnh, Thủ Hộ Giác Tỉnh. | Toàn bộ hệ thống mở hoàn toàn. |

- **Next-Step Goal Tracker (Dòng Mục Tiêu Gợi Ý ở Thánh Điện):**
  - Đặt 1 thẻ siêu gọn 1 dòng ở góc dưới-trái (hoặc dưới thanh trạng thái Top-Left) của `SanctumDock` khi không mở panel: tự động chọn **1 mục tiêu giá trị nhất kế tiếp** theo thứ tự ưu tiên (ví dụ: *"Còn +3 Điểm Tiềm Năng chưa cộng"* → *"Nhận thưởng 2 Nhiệm Vụ hoàn thành"* → *"Cấp 3 mở Ô Phép 3 (còn 120 EXP)"* → *"Hạ Aetherion để mở Rừng Gió"* → *"Vượt Tháp Tầng 5 mở Ấn Ký Hầm Ngục"*). Bấm vào thẻ sẽ mở đúng panel tương ứng.

---

### Trụ cột 4 (P2) — Game Feel, Bộ Chọn Tùy Biến, Thẻ Boon & Trợ Năng HUD

#### 4.1. Thay thế `<select>` mặc định của trình duyệt ở các thao tác cốt lõi
Tạo component dùng chung `CustomSelectors.tsx` (phong cách huyền thuật tối viền vàng cổ, chạm mượt ≥ `40px`, hỗ trợ bàn phím):
- **Chiến thuật Auto-AI trên `CombatHud`:** Popover 5 lựa chọn gọn có icon & mô tả 3 chữ (*Tối Đa DPS*, *Ưu Tiên Phản Ứng*, *Tiết Kiệm Mana*, *Sinh Tồn*, *Phá Giáp Boss*) thay cho `<select>` hệ thống dễ bị bật bàn phím/sheet xấu trên iOS/Android.
- **Chọn Nguyên Tố trong Lab Va Chạm 3D:** Dải 9 nút biểu tượng nguyên tố (`ElementSvgIcon`) bấm chọn 1 chạm cho Nguyên Tố 1 / 2 / 3 thay vì 3 ô `<select>`.
- **Chọn Cổ Ngữ, Bí Kíp Tôi Luyện & Khế Ước:** Lưới thẻ/huy hiệu có màu và tóm tắt hiệu ứng.

#### 4.2. Nâng cấp Thẻ Lựa Chọn kiểu Hades (`BoonChoiceCard`)
Áp dụng cho **3 màn chọn giữa trận** trong `CombatHud`: *Đền Thờ Nguyên Tố*, *Bàn Thờ Đánh Đổi*, *Cường Hóa Sinh Tồn*:
- Mỗi thẻ có khung đầu thẻ mang biểu tượng nguyên tố/chủ đề lớn, dải màu phân cực rõ ràng (**Xanh ngọc/Vàng** cho phúc lợi, **Đỏ thẫm** cho phần đánh đổi ở Bàn Thờ), hiệu ứng xuất hiện lệch nhịp `60ms` từng thẻ (`staggered reveal`, tự tắt khi `prefers-reduced-motion`).
- Hỗ trợ chọn nhanh bằng phím `1 / 2 / 3` trên PC.

#### 4.3. Phản hồi cảm xúc cho Loot & Craft (UI Juice)
- **Mở Rương Cổ Ngữ:** Khi mở rương, hiển thị **Banner/Modal tiết lộ vật phẩm ngắn gọn (Reveal Banner)** trong 1 chạm với ánh sáng viền theo phẩm chất (`Lam / Sử Thi / Huyền Thoại / Thần Thoại`), hiển thị ngay mũi tên so sánh `▲` và nút nhanh `Trang Bị Ngay` hoặc `Đóng`.
- **Chạm mốc Cường Hóa `+5 / +10 / +15` & Kích hoạt Từ Ngữ Cổ Ngữ:** Phát hiệu ứng lóe sáng vàng quanh thẻ vật phẩm (`animate-craft-milestone`) + thông báo nổi rõ dòng thuộc tính vừa được cộng `+25%` hoặc tên Từ Ngữ Cổ Ngữ vừa kích hoạt.

#### 4.4. Keyword Glossary Popover & Tùy chỉnh HUD trong Cài Đặt
- **Keyword Tooltip (`KeywordTooltip.tsx`):** Các từ khóa chuyên sâu (*Phá Thế / Suy Yếu*, *Tĩnh Tâm*, *Ấn Ký Hầm Ngục*, *Từ Ngữ Cổ Ngữ*, *Tôi Luyện*, *Tam Nguyên Tố*, *Bảo Hiểm Pity*) có gạch chân nét đứt tinh tế; bấm (mobile) hoặc di chuột (desktop) sẽ bật thẻ giải thích 2 dòng ngắn gọn, tự tránh tràn mép màn hình.
- **Mở rộng `SettingsSavePanel` & `SaveSettings`:**
  - `hudScale: 'compact' | 'normal' | 'large'` — chỉnh kích thước HUD chiến đấu cho màn hình điện thoại nhỏ đến màn hình desktop/tablet lớn.
  - `showReactionHints: boolean` (mặc định `true`) — bật/tắt **Reactive Elemental Skill Glow** trên nút phép.
  - `autoHideJoystickOnKeyboard: boolean` (mặc định `true`) — tự động làm mờ/ẩn Virtual Joystick khi chơi bằng bàn phím PC.

---

## 3. Ảnh hưởng Dữ liệu, Kiến trúc & Lộ trình Triển khai Đề xuất

### 3.1. Kiểu dữ liệu bổ sung (`src/core/types.ts` — tương thích ngược 100% Save v4)
Bổ sung các trường tùy chọn vào `SaveSettings` (có giá trị mặc định trong `saveManager.ts`, không phá hỏng bản lưu cũ):
```ts
hudScale?: 'compact' | 'normal' | 'large';
showReactionHints?: boolean;
autoHideJoystickOnKeyboard?: boolean;
```

### 3.2. Tách Pure View-Model (`src/sim/uiViewModels.ts`)
Để bảo đảm mọi logic UI quan trọng đều **kiểm thử được tự động bằng `node:test`** không phụ thuộc DOM:
1. `evaluateSkillReactionHints(...)` — tính gợi ý Phản Ứng / Tam Nguyên Tố / Ngắt chiêu cho 5 ô phép.
2. `compareEquipmentItems(candidate, equipped, allEquipped)` — tính chênh lệch `effectivePower`, từng chỉ số, và dự báo kích hoạt/mất hiệu ứng Bộ Trang Bị.
3. `filterAndSortInventory(items, equipped, filterSlot, sortMode)` — lọc & sắp xếp túi đồ tất định.
4. `evaluateRuneWordMatches(ownedRunes, currentSockets)` — tô sáng các công thức trong 6 Từ Ngữ Cổ Ngữ khả dụng.
5. `computeUiUnlockStage(save)` & `computeNextStepGoal(save)` — tính trạng thái Progressive Disclosure và mục tiêu kế tiếp ở Thánh Điện.

### 3.3. Phân đợt triển khai khuyến nghị

| Đợt | Phạm vi triển khai | Tác động UX |
| --- | --- | --- |
| **Đợt 4A (P0 — Combat & Fix lỗi hiển thị)** | `uiViewModels.ts` (Reactive Hints), **Reactive Elemental Skill Glow**, tái cấu trúc **Top-Center chống chồng đè Boss Telegraph**, thu gọn Endgame Chips sang góc phải, **Input-Aware PC/Touch**, sửa căn giữa `inDungeonBagOpen`. | Nâng mạnh trải nghiệm chiến đấu & sửa triệt để lỗi đè HUD. |
| **Đợt 4B (P0 — Túi Đồ & Lò Rèn)** | **Inventory Grid + Lọc/Sắp xếp + Delta Compare + nút `Tới Lò Rèn`**, tách **Lò Rèn 3 Tab** (kèm thanh mốc `+5/+10/+15`, 2 lỗ Cổ Ngữ trực quan, gợi ý 6 Từ Ngữ Cổ Ngữ, thanh Pity). | Giảm ~60% rối mắt & thao tác thừa khi quản lý đồ/rèn. |
| **Đợt 4C (P1–P2 — Điều hướng, Boon & Polish)** | Đưa **27 Aspects** vào `MagicLibraryPanel`, tách **WorldMap 4 Tab**, **Progressive Disclosure + Next-Step Tracker**, bỏ `<select>` thô ở Lab/HUD/Forge, **Thẻ Boon kiểu Hades**, **Loot/Craft Reveal Juice**, **Keyword Tooltip**, cài đặt `hudScale`. | Hoàn thiện độ mượt và độ trau chuốt chuẩn game thương mại. |

---

## 4. Tiêu chí Nghiệm thu & Kiểm thử Tự động

1. **Unit Tests (`src/tests/uiUpgrade04.test.ts` — `node:test`):**
   - `evaluateSkillReactionHints` ưu tiên chính xác `tri` > `dual`, bỏ qua ô bị khóa hoặc đang cooldown/thiếu mana, và gắn cờ ngắt chiêu khi Boss đang tụ lực `interruptible`.
   - `compareEquipmentItems` trả về đúng `powerDelta`, `statDeltas` và dự báo đổi trạng thái kích hoạt Bộ 2/4 món.
   - `filterAndSortInventory` giữ thứ tự ổn định theo từng bộ lọc/tiêu chí sắp xếp.
   - `evaluateRuneWordMatches` phát hiện đúng Từ Ngữ Cổ Ngữ đủ nguyên liệu từ kho Cổ Ngữ + lỗ đã khảm.
   - `computeUiUnlockStage` và `computeNextStepGoal` trả về đúng mốc mở khóa và mục tiêu ưu tiên ở Cấp 1, Cấp 5, Cấp 15+.
2. **Kiểm chứng Trình Duyệt (Mobile Landscape `844×390` & Desktop `1440×900`):**
   - **Zero Overlap:** Ở trận Seeded Rift + 3 Ấn Ký + Tĩnh Tâm + Quái Tinh Anh + Boss Telegraph, đo bounding box xác nhận **Boss Telegraph không giao nhau** với Boss Bar hay bất kỳ badge nào.
   - **Touch Target Integrity:** Toàn bộ nút chính trên Combat HUD, Grid Túi Đồ, Lò Rèn 3 Tab và Custom Selectors đạt vùng chạm thoải mái (`≥ 40–44px`), không bị cắt chữ hoặc tràn ngang trên `844×390`.
   - **Cross-Panel Continuity:** Bấm `Tới Lò Rèn` từ 1 món đồ trong Túi Đồ mở đúng `ForgePanel` với món đồ đó đang được chọn sẵn; mở `Túi / Chỉ Số` trong Combat căn giữa màn hình chuẩn.
   - **Zero Console/Runtime Errors:** Không phát sinh lỗi console hay ngoại lệ trong suốt luồng kiểm thử.
