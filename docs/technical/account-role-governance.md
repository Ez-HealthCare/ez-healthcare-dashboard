# Quản lý vai trò tài khoản — triển khai 25/11/2026

Phạm vi: Admin quản lý quyền cho Patient, Doctor, Nurse, Receptionist, Lab và Admin. Vai trò cấp cứu giữ ngoài luồng chuyển đổi hiện tại.

## Hành vi đã áp dụng

- Sửa hồ sơ không gửi thay đổi vai trò. Trường vai trò chỉ đọc và hiển thị được Patient đúng tên.
- Thao tác **Đổi vai trò** nằm riêng trong danh sách; Patient, tài khoản chưa xác minh nguồn gốc, nhân viên cấp cứu và chính Admin đang thao tác không sử dụng thao tác này.
- Mỗi lần đổi cần lý do và xác nhận đã bàn giao. Chọn Admin mở cảnh báo riêng và yêu cầu thêm xác nhận cấp quyền. Tài khoản cần đang hoạt động trước khi được nâng Admin.
- Tạo nhân viên không trực tiếp cấp Admin và không tạo Patient. Muốn thêm Admin, tạo tài khoản nhân viên hợp lệ rồi dùng thao tác cấp quyền riêng.
- Backend kiểm tra lại vai trò hiện tại của người thực hiện và người được đổi trong giao dịch. Form cũ gửi vai trò kỳ vọng không còn đúng bị từ chối.
- Không tự đổi vai trò hoặc tự khóa tài khoản; giữ ít nhất một Admin hoạt động. Cả đường sửa hồ sơ và đường bật/tắt trạng thái dùng cùng chốt chặn.
- Chặn đổi vai trò hoặc khóa nhân viên khi còn phụ thuộc: lịch bác sĩ/ca quầy trong ngày hoặc tương lai, lượt bác sĩ chưa kết thúc, phiếu điều dưỡng đang xử lý trong ngày, vé đang gọi ở quầy hoặc kết quả CLS đã lưu nhưng chưa hoàn tất.
- Kiểm tra lịch dùng nguyên ngày tại `Asia/Ho_Chi_Minh`: lịch hôm nay vẫn cần được bàn giao trước khi đổi quyền, kể cả khi đã qua khung giờ ca. Không xóa hay chuyển lịch tự động.
- Khi thành công, cập nhật quyền, ghi audit và thu hồi phiên trong cùng giao dịch. Nếu audit lỗi, toàn bộ thay đổi và việc thu hồi phiên được rollback. Nhân viên đăng nhập lại với quyền mới.
- Audit lưu người thực hiện, tài khoản đích, vai trò/trạng thái trước và sau, lý do, xác nhận bàn giao và xác nhận cấp Admin. Hồ sơ lâm sàng và người thực hiện trong dữ liệu lịch sử được giữ nguyên.

## Nguồn gốc tài khoản và migration

Migration: `ProtectAccountRoles1792220000000`.

`users.account_origin` có ba giá trị: `PATIENT`, `STAFF`, `UNVERIFIED`. Trigger xác định nguồn khi tạo, giữ cố định khi cập nhật và chặn chuyển Patient hoặc nguồn chưa đối soát bằng lệnh cập nhật trực tiếp. Tài khoản nhân viên không chuyển thành Patient qua tính năng này.

Dữ liệu cũ được phân loại dựa trên các bằng chứng cụ thể:

1. Vai trò Patient hiện tại hoặc lịch sử là người bệnh.
2. Audit tạo nhân viên và các định danh seed được đối chiếu.
3. Đối với rollout TLCN hiện tại: 15 nhân viên đã được xác nhận từ bản dump trước reset ngày 25/11/2026; đối chiếu chính xác ID/email/vai trò. Sáu tài khoản Patient test được đối chiếu với script reset và sổ tài khoản.

Không có bằng chứng thì giữ `UNVERIFIED` và chặn đổi vai trò. Nguồn gốc không phải trường cho Admin sửa tùy ý. Đối soát trường hợp này cần bằng chứng và migration dữ liệu có audit; không có endpoint tự nhận nguồn STAFF.

Một tài khoản test có nguồn Patient đã bị đổi thành Doctor trước khi sửa lỗi: **TEST — Lê Thu Hà** (`patient.e2e.pregnant@example.test`). Không có lịch bác sĩ/ca quầy hoặc lượt bác sĩ đang phụ trách, nên migration khôi phục Patient, thu hồi phiên và ghi `RESTORE_PATIENT_ROLE`. Không sửa tên, thông tin định danh, triệu chứng hay dữ liệu khám.

Kết quả rollout tại `localhost:5432/tlcn_api_db`:

