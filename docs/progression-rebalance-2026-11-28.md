# Elemental Saga · Kết quả cân bằng tiến trình

Ngày 28/11/2026. So sánh bản `80ca5e6` với bản cân bằng tại thời điểm đo. Hai bản dùng cùng [script mô phỏng](../scripts/audit-progression.ts), 12 seed mỗi cấu hình, bước 50 ms và giới hạn 180 giây mỗi trận. Mô phỏng chạy Auto `reaction_first`, giảm hiệu ứng để tắt hitstop, dừng khi thua và giữ nguyên trang bị trong mỗi phép đo. Các thời lượng là trung vị các lượt thắng.

## Khởi đầu và EXP

| Chỉ số | Trước | Sau |
| --- | ---: | ---: |
| HP Hỏa cấp 1 | 896 | 654 |
| Pháp Lực Hỏa cấp 1 | 287 | 111 |
| Mana tối đa / hồi Mana mỗi giây | 145 / 17 | 130 / 14 |
| Thưởng sát thương phản ứng Hỏa | +86,2% | +36,2% |
| Đòn Bốc Hơi đầu tiên lên Aetherion, seed 11 | 1.677 | 540 |
| Aetherion + nhiệm vụ Chương I | 860 EXP | 460 EXP |
| Nhiệm vụ 3 Khía Cạnh | 320 EXP | 100 EXP |
| Tháp tầng 1, EXP toàn đội hình | 1.816 | 1.125 |
| Tháp tầng 1, EXP Auto thực nhận và cấp sau lượt | 1.491 · cấp 3 | 924 · cấp 2 |
| Thám Hiểm Khởi Nguyên 8 giờ, từ cấp 1 | 23.751 EXP · cấp 9 | 6.786 EXP · cấp 5 |
| Thám Hiểm 8 giờ với Đồng Hồ Cát cấp 1 và Clear-Speed tối đa | 43.049 EXP · cấp 11 | 10.603 EXP · cấp 6 |
| Hầm Ngục Ngoại Tuyến Khởi Nguyên 8 giờ | 28.800 EXP | 7.680 EXP |
| Farm Aetherion 8 giờ | 41.450 EXP | 7.272 EXP |
| Farm Chaos Prime 8 giờ | 2.072.520 EXP | 236.340 EXP |
| Thưởng Thám Hiểm ở giây thứ 60 | 91 EXP | Chưa đủ chu kỳ |
| Trần Clear-Speed | +45%, đạt từ 1.100 DPS | +25%, đạt từ 2.400 DPS |

