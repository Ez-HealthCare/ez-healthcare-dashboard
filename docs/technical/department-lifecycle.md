# Triển khai tạm dừng và lưu trữ phòng

Ngày: 26/11/2026. Đối chiếu BF-03 bản 0.4 trong [Business Flow Admin](../admin-business-flow.md).

## Hành vi đã triển khai

- Chuyển Hoạt động → Tạm dừng chỉ sau khi ca hiện tại kết thúc, không còn việc tồn và không còn phân công chưa kết thúc ở bất kỳ tuần/tháng nào.
- Phòng CLS dùng giờ ca và chỉ định/bệnh nhân tồn; không bổ sung lịch nhân sự CLS.
- Ca sáng 07:00–11:30; ca chiều 13:00–17:00, theo giờ Việt Nam. Trong hai khoảng này, phòng chưa được tạm dừng ngay cả khi chưa có bệnh nhân. Khoảng nghỉ/ngoài giờ vẫn phải vượt qua kiểm tra việc tồn và lịch tương lai.
- Việc tồn gồm lượt khám chưa COMPLETED/CANCELLED còn gắn phòng ban đầu hoặc hiện tại, bước khám/CLS PENDING/WAITING/IN_PROGRESS của lượt chưa kết thúc và vé ACTIVE/CALLED/PAUSED tại phòng. Bao gồm lượt tạm vắng/chờ kết quả, không chỉ hàng đợi hôm nay.
- Tạm dừng → Lưu trữ giữ nguyên định danh phòng, lịch trực quá khứ, hồ sơ, kết quả và audit. Không xóa vật lý dù phòng chưa từng sử dụng. Mã phòng không tái sử dụng.
- Phòng lưu trữ bị ẩn khỏi danh mục Admin vận hành, danh mục chọn phòng mới và tổng phòng vận hành. Báo cáo/hồ sơ lịch sử tiếp tục join vào phòng cũ.
- Phòng tạm dừng có thể mở lại; chưa có chức năng khôi phục phòng đã lưu trữ. P.001 và P.101 tiếp tục được bảo vệ.

## Giao diện

Khoa/phòng có Sửa, Tạm dừng hoặc Mở lại, và Lưu trữ (chỉ bật khi đã tạm dừng). Bỏ công tắc trạng thái trong form sửa để tránh hai đường thao tác khác nhau. Form sửa dùng giá trị khởi tạo theo phòng, không gọi form instance khi popup chưa mount.

Popup kiểm tra có loading/error/retry, liệt kê lý do bị chặn và chỉ bật xác nhận khi đủ điều kiện. Xác nhận vẫn kiểm tra lại ở backend; lỗi phát sinh phân công mới giữ nguyên trạng thái và cập nhật điều kiện. Popup được giữ trong lúc đang kiểm tra/xác nhận để tránh phản hồi muộn mở lại thao tác đã đóng.

Nếu còn phân công, “Kiểm tra lịch trực” mở đúng phòng và tuần chứa phân công chưa kết thúc đầu tiên. Không bắt chuyển sang trang lịch trống nếu đủ điều kiện; Lịch trực có đường quay lại Khoa/phòng. Giữ các thao tác hủy ca đã có và bảo vệ ca quá khứ.

## Backend và bảo toàn dữ liệu

- GET /admin/departments/:id/closure-check: kiểm tra điều kiện, trả lý do và các ca liên quan.
- PUT /admin/departments/:id: mọi thay đổi trạng thái dùng cùng chốt chặn; không dựa riêng vào UI/preflight.
- DELETE /admin/departments/:id: giữ đường gọi tương thích nhưng hành vi là lưu trữ; phòng đang hoạt động bị từ chối.
- Các endpoint vẫn nằm dưới guard ADMIN hiện có. Không thêm quyền cho Patient hoặc nhân viên khác.
- Khóa phòng, kiểm tra lại, lưu thay đổi và audit trong cùng transaction. Audit thất bại thì thay đổi trạng thái rollback.
- Phân ca vào phòng không hoạt động bị chặn ở service. Migration thêm chốt chặn PostgreSQL và khóa chia sẻ khi tạo phân công, đổi phòng lượt khám hoặc tạo bước khám/CLS. Việc nhận công việc mới đua với tạm dừng sẽ đợi rồi thất bại nếu phòng đã tạm dừng. Lỗi chốt chặn được chuyển thành HTTP 409 tiếng Việt.
- Tạo chỉ định CLS được đưa vào transaction; kiểm tra phòng trước khi ghi đơn và các bước. Không để đơn/bước khám dở nếu bị từ chối hoặc gặp lỗi giữa chừng.
- Nhật ký phân biệt PAUSE_DEPARTMENT, RESUME_DEPARTMENT, ARCHIVE_DEPARTMENT.

