# Triển khai và kiểm chứng Phase 1–3

Ngày: 2026-11-24. Nguồn code: hai repo tại `D:\LEARNING\TLCN`. Tài liệu nghiệp vụ: [Business Flow Phase 1–3](../product/business-flow-phase-1-3.md).

## Contract mới

| Endpoint dưới /api             | Quyền                      | Nội dung                                               |
| ------------------------------ | -------------------------- | ------------------------------------------------------ |
| GET /visits/symptom-options    | Patient, Nurse             | Danh mục mã/tên triệu chứng theo rule hiện có          |
| GET /visits/:id/symptoms       | Patient sở hữu lượt, Nurse | Bản Patient, bản Nurse nếu đúng quyền, trạng thái khóa |
| PUT /visits/:id/symptoms       | Patient sở hữu lượt, Nurse | Lưu bản của tác nhân, bắt buộc revision hiện tại       |
| GET /visits/:id/recommendation | Nurse                      | Tính từ bản Nurse nếu có, nếu chưa thì bản Patient     |

Payload tự khai: revision, chiefComplaint, symptomCodes, noCurrentSymptoms, symptomOnset, symptomDuration, symptomSeverity, patientNote, completed. Lưu nháp cho phép thiếu lý do/triệu chứng; completed=true yêu cầu lý do và symptomCodes hoặc noCurrentSymptoms. Không cho noCurrentSymptoms=true đồng thời symptomCodes khác rỗng. Mã phải thuộc danh mục.

Không truyền dữ liệu tự khai vào yêu cầu cấp vé và không chặn xác minh vì thiếu bản khai. Bản Patient và Nurse lưu riêng. Backend dùng khóa Visit khi lưu, kiểm quyền, khóa sàng lọc và revision trong cùng transaction. Ghi audit khi lưu, không ghi toàn bộ triệu chứng vào metadata audit.

Intake nhận symptomCodes/noCurrentSymptoms và declarationRevision khi đã có bản Nurse. Hoàn tất intake kiểm phiên bản, giữ receptionistId và ghi triageNurseId. Assign nhận overrideReason; fingerprint idempotency bao gồm lý do; backend đọc rule và dữ liệu đã lưu để kiểm tra lại. Guard phòng dùng khóa hàng, loại CONSULTATION, isActive, lịch bác sĩ và quota hiện có.

## Migration và rollout

Migration `1792200000000-AddVisitDeclarations.ts` thêm ba cột nullable vào visits: patient_declaration JSONB, nurse_declaration JSONB, triage_nurse_id FK users. Bản ghi cũ không bị tự đổi nội dung; Patient chưa khai được Nurse hỗ trợ.

Thứ tự rollout: (1) xác định đúng DB dev/test và sao lưu theo quy trình đang dùng; (2) kiểm danh sách migration đang chờ; (3) thử migration trên database thử; (4) áp dụng migration phù hợp; (5) khởi động API và web cùng phiên bản; (6) chạy bộ ca nghiệp vụ. Không mở bản API có entity mới trên DB chưa có cột tương ứng.

Đã áp dụng duy nhất migration mới vào DB dev loopback sau khi Docker sẵn sàng, xác minh migration liền trước là AddReceptionEtaForecasts1792190000000 và kiểm đủ ba cột sau áp dụng. Trước đó đã chạy toàn bộ migration và E2E trên PostgreSQL tmpfs riêng bằng image có sẵn. Không sửa .env hoặc cài dependencies. Migration down xóa các cột bản khai, vì vậy không dùng rollback down khi cần giữ dữ liệu đã thu thập; ưu tiên backup và kế hoạch khôi phục có review.

ReceptionRequestModule không còn đăng ký tại AppModule. BFF chặn reception-requests, appointments và walk-in; menu Reception chỉ giữ bàn tiếp nhận và records. Bảng/entity lịch sử được giữ, không chạy thao tác xóa dữ liệu legacy.

## Kiểm chứng đã chạy

