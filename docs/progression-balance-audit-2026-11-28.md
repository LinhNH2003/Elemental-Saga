# Tiến trình nhân vật và độ khó Elemental Saga v1.5

Rà soát ngày 28/11/2026 trên bản `80ca5e6`. Các bảng lấy số từ mã tại mốc đó và phân tích độ nhạy của một số hệ số.

## 1. Mức độ mất cân bằng

- **Chiến dịch cho phép bỏ qua gần như toàn bộ quá trình xây build.** Trong 12 lượt mô phỏng Auto từ save mới hệ Hỏa, cả 12 lượt hạ đủ 11 Boss vùng theo thứ tự. Nhân vật vào trận Chaos Prime ở **cấp 13** so với **cấp 64 đề xuất của vùng**, rồi kết thúc ở cấp 16. Kịch bản giữ trang bị khởi đầu, giữ Thông Thạo 1, không cộng điểm thuộc tính hay thiên phú, chỉ nhận EXP Boss và nhiệm vụ chính cùng cổ vật nhiệm vụ. Trung vị trận cuối là **13,35 giây**.
- **Sức mạnh đã cao trước lần lên cấp đầu tiên.** Save Hỏa cấp 1 có **896 HP, 287 Pháp Lực, +86,2% sát thương phản ứng**. Một đòn Bốc Hơi ghi nhận **1.677 sát thương** trước Aetherion có **1.200 HP**. Bỏ bốn món khởi đầu và giữ các hệ thống còn lại, trung vị thời gian hạ Boss tăng từ **1,20 lên 4,95 giây**, và Auto vẫn thắng **12/12**.
- **EXP tặng cấp rất nhanh ở đầu game.** Tầng 1 có **1.816 EXP** nếu hạ toàn bộ đội hình mặc định. Lộ trình Auto thực tế trong mô phỏng nhận trung vị **1.491 EXP** khi hạ Trùm Tầng, đủ lên cấp 3 chỉ với lượt đầu. Từ save mới, 8 giờ Thám Hiểm mặc định cho **23.751 EXP**, đủ lên cấp 9 trước khi cần thắng một trận.

## 2. Nhân vật phát triển thế nào

### Chỉ số khi tạo nhân vật

| Chỉ số | Nền cấp 1 | Save Hỏa cấp 1 | Thay đổi |
| --- | ---: | ---: | ---: |
| HP | 480 | 896 | ×1,87 |
| Pháp Lực | 48 | 287 | ×5,98 |
| Mana tối đa | 120 | 145 | +20,8% |
| Hồi Mana/giây | 9,5 | 17,0 | +78,9% |
| Tỷ lệ chí mạng | 12% | 18,3% | +6,3 điểm % |
| Hệ số chí mạng | ×1,60 | ×1,92 | +20,0% |
| Thưởng sát thương phản ứng | 0% | +86,2% | +86,2 điểm % |
| Thưởng sát thương Hỏa / Thủy | 0% / 0% | +50% / +36% | +50 / +36 điểm % |
| Hệ số hộ thuẫn | ×1,00 | ×1,27 | +27% |

