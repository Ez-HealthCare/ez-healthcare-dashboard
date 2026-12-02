# Sửa hành vi tương tác Admin — 26/11/2026

Theo [audit hành vi](../analysis/ADMIN_BEHAVIOR_AUDIT_2026-11-26.md). Phạm vi là giao diện và state thao tác, không sửa quyền hoặc nghiệp vụ backend, không chạy migration hoặc ghi dữ liệu thật trong đợt này.

## Các lỗi đã xử lý

| Audit                                    | Thay đổi                                                                                                                                                                                                                                                                                        |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AB-01 · Gửi lưu lặp                      | useAdminMutation dùng khóa ref đồng bộ trước await, pending dùng chung trong từng nhóm thao tác. Nút submit có spinner, các nút liên quan bị khóa; Popconfirm trả Promise để chờ thao tác                                                                                                       |
| AB-02 · Đóng phiếu khi lưu/phản hồi muộn | AdminFormModal chặn Hủy/X/mask/Escape và điều hướng bằng link trong khi mutation chưa xong; không cho mở phiếu khác trong cùng nhóm khi đang lưu. Phản hồi cũ không còn có đường đóng phiếu mới như kịch bản audit                                                                              |
| AB-03 · Nháp/reset                       | Form đã thay đổi cần chọn Tiếp tục chỉnh sửa hoặc Bỏ thay đổi khi đóng. Mặc định focus nút tiếp tục, bỏ nháp được đánh dấu danger. Discard reset instance ngay, gồm cả form cục bộ; không dựa vào animation đóng. Có beforeunload cho tải lại/đóng trang. Không thêm cảnh báo vào popup chỉ đọc |
| AB-04 · Back mất ngữ cảnh                | Tìm kiếm/lọc/trang được giữ theo tài khoản và phiên tab; ô tìm kiếm hiển thị lại giá trị đã áp dụng. Không lưu mật khẩu hoặc bản nháp vào sessionStorage, không đưa từ khóa định danh lên URL                                                                                                   |
| AB-05 · Tab/tuần/phân trang              | Khoa/phòng và Cấu hình có trang riêng từng tập dữ liệu, giữ tab đã chọn. Lịch dùng tuần chung, bộ lọc riêng theo bác sĩ/quầy, vẫn ưu tiên ngữ cảnh deep link. Popup chi tiết không mang sang tab khác. Báo cáo giữ trang, reset về 1 khi áp dụng khoảng ngày mới                                |
| AB-06 · Refresh/retry                    | useAdminData có isFetching/initialLoading/refreshing, giữ dữ liệu cũ khi tải lại; cùng query đang tải được deduplicate. Sequence/queryKey tiếp tục loại phản hồi cũ. Retry có spinner và khóa lặp. Tổng quan cũng có phản hồi loading ở nút Làm mới                                             |
| AB-07 · Xóa khoảng ngày                  | Khoảng chưa đủ giữ nguyên bộ lọc đã áp dụng và hiện giải thích, không đổi ngầm sang toàn thời gian; khóa xuất đến khi đủ ngày. Chọn Tất cả vẫn là thao tác hợp lệ để xem toàn thời gian                                                                                                         |
| AB-08 · Lỗi không thống nhất             | adminErrorText đọc HttpError.data.message, mảng validation và envelope cũ; lỗi mạng có fallback tiếng Việt. Form lỗi vẫn giữ dữ liệu để thử lại; lỗi tải danh sách được báo riêng, không tự gửi lại mutation                                                                                    |
| AB-09 · Export                           | Export có khóa single-flight và loading, dùng App.useApp().message thay cho hàm message tĩnh                                                                                                                                                                                                    |

## Theo từng trang

- **Tổng quan:** refresh có loading/disabled; các widget tiếp tục dùng trạng thái tải/lỗi riêng.
- **Tài khoản:** khóa tạo/sửa/khóa tài khoản/reset mật khẩu/đổi vai trò; form sửa dùng snapshot đúng bản ghi. Form vai trò có vòng đời cục bộ, giữ xác nhận riêng khi cấp Admin, lý do và bàn giao. Search/filter/page được khôi phục khi quay lại.
- **Khoa/phòng:** form tạo/sửa có pending/dirty guard; hai tab có trang riêng. Giữ điều kiện backend tạm dừng/lưu trữ/khôi phục và lỗi nghiệp vụ.
- **Lịch trực:** giữ tab, tuần và bộ lọc theo ngữ cảnh; form phân ca/hủy ca có khóa lặp. Giữ chặn hủy ca quá khứ và deep link từ kiểm tra phòng.
- **Phân tích:** bảo vệ khoảng ngày, nhớ bộ lọc/trang, khóa xuất file và chuẩn hóa thông báo.
- **Nhật ký:** nhớ từ khóa, bộ lọc và trang; vẫn reset trang 1 khi tìm/lọc mới. Popup chi tiết là chỉ đọc.
- **Cấu hình:** nhớ tab và trang riêng cấu hình/quy tắc; form có cảnh báo bỏ nháp, khóa lưu/xóa và giữ lỗi backend.

