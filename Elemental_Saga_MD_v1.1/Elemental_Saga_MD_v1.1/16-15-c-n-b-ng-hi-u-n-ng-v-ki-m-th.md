### 15.1. Balance methodology

Không cân bằng chỉ dựa vào cảm giác của người thiết kế. R&D cần tạo công cụ chạy mô phỏng nhiều build, boss và điều kiện để so sánh clear time, win rate, mana efficiency, damage contribution và survivability.

### 15.2. Chỉ số cần theo dõi

- Thời gian trung bình để clear boss theo level/build.

- Tỷ lệ thắng theo nguyên tố và chiến thuật Auto.

- Damage contribution của direct hit, DoT và reaction.

- Mana downtime và số lần không thể cast.

- Tỷ lệ sử dụng từng phép/aspect/relic.

- Số lần chết và nguyên nhân chính.

- Giá trị tài nguyên kiếm/tiêu theo giờ.

- Thời gian để mở khóa các mốc tiến trình.

### 15.3. Mục tiêu thời lượng tham khảo

| Mốc tiến trình | Thời lượng tham khảo | Điều kiện đánh giá |
| --- | --- | --- |
| Tutorial | 0–2 giờ | Người chơi hiểu Hub, phép, reaction và Auto/Manual. |
| Chapter đầu | 2–5 giờ | Mở được một số vùng và boss mới. |
| Khám phá nguyên tố | 5–12 giờ | Người chơi thử nhiều nguyên tố/reaction. |
| Build cơ bản | 12–20 giờ | Có build có chủ đích, mastery và gear. |
| Dungeon cao | 20–30 giờ | Người chơi cần tối ưu build và cơ chế. |
| Hoàn thành story | 30–40 giờ | Campaign và boss chính hoàn tất. |
| Collection/endgame | 40–50 giờ | Mục tiêu sưu tầm và thử thách dài hạn. |

Các con số là mục tiêu định hướng, không phải cam kết. Cần kiểm chứng qua playtest; nếu thời lượng tăng nhưng quyết định gameplay không tăng thì đó không phải tiến triển tốt.

### 15.4. QA và test cases

- Test mọi cặp reaction và bộ ba reaction hợp lệ, bao gồm thứ tự áp dụng khác nhau.

- Test status stack, refresh, consume, immunity và cleanse.

- Test Auto AI khi thiếu mana, cooldown đồng thời, boss phase transition và nhiều mục tiêu.

- Test save khi đóng tab đột ngột, reload, import sai, migration và quota IndexedDB.

- Test offline elapsed âm, quá cap, timestamp bất thường và claim trùng.

- Test hiệu năng với nhiều projectile, particle, shader và boss summon.

- Test thao tác nâng cấp/reroll khi tài nguyên vừa đủ, thiếu một đơn vị hoặc click liên tục.

### 15.5. Performance

Mục tiêu desktop 60 FPS là mục tiêu tham khảo, cần xác định cấu hình máy và trình duyệt chuẩn. Cần pooling projectile/particle, giới hạn VFX đồng thời, cleanup GPU resources, giảm shader cost và có quality presets. Nếu hỗ trợ mobile, cần một ngân sách hiệu năng riêng.
