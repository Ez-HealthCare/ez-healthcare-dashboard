import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DISPLAY_TIME_ZONE,
  businessDateInput,
  formatDate,
  formatDateTime,
  formatTime,
  shiftLabel,
  shortIdentifier,
} from "../lib/display-format.ts";
import { notificationLink } from "../lib/notification-link.ts";
import { patientCall } from "../lib/patient-call.ts";

test("formatDate preserves ISO calendar dates without timezone drift and rejects invalid dates", () => {
  assert.equal(DISPLAY_TIME_ZONE, "Asia/Ho_Chi_Minh");
  assert.equal(formatDate("1999-02-28"), "28/02/1999");
  assert.equal(formatDate("2024-02-29"), "29/02/2024");
  assert.equal(formatDate("2025-02-29"), "—");
  assert.equal(formatDate("not-a-date"), "—");
  assert.equal(formatDate(null), "—");
  assert.equal(formatDate("2026-12-21T17:30:00Z"), "22/12/2026");
});

test("formatTime, formatDateTime, and businessDateInput use Asia/Ho_Chi_Minh 24h clock", () => {
  const utcEvening = new Date("2026-12-21T17:05:00Z");
  assert.equal(formatTime(utcEvening), "00:05");
  assert.equal(formatDateTime(utcEvening), "00:05 · 22/12/2026");
  assert.equal(businessDateInput(utcEvening), "2026-12-22");
  assert.equal(formatTime(undefined), "—");
  assert.equal(formatDateTime("invalid"), "—");
});

test("shortIdentifier shortens only UUIDs and shiftLabel maps Vietnamese shifts", () => {
  assert.equal(shortIdentifier("11111111-2222-4333-8444-555555555555"), "11111111…5555");
  assert.equal(shortIdentifier("BN-000123"), "BN-000123");
  assert.equal(shortIdentifier(null), "—");

  assert.equal(shiftLabel("MORNING"), "Ca sáng");
  assert.equal(shiftLabel("AFTERNOON"), "Ca chiều");
  assert.equal(shiftLabel("NIGHT"), "NIGHT");
});

test("notificationLink routes each staff workspace and rejects non-UUID visit identifiers", () => {
  const id = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  assert.equal(notificationLink("lab", id), `/dashboard/lab?visitId=${id}`);
  assert.equal(notificationLink("admin", id), "/dashboard/admin");
  assert.equal(notificationLink("receptionist", id), `/dashboard/receptionist/records?search=${id}`);
  assert.equal(notificationLink("doctor", id), `/dashboard/doctor?visitId=${id}`);
  assert.equal(notificationLink("nurse", id), `/dashboard/nurse/queue?visitId=${id}`);
  assert.equal(notificationLink("doctor", "not-a-uuid"), undefined);
  assert.equal(notificationLink("nurse", null), undefined);
});

test("patientCall builds active call banners and ignores expired or completed visits", () => {
  assert.equal(patientCall(null), undefined);
  assert.equal(patientCall({ status: "CLINIC_CALLED", ticketStatus: "EXPIRED" }), undefined);

  assert.deepEqual(
    patientCall({
      status: "HALL_WAITING",
      ticketStatus: "CALLED",
      hallTicketNumber: "H-012",
      receptionDeskCode: "Q1",
    }),
    { type: "HALL_TICKET_CALLED", text: "Mời số H-012 đến quầy tiếp đón Q1" }
  );

  assert.deepEqual(
    patientCall({
      status: "TRIAGE_PENDING",
      hallTicketNumber: "H-012",
      intakeCompleted: false,
      triageStartedAt: "2026-12-21T02:00:00Z",
      triageDesk: { name: "Bàn sàng lọc 2", location: "Tầng 1" },
    }),
    { type: "TRIAGE_STARTED", text: "Sàng lọc · H-012 · Bàn sàng lọc 2 · Tầng 1" }
  );

  assert.deepEqual(
    patientCall({
      status: "CLINIC_CALLED",
      clinicTicketNumber: "C-104",
      room: { code: "P101", name: "Nội tổng quát" },
    }),
    { type: "PATIENT_CALLED", text: "Mời số C-104 vào P101 · Nội tổng quát" }
  );

  assert.deepEqual(
    patientCall({
      status: "RE_EXAM_CALLING",
      hallTicketNumber: "H-012",
    }),
    { type: "RE_EXAM_READY", text: "Đã đủ kết quả CLS · Mời số H-012 quay lại phòng khám" }
  );
});
