# Thống nhất loại phòng xét nghiệm — 27/11/2026

Theo yêu cầu người dùng, gộp nhóm loại phòng xét nghiệm và chẩn đoán hình ảnh về LABORATORY, hiển thị “Phòng xét nghiệm”. Đây là phân loại vận hành của project, không đổi tên kỹ thuật của các dịch vụ siêu âm/X-quang.

Danh mục chuẩn gồm RECEPTION — Khu tiếp nhận; TRIAGE — Khu sàng lọc; CONSULTATION — Phòng khám; LABORATORY — Phòng xét nghiệm; EMERGENCY — Phòng cấp cứu.

## Triển khai

- Backend bỏ IMAGING khỏi RoomType, seed Siêu âm/X-quang dùng LABORATORY. DTO tạo/sửa tiếp tục kiểm enum, không nhận PARACLINICAL hoặc IMAGING.
- Frontend dùng lib/constants/room-types.ts chung cho bảng Admin, danh mục thêm/sửa, chọn phòng trong rule và báo cáo phân tích. Nhãn đều tiếng Việt; popup có đủ 5 lựa chọn.
- Lab và hành trình Patient dùng chung bộ nhận diện phòng xét nghiệm. Tạm đọc tương thích alias IMAGING/PARACLINICAL để không ẩn dữ liệu trong giai đoạn rollout; không đưa alias vào lựa chọn ghi mới. Form sửa dữ liệu cũ chuẩn hóa giá trị sang LABORATORY.
- Không đổi trạng thái Visit PARACLINICAL_PENDING; đây là trạng thái quy trình, không phải enum loại phòng. Chưa sửa phát hiện AI-01 về phạm vi recommendation phân phòng ban đầu.

## Migration local

Migration 1792250000000-UnifyLaboratoryRooms đã áp dụng thành công trên tlcn_api_db localhost:5432 trong transaction. Script tools/apply-laboratory-unification.mjs kiểm đúng host/database, allowlist migration chờ và yêu cầu backup thành công trước khi áp dụng.

Backup: C:/Users/user/Documents/Codex/TLCN-backups/before-unify-laboratory-2026-11-27T02-33-44-826Z.dump.

P.104 và P.302 chuyển từ IMAGING sang LABORATORY. Kiểm sau áp dụng vẫn 12 phòng, 3 phòng lưu trữ. Giữ nguyên id, mã, tên, trạng thái và liên kết lịch sử. CHECK constraint chặn loại phòng ngoài 5 giá trị chuẩn. PostgreSQL enum vật lý vẫn giữ nhãn IMAGING cũ để tránh dựng lại type; constraint không cho sử dụng nhãn này nữa. Migration down chỉ bỏ constraint, không đoán cách tách lại loại phòng đã gộp; muốn khôi phục phân loại gốc phải đối chiếu backup.

## Kiểm chứng

- TypeScript frontend và backend production config: đạt. Nest build: đạt.
- ESLint các file sản phẩm sửa: đạt.
- 16 tests loại phòng/hành trình Patient: đạt; thêm tests/room-types.test.mjs vào test:unit.
- Chromium fixture desktop 1440 và mobile 390: nhãn bảng, form sửa legacy và 5 lựa chọn tiếng Việt đạt; không ghi dữ liệu thật. Script tests/room-types.browser.cjs. Ảnh: C:/Users/user/AppData/Local/Temp/admin-ui-csiLUR.
- Đọc lại DB sau migration: P.104/P.302 là LABORATORY, rule vẫn liên kết đúng phòng.
- Next build biên dịch/TypeScript/tạo trang xong, nhưng tổng lệnh exit 1 vì SecurityFatalError của phiên bản Next.js hiện có; chưa nâng dependency trong phạm vi này.

Cần restart API/web đang chạy để nhận code mới. Các môi trường DB khác cần backup và chạy migration 179225 theo quy trình triển khai.
