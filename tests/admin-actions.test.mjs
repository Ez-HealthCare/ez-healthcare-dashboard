import assert from "node:assert/strict";
import { test } from "node:test";
import { etaHistogram } from "../lib/admin-analytics.ts";
import { http } from "../lib/api/http.ts";
import { adminService as admin } from "../services/admin.service.ts";
import { servicePoints } from "../services/service-point.service.ts";
import { filterDepartments, filterServicePoints } from "../lib/admin-catalog.ts";
import { isAdminConflict } from "../lib/admin-error.ts";
import { isPastAdminDate } from "../lib/admin-schedule.ts";

test("room search ignores accents, filters type and status and preserves original order", () => {
  const room = { name: "Đông y", roomType: "CONSULTATION", isActive: true };
  const rooms = [
    { ...room, code: "P.101" },
    { ...room, code: "P.2", isActive: false },
    { ...room, code: "P.01", roomType: "LABORATORY" },
  ];
  assert.deepEqual(
    filterDepartments(rooms, " dong Y ").map((r) => r.code),
    ["P.01", "P.2", "P.101"]
  );
  assert.deepEqual(filterDepartments(rooms, "", "CONSULTATION", "active"), [rooms[0]]);
  assert.deepEqual(filterDepartments(rooms, "P.2", undefined, "paused"), [rooms[1]]);
  assert.deepEqual(filterDepartments(rooms, "P.101", "LABORATORY"), []);
  assert.deepEqual(
    rooms.map((r) => r.code),
    ["P.101", "P.2", "P.01"]
  );
});

test("archived desks stay separate when a managed-status filter persists", () => {
  const desk = { name: "Bàn", location: "Tầng 2", kind: "TRIAGE", code: "01", status: "PAUSED" };
  const counters = [
    desk,
    { ...desk, kind: "RECEPTION", status: "ACTIVE" },
    { ...desk, status: "ARCHIVED" },
  ];
  assert.deepEqual(filterServicePoints(counters, "TẦNG", "TRIAGE", "ALL", false), [desk]);
  assert.deepEqual(filterServicePoints(counters, "01", "ALL", "ACTIVE", false), [counters[1]]);
  assert.deepEqual(filterServicePoints(counters, "", "ALL", "ACTIVE", true), [counters[2]]);
  assert.deepEqual(filterServicePoints(counters, "03", "ALL", "ALL", false), []);
});

test("a new hospital day closes yesterday at 17:00 UTC", () => {
  const midnight = new Date("2026-12-31T17:00:00Z");
  assert.equal(isPastAdminDate("2026-12-31", midnight), true);
  assert.equal(isPastAdminDate("2027-01-01", midnight), false);
});
test("conflicts are distinguished from validation errors", () => {
  for (const e of [{ status: 409 }, { response: { status: 409 } }])
    assert.equal(isAdminConflict(e), true);
  for (const e of [null, { status: 400 }, new Error("offline")])
    assert.equal(isAdminConflict(e), false);
});

test("ETA histogram excludes unevaluated forecasts and keeps buckets in threshold order", () => {
  const rows = etaHistogram({
    evaluatedCount: 8,
    totalForecasts: 10,
    distribution: { under3Min: 4, from3To5Min: 2, from5To10Min: 1, over10Min: 1 },
  });
  assert.deepEqual(
    rows.map((r) => r.count),
    [4, 2, 1, 1]
  );
  assert.deepEqual(
    rows.map((r) => r.percent),
    [50, 25, 12.5, 12.5]
  );
  assert.deepEqual(
    etaHistogram().map((r) => r.percent),
    [0, 0, 0, 0]
  );
});

