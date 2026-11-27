# Audit hành vi Admin — 26/11/2026

Phạm vi: tìm kiếm/lọc/phân trang/tab; form thêm/sửa và dữ liệu chưa lưu; xác nhận/chống bấm lặp/yêu cầu đang chạy; loading/error/retry/cập nhật sau thành công.

Trạng thái: đã rà code và thực hiện probe trình duyệt; **chưa sửa code sản phẩm trong đợt audit này**. Việc probe chạy xong không có nghĩa hành vi đã đạt. Chỉ tạo báo cáo và harness kiểm chứng.

## Kết quả chính

Có 2 vấn đề P1 cần xử lý trước và 7 vấn đề P2. Không ghi nhận P0 trong phạm vi đã kiểm tra. Chưa kết luận an toàn toàn hệ thống hoặc tính đúng nghiệp vụ backend từ các probe giao diện.

| ID    | Mức | Phát hiện                                                                              | Bằng chứng                                                                                                                                                                                                                                                               |
| ----- | --- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AB-01 | P1  | Nhiều thao tác lưu chưa có khóa chống gửi lặp và trạng thái đang lưu                   | Runtime: form tạo phòng gửi **2 POST** trong khi API fixture trì hoãn 2 giây; nút lưu vẫn bật, không loading. Code cho thấy cùng dạng ở tạo/sửa tài khoản, đổi mật khẩu, tạo ca, lưu cấu hình/quy tắc                                                                    |
| AB-02 | P1  | Được đóng form khi đang lưu; phản hồi cũ có thể đóng nhầm form mới                     | Runtime: gửi lưu → Hủy → mở phiếu mới, nhập nháp → phản hồi cũ về làm phiếu mới đóng. Nút Hủy vẫn bật lúc chờ. Không kiểm tra phiên popup/đối tượng trước callback                                                                                                       |
| AB-03 | P2  | Thiếu xác nhận bỏ thay đổi và chính sách reset bản nháp chưa thống nhất                | Runtime: form phòng trên desktop/mobile và form triệu chứng đóng ngay khi đã sửa. Phòng mở lại có tên trống; tạo nhân viên mở lại vẫn còn “Nháp nhân viên” dù đã bấm Hủy                                                                                                 |
| AB-04 | P2  | Mất ngữ cảnh khi đi trang khác rồi Back                                                | Runtime: Tài khoản đang tìm “QA User 2” → Khoa/phòng → Back: ô tìm kiếm trống, request về page=1 không còn search. Lọc/trang dùng state cục bộ; Nhật ký/Báo cáo cũng không có cơ chế lưu ngữ cảnh theo trang (xác minh code, chưa tái hiện Back riêng từng trang)        |
| AB-05 | P2  | Ngữ cảnh giữa tab chưa được tách/giữ đúng                                              | Runtime: Lịch bác sĩ đang xem 30/11–06/12 → Ca quầy → Lịch bác sĩ trở về 23/11–29/11. Khoa/phòng đang trang 2 → Đã lưu trữ vẫn trang 2, hiện phần tử thứ 11 của danh sách mới                                                                                            |
| AB-06 | P2  | Làm mới/thử lại sau khi có dữ liệu không báo trạng thái đang tải và không khóa bấm lặp | Runtime: Làm mới với API chậm vẫn giữ 7 dòng, không spinner. Code useAdminData chỉ định nghĩa loading bằng việc chưa có result, không có refreshing/isFetching. Đây không phải lỗi mất dữ liệu: refresh lỗi có alert và vẫn giữ dữ liệu cũ                               |
| AB-07 | P2  | Xóa ngày ở chế độ Tùy chọn làm báo cáo chuyển ngầm sang toàn thời gian                 | Runtime: xóa RangePicker → request /admin/reports/summary không có startDate/endDate, trong khi lựa chọn vẫn là Tùy chọn. Không có xác nhận/chặn khoảng chưa đủ                                                                                                          |
| AB-08 | P2  | Thông báo lỗi backend chưa thống nhất giữa các thao tác                                | Code: nhiều catch ở tạo nhân viên/đổi mật khẩu/tạo ca/lưu cấu hình/quy tắc chỉ đọc err.response.data.message; transport thực tế dùng HttpError.data. Đổi vai trò và lifecycle phòng đã dùng adminErrorMessage. Chưa ép lỗi validation riêng cho từng form trong lượt này |
| AB-09 | P2  | Xuất báo cáo chưa có khóa pending, còn dùng message tĩnh                               | Xác minh code Analytics: nút export không disabled/loading trong lúc chờ, handler không chặn gọi lặp và import message trực tiếp. Chưa thực hiện tải CSV/bấm export lặp; không kết luận cảnh báo runtime từ bản production                                               |

