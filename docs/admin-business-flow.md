# Business Flow — Quản trị Ez-HealthCare

Phiên bản 0.4 | 2026-11-26 | BF-02 đã chốt và triển khai; BF-03 tạm dừng/lưu trữ đang phân tích, có hai quyết định đã xác nhận

Đối chiếu dashboard `feat-admin` và API `feat-eta` trong workspace. Bằng chứng là đọc mã nguồn và ca kiểm thử hiện có. Các ca nghiệm thu dưới đây chưa chạy E2E.

## Mục tiêu và phạm vi

Admin duy trì tài khoản và dữ liệu vận hành để các vai trò khác làm việc đúng quyền, đúng phòng, đúng ca. Kế hoạch dashboard ghi nhận phạm vi bốn vai trò PATIENT, NURSE (kiêm tiếp nhận), DOCTOR và ADMIN. RECEPTIONIST cũ vào workspace NURSE. Admin quản trị hệ thống, không thao tác lâm sàng. Quyền xem dữ liệu định danh trong báo cáo cần quyết định riêng.

| Phạm vi                            | Luồng                                                                                  | Căn cứ                                                                                  |
| ---------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| PV-01 · Quản trị lõi đề xuất       | BF-01 đến BF-04                                                                        | UC-ADM-01/02/03 và phạm vi dashboard đã ghi nhận                                        |
| PV-02 · Kiểm soát vận hành đề xuất | BF-05 đến BF-07                                                                        | Màn hình hiện có và UC-ADM-05; quyền xuất chi tiết đang mở                              |
| PV-03 · Mở rộng cần xác nhận       | Giá dịch vụ có phiên bản, giám sát telemetry và mô phỏng, mẫu thông báo, RBAC tùy biến | Kế hoạch API UC-ADM-01/03/04/05; chưa xác nhận đây là điều kiện nghiệm thu bản hiện tại |

**Thuật ngữ.** Quota phòng là giới hạn mặc định của danh mục phòng; quota ca là giới hạn ghi trên lịch bác sĩ. Ca quầy phân công nhân viên theo ngày và khung trực. Nhật ký quản trị dùng để truy vết thay đổi. Báo cáo tổng hợp dùng để theo dõi vận hành, còn CSV theo lượt có thể chứa dữ liệu nhận diện bệnh nhân.

## Luồng hiện có và tiêu chí nghiệm thu

