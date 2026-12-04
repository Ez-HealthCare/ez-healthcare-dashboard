import { canWriteDoctorVisit } from "../lib/doctor-access.ts";
import { VISIT_STATUS_LABELS, visitStatusLabel, patientRecordLink } from "../lib/visit-status.ts";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { HttpError } from "../lib/api/http.ts";
import { clinicalErrorMessage } from "../lib/clinical-error.ts";
import { news2Preview } from "../lib/news2-preview.ts";
import { FAST_RED_FLAG_REASON, NURSE_CASES } from "../lib/constants/nurse.ts";
import { http } from "../lib/api/http.ts";
import { clinicalService } from "../services/clinical.service.ts";
import {
  isClinicalProxyPath,
  isClinicalProxyDeletePath,
} from "../services/clinical-proxy.server.ts";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");
test("notification pagination forwards server filter and cursor through the guarded proxy", async () => {
  const cursor = "11111111-1111-4111-8111-111111111111";
  assert.equal(isClinicalProxyPath("notifications/page"), true);
  assert.equal(isClinicalProxyPath("notifications/foreign"), false);
  const previous = http.defaults.adapter;
  let actual;
  http.defaults.adapter = async (config) => {
    actual = { url: config.url, params: config.params };
    return {
      data: { items: [], nextCursor: null, total: 0, unreadCount: 0 },
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    };
  };
  try {
    const result = await clinicalService.notificationPage({ limit: 10, filter: "unread", cursor });
    assert.deepEqual(actual, {
      url: "/clinical/notifications/page",
      params: { limit: 10, filter: "unread", cursor },
    });
    assert.equal(result.nextCursor, null);
  } finally {
    http.defaults.adapter = previous;
  }
});
const readStaffUI = async () =>
  (
    await Promise.all([
      read("components/clinical/staff-clinical-panel.tsx"),
      read("components/clinical/nurse-overview.tsx"),
      read("components/doctor/doctor-workspace.tsx"),
    ])
  ).join("\n");

test("doctor history uses scoped read endpoints and forwards explicit filters", async () => {
  const id = "11111111-1111-4111-8111-111111111111";
  assert.equal(isClinicalProxyPath("visits/doctor/history"), true);
  assert.equal(isClinicalProxyPath(`visits/doctor/history/${id}`), true);
  assert.equal(isClinicalProxyPath("visits/doctor/history/arbitrary"), false);
  const previous = http.defaults.adapter;
  const requests = [];
  http.defaults.adapter = async (config) => {
    requests.push({ url: config.url, params: config.params, method: config.method });
    return { data: {}, status: 200, statusText: "OK", headers: {}, config };
  };
  try {
    await clinicalService.doctorHistory({ page: 2, completedDate: "2026-11-03", search: "CL-102" });
    await clinicalService.doctorHistoryDetail(id);
    assert.deepEqual(requests, [
      {
        url: "/clinical/visits/doctor/history",
        params: { page: 2, completedDate: "2026-11-03", search: "CL-102", pageSize: 10 },
        method: "get",
      },
      { url: `/clinical/visits/doctor/history/${id}`, params: undefined, method: "get" },
    ]);
  } finally {
    http.defaults.adapter = previous;
  }
});

test("patient history uses the scoped BFF endpoint and completed-only filter", async () => {
  assert.equal(isClinicalProxyPath("visits/me/history"), true);
  assert.equal(isClinicalProxyPath("visits/me/history/other-user"), false);
  const previous = http.defaults.adapter;
  const requests = [];
  http.defaults.adapter = async (config) => {
    requests.push({ url: config.url, params: config.params });
    return { data: { items: [], total: 0 }, status: 200, statusText: "OK", headers: {}, config };
  };
  try {
    await clinicalService.patientHistory(2, true);
    await clinicalService.patientHistory(1, false);
    assert.deepEqual(requests, [
      {
        url: "/clinical/visits/me/history",
        params: { page: 2, pageSize: 10, status: "COMPLETED" },
      },
      { url: "/clinical/visits/me/history", params: { page: 1, pageSize: 10 } },
    ]);
  } finally {
    http.defaults.adapter = previous;
  }
});

test("all visit states have shared labels and exact patient record links", () => {
  for (const status of [
    "HALL_WAITING",
    "RECEPTION_VERIFIED",
    "TRIAGE_PENDING",
    "CLINIC_WAITING",
    "CLINIC_CALLED",
    "TEMPORARILY_ABSENT",
    "IN_EXAMINATION",
    "PARACLINICAL_PENDING",
    "RE_EXAM_CALLING",
    "COMPLETED",
    "EMERGENCY_DISPATCHED",
    "CANCELLED",
  ]) {
    assert.ok(VISIT_STATUS_LABELS[status]?.length);
    assert.equal(visitStatusLabel(status), VISIT_STATUS_LABELS[status]);
  }
  assert.ok(visitStatusLabel("unknown").length);
  assert.equal(patientRecordLink("visit-id"), "/dashboard/patient/records?visitId=visit-id");
});

