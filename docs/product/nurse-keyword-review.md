# Điều dưỡng xác minh đề xuất keyword trước khi phân phòng

Ngày 03/12/2026. Trạng thái: đã nối code API và UI cục bộ; chưa triển khai dịch vụ host, chưa chạy E2E đăng nhập nhiều vai trò trên Neon. Không có migration, không cập nhật dữ liệu Neon trong đợt này.

## Hành vi đã triển khai

- Phiếu sàng lọc hiển thị đề xuất từ **bản đã lưu**, gồm nhận diện tiếng Việt, mệnh đề gốc, khẳng định/phủ định/cần hỏi lại, nguồn Patient/Nurse và revision. Điều dưỡng vẫn đọc nguyên văn; không dùng keyword để tự chẩn đoán.
- Cả bản tự khai và phần Điều dưỡng bổ sung được giữ riêng, kể cả khi không khớp nhau. Keyword không tự thêm mã triệu chứng ghép. Các biến thể “đờm/đàm/đòm” cùng nhận diện được gộp khi hiển thị.
- Chuyên khoa ứng viên lấy qua mapping Admin hiện tại. Chỉ hiển thị đích CONSULTATION đang hoạt động, không lưu trữ; không đưa thẳng vào phòng xét nghiệm. Không tự tạo hoặc mở phòng, xếp lịch hay đổi mức ưu tiên/ETA.
- Khi keyword và mã xác minh hướng tới nhiều chuyên khoa, có phủ định mâu thuẫn, thông tin cần đánh giá hoặc mapping không khả dụng, không tự chọn một phòng khám thường. Điều dưỡng đối chiếu trực tiếp và ghi lý do chọn phòng.
- Nếu chưa có mã danh mục mô tả đúng, Điều dưỡng có thể xác minh triệu chứng bằng văn bản, không phải chọn sai “Ho có đờm kèm tức ngực” chỉ để lưu “Ho nhiều”. Xác nhận văn bản bị bỏ khi sửa lý do khám, ghi chú, danh sách mã hoặc lựa chọn không triệu chứng; sửa số đo không xóa xác nhận văn bản. Patient không có quyền gửi cờ này để bỏ điều kiện hoàn tất bản khai.
- Hoàn tất sàng lọc vẫn cần lý do khám, triệu chứng/mô tả đã xác minh hoặc không triệu chứng, cùng đủ sáu số đo hợp lệ. Xác minh văn bản được lưu trong nurseDeclaration JSON và audit RECORD_INTAKE; không ghi đè patientDeclaration.
- Popup phân phòng có ô “Tôi đã đối chiếu…” nếu có bằng chứng keyword, kể cả bằng chứng phủ định. Khi không nhận diện keyword, không bắt xác nhận keyword; các điều kiện phân phòng hiện có vẫn áp dụng.
- Token xác nhận gắn với Visit, cả hai bản khai, phiên bản từ điển và cấu hình mapping. API tính lại trong transaction khi phân phòng: chưa tích xác nhận → 400; token cũ → 409. Không tạo vé/đổi trạng thái khi các bước này thất bại. Một lần xác nhận không áp dụng sang bệnh nhân hoặc bản khai khác.
- Audit ASSIGN_CLINIC có người thực hiện, token, phiên bản, ruleId/finding/assertion/nguồn/revision, lý do chọn và phòng. Phần audit keyword không chép thêm nguyên văn sức khỏe vào log.
- Nếu phân phòng lỗi, giữ phòng và lý do đã nhập, bỏ xác nhận và yêu cầu tải lại đề xuất trước khi thử tiếp. Cập nhật đề xuất thành công vẫn cần tích lại; đổi phòng cũng bỏ xác nhận trước đó.
- Popup giới hạn theo chiều cao viewport: tiêu đề và hành động giữ trong màn hình; bằng chứng cuộn trong nội dung. Font Be Vietnam Pro và token màu/khoảng cách hiện có. Đã kiểm viewport desktop 1366 và mobile 390.

## Cách test thủ công

