# Rà tương tác giữa các tác nhân — 26/11/2026

Trạng thái: bắt đầu rà soát, chưa xác nhận E2E đã đạt; chưa sửa code sản phẩm cho các actor trong đợt này. Admin giữ nghiệp vụ hiện có, chỉ dùng để chuẩn bị phòng/ca/quy tắc hợp lệ.

## Hành trình chuẩn đã thống nhất

Patient mới hoàn tất thông tin → lấy số tại viện → khai triệu chứng → Reception xác minh → Nurse sàng lọc/bổ sung triệu chứng → phân phòng → Doctor khám → kết luận → Patient xem hồ sơ.

Patient đã có hồ sơ không bị yêu cầu khai lại thông tin hành chính; sửa tại Hồ sơ cá nhân. Thiếu bản triệu chứng vẫn được Reception bàn giao; Nurse hỗ trợ hoàn tất trước khi kết thúc sàng lọc. Gợi ý phân phòng hỗ trợ Nurse, không tự thay quyết định và không phải chỉ định CLS.

Mở rộng sau ca chuẩn: Doctor chỉ định CLS → Lab thực hiện/trả kết quả → Doctor tiếp nhận khám lại → kết luận → Patient xem hồ sơ. Ca nhiều bước phải tôn trọng phụ thuộc và không kết luận khi còn kết quả bắt buộc chưa hoàn tất.

## Thứ tự rà

| Đợt | Phạm vi                                         | Kết quả cần kiểm chứng                                                                                                                |
| --- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Patient → Reception → Nurse → Doctor, không CLS | Một VisitId xuyên suốt, đúng hồ sơ/số/trạng thái, hoàn tất và xem lại hồ sơ                                                           |
| R2  | Doctor → Lab → Doctor → Patient, một CLS        | Đúng VisitId/StepId, kết quả bền vững, nhận khám lại trước kết luận                                                                   |
| R3  | CLS nhiều bước và điều phối                     | Phụ thuộc, trả từng phần, phòng không khả dụng, quyền tiếp nhận khám lại, các quy tắc điều phối đã chốt được đối chiếu với hiện trạng |

Không mặc định các nhánh chuyển phòng tiết kiệm trên 30 phút hoặc giữ bác sĩ cũ 30 phút đã được triển khai chỉ vì đã chốt nghiệp vụ.

## Ma trận điểm bàn giao

| Actor          | Thao tác chính                                                         | Điều kiện và tín hiệu cho actor kế tiếp                                                                               |
| -------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Patient        | Hồ sơ, lấy số, khai/lưu nháp/hoàn tất triệu chứng                      | Một lượt hợp lệ, không lấy số lặp; Reception thấy số; bản khai gắn đúng Visit                                         |
| Reception      | Gọi số, đối soát, bổ sung BHYT, xác minh/tạm hoãn/từ chối              | TRIAGE_PENDING khi hợp lệ; vé sảnh hoàn tất; rời queue Reception và xuất hiện ở Nurse                                 |
| Nurse          | Bắt đầu sàng lọc, xác minh triệu chứng, sinh hiệu, gợi ý và phân phòng | Bản Patient khóa đúng thời điểm; đủ dữ liệu bắt buộc; CLINIC_WAITING và vé phòng sau xác nhận, Doctor thấy đúng phòng |
| Doctor         | Gọi/nhận ca, xem khai/sinh hiệu, khám, chỉ định hoặc kết luận          | Chỉ thao tác lượt thuộc quyền/đúng trạng thái; CLS tạo bước đúng trạm; kết luận chỉ khi đủ điều kiện                  |
| Lab            | Tìm chỉ định, nhập, xác nhận và trả kết quả                            | Đúng StepId/VisitId; điều kiện tiên quyết đạt; kết quả đã trả chỉ đọc; chưa đủ CLS không báo hoàn tất toàn lượt       |
| Doctor/Patient | Nhận khám lại, kết luận; xem hồ sơ                                     | Không tạo Visit mới khi quay lại; Patient chỉ xem hồ sơ của mình; trạng thái/thông báo/hành trình thống nhất          |

Mỗi đợt kiểm cả: tìm/lọc/phân trang/tab; snapshot và nháp; xác nhận/chống bấm lặp/pending; lỗi/retry/refresh; đồng bộ hàng đợi, thông báo và trạng thái ở hai actor. Không tự áp dụng y nguyên component Admin nếu vòng đời phiếu lâm sàng cần cách xử lý khác.

## Phát hiện ban đầu

**AI-01 — Gợi ý không nhất quán với loại phòng được phép phân.** Đã đối chiếu code và chạy fixture không mang ý nghĩa lâm sàng: recommendSymptoms có thể trả status RECOMMENDED cho targetDepartment.roomType=IMAGING đang hoạt động. Trong khi reception.service.assignClinic chỉ cho phòng đang hoạt động thuộc CONSULTATION, ngoại lệ cấp cứu dùng luồng riêng. Vì vậy Nurse có thể nhận gợi ý không chọn/xác nhận được ở bước phân phòng thường. Cần tách phạm vi gợi ý phòng khám và chỉ định CLS, đồng thời rà quy tắc đang cấu hình; chưa sửa tự động quy tắc hoặc dữ liệu thật.

Bằng chứng: API src/visit/symptom-workflow.ts (lọc theo mã và isActive); src/visit/visit-symptoms.service.ts (recommendation dùng chung hàm); src/visit/reception.service.ts:1246 (ROOM_NOT_ASSIGNABLE). Fixture chỉ dùng mã QA_SYM và phòng P.QA, không tạo bản ghi.

## Điều kiện chạy E2E và điểm chưa xác minh

- Tài liệu E2E hiện tại tham chiếu P.102/P.201 và ca nhiều bước P.104/P.203. Đây là ví dụ, phải đối chiếu danh mục/ca còn khả dụng sau các thao tác lưu trữ/khôi phục gần đây; không tự sửa trạng thái phòng để làm test.
- Lượt kiểm tra hiện tại không kết nối được localhost:5432 (ECONNREFUSED), nên **chưa xác minh trạng thái DB hiện tại**, lịch hôm nay hoặc tài khoản test. Không suy ra phòng nào còn lưu trữ từ ảnh/báo cáo lần trước.
- Chỉ chạy ghi dữ liệu trên ca/tài khoản giả trong môi trường QA phù hợp; giữ mã lượt/bước để đối chiếu giữa các actor.
- Không dùng ca hôm trước làm queue hôm nay; không thay đồng hồ hệ thống để vượt điều kiện cấp số/ca.

Kịch bản nền: [E2E toàn actor](../testing/E2E_ALL_ACTORS_MANUAL.md), [nghiệp vụ Phase 1–3](../product/business-flow-phase-1-3.md), [rà Nurse](../product/nurse-business-audit.md). Các tài liệu cũ là nguồn đối chiếu, không phải bằng chứng hiện trạng hoàn tất.

Bước tiếp theo: rà chi tiết tương tác Patient và Reception trong R1, ghi từng phát hiện có cách tái hiện và tiêu chí sửa; sau đó kiểm hai đầu bàn giao với Nurse trước khi sang Doctor.

## Cập nhật 27/11/2026

AI-01 đã được sửa và có hồi quy trong đợt R1; loại IMAGING đã được gộp về LABORATORY trước đó. Xem [biên bản R1](ACTOR_R1_REVIEW_2026-11-27.md) để phân biệt phần đã kiểm và phần chưa nghiệm thu.
