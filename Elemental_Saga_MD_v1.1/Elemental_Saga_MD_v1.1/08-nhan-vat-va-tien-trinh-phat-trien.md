### 7.1. Player State

Player State quản lý các giá trị nền và tiến trình: level, EXP, HP, mana, shield, currency, chỉ số, phép đã mở, trang bị, inventory, aspect, reaction đã khám phá và các cờ mở khóa. Các giá trị này phải được validate khi load save.

### 7.2. Nhóm chỉ số & Thuộc tính Nhập Vai vĩnh viễn (ĐÃ TRIỂN KHAI)

Sức mạnh nhân vật phát triển liên tục và **không bao giờ bị reset khi sang màn hoặc tầng hầm ngục mới**. Mỗi cấp độ mang lại **3 điểm thuộc tính** (`totalAttributePointsForLevel = max(3, level × 3)`) để người chơi phân bổ tự do vào 4 thuộc tính RPG cốt lõi (có thể nâng trực tiếp ngay trong hầm ngục qua nút **Túi / Chỉ Số** và tẩy điểm bất cứ lúc nào):

| Thuộc tính | Tên tiếng Việt | Hiệu quả mỗi điểm (ĐÃ TRIỂN KHAI) |
| --- | --- | --- |
| `INT` | Trí Tuệ | `+3.5` Pháp Lực (Spell Power), `+1.0%` Sát Thương tất cả Nguyên Tố. |
| `VIT` | Thể Lực | `+28` HP tối đa, `+1.2%` Sức Mạnh Hộ Thuẫn (Shield Power). |
| `WIS` | Tinh Thần | `+6` Max MP, `+0.3` MP/giây hồi phục, `+1.2%` Sát Thương Phản Ứng. |
| `AGI` | Nhanh Nhẹn | `+0.5%` Tỉ lệ Chí Mạng, `+0.8%` Tốc Độ Niệm Phép, `+0.4%` Giảm Hồi Chiêu (CDR), `+0.6%` Tốc Độ Di Chuyển (tối đa `+35%`). |

Ngoài 4 thuộc tính RPG nền, toàn bộ chỉ số tổng hợp (`computePlayerStats`) được cộng dồn từ cấp độ nhân vật, trang bị (`Staff`, `Robe`, `Seal Ring`, `Core`), bộ trang bị (2/4 món), Cổ Vật (Relic), Khía Cạnh Nguyên Tố (Aspects) và Cây Thiên Phú (Talent Tree):

| Nhóm | Chỉ số | Tác động |
| --- | --- | --- |
| Offense | Spell Power, Crit Chance, Crit Damage | Tăng hiệu quả gây sát thương. |
| Elemental | Element Damage, Reaction Damage, Penetration | Tăng hiệu quả theo nguyên tố hoặc reaction. |
| Resource | Max Mana, Mana Regen, Cost Reduction | Điều chỉnh nhịp sử dụng phép. |
| Defense | HP, Defense, Resistance, Shield Strength | Tăng khả năng sống sót. |
| Utility | Cast Speed, Cooldown Reduction, Move/Evasion | Tăng tính linh hoạt và tốc độ thám hiểm. |

### 7.3. Khởi Đầu Cấp 1, Nguyên Tố Khởi Nguyên & Tiến Trình Không Reset (ĐÃ TRIỂN KHAI)

Người chơi mới bắt đầu hành trình thực thụ từ **Pháp Sư Cấp 1** (`0 EXP`, `280` Tinh Hoa, `5` Bụi Thánh, `0` Mảnh Tinh Tú, `3` điểm thuộc tính chưa cộng, `2` điểm thiên phú, chỉ mở khu vực khởi đầu `origin_plains` và `2/5` ô phép):

- **Chọn Nguyên Tố Khởi Nguyên (`starterElement`):** Trước khi bắt đầu hành trình trên Màn Hình Tiêu Đề, người chơi mới có thể chọn 1 trong 3 hướng khởi đầu (mặc định **Hỏa**):

| Nguyên tố | Danh hiệu | Bộ phép khởi đầu (2 ô trang bị + 1 dự bị) | Phản ứng mở màn |
| --- | --- | --- | --- |
| **Hỏa** (`fire`) | Viêm Thuật Sư | Hỏa Cầu, Thủy Tiễn (+ Phong Tiễn chờ mở Ô 3) | Bốc Hơi (`Hỏa + Thủy`) |
| **Thủy** (`water`) | Triều Thuật Sư | Thủy Tiễn, Băng Thương (+ Phong Tiễn chờ mở Ô 3) | Đóng Băng (`Thủy + Băng`) |
| **Lôi** (`lightning`) | Lôi Thuật Sư | Lôi Điện, Phong Tiễn (+ Thủy Tiễn chờ mở Ô 3) | Bão Sấm (`Lôi + Phong`) |

- **Mốc mở khóa Ô Phép & Nhiệm vụ đầu game:**
  - `Cấp 1`: Mở **Ô 1 & Ô 2** (2/5 ô phép) để làm quen di chuyển, né đòn và kích hoạt phản ứng 2 nguyên tố.
  - `Cấp 3`: Tự động mở **Ô Phép thứ 3** + hoàn thành nhiệm vụ mốc `sq_reach_lv3_slot3` (*Khai Mở Ô Phép Thứ 3*).
  - `Cấp 6`: Tự động mở **Ô Phép thứ 4** + hoàn thành nhiệm vụ mốc `sq_reach_lv6_slot4` (*Bậc Thầy Tứ Nguyên*).
  - `Cấp 10`: Tự động mở **Ô Phép thứ 5**, hoàn thiện đủ bộ 5 kỹ năng.

