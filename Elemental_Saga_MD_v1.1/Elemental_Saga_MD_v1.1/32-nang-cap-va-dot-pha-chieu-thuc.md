# Nâng cấp và Đột Phá Chiêu Thức

**Trạng thái** — Đã triển khai và kiểm chứng ngày 28/11/2026. Chi phí và hệ số thưởng là thông số cân bằng ban đầu.

Tại **Thánh Điện → Pháp Thuật**, chọn một chiêu đã học để xem bậc, cấp Thông Thạo, EXP, điều kiện và nguyên liệu của bậc kế tiếp. Mỗi chiêu có tiến trình riêng. Đổi ô phép hoặc build vẫn sử dụng cấp Thông Thạo và bậc của chiêu đó. [Giao diện nâng cấp](../../src/ui/panels/BuildProgressionControls.tsx#L109)

## Nâng Thông Thạo

- **Mở ở cấp nhân vật 7.** Chiêu đã học bắt đầu ở Thông Thạo 1 và đạt tối đa **20**. Chiêu trong bản lưu cũ đã đạt Thông Thạo 2 trở lên giữ quyền tiếp tục nâng trước cấp 7.
- **Dùng chiêu để tích EXP.** Mỗi lần thi triển hoàn tất được tính **12 EXP** cho chiêu đó khi kết toán hợp lệ. Trong Tháp, lượt chơi ghi số lần dùng phép cùng đợt thưởng hoặc khi kết thúc hay rời lượt. Các lần dùng chiêu đã kết toán được lấy ra khỏi bộ đếm. Đấu trường cũng ghi khi thắng, hoặc khi kết toán Sinh Tồn đã sang đợt 2 trở đi.
- **Tích EXP trước cấp 7.** EXP đã tích được tính vào cấp Thông Thạo khi đủ điều kiện. Từ Thông Thạo `n` lên `n + 1` cần `100 × n` EXP. EXP dư được chuyển tiếp sang mốc kế.
- **Nâng ngay bằng Tinh Hoa.** Từ Thông Thạo `n` lên `n + 1` tốn `180 × n` Tinh Hoa và giữ phần EXP đã tích. Ví dụ, mua hai lần nâng từ Thông Thạo 1 lên 3 tốn `180 + 360 = 540` Tinh Hoa.
- **Hiệu ứng.** Với chiêu có sát thương trực tiếp, hệ số Thông Thạo là `1 + (cấp Thông Thạo − 1) × hệ số riêng của chiêu`. Đạt **Thông Thạo 3** cùng điều kiện mở nâng cấp cho phép chọn nhánh Tiến Hóa hiện có. [Tiến trình Thông Thạo](../../src/sim/progression.ts#L77) · [Ghi thưởng Tháp](../../src/App.tsx#L450) · [Công thức sát thương](../../src/sim/damageResolver.ts#L76)

## Bậc, điều kiện và chi phí Đột Phá

Chiêu đã học bắt đầu ở **Trắng**. Để Đột Phá, chiêu phải ở bậc liền trước, đạt cấp nhân vật và Thông Thạo yêu cầu, đồng thời có đủ mọi nguyên liệu trong hàng tương ứng. Các số dưới đây là chi phí **của lần lên bậc đó**. Tinh Thể và Lõi Đột Phá dùng đúng nguyên tố của chiêu.

| Bậc đạt được | Cấp nhân vật tối thiểu | Thông Thạo tối thiểu | Tinh Hoa | Tinh Thể cùng hệ | Lõi cùng hệ | Mảnh Tinh Tú | Uy lực so với Trắng | Thời lượng vùng/buff so với Trắng |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Trắng** | 1 sau khi học chiêu | 1 | 0 | 0 | 0 | 0 | Cơ bản | Cơ bản |
| **Lục** | 7 | 3 | 240 | 4 | 0 | 0 | +4% | +2% |
| **Lam** | 9 | 6 | 600 | 7 | 1 | 0 | +8% | +4% |
| **Tím** | 11 | 10 | 1.200 | 12 | 1 | 1 | +12% | +6% |
| **Huyền Thoại** | 13 | 14 | 2.400 | 18 | 2 | 2 | +16% | +8% |
| **Thần Thoại** | 15 | 18 | 4.800 | 24 | 3 | 3 | +20% | +10% |

Tổng chi phí Đột Phá một chiêu từ Trắng lên Thần Thoại là **9.240 Tinh Hoa, 65 Tinh Thể cùng hệ, 7 Lõi cùng hệ và 6 Mảnh Tinh Tú**. Tổng này chỉ tính các lần lên bậc. Khi đủ điều kiện, thao tác tăng đúng một bậc và trừ chi phí trong cùng lần cập nhật bản lưu. [Bảng cấu hình từng bậc](../../src/content/progressionUpgrades.ts#L26) · [Kiểm tra và trừ chi phí](../../src/sim/progression.ts#L210)

## Hiệu ứng của từng bậc trong thực chiến

Các phần trăm trong bảng dùng bậc Trắng làm gốc. Ví dụ, chiêu bậc Lam có **+8% uy lực tổng cộng** từ Đột Phá.

| Thành phần của chiêu | Cách tính thưởng bậc |
| --- | --- |
| Sát thương cơ bản, lực Phá Định Lực, hồi máu trực tiếp và khiên trực tiếp | Nhân giá trị có sẵn của chiêu với `1 + thưởng uy lực`. |
| Vùng trận địa | Dùng hệ số uy lực cho sát thương, hồi máu và khiên theo giây nếu vùng có các hiệu ứng đó. Nhân thời lượng với `1 + thưởng uy lực / 2`. |
| Buff của chiêu | Dùng hệ số uy lực cho hồi máu theo giây nếu buff có hiệu ứng đó. Nhân thời lượng với `1 + thưởng uy lực / 2`. |

Mô phỏng áp dụng bậc khi chuẩn bị chiêu để thi triển, rồi tính các hiệu ứng Cổ Ngữ Hỗ Trợ, Tiến Hóa và Omega khi có. Bù Nhìn dùng cùng luồng thi triển để so build. [Công thức theo bậc](../../src/sim/progression.ts#L273) · [Chuẩn bị chiêu trong trận](../../src/sim/combatSim.ts#L2407) · [Bù Nhìn](../../src/sim/trainingDummy.ts)

**Ví dụ.** Một Hỏa Cầu ở Thông Thạo 3, trên nhân vật cấp 7, có thể lên Lục với **240 Tinh Hoa và 4 Hỏa Tinh**. Sau khi lên bậc, Hỏa Cầu nhận **+4% sát thương cơ bản và +4% lực Phá Định Lực** từ bậc Lục. Tiến trình Thông Thạo và nhánh Tiến Hóa đã chọn đi cùng chiêu qua lần Đột Phá.

## Bản lưu và kiểm chứng

- Bậc được lưu theo ID chiêu trong `magic.spellRanks`. Bản lưu v4 thiếu trường này đọc chiêu ở bậc Trắng và giữ Thông Thạo đã có. [Đọc bản lưu](../../src/persistence/saveManager.ts#L326) · [Kiểm tra dữ liệu bậc](../../src/persistence/saveValidation.ts#L89)
- Kiểm thử tự động bao phủ tích EXP trước cấp 7, chuyển đủ năm bậc Đột Phá, thiếu điều kiện, trừ đúng chi phí, nhập lại bản lưu và hiệu ứng trong mô phỏng. [Bộ kiểm thử](../../src/tests/progression27.test.ts#L41)
- Phiên trình duyệt ngày 28/11/2026 xác nhận Hỏa Cầu từ Trắng lên Lục, giữ bậc khi tải lại và ghi **12 EXP Thông Thạo** sau một lần dùng chiêu trong Tháp. Nhịp kiếm tài nguyên ở các bậc cao cần đo qua playtest Tháp.