Cột nền bỏ trang bị, cổ vật, Khía Cạnh và phần thưởng khám phá. Cả ba hệ khởi đầu có cùng HP, Pháp Lực và Mana tối đa. Save Thủy có **+92,2%** sát thương phản ứng và **16%** giảm hồi chiêu. Save Lôi có **+110,2%** sát thương phản ứng, hồi **12,5 Mana/giây**. Save mới mặc sẵn ba món Lam cấp 5 và một Linh Hạch Tím cấp 6, kích hoạt hai thưởng bộ 2 món. Cổ vật khởi đầu cộng **+30% Tam Nguyên**, và Linh Thú cấp 1 đã bật. [Save khởi đầu](../src/persistence/saveManager.ts#L33) · [Trang bị khởi đầu](../src/content/equipment.ts#L73) · [Tính chỉ số](../src/sim/characterStats.ts#L243)

### Cấp độ và các mốc mở khóa

Công thức EXP lên cấp là `round(250 × cấp^1,38 + 150 × cấp)`, trần cấp **100**. Mỗi cấp tự cộng **48 HP, 9,5 Pháp Lực nền, 4 Mana và 0,18 Mana/giây**. Tổng điểm thuộc tính là **3 × cấp**. Tổng điểm thiên phú là **floor(1,2 × cấp) + 3**, gồm 4 điểm ngay cấp 1.

| Cấp | EXP từ cấp 1 | EXP lên cấp tiếp | HP | Pháp Lực | Mana | Điểm thuộc tính / thiên phú | Mốc |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 1 | 0 | 400 | 896 | 287 | 145 | 3 / 4 | 2 ô phép, học sẵn 3 phép |
| 2 | 400 | 951 | 944 | 298 | 149 | 6 / 5 | |
| 3 | 1.351 | 1.589 | 992 | 309 | 153 | 9 / 6 | Ô 3, đủ chỗ xếp ba hệ |
| 4 | 2.940 | 2.293 | 1.040 | 320 | 157 | 12 / 7 | Một số phép trung cấp đủ điều kiện cấp |
| 6 | 8.287 | 3.863 | 1.136 | 342 | 165 | 18 / 10 | Ô 4 |
| 10 | 29.010 | 7.497 | 1.328 | 385 | 181 | 30 / 15 | Ô 5, mốc cấp của Khe Nứt |
| 15 | 76.715 | 12.744 | 1.568 | 440 | 201 | 45 / 21 | Thăng Hoa |
| 30 | 395.971 | 31.813 | 2.288 | 604 | 261 | 90 / 39 | |
| 50 | 1.317.445 | 62.774 | 3.248 | 822 | 341 | 150 / 63 | Mốc cấp của Thủ Hộ Giác Tỉnh |
| 64 | 2.353.319 | 87.308 | 3.920 | 975 | 397 | 192 / 79 | Cấp đề xuất vùng cuối |
| 100 | 6.715.267 | — | 5.648 | 1.369 | 541 | 300 / 123 | Trần cấp hiện tại |

Các chỉ số trong bảng giữ nguyên bộ Hỏa ban đầu và để điểm chưa cộng. Mở ô phép dùng phép đã học, có thể lặp lại phép nếu thiếu. Học phép còn tùy cấp và tài nguyên. Khe Nứt có mốc thay thế là Tháp tầng 5. Thủ Hộ Giác Tỉnh có mốc thay thế là Tháp tầng 15 và lượt khiêu chiến cần chìa. [Thuộc tính, cấp và ô phép](../src/sim/characterStats.ts#L53) · [Các mốc hiển thị](../src/sim/uiViewModels.ts#L152) · [Thăng Hoa và Linh Thú](../src/content/progressionUpgrades.ts)

| Mỗi điểm | Tác động trước hệ số bộ đồ và các trần |
| --- | --- |
| INT | +3,5 Pháp Lực, +1 điểm % sát thương cho mọi hệ |
| VIT | +28 HP, +1,2 điểm % sức mạnh hộ thuẫn |
| WIS | +6 Mana, +0,3 Mana/giây, +1,2 điểm % sát thương phản ứng |
| AGI | +0,5 điểm % chí mạng, +0,8 điểm % tốc niệm, +0,4 điểm % giảm hồi chiêu, +0,6 điểm % tốc chạy |

Ví dụ dồn INT với cùng bộ khởi đầu, cấp 3 đạt **345 Pháp Lực** thay vì 309, Hỏa từ **+50% lên +63,5%**. Ở cấp 10, hai con số là **506 thay vì 385** và **+95% thay vì +50%**. INT tăng hai thừa số của cùng một đòn. Cây thiên phú, thưởng bộ, cổ vật, Khía Cạnh và bonus khám phá phản ứng cộng thêm các lớp khuếch đại. Chỉ số tính ngoài trận có trần 92% chí mạng, ×4,2 sát thương chí mạng, ×2,5 tốc niệm, 48% giảm hồi chiêu, 45% giảm tiêu hao và 35% tốc chạy từ AGI. [Công thức chỉ số](../src/sim/characterStats.ts#L243)

Cổ Ngữ hỗ trợ gắn được vào ô đã mở. Thông Thạo cấp 3 cho phép chọn nhánh tiến hóa. Nếu dùng Tinh Hoa, từ Thông Thạo 1 lên 3 tốn **540**, trong khi thắng Aetherion và nhận nhiệm vụ chính cho **1.070 Tinh Hoa**, chưa tính 280 có sẵn. Tiến Hóa Tập Trung cho **×1,24** sát thương gốc, Đa Tiễn cho **×1,22** sát thương gốc và thêm đạn, đánh đổi **+15% Mana**. Linh Thú từ cấp 1 đến 10 tăng đòn từ **35% lên 90% Pháp Lực**, chu kỳ từ **3,4 xuống 1,9 giây**. DPS gốc trước phòng thủ và phản ứng theo đó tăng khoảng **4,6 lần** nếu giữ nguyên Pháp Lực. [Cổ Ngữ và tiến hóa](../src/sim/progression.ts#L126) · [Linh Thú](../src/content/progressionUpgrades.ts#L94) · [Chi phí Thông Thạo](../src/App.tsx#L2034)

## 3. Độ khó đo được

### 11 Boss vùng theo tuyến chính

Mỗi vùng được mở sau khi thắng Boss vùng trước. Cấp trên bản đồ là cấp đề xuất. Mỗi dòng chạy 12 lượt với cùng bộ seed. Thời lượng là trung vị số giây chiến đấu ở bước 50 ms với chiến thuật Auto `reaction_first`. Cấp rời vùng gồm EXP Boss và thưởng nhiệm vụ chính nếu có.

| Boss | Cấp đề xuất của vùng | Cấp vào → sau thưởng | HP / công gốc | Thắng | Trung vị |
| --- | ---: | ---: | ---: | ---: | ---: |
| Aetherion | 1 | 1 → 2 | 1.200 / 34 | 12/12 | 1,20 s |
| Sylvanus | 5 | 2 → 3 | 2.600 / 48 | 12/12 | 2,60 s |
| Ignis | 10 | 3 → 5 | 4.800 / 68 | 12/12 | 4,15 s |
| Leviatha | 16 | 5 → 6 | 7.800 / 84 | 12/12 | 6,15 s |
| Glacieris | 22 | 6 → 7 | 11.800 / 102 | 12/12 | 6,15 s |
| Voltaris | 30 | 7 → 8 | 17.500 / 128 | 12/12 | 6,72 s |
| Zephyra | 38 | 8 → 9 | 24.000 / 148 | 12/12 | 5,55 s |
| Terranos | 44 | 9 → 10 | 29.500 / 162 | 12/12 | 10,25 s |
| Solaris | 50 | 10 → 12 | 35.500 / 180 | 12/12 | 9,95 s |
| Umbrax | 56 | 12 → 13 | 42.500 / 198 | 12/12 | 10,25 s |
| Chaos Prime | 64 | 13 → 16 | 52.000 / 220 | 12/12 | 13,35 s |

Tổng đường này cho **90.680 EXP**. Trung vị sát thương nhận là **0 ở 10/11 trận** và **12 ở Glacieris**, tính cả sát thương vào khiên. Auto có tự di chuyển khỏi vùng báo đòn và tự né. Chạy riêng Aetherion ở cấp 1 cho trung vị **1,20 s Hỏa, 1,75 s Thủy, 1,05 s Lôi**. Boss khởi đầu bộ đếm chiêu ở **2,6 s**. [Boss và phần thưởng](../src/content/areas.ts#L160) · [Nhiệm vụ chính](../src/content/talents.ts#L710) · [Tự né trong Auto](../src/sim/combatSim.ts#L2198)

Công thức đòn phép lấy **(sát thương gốc × Thông Thạo + sát thương cộng thẳng của phản ứng)** rồi nhân **Pháp Lực, bonus hệ và khắc hệ, phản ứng, chí mạng và điều kiện trận**, sau đó áp dụng phòng thủ và kháng. Hệ số Pháp Lực là `0,65 + PL / 90`, tăng từ **×1,18** ở nền cấp 1 lên **×3,84** với save mới. Bốc Hơi có **+45 sát thương gốc** và **×1,75**, thành **×3,26** ở riêng bước nhân phản ứng khi cộng bonus **86,2%** của save Hỏa. Aetherion thuộc Thổ nên còn chịu khắc hệ Thủy **×1,18** và có **−20% kháng Thủy**. Trong seed 11, Hỏa Cầu gây **199**, Thủy Tiễn kích Bốc Hơi gây **1.677**, tổng **1.876** cho Boss 1.200 HP. [Giải sát thương](../src/sim/damageResolver.ts#L47) · [Bốc Hơi](../src/content/reactions.ts#L10) · [Khắc hệ Thủy](../src/content/elements.ts#L18)

### Hầm Ngục và Tháp

Hầm Ngục theo vùng có Normal, Hard và Nightmare. Ở tầng vào, công thức cho toàn bộ quái thường **190–240 HP** và Tinh Anh **780 HP** trước hệ số, kể cả vùng cuối. Chủng quái, trùm và cơ chế vùng có thể đổi. EXP của cùng cấp quái ở cùng tầng giữ nguyên giữa ba mức. Tháp dùng tầng, các Ấn Ký và Bùa Biến Dị. Boss vùng, Sinh Tồn và Thủ Hộ Giác Tỉnh có cấu hình riêng.

| Hầm Ngục Khởi Nguyên | Hệ số HP / công | HP Trùm tầng đầu | EXP Trùm | Auto Hỏa cấp 1 | Trung vị |
| --- | ---: | ---: | ---: | ---: | ---: |
| Normal | ×1,10 / ×1,05 | 1.485 | 493 | 12/12 | 24,70 s |
| Hard | ×1,45 / ×1,25 | 1.958 | 493 | 12/12 | 25,95 s |
| Nightmare | ×2,10 / ×1,55 | 2.835 | 493 | 12/12 | 27,18 s |

Ở phép thử này Nightmare có khoảng **91% HP trùm cao hơn Normal** và kéo dài **10%**. Cả ba mức có trung vị **100% HP khi hạ trùm**. Hỏa cấp 6 vẫn mặc đồ đầu đi Nightmare trong **25,77 s**. Mỗi cấp nhận ngay trong trận hồi **45% HP**, **60% Mana**, cấp **18% HP tối đa thành khiên** trước khi chạm trần các thanh. Qua tầng hồi thêm **40% HP / 60% Mana**. Hồi sinh tại tầng cho đầy HP/Mana, khiên **20%** và **1,5 giây** miễn nhiễm, giữ EXP và đồ đã nhặt. [Hệ số Hầm Ngục](../src/sim/combatSim.ts#L1663) · [Hồi phục khi lên cấp](../src/sim/combatSim.ts#L858) · [Hồi sinh](../src/sim/combatSim.ts#L1566)

| Tầng Tháp | HP trùm | Công gốc trùm | EXP toàn đội hình | Cấp sau tầng nếu dọn đủ mọi tầng từ đầu |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 4.850 | 86 | 1.816 | 3 |
| 2 | 1.788 | 40 | 2.218 | 4 |
| 3 | 3.960 | 65 | 2.621 | 5 |
| 4 | 7.508 | 90 | 3.011 | 6 |
| 5 | 12.980 | 120 | 3.414 | 7 |
| 9 | 58.575 | 295 | 5.009 | 10 |
| 11 | 100.100 | 412 | 5.814 | 11 |
| 12 | 5.063 | 83 | 6.204 | 12 |
| 15 | 19.305 | 196 | 7.411 | 14 |

Tầng 1 có thiết lập riêng. HP trùm giảm **63,1%** sang tầng 2, trong khi EXP tăng **22,1%**. Sau vòng 11 vùng, HP trùm giảm **94,9%** từ tầng 11 sang 12, trong khi EXP tăng **6,7%**. Trong 12 lượt Auto Hỏa chỉ giữ cấp 1, tầng 1 vẫn thắng **12/12** trong **29,80 s**. Cho cập nhật cấp trực tiếp cho kết quả **29,57 s** và cấp 3. Hiệu ứng lên cấp chưa làm thay đổi đáng kể thời gian tầng 1 trong mẫu này. Bảng tầng là tính theo đội hình mặc định, chưa gồm nhánh, sự kiện, lượt hồi sinh, nhiệm vụ hay ngoại tuyến. [Vòng chủ đề theo tầng](../src/sim/dungeonMap.ts#L186) · [Tăng chỉ số và ngoại lệ tầng 1](../src/sim/dungeonMap.ts#L402) · [EXP theo tầng](../src/sim/dungeonMap.ts#L683)

## 4. Trang bị, nhiệm vụ và ngoại tuyến

| Nguồn ở tầng 1 | Số địch cơ sở | EXP mỗi địch | Xác suất rơi đồ | Xác suất rơi Tím trở lên trên mỗi địch |
| --- | ---: | ---: | ---: | ---: |
| Quái thường | 12 | 58 | 22% | 1,32% |
| Tinh Anh | 3 | 209 | 62% | 34,72% |
| Trùm Tầng | 1 | 493 | 100% | 84% |

Dọn toàn bộ đội hình mặc định cho kỳ vọng **5,50 món**, gồm **2,04 món Tím trở lên**, trước pity, sự kiện và trang bị thưởng thêm. Cấp đồ rơi thường dùng `max(cấp nhân vật, 2 × tầng) + số ngẫu nhiên 0–1`, trùm có thể cộng tới 2. Sức mạnh hiệu dụng nhân cả lực nền đã tăng theo cấp đồ, độ hiếm, hệ số cấp đồ **+14%/cấp sau cấp 1**, và **+8% mỗi bậc cường hóa**. Gậy Lam tạo bằng cùng công thức có (+0) lần lượt **86** ở ilvl 5, **165** ở ilvl 10, **402** ở ilvl 20 và **1.182** ở ilvl 40. Gậy cấp 40 mạnh **7,16 lần** gậy cấp 10 ở chỉ số này. Các dòng phụ tăng riêng, và mỗi mốc +5/+10/+15 còn tăng một dòng. Đồ rơi có thể thấp hơn đồ ban đầu ở các tầng đầu do bộ khởi đầu ở ilvl 5–6. [Tỉ lệ rơi và cấp đồ](../src/sim/dungeonMap.ts#L58) · [Tạo và cường hóa trang bị](../src/sim/crafting.ts#L137) · [Sức mạnh hiệu dụng](../src/sim/characterStats.ts#L234)

Nhiệm vụ trang bị 3 Khía Cạnh có thể nhận **320 EXP ngay ở save mới** vì ba ô đã có sẵn. Thắng Aetherion cho **360 EXP**, nhận nhiệm vụ chính thêm **500**, đủ đạt cấp 2. Sau Aetherion và Sylvanus cùng hai nhiệm vụ chính, tổng từ hai vùng là **2.530 EXP**. Nếu nhận cả thưởng Khía Cạnh và mốc cấp 3, tổng lên **3.110 EXP**, đủ cấp 4. [Dữ liệu nhiệm vụ](../src/content/talents.ts#L710) · [Điều kiện ghi nhận](../src/sim/uiViewModels.ts#L167)

| Nguồn ngoại tuyến | Chu kỳ | EXP sau 1 giờ | EXP sau 8 giờ | Ví dụ cấp trước → sau 8 giờ |
| --- | ---: | ---: | ---: | ---: |
| Thám Hiểm Khởi Nguyên | 110 s | 2.912 | 23.751 | 1 → 9 |
| Hầm Ngục Ngoại Tuyến Khởi Nguyên | 150 s | 3.600 | 28.800 | 1 → 9 |
| Farm Aetherion | 95 s | 5.062 | 41.450 | 1 → 11 |
| Thám Hiểm Rừng Sinh Mệnh | 110 s | 4.320 | 35.235 | 5 → 11 |
| Farm Sylvanus | 95 s | 10.123 | 82.901 | 5 → 15 |
| Farm Chaos Prime | 95 s | 253.080 | 2.072.520 | 64 → 83 |

Bảng lấy mức cơ sở, bắt đầu đúng ngưỡng EXP của cấp và giả định đã thỏa khóa hoạt động. Thám Hiểm Khởi Nguyên là mặc định trên save mới và 8 giờ còn trả **32.729 Tinh Hoa**. Nếu cộng Đồng Hồ Cát cấp 1 **+25%** và bonus thành tích **+45%**, một lượt 8 giờ ở cùng khu cho **43.049 EXP và 59.322 Tinh Hoa**. Bonus thành tích lấy kỷ lục DPS, có thể chạm trần từ **1.100 DPS**. Lượt Aetherion seed 11 ở trên ghi **1.563 DPS** vì chỉ số ghi cả sát thương dư khi kết liễu. Ngoại tuyến từ **60 giây** được tính ít nhất 1 chu kỳ dù chu kỳ đặt 95–150 giây. Tĩnh Tâm còn cộng **25% EXP** khi đánh sau thời gian offline vượt trần. [Tính thưởng ngoại tuyến](../src/sim/offlineCalculator.ts#L30) · [Bonus thành tích](../src/content/endgame.ts#L572) · [DPS thực thi](../src/sim/combatSim.ts#L608)

## 5. Ảnh hưởng khi thay từng hệ số

| Kịch bản tính thử | Bốc Hơi lên Aetherion | Tổng hai đòn mở đầu | HP trùm |
| --- | ---: | ---: | ---: |
| Hiện tại | 1.677 | 1.876 | 1.200 |
| Pháp Lực 287 → 230 | ≈1.400 | ≈1.566 | 1.200 |
| Thưởng phản ứng +86,2% → +66,2% | ≈1.497 | ≈1.696 | 1.200 |
| Áp dụng cả hai dòng trên | ≈1.250 | ≈1.416 | 1.200 |
| Pháp Lực 200 và thưởng phản ứng +45% | ≈977 | ≈1.126 | 1.200 |

Bảng giữ các thừa số còn lại và hai đòn trong seed 11, tính tỷ lệ từ kết quả đã làm tròn. Đây là độ nhạy của một chuỗi đòn. Thời gian clear, các lượt chí mạng và hành vi Auto cần đo lại với từng cấu hình.

Về EXP, giảm 10% trên tổng thưởng tầng 1 vẫn còn khoảng **1.634 EXP**, cao hơn ngưỡng **1.351** để mở ô 3 từ save mới. Nếu mục tiêu của một kịch bản là giữ người chơi dưới cấp 3 sau khi dọn hết tầng từ 0 EXP, cả tầng chỉ có thể trả tối đa **1.350 EXP**, thấp hơn hiện tại **25,7%**, trước các thưởng khác. Thay đổi riêng EXP làm chậm mở khóa. Kết quả hạ Chaos Prime ở cấp 13 cho thấy mức độ thách thức của chiến đấu còn phụ thuộc vào sát thương và cơ chế của từng trận.

## 6. Tái lập và giới hạn

Chạy `node --import tsx scripts/audit-progression.ts`. Script dùng dữ liệu save, bộ sinh tầng, bảng rơi đồ, máy tính offline và mô phỏng chiến đấu của game. Mỗi kịch bản Auto dùng 12 seed, bước 50 ms, tối đa 180 giây, giảm hiệu ứng để tắt hitstop. Kịch bản Hầm Ngục/Tháp tính đến lúc hạ Trùm Tầng, dừng ở lần thua đầu và cập nhật chỉ số khi lên cấp cho các dòng có tăng cấp trực tiếp. Kịch bản chiến dịch giữ EXP/cổ vật chính qua từng khu, bỏ qua đồ rơi và thời gian ở Hub. Tỉ lệ thắng là kết quả mẫu mô phỏng, và thời lượng là đồng hồ chiến đấu.

Kiểm tra Chromium với save mới Hỏa xác nhận Hub hiển thị **287 Pháp Lực** và hai ô mở. Bản đồ có đủ ba mức Hầm Ngục. Khiêu chiến Aetherion rồi bật Auto giữa trận nhận **360 EXP** và mở Rừng Sinh Mệnh. Nhận nhiệm vụ chính đưa Hub lên **cấp 2, 298 Pháp Lực**. Sau đó vào Tháp tầng 1, Auto mở được Băng Thương ở ô 3 trong lượt và mở cổng chọn nhánh tới tầng 2. Mẫu thời lượng dùng kết quả Auto headless bật từ đầu.

Đã chạy `npm run lint`, `npm run build` và `node --import tsx --test` trên toàn bộ tệp test trong `src`. **125/125 test đạt**. Build thành công và Vite báo thời gian plugin Tailwind cùng nhắc đầu ra tạm ngoài workspace. Các kiểm tra chưa bao phủ playtest đánh tay có người chơi, tỉ lệ sử dụng build trong thực tế và thời lượng đầy đủ của chiến dịch bao gồm thao tác ngoài trận.