- Backend: 15 suites, 310 tests đạt, gồm kiểm thử quy tắc và service mới, hồi quy Reception, giữ người xác minh, manual assignment và verify(false).
- Frontend: 62 tests đạt, bao gồm payload revision, overrideReason và allowlist không mở cửa legacy.
- TypeScript backend/frontend và ESLint các tệp sản phẩm đã sửa đạt.
- Backend biên dịch thành công. Dashboard biên dịch và tạo trang thành công, nhưng production build cuối cùng trả exit 1 ở bước kiểm tra bảo mật Next.js; chưa coi build tổng thể là đạt.
- 9 E2E API đạt trên PostgreSQL thật: migration, ownership, competing revision, verify không cần triệu chứng hoàn tất, pause giấy tờ, khóa Patient, bản Nurse riêng, lý do override, thiếu lịch, quota gồm vé CALLED, hai thao tác assign cùng lượt và hai Nurse tranh suất cuối.
- Browser Chromium dùng JWT và DB giả: Patient hoàn tất bản không triệu chứng, tự khóa sau Nurse start; Nurse thấy bản gốc, lưu bổ sung và nhận insufficient evidence. Mobile 390px không tràn; font Be Vietnam Pro. Ảnh kiểm tra nằm trong thư mục QA của phiên làm việc, không chứa dữ liệu người dùng thật.
- Unit test serialization vẫn chỉ là mô phỏng; các ca cạnh tranh nêu trên có thêm PostgreSQL E2E riêng. Một kịch bản browser không đại diện mọi nhánh AC.
- Công cụ Next build có một lần dừng sau biên dịch với cảnh báo bảo mật cho phiên bản đang dùng. Không chạy lệnh nâng dependency trong phạm vi Phase 1–3; giữ nguyên package manifests.

## Kịch bản E2E bắt buộc sau khi DB sẵn sàng

1. Patient mới thiếu hồ sơ được hướng bổ sung; Patient cũ không phải nhập lại toàn bộ.
2. Hai tab lấy số chỉ có một vé; lưu nháp không đổi số.
3. Hai tab tự khai cùng revision: một thành công, một nhận conflict; không tự ghi đè.
4. Reception xác minh khi Patient chưa khai; thiếu giấy tờ pause, BHYT trống vẫn hợp lệ.
5. Nurse mở phiếu; Patient sửa trước khi Nurse bắt đầu, Nurse start phải đọc bản mới nhất.
6. Patient lưu đồng thời Nurse start: kết quả tuần tự hợp lệ, không ghi được sau khóa.
7. Nurse chưa có triệu chứng hỗ trợ ghi; bản Patient giữ nguyên; reload vẫn có dữ liệu.
8. Không khớp rule / không triệu chứng: chưa đủ căn cứ; chọn thủ công phải có lý do.
9. Khớp rule: evidence rõ; sửa triệu chứng làm gợi ý cũ hết hiệu lực; không lấy mã phòng từ chip mẫu làm recommendation.
10. Intake hoàn tất, assign phòng hết suất / thiếu lịch bị chặn; hai Nurse phân cùng lượt không cấp hai vé.
11. Assign thành công, Patient thấy phòng/số mới; receptionistId không bị Nurse ghi đè.
12. Kiểm bàn phím, màn hình hẹp và mất mạng khi lưu; không mất nội dung chưa lưu hoặc hiển thị lưu thành công giả.

## Chạy lại E2E riêng

Tệp test/phase123.e2e-spec.ts chỉ chạy khi DB_DATABASE=phase123 và DB_USERNAME=phase123; cấu hình khác sẽ skip để không phá bộ integration hiện có. DB này là database dùng một lần, dữ liệu bị truncate trong beforeAll. Dùng migration trên DB thử trước khi chạy, JWT_ACCESS_SECRET dành riêng test, QUEUE_ISSUANCE_WINDOWS=00:00-24:00, DOWNSTREAM_ETA_ENABLED=true, RECEPTION_DESK_SHIFTS_ENABLED=false. Không chạy test này trên dữ liệu cần giữ.

Lệnh trong repo API khi Node đã cấu hình: node --experimental-vm-modules node_modules/jest/bin/jest.js --config ./test/jest-e2e.json --runInBand --testPathPatterns=phase123.e2e-spec.ts. Xuất fixture browser chỉ bật khi đặt PHASE123_BROWSER_FIXTURES tới đường dẫn file QA, không ghi token test vào repo.

## Kiểm tra cuối phiên

Frontend 62 tests, TypeScript và lint các thành phần vừa chỉnh đạt. Production build cuối vẫn bị SecurityFatalError sau khi tạo trang; cần xử lý phiên bản Next.js trong công việc riêng rồi chạy lại build. Chưa thay đổi dependency. Các server QA đã dừng; container PostgreSQL dùng một lần được dọn riêng, không tác động DB dev.

## Sửa lỗi lặp dashboard Patient — 2026-11-24

PatientVisitFlow và VisitDeclaration là hai sibling cùng dùng visitId làm key. Khi polling cập nhật, React giữ các DOM cũ và sinh thêm cụm lượt khám/hành trình. Đã đổi thành key riêng `flow:<visitId>` và `declaration:<visitId>`, vẫn remount đúng khi đổi lượt khám.

