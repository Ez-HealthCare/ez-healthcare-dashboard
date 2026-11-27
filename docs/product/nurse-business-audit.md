# Rà soát nghiệp vụ Điều dưỡng (Nurse)

Ngày: 2026-11-24 | Phiên bản: 0.1 | Trạng thái: đối chiếu mã nguồn, chưa phải biên bản nghiệm thu toàn bộ.

Phạm vi: các màn hình Nurse và API liên quan tại hai repo TLCN. Lần rà soát này chỉ đọc code và ghi tài liệu, không sửa chức năng, không thay dữ liệu, không chạy lại kiểm thử runtime. Bổ sung BF-07, liên kết [Business Flow Phase 1–3](business-flow-phase-1-3.md).

## 1. Vai trò và ranh giới

Nurse là đầu mối sau Reception và trước Doctor: tiếp nhận bàn giao, sàng lọc, bổ sung triệu chứng, ghi sinh hiệu, đánh giá cảnh báo và xác nhận phân phòng. Không xác minh CCCD thay Reception, không chẩn đoán/kết luận/kê đơn thay Doctor. Gợi ý phòng không phải quyết định phân phòng.

Nguồn lượt mới: Patient lấy số tại viện → Reception xác minh → TRIAGE_PENDING. Không dùng yêu cầu chờ duyệt hoặc lịch hẹn cũ. Patient chưa khai xong triệu chứng vẫn được bàn giao.

## 2. Chức năng trên giao diện và nguồn dữ liệu

| Màn hình          | Hiện trạng                                                                                                                                     |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Bàn làm việc      | Cùng nguồn triageQueue với danh sách chờ; chọn người bệnh, mở phiếu; tiêu đề đang ghi cứng Phòng 102                                           |
| Hàng đợi sàng lọc | Danh sách TRIAGE_PENDING, tìm tên/mã Patient/số sảnh, lọc tất cả/ưu tiên/đã đo/chưa đo; mở phiếu hoặc phân phòng sau intake                    |
| Lịch sử bàn giao  | Dùng state handoffs trong component, không tải lịch sử bền vững từ API; điều hướng đổi section remount nên có thể mất ngay dữ liệu phiên trước |
| Tra cứu hồ sơ     | Dùng lại queue TRIAGE_PENDING, không phải lịch sử toàn bộ lượt; chưa thấy lọc ngày hay tìm trên dữ liệu đã rời hàng đợi                        |
| Lượt hết hạn      | Tải API vé EXPIRED, tối đa 200, không mặc định giới hạn ngày; có hành động cấp lại nhưng phải kiểm loại vé/quyền                               |

Số liệu tổng quan lấy từ danh sách đang tải. Nhãn Chuyển cấp cứu đếm EMERGENCY_DISPATCHED trong rows, nhưng triageQueue chỉ trả TRIAGE_PENDING: không đại diện tổng ca cấp cứu. Đã đo sinh hiệu là trạng thái intakeCompleted của các lượt còn trong danh sách, không phải tổng ca đã làm trong ngày.

## 3. Luồng chuẩn BF-07