function capture(t, data) {
  const previous = http.defaults.adapter;
  t.after(() => {
    http.defaults.adapter = previous;
  });
  const requests = [];
  http.defaults.adapter = async (config) => {
    requests.push(config);
    return { data, status: 200, statusText: "OK", headers: {}, config };
  };
  return requests;
}
const date = "2026-12-21";
const period = { startDate: date, endDate: date };
const filter = { search: "point", actorRole: "ADMIN", page: 2, limit: 10 };
const users = { search: "A", isActive: false, role: "NURSE" };
for (const [path, load, params] of [
  ["users", () => admin.getUsers(users), users],
  ["audit-logs", () => admin.getAuditLogs(filter), filter],
  [
    "schedules",
    () => admin.getSchedules(date, "P.103"),
    { shiftDate: date, departmentCode: "P.103" },
  ],
  [
    "reports/summary",
    () => admin.getReportSummary({ ...period, departmentId: "room" }),
    { ...period, departmentId: "room" },
  ],
  ["reports/departments", () => admin.getDepartmentReports(period), period],
  ["reports/eta-performance", () => admin.getEtaPerformance(period), period],
  ["reports/triage-risk", () => admin.getTriageRiskReport(period), period],
  ["departments/room/closure-check", () => admin.checkDepartmentClosure("room")],
  ["service-points/p/closure-check", () => servicePoints.closure("p")],
  ["service-points", servicePoints.list],
  ["nurse-shifts", servicePoints.shifts],
  ["diagnostic-services", admin.getDiagnostics],
  ["specialties", admin.getSpecialties],
]) {
  test("GET " + path + " forwards filters and unwraps the response", async (t) => {
    const result = { items: [], total: 0 };
    const requests = capture(t, result);
    assert.deepEqual(await load(), result);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, "/clinical/admin/" + path);
    assert.equal(requests[0].method, "get");
    assert.deepEqual(requests[0].params, params);
  });
}
test("CSV export preserves Unicode and requests text", async (t) => {
  const csv = "Tên phòng,Ngày\nHô hấp,2026-12-21";
  const requests = capture(t, csv);
  assert.equal(await admin.exportReportCsv(period), csv);
  assert.equal(requests[0].responseType, "text");
  assert.equal(requests[0].url, "/clinical/admin/reports/export");
  assert.deepEqual(requests[0].params, period);
});
const point = { kind: "RECEPTION", code: "01", name: "Quầy 01", location: "Tầng 1" };
const shift = { shiftDate: date, shiftType: "MORNING" };
const roleChange = {
  role: "DOCTOR",
  specialtyId: "cardio",
  expectedRole: "NURSE",
  roleChangeReason: "handover",
  handoverConfirmed: true,
};
const rule = {
  symptomName: "Test",
  targetDepartmentId: "room",
  isRedFlag: false,
  contraindicationTags: [],
};
for (const [method, path, send, body] of [
  [
    "post",
    "users",
    admin.createStaffUser,
    { name: "Test", email: "a@example.test", role: "NURSE" },
  ],
  ["put", "users/u", (v) => admin.updateStaffUser("u", v), roleChange],
  ["patch", "users/u/status", (v) => admin.toggleUserStatus("u", v.isActive), { isActive: false }],
  [
    "post",
    "departments",
    admin.createDepartment,
    { name: "Test", roomType: "CONSULTATION", code: "P.103", floor: 0 },
  ],
  ["put", "departments/d", (v) => admin.updateDepartment("d", v), { isActive: false }],
  ["post", "departments/d/restore", () => admin.restoreDepartment("d")],
  ["post", "service-points", (v) => servicePoints.save(v), point],
  ["put", "service-points/p", (v) => servicePoints.save(v, "p"), point],
  [
    "patch",
    "service-points/p/status",
    (v) => servicePoints.status("p", v.status, v.expectedStatus),
    { status: "PAUSED", expectedStatus: "ACTIVE" },
  ],
  [
    "post",
    "schedules",
    admin.createSchedule,
    { ...shift, doctorId: "dr", departmentCode: "P.103", maxQuota: 12 },
  ],
  ["post", "nurse-shifts", servicePoints.assign, { ...shift, pointId: "p", nurseId: "n" }],
  ["delete", "nurse-shifts/s", () => servicePoints.cancel("s")],
  ["delete", "schedules/s", () => admin.deleteSchedule("s")],
  ["delete", "reception-shifts/s", () => admin.deleteReceptionShift("s")],
  [
    "put",
    "diagnostic-services/d",
    (v) => admin.updateDiagnostic("d", v),
    { name: "Test", departmentId: "lab", revision: 4, isActive: false },
  ],
  ["post", "triage-rules", admin.createTriageRule, { ...rule, symptomCode: "SYM_TEST" }],
  ["put", "triage-rules/r", (v) => admin.updateTriageRule("r", v), rule],
  ["delete", "triage-rules/r", () => admin.deleteTriageRule("r")],
]) {
  test(method + " " + path + " preserves the mutation contract", async (t) => {
    const requests = capture(t, { id: "ok" });
    await send(body);
    assert.equal(requests.length, 1);
    const [req] = requests;
    assert.equal(req.url, "/clinical/admin/" + path);
    assert.equal(req.method, method);
    assert.deepEqual(req.data === undefined ? undefined : JSON.parse(req.data), body);
  });
}
