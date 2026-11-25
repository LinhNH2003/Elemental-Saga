### 3.1. Sanctuary – Thánh Điện Khởi Nguyên

Sanctuary là nơi người chơi quay về sau hoạt động. Hub cần tạo cảm giác là căn cứ phát triển của nhân vật, không chỉ là một menu 3D. Người chơi có thể nhìn thấy các công trình, NPC, cổng dịch chuyển và khu trưng bày; những chức năng chưa mở khóa có thể được hiển thị ở trạng thái khóa để tạo mục tiêu.

| Công trình | Luồng sử dụng chi tiết | Dữ liệu/đầu ra chính |
| --- | --- | --- |
| Thư Viện Phép Thuật | Mở danh sách phép theo nguyên tố; xem mô tả, chỉ số, điều kiện mở khóa; chọn phép để trang bị; nâng mastery nếu đủ điều kiện. | Spell collection, equipped slots, mastery level, upgrade costs. |
| Viện Nghiên Cứu Nguyên Tố | Tra cứu reaction đã biết; xem điều kiện và hiệu ứng; thử nghiệm kết hợp; quản lý aspect; theo dõi tiến độ khám phá. | Reaction journal, research progress, aspects, experiment history. |
| Lò Rèn Huyền Thuật | Chọn item; xem chỉ số hiện tại và sau nâng cấp; nâng cấp/reroll/imprint/rarity upgrade; tháo dỡ vật phẩm không cần. | Inventory changes, currency/material consumption, item affixes. |
| Điện Thờ Cổ Vật | Xem relic đã sở hữu; so sánh hiệu ứng; trang bị hoặc nâng cấp relic theo giới hạn slot được thiết kế. | Relic collection, equipped relics, relic levels. |
| Bảng Nhiệm Vụ | Nhận nhiệm vụ, theo dõi mục tiêu, xem điều kiện và phần thưởng; nhận thưởng khi hoàn thành. | Quest state, objective progress, reward claims. |
| Cổng Viễn Chinh | Chọn vùng, dungeon, boss, survival hoặc expedition; xem điều kiện mở khóa và phần thưởng dự kiến. | Unlocked activities, selected activity, difficulty. |
| Khu trưng bày | Xem boss đã đánh bại, chiến tích, gear hiếm và vật phẩm sưu tầm. | Codex/display state, achievements. |

### 3.2. Nguyên tắc mở khóa Hub

Không nên mở toàn bộ công trình ngay từ đầu. Tutorial giới thiệu từng chức năng đúng thời điểm người chơi cần nó. Ví dụ: mở Thư Viện sau khi nhận phép thứ hai; mở Viện Nghiên Cứu sau khi kích hoạt reaction đầu tiên; mở Lò Rèn sau khi nhận trang bị có thể nâng cấp.

- Mỗi công trình có trạng thái Locked, Available hoặc Upgradable/Has New Content.

- Thông báo mở khóa cần giải thích lợi ích và dẫn người chơi đến hành động đầu tiên.

- Không bắt buộc người chơi đi bộ qua toàn bộ Hub mỗi lần; có thể cung cấp fast travel hoặc menu truy cập nhanh.

- Hub cần tối ưu để không tạo thời gian chờ hoặc animation dài giữa các hoạt động.

### 3.3. Bản đồ và vùng

Mô hình đề xuất gồm một khu khởi đầu, chín vùng nguyên tố và một khu endgame. Mỗi vùng cần có bảng màu, môi trường, loại quái, cơ chế địa hình, boss và vật liệu đặc trưng.

| Vùng | Chủ đề | Điểm khác biệt cần có |
| --- | --- | --- |
| Origin Plains | Khu khởi đầu | Hướng dẫn cơ chế, quái hỗn hợp, không gây áp lực. |
| Life Forest | Thực vật | Dây leo, vùng độc, cây hồi phục hoặc sinh vật tăng trưởng. |
| Fire Hell | Hỏa | Dung nham, vùng nhiệt, bùng nổ theo chu kỳ. |
| Water Palace | Thủy | Dòng chảy, vùng làm chậm, thủy triều hoặc lớp nước. |
| Ice Realm | Băng | Mặt đất trơn, đóng băng, vùng lạnh tích tụ. |
| Lightning Storm | Lôi | Điểm sét đánh, chuỗi điện, vật thể dẫn điện. |
| Wind Sky Isles | Phong | Nền tảng bay, gió đẩy/kéo, vùng nguy hiểm trên không. |
| Earth Domain | Thổ | Tường chắn, đá rơi, giáp và địa hình phá hủy. |
| Light Sanctuary | Quang | Vùng thanh tẩy, ánh sáng theo chu kỳ, lá chắn. |
| Dark Realm | Ám | Bóng tối, nguyền rủa, vùng suy yếu hoặc hút năng lượng. |
| Chaos Abyss | Endgame đa nguyên tố | Kết hợp cơ chế của nhiều vùng, biến thể boss và thử thách build. |

Lưu ý: vùng Quang và Ám nên tách riêng để bảo đảm đủ không gian cho cả chín nguyên tố. Nếu nguồn lực hạn chế, có thể dùng chung một map nhưng phải chia thành hai khu/biome có cơ chế và boss khác biệt.