Kiểm thử Chromium tái hiện trước sửa: card/hành trình tăng từ 2 lên 4, chiều cao trang tăng theo polling. Sau sửa: luôn 1 card, 1 hành trình và 1 form qua 3 lần tải currentVisit; chiều cao ổn định. Đã kiểm tra UI lưu nháp, hoàn tất không có triệu chứng, revision tăng và khóa form sau Nurse start bằng API fixture; mobile 390px không tràn ngang. Đây là hồi quy frontend, không thay cho kiểm thử DB đã ghi ở phần trước.

Chạy sau khi build: `node tests/patient-dashboard-polling.browser.cjs`. Cần Node có native WebSocket và Chromium; đặt CHROMIUM_EXECUTABLE nếu khác đường dẫn Chromium cục bộ mặc định. Test dùng server QA/API giả, không dùng tài khoản thật. Production build vẫn dừng ở SecurityFatalError Next.js sau khi biên dịch/tạo trang; không thay đổi dependencies trong lần sửa này.

## Sửa phản hồi lưu bản khai và nối bắt đầu xác minh — 27/11/2026

Nguồn báo lỗi: Patient bấm lưu/hoàn tất nhưng không rõ đã lưu; Reception đã tick CCCD nhưng nhận VERIFICATION_NOT_STARTED.

Đối chiếu metadata Neon read-only xác nhận các lượt mới có patient_declaration/revision/completed/savedAt, không đọc nội dung triệu chứng trong output và không sửa dữ liệu. Không kết luận mọi lần bấm đều thành công chỉ từ vài bản ghi này. Lỗi Patient xác nhận được bằng Chromium: DRAFT_SAVE_NOT_DISABLED_AFTER_SUCCESS. UI trước đó vẫn cho bấm lưu và thông báo ở đầu form, dễ nằm ngoài viewport.

Đã đổi: lưu response thành snapshot lastSaved; chỉ báo thành công khi response có bản khai; cập nhật revision, giờ lưu và hiển thị thành công/lỗi ngay dưới form. Lưu nháp disabled khi không có thay đổi; bản nháp vẫn cho hoàn tất dù không sửa thêm. Hoàn tất thành công thì cả hai nút lưu disabled; sửa trường bật lại nút, giữ quy tắc Patient được sửa trước Nurse start. Không khóa vĩnh viễn bản khai khi Patient bấm hoàn tất. Khi Nurse start, khóa theo API như trước. Tải bản đã lưu reset cả trường tùy chọn sau xác nhận bỏ nháp, tránh giữ nội dung chưa lưu từ form cũ. Pending khóa gửi và nút tải bản đã lưu.

Reception: backend bật RECEPTION_DESK_SHIFTS_ENABLED yêu cầu verificationStartedAt. UI trước không gọi PUT /visits/:id/reception/start-verification. Hồi quy browser tái hiện RECEPTION_VERIFICATION_NEVER_STARTED. Queue DTO nay trả receptionWorkflowEnabled; service frontend có startReceptionVerification; mở phiếu called trong chế độ quầy sẽ gọi start trước, chỉ mở sau thành công, giữ snapshot đúng người. Nếu thất bại, không mở form, không submit verify và hiện lỗi. Chế độ không quản lý quầy không gọi endpoint start (backend trả 404 khi tắt). Không bỏ kiểm quyền/quầy hoặc bỏ guard VERIFICATION_NOT_STARTED. Bắt đầu lặp idempotent, giữ mốc đầu để phục vụ ETA/audit.

Kiểm chứng: 37 unit backend liên quan và 12 E2E PostgreSQL đạt, gồm ca bật quản lý quầy trước đây chưa được coverage trong chuỗi Phase123 mặc định tắt. E2E xác nhận trước start bị 409, queue flag true, start lặp giữ timestamp, verify sau start bàn giao TRIAGE_PENDING. PostgreSQL QA dùng một lần, không chạy test truncate trên Neon. 77 frontend tests đạt; lint/TypeScript/build sản phẩm sửa đạt. Next build đầu bị cảnh báo bảo mật; lần cuối đạt sau reminder, cảnh báo vẫn còn, chưa nâng dependency.

Browser: tests/reception-handoff.browser.cjs kiểm start đúng thứ tự, pending/error/retry/double-click, desktop/mobile, start lỗi do chưa phân quầy và chế độ quầy tắt. tests/patient-dashboard-polling.browser.cjs kiểm disable sau nháp/hoàn tất, reload bản lưu, chỉnh sửa bật lại và Nurse lock; không thay cho E2E UI với tài khoản thật. Cần restart API và frontend cùng phiên bản để có flag và lời gọi start mới. Không cần migration mới.
