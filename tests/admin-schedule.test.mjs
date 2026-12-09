import { adminService } from "../services/admin.service.ts";
import { http } from "../lib/api/http.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { scheduleDayOffset, scheduleWeekStart, scheduleWeekDays } from "../lib/admin-schedule.ts";

test("weeks start on Monday, including a Sunday selection", () => {
  assert.equal(scheduleWeekStart("2026-11-26"), "2026-11-23");
  assert.equal(scheduleWeekStart("2026-11-29"), "2026-11-23");
  assert.equal(scheduleWeekStart("2026-11-23"), "2026-11-23");
});
test("week navigation crosses month and year boundaries without local-time drift", () => {
  assert.deepEqual(scheduleWeekDays("2027-01-01"), [
    "2026-12-28",
    "2026-12-29",
    "2026-12-30",
    "2026-12-31",
    "2027-01-01",
    "2027-01-02",
    "2027-01-03",
  ]);
  assert.equal(scheduleDayOffset("2026-12-28", 7), "2027-01-04");
  assert.equal(scheduleDayOffset("2027-01-04", -7), "2026-12-28");
});
test("leap day and daylight-saving boundaries keep seven distinct calendar dates", () => {
  assert.equal(scheduleDayOffset("2024-02-28", 1), "2024-02-29");
  assert.equal(scheduleDayOffset("2024-02-29", 1), "2024-03-01");
  const days = scheduleWeekDays("2026-03-08");
  assert.equal(days[0], "2026-03-02");
  assert.equal(days[6], "2026-03-08");
  assert.equal(new Set(days).size, 7);
});

test("past shifts use Vietnam end-of-shift boundaries", async () => {
  const { isPastAdminShift } = await import("../lib/admin-schedule.ts");
  const at = (time) => new Date("2026-11-26T" + time + "Z");
  assert.equal(isPastAdminShift("2026-11-26", "MORNING", at("04:29:59")), false);
  assert.equal(isPastAdminShift("2026-11-26", "MORNING", at("04:30:00")), true);
  assert.equal(isPastAdminShift("2026-11-26", "AFTERNOON", at("09:59:59")), false);
  assert.equal(isPastAdminShift("2026-11-26", "AFTERNOON", at("10:00:00")), true);
  assert.equal(isPastAdminShift("2026-11-25", "AFTERNOON", at("00:00:00")), true);
  assert.equal(isPastAdminShift("2026-11-27", "MORNING", at("23:00:00")), false);
  assert.equal(isPastAdminShift("2026-11-26", "LEGACY", at("00:00:00")), true);
});

test("reception shifts use shiftDate in query/body and preserve absolute UTC timestamps", async () => {
  const previous = http.defaults.adapter;
  const requests = [];
  const record = {
    id: "shift",
    shiftDate: "2026-12-05",
    shiftStartsAt: "2026-12-05T00:00:00.000Z",
    shiftEndsAt: "2026-12-05T04:30:00.000Z",
  };
  http.defaults.adapter = async (config) => {
    requests.push(config);
    return {
      data: config.method === "get" ? [record] : record,
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    };
  };
  try {
    assert.deepEqual(await adminService.getReceptionShifts("2026-12-05"), [record]);
    assert.deepEqual(requests[0].params, { shiftDate: "2026-12-05" });
    const created = await adminService.createReceptionShift({
      shiftDate: "2026-12-05",
      shiftType: "MORNING",
      deskCode: "99",
      receptionistId: "staff",
    });
    const body = JSON.parse(requests[1].data);
    assert.equal(body.shiftDate, "2026-12-05");
    assert.equal(Object.hasOwn(body, "businessDate"), false);
    assert.equal(created.shiftStartsAt, record.shiftStartsAt);
    assert.equal(created.shiftEndsAt, record.shiftEndsAt);
  } finally {
    http.defaults.adapter = previous;
  }
});


test("shift display distinguishes future/current/ended periods at Vietnam boundaries", async()=>{
 const {adminShiftPhase}=await import('../lib/admin-schedule.ts');
 const phase=(type,time)=>adminShiftPhase('2026-12-09',type,new Date('2026-12-09T'+time+'Z'));
 assert.equal(phase('MORNING','00:00:00'),'Trong ca');
 assert.equal(phase('MORNING','04:30:00'),'Đã kết thúc');
 assert.equal(phase('AFTERNOON','05:59:59'),'Chưa đến ca');
 assert.equal(phase('AFTERNOON','06:00:00'),'Trong ca');
 assert.equal(phase('AFTERNOON','10:00:00'),'Đã kết thúc');
});
