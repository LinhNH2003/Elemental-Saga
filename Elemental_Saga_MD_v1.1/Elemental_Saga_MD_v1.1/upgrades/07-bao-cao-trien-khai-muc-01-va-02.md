# Báo Cáo Triển Khai Nâng Cấp v1.5 — Mục 01 & Mục 02

- **Trạng thái:** ĐÃ TRIỂN KHAI & KIỂM THỬ (Hoàn tất 100% tiêu chí nghiệm thu)
- **Ngày cập nhật:** 27/11/2026
- **Phạm vi đã hoàn thành:**
  - [Mục 1 — Chiến đấu Hành động, Cảm giác Tay & Tương tác Môi trường](01-nang-cap-chien-dau-va-cam-giac-tay.md)
  - [Mục 2 — Itemization 2.0, Khảm Cổ Ngữ, Chế tạo & Kinh tế Endgame](02-nang-cap-itemization-che-tao-va-kinh-te.md)
- **Tình trạng kiểm thử:** `53/53` unit tests (`node:test`) đạt, `tsc --noEmit` (`0` lỗi), `npm run build` thành công, kiểm thử giao diện trực tiếp trên trình duyệt Chromium (`0` lỗi console).

---

## 1. Tóm tắt hạng mục đã triển khai — Mục 01 (Chiến đấu & Cảm giác tay)

### 1.1. Cảm giác điều khiển chuẩn ARPG (Combat Feel)
- **Input Buffering (`140ms`):** Bộ đệm giữ tối đa 1 lệnh gần nhất (`cast`, `dodge`, `ultimate`) trong cửa sổ `0.14s` và thực thi ngay khung hình hợp lệ đầu tiên; lệnh **Né (`dodge`)** luôn có độ ưu tiên cao nhất và ghi đè lệnh tung phép/Tuyệt kỹ đang chờ.
- **Dodge Cancel (Hủy hậu kỳ bằng Né):** Cho phép bấm Né để cắt hoạt ảnh tung phép; nếu hủy trong phần hậu kỳ (`≥ 75%` thời gian niệm) phép vẫn phát ra trọn vẹn, còn hủy sớm sẽ ngắt phép ngay lập tức để né Boss Telegraph.
- **Slide-Cast (Vừa lướt vừa niệm):** Giữ tốc độ di chuyển `45%` với phép bậc Cơ Bản, `20%` với Trung Cấp và `0%` với Thượng Cấp / Tuyệt Kỹ.
- **Micro-Hitstop & Impact Slow-mo:** Giảm tốc cục bộ `timeScale = 0.25` trong `45–75ms` với cooldown nội bộ `1.5s` khi kích hoạt Phản Ứng Tam Nguyên Tố, Phá Tư Thế hoặc chí mạng kết liễu Tinh Anh; tự động tắt khi bật chế độ giảm hiệu ứng (`reducedEffects`).

### 1.2. Hệ thống Phá Tư Thế Boss 2.0 (Stagger / Posture Break)
- Bổ sung thanh Tư Thế (`posture / maxPosture`) cho toàn bộ 11 Boss Guardian và Quái Tinh Anh trong Tháp Hầm Ngục.
- Đòn phản công sau **Né Hoàn Hảo** (cửa sổ `3.5s`), phép Khống Chế (`control`), Thổ/Băng/Lôi và phản ứng thuộc nhóm Phá Giáp gây sát thương Tư Thế mạnh.
- Khi Tư Thế về `0`, mục tiêu rơi vào trạng thái **Choáng Phá Thế (`3.5s`)**, ngắt lập tức Boss Telegraph đang tụ lực, nhận `+35%` sát thương và mở cửa sổ **Bùng Nổ Phản Đòn (Punish Burst)** cho đòn Thượng Cấp/Tuyệt Kỹ tiếp theo (`+50%` sát thương).
- Chống lặp vô hạn bằng cơ chế miễn nhiễm hồi Tư Thế (`5s`) và kháng tăng dần cho lần phá tiếp theo.