Đề xuất level cap 100. Công thức EXP yêu cầu mỗi cấp: `round(250 × level^1.38 + 150 × level)`. EXP nhận trực tiếp khi tiêu diệt từng quái thường, Tinh Anh và Trùm Tầng trong Tháp Hầm Ngục cũng như khi hạ Boss Đấu Trường. Khi lên cấp ngay giữa hầm ngục, chỉ số cơ bản, điểm thuộc tính và ô phép mới đều được mở ngay lập tức; toàn bộ cấp độ, điểm thuộc tính, trang bị đang mặc và hành trang đều **được bảo toàn xuyên suốt các tầng** (zero-reset).

| Mốc | Mục tiêu mở khóa tham khảo |
| --- | --- |
| 1–10 | Khởi đầu Cấp 1 với 2/5 ô phép, chọn Nguyên Tố Khởi Nguyên, mở dần Ô 3 (Lv.3) / Ô 4 (Lv.6) / Ô 5 (Lv.10), học phép theo `unlockLevel`, Tháp Hầm Ngục tầng đầu và boss đầu. |
| 11–20 | Talent cơ bản, dungeon nâng cao và nghiên cứu reaction. |
| 21–40 | Spell mastery, vùng mới, build có định hướng. |
| 41–60 | Relic, gear set, tầng tháp khó. |
| 61–80 | Nội dung endgame trung cấp, boss nhiều phase. |
| 81–100 | Endgame, thử thách build và phần thưởng sưu tầm. |

### 7.4. Cây Thiên Phú 5 Tầng Phân Nhánh & Đột Phá Vật Phẩm (ĐÃ TRIỂN KHAI)

Hệ thống Thiên Phú được mở rộng thành **10 cây phân nhánh 5 tầng độc lập** (**Cốt Lõi** + **9 Nguyên Tố**), tổng cộng **90 nút thiên phú** với **30 nút Đột Phá & Tối Thượng (`Keystone`)** tác động trực tiếp vào cơ chế chiến đấu:

| Tầng | Tên tầng | Số nút/nhánh | Cấp tối đa | Điều kiện vật phẩm mở khóa | Vai trò thiết kế |
| --- | --- | --- | --- | --- | --- |
| Tầng 1 | Khởi Nguồn | 1 nút | `3` | Tinh Thể nguyên tố (hoặc Tinh Hoa với nhánh Cốt Lõi) | Đặt nền tảng chỉ số cho hướng phát triển nguyên tố. |
| Tầng 2 | Chuyên Sâu | 2 nút | `3` | Tinh Thể nguyên tố | Tách 2 hướng xây dựng sớm (ví dụ: DoT/Sustain vs Burst/Crit). |
| Tầng 3 | Tinh Thông | 3 nút | `3` | Tinh Thể nguyên tố | Khuếch đại tương tác kỹ năng, giảm hồi chiêu hoặc mở rộng tầm ảnh hưởng. |
| Tầng 4 | **Đột Phá (Chọn 1/2)** | 2 nút đối lập | `1` | **Lõi Đột Phá nguyên tố** + Tinh Thể | **Phân nhánh loại trừ lẫn nhau (`exclusiveWith`)**: mỗi nhánh chỉ kích hoạt 1 trong 2 Đột Phá cùng lúc, thay đổi rõ rệt lối đánh (ví dụ Hỏa: *Hỏa Ngục Lan Truyền* vs *Mặt Trời Hủy Diệt*). |
| Tầng 5 | **Tối Thượng (Apex)** | 1 nút | `1` | **Lõi Đột Phá** + **Mảnh Tinh Tú** + mốc điểm nhánh (`minBranchPoints`) | Tuyệt kỹ bị động đỉnh cao khuếch đại toàn bộ lối chơi nguyên tố. |

- **Khai mở vĩnh viễn & Tẩy Điểm Miễn Phí (`resetTalentPoints`):** Khi người chơi nộp vật phẩm (Tinh Thể / Lõi Đột Phá / Mảnh Tinh Tú) để mở một nút thiên phú, ID nút đó được lưu vĩnh viễn trong `player.unlockedTalentNodes`. Nút **Tẩy Điểm Miễn Phí** hoàn trả `100%` điểm thiên phú đã đầu tư để người chơi thoải mái chuyển sang nhánh Đột Phá đối lập hoặc đổi hệ nguyên tố mà **không bao giờ phải nộp lại vật phẩm đã mở**.
- **Luồng đánh giá & giao diện (`src/sim/talentTree.ts` & `src/sim/talentTreeViewModel.ts`):** Toàn bộ điều kiện tiên quyết (`requires` / `requireAny`), mốc điểm nhánh, loại trừ Tầng 4 và kiểm tra vật phẩm được xử lý tất định trong tầng simulation thuần, hiển thị rõ ràng qua khung 5 tầng trực quan trong `MagicLibraryPanel`.

### 7.5. Build Presets

Build preset lưu cấu hình chiến đấu hoàn chỉnh: năm phép, aspect, trang bị, relic và chiến thuật Auto. Khi chuyển build, hệ thống cần kiểm tra vật phẩm đang được trang bị ở preset khác, điều kiện mở khóa và nội dung hiện tại. Số preset đề xuất là năm nhưng CHỜ XÁC NHẬN.

### 7.6. Các lớp tiến trình

- Character Level: tiến trình tổng thể, mở khóa vùng và hệ thống.

- Spell Mastery: tiến trình riêng của từng phép.

- Equipment Upgrade: tiến trình nâng cấp item.

- Research Progress: tiến trình khám phá reaction/aspect và nghiên cứu nguyên tố.

Các lớp tiến trình nên có nguồn XP/tài nguyên riêng hoặc quy tắc chuyển đổi rõ, tránh một hoạt động duy nhất tối ưu cho tất cả.