test("patient UI issues a ticket before the per-Visit symptom declaration", async () => {
  const [patient, service] = await Promise.all([
    readPatientUI(),
    read("services/clinical.service.ts"),
  ]);
  assert.match(service, /visits\/hall-ticket/);
  assert.match(service, /visits\/me\/current/);
  assert.match(patient, /Lấy số tiếp nhận/);
  assert.doesNotMatch(patient, /Tạo yêu cầu tiếp nhận/);
  assert.match(await read("components/patient/visit-declaration.tsx"), /saveVisitSymptoms/);
  assert.equal(isClinicalProxyPath("reception-requests/me/submit"), false);
  assert.equal(isClinicalProxyPath("visits/symptom-options"), true);
});

test("nurse triage endpoint passes the BFF and requires intake before assignment", async () => {
  assert.equal(isClinicalProxyPath("visits/triage/queue"), true);
  assert.equal(isClinicalProxyPath("visits/triage/queue/extra"), false);
  const [panel, service, patient] = await Promise.all([
    readStaffUI(),
    read("services/clinical.service.ts"),
    readPatientUI(),
  ]);
  assert.match(service, /visits\/triage\/queue/);
  assert.match(panel, /useClinicalData\(clinicalActions.triageQueue\)/);
  assert.doesNotMatch(panel, /clinicalActions.verify/);
  assert.match(panel, /disabled=\{!row.intakeCompleted\}/);
  assert.match(patient.replace(/\s+/g, " "), /Điều dưỡng sẽ gọi bạn để đo sinh hiệu và sàng lọc/);
  assert.match(patient, /Đến khu vực chờ trước phòng khám/);
  assert.match(patient, /next.destination.name/);
});

test("NEWS2 preview covers incomplete inputs, risk thresholds, and red flags", () => {
  const normal = {
    respiratoryRate: 16,
    spo2: 98,
    bloodPressureSystolic: 120,
    heartRate: 75,
    temperature: 37,
  };
  assert.deepEqual(news2Preview({}), { score: null, risk: null });
  assert.deepEqual(news2Preview({ spo2: null }), { score: null, risk: null });
  assert.deepEqual(news2Preview({ spo2: 85 }), { score: null, risk: "HIGH" });
  assert.deepEqual(news2Preview(normal), { score: 0, risk: "LOW" });
  assert.deepEqual(news2Preview({ ...normal, respiratoryRate: 24, heartRate: 120 }), {
    score: 4,
    risk: "LOW",
  });
  assert.deepEqual(news2Preview({ ...normal, respiratoryRate: 25, heartRate: 120 }), {
    score: 5,
    risk: "MEDIUM",
  });
  assert.deepEqual(news2Preview({ ...normal, respiratoryRate: 25, heartRate: 135 }), {
    score: 6,
    risk: "MEDIUM",
  });
  assert.deepEqual(
    news2Preview({ ...normal, respiratoryRate: 25, heartRate: 135, temperature: 38.5 }),
    { score: 7, risk: "HIGH" }
  );
  assert.deepEqual(news2Preview({ ...normal, spo2: 85 }), { score: 3, risk: "HIGH" });
  assert.deepEqual(news2Preview({ ...normal, bloodPressureSystolic: 80 }), {
    score: 3,
    risk: "HIGH",
  });
  assert.deepEqual(news2Preview({ ...normal, spo2: 90 }), { score: 3, risk: "LOW" });
  assert.deepEqual(news2Preview({ ...normal, bloodPressureSystolic: 90 }), {
    score: 3,
    risk: "LOW",
  });
});

