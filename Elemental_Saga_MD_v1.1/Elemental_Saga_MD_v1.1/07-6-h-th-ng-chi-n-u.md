### 6.1. Cấu trúc một trận

Một encounter điển hình gồm khởi tạo trận, lựa chọn/kiểm tra build, spawn đối thủ, chạy simulation theo thời gian, xử lý input hoặc Auto, cập nhật trạng thái, kiểm tra điều kiện thắng/thua, tính thưởng và lưu kết quả. Combat logic phải chạy độc lập với frame rate để có thể test và fast-forward.

### 6.2. Manual Combat

Manual cho phép người chơi chủ động quyết định phép nào được sử dụng và thời điểm sử dụng. Người chơi cần quan sát cooldown, mana, trạng thái boss và cảnh báo vùng nguy hiểm. Nếu có di chuyển, input cần đơn giản và nhất quán.

- Phép được kích hoạt bằng phím/nút tương ứng hoặc thanh kỹ năng.

- Hiển thị mana, cooldown, cast time và trạng thái không thể dùng.

- Boss telegraph trước đòn nguy hiểm; người chơi có đủ thời gian phản ứng theo độ khó.

- Phản ứng đúng có thể tạo lợi thế như tránh damage, phá posture hoặc mở cửa sổ burst.

- Ultimate hoặc kỹ năng mạnh cần có điều kiện tài nguyên/cooldown rõ.

### 6.3. Auto Combat

Auto là hệ thống lựa chọn hành động theo ngữ cảnh. AI không nên chỉ sử dụng phép theo thứ tự cố định. Mỗi phép cần metadata để AI ước lượng hiệu quả: damage kỳ vọng, mana cost, cooldown, cast time, trạng thái mục tiêu, khả năng kích reaction, độ nguy hiểm và mục tiêu ưu tiên.

| Chiến thuật Auto | Hành vi mong đợi |
| --- | --- |
| Max DPS | Chọn hành động có damage kỳ vọng cao trong cửa sổ thời gian; tránh lãng phí kỹ năng mạnh vào mục tiêu sắp chết. |
| Reaction First | Ưu tiên tạo status và kích reaction có lợi; tránh tiêu thụ status trước reaction mạnh hơn. |
| Mana Efficient | Tối ưu damage hoặc utility trên mỗi đơn vị mana; giữ kỹ năng tốn mana cho thời điểm phù hợp. |
| Survival | Ưu tiên shield, heal, cleanse, control hoặc interrupt khi nguy cơ vượt ngưỡng. |
| Boss Break | Ưu tiên hành động làm giảm posture/guard, phá cơ chế hoặc ngắt kỹ năng đặc biệt. |

Auto cần có fallback khi không có phép khả dụng: đánh thường, hồi mana hoặc chờ cooldown. Cần tránh vòng lặp AI không hành động, dùng phép khi mục tiêu bất tử hoặc tiêu thụ mana dẫn đến không thể phòng thủ.

### 6.4. Hybrid Mode

Người chơi có thể chuyển giữa Auto và Manual trong trận nếu thiết kế input cho phép. Chuyển chế độ không được reset cooldown, mất trạng thái hoặc làm sai lệch simulation. Có thể hỗ trợ các mức Auto: toàn phần, chỉ tự chọn phép, hoặc tự đánh khi người chơi không input.

### 6.5. Di chuyển và hình phạt khi thất bại

CHỜ XÁC NHẬN: mức độ di chuyển. Đề xuất là di chuyển giới hạn, chủ yếu để né vùng nguy hiểm hoặc định vị; không yêu cầu điều khiển phức tạp. CHỜ XÁC NHẬN: hình phạt khi chết. Đề xuất giai đoạn đầu là cho retry mà không mất currency/vật phẩm; thất bại có thể không nhận thưởng clear.

### 6.6. Boss AI và phase

Boss được mô hình hóa bằng state machine. Mỗi phase có thể thay đổi pattern, tốc độ, vùng nguy hiểm, khả năng kháng và điều kiện kích hoạt. Boss cần có trạng thái rõ ràng để AI, UI, VFX và logic trận cùng hiểu.

- Intro/Telegraph: giới thiệu hoặc báo hiệu đòn sắp thực hiện.

- Basic Pattern: đòn cơ bản tạo nhịp chiến đấu.

- Special Attack: kỹ năng có cooldown hoặc điều kiện.

- Mechanic Window: thời điểm người chơi có thể phá cơ chế hoặc phản công.

- Phase Transition: thay đổi pattern khi đạt ngưỡng HP hoặc điều kiện.

- Enrage: tăng áp lực khi trận kéo dài quá lâu.

Ví dụ boss Hỏa IGNIS: Awakening → Eruption → Overload. Trong Overload, ba Heat Cores xuất hiện; phá lõi làm giảm sức mạnh đòn diện rộng. Đây là ví dụ để minh họa cấu trúc boss, chưa phải nội dung bắt buộc.

### 6.7. Elemental Counter

Boss có affinity/resistance và điểm yếu nguyên tố. Mức +35% damage khi dùng nguyên tố khắc chế là giá trị thử nghiệm từ thiết kế gốc. Cần kiểm tra xem bonus có khiến người chơi bắt buộc dùng một nguyên tố hay không; nên có nhiều cách vượt boss, trong đó counter là lợi thế chứ không phải điều kiện duy nhất.

### 6.8. Damage Resolver và status resolver

Tất cả sát thương cần đi qua một resolver thống nhất. Resolver nhận attacker, target, skill, element, reaction, modifier, defense/resistance và trạng thái. Kết quả trả về damage cuối, critical, absorbed damage, applied statuses và event để UI/VFX phản hồi.

Công thức tham khảo: Damage = Base × Skill Multiplier × Element Multiplier × Reaction Multiplier × Critical/Other Modifiers. Sau đó áp dụng DEF/RES theo thứ tự thống nhất. Cần đặc tả rõ DoT, shield, true damage, damage cap, immunity, execute và damage-overflow.

### 6.9. Điều kiện thắng/thua và kết quả trận

- Thắng khi boss/đội địch bị hạ hoặc mục tiêu encounter hoàn tất.

- Thua khi nhân vật hết HP, hết thời gian hoặc thất bại điều kiện đặc biệt.

- Kết quả cần ghi nhận duration, damage dealt/taken, reaction count, skill usage, death count, reward và objective progress.

- Thưởng chỉ được claim một lần cho encounter có giới hạn; cần chống double-claim khi autosave hoặc reload.

- Retry phải khôi phục state trận mới, không giữ cooldown/status từ trận trước trừ khi mode yêu cầu.