1. Khởi động lại API và dashboard bằng code mới. Đảm bảo ba phòng pilot hoạt động, có lịch bác sĩ trong đúng ca và còn suất. Không cần chạy migration/seed keyword.
2. Patient lấy số, nhập “Ho có đòm, ho nhiều, rát cổ”, lưu nháp hoặc hoàn tất theo điều kiện form hiện tại. Reception xác minh và chuyển sàng lọc; Điều dưỡng bắt đầu sàng lọc.
3. Mở phiếu, kiểm tra khối “Đề xuất từ nội dung bản khai”: có bằng chứng gốc, nguồn Patient, ứng viên Hô hấp; không tự xuất hiện tức ngực hay chẩn đoán bệnh.
4. Điều dưỡng bổ sung/xác minh thông tin. Nếu không có mã đúng, để mã rỗng và tích xác minh mô tả bằng văn bản. Nhập đủ sáu số đo, lưu sàng lọc. Bản Patient phải giữ nguyên.
5. Ở popup, chọn phòng và ghi lý do khi chọn thủ công. Chưa tích xác nhận keyword thì nút phân phòng chưa cho gửi. Tích xác nhận, bấm một lần: chỉ có một vé phòng và chuyển sang CLINIC_WAITING.
6. Thử câu “Không ho; tiểu buốt”: ho hiển thị phủ định; ứng viên từ tiểu buốt. Thử “Ho nhiều; tiểu buốt” hoặc mã ho + văn bản “Không ho”: hiển thị cần xem xét, không tự chốt phòng.
7. Trong lúc popup mở, thay revision/cấu hình ở phiên khác: lần gửi token cũ bị từ chối. Phòng/lý do không mất; tải lại và xác minh lại mới gửi tiếp. Không sửa trực tiếp DB thật chỉ để tạo lỗi; có thể dùng môi trường QA hoặc mock.
8. Ngắt mạng khi tải lại: nút phân phòng không gửi với dữ liệu thiếu, giữ lý do, có thể thử lại. Đóng/mở popup cho người khác không giữ tick cũ. Trên mobile kiểm không tràn ngang, đọc hết bằng chứng và bấm được hành động.

## Hợp đồng kỹ thuật và phạm vi

GET /visits/:id/recommendation trả thêm keywordReview gồm version, token, required, evidence, candidates, reviewReasons và status. Status keyword là SUGGESTION_AVAILABLE/REVIEW_REQUIRED/INSUFFICIENT_DATA, khác RECOMMENDED của bộ mã đã chọn. Keyword không tự tạo mã SYM.

POST /visits/:id/assign-clinic nhận thêm keywordReviewConfirmed và keywordReviewToken. Token kiểm trong transaction, tham gia fingerprint idempotency; xác nhận ghi chung audit với bàn giao. API/UI cần cập nhật cùng nhau: UI mới chặn xác nhận nếu API chưa trả hợp đồng mới; UI cũ không thể bỏ qua kiểm tra của API mới khi có keyword.

POST /visits/:id/intake nhận freeTextSymptomsVerified và patientNote; quyền endpoint Nurse giữ nguyên. Đây là xác minh của nhân viên, không phải kết quả NLP. isIntakeReady đối chiếu cùng điều kiện với lúc lưu để ca có văn bản hợp lệ không mắc kẹt trong hàng đợi.

Tệp API chính: src/visit/keyword-review.ts, visit-symptoms.service.ts, reception.service.ts, symptom-workflow.ts, intake-readiness.ts và DTO tương ứng. UI: components/clinical/keyword-review.tsx, nurse-symptoms.tsx, staff-clinical-panel.tsx, services/clinical.service.ts và lib/types/clinical.ts.

## Bằng chứng kiểm thử

- Toàn bộ API: 550/550 test, 24 suite đạt; build API đạt. Gồm từ điển v1, snapshot thay đổi/bị dùng chéo Visit, mapping Admin đổi, phòng đóng/lưu trữ/Lab, phủ định khác mã, văn bản không có mã, và chặn cấp vé trước xác minh.
- Dashboard unit/contract: 77/77 đạt. Kiểm tra type/lint các file UI thay đổi đạt; build production Next.js 16.4.6 đạt.
- Chrome: **5/5 ca đạt**, dùng component thực, API giả lập: test desktop/mobile, gửi kèm token, chống gửi lặp, token cũ, lỗi tải/thử lại, không mất lý do và form xác minh văn bản/số đo. Đây là kiểm thử UI có mock, không phải E2E trên Neon.

