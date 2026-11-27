### 5.1. Chín nguyên tố và bản sắc gameplay

| Nguyên tố | Bản sắc | Trạng thái/hiệu ứng gợi ý | Vai trò trong đội hình |
| --- | --- | --- | --- |
| Hỏa | Bùng nổ, đốt cháy | Burn, Ignite, Explosion | DPS theo thời gian và burst. |
| Thủy | Linh hoạt, hỗ trợ | Soaked, Flow, Weaken | Hồi phục/hỗ trợ và mở reaction. |
| Băng | Khống chế | Chill, Freeze, Brittle | Kiểm soát nhịp trận, tạo cửa sổ sát thương. |
| Lôi | Tốc độ, lan truyền | Shock, Conductive, Chain | Đánh nhiều mục tiêu, kích hoạt nhanh. |
| Phong | Cơ động, điều hướng | Gust, Lift, Exposed | Gom/đẩy mục tiêu, tăng né tránh hoặc tốc độ. |
| Thổ | Phòng thủ, phá giáp | Fortify, Cracked, Guard | Khiên, chống chịu và phá phòng thủ. |
| Thực vật | Độc và tăng trưởng | Poison, Root, Bloom | Sustain, DoT và khống chế. |
| Quang | Thanh tẩy, bảo hộ | Radiant, Cleanse, Blessing | Gỡ debuff, bảo vệ, hỗ trợ. |
| Ám | Nguyền rủa, hút sinh lực | Curse, Leech, Dread | Làm suy yếu, hút máu và kiểm soát rủi ro. |

Mỗi nguyên tố cần có ít nhất một cơ chế dễ nhận biết trong 10 phút đầu, một phép có vai trò chiến đấu rõ, và ít nhất một reaction thể hiện bản sắc. Các trạng thái không bắt buộc phải dùng đúng tên gợi ý; R&D có thể chuẩn hóa danh mục.

### 5.2. Hệ thống phép – 45 phép đa vai trò (ĐÃ TRIỂN KHAI)

Kho phép thuật đã được mở rộng từ 27 phép nền lên **45 phép (5 phép/nguyên tố)**, bao gồm **27 phép tấn công/cốt lõi** và **18 phép chiến thuật mới** (2 phép/nguyên tố) trải đều trên **5 vai trò chiến đấu (`SpellRole`)**:

| Vai trò (`SpellRole`) | Tên tiếng Việt | Cơ chế & Tác động trong trận |
| --- | --- | --- |
| `damage` | Tấn Công | Đạn đơn, tia xuyên phá, dồn sát thương chủ lực và kích hoạt Phản Ứng. |
| `support` | Phụ Trợ | Tự cường hóa (`self`), tạo Khiên năng lượng, Hồi HP/MP, Thanh tẩy debuff, Tăng tốc niệm phép, Phản sát thương (`Thorns`). |
| `control` | Khống Chế | Gây **Choáng (`stun`)**, **Trói Chân (`root`)**, **Đẩy Lùi (`knockback`)**, **Hút Gom (`pull`)** và **Gây Mù (`blind`)**. |
| `aoe` | Diện Rộng | Nổ lan diện rộng, bão năng lượng quét nhóm quái hầm ngục. |
| `environment` | Môi Trường | Triệu hồi **Vùng Trận Địa 3D** hoặc **Lôi Trụ (Totem)** tồn tại nhiều giây trên sân đấu (gây DoT, làm chậm, tăng sát thương địch nhận hoặc hồi phục/tăng chỉ số khi đứng trong vùng). |

- **Điều kiện học phép gắn vật phẩm (`SpellLearnRequirement`):** Ngoài yêu cầu `unlockLevel` và Tinh Hoa, **18 phép chiến thuật** yêu cầu thu thập **Tinh Thể nguyên tố** và đúng loại **Cổ Thư Phép** tương ứng (**Cổ Thư Phụ Trợ**, **Cổ Thư Khống Chế**, **Cổ Thư Môi Trường**) từ Quái Tinh Anh, Boss, Nhiệm Vụ hoặc Điều Chế tại Lò Rèn.

