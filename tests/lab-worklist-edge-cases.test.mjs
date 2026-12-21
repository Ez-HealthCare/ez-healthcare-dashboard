import assert from "node:assert/strict";
import { test } from "node:test";
import { groupLabWorklist } from "../lib/lab-worklist.ts";

test("groupLabWorklist uses earliest valid createdAt per visit and breaks ties by visitId", () => {
  const items = [
    {
      visitId: "visit-b",
      stepId: "s-2",
      sequenceOrder: 2,
      isPriority: false,
      createdAt: "2026-12-21T08:00:00Z",
    },
    {
      visitId: "visit-a",
      stepId: "s-1",
      sequenceOrder: 1,
      isPriority: false,
      createdAt: "2026-12-21T08:00:00Z",
    },
    {
      visitId: "visit-no-time",
      stepId: "s-3",
      sequenceOrder: 1,
      isPriority: false,
    },
    {
      visitId: "visit-b",
      stepId: "s-0",
      sequenceOrder: 1,
      isPriority: false,
      createdAt: "2026-12-21T07:55:00Z",
    },
  ];

  const grouped = groupLabWorklist(items);
  assert.deepEqual(
    grouped.map((g) => g.visitId),
    ["visit-b", "visit-a", "visit-no-time"]
  );
  assert.equal(grouped[2].queuedAt, Number.MAX_SAFE_INTEGER);
});

test("groupLabWorklist promotes whole visit when any step is priority and sorts tied steps by stepId", () => {
  const input = [
    {
      visitId: "v-normal",
      stepId: "s-1",
      sequenceOrder: 1,
      isPriority: false,
      createdAt: "2026-12-21T07:00:00Z",
    },
    {
      visitId: "v-urgent",
      stepId: "step-b",
      sequenceOrder: 2,
      isPriority: false,
      createdAt: "2026-12-21T09:00:00Z",
    },
    {
      visitId: "v-urgent",
      stepId: "step-a",
      sequenceOrder: 2,
      isPriority: true,
      createdAt: "2026-12-21T09:05:00Z",
    },
  ];
  const snapshot = structuredClone(input);

  const grouped = groupLabWorklist(input);
  assert.deepEqual(input, snapshot);
  assert.equal(grouped[0].visitId, "v-urgent");
  assert.equal(grouped[0].priority, true);
  assert.deepEqual(
    grouped[0].steps.map((s) => s.stepId),
    ["step-a", "step-b"]
  );
});
