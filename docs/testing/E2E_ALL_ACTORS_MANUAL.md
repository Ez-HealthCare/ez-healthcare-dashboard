# Kịch bản E2E thủ công — Admin → Patient → Reception → Nurse → Doctor → Lab

Ngày cập nhật: 24/11/2026. Phạm vi: một lượt khám tại viện, có CLS và quay lại bác sĩ để kết luận. Tài liệu để người dùng chạy trên giao diện; chưa phải biên bản xác nhận toàn bộ hành trình đã đạt.

## 1. Chuẩn bị trước khi test

- Khởi động lại/rebuild API và dashboard đang dùng để nhận workspace Lab mới. Truy cập URL dashboard hiện tại; các đường dẫn bên dưới là đường dẫn tương đối.
- Dùng môi trường dev/test và bệnh nhân giả mới. Không dùng lại ca từ ngày trước: hàng đợi Nurse chỉ xét lượt tạo hôm nay, theo Asia/Ho_Chi_Minh.
- Dùng hồ sơ trình duyệt hoặc cửa sổ riêng cho từng vai trò. Các tab thường trong cùng hồ sơ chia sẻ cookie: đăng nhập Lab có thể thay phiên Patient ở tab khác.
- Với đăng ký Patient mới, dùng email thử nghiệm nhận được OTP hoặc tài khoản Patient đã chuẩn bị sẵn trong DB test. Email giả không nhận được OTP thật nếu môi trường chưa có cơ chế OTP kiểm thử.
- Tài khoản cần có: ADMIN, PATIENT, RECEPTIONIST, NURSE, DOCTOR, LAB_TECHNICIAN. Admin tạo nhân viên tại Tài khoản nếu thiếu. Nếu đã seed dữ liệu mặc định và chưa đổi mật khẩu, Lab là `lab.tech@ezhealthcare.com` / `Lab@123456`; ưu tiên tài khoản Lab riêng do Admin tạo để tránh nhầm dữ liệu.
- Test trong khung giờ cấp số và đúng ca bác sĩ/lễ tân đang được cấu hình. Không sửa thời gian hệ thống để vượt điều kiện.
- Nếu có người khác trong hàng đợi, thao tác Gọi số tiếp theo phải tuân thứ tự/ưu tiên; không mặc định lượt thử nghiệm luôn được gọi trước.

Phiếu ghi nhận cho lần chạy:

| Nội dung                | Giá trị tự điền                         |
| ----------------------- | --------------------------------------- |
| Ngày/giờ và URL         |                                         |
| Tài khoản của 6 vai trò |                                         |
| Tên Patient giả         | E2E-CLS-<ngày>-<giờ>                    |
| Mã Patient / Visit      |                                         |
| Số sảnh / số phòng      |                                         |
| Phòng khám, bác sĩ, ca  |                                         |
| Các StepId CLS          |                                         |
| Kết quả từng bước       | Pass / Fail / Blocked, kèm ảnh hoặc lỗi |

## 2. EA-00 — Admin cấu hình

1. Đăng nhập Admin → Khoa / Phòng. Kiểm tra có phòng khám CONSULTATION đang hoạt động, ví dụ P.102, và trạm P.201 loại LABORATORY. Ca nhiều bước cần P.104 loại IMAGING và P.203 loại LABORATORY.
2. Vào Lịch trực: xếp đúng bác sĩ vào phòng khám, ngày hôm nay, ca hiện tại, quota còn chỗ. Nếu bật quản lý ca quầy Reception, phân công lễ tân vào quầy và ca tương ứng, quầy nhận gọi.
3. Vào Cấu hình → Quy tắc sàng lọc: kiểm tra triệu chứng sẽ dùng đã ánh xạ tới phòng khám thường. Có thể tạo rule test riêng như SYM_E2E_COUGH → P.102, không đánh dấu red flag.
4. Tại Tài khoản, bảo đảm các nhân viên thử nghiệm đang hoạt động; tạo LAB_TECHNICIAN nếu chưa có.

**Đạt:** Nurse thấy phòng phù hợp và rule, bác sĩ nhìn thấy phòng được phân công; tài khoản Lab đăng nhập được và tự tới `/dashboard/lab`. Lab không được truy cập `/dashboard/admin`.

## 3. EA-01 — Patient mới và bản khai triệu chứng