### 1.3. Cộng hưởng Phép × Vùng Môi Trường 3D (Field × Spell Cross-Reactions)
- Tích hợp đầy đủ chuỗi phản ứng tương tác giữa đòn phép bay vào Vùng Môi Trường 3D đang tồn tại (ICD riêng `1.2s`/vùng):
  - **Hỏa × Băng Giá / Đầm Nước** → **Bốc Hơi / Sương Mù Hơi Nước** (nổ lan diện rộng & làm mờ tầm nhìn địch).
  - **Lôi × Đầm Nước / Suối Nguồn** → **Vùng Dẫn Điện** (giật sét liên hoàn nhiều mục tiêu).
  - **Phong × Dung Nham / Hỏa Diệm** → **Lốc Lửa** (xoáy hút địch và kéo dài thời lượng cháy).
  - **Băng × Đầm Nước** → **Đóng Băng Toàn Vùng** (đóng băng cứng toàn bộ địch trong bán kính).
  - **Mộc × Thủy / Ánh Sáng** → **Khu Vườn Cộng Hưởng** (hồi phục đồng đội & cường hóa sát thương Phản ứng).

### 1.4. 10 Biến thể Quái Tinh Anh (Elite Affixes), Chaos Prime & Auto-Battle Thông minh
- Triển khai đủ **10 Elite Affixes** tại `src/content/eliteAffixes.ts`: `molten_trail`, `frost_aegis`, `arcane_orbiter`, `vampiric_drain`, `volatile_death`, `storm_conduit`, `elemental_ward`, `mirror_shell`, `haste_aura`, `gravity_well`.
- **Chaos Prime (Boss 11):** Xoay vòng 3 nguyên tố pha động không trùng lặp (`rollChaosPrimePhases`) mỗi `18s` cùng cảnh báo pha trên HUD.
- **Auto-Battle AI:** Hỗ trợ chiến thuật thông minh (`boss_break`, `reaction_first`, `survival`, `dps_burst`, `mana_saver`) biết tận dụng Né Telegraph, nhắm Phá Tư Thế, kích hoạt Field × Spell và tung Punish Burst khi Boss bị Choáng Phá Thế.

### 1.5. Các module chính đã tạo / cập nhật (Mục 01)
- `src/sim/combatMechanics.ts` — Toàn bộ hàm thuần túy cho Input Buffer, Dodge Cancel, Slide-Cast, Slow-Mo, Posture Break 2.0, Field × Spell Cross-Reactions và Chaos Prime Phase Roll.
- `src/content/eliteAffixes.ts` — Danh mục 10 Elite Affixes & hàm roll biến thể theo tầng Tháp.
- `src/sim/combatSim.ts`, `src/sim/damageResolver.ts`, `src/sim/dungeonMap.ts` — Tích hợp vòng lặp chiến đấu, thanh Tư Thế, tương tác Vùng 3D và Auto AI.
- `src/ui/CombatHud.tsx` — Hiển thị thanh Tư Thế Boss, nhãn Choáng Phá Thế, chỉ báo Phản Đòn Né Hoàn Hảo và huy hiệu biến thể Quái Tinh Anh.
- `src/tests/combatUpgrade01.test.ts` — Bộ kiểm thử tự động xác nhận toàn bộ cơ chế Mục 01.

---

## 2. Tóm tắt hạng mục đã triển khai — Mục 02 (Itemization 2.0, Chế tạo & Kinh tế)

