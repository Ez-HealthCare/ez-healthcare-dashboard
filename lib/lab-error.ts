import { HttpError } from "./api/http";
export function labError(error: unknown) {
  if (error instanceof HttpError) {
    const body = error.data as { message?: string } | undefined;
    if (error.status === 409)
      return body?.message?.includes("prerequisite") || body?.message?.includes("tiên quyết")
        ? "Chưa có kết quả bước tiên quyết. Hoàn tất bước trước rồi tải lại danh sách."
        : "Chỉ định hoặc lượt khám đã đổi trạng thái. Kiểm tra kết quả đã trả trước khi gửi lại.";
    if (error.status === 403)
      return body?.message || "Tài khoản không có quyền thực hiện thao tác này.";
    if (error.status === 401) return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    if (error.status === 404)
      return "Không tìm thấy chỉ định hoặc kết quả. Vui lòng tải lại danh sách.";
    if (error.status === 400)
      return body?.message || "Kết quả chưa hợp lệ. Kiểm tra nội dung và các trường bắt buộc.";
  }
  return "Chưa kết nối được dịch vụ. Nội dung đang nhập được giữ lại; hãy kiểm tra kết quả trước khi thử gửi lại.";
}