test("N08: four pilot samples keep structured symptoms consistent with routing", () => {
  assert.equal(NURSE_CASES.length, 4);
  const expected = [
    ["P.105", 120, 80, 84, 38, 96, 20, "3 ngày trước", "Vừa", "3 ngày"],
    ["P.105", 115, 75, 82, 37.8, 95, 19, "hơn 3 tuần trước", "Nặng", "1 tháng"],
    ["P.103", 165, 100, 88, 36.8, 98, 16, "sáng nay", "Vừa", "vài ngày"],
    ["P.106", 135, 85, 90, 37.2, 98, 18, "đột ngột 2 giờ trước", "Nặng", "2 giờ"],
  ];
  const complaints = [
    "Ho khạc đờm vàng, sốt, thở rít bỏng rát sau xương ức",
    "Ho khạc đờm lẫn máu kéo dài > 3 tuần, sốt nhẹ về chiều, gầy sút cân",
    "Đã có tiền sử tăng huyết áp, đến kiểm tra lại huyết áp theo dõi định kỳ",
    "Cơn đau quặn thận thắt lưng lan bẹn, buồn nôn, đái buốt đái máu",
  ];
  NURSE_CASES.forEach(({ departmentCode, intake }, index) => {
    assert.deepEqual(
      [
        departmentCode,
        ...[
          "bloodPressureSystolic",
          "bloodPressureDiastolic",
          "heartRate",
          "temperature",
          "spo2",
          "respiratoryRate",
          "symptomOnset",
          "symptomSeverity",
          "symptomDuration",
        ].map((key) => intake[key]),
      ],
      expected[index]
    );
    assert.equal(intake.chiefComplaint, complaints[index]);
    assert.equal(intake.isRedFlag, false);
    assert.equal(intake.noCurrentSymptoms, false);
    assert.ok(intake.symptomCodes.length > 0);
    assert.ok(news2Preview(intake).score < 7);
  });
  assert.deepEqual(NURSE_CASES[2].intake.symptomCodes, ["SYM_BP_RECHECK"]);
});

test("N07: intake transport preserves the F.A.S.T flag and reason without a contract change", async () => {
  const previousAdapter = http.defaults.adapter;
  const requests = [];
  http.defaults.adapter = async (config) => {
    requests.push({ url: config.url, method: config.method, body: JSON.parse(config.data) });
    return {
      data: { status: "EMERGENCY_DISPATCHED", isRedFlag: true },
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    };
  };
  try {
    const intake = {
      ...NURSE_CASES[0].intake,
      isRedFlag: true,
      redFlagReason: FAST_RED_FLAG_REASON,
    };
    const result = await clinicalService.intake("fast-visit", intake);
    assert.equal(result.status, "EMERGENCY_DISPATCHED");
    assert.deepEqual(requests[0], {
      url: "/clinical/visits/fast-visit/intake",
      method: "put",
      body: JSON.parse(JSON.stringify(intake)),
    });
    await clinicalService.intake("non-fast-visit", { ...NURSE_CASES[0].intake, isRedFlag: false });
    assert.equal(requests[1].body.isRedFlag, false);
    assert.equal(requests[1].body.redFlagReason, undefined);
  } finally {
    http.defaults.adapter = previousAdapter;
  }
});

test("nurse UI wires quick chips, F.A.S.T alert and suggestions scoped to the saved visit", async () => {
  const panel = await readStaffUI();
  assert.match(panel, /NURSE_CASES.map/);
  assert.match(panel, /form.setFieldsValue\(sample.intake\)/);
  assert.match(panel, /clinicalActions.visitRecommendation\(selected.visitId\)/);
  assert.match(panel, /name="isRedFlag" valuePropName="checked"/);
  assert.match(panel, /isRedFlag: !!values.isRedFlag/);
  assert.match(panel, /redFlagReason: values.isRedFlag \? FAST_RED_FLAG_REASON : undefined/);
  assert.match(
    panel,
    /Dấu hiệu F.A.S.T tích cực: Hệ thống sẽ chuyển ngay sang Cấp cứu STAT P.001 khi Lưu/
  );
  assert.match(panel, /clinicalActions.visitRecommendation\(row.visitId\)/);
  assert.match(
    panel,
    /\[selected.visitId\]:[\s\S]*?result.status === "EMERGENCY_DISPATCHED"\s+\? undefined\s+: suggestedDepartmentCode/
  );
});

test("staff UI exposes intake, assignment, scheduled-room queue and examination start", async () => {
  const [panel, service] = await Promise.all([readStaffUI(), read("services/clinical.service.ts")]);
  for (const label of ["Mở phiếu sàng lọc", "Tiếp tục phân phòng", "Tiếp nhận khám"]) {
    assert.match(panel, new RegExp(label));
  }
  for (const endpoint of ["/intake", "/assign-clinic", "/doctor/rooms", "/start-exam"]) {
    assert.ok(service.includes(endpoint));
  }
});