### 2.1. 8 Hiệu Ứng Độc Bản (Build-Defining Unique Powers) & Mốc Cường Hóa `+5 / +10 / +15`
- Triển khai đầy đủ **8 Hiệu Ứng Độc Bản (`UniquePowerId`)** cho trang bị bậc **Thần Thoại (`mythic`)** và **6 Cổ Vật (`RELICS`)** tại `src/content/itemization.ts`, `src/content/equipment.ts` và `src/sim/combatSim.ts`, có cơ chế **chống cộng dồn trùng nguồn** (`Set<UniquePowerId>`) và **ICD chống vòng lặp vô hạn**:
  1. `echo_prism` (**Lăng Kính Vọng Âm**): Mỗi lần tung phép thứ 3 phóng thêm 1 bản sao Vọng Âm gây `45%` sát thương & áp đầy đủ ấn nguyên tố (ICD `0.25s`, gắn cờ `isEcho` không đệ quy).
  2. `conduit_weave` (**Dệt Dẫn Linh Mạch**): Đứng trong Vùng Môi Trường thân thiện tăng `+25%` tốc độ hồi chiêu cho toàn bộ kỹ năng Khống Chế & Phụ Trợ.
  3. `tri_catalyst` (**Xúc Tác Tam Nguyên**): Kích hoạt Phản Ứng Tam Nguyên Tố hoàn trả `30%` Mana tiêu hao và giảm ngay `2.0s` hồi chiêu Né (ICD `1.5s`).
  4. `elemental_converter` (**Lõi Hội Tụ Đa Nguyên**): Chuyển hóa `50%` sát thương cộng thêm của nguyên tố cao nhất sang áp dụng cho mọi nguyên tố khác (chỉ tính 1 lần kể cả khi đeo cả trang bị Mythic lẫn Cổ Vật cùng hiệu ứng).
  5. `shatter_crown` (**Vương Miện Phá Toái**): Chí mạng vào địch đang bị Choáng/Đóng Băng/Trói tạo nổ lan `3.0m` gây `20%` sát thương đòn đánh (ICD `0.6s`).
  6. `phoenix_ember` (**Tro Tàn Phượng Hoàng**): Khi Hộ Thuẫn bị vỡ, bùng phát sóng chấn động đẩy lùi địch xung quanh và tăng `+20%` Tốc Niệm trong `4s` (ICD `12s`).
  7. `thunder_stride` (**Lôi Bộ Trừng Phạt**): Né Hoàn Hảo giáng 1 tia Lôi Phạt vào kẻ địch gần nhất và kích hoạt cộng hưởng ấn nguyên tố sẵn có (ICD `2.0s`).
  8. `gravity_heart` (**Trái Tim Trọng Trường**): Tăng `+25%` bán kính mọi Vùng Môi Trường 3D và kéo dài thời gian tồn tại thêm `+2.0s`.
- **Mốc Cường Hóa Tuyến Tính + Đột Phá (`+5 / +10 / +15`):** Giữ công thức sức mạnh tuyến tính `1 + enhanceLevel × 0.08`; tại mỗi mốc `+5`, `+10`, `+15` tự động khuếch đại `+25%` chỉ số cho 1 dòng thuộc tính phụ (gắn dấu `★` hiển thị trực tiếp trong Lò Rèn).

### 2.2. Khảm Cổ Ngữ (12 Cổ Ngữ, 6 Từ Ngữ Cổ Ngữ 2 Lỗ & Búa Cổ Ngữ)
- **Số lỗ mặc định theo phẩm chất:** Thường/Hiếm (`0` lỗ), Sử Thi (`1` lỗ), Huyền Thoại/Thần Thoại (`2` lỗ).
- **Tháo / Lắp Miễn Phí 100%:** `socketRune` và `unsocketRune` cho phép đổi và tháo Cổ Ngữ hoàn toàn miễn phí, không bao giờ phá hủy trang bị hay làm mất Cổ Ngữ.
- **Búa Cổ Ngữ (`runeHammers`):** Dùng để đục thêm `+1` lỗ cho trang bị bậc Sử Thi trở lên (tối đa `2` lỗ/món).
- **12 Cổ Ngữ:** 9 Cổ Ngữ Nguyên Tố (`+8%` Xuyên Kháng nguyên tố tương ứng & `+1.5s` thời lượng ấn) và 3 Cổ Ngữ Chiến Thuật (**Phá Giáp** `+18%` Break Power, **Tụ Nộ** `+15%` nạp Tuyệt Kỹ, **Bảo Hộ** `+12%` Hộ Thuẫn & Hồi Máu).
- **6 Từ Ngữ Cổ Ngữ (2-Rune Words — không phụ thuộc thứ tự khảm):**
  - **Bão Diệm** (`Hỏa + Phong`): `+16%` ST Hỏa & Phong, `+12%` ST Phản ứng.
  - **Tụ Điện** (`Thủy + Lôi`): `+15%` Tốc Niệm, `+16%` ST Thủy & Lôi.
  - **Thánh Lũy** (`Quang + Thổ`): `+20%` Sức mạnh Hộ Thuẫn, `+180` HP tối đa.
  - **Hàn Uyên** (`Băng + Ám`): `+22%` ST Chí Mạng, `+12%` Phá Thế Thủ.
  - **Sinh Mạch** (`Mộc + Thủy`): `+2.5` Hồi Mana/s, `+14%` hiệu quả Hồi Máu / Hộ Thuẫn.
  - **Chiến Hồn** (`Phá Giáp + Tụ Nộ`): `+20%` Phá Thế Thủ, `+18%` tốc độ nạp Tuyệt Kỹ.

