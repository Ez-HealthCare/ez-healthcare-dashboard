import assert from "node:assert/strict";
import { test } from "node:test";
import { canWriteDoctorVisit } from "../lib/doctor-access.ts";
import {
  DOCTOR_LEGACY_SECTIONS,
  doctorBoardLink,
  doctorInitialView,
  doctorLegacyDestination,
  doctorResultVisits,
  selectDoctorVisit,
} from "../lib/doctor-navigation.ts";
import { availableLaboratoryOrders } from "../lib/doctor-orders.ts";

test("canWriteDoctorVisit allows writes only when active doctor owns IN_EXAMINATION visit", () => {
  const active = { status: "IN_EXAMINATION" };
  const ownedDossier = { status: "IN_EXAMINATION", currentDoctor: { id: "doc-1" } };

  assert.equal(canWriteDoctorVisit("doc-1", active, ownedDossier), true);
  assert.equal(canWriteDoctorVisit("", active, ownedDossier), false);
  assert.equal(canWriteDoctorVisit("doc-2", active, ownedDossier), false);
  assert.equal(canWriteDoctorVisit("doc-1", { status: "CLINIC_WAITING" }, ownedDossier), false);
  assert.equal(
    canWriteDoctorVisit("doc-1", active, { status: "COMPLETED", currentDoctor: { id: "doc-1" } }),
    false
  );
  assert.equal(canWriteDoctorVisit("doc-1", active, undefined), false);
});

test("doctorInitialView and doctorBoardLink normalize views and query parameters", () => {
  assert.equal(doctorInitialView("results", "orders"), "results");
  assert.equal(doctorInitialView("main", "orders"), "orders");
  assert.equal(doctorInitialView("main", "invalid-view"), "dashboard");
  assert.equal(doctorInitialView("main", null), "dashboard");

  assert.equal(doctorBoardLink(), "/dashboard/doctor");
  assert.equal(doctorBoardLink("v-1"), "/dashboard/doctor?visitId=v-1");
  assert.equal(doctorBoardLink("v-1", "conclusion"), "/dashboard/doctor?visitId=v-1&view=conclusion");
  assert.equal(doctorBoardLink(undefined, "transfer"), "/dashboard/doctor?view=transfer");
});

test("doctorLegacyDestination redirects legacy sections and preserves multi-value search params", () => {
  assert.deepEqual(DOCTOR_LEGACY_SECTIONS, ["queue", "consultation"]);
  assert.equal(doctorLegacyDestination("results", { visitId: "v-1" }), undefined);
  assert.equal(
    doctorLegacyDestination("queue", { visitId: "v-1", view: "orders", filter: ["a", "b"] }),
    "/dashboard/doctor?visitId=v-1&filter=a&filter=b"
  );
  assert.equal(
    doctorLegacyDestination("consultation", { visitId: "v-2", view: "orders", empty: undefined }),
    "/dashboard/doctor?visitId=v-2&view=clinical"
  );
});

test("doctorResultVisits and selectDoctorVisit prioritize active examination, recall, then waiting", () => {
  const rows = [
    { visitId: "v-wait", status: "CLINIC_WAITING" },
    { visitId: "v-recall", status: "RE_EXAM_CALLING" },
    { visitId: "v-para", status: "PARACLINICAL_PENDING" },
    { visitId: "v-exam", status: "IN_EXAMINATION", currentDoctor: { id: "doc-1" } },
  ];

  assert.deepEqual(
    doctorResultVisits(rows).map((r) => r.visitId),
    ["v-recall", "v-para"]
  );
  assert.equal(selectDoctorVisit(rows, "doc-1", "", "")?.visitId, "v-exam");
  assert.equal(selectDoctorVisit(rows, "doc-other", "", "")?.visitId, "v-recall");
  assert.equal(selectDoctorVisit([rows[0]], "doc-other", "", "")?.visitId, "v-wait");
  assert.equal(selectDoctorVisit(rows, "doc-1", "missing", "missing"), undefined);
  assert.equal(selectDoctorVisit(rows, "doc-1", "v-wait", "", undefined, true)?.visitId, "v-recall");
});

test("availableLaboratoryOrders filters active laboratory rooms and expands diagnostic services", () => {
  const departments = [
    { code: "CLINIC-1", name: "Nội tổng quát", roomType: "CLINIC", floor: 1, isActive: true },
    {
      code: "LAB-INACTIVE",
      name: "XN tạm ngưng",
      roomType: "LABORATORY",
      floor: 2,
      isActive: false,
    },
    {
      code: "LAB-ARCHIVED",
      name: "XN lưu trữ",
      roomType: "LABORATORY",
      floor: 2,
      isActive: true,
      archivedAt: "2026-12-01T00:00:00Z",
    },
    {
      code: "LAB-01",
      name: "Phòng Xét nghiệm",
      roomType: "LABORATORY",
      floor: 2,
      isActive: true,
      diagnosticServices: [
        { code: "CBC", name: "Tổng phân tích tế bào máu" },
        { code: "GLU", name: "Đường huyết" },
      ],
    },
    {
      code: "XRAY-01",
      name: "Phòng X-Quang",
      roomType: "LABORATORY",
      floor: 1,
      isActive: true,
    },
  ];

  const orders = availableLaboratoryOrders(departments);
  assert.deepEqual(
    orders.map((o) => ({ code: o.code, roomCode: o.roomCode, floor: o.floor })),
    [
      { code: "CBC", roomCode: "LAB-01", floor: 2 },
      { code: "GLU", roomCode: "LAB-01", floor: 2 },
      { code: "XRAY-01", roomCode: "XRAY-01", floor: 1 },
    ]
  );
  assert.equal(orders[0].badge, undefined);
});