Save mới có bốn món Thường cấp 1, chưa kích hoạt thưởng bộ và nhận Trái Tim Lăng Kính qua nhiệm vụ. Save đang chơi giữ đồ và cổ vật đã có. Mỗi lượt offline cần đủ chu kỳ đầu. Kỷ lục DPS mới dùng lượng HP đã thực sự rút khỏi địch, giảm tác động của sát thương dư. Tinh Hoa cơ sở của Thám Hiểm Khởi Nguyên 8 giờ vẫn là **32.729**. [Trang bị](../src/content/equipment.ts#L73) · [Nhiệm vụ](../src/content/talents.ts#L710) · [Ngoại tuyến](../src/sim/offlineCalculator.ts#L30)

## Boss vùng theo tuyến chính

Nhân vật Hỏa bắt đầu từ cấp 1, giữ đồ ban đầu, giữ Thông Thạo 1 và để điểm chưa cộng. Sau mỗi trận nhận EXP Boss cùng EXP và cổ vật từ nhiệm vụ chính nếu có. Mỗi dòng thắng 12/12 ở cả hai bản.

| Boss | HP trước → sau | Công trước → sau | Cấp vào trước → sau | Thời gian trước → sau |
| --- | ---: | ---: | ---: | ---: |
| Aetherion | 1.200 → 2.400 | 34 → 42 | 1 → 1 | 1,20 → 5,40 s |
| Sylvanus | 2.600 → 5.600 | 48 → 68 | 2 → 2 | 2,60 → 11,85 s |
| Ignis | 4.800 → 11.500 | 68 → 100 | 3 → 3 | 4,15 → 13,07 s |
| Leviatha | 7.800 → 20.500 | 84 → 140 | 5 → 4 | 6,15 → 16,92 s |
| Glacieris | 11.800 → 32.000 | 102 → 185 | 6 → 6 | 6,15 → 15,10 s |
| Voltaris | 17.500 → 50.000 | 128 → 230 | 7 → 7 | 6,72 → 26,10 s |
| Zephyra | 24.000 → 73.000 | 148 → 280 | 8 → 8 | 5,55 → 31,90 s |
| Terranos | 29.500 → 101.000 | 162 → 340 | 9 → 9 | 10,25 → 52,30 s |
| Solaris | 35.500 → 136.000 | 180 → 410 | 10 → 10 | 9,95 → 60,42 s |
| Umbrax | 42.500 → 180.000 | 198 → 490 | 12 → 11 | 10,25 → 81,85 s |
| Chaos Prime | 52.000 → 245.000 | 220 → 580 | 13 → 13 | 13,35 → 97,53 s |

Boss đấu trường lên đòn sớm hơn. Đòn gây sát thương lớn dừng tại ngưỡng chuyển pha để cơ chế pha sau được khởi tạo. Từ Boss có cấp đề xuất 16, Cuồng Nộ có cảnh báo toàn sân và đòi né đúng nhịp, kể cả khi đang khống chế Boss. Trong tuyến chính, số đòn Boss khởi phát ở trung vị tăng **0 → 1** với Aetherion và **1 → 8** với Chaos Prime. Auto vẫn né được phần lớn đòn. Trung vị sát thương nhận của Chaos Prime vẫn là **0**. [Dữ liệu Boss](../src/content/areas.ts#L160) · [Mô phỏng chiến đấu](../src/sim/combatSim.ts)

### Auto với bộ Lam đúng cấp và điểm đã phân

Mỗi build mặc bốn món Lam bộ Hỗn Hợp bằng cấp nhân vật, Thông Thạo 1, cộng 2 INT và 1 VIT mỗi cấp. Mỗi dòng vẫn thắng 12/12. Các trận Thủ Hộ dùng cấu hình cấp đề xuất của từng Boss.

| Kịch bản | Trước | Sau |
| --- | ---: | ---: |
| Sylvanus, cấp 5 | 2,40 s | 4,00 s |
| Leviatha, cấp 16 | 2,40 s | 5,90 s |
| Zephyra, cấp 38 | 1,80 s | 5,90 s |
| Chaos Prime, cấp 64 | 1,80 s | 6,95 s |
| Ignis Giác Tỉnh, cấp 50 | 1,20 s | 7,35 s |
| Voltaris Giác Tỉnh, cấp 55 | 1,20 s | 7,35 s |
| Chaos Prime Tuyệt Đối, cấp 60 | 1,20 s | 7,78 s |

## Hầm Ngục và Tháp

| Hầm Ngục Khởi Nguyên, Auto Hỏa cấp 1 | Thời gian trước → sau | Sát thương nhận trước → sau | EXP nhận trước → sau |
| --- | ---: | ---: | ---: |
| Normal | 24,70 → 31,38 s | 0 → 33 | 1.491 → 924 |
| Hard | 25,95 → 31,57 s | 0 → 39 | 1.491 → 1.020 |
| Nightmare | 27,18 → 34,88 s | 0 → 80 | 1.491 → 1.087 |

Cả ba mức vẫn thắng 12/12. Hard đánh dồn dập hơn với khoảng cách giữa đòn bằng 90% Normal, Nightmare bằng 80% Normal trước tác động từ cơ chế từng địch. Thưởng EXP lần lượt là **+10%** và **+18%**. Quái và EXP Hầm Ngục tăng theo vùng. Qua Hầm Ngục theo vùng ghi nhận tiến trình của hoạt động đó. Kỷ lục Tháp lấy từ lượt chạy Tháp. [Hệ số độ khó](../src/sim/dungeonMap.ts#L40) · [Ghi tiến trình](../src/App.tsx#L592)

| Tầng Tháp | HP trùm trước → sau | Công gốc trước → sau | EXP toàn tầng trước → sau | Thời gian Auto trước → sau |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 4.850 → 3.100 | 86 → 61 | 1.816 → 1.125 | 29,57 → 31,85 s |
| 2 | 1.788 → 4.681 | 40 → 72 | 2.218 → 1.588 | 22,92 → 25,43 s |
| 5 | 12.980 → 15.559 | 120 → 109 | 3.414 → 3.414 | 23,85 → 25,27 s |
| 11 | 100.100 → 60.372 | 412 → 198 | 5.814 → 5.814 | 27,70 → 25,45 s |
| 12 | 5.063 → 70.581 | 83 → 215 | 6.204 → 6.204 | 22,02 → 29,50 s |
| 15 | 19.305 → 105.661 | 196 → 266 | 7.411 → 7.411 | — |

Tầng 1 bắt đầu từ save mới và cập nhật cấp ngay trong lượt. Các tầng 2, 5, 11 và 12 đo riêng với build Lam lần lượt ở cấp 3, 8, 20 và 20. Tất cả thắng 12/12. HP và công tăng theo tầng dù Boss đổi vùng. Điểm gãy 11 → 12 đổi từ **−94,9% HP** thành **+16,9% HP**. Khi lên cấp giữa trận, hồi **25% HP, 45% Mana** và nhận khiên bằng **12% HP tối đa**. Qua tầng hồi **25% HP, 45% Mana**. [Đường cong tầng](../src/sim/dungeonMap.ts#L402) · [Hồi phục](../src/sim/combatSim.ts#L861)

## Kiểm chứng

- Chạy `node --import tsx scripts/audit-progression.ts` trên mã gốc và bản cân bằng. Có thể dùng cùng script với một bản trích xuất `src` và `package.json` từ `80ca5e6` để tái lập cột Trước.
- `npm run lint`, `npm run build` và **130/130 test** đạt. Có test cho pha boss chống kết liễu xuyên ngưỡng, Cuồng Nộ né đúng nhịp, DPS bỏ sát thương dư, chu kỳ ngoại tuyến và đường tăng chỉ số xuyên hai lần đổi vòng Tháp. Vite báo thời gian Tailwind và nhắc đầu ra tạm ngoài workspace.
- Chromium trên save Hỏa mới hiển thị **111 Pháp Lực**. Auto tầng 1 mở cổng trong khi ô 3 còn khóa, tải được tầng 2 qua chọn nhánh và lưu tầng mới khi về Hub. Tua 10 giờ bằng công cụ kiểm thử cho báo cáo **261 chu kỳ**, tính **8 giờ** thưởng và **18 phút Tĩnh Tâm** từ 2 giờ vượt trần. Lượt này nhận **7.410 EXP** sau khi đã có bonus Clear-Speed.
- Tỷ lệ thắng là tỷ lệ trong mẫu Auto. Kiểm thử mô phỏng xác nhận đứng yên nhận sát thương Cuồng Nộ và né đúng nhịp tránh được đòn. Chưa có dữ liệu playtest đánh tay qua toàn chiến dịch.