| Bước                     | Điều kiện và thao tác                                                                                   | Kết quả                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 1. Nhận bàn giao         | Reception xác minh xong                                                                                 | TRIAGE_PENDING; vé sảnh COMPLETED, không cần vé Nurse riêng                                    |
| 2. Ghi nhận đến trạm     | Khi bật downstream ETA, Patient hoặc Nurse xác nhận có mặt                                              | triageArrivedAt; chuyển từ đang di chuyển sang sẵn sàng chờ                                    |
| 3. Mở phiếu              | Chọn đúng Patient/Visit; UI đọc lại bản triệu chứng mới nhất                                            | Snapshot được giữ khi queue polling; mở phiếu chưa khóa Patient                                |
| 4. Bắt đầu               | TRIAGE_PENDING, chưa hoàn tất intake; khi bật ETA phải có mặt, đúng lượt và còn bàn sàng lọc            | triageStartedAt, khóa quyền Patient; không đổi thành một VisitStatus sàng lọc riêng            |
| 5. Đối chiếu triệu chứng | Xem bản Patient; bổ sung trên bản Nurse                                                                 | Lý do khám, mã triệu chứng/không triệu chứng, khởi phát, diễn biến, mức độ; bản gốc giữ nguyên |
| 6. Lưu bổ sung           | Nurse đã bắt đầu, chưa hoàn tất intake; revision hợp lệ                                                 | Lưu riêng bản Nurse; gợi ý tính từ bản đã lưu; không lưu toàn bộ sinh hiệu ở thao tác này      |
| 7. Đo và ghi sinh hiệu   | Huyết áp tâm thu/tâm trương, mạch, nhiệt độ, SpO2, nhịp thở; chiều cao/cân nặng tùy chọn                | UI tính BMI khi đủ chiều cao/cân nặng; backend lưu và tính điểm cảnh báo nội bộ                |
| 8. Hoàn tất intake       | Có lý do khám và mã triệu chứng hoặc không triệu chứng; Nurse đã bắt đầu                                | Ghi vital, intakeCompletedAt, triageNurseId, bản Nurse hoàn tất; giữ receptionistId            |
| 9. Xem recommendation    | Tính lại từ triệu chứng đã lưu; có rule thì kèm evidence, không có thì insufficient                     | Không tự mặc định Nội tổng quát; chọn khác/thủ công phải có lý do                              |
| 10. Xác nhận phân phòng  | Phòng CONSULTATION hoạt động, có lịch bác sĩ ca hiện tại, chưa hết quota; đúng trạng thái, lý do hợp lệ | Cấp vé CLINIC, trạng thái CLINIC_WAITING, thông báo Patient và bác sĩ theo lịch                |
| 11. Bàn giao thành công  | API xác nhận thành công                                                                                 | Hiển thị màn hình hoàn tất; lỗi phân phòng giữ intake đã lưu để chọn lại                       |

Trạng thái tổng: TRIAGE_PENDING chưa bắt đầu → TRIAGE_PENDING đang sàng lọc → TRIAGE_PENDING đã hoàn tất intake/chờ phân phòng → CLINIC_WAITING. Ba trạng thái đầu phân biệt bằng mốc thời gian, không chỉ trường status.

Bản Nurse đã tồn tại thì recommendation ưu tiên bản này, không trộn tự động hai tập mã Patient/Nurse. Intake hoàn tất không đồng nghĩa đã chuyển hàng đợi. Retry phân phòng có idempotency; lịch và quota được backend kiểm lại, không chỉ kiểm trên dropdown.

## 4. Quy tắc hàng đợi và ETA

Khi tắt downstream ETA: queue sắp ưu tiên trước, sau đó createdAt; startTriage không yêu cầu đến trạm/công suất. Khi bật: danh sách sắp theo readiness, ưu tiên và thời điểm đến; chỉ lượt có mặt hôm nay, chưa hoàn tất intake được xét bắt đầu, số đang làm không vượt triageCounters. Backend khóa chung hàng đợi khi quyết định lượt tiếp theo.

ETA chỉ có ý nghĩa với người đang sẵn sàng chờ; đang di chuyển hoặc đang phục vụ không nên diễn giải thành còn 0 phút. Có cơ chế cấu hình và khung giờ; chưa nghiệm thu độ chính xác dự báo/hiệu chỉnh thực nghiệm trong lần đọc code này. Không có vé Nurse độc lập.

## 5. Quyền API ngoài luồng chính

- Nurse được xem queue, xem/lưu bản bổ sung, lấy recommendation, record intake và assign clinic.
- startTriage cho Nurse/Admin; API bản khai chỉ nhận Nurse/Patient: Admin không mặc nhiên làm được toàn bộ luồng Nurse.
- Xác nhận đến trạm triage được phép cho Nurse theo nhánh staffAllowed; không đồng nghĩa quyền nhận khám ở phòng bác sĩ.
- Nurse có quyền API reissue; cấp lại HALL vẫn chỉ Reception được phép theo service. CLINIC phải đáp ứng điều kiện vé thay thế/trạng thái và lý do. Giữ VisitId, vé cũ SUPERSEDED, cấp sequence mới.
- Nurse có quyền API requeue người TEMPORARILY_ABSENT với vé CLINIC PAUSED: về ACTIVE, queuedAt mới, reset mốc đến/phục vụ; chưa thấy hành động tương ứng trong NursePanel.
- Endpoint transfer hiện chỉ cho Doctor và lượt IN_EXAMINATION. Chưa có điều phối Nurse chuyển người cuối hàng đợi sang phòng cùng chức năng theo lợi ích trên 30 phút và Patient đồng ý.
- Nurse có quyền emergency-dispatch; intake còn nhánh red flag tự đổi EMERGENCY_DISPATCHED/P.001. Đây là code đang có, không coi STAT đã hoàn thiện vì người dùng đã để phần này xử lý sau.

## 6. Phát hiện và mức ưu tiên đề xuất

