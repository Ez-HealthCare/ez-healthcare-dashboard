import type { ReactNode } from "react";
import styles from "./admin-workspace.module.css";

export function AdminPanelHeading({ title, meta }: { title: string; meta?: ReactNode }) {
  return (
    <div className={styles.panelHeading}>
      <h2>{title}</h2>
      {meta && <span className={styles.panelMeta}>{meta}</span>}
    </div>
  );
}
