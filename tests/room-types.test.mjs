import { test } from "node:test";
import assert from "node:assert/strict";
import { ROOM_TYPE_OPTIONS, roomTypeLabel, isLaboratoryRoom } from "../lib/constants/room-types.ts";
test("canonical options match API and expose Vietnamese labels", () => {
  assert.deepEqual(
    ROOM_TYPE_OPTIONS.map((x) => x.value),
    ["RECEPTION", "TRIAGE", "CONSULTATION", "LABORATORY", "EMERGENCY"]
  );
  assert.equal(ROOM_TYPE_OPTIONS.find((x) => x.value === "LABORATORY").label, "Phòng xét nghiệm");
});
test("legacy rooms remain visible during migration without offering legacy writes", () => {
  for (const type of ["LABORATORY", "IMAGING", "PARACLINICAL"]) {
    assert.equal(roomTypeLabel(type), "Phòng xét nghiệm");
    assert.equal(isLaboratoryRoom(type), true);
  }
  assert.equal(isLaboratoryRoom("CONSULTATION"), false);
});