P1 ở đây chỉ ảnh hưởng tính an toàn của thao tác và dữ liệu nháp; không có thao tác ghi/xóa bệnh nhân thật trong kiểm tra. Hai POST được ghi nhận tại fixture, không khẳng định backend thật đã tạo hai phòng: kiểm tra mã trùng có thể từ chối một request nhưng vẫn để lại trải nghiệm thông báo mâu thuẫn.

## Ma trận theo trang

| Trang      | Đã rà                                                                                                                                       | Cần sửa/đối chiếu tiếp                                                                                                                            |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tổng quan  | Code luồng refresh và tải vận hành                                                                                                          | Phản hồi refreshing/error của từng khối; không tái hiện riêng toàn bộ widget                                                                      |
| Tài khoản  | Runtime: trang 2, tìm kiếm về trang 1, retry, Back mất search, giữ nháp sau Hủy. Code: tạo/sửa, khóa tài khoản, reset mật khẩu, đổi vai trò | AB-01/02/03/04/06/08; popup đổi vai trò đã có roleSaving và chặn đóng, có thể dùng làm mẫu                                                        |
| Khoa/phòng | Runtime: mất nháp không hỏi, submit lặp, callback muộn đóng phiếu mới, pagination mang sang tab lưu trữ; kiểm tra mobile đóng nháp          | AB-01/02/03/05. Luồng tạm dừng/lưu trữ/khôi phục có pending và kiểm tra backend từ các lượt trước, không được làm mất khi chuẩn hóa form          |
| Lịch trực  | Runtime: tuần bị reset khi đổi tab qua lại. Code: form phân ca/hủy ca                                                                       | AB-01/02/03/05/08. Phân biệt tuần/phòng chung với bộ lọc phòng/quầy theo từng tab                                                                 |
| Phân tích  | Runtime: bỏ khoảng ngày ở Tùy chọn gửi query toàn thời gian. Code: export và Promise.all bốn nguồn dữ liệu                                  | AB-04/06/07/09. Một nguồn báo cáo lỗi làm cả gói Promise.all thất bại; cần quyết định hiển thị từng khối hay toàn trang, không tự đổi trong audit |
| Nhật ký    | Runtime: từ khóa Department được gửi với page=1. Code: role/action filter reset page và popup chi tiết                                      | AB-04/06; popup chỉ đọc không cần cảnh báo chưa lưu                                                                                               |
| Cấu hình   | Runtime: đóng form triệu chứng đã nhập không có xác nhận. Code: form cấu hình/quy tắc và thao tác xóa                                       | AB-01/02/03/08. Reset dữ liệu theo bản ghi/giá trị mặc định ở các form này đã được sửa trước, cần giữ nguyên                                      |

## Những phần đang đúng

- Tài khoản gửi đúng page=2 khi chuyển trang; tìm kiếm mới reset về page=1 và giữ từ khóa trong request. Nhật ký tìm kiếm cũng reset về page=1.
- Bộ lọc vai trò/trạng thái của Tài khoản và vai trò/hành động của Nhật ký đều setPage(1) theo code.
- useAdminData dùng sequence và queryKey để không nhận phản hồi đọc cũ sang ngữ cảnh khác. Không kết luận có lỗi race đọc chỉ vì chưa có spinner.
- Khi refresh lỗi, 7 dòng cũ vẫn còn và có alert; bấm Thử lại tải được và xóa alert. Cần bổ sung trạng thái đang làm mới thay vì bỏ dữ liệu cũ để hiện skeleton.
- Form đổi vai trò có roleSaving, khóa đóng/mask/Escape khi lưu và lỗi inline; lifecycle phòng có pending và backend kiểm tra lại điều kiện.
- Form phòng mới reset các trường khi mở lại; khác biệt với tạo tài khoản là vấn đề chính sách bỏ nháp, không phải mọi form đều đang reset sai.
- Popup chi tiết nhật ký chỉ đọc không cần dirty guard. Không nên gắn cảnh báo bỏ nháp vào mọi popup một cách máy móc.

## Thứ tự khắc phục đề xuất

### Đợt A — An toàn thao tác (AB-01, AB-02)

Một cơ chế mutation chung có khóa đồng bộ chống bấm lặp, pending theo thao tác/đối tượng và xử lý lỗi. Trong lúc đang gửi, vô hiệu hóa submit và thống nhất cách đóng popup. Kết quả async phải gắn phiên form/đối tượng, không được tác động phiếu khác được mở sau đó. Các xác nhận quan trọng giữ thông tin đối tượng; backend vẫn là nơi kiểm tra quyền, xung đột và điều kiện nghiệp vụ.

Nghiệm thu: 2–3 lần bấm liên tiếp chỉ có một request đang thực hiện; không đóng/đổi đối tượng tùy ý khi lưu; phản hồi cũ không đóng hoặc reset form mới; lỗi giữ dữ liệu nhập và cho thử lại.