test("clinical BFF is allowlisted and preserves idempotency keys", async () => {
  const proxy = await read("services/clinical-proxy.server.ts");
  assert.match(proxy, /const ALLOWED/);
  assert.match(proxy, /Idempotency-Key/);
  assert.equal(isClinicalProxyPath("users"), false);
  assert.equal(isClinicalProxyPath("users/me/profile"), true);
  assert.equal(isClinicalProxyPath("admin"), false);
  assert.equal(isClinicalProxyPath("visits/reception/queue"), true);
  assert.equal(isClinicalProxyPath("visits/reception/expired"), true);
  assert.equal(isClinicalProxyPath("visits/reception/walk-in"), false);
  assert.equal(isClinicalProxyPath("users/audit/national-id/012345678901"), true);
  assert.equal(isClinicalProxyPath("users/audit/national-id/012345678901/extra"), false);
  assert.equal(isClinicalProxyPath("users/audit"), false);
  assert.equal(
    isClinicalProxyPath("paraclinical/11111111-1111-4111-8111-111111111111/result"),
    true
  );
  assert.equal(isClinicalProxyPath("paraclinical/worklist"), true);
  assert.equal(
    isClinicalProxyPath("paraclinical/11111111-1111-4111-8111-111111111111/result/extra"),
    false
  );
  assert.match(proxy, /path \+ query/);
});

test("doctor dossier, diagnostic results and specialty transfer preserve the backend contract", async () => {
  const previousAdapter = http.defaults.adapter;
  const requests = [];
  http.defaults.adapter = async (config) => {
    requests.push({
      url: config.url,
      method: config.method,
      body: config.data ? JSON.parse(config.data) : undefined,
      idempotencyKey: config.headers.get("Idempotency-Key"),
    });
    return { data: {}, status: 200, statusText: "OK", headers: {}, config };
  };
  try {
    await clinicalService.visitDossier("doctor-visit");
    await clinicalService.diagnosticResult("lab-step");
    const input = {
      targetDepartmentCode: "P.108",
      transferReason: "Cần khám chuyên khoa",
      clinicalSummary: "Nội dung bàn giao do bác sĩ nhập",
    };
    await clinicalService.transferClinic("doctor-visit", input);
    assert.deepEqual(
      requests.slice(0, 2).map(({ url, method }) => ({ url, method })),
      [
        { url: "/clinical/visits/doctor-visit", method: "get" },
        { url: "/clinical/paraclinical/lab-step/result", method: "get" },
      ]
    );
    assert.equal(requests[2].url, "/clinical/visits/doctor-visit/transfer");
    assert.equal(requests[2].method, "post");
    assert.deepEqual(requests[2].body, input);
    assert.ok(requests[2].idempotencyKey);
  } finally {
    http.defaults.adapter = previousAdapter;
  }
});

test("Phase C presents structured clinical failures and expired-ticket recovery", async () => {
  const [messages, patient, staff, service] = await Promise.all([
    read("lib/clinical-error.ts"),
    readPatientUI(),
    readStaffUI(),
    read("services/clinical.service.ts"),
  ]);
  for (const code of [
    "QUEUE_CLOSED",
    "TICKET_EXPIRED",
    "ROOM_QUOTA_REACHED",
    "VISIT_STATE_CONFLICT",
    "IDEMPOTENCY_CONFLICT",
    "ROOM_ACCESS_DENIED",
  ]) {
    assert.match(messages, new RegExp(code));
  }
  assert.match(patient, /Lượt đã hết hiệu lực/);
  assert.match(staff, /Lượt hết hạn/);
  assert.match(service, /visits\/reception\/expired/);
  assert.match(service, /reissueExpiredTicket/);
});

test("clinical validation errors stay readable and intake ranges match the API", async () => {
  assert.equal(
    clinicalErrorMessage(new HttpError(400, { message: ["first failure", "second failure"] })),
    "first failure; second failure"
  );

  const staff = await readStaffUI();
  for (const range of [
    /bloodPressureDiastolic[\s\S]*?min: 30, max: 160/,
    /heartRate[\s\S]*?min: 30, max: 240/,
    /temperature[\s\S]*?min: 34, max: 43/,
    /respiratoryRate[\s\S]*?min: 8, max: 60/,
  ]) {
    assert.match(staff, range);
  }
  assert.match(staff, /Đã chuyển cấp cứu/);
  assert.match(staff, /Không phân phòng khám thường/);
});

test("doctor writes require the current doctor's identity and matching examination state", () => {
  const queue = { status: "IN_EXAMINATION" };
  const own = { status: "IN_EXAMINATION", currentDoctor: { id: "doctor-a", name: "Doctor A" } };
  assert.equal(canWriteDoctorVisit("doctor-a", queue, own), true);
  assert.equal(canWriteDoctorVisit("doctor-b", queue, own), false);
  assert.equal(canWriteDoctorVisit("", queue, own), false);
  assert.equal(canWriteDoctorVisit("doctor-a", queue, undefined), false);
  assert.equal(canWriteDoctorVisit("doctor-a", queue, { status: "IN_EXAMINATION" }), false);
  assert.equal(canWriteDoctorVisit("doctor-a", { status: "CLINIC_CALLED" }, own), false);
  assert.equal(
    canWriteDoctorVisit("doctor-a", queue, { ...own, status: "PARACLINICAL_PENDING" }),
    false
  );
});

