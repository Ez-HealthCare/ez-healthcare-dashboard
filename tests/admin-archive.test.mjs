import { test } from "node:test";
import assert from "node:assert/strict";
import { adminService } from "../services/admin.service.ts";
import { http } from "../lib/api/http.ts";
async function respond(data, run) {
  const previous = http.defaults.adapter;
  let request;
  http.defaults.adapter = async (config) => {
    request = config;
    return { data, status: 200, statusText: "OK", headers: {}, config };
  };
  try {
    await run(() => request);
  } finally {
    http.defaults.adapter = previous;
  }
}
test("archive list forwards filter and preserves timestamp", async () => {
  const data = [{ id: "r", archivedAt: "2026-11-26T12:57:12.857Z", isActive: false }];
  await respond(data, async (request) => {
    assert.deepEqual(await adminService.getArchivedDepartments(), data);
    assert.deepEqual(request().params, { archived: true });
  });
});
for (const data of [
  [{ id: "r", archivedAt: null, isActive: false }],
  [{ id: "r", archivedAt: "2026-11-26T12:57:12.857Z", isActive: true }],
])
  test("rejects wrong archive catalog " + JSON.stringify(data), async () => {
    await respond(data, async () => {
      await assert.rejects(adminService.getArchivedDepartments(), /không hợp lệ/);
    });
  });
test("a genuinely empty archived catalog remains valid", async () => {
  await respond([], async () => assert.deepEqual(await adminService.getArchivedDepartments(), []));
});