## Migration và rollout local

Đã áp dụng trên localhost:5432 / tlcn_api_db:

1. VietnameseSymptomNames1792230000000 — chuẩn hóa chính xác sáu nhãn seed cũ đã được chuẩn bị ở đợt trước.
2. DepartmentLifecycle1792240000000 — archived_at, ràng buộc phòng lưu trữ không hoạt động và các trigger bảo vệ nhận công việc mới.

Sao lưu được tạo và kiểm tra trước migration:
`C:/Users/user/Documents/Codex/TLCN-backups/before-room-lifecycle-2026-11-26T12-43-01-014Z.dump`.

Sau migration: 12 phòng, 0 phòng lưu trữ. Không tự tạm dừng/lưu trữ phòng thật, không thay bệnh nhân, tài khoản hoặc lịch trực thật để test. Script rollout có chốt database/cổng và whitelist migration: API tools/apply-department-lifecycle.mjs.

## Kiểm chứng

| Nhóm                          | Kết quả                                                                                                                                                             |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend Jest liên quan        | 59 tests đạt: lifecycle, Admin, constants, DAG, nhãn triệu chứng và recommendation                                                                                  |
| Frontend unit/contract        | 67 tests đạt                                                                                                                                                        |
| PostgreSQL disposable room_qa | 12 tình huống đạt; chạy migration từ DB trống, không dùng dữ liệu bệnh viện                                                                                         |
| Build                         | API build và Next.js production build cuối cùng đạt; Next.js có advisory phiên bản từ các lượt build trước, chưa nâng dependency                                    |
| Lint/TypeScript               | Các file sản phẩm thay đổi đạt lint; kiểm tra kiểu production API/frontend đạt                                                                                      |
| Browser production + fixture  | Desktop 1440px/mobile 390px: blocked, eligible, loading/error, phân công phát sinh sau preflight, pause/resume/archive, deep link tuần/phòng; console không ghi lỗi |

PostgreSQL xác minh: không hủy lịch quá khứ; giữ tên phòng trong lượt đã hoàn tất; loại khỏi danh mục hoạt động; không mở lại phòng đã lưu trữ; chặn bệnh nhân tạm vắng và CLS chờ tại phòng khác; chặn phân ca/lượt/bước mới vào phòng lưu trữ; rollback khi audit lỗi; khóa chống phân ca đua với tạm dừng; từ chối chỉ định CLS không để lại dữ liệu dở.

Script: API test/department-lifecycle.integration.mjs, src/admin/department-removal.spec.ts; frontend tests/admin-room-lifecycle.browser.cjs (tests/admin-departments.browser.cjs trỏ tới kịch bản mới). Kiểm tra browser dùng API fixture; chưa thực hiện E2E tương tác tất cả actor với backend thật cho toàn hệ thống trong đợt này.

## Tự kiểm tra trên ứng dụng

1. Khoa/phòng → chọn Tạm dừng một phòng thường.
2. Nếu có phân công, mở Kiểm tra lịch trực; xử lý các ca tương lai rồi quay lại. Không hủy ca quá khứ.
3. Nếu vẫn trong giờ ca hoặc còn bệnh nhân/chỉ định, xác nhận bị khóa và có lý do. Sau khi hết ca và xử lý hết việc tồn, chọn lại Tạm dừng.
4. Sau tạm dừng, kiểm tra không chọn được phòng cho phân ca/phân phòng/chỉ định mới; có thể Mở lại nếu cần vận hành tiếp.
5. Chọn Lưu trữ → xác nhận. Phòng biến mất khỏi danh mục vận hành; hồ sơ và lịch sử trước đó vẫn truy được.

## Bổ sung khôi phục lưu trữ — 26/11/2026

Đã thay giới hạn “chưa có khôi phục” nêu ở bản triển khai trước bằng luồng mới:

