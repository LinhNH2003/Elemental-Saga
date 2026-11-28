Bảng nguồn rơi, phẩm chất và chi phí dùng trong bản hiện tại được ghi trong [Vũ khí và Trang Bị](33-vu-khi-va-trang-bi.md).

### 8.1. Equipment Slots

Bốn slot: Staff, Robe, Seal Ring và Core. Mỗi slot có nhóm chỉ số chính/phụ và vai trò khác nhau. Staff ưu tiên tấn công/phép; Robe ưu tiên sống sót/utility; Seal Ring ưu tiên crit/element/reaction; Core ưu tiên tài nguyên hoặc hiệu ứng build. Đây là phân vai đề xuất, R&D có thể điều chỉnh.

### 8.2. Rarity, Item Level và Affix

Thiết kế gốc có chín bậc rarity: White, Green, Blue, Yellow, Orange, Red, Gold, Legendary, Transcendent. Cần chuẩn hóa tên gọi và thứ tự hiển thị để không gây nhầm lẫn. Rarity quyết định số lượng/độ hiếm affix hoặc passive; item level quyết định base stat theo tiến trình.

Không nên để rarity cao luôn mạnh hơn item level thấp. Một item Blue cấp cao có thể có base stat cạnh tranh với Legendary cấp thấp, trong khi Legendary sở hữu passive độc đáo hoặc affix hiếm.

### 8.3. Affix và Elemental Imprint

- Affix có nhóm: offense, defense, elemental, reaction, mana, cooldown, utility và special effect.

- Affix cần có tier, min/max roll, weight, slot eligibility và rarity eligibility.

- Elemental Imprint gắn định hướng nguyên tố lên item; cần xác định có thay đổi damage, resistance hay mở passive.

- Reroll phải hiển thị chi phí và kết quả trước khi xác nhận nếu thao tác có nguy cơ mất affix.

- Đề xuất affix lock: khóa một hoặc nhiều affix khi reroll với chi phí tăng.

### 8.4. Upgrade +0 đến +15

Mỗi cấp nâng cấp tiêu tốn currency/vật liệu tăng dần và cải thiện chỉ số. Mức +12% tất cả chỉ số mỗi cấp là giá trị từ ý tưởng gốc, nhưng nếu nhân lũy tiến sẽ tăng sức mạnh rất nhanh. R&D cần so sánh tăng tuyến tính, cộng theo base stat hay tăng theo từng nhóm chỉ số; phải hiển thị tổng chi phí và xác suất nếu có thất bại.

### 8.5. Rarity Upgrade, Transfer và Dismantle

Rarity upgrade cho phép chuyển item lên bậc hiếm cao hơn bằng nguyên liệu hiếm. Upgrade transfer cho phép chuyển một phần cấp nâng cấp từ item cũ sang item mới để giảm cảm giác mất công sức. Dismantle đổi item không dùng thành Essence/vật liệu; phần thưởng cần phụ thuộc item level, rarity và trạng thái upgrade.

### 8.6. Gear Set và Relic

Gear set tạo mục tiêu sưu tầm và khuyến khích build chuyên biệt. Đề xuất có bonus 2 món và 4 món. Các hướng set gồm Elemental, Reaction, Crit, Mana và Hybrid. Relic nên có hiệu ứng đặc thù hơn affix thông thường, ví dụ thay đổi điều kiện reaction hoặc cơ chế hồi mana.

### 8.7. Economy & Vật Phẩm Đột Phá / Cổ Thư Phép (ĐÃ TRIỂN KHAI)

| Tài nguyên | Vai trò | Nguồn thu thập chính |
| --- | --- | --- |
| Tinh Hoa (`Essence`) | Tiền tệ phổ thông cho cường hóa, tẩy luyện, học phép, điều chế & mở Rương Cổ Ngữ (`60 TH`) | Quái, Boss, Tháp Hầm Ngục, tháo dỡ đồ, treo máy. |
| Bụi Thánh (`Holy Light Dust`) | Nguyên liệu tẩy luyện, chế tạo có mục tiêu và Điều Chế Lõi Đột Phá / Cổ Thư | Nhiệm vụ, Tinh Anh, Boss, tháo dỡ đồ hiếm. |
| Mảnh Tinh Tú (`Astral Shards`) | Thăng phẩm trang bị và khai mở Thiên Phú **Tầng 5 Tối Thượng** | Boss, mốc Nhiệm Vụ, Tháp Hầm Ngục tầng cao. |
| 9 Tinh Thể Nguyên Tố (`materials`) | Khắc ấn trang bị, học phép chiến thuật, mở Thiên Phú Tầng 1–4 và làm nguyên liệu Điều Chế | Quái/Tinh Anh/Boss theo nguyên tố, Expedition & tháo dỡ. |
| **9 Lõi Đột Phá Nguyên Tố (`breakthroughCores`)** | **Vật phẩm bắt buộc để khai mở Thiên Phú Tầng 4 (Đột Phá) & Tầng 5 (Tối Thượng)** cho từng nguyên tố (`Lõi Đột Phá Hỏa .. Ám`) | Rơi từ Quái Tinh Anh, Boss Tầng/Đấu Trường, thưởng Nhiệm Vụ hoặc **Điều Chế tại Lò Rèn**. |
| **3 Cổ Thư Phép Chiến Thuật (`spellTomes`)** | **Vật phẩm bắt buộc để học 18 phép chiến thuật** gồm **Cổ Thư Phụ Trợ**, **Cổ Thư Khống Chế**, **Cổ Thư Môi Trường** | Rơi từ Quái Tinh Anh, Boss, Nhiệm Vụ hoặc **Điều Chế tại Lò Rèn**. |

