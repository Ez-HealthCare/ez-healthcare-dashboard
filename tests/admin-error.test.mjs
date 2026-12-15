import { test } from "node:test";
import assert from "node:assert/strict";
import { adminErrorText } from "../lib/admin-error.ts";
import { HttpError } from "../lib/api/http.ts";
test("keeps backend business conflicts from the application transport", () =>
  assert.equal(
    adminErrorText(new HttpError(409, { message: "Phòng còn bệnh nhân chưa xử lý." })),
    "Phòng còn bệnh nhân chưa xử lý."
  ));
test("retains all validation messages", () =>
  assert.equal(
    adminErrorText(new HttpError(400, { message: ["Nhập họ tên.", "Chọn giới tính."] })),
    "Nhập họ tên.; Chọn giới tính."
  ));
test("network errors use Vietnamese fallback", () =>
  assert.equal(
    adminErrorText(new HttpError(0), "Không tải được dữ liệu."),
    "Không tải được dữ liệu."
  ));
test("older response envelopes remain readable", () =>
  assert.equal(
    adminErrorText({ response: { data: { message: "Không đủ quyền." } } }),
    "Không đủ quyền."
  ));

test("config edits forward the version and preserve 409 conflicts", async () => {
  const { AxiosError } = await import("axios");
  const { adminService } = await import("../services/admin.service.ts");
  const { http } = await import("../lib/api/http.ts");
  const previous = http.defaults.adapter;
  let request;
  try {
    http.defaults.adapter = async (config) => {
      request = config;
      return { data: { version: 4 }, status: 200, statusText: "OK", headers: {}, config };
    };
    await adminService.updateConfig("BR-QUEUE-PRIORITY", { configValue: "{}", expectedVersion: 3 });
    assert.equal(JSON.parse(request.data).expectedVersion, 3);
    http.defaults.adapter = async () => {
      throw new AxiosError("Conflict", "ERR_BAD_RESPONSE", undefined, undefined, {
        status: 409,
        data: { message: "Cấu hình đã được thay đổi." },
      });
    };
    await assert.rejects(
      adminService.updateConfig("BR-QUEUE-PRIORITY", { configValue: "{}", expectedVersion: 3 }),
      (error) => error.status === 409
    );
  } finally {
    http.defaults.adapter = previous;
  }
});