| Luồng                                          | Tác nhân, điểm vào và kết quả                                                                                                                                                   | Ngoại lệ, khoảng trống và quy tắc đề xuất                                                                                                                                                                                                                                                                                          | Nghiệm thu                                                                                                                                                                                                                                                                                                   |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **BF-01 · Truy cập Admin**                     | Admin có tài khoản hoạt động đăng nhập tại form chung. Dashboard điều hướng theo danh tính; controller Admin có bảo vệ đăng nhập và vai trò.                                    | **BR-01:** phiên thiếu, hết hạn hoặc bị thu hồi không được truy cập. Tài khoản khác không vào Admin qua URL trực tiếp hoặc API. Admin không có quyền lâm sàng.                                                                                                                                                                     | **AC-01:** đúng mật khẩu vào đúng trang; sai mật khẩu ở lại form; refresh giữ phiên hợp lệ; logout chặn truy cập lại; đối chiếu từ chối ở cả trang và API theo vai trò.                                                                                                                                      |
| **BF-02 · Quản lý tài khoản**                  | Admin tìm, tạo, sửa hồ sơ, kích hoạt/vô hiệu hóa và đặt lại mật khẩu. Vô hiệu hóa/reset thu hồi phiên; JWT xác minh trạng thái tài khoản và phiên.                              | **BR-02:** dữ liệu định danh trùng phải bị từ chối. API cấm tự vô hiệu hóa với 400; TC-ADM-ERR-03 kỳ vọng 403 khi là Admin cuối cùng. Cần chốt quy tắc và kết quả công khai. Đặt lại mật khẩu hiện nhận ID người dùng; cần chốt phạm vi tài khoản được reset, đặc biệt tài khoản bệnh nhân và Admin khác.                          | **AC-02:** tạo nhân viên đúng vai trò; từ chối dữ liệu trùng; phiên đang mở mất quyền sau khóa/reset; tài khoản khôi phục đăng nhập theo chính sách; không để hệ thống mất Admin hoạt động cuối cùng, kể cả khi hai Admin thao tác đồng thời.                                                                |
| **BF-03 · Quản lý khoa/phòng**                 | Admin tạo hoặc cập nhật phòng với mã, loại, thời gian phục vụ và quota. Mã trùng bị từ chối.                                                                                    | **BR-03:** phòng mới phải xuất hiện ở đúng nơi nghiệp vụ, theo loại phòng; phòng khám mới cần điều kiện vận hành như có ca hợp lệ để nhận bệnh nhân. Cần chốt cách ngừng sử dụng phòng còn lịch/hàng đợi và giữ lịch sử.                                                                                                           | **AC-03:** tạo phòng hôm nay, thấy phòng ở danh sách phù hợp và chọn được khi đủ điều kiện; mã trùng bị từ chối; thay đổi phòng đang có lịch hoặc lượt chờ tuân theo quy tắc đã chốt.                                                                                                                        |
| **BF-04 · Xếp lịch bác sĩ và ca quầy**         | Admin phân công ngày/ca, bác sĩ/phòng hoặc nhân viên/quầy. API kiểm tra trùng bác sĩ, phòng, quầy và nhân viên; bác sĩ chỉ xếp vào phòng CONSULTATION. Dashboard có tạo và xóa. | **BR-04:** quota nhập trên ca phải tác động đến phát vé nếu giữ chức năng quota ca. API lưu `maxQuota`, nhưng nhánh cấp vé kiểm tra `department.maxQuotaPerSlot`; chưa thấy dùng quota ca trong luồng đó. Xóa ca cần xử lý lượt đã gán/quầy đang phục vụ; cần chốt actor ca quầy NURSE/RECEPTIONIST theo vai trò kiêm nhiệm.       | **AC-04:** tạo ca và mở đúng bàn làm việc; trùng người/phòng/quầy bị từ chối, gồm gửi đồng thời; bác sĩ hết hoạt động hoặc sai loại phòng bị chặn theo chính sách đề xuất; đặt quota ca khác quota phòng và kiểm thử ngay trước/sau giới hạn; xóa ca đang dùng phải có phản hồi theo chính sách đã xác nhận. |
| **BF-05 · Cấu hình hàng đợi và sàng lọc**      | Admin xem/sửa cấu hình và tạo/sửa/xóa quy tắc sàng lọc; có ghi audit. Luồng sàng lọc có truy vấn quy tắc cờ đỏ.                                                                 | **BR-05:** chỉ cho áp dụng giá trị hợp lệ và phải thấy thay đổi ở luồng tiếp nhận/sàng lọc. `BR-QUEUE-PRIORITY` tăng phiên bản khi lưu và chỉ kiểm tra dữ liệu JSON ở mức đối tượng; chưa tìm thấy luồng hàng đợi đọc khóa này hoặc thao tác rollback. Không suy ra toàn bộ trường của quy tắc có hiệu lực từ việc lưu thành công. | **AC-05:** cấu hình sai kiểu/giá trị bị từ chối; Thay đổi hợp lệ tác động đúng lên lượt thử; quy tắc cờ đỏ bật/tắt cho kết quả kiểm chứng được; nếu có rollback, phục hồi phiên bản đã chọn và thấy tác động tương ứng.                                                                                      |
| **BF-06 · Tổng quan, báo cáo và xuất dữ liệu** | Admin xem số liệu lượt khám, báo cáo khoa/phòng, ETA và nguy cơ; có CSV. CSV đang chứa tên, điện thoại, triệu chứng, NEWS2 và lý do cấp cứu theo lượt.                          | **BR-06:** mặc định đề xuất báo cáo và xuất tổng hợp. Chỉ mở xuất theo lượt nếu có mục đích, quyền và trường dữ liệu được duyệt. Cần chốt định nghĩa KPI, ngày nghiệp vụ và cách đếm lượt đổi phòng; tránh cộng trùng khi đối soát.                                                                                                | **AC-06:** đối chiếu bảng và CSV với dữ liệu seed, gồm lượt chuyển phòng, ngày biên và tập rỗng; kiểm tra phạm vi lọc và dữ liệu đầu ra; xuất chi tiết nếu được duyệt phải bị chặn với tài khoản thiếu quyền và có nhật ký.                                                                                  |
| **BF-07 · Tra cứu nhật ký quản trị**           | Admin lọc nhật ký theo dữ liệu có sẵn. Có ghi cho nhiều thao tác tài khoản, cấu hình, quy tắc, cập nhật phòng và xóa lịch.                                                      | **BR-07:** truy được ai làm, khi nào, thao tác gì, đối tượng nào và kết quả. Chưa thấy ghi audit ở tạo phòng, tạo lịch bác sĩ và xuất CSV trong các hàm đã kiểm tra. Cần xác định thao tác bắt buộc ghi và trường nhạy cảm không đưa vào nhật ký.                                                                                  | **AC-07:** chạy từng thao tác đã chốt, tìm được sự kiện theo actor/đối tượng/thời gian; mật khẩu và token không xuất hiện; thử lại hoặc lỗi ghi không tạo lịch sử gây hiểu nhầm.                                                                                                                             |

```mermaid
flowchart TD
  A["Đăng nhập"] --> B{"Phiên hợp lệ và có quyền Admin?"}
  B -- "Không" --> C["Từ chối truy cập"]
  B -- "Có" --> D["Mở khu vực quản trị"]
  D --> E{"Xem dữ liệu hay thay đổi vận hành?"}
  E -- "Xem hoặc xuất" --> F{"Đúng phạm vi dữ liệu?"}
  F -- "Có" --> G["Trả báo cáo hoặc nhật ký được phép"]
  F -- "Không" --> C
  E -- "Thay đổi" --> H{"Dữ liệu và trạng thái phù hợp?"}
  H -- "Không" --> I["Báo lý do và giữ trạng thái cũ"]
  H -- "Có" --> J["Áp dụng thay đổi và ghi lịch sử theo quy tắc"]
  J --> K["Kiểm tra tác động tại luồng vận hành"]
```

## Phương án chốt phạm vi

| Phương án                          | Cam kết nghiệm thu                                                                                                                                                                                       | Đánh đổi                                                                                                                   |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **A · Quản trị lõi**               | AC-01 đến AC-04, kèm audit tối thiểu cho khóa/reset và thay đổi ca/phòng. Dùng báo cáo tổng hợp để kiểm tra vận hành. Chức năng cấu hình hoặc xuất chi tiết chưa đạt thì không đưa vào phạm vi bàn giao. | Ít phụ thuộc nhất; cần công bố rõ phần UC-ADM chưa bàn giao.                                                               |
| **B · Quản trị vận hành, đề xuất** | AC-01 đến AC-07. Chứng minh tác động của quota, ca quầy, cấu hình và sàng lọc. Báo cáo tổng hợp là mặc định. Chỉ mở xuất chi tiết theo quyết định Q-02.                                                  | Cần dữ liệu kiểm thử liên vai trò, thêm công sức đối soát báo cáo và audit.                                                |
| **C · Bám đầy đủ UC-ADM**          | Phương án B cộng phần PV-03 đã xác nhận, mỗi mục có Business Flow và nghiệm thu riêng trước triển khai.                                                                                                  | Phạm vi tăng đáng kể; cần chốt người dùng, dữ liệu và mục tiêu riêng cho giá, mô phỏng, giám sát, thông báo và quyền động. |