| Mã       | Mức đề xuất | Bằng chứng/hiện trạng                                                                                     | Hệ quả                                                                                                                     |
| -------- | ----------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| N-GAP-01 | P1          | history lấy handoffs useState; NursePanel remount theo section                                            | Lịch sử trống khi chuyển tab/tải lại, không phải lịch sử bền vững                                                          |
| N-GAP-02 | P1          | records lấy cùng triageQueue                                                                              | Không tra được lượt đã bàn giao/hoàn tất hoặc theo ngày                                                                    |
| N-GAP-03 | P1          | startTriage không nhận actor; chỉ gắn timestamp; authorize/save/assign chưa kiểm Nurse sở hữu ca          | Khóa DB và revision chống ghi đồng thời nhưng chưa ngăn Nurse khác tiếp quản không chủ ý; thiếu nhận ca/nhả ca/chuyển giao |
| N-GAP-04 | P1          | Sau bắt đầu có thể quay về queue nhưng không có thao tác pause/release triage                             | Có thể để ca chiếm công suất; Patient vẫn bị khóa; cần quy tắc khi Nurse rời ca                                            |
| N-GAP-05 | P1          | recordIntake dựng nurseDeclaration mới không giữ patientNote                                              | Có nguy cơ mất trường bổ sung từ client khác; UI Nurse hiện chưa gửi patientNote trong lưu draft                           |
| N-GAP-06 | P1          | Assign khởi tạo ưu tiên lại từ DTO và tuổi, chưa kế thừa mặc định isPregnant/isPriority của lượt          | Có thể mất ưu tiên mang thai khi chuyển sang phòng                                                                         |
| N-GAP-07 | P1          | Recommendation có thể trả P.001; backend assign chỉ CONSULTATION                                          | Đã chặn chọn tự động P.001, nhưng nội dung recommendation cần rõ cảnh báo/luồng riêng                                      |
| N-GAP-08 | P1          | Intake cho sửa một số trạng thái sau phân phòng trước khi khám, trong khi API draft Nurse khóa sau intake | Chính sách chỉnh sửa intake và bản Nurse chưa thống nhất; cần kiểm trường hợp sửa khi đã có vé phòng                       |
| N-GAP-09 | P2          | maxQuotaPerSlot là giới hạn được so với số Visit có vé trong ngày; chưa dùng trực tiếp lịch maxQuota      | Chưa đồng nhất quota theo ca/ngày/phòng; thiếu lịch dùng ROOM_ACCESS_DENIED nên UX báo sai nguyên nhân                     |
| N-GAP-10 | P2          | Chuyển cấp cứu đếm trong queue TRIAGE_PENDING; các chỉ số tính từ rows hiện tại                           | Nhầm thống kê lịch sử với trạng thái hàng đợi                                                                              |
| N-GAP-11 | P2          | Tiêu đề Phòng 102 ghi cứng, ca mẫu NURSE_CASES xuất hiện trong form                                       | Dễ nhầm trạm Nurse với phòng khám thật, có thể nhập dữ liệu mẫu ngoài ý định                                               |
| N-GAP-12 | P2          | Expired API cả HALL/CLINIC, nhiều ngày; giao diện cấp lại chung                                           | Có thể thấy hành động Nurse không được phép với vé sảnh; cần lọc/giải thích đúng                                           |

P1/P2 là đề xuất ưu tiên xử lý, không phải sự cố đã chứng minh trên dữ liệu thật. Việc tính điểm NEWS2 trong code chưa được đối chiếu chuẩn lâm sàng bên ngoài; không tuyên bố đạt chuẩn y khoa.

## 7. Checklist cần nghiệm thu tiếp

1. Patient chưa hoàn tất triệu chứng vẫn vào queue; Nurse hỗ trợ hoàn tất mà không sửa bản gốc.
2. Patient lưu đồng thời Nurse start: không ghi được sau mốc khóa; Nurse nhận dữ liệu mới nhất.
3. Hai Nurse mở cùng Visit; quy tắc nhận ca, tiếp quản và rời ca cần rõ rồi mới nghiệm thu.
4. Reload khi đã lưu bổ sung/sinh hiệu: giữ dữ liệu, ghi chú và tác nhân; conflict không âm thầm ghi đè.
5. Người cao tuổi/mang thai giữ ưu tiên sau phân phòng; giải thích đúng thứ tự các nhóm.
6. Không có rule, phòng cấp cứu, phòng thiếu lịch, hết quota: phản hồi đúng nguyên nhân và không cấp vé thừa.
7. Hai Nurse tranh suất cuối hoặc retry cùng lượt: một kết quả hợp lệ, không cấp hai vé.
8. Lưu intake thành công nhưng recommendation/assign lỗi: UI phải phân biệt đã lưu với chưa bàn giao.
9. Lịch sử/tra cứu phải lấy dữ liệu bền vững, hỗ trợ ngày và Nurse thực hiện nếu được chốt phạm vi.
10. Cấp lại/requeue đúng loại vé, vai trò, trạng thái; không phục hồi lượt bị từ chối.
11. Cảnh báo red flag và chuyển cấp cứu cần kiểm riêng khi mở phạm vi STAT.

