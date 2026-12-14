import type { LabWorkItem } from "@/lib/types/lab";
export function groupLabWorklist(items: LabWorkItem[]) {
  const groups = new Map<string, LabWorkItem[]>();
  for (const item of items) groups.set(item.visitId, [...(groups.get(item.visitId) || []), item]);
  return [...groups.entries()]
    .map(([visitId, steps]) => ({
      visitId,
      patient: steps[0],
      priority: steps.some((step) => step.isPriority),
      queuedAt: Math.min(
        ...steps.map((step) => Date.parse(step.createdAt || "") || Number.MAX_SAFE_INTEGER)
      ),
      steps: [...steps].sort(
        (a, b) => a.sequenceOrder - b.sequenceOrder || a.stepId.localeCompare(b.stepId)
      ),
    }))
    .sort(
      (a, b) =>
        Number(b.priority) - Number(a.priority) ||
        a.queuedAt - b.queuedAt ||
        a.visitId.localeCompare(b.visitId)
    );
}
