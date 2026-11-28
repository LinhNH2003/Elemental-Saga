# Cân bằng cấp đồ, Boss và Tam Nguyên · 28/11/2026

Cột trước lấy từ bản `e51d594` ngay trước đợt chỉnh này. Cột sau dùng cùng script, build, seed và cách điều khiển trên mã đã chỉnh. Thời lượng là trung vị các lượt thắng. Mục tiêu là hạn chế mức tăng cấp đồ ở giữa và cuối game, làm Boss có thời gian thể hiện cơ chế và giữ ô phép thứ ba đáng mở.

## 1. Đường tăng cấp đồ

Cấp đồ đã nằm trong lực nền của món sinh tự động. Lực hiệu dụng sau cân bằng bằng `round(lực nền × hệ số hiếm × (1 + 0,08 × bậc cường hóa))`. Game dùng lực nền đã lưu với các món cũ. Độ hiếm, thưởng bộ và dòng phụ vẫn cộng qua công thức tương ứng. [Tính lực hiệu dụng](../src/sim/characterStats.ts#L234) · [Lực nền khi sinh đồ](../src/sim/crafting.ts#L196)

| Cấp đồ | Pháp Trượng Lam +0, trước → sau | Pháp Trượng Lam +5, trước → sau |
| ---: | ---: | ---: |
| 1 | 40 → 40 | 56 → 56 |
| 4 | 73 → 51 | 102 → 72 |
| 10 | 165 → 73 | 232 → 102 |
| 20 | 402 → 110 | 563 → 154 |
| 40 | 1.182 → 183 | 1.655 → 256 |
| 64 | 2.660 → 271 | 3.724 → 379 |
| 100 | 5.983 → 403 | 8.376 → 564 |

| Nhân vật Hỏa, 4 món Lam +0 cùng cấp, 2 INT + 1 VIT mỗi cấp | HP trước → sau | Pháp Lực trước → sau | DPS Bù Nhìn thường trước → sau |
| ---: | ---: | ---: | ---: |
| 10 | 1.878 → 1.499 | 866 → 592 | 22.889,2 → 13.412,5 |
| 30 | 5.796 → 3.320 | 3.074 → 1.296 | 99.846,9 → 43.160,7 |
| 64 | 16.388 → 6.424 | 9.642 → 2.496 | 426.302,2 → 112.242,9 |

Gậy Lam +0 từ cấp đồ 10 lên 64 tăng từ **×16,12** trước cân bằng xuống **×3,71** sau cân bằng. Ở cấp 64, build tham chiếu giảm **73,7% DPS** trên Bù Nhìn và **60,8% HP**. DPS cấp 10 trong bảng phản ánh cả hai thay đổi cấp đồ và Tam Nguyên. [Kịch bản so build](../scripts/audit-build-balance.ts)

## 2. Boss

Boss vùng dùng HP riêng trong đấu tay đôi. Các mức HP Trùm Hầm Ngục, Tháp và Sinh Tồn tiếp tục lấy cấu hình gốc. Xung Chấn Chuyển Pha bắt đầu từ Sylvanus. Các Boss cuối vào Cuồng Nộ sớm hơn, ở giây **26** cho Chaos Prime và **36** cho Chaos Prime Tuyệt Đối. Hệ số sát thương riêng của xung Cuồng Nộ ở hai trận lần lượt là **×3,70** và **×3,25** trên công đã nhân hệ số pha, so với **×1,80** trước cân bằng. [Chỉ số Boss vùng](../src/content/areas.ts) · [Thủ Hộ Giác Tỉnh](../src/content/endgame.ts) · [Xung chuyển pha và Cuồng Nộ](../src/sim/combatSim.ts)

Cấu hình tham chiếu là Hỏa cấp 1 với đồ khởi đầu cho Aetherion. Với các Boss khác, dùng bốn món Lam Thánh Điện +0 cùng cấp đề xuất và 2 INT + 1 VIT mỗi cấp. Build dùng các phép cơ bản khởi đầu và Thông Thạo 1. Mỗi cặp Boss và kiểu điều khiển chạy 12 seed, bước 50 ms, giới hạn 180 giây. Hai cột thời lượng trong bảng đều thắng **12/12** ở cả hai bản. Kịch bản có né dùng input đánh, di chuyển và né theo cảnh báo, mô phỏng thao tác đánh tay.

| Boss | Cấp build | HP trước → sau | Auto sinh tồn (s) | Đánh và né (s) | Cảnh báo Boss khởi phát, Auto sinh tồn |
| --- | ---: | ---: | ---: | ---: | ---: |
| Aetherion | 1 | 2.400 → 24.500 | 6,20 → 25,88 | 5,10 → 28,15 | 2 → 5 |
| Sylvanus | 5 | 5.600 → 47.000 | 4,70 → 13,10 | 3,10 → 9,70 | 1 → 2 |
| Ignis | 10 | 11.500 → 110.000 | 5,55 → 20,60 | 4,00 → 13,75 | 1 → 4 |
| Leviatha | 16 | 20.500 → 150.000 | 6,38 → 18,90 | 4,80 → 11,80 | 2 → 2 |
| Glacieris | 22 | 32.000 → 280.000 | 6,40 → 29,52 | 4,15 → 16,05 | 2 → 3 |
| Voltaris | 30 | 50.000 → 390.000 | 6,38 → 29,92 | 4,80 → 16,95 | 2 → 3 |
| Zephyra | 38 | 73.000 → 550.000 | 6,35 → 22,65 | 4,45 → 17,45 | 2 → 3 |
| Terranos | 44 | 101.000 → 680.000 | 6,40 → 32,10 | 4,80 → 19,90 | 2 → 3,5 |
| Solaris | 50 | 136.000 → 920.000 | 6,40 → 34,33 | 4,80 → 22,25 | 2 → 3 |
| Umbrax | 56 | 180.000 → 1.200.000 | 8,10 → 39,20 | 4,85 → 24,60 | 3 → 4,5 |
| Chaos Prime | 64 | 245.000 → 2.650.000 | 8,55 → 66,95 | 5,80 → 42,30 | 3 → 14 |
| Ignis Giác Tỉnh | 50 | 165.000 → 1.600.000 | 8,32 → 55,02 | 5,80 → 49,67 | 3 → 8 |
| Voltaris Giác Tỉnh | 55 | 225.000 → 2.050.000 | 9,40 → 73,38 | 6,30 → 50,05 | 4 → 13,5 |
| Chaos Prime Tuyệt Đối | 60 | 310.000 → 2.900.000 | 9,75 → 98,30 | 6,07 → 63,90 | 4 → 24,5 |

### Chaos Prime và giá trị của việc né

Sát thương nhận được ghi trước khi trừ khiên. HP còn lại và sát thương lấy trung vị các lượt thắng.

| Boss | Cách điều khiển | Thắng trước → sau | Thời gian thắng (s) | Sát thương nhận | HP còn lại |
| --- | --- | --- | ---: | ---: | ---: |
| Chaos Prime | Auto phản ứng | 12/12 → 10/12 | 8,50 → 51,60 | 1.827 → 4.313 | 100,0% → 100,0% |
| Chaos Prime | Auto sinh tồn | 12/12 → 12/12 | 8,55 → 66,95 | 0 → 0 | 100,0% → 100,0% |
| Chaos Prime | Đứng yên đánh | 12/12 → 12/12 | 5,80 → 43,55 | 1.172 → 10.857 | 100,0% → 59,6% |
| Chaos Prime | Đánh và né cảnh báo | 12/12 → 12/12 | 5,80 → 42,30 | 411 → 0 | 100,0% → 100,0% |
| Chaos Prime Tuyệt Đối | Auto phản ứng | 12/12 → 7/12 | 8,50 → 77,05 | 1.182 → 14.950 | 95,0% → 82,3% |
| Chaos Prime Tuyệt Đối | Auto sinh tồn | 12/12 → 12/12 | 9,75 → 98,30 | 0 → 0 | 100,0% → 100,0% |
| Chaos Prime Tuyệt Đối | Đứng yên đánh | 12/12 → 9/12 | 5,80 → 58,70 | 848 → 15.356 | 100,0% → 42,1% |
| Chaos Prime Tuyệt Đối | Đánh và né cảnh báo | 12/12 → 12/12 | 6,07 → 63,90 | 591 → 591 | 100,0% → 100,0% |

Auto ưu tiên phản ứng xuống **10/12** ở Chaos Prime và **7/12** ở Chaos Prime Tuyệt Đối. Trận Tuyệt Đối đứng yên đánh xuống **9/12**, trong khi có xử lý cảnh báo vẫn giữ **12/12**. Ở Chaos Prime thường, bộ Lam vẫn có thể đứng yên và thắng **12/12**, với HP trung vị lúc thắng còn **59,6%**. Build có né kết thúc với **100% HP** trong mẫu.

### Tuyến chính từ save mới

Với Auto ưu tiên phản ứng và đồ đầu, chỉ nhận EXP và cổ vật tuyến chính, cả 12 lượt đi tới Voltaris ở cấp 7. **0/12** qua được Voltaris trong 180 giây, so với **12/12** trước. Có **1 lượt thua và 11 lượt hết thời gian mô phỏng**. Trước đó **2/12** hoàn thành cả tuyến. Kịch bản này đo khả năng bỏ qua nâng build. Việc thay đồ, cộng điểm và làm nhiệm vụ ngoài tuyến sẽ làm kết quả thay đổi.

Aetherion cấp 1 thắng **12/12** ở cả ba hướng. Thời gian trung vị của Hỏa, Thủy và Lôi lần lượt đổi từ **5,40 → 26,77 giây**, **6,45 → 34,15 giây** và **3,80 → 26,93 giây**. Tháp tầng 1 **31,85 giây**, Hầm Ngục Khởi Nguyên Normal **31,38 giây** và Nightmare **34,88 giây** trong mẫu Hỏa cấp 1, giống trước đợt chỉnh.

## 3. Tam Nguyên ở cấp 3

Chỉ phần sát thương tăng thêm do Tam Nguyên áp dụng hệ số theo cấp. Hệ số là **28%** từ cấp 1 đến cấp 3, sau đó thêm **6 điểm phần trăm mỗi cấp**, đủ **100% ở cấp 15**. Phép chính và Linh Thú dùng cùng hệ số. Điều kiện kích hoạt, số ấn, chỉ số đòn gốc và phản ứng hai hệ dùng công thức cũ. [Bộ tính sát thương](../src/sim/damageResolver.ts) · [Ứng dụng trong chiến đấu](../src/sim/combatSim.ts)

| Hướng ở cấp 3 | DPS hai ô, cả hai bản | DPS ba ô trước → sau | Hệ số tăng khi thêm ô trước → sau | Số Tam Nguyên trong 30 giây |
| --- | ---: | ---: | ---: | ---: |
| Hỏa | 1.286,0 | 3.032,7 → 1.842,7 | ×2,36 → ×1,43 | 13 → 13 |
| Thủy | 907,1 | 2.264,7 → 1.500,5 | ×2,50 → ×1,65 | 15 → 15 |
| Lôi | 1.289,2 | 2.677,2 → 1.858,5 | ×2,08 → ×1,44 | 16 → 16 |

Bù Nhìn thường dùng seed mặc định của game và Linh Thú cấp 1. Khi giữ cấp 3, ô thứ ba vẫn tăng **43–65% DPS**, so với **108–150%** trước. Trên Bù Nhìn 400 giáp, hướng Hỏa thêm ô thứ ba đưa DPS từ **241,3 lên 390,8** sau cân bằng, tương đương **+62,0%**.

## Kiểm chứng

- `node --import tsx scripts/audit-build-balance.ts` và `node --import tsx scripts/audit-progression.ts --arena-balance`. Dùng cùng hai script tại `e51d594` để tái lập cột trước.
- `npm run lint`, `npm run build`, `git diff --check` và **136/136 test** đạt.
- Chromium xác nhận Viện Nghiên Cứu hiển thị **28% phần sát thương cộng thêm từ Tam Nguyên** với save mới và HP Aetherion khớp giữa Bản Đồ và HUD khi vào trận (**24.500**).
- Các lượt có lệnh đánh và né là mô phỏng ở bước cố định. Chưa có số liệu playtest người chơi thực, thời gian farm ngoài chiến đấu hoặc độ bền của các build Thần Thoại tối ưu.