## Trình tự nghiệm thu đề xuất

| Mốc                          | Liên kết     | Bằng chứng hoàn thành                                                                     |
| ---------------------------- | ------------ | ----------------------------------------------------------------------------------------- |
| M1 · Danh tính và tài khoản  | AC-01, AC-02 | E2E trình duyệt với Admin và vai trò khác; test API và phiên bị thu hồi                   |
| M2 · Ca làm việc có tác động | AC-03, AC-04 | E2E Admin → tiếp nhận → phòng khám, thêm ngưỡng quota, ca đang dùng và xung đột đồng thời |
| M3 · Cấu hình có tác động    | AC-05        | Bộ dữ liệu trước/sau và rollback nếu nằm trong phạm vi chốt                               |
| M4 · Báo cáo và nhật ký      | AC-06, AC-07 | Đối soát bộ dữ liệu đã biết, kiểm tra trường CSV và tra cứu lịch sử thao tác              |

## Quyết định cần xác nhận

| Mã   | Quyết định                                                                                                                                                                     | Ảnh hưởng           |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------- |
| Q-01 | Chọn A, B hay C. Các mục UC-ADM ngoài phương án đã chọn có thuộc yêu cầu nộp đồ án không?                                                                                      | Phạm vi PV-01/02/03 |
| Q-02 | Admin chỉ cần số liệu tổng hợp hay cần xuất theo lượt có thông tin nhận diện? Nếu cần, ai được xuất và những trường nào là bắt buộc?                                           | BF-06/07            |
| Q-03 | Khi đổi/xóa ca đang có lượt, ưu tiên khóa thay đổi hay cho tái phân công có xác nhận? Quota ca có ghi đè quota phòng không, và ca quầy cấp cho NURSE, RECEPTIONIST hay cả hai? | BF-03/04            |

**GD-01:** Phương án B, quota ca ghi đè quota phòng khi có ca hợp lệ, và chặn xóa ca đang phục vụ là giả định đề xuất để lập bộ nghiệm thu. Chưa có xác nhận của chủ nghiệp vụ. Quy tắc bảo vệ Admin cuối cùng đã được chốt và triển khai tại BF-02 bản 0.3. Phạm vi reset và tiêu chí ngừng sử dụng phòng giữ câu hỏi riêng.

## Nguồn đối chiếu

Các đường dẫn tính từ thư mục chứa tài liệu; số dòng theo bản đã đọc.

