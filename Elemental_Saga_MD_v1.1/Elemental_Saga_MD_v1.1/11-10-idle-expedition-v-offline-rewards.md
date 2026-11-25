### 10.1. Mục tiêu

Idle giúp người chơi nhận tiến triển khi không trực tiếp điều khiển, nhưng không được thay thế hoàn toàn gameplay chủ động. Offline rewards cần bổ trợ tài nguyên phổ thông và tạo động lực quay lại.

### 10.2. Ba hoạt động

| Hoạt động | Luồng | Giới hạn/điều kiện |
| --- | --- | --- |
| Offline Boss Farming | Chọn boss đã mở khóa/đã vượt qua; đặt thời gian; khi quay lại nhận EXP, Essence và vật liệu. | Không farm boss chưa mở khóa; reward theo hiệu suất mô phỏng. |
| Expedition | Chọn đội/nhân vật hoặc cấu hình; chọn tuyến; chờ thời lượng; nhận loot đặc trưng. | Có thể có nhiều tuyến nhưng giới hạn số expedition đồng thời. |
| Offline Dungeon | Chọn dungeon đã clear và đủ điều kiện auto-clear; hệ thống tính số lượt hoàn thành. | Chỉ áp dụng dungeon đã được chứng minh năng lực clear. |

### 10.3. Tính toán offline

Không mô phỏng từng frame trong thời gian offline. Khi người chơi quay lại, hệ thống lấy timestamp lần lưu cuối, tính elapsed time, áp dụng cap và tính số lượt/tiến độ có thể hoàn thành. Kết quả cần có deterministic rules hoặc seed để kiểm thử.

Offline cap đề xuất là 8 giờ, reward cơ bản 100% trong cap. Đây là giá trị cần cân bằng. Trang bị hiếm, vật phẩm độc quyền và phần thưởng có tác động lớn đến build nên có giới hạn hoặc hệ số riêng.

### 10.4. Báo cáo khi đăng nhập

- Hiển thị thời gian offline được tính và phần thời gian vượt cap nếu có.

- Hiển thị hoạt động đã hoàn thành, số lượt, tài nguyên và vật phẩm nhận được.

- Cho phép xem chi tiết loot; không yêu cầu animation kéo dài.

- Chỉ cộng thưởng một lần; lưu trạng thái claim an toàn trước khi hiển thị kết quả.

### 10.5. Rủi ro đồng hồ và save

Game offline không thể chống tuyệt đối việc chỉnh giờ hệ thống hoặc sửa save. Có thể dùng timestamp monotonic trong phiên, lưu mốc gần nhất, giới hạn elapsed time bất thường và kiểm tra tính hợp lệ của reward. Không nên tạo nền kinh tế phụ thuộc hoàn toàn vào độ chính xác của đồng hồ.