### 2.3. Tôi Luyện Định Hướng (Deterministic Tempering) & Tinh Thạch Phục Hồi
- Áp dụng cho trang bị bậc Sử Thi trở lên với **5 Bí Kíp Tôi Luyện** (`Đốt Cháy`, `Bạo Kích`, `Vùng Môi Trường`, `Sinh Tồn`, `Tốc Độ`), chi phí `90 Tinh Hoa + 2 Bụi Thánh` mỗi lần.
- Mỗi trang bị có tối đa **5 lượt Tôi Luyện (`temperCharges`)**; khi dùng **Tẩy Luyện (`reforgeEquipment`)**, dòng Tôi Luyện (`temperAffix`), Cổ Ngữ đã khảm, Hiệu Ứng Độc Bản và trạng thái Khóa được bảo toàn tuyệt đối.
- **Tinh Thạch Phục Hồi (`restoreStones`):** Làm mới toàn bộ `5/5` lượt Tôi Luyện đúng **1 lần duy nhất cho mỗi món trang bị** (`temperRestored = true`).

### 2.4. Smart Loot, Bảo Hiểm Pity, Boss 3× Target Farming & Tự Động Phân Giải An Toàn
- **Bảo Hiểm Rơi Đồ (Deterministic Pity):** Theo dõi song song `legendaryMisses` và `mythicMisses` khi mở Rương Cổ Ngữ & diệt Boss/Tinh Anh:
  - Đủ **10 lần trượt** → Chắc chắn rơi bậc **Huyền Thoại** (reset bộ đếm Huyền Thoại).
  - Đủ **25 lần trượt** → Chắc chắn rơi bậc **Thần Thoại** (reset cả hai bộ đếm).
- **Boss Target Farming `3×`:** Toàn bộ 11 Guardian Boss đều có bảng rơi đặc trưng (`BOSS_TARGET_DROPS`) tăng trọng số `3×` cho 2 Hiệu Ứng Độc Bản gắn với Boss đó; Boss tầng 5+ và tầng 10+ rơi thêm **Búa Cổ Ngữ** & **Tinh Thạch Phục Hồi**, còn Tinh Anh/Boss rơi thêm **Cổ Ngữ**.
- **Bộ Lọc Tự Động Phân Giải (Auto-Salvage) & Khóa Trang Bị:**
  - Người chơi bật/tắt lọc tại **Trang Bị → Chỉ Số & Đồ**, chọn phẩm chất tối đa (`Thường` / `Lam`), ngưỡng chênh cấp (`≥ 5`, `≥ 3`, `0`) và tùy chọn giữ đồ lực chiến cao hơn (`keepUpgrades`).
  - **Rào chắn an toàn tuyệt đối:** Không bao giờ tự hủy đồ đang đeo, đồ đã bấm **Khóa (`locked`)**, đồ bậc Sử Thi / Huyền Thoại / Thần Thoại, hoặc bộ trang bị ưu tiên.

### 2.5. Vòng chảy Kinh tế Endgame & Tương thích Save
- **Chuyển Hóa Tinh Thể (`3 → 2`):** Đổi `3` Tinh Thể dư + `80 Tinh Hoa` lấy `2` Tinh Thể nguyên tố tùy chọn tại Lò Rèn.
- **Ghép Cổ Ngữ:** Chế tạo trực tiếp Cổ Ngữ Nguyên Tố (`4` Tinh Thể cùng hệ + `120 Tinh Hoa`) hoặc Cổ Ngữ Chiến Thuật (`3` Bụi Thánh + `160 Tinh Hoa`).
- **Cân bằng Bụi Thánh ngoại tuyến:** `calculateOfflineRewards` áp dụng hệ số hiệu suất `60%` (`IDLE_HOLY_DUST_EFFICIENCY = 0.6`) cho Bụi Thánh thu hoạch treo máy để giữ giá trị cày Tháp chủ động.
- **Tương thích Save v4:** Bảo toàn nguyên vẹn `CURRENT_SAVE_VERSION = 4` và tự động migrate/hydrate mọi trường mới (`pityCounters`, `runes`, `runeHammers`, `restoreStones`, `autoSalvage`, `sockets`, `temperCharges`) cho file save cũ.

