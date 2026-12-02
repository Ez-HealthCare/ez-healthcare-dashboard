# Kịch bản E2E thủ công — Admin → Patient → Reception → Nurse → Doctor → Lab

Ngày cập nhật: 27/11/2026. Phạm vi: nhiều Patient từ đăng ký đến khám thường, ETA ba chặng, sau đó một CLS và CLS nhiều bước. Tài liệu để người dùng chạy trên giao diện; chưa phải biên bản xác nhận toàn bộ hành trình đã đạt.

Để bắt đầu đợt test nhiều Patient, đọc mục **13–18** theo thứ tự; dùng mục **19–20** để mở rộng CLS và ghi kết quả. Mục 1–12 giữ các bước tham chiếu cho từng actor.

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

1. Đăng nhập Admin → Khoa / Phòng. Kiểm tra có phòng khám CONSULTATION đang hoạt động, ví dụ P.102, và trạm P.201 loại LABORATORY. Ca nhiều bước cần P.104 loại LABORATORY và P.203 loại LABORATORY.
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
2. Gọi đúng lượt hợp lệ. Nếu bật quản lý quầy, Mở phiếu sẽ gọi bắt đầu xác minh tại quầy đã phân công trước khi hiển thị form; nếu không có quyền/quầy phải báo lỗi và không mở phiếu.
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

**Nhánh R1 không CLS:** Sau khi nhận khám (IN_EXAMINATION), không tạo chỉ định. Nhập kết luận TEST/ICD hợp lệ, hoàn tất khám rồi kiểm Patient xem đúng hồ sơ COMPLETED. Bỏ qua EA-05 và bước tiếp nhận tái khám của EA-06; không tạo Visit mới. Các bước chỉ định bên dưới dành cho R2/R3.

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

## 13. Runbook nhiều Patient — chạy R1 trước, R2 và R3 sau

Bổ sung ngày 27/11/2026. Đây là kịch bản để người dùng thực hiện và ghi kết quả, không phải tuyên bố đã nghiệm thu. Mục tiêu là quan sát cùng một Visit qua các vai trò, đồng thời tạo đủ người chờ để kiểm ETA. “Được duyệt khám” trong luồng hiện tại nghĩa là Reception xác minh tại viện rồi bàn giao Nurse; không có bước gửi yêu cầu online chờ duyệt theo luồng cũ.

### 13.1. Chuẩn bị tài khoản và phiên đăng nhập

Chuẩn bị 1 Admin, 1–2 Reception, 1 Nurse, 1 Doctor; thêm 1 Lab cho R2/R3. Tra tài khoản nhân viên hiện có trong account.md riêng, không chép mật khẩu vào biên bản/ảnh.

Dùng profile trình duyệt riêng cho từng nhân viên; dùng các profile Patient riêng nếu cần quan sát đồng thời. Hai cửa sổ ẩn danh cùng trình duyệt thường vẫn chia sẻ một phiên, không đủ để tách mọi actor. Nếu chỉ có một máy: giữ 3–4 profile nhân viên, lần lượt đăng nhập Patient để tạo vé rồi xem lại sau. Đừng đổi role trong cùng cookie khi đang có form chưa lưu.

Tạo Patient bằng chức năng Đăng ký, không đổi tài khoản nhân viên thành Patient. Dùng email thật do nhóm kiểm soát để nhận OTP; alias dạng qa+01@<domain-của-bạn> chỉ dùng nếu hộp thư hỗ trợ. Không dùng các địa chỉ .test trong tài liệu để chờ OTP thật.