| Đối tượng             | Kết quả                                       |
| --------------------- | --------------------------------------------- |
| Tài khoản             | 21, giữ nguyên ID và thông tin đăng nhập      |
| Patient               | 6 tài khoản, nguồn PATIENT                    |
| Nhân viên             | 15 tài khoản, nguồn STAFF; vai trò giữ nguyên |
| Chưa xác minh         | 0 trong dữ liệu hiện tại                      |
| Lượt khám / vé        | 0 / 0, không đổi                              |
| Lịch bác sĩ / ca quầy | 202 / 56, không đổi                           |
| Sửa vai trò sai       | 1 Patient test, có audit                      |

Sao lưu trước rollout: `C:\Users\user\Documents\Codex\TLCN-backups\role-governance-2026-11-25T14-05-14-229Z\tlcn_api_db-before-role-governance.dump`. Biên bản kiểm tra nằm cùng thư mục ở `migration-summary.json`. Backup chứa dữ liệu riêng tư, được giữ ngoài repository.

Migration thêm trigger kiểm tra vai trò hoạt động khi ghi phân công bác sĩ, ca quầy, người nhận sàng lọc/khám và người ghi kết quả CLS. Cùng khóa giao dịch được dùng để ngăn tình huống vừa đổi quyền vừa giao thêm công việc cho quyền cũ. Các cập nhật lượt khám không đổi người phụ trách không lấy khóa này. Thay đổi quyền quản trị được tuần tự hóa và kiểm tra lại tác nhân để tránh hai Admin hạ quyền nhau đồng thời.

## Giới hạn đã biết

- Lab chưa có cơ chế nhận việc lưu người phụ trách cho phần nhập dở chưa lưu. Backend kiểm tra kết quả đã lưu có người thực hiện, còn phần nhập dở cần xác nhận bàn giao của Admin/KTV. Không khẳng định đã có claim/lock Lab.
- Lý do và checkbox là bước xác nhận nghiệp vụ; không phải MFA hoặc cơ chế hai Admin phê duyệt độc lập.
- Trigger bảo vệ dữ liệu không thay thế kiểm tra quyền truy cập ở API. DB superuser và vận hành trực tiếp database nằm ngoài quyền Admin của ứng dụng.
- Rollback migration gỡ schema/trigger, giữ lịch sử audit và giữ việc khôi phục Patient đúng quyền. Cần đối soát lại nguồn tài khoản nếu gỡ rồi áp dụng lại sau các thay đổi dữ liệu tiếp theo.

## Kiểm chứng

| Kiểm tra                                          | Kết quả                                                                                                                                                                |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PostgreSQL cô lập, toàn bộ migration và giao dịch | 20 đạt                                                                                                                                                                 |
| Admin và Auth unit tests                          | 41 đạt                                                                                                                                                                 |
| Chromium với API giả                              | Patient/nguồn chưa rõ/tự đổi quyền bị khóa; sửa hồ sơ không gửi role; lỗi bàn giao giữ bản nháp; cấp Admin cần lý do + hai xác nhận; popup desktop/mobile vừa viewport |
| Backend build, TypeScript và lint phần thay đổi   | Đạt                                                                                                                                                                    |
| Frontend unit/contract/policy tests               | 62 đạt                                                                                                                                                                 |
| Frontend TypeScript, lint phần thay đổi           | Đạt                                                                                                                                                                    |
| Frontend production build                         | Biên dịch, TypeScript và sinh trang đạt; lệnh kết thúc exit 1 do SecurityFatalError cảnh báo bảo mật Next.js hiện hữu. Không thay dependency trong đợt này.            |

Kiểm thử PostgreSQL gồm: phục hồi Patient cũ, cố định nguồn gốc, chống gọi trực tiếp vượt Patient, nguồn chưa rõ, form cũ, thiếu lý do/bàn giao/xác nhận, tự khóa/hạ quyền, lịch bác sĩ/ca quầy, ca bác sĩ/sàng lọc/CLS còn dở, bảo toàn lịch sử, thu hồi phiên, rollback khi audit lỗi, cập nhật quyền đồng thời, tranh chấp giao lịch và nhận sàng lọc, Admin cuối cùng và migration down/up.

Frontend browser test: `tests/admin-role-governance.browser.cjs`. Dùng Next production server riêng tại cổng 14572, upstream giả, không ghi database thật. Backend integration test: `test/account-governance.integration.mjs`, chỉ chạy với database tạm tên `role_qa`, bắt buộc chỉ định `DB_PORT`; dùng Node với loader ESM hiện có của repo và bản backend đã build. Dữ liệu QA không được seed vào database của người dùng.

Ảnh minh họa bằng dữ liệu giả được lưu trong `../testing/role-governance-screenshots/`.
