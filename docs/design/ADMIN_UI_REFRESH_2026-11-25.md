# Cập nhật UI nhóm Admin — 25/11/2026

Trạng thái: đã chỉnh code và kiểm tra trình duyệt. Đây là lần tinh chỉnh tiếp theo sau báo cáo `ADMIN_UI_REVIEW_2026-11-25.md`; các thay đổi nghiệp vụ quản lý vai trò được giữ nguyên.

## Hướng thiết kế

Đã đọc `D:\LEARNING\ai\skills\sources\ui-ux\taste-skill\skills\taste-skill\SKILL.md` và áp dụng các nguyên tắc phù hợp: căn lề chung, phân cấp chữ, một hệ thống bề mặt/nút, khoảng cách rõ ràng, phản hồi thao tác và kiểm tra bằng nội dung dài. Các ảnh người dùng cung cấp là tham chiếu bố cục; không sao chép dữ liệu, hình ảnh hoặc bổ sung chức năng lịch tuần/kanban chưa có.

Với `impeccable`, nhóm Admin thuộc chế độ **Operate**. Giữ font Be Vietnam Pro, teal/navy và các màu trạng thái của hệ thống. Các quy tắc về hero, ảnh quảng bá, hiệu ứng dài và static export trong taste-skill dành cho website giới thiệu được loại khỏi phạm vi dashboard có đăng nhập/API. Không chạy hoặc tuyên bố đạt marketing finish gate của taste-skill.

Luồng đọc trên Tổng quan: tiêu đề/hành động → chỉ số hệ thống → vận hành → phân bố tài khoản. Desktop dùng cột vận hành rộng và cột tài khoản hẹp; mobile chuyển thành một cột, chỉ số chia 2×2. Hành động chính dùng teal, các hành động phụ giữ viền trung tính. Chỉ số chuyển sang nền trắng; cảnh báo cấp cứu trong Phân tích giữ màu ngữ nghĩa.

Hệ chữ: tiêu đề trang khoảng 30px desktop/24px mobile; tiêu đề khối 18px/17px; nội dung 13–14px; chú thích 12px; chữ số lớn 32px/28px. Khoảng cách nhóm 20–24px, đệm bề mặt 16–20px, khoảng cách điều khiển 8–12px; nút mobile tối thiểu 44px.

## Kết quả theo trang

Tất cả các trang trong bảng đã mở ở **1440×900, 1024×900, 768×900 và 390×844**. Mỗi trang cũng được kiểm tra **loading, empty và error ở desktop 1440px và mobile 390px** bằng API giả.

