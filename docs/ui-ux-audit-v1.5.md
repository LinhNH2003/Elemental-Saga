# Rà soát UI/UX Elemental Saga v1.5

Ngày 28/11/2026 · Bản rà soát dựa trên mã nguồn tại `1f2acb4`, tài liệu thiết kế và phiên Chromium với save mới.

Các quan sát dưới đây thuộc mốc rà soát. Xem [báo cáo triển khai](v1.5-upgrade-implementation.md) để theo dõi những thay đổi đã kiểm chứng ở `80ca5e6`.

## Định hướng thiết kế

Elemental Saga nên đưa **phản ứng nguyên tố** lên hàng đầu trong trải nghiệm chiến đấu. Người chơi cần đọc được ấn đang có trên mục tiêu, chọn đúng phép tiếp theo, rồi thấy phản ứng vừa tạo đổi cục diện thế nào. Thánh Điện tiếp nối vòng lặp bằng cách cho biết mục tiêu đang theo đuổi và đưa người chơi thẳng đến nơi có thể thực hiện.

Giữ nhận diện fantasy 3D, nền xanh đêm và sắc vàng của Thánh Điện. Dùng nền HUD đủ đặc để đọc trên các biome sáng, vàng cho hành động chính, biểu tượng và màu riêng cho từng nguyên tố. Cảnh báo nguy hiểm cần hình dạng hoặc họa tiết riêng, nhãn ngắn và tín hiệu âm thanh tùy chọn. Dùng kiểu chữ trang trí có đủ dấu tiếng Việt cho tiêu đề lớn và kiểu chữ sans cho chỉ số, phím tắt và thao tác.

## Rà soát chức năng theo luồng chơi