Giới hạn: từ điển tất định chưa hiểu mọi câu tiếng Việt; hiển thị đề xuất không thay thế đánh giá của Điều dưỡng/Bác sĩ. Chưa đánh giá precision/recall từ người bệnh thật; chưa bật tự điền triệu chứng cho Patient, tự phân phòng hoặc chỉ định CLS.

## Rà soát và đề xuất UI xác nhận phân phòng — 03/12/2026, v0.2

Trạng thái: **bản thiết kế chờ chốt triển khai**. Hai quyết định đã được người dùng xác nhận: giữ popup gọn, mở chi tiết bản khai khi cần; giữ checkbox đối chiếu và lý do chọn phòng theo nghiệp vụ hiện có. Các mô tả “đề xuất” dưới đây chưa được triển khai. Phần “Hành vi đã triển khai” phía trên là thông tin lịch sử của đợt trước, không phải bằng chứng nghiệm thu thiết kế này.

### Mục tiêu, phạm vi và đối tượng

Bổ sung chi tiết cho **BF-07**, không tạo luồng mới. Người dùng trực tiếp là **Điều dưỡng đang tiếp nhận ca đã hoàn tất sàng lọc** tại quầy, dùng thường xuyên và cần quyết định nhanh, đúng người, đúng phòng. Chế độ UI: Operate; giữ font, màu, control và cách thao tác của Nurse/Reception hiện tại.

| Tác nhân   | Vai trò trong việc phân phòng                                                                                        | Giới hạn                                                              |
| ---------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Điều dưỡng | Đọc bản khai và sinh hiệu đã lưu, xác minh đề xuất, chọn phòng, giải thích khi chọn khác/thủ công, xác nhận bàn giao | Không sửa bản tự khai của Patient; không dùng gợi ý làm chẩn đoán     |
| Patient    | Nhận phòng, số khám và hướng dẫn sau bàn giao; theo dõi thời gian chờ nếu khả dụng                                   | Không tự chọn/xác nhận phòng từ popup này                             |
| Bác sĩ     | Tiếp nhận ca trong hàng đợi phòng sau bàn giao thành công                                                            | Không phê duyệt trước thao tác phân phòng của Điều dưỡng              |
| Admin      | Cấu hình mapping, phòng và lịch bác sĩ                                                                               | Không phải người thao tác trên popup; endpoint hiện tại chỉ cho Nurse |
| Hệ thống   | Kiểm tra dữ liệu, quyền, phiên bản, phòng/lịch/suất; cấp số và ghi dấu vết                                           | Không tự chuyển phòng khi nhận diện keyword chưa rõ                   |

Phạm vi: phân phòng khám thường lần đầu trong ngày, bộ pilot 4 bệnh/3 chuyên khoa; không mở rộng luồng chuyển phòng, ưu tiên cấp cứu STAT hoặc chỉ định xét nghiệm ở đây.

### Hiện trạng đã xác minh từ code

1. Quyền gửi xác nhận là NURSE. Lượt phải còn trong ngày, TRIAGE_PENDING, đã lưu hoàn tất sàng lọc và đủ sáu số đo hợp lệ: hai trị số huyết áp, mạch, SpO₂, nhiệt độ, nhịp thở; có nội dung triệu chứng hợp lệ.
2. Gợi ý dựa trên mã triệu chứng đã xác minh và căn cứ văn bản; khi có căn cứ keyword, phải tích xác nhận trên đúng phiên bản đang hiển thị. Chọn khác gợi ý hoặc không có gợi ý chính thức phải nhập lý do.
3. API kiểm phòng khám hoạt động, lịch bác sĩ đúng ca, suất và trạng thái một lần nữa trước khi bàn giao. Thành công cấp một số khám phòng và chuyển sang CLINIC_WAITING; ghi audit và thông báo.
4. UI giữ phòng/lý do sau lỗi, bỏ checkbox xác nhận và yêu cầu tải lại đề xuất. Popup có tiêu đề/footer cố định và phần nội dung cuộn.
5. UI danh sách phòng hiện chủ yếu lọc loại CONSULTATION; chưa chứng minh được phòng có lịch/còn suất trước lúc gửi. Không được trình bày “sẵn sàng tiếp nhận” nếu chưa có dữ liệu kiểm chứng.