1. Khoa / Phòng → tab **Đã lưu trữ** để xem danh sách, mã/tên phòng và thời điểm lưu trữ theo giờ Việt Nam.
2. Bấm **Khôi phục**, đọc xác nhận và chọn **Xác nhận khôi phục**. Hủy xác nhận không gửi yêu cầu.
3. Phòng biến mất khỏi tab Đã lưu trữ và xuất hiện ở **Đang quản lý**, trạng thái **Tạm dừng**. Giữ nguyên ID, mã và các hồ sơ/lịch sử liên quan.
4. Admin mở lại và bố trí ca phù hợp theo luồng vận hành hiện có; khôi phục không tự bật hoạt động, không tự phân ca hoặc nhận bệnh nhân mới.

API: GET /admin/departments?archived=true chỉ trả danh sách lưu trữ; không truyền tham số vẫn trả danh mục đang quản lý. POST /admin/departments/:id/restore nằm dưới guard ADMIN hiện có. Khóa phòng, bỏ mốc lưu trữ, giữ isActive=false và ghi RESTORE_DEPARTMENT trong cùng transaction. Thiếu phòng trả 404; phòng không còn lưu trữ trả 409; audit lỗi rollback. Hai yêu cầu khôi phục đồng thời chỉ một yêu cầu thành công và chỉ một audit.

Không cần migration bổ sung và không khôi phục phòng trên DB thật để test. Đạt 42 kiểm thử Admin/lifecycle, 16 tình huống PostgreSQL room_qa cô lập, lint và build API/frontend. Browser production + fixture ở 1440/390px đã kiểm tra hủy xác nhận, lỗi API giữ phòng lưu trữ, thành công trả về Tạm dừng, danh sách lưu trữ rỗng và popup sau cuộn bảng; console trống. Kịch bản: tests/admin-room-restore.browser.cjs. Ảnh: [Xác nhận mobile](../design/department-lifecycle-screenshots/restore-confirm-390.png), [Khôi phục về Tạm dừng](../design/department-lifecycle-screenshots/restored-paused-1440.png).

## Sửa lỗi kết nối bộ lọc lưu trữ — 26/11/2026

Lỗi thực tế: frontend gửi archived=true nhưng AdminController.listDepartments chưa bind tham số query và gọi service không có đối số. Service vì vậy dùng mặc định danh sách đang quản lý. UI trước đó lại gắn nhãn theo tab, khiến P.001/P.101 và các phòng không lưu trữ bị ghi nhãn Đã lưu trữ, thời điểm hiển thị dấu gạch. Đây là lỗi nối controller, không phải dữ liệu archive bị mất.

Đã sửa controller dùng DefaultValuePipe(false) và ParseBoolPipe, truyền boolean vào service. Giá trị sai trả 400. UI lấy trạng thái theo archivedAt thực; service frontend từ chối danh sách archive chứa phòng chưa lưu trữ hoặc còn hoạt động thay vì hiển thị/cho khôi phục sai.

Kiểm chứng regression HTTP trước sửa: nhận P.001 có archivedAt=null khi yêu cầu archived=true, bốn ca thất bại. Sau sửa: 5 ca HTTP đạt, gồm query true/false/vắng/sai và chặn Patient. Tổng kiểm thử liên quan 47 backend và 24 frontend/contract đạt. Build API/frontend và lint đạt. Browser 1440/390px đạt, console trống.

Đã kiểm tra chỉ đọc DB local và toàn tuyến Next BFF → controller/service thật → DB qua harness riêng: P.102 (2026-11-26T12:57:12.857Z), P.108 (12:57:33.849Z), P.201 (13:09:59.747Z), P.203 (13:09:18.605Z) được trả đúng timestamp; danh mục đang quản lý có 8 phòng và không giao với danh sách archive. Không ghi/sửa dữ liệu thật. Harness dùng guard QA riêng trong tiến trình test, không thay guard sản phẩm; quyền Admin được kiểm riêng ở HTTP regression.

Kịch bản mới: API src/admin/admin-departments.controller.spec.ts và test/department-archive-readonly.mjs; frontend tests/admin-archive.test.mjs được thêm vào test:unit. Việc thiếu lớp HTTP trong các kiểm tra trước là khoảng trống đã được bổ sung.
