import assert from "node:assert/strict";
import { test } from "node:test";
import { HttpError } from "../lib/api/http.ts";
import { clinicalErrorMessage } from "../lib/clinical-error.ts";
import { labError } from "../lib/lab-error.ts";

test("clinicalErrorMessage maps every known domain error code to Vietnamese guidance", () => {
  const knownCodes = [
    "RECEPTION_DESK_BUSY",
    "ROOM_SCHEDULE_MISSING",
    "VISIT_DAY_CLOSED",
    "INTAKE_INCOMPLETE",
    "ROOM_NOT_ASSIGNABLE",
    "ROOM_BUSY",
    "ROOM_SCHEDULE_CONFLICT",
    "QUEUE_CLOSED",
    "TICKET_EXPIRED",
    "ROOM_QUOTA_REACHED",
    "VISIT_STATE_CONFLICT",
    "IDEMPOTENCY_CONFLICT",
    "ROOM_ACCESS_DENIED",
  ];

  for (const code of knownCodes) {
    const message = clinicalErrorMessage(new HttpError(409, { code, message: "raw backend error" }));
    assert.ok(message.length > 0);
    assert.notEqual(message, "raw backend error");
    assert.notEqual(message, "Thao tác không thành công.");
  }
});

test("clinicalErrorMessage formats string and array backend messages when code is unknown", () => {
  assert.equal(
    clinicalErrorMessage(new HttpError(400, { message: ["Thiếu mạch", 123, "Thiếu huyết áp"] })),
    "Thiếu mạch; Thiếu huyết áp"
  );
  assert.equal(
    clinicalErrorMessage(new HttpError(400, { code: "UNKNOWN_CODE", message: "Chi tiết lỗi" })),
    "Chi tiết lỗi"
  );
  assert.equal(clinicalErrorMessage(new HttpError(500, {})), "Thao tác không thành công.");
});

test("clinicalErrorMessage falls back to connectivity notice for non-HTTP or empty errors", () => {
  const fallback = "Không thể kết nối dịch vụ lâm sàng. Vui lòng thử lại.";
  assert.equal(clinicalErrorMessage(new Error("ECONNREFUSED")), fallback);
  assert.equal(clinicalErrorMessage(null), fallback);
  assert.equal(clinicalErrorMessage(new HttpError(502, null)), fallback);
});

test("labError distinguishes prerequisite 409 conflicts from general state conflicts", () => {
  assert.match(
    labError(new HttpError(409, { message: "Missing prerequisite step result" })),
    /tiên quyết/i
  );
  assert.match(
    labError(new HttpError(409, { message: "Chưa đủ kết quả tiên quyết" })),
    /tiên quyết/i
  );
  assert.match(
    labError(new HttpError(409, { message: "Step already completed" })),
    /đã đổi trạng thái/i
  );
});

test("labError handles 400, 401, 403, 404, and non-HTTP network failures", () => {
  assert.equal(labError(new HttpError(403, { message: "Chỉ KTV phòng XN" })), "Chỉ KTV phòng XN");
  assert.match(labError(new HttpError(403, {})), /không có quyền/i);
  assert.match(labError(new HttpError(401, {})), /hết hạn/i);
  assert.match(labError(new HttpError(404, {})), /Không tìm thấy/i);
  assert.equal(labError(new HttpError(400, { message: "Giá trị âm" })), "Giá trị âm");
  assert.match(labError(new HttpError(400, {})), /chưa hợp lệ/i);
  assert.match(labError(new HttpError(503, {})), /Chưa kết nối được dịch vụ/i);
  assert.match(labError(new Error("timeout")), /Chưa kết nối được dịch vụ/i);
});