| Luồng | Bản v1.5 đang có | Hướng cải thiện |
| --- | --- | --- |
| Vào game và quay lại | Ba nguyên tố khởi đầu, hai ô phép, vào Thánh Điện hoặc vào nhanh Tháp. Save cũ hiện cấp và tiến trình. | Save mới có một hành động chính dẫn đến cuộc đấu tập. Save cũ đưa mục tiêu đang theo dõi, tiến độ Tháp và thưởng chờ nhận lên đầu. Dùng “Thám hiểm Tháp tầng N” khi hành động tạo lượt mới tại tầng đó. |
| Thánh Điện, nhiệm vụ và sưu tập | Công trình 3D và dock mở Bản Đồ, Pháp Thuật, Nghiên Cứu, Lò Rèn, Trang Bị, Nhiệm Vụ, Treo Máy và Cài Đặt. Có gợi ý mục tiêu, thành tựu và khu trưng bày. | Dùng một thẻ mục tiêu chính dẫn thẳng tới hành động. Gom điểm chưa cộng, nhiệm vụ có thưởng và đồ mới thành các việc phụ. Công trình có nhãn ngắn ở trạng thái focus hoặc chạm, cùng tên với nút trong dock. |
| Bản Đồ và chuẩn bị PvE | Bốn tab, sáu chế độ chiến đấu gồm Boss khu vực, Hầm Ngục, Sinh Tồn, Tháp, Thủ Hộ Giác Tỉnh và Khe Nứt. Có seed, Khế Ước, Ấn Ký và Bùa Biến Dị. | Mỗi hoạt động cho thấy mục tiêu, phần thưởng, điều kiện hoặc chi phí vào, và thay đổi độ khó. Khi bị khóa, nút dẫn tới điều kiện có thể hoàn thành. Preview rủi ro và hệ số thưởng trước khi áp dụng Ấn Ký hoặc Bùa. |
| Chiến đấu chủ động và Auto-AI | Điều khiển bàn phím hoặc joystick, năm ô phép mở dần, né, Tụ Linh, Omega, Tuyệt Kỹ, cảnh báo Boss, Định Lực, minimap, trạng thái và gợi ý phản ứng. Auto-AI có lựa chọn chiến thuật. | Ưu tiên cảnh báo cần hành động, tình trạng nhân vật và phép khả dụng. Làm rõ `Đánh tay` và `Auto đang đánh`, giữ lựa chọn chiến thuật cạnh trạng thái Auto. Đưa giải thích chuyên sâu vào nhật ký hoặc màn tạm dừng. |
| Khám phá, chọn nhánh và kết trận | Vật thể tương tác, sự kiện phòng, ba lựa chọn nhánh sau tầng, Phúc Lợi, loot, màn thắng/thua và lựa chọn hồi sinh hoặc đánh lại tùy chế độ. | Gắn icon và động từ cho cổng, sự kiện, vật thể. Thẻ nhánh luôn cùng thứ tự thông tin gồm thử thách, phần thưởng và thời hạn hiệu lực. Sau trận cho thấy đã đạt gì và một hành động tiếp theo theo ngữ cảnh. Khi thua, giải thích nguyên nhân nếu mô phỏng đã ghi nhận. |
| Build, Pháp Thuật và Nghiên Cứu | 45 phép, 53 phản ứng, cây Thiên Phú, Khía Cạnh, Thăng Hoa, Cổ Ngữ Hỗ Trợ, Tiến Hóa, Tinh Linh, build mẫu, thí nghiệm, thi triển tự do, Sổ Phản Ứng và Bù Nhìn DPS. | Thanh phép đang dùng luôn hiện khi chỉnh build. Chọn ô → đổi phép → xem Mana, combo và vai trò → thử tại Viện Nghiên Cứu. Dẫn người chơi về đúng ô vừa chỉnh. Cho tìm phép theo nguyên tố, vai trò và khả năng phối hợp với bộ đang dùng. |
| Trang Bị, loot và Lò Rèn | Bốn ô trang bị, thuộc tính, Cổ Vật, kho nguyên liệu, lưới Túi, bộ lọc, so sánh và liên kết tới Lò Rèn. Có cường hóa, tẩy/tôi luyện, khảm, chế tạo, khóa đồ và tự động phân giải. | Tách `Đồ mới`, `Đang mặc` và `Chi tiết` theo nhu cầu xem. So sánh bằng chỉ số nhân vật sau khi mặc và hiệu ứng bộ, Cổ Ngữ, Độc Bản phát sinh hoặc mất đi. Preview nhóm món sẽ bị phân giải và lý do từng món được bảo vệ. |
| Ngoại tuyến và quay lại | Ba loại hoạt động, tích lũy tối đa tám giờ, thưởng offline, Tĩnh Tâm và Khế Ước. | Trước khi rời game, cho biết hoạt động đang chạy và mục tiêu farm. Khi quay lại, tóm tắt thời gian tính thưởng, tài nguyên quan trọng, hiệu lực Tĩnh Tâm và nút dùng Khế Ước nếu có. |
| Cài Đặt, trợ năng và dữ liệu lưu | Kích thước HUD, gợi ý phản ứng, joystick, mức VFX, rung màn hình, SFX, Save v4, nhập/xuất/khôi phục và hỗ trợ giảm chuyển động ở một số hiệu ứng. | Gom cài đặt theo `Điều khiển`, `Hình ảnh & trợ năng`, `Âm thanh`, `Dữ liệu lưu`. Cho chỉnh nhanh hiệu ứng và chữ từ Pause. Nếu liên kết đã vào mục con trong hub, quay lại đúng nơi và trả focus về nút đã mở. Hiển thị kết quả lưu dựa trên phản hồi từ tầng lưu trữ. |

Mã điều phối và điểm vào của các hệ thống nằm ở [App.tsx](../src/App.tsx), [WorldAndIdlePanels.tsx](../src/ui/panels/WorldAndIdlePanels.tsx), [MagicAndLabPanels.tsx](../src/ui/panels/MagicAndLabPanels.tsx), [ForgeAndInventoryPanels.tsx](../src/ui/panels/ForgeAndInventoryPanels.tsx) và [GameModals.tsx](../src/ui/modals/GameModals.tsx).

## Các vấn đề tìm thấy

