import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import { http } from "../lib/api/http.ts";
import { clinicalService } from "../services/clinical.service.ts";

let server;
let originalBaseURL;
const requests = [];

before(async () => {
  server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const rawBody = Buffer.concat(chunks).toString("utf8");
    const body = rawBody ? JSON.parse(rawBody) : undefined;
    requests.push({
      method: req.method,
      url: req.url,
      headers: req.headers,
      body,
    });
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ ok: true, method: req.method, url: req.url, body }));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  originalBaseURL = http.defaults.baseURL;
  http.defaults.baseURL = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  http.defaults.baseURL = originalBaseURL;
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

test("patient profile, symptoms, hall ticket, and arrival endpoints send expected payloads", async () => {
  requests.length = 0;

  await clinicalService.myProfile();
  await clinicalService.updateMyProfile({ fullName: "Nguyen Van A" });
  await clinicalService.currentVisit();
  await clinicalService.requestHallTicket("idem-fixed");
  await clinicalService.requestHallTicket();
  await clinicalService.reissueHallTicket("v-1");
  await clinicalService.reportReturn("v-1");
  await clinicalService.symptomOptions();
  await clinicalService.visitSymptoms("v-1");
  await clinicalService.saveVisitSymptoms("v-1", { symptomCodes: ["FEVER"], notes: "Sốt nhẹ" });
  await clinicalService.visitRecommendation("v-1");
  await clinicalService.confirmStageArrival("v-1", "triage", "H-01");
  await clinicalService.receptionLiveGrant();

  assert.equal(requests[0].url, "/clinical/users/me/profile");
  assert.equal(requests[1].method, "PUT");
  assert.deepEqual(requests[1].body, { fullName: "Nguyen Van A" });
  assert.equal(requests[2].url, "/clinical/visits/me/current");
  assert.equal(requests[3].headers["idempotency-key"], "idem-fixed");
  assert.match(requests[4].headers["idempotency-key"], /^[0-9a-f-]+$/);
  assert.equal(requests[5].url, "/clinical/visits/v-1/reissue");
  assert.deepEqual(requests[5].body, { kind: "HALL" });
  assert.equal(requests[6].url, "/clinical/visits/v-1/report-return");
  assert.equal(requests[7].url, "/clinical/visits/symptom-options");
  assert.equal(requests[8].url, "/clinical/visits/v-1/symptoms");
  assert.equal(requests[9].method, "PUT");
  assert.equal(requests[10].url, "/clinical/visits/v-1/recommendation");
  assert.equal(requests[11].url, "/clinical/visits/v-1/station-arrival/triage?ticketNumber=H-01");
  assert.equal(requests[12].url, "/clinical/visits/me/reception-live");
});

