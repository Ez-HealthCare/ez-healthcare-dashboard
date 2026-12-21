import assert from "node:assert/strict";
import { test } from "node:test";
import {
  API_BASE_PATH,
  AUTH_BASE_PATH,
  AUTH_UPSTREAM_TIMEOUT_MS,
  CLINICAL_BASE_PATH,
  DEFAULT_UPSTREAM_API_URL,
  HTTP_TIMEOUT_MS,
} from "../lib/constants/api.ts";
import {
  ACCESS_COOKIE,
  AUTH_COOKIE_NAMES,
  AUTH_PATHS,
  AUTH_POST_PATHS,
  OTP_LENGTH,
  OTP_LIFETIME_MINUTES,
  OTP_PATTERN,
  OTP_RESEND_DELAY_MS,
  REFRESH_COOKIE,
  ROLE_LABELS,
  SESSION_CHECK_INTERVAL_MS,
  SESSION_LOCK_NAME,
  STAFF_PASSWORD_MIN_LENGTH,
} from "../lib/constants/auth.ts";
import { DASHBOARD_NAVIGATION, PATIENT_NAVIGATION, ROUTES } from "../lib/constants/routes.ts";

test("API transport constants preserve BFF path boundaries and positive timeouts", () => {
  assert.equal(API_BASE_PATH, "/api");
  assert.equal(AUTH_BASE_PATH, "/auth/");
  assert.equal(CLINICAL_BASE_PATH, "/clinical/");
  assert.match(DEFAULT_UPSTREAM_API_URL, /^https?:\/\/.+\/api$/);
  assert.ok(HTTP_TIMEOUT_MS >= AUTH_UPSTREAM_TIMEOUT_MS);
  assert.ok(AUTH_UPSTREAM_TIMEOUT_MS >= 5_000);
});

test("Auth constants keep cookie names, OTP validation, and POST path allowlist consistent", () => {
  assert.deepEqual(AUTH_COOKIE_NAMES, [ACCESS_COOKIE, REFRESH_COOKIE]);
  assert.equal(Object.keys(ROLE_LABELS).length, 7);
  assert.equal(OTP_LENGTH, 6);
  assert.equal(OTP_PATTERN.test("123456"), true);
  assert.equal(OTP_PATTERN.test("12345"), false);
  assert.equal(OTP_PATTERN.test("12345a"), false);
  assert.ok(OTP_RESEND_DELAY_MS >= 30_000);
  assert.ok(OTP_LIFETIME_MINUTES >= 1);
  assert.ok(STAFF_PASSWORD_MIN_LENGTH >= 6);
  assert.ok(SESSION_CHECK_INTERVAL_MS >= 30_000);
  assert.ok(SESSION_LOCK_NAME.length > 0);

  assert.equal(AUTH_POST_PATHS.includes(AUTH_PATHS.ME), false);
  assert.equal(AUTH_POST_PATHS.includes(AUTH_PATHS.LOGIN), true);
  assert.equal(AUTH_POST_PATHS.includes(AUTH_PATHS.CHANGE_INITIAL_PASSWORD), true);
});

test("ROUTES and navigation definitions start with valid paths or anchor targets", () => {
  for (const route of Object.values(ROUTES)) {
    assert.ok(route.startsWith("/"), `Route ${route} should start with /`);
  }
  assert.equal(PATIENT_NAVIGATION.length, 3);
  assert.ok(DASHBOARD_NAVIGATION.length >= 7);
  for (const item of DASHBOARD_NAVIGATION) {
    assert.ok(item.href.startsWith("/") || item.href.startsWith("#"));
    assert.ok(item.label.trim().length > 0);
  }
});
