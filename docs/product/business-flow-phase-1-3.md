# Business Flow — Hoàn thiện Phase 1–3 TLCN

Phiên bản 1.0 | Ngày 2026-11-24

Trạng thái: Quy tắc nghiệp vụ đã được người dùng xác nhận trong hội thoại. Mã nguồn đã cập nhật; migration đã kiểm trên DB thử và áp dụng DB dev local. Bộ kiểm thử API và một hành trình giao diện đã đạt; danh sách AC dưới đây phân biệt phần đã kiểm và phần cần mở rộng.

## Mục lục

- [Phạm vi](#1-phạm-vi)
- [Vai trò](#2-vai-trò)
- [Các luồng](#3-các-luồng)
- [Quy tắc](#4-quy-tắc)
- [Nghiệm thu](#5-nghiệm-thu)
- [Roadmap và trạng thái](#6-roadmap-và-trạng-thái)

## 1. Phạm vi

| Mã         | Phạm vi                                                                       | Trạng thái                              |
| ---------- | ----------------------------------------------------------------------------- | --------------------------------------- |
| PV-P123-01 | Hồ sơ cá nhân lần đầu, lấy số trước rồi tự khai triệu chứng theo lượt         | Đã chốt                                 |
| PV-P123-02 | Tiếp nhận, thiếu giấy tờ tạm thời, xác minh/từ chối, bàn giao                 | Đã chốt                                 |
| PV-P123-03 | Sàng lọc, hỗ trợ khai, recommendation có căn cứ, phân phòng có lý do          | Đã chốt                                 |
| PV-P123-04 | Chuyển phòng tiết kiệm trên 30 phút, CLS nhiều bước, khám lại, gia hạn bác sĩ | Đã chốt nghiệp vụ, triển khai phase sau |

Nguồn tiếp nhận chuẩn duy nhất là người bệnh lấy số tại viện. Ngừng đường yêu cầu chờ duyệt và check-in lịch hẹn. Không xóa dữ liệu lịch sử hoặc bảng cũ chỉ để vô hiệu hóa đường thao tác.

Bản này bổ sung/điều chỉnh BF-02, BF-04, BF-06, BF-07 trong bộ Business Flow hiện có; BF-03 và BF-05 không còn là cửa vào cho lượt mới. Các mã cũ được giữ để truy vết. Thứ tự **lấy số → khai triệu chứng** thay thế quy tắc khai và khóa ngay khi cấp số trong tài liệu trước ngày 24/11.

## 2. Vai trò

| Vai trò    | Được làm                                                                           | Giới hạn                                                                    |
| ---------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Patient    | Hoàn tất hồ sơ, lấy số, tự khai/lưu nháp theo lượt, sửa trước khi bắt đầu sàng lọc | Chỉ bản khai của mình; không sửa sau khi Điều dưỡng bắt đầu                 |
| Lễ tân     | Gọi số, đối soát CCCD, cập nhật BHYT nếu có, tạm hoãn, từ chối có lý do, bàn giao  | Không yêu cầu hoàn tất triệu chứng mới được xác minh; không chẩn đoán       |
| Điều dưỡng | Bắt đầu sàng lọc, xem bản gốc, bổ sung riêng, xem recommendation và xác nhận phòng | Không ghi đè bản Patient; chọn khác gợi ý hoặc chọn thủ công phải có lý do  |
| Hệ thống   | Lưu bản khai, kiểm tra phiên bản/quyền/trạng thái, gợi ý theo rule, ghi lịch sử    | Không coi gợi ý là chẩn đoán; không tự chọn phòng mặc định khi thiếu căn cứ |

## 3. Các luồng

### BF-02 / BF-04 — Hồ sơ, cấp số và bản tự khai

Mục đích: Patient có số chờ trước, sau đó hoàn tất thông tin triệu chứng phục vụ sàng lọc.

Điều kiện trước: đăng nhập Patient; hồ sơ đủ trường bắt buộc; đã có mặt tại viện. BHYT tùy chọn. Người đã có hồ sơ chỉ bổ sung phần thiếu hoặc sửa tại Hồ sơ cá nhân.

| Bước | Ai          | Hành động                                                                        | Phản hồi                                                             |
| ---- | ----------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 1    | Patient mới | Hoàn tất thông tin cá nhân                                                       | Hiển thị phần thiếu; lưu hồ sơ                                       |
| 2    | Patient     | Xác nhận đã có mặt và lấy số                                                     | Tạo lượt, trả số sảnh; không chờ khai triệu chứng                    |
| 3    | Patient     | Khai lý do khám, triệu chứng, diễn biến; hoặc chọn không có triệu chứng hiện tại | Lưu nháp được dù chưa đủ; hoàn tất phải có lý do và lựa chọn phù hợp |
| 4    | Patient     | Tiếp tục/sửa bản đã lưu                                                          | Cập nhật đúng lượt và phiên bản; số chờ không đổi                    |
| 5    | Điều dưỡng  | Bắt đầu sàng lọc                                                                 | Khóa quyền sửa Patient; giữ bản gốc và thời điểm bắt đầu             |

Kết quả: một bản tự khai gắn với một lượt; bản chưa hoàn tất vẫn được bàn giao cho Điều dưỡng hỗ trợ. Lỗi lưu không tạo số mới. Một lượt mới có bản khai riêng, không tự sao chép triệu chứng từ lượt cũ.

| Nhánh       | Điều kiện                            | Xử lý                                                                  |
| ----------- | ------------------------------------ | ---------------------------------------------------------------------- |
| BF-04-E-P01 | Hai tab lưu cùng phiên bản           | Một bản được chấp nhận; bản còn lại báo xung đột, không ghi đè im lặng |
| BF-04-E-P02 | Patient lưu sau khi bắt đầu sàng lọc | Từ chối sửa, hướng dẫn trao đổi với Điều dưỡng                         |
| BF-04-E-P03 | Người tái khám không có triệu chứng  | Vẫn khai lý do đến khám; chọn không có triệu chứng hiện tại            |
| BF-04-E-P04 | Thiếu dữ liệu hoặc lỗi danh mục      | Cho lưu nháp / thử lại; không làm mất số                               |

```mermaid
flowchart LR
  A[Đăng nhập] --> B{Hồ sơ đủ?}
  B -- Không --> C[Bổ sung hồ sơ]
  C --> D[Lấy số tại viện]
  B -- Có --> D
  D --> E[Khai triệu chứng theo lượt]
  E --> F{Điều dưỡng đã bắt đầu?}
  F -- Chưa --> G[Lưu nháp hoặc sửa]
  G --> E
  F -- Rồi --> H[Patient chỉ xem; Điều dưỡng bổ sung]
```

Quy tắc BR-P123-01–05; nghiệm thu AC-P123-01–06.

### BF-06 — Tiếp nhận và đối soát

Điều kiện trước: lượt đang chờ sảnh, vé đã được gọi tới quầy phù hợp.

| Bước | Ai     | Hành động                                                | Kết quả                                                 |
| ---- | ------ | -------------------------------------------------------- | ------------------------------------------------------- |
| 1    | Lễ tân | Gọi số tiếp hoặc số cụ thể                               | Ghi lần gọi và lời mời                                  |
| 2    | Lễ tân | Bắt đầu đối soát                                         | Ghi mốc phục vụ; giữ đúng bệnh nhân                     |
| 3    | Lễ tân | Đối chiếu CCCD và thông tin hành chính; BHYT nếu bổ sung | Không phụ thuộc bản triệu chứng đã hoàn tất hay chưa    |
| 4    | Lễ tân | Xác nhận hợp lệ                                          | Ghi người xác minh; hoàn tất vé sảnh; bàn giao sàng lọc |

Ngoại lệ thiếu giấy tờ có thể bổ sung trong buổi: tạm hoãn có lý do, giải phóng quầy, giữ lượt và lịch sử. Khi quay lại dùng quy tắc khôi phục/cấp lại đang áp dụng. Từ chối vì thông tin không hợp lệ: có lý do, hủy lượt và vô hiệu vé. Không dùng cấp lại vé để phục hồi lượt đã bị từ chối.

```mermaid
flowchart LR
  A[Đã gọi tới quầy] --> B[Đối soát]
  B --> C{Kết quả}
  C -- Hợp lệ --> D[Bàn giao Điều dưỡng]
  C -- Cần bổ sung giấy tờ --> E[Tạm hoãn có lý do]
  E --> F[Quay lại: khôi phục hoặc cấp lại]
  C -- Không hợp lệ --> G[Từ chối có lý do và hủy lượt]
```

Thông báo và lịch sử giữ nguyên quy tắc gọi, tạm hoãn, cấp lại; không tuyên bố đã có loa vật lý. Quy tắc BR-P123-06–08; nghiệm thu AC-P123-07–10.

### BF-07 — Sàng lọc, recommendation và phân phòng

Điều kiện trước: đã được Lễ tân xác minh. Khi bật workflow hàng đợi sẵn sàng, người bệnh phải xác nhận đến trạm và tới lượt theo công suất.

| Bước | Ai         | Hành động                                             | Phản hồi                                                                         |
| ---- | ---------- | ----------------------------------------------------- | -------------------------------------------------------------------------------- |
| 1    | Điều dưỡng | Mở đúng hồ sơ, bắt đầu sàng lọc                       | Khóa bản tự khai Patient; tải bản gốc mới nhất                                   |
| 2    | Điều dưỡng | Xem bản gốc và hỗ trợ bổ sung trong phần riêng        | Lưu người ghi, thời điểm và phiên bản                                            |
| 3    | Điều dưỡng | Lưu bổ sung để xem recommendation                     | Gợi ý phòng, căn cứ triệu chứng/rule; hoặc chưa đủ căn cứ                        |
| 4    | Điều dưỡng | Hoàn tất intake, gồm sinh hiệu thực tế                | Kiểm tra lý do khám và triệu chứng/không có triệu chứng; tính lại recommendation |
| 5    | Điều dưỡng | Chọn phòng và nhập lý do nếu khác gợi ý/chọn thủ công | Kiểm tra lại gợi ý từ bản đã lưu, trạng thái, phòng hoạt động, lịch và quota     |
| 6    | Hệ thống   | Xác nhận bàn giao thành công                          | Cấp số phòng và thông báo; giữ nguyên người Lễ tân đã xác minh                   |

Không đủ căn cứ: hiển thị đúng trạng thái, không tự suy phòng Nội tổng quát. Điều dưỡng có thể bổ sung hoặc chọn thủ công với lý do. Thay dữ liệu làm gợi ý cũ hết hiệu lực. Ca mẫu không được coi là recommendation thực.

```mermaid
flowchart LR
  A[Bắt đầu sàng lọc] --> B[Khóa Patient và xem bản gốc]
  B --> C[Điều dưỡng bổ sung riêng]
  C --> D[Tính recommendation]
  D --> E{Đủ căn cứ?}
  E -- Có --> F[Xem gợi ý và lý do]
  E -- Chưa --> G[Bổ sung hoặc chọn thủ công]
  F --> H[Xác nhận phòng]
  G --> H
  H --> I{Khác gợi ý hoặc thủ công?}
  I -- Có --> J[Bắt buộc lý do]
  I -- Không --> K[Kiểm phòng / lịch / quota]
  J --> K
  K --> L[Cấp số phòng và bàn giao]
```

Nhánh phòng hết suất, không hoạt động, thiếu lịch hoặc trạng thái vừa thay đổi: không bàn giao, giữ phiếu và hiển thị lỗi để chọn lại. Không triển khai thêm STAT trong Phase 1–3; nhánh cảnh báo nguy cơ đã có được giữ để hồi quy.

Quy tắc BR-P123-09–13; nghiệm thu AC-P123-11–17.

## 4. Quy tắc

| Mã         | Quy tắc                                                                        |
| ---------- | ------------------------------------------------------------------------------ |
| BR-P123-01 | Nhập hồ sơ cá nhân lần đầu; lần sau dùng lại và sửa ở Hồ sơ cá nhân            |
| BR-P123-02 | Lấy số trước, khai triệu chứng sau; không tạo yêu cầu chờ duyệt                |
| BR-P123-03 | Mỗi lượt một bản tự khai; cho lưu nháp và sửa đến lúc bắt đầu sàng lọc         |
| BR-P123-04 | Chưa khai xong không chặn gọi số hoặc xác minh hành chính                      |
| BR-P123-05 | Khóa Patient bằng điều kiện backend và giao dịch; không chỉ khóa nút UI        |
| BR-P123-06 | BHYT tùy chọn; giấy tờ cần bổ sung tạm thời có thể tạm hoãn                    |
| BR-P123-07 | Từ chối tiếp nhận phải có lý do; không đi vòng qua xác minh thất bại           |
| BR-P123-08 | Giữ danh tính Lễ tân; người sàng lọc/phân phòng được ghi riêng                 |
| BR-P123-09 | Điều dưỡng hỗ trợ khai trước khi hoàn tất sàng lọc, không ghi đè bản gốc       |
| BR-P123-10 | Recommendation có căn cứ; không đủ dữ liệu hiển thị chưa đủ căn cứ             |
| BR-P123-11 | Chọn khác gợi ý hoặc thủ công phải có lý do; backend tính lại căn cứ           |
| BR-P123-12 | Phân phòng kiểm hoạt động, loại phòng, lịch trực và giới hạn tiếp nhận         |
| BR-P123-13 | Lưu phiên bản, tác nhân và lịch sử; phản hồi cũ không thay bệnh nhân đang chọn |

## 5. Nghiệm thu

| Mã         | Cho / Khi / Thì                                                           | Bằng chứng hiện có / còn thiếu                                                       |
| ---------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| AC-P123-01 | Patient mới thiếu hồ sơ / lấy số / được hướng bổ sung                     | Đã sửa UI; còn kiểm trình duyệt                                                      |
| AC-P123-02 | Đã có hồ sơ / lấy số / không yêu cầu nhập lại                             | Đã sửa UI; còn kiểm trình duyệt                                                      |
| AC-P123-03 | Đã có số / lưu nháp / giữ nguyên Visit và số                              | Test service bản khai; cần E2E thật                                                  |
| AC-P123-04 | Hai phiên cùng revision / cùng lưu / không ghi đè                         | Unit và PostgreSQL E2E lưu cạnh tranh đạt                                            |
| AC-P123-05 | Bắt đầu sàng lọc / Patient lưu / bị từ chối                               | Unit, PostgreSQL API và browser Patient–Nurse đạt                                    |
| AC-P123-06 | Patient khác / đọc-sửa / bị chặn                                          | Unit và HTTP ownership với JWT đạt                                                   |
| AC-P123-07 | Bản khai chưa xong / xác minh hợp lệ / vẫn bàn giao                       | PostgreSQL E2E xác minh khi chưa khai hoàn tất đạt                                   |
| AC-P123-08 | Thiếu giấy tờ tạm thời / pause / giữ lượt, có lý do                       | UI tái dùng pause; API E2E pause/recall/verify đạt                                   |
| AC-P123-09 | verify(false) không có lý do / gửi / bị chặn                              | Backend regression test đạt                                                          |
| AC-P123-10 | Lễ tân xác minh / Nurse intake và assign / receptionistId giữ nguyên      | Backend regression test đạt                                                          |
| AC-P123-11 | Không có triệu chứng hiện tại / có lý do khám / hoàn tất được             | Unit và browser hoàn tất bản không triệu chứng đạt                                   |
| AC-P123-12 | Nurse bổ sung / lưu / bản Patient không đổi                               | Unit service đạt                                                                     |
| AC-P123-13 | Không có rule phù hợp / recommendation / không tạo fallback               | Unit/controller test đạt                                                             |
| AC-P123-14 | Rule phù hợp / recommendation / có evidence và phòng                      | Unit helper đạt                                                                      |
| AC-P123-15 | Chọn thủ công thiếu lý do / assign / bị chặn                              | Backend regression + test HTTP client đạt                                            |
| AC-P123-16 | Phòng không hoạt động, không lịch hoặc hết suất / assign / không bàn giao | E2E thiếu lịch, quota có CALLED và hai Nurse tranh suất cuối đạt; còn mở rộng UI lỗi |
| AC-P123-17 | Tải lại / xem intake và nguồn bản khai / dữ liệu lưu theo lượt            | Migration dev đã áp dụng; JSON theo lượt được API/DB và UI đọc lại                   |

Không dùng kết quả unit test để tuyên bố đã nghiệm thu transaction PostgreSQL hoặc giao diện trên trình duyệt thật.

## 6. Roadmap và trạng thái

| Mã           | Công việc / đầu ra                                                      | Luồng / AC         | Phụ thuộc | Trạng thái                                                             |
| ------------ | ----------------------------------------------------------------------- | ------------------ | --------- | ---------------------------------------------------------------------- |
| TASK-P123-01 | Đồng bộ quy tắc, ngừng cửa vào legacy                                   | BF-04/06; AC-07/09 | Không     | Code và tài liệu đã cập nhật                                           |
| TASK-P123-02 | Contract bản tự khai, quyền sửa, revision và migration                  | BF-04; AC-03–06    | 01        | Code và migration dev đã cập nhật                                      |
| TASK-P123-03 | UI Patient và lưu nháp sau lấy số                                       | BF-02/04; AC-01–06 | 02        | Contract test và browser lưu/khóa đạt; còn nghiệm thu các nhánh UI lỗi |
| TASK-P123-04 | Đối soát, tạm hoãn giấy tờ, giữ người xác minh                          | BF-06; AC-07–10    | 01        | Code, test hồi quy và E2E API đạt                                      |
| TASK-P123-05 | Nurse bổ sung riêng, khóa và recommendation thật                        | BF-07; AC-11–14/17 | 02        | Unit, DB/E2E và browser bản gốc/recommendation đạt                     |
| TASK-P123-06 | Phân phòng có lý do và kiểm lịch/quota                                  | BF-07; AC-15/16    | 05        | Unit và E2E DB lịch/quota/concurrency đạt; còn nghiệm thu UI lỗi       |
| TASK-P123-07 | Kiểm migration trên DB thử, áp dụng môi trường dev phù hợp              | AC-03–06/17        | 02        | Hoàn thành migration thử và dev local                                  |
| TASK-P123-08 | Chạy kịch bản xuyên Patient–Reception–Nurse trên trình duyệt, hai phiên | Tất cả AC          | 03–07     | API/DB và một kịch bản browser đạt; mở rộng các ca UI còn lại          |

Chủ trì: chưa phân công. AI đã hỗ trợ sửa code và kiểm thử. Không chốt ngày hoàn thành.

## 7. Lịch sử và phần để sau

2026-11-24: đã qua 310 unit backend, 62 frontend, 9 E2E PostgreSQL; browser kiểm Patient lưu/khóa và Nurse recommendation, mobile 390px không tràn.

2026-11-24: tổng hợp quyết định người dùng, thay thứ tự bản khai, thêm khóa bắt đầu sàng lọc, recommendation có căn cứ và lý do chọn khác; cập nhật code, unit test và contract test.

Phase 4 trở đi giữ các quyết định đã chốt trong hội thoại: xét ba người cuối nhóm thường đã có mặt, lợi ích trên 30 phút gồm di chuyển, Patient đồng ý và Nurse xác nhận; khám lại đủ kết quả + có mặt, luân phiên mới/cũ; gia hạn bác sĩ cũ 30 phút sau ca theo xác nhận, sau hạn phải bàn giao. Các phần đó chưa được triển khai trong lần này.

## 8. Đối chiếu quan hệ và thao tác nghiệp vụ — 2026-11-24

Trạng thái: mô tả hiện trạng từ code và các quyết định đã chốt; các khoảng lệch ở mục 9 chưa được coi là đã xử lý. Không sửa ứng dụng trong lần đối chiếu này.

### 8.1. Quan hệ thông tin

- Một Patient có hồ sơ cá nhân dùng lâu dài và nhiều lượt khám theo thời gian. Thay đổi hồ sơ không đồng nghĩa sửa bản tự khai của lượt cũ. Hiện trạng một số thông tin hành chính trên hồ sơ khám đọc qua hồ sơ Patient đang liên kết; chưa xác minh snapshot hành chính đầy đủ cho lịch sử.
- Lượt khám là đầu mối xuyên suốt tiếp nhận, sàng lọc, phân phòng, khám, chỉ định và kết luận. Đổi vé hoặc phân phòng không tạo lượt khám khác.
- Một lượt có lịch sử nhiều vé: vé sảnh và vé phòng, có thể có vé thay thế. Số sảnh dùng tại Reception, số phòng dùng tại phòng khám. Hoàn tất vé sảnh không có nghĩa hoàn tất lượt khám.
- Bản khai Patient thuộc từng lượt; có nháp, hoàn tất và phiên bản. Nurse ghi bản riêng, không ghi đè bản Patient. Recommendation ưu tiên bản Nurse khi đã có, nếu chưa có dùng bản Patient.
- Sinh hiệu do Nurse ghi; giữ riêng người sàng lọc và người Reception xác minh. Recommendation dựa trên mã triệu chứng/rule, không phải kết luận bác sĩ và không tự chuyển hàng đợi.
- Phân phòng liên kết lượt với phòng thực tế, cấp vé phòng và tạo thông báo. Lịch bác sĩ xác định khả năng tiếp nhận theo ngày/ca; bác sĩ nhận khám được ghi khi thực hiện nghiệp vụ tiếp theo.
- Hàng đợi Nurse hiện dựa trên lượt TRIAGE_PENDING và các mốc đến/bắt đầu sàng lọc, không cấp vé Nurse độc lập. Phòng khám có vé CLINIC.

### 8.2. Ma trận thao tác chính

| Thao tác               | Tác nhân, điều kiện                                                                          | Kết quả thành công                                                               | Khi chưa đủ điều kiện                                               |
| ---------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Hoàn tất hồ sơ         | Patient, lần đầu hoặc bổ sung thiếu                                                          | Lưu thông tin dùng chung; BHYT không bắt buộc                                    | Hiển thị trường thiếu/sai                                           |
| Lấy số tại viện        | Patient đủ hồ sơ, có mặt, trong giờ cấp số                                                   | Tạo lượt HALL_WAITING, vé sảnh ACTIVE; được khai triệu chứng                     | Không tạo lượt/vé dư khi retry hợp lệ                               |
| Lưu nháp triệu chứng   | Chủ lượt, Nurse chưa bắt đầu                                                                 | Cập nhật bản khai và revision; không đổi số                                      | Bản cũ/xung đột hoặc đã khóa: từ chối sửa                           |
| Hoàn tất tự khai       | Có lý do khám và triệu chứng hoặc không có triệu chứng                                       | Đánh dấu bản Patient hoàn tất; vẫn sửa được trước Nurse start                    | Không chặn Reception chỉ vì chưa hoàn tất                           |
| Gọi số                 | Reception, lượt chờ sảnh và quầy phù hợp                                                     | Vé CALLED; ghi lần gọi, thời điểm, thông báo                                     | Không chiếm quầy khác hoặc phục vụ lượt không còn hợp lệ            |
| Tạm hoãn               | Reception, có lý do                                                                          | Vé PAUSED, giải phóng quầy; lượt vẫn chờ sảnh                                    | Không coi là từ chối hoặc hoàn tất khám                             |
| Khôi phục vé tạm hoãn  | Reception                                                                                    | Nếu số lần gọi chưa vượt 3: ACTIVE, queuedAt mới, xếp lại theo ưu tiên/FIFO      | PAUSED với callAttempts > 3: yêu cầu cấp lại                        |
| Gọi lại vé đang CALLED | Reception, đúng quầy, chưa bắt đầu xác minh                                                  | Tăng số lần gọi và gửi lời mời lại                                               | Không phải thao tác khôi phục PAUSED                                |
| Cấp lại vé             | Đúng vai trò, loại vé và trạng thái cho phép; có lý do                                       | Giữ lượt; vô hiệu vé cũ, vé mới nhận sequence tiếp theo                          | Không khôi phục lượt CANCELLED do từ chối                           |
| Xác minh               | Reception, vé đang CALLED, đã đối chiếu CCCD                                                 | Lưu receptionistId; qua RECEPTION_VERIFIED rồi TRIAGE_PENDING; vé sảnh COMPLETED | Thiếu giấy tờ tạm thời: pause; không hợp lệ: từ chối riêng có lý do |
| Từ chối                | Reception, nhập lý do                                                                        | Lượt CANCELLED; vé còn hiệu lực bị vô hiệu; ghi lịch sử                          | Không dùng verify(false) để bỏ qua lý do                            |
| Đến trạm               | Patient/nhân viên theo quyền và cấu hình                                                     | Ghi mốc đến, phục vụ hàng đợi sẵn sàng                                           | Được xác minh không có nghĩa đã có mặt tại trạm                     |
| Bắt đầu sàng lọc       | Nurse; đúng trạng thái, đáp ứng hàng đợi/công suất nếu bật                                   | Ghi mốc bắt đầu, khóa Patient; đọc bản gốc mới nhất                              | Chỉ mở phiếu chưa tự khóa; backend chặn ghi sau mốc khóa            |
| Lưu bổ sung Nurse      | Nurse đã bắt đầu, chưa hoàn tất intake                                                       | Bản Nurse và revision riêng; tính lại recommendation                             | Không ghi đè Patient; dữ liệu thay đổi làm gợi ý cũ cần tính lại    |
| Hoàn tất intake        | Nurse, dữ liệu triệu chứng hợp lệ và sinh hiệu                                               | Lưu sinh hiệu, người sàng lọc, bản Nurse hoàn tất                                | Chưa phân phòng thì vẫn TRIAGE_PENDING; không tự cấp vé phòng       |
| Xác nhận phân phòng    | Intake hoàn tất; phòng CONSULTATION hoạt động, có lịch, chưa hết quota; lý do khi khác gợi ý | Cấp số phòng, CLINIC_WAITING; thông báo Patient/bác sĩ theo lịch                 | Không đổi trạng thái hoặc cấp vé nếu thất bại                       |
| Gọi và nhận khám       | Bác sĩ có phân công hợp lệ                                                                   | CLINIC_CALLED rồi IN_EXAMINATION; ghi người nhận khám                            | Chỉ đã phân phòng chưa có nghĩa đang được bác sĩ khám               |
| Kết luận               | Bác sĩ, trạng thái cho phép                                                                  | Lượt COMPLETED, Patient xem hồ sơ đã ghi                                         | Chưa kết luận hiển thị trạng thái chờ cập nhật                      |

Mốc gọi quá 3 lần hiện là phép so sánh `> 3`, không phải `>= 3`. Khôi phục đưa về cuối nhóm ưu tiên tương ứng theo queuedAt mới, không nhất thiết sau toàn bộ nhóm thường.

### 8.3. Luồng nối tiếp

Hồ sơ đủ → lấy số → khai triệu chứng song song thời gian chờ Reception → được gọi → đối chiếu → bàn giao Nurse → đến trạm nếu workflow yêu cầu → Nurse bắt đầu và khóa Patient → bổ sung + sinh hiệu → hoàn tất intake → tính lại recommendation → chọn phòng hợp lệ → xác nhận phân phòng → chờ bác sĩ → gọi khám → nhận khám → kết luận → xem hồ sơ.

Bước recommendation và phân phòng: khớp rule chỉ tạo gợi ý. Không khớp vẫn được chọn thủ công có lý do. Gợi ý P.001 không được đi qua thao tác phân phòng khám thường. Nhánh cấp cứu độc lập, không tự coi là đã hoàn thiện trong Phase 1–3.

Code hiện đã có chỉ định CLS, các bước thực hiện, kết quả và quay lại khám; các quy tắc mở rộng đã thảo luận (CLS nhiều bước đầy đủ, điều phối chênh trên 30 phút, xét người cuối hàng đợi, đồng ý chuyển và gia hạn bác sĩ cũ 30 phút) không được coi đã nghiệm thu chỉ vì có endpoint.

## 9. Khoảng lệch cần tiếp tục rà soát

| Mã          | Hiện trạng xác minh từ code                                                                                                | Ảnh hưởng / hướng xử lý đề xuất                                                                                         |
| ----------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| GAP-P123-01 | Recommendation cho phép targetDepartment đang hoạt động, chưa giới hạn CONSULTATION; có thể REVIEW_REQUIRED và gợi ý P.001 | Cần phân biệt rõ cảnh báo cần xem xét với phòng được chọn trong luồng thường; không tự thay bằng phòng Nội              |
| GAP-P123-02 | Khi assign, isPriority lấy lại từ DTO và tuổi; không giữ mặc định visit.isPriority và chưa tái xét isPregnant ở đoạn này   | Có thể mất ưu tiên mang thai đã có tại sảnh; cần thống nhất việc kế thừa qua các hàng đợi                               |
| GAP-P123-03 | Assign kiểm quota tổng phòng maxQuotaPerSlot, chưa dùng trực tiếp DoctorSchedule.maxQuota trong đoạn kiểm này              | Chưa được mô tả như đã bảo đảm mọi giới hạn theo ca/lịch; cần thống nhất định nghĩa công suất                           |
| GAP-P123-04 | RecordIntake đã có nhánh red flag sinh hiệu tự đổi EMERGENCY_DISPATCHED/P.001, độc lập với recommendation triệu chứng      | STAT được để sau nhưng code vẫn có nhánh này; cần rà lại UI/quyền/trạng thái, không mở rộng tự động trong bản phân tích |
| GAP-P123-05 | Khi hoàn tất intake, nurseDeclaration được dựng lại nhưng không mang patientNote từ bản Nurse trước đó                     | Có thể mất ghi chú bổ sung Nurse; cần kiểm tra bảo toàn trường qua lưu nháp → hoàn tất                                  |
| GAP-P123-06 | Lỗi thiếu lịch dùng ROOM_ACCESS_DENIED, frontend ánh xạ thành không được phân công                                         | Thông báo có thể sai nguyên nhân; cần mã lỗi riêng cho phòng chưa có lịch                                               |

Các mục GAP là phát hiện cần xử lý/kiểm chứng thêm, không thay thế quyết định nghiệp vụ đã chốt và chưa được sửa trong lần mô tả này.
