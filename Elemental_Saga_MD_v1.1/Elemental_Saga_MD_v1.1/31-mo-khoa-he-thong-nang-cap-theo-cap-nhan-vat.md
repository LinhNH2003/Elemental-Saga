# Nâng cấp tiến trình — Mở khóa hệ thống theo cấp nhân vật

**Trạng thái** — Đã chốt lộ trình thiết kế. Phần Thông Thạo, Tiến Hóa và Đột Phá Chiêu Thức đã triển khai. Ghi nhận ngày 28/11/2026. [Đặc tả chiêu thức](32-nang-cap-va-dot-pha-chieu-thuc.md)

Người chơi học chiến đấu bằng hai phép, rồi lần lượt mở cách tăng chỉ số, chuẩn bị trang bị và chuyên hóa build. **Cấp nhân vật** quyết định quyền sử dụng các hệ thống trong bảng. **Tầng Tháp** quyết định tiến trình PvE và các thử thách gắn với Tháp. Lượt leo chính phải cung cấp đủ tiến trình để người chơi gặp các mốc nâng cấp theo thứ tự. [Tiến trình Tháp Hầm Ngục](30-nang-cap-thap-ham-nguc-va-phan-thuong.md)

## Lộ trình mở khóa

| Cấp nhân vật | Mở khóa | Quyết định dành cho người chơi |
| ---: | --- | --- |
| **1** | Hai ô phép, né, nhặt và mặc trang bị. | Dùng hai nguyên tố để tạo phản ứng và so món đồ vừa nhặt với món đang mặc. |
| **2** | Phân bổ và tẩy Điểm Tiềm Năng. | Chọn INT, VIT, WIS hoặc AGI tùy theo sát thương, độ bền, Mana hoặc nhịp thi triển đang cần. |
| **3** | Ô phép 3. | Thêm một nguyên tố để thử phản ứng Tam Nguyên. |
| **4** | Lò Rèn cơ bản gồm cường hóa và tháo dỡ. | Đầu tư vào món đang dùng hoặc đổi đồ dư lấy nguyên liệu. |
| **5** | Cây Thiên Phú và quyền dùng điểm thiên phú. | Bắt đầu một nhánh phù hợp. Các nút sâu dùng điều kiện nhánh, điểm và vật phẩm hiện có. |
| **6** | Ô phép 4 và quyền chọn một phép miễn phí của mốc cấp 6. | Bổ sung diện rộng, khiên hoặc hồi phục tùy điểm yếu của bộ phép. |
| **7** | Thông Thạo, Tiến Hóa Phép và bậc Đột Phá đầu tiên. | Tăng Thông Thạo bằng cách dùng phép trong Tháp hoặc chi Tinh Hoa. Xem điều kiện từng bậc trong [đặc tả chiêu thức](32-nang-cap-va-dot-pha-chieu-thuc.md). |
| **8** | Khía Cạnh Nguyên Tố. | Bật và chọn hành vi nguyên tố giúp bộ phép đang dùng, ví dụ lan ấn Phong sang mục tiêu bên cạnh. |
| **9** | Triệu hồi, đổi hệ và nâng cấp Tinh Linh. | Chọn nguyên tố Tinh Linh để hỗ trợ thứ tự gắn ấn và kích hoạt phản ứng. |
| **10** | Ô phép 5 và quyền chọn một phép miễn phí của mốc cấp 10. | Hoàn thiện bộ phép với sát thương, phá Định Lực hoặc bảo hộ. |
| **11** | Cổ Ngữ Hỗ Trợ gắn **theo ô phép**. | Chọn hiệu ứng phù hợp với vai trò của từng ô. |
| **12** | Khảm Cổ Ngữ và Tôi Luyện **trang bị**. | Tinh chỉnh món định giữ. Các điều kiện về lỗ khảm, phẩm chất, nguyên liệu và lượt tôi luyện vẫn áp dụng. |
| **13** | Hiệu ứng và nâng cấp Cổ Vật. | Cổ Vật đã sở hữu bắt đầu đóng góp vào build và có thể được nâng cấp. |
| **15** | Thăng Hoa. | Chọn Cộng Hưởng Sư, Trận Pháp Sư hoặc Chiến Pháp Sư. |