Đã có unit/E2E cho một phần điều kiện intake, revision, phân phòng và tranh quota từ Phase 1–3; sự tồn tại test không có nghĩa mọi ca trên đã đạt. Không chạy lại test trong lượt phân tích này.

## 8. Bằng chứng mã nguồn

- Frontend: components/clinical/staff-clinical-panel.tsx (NursePanelContent, openVisit, handoffs, submit intake/assign); components/clinical/nurse-overview.tsx (lọc, metrics, history/records); components/clinical/nurse-symptoms.tsx (lưu bản riêng); lib/constants/workspaces.ts (4 mục menu).
- API: src/visit/visit.controller.ts (Roles và endpoint); reception.service.ts (getTriageQueue, startTriage, recordIntake, assignClinic); visit-symptoms.service.ts (quyền, revision, nguồn recommendation); clinic-queue.service.ts (requeueVisit, transferClinic); queue-ticket.service.ts (reissueTicket); dto/record-vitals.dto.ts (validation).
- Kiểm thử đã đọc: src/visit/reception.service.spec.ts; test/phase123.e2e-spec.ts.

Lịch sử: 0.1 ngày 2026-11-24, bổ sung phân tích Nurse và các khoảng lệch; không tự thay đổi các quy tắc đã chốt trước đó.

## 9. Cập nhật theo xác nhận người dùng — 2026-11-24

Đã thực hiện: bỏ nav Hàng đợi sàng lọc, giữ danh sách ở Bàn làm việc; đường dẫn cũ /dashboard/nurse/queue chuyển về Bàn làm việc. Ca hoàn tất sàng lọc hợp lệ hiện Chờ phân phòng và chỉ cho tiếp tục phân phòng, không mở lại phiếu chỉnh sửa. Ca đã bàn giao hiển thị Đã bàn giao trong thông tin định danh và rời queue TRIAGE_PENDING sau API thành công.

Điều kiện hoàn tất không chỉ dựa vào intakeCompletedAt: phải có bản Nurse hoàn tất hợp lệ và sáu giá trị sinh hiệu hợp lệ. Ca dữ liệu cũ có mốc hoàn tất nhưng thiếu dữ liệu được trả intakeNeedsCompletion, hiển thị Cần hoàn tất sàng lọc; Nurse tiếp tục/start lại để ghi đủ dữ liệu. Không tự sinh số đo hoặc sửa dữ liệu demo hàng loạt.

Backend phân phòng đọc lại VisitVital và bản Nurse trong transaction; thiếu dữ liệu trả INTAKE_INCOMPLETE, không cấp vé hay đổi phòng. Hoàn tất intake cũng kiểm đủ sinh hiệu tại service, ngoài validation DTO. Recommendation vẫn tính trên mã triệu chứng đã ghi nhận, chọn khác/thủ công vẫn cần lý do.

UI đọc sinh hiệu từ dữ liệu API để prefill và tóm tắt, không phụ thuộc bộ nhớ form trong phiên. Khi vừa lưu, modal dùng dữ liệu đã gửi thành công; lỗi phân phòng giữ ca chờ tiếp tục, không báo đã bàn giao.

Kiểm chứng: 319 unit backend, 62 frontend đạt; TypeScript/lint các tệp sản phẩm đã sửa đạt. Next production build đạt. Chromium với API fixture kiểm nav, ca hoàn tất không mở form, sinh hiệu trong modal và ca thiếu dữ liệu; mobile 390px không tràn. Test: tests/nurse-intake-workflow.browser.cjs. Đã cập nhật fixture E2E quota/concurrency để chứa bản khai/sinh hiệu hợp lệ; chưa chạy lại PostgreSQL E2E trong lần sửa này. Các phát hiện khác ở mục 6 không tự coi đã hoàn thành.

## 10. Sửa phiếu chờ không có đường bắt đầu — 2026-11-24