| Trường dữ liệu | Mô tả |
| --- | --- |
| id / name / element | Định danh duy nhất, tên hiển thị và nguyên tố. |
| tier / unlockLevel | Bậc phép (`basic` / `intermediate` / `supreme`) và cấp độ Pháp Sư tối thiểu để học trong Thư Viện Phép (ĐÃ TRIỂN KHAI: chặn học sớm khi chưa đủ cấp độ). |
| role / secondaryRole | Vai trò chiến thuật chính & phụ (`damage`, `support`, `control`, `aoe`, `environment`) phục vụ lọc Thư Viện Phép và Auto AI. |
| learnRequirement | Yêu cầu mở khóa phép: `essence`, `materialElement`, `materialCount`, `tomeType` (`support`/`control`/`environment`), `tomeCount`. |
| manaCost / cooldown / castTime | Chi phí tài nguyên, thời gian hồi và thời gian thi triển. |
| baseDamage / multipliers | Sát thương cơ bản, hệ số và quy tắc scaling. |
| targeting / projectile | Loại mục tiêu (`single`, `aoe`, `cone`, `chain`, `field`, `self`), số projectile, đường bay, bán kính vùng ảnh hưởng. |
| buff / field / cc | Cấu hình hiệu ứng Phụ Trợ (`ActivePlayerBuff`), Vùng Môi Trường 3D (`ActiveFieldZone`) và Khống Chế (`stun`, `root`, `knockback`, `pull`, `blind`). |
| statusApplication | Trạng thái nguyên tố được áp dụng, cường độ và thời lượng. |
| vfxProfile / audioProfile | Cấu hình hiệu ứng 3D (gồm vòng sáng buff, vùng trận địa mặt đất, Lôi Trụ nổi) và âm thanh. |
| masteryTrack | Các mốc mastery và thay đổi gameplay. |
| aiPriority / tags | Metadata giúp Auto AI đánh giá phép theo chiến thuật và ngữ cảnh HP/đám đông/vùng trận địa. |

### 5.3. Năm ô phép & Cơ chế Mở Khóa Dần Theo Cấp Độ (ĐÃ TRIỂN KHAI)

Người chơi có tối đa năm ô phép được trang bị tại một thời điểm, tuy nhiên **các ô phép sẽ bị giới hạn lúc khởi đầu và mở khóa dần theo cấp độ Pháp Sư** (`SPELL_SLOT_UNLOCK_LEVELS = [1, 1, 3, 6, 10]`):

| Ô phép | Cấp mở khóa | Ý nghĩa gameplay |
| --- | --- | --- |
| Ô 1 & Ô 2 | Cấp 1 (mở sẵn) | Đủ 2 nguyên tố khởi đầu để kích hoạt ngay Phản Ứng Song Nguyên Tố (Dual Reaction) từ trận đầu tiên. |
| Ô 3 | Cấp 3 | Mở rộng sang phép thứ 3, bắt đầu tiếp cận combo Phản Ứng Tam Nguyên Tố (Tri-Elemental) hoặc bổ sung kỹ năng phòng thủ/khống chế. |
| Ô 4 | Cấp 6 | Hoàn thiện vòng xoay chiến thuật giữa DPS, khống chế và tạo trạng thái. |
| Ô 5 | Cấp 10 | Khai mở toàn bộ bộ 5 phép đầy đủ cho các tầng tháp và Boss trung – cao cấp. |

- **Tự động điền & đồng bộ trực tiếp (`ensureUnlockedSlotsEquipped`):** Ngay khi người chơi thăng cấp đạt mốc Cấp 3, 6 hoặc 10 (kể cả đang chiến đấu giữa Tháp Hầm Ngục), ô phép mới lập tức được mở khóa, tự động gắn phép phù hợp đã học (nếu đang trống), giữ nguyên nhịp trận không reset và hiển thị thông báo nổi bật.
- **Kiểm soát chặt trong Thư Viện Phép & Build Presets:** Không cho phép trang bị phép vào ô đang khóa (`slotIdx >= unlockedSpellSlots`); giao diện hiển thị biểu tượng ổ khóa, cấp độ yêu cầu (`Mở Cấp 3 / 6 / 10`) và thanh tiến độ mở khóa `Ô Phép Đã Mở: X/5`. Khi đổi Build Preset hoặc nạp dữ liệu save, hệ thống tự động chuẩn hóa danh sách phép trang bị theo số ô đã mở.

### 5.4. Spell Mastery

Mastery tăng qua việc sử dụng phép hoặc tiêu thụ tài nguyên nghiên cứu, tùy mô hình được chọn. Mỗi mốc mastery nên mang lại một thay đổi có thể cảm nhận: tăng hiệu quả trạng thái, giảm cost, thêm projectile có điều kiện, thay đổi cách reaction kích hoạt hoặc mở lựa chọn nâng cấp. Tránh chỉ tăng damage nhỏ ở mọi cấp.

### 5.5. Elemental Aspects – 27 aspect

Aspect là lớp biến đổi phong cách chơi. Mỗi nguyên tố có ba aspect với hướng build khác nhau. Ví dụ một aspect Hỏa có thể tập trung Burn, một aspect tăng burst khi tiêu thụ Burn, một aspect đổi sát thương trực tiếp thành hiệu ứng lan truyền. Đây là ví dụ định hướng, chưa phải nội dung chốt.