### Vấn đề tìm thấy và mức ưu tiên

| Mã    | Phát hiện                                                                                                                           | Hệ quả                                                           | Hướng xử lý đề xuất                                                                                                         |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| NF-01 | Đã tái hiện: `không phải hồ sơ bệnh nhân thật` khớp keyword `ho` sau bỏ dấu, sinh NEGATED và CONTRADICTORY_FINDING khi có ho có đờm | Điều dưỡng gặp cảnh báo mâu thuẫn giả                            | Ưu tiên sửa logic nhận diện tiếng Việt/ngữ cảnh; không che cảnh báo bằng CSS hoặc mặc nhiên bỏ qua bằng chứng phủ định thật |
| NF-02 | Căn cứ dài nằm trước chọn phòng; định danh/sinh hiệu dùng nhiều chiều cao                                                           | Quyết định chính bị đẩy xuống dưới, phải cuộn nhiều              | Tóm tắt bệnh nhân gọn; đưa chọn phòng lên trước danh sách căn cứ                                                            |
| NF-03 | Lý do hiển thị trước khi chọn phòng, nhiều Alert cùng tranh ưu tiên                                                                 | Khó hiểu đang phải làm gì tiếp                                   | Đặt lý do ngay dưới phòng khi điều kiện bắt buộc xuất hiện; dùng một thông báo chính                                        |
| NF-04 | Nút bị khóa bởi nhiều điều kiện nhưng thiếu chỉ dẫn thống nhất ngay cạnh                                                            | Không biết thiếu tick, phòng, lý do hay dữ liệu mới              | Hiển thị yêu cầu còn thiếu bằng câu cụ thể phía trên footer                                                                 |
| NF-05 | Suất khai báo “/ca”, nhưng API đang đếm vé cả ngày so với maxQuotaPerSlot                                                           | Không được hứa UI đang phản ánh chính xác số suất còn lại của ca | Ghi nhận độ lệch để rà nghiệp vụ quota riêng trước khi thêm thông tin suất; không âm thầm sửa trong đợt thiết kế popup      |
| NF-06 | Lỗi thường yêu cầu tải lại đề xuất; lỗi mạng có thể xảy ra sau khi server đã nhận                                                   | Nguy cơ hướng dẫn người dùng tạo thao tác mới không cần thiết    | Thiết kế nhánh “kiểm tra kết quả trước khi gửi lại”; giữ khóa chống lặp và định danh yêu cầu phù hợp                        |

Tái hiện NF-01 bằng hàm analyzePilotKeywords hiện tại với lý do khám `Ho khạc đờm lẫn máu kéo dài > 3 tuần` và ghi chú `không phải hồ sơ bệnh nhân thật`: có nhận diện PRODUCTIVE_COUGH/AFFIRMED, NONSPECIFIC với alias ho/NEGATED và reviewReasons=CONTRADICTORY_FINDING. Đây là lỗi nhận diện, không phải Patient thực sự phủ định ho. Không sửa bản khai người dùng để né lỗi. Metadata đánh dấu ca giả lập nên tách khỏi nội dung lâm sàng khi triển khai bộ seed tiếp theo.

### BF-07 — Trình tự được đề xuất

| Bước | Điều dưỡng                                         | Hệ thống/UI                                                                                                                     |
| ---- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Mở xác nhận sau khi lưu sàng lọc                   | Giữ đúng bệnh nhân đang thao tác; tải gợi ý theo bản đã lưu                                                                     |
| 2    | Kiểm tra tên, số sảnh và trạng thái                | Tóm tắt một hàng; sinh hiệu đã lưu có thể mở chi tiết, không nhập lại trong popup                                               |
| 3    | Xem gợi ý và chọn phòng                            | Một gợi ý chính thức rõ ràng; keyword chỉ là căn cứ/ứng viên, không tự biến thành chẩn đoán hoặc gợi ý đã xác nhận              |
| 4    | Nếu khác gợi ý/không có gợi ý: ghi lý do           | Trường lý do nằm ngay dưới chọn phòng, ghi rõ vì sao bắt buộc                                                                   |
| 5    | Mở căn cứ khi cần và tích đối chiếu nếu có keyword | Hiển thị nguồn, phiên bản, câu gốc; khi có cảnh báo tự mở phần liên quan; không bắt nhập thêm trường đối chiếu mới              |
| 6    | Chọn “Xác nhận phân phòng”                         | Kiểm tra lại điều kiện và trạng thái; nút loading, chống gửi lặp                                                                |
| 7    | Nhận kết quả                                       | Chỉ đóng popup sau thành công; hiển thị phòng/số khám; bỏ ca khỏi hàng đợi Nurse, xuất hiện phía Doctor, Patient nhận hướng dẫn |

