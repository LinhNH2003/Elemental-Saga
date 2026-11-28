### 6.1. Cấu trúc một trận

Một encounter điển hình gồm khởi tạo trận, lựa chọn/kiểm tra build, spawn đối thủ, chạy simulation theo thời gian, xử lý input hoặc Auto, cập nhật trạng thái, kiểm tra điều kiện thắng/thua, tính thưởng và lưu kết quả. Combat logic phải chạy độc lập với frame rate để có thể test và fast-forward.

### 6.2. Manual Combat (ĐÃ TRIỂN KHAI — Chuẩn Mobile Landscape & Keyboard)

Manual cho phép người chơi chủ động di chuyển, định vị, né đòn và tung phép theo thời gian thực.

- **Điều khiển Mobile Landscape (2 ngón tay):** Cần gạt ảo (`VirtualJoystick`, có deadzone và giới hạn tròn mượt) ở góc dưới bên trái để di chuyển tự do 360°; cụm kỹ năng hình quạt (`Radial Skill Cluster`) ở góc dưới bên phải gồm 5 ô phép (các ô chưa đạt cấp độ yêu cầu hiển thị trạng thái **khóa có biểu tượng ổ khóa + `Lv.3 / Lv.6 / Lv.10`**), nút **Tụ Linh** (hồi MP nhanh), nút **Né (Dodge)** và nút **Tuyệt Kỹ (Ultimate)**.
- **Điều khiển Bàn phím (Desktop):** `WASD` hoặc phím mũi tên để di chuyển, `1–5` để tung phép (ô đang khóa hiện cấp độ mở khóa), `Space` để **Né**, giữ `Q` để **Tụ Linh**, `R` để kích hoạt **Tuyệt Kỹ**, `E` để tương tác và `T` để đổi mục tiêu trong hầm ngục. `Tab` và `Shift+Tab` đi qua các nút HUD, `Esc` để tạm dừng.
- **Mở khóa Ô Phép trực tiếp trong trận (`CombatSimulation.hotUpdatePlayerStats`):** Khi nhân vật lên Cấp 3, 6 hoặc 10 ngay giữa hầm ngục, `unlockedSpellSlots` cập nhật tức thời, ô phép mới mở sáng ngay trên cụm kỹ năng và tự nạp phép phù hợp mà không làm gián đoạn trận đấu.
- Hiển thị rõ năng lượng (MP), vòng đếm hồi chiêu (cooldown overlay), trạng thái không đủ tài nguyên và thông báo Boss Telegraph.
- **Né Đúng Thời Điểm (Timed Dodge — "Né Hoàn Hảo"):**
  - Kích hoạt khi người chơi nhấn **Né** trong lúc đứng trong vùng cảnh báo đòn đánh (telegraph) của Boss/Quái (`isTimedDodgeInTelegraph`), hoặc khi khung bất tử sau khi Né (`playerInvuln > 0`) hóa giải thành công một cú nện telegraph hoặc đòn cận chiến của quái hầm ngục.
  - Khử trùng lặp theo từng cú lướt (`perfectDodgeAwardedThisDash`) để mỗi lần né chỉ kích hoạt tối đa 1 lần; né ở vùng an toàn trống sẽ không kích hoạt nhầm.
  - Phần thưởng & phản hồi tức thì: cộng ngay **`+10 Nộ`**, phát âm thanh né chuẩn, xung chấn camera nhẹ (`+0.24`), chữ nổi 3D **`NÉ HOÀN HẢO! +10 NỘ`**, và kích hoạt hiệu ứng VFX trên `CombatHud` (nhấp nháy viền màn hình lục lam + 4 khung góc sáng + rung nhẹ viền màn hình + vòng sáng nhấn mạnh nút **Né** + nhãn **Né Hoàn Hảo** ở đáy giữa màn hình).

### 6.3. Auto Combat & Phép Chiến Thuật Đa Vai Trò (ĐÃ TRIỂN KHAI)