Đối chiếu read-only DB: ca demo trước đã CLINIC_WAITING và có số đo; ca được báo lỗi còn TRIAGE_PENDING, chưa start/intake, mốc đến trạm thuộc ngày trước. Quy tắc chỉ xét người sẵn sàng hôm nay làm canStartTriage=false; UI trước đó ẩn nút mà không giải thích.

Đã thêm triageNeedsArrivalConfirmation cho queue, thao tác Nurse xác nhận có mặt hôm nay, giải thích khi chờ lượt/bàn trống, kiểm tra lại queue và cập nhật readiness của phiếu đang mở theo polling (giữ nguyên dữ liệu form). API xác nhận lại chỉ cập nhật mốc đến trạm cũ khi Nurse/Patient chủ động xác nhận; cùng ngày vẫn idempotent. Không tự sửa ngày của người bệnh hoặc bỏ kiểm tra thứ tự/công suất.

Unit kiểm ngày cũ → xác nhận hôm nay → được bắt đầu và xác nhận lặp không đổi mốc đạt; Chromium kiểm thao tác mở phiếu → xác nhận hiện diện → bắt đầu → textarea được mở, mobile 390px đạt. TypeScript đạt. Build biên dịch/tạo trang xong nhưng lệnh cuối trả SecurityFatalError Next.js như đã từng ghi nhận, chưa nâng dependencies. Không thay dữ liệu DB trong lần sửa này; cần reload/restart API và web đang chạy để nhận code mới.

## 11. Quy tắc ngày làm việc mới — người dùng xác nhận 2026-11-24

Mục này thay thế cách phục hồi ca cũ ở mục 10: hàng đợi Nurse chỉ có lượt tạo trong ngày hiện tại, theo Asia/Ho_Chi_Minh. Ngày tạo lượt là mốc cố định; không dùng triageArrivedAt để kéo lượt ngày trước vào hôm nay. Người bệnh chưa có mặt của một lượt hôm nay vẫn được xác nhận hiện diện, nhưng lượt ngày trước chỉ xem lịch sử. Không tự tạo lại lượt mới từ lịch sử.

Đã giới hạn queue, xét công suất và ETA Nurse; các thao tác ghi bản khai, xác nhận đến trạm triage, bắt đầu, intake và phân phòng bị chặn khi lượt khác ngày. Phiếu đã mở mà không còn trong queue bị khóa nhập kèm thông báo. Mã lỗi VISIT_DAY_CLOSED giải thích ca đã thuộc lịch sử.

Lịch sử mới đọc bền vững từ GET visits/triage/history, quyền Nurse/Admin, BFF có allowlist; có lọc ngày, tìm kiếm, phân trang và xem thông tin/sinh hiệu. Ca cũ TRIAGE_PENDING được phân biệt: Chưa sàng lọc khi kết thúc ngày; Sàng lọc chưa hoàn tất khi kết thúc ngày; Chưa phân phòng khi kết thúc ngày. Ca đã bàn giao cũng có trong lịch sử theo dấu vết Nurse. Không xóa dữ liệu, không tự đổi VisitStatus thành COMPLETED/CANCELLED, không dùng state handoffs trong giao diện làm lịch sử nữa. Đây là phân loại lịch sử theo thời gian và trạng thái gốc, không giả lập một sự kiện lưu trữ đã xảy ra trong Audit Log.

Không cần migration/công việc chạy lúc nửa đêm: truy vấn ngày và guard backend áp dụng theo thời gian hiện tại. Bộ lọc trong truy vấn queue dùng khoảng từ 00:00 hôm nay tới trước 00:00 ngày kế tiếp theo múi giờ Việt Nam. Phiếu mở qua nửa đêm không được ghi tiếp qua API.

Kiểm chứng: 321 unit backend, 62 frontend đạt; TypeScript/lint đã kiểm; build Next thành công trước thay đổi định dạng/import cuối. PostgreSQL read-only xác nhận ca được báo lỗi đã rời queue và có trong lịch sử chưa sàng lọc; không sửa dữ liệu Patient. Chromium kiểm lịch sử tồn tại sau reload, không có hành động sửa/phân phòng và không tràn ở 390px. Các quy tắc lịch sử này thay thế cách khôi phục ca cũ bằng xác nhận lại ngày đến trạm đã mô tả trước đó.

## 12. Đồng bộ UI Nurse theo Receptionist — 2026-11-24