Hủy trước khi gửi không bàn giao hoặc cấp số. Nếu đã sửa phòng/lý do nhưng chưa gửi, đề xuất hỏi “Bỏ lựa chọn phân phòng?” với hai nút “Tiếp tục chỉnh”/“Bỏ lựa chọn”; không khôi phục checkbox cũ khi mở ca khác. Đề xuất này là an toàn bản nháp, chưa phải hành vi đã được nghiệm thu.

```mermaid
flowchart TD
  A[Điều dưỡng mở xác nhận] --> B{Sàng lọc đủ và còn hợp lệ?}
  B -- Không --> C[Trở lại phiếu để hoàn tất]
  B -- Có --> D[Tải gợi ý và chọn phòng]
  D --> E{Khác gợi ý hoặc chưa có gợi ý?}
  E -- Có --> F[Nhập lý do chọn phòng]
  E -- Không --> G[Đối chiếu căn cứ khi có keyword]
  F --> G
  G --> H[Xác nhận phân phòng]
  H --> I{Kiểm tra cuối thành công?}
  I -- Không --> J[Giữ lựa chọn và hướng dẫn xử lý lỗi]
  J --> D
  I -- Có --> K[Cấp số khám và bàn giao Bác sĩ]
```

### Thiết kế hiển thị đề xuất

Thứ tự trong popup:

1. **Header:** “Xác nhận phân phòng khám”, nút đóng.
2. **Định danh gọn:** tên bệnh nhân · số sảnh; ngày sinh/mã lượt mở chi tiết khi cần. Không để ảnh đại diện hoặc dãy card sinh hiệu chiếm phần lớn màn hình.
3. **Tóm tắt đánh giá:** trạng thái đã lưu sàng lọc; một dòng gợi ý chính thức hoặc cảnh báo cần xem xét. Cho mở “Xem sinh hiệu đã lưu”.
4. **Phòng tiếp nhận:** Select có nhãn luôn thấy; hiển thị mã + tên tiếng Việt. Khi có gợi ý chính thức, có thể chọn sẵn nhưng phải thể hiện đó là gợi ý, không coi là đã bàn giao. Không chọn sẵn phòng đầu danh sách khi thiếu căn cứ.
5. **Lý do chọn phòng:** chỉ bắt buộc theo quy tắc hiện tại; sau Select. Nếu đã nhập rồi đổi về phòng gợi ý, giữ nội dung nháp nhưng không tiếp tục báo thiếu lý do.
6. **Căn cứ đề xuất:** tóm tắt số căn cứ; mặc định thu gọn khi không có cảnh báo. Cảnh báo thật mở đúng phần cần kiểm tra; vẫn có quyền đọc toàn bộ nguồn. Câu gốc được giữ nguyên; nhãn “Có ghi nhận”, “Phủ định triệu chứng”, “Cần hỏi lại” chỉ dùng khi bộ nhận diện đã xác định đúng đối tượng.
7. **Checkbox đối chiếu:** nằm ngoài phần thu gọn, hiện khi hợp đồng hiện tại yêu cầu. Đổi dữ liệu/phòng thì bỏ xác nhận cũ.
8. **Footer:** bên trái “Quay lại”, bên phải “Xác nhận phân phòng”; ngay trên có một câu chỉ rõ điều kiện còn thiếu. Không thêm popup xác nhận thứ hai cho luồng thường.

Desktop: giữ popup ở giữa, bề rộng vừa đủ cho một cột quyết định; nội dung dài cuộn trong body, header/footer luôn nhìn thấy. Mobile: popup gần toàn màn hình, một cột, không tràn ngang, không có vùng cuộn lồng nhau trong danh sách căn cứ. Chỉ có một nút chính màu thương hiệu; control và font kế thừa Nurse/Reception, vùng chạm từ 44px, focus bàn phím rõ và không bị footer che.

