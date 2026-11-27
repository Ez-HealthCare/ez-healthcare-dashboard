# Tổng hợp thay đổi kể từ mốc feat-admin

Ngày tổng hợp: 27/11/2026. Phạm vi: hai repository tại D:\LEARNING\TLCN. Đây là bản cập nhật tiến độ dựa trên Git, code và biên bản kiểm chứng đã lưu; không phải biên bản chạy lại toàn bộ hệ thống ngày hôm nay.

## 1. Mốc đối chiếu và trạng thái Git

| Repository              | Mốc đã xác minh                                                                       | Trạng thái hiện tại                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| ez-healthcare-dashboard | eca2416; reflog chuyển sang feat-admin ngày 21/11/2026 lúc 16:44:36 +07               | Branch feat-admin; HEAD vẫn eca2416; có nhiều file sửa và file chưa được Git theo dõi |
| ez-healthcare-api       | 27c22c9; reflog pull origin feat-admin: Fast-forward ngày 21/11/2026 lúc 16:39:57 +07 | Branch feat-eta; HEAD vẫn 27c22c9; có nhiều file sửa và file chưa được Git theo dõi   |

Không có commit mới sau hai mốc trên trong checkout hiện tại. Frontend không có bằng chứng reflog về một lệnh pull tương ứng, nên dùng mốc checkout feat-admin. Không quy toàn bộ diff chưa commit cho một lần sửa duy nhất; bảng dưới tổng hợp những phần có tài liệu/bằng chứng công việc. Chưa tạo commit, merge, push hoặc triển khai trong lần tổng hợp này.

## 2. Những phần đã triển khai

| Nhóm                  | Thay đổi đã thực hiện                                                                                                                                                                                                                                                                                   | Tài liệu đối chiếu                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Patient, Phase 1–3    | Luồng hồ sơ → vé sảnh → tự khai triệu chứng; lưu nháp/hoàn tất; kiểm revision; khóa bản Patient khi Nurse bắt đầu; sửa lỗi dashboard nhân bản card do key trùng khi polling                                                                                                                             | [Triển khai Phase 1–3](../technical/phase-1-3-implementation.md)     |
| Reception             | Xác minh không bị chặn bởi Patient chưa khai xong; giữ đúng người xác minh; ngừng đăng ký module yêu cầu cũ, chặn các đường legacy tại BFF; giữ bảng lịch sử thay vì xóa dữ liệu tùy tiện                                                                                                               | [Business Flow Phase 1–3](../product/business-flow-phase-1-3.md)     |
| Nurse                 | Bản bổ sung riêng với bản Patient; recommendation từ dữ liệu đã lưu; kiểm đủ bản khai và sinh hiệu trước hoàn tất/phân phòng; phân biệt chờ sàng lọc/chờ phân phòng/đã bàn giao; queue chỉ nhận ca trong ngày Việt Nam, ca cũ chuyển lịch sử; bỏ nav queue trùng; đồng bộ bố cục/font/màu với Reception | [Audit Nurse và cập nhật](../product/nurse-business-audit.md)        |
| Doctor/Lab            | Hoàn thiện Lab worklist, lọc trạm/tìm kiếm, xem phụ thuộc, nhập và xác nhận trả kết quả, giữ dữ liệu khi gửi lỗi, xem kết quả đã trả; kiểm prerequisite/trạng thái trong transaction; chuẩn bị kịch bản Doctor chỉ định CLS → Lab → Doctor kết luận → Patient xem hồ sơ                                 | [E2E đủ actor và giới hạn Lab](../testing/E2E_ALL_ACTORS_MANUAL.md)  |
| Admin UI              | Đồng bộ trang tổng quan, tài khoản, khoa/phòng, lịch trực, phân tích, audit và settings; typography/khoảng cách/bộ lọc/bảng/popup responsive; số lượng vai trò bỏ viền; biểu đồ theo dõi vận hành; sửa các cảnh báo Ant Design                                                                          | [Admin UI](../design/ADMIN_UI_REFRESH_2026-11-25.md)                 |
| Lịch trực             | Gantt theo tuần cho bác sĩ/quầy, hàng phòng/trạm, AM/PM, điều hướng tuần, popup chi tiết và cuộn trên mobile; bổ sung DELETE qua BFF; chặn hủy ca đã kết thúc ở UI/API                                                                                                                                  | [Gantt](../design/ADMIN_GANTT_2026-11-26.md)                         |
| Vai trò tài khoản     | Phân biệt nguồn tài khoản Patient/Staff; Patient không chuyển thành nhân viên; cấp Admin bằng thao tác riêng có lý do/xác nhận; kiểm tự thay đổi/quản trị viên cuối cùng/bàn giao; audit và thu hồi phiên                                                                                               | [Account governance](../technical/account-role-governance.md)        |
| Danh mục triệu chứng  | Việt hóa các tên chuẩn đã xác định; tương thích tên cũ khi đọc; giữ tên tùy chỉnh của Admin; căn lại thẻ mã triệu chứng để không lấn cột tên                                                                                                                                                            | [Admin UI](../design/ADMIN_UI_REFRESH_2026-11-25.md)                 |
| Vòng đời phòng        | Hoạt động → tạm dừng → lưu trữ → khôi phục về tạm dừng; chặn khi còn ca/lịch tương lai/bệnh nhân hoặc chỉ định chưa xử lý; giữ lịch sử; bảo vệ phòng hệ thống; khóa giao dịch và kiểm phòng khả dụng khi phát sinh công việc                                                                            | [Department lifecycle](../technical/department-lifecycle.md)         |
| Sửa danh sách lưu trữ | Controller nhận đúng archived query; UI dựa trên archivedAt thật; kiểm contract danh sách lưu trữ để tránh gắn nhãn sai và hiện nút khôi phục sai; xác minh pipeline BFF → Nest → DB                                                                                                                    | [Department lifecycle](../technical/department-lifecycle.md)         |
| Hành vi Admin         | Giữ ngữ cảnh tìm/lọc/page/tab/tuần; cảnh báo bỏ bản nháp và reset đúng form; khóa đồng bộ chống bấm lặp; pending/loading/retry; giữ dữ liệu cũ khi lỗi; chống response cũ ghi đè; chuẩn hóa lỗi tiếng Việt; khóa xuất báo cáo và xử lý khoảng ngày thiếu                                                | [Sửa hành vi Admin](../technical/ADMIN_BEHAVIOR_FIXES_2026-11-26.md) |

