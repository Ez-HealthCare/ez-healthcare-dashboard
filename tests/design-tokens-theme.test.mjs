import assert from "node:assert/strict";
import { test } from "node:test";
import {
  APP_THEME,
  CLINICAL_INPUT_CLASS_NAME,
  PATIENT_THEME,
  STAFF_THEME,
  STAT_TONE_STYLES,
} from "../lib/constants/theme.ts";
import { DESIGN_TOKENS } from "../lib/design-tokens.ts";

test("DESIGN_TOKENS enforces monotonic breakpoints, spacing scale, and accessible touch targets", () => {
  const { sm, md, lg, xl } = DESIGN_TOKENS.breakpoints;
  assert.ok(sm < md && md < lg && lg < xl);

  for (let i = 1; i < DESIGN_TOKENS.spacing.length; i++) {
    assert.ok(DESIGN_TOKENS.spacing[i] > DESIGN_TOKENS.spacing[i - 1]);
  }

  assert.ok(DESIGN_TOKENS.control.patientMin >= 44);
  assert.ok(DESIGN_TOKENS.control.mobileMin >= 44);
  assert.ok(DESIGN_TOKENS.control.staffDesktopMin >= 40);
  assert.ok(DESIGN_TOKENS.font.bodyPatient.size >= 16);
});

test("APP_THEME, STAFF_THEME, and PATIENT_THEME stay aligned with DESIGN_TOKENS", () => {
  assert.equal(APP_THEME.token.colorPrimary, DESIGN_TOKENS.color.primary);
  assert.equal(APP_THEME.token.borderRadius, DESIGN_TOKENS.radius.control);
  assert.equal(APP_THEME.token.controlHeight, DESIGN_TOKENS.control.patientMin);
  assert.equal(APP_THEME.token.fontSize, DESIGN_TOKENS.font.bodyStaff.size);

  assert.equal(STAFF_THEME.token.controlHeight, DESIGN_TOKENS.control.staffDesktopMin);
  assert.equal(PATIENT_THEME.token.fontSize, DESIGN_TOKENS.font.bodyPatient.size);
  assert.equal(PATIENT_THEME.token.controlHeight, DESIGN_TOKENS.control.patientMin);
  assert.equal(PATIENT_THEME.components.Button.primaryColor, "#FFFFFF");
});

test("STAT_TONE_STYLES and CLINICAL_INPUT_CLASS_NAME provide valid utility classes", () => {
  assert.deepEqual(Object.keys(STAT_TONE_STYLES), ["indigo", "emerald", "amber", "violet"]);
  for (const style of Object.values(STAT_TONE_STYLES)) {
    assert.ok(style.icon.includes("bg-") && style.icon.includes("text-"));
    assert.ok(style.detail.includes("text-"));
  }
  assert.ok(CLINICAL_INPUT_CLASS_NAME.includes("rounded-xl"));
  assert.ok(CLINICAL_INPUT_CLASS_NAME.includes("focus:outline-none"));
});