### Thông báo, chú ý và xử lý trạng thái

| Tình huống                           | Cách hiển thị                                   | Nội dung/hành động đề xuất                                                                                              |
| ------------------------------------ | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Đang tải                             | Skeleton phần gợi ý/phòng; khóa gửi             | “Đang tải thông tin phân phòng…”; không nháy cảnh báo thiếu dữ liệu trong lúc tải                                       |
| Có gợi ý rõ                          | Khối thông tin gọn, không Alert xanh lớn        | “Gợi ý: P.105 · Phòng khám Hô hấp”; xem căn cứ                                                                          |
| Chỉ có ứng viên từ keyword           | Thông tin trung tính                            | “Ứng viên từ bản khai: …; cần Điều dưỡng xác minh”                                                                      |
| Không có gợi ý                       | Chú thích cạnh chọn phòng                       | “Chưa có gợi ý phù hợp. Chọn phòng sau đối chiếu và ghi lý do.”                                                         |
| Mâu thuẫn thật                       | Một Alert vàng, mở cặp bằng chứng có nguồn      | “Cần đối chiếu triệu chứng giữa hai bản khai”; không đồng nhất với lỗi API                                              |
| Chưa tick/thiếu lý do                | Hướng dẫn tại trường hoặc trên footer           | “Tích xác nhận đối chiếu để tiếp tục” / “Nhập lý do chọn khác gợi ý”                                                    |
| Chưa lưu đủ sinh hiệu                | Thông báo chặn, có đường quay lại               | “Chưa hoàn tất sàng lọc. Quay lại phiếu để lưu đủ thông tin.”                                                           |
| Phòng không nhận/lịch thiếu/hết suất | Lỗi ngay cạnh chọn phòng, giữ nháp              | Nêu nguyên nhân cụ thể; cho chọn phòng khác hoặc kiểm tra lại. Không tự hủy phân công, tự mở phòng hay chuyển qua Admin |
| Dữ liệu/gợi ý thay đổi               | Cảnh báo phiên bản, bỏ tick                     | “Thông tin đã thay đổi. Tải lại và đối chiếu trước khi xác nhận.”                                                       |
| Mạng lỗi/kết quả chưa rõ             | Thông báo trong popup, không toast thành công   | Giữ nội dung; kiểm tra kết quả yêu cầu trước khi gửi lại                                                                |
| Thành công                           | Đóng popup; một thông báo ngắn và phần bàn giao | “Đã phân P.105 · Số khám CL-105-xx”; dùng số/phòng thật từ kết quả, không hứa thứ tự hoặc ETA cố định                   |

Chú thích bền vững ngắn dưới phòng: “Số khám được cấp sau khi xác nhận thành công.” Bỏ các đoạn lặp cùng ý trong nhiều Alert. Không đưa hướng dẫn “kiểm tra API/phiên bản backend/token” vào thông báo cho Điều dưỡng. Chi tiết kỹ thuật dành cho log hỗ trợ.

### Dấu vết nghiệp vụ và giới hạn

Điều dưỡng cần đọc căn cứ và phiên bản trong popup. Audit là lịch sử ghi sau bàn giao: người thực hiện, thời điểm, phòng/số, lý do chọn, trạng thái gợi ý và tham chiếu phiên bản đã xác nhận. Không hiển thị audit kỹ thuật như một danh sách thông báo vận hành trong popup. Giữ riêng bản Patient và bản Nurse; không tự xóa bằng chứng mâu thuẫn.

### Tiêu chí nghiệm thu bổ sung cho BF-07

