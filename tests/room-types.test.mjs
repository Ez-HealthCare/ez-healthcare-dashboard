import { test } from "node:test";
import assert from "node:assert/strict";
import { ROOM_TYPE_OPTIONS, roomTypeLabel, isLaboratoryRoom } from "../lib/constants/room-types.ts";
test("canonical options match API and expose Vietnamese labels", () => {
  assert.deepEqual(
    ROOM_TYPE_OPTIONS.map((x) => x.value),
    ["RECEPTION", "TRIAGE", "CONSULTATION", "LABORATORY", "EMERGENCY"]
  );
  assert.equal(ROOM_TYPE_OPTIONS.find((x) => x.value === "LABORATORY").label, "Phòng xét nghiệm");
});
test("legacy rooms remain visible during migration without offering legacy writes", () => {
  for (const type of ["LABORATORY", "IMAGING", "PARACLINICAL"]) {
    assert.equal(roomTypeLabel(type), "Phòng xét nghiệm");
    assert.equal(isLaboratoryRoom(type), true);
  }
  assert.equal(isLaboratoryRoom("CONSULTATION"), false);
});

test("two services in one active room keep different identifiers and no shared preparation badge",async()=>{
 const {availableLaboratoryOrders}=await import("../lib/doctor-orders.ts");
 const room={code:"P.201",name:"Lab",roomType:"LABORATORY",diagnosticServices:[{code:"LAB_CBC",name:"CBC"},{code:"LAB_ABO",name:"ABO"}]};
 const orders=availableLaboratoryOrders([room,{...room,isActive:false},{...room,archivedAt:"2026-12-14"}]);
 assert.deepEqual(orders.map(order=>[order.code,order.roomCode,order.badge]),[["LAB_CBC","P.201",undefined],["LAB_ABO","P.201",undefined]]);
});

test("a room with all services paused cannot be ordered by room code",async()=>{
 const {availableLaboratoryOrders}=await import("../lib/doctor-orders.ts");
 assert.deepEqual(availableLaboratoryOrders([{code:"P.201",roomType:"LABORATORY",diagnosticServices:[]}]),[]);
});