| Trang                          | Đã thay đổi                                                                                                                                                                                                       | Kiểm tra riêng                                                                                                                                                                                                                      |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/dashboard/admin`             | Chỉ số nền trắng, chữ và khoảng cách gọn hơn. Chuyển Theo dõi vận hành lên cột ưu tiên, tài khoản theo vai trò sang cột phụ; bổ sung thanh biểu diễn tỷ trọng từ số lượng có thật. Giữ tiêu đề/hành động khi tải. | Kiểm tra thứ tự đọc, widget có/không có dữ liệu, lỗi tải, nút Làm mới thực sự gọi lại cả ba nhóm biểu đồ.                                                                                                                           |
| `/dashboard/admin/users`       | Áp dụng typography, bảng, thanh lọc và nút chung. Giữ popup sửa hồ sơ và popup đổi quyền riêng. Sửa prop Modal/Alert lỗi thời.                                                                                    | Bộ lọc cùng hàng desktop và xếp dọc mobile; tên/email dài; mở/hủy popup, validation, Escape, lưu lỗi/thử lại. Patient, nguồn chưa rõ và tài khoản hiện tại vẫn bị khóa thao tác đổi quyền. Click nền khi đang lưu không đóng popup. |
| `/dashboard/admin/departments` | Có tiêu đề khối và số lượng khoa/phòng; bảng nhẹ hơn với đường phân cách hàng, tên phòng được ưu tiên, hành động chính rõ ràng.                                                                                   | Nhiều hàng/cột, tên phòng dài, phân trang, vùng cuộn nội bộ, popup sửa ở desktop/mobile; đo nút hành động nằm trong viewport.                                                                                                       |
| `/dashboard/admin/schedules`   | Có tiêu đề Lịch phân công, số phân công/phòng-quầy, nhãn ca và khung giờ. Thẻ phân công gọn; ô chưa phân công phân biệt nhẹ. Cột ca được giữ khi cuộn ngang; mobile dùng danh sách theo ca.                       | Lịch bác sĩ/ca quầy, nhiều phòng, tên/email dài, ô trống, hai popup phân ca. Giữ chọn ngày và các thao tác phân công/hủy hiện có.                                                                                                   |
| `/dashboard/admin/analytics`   | Dùng cùng hệ chỉ số và tiêu đề; bỏ các lớp card lồng bên trong nhóm chỉ số, dùng cột/ngăn cách nhẹ.                                                                                                               | Bộ lọc 7 ngày và query gửi đi, nội dung báo cáo, bảng cuối trang, scroll trong bảng; xem lại desktop/mobile sau bước làm phẳng nhóm chỉ số. Giữ công thức, số liệu và xuất CSV.                                                     |
| `/dashboard/admin/audit-logs`  | Bảng, bộ lọc, chữ và nút theo cùng hướng thiết kế.                                                                                                                                                                | Tìm kiếm/query, bảng nhiều cột, UUID dài, popup chi tiết và JSON dài, tải/rỗng/lỗi.                                                                                                                                                 |
| `/dashboard/admin/settings`    | Nhận quy ước typography, nút, khoảng cách và bảng chung. Nội dung/tab/chức năng cấu hình giữ nguyên.                                                                                                              | Mở desktop/tablet/mobile, tab mặc định, dữ liệu cấu hình rỗng, trạng thái tải và lỗi. Không dùng dữ liệu thật để sửa tham số hoặc quy tắc y tế.                                                                                     |

## Các lỗi đã xử lý

1. **Modal deprecated:** thay `maskClosable={!roleSaving}` bằng `mask={{ closable: !roleSaving }}` theo type/API Ant Design đang cài. Giữ quy tắc không đóng khi lưu, nút đóng và Escape theo trạng thái cũ.
2. **Alert deprecated:** đổi `message` sang `title` ở cảnh báo đặt lại mật khẩu.
3. **Làm mới thiếu widget:** trước đây nút Tổng quan chỉ gọi lại chỉ số đầu trang. Hiện gọi lại cả lịch, báo cáo lượt khám và nhật ký đang hiển thị.
4. **Tiêu đề mất lúc tải:** Tổng quan dùng skeleton trong vùng nội dung, giữ tiêu đề và hành động ổn định.
5. **Trạng thái chưa Việt hóa:** bổ sung nhãn cho `CLINIC_CALLED`, `PARACLINICAL_PENDING`, `RE_EXAM_CALLING` trong biểu đồ vận hành.
6. **Lỗi tải chung quá kỹ thuật:** lỗi mạng chung được trình bày bằng tiếng Việt; thông báo nghiệp vụ cụ thể vẫn giữ nguyên, có nút thử lại.

## Thành phần và phạm vi ảnh hưởng

- `AdminPanelHeading` dùng chung cho các khối Tổng quan, danh sách khoa/phòng và lịch phân công.
- Tiếp tục dùng Ant Design cho Table, Modal, Select, Form; dùng layout và design token hiện có, bổ sung quy ước bề mặt/đường phân cách trong CSS module Admin.
- `admin-workspace.module.css` dùng chung trong nhóm Admin; `admin-load-error.tsx` cũng chỉ phục vụ các trang Admin.
- Không sửa CSS toàn cục, shell điều hướng dùng chung, backend, API contract, dữ liệu hoặc phân quyền trong đợt UI này. Các file ngoài nhóm đã thay đổi trước đó được giữ nguyên.
- Các biểu đồ thể hiện số lượng thật từ API. Biểu đồ nhật ký là tối đa 10 sự kiện gần nhất, không được diễn giải thành tổng lịch sử. Các số trong ảnh kiểm thử là fixture.

## Bằng chứng kiểm chứng

| Kiểm tra                                  | Kết quả                                                                                                                                                                                                                        |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `tests/admin-ui.browser.cjs`              | Đạt: 7 trang, 4 kích thước chính; loading/empty/error desktop và mobile; dữ liệu dài; 606 request fixture.                                                                                                                     |
| Kiểm tra cuối bảng/lịch/báo cáo           | Đạt desktop/mobile, nút đầu trang nằm trong viewport. Fixture cuối dùng mã phòng không trùng.                                                                                                                                  |
| `tests/admin-role-governance.browser.cjs` | Đạt: khóa Patient/nguồn chưa rõ/tự đổi quyền; giữ bản nháp khi bị chặn; xác nhận cấp Admin; popup mobile; click nền khi đang lưu.                                                                                              |
| Bộ unit/contract/policy của frontend      | 62 đạt                                                                                                                                                                                                                         |
| TypeScript và ESLint phần sửa             | Đạt                                                                                                                                                                                                                            |
| Impeccable layout detector                | Không có finding trong phạm vi quét; kết hợp kiểm tra trực quan, không coi detector là bằng chứng duy nhất.                                                                                                                    |
| Production build                          | Biên dịch, TypeScript và sinh trang thành công; lệnh kết thúc exit 1 bởi `SecurityFatalError` về Next.js hiện hữu. Không nâng dependency để vượt qua kiểm tra.                                                                 |
| Console development                       | Chưa xác minh sạch hoàn toàn: phiên dev QA riêng bị cùng `SecurityFatalError` dừng trước khi hoàn tất trang Admin. Prop mới được kiểm tra bằng TypeScript của Ant Design và tương tác popup đã kiểm chứng trên bản production. |

Phiên thử dev ban đầu còn gặp lỗi đường dẫn webpack khi junction dependencies qua ổ C/D; đã đổi sang bản sao cùng ổ D. Không dừng dev server của người dùng; các tiến trình kiểm thử riêng và bản sao nguồn tạm được đóng/dọn sau khi kiểm tra. Không coi lỗi thiết lập QA là lỗi của UI.

Toàn bộ browser test dùng server/API fixture riêng. Các lần lưu trong kiểm thử chỉ cập nhật bộ nhớ giả. Không thay đổi cấu hình, tài khoản hoặc dữ liệu E2E hiện tại.

## Ảnh kiểm tra

Ảnh theo từng trang và trạng thái nằm trong `admin-ui-refresh-screenshots/`. Xem mục ảnh được tạo bên dưới.

| Trang      | Desktop                                                  | Mobile                                                  |
| ---------- | -------------------------------------------------------- | ------------------------------------------------------- |
| Tổng quan  | [Xem](admin-ui-refresh-screenshots/overview-1440.png)    | [Xem](admin-ui-refresh-screenshots/overview-390.png)    |
| Tài khoản  | [Xem](admin-ui-refresh-screenshots/users-1440.png)       | [Xem](admin-ui-refresh-screenshots/users-390.png)       |
| Khoa/phòng | [Xem](admin-ui-refresh-screenshots/departments-1440.png) | [Xem](admin-ui-refresh-screenshots/departments-390.png) |
| Lịch trực  | [Xem](admin-ui-refresh-screenshots/schedules-1440.png)   | [Xem](admin-ui-refresh-screenshots/schedules-390.png)   |
| Phân tích  | [Xem](admin-ui-refresh-screenshots/analytics-1440.png)   | [Xem](admin-ui-refresh-screenshots/analytics-390.png)   |
| Nhật ký    | [Xem](admin-ui-refresh-screenshots/audit-logs-1440.png)  | [Xem](admin-ui-refresh-screenshots/audit-logs-390.png)  |
| Cấu hình   | [Xem](admin-ui-refresh-screenshots/settings-1440.png)    | [Xem](admin-ui-refresh-screenshots/settings-390.png)    |

[Popup cấp Admin](admin-ui-refresh-screenshots/admin-grant-desktop.png) · [Popup mobile](admin-ui-refresh-screenshots/admin-grant-mobile.png) · [Ví dụ lỗi tải](admin-ui-refresh-screenshots/users-error-390.png)

Cập nhật 26/11: lịch ca đã chuyển sang [Gantt theo tuần](ADMIN_GANTT_2026-11-26.md); xem báo cáo mới cho ảnh và kết quả kiểm chứng hiện tại.