| Mã  | Tên hiển thị giả     | Nhóm                                    | Vai trò trong lượt test                                        |
| --- | -------------------- | --------------------------------------- | -------------------------------------------------------------- |
| P01 | E2E-01 Thường A      | Nam, khoảng 30 tuổi                     | Đi hết R1 không CLS; lưu nháp trước xác minh                   |
| P02 | E2E-02 Thường B      | Nữ, khoảng 30 tuổi, không mang thai     | Tạo người chờ; đi R2 một CLS                                   |
| P03 | E2E-03 Cao tuổi      | Nam, khoảng 70 tuổi                     | Kiểm ưu tiên sảnh dù lấy số sau                                |
| P04 | E2E-04 Mang thai     | Nữ, khoảng 30 tuổi, chọn đang mang thai | Kiểm ưu tiên sảnh; không tự dùng để kết luận/chỉ định lâm sàng |
| P05 | E2E-05 Chưa khai     | Nam, khoảng 35 tuổi                     | Không hoàn tất triệu chứng; Nurse hỗ trợ                       |
| P06 | E2E-06 Thiếu giấy tờ | Nam, khoảng 40 tuổi                     | Tạm hoãn rồi khôi phục/cấp lại theo điều kiện UI               |
| P07 | E2E-07 Từ chối       | Nam, khoảng 35 tuổi                     | Từ chối có lý do; kiểm rời queue/lịch sử                       |
| P08 | E2E-08 Nhiều CLS     | Nữ, khoảng 35 tuổi, không mang thai     | Dành riêng cho R3, không trộn với P01                          |

Chọn ngày sinh để có tuổi tương ứng ở ngày test; không nhập tuổi cố định nếu UI đang dùng ngày sinh. CCCD giả phải có định dạng hợp lệ và không trùng; số điện thoại/email không trùng theo validation. Chỉ dùng định danh giả dành cho môi trường QA, không dùng số của người khác. BHYT có thể để trống cho ca không có BHYT; dị ứng nhập rõ Không ghi nhận hoặc theo form.

Mỗi Patient ghi lại: email, mã Patient, ngày test, VisitId, số sảnh, số phòng, phòng/bác sĩ, bước đang đứng. Không ghi mật khẩu/OTP vào bảng kết quả.

### 13.2. Kiểm môi trường trước khi phát vé

1. Rebuild/restart API và web cùng phiên bản; kiểm migration tới 179225 nếu dùng bản gộp LABORATORY.
2. Admin → Khoa/Phòng: chọn phòng CONSULTATION hoạt động, không lưu trữ, ghi mã là C1. Không mặc định P.102 đang mở. R2 chọn một phòng LABORATORY hoạt động, gọi L1; R3 thêm L2. Siêu âm/X-quang hiện cũng có loại LABORATORY nhưng vẫn giữ tên dịch vụ.
3. Admin → Lịch trực: phân bác sĩ D1 vào C1 đúng ngày/ca, kiểm quota còn chỗ và thời lượng mỗi lượt. Ghi thời lượng từ lịch đang dùng, không lấy thời gian trung bình của danh mục làm số liệu thay thế.
4. Với quản lý ca quầy bật: phân Reception R1 vào Q1 đúng ca, bật nhận gọi. Nếu muốn kiểm hai quầy, dùng Reception R2/Q2 thực sự có ca và nhận gọi. Không chỉ thay con số cấu hình rồi giả định có hai quầy làm việc.
5. Admin → Quy tắc sàng lọc: chuẩn bị một triệu chứng thử nghiệm trỏ C1, không cờ đỏ, ví dụ mã SYM_E2E_ROUTINE với tên tiếng Việt “Triệu chứng kiểm thử luồng thường”. Không lấy rule trỏ phòng xét nghiệm làm gợi ý khám ban đầu. Có thể chọn thủ công C1 kèm lý do nếu chưa có rule phù hợp, nhưng ghi rõ đây là nhánh manual.
6. Test trong ngày/khung giờ đang được cấu hình; không dùng lượt hôm trước hoặc sửa giờ máy. Ghi lại người đang chờ sẵn, vì họ ảnh hưởng thứ tự và ETA. Không xóa queue thật để làm đẹp kết quả.
7. Mở một Patient và một nhân viên trước để kiểm không bị mất phiên/401/403, API không lỗi 404 do bản chạy cũ.

