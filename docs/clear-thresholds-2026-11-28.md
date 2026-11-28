# Tiến triển nhân vật và ngưỡng vượt màn trong Elemental Saga

Đo ngày 28/11/2026 trên workspace dựa trên commit `e51d594`, với HP riêng của Boss Đấu Trường và công thức Tam Nguyên theo cấp đang chạy trong mã. Cấu hình Đấu Trường dùng một mức cho mỗi Boss. Hầm Ngục theo vùng có Normal, Hard và Nightmare. Các bảng đo chiến đấu dùng Pháp Sư Hỏa trừ khi ghi hệ khác. [Dữ liệu Boss](../src/content/areas.ts) · [Hệ số Hầm Ngục](../src/sim/dungeonMap.ts#L41)

Các mục 1–6 ghi đường cơ sở trước khi điều chỉnh Hầm Ngục, mốc phép và Linh Hạch. Mục 7 ghi kết quả đo sau thay đổi. Mục 8 ghi cấp học phép hiện tại và điều kiện mở các hệ thống tăng sức mạnh.

## 1. Nhân vật phát triển thế nào

`EXP kế tiếp(L) = round(250 × L^1,38 + 150 × L)`. EXP đến cấp L là tổng yêu cầu từ cấp 1 tới L − 1. Trước đồ và phần thưởng, mỗi cấp cộng 48 HP, 9,5 Pháp Lực, 4 Mana và 0,18 Mana/giây. Ngân sách tích lũy là `3L` điểm thuộc tính và `floor(1,2L) + 3` điểm thiên phú. [Cấp độ và điểm](../src/sim/characterStats.ts#L211)

| Cấp | EXP tích lũy | HP | Pháp Lực | Mana / hồi mỗi giây | Thuộc tính / thiên phú | Ô phép / mốc |
| ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 1 | 0 | 654 | 111 | 130 / 14,0 | 3 / 4 | 2 ô |
| 2 | 400 | 702 | 121 | 134 / 14,2 | 6 / 5 | 2 ô |
| 3 | 1.351 | 750 | 130 | 138 / 14,4 | 9 / 6 | 3 ô |
| 6 | 8.287 | 894 | 159 | 150 / 14,9 | 18 / 10 | 4 ô |
| 10 | 29.010 | 1.086 | 197 | 166 / 15,6 | 30 / 15 | 5 ô |
| 15 | 76.715 | 1.326 | 244 | 186 / 16,5 | 45 / 21 | Điều kiện cấp Thăng Hoa |
| 30 | 395.971 | 2.046 | 387 | 246 / 19,2 | 90 / 39 | 5 ô |
| 50 | 1.317.445 | 3.006 | 577 | 326 / 22,8 | 150 / 63 | Điều kiện cấp Thủ Hộ Giác Tỉnh |
| 64 | 2.353.319 | 3.678 | 710 | 382 / 25,3 | 192 / 79 | Cấp đề xuất Vực Thẳm Hỗn Nguyên |
| 100 | 6.715.267 | 5.406 | 1.052 | 526 / 31,8 | 300 / 123 | Trần cấp |

Bảng giữ bốn món Thường +0 khởi đầu và điểm chưa phân. Cả ba hệ bắt đầu ở 654 HP, 111 Pháp Lực, 130 Mana và 12% chí mạng. So với nền cấp 1 chưa tính đồ và bonus, HP tăng **36,3%** và Pháp Lực tăng **131,3%**. Hỏa có **+36,2%** sát thương phản ứng và **14,0 Mana/s**, Thủy có **+42,2%** và **14,0 Mana/s**, Lôi có **+60,2%** và **9,5 Mana/s**. [Stats nhân vật](../src/sim/characterStats.ts#L240) · [Tải phép khởi đầu](../src/sim/characterStats.ts#L126)

| Điểm | Thay đổi trước thưởng bộ và các trần |
| --- | --- |
| INT | +3,5 Pháp Lực, +1 điểm % sát thương mọi hệ |
| VIT | +28 HP, +1,2 điểm % sức mạnh hộ thuẫn |
| WIS | +6 Mana, +0,3 Mana/s, +1,2 điểm % sát thương phản ứng |
| AGI | +0,5 điểm % chí mạng, +0,8 điểm % tốc niệm, +0,4 điểm % giảm hồi chiêu, +0,6 điểm % tốc chạy |

**Mốc nhảy sức mạnh.** Giữ cùng save Hỏa cấp 3, thêm Băng Thương vào ô thứ ba đưa DPS Bù Nhìn thường từ **1.286 lên 1.843 (+43,3%)**, và DPS Bù Nhìn 400 giáp từ **241 lên 391 (+62,0% trước khi làm tròn số hiển thị)**. Có 13 Tam Nguyên trong 30 giây ở mẫu ba ô. Hiệu ứng Tam Nguyên hiện chỉ nhận **28% phần sát thương tăng thêm** ở cấp 3, **46%** ở cấp 6, **70%** ở cấp 10 và **100%** từ cấp 15. [Đo Bù Nhìn](../scripts/audit-build-balance.ts) · [Hệ số Tam Nguyên](../src/sim/damageResolver.ts#L28)

**Cấp đồ và thuộc tính cộng hưởng.** Đồ sinh tự động có `lực nền = round((24 + 2,4 × cấp đồ) × hệ số ô)`. Lực hiệu dụng hiện bằng `round(lực nền × hệ số hiếm × (1 + 0,08 × bậc cường hóa))`. Pháp Trượng Lam +0 ở cấp đồ 5 / 10 / 20 / 40 / 64 lần lượt có **55 / 73 / 110 / 183 / 271** lực hiệu dụng. Từ cấp đồ 10 lên 40 tăng **2,51 lần**. Các dòng phụ và thưởng bộ cộng thêm ở những bước riêng. [Sinh trang bị](../src/sim/crafting.ts#L181) · [Lực hiệu dụng](../src/sim/characterStats.ts#L234)

| Hỏa ở cấp 10, cùng ba phép cơ bản | HP | Pháp Lực | DPS Bù Nhìn thường | So với khởi đầu |
| --- | ---: | ---: | ---: | ---: |
| Đồ khởi đầu, chưa cộng điểm | 1.086 | 197 | 3.446 | ×1,00 |
| Đồ khởi đầu, 20 INT + 10 VIT | 1.366 | 267 | 5.126 | ×1,49 |
| Bốn món Lam +0 bộ Thánh Điện, chưa cộng điểm | 1.219 | 505 | 9.954 | ×2,89 |
| Bốn món Lam +0 bộ Thánh Điện, 20 INT + 10 VIT | 1.499 | 592 | 13.413 | ×3,89 |

Bộ Thánh Điện đủ bốn món cộng +25% Pháp Lực, +25 điểm % sát thương phản ứng, +15 điểm % sức mạnh hộ thuẫn và 18 khiên mỗi lần niệm. INT tăng đồng thời Pháp Lực và sát thương hệ. Ở cấp 64, cùng phép đo Bù Nhìn, kết hợp điểm và bộ Lam đem lại **112.243 DPS**, gấp **9,03 lần** đồ khởi đầu chưa cộng điểm. DPS Bù Nhìn dùng để so build trong cùng điều kiện. [Thưởng bộ](../src/sim/characterStats.ts#L435) · [Thiết lập phép đo](../scripts/audit-build-balance.ts)

**Tốc độ lên cấp.** Aetherion và nhiệm vụ chính cho tổng **460 EXP**, đủ cấp 2. Sau hai Boss cùng nhiệm vụ chính có **1.450 EXP**, đủ cấp 3. Tháp tầng 1 cho **1.125 EXP** nếu dọn đủ đội hình cơ sở. Với đồ khởi đầu, Auto thực nhận trung vị **924 EXP** và lên cấp 2 trong **31,85 giây** chiến đấu. Thám Hiểm Khởi Nguyên mặc định cho `floor(28.800 / 110) × 26 = 6.786 EXP` sau 8 giờ, đủ cấp 5. Tổng EXP của 11 Boss và nhiệm vụ chính là **88.700**, đủ cấp 15 khi thắng toàn bộ. [Thưởng Boss](../src/content/areas.ts) · [Nhiệm vụ](../src/content/talents.ts#L710) · [Ngoại tuyến](../src/sim/offlineCalculator.ts#L30)

## 2. Công thức tính ngưỡng

- **Sát thương.** Gọi `D₀` là sát thương trực tiếp trước giáp và kháng, còn `Dđủ` là sát thương có đủ thưởng Tam Nguyên. Từ cấp 1 đến 15, đòn Tam Nguyên dùng `D₀ + (Dđủ − D₀) × min(1, 0,28 + 0,06 × max(0, L − 3))`. Hệ số Pháp Lực là `0,65 + PL/90`. Đòn thường qua hệ số `100/(100 + DEF hiệu dụng)`, rồi nhân `1 − kháng hiệu dụng`. Chí mạng kỳ vọng nhân `1 + p_chí_mạng × (hệ_số_chí_mạng − 1)` khi các yếu tố khác giữ cố định. [Công thức sát thương](../src/sim/damageResolver.ts)
- **DPS cần đạt.** Với thời gian mục tiêu `T`, sàn lý thuyết là `HP Boss / T`. Để hạ Boss trước Cuồng Nộ dùng `T = thời điểm Cuồng Nộ`. Lõi, Boss hồi HP, thời gian di chuyển và chuyển pha có thể làm DPS cần trong thời gian thực sự tấn công cao hơn. Bước đo 180 giây là giới hạn của phép thử. Boss vẫn có thể bị hạ sau Cuồng Nộ.
- **HP cần có.** Ở một cửa sổ không hồi máu, để chịu `n` đòn cùng sát thương thực nhận `d`, cần `HP + khiên hữu dụng > n × d`. Cả trận, kiểm tra `HP đầu trận + hồi máu hữu dụng(t) > tổng sát thương qua khiên(t)` tại mọi thời điểm `t`. Cuồng Nộ pha cuối Chaos Prime gây `round(580 × 1,65 × 3,7) = 3.541` sát thương gốc mỗi xung trước các lớp giảm sát thương. Né đúng nhịp có thể tránh toàn bộ xung. [Cuồng Nộ](../src/sim/combatSim.ts#L6075) · [Khiên và máu](../src/sim/combatSim.ts#L6390)
- **Mana cần có.** Trước mỗi lần niệm phải đủ chi phí thật của phép. Với nhịp cố định, `Mana đầu + hồi thụ động × T + hoàn Mana hữu dụng ≥ tổng Mana tiêu trong T` là điều kiện cần. Một lượt dồn phép vẫn có thể thiếu Mana giữa chuỗi dù tổng cả trận đủ. [Hồi và tiêu Mana](../src/sim/combatSim.ts#L1909)

**Ngưỡng đo trong các bảng** là cấp nguyên thấp nhất từ 1 tới 100 đạt ít nhất **11/12 thắng trong từng bộ seed** của hai bộ độc lập. Mỗi trận chạy tối đa **180 giây**, bước **50 ms**, tắt hitstop qua `reducedEffects`. Trùm Tầng chết là mốc qua tầng, không tính đi thêm tới cổng. Các ngưỡng giữ cấp và chỉ số cố định trong trận. Tỉ lệ là kết quả mô phỏng trên 24 seed đạt chuẩn, với trang bị và điều khiển cụ thể.

- **Đồ đầu Auto** giữ bốn món khởi đầu, cộng cổ vật từ các nhiệm vụ chính trước vùng và để nguyên điểm.
- **Lam Auto** mặc bốn món Lam +0 bộ Thánh Điện cùng cấp nhân vật, dùng một bộ dòng phụ cố định và cộng `2L INT + L VIT`. Auto dùng `reaction_first`.
- **Lam đứng đánh** dùng cùng build Lam với điều khiển niệm phép và Tuyệt Kỹ mô phỏng. Nhân vật đứng yên. Khi đổi sang điều khiển này, cả nhịp chọn phép lẫn khả năng tránh đòn đều thay đổi.

Tất cả dùng Thông Thạo 1, Linh Thú 1 và bộ phép khởi đầu tự lấp các ô mới mở. Save mô phỏng được tạo riêng mỗi màn. Điều kiện vào vùng, chìa, đồ rơi và chi phí kiếm đủ bộ Lam trong một save thật cần được xét riêng khi thiết kế tuyến chơi. Save mới mặc định tắt Auto. [Save mặc định](../src/persistence/saveManager.ts#L191) · [Kịch bản tái lập](../scripts/audit-progression.ts)

## 3. Đấu Trường và tuyến tiến triển

Cấp theo tuyến và EXP được tính với giả định thắng mọi Boss trước đó và nhận nhiệm vụ chính. Cột đồ đầu đo từng trận riêng ở cấp dự kiến. Cột Lam đổi đồ và phân điểm tại đúng cấp đó. Mô phỏng đi liên tục với đồ đầu qua được 5 Boss trong cả 12 lượt. Tất cả dừng ở Voltaris trong giới hạn đo, gồm 1 lượt hết HP và 11 lượt hết 180 giây.

| Boss | Cấp đề xuất | Cấp theo tuyến | EXP lũy kế nếu thắng | HP / công / giáp Boss | Cuồng Nộ | DPS trước Cuồng Nộ | Đồ đầu Auto (12 seed) | Lam Auto cùng cấp (12 seed) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Aetherion | 1 | 1 → 2 | 460 | 24.500 / 42 / 25 | 95 s | 258 | 12/12 · 26,77 s | 12/12 · 15,45 s |
| Sylvanus | 5 | 2 → 3 | 1.450 | 47.000 / 68 / 42 | 100 s | 470 | 12/12 · 45 s | 12/12 · 17 s |
| Ignis | 10 | 3 → 4 | 3.800 | 110.000 / 100 / 65 | 105 s | 1.048 | 12/12 · 130,93 s | 12/12 · 47,42 s |
| Leviatha | 16 | 4 → 6 | 9.000 | 150.000 / 140 / 82 | 105 s | 1.429 | 12/12 · 158,95 s | 12/12 · 56,75 s |
| Glacieris | 22 | 6 → 7 | 12.400 | 280.000 / 185 / 108 | 100 s | 2.800 | 12/12 · 148,63 s | 12/12 · 52,5 s |
| Voltaris | 30 | 7 → 8 | 17.500 | 390.000 / 230 / 116 | 95 s | 4.106 | 0/12 · — | 12/12 · 92,28 s |
| Zephyra | 38 | 8 → 9 | 24.700 | 550.000 / 280 / 132 | 95 s | 5.790 | 0/12 · — | 12/12 · 111,83 s |
| Terranos | 44 | 9 → 10 | 33.700 | 680.000 / 340 / 154 | 55 s | 12.364 | 0/12 · — | 12/12 · 131,85 s |
| Solaris | 50 | 10 → 11 | 44.900 | 920.000 / 410 / 165 | 50 s | 18.400 | 0/12 · — | 12/12 · 161,65 s |
| Umbrax | 56 | 11 → 13 | 58.700 | 1.200.000 / 490 / 175 | 45 s | 26.667 | 0/12 · — | 2/12 · 178,15 s |
| Chaos Prime | 64 | 13 → 15 | 88.700 | 2.650.000 / 580 / 190 | 26 s | 101.924 | 0/12 · — | 0/12 · — |

Mỗi ô dưới đây là **cấp · HP / Pháp Lực / Mana · số lượt thắng**. Thời gian ở cột cuối là trung vị của các lượt thắng tại ngưỡng Lam Auto.

| Boss | Đồ đầu Auto | Lam Auto | Lam đứng đánh | Thời gian Lam Auto |
| --- | --- | --- | --- | --- |
| Aetherion | Cấp 1 · 654 / 111 / 130 · 24/24 | Cấp 1 · 674 / 274 / 161 · 24/24 | Cấp 1 · 674 / 274 / 161 · 24/24 | 15,45 s |
| Sylvanus | Cấp 1 · 654 / 111 / 130 · 24/24 | Cấp 1 · 674 / 274 / 161 · 24/24 | Cấp 1 · 674 / 274 / 161 · 24/24 | 17,7 s |
| Ignis | Cấp 3 · 750 / 130 / 138 · 24/24 | Cấp 1 · 674 / 274 / 161 · 24/24 | Cấp 1 · 674 / 274 / 161 · 24/24 | 76,7 s |
| Leviatha | Cấp 4 · 798 / 140 / 142 · 24/24 | Cấp 1 · 674 / 274 / 161 · 24/24 | Cấp 1 · 674 / 274 / 161 · 24/24 | 113,03 s |
| Glacieris | Cấp 5 · 846 / 149 / 146 · 24/24 | Cấp 3 · 858 / 346 / 172 · 24/24 | Cấp 3 · 858 / 346 / 172 · 24/24 | 80,85 s |
| Voltaris | Cấp 14 · 1.278 / 235 / 182 · 23/24 | Cấp 5 · 1.041 / 416 / 184 · 24/24 | Cấp 3 · 858 / 346 / 172 · 24/24 | 124,38 s |
| Zephyra | Cấp 18 · 1.470 / 273 / 198 · 24/24 | Cấp 6 · 1.127 / 450 / 189 · 24/24 | Cấp 4 · 949 / 380 / 178 · 24/24 | 147,6 s |
| Terranos | Cấp 36 · 2.334 / 444 / 270 · 24/24 | Cấp 8 · 1.310 / 520 / 201 · 24/24 | Cấp 7 · 1.224 / 486 / 195 · 24/24 | 152,75 s |
| Solaris | Cấp 48 · 2.910 / 558 / 318 · 23/24 | Cấp 10 · 1.499 / 592 / 212 · 24/24 | Cấp 12 · 1.682 / 664 / 224 · 24/24 | 161,65 s |
| Umbrax | Cấp 71 · 4.014 / 776 / 410 · 23/24 | Cấp 22 · 2.593 / 1.015 / 281 · 23/24 | Cấp 20 · 2.410 / 945 / 270 · 24/24 | 94,5 s |
| Chaos Prime | Chưa đạt đến cấp 100 | Cấp 51 · 5.234 / 2.035 / 448 · 22/24 | Cấp 55 · 5.600 / 2.177 / 471 · 24/24 | 72,4 s |

Voltaris cho thấy khác biệt của trang bị ngay ở cấp 7. Đồ đầu và 14 INT + 7 VIT đạt 1.138 HP, 217 Pháp Lực, thắng 1/12. Đổi sang bốn món Lam +0 cùng cấp, giữ cách phân điểm, đạt 1.224 HP và 486 Pháp Lực, thắng 12/12 trong trung vị 92,28 s. Các build có cổ vật, dòng phụ và thưởng bộ khác nhau. Ở đầu tuyến, Auto Hỏa cấp 1 tháo cả bốn món vẫn hạ được Aetherion trong 12/12 lượt, với trung vị 52,95 giây.

Chaos Prime có 2.650.000 HP và Cuồng Nộ ở giây 26. Sàn trước Cuồng Nộ khoảng **101.924 DPS rút trực tiếp từ Boss**. Với đồ đầu cấp 13, kịch bản đánh kèm né theo cảnh báo sống đến hết 180 giây cả 12 lượt và để Boss còn trung vị **82,45% HP**. Với đồ Lam cấp 64, Auto ưu tiên phản ứng thắng **10/12** trong trung vị **51,6 s**. Cùng build, Auto Sinh Tồn thắng **12/12** trong **66,95 s**, và điều khiển đánh kèm né theo cảnh báo thắng **12/12** trong **42,30 s**, trung vị sát thương nhận bằng 0 ở cả hai. Ở cấp 51, Lam Auto phản ứng thắng 11/12 ở mỗi bộ seed. Cấp 64 có Pháp Lực cao hơn và thời gian thắng ngắn hơn, đồng thời có hai lượt thua trong bộ 12 seed chung. Vì vậy, ngưỡng thấp nhất đạt chuẩn có thể đi kèm các cấp cao hơn hụt chuẩn. [Điều khiển Auto](../src/sim/combatSim.ts#L2217)

## 4. Hầm Ngục, Tháp và Thủ Hộ Giác Tỉnh

Các ô Hầm Ngục ghi **cấp · số lượt thắng / 24 · trung vị thời gian**. Chỉ số tại các cấp xuất hiện trong bảng là **cấp 1 có 674 HP, 274 Pháp Lực, 161 Mana**, **cấp 3 có 858 HP, 346 Pháp Lực, 172 Mana**. Các lượt bắt đầu tại tầng vào của vùng.

| Vùng theo Boss | Normal | Hard | Nightmare |
| --- | --- | --- | --- |
| Aetherion | Cấp 1 · 24/24 · 26,3 s | Cấp 1 · 24/24 · 27,8 s | Cấp 1 · 24/24 · 30,2 s |
| Sylvanus | Cấp 1 · 23/24 · 27,65 s | Cấp 1 · 24/24 · 29,15 s | Cấp 1 · 24/24 · 31,07 s |
| Ignis | Cấp 1 · 24/24 · 31,13 s | Cấp 1 · 24/24 · 31,8 s | Cấp 1 · 24/24 · 34,53 s |
| Leviatha | Cấp 1 · 24/24 · 35,52 s | Cấp 1 · 24/24 · 39,38 s | Cấp 1 · 24/24 · 42,7 s |
| Glacieris | Cấp 1 · 24/24 · 35,77 s | Cấp 1 · 24/24 · 37,9 s | Cấp 1 · 24/24 · 41,35 s |
| Voltaris | Cấp 1 · 24/24 · 42,17 s | Cấp 1 · 24/24 · 49,22 s | Cấp 1 · 23/24 · 67,7 s |
| Zephyra | Cấp 1 · 24/24 · 49,88 s | Cấp 1 · 23/24 · 58,6 s | Cấp 3 · 24/24 · 52,58 s |
| Terranos | Cấp 1 · 24/24 · 58,08 s | Cấp 3 · 24/24 · 55,25 s | Cấp 3 · 24/24 · 63,78 s |
| Solaris | Cấp 3 · 24/24 · 56,05 s | Cấp 3 · 24/24 · 66,3 s | Cấp 3 · 24/24 · 85,63 s |
| Umbrax | Cấp 3 · 24/24 · 65,47 s | Cấp 3 · 24/24 · 80,2 s | Cấp 3 · 24/24 · 105,33 s |
| Chaos Prime | Cấp 3 · 24/24 · 83,03 s | Cấp 3 · 24/24 · 103,72 s | Cấp 3 · 24/24 · 146,05 s |

So với Normal, Nightmare có **+90,9% HP**, **+57,1% sát thương gốc mỗi đòn**, khoảng cách đòn **−20%**, và **+18% EXP**. Ở Khởi Nguyên, save Hỏa với đồ đầu thắng **12/12** ở cả ba mức. Trung vị thời gian tăng từ **31,38 lên 34,88 giây (+11,2%)** và sát thương nhận trung vị tăng từ **33 lên 80**. Các lượt này cho cập nhật cấp trực tiếp. [Hệ số Hầm Ngục](../src/sim/dungeonMap.ts#L41) · [Cập nhật chỉ số giữa trận](../src/sim/combatSim.ts#L850)

| Tầng Tháp | Cấp thấp nhất | HP / Pháp Lực / Mana | Thắng | Trung vị |
| --- | --- | --- | --- | --- |
| 1 | 1 | 674 / 274 / 161 | 24/24 | 29,77 s |
| 2 | 1 | 674 / 274 / 161 | 24/24 | 30,57 s |
| 3 | 1 | 674 / 274 / 161 | 24/24 | 31,25 s |
| 4 | 1 | 674 / 274 / 161 | 24/24 | 34 s |
| 5 | 1 | 674 / 274 / 161 | 24/24 | 33,58 s |
| 6 | 1 | 674 / 274 / 161 | 24/24 | 39,9 s |
| 7 | 1 | 674 / 274 / 161 | 24/24 | 46,2 s |
| 8 | 1 | 674 / 274 / 161 | 24/24 | 47,78 s |
| 9 | 1 | 674 / 274 / 161 | 23/24 | 59,45 s |
| 10 | 1 | 674 / 274 / 161 | 24/24 | 66,5 s |
| 11 | 1 | 674 / 274 / 161 | 24/24 | 74,2 s |
| 12 | 1 | 674 / 274 / 161 | 24/24 | 76,03 s |
| 13 | 1 | 674 / 274 / 161 | 24/24 | 77,18 s |
| 14 | 2 | 766 / 310 / 166 | 23/24 | 91,9 s |
| 15 | 3 | 858 / 346 / 172 | 24/24 | 78,03 s |
| 20 | 3 | 858 / 346 / 172 | 24/24 | 113,3 s |
| 30 | 6 | 1.127 / 450 / 189 | 24/24 | 159,93 s |
| 50 | 19 | 2.318 / 909 / 264 | 23/24 | 161,3 s |

Các tầng được chạy riêng, với cấu hình cơ sở và bộ Lam. Lượt leo liên tục còn có EXP giữa trận, đồ nhặt được, hồi phục qua tầng và lựa chọn nhánh. Game có thể mở Thủ Hộ Giác Tỉnh khi đạt cấp 50 hoặc Tháp tầng 15 và dùng một chìa để vào trận. [Điều kiện Thủ Hộ](../src/content/endgame.ts#L462) · [Luồng tiêu chìa](../src/App.tsx#L1332)

| Thủ Hộ Giác Tỉnh | HP Boss | Cuồng Nộ | DPS trước Cuồng Nộ | Lam Auto | Lam đứng đánh |
| --- | --- | --- | --- | --- | --- |
| Ignis Giác Tỉnh | 1.600.000 | 46 s | 34.783 | Cấp 22 · 2.593 / 1.015 / 281 · 24/24 | Cấp 16 · 2.043 / 803 / 247 · 23/24 |
| Voltaris Giác Tỉnh | 2.050.000 | 43 s | 47.675 | Cấp 25 · 2.862 / 1.120 / 298 · 23/24 | Cấp 24 · 2.776 / 1.085 / 293 · 24/24 |
| Chaos Prime Tuyệt Đối | 2.900.000 | 36 s | 80.556 | Cấp 73 · 7.244 / 2.813 / 574 · 24/24 | Cấp 63 · 6.333 / 2.460 / 517 · 23/24 |

## 5. Nhận xét cân bằng

1. **EXP nhanh ở đoạn mở màn.** Có thể mở ô phép thứ ba sau hai Boss hoặc qua ít lượt Tháp, và một lượt Thám Hiểm 8 giờ đủ cấp 5. Từ đó, giá trị thực của thêm vài cấp phụ thuộc nhiều vào ô phép, bộ đồ và điểm đã phân. Tổng EXP tuyến chính chỉ bằng **3,77%** EXP cần để đạt cấp 64 từ đầu. Hiển thị thêm mốc Pháp Lực, HP hoặc sức mạnh dự kiến theo build sẽ giải thích chênh lệch này tốt hơn một con số cấp đề xuất.
2. **Độ khó phân bố lệch giữa hoạt động.** Đấu Trường tạo yêu cầu đổi build từ giữa tuyến, trong khi bộ Lam cấp thấp đã qua được nhiều tầng Tháp và nhiều Hầm Ngục. Kiểm tra lại từng mức Hầm Ngục bằng tỉ lệ qua tầng, thời gian, sát thương phải chịu và tỉ lệ nhận đồ. Hiện ở Khởi Nguyên, mức Nightmare cho thêm EXP và kéo thời gian thêm 3,50 giây trong mẫu save mới.
3. **Đường lên sức mạnh phụ thuộc cách người chơi gặp được đồ.** Thưởng bộ 4 món và INT khiến các lớp sát thương nhân với nhau. Vùng trước Voltaris nên cho thấy người chơi có thể kiếm đủ sát thương bằng ít nhất hai đường, chẳng hạn bộ trang bị phù hợp hoặc phép khắc hệ kết hợp phân điểm. Mẫu kiểm tra này mới cố định một bộ Lam và tải phép Hỏa, nên chỉ định lượng được đường đó.
4. **Né đòn và DPS là hai yêu cầu riêng ở Boss cuối.** Dùng trung vị thời gian để đo khả năng gây sát thương, cùng tỉ lệ chết vì xung Cuồng Nộ và phần HP Boss còn lại để đo áp lực sống sót. Chaos Prime có thể gây hơn 3.500 sát thương gốc mỗi xung ở pha cuối. Chỉ tăng HP Boss sẽ kéo dài khoảng thời gian phải né, còn tăng sát thương mỗi xung sẽ làm chi phí của một lần né hụt lớn hơn.

## 6. Tách tác động của cấp nhân vật và trang bị

### Cùng tải phép, thay một trục mỗi lần

Bảng đo DPS trong 30 giây trên Bù Nhìn 400 giáp. Giữ ba phép Hỏa/Thủy/Băng, Linh Thú 1, Thông Thạo 1, điểm chưa phân và bộ Lam Thánh Điện +0. Dùng cùng seed sinh đồ tạo cùng loại dòng phụ cho mỗi cấp đồ. Thay cấp nhân vật vẫn kích hoạt tăng trưởng Tam Nguyên và chỉ số hồi Mana của cấp đó. [Phép đo](../scripts/audit-progression.ts#L346) · [Bù Nhìn](../src/sim/trainingDummy.ts)

| Cấp nhân vật | Đồ cấp 1 | Đồ cấp 5 | Đồ cấp 10 | Đồ cấp 20 | Đồ cấp 40 | Đồ cấp 64 |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 3 | 910 | 1.067 | 1.264 | 1.652 | 2.425 | 3.361 |
| 10 | 1.611 | 1.834 | 2.113 | 2.665 | 3.763 | 5.096 |
| 20 | 2.499 | 2.768 | 3.108 | 3.775 | 5.105 | 6.715 |
| 40 | 3.582 | 3.857 | 4.191 | 4.859 | 6.190 | 7.804 |
| 64 | 4.886 | 5.160 | 5.495 | 6.162 | 7.493 | 9.107 |

- Giữ đồ cấp 10, lên cấp nhân vật **10 → 40** tăng DPS **98,3%** và HP **1.219 → 2.659**. Lên tiếp **40 → 64** tăng DPS **31,1%**. Mỗi cấp cộng lượng chỉ số nền cố định, nên mức tăng theo phần trăm giảm khi chỉ số đã lớn.
- Giữ nhân vật cấp 10, nâng cả bộ **cấp đồ 10 → 40** tăng DPS **78,1%** và HP **1.219 → 1.671**. Cấp 10 mặc đồ 40 đạt **3.763 DPS**, gần bằng cấp 20 mặc đồ 20 (**3.775 DPS**). Cấu hình cấp 20 có thêm **179 HP**.
- Trượng sinh tự động có lực nền `30 + 3 × cấp đồ`. Lực trượng Lam +0 ở cấp đồ 10/20/40 lần lượt là **73/110/183**. Trượng Lam cấp 10 có 73 lực, cao hơn **71 lực** của trượng Thần Thoại cấp 1. So sánh này chỉ xét lực hiệu dụng của trượng. [Công thức sinh đồ](../src/sim/crafting.ts#L196) · [Độ hiếm](../src/content/equipment.ts#L61)

| Độ hiếm cùng cấp đồ 10 | Lực trượng +0 | HP cả bộ ở cấp 10 | DPS Bù Nhìn cả bộ |
| --- | ---: | ---: | ---: |
| Thường | 60 | 1.162 | 1.637 |
| Lam | 73 | 1.219 | 2.113 |
| Tím | 89 | 1.545 | 2.158 |
| Huyền Thoại | 107 | 1.354 | 4.178 |
| Thần Thoại | 129 | 2.715 | 6.502 |

Các bộ dùng đồ sinh ra với cùng seed. Dòng phụ thay đổi theo độ hiếm và đồ Thần Thoại có nội tại riêng. Bộ Tím trong mẫu tăng **2,1% DPS** và **26,7% HP** so với Lam. Khoảng cách theo độ hiếm có thể dồn vào phòng thủ, sát thương hoặc nội tại tùy món. [Tạo dòng phụ và nội tại](../src/sim/crafting.ts#L160)

### Cấp thấp vượt được đến đâu?

Hạ Trùm Hầm Ngục mở vùng kế tiếp qua `floorCleared`. Khi vùng mở, giao diện cho vào cả Hầm Ngục lẫn Đấu Trường của vùng. Chuỗi **11 Hầm Ngục Normal** được mô phỏng từ save mới, cập nhật EXP và cấp trực tiếp, giữ đồ khởi đầu, Thông Thạo 1 và dùng Auto. Cả 12 lượt đến được Vực Thẳm Hỗn Nguyên với cấp vào trung vị là **7**, dù vùng đề xuất cấp 64. Không phân điểm thì qua Hầm Ngục cuối **11/12** trong trung vị **132,40 giây**. Chia `2 INT + 1 VIT` mỗi cấp giữa các trận thì qua **12/12** trong **103,53 giây**, với **1.138 HP và 217 Pháp Lực** lúc vào. Đổi sang Nightmare ở đúng lượt vào vùng cuối, build có phân điểm qua **5/12** trong trung vị **178,70 giây**. Các lượt còn lại chạm giới hạn 180 giây. [Điều kiện mở vùng](../src/App.tsx#L528) · [Cập nhật vùng mở](../src/App.tsx#L581) · [Màn hình chọn vùng](../src/ui/panels/WorldAndIdlePanels.tsx#L446)

| Màn | Cấp / đồ | Điều khiển | Thắng | Trung vị |
| --- | --- | --- | ---: | ---: |
| Voltaris Đấu Trường, đề xuất cấp 30 | Cấp 7, Lam cấp đồ 1, đã phân điểm | Auto phản ứng | 12/12 | 106,65 s |
| Umbrax Đấu Trường, đề xuất cấp 56 | Cấp 11, Lam cấp đồ 11 | Auto phản ứng | 2/12 | 178,15 s |
| Umbrax Đấu Trường | Cấp 11, Lam cấp đồ 30 | Auto phản ứng | 11/12 | 141,45 s |
| Chaos Prime Đấu Trường, đề xuất cấp 64 | Cấp 13, Lam cấp đồ 13 | Auto phản ứng | 0/12 | — |
| Chaos Prime Đấu Trường | Cấp 13, Lam cấp đồ 13 | Đánh và né theo cảnh báo, tối đa 360 s | 12/12 | 268,33 s |
| Chaos Prime Đấu Trường | Cấp 13, Lam cấp đồ 40 | Đánh và né theo cảnh báo, tối đa 360 s | 12/12 | 169,07 s |
| Chaos Prime Đấu Trường | Cấp 51, Lam cấp đồ 51 | Đánh và né theo cảnh báo, tối đa 360 s | 12/12 | 53,30 s |
| Tháp tầng 15 | Cấp 8, đồ khởi đầu, chưa phân điểm | Auto phản ứng | 12/12 | 133,85 s |
| Tháp tầng 50 | Cấp 13, Lam cấp đồ 13 | Auto phản ứng | 0/12 | — |
| Tháp tầng 50 | Cấp 19, Lam cấp đồ 19 | Auto phản ứng | 12/12 | 158,35 s |

Các trận trong bảng bắt đầu riêng và giữ cấp cố định. Tháp tầng 50 cần **ít nhất cấp 19** khi leo lần lượt từ tầng 1 trong cấu hình cơ sở, tính riêng **151.136 EXP** bắt buộc từ trùm 49 tầng trước. EXP quái, Tinh Anh và sự kiện có thể đẩy cấp lúc vào cao hơn. Mẫu Vực Thẳm Hỗn Nguyên cấp 3 trong bảng ngưỡng trước là trận dựng riêng. [EXP Tháp và Hầm Ngục](../src/sim/dungeonMap.ts#L740)

Luồng mặc đồ kiểm tra món có trong túi và đúng ô trang bị. Cấp đồ cao hơn nhân vật vẫn mặc được nếu đã kiếm được món đó. Đồ rơi dưới hầm dùng cơ sở `max(cấp nhân vật, 2 × tầng)` cộng 0–1, hoặc 0–2 từ Trùm Tầng. Cấu hình bốn món Lam cùng bộ cấp đồ 30/40 là thử nghiệm độ nhạy. Thời gian và xác suất kiếm đủ bộ chưa được đo. [Mặc trang bị](../src/App.tsx#L2928) · [Cấp đồ rơi](../src/sim/dungeonMap.ts#L862)

**Nhận xét.** Phân hóa sức mạnh đã hiện rõ ở DPS và thời gian hạ Boss. Cấp 51 hạ Chaos Prime nhanh khoảng **5 lần** cấp 13 khi cùng kiểu đánh và né. Phân hóa về **quyền vào vùng và khả năng thắng** lỏng hơn, vì Hầm Ngục mở đường sang vùng tiếp theo và một người né tốt có thể kéo dài trận. Nếu mục tiêu là giữ cho từng vùng có một mốc sức mạnh rõ ràng, nên cân nhịp mở vùng của Hầm Ngục và độ khó Hầm Ngục trước khi tăng hệ số cấp hay trang bị toàn game. [Lệnh tái lập](../scripts/audit-progression.ts#L346)

## 7. Điều chỉnh Hầm Ngục, mốc phép và trang bị

**Mở vùng.** Vùng kế tiếp mở khi hạ Boss Đấu Trường hoặc Trùm Hầm Ngục của vùng đang mở ở một trong ba độ khó. Tháp và Khe Nứt ghi tiến trình của hoạt động. Bản đồ hiện cấp đề xuất cho Đấu Trường và từng mức Hầm Ngục. Hầm Ngục cuối đề xuất cấp **28 / 31 / 34** cho Normal, Hard và Nightmare. Các mốc này dùng để chuẩn bị build. [Mở vùng và cấp đề xuất](../src/content/areas.ts)

**Hầm Ngục.** HP, sát thương gốc và EXP tăng theo vùng. HP Trùm Hầm Ngục Normal ở Vực Thẳm Hỗn Nguyên tăng từ **129.360 lên 420.420**. So với Normal cùng vùng và tầng, Nightmare có **+122,7% HP**, **+76,2% sát thương gốc mỗi đòn**, khoảng cách giữa đòn **−25%** và **+40% EXP**. [Đường cong và độ khó](../src/sim/dungeonMap.ts)

| Kịch bản vùng cuối | Trước | Sau |
| --- | --- | --- |
| Từ save mới, chỉ đi Hầm Ngục Normal, giữ đồ đầu và phân 2 INT + 1 VIT mỗi cấp giữa các trận | 12/12 thắng, trung vị 103,53 s | 1/12 tới được vùng cuối và hết 180 s. Hai biến thể giữ đồ đầu đều có 0/12 lượt hoàn tất tuyến |
| Nightmare, cấp 3, bộ Lam cấp đồ 3 | 12/12 thắng, trung vị 148 s | 0/12, gồm 6 hết HP và 6 hết thời gian |

Trong 33 tổ hợp vùng và độ khó, Auto thắng **12/12 mỗi tổ hợp** khi dùng cấp đề xuất, bốn món Lam Thánh Điện +0 cùng cấp và phân điểm như trên. Riêng Khởi Nguyên Normal dùng save mới. Ở vùng cuối, trung vị là **49,92 s Normal**, **59,47 s Hard** và **67,82 s Nightmare**. Đây là đối chứng theo mức chuẩn bị được hiển thị, với ba build ở cấp khác nhau.

**Mốc phép.** Cấp 6 và cấp 10 mở mỗi mốc một lượt học miễn phí trong Thư Viện. Cấp 6 chọn làm chậm diện rộng, hộ thuẫn hoặc hồi máu và Mana. Cấp 10 chọn sát thương kèm hồi máu, khống chế và phá Định Lực hoặc dựng vùng phòng thủ. Phép đã chọn được gắn vào ô 4 hoặc 5 của bộ phép đang dùng và được ghi vào save. Người chơi vẫn đổi phép ở ô đó và học các lựa chọn còn lại theo chi phí thường. [Danh mục lựa chọn](../src/content/progressionUpgrades.ts) · [Quy tắc nhận](../src/sim/progression.ts)

**Trang bị.** Khi chọn món thay thế, tủ đồ mặc định xếp Pháp Trượng theo Pháp Lực, Pháp Bào theo HP, Nhẫn Ấn theo sát thương phản ứng và Linh Hạch theo hồi Mana. Bộ lọc dùng chênh lệch chỉ số nhân vật sau khi mặc, gồm cả thưởng bộ. Mỗi **100 Lực hiệu dụng** trên Linh Hạch cho **35 Mana tối đa và 1,2 Mana/giây**. Phần Pháp Lực từ Lực của Hạch chuyển từ **55% xuống 45%**. [Vai trò từng ô](../src/sim/equipmentLoadout.ts) · [Công thức chỉ số](../src/sim/characterStats.ts)

Kiểm tra sau thay đổi dùng `node --import tsx scripts/audit-progression.ts --level-gear-gap`, `npm run lint`, `npm run build` với đầu ra tạm, và bộ hồi quy **139/139 đạt**. Chromium xác nhận hai mốc phép lưu qua tải lại, bộ lọc hồi Mana chọn được Hạch có Lực thấp hơn nhưng chỉ số phù hợp cao hơn, và một lượt Hầm Ngục Normal mở Rừng Sinh Mệnh trong bản lưu. Các tỉ lệ chiến đấu là kết quả của mô phỏng theo seed cố định.

## 8. Cấp học phép và điều kiện tăng sức mạnh

Ngưỡng dưới đây áp dụng khi học qua Thư Viện và vẫn tính chi phí Tinh Hoa, Cổ Thư hoặc Tinh Thể của từng phép. Phép đã học trong save cũ vẫn dùng được. Hai mốc cấp 6 và 10 cho chọn sớm một phép miễn phí trong danh sách của từng mốc. Chẳng hạn, Suối Nguồn Thanh Lưu học thường ở cấp 12 và có thể chọn ở cấp 6. [Danh mục phép](../src/content/spells.ts) · [Điều kiện học](../src/sim/talentTree.ts#L435) · [Lựa chọn theo mốc](../src/content/progressionUpgrades.ts#L10)

| Hệ | Sơ Cấp | Trung Cấp | Hai phép chiến thuật | Thượng Cấp |
| --- | ---: | ---: | ---: | ---: |
| Hỏa | 1 | 8 | 10, 12 | 25 |
| Thủy | 1 | 10 | 12, 14 | 28 |
| Băng | 1 | 12 | 14, 16 | 31 |
| Lôi | 1 | 16 | 16, 18 | 34 |
| Phong | 1 | 14 | 18, 20 | 32 |
| Thổ | 5 | 20 | 20, 22 | 38 |
| Thảo | 5 | 18 | 22, 24 | 36 |
| Quang | 9 | 24 | 24, 26 | 42 |
| Ám | 9 | 26 | 26, 28 | 45 |

Số phép đạt điều kiện cấp học thường giảm từ **36 xuống 12 ở cấp 10** và từ **45 xuống 24 ở cấp 18**. Cấp 28 có **38/45**, và cấp 45 có **45/45**. Các số này tính theo danh mục, trước điều kiện tài nguyên và lượt chọn miễn phí.

| Hệ thống | Điều kiện cấp và giới hạn |
| --- | --- |
| Nhân vật và thuộc tính | Nhân vật tối đa cấp 100. Có 3 điểm thuộc tính ngay cấp 1, thêm 3 điểm mỗi cấp. [EXP và điểm](../src/sim/characterStats.ts#L211) |
| Ô phép và Cổ Ngữ Hỗ Trợ | Hai ô từ cấp 1, thêm ô ở cấp 3, 6, 10. Cổ Ngữ Hỗ Trợ chỉ gắn vào ô đã mở. [Mốc ô phép](../src/sim/characterStats.ts#L56) · [Gắn Cổ Ngữ Hỗ Trợ](../src/sim/progression.ts#L112) |
| Thăng Hoa và Tam Nguyên | Thăng Hoa mở ở cấp 15. Phần sát thương cộng thêm của Tam Nguyên đạt đủ hệ số ở cấp 15. [Thăng Hoa](../src/content/progressionUpgrades.ts#L8) · [Tam Nguyên](../src/sim/damageResolver.ts#L28) |
| Thiên Phú | Có 4 điểm ở cấp 1. Từng nút kiểm tra điểm còn lại, nút trước, số điểm đã bỏ vào nhánh và vật phẩm khi cần. [Điểm và kỹ năng](../src/sim/talentTree.ts#L195) |
| Thông Thạo và Tiến Hóa | Thông Thạo tối đa bậc 20, áp dụng với phép đã học. Tiến Hóa mở khi chính phép đó đạt Thông Thạo 3. [Thông Thạo](../src/App.tsx#L2014) · [Tiến Hóa](../src/sim/progression.ts#L137) |
| Tinh Linh | Có từ cấp nhân vật 1, nâng bằng Tinh Hoa và Tinh Thể. Tối đa cấp Tinh Linh 10. [Nâng Tinh Linh](../src/sim/progression.ts#L154) |
| Lò Rèn và trang bị | Cường hóa tối đa +15. Mặc đồ dựa vào món trong túi và ô trang bị. Khảm và tôi luyện phụ thuộc độ hiếm, ô khảm, lượt tôi luyện và nguyên liệu. [Cường hóa và điều kiện món](../src/sim/crafting.ts) · [Mặc đồ](../src/App.tsx#L2911) |
| Tab Cổ Ngữ Lò Rèn | Hiện từ cấp 5 hoặc khi có đồ Tím trở lên hay Cổ Ngữ trong túi. Save mới có sẵn Cổ Ngữ, nên thỏa điều kiện ngay cấp 1. [Điều kiện hiện tính năng](../src/sim/uiViewModels.ts#L153) · [Đồ khởi đầu](../src/persistence/saveManager.ts#L157) |
| Cổ Vật và Khía Cạnh | Cổ Vật mở hoặc nâng được từ cấp 1 khi đủ Tinh Hoa. Khía Cạnh có thể chọn từ cấp 1. [Cổ Vật](../src/App.tsx#L2925) · [Khía Cạnh](../src/App.tsx#L2115) |
| Nguồn trang bị cuối game | Ấn Ký từ Tháp tầng 5. Khe Nứt từ cấp 10 hoặc Tháp tầng 5. Thủ Hộ Giác Tỉnh từ cấp 50 hoặc Tháp tầng 15, và cần 1 Chìa Khóa mỗi lượt. [Mốc hoạt động](../src/sim/uiViewModels.ts#L153) · [Chìa Khóa](../src/App.tsx#L1325) |

Lint, build và bộ hồi quy **141/141 đạt**, gồm kiểm tra hai phía của ngưỡng cấp học, phép đã học trên save cũ và lượt chọn miễn phí. Chromium xác nhận Thư Viện chặn phép ở cấp chưa đủ, nhận phép sớm tại mốc 6 và lưu thành công phép học thường ở đúng cấp 8.

## Kiểm chứng đường cơ sở

- `node --import tsx scripts/audit-progression.ts --clear-thresholds` xuất số liệu từng cấu hình và số thắng tại cấp ngay bên dưới. `node --import tsx scripts/audit-progression.ts --arena-balance` tái lập tuyến chính, các mức khó Khởi Nguyên và đối chứng điều khiển. `node --import tsx scripts/audit-build-balance.ts` tái lập đo Bù Nhìn.
- `node --import tsx scripts/audit-progression.ts --level-gear-gap` tái lập ma trận cấp và trang bị, 61 cấu hình đấu, và hai tuyến Hầm Ngục từ save mới.
- `npm run lint`, `npm run build` với thư mục đầu ra tạm và `node --import tsx --test src/tests/*.test.ts src/sim/*.test.ts` đều đạt, **136/136 test**.
- Mô phỏng dùng một bộ dòng phụ cố định. Kết quả chưa đo tỷ lệ thắng của người chơi, số giờ kiếm đủ bộ Lam, Survival hoặc Khe Nứt có biến thể. Mốc 180 giây có thể làm tăng ngưỡng đo ở những trận kéo dài.