| Mức | Bằng chứng | Cách xử lý |
| --- | --- | --- |
| P0 · Nút phép báo sai khả năng ngắt chiêu | Tái hiện trực tiếp bằng `evaluateSkillReactionHints`. Hỏa Cầu gặp ấn Thủy tạo Bốc Hơi và trả `interrupt: true`. Hỏa Cầu có `breakPower: 14`, phép và phản ứng đều có `stunDuration: 0`. Nhánh ngắt trực tiếp yêu cầu lực phá từ 40 ở đấu trường, từ 35 ở hầm ngục, hoặc choáng. Đoạn hướng dẫn Boss cũng nói chung “Ngắt bằng phản ứng”. | Dùng chung quy tắc dự báo và mô phỏng cho ngắt trực tiếp. Chỉ hiện `Ngắt` khi thỏa điều kiện tương ứng. Gợi ý phá Định Lực dùng nhãn riêng khi đủ dữ liệu dự báo. Kiểm thử phép gây choáng, phép lực phá cao, phản ứng có/không choáng, hồi chiêu, Mana và khác biệt arena/hầm ngục. [uiViewModels.ts](../src/sim/uiViewModels.ts), [combatSim.ts](../src/sim/combatSim.ts), [CombatHud.tsx](../src/ui/combat/CombatHud.tsx) |
| P0 · Luồng bàn phím bị đứt | Trong Chromium, phím mũi tên giữ focus ở thẻ Thủy và lựa chọn vẫn là Hỏa. `Enter` đưa vào game với lựa chọn cũ. `Tab` đầu tiên ở Thánh Điện vào gợi ý cộng điểm. Dock, nút Tháp và Cài Đặt có `tabIndex=-1`. | Hoàn thiện hành vi nhóm chọn nguyên tố, để nút đang focus nhận `Enter`/`Space` trước phím tắt toàn cục. Cho `Tab` đến được các hành động chính. Đưa focus vào hộp thoại, giữ trong hộp thoại khi mở và trả về vị trí cũ khi đóng. Kiểm tra riêng phím đổi mục tiêu trong combat. [TitleScreen.tsx](../src/ui/TitleScreen.tsx), [App.tsx](../src/App.tsx), [SanctumDock.tsx](../src/ui/hub/SanctumDock.tsx) |
| P1 · Hành động quan trọng nhỏ trên mobile | Tại 844×390, các ô phép đã đo đạt 44–66 CSS px. Nút `Đổi` mục tiêu đo 30×18, `Túi`, `Log`, `Pause` cao 40. Font của một số thao tác ở mức 9–10 CSS px. Túi vừa khung nhưng cột trang bị và chỉ số cùng cuộn. | Chọn vùng bấm tối thiểu 44×44 CSS px cho các thao tác cần dùng trong trận. Đưa VFX, âm thanh và nhật ký vào cụm Pause trên máy hẹp. Tăng cỡ chữ nội dung và đổi Túi sang một vùng cuộn chính với tab `Đồ` và `Chỉ số`. [CombatHud.tsx](../src/ui/combat/CombatHud.tsx), [ForgeAndInventoryPanels.tsx](../src/ui/panels/ForgeAndInventoryPanels.tsx) |
| P1 · Save mới có nhiều lời mời cùng lúc | Trong phiên cấp 1, màn đầu cho đi thẳng Tháp. Vào Thánh Điện thấy sáu nút tính năng, thông báo điểm cộng, nhiệm vụ và nút Tháp. Vào nhanh Tháp hiện đủ ô khóa, chiến thuật AI, VFX và Log ngay từ lúc bắt đầu. Gợi ý mở ô kế tiếp hiện có thể mở Thư Viện Pháp Thuật, trong khi điều kiện cần là XP. | Ưu tiên một nhiệm vụ chơi được theo tiến độ. Gợi ý cần XP dẫn đến hoạt động kiếm XP. Khi đã đủ điều kiện, dẫn trực tiếp tới ô phép, trang nhiệm vụ hoặc công thức liên quan. Hệ thống nâng cao xuất hiện sau khi người chơi gặp tình huống cần dùng hoặc chủ động mở. [TitleScreen.tsx](../src/ui/TitleScreen.tsx), [uiViewModels.ts](../src/sim/uiViewModels.ts) |
| P1 · So sánh đồ thiếu ngữ cảnh build | Hàm so sánh hiện tính lực món, chênh lệch chỉ số từ Affix/Tôi Luyện và đổi mốc bộ 2/4. Dấu mũi tên nâng cấp trong lưới dùng lực món. Các hiệu ứng Độc Bản và Cổ Ngữ chưa được phản ánh trong kết quả so sánh này. | Đổi chú thích dấu mũi tên thành “Lực món cao hơn”. Luồng so sánh cần trỏ ra các hiệu ứng mất/được và chỉ số cuối lấy từ cùng phép tính nhân vật. Cho thử hai cấu hình trên Bù Nhìn nếu người chơi muốn đối chiếu DPS. [EquipmentInventory.tsx](../src/ui/panels/EquipmentInventory.tsx), [uiViewModels.ts](../src/sim/uiViewModels.ts) |

