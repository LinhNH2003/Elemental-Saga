# AI né và cơ chế Boss · So sánh trước và sau

Ngày 28/11/2026. Cột Trước dùng bản cân bằng ngay trước chỉnh AI, khi tuyến chính thắng 12/12. Cột Sau dùng bản tại thời điểm hoàn tất đợt chỉnh AI. Hai bản chạy cùng [script](../scripts/audit-progression.ts), 12 seed, bước 50 ms, tối đa 180 giây mỗi trận. Các bảng dùng trung vị. Sát thương nhận tính cả phần bị khiên hấp thụ và cộng dồn qua trận. Thời gian chỉ tính các lượt thắng.

## Luật chiến đấu đã sửa

- Auto trong đấu trường phản ứng sau khi cảnh báo xuất hiện. Khi còn khoảng 0,28 giây, Auto mới cân nhắc dùng Né nếu vẫn ở vùng nguy hiểm. Ưu Tiên Phản Ứng giữ phép đang niệm và kiểm tra lại sau 0,20 giây. Sinh Tồn kiểm tra sớm hơn, có thể bỏ phép đang niệm và chờ qua thời điểm nguy hiểm mới niệm tiếp.
- Trong đấu trường Boss, thưởng Né Hoàn Hảo chỉ áp dụng sát thời điểm va chạm hoặc khi đang dùng miễn nhiễm của cú né. Miễn nhiễm từ Tuyệt Kỹ vẫn chặn sát thương.
- Boss vùng và Thủ Hộ Giác Tỉnh từ cấp đề xuất 16 dùng Xung Chấn Chuyển Pha có cảnh báo 1,15 giây và thanh thời gian. Người chơi có thể đi ra khỏi vòng hoặc né. Xung chấn đã bắt đầu tiếp tục cả khi Boss bị choáng hay phá thế.
- Cuồng Nộ toàn sân lặp mỗi 6 giây. Chaos Prime vùng bắt đầu Cuồng Nộ từ giây 79 thay cho 85. Nếu xung chấn chuyển pha và Cuồng Nộ cùng đến hạn, xung chấn đi trước và Cuồng Nộ chừa thời gian hồi Né.

Nguồn triển khai [Mô phỏng chiến đấu](../src/sim/combatSim.ts) · [Chaos Prime](../src/content/areas.ts#L579) · [Cảnh báo trên HUD](../src/ui/combat/CombatHud.tsx#L1055)

## Chaos Prime với build yếu

Hỏa cấp 13, đồ Thường khởi đầu, Thông Thạo 1, chưa phân điểm, đã nhận cổ vật nhiệm vụ chính của các vùng trước. Mỗi dòng bắt đầu trực tiếp ở Chaos Prime với cùng build. Kịch bản đánh tay tắt Auto và gửi lệnh chiến đấu qua đầu vào của game. Cả hai kịch bản đánh tay dùng cùng cách chọn phép. Kịch bản né đọc cảnh báo, đi khỏi vùng hoặc nhấn Né gần lúc đòn rơi.

| Cách đánh | Thắng trước → sau | Thời gian thắng trước → sau | Sát thương nhận trước → sau | Né hoàn hảo trước → sau |
| --- | ---: | ---: | ---: | ---: |
| Auto Ưu Tiên Phản Ứng | 12/12 → 4/12 | 97,53 → 100,65 s | 0 → 3.236 | 3 → 1 |
| Auto Sinh Tồn | 12/12 → 12/12 | 113,22 → 108,78 s | 0 → 0 | 4 → 6,5 |
| Đánh tay chỉ niệm phép | 10/12 → 2/12 | 90,20 → 78,07 s | 2.545 → 4.250 | 0 → 0 |
| Đánh tay chủ động né | 12/12 → 12/12 | 85,07 → 85,32 s | 0 → 0 | 1 → 4 |

Ở cấu hình mới, đánh tay chủ động né thắng nhanh hơn Auto Sinh Tồn **23,46 giây** ở trung vị. Khi Auto Ưu Tiên Phản Ứng thua, Boss còn trung vị **23,66% HP**. So sánh thời gian ở dòng chỉ niệm phải tính đến việc bản mới chỉ có hai lượt thắng.

## Kiểm tra các mốc khác

| Kịch bản | Cách đánh | Thắng trước → sau | Sát thương nhận trước → sau |
| --- | --- | ---: | ---: |
| Aetherion, Hỏa cấp 1 | Auto Ưu Tiên Phản Ứng | 12/12 → 12/12 | 0 → 0 |
| Aetherion, Hỏa cấp 1 | Đánh tay chủ động né | 12/12 → 12/12 | 0 → 0 |
| Leviatha, đồ khởi đầu cấp 4 | Đánh tay chỉ niệm phép | 12/12 → 12/12 | 217 → 415 |
| Leviatha, đồ khởi đầu cấp 4 | Đánh tay chủ động né | 12/12 → 12/12 | 0 → 0 |
| Umbrax, đồ khởi đầu cấp 11 | Auto Ưu Tiên Phản Ứng | 12/12 → 10/12 | 0 → 1.579 |
| Umbrax, đồ khởi đầu cấp 11 | Đánh tay chủ động né | 12/12 → 12/12 | 0 → 0 |
| Chaos Prime, cấp 64 với bốn món Lam và đã phân INT/VIT | Auto Ưu Tiên Phản Ứng | 12/12 → 12/12 | 0 → 1.827 |
| Chaos Prime, cấp 64 với bốn món Lam và đã phân INT/VIT | Đánh tay chủ động né | 12/12 → 12/12 | 0 → 411 |

Trong lượt chạy **toàn tuyến** bằng Auto Ưu Tiên Phản Ứng, số lượt hoàn thành 11 Boss giảm **12/12 → 2/12**. Hai lượt dừng ở Umbrax và tám lượt dừng ở Chaos Prime. Phép thử này khác bảng đấu Chaos Prime riêng vì chỉ những seed qua hết Boss trước mới vào được vùng cuối. Auto Hỏa cấp 1 tại Tháp tầng 1 vẫn thắng **12/12**, trung vị **31,85 giây** và **924 EXP** ở cả hai bản.

## Kiểm chứng

- Chạy `node --import tsx scripts/audit-progression.ts` trên hai bản mã. Không có lượt nào chạm giới hạn 180 giây ở bảng Chaos Prime.
- `npm run lint`, `npm run build` và **133/133 test** đạt. Test mới kiểm tra thoát xung chấn bằng di chuyển, cách hai chiến thuật Auto xử lý lúc đang niệm và việc miễn nhiễm từ Tuyệt Kỹ không cộng thưởng Né Hoàn Hảo. Build có nhắc đầu ra tạm và thời gian plugin Tailwind.
- Chromium dùng save kiểm thử riêng. Đánh Aetherion với Auto tắt, dùng phím phép và Né, giao diện xác nhận chiến thắng. Đánh tay thắng Leviatha và thấy thanh cảnh báo Xung Chấn Chuyển Pha. Di chuyển ra khỏi vòng giữ HP **924/1.086** qua thời điểm xung chấn nổ. Bấm đánh lại và bật Auto cũng hạ được Leviatha.
- Đánh tay trong các bảng là lệnh đầu vào lặp được. Kiểm tra Chromium xác nhận luồng điều khiển và cảnh báo. Chưa có mẫu playtest đánh tay từ người chơi qua toàn chiến dịch.
