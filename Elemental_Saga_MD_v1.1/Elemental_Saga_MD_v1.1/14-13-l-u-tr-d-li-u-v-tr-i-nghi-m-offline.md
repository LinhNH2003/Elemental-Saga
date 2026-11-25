### 13.1. Lưu cục bộ

IndexedDB được đề xuất làm kho save chính vì hỗ trợ dữ liệu có cấu trúc và dung lượng lớn hơn LocalStorage. LocalStorage chỉ nên dùng cho tùy chọn nhỏ nếu cần. Persistence layer phải độc lập với UI và simulation.

### 13.2. Save Schema

| Nhóm dữ liệu | Nội dung |
| --- | --- |
| metadata | Save version, createdAt, updatedAt, playTime, lastOfflineTimestamp. |
| player | Level, EXP, base stats, current resources, currencies. |
| progression | Unlocked zones, bosses, dungeons, quests, achievements. |
| magic | Unlocked spells, equipped spells, mastery, aspects, reaction journal. |
| inventory | Items, equipment slots, materials, relics, item IDs. |
| idle | Active expeditions, selected farming activity, last claim state. |
| settings | Audio, graphics, control preferences, language. |

### 13.3. Autosave và transaction

Autosave tại các mốc quan trọng: nhận thưởng, nâng cấp, thay trang bị, mở khóa, hoàn thành quest và thay đổi cài đặt. Với thao tác tiêu hao tài nguyên, cập nhật inventory và currency cần được ghi theo transaction để tránh trường hợp trừ tiền nhưng không nhận vật phẩm.

### 13.4. Export/Import

- Export tạo file JSON có version và metadata.

- Import phải validate schema, kiểm tra dữ liệu bắt buộc và cảnh báo nếu save không tương thích.

- Trước khi import cần tạo backup save hiện tại.

- Không chấp nhận object có giá trị âm, ID trùng hoặc item không hợp lệ.

- Hiển thị lỗi dễ hiểu và không ghi đè save tốt nếu import thất bại.

### 13.5. Migration và phục hồi

Mỗi phiên bản save cần có migration function từ version cũ sang version mới. Migration phải có test fixture cho các version quan trọng. Nếu dữ liệu hỏng, hệ thống nên thử backup gần nhất và thông báo rõ; không tự âm thầm reset tiến trình.

### 13.6. Save Slot

CHỜ XÁC NHẬN số lượng save slot. R&D cần đề xuất cách lưu nhiều profile, cách đặt tên, xóa slot và backup. Việc reset phải có xác nhận hai bước hoặc yêu cầu nhập từ khóa để tránh thao tác nhầm.
