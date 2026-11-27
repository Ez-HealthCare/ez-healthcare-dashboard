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