Các quyết định nghiệp vụ đã chốt trước mốc Git không được coi là tính năng mới chỉ vì còn xuất hiện trong diff. Quy tắc ngày làm việc Nurse mới thay thế cách cũ cho phép xác nhận lại ngày đến trạm để kéo ca hôm trước vào queue.

## 3. Migration và dữ liệu

| Migration                                      | Nội dung                                             | Bằng chứng rollout đã ghi nhận                                                                              |
| ---------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 179220 AddVisitDeclarations                    | Bản khai Patient/Nurse và triageNurseId              | Đã áp dụng DB dev loopback, kiểm ba cột; có PostgreSQL E2E riêng                                            |
| 179221 SeedPhase123Demo, datasource demo riêng | Bộ tài khoản/tình huống Phase 1–3                    | Tài liệu API ghi nhận đã tạo 6 tài khoản, 3 lượt và 3 vé tại thời điểm seed; không phải số liệu DB hiện tại |
| 179222 ProtectAccountRoles                     | Nguồn tài khoản và bảo vệ vai trò                    | Đã rollout local sau backup; tài liệu ghi nhận giữ 15 tài khoản nhân viên và 6 Patient ở thời điểm đó       |
| 179223 VietnameseSymptomNames                  | Chuẩn hóa tên triệu chứng chuẩn sang tiếng Việt      | Đã áp dụng local trước migration vòng đời phòng                                                             |
| 179224 DepartmentLifecycle                     | archived_at, constraint và guard phát sinh công việc | Đã áp dụng local sau backup; khôi phục dùng schema này, không cần migration mới                             |

Không chạy lại seed hoặc reset dữ liệu trong lần tổng hợp này. Bộ demo ban đầu và tài khoản kiểm thử hiện tại có thể khác nhau sau các thao tác E2E/reset; cần kiểm DB và account.md trước khi đăng nhập thử. Không chép mật khẩu vào báo cáo tổng hợp.