test("reception and triage workflows forward query params, desk toggles, and idempotency keys", async () => {
  requests.length = 0;

  await clinicalService.receptionRecords({ businessDate: "2026-12-21", search: "An", page: 2 });
  await clinicalService.receptionQueue();
  await clinicalService.expiredReceptionQueue("2026-12-20");
  await clinicalService.expiredReceptionQueue();
  await clinicalService.receptionDesk();
  await clinicalService.setReceptionDeskAvailability(true);
  await clinicalService.setReceptionDeskAvailability(false);
  await clinicalService.startReceptionVerification("v-2");
  await clinicalService.verify("v-2", "BHYT-123");
  await clinicalService.rejectVerification("v-2", "Sai CCCD");
  await clinicalService.callReceptionTicket("v-2");
  await clinicalService.callNextReceptionTicket();
  await clinicalService.pauseReceptionTicket("v-2", "Tạm vắng");
  await clinicalService.recallReceptionTicket("v-2");
  await clinicalService.findPatientByNationalId("079/123");
  await clinicalService.createWalkInTicket("p-1");
  await clinicalService.triageQueue();
  await clinicalService.nurseHistory({ page: 1, pageSize: 10, businessDate: "2026-12-21" });
  await clinicalService.startTriage("v-2");
  await clinicalService.intake("v-2", { chiefComplaint: "Ho" });
  await clinicalService.assign(
    "v-2",
    "NOI-1",
    "Bác sĩ chỉ định",
    { keywordReviewConfirmed: true, keywordReviewToken: "tok-1" },
    "assign-key"
  );
  await clinicalService.reissueClinicTicket("v-2", "Mất phiếu");
  await clinicalService.reissueExpiredTicket("v-2", "HALL", "Quá giờ");

  assert.equal(
    requests[0].url,
    "/clinical/visits/reception/records?businessDate=2026-12-21&search=An&page=2"
  );
  assert.equal(requests[1].url, "/clinical/visits/reception/queue");
  assert.equal(requests[2].url, "/clinical/visits/reception/expired?businessDate=2026-12-20");
  assert.equal(requests[3].url, "/clinical/visits/reception/expired");
  assert.equal(requests[4].url, "/clinical/visits/reception/desk");
  assert.equal(requests[5].url, "/clinical/visits/reception/desk/resume");
  assert.equal(requests[6].url, "/clinical/visits/reception/desk/pause");
  assert.equal(requests[8].method, "PUT");
  assert.deepEqual(requests[8].body, {
    nationalIdVerified: true,
    insuranceCardNumber: "BHYT-123",
  });
  assert.equal(requests[14].url, "/clinical/users/audit/national-id/079%2F123");
  assert.ok(requests[15].headers["idempotency-key"]);
  assert.equal(requests[20].url, "/clinical/visits/v-2/assign-clinic");
  assert.equal(requests[20].headers["idempotency-key"], "assign-key");
  assert.deepEqual(requests[20].body, {
    departmentCode: "NOI-1",
    overrideReason: "Bác sĩ chỉ định",
    keywordReviewConfirmed: true,
    keywordReviewToken: "tok-1",
  });
  assert.deepEqual(requests[21].body, { kind: "CLINIC", reason: "Mất phiếu" });
  assert.deepEqual(requests[22].body, { kind: "HALL", reason: "Quá giờ" });
});

test("doctor, lab, and notification endpoints encode path segments and forward bodies", async () => {
  requests.length = 0;

  await clinicalService.doctorRooms();
  await clinicalService.departments();
  await clinicalService.roomQueue("P 101");
  await clinicalService.visitDossier("v-3");
  await clinicalService.call("v-3");
  await clinicalService.startExam("v-3");
  await clinicalService.requeue("v-3", "Bệnh nhân ra ngoài");
  await clinicalService.createOrders("v-3", { orders: ["CBC"], workingDiagnosis: "Nhiễm siêu vi" });
  await clinicalService.transferClinic("v-3", {
    targetDepartmentCode: "TIM-1",
    transferReason: "Đau ngực",
  });
  await clinicalService.conclude("v-3", {
    icd10Code: "J06.9",
    icd10Name: "Viêm đường hô hấp trên",
    items: [],
  });
  await clinicalService.labWorklist("LAB-01", true);
  await clinicalService.startLabExecution("step-1");
  await clinicalService.submitLabResult("step-1", { summary: "Bình thường" });
  await clinicalService.diagnosticResult("step-1");
  await clinicalService.notifications();
  await clinicalService.markAllRead();
  await clinicalService.markNotificationRead("notif/1");

  assert.equal(requests[0].url, "/clinical/visits/doctor/rooms");
  assert.equal(requests[1].url, "/clinical/departments");
  assert.equal(requests[2].url, "/clinical/visits/queue/P%20101");
  assert.equal(requests[3].url, "/clinical/visits/v-3");
  assert.equal(requests[4].method, "PUT");
  assert.equal(requests[5].url, "/clinical/visits/v-3/start-exam");
  assert.deepEqual(requests[6].body, { reason: "Bệnh nhân ra ngoài" });
  assert.equal(requests[7].url, "/clinical/visits/v-3/orders");
  assert.ok(requests[8].headers["idempotency-key"]);
  assert.equal(requests[9].url, "/clinical/visits/v-3/conclusion");
  assert.equal(
    requests[10].url,
    "/clinical/paraclinical/worklist?departmentCode=LAB-01&completed=true"
  );
  assert.equal(requests[11].url, "/clinical/paraclinical/step-1/start");
  assert.equal(requests[12].url, "/clinical/paraclinical/step-1/result");
  assert.equal(requests[13].method, "GET");
  assert.equal(requests[14].url, "/clinical/notifications");
  assert.equal(requests[15].method, "PATCH");
  assert.equal(requests[15].url, "/clinical/notifications/read-all");
  assert.equal(requests[16].url, "/clinical/notifications/notif%2F1/read");
});
