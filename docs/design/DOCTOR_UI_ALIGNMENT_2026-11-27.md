# Đồng bộ Doctor theo Nurse và Reception — 27/11/2026

## Hướng thiết kế

Áp dụng Impeccable (Operate/refinement) và UI/UX Pro Max trên giao diện hiện có. Lấy Nurse/Reception đang chạy và token của repo làm chuẩn: Be Vietnam Pro, teal/mint, card trắng, cấp chữ rõ, cảnh báo theo ý nghĩa lâm sàng. Giữ navigation, quyền và các thao tác khám/CLS/chuyển phòng/kết luận.

Đã tham chiếu playbook polish, craft floor và nguồn UX Submit Feedback/Error Recovery/Error Feedback. Hai truy vấn stack Next.js không trả hướng dẫn trực tiếp sát bố cục form/dashboard này; không áp dụng các đề xuất kiến trúc từ những kết quả lệch chủ đề. Bố cục dựa vào quy ước staff sẵn có và quy tắc responsive/focus/form feedback của skill. Không tạo design system thay thế, không chạy lại context đã nạp trước đó trong phiên.

## Phạm vi thay đổi

| Màn hình           | Thay đổi                                                                                                                                                                         |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bàn khám           | Hai vùng queue trái/hồ sơ phải ở desktop; thông tin hỗ trợ CLS chuyển xuống hàng riêng khi có; selected card teal/mint; toolbar, metric và hành động cùng font/khoảng cách staff |
| Khám lâm sàng      | Thống nhất banner người bệnh/số khám, card sinh hiệu, tab bước khám, nhãn và ô nhập; đọc theo cấp tiêu đề 28/18/15px, nội dung 14px, phụ 13px                                    |
| Chỉ định CLS       | Cùng card, danh sách chọn, form và sidebar; popup xác nhận dùng font/scroll/footer thống nhất; lỗi thao tác sẵn có hiện trong popup                                              |
| Kết quả CLS        | Cùng surface/card và type; giữ bảng kết quả cuộn nội bộ; thông báo tải lỗi tiếng Việt, có retry hiện có                                                                          |
| Chuyển chuyên khoa | Form/tab/sidebar và popup cùng hệ thống; không đổi điều kiện hoặc payload chuyển phòng                                                                                           |
| Kết luận & kê đơn  | Form và popup xem lại đồng bộ; nội dung popup giới hạn chiều cao, footer wrap; lỗi lưu được thấy bên trong popup, quay lại giữ bản nháp                                          |
| Lịch sử khám       | Cùng tiêu đề, bộ lọc, font, card/khoảng cách; giữ URL/filter/page hiện có; thông báo lỗi tiếng Việt                                                                              |

Style giới hạn ở doctor-workspace.module.css, doctor-history.module.css và class portal doctorDialog. Không sửa token, shell dùng chung, CSS Nurse/Reception hay backend. Dùng lại StaffWorkspaceShell, các component hồ sơ hiện có, bộ token và font chung; không thay state model hay transport/API. actionError chỉ được truyền thêm vào DoctorWorkbench để hiển thị cùng lỗi trong popup, không đổi xử lý thành công/thất bại.

## Kiểm chứng

- Trước sửa: capture 18 ảnh của 6 view (board, clinical, orders, conclusion, results, history) ở 1440, 768, 390px. Thư mục C:/Users/user/AppData/Local/Temp/patient-polling-LT96ro.
- Sau sửa cuối: cùng 18 view/viewport, không tràn ngang toàn trang; font Be Vietnam Pro được ghi trong report.json. Thư mục C:/Users/user/AppData/Local/Temp/patient-polling-h1Ikco.
- Popup kết luận desktop/mobile: nhập dữ liệu QA, mở xem lại, giả lập lưu 503, thấy lỗi trong modal, quay lại chỉnh sửa giữ nội dung. Kiểm biên popup nằm trong viewport. Chỉ request tới server fixture, không lưu kết luận lên Neon.
- Có capture loading, empty, error và tên dài ở board; history capture lần này là empty có bộ lọc, chưa chạy đầy đủ history populated/detail. Không tự gọi đây là E2E lâm sàng qua DB thật.
- TypeScript, ESLint các component Doctor thay đổi và 77 frontend unit/contract tests đạt. Production build cuối exit 0; lần đầu bị SecurityFatalError sau tạo trang, retry có cảnh báo phiên bản Next.js vẫn còn. Chưa nâng dependency.
- Script hồi quy: tests/doctor-ui-alignment.browser.cjs, native CDP/Chromium có sẵn, không cài Playwright/dependencies.
- Đã xem ảnh board desktop, clinical mobile và modal lỗi mobile. Đã giữ logic đổi vùng queue/hồ sơ trên mobile; thanh nav chung vẫn dùng cách cuộn nội bộ hiện có.

Giới hạn: các popup chỉ định/chuyển phòng đã nhận cùng CSS và nội dung lỗi nhưng chưa được chạy submit thật trong lượt UI này; quy trình lâm sàng nhiều bước tiếp tục theo kịch bản E2E. Chưa kiểm screen reader/thiết bị cảm ứng vật lý hoặc mọi trình duyệt. Không đổi dữ liệu Neon, không tạo migration, không commit/push.

## Xem lại

Restart frontend để nhận CSS/build mới. Vào /dashboard/doctor, mở một lượt rồi xem các tab khám/chỉ định/kết quả/chuyển/kết luận; xem /dashboard/doctor/results và /dashboard/doctor/history. Backend vẫn cần đúng lịch/phòng/quyền hiện hành khi test bằng tài khoản thật.