| Mã       | Cho / Khi / Thì                                                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-NF-01 | Cho ca đủ sàng lọc / mở popup / thấy đúng người và phòng tiếp nhận trước danh sách căn cứ dài                                               |
| AC-NF-02 | Cho ca có một gợi ý chính thức / chọn đúng phòng, đối chiếu đủ / gửi được mà không bắt lý do ngoài quy tắc                                  |
| AC-NF-03 | Cho chọn khác hoặc không có gợi ý / chưa ghi lý do / không gửi và thấy lý do bị chặn tại chỗ                                                |
| AC-NF-04 | Cho có căn cứ keyword / chưa tick / không gửi; thay bản khai hoặc mapping sau tick / bắt xác minh lại                                       |
| AC-NF-05 | Cho ghi chú “không phải hồ sơ bệnh nhân thật” / chạy nhận diện / không tạo phủ định ho; câu “không ho” thật vẫn được giữ là phủ định        |
| AC-NF-06 | Cho mâu thuẫn thật / mở popup / đọc được hai nguồn và lý do; vẫn áp dụng checkbox+lý do như hiện tại, không thêm trường đối chiếu bắt buộc  |
| AC-NF-07 | Cho bấm xác nhận liên tục hoặc lỗi mạng / thử lại đúng yêu cầu / không cấp nhiều vé hoặc mất lựa chọn                                       |
| AC-NF-08 | Cho dữ liệu đổi hoặc ca đã bàn giao bởi phiên khác / xác nhận / không tạo vé mới, chỉ dẫn tải trạng thái phù hợp                            |
| AC-NF-09 | Cho thành công / kiểm Nurse, Doctor, Patient / ca rời Nurse, đến đúng phòng Bác sĩ và Patient nhận số/phòng thật; ETA chỉ hiện khi khả dụng |
| AC-NF-10 | Cho viewport desktop/mobile hoặc chỉ dùng bàn phím / điền và xác nhận / không tràn ngang, footer luôn tiếp cận, focus không bị che          |

### Điểm còn mở và phạm vi thực hiện tiếp theo

- GD-NF-01: đề xuất chỉ thêm lý do đóng khi người dùng thực sự đã sửa lựa chọn/ghi chú, không hỏi khi chỉ xem. Chưa chốt triển khai.
- Q-NF-01: quota hiện tại đếm theo ngày trong khi nhãn theo ca. Cần rà và chốt quy tắc quota riêng; thiết kế này không tự thay backend.
- Việc tiếp theo sau khi chốt bản thiết kế: sửa nhận diện NF-01 với test có dấu/không dấu và phủ định thật; chỉnh thứ tự popup và thông báo; chạy hồi quy quyền, xác nhận phiên bản, lịch/suất, chống lặp và bàn giao; kiểm giao diện desktop/mobile. Đây là kế hoạch đề xuất, không phải danh sách đã hoàn tất.

### Bằng chứng nguồn đã đọc

- Frontend: `components/clinical/staff-clinical-panel.tsx:810` (popup, điều kiện nút, gửi và lỗi), `components/clinical/keyword-review.tsx:42` (nguồn/căn cứ/checkbox), `components/clinical/nurse-workspace.module.css:670` (khung popup).
- Backend: `src/visit/visit.controller.ts:331` (quyền Nurse), `src/visit/reception.service.ts:1203` (điều kiện và bàn giao), `src/visit/keyword-review.ts:142` (xác nhận phiên bản), `src/visit/intake-readiness.ts:4` (sinh hiệu), `src/triage/pilot-keywords.ts:113` (bỏ dấu và nhận diện).
- Ảnh người dùng ngày 03/12/2026: bố cục cuộn dài và ví dụ phủ định nhầm từ “hồ sơ”. Chưa kiểm giao diện trực tiếp cho bản thiết kế này; chỉ đọc code và chạy tái hiện hàm nhận diện, không sửa code/DB trong đợt phân tích.

## Kết quả triển khai bản thiết kế v0.2 — 03/12/2026

Trạng thái: **đã sửa code cục bộ, chưa triển khai host; chưa nghiệm thu E2E nhiều actor trên Neon**. Không chạy migration hoặc sửa dữ liệu bệnh nhân trong đợt này.