Phạm vi lần cập nhật: UI, không đổi nghiệp vụ/API. Dùng cùng design tokens và font Be Vietnam Pro của staff; card trắng, viền nhẹ, xanh nhận diện cho lựa chọn; cảnh báo tĩnh không còn dùng cả khối đỏ. Đã căn cấp chữ, spacing, nút và nền form, khung sinh hiệu, popup phân phòng; Việt hóa Recommendation; bộ lọc Đã đo đổi thành Chờ phân phòng. Nhãn Khu sàng lọc thay các vị trí Phòng 102 ghi cứng trong riêng Nurse, không sửa cấu hình/phân công phòng thực tế.

Lịch sử có bộ lọc dạng grid với nhãn rõ, bảng dùng cùng font/màu, vùng cuộn bảng riêng trên mobile. Dashboard giữ queue trái và nội dung Patient phải; form thu về một cột trên màn hình nhỏ. CSS giới hạn trong Nurse và popup Nurse, không thay style Receptionist/Doctor/Admin.

Đã kiểm TypeScript, ESLint, 62 tests frontend; Chromium kiểm các luồng UI và lịch sử sau reload, màn hình 390px không tràn. Đã xem ảnh desktop Bàn làm việc, phiếu sàng lọc, popup và lịch sử mobile với dữ liệu giả. Build lần đầu đạt; lần cuối sau tinh chỉnh CSS biên dịch/tạo trang xong nhưng exit 1 do SecurityFatalError Next.js hiện có. Không nâng dependency. Bộ kiểm thử trình duyệt đã được bổ sung ảnh QA và chờ đúng textarea của phiếu, tránh nhận nhầm form popup đang đóng.

## 13. Tên phòng tiếng Việt và lỗi phân phòng thiếu lịch — 27/11/2026

Đối chiếu read-only Neon tại thời điểm báo lỗi: không có doctor_schedules cho ngày 27/11/2026. Đây là điều kiện chặn phân phòng thường; không tự thêm lịch hoặc bỏ kiểm lịch để làm test. Chưa có bằng chứng request cụ thể trong ảnh đã thành công: lượt phải tiếp tục ở Chờ phân phòng khi API từ chối, giữ nguyên sinh hiệu đã lưu.

Đã sửa: backend có mã ROOM_SCHEDULE_MISSING riêng thay vì dùng ROOM_ACCESS_DENIED; frontend Việt hóa thông báo thiếu lịch và hiển thị actionError ngay trong popup. Giữ nguyên phòng/lý do khi lỗi để thử lại. Popup khóa đóng và sửa lý do khi pending, tiếp tục dùng ref lock chống gửi lặp. Tiêu đề đổi thành Xác nhận phân phòng khám. Không thay quota, lịch bác sĩ hoặc readiness.

Tên 12 phòng chuẩn được chuẩn hóa khi ORM đọc qua Department.AfterLoad và trong seed mới; không chạy seed hoặc cập nhật dữ liệu DB hàng loạt. Tên tùy chỉnh không khớp chính xác tên chuẩn được giữ. Đã đọc bằng ORM trong READ ONLY trên Neon để xác nhận danh mục thực trả về tiếng Việt. Ví dụ: P.102 Nội tổng quát; P.103 Tim mạch; P.105 Hô hấp; P.106 Thận - Tiết niệu; P.107 Lão khoa; P.108 Ngoại tổng quát. P.104/P.302 vẫn mang tên kỹ thuật Siêu âm/X-quang, loại LABORATORY theo quy tắc đã chốt.

Kiểm chứng: 33 backend tests (dịch tên phòng, Reception, constants), 77 frontend tests đạt; lint/build hai repo đạt ở lần cuối. Next vẫn có cảnh báo bảo mật phiên bản hiện tại. Browser tests/nurse-assignment.browser.cjs tái hiện lỗi chỉ ở ngoài popup trước sửa; sau sửa desktop/mobile390 thấy lỗi trong popup, giữ lý do, retry thành công và double-click chỉ gửi một request cho lần retry. Fixture API mô phỏng lịch được bổ sung trước retry, không tạo lịch trên Neon. Ảnh mobile: C:/Users/user/AppData/Local/Temp/patient-polling-S5sUkp/assignment-error.png. Không chạy lại toàn bộ E2E PostgreSQL trong lượt này.

Để tiếp tục test: restart API/web cùng code mới; Admin tạo lịch bác sĩ hoạt động cho phòng đã chọn, đúng ngày/ca và còn suất, rồi Nurse mở lại ca Chờ phân phòng và xác nhận. Không cần migration mới.
