# Tài liệu TLCN

## Phase 1–3 Patient → Reception → Nurse

- [Business Flow và tiêu chí nghiệm thu](product/business-flow-phase-1-3.md)
- [Contract, migration và bằng chứng kiểm chứng](technical/phase-1-3-implementation.md)

- [Rà soát nghiệp vụ Điều dưỡng](product/nurse-business-audit.md) — hiện trạng, quyền thao tác và các khoảng lệch cần hoàn thiện.

- [Kịch bản E2E đủ actor và Lab](testing/E2E_ALL_ACTORS_MANUAL.md) — chuẩn bị, từng bước thao tác, kỳ vọng và biên bản lỗi.

- [Business Flow Admin](admin-business-flow.md) — BF-02 gồm quy tắc đổi vai trò, cấp quyền Admin và các điều kiện vận hành còn cần xác nhận.

- [Triển khai quản lý vai trò tài khoản](technical/account-role-governance.md) — Patient cố định, cấp Admin riêng, bàn giao công việc, kiểm chứng và migration ngày 25/11/2026.

- [Admin UI Refresh](design/ADMIN_UI_REFRESH_2026-11-25.md) — bố cục Tổng quan, bảng, lịch ca và kiểm chứng desktop/mobile; ghi rõ giới hạn dev QA.

- [Gantt lịch trực theo tuần](design/ADMIN_GANTT_2026-11-26.md) — điều hướng tuần, popup chi tiết, responsive và kiểm chứng thao tác hủy ca.

- [Tạm dừng và lưu trữ phòng](technical/department-lifecycle.md) — nghiệp vụ, API, migration đã áp dụng local và kết quả kiểm chứng.

- [Audit hành vi Admin](analysis/ADMIN_BEHAVIOR_AUDIT_2026-11-26.md) — ngữ cảnh danh sách, bản nháp/popup, chống bấm lặp và tải/lỗi; có bằng chứng runtime và thứ tự khắc phục.

- [Sửa hành vi tương tác Admin](technical/ADMIN_BEHAVIOR_FIXES_2026-11-26.md) — pending/dirty guard, giữ ngữ cảnh, refresh/retry, lỗi và ngày báo cáo; có bằng chứng regression.

- [Rà tương tác giữa các tác nhân](analysis/ACTOR_INTERACTION_REVIEW_2026-11-26.md) — hành trình chuẩn, điểm bàn giao, thứ tự rà và phát hiện ban đầu.

- [Tổng hợp thay đổi từ mốc feat-admin — 27/11/2026](analysis/CHANGE_SUMMARY_SINCE_FEAT_ADMIN_2026-11-27.md) — phần đã triển khai, migration, kiểm chứng và việc còn lại.

- [Thống nhất loại phòng xét nghiệm](technical/laboratory-room-unification.md) — mã LABORATORY, nhãn tiếng Việt, migration local và kiểm chứng ngày 27/11/2026.

- [R1: luồng khám thường và bàn giao](analysis/ACTOR_R1_REVIEW_2026-11-27.md) — lỗi đã sửa, hồi quy API/UI và các nhánh còn cần kiểm.

- [Đồng bộ UI Doctor theo Nurse/Reception](design/DOCTOR_UI_ALIGNMENT_2026-11-27.md) — bố cục, typography, popup và kiểm chứng desktop/tablet/mobile.
