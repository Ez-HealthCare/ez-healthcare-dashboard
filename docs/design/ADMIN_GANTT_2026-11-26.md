# Lịch trực Admin — Gantt theo tuần

Ngày kiểm chứng: 26/11/2026.

## Thay đổi

Trang `/dashboard/admin/schedules` dùng trục thời gian tuần từ thứ Hai đến Chủ nhật; mỗi ngày chia ca sáng và chiều. Hàng là phòng khám hoặc quầy tiếp nhận, thanh là phân công nhân viên theo ca thực tế. Hai tab Lịch bác sĩ / Ca quầy giữ chức năng hiện có.

- Chuyển tuần trước/sau, về tuần hiện tại, chọn ngày để mở tuần tương ứng và lọc phòng/quầy.
- Giữ các phòng chưa có phân công để nhận diện khoảng trống; không tự tạo ca hoặc gộp ca thành khoảng thời gian liên tục.
- Bấm thanh mở chi tiết gồm người phụ trách, ngày, giờ, email, định mức và thao tác hủy hiện có. Tên dài có nội dung đầy đủ trong popup.
- Phân ca mới và validation hiện có được giữ nguyên. Không thêm kéo thả hoặc thay đổi quy tắc backend.
- Ngày hiện tại được nhấn nhẹ. Ca sáng/chiều phân biệt bằng màu và nhãn văn bản; tiếp tục dùng font, token và bố cục Admin hiện có.
- Màn hình nhỏ dùng cuộn ngang trong lịch, cố định cột phòng/quầy và tiêu đề; popup vừa viewport. Các nút có vùng bấm phù hợp, điều khiển bàn phím và trạng thái focus.
- Loading, tuần trống, lỗi tải, tên dài, nhiều phòng và loại ca cũ ngoài hai khung chuẩn được xử lý riêng. Ca không nhận diện không bị âm thầm loại bỏ.

## Lỗi được sửa khi kiểm tra thao tác

Tuyến proxy Next.js chưa export DELETE, khiến thao tác hủy phân ca không tới backend. Đã bổ sung DELETE với allowlist giới hạn UUID của `admin/schedules`, `admin/reception-shifts`, `admin/triage-rules`. Kiểm tra Origin và chuyển tiếp cookie hiện có được giữ nguyên; backend tiếp tục kiểm tra quyền. Các đường xóa khác nhận 405; Origin ngoài hệ thống nhận 403.

Thay đổi proxy cũng khôi phục đường truyền cho thao tác xóa quy tắc phân luồng Admin hiện có; không sửa nghiệp vụ của quy tắc. Không chỉnh backend hoặc dữ liệu thật trong lần này.

## Kiểm chứng

- 66 unit/contract tests đạt, gồm tuần bắt đầu thứ Hai, Chủ nhật, qua năm, năm nhuận và allowlist DELETE.
- ESLint các file TypeScript/TSX thay đổi: đạt. TypeScript: đạt. Production build: đạt; Next.js vẫn phát cảnh báo advisory cho phiên bản đang sử dụng, chưa thay dependency.
- Browser Chromium trên bản production với API fixture tách riêng: đạt ở 1440, 1024, 768, 390px; không ghi dữ liệu bệnh viện.
- Đã kiểm tra chuyển tuần, mốc năm mới, lọc phòng, hàng phòng trống, cột cố định, popup chi tiết, gửi đúng DELETE và cập nhật sau hủy, validation form phân ca, tab ca quầy, loading/empty/error và dữ liệu ca cũ. Console fixture không ghi lỗi.
- Thao tác tạo phân công hợp lệ với backend thật và các xung đột nghiệp vụ cần được xác nhận trong phiên E2E dữ liệu thực; kiểm tra này xác minh form bắt buộc và luồng UI bằng fixture.

## Ảnh kiểm chứng

| Trạng thái      | Ảnh                                                   |
| --------------- | ----------------------------------------------------- |
| Gantt desktop   | [1440px](admin-gantt-screenshots/gantt-1440.png)      |
| Tablet          | [768px](admin-gantt-screenshots/gantt-768.png)        |
| Mobile          | [390px](admin-gantt-screenshots/gantt-390.png)        |
| Chi tiết mobile | [Popup](admin-gantt-screenshots/gantt-detail-390.png) |
| Ca quầy         | [Lịch](admin-gantt-screenshots/gantt-reception.png)   |
| Tuần trống      | [Empty](admin-gantt-screenshots/gantt-empty-week.png) |
| Lỗi tải         | [Error](admin-gantt-screenshots/gantt-error.png)      |

Mã kiểm tra browser: `tests/admin-gantt.browser.cjs`. Đơn vị ngày tuần: `lib/admin-schedule.ts`; kiểm thử tại `tests/admin-schedule.test.mjs`.

## Quy tắc hủy ca quá khứ

