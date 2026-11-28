# Vũ khí và Trang Bị — Nguồn rơi, Cường Hóa và Thăng Phẩm

**Trạng thái** — Đối chiếu với bản triển khai ngày 28/11/2026.

Pháp sư có bốn ô đồ. **Pháp Trượng** ưu tiên Pháp Lực, **Pháp Bào** ưu tiên sinh lực, **Nhẫn Ấn** hỗ trợ sát thương phản ứng và **Linh Hạch** hỗ trợ Mana, phản ứng và nguyên tố. Thưởng bộ kích hoạt khi mặc đủ **2 hoặc 4 món** cùng bộ. Khi so hai món, xem cả chỉ số sau khi mặc và mốc thưởng bộ. [Ô và bộ trang bị](../../src/content/equipment.ts#L17) · [Tính chỉ số khi mặc](../../src/sim/characterStats.ts#L344)

## Nguồn kiếm đồ

Tháp Hầm Ngục là nguồn rơi chính. Bảng dưới đây ghi tỷ lệ rơi **một món** theo loại địch, sau đó là phân bổ phẩm chất cơ sở **khi đã rơi đồ**. Độ sâu của tầng, Ấn Ký, nhánh và bảo hiểm có thể điều chỉnh kết quả.

| Địch trong Tháp | Có trang bị | Thường | Lam | Tím | Huyền Thoại | Thần Thoại |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Quái nhỏ | 22% | 64% | 30% | 6% | 0% | 0% |
| Tinh Anh | 62% | 0% | 44% | 40% | 14% | 2% |
| Trùm Tầng | 100% | 0% | 16% | 44% | 30% | 10% |

Đồ rơi từ quái dùng cấp cơ sở `max(cấp nhân vật, 2 × tầng)`, rồi cộng ngẫu nhiên **0–1 cấp** với quái thường hoặc Tinh Anh và **0–2 cấp** với Trùm Tầng. Trang bị và tài nguyên xuất hiện dưới dạng chiến lợi phẩm để nhặt. [Bảng rơi cơ sở](../../src/sim/dungeonMap.ts#L67) · [Cấp đồ và cách quay phẩm chất](../../src/sim/dungeonMap.ts#L839)

| Nguồn khác | Cách nhận và kết quả |
| --- | --- |
| **Khởi đầu** | Có sẵn bốn món Thường cấp 1, mỗi ô một món. |
| **Rương Nguyền Rủa** | Hoàn thành đợt phục kích trong thời hạn để nhận **một món Tím hoặc Huyền Thoại** và Cổ Ngữ theo nguyên tố của trùm. Phần thưởng của rương có 35% cơ hội là Huyền Thoại. |
| **Boss vùng** | Thắng để nhận lượt quay trang bị. Khi lượt quay cho đồ Thần Thoại, hiệu ứng Độc Bản đặc trưng của boss có trọng số **gấp 3** so với các hiệu ứng khác. |
| **Thủ Hộ Giác Tỉnh** | Thắng để nhận **một món Thần Thoại** có ô, hệ và hiệu ứng Độc Bản được chỉ định bởi trùm. |
| **Chế Tạo Có Mục Tiêu** | Trả **380 Tinh Hoa + 4 Bụi Thánh** tại Lò Rèn để tạo một món bằng cấp nhân vật. Người chơi chọn ô và bộ. Phẩm chất và dòng thuộc tính được quay. |
| **Rương Cổ Ngữ** | Trả **60 Tinh Hoa** để mở một món ngẫu nhiên, cấp món trong khoảng cấp nhân vật ±1, tối thiểu cấp 1. Rương và các lượt quay boss đủ điều kiện dùng bộ đếm bảo hiểm với mốc **10 lượt cho Huyền Thoại trở lên** và **25 lượt cho Thần Thoại**, tính từ lần bộ đếm tương ứng về 0. |
| **Ngoại tuyến** | Bản hiện tại quay một món sau mỗi 12 chu kỳ, tối đa 3 hoặc 4 món tùy hoạt động. Theo đặc tả PvE mới, Thám Hiểm Ngoại Tuyến sẽ tập trung vào nguyên liệu và Khế Ước, còn Săn Mục Tiêu trong Tháp sẽ bổ sung lựa chọn săn đúng ô. |

[Đồ khởi đầu](../../src/content/equipment.ts#L73) · [Rương Nguyền Rủa](../../src/sim/combatSim.ts#L1452) · [Hiệu ứng ưu tiên theo boss](../../src/sim/crafting.ts#L119) · [Thưởng Giác Tỉnh](../../src/App.tsx#L949) · [Chế tạo](../../src/App.tsx#L2329) · [Rương và bảo hiểm](../../src/sim/crafting.ts#L539) · [Thưởng ngoại tuyến](../../src/sim/offlineCalculator.ts#L104) · [Đặc tả PvE tiếp theo](30-nang-cap-thap-ham-nguc-va-phan-thuong.md)

## Cấp món, phẩm chất và mức Cường Hóa

- **Cấp món** đi vào lực nền khi tạo đồ. Trình trang bị hiện tại cho mặc món đã có trong túi vào đúng ô.
- **Phẩm chất** quyết định hệ số lực, số dòng thuộc tính cơ sở và số lỗ khảm mặc định.
- **Mức Cường Hóa** là số `+n` của chính món đó. Lực hiệu dụng được tính bằng `round(lực nền × hệ số phẩm chất × (1 + 0,08 × n))`.

| Phẩm chất | Hệ số lực | Dòng thuộc tính cơ sở | Lỗ khảm mặc định | Mốc hiệu ứng |
| --- | ---: | ---: | ---: | --- |
| **Thường · Trắng** | ×1,00 | 1 | 0 | Phẩm chất cơ bản. |
| **Lam** | ×1,22 | 2 | 0 | Có dòng thuộc tính thứ hai. |
| **Tím** | ×1,48 | 3 | 1 | Mốc đủ phẩm chất cho Khảm và Tôi Luyện. |
| **Huyền Thoại** | ×1,78 | 4 | 2 | Có thể kích hoạt Từ Ngữ Cổ Ngữ với cặp phù hợp trên cùng một món. |
| **Thần Thoại** | ×2,15 | 4 | 2 | Có hiệu ứng Độc Bản. |

Ví dụ, Pháp Trượng Lam cấp 10 +0 có **73 lực hiệu dụng** trong mẫu đối chiếu, còn Pháp Trượng Huyền Thoại cấp 1 +0 có **59**. Phẩm chất quyết định một phần sức mạnh, cùng với cấp món, dòng thuộc tính và thưởng bộ. [Phẩm chất](../../src/content/equipment.ts#L62) · [Lỗ khảm](../../src/content/itemization.ts#L330) · [Lực hiệu dụng](../../src/sim/characterStats.ts#L246) · [Luồng mặc đồ](../../src/App.tsx#L2875)

## Cường Hóa từ +0 đến +15

Vào **Thánh Điện → Lò Rèn → Cường Hóa & Tẩy Luyện**, chọn món và bấm **Cường Hóa +1**. Mỗi lần tốn số tài nguyên trong hàng ứng với **mức sẽ đạt**, giữ nguyên phẩm chất và cấp món. Công thức dùng `round(110 × n^1,45)` Tinh Hoa. Từ +3, chi phí Bụi Thánh là `floor(1,5 × n)`.

| Mức đạt được | Tinh Hoa | Bụi Thánh | Mốc thuộc tính |
| ---: | ---: | ---: | --- |
| +1 | 110 | 0 | — |
| +2 | 301 | 0 | — |
| +3 | 541 | 4 | — |
| +4 | 821 | 6 | — |
| +5 | 1.135 | 7 | Tăng một dòng thuộc tính. |
| +6 | 1.478 | 9 | — |
| +7 | 1.848 | 10 | — |
| +8 | 2.243 | 12 | — |
| +9 | 2.661 | 13 | — |
| +10 | 3.100 | 15 | Tăng một dòng thuộc tính. |
| +11 | 3.560 | 16 | — |
| +12 | 4.038 | 18 | — |
| +13 | 4.535 | 19 | — |
| +14 | 5.050 | 21 | — |
| +15 | 5.581 | 22 | Tăng một dòng thuộc tính. |

Tổng chi phí đi từ +0 đến +15 là **37.002 Tinh Hoa và 172 Bụi Thánh**. Mỗi nấc tăng hệ số lực thêm **0,08** và hệ số áp vào các dòng thuộc tính cơ sở thêm **0,05**. Ở +5, +10 và +15, hệ thống chọn thêm một dòng để tăng **25% giá trị của dòng trước khi làm tròn**, với mức tăng tối thiểu 1 đơn vị. [Chi phí và mốc Cường Hóa](../../src/sim/crafting.ts#L225) · [Hệ số áp dòng thuộc tính](../../src/sim/characterStats.ts#L379)

**Chuyển Cường Hóa.** Khi đổi sang món mới, số nấc có thể chuyển bằng `max(1, floor(mức nguồn × 0,75))` nếu món nguồn đã cường hóa. Giao diện áp dụng khi mức này cao hơn mức của món đích. Sau khi chuyển, món đích đạt mức tính được và món nguồn về +0. [Chuyển Cường Hóa](../../src/sim/crafting.ts#L373) · [Kiểm tra món đích](../../src/App.tsx#L2411)

## Thăng Phẩm trang bị

**Thăng Phẩm** là thao tác lên bậc của trang bị tại Lò Rèn. Mỗi lần đi lên đúng một bậc và cần có món trong Túi cùng **600 Tinh Hoa + 1 Mảnh Tinh Tú**. Thần Thoại là bậc tối đa.

| Bậc hiện tại → Bậc đạt được | Tinh Hoa | Mảnh Tinh Tú | Hiệu ứng thêm |
| --- | ---: | ---: | --- |
| **Thường → Lam** | 600 | 1 | Hệ số lực ×1,22 và thêm dòng thuộc tính thứ hai. |
| **Lam → Tím** | 600 | 1 | Hệ số lực ×1,48, thêm dòng thứ ba và lỗ khảm đầu tiên. |
| **Tím → Huyền Thoại** | 600 | 1 | Hệ số lực ×1,78, thêm dòng thứ tư và đủ hai lỗ khảm mặc định. |
| **Huyền Thoại → Thần Thoại** | 600 | 1 | Hệ số lực ×2,15 và nhận một hiệu ứng Độc Bản phù hợp ô. |

Tổng chi phí đi từ Thường đến Thần Thoại là **2.400 Tinh Hoa và 4 Mảnh Tinh Tú**. Món giữ cấp, mức Cường Hóa, bộ, các dòng đang có và Cổ Ngữ đã khảm. Các dòng bổ sung được quay theo bậc đạt được. Lỗ đã mở bằng Búa Cổ Ngữ tiếp tục được giữ. [Chi phí Thăng Phẩm](../../src/App.tsx#L2294) · [Kết quả Thăng Phẩm](../../src/sim/crafting.ts#L323)

Ví dụ, Pháp Trượng Lam cấp 10 +5 trong mẫu có **102 lực hiệu dụng, 2 dòng và 0 lỗ khảm**. Thăng lên Tím đưa món lên **124 lực hiệu dụng, 3 dòng và 1 lỗ khảm**, giữ cấp 10 và mức +5.

## Trạng thái kiểm chứng

- Mẫu mô phỏng đã đối chiếu chi phí theo công thức và kiểm tra lực, số dòng, lỗ khảm cùng bậc đạt được. Bộ kiểm thử trang bị, Lò Rèn và cuối game ở lượt đối chiếu đạt **19/19**. [Kiểm thử Lò Rèn](../../src/tests/itemizationUpgrade02.test.ts#L385) · [Kiểm thử cấp món](../../src/tests/equipmentLoadout.test.ts#L53)
- **Lỗi đã tái hiện.** Món Lam sinh từ bảng rơi có 0 lượt Tôi Luyện. Khi lên Tím, mã giữ giá trị 0 của món đó. Món Tím rơi trực tiếp có 5 lượt. [Khởi tạo lượt khi lên bậc](../../src/sim/crafting.ts#L343)
