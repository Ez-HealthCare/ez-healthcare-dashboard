# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js, React, TypeScript và Ant Design theo repo hiện có. Backend NestJS/TypeORM với PostgreSQL Neon.

## Users

Patient, Receptionist, Nurse, Doctor, Lab Technician và Admin dùng không gian theo vai trò. Trong phạm vi hiện tại, người dùng chính của /dashboard/lab là kỹ thuật viên xét nghiệm nhận chỉ định từ bác sĩ và bàn giao kết quả để khám lại.

## Product Purpose

Quản lý hành trình khám tại viện, hồ sơ theo lượt và hàng đợi/thời gian chờ dự kiến. Người bệnh lấy số khi có mặt tại viện; không giới thiệu đây là hệ thống đặt lịch khám trước.

## Operating Context

Luồng đang ưu tiên kiểm thử: Patient → Reception → Nurse → Doctor → một CLS tại Lab → Doctor khám lại/kết luận → Patient xem hồ sơ. Hoàn thiện luồng và ghi nhận đúng các mốc thời gian trước khi đánh giá ETA.

## Capabilities and Constraints

- Lab đã có bàn làm việc, nhập/chốt kết quả và xem kết quả đã trả. Hiện trạng code và đề xuất phải phân biệt rõ.
- Người dùng đã xác nhận ngày 09/12/2026: thêm bước Bắt đầu thực hiện để ghi kỹ thuật viên và thời điểm bắt đầu, rồi nhập và trả kết quả. Đã triển khai backend, giao diện và kiểm thử ngày 09/12/2026.
- Người dùng đã xác nhận ngày 09/12/2026: giữ biểu mẫu chỉ số linh hoạt và nhận xét; mẫu chuyên biệt từng loại xét nghiệm làm sau.
- Kết quả gắn đúng lượt/bước; chốt kết quả không đồng nghĩa kết thúc lượt khám hoặc bác sĩ đã bắt đầu khám lại. Không tự ghi đè kết quả đã chốt.
- Chưa chốt quan hệ một phòng/một dịch vụ hay nhiều dịch vụ. Code hiện chọn mã phòng và dùng tên phòng làm tên dịch vụ; không tự tạo danh mục hoặc tên xét nghiệm giả.
- Bắt đầu và trả kết quả chỉ dành cho LAB_TECHNICIAN đang hoạt động; chỉ kỹ thuật viên đã bắt đầu bước được trả kết quả. Doctor/Admin xem theo phân quyền.
- Chưa mở rộng quản lý mẫu bệnh phẩm, thiết bị, kho vật tư, thanh toán, duyệt hai người hoặc sửa kết quả đã chốt trong đợt một CLS.

## Brand Commitments

Giữ nhận diện EzHealthcare và tái sử dụng hệ thống thiết kế nhân viên hiện có ở Nurse/Doctor. Không tạo brand riêng cho Lab.

## Evidence on Hand

- components/lab/lab-workspace.tsx và components/layout/staff-workspace-shell.tsx.
- design-system/tokens.json; app/layout.tsx; lib/constants/theme.ts.
- docs/product/business-flow-phase-1-3.md và docs/product/nurse-business-audit.md là tài liệu theo thời điểm, không thay biên bản nghiệm thu.
- Backend src/paraclinical, src/visit và src/triage; cần kiểm thử runtime để chứng minh bàn giao xuyên vai trò.

## Product Principles

- Đúng người bệnh, đúng chỉ định, đúng người thực hiện và đúng mốc thời gian.
- Giữ nội dung nhập khi lỗi; đối chiếu kết quả server trước khi gửi lại nếu mất phản hồi.
- Thiết kế UI theo trạng thái backend có thật; phân biệt tính năng đã triển khai với yêu cầu mới.
- Không tuyên bố ETA đã được chứng minh tối ưu khi chưa có dữ liệu đánh giá phù hợp.
