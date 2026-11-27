# Rà soát UI Admin — 25/11/2026

Bản cập nhật tiếp theo: [Admin UI Refresh](ADMIN_UI_REFRESH_2026-11-25.md).

Phạm vi: sáu trang Admin của `D:\LEARNING\TLCN\ez-healthcare-dashboard`. Giữ bảng màu, font và design token đang có. Thay đổi tập trung vào bố cục, chữ, bộ lọc, bảng và hộp thoại; không sửa backend, dữ liệu thật, phân quyền hay hợp đồng API.

## Kết quả theo trang

| Trang                          | Thay đổi                                                                                                                                                                                                   | Đã kiểm tra                                                                                                                                                        |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/dashboard/admin`             | Căn lại heading/actions; số lượng theo vai trò hiển thị chữ số căn phải, không còn tag có viền. Thêm ba biểu đồ thanh nhỏ trong Theo dõi vận hành.                                                         | Desktop, tablet, mobile; số 0, danh sách vai trò rỗng, lỗi tải. Kiểm tra nhãn và phạm vi số liệu.                                                                  |
| `/dashboard/admin/users`       | Tìm kiếm, vai trò, trạng thái cùng hàng desktop; xếp dọc mobile. Chia độ rộng cột theo nội dung. Đổi Drawer sửa nhân viên thành Modal giữa màn hình; form hai cột desktop và một cột mobile.               | Tên/email dài, tìm kiếm + vai trò và query gửi API, mở/hủy sửa, validation khi tạo thiếu dữ liệu, Escape, lưu lỗi giữ nội dung và thử lại thành công bằng API giả. |
| `/dashboard/admin/departments` | Đồng bộ tiêu đề và nút; ưu tiên độ rộng tên khoa/phòng; popup chỉnh sửa hai cột, gọn trong viewport.                                                                                                       | Tên phòng dài, mở/hủy sửa, desktop/mobile, tải/rỗng/lỗi.                                                                                                           |
| `/dashboard/admin/schedules`   | Đồng bộ heading/actions; popup phân bác sĩ và ca quầy dùng cùng lưới form. Giữ bảng lịch theo ngày và cách hiển thị ca quầy hiện có.                                                                       | Đổi hai tab lịch, mở/hủy cả hai popup, tên bác sĩ/phòng dài, skeleton, lịch rỗng và lỗi tải.                                                                       |
| `/dashboard/admin/analytics`   | Đồng bộ heading và cấp tiêu đề mục. Bảng lưu lượng có độ rộng cột rõ ràng, nằm trong khung nội dung chung; cuộn nội bộ trên màn hình hẹp. Bộ chọn khoảng ngày thích ứng mobile.                            | Desktop/mobile/tablet; xem trực tiếp bảng ở cuối trang, đổi mốc 7 ngày và query ngày; dữ liệu rỗng/lỗi. Giữ nguyên công thức tỷ lệ và xử lý xuất CSV.              |
| `/dashboard/admin/audit-logs`  | Tìm kiếm, vai trò tác nhân và loại hành động thẳng hàng desktop; bố trí dọc mobile. Bảng chứa UUID dài trong cột; tăng độ dễ đọc của mã đối tượng. Popup chi tiết nằm gọn trong viewport, JSON cuộn riêng. | Tìm kiếm và query, mở/đóng chi tiết, metadata dài, desktop/mobile/tablet, tải/rỗng/lỗi.                                                                            |

## Quy ước dùng chung

- Tiêu đề trang, nút và chữ trong bảng dùng font hiện có của Admin; font nút 14px, nhãn form 14px. Không đưa font mới vào project.
- Khung nội dung tối đa 1440px; các vùng grid có `min-width: 0` để không đẩy rộng toàn trang.
- Search + hai bộ lọc dùng grid trên desktop. Mobile xếp dọc, nút có chiều cao tối thiểu 44px.
- Bảng giữ toàn bộ cột và thông tin, cho phép cuộn ngang trong bảng; có hướng dẫn cuộn trên mobile. Tên dài xuống dòng thay vì bị cắt mất.
- Popup form tối đa 760px, popup mật khẩu 560px; giới hạn chiều cao theo `100dvh`. Màn hình hẹp cuộn nội dung bên trong, hàng nút được giữ trong vùng nhìn thấy. Có khoảng cuộn dự phòng cho phần tử đang focus.
- Giữ nguyên màu ngữ nghĩa và nhãn trạng thái, không dùng màu làm dấu hiệu duy nhất.

## Ba biểu đồ vận hành

1. **Lịch bác sĩ và ca quầy:** đếm số bản ghi phân công trong hôm nay, theo `Asia/Ho_Chi_Minh`. Không diễn giải thành số nhân viên duy nhất hoặc số ca đang mở.
2. **Báo cáo lượt khám:** đếm lượt theo trạng thái trong hôm nay từ report summary.
3. **Nhật ký hoạt động:** phân bố vai trò trong **tối đa 10 sự kiện gần nhất**, không phải tổng lịch sử hay biểu đồ xu hướng.

Các biểu đồ đọc API Admin đã tồn tại, tải độc lập và cập nhật mỗi 30 giây. Khi không có dữ liệu, hiển thị thông báo rỗng; khi lỗi, hiển thị nút thử lại thay vì giả định bằng 0. Các liên kết sang trang chi tiết được giữ lại.

## Kiểm tra kỹ thuật và giới hạn

- TypeScript `--noEmit --incremental false`: đạt.
- ESLint các component Admin đã sửa: đạt.
- 62 unit/contract/policy tests của frontend: đạt.
- Ma trận quyền HTTP/RSC trên các workspace: 4 đạt; 1 browser test tùy chọn của bộ test cũ được skip do không có Playwright module. Kiểm tra Admin bằng Chromium/CDP riêng bên dưới.
- Production build: exit 0. Môi trường build có phát cảnh báo bảo mật Next.js hiện hữu; không cài hay cập nhật dependency trong thay đổi UI này.
- `tests/admin-ui.browser.cjs`: Chromium thật + Next production server riêng + upstream API giả. Kiểm tra sáu trang, Settings và popup ở 1440×900, 390×844, 768×1024; thêm 1366×768 và 390×600 cho hộp thoại. Có kiểm tra toàn trang không tràn ngang.
- Loading, empty và error được kiểm tra cho từng trang trên mobile. Desktop/tablet kiểm tra nội dung có dữ liệu và tên dài. Không khẳng định đã kiểm tra mọi tổ hợp kích thước × trạng thái.
- Toàn bộ thao tác ghi của browser test đi vào bộ nhớ fixture; không kết nối PostgreSQL hoặc thay đổi tài khoản thật. Đây là kiểm tra UI và hợp đồng request, không thay thế E2E với backend/database thực tế.

## Phạm vi ảnh hưởng

CSS dùng chung nằm trong module Admin; hộp thoại portal có class riêng `dialog`. Trang **Cấu hình** cũng dùng module này nên nhận font nút, containment bảng, gợi ý cuộn bảng và cách giới hạn popup; đã mở kiểm tra ở desktop/mobile. Không sửa shared shell của các vai trò khác, design token toàn cục, API service, hook tải dữ liệu hay backend trong đợt này. Các thay đổi đã tồn tại trước đợt UI này được giữ nguyên.

## Bản thử thao tác và quyết định

Áp dụng `impeccable`, `ui-ux-pro-max` và nhánh logic của `prototype`.

Câu hỏi thử: liệu việc gom bộ lọc và thu gọn popup có giữ được trạng thái tìm kiếm và bản đang sửa qua hủy, thiếu dữ liệu, lỗi lưu và thử lại?

Kết quả: giữ nguyên các handler, validation và vòng đời form hiện có; thay layout và giới hạn viewport. Bản thử thuần HTML dùng dữ liệu trong bộ nhớ, có thao tác tự do và ba hướng dẫn: lọc/hủy, lỗi/thử lại, thiếu dữ liệu. Đã mở trên Chromium và quan sát các chuyển trạng thái. Bản thử không được đưa vào bundle sản phẩm.

- Nhánh lưu bản thử: `prototype/admin-interactions-20261125`.
- Commit: `2fa5307dc9f2f9bbb6abc739b4e55c3090f698e2`.
- Đường dẫn trong nhánh: `components/admin/__prototype__/admin-interactions.prototype.html`.
- Git index và nhánh làm việc hiện tại không bị checkout hoặc commit bởi bước lưu prototype.
- Có thể xem bằng `git show prototype/admin-interactions-20261125:components/admin/__prototype__/admin-interactions.prototype.html`; không cần checkout nhánh.

## Chạy lại

Tại thư mục frontend, dùng Node đã cài và bản build hiện tại:

```powershell
& 'C:\Program Files\nodejs\node.exe' tests/admin-ui.browser.cjs
```

Script mở máy chủ Next riêng tại `127.0.0.1:14572`, API fixture ở cổng ngẫu nhiên, rồi đóng các tiến trình do chính nó tạo. Cần cổng 14572 trống và Chromium có sẵn; có thể đặt `CHROMIUM_EXECUTABLE` để chọn executable khác. Ảnh chụp được lưu ở đường dẫn `QA artifacts` mà script in ra.

Ảnh desktop/mobile và một số popup được lưu cạnh báo cáo trong `admin-ui-screenshots/`. Các con số và danh tính trong ảnh là dữ liệu kiểm thử.

## Ảnh kiểm tra theo trang

| Trang      | Desktop                                          | Mobile                                          |
| ---------- | ------------------------------------------------ | ----------------------------------------------- |
| Tổng quan  | [Xem](admin-ui-screenshots/overview-1440.png)    | [Xem](admin-ui-screenshots/overview-390.png)    |
| Tài khoản  | [Xem](admin-ui-screenshots/users-1440.png)       | [Xem](admin-ui-screenshots/users-390.png)       |
| Khoa/phòng | [Xem](admin-ui-screenshots/departments-1440.png) | [Xem](admin-ui-screenshots/departments-390.png) |
| Lịch trực  | [Xem](admin-ui-screenshots/schedules-1440.png)   | [Xem](admin-ui-screenshots/schedules-390.png)   |
| Phân tích  | [Xem](admin-ui-screenshots/analytics-1440.png)   | [Xem](admin-ui-screenshots/analytics-390.png)   |
| Nhật ký    | [Xem](admin-ui-screenshots/audit-logs-1440.png)  | [Xem](admin-ui-screenshots/audit-logs-390.png)  |

[Popup phòng khám](admin-ui-screenshots/department-edit-1440.png) · [Popup mobile thấp](admin-ui-screenshots/user-create-short-mobile.png) · [Bảng phân tích](admin-ui-screenshots/analytics-table-1440.png)

Lần chạy trọn bộ cuối: `ok: true`, 6 trang chính, 294 request fixture, 2 lần ghi giả (lỗi lưu và thử lại), không có ghi dữ liệu thật. Các kiểm tra phụ bao gồm Settings và các kích thước popup nêu trên.