Auto là hệ thống lựa chọn hành động theo ngữ cảnh. AI không chỉ dùng phép theo thứ tự cố định mà **chỉ đánh giá các phép trong phạm vi ô phép đã mở khóa (`slotIdx < unlockedSpellSlots`)** và nhận diện thông minh 5 vai trò phép (**Tấn Công, Phụ Trợ, Khống Chế, Diện Rộng, Môi Trường**):
- Tự kích hoạt phép **Phụ Trợ** (Khiên/Hồi HP/Buff) khi HP thấp hoặc sắp nhận đòn Boss Telegraph và tránh lặp lại buff đang còn hiệu lực.
- Triển khai phép **Môi Trường** (Vùng Trận Địa / Lôi Trụ) khi trên sân chưa có vùng cùng loại, tối ưu hiệu quả theo thời gian.
- Ưu tiên phép **Khống Chế** và **Diện Rộng** khi nhiều quái hầm ngục áp sát hoặc Boss vào cửa sổ phá giáp.

| Chiến thuật Auto | Hành vi mong đợi |
| --- | --- |
| Max DPS | Chọn hành động có damage kỳ vọng cao trong cửa sổ thời gian; tránh lãng phí kỹ năng mạnh vào mục tiêu sắp chết. |
| Reaction First | Ưu tiên tạo status và kích reaction có lợi; tránh tiêu thụ status trước reaction mạnh hơn. |
| Mana Efficient | Tối ưu damage hoặc utility trên mỗi đơn vị mana; giữ kỹ năng tốn mana cho thời điểm phù hợp. |
| Survival | Ưu tiên shield, heal, cleanse, control hoặc interrupt khi nguy cơ vượt ngưỡng. |
| Boss Break | Ưu tiên hành động làm giảm posture/guard, phá cơ chế hoặc ngắt kỹ năng đặc biệt. |

Auto cần có fallback khi không có phép khả dụng: đánh thường, hồi mana hoặc chờ cooldown. Cần tránh vòng lặp AI không hành động, dùng phép khi mục tiêu bất tử hoặc tiêu thụ mana dẫn đến không thể phòng thủ.

### 6.3b. Buffs, Vùng Môi Trường 3D, Khống Chế & 30 Đột Phá Thiên Phú Trong Chiến Đấu (ĐÃ TRIỂN KHAI)

`CombatSimulation` thực thi đồng bộ theo thời gian thực toàn bộ cơ chế chiến thuật mới và truyền sang `GameViewport` (3D VFX) cùng `CombatHud`:

- **Hiệu ứng Phụ Trợ (`ActivePlayerBuff`):** Hỗ trợ cộng dồn có kiểm soát các trạng thái Khiên hấp thụ, Tăng Pháp Lực, Tăng Tỷ lệ Chí Mạng, Tăng Tốc Niệm Phép, Phản Sát Thương (`Thorns`), Giảm Sát Thương nhận vào, Hồi MP/HP liên tục và Thanh Tẩy debuff.
- **Vùng Trận Địa Môi Trường 3D (`ActiveFieldZone`):** Tạo vùng duy trì thực trên mặt sân 3D (9 loại tương ứng 9 nguyên tố như *Vùng Dung Nham Nứt Vỡ*, *Suối Nguồn Thanh Lưu*, *Băng Vực Đóng Cứng*, *Lôi Trụ Dẫn Sét*, *Bão Mắt Gió*, *Địa Chấn Kiến Tạo*, *Rừng Gai Sinh Trưởng*, *Thánh Vực Hào Quang*, *Hố Đen Hư Vô*), tự tick sát thương/áp ấn/làm chậm địch hoặc hồi máu/tăng chỉ số cho người chơi đứng trong vùng.
- **Khống Chế (`CC`):** Áp dụng trực tiếp lên quái hầm ngục & Boss (có giới hạn kháng/giảm thời lượng trên Boss) gồm **Choáng (`stun`)**, **Trói Chân (`root`)**, **Đẩy Lùi (`knockback`)**, **Hút Gom (`pull`)** và **Gây Mù (`blind`)**.
- **30 Đột Phá & Tối Thượng Thiên Phú (`Keystones`):** Thực thi thực chiến từ Cây Thiên Phú 5 tầng (ví dụ: *Hỏa Ngục Lan Truyền* tích 5 tầng Thiêu Đốt phát nổ lan diện rộng, *Bất Tử Thánh Thuẫn* kích hoạt Khiên cứu mạng khi HP xuống thấp, chuỗi sét nảy mục tiêu, giảm hồi chiêu khi kích hoạt Phản Ứng, mở rộng bán kính vùng môi trường...).