Cấu hình local đã đọc ngày 27/11: RECEPTION_ETA_ENABLED=true, RECEPTION_ETA_COUNTERS=2, RECEPTION_ETA_SERVICE_MINUTES=5, DOWNSTREAM_ETA_ENABLED=true, RECEPTION_DESK_SHIFTS_ENABLED=true. Đây là giá trị trong .env local lúc soạn, không chứng minh mọi server đang chạy đã nạp cấu hình đó. Nếu chưa khai riêng, cấu hình downstream mặc định 2 bàn Nurse và 7 phút/lượt. Không tự sửa .env để chạy test này.

## 14. R1-A — Đăng ký, khai hồ sơ và tạo hàng đợi nhiều người

### TC-REG-01 — Đăng ký Patient mới

Lặp cho P01–P08:

1. Mở Đăng ký, nhập tên, email nhận OTP, số điện thoại và mật khẩu đúng yêu cầu form.
2. Gửi đăng ký; chỉ bấm một lần, quan sát pending và thông báo.
3. Nhập OTP nhận được; đăng nhập/tiếp tục theo UI.
4. Kiểm tài khoản thuộc Patient, không thấy menu nhân viên.
5. Hoàn tất hồ sơ: ngày sinh, Nam/Nữ, CCCD giả duy nhất, số điện thoại, các trường bắt buộc. P04 chọn mang thai trong bước khai thông tin có hỗ trợ trường này; P02 không chọn.
6. Lưu rồi tải lại, đối chiếu dữ liệu. Patient đã có hồ sơ không bị ép khai lại phiếu ban đầu; thay đổi tại Hồ sơ cá nhân.

**Đạt:** dữ liệu bền vững, không tạo tài khoản lặp khi bấm lại; chưa có Visit chỉ vì đăng ký; hồ sơ chưa hợp lệ không được đi tiếp lấy số.

**Nhánh lỗi:** thử OTP sai một lần, sửa đúng rồi tiếp tục; thử email đã có, CCCD trùng ở một tài khoản khác. Không spam OTP hoặc cố tình chạm giới hạn khóa tài khoản trong lần chạy luồng chính. Nếu không nhận OTP, dừng ở bước đăng ký và ghi Blocked, không coi là lỗi queue.

### TC-HALL-01 — Lấy số trước khi hoàn tất triệu chứng

1. Cho P01, P02 lấy số trước, cách nhau vài giây. Mỗi người xác nhận có mặt tại viện theo UI rồi bấm Lấy số.
2. Tiếp tục P03, P04, rồi P05–P08. Ghi giờ bấm và số thực tế; không giả định số bắt đầu A-001.
3. P01 mở hai tab cùng tài khoản và thử lấy lại số. Có thể hiện số cũ hoặc thông báo đã có lượt; không được phát sinh thêm hai lượt đang hoạt động.
4. Tải lại Patient: vé/số vẫn còn, chưa có phòng bác sĩ trước phân phòng.
5. Reception mở Bàn tiếp nhận: thấy các Patient cùng ngày. P03/P04 được nhận diện ưu tiên; trong nhóm cùng ưu tiên xét FIFO. Không mặc định thứ tự P03/P04 nếu thao tác thực tế khác giờ.

**Đạt:** một VisitId xuyên suốt mỗi lượt, số sảnh riêng, không bị điều hướng sang yêu cầu chờ duyệt cũ. Ưu tiên tại sảnh hiện dùng từ 60 tuổi hoặc nữ đang mang thai; P03 khoảng 70 tuổi đủ kiểm nhánh này.

### TC-SYM-01 — Nháp, hoàn tất và chưa khai