Các mốc ô phép, lựa chọn phép cấp 6 và 10, Thông Thạo 3 để Tiến Hóa, cùng Thăng Hoa cấp 15 được kế thừa từ cơ chế hiện hành. Phần thưởng phép miễn phí mỗi mốc chỉ nhận một lần và tự gắn vào ô vừa mở khi người chơi chọn. [Mốc ô phép](../../src/sim/characterStats.ts#L56) · [Lựa chọn phép và Tiến Hóa](../../src/content/progressionUpgrades.ts) · [Cơ chế trang bị](09-trang-bi-che-tao-va-kinh-te.md)

## Luật mở khóa và phản hồi trong game

- **Tích lũy trước, sử dụng khi đủ cấp.** Điểm Tiềm Năng và điểm thiên phú vẫn tích theo công thức cấp hiện có. Người chơi có thể nhận, xem và giữ Lõi Đột Phá, Cổ Ngữ hay Cổ Vật trước mốc sử dụng. Ví dụ, nhặt Cổ Ngữ trang bị ở cấp 8 thì Túi Đồ hiển thị **“Khảm mở ở cấp 12”**. Trang bị thông thường vẫn mặc được từ cấp 1.
- **Một điều kiện dùng chung.** Giao diện, xử lý thao tác, chỉ số tính toán và hiệu ứng thực chiến đọc cùng điều kiện mở. Với nhân vật mới, Khía Cạnh bắt đầu có hiệu lực ở cấp 8, Tinh Linh bắt đầu tham chiến ở cấp 9 và Cổ Vật bắt đầu cộng hiệu ứng ở cấp 13. Khi đổi build, áp dụng các thành phần đủ điều kiện. Tùy chọn **Hiện tất cả** cho xem trước các hệ đang khóa.
- **Thông báo ngay khi đạt mốc.** Hiển thị tên hệ vừa mở và một hành động tiếp theo. Ô phép mới dùng được ngay trong trận khi đã có phép gắn hợp lệ. Thao tác cần Thánh Điện vẫn mở từ giao diện tương ứng sau khi trở về. Nếu nhận nhiều cấp cùng lúc, gom các mốc mới vào một thông báo.
- **Giữ mốc cấp và mốc tầng độc lập.** Cấp nhân vật 15 mở Thăng Hoa. Vượt tầng Tháp 15 mở Thủ Hộ Giác Tỉnh theo đặc tả PvE. [Mốc Thủ Hộ Giác Tỉnh](30-nang-cap-thap-ham-nguc-va-phan-thuong.md)

## Thông Thạo trong Tháp

EXP Thông Thạo trong Tháp đã được triển khai theo từng phép. Quy tắc tích trước mốc cấp, kết toán lượt và quyền giữ lại của chiêu đã đầu tư được mô tả trong [đặc tả chiêu thức](32-nang-cap-va-dot-pha-chieu-thuc.md#nâng-thông-thạo).

## Chuyển đổi bản lưu cũ

Giữ điểm đã phân, phép, cấp Thông Thạo, trang bị, cổ vật, Tinh Linh và cấu hình đã lưu. Với bản lưu dưới mốc mới, duy trì quyền sử dụng hệ đã đầu tư hoặc cấu hình đang sử dụng có trong dữ liệu cũ. Khi chuyển đổi, ghi quyền giữ lại theo từng hệ để kết quả ổn định sau khi tải lại. Hệ chưa có quyền giữ lại sẽ mở theo bảng cấp. Các giá trị mặc định được bổ sung trong bước tải save không tự cấp quyền sử dụng sớm. [Cấu hình khởi đầu và chuyển đổi hiện tại](../../src/persistence/saveManager.ts)

## Tiêu chí nghiệm thu

- [ ] Với bản lưu mới, thử từng hệ ở cấp liền trước và đúng cấp mở. Giao diện, thao tác và hiệu ứng thực chiến phản ánh cùng một kết quả.
- [ ] Cấp 3, 6 và 10 mở đúng ô. Lựa chọn phép miễn phí cấp 6 và 10 nhận đúng một lần ở mỗi mốc, kể cả sau khi tải lại.
- [ ] Điểm và vật phẩm nhận sớm giữ nguyên số lượng. Tới đúng cấp, người chơi sử dụng được chúng khi đáp ứng điều kiện riêng của thao tác.
- [ ] Leo Tháp trước và sau cấp 7 ghi đúng EXP Thông Thạo theo từng phép. Chuyển tầng hoặc kết toán lại không cộng trùng. Tiến Hóa mở đúng khi đủ cả hai điều kiện.
- [ ] Save cũ dưới mốc vẫn dùng được cấu hình đã đầu tư. Cấu hình mới ở cùng cấp tuân thủ khóa. Tải lại giữ đúng quyền đã chuyển đổi, điểm đã cộng và tài nguyên.
- [ ] Kiểm tra Hỏa, Thủy và Lôi trong Tháp từ save mới bằng đánh tay và Auto. Cả ba vượt được đoạn đầu với bộ công cụ đã mở và tiếp cận được các nguồn EXP trong tuyến chính. Đo tầng và thời gian chạm cấp 3, 6, 10 và 15, cùng thời điểm người chơi gặp lần đầu các tình huống cần khống chế, hồi phục hoặc phá Định Lực. Dùng kết quả để cân EXP và độ khó các tầng đầu khi Khía Cạnh, Tinh Linh chưa hoạt động.
