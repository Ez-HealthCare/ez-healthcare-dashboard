"use client";

import { StaffWorkspaceShell } from "@/components/layout/staff-workspace-shell";
import { clinicalActions, useClinicalData } from "@/hooks/use-clinical";
import { ReceptionRecords } from "./reception-records";
import { ReceptionWorkspace } from "./reception-workspace";

export function ReceptionShell({ section }: { section: string }) {
  const desk = useClinicalData(clinicalActions.receptionDesk, 15000);
  return (
    <StaffWorkspaceShell
      workspace="receptionist"
      section={section}
      stationLabel={desk.data?.name ?? "Khu tiếp đón"}
    >
      {section === "records" ? <ReceptionRecords /> : <ReceptionWorkspace section={section} />}
    </StaffWorkspaceShell>
  );
}