- P01: nhập lý do “DỮ LIỆU TEST — khám thường”, chọn triệu chứng test → Lưu nháp → reload → đối chiếu. Giữ ở nháp khi Reception xác minh để kiểm không bị chặn.
- P02/P03/P04: hoàn tất tự khai theo tình huống test.
- P05: không khai hoặc chỉ nhập lý do, chưa hoàn tất.
- P08: chỉ khai triệu chứng test; việc nhiều CLS được Doctor chỉ định sau, Patient không tự chọn CLS ở bước này.
- P01: thử sửa chưa lưu rồi rời trang; hủy cảnh báo để ở lại, kiểm nội dung còn nguyên. Sau đó lưu chủ động.

**Đạt:** lưu triệu chứng không đổi số/VisitId; bản nháp còn sau reload; chọn Không có triệu chứng thì không đồng thời giữ danh sách triệu chứng. Chưa hoàn tất vẫn có vé và được Reception tiếp nhận.

## 15. R1-B — Reception và ETA chờ xác minh

### TC-ETA-HALL-01 — Quan sát trước khi gọi

1. Chưa gọi ai, mở Trang chủ P01/P02/P05 và chụp card việc cần làm lúc này.
2. Ghi câu ETA, giờ dự kiến HH:mm, số sảnh và thời điểm chụp.
3. Kiểm Reception đang có quầy nhận gọi theo ca. Nếu chỉ Q1 mở, không dùng kỳ vọng của hai quầy.
4. Gọi người tiếp theo theo ưu tiên thực tế; ở Patient tương ứng kiểm thông báo chuông/số được gọi.
5. Xác minh xong một người rồi kiểm Patient còn chờ. Chờ khoảng 15–30 giây để chu kỳ tính lại/polling cập nhật; không yêu cầu mọi tab đổi cùng mili giây.

**Hiển thị có thể đúng:** “Khoảng N phút đến lượt xác minh · Dự kiến HH:mm”, “Sắp đến lượt xác minh”, hoặc “Đang cập nhật thời gian chờ”. Khi vé đã CALLED, không tiếp tục coi ETA của vé ACTIVE là trạng thái hiện tại.

### TC-REC-01 — Gọi, đối soát, bàn giao

Với mỗi Patient chính P01/P02/P03/P04/P05/P08, theo thứ tự gọi hợp lệ:

1. Reception bấm Gọi số tiếp theo hoặc gọi đích danh nếu nghiệp vụ cho phép. Đối chiếu Patient nhận đúng số, không gọi nhầm người.
2. Mở phiếu tiếp nhận; kiểm tên/CCCD/ngày sinh/BHYT đúng snapshot.
3. Tick đã đối chiếu CCCD. BHYT trống hợp lệ với ca không BHYT.
4. Xác nhận tiếp nhận, thử double-click để kiểm chỉ xử lý một lần. Khi pending không đóng popup bằng X/Escape hoặc sửa trường.
5. Sau thành công: phiếu đóng, người bệnh rời queue Reception; Nurse thấy cùng VisitId, số sảnh, tên và trạng thái chờ sàng lọc. Patient thấy bước mới.
6. Kiểm P01/P05 chưa hoàn tất triệu chứng vẫn bàn giao được.

**Trạng thái:** HALL_WAITING → xác minh → TRIAGE_PENDING. RECEPTION_VERIFIED là mốc trung gian, không nhất thiết hiện thành một màn hình riêng. Vé sảnh hoàn tất, không tạo Visit mới.

### TC-REC-02 — Tạm hoãn và từ chối, dùng Patient riêng

- P06: gọi rồi Thiếu giấy tờ/Tạm hoãn, nhập lý do nếu UI yêu cầu. Không để P06 làm nghẽn việc gọi người sau. Khi bổ sung, dùng thao tác khôi phục/gọi lại mà UI cho phép; ghi rõ số và vị trí sau xử lý. Nhánh quá số lần gọi/cấp lại phải kiểm riêng, không đồng nhất với từ chối.
- P07: gọi, mở phiếu → Từ chối. Thử để trống lý do phải bị chặn, nhập “DỮ LIỆU TEST — thông tin không khớp” rồi xác nhận. Kiểm CANCELLED và tra cứu được lịch sử; Nurse không nhận lượt này. Không dùng cấp lại vé để hồi sinh lượt đã bị từ chối.
- Dùng Tra cứu hồ sơ chọn đúng ngày để thấy vé/lượt và lịch sử, thay vì kết luận dữ liệu bị mất vì đã rời queue.

