import assert from "node:assert/strict";
import { test } from "node:test";
import { visitAllergyLabel } from "../lib/visit-health.ts";
import {
  VISIT_STATUS_LABELS,
  isFinalVisit,
  patientRecordLink,
  visitStatusLabel,
} from "../lib/visit-status.ts";

test("visitStatusLabel resolves all 12 lifecycle states and provides safe fallback", () => {
  const entries = Object.entries(VISIT_STATUS_LABELS);
  assert.equal(entries.length, 12);
  for (const [status, label] of entries) {
    assert.equal(visitStatusLabel(status), label);
    assert.ok(label.length > 0);
  }
  assert.equal(visitStatusLabel("UNKNOWN_STATE"), "Đang cập nhật trạng thái");
  assert.equal(visitStatusLabel(""), "Đang cập nhật trạng thái");
});

test("isFinalVisit marks only terminal visit outcomes as final", () => {
  assert.equal(isFinalVisit("COMPLETED"), true);
  assert.equal(isFinalVisit("CANCELLED"), true);
  assert.equal(isFinalVisit("EMERGENCY_DISPATCHED"), true);

  for (const activeStatus of [
    "HALL_WAITING",
    "RECEPTION_VERIFIED",
    "TRIAGE_PENDING",
    "CLINIC_WAITING",
    "CLINIC_CALLED",
    "TEMPORARILY_ABSENT",
    "IN_EXAMINATION",
    "PARACLINICAL_PENDING",
    "RE_EXAM_CALLING",
  ]) {
    assert.equal(isFinalVisit(activeStatus), false);
  }
});

test("patientRecordLink encodes visitId safely in query string", () => {
  assert.equal(
    patientRecordLink("11111111-1111-4111-8111-111111111111"),
    "/dashboard/patient/records?visitId=11111111-1111-4111-8111-111111111111"
  );
  assert.equal(
    patientRecordLink("visit/123&x=1"),
    "/dashboard/patient/records?visitId=visit%2F123%26x%3D1"
  );
});

test("visitAllergyLabel distinguishes unrecorded, explicitly none, and listed allergies", () => {
  assert.equal(visitAllergyLabel(undefined), "Chưa ghi nhận theo lượt khám");
  assert.equal(visitAllergyLabel(null), "Chưa ghi nhận theo lượt khám");
  assert.equal(visitAllergyLabel([]), "Không có dị ứng đã biết tại thời điểm ghi nhận");
  assert.equal(visitAllergyLabel(["Penicillin", "Hải sản"]), "Penicillin, Hải sản");
});