## Thành phần dùng chung

- hooks/use-admin-interaction.ts: khóa mutation và ngữ cảnh phiên theo tài khoản.
- components/admin/admin-form-modal.tsx: quản lý bỏ nháp/pending/reset; Form theo dõi dùng instance thực để reset ngay.
- hooks/use-admin.ts: vòng đời request đọc, dedup và trạng thái làm mới.
- components/admin/admin-load-error.tsx: retry có phản hồi.
- lib/admin-error.ts: nội dung lỗi thống nhất.

Không lưu dữ liệu nháp khi người dùng đã chọn Bỏ thay đổi. Không hứa khôi phục bản nháp sau khi đã bỏ hoặc đóng cả phiên trình duyệt. Native browser Back trong khi một form đang mở chưa có kịch bản regression riêng; Back giữa các danh sách sau khi đóng form đã được kiểm tra. Các cảnh báo trước unload tuân theo khả năng trình duyệt.

## Kiểm chứng

- 75 unit/contract tests đạt (71 kiểm thử hiện có và 4 trường hợp mới cho thông báo lỗi).
- TypeScript và ESLint trên các file sửa đạt; production build cuối đạt. Phiên bản Next.js có advisory đã xuất hiện ở các lượt build trước, chưa nâng dependency trong đợt này.
- tests/admin-behavior.browser.cjs: API fixture trì hoãn/thất bại, Chromium production, desktop 1440px và mobile 390px. Các kịch bản xác minh:
  1. Dirty confirmation giữ/bỏ đúng dữ liệu.
  2. Bấm lưu lặp chỉ một POST; submit/cancel/X/Escape bị khóa lúc đang gửi.
  3. Lưu lỗi giữ nội dung và retry thành công.
  4. Phân trang hai tab phòng độc lập.
  5. Tạo nhân viên không giữ nháp đã bỏ.
  6. Cấp Admin vẫn bắt buộc lý do/bàn giao/xác nhận.
  7. Refresh hiện tiến trình, dedup, giữ dữ liệu khi lỗi và retry xóa alert.
  8. Back giữ từ khóa tìm kiếm.
  9. Chuyển tab lịch giữ tuần.
  10. Khoảng ngày chưa đủ không gửi báo cáo toàn thời gian ngoài ý muốn.
  11. Export không gửi lặp.
  12. Dirty confirmation trên mobile.

Browser dùng fixture, không tạo/khóa/reset/đổi quyền tài khoản thật hoặc lưu trữ phòng thật. Các kịch bản backend/DB của lifecycle đã được kiểm ở đợt trước; không coi browser fixture là kiểm thử backend quyền lần nữa.

## Tự kiểm tra

1. Mở thêm/sửa, nhập dữ liệu rồi bấm Hủy hoặc Escape: chọn tiếp tục phải giữ nguyên; chọn bỏ rồi mở lại phải có dữ liệu khởi tạo sạch.
2. Khi API đang lưu, nút hiện tiến trình và không cho đóng/bấm lặp. Nếu API lỗi, sửa tiếp hoặc thử lại trên cùng phiếu.
3. Tìm kiếm/lọc và chuyển trang, đi trang khác rồi Back: ngữ cảnh được khôi phục. Tab lịch giữ tuần, danh sách khác nhau có trang riêng.
4. Làm mới/thử lại lúc mạng chậm: dữ liệu cũ còn đó, có phản hồi tải. Lỗi tải lại không đồng nghĩa thao tác lưu trước đó thất bại.
5. Báo cáo → Tùy chọn → xóa ngày: có giải thích và khóa xuất; chọn đủ ngày mới áp dụng, hoặc chọn Tất cả một cách rõ ràng.
   Lượt regression cuối đạt đủ 12 kịch bản trên bản build hoàn thiện. Chạy thêm tests/admin-room-restore.browser.cjs (tạm dừng/lưu trữ/khôi phục, lỗi/race) và tests/admin-settings.browser.cjs (giá trị mặc định, sửa→thêm→sửa), đều đạt. Cả ba console fixture trống. Prettier check các file mới/sửa đạt.

Ảnh: [Form đang lưu desktop](../design/admin-behavior-screenshots/pending-form-1440.png), [Xác nhận bỏ nháp mobile](../design/admin-behavior-screenshots/dirty-confirm-390.png). [Kết quả regression](../analysis/ADMIN_BEHAVIOR_REGRESSION_2026-11-26.json).