1. Đăng nhập/đăng ký Patient mới. Hoàn tất hồ sơ bằng thông tin giả hợp lệ theo form, ngày sinh, giới tính, CCCD giả riêng, số điện thoại và dị ứng. BHYT có thể bỏ trống.
2. Về Trang chủ, xác nhận có mặt tại viện và Lấy số.
3. Ghi lại VisitId và số A-xxx. Chọn triệu chứng đã có rule ở EA-00, nhập lý do khám `Dữ liệu giả: ho, phục vụ kiểm thử E2E`.
4. Lưu nháp → tải lại → kiểm tra nội dung còn nguyên → Hoàn tất khai triệu chứng.

**Đạt:** lấy số trước khi khai triệu chứng; số sảnh không đổi khi lưu nháp; bản khai thuộc đúng Visit. Chưa cần có số phòng khám.

## 4. EA-02 — Reception đối soát và bàn giao

1. Đăng nhập Reception → Bàn tiếp nhận, tìm đúng tên/số sảnh.
2. Gọi đúng lượt hợp lệ. Nếu bật quản lý quầy, bắt đầu đối soát tại quầy đã được phân công.
3. Đối chiếu thông tin giả, chọn xác nhận CCCD hợp lệ; BHYT để trống cho ca cơ bản.
4. Xác nhận tiếp nhận.

**Đạt:** lượt sang TRIAGE_PENDING, vé sảnh hoàn tất; rời danh sách chờ tiếp nhận, xuất hiện trong Bàn làm việc Nurse. Không yêu cầu triệu chứng phải hoàn tất mới được xác minh. Ghi lại receptionistId nếu đối soát bằng hồ sơ/audit.

## 5. EA-03 — Nurse sàng lọc và phân phòng

1. Mở đúng Patient trong hàng đợi hôm nay. Xác nhận bệnh nhân có mặt tại trạm nếu hệ thống yêu cầu.
2. Bấm Bắt đầu sàng lọc. Ở cửa sổ Patient, thử sửa: bản tự khai phải bị khóa.
3. Nurse xem bản Patient và ghi bổ sung/xác minh riêng. Lưu bổ sung và xem gợi ý phân phòng.
4. Nhập dữ liệu giả: huyết áp 120/80, mạch 75, nhiệt độ 37, SpO2 98, nhịp thở 16. Đây là số liệu thử nghiệm, không phải đánh giá lâm sàng. Các ô chiều cao/cân nặng tùy chọn.
5. Lưu sàng lọc, kiểm tra số đo trong popup. Chọn phòng CONSULTATION đã có lịch ở EA-00; nhập lý do nếu chọn khác gợi ý hoặc chọn thủ công.
6. Xác nhận phân phòng, ghi số CL-xxx-yy.

**Đạt:** không thể phân phòng nếu thiếu một trong sáu giá trị bắt buộc hoặc thiếu bản triệu chứng hợp lệ. Sau thành công: CLINIC_WAITING, Nurse không còn ca này trong queue, Patient thấy số/phòng mới, bác sĩ thấy ca trong hàng đợi đúng phòng. Người Reception xác minh không bị ghi đè bởi Nurse.

## 6. EA-04 — Doctor khám và chỉ định CLS

1. Patient xác nhận đã đến phòng khám nếu đang bật cơ chế hàng đợi sẵn sàng.
2. Doctor đăng nhập đúng bác sĩ/ca/phòng → gọi Patient → nhận/bắt đầu khám. Kiểm tra đang IN_EXAMINATION.
3. Xem bản khai, sàng lọc và sinh hiệu đúng người bệnh.
4. Ca cơ bản: chỉ định P.201 — Xét nghiệm Huyết học & Sinh hóa máu. Nhập chẩn đoán làm việc/ghi chú có nhãn kiểm thử và lưu chỉ định.

**Đạt:** lượt sang PARACLINICAL_PENDING, có bước CLS riêng, Lab thấy đúng tên, số khám, trạm và StepId. Chưa đủ kết quả thì không coi Patient đã khám xong.

## 7. EA-05 — Lab thực hiện và trả kết quả

