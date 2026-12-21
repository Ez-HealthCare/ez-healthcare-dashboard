import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import { http } from "../lib/api/http.ts";
import { servicePoints } from "../services/service-point.service.ts";

let server;
let originalBaseURL;
const requests = [];

before(async () => {
  server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const rawBody = Buffer.concat(chunks).toString("utf8");
    const body = rawBody ? JSON.parse(rawBody) : undefined;
    requests.push({ method: req.method, url: req.url, body });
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

test("servicePoints CRUD, closure-check, and status transitions call expected admin endpoints", async () => {
  requests.length = 0;

  await servicePoints.list();
  await servicePoints.save({
    kind: "RECEPTION",
    code: "Q1",
    name: "Quầy tiếp đón 1",
    location: "Tầng 1",
  });
  await servicePoints.save(
    { kind: "TRIAGE", code: "SL1", name: "Bàn sàng lọc 1", location: "Tầng 1" },
    "sp-1"
  );
  await servicePoints.closure("sp-1");
  await servicePoints.status("sp-1", "PAUSED", "ACTIVE");

  assert.equal(requests[0].method, "GET");
  assert.equal(requests[0].url, "/clinical/admin/service-points");
  assert.equal(requests[1].method, "POST");
  assert.equal(requests[1].url, "/clinical/admin/service-points");
  assert.equal(requests[2].method, "PUT");
  assert.equal(requests[2].url, "/clinical/admin/service-points/sp-1");
  assert.equal(requests[3].method, "GET");
  assert.equal(requests[3].url, "/clinical/admin/service-points/sp-1/closure-check");
  assert.equal(requests[4].method, "PATCH");
  assert.equal(requests[4].url, "/clinical/admin/service-points/sp-1/status");
  assert.deepEqual(requests[4].body, { status: "PAUSED", expectedStatus: "ACTIVE" });
});

test("servicePoints nurse shifts and triage desk availability endpoints forward payloads", async () => {
  requests.length = 0;

  await servicePoints.shifts();
  await servicePoints.assign({
    pointId: "sp-2",
    nurseId: "nurse-1",
    shiftDate: "2026-12-21",
    shiftType: "MORNING",
  });
  await servicePoints.cancel("shift-9");
  await servicePoints.desk();
  await servicePoints.availability(false);

  assert.equal(requests[0].method, "GET");
  assert.equal(requests[0].url, "/clinical/admin/nurse-shifts");
  assert.equal(requests[1].method, "POST");
  assert.equal(requests[1].url, "/clinical/admin/nurse-shifts");
  assert.deepEqual(requests[1].body, {
    pointId: "sp-2",
    nurseId: "nurse-1",
    shiftDate: "2026-12-21",
    shiftType: "MORNING",
  });
  assert.equal(requests[2].method, "DELETE");
  assert.equal(requests[2].url, "/clinical/admin/nurse-shifts/shift-9");
  assert.equal(requests[3].method, "GET");
  assert.equal(requests[3].url, "/clinical/visits/triage/desk");
  assert.equal(requests[4].method, "POST");
  assert.equal(requests[4].url, "/clinical/visits/triage/desk/availability");
  assert.deepEqual(requests[4].body, { acceptingCalls: false });
});