## 16. R1-C — Nurse, ETA sàng lọc và bàn giao phòng khám

### TC-ETA-TRIAGE-01 — Xác nhận có mặt và chờ

1. Sau Reception xác minh, Patient vào Trang chủ. Nếu có “Tôi đã đến khu sàng lọc”, bấm khi thực sự bước vào kịch bản trạm; không giả định ETA đã tính trước xác nhận.
2. Sau xác nhận, kiểm ETA đổi sang “... đến lượt sàng lọc”. Nếu đã được nhân viên xác nhận có mặt thì có thể không còn nút này.
3. Giữ ít nhất 3 Patient đã đến khu sàng lọc để quan sát hàng chờ; xem nhóm ưu tiên và giờ xác nhận đến trạm.
4. Nurse bắt đầu một ca; Patient tương ứng thấy Đang sàng lọc và bản tự khai khóa. Patient khác vẫn chờ/ETA, không hiện đang được phục vụ nhầm.

### TC-NURSE-01 — Hoàn tất sàng lọc

1. Mở đúng Patient hôm nay → xác nhận hiện diện/Bắt đầu sàng lọc nếu cần.
2. Xem bản tự khai gốc, đối chiếu cùng Patient; P05 chưa khai thì Nurse nhập hỗ trợ. Không sửa đè bản Patient gốc.
3. Nhập triệu chứng đã xác minh và lý do test; lưu bổ sung để xem gợi ý. Gợi ý thường phải là CONSULTATION, không phải LABORATORY. Không có rule thì manual có lý do.
4. Nhập số liệu giả: tâm thu 120, tâm trương 80, mạch 75, nhiệt độ 37, SpO2 98, nhịp thở 16. Đây là fixture QA, không dùng đánh giá sức khỏe thật.
5. Thử bỏ một giá trị trước lưu/hoàn tất: phải chặn phân phòng, không tạo vé. Nhập lại đầy đủ rồi lưu.
6. Xem popup xác nhận: số đo phải trùng dữ liệu vừa lưu. Chọn C1 đúng bác sĩ/lịch/quota; nếu chọn khác gợi ý, ghi lý do.
7. Xác nhận một lần, thử bấm lặp có kiểm soát. Khi lỗi, ghi thông báo và kiểm ca vẫn chờ phân phòng, chưa báo bàn giao thành công. Sửa điều kiện hợp lệ rồi retry.
8. Sau thành công: ghi số CL-...; Nurse không còn ca trong queue TRIAGE_PENDING; Doctor tại C1 thấy ca, Patient thấy đúng phòng và số. Số sảnh vẫn là lịch sử tiếp nhận, không lấy số CL của Patient khác.

### TC-ETA-CLINIC-01 — Chờ khám theo phòng

1. Patient bấm “Tôi đã đến phòng khám” nếu được yêu cầu. Trước khi đến, hệ thống có thể chỉ hướng dẫn di chuyển, chưa đưa ETA chờ khám.
2. Cho ít nhất 3 Patient đến cùng C1; xác nhận theo thứ tự có ghi giờ.
3. Doctor chưa gọi: ghi ETA từng người. Người chưa xác nhận đến không được giả định đã xếp ở vị trí ready giống người đã đến.
4. Doctor gọi/nhận một ca; kiểm ETA các ca còn lại theo ca bác sĩ và thời lượng slot. Patient được gọi phải ưu tiên hiển thị đến lượt, không tiếp tục chỉ hiện câu chờ cũ.
5. Nếu Doctor làm lâu hơn thời lượng dự kiến, quan sát chuyển “Đang cập nhật thời gian chờ”; không coi đó là 0 phút hoặc khẳng định đến lượt ngay.