- Aspect cần mô tả rõ điều kiện kích hoạt, hiệu ứng, giới hạn và tương tác với phép/reaction.

- Aspect không nên cộng dồn vô hạn hoặc tạo vòng lặp tự kích hoạt.

- UI cần hiển thị những phép hoặc trạng thái được aspect tác động.

- R&D cần quyết định aspect gắn vào nguyên tố, phép hay slot build.

### 5.6. Reaction – 53 phản ứng

Reaction là hệ thống trung tâm tạo chiều sâu cho game. Người chơi áp dụng một hoặc nhiều trạng thái nguyên tố lên mục tiêu; khi điều kiện tương thích được đáp ứng, reaction được kích hoạt. Reaction cần tạo kết quả nhìn thấy được và thay đổi quyết định chiến đấu.

| Nhóm reaction | Mục đích | Ví dụ hiệu ứng |
| --- | --- | --- |
| Amplification | Tăng damage trong cửa sổ ngắn | Tăng sát thương nhận vào hoặc nhân damage hit kế tiếp. |
| Control | Làm gián đoạn/giới hạn hành vi | Freeze, Root, Knockback, Silence. |
| DoT | Duy trì áp lực | Burn, Poison, Corrosion. |
| Defense | Tạo cơ hội sống sót | Shield, damage reduction, cleanse. |
| Energy | Điều tiết mana/ultimate | Hoàn mana, tăng tốc nạp năng lượng. |
| Break | Phá giáp hoặc posture | Giảm DEF, làm boss mất cân bằng. |
| Chain | Lan phản ứng sang mục tiêu khác | Shock chain, spread poison. |
| Execution | Thưởng khi mục tiêu ở ngưỡng yếu | Tăng damage có điều kiện hoặc kết liễu. |

Thiết kế gốc dự kiến 53 reaction: 45 phản ứng hai nguyên tố (bao gồm cộng hưởng cùng nguyên tố theo định nghĩa hiện tại) và 8 phản ứng ba nguyên tố. R&D cần lập ma trận đầy đủ, kiểm tra tính đối xứng, loại bỏ tổ hợp trùng nghĩa và định nghĩa rõ điều kiện kích hoạt.

### 5.7. Elemental Status và quy tắc tiêu thụ

Đề xuất chuyển từ giới hạn cứng hai dấu nguyên tố sang mô hình status có metadata. Mỗi status cần: source element, stack count, duration, intensity, refresh rule, consume rule, immunity rule và icon. Một số status có thể tồn tại đồng thời; một số reaction tiêu thụ một status, giảm stack hoặc chuyển đổi status.

- Không cho phép một status tự refresh vô hạn nếu không có giới hạn.

- Reaction cần có ưu tiên rõ khi nhiều điều kiện cùng đúng.

- Boss có thể kháng, giảm thời lượng hoặc chuyển đổi một số status nhưng phải có feedback dễ hiểu.

- Status và reaction phải được đồng bộ giữa simulation, UI và VFX.

- Reaction triple cần quy tắc thứ tự và cửa sổ thời gian rõ ràng để người chơi có thể chủ động tạo ra.

### 5.8. Sổ tay reaction và thưởng khám phá

Mỗi reaction lần đầu được phát hiện sẽ được ghi vào Journal, kèm công thức, mô tả, hình minh họa, mục tiêu phù hợp và trạng thái đã khám phá/chưa khám phá. Ý tưởng ban đầu thưởng +3% Spell Power cho mỗi reaction mới; nếu cộng dồn toàn bộ, phần thưởng có thể tăng quá nhanh. R&D cần thử nghiệm cap, diminishing returns hoặc chuyển phần thưởng sang Research Points/mốc hoàn thành.

### 5.9. Dual Spell Collision và Free Casting

Dual Spell Collision là phòng thí nghiệm cho phép chọn hai phép/nguyên tố, đặt điểm va chạm và quan sát kết quả. Mục tiêu là giúp người chơi hiểu reaction, không phải chỉ là hiệu ứng trình diễn.

- Chọn phép A và phép B, tùy chọn vị trí hoặc góc va chạm.

- Hiển thị reaction dự kiến nếu đã khám phá; nếu chưa, chỉ hiển thị kết quả để giữ cảm giác khám phá.

- Cho phép phát lại, slow motion và xem trạng thái trước/sau.

- Free Casting cho phép tung phép tự do, quan sát projectile, vòng phép và dư chấn; không làm thay đổi tiến trình hoặc tiêu hao tài nguyên quan trọng.

- Đưa các mode này vào Viện Nghiên Cứu/Thư Viện để gắn với tiến trình game.