## Đối chiếu với game tương tự

Các ví dụ được chọn theo điểm giao với vòng lặp của Elemental Saga. Đây là đối chiếu cơ chế và cách trình bày từ nguồn chính thức.

| Game | Quan sát từ game tham chiếu | Áp dụng cho Elemental Saga |
| --- | --- | --- |
| **Genshin Impact** | Temple of the Lion có các bài `Elemental Trial` để học phản ứng, kèm thưởng sau khi hoàn thành. [Thông báo HoYoverse](https://www.hoyolab.com/article/111066) | Dạy một combo bằng đúng hai phép khởi đầu trong một cuộc đấu tập ngắn. Viện Nghiên Cứu giữ bài thử để người chơi tự quay lại. |
| **Magicka** | Ghép các nguyên tố là trọng tâm của hệ thi triển, và hiệu ứng phép phụ thuộc tổ hợp. [Trang Steam của nhà phát hành](https://store.steampowered.com/app/42910/Magicka/), [Hướng dẫn chính thức](https://cdn.akamai.steamstatic.com/steam/apps/42910/manuals/Magicka%20manual%20body%20--%20English.pdf) | Làm chuỗi nguyên nhân và kết quả đọc được ngay trong trận bằng ấn trên mục tiêu, dấu gợi ý ở phép tiếp theo và tên phản ứng khi trúng. |
| **Diablo IV** | Blizzard mô tả tùy chọn viền nhân vật, quái, vật thể và tín hiệu âm thanh theo độ hiếm của đồ. [Tài liệu trợ năng Blizzard](https://news.blizzard.com/en-gb/article/23954932/combatting-demons-with-accessibility-in-diablo-iv) | Dùng viền cho mục tiêu và vật thể tương tác, tín hiệu riêng cho đồ quan trọng. Thêm cấu hình để người chơi chọn lượng hiệu ứng và tín hiệu họ muốn thấy. |
| **Last Epoch** | Bộ lọc có quy tắc làm nổi bật đồ, đổi màu nhãn và gán âm thanh. [Patch notes Eleventh Hour Games](https://forum.lastepoch.com/t/last-epoch-shattered-omens-patch-notes/80571/) | Có bộ lọc hiển thị đơn giản để ưu tiên đồ đúng build hoặc vừa nhặt. Tự phân giải là một lựa chọn riêng, có danh sách xem trước. Bắt đầu bằng tiêu chí có sẵn như ô, phẩm chất và dấu khóa. |
| **Hades II** | Người chơi chọn Boon trong lượt để đổi hướng build. [Supergiant Games](https://www.supergiantgames.com/blog/hades2-unseen-update/), [Nintendo](https://www.nintendo.com/us/whatsnew/battle-beyond-the-underworld-in-hades-ii/) | Mỗi nhánh Tháp và Phúc Lợi có một lợi ích đọc ngay, một đánh đổi nếu có, và nhãn hiệu lực `Trong lượt leo này`. Dùng thứ tự thông tin giống nhau giữa các thẻ. |
| **Melvor Idle 2** | Jagex mô tả tiến trình ngoại tuyến là một phần của vòng lặp hoạt động. [Thông báo Jagex](https://www.jagex.com/news/melvor-idle-2-a-runescape-adventure-is-available-now-on-pc-in-steam-early-access) | Gắn báo cáo ngoại tuyến với lượt chơi tiếp theo. Nếu nhận Khế Ước, mở thẳng bước chuẩn bị Tháp đã chọn Khế Ước đó để người chơi xem lại trước khi vào. |

## Bố cục đề xuất

### Combat HUD

| Vị trí | Nội dung ưu tiên |
| --- | --- |
| Trên trái | HP, Mana và Nộ. Hiện EXP rõ hơn lúc lên cấp. |
| Trên giữa | Tên mục tiêu, HP, ấn và Định Lực khi có. Hàng cảnh báo hiện theo tình huống với động từ `Né`, `Ngắt` hoặc `Rời vùng`. |
| Trên phải | Minimap và mục tiêu phòng. Pause luôn có lối vào. Cụm tiện ích thu gọn trên điện thoại hẹp. |
| Giữa trận địa | Vùng đánh của địch có biên và hướng đánh rõ. Phản ứng hiện gần mục tiêu. Va chạm từ trường và chữ sát thương theo ngân sách hiệu ứng. |
| Dưới desktop | Một hàng phím phép và hành động cạnh các phím di chuyển được ghi trong trợ giúp. Dùng cùng biểu tượng và cùng tên như trên mobile. |
| Hai góc dưới mobile | Giữ joystick bên trái và bố cục kỹ năng theo ngón cái bên phải. Ở cấp 1, ba ô khóa có dấu nhỏ, giữ vị trí ổn định để người chơi quen tay. |

Ví dụ với bộ khởi đầu Hỏa, hướng dẫn yêu cầu dùng `Thủy Tiễn` để gắn ấn, sau đó `Hỏa Cầu` để tạo `Bốc Hơi`. Sau khi cơ chế phản hồi, nhãn `Bốc Hơi` và hiệu ứng của nó xuất hiện một lần ở vị trí mục tiêu. Người chơi có thể lặp lại trên quái kế tiếp với ít chỉ dẫn hơn. Tiến trình tương tự lấy hai phép thực tế của bộ khởi đầu Thủy hoặc Lôi.

### Thánh Điện và chuẩn bị lượt chơi

Thẻ mục tiêu chính ở gần lối vào Tháp. Ví dụ `Tập phản ứng đầu tiên` → `Vào đấu tập`, sau đó `Hạ Aetherion` → `Mở cổng Aetherion`. Khi quay lại, nút chính lấy theo tiến độ hiện tại, có tên hoạt động và tầng hoặc Boss. Các lối tắt bên cạnh dùng động từ gần với nhu cầu thực tế như `Đổi phép`, `Xem đồ mới` và `Nhận thưởng`.

Thẻ hoạt động PvE cần cho biết sẽ gặp gì, có thể nhận gì và phải bỏ ra gì. Ở mobile, đặt phần xem trước và nút vào cùng một vùng cuộn, giữ nút xác nhận ở vị trí dễ chạm. Khi đổi Ấn Ký hoặc Bùa, cập nhật các con số từ dữ liệu đang dùng cho mô phỏng.

### Túi, Lò Rèn và màn tổng kết

Túi mở giữa trận ưu tiên `Đồ mới` và thao tác mặc/khóa. Chỉ Số có tab riêng. So sánh cho thấy 2–3 thay đổi quan trọng theo build cùng nhãn `Mất hiệu ứng` nếu thay món làm mất mốc bộ hoặc hiệu ứng độc bản. Trang món ở Thánh Điện giữ các thao tác chuyên sâu và link sang đúng tab, đúng món tại Lò Rèn.

Tổng kết sau PvE hoặc offline mở bằng một dòng kết quả, phần thưởng quan trọng và bước tiếp theo. Đồ, tài nguyên, tiến trình nhiệm vụ và lý do phân giải có thể mở rộng. Người chơi đang leo Tháp nhìn thấy rõ tiến trình nào được giữ với từng lựa chọn đánh lại, hồi sinh hoặc về Thánh Điện.

## Thứ tự triển khai và nghiệm thu

| Đợt | Phạm vi | Điều kiện đạt |
| --- | --- | --- |
| **P0 · Tín hiệu chiến đấu và thao tác** | Đồng bộ gợi ý với mô phỏng. Sửa luồng bàn phím cho màn đầu, hub, hộp thoại. Tăng vùng bấm các hành động chính trên mobile. | Gợi ý ngắt khớp mô phỏng ở arena và hầm ngục trong các ca có dữ liệu. Hoàn thành chọn nguyên tố → vào Thánh Điện → mở Bản Đồ → vào Tháp → Pause/Túi → quay lại chỉ bằng bàn phím. Vùng bấm mục tiêu và điều khiển chính đạt 44×44 CSS px ở hồ sơ HUD mặc định. |
| **P1 · Lượt đầu và đọc trận địa** | Bài tập hai phép theo nguyên tố khởi đầu. Đổi thẻ mục tiêu thành lối tắt theo ngữ cảnh. Cải thiện HUD hẹp cho Boss, minimap và cửa cổng. | Playtest đề xuất với 5–8 người mới, ghi thời gian tới trận đầu, tỷ lệ tự kích phản ứng và tỷ lệ tìm đúng cổng sau trận. Mốc thử ban đầu: ít nhất 4/5 người tự kích phản ứng sau hướng dẫn và biết bước kế tiếp. Kiểm tra 667×375, 844×390 và 1440×900 khi Boss cảnh báo đồng thời với trạng thái và minimap. |
| **P2 · Build, loot và quay lại** | So sánh hiệu ứng theo build. Luồng xem đồ mới, xem trước phân giải, Lò Rèn, nhánh Tháp và báo cáo offline. | Người chơi xác định được món làm mất hiệu ứng bộ trước khi mặc. Có thể đi từ món trong túi sang nguyên công Lò Rèn đang cần. Người quay lại chỉ ra được hoạt động đã chạy và bắt đầu lượt kế tiếp từ báo cáo. Đo số bước cho từng luồng trước/sau thay đổi. |

## Kiểm chứng và giới hạn

- `npm run lint` đạt với TypeScript. `npm run build` đạt, chunk JS lớn nhất 352,58 kB trước gzip. Build báo `PLUGIN_TIMINGS` cho Tailwind.
- `node --import tsx --test` chạy trên các tệp `src/tests/*.test.ts` và `src/sim/*.test.ts`, đạt **111/111**. Kiểm tra độc lập tái hiện ca Bốc Hơi trả `interrupt: true` dù không thỏa nhánh ngắt trực tiếp.
- Chromium với hồ sơ tạm kiểm tra save mới, các màn quản lý ở Thánh Điện, mở Bù Nhìn DPS, bàn phím desktop 1440×900, HUD, Túi và Pause trên giả lập 844×390. Trong phiên 844×390 không ghi nhận ngoại lệ JavaScript hoặc lỗi ở Chrome Log.
- Chạm vào nút vào nhanh Tháp ở 667×375 mở được trận, tám nút kỹ năng đo từ 44 đến 66 CSS px. Lớp nhắc xoay ngang hiện khi đổi sang 375×667. Trong lần giả lập này trạng thái trò chơi vẫn báo `playing`. Cần kiểm tra riêng việc dừng mô phỏng khi xoay trên thiết bị thật.
- Đây là rà soát và đề xuất. Độ dễ hiểu, bố cục ở trạng thái chiến đấu đông hiệu ứng, khả năng thao tác trên thiết bị thật và thời gian hoàn thành nhiệm vụ cần playtest. Các chế độ endgame, mọi công thức, save cũ và tất cả nội dung offline được rà theo mã nguồn, tài liệu và độ phủ kiểm thử hiện có.
