import assert from "node:assert/strict";
import { test } from "node:test";
import { FAST_RED_FLAG_REASON, NURSE_CASES } from "../lib/constants/nurse.ts";
import { RECEPTION_STATUS } from "../lib/constants/reception.ts";
import { VISIT_STATUS_LABELS } from "../lib/visit-status.ts";

test("RECEPTION_STATUS defines a non-empty Vietnamese label for every visit lifecycle status", () => {
  assert.deepEqual(Object.keys(RECEPTION_STATUS).sort(), Object.keys(VISIT_STATUS_LABELS).sort());
  for (const label of Object.values(RECEPTION_STATUS)) {
    assert.equal(typeof label, "string");
    assert.ok(label.trim().length > 0);
  }
});

test("NURSE_CASES provides complete physiological vitals and triage routing fixtures", () => {
  assert.match(FAST_RED_FLAG_REASON, /F\.A\.S\.T/);
  assert.equal(NURSE_CASES.length, 4);

  for (const sample of NURSE_CASES) {
    assert.ok(sample.label.trim().length > 0);
    assert.match(sample.departmentCode, /^P\.\d+$/);
    const { intake } = sample;
    assert.ok(Array.isArray(intake.symptomCodes) && intake.symptomCodes.length > 0);
    assert.ok(intake.chiefComplaint.trim().length > 0);
    assert.ok(intake.bloodPressureSystolic > intake.bloodPressureDiastolic);
    assert.ok(intake.heartRate >= 40 && intake.heartRate <= 200);
    assert.ok(intake.temperature >= 35 && intake.temperature <= 42);
    assert.ok(intake.spo2 >= 70 && intake.spo2 <= 100);
    assert.ok(intake.respiratoryRate >= 10 && intake.respiratoryRate <= 40);
    assert.equal(intake.isRedFlag, false);
  }
});