1. Đăng nhập LAB_TECHNICIAN → `/dashboard/lab` → Bàn thực hiện. Chọn trạm P.201 hoặc Tất cả trạm, tìm số khám/tên Patient.
2. Chọn chỉ định. Đối chiếu tên, số khám, mã Visit và StepId. Kiểm tra ghi chú bác sĩ nếu có.
3. Thử bấm Kiểm tra & trả kết quả khi trống: phải báo cần chỉ số hoặc mô tả, chưa có kết quả lưu.
4. Nhập mô tả `KẾT QUẢ GIẢ PHỤC VỤ TEST E2E — không sử dụng lâm sàng`. Có thể Thêm chỉ số, nhập tên `QA_MARKER`, giá trị `1`, đơn vị `test`, khoảng tham chiếu `chỉ dữ liệu test`.
5. Bấm Kiểm tra & trả kết quả, đối chiếu tên/số khám ở popup, rồi Xác nhận & trả kết quả.
6. Vào Kết quả đã trả → chọn chỉ định → kiểm tra nội dung, kỹ thuật viên và thời điểm. Tải lại trang và kiểm tra vẫn tìm được.

**Đạt:** bước CLS thành COMPLETED, rời danh sách chờ; kết quả đã trả chỉ đọc. Nếu chỉ có một dịch vụ CLS thì lượt sang RE_EXAM_CALLING. Đây là chờ bác sĩ tiếp nhận khám lại, không tự coi đã IN_EXAMINATION hoặc COMPLETED.

## 8. EA-06 — Doctor khám lại, kết luận; Patient xem hồ sơ

1. Doctor mở Kết quả CLS, chọn đúng Patient, đọc giá trị/nhận xét Lab.
2. Khi tất cả bước đã đủ kết quả, bấm Tiếp nhận tái khám. Sau đó tiếp tục kết luận.
3. Nhập kết luận có nhãn TEST và mã ICD hợp lệ theo form. Nếu kiểm tra đơn thuốc, chỉ dùng thông tin giả của môi trường test; không dùng cho điều trị.
4. Xác nhận hoàn tất khám.
5. Patient → Hồ sơ/Lượt khám → đúng Visit: xem kết luận, đơn thuốc nếu đã nhập và kết quả CLS nếu có trong phần hồ sơ hiện tại.
6. Admin → Nhật ký/Báo cáo: đối soát các thao tác được hệ thống ghi. Riêng Lab hiện ghi kỹ thuật viên/thời điểm trên kết quả; không mặc định đã có đầy đủ Audit Log cho mọi thao tác Lab.

**Đạt:** Visit COMPLETED, đúng bác sĩ kết luận, đúng kết quả Lab, đúng Patient; không sinh thêm Visit khi chuyển các chặng.

## 9. EA-07 — Ca CLS nhiều bước, phụ thuộc

Tạo lượt Patient mới và lặp EA-01–04. Doctor chọn P.104 (Siêu âm ổ bụng) + P.203 (Nước tiểu); xem các bước thực tế mà hệ thống tạo, kể cả bước được bổ sung bởi routing.

1. Lab chọn bước P.203 khi P.104 chưa hoàn tất → hiển thị Chờ bước trước, form chưa được gửi.
2. Tại P.104, nhập mô tả giả và trả kết quả → còn bước chưa xong nên chưa tự hoàn tất hành trình.
3. Làm mới/chờ polling, P.203 chuyển Sẵn sàng nhập. Trả kết quả P.203.
4. Nếu còn bước CLS khác, hoàn tất các bước còn lại. Chỉ khi hết bước chưa hoàn tất mới chuyển về khám lại.
5. Kiểm tra kết quả độc lập của từng StepId, không bị ghi đè giữa các trạm.

**Đạt:** thứ tự phụ thuộc được backend kiểm, không chỉ khóa nút; không chuyển khám lại khi còn thiếu kết quả. Quy tắc điều phối tiết kiệm >30 phút/gia hạn bác sĩ cũ 30 phút chưa thuộc nghiệm thu ca này.

## 10. Các ca lỗi cần test thêm