**Trạng thái bàn giao:** TRIAGE_PENDING → CLINIC_WAITING, cùng VisitId. Ca hôm trước không được xuất hiện trong queue Nurse hôm nay chỉ vì chưa xử lý; xem lịch sử để audit.

## 17. R1-D — Doctor kết luận và Patient xem hồ sơ

Dùng P01 cho ca cơ bản không CLS; giữ P02 cho R2 và P08 cho R3.

1. Doctor D1 mở đúng C1/ca, chọn P01 khi đến lượt hợp lệ → Gọi → đối chiếu thông báo Patient.
2. Bấm nhận/bắt đầu khám; trạng thái IN_EXAMINATION. Không nhận đồng thời hai ca đang khám trong cùng phòng.
3. Kiểm lý do, bản Nurse và sinh hiệu đúng Patient. Nhập ghi chú TEST; thử đổi Patient khi chưa lưu rồi chọn ở lại để kiểm giữ nháp.
4. Mở kết luận, thử bỏ trường bắt buộc: phải báo lỗi, chưa COMPLETED.
5. Nhập kết luận có nhãn TEST, mã ICD hợp lệ theo form, lời dặn test; ca cơ bản không kê thuốc cũng không tạo CLS.
6. Kiểm popup đúng Patient/Visit rồi xác nhận hoàn tất. Thử bấm lặp: không có hai kết luận/đơn, không kết luận lại lượt hoàn tất.
7. Patient → Hồ sơ/Lượt khám → đúng Visit: kiểm trạng thái hoàn tất, kết luận/lời dặn; reload vẫn còn. Thử Patient khác mở URL hồ sơ đó: bị từ chối, không lộ dữ liệu.
8. Doctor không còn coi ca này là ca đang khám; Reception/Nurse tra cứu lịch sử vẫn thấy đúng các mốc đã xử lý.

**Chuỗi R1:** HALL_WAITING → TRIAGE_PENDING → CLINIC_WAITING → CLINIC_CALLED → IN_EXAMINATION → COMPLETED. Không yêu cầu mọi mốc trung gian xuất hiện đủ lâu trên Patient vì polling có thể nhìn thấy trạng thái sau cùng.

## 18. Cách đối chiếu ETA và các tình huống lỗi

### 18.1. ETA đo điều gì?

ETA là thời gian dự kiến tới lúc bắt đầu được phục vụ ở chặng hiện tại, không phải tổng thời gian còn lại tới lúc ra viện. Mỗi chặng có queue và công suất khác nhau; chuyển chặng phải đọc ETA mới, không cộng các con số trước đó thành cam kết.

| Chặng     | Căn cứ hiện tại                                                                                   | Điều kiện để có số                                                     |
| --------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Reception | Vé sảnh ACTIVE, ưu tiên/FIFO, quầy khả dụng, ca nhận gọi, thời gian phục vụ cấu hình và ca đã gọi | ETA bật; có dự báo; còn khung giờ và đủ dữ liệu quầy                   |
| Nurse     | Patient đã đến trạm, ưu tiên/thời điểm đến, số bàn và phút sàng lọc cấu hình, các ca đang xử lý   | Downstream ETA bật; đúng ngày/khung giờ; có dữ liệu ready và công suất |
| Doctor    | Đúng phòng/ca/bác sĩ hoạt động, vé phòng ACTIVE, đã đến phòng, người chờ trước và slotDurationMin | Có lịch hợp lệ, phòng/bác sĩ khả dụng và đủ dữ liệu thời gian          |

Lab chưa có một ETA Patient tương đương ba chặng trên được xác minh trong kịch bản này; không ghi nhận thiếu ETA CLS là lỗi nếu chưa có yêu cầu/triển khai tương ứng.

