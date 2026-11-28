# Tiến triển nhân vật, trang bị và chiêu thức trong Elemental Saga

Ngày 28/11/2026. Phạm vi là Pháp Sư Khởi Nguyên với ba hướng khởi đầu Hỏa, Thủy và Lôi. Các bảng ghi kết quả ở mốc đo trước khi commit `71b3695` bỏ hệ số cấp đồ lặp. Dữ liệu gồm save mô phỏng, số liệu chiến đấu và công thức tại thời điểm đo. [Công thức trang bị hiện hành](../Elemental_Saga_MD_v1.1/Elemental_Saga_MD_v1.1/33-vu-khi-va-trang-bi.md) · [Tạo nhân vật](../src/persistence/saveManager.ts#L34)

## Kết luận

1. **Cấp 3 là bước nhảy sức mạnh đầu tiên.** Cùng một Pháp Sư Hỏa cấp 3, thêm Băng Thương vào ô thứ ba làm DPS trên Bù Nhìn thường tăng **2,36 lần**. Pháp Lực từ cấp 1 lên cấp 3 chỉ tăng từ **111 lên 130** với đồ khởi đầu. Ô thứ ba mở được phản ứng Tam Nguyên, giúp giải thích bước nhảy lớn hơn mức tăng chỉ số theo cấp.
2. **Cấp đồ là nguồn tăng sức mạnh lớn nhất trong phép đo.** Pháp Trượng Lam +0 ở cấp đồ 10, 40, 64 có lực hiệu dụng **165, 1.182, 2.660**. Cấp đồ đi vào cả lực nền lẫn hệ số nhân. Bốn món Lam cùng cấp nhân vật, đủ bộ Thánh Điện, cho DPS gấp **4,31 lần** đồ khởi đầu ở cấp 10 và **15,61 lần** ở cấp 64, khi điểm thuộc tính đều để trống.
3. **Khó hay dễ phụ thuộc mạnh vào cách né và cấp đồ.** Ở Chaos Prime, cấu hình cấp 64 với bốn món Lam +0 và ba phép cơ bản vẫn thắng cả 12 lượt đo. Cùng bộ đồ, bỏ thử một hệ số nhân cấp đồ giảm mạnh DPS trên bù nhìn nhưng trận Boss chỉ dài thêm vài giây. Cần đo cả thời gian, tỉ lệ thắng, sát thương nhận và cơ chế thực sự phải xử lý để cân bằng trận.

## 1. Nhân vật phát triển qua những mốc nào?

Mỗi cấp cộng **48 HP**, **9,5 Pháp Lực nền**, **4 Mana tối đa** và **0,18 Mana/giây**. EXP cấp kế tiếp là `round(250 × cấp^1,38 + 150 × cấp)`. Điểm thuộc tính tích lũy bằng `3 × cấp`, điểm thiên phú bằng `floor(1,2 × cấp) + 3`. Bảng giữ đồ Hỏa ban đầu, để nguyên điểm và Thông Thạo 1. [Công thức nhân vật](../src/sim/characterStats.ts#L211)

| Cấp | EXP tích lũy | EXP cấp kế | HP | Pháp Lực | Mana / hồi mỗi giây | Điểm thuộc tính / thiên phú | Ô phép và mốc |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 1 | 0 | 400 | 654 | 111 | 130 / 14,0 | 3 / 4 | 2 ô, học sẵn 3 phép |
| 2 | 400 | 951 | 702 | 121 | 134 / 14,2 | 6 / 5 | Có thể học các phép chiến thuật đầu tiên |
| 3 | 1.351 | 1.589 | 750 | 130 | 138 / 14,4 | 9 / 6 | Ô 3, đủ cho ba hệ |
| 5 | 5.233 | 3.054 | 846 | 149 | 146 / 14,7 | 15 / 9 | Cấp đề xuất Rừng Sinh Mệnh |
| 6 | 8.287 | 3.863 | 894 | 159 | 150 / 14,9 | 18 / 10 | Ô 4 |
| 10 | 29.010 | 7.497 | 1.086 | 197 | 166 / 15,6 | 30 / 15 | Ô 5, đạt điều kiện cấp của Khe Nứt |
| 15 | 76.715 | 12.744 | 1.326 | 244 | 186 / 16,5 | 45 / 21 | Thăng Hoa |
| 30 | 395.971 | 31.813 | 2.046 | 387 | 246 / 19,2 | 90 / 39 | Cấp đề xuất Lôi Đình |
| 50 | 1.317.445 | 62.774 | 3.006 | 577 | 326 / 22,8 | 150 / 63 | Đạt điều kiện cấp của Thủ Hộ Giác Tỉnh |
| 64 | 2.353.319 | 87.308 | 3.678 | 710 | 382 / 25,3 | 192 / 79 | Cấp đề xuất Vực Thẳm Hỗn Nguyên |
| 100 | 6.715.267 | — | 5.406 | 1.052 | 526 / 31,8 | 300 / 123 | Trần cấp |

| Mỗi điểm | Tác dụng trước các hệ số và trần |
| --- | --- |
| INT | +3,5 Pháp Lực và +1 điểm % sát thương cho mọi hệ |
| VIT | +28 HP và +1,2 điểm % sức mạnh hộ thuẫn |
| WIS | +6 Mana, +0,3 Mana/giây và +1,2 điểm % sát thương phản ứng |
| AGI | +0,5 điểm % chí mạng, +0,8 điểm % tốc niệm, +0,4 điểm % giảm hồi chiêu và +0,6 điểm % tốc chạy |

INT đi vào hai thừa số sát thương. Ví dụ ở cấp 10, phân **20 INT + 10 VIT** với đồ Hỏa ban đầu đưa **197 → 267 Pháp Lực**, **+18% → +38% sát thương Hỏa** và **1.086 → 1.366 HP**. Hệ số kết hợp của hai lớp Pháp Lực và sát thương hệ trên Hỏa Cầu tăng **49,0%**. Các trần ngoài trận gồm **92%** chí mạng, **×4,2** sát thương chí mạng, **×2,5** tốc niệm, **48%** giảm hồi chiêu, **45%** giảm tiêu hao và **35%** tốc chạy từ AGI. [Tính chỉ số](../src/sim/characterStats.ts#L243) · [Công thức sát thương](../src/sim/damageResolver.ts#L43)

### Ba hướng khởi đầu

Cả ba có **654 HP, 111 Pháp Lực, 130 Mana và 12% chí mạng** ở cấp 1. Bù Nhìn đo 30 giây bằng `reaction_first`, seed mặc định của game, dùng phép trong ô mở và Linh Thú cấp 1. Bù Nhìn Thiết Giáp có 400 giáp. DPS bao gồm Tuyệt Kỹ và các hiệu ứng do sim xử lý. Đây là mẫu cố định để so tải phép, DPS trong trận thật phụ thuộc Boss và cơ chế. [Bù Nhìn](../src/sim/trainingDummy.ts) · [Cấu hình mục tiêu](../src/sim/combatSim.ts#L495)

| Hướng | Hai phép ban đầu | Hồi Mana/giây ở cấp 1 | Thưởng phản ứng | Hệ số chí mạng | DPS thường cấp 1 → 3 | DPS thiết giáp cấp 1 → 3 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Hỏa | Hỏa Cầu, Thủy Tiễn | 14,0 | +36,2% | ×1,92 | 1.152 → 3.033 | 215 → 660 |
| Thủy | Thủy Tiễn, Băng Thương | 14,0 | +42,2% | ×1,60 | 815 → 2.265 | 157 → 447 |
| Lôi | Lôi Tiễn Liên Kích, Phong Nhẫn | 9,5 | +60,2% | ×1,92 | 1.158 → 2.677 | 256 → 515 |

Ở cấp 1, hướng Thủy có thêm **10% giảm hồi chiêu** và **×1,15 sức mạnh hộ thuẫn**. Hướng Lôi tiêu **16,8 Mana/giây** trên Bù Nhìn thường trong 30 giây đầu. Thanh Mana đầy ban đầu, hồi từ đấu trường và các nguồn hoàn Mana giúp duy trì nhịp trong phép đo này. Tỉ trọng sát thương được sim ghi vào nhóm `reaction` lần lượt là **53,4% Hỏa, 49,8% Thủy, 63,7% Lôi**. Tỉ trọng này tính theo phân loại của mô phỏng. Tuyệt Kỹ được ghi vào sát thương trực tiếp, kể cả khi công thức dùng phản ứng để nhân sát thương. [Nguồn Mana trong trận](../src/sim/combatSim.ts#L1910) · [Tuyệt Kỹ](../src/sim/combatSim.ts#L3839)

| Hỏa, giữ nguyên cấp 3 và trang bị | DPS thường | DPS thiết giáp | Số Tam Nguyên trên bù nhìn thường |
| --- | ---: | ---: | ---: |
| Hai ô Hỏa + Thủy | 1.286 | 241 | 0 |
| Ba ô Hỏa + Thủy + Băng | 3.033 | 660 | 13 |
| Ba ô, tắt Linh Thú | 2.440 | 654 | 13 |

Thêm ô thứ ba tăng **135,8% DPS thường** và **173,5% DPS thiết giáp** trong mẫu Hỏa. Tắt Linh Thú ở cấu hình ba ô giảm **19,5% DPS thường**. Linh Thú vừa gây sát thương vừa gắn ấn, nên chênh lệch của lượt thử gồm cả thay đổi thứ tự phản ứng. Chỉ số cơ sở của Linh Thú tăng từ **35% lên 90% Pháp Lực mỗi đòn** và từ **3,4 xuống 1,9 giây mỗi đòn** qua cấp Linh Thú 1–10, tương đương **4,60 lần sát thương cơ sở mỗi giây** khi cùng Pháp Lực. [Linh Thú](../src/content/progressionUpgrades.ts#L116) · [Đòn Linh Thú](../src/sim/combatSim.ts#L2716)

## 2. Vũ khí và trang bị

Vũ khí nằm ở ô **Pháp Trượng**. Ba ô Pháp Bào, Nhẫn Ấn và Linh Hạch đều cộng Pháp Lực. Các số trong cột đóng góp được tính bằng cách tháo từng món khỏi bộ Hỏa cấp 1. Bộ khởi đầu có bốn món Thường +0, cấp đồ 1, thuộc bốn bộ khác nhau.

| Món khởi đầu | Lực hiệu dụng | Dòng phụ | Đóng góp thực tế khi mặc |
| --- | ---: | --- | --- |
| Pháp Trượng Khởi Nguyên | 25 | +6 Pháp Lực | +35 Pháp Lực |
| Pháp Bào Học Viện | 20 | +70 HP | +174 HP, +7 Pháp Lực |
| Nhẫn Ấn Cộng Hưởng | 16 | +5% sát thương phản ứng | +10 Pháp Lực, +11 điểm % phản ứng |
| Linh Hạch Thủy Hỏa | 20 | +10 Mana | +11 Pháp Lực, +10 Mana, +12 điểm % phản ứng, +12 điểm % sát thương Thủy |

Hệ số cộng Pháp Lực theo lực hiệu dụng là **1,15 trượng**, **0,35 bào**, **0,65 nhẫn**, **0,55 hạch**. Pháp Bào cộng thêm `5,2 × lực hiệu dụng` HP. Nhẫn có sẵn +6 điểm % phản ứng, hạch có +12 điểm % phản ứng và +12 điểm % sát thương hệ của hạch nếu có thiên hướng. Bộ khởi đầu cộng tổng **63 Pháp Lực**, từ 48 lên 111. [Món khởi đầu](../src/content/equipment.ts#L73) · [Chỉ số theo ô đồ](../src/sim/characterStats.ts#L338)

### Độ hiếm, cấp đồ và cường hóa

Đồ sinh tự động có `lực nền = round((24 + 2,4 × cấp đồ) × hệ số ô)`, hệ số ô **1,25** với trượng và **1,0** với ba ô còn lại. `Lực hiệu dụng = round(lực nền × hệ số hiếm × (1 + 0,14 × (cấp đồ − 1)) × (1 + 0,08 × cường hóa))`. Hai thành phần cấp đồ tạo ra tăng trưởng gần bậc hai. Cường hóa +5 cho **×1,40**, +15 cho **×2,20** lực hiệu dụng trước làm tròn. Dòng phụ tăng **5% giá trị mỗi bậc**, thêm nâng dòng ở mốc +5/+10/+15. [Sinh đồ](../src/sim/crafting.ts#L137) · [Cường hóa](../src/sim/crafting.ts#L225) · [Lực hiệu dụng](../src/sim/characterStats.ts#L234)

| Độ hiếm | Hệ số lực | Số dòng phụ | Số ô khảm mặc định |
| --- | ---: | ---: | ---: |
| Thường | ×1,00 | 1 | 0 |
| Lam | ×1,22 | 2 | 0 |
| Tím | ×1,48 | 3 | 1 |
| Huyền Thoại | ×1,78 | 4 | 2 |
| Thần Thoại | ×2,15 | 4 | 2 |

| Cấp đồ | Trượng Thường +0 | Lam +0 | Tím +0 | Huyền Thoại +0 | Thần Thoại +0 | Trượng Lam +5 | Bào, nhẫn hoặc hạch Lam +0 |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 33 | 40 | 49 | 59 | 71 | 56 | 32 |
| 4 | 60 | 73 | 88 | 106 | 128 | 102 | 59 |
| 10 | 136 | 165 | 201 | 241 | 292 | 232 | 132 |
| 20 | 329 | 402 | 488 | 586 | 708 | 563 | 321 |
| 40 | 969 | 1.182 | 1.434 | 1.725 | 2.083 | 1.655 | 946 |
| 64 | 2.180 | 2.660 | 3.226 | 3.880 | 4.687 | 3.724 | 2.133 |
| 100 | 4.904 | 5.983 | 7.258 | 8.729 | 10.543 | 8.376 | 4.786 |

Trượng Lam cấp đồ 4 đã có **73 lực**, cao hơn trượng Thần Thoại cấp đồ 1 có **71 lực**. Thần Thoại vẫn có thêm dòng phụ, ô khảm và nội tại độc nhất. Các dòng phụ số tuyệt đối nhân thêm `(1 + 0,045 × cấp đồ) × hệ số hiếm`, còn dòng phần trăm roll theo độ hiếm với cùng bậc cường hóa. [Độ hiếm](../src/content/equipment.ts#L61) · [Roll dòng phụ](../src/sim/crafting.ts#L41)

| Bộ | Tổng thưởng ở 2 món | Tổng thưởng ở 4 món |
| --- | --- | --- |
| Nguyên Tố Cổ Đại | +18 điểm % ST mọi hệ | +35 điểm % ST mọi hệ, +10% tốc niệm |
| Cộng Hưởng Huyền Bí | +24 điểm % ST phản ứng | +50 điểm % ST phản ứng, +8 Mana mỗi phản ứng |
| Thiên Nhãn Chí Mạng | +12 điểm % chí mạng | +18 điểm % chí mạng, +45 điểm % hệ số ST chí mạng |
| Huyết Mạch Ma Lực | +40 Mana và ×1,25 hồi Mana tại bước tính thưởng bộ | Thêm 18% giảm tiêu hao và 15% giảm hồi chiêu trên thưởng 2 món |
| Thánh Điện Khởi Nguyên | +15% Pháp Lực và +15 điểm % sức mạnh hộ thuẫn | +25% Pháp Lực, +15 điểm % sức mạnh hộ thuẫn, +25 điểm % ST phản ứng, 18 khiên mỗi lần niệm |

[Cách game áp dụng thưởng bộ](../src/sim/characterStats.ts#L435)

### Đồ rơi và tốc độ thay đồ

| Kẻ địch tầng 1 | Số lượng cơ sở | Xác suất có đồ mỗi mạng | Tím trở lên mỗi mạng | Huyền Thoại trở lên mỗi mạng |
| --- | ---: | ---: | ---: | ---: |
| Quái thường | 12 | 22% | 1,32% | 0% |
| Tinh Anh | 3 | 62% | 34,72% | 9,92% |
| Trùm Tầng | 1 | 100% | 84% | 40% |

Dọn đủ đội hình cơ sở tầng 1 có kỳ vọng **5,50 món**, gồm **2,04 món Tím trở lên** và **0,70 món Huyền Thoại trở lên**. Bảng lấy trọng số tầng 1 trước pity, vật phẩm thưởng thêm, Ấn và nhánh. Đồ rơi lấy `max(cấp nhân vật, 2 × tầng) + 0–1`, Trùm Tầng có thể cộng đến 2. Nhân vật cấp 20 ở tầng 15 có thể nhặt đồ cấp 30–32 và giao diện cho mặc ngay khi có món. Kết hợp cấp đồ tăng theo tầng và cấp đồ nhân hai lớp giúp trang bị tăng nhanh hơn cấp nhân vật. [Rơi đồ](../src/sim/dungeonMap.ts#L64) · [Tính cấp đồ rơi](../src/sim/dungeonMap.ts#L842) · [Thay món](../src/App.tsx#L2928)

### So riêng tác động của đồ và thuộc tính

Giữ ba phép Hỏa Cầu, Thủy Tiễn và Băng Thương, cùng Khía Cạnh và Thông Thạo 1. Bộ Lam lấy cùng seed 126, bốn món Thánh Điện +0 bằng cấp nhân vật. Cột cộng điểm dùng **2 INT và 1 VIT mỗi cấp**, kể cả 3 điểm cấp 1. Tất cả số trong bảng là DPS Bù Nhìn thường 30 giây.

| Cấp | Đồ đầu, chưa cộng điểm | Đồ đầu + điểm | Bộ Lam, chưa cộng điểm | Bộ Lam + điểm | Bộ Lam + điểm, bỏ hệ số nhân cấp đồ thứ hai |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 4.120 | 6.127 | 17.760 | 22.889 | 16.098 |
| 30 | 7.198 | 15.883 | 60.910 | 99.847 | 43.161 |
| 64 | 12.434 | 40.605 | 194.076 | 426.302 | 112.243 |

Ở cấp 64, mặc bộ Lam và cộng điểm cho **9.642 Pháp Lực, 16.388 HP**, so với **710 Pháp Lực, 3.678 HP** khi giữ đồ đầu và chưa cộng điểm. Đồ và điểm cùng tác động lên nhiều lớp nên tổng DPS đạt **34,3 lần** mốc đồ đầu. Bỏ riêng hệ số `1 + 0,14 × (cấp đồ − 1)` cho kết quả **2.496 Pháp Lực, 6.424 HP**, giảm **73,7% DPS** trên Bù Nhìn. Cột này là mô phỏng thử, giữ lực nền, dòng phụ theo cấp đồ và thưởng bộ hiện tại.

## 3. Chiêu thức

Danh mục có **45 phép, 5 phép mỗi hệ**. Có 9 phép cơ bản, 27 phép trung cấp gồm 18 phép chiến thuật cần bí kíp và tinh thể, cùng 9 phép tối thượng. Mốc cấp trong danh mục chạy từ **1–3** cho Cơ bản, **2–10** cho Trung cấp và **12–18** cho Tối thượng. Ba phép học sẵn khác nhau tùy hướng khởi đầu. [Danh mục phép](../src/content/spells.ts) · [Chi phí học phép](../src/sim/talentTree.ts#L415)

### Sát thương, hiệu suất và công dụng

`Sát thương = (sát thương gốc × Thông Thạo + phần cộng phẳng của phản ứng) × (0,65 + Pháp Lực / 90) × hệ × phản ứng × chí mạng × giảm bởi giáp và kháng × hệ số tình huống`. Pháp Lực 111 cho hệ số **×1,88**, Pháp Lực 9.642 cho **×107,78**. Sát thương kỳ vọng từ chí mạng riêng của hướng Hỏa là **×1,1104**, do **12%** chí mạng ở **×1,92**. Giáp 400 còn **20%** sát thương trước xuyên, phá giáp và kháng. Tốc niệm giảm thời gian niệm, giảm hồi chiêu tác động riêng lên hồi chiêu. [Bộ tính sát thương](../src/sim/damageResolver.ts#L43) · [Niệm và thời gian hồi](../src/sim/combatSim.ts#L2303)

| Chỉ số cơ sở | Cơ bản | Trung cấp có ST gốc | Tối thượng |
| --- | ---: | ---: | ---: |
| ST gốc / giây hồi chiêu trung bình | 32,93 | 13,99 | 24,23 |
| ST gốc / Mana trung bình | 3,74 | 3,14 | 4,88 |
| Khoảng hồi chiêu của cả bậc | 1,0–2,0 s | 4,0–11,5 s | 8,5–10,5 s |

- **Lôi Tiễn Liên Kích** đứng đầu ST gốc/giây hồi chiêu (**40,00**), sau đó là **Phong Nhẫn** (**38,00**). Phép Cơ bản hồi nhanh và duy trì ấn tốt. Phép Tối thượng hiệu quả hơn theo Mana trung bình và có sát thương dồn trong một lần niệm.
- **Thiên Lôi Phán Quyết** đứng đầu ST gốc/Mana (**5,22**), tiếp theo là **Thiên Thạch Viêm Ngục** và **Nhật Thực Diệt Thế** (cùng **5,10** khi làm tròn). **Thiên Trụ Bất Diệt** có phá Định Lực gốc cao nhất (**72**), theo sau là **Chấn Quang Phán Quyết** (**68**) và **Địa Chấn Chấn Động** (**64**). Phá Định Lực thực nhận còn phụ thuộc điểm yếu, lúc Boss lên chiêu, Omega, Cổ Ngữ và build. [Tính Định Lực](../src/sim/combatMechanics.ts)
- Phép hỗ trợ và vùng có giá trị cả khi ST gốc bằng 0. **Hỏa Hồn Bộc Phát** cho **+24% Pháp Lực, +18% tốc niệm trong 8 giây**. **Suối Nguồn Thanh Lưu** hồi **34 HP/s và 9 Mana/s** khi đứng trong vùng kéo dài 7 giây. **Vùng Dung Nham Nứt Vỡ** khiến địch trong vùng chịu thêm **20% sát thương**. [Dữ liệu hiệu ứng](../src/content/spells.ts)
- **Omega** cộng **55% ST gốc**, **45% phá Định Lực**, **1 ấn**, với hệ số tiêu Mana **×1,35** và thao tác giữ **0,45 giây**. Trước các phần cộng phẳng và làm tròn Mana, hiệu suất ST gốc/Mana tăng **14,8%**. Đây là biến thể của phép đang trang bị. **Tuyệt Kỹ** là thanh riêng, sử dụng profile hệ của build và có **320 ST gốc với Thông Thạo 3** trong công thức. [Omega](../src/sim/systemicMagic.ts#L5) · [Tuyệt Kỹ](../src/sim/combatSim.ts#L3839)
- **Thông Thạo** cộng **5–8% ST gốc mỗi bậc** tùy phép và mở tiến hóa ở cấp 3. Nhánh **Tập Trung** và **Đa Tiễn** nhân ST gốc lần lượt **×1,24** và **×1,22**. Đa Tiễn có thêm tác động từ đạn và tăng **15% Mana** theo cấu hình tiến hóa. `projectileCount` trong danh mục chỉ dùng cho thống kê đạn/hiệu ứng. Đòn chính lên Boss gọi bộ tính sát thương một lần, và đòn phụ của Cổ Ngữ hoặc tiến hóa chạy theo logic riêng. [Tiến hóa phép](../src/sim/progression.ts#L126) · [Đòn chính lên Boss](../src/sim/combatSim.ts#L3193)

### Thống kê 45 phép

ST/s hồi là `ST gốc / hồi chiêu gốc`, ST/Mana là `ST gốc / Mana gốc`. Hai cột dùng một lần sát thương chính, trước giáp, chí mạng, phản ứng, sát thương theo thời gian, số mục tiêu và thời gian chờ trong vòng xoay. ĐL là phá Định Lực cơ sở, ấn là lượng ấn nguyên tố cơ sở. Dấu † đánh dấu phép có yêu cầu bí kíp và tinh thể.

CB là Cơ bản, TC là Trung cấp, TT là Tối thượng.

| Phép | Hệ | Bậc | Vai trò | Cấp | Mana | Hồi (s) | Niệm (s) | ST gốc | ST/s hồi | ST/Mana | ĐL / ấn |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Hỏa Cầu | Hỏa | CB | Tấn Công | 1 | 12 | 1,4 | 0,35 | 48 | 34,29 | 4 | 14 / 1 |
| Bão Lửa Xoáy | Hỏa | TC | Diện Rộng | 4 | 26 | 4,5 | 0,55 | 108 | 24 | 4,15 | 28 / 2 |
| Thiên Thạch Viêm Ngục | Hỏa | TT | Diện Rộng | 12 | 48 | 9 | 0,85 | 245 | 27,22 | 5,1 | 55 / 3 |
| Vùng Dung Nham Nứt Vỡ † | Hỏa | TC | Môi Trường | 2 | 28 | 8,5 | 0,45 | 62 | 7,29 | 2,21 | 24 / 2 |
| Hỏa Hồn Bộc Phát † | Hỏa | TC | Phụ Trợ | 3 | 24 | 11 | 0,25 | 0 | 0 | 0 | 0 / 0 |
| Thủy Tiễn | Thủy | CB | Tấn Công | 1 | 11 | 1,3 | 0,32 | 42 | 32,31 | 3,82 | 12 / 1 |
| Triều Cường Thanh Lưu | Thủy | TC | Diện Rộng | 5 | 25 | 5 | 0,5 | 92 | 18,4 | 3,68 | 22 / 2 |
| Đại Hải Thủy Long | Thủy | TT | Tấn Công | 14 | 46 | 9,5 | 0,8 | 215 | 22,63 | 4,67 | 46 / 3 |
| Suối Nguồn Thanh Lưu † | Thủy | TC | Môi Trường | 2 | 22 | 10 | 0,32 | 0 | 0 | 0 | 0 / 1 |
| Thủy Lao Trói Buộc † | Thủy | TC | Khống Chế | 3 | 24 | 7,5 | 0,4 | 74 | 9,87 | 3,08 | 42 / 2 |
| Băng Thương | Băng | CB | Tấn Công | 1 | 13 | 1,5 | 0,36 | 46 | 30,67 | 3,54 | 22 / 1 |
| Vòng Xoáy Tuyết Hàn | Băng | TC | Diện Rộng | 6 | 27 | 5,2 | 0,55 | 98 | 18,85 | 3,63 | 34 / 2 |
| Tuyệt Đối Linh Độ | Băng | TT | Diện Rộng | 15 | 48 | 10 | 0,85 | 230 | 23 | 4,79 | 62 / 3 |
| Băng Vực Đóng Cứng † | Băng | TC | Môi Trường | 3 | 28 | 9 | 0,42 | 58 | 6,44 | 2,07 | 30 / 2 |
| Tường Băng Hộ Mệnh † | Băng | TC | Phụ Trợ | 3 | 24 | 8,5 | 0,26 | 44 | 5,18 | 1,83 | 32 / 2 |
| Lôi Tiễn Liên Kích | Lôi | CB | Tấn Công | 1 | 12 | 1,1 | 0,24 | 44 | 40 | 3,67 | 18 / 1 |
| Lôi Xích Cuồng Bạo | Lôi | TC | Tấn Công | 7 | 26 | 4,2 | 0,42 | 104 | 24,76 | 4 | 42 / 2 |
| Thiên Lôi Phán Quyết | Lôi | TT | Diện Rộng | 16 | 46 | 8,8 | 0,72 | 240 | 27,27 | 5,22 | 58 / 3 |
| Cột Thu Lôi Cộng Hưởng † | Lôi | TC | Môi Trường | 3 | 28 | 9,5 | 0,36 | 56 | 5,89 | 2 | 28 / 2 |
| Lôi Bộ Tốc Biến † | Lôi | TC | Phụ Trợ | 3 | 22 | 10,5 | 0,2 | 0 | 0 | 0 | 0 / 0 |
| Phong Nhẫn | Phong | CB | Tấn Công | 1 | 9 | 1 | 0,25 | 38 | 38 | 4,22 | 14 / 1 |
| Lốc Xoáy Khuếch Tán | Phong | TC | Diện Rộng | 6 | 22 | 4 | 0,45 | 88 | 22 | 4 | 26 / 2 |
| Thần Phong Cửu Thiên | Phong | TT | Diện Rộng | 15 | 42 | 8,5 | 0,7 | 205 | 24,12 | 4,88 | 44 / 3 |
| Mắt Bão Hút Gom † | Phong | TC | Khống Chế | 3 | 24 | 7,5 | 0,38 | 72 | 9,6 | 3 | 34 / 2 |
| Thuận Phong Linh Vực † | Phong | TC | Môi Trường | 4 | 20 | 9,5 | 0,28 | 0 | 0 | 0 | 0 / 1 |
| Nham Thạch Thuẫn | Thổ | CB | Tấn Công | 2 | 14 | 2 | 0,4 | 45 | 22,5 | 3,21 | 26 / 1 |
| Địa Chấn Cự Thạch | Thổ | TC | Diện Rộng | 8 | 28 | 5,5 | 0,6 | 102 | 18,55 | 3,64 | 48 / 2 |
| Thiên Trụ Bất Diệt | Thổ | TT | Diện Rộng | 17 | 50 | 10,5 | 0,85 | 225 | 21,43 | 4,5 | 72 / 3 |
| Lũy Đá Bất Khuất † | Thổ | TC | Môi Trường | 4 | 26 | 10,5 | 0,34 | 0 | 0 | 0 | 0 / 1 |
| Địa Chấn Chấn Động † | Thổ | TC | Khống Chế | 4 | 28 | 8,5 | 0,48 | 84 | 9,88 | 3 | 64 / 2 |
| Mầm Độc Gai | Thảo | CB | Tấn Công | 2 | 11 | 1,4 | 0,34 | 42 | 30 | 3,82 | 14 / 1 |
| Dây Leo Trói Buộc | Thảo | TC | Diện Rộng | 7 | 24 | 4,8 | 0,5 | 96 | 20 | 4 | 30 / 2 |
| Thế Giới Thụ Nở Hoa | Thảo | TT | Diện Rộng | 16 | 45 | 9,5 | 0,78 | 210 | 22,11 | 4,67 | 42 / 3 |
| Rừng Gai Bào Tử † | Thảo | TC | Môi Trường | 4 | 26 | 9 | 0,42 | 56 | 6,22 | 2,15 | 28 / 2 |
| Hương Hoa Sinh Mệnh † | Thảo | TC | Phụ Trợ | 4 | 22 | 11 | 0,26 | 0 | 0 | 0 | 0 / 0 |
| Quang Tiễn Thánh Khiết | Quang | CB | Tấn Công | 3 | 13 | 1,4 | 0,3 | 47 | 33,57 | 3,62 | 20 / 1 |
| Thánh Quang Phán Xét | Quang | TC | Diện Rộng | 10 | 27 | 5 | 0,52 | 106 | 21,2 | 3,93 | 38 / 2 |
| Thái Dương Khởi Nguyên | Quang | TT | Diện Rộng | 18 | 50 | 10 | 0,82 | 248 | 24,8 | 4,96 | 60 / 3 |
| Thánh Vực Quang Minh † | Quang | TC | Môi Trường | 5 | 28 | 11 | 0,35 | 0 | 0 | 0 | 0 / 1 |
| Chấn Quang Phán Quyết † | Quang | TC | Khống Chế | 5 | 26 | 8,5 | 0,38 | 78 | 9,18 | 3 | 68 / 2 |
| Ám Ảnh Đạn | Ám | CB | Tấn Công | 3 | 13 | 1,4 | 0,34 | 49 | 35 | 3,77 | 18 / 1 |
| Hố Đen Hấp Thụ | Ám | TC | Diện Rộng | 10 | 28 | 5,2 | 0,56 | 112 | 21,54 | 4 | 35 / 2 |
| Nhật Thực Diệt Thế | Ám | TT | Diện Rộng | 18 | 50 | 10 | 0,85 | 255 | 25,5 | 5,1 | 56 / 3 |
| Vực Sâu Trọng Lực † | Ám | TC | Môi Trường | 5 | 30 | 9,5 | 0,45 | 66 | 6,95 | 2,2 | 36 / 2 |
| Khế Ước Bóng Tối † | Ám | TC | Phụ Trợ | 5 | 20 | 11,5 | 0,24 | 0 | 0 | 0 | 0 / 0 |

## 4. Tốc độ lên cấp và độ khó

### EXP trong lượt chơi đầu

| Nguồn | EXP | Kết quả từ save mới |
| --- | ---: | --- |
| Hạ Aetherion và nhận nhiệm vụ Chương I | 460 | Cấp 2 |
| Một lượt Auto Tháp tầng 1, trung vị | 924 | Cấp 2 trong 31,85 giây chiến đấu |
| Aetherion, nhiệm vụ Chương I và một lượt Tháp như trên | 1.384 | Vừa qua mốc 1.351 EXP để mở ô 3 |
| Thám Hiểm Khởi Nguyên 8 giờ | 6.786 | Cấp 5 và 32.729 Tinh Hoa ở mức cơ sở |
| Hầm Ngục Ngoại Tuyến Khởi Nguyên 8 giờ | 7.680 | Lượng EXP tương đương từ cấp 1 lên cấp 5, sau khi đủ điều kiện hoạt động |
| Farm Aetherion 8 giờ | 7.272 | Lượng EXP tương đương từ cấp 1 lên cấp 5, sau khi hạ Boss để mở |

Ở bản `80ca5e6`, Thám Hiểm Khởi Nguyên 8 giờ cho **23.751 EXP, đủ cấp 9**. Mức hiện tại giảm **71,4% EXP**, còn cấp 5. Tinh Hoa cơ sở vẫn là **32.729**. Tiến độ ở cấp 5 sau 8 giờ là **1.553 / 3.054 EXP** về cấp 6. Vì ô 3 mở ngay cấp 3 và ba phép đã học sẵn, vài trận đầu hoặc một phiên offline vẫn đưa nhân vật qua bước nhảy DPS. [Đo trước đợt chỉnh](progression-balance-audit-2026-11-28.md) · [Thưởng ngoại tuyến](../src/sim/offlineCalculator.ts)

### Boss vùng theo tuyến chính

Hỏa từ save mới, giữ đồ đầu, để nguyên điểm và Thông Thạo 1, nhận EXP và cổ vật từ nhiệm vụ chính. Mỗi seed dừng khi thua, nên số người vào Boss cuối có thể nhỏ hơn 12. Thời lượng là trung vị các lượt thắng. Cấp sau thưởng là cấp của nhân vật thắng trận và nhận thưởng.

| Boss | Cấp đề xuất | Cấp vào → sau thưởng nếu thắng | HP | Công gốc | Thắng / vào trận | Thời gian |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Aetherion | 1 | 1 → 2 | 2.400 | 42 | 12/12 | 5,40 s |
| Sylvanus | 5 | 2 → 3 | 5.600 | 68 | 12/12 | 10,70 s |
| Ignis | 10 | 3 → 4 | 11.500 | 100 | 12/12 | 12,50 s |
| Leviatha | 16 | 4 → 6 | 20.500 | 140 | 12/12 | 16,90 s |
| Glacieris | 22 | 6 → 7 | 32.000 | 185 | 12/12 | 14,90 s |
| Voltaris | 30 | 7 → 8 | 50.000 | 230 | 12/12 | 29,38 s |
| Zephyra | 38 | 8 → 9 | 73.000 | 280 | 12/12 | 32,55 s |
| Terranos | 44 | 9 → 10 | 101.000 | 340 | 12/12 | 53,38 s |
| Solaris | 50 | 10 → 11 | 136.000 | 410 | 12/12 | 65,50 s |
| Umbrax | 56 | 11 → 13 | 180.000 | 490 | 10/12 | 85,20 s |
| Chaos Prime | 64 | 13 → 15 | 245.000 | 580 | 2/10 | 109,30 s |

**2/12 lượt** đi hết chiến dịch bằng Auto ưu tiên phản ứng ở cấu hình chỉ nhận thưởng tuyến chính. Sau khi thắng Chaos Prime, nhân vật đạt **cấp 15**, đủ mở Thăng Hoa. Cấp đề xuất hiển thị khoảng cách sức mạnh dự kiến của vùng. Điều kiện vào vùng theo chuỗi Boss cho phép thử ở cấp thấp hơn. [Boss và cấp vùng](../src/content/areas.ts) · [Kịch bản chiến dịch](../scripts/audit-progression.ts)

### Ảnh hưởng của cách điều khiển và cấp đồ

Các lượt Chaos Prime dưới đây chạy độc lập cùng 12 seed, nên cả 12 đều vào trận. Build cấp 13 giữ đồ khởi đầu và nhận các cổ vật nhiệm vụ vùng trước. Build cấp 64 dùng bốn món Lam Thánh Điện +0 cùng cấp với **128 INT và 64 VIT**. Kịch bản đánh theo lệnh là mô phỏng thao tác qua input của game.

| Chaos Prime | Thắng | Thời gian thắng trung vị | Sát thương nhận trung vị, mọi lượt |
| --- | ---: | ---: | ---: |
| Cấp 13, Auto ưu tiên phản ứng | 4/12 | 100,65 s | 3.236 |
| Cấp 13, cùng Auto nhưng giữ vị trí | 1/12 | 79,20 s | 5.015 |
| Cấp 13, Auto sinh tồn | 12/12 | 108,78 s | 0 |
| Cấp 13, lệnh đánh kèm xử lý cảnh báo | 12/12 | 85,32 s | 0 |
| Cấp 64, bộ Lam, Auto ưu tiên phản ứng | 12/12 | 8,50 s | 1.827 |
| Cấp 64, cùng bộ Lam, bỏ hệ số nhân cấp đồ thứ hai | 12/12 | 11,70 s | 1.827 |
| Cấp 64, bộ Lam, lệnh đánh đứng yên | 12/12 | 5,80 s | 1.172 |

Tỉ lệ thắng cấp 13 từ **8,3% đến 100%** tùy kịch bản. Với bộ Lam cấp 64, cả kịch bản chỉ ra lệnh đánh khi đứng yên vẫn thắng toàn bộ mẫu. Bỏ hệ số nhân cấp đồ thứ hai kéo thời gian Auto ở cấp 64 từ **8,50 lên 11,70 giây** dù DPS bù nhìn giảm **73,7%**. Khi Boss đổi pha, phần sát thương vượt ngưỡng chuyển pha bị cắt, nên tỉ lệ tăng DPS trên bù nhìn và tỉ lệ rút ngắn trận có thể chênh nhau lớn. Ba Thủ Hộ Giác Tỉnh với bộ đồ Lam cùng cấp đề xuất cũng đều thắng **12/12**, thời gian trung vị **7,90–8,50 giây**. [Giới hạn sát thương khi đổi pha](../src/sim/combatSim.ts#L5549) · [So Auto và input](../scripts/audit-progression.ts)

### Hầm Ngục Khởi Nguyên

| Mức | HP / công / khoảng cách giữa đòn, so với Normal | Thắng với Hỏa cấp 1 | Thời gian | Sát thương nhận | EXP / phút chiến đấu |
| --- | ---: | ---: | ---: | ---: | ---: |
| Normal | ×1,00 / ×1,00 / ×1,00 | 12/12 | 31,38 s | 33 | 1.767 |
| Hard | ×1,32 / ×1,24 / ×0,90 | 12/12 | 31,57 s | 39 | 1.939 |
| Nightmare | ×1,91 / ×1,57 / ×0,80 | 12/12 | 34,88 s | 80 | 1.870 |

Nightmare có **+90,9% HP**, **+57,1% công** và khoảng cách giữa đòn ngắn hơn **20%** so với Normal. Trong mẫu, thời gian dọn chỉ tăng **11,2%**, sát thương nhận tăng từ 33 lên 80 và vẫn thắng cả 12 lượt. EXP/phút lấy trung vị EXP chia trung vị thời gian từng mức với **924 / 1.020 / 1.087 EXP**. Các số giây tính đến lúc hạ Trùm Tầng. Thời gian thao tác ở Hub và thu nhặt ngoài mốc này sẽ đổi nhịp farm thực tế. [Hệ số Hầm Ngục](../src/sim/dungeonMap.ts#L41)

## 5. Thứ tự cân bằng đề xuất

1. **Bắt đầu từ đường tăng trang bị.** Thử giữ một nguồn tăng lực theo cấp đồ, như kịch bản bỏ hệ số nhân thứ hai. Đo đủ bộ ở cấp 10, 30 và 64, rồi rà lại cấp đồ rơi theo tầng. Hướng này tác động đúng nguồn tạo chênh lệch DPS lớn nhất, đồng thời giữ được độ hiếm, thưởng bộ, cường hóa và lựa chọn dòng phụ để đánh giá tiếp.
2. **Hiệu chỉnh Boss theo build có thể đạt được tại vùng.** Dùng bộ Lam +0 không tối ưu làm mốc. Đo thử mục tiêu **30–45 giây** cho Boss đầu và **60–90 giây** cho Boss cuối với build chuẩn. Đo thêm tỉ lệ sống khi bỏ qua cảnh báo, số cơ chế phải xử lý và chênh lệch giữa Auto với input có xử lý. Chaos Prime ở cấp đề xuất hiện là **8,50 giây** trong kịch bản Auto ưu tiên phản ứng, còn chỉnh riêng cấp đồ đưa lên **11,70 giây**. Hai phép đo này cho thấy cần hiệu chỉnh cả Boss và build.
3. **Cân riêng mốc cấp 3.** Giữ mục tiêu người chơi sớm thấy Tam Nguyên, rồi thử giảm biên độ tăng DPS khi thêm ô thứ ba về khoảng **×1,4–1,7** ở build khởi đầu so với hai ô cùng cấp. Đo bằng chính kịch bản hai ô/ba ô trong báo cáo để phân biệt sức mạnh phép cơ bản, Tam Nguyên, Tuyệt Kỹ và Linh Thú.
4. **Đặt lại mục tiêu EXP theo số hoạt động trước khi chỉnh đường cong.** Aetherion cùng nhiệm vụ và một lượt Tháp theo trung vị đã mở ô 3. Offline một phiên đưa save mới lên cấp 5. Chọn nhịp mong muốn cho hai mốc này rồi chỉnh nguồn EXP tương ứng. Đồ rơi và Tinh Hoa cần số đo riêng vì chúng đưa sức mạnh lên nhanh qua trang bị và nâng cấp ngay cả khi cấp tăng chậm hơn.

## Kiểm chứng

- `node --import tsx scripts/audit-build-balance.ts` xuất chỉ số nhân vật, trang bị, 45 phép và mẫu Bù Nhìn/đấu Boss dưới dạng JSON. `node --import tsx scripts/audit-progression.ts` xuất EXP và các bảng chạy chiến dịch, Hầm Ngục, Tháp và input. Số Boss trong báo cáo dùng cùng ảnh chụp workspace với `combatSim.ts` có SHA-256 bắt đầu bằng `6563D28FF88B9560`.
- `npm run lint`, `npm run build` và **133/133 test** đạt. Vite báo thời gian xử lý của plugin Tailwind. Bảng Markdown khớp **45/45 phép** từ kết quả script.
- Lượt đấu dùng 12 seed, bước 50 ms, giới hạn 180 giây, bật giảm hiệu ứng để tránh hitstop. Các mẫu Bù Nhìn dùng seed và nhịp của chức năng trong game. Tỉ lệ thắng và DPS mô tả các cấu hình thử. Chưa có dữ liệu playtest đánh tay từ người chơi hoặc thời gian đầy đủ bao gồm thao tác ngoài trận.