| Mã     | Thao tác                                                             | Kết quả mong đợi                                                                  |
| ------ | -------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| NEG-01 | Patient/Nurse thử vào trang Lab                                      | Bị từ chối quyền; không thấy form trả kết quả                                     |
| NEG-02 | Lab thử vào Admin/Doctor                                             | Bị từ chối quyền workspace                                                        |
| NEG-03 | Chọn chỉ định chưa xong prerequisite                                 | Chờ bước trước, không gửi được                                                    |
| NEG-04 | Trả kết quả trống / chỉ số thiếu tên hoặc giá trị / tên chỉ số trùng | Có lỗi rõ, chưa ghi kết quả                                                       |
| NEG-05 | Đánh dấu panic value nhưng không nhập chi tiết                       | Không cho xác nhận                                                                |
| NEG-06 | Hai kỹ thuật viên mở cùng một bước rồi cùng gửi                      | Một lần lưu hợp lệ; lần còn lại báo trạng thái thay đổi, không ghi đè             |
| NEG-07 | Tắt mạng trước khi gửi, sau đó bật lại                               | Giữ nội dung; kiểm tra Kết quả đã trả trước khi gửi lại vì phản hồi có thể bị mất |
| NEG-08 | Đổi trạm/rời trang khi đã nhập chưa gửi                              | Cảnh báo thay đổi chưa lưu; từ chối rời thì giữ form                              |
| NEG-09 | Reload Kết quả đã trả                                                | Kết quả vẫn còn, không sửa lại từ UI                                              |
| NEG-10 | Liên kết PACS sai định dạng hoặc javascript:                         | Báo không hợp lệ; chỉ chấp nhận HTTP/HTTPS                                        |
| NEG-11 | Ca Nurse thuộc ngày trước                                            | Chỉ ở lịch sử, không đưa lại queue bằng xác nhận có mặt                           |
| NEG-12 | Doctor còn thiếu kết quả CLS                                         | Không tự coi đã đủ để khám lại/hoàn tất; nếu UI hoặc API cho đi sai thì ghi Fail  |

## 11. Biên bản ghi lỗi

Mỗi lỗi ghi: mã EA/NEG, vai trò, thời gian, URL, Patient giả/VisitId/StepId, bước vừa làm, kỳ vọng, thực tế, ảnh và response API đã loại cookie/token. Không gửi `.env` hoặc cookie đăng nhập.

| Mã ca | Pass/Fail/Blocked | Mã lượt/bước | Bằng chứng | Ghi chú |
| ----- | ----------------- | ------------ | ---------- | ------- |
| EA-00 |                   |              |            |         |
| EA-01 |                   |              |            |         |
| EA-02 |                   |              |            |         |
| EA-03 |                   |              |            |         |
| EA-04 |                   |              |            |         |
| EA-05 |                   |              |            |         |
| EA-06 |                   |              |            |         |
| EA-07 |                   |              |            |         |

## 12. Phạm vi Lab đã có và giới hạn

Đã có UI cho worklist theo trạm, tìm kiếm, chỉ định phụ thuộc, nhập định lượng/mô tả, cảnh báo nguy cấp, liên kết hình ảnh, xác nhận trả kết quả và xem kết quả đã trả. Gửi kết quả lưu kỹ thuật viên/thời điểm; backend kiểm trạng thái và prerequisite trong transaction.

Chưa phải tích hợp máy xét nghiệm/LIS/PACS thực, chưa tải tệp DICOM, chưa ký số, chưa có quy trình sửa/thu hồi kết quả đã duyệt. Panic value hiện được lưu và hiển thị, không tự khẳng định đã có gọi loa/SMS/cảnh báo cấp cứu đầy đủ. Danh sách kết quả đã trả giới hạn 200 bước gần nhất, không phải kho tra cứu toàn viện không giới hạn. Chưa có phân công Lab theo trạm; bộ lọc trạm là lựa chọn làm việc, không phải cơ chế giới hạn quyền.

Kiểm chứng của Codex: 62 tests frontend; 4 kiểm tra ma trận quyền trang/RSC đạt (một nhánh browser cũ trong suite được skip); Chromium Lab riêng đạt cả desktop/mobile 390px, lỗi gửi giữ dữ liệu và lịch sử sau reload; 10 tests Phase 1–3/Lab trên PostgreSQL dùng một lần đạt. Đây không thay thế việc người dùng chạy và ghi biên bản EA-00–07 qua giao diện thật. Build biên dịch/tạo trang xong nhưng phiên build cuối bị chặn bởi cảnh báo bảo mật Next.js đã ghi nhận, chưa nâng dependency.