### 18.2. Ví dụ số học để sanity-check

Chỉ áp dụng khi queue sạch, mọi người cùng mức ưu tiên, tất cả đã sẵn sàng, không có ca đang xử lý, không vướng cuối ca:

- Hai quầy trống, 5 phút/lượt, 6 người: thời điểm bắt đầu tương đối xấp xỉ 0, 0, 5, 5, 10, 10 phút.
- Một quầy trống, 5 phút/lượt: xấp xỉ 0, 5, 10, 15 phút.
- Hai bàn Nurse trống, 7 phút/lượt: xấp xỉ 0, 0, 7, 7 phút.
- Một bác sĩ, slot 15 phút: xấp xỉ 0, 15, 30 phút.

UI có thể hiện “Sắp đến lượt” cho mốc 0; không yêu cầu chữ “0 phút”. Đây là ví dụ tính tay, không phải dữ liệu đảm bảo của lần test thực tế. Khi quản lý ca quầy bật, số quầy được phân công/đang nhận gọi mới quyết định công suất Reception, không nhất thiết bằng RECEPTION_ETA_COUNTERS=2.

ETA sảnh lưu theo phiên bản forecast, chỉ cập nhật khi thay đổi đáng kể (ngưỡng 2 phút trong code hiện tại) hoặc chuyển giữa có/không có dự báo. Câu “Khoảng N phút” dùng chênh lệch estimatedStartAt với calculatedAt của forecast, chưa phải bộ đếm giảm mỗi giây theo đồng hồ hiện tại. Nếu số phút đứng yên nhưng forecast không đổi, ghi là đặc điểm UX hiện tại để đối chiếu, không tự kết luận queue hỏng. Ghi cả giờ dự kiến và giờ chụp.

### 18.3. Các ca ETA bắt buộc

| Mã     | Thao tác                                | Kết quả cần quan sát                                                                           |
| ------ | --------------------------------------- | ---------------------------------------------------------------------------------------------- |
| ETA-01 | Tạo thêm Patient thường phía sau        | Người mới vào queue đúng vị trí; không được gán ETA của Patient khác                           |
| ETA-02 | P03/P04 lấy số sau người thường         | Ưu tiên sảnh có thể làm ETA người thường tăng; không áp kỳ vọng FIFO tuyệt đối                 |
| ETA-03 | Quầy xử lý xong người trước             | Dự báo tính lại theo khả dụng thực tế; ghi phiên/thời điểm mới nếu có                          |
| ETA-04 | Patient chưa xác nhận đến Nurse/Doctor  | Có hướng dẫn xác nhận đến; không giả định đã sẵn sàng                                          |
| ETA-05 | Patient xác nhận đến                    | Cùng Visit/số, xuất hiện ready; ETA chặng tương ứng                                            |
| ETA-06 | Người đang xử lý quá thời lượng dự kiến | Có thể Đang cập nhật, không hiển thị số âm hoặc hứa giờ không đủ căn cứ                        |
| ETA-07 | Cuối ca/thiếu lịch/quầy không nhận gọi  | Không bịa ETA; ghi Blocked/không đủ dữ liệu và nguyên nhân                                     |
| ETA-08 | Mất mạng/reload                         | Phân biệt lỗi tải với ETA thực sự bằng 0; retry khôi phục đúng lượt                            |
| ETA-09 | Tạm hoãn/cấp lại                        | Dự báo dựa queue hợp lệ mới; không giữ vị trí ưu tiên cũ nếu đã cấp lại cuối hàng theo quy tắc |

### 18.4. Kiểm lỗi và thử lại có kiểm soát

Ưu tiên DevTools Network request blocking cho đúng endpoint thay vì tắt toàn mạng: block request trước khi bấm lưu để biết nó chưa đến server, kiểm thông báo/nháp, unblocking rồi retry. Dùng Slow 3G/latency để kiểm pending/double-click. Chỉ dùng dữ liệu QA.