### Đợt B — Dữ liệu nháp và ngữ cảnh (AB-03, AB-04, AB-05)

Định nghĩa đóng/Hủy/Escape/mask/đổi trang khi đã thay đổi: hỏi “Tiếp tục chỉnh sửa / Bỏ thay đổi”, hoặc một chính sách rõ ràng tương đương. Xác nhận bỏ thì mở lại bản sạch; form sửa lấy đúng snapshot bản ghi, không nhảy theo polling. Giữ search/filter/page khi Back theo trang; bộ lọc không nhạy cảm có thể đưa vào URL, từ khóa định danh cần cân nhắc lưu trong bộ nhớ phiên thay vì URL. Tab danh sách dùng trang riêng hoặc reset trang 1 khi đổi tập dữ liệu. Lịch giữ tuần chung và bộ lọc hợp lệ theo tab.

Nghiệm thu: nháp không mất thầm lặng; Hủy đã xác nhận không giữ dữ liệu ngoài ý muốn; Back khôi phục đúng tìm kiếm/lọc/trang; chuyển tab không xem nhầm tuần hoặc mang số trang của tập khác.

### Đợt C — Trạng thái tải, lỗi và báo cáo (AB-06 đến AB-09)

Tách initialLoading / refreshing / mutating / error; giữ dữ liệu cũ khi làm mới, hiển thị đang cập nhật và chặn thử lại trùng. Phân biệt “lưu thành công” với “tải lại danh sách thất bại” để không khiến Admin bấm lưu lần nữa. Dùng chung cách đọc lỗi HttpError; gắn lỗi trường nếu backend có thông tin tương ứng. Khoảng ngày chưa đủ không được ngầm gửi toàn thời gian. Export có pending và thông báo theo App context.

Nghiệm thu: API chậm nhìn thấy phản hồi; lỗi refresh không biến thành empty; retry không tạo request chồng; khoảng ngày thiếu có thông báo; lỗi backend có nội dung phù hợp và không mất nháp.

### Đợt D — Regression

Bổ sung kiểm tra HTTP controller + proxy cho hợp đồng mới (tránh lặp khoảng trống kiểm thử archived trước đây), UI với API trì hoãn/thất bại/phản hồi đảo thứ tự và keyboard/mobile. Các kịch bản trạng thái quyền/tài khoản chạy trên dữ liệu QA cô lập; không dùng tài khoản thật để thử khóa/reset/đổi quyền.

## Nguồn và bằng chứng

- hooks/use-admin.ts:18–51: refresh, sequence/queryKey và loading.
- components/admin/admin-workspace.tsx:307,321,356,370: các mutation tài khoản; :590/:677: đóng form; :1022: lưu phòng; :1193/:1250: tab/phân trang; :1452/:1482: tạo ca; :1615: key remount grid; :1826: lưu quy tắc.
- components/admin/admin-shift-grid.tsx: tuần và bộ lọc nội bộ.
- components/admin/admin-audit-section.tsx: search/filter/page và popup chỉ đọc.
- components/admin/admin-analytics-section.tsx:34 Promise.all; :63–81 export; :208–210 clear ngày.
- components/admin/admin-load-error.tsx:22 retry.
- lib/api/http.ts: HttpError.data; các catch dùng adminErrorMessage và err.response cần đối chiếu.

Harness: tests/admin-behavior.audit.cjs, chạy bằng Node và Chromium hiện có, Next production + API fixture cục bộ. Đã thực hiện desktop 1440px và mobile 390px (mobile chỉ kiểm tra đóng nháp phòng); không có đủ bằng chứng để ghi đã kiểm mọi hành vi trên mọi breakpoint.

Bằng chứng dữ liệu: [behavior-findings.json](ADMIN_BEHAVIOR_AUDIT_EVIDENCE_2026-11-26.json). Lượt mở rộng quan sát 17 kết quả, gồm cả hành vi đúng. Source code đã rà 7 trang; runtime đã thao tác 6 trang (không có Tổng quan). Console fixture không ghi lỗi runtime. Không chạy lint/build/test sản phẩm mới vì không đổi code sản phẩm; đây là audit hành vi, không phải xác nhận regression đã được sửa.

## Cập nhật sau audit — 26/11/2026

Người dùng đã yêu cầu sửa. AB-01 đến AB-09 đã được xử lý ở đợt triển khai tiếp theo, không dùng các phát hiện phía trên làm mô tả hiện trạng sau sửa. [Chi tiết thay đổi và kiểm chứng](../technical/ADMIN_BEHAVIOR_FIXES_2026-11-26.md). Harness audit ghi nhận hành vi cũ là tài liệu điều tra, không phải bài kiểm tra pass/fail của UI mới; dùng tests/admin-behavior.browser.cjs để hồi quy.
