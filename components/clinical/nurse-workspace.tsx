"use client";

import { StaffWorkspaceShell } from "@/components/layout/staff-workspace-shell";
import styles from "./nurse-workspace.module.css";
import { NurseDeskStatus } from "./nurse-desk-status";
import { NurseHistory } from "./nurse-history";
import { NursePanel } from "./staff-clinical-panel";

export function NurseWorkspace({ section }: { section: string }) {
  return (
    <StaffWorkspaceShell workspace="nurse" section={section} stationLabel="Khu sàng lọc">
      <div className={styles.content}>
        {section !== "history" && <NurseDeskStatus />}
        {section === "history" ? <NurseHistory /> : <NursePanel section={section} />}
      </div>
    </StaffWorkspaceShell>
  );
}
