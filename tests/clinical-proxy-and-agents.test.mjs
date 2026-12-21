import assert from "node:assert/strict";
import { test } from "node:test";
import { AuthError, isUserProfile } from "../lib/auth.ts";
import {
  isClinicalProxyDeletePath,
  isClinicalProxyPath,
} from "../services/clinical-proxy.server.ts";
import { upstreamHttpAgent, upstreamHttpsAgent } from "../services/upstream-agents.server.ts";

test("isClinicalProxyPath allows clinical BFF routes and blocks retired or unknown endpoints", () => {
  const allowed = [
    "visits/symptom-options",
    "visits/reception/desk",
    "visits/reception/desk/pause",
    "visits/reception/desk/resume",
    "paraclinical/worklist",
    "paraclinical/11111111-2222-4333-8444-555555555555/result",
    "paraclinical/11111111-2222-4333-8444-555555555555/start",
    "visits/triage/queue",
    "visits/triage/history",
    "visits/triage/desk",
    "visits/triage/desk/availability",
    "visits/doctor/history/11111111-2222-4333-8444-555555555555",
    "visits/queue/P101.A",
    "departments",
    "users/me/profile",
    "users/audit/national-id/079123456789",
    "notifications/page",
    "notifications/read-all",
    "admin/service-points",
  ];

  for (const path of allowed) {
    assert.equal(isClinicalProxyPath(path), true, `Expected allowed: ${path}`);
  }

  const denied = [
    "reception-requests",
    "reception-requests/123",
    "appointments",
    "appointments/123",
    "visits/reception/walk-in",
    "auth/login",
    "../admin/users",
    "users/audit/national-id/bad/path",
  ];

  for (const path of denied) {
    assert.equal(isClinicalProxyPath(path), false, `Expected denied: ${path}`);
  }
});

test("isClinicalProxyDeletePath restricts DELETE to UUID-addressed admin resources", () => {
  const uuid = "11111111-2222-4333-8444-555555555555";
  for (const resource of [
    "schedules",
    "reception-shifts",
    "nurse-shifts",
    "triage-rules",
    "departments",
  ]) {
    assert.equal(isClinicalProxyDeletePath(`admin/${resource}/${uuid}`), true);
  }

  assert.equal(isClinicalProxyDeletePath(`admin/users/${uuid}`), false);
  assert.equal(isClinicalProxyDeletePath("admin/schedules/not-a-uuid"), false);
  assert.equal(isClinicalProxyDeletePath(`admin/schedules/${uuid}/extra`), false);
});

test("upstream keep-alive agents reuse connections with bounded socket pools", () => {
  for (const agent of [upstreamHttpAgent, upstreamHttpsAgent]) {
    assert.equal(agent.keepAlive, true);
    assert.equal(agent.keepAliveMsecs, 30_000);
    assert.equal(agent.maxSockets, 64);
    assert.equal(agent.maxFreeSockets, 16);
  }
});

test("AuthError preserves HTTP status and isUserProfile validates mustChangePassword flag", () => {
  const error = new AuthError("Tài khoản chưa kích hoạt", 403);
  assert.ok(error instanceof Error);
  assert.equal(error.name, "AuthError");
  assert.equal(error.message, "Tài khoản chưa kích hoạt");
  assert.equal(error.status, 403);

  const validStaff = {
    id: "u-1",
    email: "doctor@ezhealthcare.vn",
    name: "BS. A",
    role: "DOCTOR",
    profileComplete: true,
    mustChangePassword: true,
  };
  assert.equal(isUserProfile(validStaff), true);
  assert.equal(isUserProfile({ ...validStaff, mustChangePassword: "yes" }), false);
});
