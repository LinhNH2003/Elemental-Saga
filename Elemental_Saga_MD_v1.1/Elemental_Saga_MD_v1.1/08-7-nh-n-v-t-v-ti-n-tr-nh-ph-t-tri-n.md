### 7.1. Player State

Player State quản lý các giá trị nền và tiến trình: level, EXP, HP, mana, shield, currency, chỉ số, phép đã mở, trang bị, inventory, aspect, reaction đã khám phá và các cờ mở khóa. Các giá trị này phải được validate khi load save.

### 7.2. Nhóm chỉ số

| Nhóm | Chỉ số | Tác động |
| --- | --- | --- |
| Offense | Spell Power, Crit Chance, Crit Damage | Tăng hiệu quả gây sát thương. |
| Elemental | Element Damage, Reaction Damage, Penetration | Tăng hiệu quả theo nguyên tố hoặc reaction. |
| Resource | Max Mana, Mana Regen, Cost Reduction | Điều chỉnh nhịp sử dụng phép. |
| Defense | HP, Defense, Resistance, Shield Strength | Tăng khả năng sống sót. |
| Utility | Cast Speed, Cooldown Reduction, Move/Evasion | Tăng tính linh hoạt. |

Cần xác định stat nào là base stat, stat nào cộng từ item, stat nào có diminishing returns và giới hạn tối đa. UI nên cho xem nguồn đóng góp để người chơi hiểu vì sao chỉ số thay đổi.

### 7.3. Character Level và EXP

Đề xuất level cap 100. EXP cần được phân phối theo hoạt động và vùng; level up có phản hồi rõ, tăng một phần chỉ số nền và/hoặc mở khóa hệ thống. Tránh để level chỉ tăng damage mà không mở lựa chọn mới.

| Mốc | Mục tiêu mở khóa tham khảo |
| --- | --- |
| 1–10 | Hướng dẫn, phép cơ bản, Hub và boss đầu. |
| 11–20 | Talent cơ bản, dungeon và nghiên cứu reaction. |
| 21–40 | Spell mastery, vùng mới, build có định hướng. |
| 41–60 | Relic, gear set, dungeon khó. |
| 61–80 | Nội dung endgame trung cấp, boss nhiều phase. |
| 81–100 | Endgame, thử thách build và phần thưởng sưu tầm. |

### 7.4. Talent Tree

Talent Tree cho phép đầu tư điểm vào nhánh chung và nhánh nguyên tố. Talent cần có prerequisite, cost, rank, effect và respec rule. Mỗi nhánh nên tạo hướng build khác nhau, không có đường nâng tối ưu tuyệt đối.

### 7.5. Build Presets

Build preset lưu cấu hình chiến đấu hoàn chỉnh: năm phép, aspect, trang bị, relic và chiến thuật Auto. Khi chuyển build, hệ thống cần kiểm tra vật phẩm đang được trang bị ở preset khác, điều kiện mở khóa và nội dung hiện tại. Số preset đề xuất là năm nhưng CHỜ XÁC NHẬN.

### 7.6. Các lớp tiến trình

- Character Level: tiến trình tổng thể, mở khóa vùng và hệ thống.

- Spell Mastery: tiến trình riêng của từng phép.

- Equipment Upgrade: tiến trình nâng cấp item.

- Research Progress: tiến trình khám phá reaction/aspect và nghiên cứu nguyên tố.

Các lớp tiến trình nên có nguồn XP/tài nguyên riêng hoặc quy tắc chuyển đổi rõ, tránh một hoạt động duy nhất tối ưu cho tất cả.