- Popup phân phòng giữ định danh gọn; sinh hiệu mở theo nhu cầu. Thứ tự mới: gợi ý/ứng viên → phòng tiếp nhận → lý do có điều kiện → căn cứ thu gọn → checkbox → footer. Header/footer nằm trong viewport, nội dung dài cuộn ở body.
- Giữ nhãn “Đề xuất từ nội dung bản khai” để tương thích nhận diện hiện tại. Bản có cảnh báo mở căn cứ; các nguồn và phiên bản vẫn giữ nguyên. Checkbox nằm ngoài details.
- Một điều kiện kiểm tra thống nhất cho nút và handler gửi; giải thích điều kiện còn thiếu ngay trên footer. Chưa có dữ liệu gợi ý không thể gửi, không yêu cầu Điều dưỡng đọc thông báo kỹ thuật về phiên bản API.
- Lý do nằm sau chọn phòng và hiện khi chọn khác/chọn thủ công hoặc đã có nội dung nháp. Không thêm trường bắt buộc mới khi có mâu thuẫn.
- Đóng khi đã sửa lựa chọn có xác nhận giữ/bỏ. Sau lỗi giữ phòng/lý do, bỏ tick và tải lại trước lần thử tiếp. Cùng visit/phòng/lý do/phiên bản giữ cùng khóa idempotency khi gửi lại; dữ liệu yêu cầu đổi thì tạo khóa mới.
- Thông báo thành công dùng mã phòng và số khám trả về khi API cung cấp; không tự dựng số hoặc ETA. Phòng thiếu lịch/hết suất vẫn do backend kiểm tra, UI không hứa số suất ca chưa được xác minh.
- Backend keyword lên phiên bản pilot-keywords-v1.1: loại nhận nhầm từ có dấu hồ/họ/hộ thành ho; loại cụm hành chính không dấu ho so/ho khau/ho chieu/ho ten ở nhận diện từ ho riêng lẻ; vẫn giữ phủ định ho thật. Không xóa bản khai gốc hoặc vô hiệu hóa quy tắc mâu thuẫn.

Kiểm chứng:

- Backend: 163/163 kiểm tra ở pilot-keywords + keyword-review đạt; lint hai file sửa, TypeScript và build đạt.
- UI: 20/20 kiểm tra contract đạt; TypeScript và lint các file thay đổi đạt.
- Chrome với component thật/API giả lập: 7/7 đạt, gồm desktop 1366, mobile 390, thứ tự chọn phòng trước căn cứ, checkbox/token, khóa chống bấm lặp, revision cũ, tải lỗi/thử lại, giữ lý do, giữ khóa gửi lại và cảnh báo đóng lựa chọn chưa lưu. Đã xem ảnh render compact và ảnh căn cứ mở.
- Ảnh kiểm chứng cục bộ: C:/Users/user/Documents/Codex/TLCN-assignment-20261203/compact-1366.png và compact-390.png.

Giới hạn còn lại: chưa chạy E2E đăng nhập Patient → Nurse → Doctor thật sau thay đổi; không sửa độ lệch quota ngày/ca trong đợt popup; từ điển vẫn tất định và chưa hiểu đầy đủ ngữ cảnh tiếng Việt. Cần khởi động lại API nếu đang chạy dist cũ để nhận bản sửa keyword; không cần migration.

### Điều chỉnh phản hồi lỗi và độ dài căn cứ — 03/12/2026

- Lỗi xác nhận phân phòng nằm trong footer cố định, cùng vùng hành động; không mở modal thứ hai và không cuộn trang về đầu. Khi lỗi xuất hiện, focus chuyển tới thông báo với preventScroll để hỗ trợ bàn phím/trình đọc màn hình.
- Nút tải lại đề xuất nằm cạnh thông báo lỗi. Phòng/lý do giữ nguyên, xác nhận cũ vẫn bị bỏ theo quy tắc trước đó. Nút Quay lại/Xác nhận nằm cùng một hàng trên mobile.
- Căn cứ gộp theo finding + khẳng định/phủ định + phòng, không gộp mất sự khác biệt lâm sàng. Mỗi dòng mở riêng để đọc toàn bộ câu gốc, nguồn, trường và revision; mâu thuẫn/cần hỏi lại tự mở để đối chiếu. Component dùng chung nên cách hiển thị gọn cũng áp dụng trên phiếu sàng lọc.
- Kiểm chứng: 9/9 kịch bản Chrome với component thật/API giả lập đạt, bao gồm mobile thông báo lỗi luôn trong viewport, focus ở footer và trang không cuộn; hai nguồn cùng biểu hiện gộp một hàng nhưng giữ đủ nguồn. 20/20 contract test đạt. Đã xem ảnh desktop/mobile và ảnh lỗi sau submit. Chưa chạy E2E trên Neon cho đợt UI này; không sửa backend hoặc DB.