### 6.4. Hybrid Mode

Người chơi có thể chuyển giữa Auto (`TỰ ĐÁNH`) và Manual (`ĐÁNH TAY`) ngay trong trận mà không làm reset cooldown, mất trạng thái hoặc gián đoạn simulation. Khi đang bật Auto, người chơi vẫn có thể chủ động bấm kỹ năng hoặc Né để can thiệp tức thời.

### 6.5. Di chuyển và hình phạt khi thất bại (ĐÃ TRIỂN KHAI)

- **Di chuyển tự do 3D:** Nhân vật di chuyển mượt trong cả Đấu Trường Boss (giới hạn tròn) lẫn bản đồ Tháp Hầm Ngục rộng nhiều phòng có kiểm tra va chạm tường (`resolveDungeonWallCollision`), kết hợp kỹ năng **Né (Dodge)** có i-frame và thưởng **Né Hoàn Hảo**.
- **Hình phạt khi thất bại:** Khi gục ngã, người chơi giữ nguyên toàn bộ cấp độ, chỉ số RPG, trang bị và vật phẩm đã nhặt được trong quá trình thám hiểm; có thể quay về Thánh Điện hoặc thử lại tầng/Boss mà không bị trừ tài nguyên.


### 6.6. Boss AI và phase

Boss được mô hình hóa bằng state machine. Mỗi phase có thể thay đổi pattern, tốc độ, vùng nguy hiểm, khả năng kháng và điều kiện kích hoạt. Boss cần có trạng thái rõ ràng để AI, UI, VFX và logic trận cùng hiểu.

- Intro/Telegraph: giới thiệu hoặc báo hiệu đòn sắp thực hiện. Với đòn cho phép ngắt trực tiếp, cần phép có lực phá từ 40 ở đấu trường hoặc 35 trong hầm ngục, hoặc cú đánh gây choáng từ phép hay phản ứng. HUD dùng cùng quy tắc với mô phỏng để hiện gợi ý ngắt. Phá hết Thế Thủ là cơ chế riêng dẫn tới Suy Yếu. [Quy tắc ngắt chiêu](../../src/sim/combatMechanics.ts)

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

### 6.10. Gói Nâng Cấp Chiến Đấu Hành Động v1.5 (ĐỀ XUẤT — ARPG 2025–2026)

Chi tiết đặc tả đầy đủ tại [Mục 1 — Nâng cấp Chiến đấu Hành động & Tương tác Môi trường](upgrades/01-nang-cap-chien-dau-va-cam-giac-tay.md):

- **Cảm giác tay ARPG:** Bổ sung **Input Buffering (`140ms`)**, **Dodge Cancel** ngắt hậu kỳ phép, **Slide-Cast** (giữ `45%` tốc chạy khi niệm phép cơ bản) và **Micro-Hitstop (`45–75ms`)** cho Phản Ứng Tam Nguyên Tố / Phá Tư Thế.
- **Phá Tư Thế 2.0 (Stagger / Posture Break):** Thanh Tư Thế chuẩn hóa trên Boss/Tinh Anh, nhận `+60%` sát thương Tư Thế trong cửa sổ tụ lực (*Interrupt Window*), mở pha `STAGGERED` `4.5s` (`-30% DEF`, `+35%` sát thương Phản Ứng) kèm đòn phản kích.
- **10 Biến thể Quái Tinh Anh (`Elite Affixes`):** *Hỏa Tích, Quỹ Đạo Cổ Ngữ, Lôi Liên, Băng Giáp, Hút Sinh Lực, Thuấn Di, Nhiễu Linh, Cuồng Bạo, Kháng Hệ Luân Phiên, Triệu Hồi Sư* (1 Affix ở Tầng 1–10; 2 Affix từ Tầng 11+).
- **Cộng Hưởng Phép × Vùng Môi Trường 3D (`Field × Spell Cross-Reactions`):** 9 tương tác biến hóa trực tiếp khi tung phép xuyên qua `ActiveFieldZone` (ví dụ: *Lôi + Suối Nguồn → Hồ Điện Dẫn*, *Phong + Dung Nham → Lốc Lửa Lan Rộng*, *Quang + Hố Đen → Nhật Thực Hư Không*), đồng bộ cho cả Manual và 5 chiến thuật Auto AI.
