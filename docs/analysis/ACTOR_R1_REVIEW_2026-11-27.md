# R1 — Luồng khám thường và bàn giao tác nhân

Ngày: 27/11/2026. Trạng thái: đã sửa hai lỗi có hồi quy; kiểm chứng API luồng thường đạt, chưa coi mọi thao tác UI của cả năm vai trò đã nghiệm thu.

## Ba đợt rà đã thống nhất

1. R1: Patient → Reception → Nurse → Doctor → Patient xem hồ sơ, không CLS.
2. R2: Doctor → Lab → Doctor nhận khám lại và kết luận, một CLS.
3. R3: CLS nhiều bước, chuyển phòng và điều phối.

Mỗi đợt kiểm thao tác, nháp, chống bấm lặp, lỗi/thử lại và hai đầu bàn giao. Admin chỉ cung cấp cấu hình/phòng/lịch hợp lệ; không tự mở phòng lưu trữ hoặc sửa dữ liệu bệnh nhân để vượt điều kiện.

## Lỗi đã tái hiện và sửa

### AI-01: recommendation không đúng loại phòng ban đầu

Hai hồi quy mới ở src/visit/symptom-workflow.spec.ts thất bại trước sửa: LABORATORY vẫn trở thành recommendedDepartment, kể cả rule cờ đỏ trỏ sai loại. Sau sửa, candidates chỉ chứa CONSULTATION, hoặc EMERGENCY cho rule cờ đỏ và luồng review riêng. Không còn phòng hợp lệ thì không tự gán phòng mặc định; cần đánh giá/chọn thủ công và lý do. Cờ đỏ vẫn giữ REVIEW_REQUIRED. Bằng chứng rule vẫn được giữ để đối chiếu; không tự đổi các rule hiện có trong DB. Lọc loại phòng không thay cho kiểm lịch/quota khi xác nhận.

### R1-02: đóng phiếu Reception khi xác minh còn chạy

Chromium fixture với API chậm 4 giây tái hiện RECEPTION_MODAL_CLOSED_WHILE_VERIFY_PENDING. Trước sửa, khóa gửi nằm trong form nhưng modal cha vẫn cho đóng; người dùng có thể mất ngữ cảnh khi chưa biết kết quả.

Đã truyền pending từ form lên workspace bằng callback, cập nhật ref đồng bộ và state. Pending chặn đóng bằng X/Escape/mask, chặn mở phiếu khác và khóa các trường đang gửi. Khi API lỗi, giữ phiếu, checkbox/nội dung; retry vẫn dùng khóa chống gửi lặp. Sau sửa test lỗi/thử lại/double-click đạt. Không đổi endpoint/quyền/trạng thái nghiệp vụ.

## Ma trận kiểm chứng R1

| Bàn giao               | Đã kiểm bằng API/PostgreSQL                                                                                                                                                                                                                      | UI đã kiểm trong lượt này                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Patient → Reception    | Cấp vé trước triệu chứng; bản khai theo Visit; quyền sở hữu; revision cạnh tranh; chặn endpoint legacy                                                                                                                                           | Chromium: dashboard không lặp qua polling, nháp/hoàn tất/revision và khóa sau Nurse; 390px |
| Reception → Nurse      | Xác minh khi khai chưa xong; thiếu giấy tờ/tạm hoãn; TRIAGE_PENDING; giữ người xác minh                                                                                                                                                          | Phiếu pending không đóng; lỗi giữ nháp; retry và double-click; desktop/mobile fixture      |
| Nurse → Doctor         | Bản Patient khóa khi start; bản Nurse riêng; intake đầy đủ; override reason; lịch/quota; tranh cùng lượt/suất cuối; CLINIC_WAITING                                                                                                               | Recommendation được unit test; chưa chạy lại toàn bộ màn hình Nurse trong lượt này         |
| Doctor → hồ sơ Patient | Xác nhận đến đúng vé phòng; gọi → CLINIC_CALLED; nhận → IN_EXAMINATION; Nurse không được nhận khám; kết luận thiếu dữ liệu bị chặn và giữ trạng thái; kết luận thành COMPLETED; kết luận lặp 409; Patient đọc đúng kết luận, Patient khác bị 403 | Chưa chạy trọn thao tác UI Doctor → Patient dossier trong lượt này                         |

Một VisitId được dùng liên tục qua chuỗi R1. Kiểm sau hoàn tất vẫn giữ receptionistId và triageNurseId đúng tác nhân.

## Kết quả kiểm tra mới

- 185 tests backend trong 3 suites: symptom workflow, Reception và state machine, đạt. Hai tên suite Doctor/clinic được đưa vào bộ lọc không tồn tại nên không tính là đã chạy riêng các suite đó.
- PostgreSQL E2E test/phase123.e2e-spec.ts: 11 tests đạt, gồm ca R1 mới đến kết luận/hồ sơ và các hồi quy Phase123/Lab đã có. Không suy ra R2/R3 đã nghiệm thu chỉ vì ca Lab cơ bản này đạt.
- Migrate toàn bộ 22 migration schema lên PostgreSQL dùng một lần, gồm 179225; không dùng DB dev. Cửa sổ test 00:00–24:00 chỉ áp dụng trong tiến trình QA, không đổi .env hoặc đồng hồ hệ thống.
- 77 frontend unit/contract tests đạt; lint các component Reception sửa đạt.
- Browser tests/reception-handoff.browser.cjs: lỗi pending trước sửa, giữ nháp và retry/double-click sau sửa. tests/patient-handoff-race.browser.cjs: fixture phản hồi đọc trễ không quan sát thấy bản khai mở lại; không lấy kết quả này làm chứng minh mọi polling race đều an toàn.
- Nest build và Next production build cuối đạt. Build Next trước đó bị SecurityFatalError, retry sau nhắc nhở đạt nhưng cảnh báo bảo mật còn; chưa nâng dependency.

## Phần còn phải rà, chưa xác nhận đã hoàn thành

- Reception: modal tạm hoãn đang tham chiếu selected theo queue thay vì snapshot riêng; cần kịch bản polling làm đổi lựa chọn để kiểm đúng đích thao tác. Chưa sửa theo suy đoán.
- useClinicalData còn dùng phản hồi đến sau để cập nhật; fixture vừa chạy không tái hiện lỗi khóa, chưa khẳng định có bảo vệ thứ tự phản hồi dùng chung.
- R1 UI: cần chạy trọn Doctor kết luận → Patient đọc hồ sơ, chuyển bệnh nhân khi còn nháp và lỗi tải dossier. Playwright không có trong dependency local; không cài thêm. Các browser fixture mới dùng Chromium/CDP có sẵn.
- Hai browser hồi quy mới đang bị quy tắc tests trong .gitignore bỏ qua. Cần bỏ quy tắc ignore toàn bộ tests hoặc chủ động đưa test vào commit để CI/đồng đội nhận được. Không tự thay quyết định ignore trong lượt này.
- R2 cần kiểm từ chỉ định thật của Doctor, prerequisite, submit lặp/lỗi Lab, nhận khám lại và chặn kết luận sớm.
- R3 cần kiểm phụ thuộc nhiều bước, kết quả một phần, chuyển phòng/ETA và quy tắc bác sĩ cũ 30 phút theo đặc tả đã chốt; chưa mặc định các quy tắc này đã có code.

Không tạo migration mới hoặc thay dữ liệu DB dev trong lượt R1 này. Không commit/push.