- Toàn bộ 3 Cổ Thư Phép và 9 Lõi Đột Phá được trưng bày trực quan theo từng hệ trong mục **Trang Bị → Vật Phẩm** (`InventoryRelicPanel`) kèm số lượng sở hữu thực tế và gợi ý nguồn săn.

### 8.8. Điều Chế Lõi Đột Phá & Cổ Thư Tại Lò Rèn (ĐÃ TRIỂN KHAI)

Ngoài săn rơi từ Quái Tinh Anh/Boss và Nhiệm Vụ, người chơi có thể chủ động **Điều Chế** vật phẩm mở khóa trong `ForgePanel` (`synthesizeBreakthroughCore` / `synthesizeSpellTome`) để chống xui RNG:

| Vật phẩm điều chế | Công thức (`SYNTH_CORE_RECIPE` / `SYNTH_TOME_RECIPE`) |
| --- | --- |
| **1 Lõi Đột Phá Nguyên Tố** (chọn 1 trong 9 hệ) | `220 Tinh Hoa` + `2 Bụi Thánh` + `6 Tinh Thể` cùng nguyên tố |
| **1 Cổ Thư Phép** (`Phụ Trợ` / `Khống Chế` / `Môi Trường`) | `260 Tinh Hoa` + `3 Bụi Thánh` + `4 Tinh Thể` (từ nguyên tố tương ứng) |

### 8.9. Loot và định hướng RNG

Áp dụng mô hình **Hybrid Crafting**: loot ngẫu nhiên từ Tháp Hầm Ngục/Boss tạo bất ngờ, kết hợp Chế Tạo Có Mục Tiêu (chọn Slot + Bộ trang bị) và Điều Chế Lõi Đột Phá / Cổ Thư bảo đảm người chơi luôn có lộ trình rõ ràng để hoàn thiện build mong muốn.

### 8.10. Gói Nâng Cấp Itemization 2.0, Khảm Cổ Ngữ & Lọc Loot v1.5 (ĐỀ XUẤT)

Chi tiết đặc tả đầy đủ tại [Mục 2 — Nâng cấp Itemization 2.0, Khảm Cổ Ngữ, Chế tạo & Kinh tế](upgrades/02-nang-cap-itemization-che-tao-va-kinh-te.md):

- **Nội tại Biến đổi Cơ chế (`uniquePowerId`):** Đồ **Mythic** & **Cổ Vật** mới sở hữu sức mạnh làm thay đổi hành vi phép (*Vọng Âm phép thứ 3*, *Né Hoàn Hảo giáng Lôi Phạt*, *Chuyển hóa sát thương đa nguyên tố*, *Mở rộng Vùng Môi Trường*).
- **Lỗ Khảm Cổ Ngữ (`sockets`) & 2-Rune Word:** Epic có 1 lỗ, Legendary/Mythic có 2 lỗ; gồm 12 Cổ Ngữ (9 nguyên tố + 3 chiến thuật), tháo lắp miễn phí và kích hoạt dòng cộng hưởng khi ghép đúng cặp nguyên tố tương sinh.
- **Tôi Luyện Hữu Hạn (`Tempering`):** Khắc thêm 1 dòng Affix theo Công thức build mục tiêu với trần `5` lượt roll (`temperCharges`), tách biệt khỏi bể RNG tẩy luyện thường.
- **Bảo hiểm Chống xui (`Pity`) & Tự Động Phân Giải (`AutoSalvageConfig`):** Pity bảo đảm Legendary (`10`) / Mythic (`25`), Boss target-farming `3×`, chuyển hóa Tinh Thể dư (`3 → 2`), và quy tắc tự động tháo dỡ đồ thấp cấp ngay khi nhặt trong Tháp Hầm Ngục.