async function readPatientUI() {
  return (
    await Promise.all([
      read("components/patient/patient-dashboard.tsx"),
      read("components/patient/patient-journey.tsx"),
      read("components/patient/patient-start-visit.tsx"),
      read("lib/patient-journey.ts"),
    ])
  ).join("\n");
}

test("hall ticket retries preserve a caller-provided idempotency key through the guarded proxy", async () => {
  assert.equal(isClinicalProxyPath("visits/hall-ticket"), true);
  const previous = http.defaults.adapter;
  const requests = [];
  http.defaults.adapter = async (config) => {
    requests.push({
      url: config.url,
      method: config.method,
      key: config.headers.get("Idempotency-Key"),
    });
    return {
      data: { visitId: "fixture", hallTicketNumber: "A-015", status: "HALL_WAITING" },
      status: 201,
      statusText: "Created",
      headers: {},
      config,
    };
  };
  try {
    await clinicalService.requestHallTicket("fixture-retry-key");
    await clinicalService.requestHallTicket("fixture-retry-key");
    assert.deepEqual(
      requests,
      Array.from({ length: 2 }, () => ({
        url: "/clinical/visits/hall-ticket",
        method: "post",
        key: "fixture-retry-key",
      }))
    );
  } finally {
    http.defaults.adapter = previous;
  }
});

test("patient history filters on the server and completed records cannot be broadened by a status override", async () => {
  const previous = http.defaults.adapter;
  const queries = [];
  http.defaults.adapter = async (config) => {
    queries.push(config.params);
    return { data: { items: [], total: 0 }, status: 200, statusText: "OK", headers: {}, config };
  };
  try {
    await clinicalService.patientHistory(2, false, "CANCELLED");
    await clinicalService.patientHistory(1, true, "CANCELLED");
    await clinicalService.patientHistory(1, false);
    assert.deepEqual(queries, [
      { page: 2, pageSize: 10, status: "CANCELLED" },
      { page: 1, pageSize: 10, status: "COMPLETED" },
      { page: 1, pageSize: 10 },
    ]);
  } finally {
    http.defaults.adapter = previous;
  }
});

test("per-Visit declarations preserve revisions and assignment reasons through the BFF", async () => {
  const previous = http.defaults.adapter,
    calls = [];
  const id = "11111111-1111-4111-8111-111111111111";
  http.defaults.adapter = async (config) => {
    calls.push({
      url: config.url,
      method: config.method,
      data: typeof config.data === "string" ? JSON.parse(config.data) : config.data,
    });
    return { data: {}, status: 200, statusText: "OK", headers: {}, config };
  };
  try {
    await clinicalService.saveVisitSymptoms(id, {
      revision: 3,
      chiefComplaint: "Tái khám",
      symptomCodes: [],
      noCurrentSymptoms: true,
      completed: true,
    });
    await clinicalService.visitRecommendation(id);
    await clinicalService.assign(id, "P.103", "Đối chiếu hồ sơ tái khám");
    assert.equal(calls[0].url, "/clinical/visits/" + id + "/symptoms");
    assert.equal(calls[0].data.revision, 3);
    assert.equal(calls[1].url, "/clinical/visits/" + id + "/recommendation");
    assert.equal(calls[2].data.overrideReason, "Đối chiếu hồ sơ tái khám");
    assert.equal(isClinicalProxyPath("visits/" + id + "/symptoms"), true);
    assert.equal(isClinicalProxyPath("appointments/reception/today"), false);
    assert.equal(isClinicalProxyPath("reception-requests/me/submit"), false);
  } finally {
    http.defaults.adapter = previous;
  }
});

test("Admin DELETE allowlist admits only existing schedule/shift/rule removals", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  for (const resource of ["schedules", "reception-shifts", "triage-rules", "departments"])
    assert.equal(isClinicalProxyDeletePath("admin/" + resource + "/" + id), true);
  for (const path of [
    "admin/users/" + id,
    "visits/" + id,
    "admin/schedules",
    "admin/schedules/not-a-uuid",
    "admin/schedules/" + id + "/extra",
    "admin/configs/" + id,
  ])
    assert.equal(isClinicalProxyDeletePath(path), false);
});

