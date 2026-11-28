# Nâng cấp PvE — Tháp Hầm Ngục và phần thưởng

**Trạng thái** — Đã chốt hướng thiết kế, chưa triển khai. Ghi nhận ngày 28/11/2026.

Tháp Hầm Ngục là đường chơi chính. Người chơi có thể đi qua 11 vùng và phát triển build bằng tài nguyên kiếm trong Tháp và công thức hiện có ở Lò Rèn. Các lựa chọn bên cạnh phục vụ một mục tiêu cụ thể như săn đúng vật phẩm, tập cơ chế Thủ Hộ, so build hoặc lấy một hiệu ứng Độc Bản.

Hiện tại, Tháp, Hầm Ngục theo vùng và Khe Nứt dùng chung hệ rơi đồ. Các lượt hầm có thể cùng ghi nhận Thủ Hộ và mở vùng. Đợt nâng cấp quy tiến trình mở vùng về đường leo Tháp để người chơi luôn biết bước tiếp theo. [PvE hiện tại](10-noi-dung-pve-va-hoat-dong.md) · [Ghi tiến trình hiện tại](../../src/App.tsx#L579) · [Hệ rơi đồ](../../src/sim/dungeonMap.ts#L700)

## Giữ, gộp và bỏ

| Hoạt động hiện tại | Quyết định | Lý do người chơi chọn |
| --- | --- | --- |
| **Tháp Hầm Ngục** | **Giữ làm chế độ chính.** Tầng 1–11 đi qua 11 vùng và Thủ Hộ theo thứ tự. Hạ Chaos Prime ở tầng 11 hoàn thành hành trình qua 11 vùng. Từ tầng 12, chủ đề vùng luân phiên và thử thách tăng theo tầng. | Tiến triển tổng thể, khám phá phòng, lấy đồ, đánh Thủ Hộ và mở mục tiêu tiếp theo trong cùng lượt. |
| **Hầm Ngục theo vùng** | **Gộp thành Săn Mục Tiêu trong Tháp.** Chơi lại một vùng đã vượt. Bỏ menu Hầm Ngục riêng cùng ba mức Normal, Hard và Nightmare. Dùng Ấn Ký Tháp để tăng thử thách. | Bảo đảm kiếm đúng loại tài nguyên hoặc đúng ô trang bị đang thiếu. |
| **Đấu Trường Boss vùng** | **Gộp Thủ Hộ vào tuyến Tháp.** Trận đánh riêng chuyển thành **Đấu Tập** trong hồ sơ Thủ Hộ sau lần chạm trán đầu tiên. Bỏ vòng farm thưởng từ đấu trường boss thường. | Tập né, xử lý chuyển pha và thử cách phá Định Lực trước khi quay lại tầng đang kẹt. |
| **Khe Nứt Định Mệnh** | **Gộp vào Tháp** dưới dạng lượt chơi theo mã tuần hoặc mã tự nhập. Bỏ lựa chọn mã ngày. | Chạy lại cùng điều kiện để so tầng cao nhất, thời gian vượt tầng và chuỗi phản ứng giữa các build. |
| **Đấu Trường Sinh Tồn** | **Bỏ lối vào riêng.** Đưa các đợt phục kích và lựa chọn nâng cấp tạm vào phòng tùy chọn **Rương Nguyền Rủa** trong Tháp. | Đổi thời gian và rủi ro trong lượt lấy phần thưởng được báo trước. |
| **Thủ Hộ Giác Tỉnh** | **Giữ riêng** trong nhóm thử thách cuối game. Mở sau khi vượt tầng 15. | Thử sức với trùm nhiều pha và săn hiệu ứng Độc Bản được công bố trước. |
| **Thám Hiểm, Farm Boss và Hầm Ngục Ngoại Tuyến** | **Gộp thành Thám Hiểm Ngoại Tuyến.** Chọn một vùng đã mở. Bỏ hai thiết lập farm boss và chạy hầm riêng. | Chuẩn bị nguyên liệu rèn đồ cho phiên tiếp theo và có cơ hội nhận Khế Ước dùng trong Tháp. |

Lối vào mặc định tại Thánh Điện là **Chơi tiếp Tháp** và dẫn đến tầng mở cao nhất. Trong màn Tháp, **Săn Mục Tiêu** xuất hiện sau khi vượt vùng đầu tiên. **Khe Nứt Định Mệnh** dùng điều kiện hiển thị hiện tại là cấp 10 hoặc mở tầng 5. Mục Thủ Hộ hiển thị cơ chế boss, lối vào Đấu Tập và thử thách Giác Tỉnh khi đã mở. [Điều kiện hiển thị hiện tại](../../src/sim/uiViewModels.ts#L153)

## Tiến tầng và nhận thưởng

1. **Vào tầng.** Người chơi thấy tên vùng, Thủ Hộ, mục tiêu và phần thưởng mốc nếu có. Trong tầng, quái thường cho EXP và tài nguyên cơ bản. Tinh anh, trùm và phòng phụ là các nguồn chính của trang bị, Lõi Đột Phá, Cổ Thư, Cổ Ngữ và Mảnh Tinh Tú theo bảng rơi của tầng.
2. **Hạ Trùm Tầng.** Chiến thắng ghi mốc vượt tầng, mở tầng kế và cập nhật nhiệm vụ Thủ Hộ tương ứng. Thưởng mốc và thưởng nhiệm vụ cùng mục tiêu dùng một lượt nhận. Chiến lợi phẩm đã ghi nhận được giữ khi thua hoặc về Thánh Điện.
3. **Chọn đi tiếp hoặc về Thánh Điện.** Khi đi tiếp, người chơi chọn nhánh để định hướng tầng sau. Nhánh Kho Báu ưu tiên trang bị và nguyên liệu. Sảnh Tinh Anh ưu tiên Cổ Thư và Lõi. Đàn Tế trao Phúc Lợi trong lượt. Lò Luyện Thủ Hộ tăng thử thách để lấy phần thưởng có giá trị cao hơn.
4. **Nâng build.** Khi cần đúng một nguyên liệu, người chơi có thể chọn Săn Mục Tiêu hoặc điều chế tại Lò Rèn rồi quay lại tầng đang tiến. Cả hai đường dùng chung hệ kinh tế. [Kinh tế và điều chế](09-trang-bi-che-tao-va-kinh-te.md) · [Nhánh Tháp và Phúc Lợi](29-nang-cap-noi-dung-va-moi-truong-pve-v1.5.md)

## Luật và phần thưởng theo hoạt động

### Săn Mục Tiêu

- Chọn vùng đã vượt, sau đó chọn **một** mục tiêu trong danh sách hiển thị trước khi vào.

| Lựa chọn | Kết quả khi thắng |
| --- | --- |
| Tinh Thể Nguyên Tố | Một gói Tinh Thể đúng hệ đã chọn. |
| Lõi Đột Phá | Một Lõi đúng hệ đã chọn. |
| Cổ Thư Phép | Một Cổ Thư đúng loại đã chọn trong Phụ Trợ, Khống Chế hoặc Môi Trường. |
| Trang bị | Một món đúng ô đã chọn trong trượng, áo, nhẫn hoặc lõi. Cấp đồ, phẩm chất và dòng chỉ số theo bảng rơi của tầng. |

- Vượt lượt săn bảo đảm một phần thưởng đúng mục tiêu. Phần thưởng đó thay rương cuối lượt, bên cạnh chiến lợi phẩm thường từ các trận đã đánh. Thua hoặc rời trước khi hạ trùm sẽ kết thúc lượt săn ở trạng thái chưa hoàn thành.
- Lượt săn ghi kết quả săn riêng. Thưởng mốc và tiến độ mở tầng, mở vùng thuộc lượt leo chính. Độ sâu của tầng tiếp tục quyết định giá trị trang bị.

### Đấu Tập, Khe Nứt và Rương Nguyền Rủa

| Hoạt động | Kết quả và điều kiện |
| --- | --- |
| **Đấu Tập** | Mở khi người chơi gặp Thủ Hộ ở tầng chính, kể cả khi thua. Tái hiện các pha của trận đó và hiển thị pha đã tới, thời gian và sát thương nhận. Kết quả chỉ phục vụ luyện tập. |
| **Khe Nứt** | Cùng mã tái tạo bố cục, đội hình và sự kiện ở cùng tầng. Bảng kết quả lưu build và cấu hình thử thách để phân biệt các lượt chạy khác điều kiện. Phần thưởng giới hạn ở kỷ lục và danh hiệu theo mốc. |
| **Rương Nguyền Rủa** | Phòng phụ hiển thị phần thưởng và điều kiện trước khi mở rương. Hoàn thành các đợt phục kích nhận phần thưởng của phòng. Nâng cấp được chọn trong thử thách chỉ có hiệu lực trong lượt hiện tại. Phòng nằm ngoài đường bắt buộc đến Trùm Tầng. |

### Thủ Hộ Giác Tỉnh

- Lần đầu vượt tầng 15 trao **một Chìa Khóa Thủ Hộ**. Các Trùm Tầng ở tầng cao tiếp tục có cơ hội rơi chìa. Màn chọn trùm hiển thị hiệu ứng Độc Bản được bảo đảm và yêu cầu có chìa trước khi vào.
- Thắng đổi **một chìa** lấy một món Thần Thoại có hiệu ứng của trùm và Mảnh Tinh Tú. Lần thắng đầu ghi chiến tích. Thua hoặc rời trận giữ quyền thử lại bằng chìa đang có. Trừ chìa, ghi chiến tích và trao thưởng phải thành công trong cùng một lần cập nhật bản lưu. [Ba Thủ Hộ và hiệu ứng](../../src/content/endgame.ts#L292)

### Thám Hiểm Ngoại Tuyến

- Người chơi chọn vùng đã mở để tích lũy **Tinh Hoa, Bụi Thánh và Tinh Thể theo vùng** trong tối đa **8 giờ**. Khế Ước có thể xuất hiện sau các chu kỳ hợp lệ. Báo cáo khi trở lại hiển thị thời gian tính thưởng, số lượng và Khế Ước nếu có.
- Bỏ EXP, đồ rơi trực tiếp và chìa khỏi bảng thưởng Thám Hiểm mới. Tiến độ lên cấp và săn trang bị quay về các hoạt động thực chiến. [Cách tính ngoại tuyến hiện tại](../../src/sim/offlineCalculator.ts)

## Chuyển đổi bản lưu

| Dữ liệu v4 | Yêu cầu khi chuyển đổi |
| --- | --- |
| Nhân vật, đồ, tài nguyên và cổ vật | Giữ toàn bộ cấp, EXP, build, vật phẩm, chìa và Khế Ước đã sở hữu. |
| Tầng và vùng đã mở | Giữ tầng Tháp có thể vào và quyền truy cập vùng hiện hữu. Dùng mốc Tháp có trong save để xác định tầng đã vượt. Thắng ở chế độ cũ không tự suy ra người chơi đã vượt tầng Tháp tương ứng. Vùng từng vượt hầm hoặc từng hạ Thủ Hộ vẫn có thể chọn để săn. |
| Thưởng mốc | Dùng trạng thái nhiệm vụ đã nhận để chặn cấp lại cùng phần thưởng. Khi tải lại hoặc cập nhật từ nhiều tab, một mốc đủ điều kiện chỉ được trao một lần. |
| Kỷ lục cũ | Giữ thành tích Sinh Tồn, Hầm Ngục, Khe Nứt và Giác Tỉnh trong Phòng Trưng Bày. Nhận diện kỷ lục Khe Nứt cũ theo bộ luật đã chơi để so thành tích hợp lệ. |
| Thiết lập ngoại tuyến | Thám Hiểm giữ vùng hiện tại nếu hợp lệ. Farm Boss chuyển sang vùng của boss đã chọn, còn Hầm Ngục Ngoại Tuyến dùng vùng cũ. Nếu vùng không hợp lệ, dùng Đồng Bằng Khởi Nguyên. Chốt kỳ thưởng đang chờ theo quy tắc cũ đúng một lần khi chuyển đổi, rồi bắt đầu tích lũy theo bảng mới. |

## Nghiệm thu

- [ ] Từ bản lưu mới, người chơi vào Tháp từ nút chính và đi qua tầng 1–11 chỉ bằng phần thưởng trong Tháp, cộng điểm, trang bị và Lò Rèn. Tầng kế mở đúng khi trùm của tầng hiện tại bị hạ.
- [ ] Khi đổi giữa leo chính, săn, đấu tập và Khe Nứt, hệ thống chỉ cập nhật tiến trình của hoạt động tương ứng. Một lần hạ Thủ Hộ ở tuyến chính hiển thị đúng nhiệm vụ và thưởng mốc.
- [ ] Lượt săn thắng trao đúng loại hoặc đúng ô đã chọn, một lần. Trận thua, rời lượt, tải lại và thao tác nhận lặp được kiểm tra riêng.
- [ ] Cùng mã và cấu hình Khe Nứt tái tạo các điều kiện đã công bố. Kỷ lục được lưu khi tải lại. Đấu Tập hiển thị kết quả kể cả khi thua.
- [ ] Có thể vượt một tầng mà không vào phòng Rương Nguyền Rủa. Khi mở rương và vượt thử thách, người chơi nhận đúng phần thưởng đã xem trước.
- [ ] Lần đầu vượt tầng 15 mở Giác Tỉnh và cấp một chìa. Thắng ghi đúng hiệu ứng Độc Bản và trừ đúng một chìa. Thua giữ chìa. Ghi bản lưu thất bại phải giữ nhất quán cả chìa lẫn phần thưởng.
- [ ] Save cũ đi được qua luồng mới mà giữ đúng đồ, tiến độ và kỷ lục. Hai lần tải cùng bản lưu qua mốc chuyển đổi chỉ ghi nhận một kỳ thưởng ngoại tuyến.
- [ ] Đo với cùng build ở cùng chặng. Theo dõi thời gian tới **đúng vật phẩm** khi săn và khi leo, cùng EXP, Tinh Hoa và giá trị trang bị nhận mỗi phút. Săn phải hiệu quả hơn với vật phẩm đã chọn. Leo tầng mới phải đem lại tiến triển tổng thể tốt hơn. Chốt lượng Tinh Thể mỗi gói, tỉ lệ rơi chìa, hệ số Ấn Ký và ngưỡng danh hiệu bằng mô phỏng và playtest trước nghiệm thu cân bằng.
