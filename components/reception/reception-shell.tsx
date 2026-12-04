"use client";

import { StaffWorkspaceShell } from "@/components/layout/staff-workspace-shell";
import { ReceptionRecords } from "./reception-records";
import { ReceptionWorkspace } from "./reception-workspace";

export function ReceptionShell({ section }: { section: string }) {
  return (
    <StaffWorkspaceShell workspace="receptionist" section={section}>
      {section === "records" ? <ReceptionRecords /> : <ReceptionWorkspace section={section} />}
    </StaffWorkspaceShell>
  );
}