- [Kế hoạch dashboard](../IMPLEMENTATION_PLAN.md#delivery-hiện-tại--a-bốn-workspace-theo-role-2026-10-17), dòng 7–13; [điểm vào dashboard](../app/dashboard/page.tsx#L11); [danh mục menu Admin](../lib/constants/workspaces.ts#L44).
- [Kế hoạch API](../../ez-healthcare-api/IMPLEMENTATION_PLAN.md#L226), dòng 226–235 và 264–268; [đặc tả kiểm thử Admin](../../ez-healthcare-api/TEST_CASES_SPECIFICATION.md#L504), gồm TC-ADM-01/02 và TC-ADM-ERR-01/02/03.
- [Màn hình vận hành Admin](../components/admin/admin-workspace.tsx#L116); [dịch vụ dashboard](../services/admin.service.ts#L180); [controller và vai trò](../../ez-healthcare-api/src/admin/admin.controller.ts#L39); [xác minh JWT và phiên](../../ez-healthcare-api/src/auth/strategies/jwt.strategy.ts#L30).
- [Xử lý tài khoản, phòng, ca và cấu hình](../../ez-healthcare-api/src/admin/admin.service.ts#L118), xem thêm dòng 230, 297, 373, 440, 485 và 624; [kiểm tra quota ở cấp vé](../../ez-healthcare-api/src/visit/reception.service.ts#L1132); [quy tắc cờ đỏ](../../ez-healthcare-api/src/triage/triage-dag.service.ts#L126).
- [Audit, báo cáo và CSV](../../ez-healthcare-api/src/admin/admin.service.ts#L780), xem thêm dòng 817 và 1060; [test đơn vị Admin](../../ez-healthcare-api/src/admin/admin.service.spec.ts#L239); [test va chạm lịch](../../ez-healthcare-api/test/phase-c.e2e-spec.ts#L692); [test quyền Admin trên dashboard](../tests/phase-b-browser.mjs#L202). Các test có sẵn là căn cứ về phạm vi kiểm thử, chưa xác nhận kết quả chạy trên cặp nhánh hiện tại.

## BF-02 — Bổ sung nghiệp vụ thay đổi vai trò (25/11/2026)

Phần này cập nhật riêng BF-02. Các mô tả phạm vi và giả định của bản 0.1 ở các mục khác chưa được tái xác minh toàn bộ trong đợt này; không dùng mô tả NURSE kiêm tiếp nhận của bản cũ để suy ra vai trò hiện tại. Code hiện có workspace Lễ tân riêng.

### Quyết định đã xác nhận và hiện trạng

| Nội dung                                                                      | Nguồn / Trạng thái                                                     |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Tài khoản được tạo là Patient không được chuyển thành nhân viên hoặc Admin    | Người dùng yêu cầu ngày 25/11/2026; đã chốt phạm vi này.               |
| Admin khác được nâng nhân viên lên Admin, có xác nhận riêng và lý do bắt buộc | Người dùng chọn rõ phương án này ngày 25/11/2026; đã chốt.             |
| Có thể sửa vai trò qua form hiện tại, bao gồm Admin                           | Đã đọc UI và backend; mô tả hiện trạng, không phải quy tắc đã an toàn. |
| Đổi giữa các vai trò nhân viên sau khi bàn giao công việc                     | GD-02 đã được xác nhận qua yêu cầu áp dụng tiếp theo; đã triển khai.   |
| Bảo vệ Admin cuối cùng, chặn tự hạ quyền và thu hồi phiên khi đổi quyền       | GD-03 đã được xác nhận qua yêu cầu áp dụng tiếp theo; đã triển khai.   |

**Ảnh chụp hiện trạng trước khi triển khai (đã được xử lý ở bản 0.3):** Controller quản trị chỉ cho Admin truy cập. Tuy nhiên, xử lý sửa tài khoản hiện gán vai trò mới trực tiếp; DTO chấp nhận enum vai trò, chưa phân biệt Patient/nhân viên và chưa kiểm tra công việc phụ thuộc. Form sửa còn cung cấp lựa chọn Admin trong danh sách thông thường. Chưa có bước xác nhận riêng/lý do nâng Admin; audit sửa tài khoản lưu nội dung cập nhật nhưng chưa ghi đầy đủ vai trò trước/sau và lý do chuyên biệt. Nhánh sửa này không thu hồi phiên khi đổi vai trò. Xác minh JWT đọc người dùng từ dữ liệu hiện tại ở mỗi request, nên không được giả định quyền cũ giữ nguyên đến khi token hết hạn.

Trước đợt triển khai, User chỉ lưu vai trò hiện tại. Bản 0.3 đã bổ sung nguồn gốc cố định và đối soát dữ liệu TLCN từ bằng chứng seed/backup. Vì yêu cầu nhấn mạnh “lúc đầu tạo là Patient”, dữ liệu cũ đã từng đổi vai trò cần đối soát nguồn tạo/lịch sử; không tự suy đoán hay đổi dữ liệu. Khoảng trống của BR-02-R01 đã được xử lý cho dữ liệu local qua bằng chứng cụ thể; tài khoản cũ khác không đủ bằng chứng sẽ giữ trạng thái chưa xác minh và không được đổi quyền.

### Ma trận chuyển vai trò

| Nguồn                                  | Đích                             | Quy tắc                                                                                                            |
| -------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Patient                                | Patient                          | Giữ cố định; vẫn được sửa các thông tin hợp lệ khác.                                                               |
| Patient                                | Bất kỳ vai trò nhân viên / Admin | Cấm; chặn cả yêu cầu gửi trực tiếp, không chỉ khóa giao diện.                                                      |
| Nhân viên                              | Patient                          | GD-02: không cho chuyển để tránh trộn quyền và lịch sử khám với lịch sử công tác.                                  |
| Bác sĩ / Điều dưỡng / Lễ tân / KTV CLS | Một vai trò nhân viên khác       | GD-02: Admin thực hiện sau kiểm tra và bàn giao công việc. Đổi vai trò không tự chứng minh người đó đủ chuyên môn. |
| Nhân viên                              | Admin                            | Admin khác thực hiện; thao tác cấp quyền riêng, xác nhận rõ và lý do bắt buộc.                                     |
| Admin                                  | Một vai trò nhân viên            | GD-03: Admin khác thực hiện; không được làm mất Admin hoạt động cuối cùng.                                         |
| Admin                                  | Chính tài khoản mình             | GD-03: không tự hạ quyền hoặc tự khóa qua bất kỳ đường sửa nào.                                                    |

Vai trò cấp cứu đang để sau theo phạm vi đã trao đổi; không tự bổ sung quyền đổi sang vai trò đó trong đề xuất này.

### Luồng thay đổi vai trò

Mục đích: thay quyền truy cập đúng người, không làm mất người phụ trách lịch trực, hàng đợi hoặc ca đang xử lý.

Tác nhân: Admin đang hoạt động. Điểm bắt đầu: mở tài khoản cần quản lý. Kết quả thành công: vai trò được cập nhật, lịch sử được ghi và người được đổi đăng nhập lại với quyền mới theo GD-03. Khi lỗi hoặc hủy: giữ vai trò cũ; không tự hủy lịch hay chuyển ca bệnh.

| Bước | Ai             | Hành động / Phản hồi                                                                                                                                           |
| ---- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Admin          | Mở tài khoản; hệ thống nhận diện Patient hoặc nhân viên theo căn cứ hợp lệ. Patient thấy vai trò cố định.                                                      |
| 2    | Admin          | Với nhân viên, chọn vai trò đích; hệ thống kiểm tra quyền thực hiện và đối tượng được đổi.                                                                     |
| 3    | Hệ thống       | Theo GD-02/03: kiểm tra lịch trực, quầy, công việc và ca còn phụ trách; kiểm tra tác động đến số Admin hoạt động. Nếu vướng, nêu rõ điều kiện cần xử lý trước. |
| 4    | Admin          | Bàn giao/xếp lại công việc nếu có. Khi đích là Admin, mở xác nhận cấp quyền riêng, nhập lý do; không cấp quyền chỉ bằng một lần lưu hồ sơ.                     |
| 5    | Hệ thống       | Kiểm tra lại điều kiện tại thời điểm xác nhận. Nếu không còn hợp lệ, từ chối và giữ quyền cũ.                                                                  |
| 6    | Hệ thống       | Cập nhật vai trò và ghi lịch sử; theo GD-03 thu hồi phiên của tài khoản được đổi. Không thay đổi hồ sơ bệnh án, chữ ký hoặc tác giả thao tác lịch sử.          |
| 7    | Người được đổi | Đăng nhập lại; vào đúng workspace mới. Màn hình và thao tác cũ không còn được phép theo quyền mới.                                                             |

Ví dụ phụ thuộc cần bàn giao theo GD-02: bác sĩ còn lịch tương lai hoặc đang khám/chờ kết quả để kết luận; lễ tân còn ca quầy hoặc vé đang phục vụ; điều dưỡng còn phiếu sàng lọc/phân phòng đang xử lý; KTV còn chỉ định CLS đang nhận thực hiện. Backend đã có kiểm tra các phụ thuộc lưu trong dữ liệu. Riêng phần KTV nhập dở chưa lưu chưa có người nhận việc được lưu, nên cần xác nhận bàn giao thủ công; giới hạn được mô tả trong tài liệu triển khai.

```mermaid
flowchart TD
  A["Admin mở tài khoản"] --> B{"Tài khoản Patient?"}
  B -->|Có| C["Giữ cố định vai trò Patient"]
  B -->|Không| D["Chọn vai trò nhân viên đích"]
  D --> E{"Còn công việc phụ thuộc / vi phạm bảo vệ Admin?"}
  E -->|Có| F["Nêu lý do chặn; bàn giao trước"]
  E -->|Không| G{"Đích là Admin?"}
  G -->|Có| H["Admin khác xác nhận riêng và nhập lý do"]
  G -->|Không| I["Xác nhận đổi vai trò"]
  H --> J["Kiểm tra lại điều kiện khi ghi nhận"]
  I --> J
  J --> K{"Vẫn hợp lệ?"}
  K -->|Không| L["Giữ quyền cũ và thông báo"]
  K -->|Có| M["Cập nhật, ghi lịch sử và thu hồi phiên theo GD-03"]
  M --> N["Đăng nhập lại theo vai trò mới"]
```

### Quy tắc và nghiệm thu bổ sung

| Mã        | Quy tắc                                                                                                                             | Trạng thái                |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| BR-02-R01 | Patient cố định vai trò theo loại tài khoản lúc tạo; không được vượt qua bằng gửi yêu cầu trực tiếp.                                | Đã chốt và triển khai.    |
| BR-02-R02 | Nâng nhân viên lên Admin chỉ do Admin khác thực hiện, có xác nhận riêng và lý do không rỗng.                                        | Đã chốt và triển khai.    |
| BR-02-R03 | Đổi vai trò nhân viên không tự hủy/chuyển lịch, ca bệnh hoặc công việc; phải bàn giao trước.                                        | GD-02 đã chốt và áp dụng. |
| BR-02-R04 | Không tự hạ quyền/tự khóa, không hạ quyền hoặc khóa Admin hoạt động cuối cùng, kể cả thao tác đồng thời và các đường sửa khác nhau. | GD-03 đã chốt và áp dụng. |
| BR-02-R05 | Đổi quyền có hiệu lực nhất quán; thu hồi phiên tài khoản được đổi và yêu cầu đăng nhập lại.                                         | GD-03 đã chốt và áp dụng. |
| BR-02-R06 | Ghi người thực hiện, người được đổi, quyền trước/sau, lý do và thời điểm; không viết lại danh tính/vai trò của thao tác lịch sử.    | GD-03 đã chốt và áp dụng. |

| Mã        | Cho / Khi / Thì                                                                                                                                                                    |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-02-R01 | Cho Patient / Khi Admin sửa thông tin / Thì vai trò vẫn là Patient; gửi trực tiếp vai trò khác bị chặn và dữ liệu không đổi.                                                       |
| AC-02-R02 | Cho nhân viên / Khi Admin khác chọn nâng Admin / Thì phải xác nhận riêng và nhập lý do; hủy hoặc thiếu lý do không đổi quyền.                                                      |
| AC-02-R03 | Theo GD-02: cho người còn công việc phụ thuộc / Khi đổi vai trò / Thì bị chặn với thông tin cần bàn giao; sau bàn giao hợp lệ mới đổi được.                                        |
| AC-02-R04 | Theo GD-03: cho Admin cuối cùng hoặc thao tác tự hạ quyền/tự khóa / Khi gửi qua bất kỳ đường cập nhật / Thì bị chặn; hai yêu cầu đồng thời cũng không làm mất hết Admin hoạt động. |
| AC-02-R05 | Theo GD-03: cho phiên cũ của tài khoản được đổi / Khi đổi thành công / Thì phiên cũ bị thu hồi; đăng nhập lại được đúng quyền, lịch sử cũ vẫn giữ nguyên.                          |

### Câu hỏi còn mở và bước tiếp theo

- Người dùng đã yêu cầu áp dụng sau phần phân tích và xác nhận cấp Admin. GD-02/GD-03 được chốt trong lượt đó; giữ mã để truy vết quyết định.
- Cần đối soát nguồn tạo cho tài khoản cũ từng thay đổi vai trò. Không suy ngược chắc chắn từ vai trò hiện tại hoặc chỉ từ việc có lịch sử khám.
- Khi thực hiện code, phải áp dụng quy tắc ở cả giao diện và backend, rà các đường sửa trạng thái/vai trò có thể bỏ qua chốt chặn. Bản 0.3 đã áp dụng các chốt chặn ở frontend, backend và migration. Giới hạn Lab chưa có người nhận việc cho phần nhập dở chưa lưu được ghi trong tài liệu triển khai.

Nguồn đã đọc ngày 25/11/2026: `components/admin/admin-workspace.tsx`; API `src/admin/admin.controller.ts`, `src/admin/admin.service.ts`, `src/admin/dto/update-staff-user.dto.ts`, `src/database/entities/user.entity.ts`, `src/auth/strategies/jwt.strategy.ts`, `src/auth/guards/roles.guard.ts`. Kết quả là rà soát code, chưa chạy ca kiểm thử đổi quyền trên dữ liệu thật.

### Bằng chứng áp dụng BF-02 bản 0.3

Đã áp dụng vào database local: 15 nhân viên giữ nguyên, 6 Patient test cố định nguồn gốc; khôi phục một Patient bị đổi nhầm thành Doctor và ghi audit. Không thay đổi dữ liệu khám hoặc lịch trực. Đã đạt 20 kiểm thử PostgreSQL cô lập, 41 kiểm thử Admin/Auth và kiểm tra Chromium desktop/mobile cho popup cấp Admin. [Chi tiết triển khai, rollout và giới hạn](technical/account-role-governance.md).

## Lịch sử thay đổi

| Phiên bản | Ngày       | Thay đổi                                                                                                                          |
| --------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 0.1       | 2026-11-23 | Đối chiếu BF-01 đến BF-07, ghi nhận khoảng trống và ba phương án phạm vi.                                                         |
| 0.2       | 2026-11-25 | Bổ sung BF-02: cố định Patient và cấp Admin qua xác nhận riêng đã chốt; phân biệt hiện trạng, GD-02/03 và nghiệm thu đổi vai trò. |
| 0.3       | 2026-11-25 | Người dùng yêu cầu áp dụng BF-02; triển khai bảo vệ vai trò, bàn giao, phiên, audit và migration đã kiểm chứng.                   |

## BF-03 — Tạm dừng và lưu trữ phòng (bản 0.4, 26/11/2026)

Trạng thái: đã xác nhận hai quyết định về ca hiện tại và lưu trữ; luồng chi tiết dưới đây là bản nháp để đối chiếu trước triển khai. Không thay đổi trạng thái phê duyệt của BF-02 hoặc các giả định cũ ngoài phạm vi này.

### Mục tiêu, phạm vi và quyền

Admin ngừng sử dụng phòng có kiểm soát, tránh bỏ sót lịch phân công/bệnh nhân và bảo toàn lịch sử. Áp dụng vòng đời danh mục phòng; liên quan BF-04 xếp lịch, điều dưỡng phân phòng, bác sĩ và CLS nhận việc, lịch sử và báo cáo. Chỉ Admin thay đổi trạng thái. P.001 và P.101 vẫn được bảo vệ theo hiện trạng; thay đổi cơ chế hai phòng hệ thống chưa nằm trong yêu cầu này.

### Phân biệt nguồn yêu cầu

- Người dùng đề xuất: Hoạt động → kiểm tra lịch từ ca tiếp theo → xử lý phân công tương lai → Tạm dừng → Xóa.
- Người dùng đã chọn: nếu ca hiện tại chưa kết thúc hoặc còn bệnh nhân chờ/đang xử lý thì chặn tạm dừng đến khi hết ca và xử lý hết bệnh nhân.
- Người dùng đã chọn: với phòng có lịch sử, Xóa mang nghĩa lưu trữ, ẩn khỏi danh mục vận hành và giữ lịch sử.
- Hiện trạng code đã đọc: cập nhật trạng thái phòng chưa kiểm tra lịch/bệnh nhân; chức năng xóa hiện tại xóa vật lý khi không có tham chiếu, chặn mọi lịch sử; lịch bác sĩ chỉ hỗ trợ phòng khám. Vì vậy cơ chế lưu trữ được chọn chưa được triển khai.

### Trạng thái và tác động

| Trạng thái | Ý nghĩa                                              | Hành vi đề xuất cần thực hiện                                                                              |
| ---------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Hoạt động  | Danh mục được phép tham gia vận hành                 | Nhận ca/phân phòng khi đáp ứng đủ điều kiện vận hành khác; không đồng nghĩa hiện đang có bác sĩ trực       |
| Tạm dừng   | Ngừng nhận công việc mới, vẫn có thể quản lý/tra cứu | Không phân ca mới, không phân bệnh nhân hoặc chỉ định mới vào phòng; cho mở lại qua kiểm tra điều kiện     |
| Đã lưu trữ | Gỡ khỏi danh mục vận hành                            | Không xuất hiện trong lựa chọn phòng mới; giữ định danh/tên và dữ liệu lịch sử, báo cáo/audit vẫn xem được |

Lưu trữ không xóa lịch trực quá khứ, hồ sơ khám, bước CLS hoặc audit. Nhãn hành động đề xuất là “Lưu trữ phòng”, tránh làm Admin hiểu là xóa toàn bộ lịch sử. Không tự gộp dữ liệu cũ vào phòng khác hoặc tái sử dụng mã phòng đã lưu trữ.

### Luồng tạm dừng

Điều kiện trước: Admin chọn phòng đang Hoạt động. Hiện trạng: cần sửa; chưa triển khai phiên bản mới.

| Bước | Admin                                             | Hệ thống phản hồi                                                                                                                          |
| ---- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | Chọn Tạm dừng                                     | Kiểm tra ca hiện tại, công việc/bệnh nhân chưa kết thúc và phân công tương lai                                                             |
| 2    | Xem các điều kiện chưa đạt                        | Chặn nếu ca hiện tại chưa kết thúc hoặc còn bệnh nhân/công việc đang chờ, đang khám/CLS, chờ kết quả hoặc quay lại phòng để tiếp tục xử lý |
| 3    | Xem lịch tương lai nếu có                         | Cung cấp hành động “Kiểm tra lịch trực”, mở đúng phòng và mốc ca còn phân công; không tự đổi trạng thái hoặc tự hủy lịch                   |
| 4    | Tại Lịch trực, hủy các phân công tương lai hợp lệ | Từng thao tác hủy theo quy tắc hiện có; không yêu cầu hủy lịch quá khứ, không cho hủy ca đã kết thúc                                       |
| 5    | Quay về phòng và chọn Tạm dừng                    | Kiểm tra lại toàn bộ điều kiện; nếu có người vừa phân ca/nhận bệnh nhân thì chặn và cập nhật lý do                                         |
| 6    | Xác nhận tạm dừng khi đủ điều kiện                | Chuyển Tạm dừng, ghi người thực hiện/thời điểm/trạng thái trước-sau; ngừng cho nhận phân công và công việc mới                             |

Không có lịch tương lai và không vướng bước 2: có thể xác nhận ngay, không bắt buộc chuyển trang lịch trống. Việc chuyển sang Lịch trực là hỗ trợ kiểm tra; chỉ mở/xem lịch không được coi là đã đủ điều kiện.

Mốc “ca tiếp theo” dùng giờ Việt Nam: trong ca sáng là ca chiều cùng ngày, trong ca chiều là ca sáng ngày tiếp theo. Mọi ca tương lai đều phải được xét, không chỉ tuần đang hiển thị. Ca đang diễn ra được kiểm tra riêng và không được bỏ qua. Khoảng nghỉ trưa/ngoài giờ lấy ca chưa bắt đầu gần nhất làm mốc. GD-04: dùng hai khung giờ sáng 07:00–11:30 và chiều 13:00–17:00 đang được hiển thị trong hệ thống; không tự bổ sung ca khác.

### Luồng lưu trữ sau tạm dừng

Điều kiện trước: phòng đã Tạm dừng; không còn công việc vận hành chưa kết thúc hoặc phân công tương lai.

1. Admin chọn Lưu trữ phòng, xem giải thích rằng lịch sử vẫn được giữ.
2. Hệ thống kiểm tra lại điều kiện; phòng Hoạt động chưa được đi thẳng tới lưu trữ.
3. Admin xác nhận; phòng được ẩn khỏi danh mục vận hành, ghi audit.
4. Tra cứu lượt khám/lịch cũ tiếp tục hiện đúng phòng, ngày và người từng phụ trách. Hủy thao tác không thay đổi dữ liệu.

Đề xuất không dùng xóa vật lý trong thao tác thông thường của Admin, kể cả phòng chưa sử dụng, để cùng một nhãn hành động có một ý nghĩa. Đây là GD-05, chưa thay thế quy tắc xóa vật lý hiện tại cho đến khi được xác nhận.

### Quy tắc bổ sung và nghiệm thu

| Mã       | Quy tắc / tiêu chí                                                                                                                |
| -------- | --------------------------------------------------------------------------------------------------------------------------------- |
| BR-03-01 | Chặn tạm dừng nếu ca hiện tại chưa hết hoặc còn bệnh nhân/công việc cần phòng xử lý; hết giờ ca không tự giải phóng công việc tồn |
| BR-03-02 | Phải giải quyết hết phân công tương lai trước khi tạm dừng; lịch quá khứ được giữ nguyên                                          |
| BR-03-03 | Tạm dừng/lưu trữ phải ngăn mọi đường tạo phân công, phân phòng và chỉ định mới; kiểm tra lại tại thời điểm xác nhận               |
| BR-03-04 | Lưu trữ giữ nguyên lịch sử và định danh; không làm mất phòng trong hồ sơ hoặc số liệu quá khứ                                     |
| AC-03-01 | Phòng không vướng ca hiện tại, không bệnh nhân và không lịch tương lai → tạm dừng thành công                                      |
| AC-03-02 | Có lịch ở tuần sau/tháng sau → chặn, mở đúng phòng trên Lịch trực; xem lịch mà chưa hủy vẫn bị chặn                               |
| AC-03-03 | Chỉ có lịch quá khứ → không buộc hủy lịch cũ; được tạm dừng khi không còn công việc tồn                                           |
| AC-03-04 | Ca hiện tại chưa hết dù chưa có bệnh nhân, hoặc đã hết ca nhưng còn bệnh nhân → đều chặn                                          |
| AC-03-05 | Sau Tạm dừng → Lưu trữ, phòng biến mất khỏi lựa chọn mới nhưng hồ sơ và báo cáo lịch sử vẫn chính xác                             |
| AC-03-06 | Có phân công mới phát sinh trong lúc Admin xem lịch → xác nhận tạm dừng bị chặn, không dựa vào kết quả kiểm tra cũ                |
| AC-03-07 | Người không có quyền Admin không chuyển trạng thái/lưu trữ được; thành công có audit, thất bại không báo thành công               |

### Câu hỏi còn mở

| Mã    | Nội dung                                                                                                                                                      | Tác động                                                                               |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Q-04  | Phòng CLS không có lịch bác sĩ trong hệ thống hiện tại: áp dụng kiểm tra công việc CLS tồn và lịch nhân sự tương ứng nếu có; có cần bổ sung lịch riêng không? | Không được dùng điều kiện “không có lịch bác sĩ” để kết luận mọi phòng CLS đều an toàn |
| GD-05 | Thống nhất “Lưu trữ phòng” cho cả phòng chưa sử dụng, bỏ xóa vật lý khỏi thao tác Admin thông thường                                                          | Cần xác nhận trước khi đổi hành vi xóa vừa triển khai                                  |
| GD-06 | Mở lại Tạm dừng cho phép khôi phục hoạt động danh mục, sau đó mới xếp ca; khôi phục phòng đã lưu trữ chưa thuộc đợt này                                       | Tránh mâu thuẫn yêu cầu có lịch khi mở lại nhưng không cho xếp lịch vào phòng tạm dừng |

Ảnh hưởng công việc tiếp theo: sửa BF-03/04 ở các điểm đổi trạng thái, phân ca, phân phòng/CLS, danh mục lựa chọn, tra cứu lịch sử và audit; cập nhật nghiệm thu tương ứng. Chưa lập roadmap chi tiết hoặc sửa code sản phẩm trong bước phân tích này.

Nguồn đối chiếu: API src/admin/admin.service.ts (updateDepartment/createSchedule), src/admin/department-removal.ts; dashboard components/admin/admin-workspace.tsx và components/admin/admin-shift-grid.tsx. Bằng chứng là đọc code, không phải kiểm thử luồng mới.

Lịch sử 0.4 — 26/11/2026: bổ sung BF-03 dự thảo theo đề xuất người dùng và hai lựa chọn đã xác nhận; các GD/Q được đánh dấu riêng.

```mermaid
flowchart TD
  A[Admin chọn Tạm dừng] --> B{Ca hiện tại đã hết và hết việc tồn?}
  B -->|Chưa| C[Giữ Hoạt động và nêu lý do]
  B -->|Rồi| D{Còn phân công tương lai?}
  D -->|Có| E[Mở Lịch trực đúng phòng]
  E --> F[Admin xử lý phân công tương lai]
  F --> A
  D -->|Không| G[Xác nhận và kiểm tra lại]
  G -->|Đủ điều kiện| H[Tạm dừng]
  G -->|Phát sinh phụ thuộc mới| C
  H --> I[Admin chọn Lưu trữ]
  I --> J{Kiểm tra lại đủ điều kiện?}
  J -->|Có| K[Ẩn khỏi vận hành và giữ lịch sử]
  J -->|Không| L[Giữ Tạm dừng và nêu lý do]
```

### Xác nhận bổ sung — 26/11/2026

Người dùng trả lời “OK” sau bản tổng hợp BF-03: ghi nhận đồng ý hướng kiểm tra trước khi tạm dừng, kiểm tra lại sau khi xử lý lịch, ngăn nhận công việc mới và dùng hành động Lưu trữ phòng để bảo toàn lịch sử. GD-05 được xác nhận: thống nhất lưu trữ cả phòng chưa sử dụng, thay xóa vật lý trong thao tác Admin thông thường. Phạm vi phòng CLS (Q-04) vẫn đang chờ lựa chọn cụ thể; không coi “OK” là quyết định bổ sung lịch nhân sự CLS. Chưa triển khai code theo luồng mới.

### Chốt Q-04 — Phòng CLS (26/11/2026)

Người dùng đã chọn: phòng xét nghiệm/chẩn đoán hình ảnh chỉ được tạm dừng khi đã hết ca và không còn chỉ định/bệnh nhân đang chờ hoặc đang thực hiện; chưa thêm lịch nhân sự CLS trong phạm vi này. Không lấy việc không có lịch bác sĩ làm bằng chứng đủ điều kiện cho phòng CLS. Các kết quả đã hoàn tất phải tiếp tục tra cứu được sau tạm dừng/lưu trữ; không sửa kết quả hoặc lịch sử.

BR-03-05: Với CLS, kiểm tra mốc hết ca theo giờ Việt Nam và toàn bộ công việc chưa kết thúc của phòng. Chặn khi ca hiện tại chưa kết thúc hoặc còn công việc đang chờ/đang thực hiện. Công việc bị hủy hoặc đã hoàn tất không bị tính là việc tồn; kết quả và audit vẫn được giữ. Không phát sinh yêu cầu thiết kế lịch nhân sự CLS.

AC-03-08: Phòng CLS không có lịch bác sĩ nhưng vẫn còn chỉ định chờ → chặn tạm dừng. Đã hết ca nhưng còn đang thực hiện → chặn. Đã hết ca, hết công việc chưa kết thúc → cho tạm dừng; sau lưu trữ vẫn xem được kết quả lịch sử.

Phạm vi đã thống nhất cho bước thiết kế/triển khai tiếp theo: phòng khám kiểm tra ca hiện tại, công việc tồn và mọi phân công tương lai; phòng CLS kiểm tra hết ca và việc tồn, chưa thêm lịch nhân sự. Tạm dừng trước khi lưu trữ; lưu trữ thay xóa vật lý cho cả phòng chưa sử dụng; bảo toàn lịch sử, chặn nhận mới và kiểm tra lại khi xác nhận. GD-06 về mở lại/khôi phục và chính sách phòng hệ thống giữ trạng thái riêng, không mở rộng thành yêu cầu mới. Đây là chốt nghiệp vụ, chưa phải bằng chứng đã triển khai code.

### Bằng chứng triển khai BF-03 — 26/11/2026

Đã triển khai kiểm tra tạm dừng, lưu trữ thay xóa, ngăn nhận công việc mới, kiểm tra lại khi xác nhận và giữ lịch sử. Migration đã áp dụng local sau sao lưu; không tạm dừng/lưu trữ phòng thật để kiểm thử. Đạt 59 tests backend, 67 tests frontend, 12 tình huống PostgreSQL cô lập và browser desktop/mobile. [Chi tiết triển khai, giới hạn và kiểm tra thủ công](technical/department-lifecycle.md). Phần này thay trạng thái “chưa triển khai” của nội dung BF-03 đã chốt ở trên; không coi các câu hỏi/phạm vi khác trong bản cũ là đã hoàn thành.

### BF-03 — Bổ sung khôi phục lưu trữ, 26/11/2026

Theo yêu cầu người dùng bổ sung chức năng khôi phục: Admin tra cứu tab Đã lưu trữ → xác nhận Khôi phục → phòng về Tạm dừng trong danh mục Đang quản lý. Giữ nguyên mã/định danh và toàn bộ lịch sử; không tự mở hoạt động hay phân ca. Đây là thao tác riêng, không cho cập nhật/mở lại trực tiếp phòng vẫn đang lưu trữ. Thiếu phòng hoặc đã khôi phục thì báo lỗi và tải lại; hủy giữ nguyên dữ liệu. Có audit RESTORE_DEPARTMENT; thất bại ghi audit không làm mất trạng thái lưu trữ. Nội dung này thay giới hạn trước đây về việc chưa hỗ trợ khôi phục phòng đã lưu trữ. Đã triển khai và kiểm chứng; xem tài liệu kỹ thuật department-lifecycle.