### 2.6. Giao diện & Các module đã tạo / cập nhật (Mục 02)
- `src/content/itemization.ts` — Toàn bộ danh mục 8 Unique Powers, 12 Cổ Ngữ, 6 Từ Ngữ Cổ Ngữ, 5 Bí Kíp Tôi Luyện, hằng số Pity, bảng Boss Target Drops 11 Boss và hằng số kinh tế.
- `src/core/types.ts`, `src/content/equipment.ts`, `src/persistence/saveManager.ts` — Mở rộng kiểu dữ liệu, gán Unique Power cho 6 Cổ Vật và bổ sung kiểm tra/migrate Save.
- `src/sim/crafting.ts`, `src/sim/characterStats.ts`, `src/sim/offlineCalculator.ts`, `src/sim/dungeonMap.ts`, `src/sim/damageResolver.ts`, `src/sim/reactionEngine.ts`, `src/sim/combatSim.ts` — Logic chế tạo, tính chỉ số, xuyên kháng, kéo dài ấn, Pity, Auto-Salvage và kích hoạt thực chiến toàn bộ 8 Unique Powers.
- `src/ui/panels/ForgeAndInventoryPanels.tsx` & `src/App.tsx`:
  - **Lò Rèn Huyền Thuật:** Khu vực Khảm Cổ Ngữ (`Đục Lỗ (+1)`, tháo lắp miễn phí, banner vàng Từ Ngữ Cổ Ngữ), khu vực Tôi Luyện Định Hướng (`X/5` lượt + nút Tinh Thạch Phục Hồi), thanh Bảo Hiểm Pity trên Rương Cổ Ngữ, cùng bảng Chuyển Hóa Tinh Thể (`3 → 2`) & Ghép Cổ Ngữ.
  - **Trang Bị (`Chỉ Số & Đồ`, `Cổ Vật`, `Vật Phẩm`):** Thanh Bộ Lọc Tự Động Phân Giải, nút Khóa từng món trang bị, danh sách Cổ Ngữ & Độc Bản đang kích hoạt, mô tả Độc Bản trên từng thẻ Cổ Vật, và mục **Kho Cổ Ngữ, Búa Đục Lỗ & Tinh Thạch Phục Hồi** trong tab Vật Phẩm.
- `src/tests/itemizationUpgrade02.test.ts` — Bộ kiểm thử tự động toàn diện cho toàn bộ 6 trụ cột Mục 02.

---

## 3. Kết quả kiểm chứng (Verification Summary)

| Hạng mục kiểm chứng | Kết quả | Chi tiết |
| --- | --- | --- |
| **Unit Tests (`node:test`)** | **53 / 53 PASS** | `sim.test.ts`, `talentTree.test.ts`, `talentTreeViewModel.test.ts`, `combatUpgrade01.test.ts`, `itemizationUpgrade02.test.ts` đều đạt `100%`. |
| **TypeScript Check (`tsc --noEmit`)** | **0 lỗi** | Không còn lỗi kiểu dữ liệu hay import thiếu trên toàn bộ dự án. |
| **Production Build (`npm run build`)** | **Thành công** | Biên dịch sạch toàn bộ bundle Vite/React/Three.js. |
| **Kiểm thử trình duyệt (Chromium 1280×720)** | **0 lỗi console** | Xác minh trực tiếp luồng: Đục lỗ bằng Búa Cổ Ngữ (`1/2 → 2/2`), khảm Hỏa + Phong kích hoạt **Từ Ngữ Cổ Ngữ [Bão Diệm]**, Tôi Luyện (`5/5 → 4/5`), mở Rương Cổ Ngữ cập nhật Pity (`1/10 · 1/25`), bật Auto-Salvage, Khóa trang bị chống tháo dỡ, thẻ Độc Bản Cổ Vật và Kho Cổ Ngữ trong tab Vật Phẩm. |

---

## 4. Hạng mục tiếp theo (Chưa triển khai)

- **[Mục 3 — Endgame Loop, Ấn Ký Hầm Ngục, Sự kiện Động & Cộng hưởng Idle](03-nang-cap-endgame-ham-nguc-va-pve.md):** Đề xuất triển khai ở bước kế tiếp.
- **[Mục 5 — Đồ họa 3D, VFX, Khí quyển & Âm thanh](05-nang-cap-do-hoa-3d-vfx-va-am-thanh.md)** và **[Mục 6 — Pooling, Balance Simulator & Save v5](06-nang-cap-kien-truc-hieu-nang-va-save-v5.md):** Chờ triển khai sau Mục 3.