Ca sáng được xem là đã kết thúc từ 11:30, ca chiều từ 17:00 theo UTC+07. Từ mốc này không được hủy phân công, áp dụng cho bác sĩ và lễ tân; lịch vẫn được giữ để tra cứu. UI thay nút hủy bằng giải thích; backend trả 409 trước khi xóa hoặc ghi audit thành công. Ca chưa kết thúc vẫn giữ thao tác hủy. Loại ca không xác định hoặc ngày không hợp lệ không được hủy tự động.

Kiểm thử bổ sung: 23 Admin service tests và 4 frontend schedule tests đạt; TypeScript production backend/frontend và lint đạt. Lệnh build frontend hoàn thành biên dịch, kiểm tra kiểu và sinh trang nhưng kết thúc với SecurityFatalError của Next.js advisory; chưa thay phiên bản dependency. Kiểm tra TypeScript toàn bộ backend gồm test còn báo lỗi typing mock Jest có sẵn và test reception; cấu hình production tsconfig.build.json đạt.

## Cấu hình triệu chứng và thông báo Admin — 26/11/2026

Thẻ mã triệu chứng được giới hạn trong ô (230px), cho phép ngắt mã dài, không đè cột tên. Sáu tên triệu chứng tiếng Anh từ seed được chuyển sang tiếng Việt; giữ mã, phòng chỉ định, mức ưu tiên và cờ đỏ. Bộ chuyển nhãn chỉ nhận diện chính xác tên seed cũ, giữ nội dung đã được quản trị tùy chỉnh. Backend áp dụng khi đọc entity và tạo evidence; giao diện xử lý nhãn cũ trong Admin và evidence Nurse. Seed mới dùng tiếng Việt. Migration 1792230000000 được bổ sung để lưu nhãn chuẩn vào database, chưa chạy trên database thật; việc đọc nhãn cũ đã được tương thích ở mã nguồn. Không viết lại audit hoặc bản khai lịch sử.

Thông báo Admin dùng App.useApp trong App provider thay cho message tĩnh; cả thành công và lỗi khi hủy ca dùng context. Lỗi API dạng data.message được hiển thị đúng thay vì chỉ đọc response.data.message.

Kiểm chứng: 33 tests backend đạt; TypeScript production frontend/backend, lint các file sửa và build frontend đạt (build vẫn có nhắc advisory phiên bản Next.js). Browser fixture trang settings kiểm tra 1440/390px, tên Việt và thẻ không tràn, console không ghi cảnh báo. Script: tests/admin-settings.browser.cjs.

### Sửa vòng đời Form cấu hình

Các cảnh báo defaultValue trên trường controlled và useForm chưa gắn Form được xử lý bằng initialValues và form cục bộ trong popup cấu hình/quy tắc. Không gọi setFieldsValue/resetFields trước lúc popup mount; không tái sử dụng form store giữa các lần thêm/sửa. Các ô số phòng và định mức bác sĩ cũng chuyển defaultValue sang initialValues của Form. Không thay quy tắc lưu hoặc API.

Browser regression 1440/390px đã kiểm tra sửa trọng số 10 → thêm mới trọng số 1 và tên trống → sửa quy tắc khác trọng số 2. Kịch bản ban đầu bắt được lỗi giữ trọng số 10, sau sửa đã đạt. Console fixture không ghi cảnh báo. TypeScript, lint và build cuối cùng đạt.

## Xóa phòng chưa sử dụng

Trang Khoa/phòng có nút Xóa kèm xác nhận. API DELETE /admin/departments/:id nằm dưới guard ADMIN hiện có; proxy chỉ cho phép UUID của tài nguyên cụ thể. Backend khóa phòng trong transaction, kiểm tra lịch trực, lượt khám ở phòng ban đầu/hiện tại, các bước khám/CLS, quy tắc sàng lọc, lịch hẹn cũ và vé theo scope phòng. Có bất kỳ tham chiếu lịch sử nào thì trả 409 và hướng dẫn ngừng hoạt động; không cascade xóa lịch sử. P.001 và P.101 được bảo vệ do là mã phòng hệ thống. Khóa ngoại tiếp tục ngăn cạnh tranh phát sinh tham chiếu; lỗi 23503 được Việt hóa. Xóa và audit DELETE_DEPARTMENT dùng cùng transaction.

Không đổi quy tắc tạm đóng đang có; đây là thao tác xóa phòng tạo nhầm/chưa sử dụng. Không chạy xóa trên dữ liệu thật, không cần migration. Kiểm chứng: 34 backend tests, 20 frontend contract tests đạt; TypeScript production và lint đạt. Browser fixture 1440/390px xác minh hủy xác nhận không gửi API, xung đột giữ phòng, xóa thành công cập nhật danh sách. Console trống. Build frontend hoàn thành compile/typecheck/generate nhưng kết thúc mã 1 vì SecurityFatalError advisory Next.js hiện có. Script: tests/admin-departments.browser.cjs.