Nếu request đã tới server rồi mới mất phản hồi, đừng kết luận thao tác chưa được lưu hoặc retry mù: kiểm current Visit/hồ sơ/queue ở actor kế tiếp trước; ghi nhận đây là kết quả chưa xác định phía client. Ví dụ xác minh có thể đã bàn giao dù popup báo lỗi kết nối.

Các endpoint có thể nhận diện trong Network của web: /api/clinical/visits/hall-ticket, /api/clinical/visits/me/current, /api/clinical/visits/<VisitId>/symptoms, /api/clinical/visits/<VisitId>/verify, /api/clinical/visits/<VisitId>/intake, /api/clinical/visits/<VisitId>/assign-clinic, /api/clinical/visits/<VisitId>/conclusion. Đường dẫn server API tương ứng dùng /api/visits/...; không sửa/xóa request dữ liệu thật.

## 19. R2/R3 sau khi R1 đạt

- **R2 dùng P02:** sau IN_EXAMINATION, Doctor chỉ định đúng L1 đang hoạt động → PARACLINICAL_PENDING → Lab thấy đúng Visit/Step → nhập dữ liệu kết quả TEST → xác nhận trả → RE_EXAM_CALLING → Doctor nhận khám lại → IN_EXAMINATION → kết luận COMPLETED → Patient xem hồ sơ. Thực hiện chi tiết EA-04, EA-05, EA-06 ở phía trên. Chưa trả kết quả thì không báo hoàn tất; kết quả đã trả không được sửa như bản nháp.
- **R3 dùng P08:** chỉ định L1/L2 theo phụ thuộc thực tế, làm EA-07; trả một bước chưa được nhận là đã đủ mọi CLS. Kiểm lỗi bước sau chưa đủ prerequisite, trả kết quả lặp, phòng dừng/lưu trữ, hai tác nhân thao tác cùng lúc. Chuyển phòng và giữ bác sĩ cũ 30 phút là tiêu chí cần đối chiếu riêng với code; không đánh dấu Pass chỉ vì có nút chuyển hoặc có ETA.
- Không dùng P07 đã từ chối hoặc P06 tạm hoãn làm ca chuẩn R2/R3; giữ từng Patient đúng mục đích để dễ truy vết.

## 20. Phiếu kết quả nhiều Patient

| Patient | VisitId | Số sảnh | Reception xong | Nurse xong | Phòng/số CL | Doctor nhận | Kết luận | Patient xem hồ sơ | Kết quả |
| ------- | ------- | ------- | -------------- | ---------- | ----------- | ----------- | -------- | ----------------- | ------- |
| P01     |         |         |                |            |             |             |          |                   |         |
| P02     |         |         |                |            |             |             |          |                   |         |
| P03     |         |         |                |            |             |             |          |                   |         |
| P04     |         |         |                |            |             |             |          |                   |         |
| P05     |         |         |                |            |             |             |          |                   |         |
| P06     |         |         |                |            |             |             |          |                   |         |
| P07     |         |         |                |            |             |             |          |                   |         |
| P08     |         |         |                |            |             |             |          |                   |         |

| Giờ chụp | Patient/Visit | Chặng | Số người/quầy đang phục vụ | ETA hiển thị | Giờ dự kiến | calculatedAt nếu xem Network | Nhận xét |
| -------- | ------------- | ----- | -------------------------- | ------------ | ----------- | ---------------------------- | -------- |
|          |               |       |                            |              |             |                              |          |

Với mỗi lỗi gửi: actor, mã Patient/Visit/Step, URL, thao tác trước lỗi, mong đợi/thực tế, HTTP status/message đã che dữ liệu nhạy cảm, ảnh trước/sau và liệu DB/actor kế tiếp đã chuyển bước hay chưa. Đánh dấu Pass/Fail/Blocked/Chưa chạy riêng từng ca; không dùng một ca R1 đạt để kết luận toàn hệ thống đạt.