## 4. Kiểm thử đã ghi nhận trước đây

- Phase 1–3: 310 backend tests, 62 frontend tests và 9 PostgreSQL E2E ở mốc đầu; các lần Nurse sau có 319 rồi 321 backend tests. Đây là các lần chạy khác nhau, không cộng thành tổng số test độc lập.
- Lab: Chromium desktop/mobile 390px; lỗi gửi giữ dữ liệu và lịch sử sau reload; 10 ca Phase 1–3/Lab trên PostgreSQL dùng một lần.
- Quản trị vai trò: 20 PostgreSQL integration và 41 Admin/Auth tests; popup desktop/mobile.
- Vòng đời/khôi phục phòng: có kiểm thử PostgreSQL transaction/cạnh tranh, API và browser; lỗi archived query có 5 HTTP regression đạt sau khi tái hiện lỗi trước sửa.
- Hành vi Admin gần nhất: 75 frontend tests đạt, TypeScript/lint và production build đạt; 12 kịch bản browser hành vi, thêm hồi quy khôi phục phòng và form settings. Browser dùng fixture, không phải E2E đủ actor trên dữ liệu thật.
- Một số build ở các mốc cũ bị SecurityFatalError sau biên dịch/tạo trang; không xóa các ghi nhận đó. Lần build Admin cuối được ghi nhận đạt, không có nghĩa mọi build cũ đều đạt.

Lần tổng hợp 27/11 chỉ đọc Git và tài liệu, chưa chạy lại các bộ kiểm thử trên. Các bằng chứng desktop/mobile nằm trong báo cáo chuyên đề; không khẳng định đã kiểm mọi trạng thái ở mọi trang.

## 5. Đã phân tích nhưng chưa hoàn tất triển khai/kiểm chứng

[Rà tương tác tác nhân ngày 26/11](ACTOR_INTERACTION_REVIEW_2026-11-26.md) mới lập thứ tự R1 luồng thường, R2 một CLS, R3 nhiều CLS và ghi phát hiện; chưa phải bản hoàn thiện toàn bộ các luồng đó.

- AI-01: recommendation có thể đề xuất phòng IMAGING từ rule, trong khi assignClinic chỉ chấp nhận CONSULTATION. Đã tái hiện bằng fixture thuần; chưa sửa. Cần tách rõ phân phòng khám ban đầu với chỉ định CLS của Doctor.
- Chưa có biên bản người dùng chạy đạt toàn bộ EA-00–07 qua giao diện thật. Kịch bản E2E đã có để thực hiện và ghi bằng chứng.
- Lần kiểm kết nối DB gần nhất được ghi nhận ngày 26/11 trả ECONNREFUSED tại localhost:5432; chưa kiểm lại trong lần tổng hợp này.
- Lab chưa tích hợp LIS/PACS/máy xét nghiệm, DICOM, ký số hoặc sửa/thu hồi kết quả đã duyệt; chưa có phân quyền theo trạm Lab riêng.
- Các ví dụ phòng/lịch trong kịch bản phải kiểm lại sau thao tác lưu trữ/khôi phục; không mặc định phòng mẫu còn mở và có lịch.
- Guard bản nháp Admin đã có các đường đóng/link/beforeunload, nhưng browser Back khi đang mở form chưa có hồi quy xác nhận riêng.

## 6. Thứ tự tiếp tục

1. Kiểm môi trường API/web/DB, trạng thái phòng và lịch hiện hành; giữ nguyên dữ liệu cần audit.
2. Rà R1 từ Patient → Reception → Nurse → Doctor → hồ sơ; sửa AI-01 và kiểm đủ điều kiện bàn giao/quyền/trạng thái.
3. Rà R2 Doctor → Lab → Doctor quay lại, sau đó R3 CLS nhiều bước và điều phối.
4. Ghi biên bản E2E theo actor, lỗi và hồi quy; chuẩn bị commit riêng frontend/backend sau khi review diff. Chưa tự merge backend sang feat-admin.
