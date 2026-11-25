Tài liệu này là bản mở rộng từ tài liệu tổng hợp chức năng v1.0. Mục tiêu không chỉ liệt kê tính năng mà còn giải thích tính năng được tạo ra để làm gì, người chơi tương tác ra sao và hệ thống cần bảo đảm điều gì.

| Nhãn | Cách hiểu và cách xử lý |
| --- | --- |
| ĐÃ CHỐT | Định hướng sản phẩm đã thống nhất. Nhóm phát triển cần giữ làm baseline, trừ khi phát hiện xung đột kỹ thuật hoặc vấn đề trải nghiệm và có đề xuất thay đổi được duyệt. |
| ĐỀ XUẤT | Thiết kế chi tiết được bổ sung để biến ý tưởng thành hệ thống có thể triển khai. R&D cần đánh giá, phản biện và đề xuất phương án tối ưu. |
| CHỜ XÁC NHẬN | Quyết định cần chủ sản phẩm xác nhận trước khi đóng phạm vi. Không tự động xem là yêu cầu bắt buộc. |
| MỤC TIÊU THAM KHẢO | Số lượng, tỷ lệ, thời lượng, công thức hoặc ngưỡng hiệu năng ban đầu. Cần prototype, mô phỏng và playtest để hiệu chỉnh. |

Phạm vi: game single-player, định hướng web/browser, chơi offline và lưu cục bộ. Không bao gồm multiplayer, PvP, server authoritative, giao dịch trực tuyến hoặc live-service bắt buộc, trừ khi được bổ sung ở phiên bản sau.

Nguyên tắc thẩm định: R&D cần chỉ rõ phần nào tái sử dụng từ code hiện tại, phần nào cần refactor, phần nào cần làm mới; đồng thời nêu phụ thuộc, rủi ro, ước lượng và phương án giảm phạm vi.

### 0.1. Đầu ra mong đợi từ nhóm R&D

- Báo cáo audit hiện trạng source code và đối chiếu từng hệ thống với tài liệu.

- Đề xuất kiến trúc đích, data schema, luồng sự kiện và ranh giới module.

- Đề xuất phạm vi MVP/vertical slice cùng tiêu chí hoàn thành.

- Ước lượng nhân lực, thời gian, độ khó và rủi ro cho từng nhóm tính năng.

- Danh sách câu hỏi còn thiếu, điểm xung đột và quyết định cần chủ sản phẩm xác nhận.
