import assert from "node:assert/strict";
import { test } from "node:test";
import { AVAILABLE_ORDERS, CLINIC_STATIONS, SYMPTOM_OPTIONS } from "../lib/constants/doctor.ts";
import { PATIENT_ICON_PATHS } from "../lib/constants/patient.ts";

test("CLINIC_STATIONS and AVAILABLE_ORDERS keep unique room codes and valid metadata", () => {
  const stationCodes = CLINIC_STATIONS.map((s) => s.code);
  assert.equal(new Set(stationCodes).size, CLINIC_STATIONS.length);
  for (const station of CLINIC_STATIONS) {
    assert.match(station.code, /^P\.\d+$/);
    assert.ok(station.name.trim().length > 0);
  }

  const orderCodes = AVAILABLE_ORDERS.map((o) => o.code);
  assert.equal(new Set(orderCodes).size, AVAILABLE_ORDERS.length);
  for (const order of AVAILABLE_ORDERS) {
    assert.match(order.code, /^P\.\d+$/);
    assert.ok(order.floor >= 1 && order.floor <= 5);
    assert.ok(order.badge.trim().length > 0);
    assert.ok(order.badgeColor.trim().length > 0);
  }
});

test("SYMPTOM_OPTIONS and PATIENT_ICON_PATHS contain non-empty unique entries", () => {
  assert.equal(new Set(SYMPTOM_OPTIONS).size, SYMPTOM_OPTIONS.length);
  assert.ok(SYMPTOM_OPTIONS.length >= 6);
  for (const symptom of SYMPTOM_OPTIONS) {
    assert.ok(symptom.trim().length > 0);
  }

  const iconEntries = Object.entries(PATIENT_ICON_PATHS);
  assert.ok(iconEntries.length >= 18);
  for (const [name, d] of iconEntries) {
    assert.ok(name.length > 0);
    assert.match(d, /^[Mm]/, `SVG path for ${name} should start with move command`);
  }
});
