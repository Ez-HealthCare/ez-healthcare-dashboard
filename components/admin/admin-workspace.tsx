"use client";

import { useState } from "react";
import { Button, Skeleton } from "antd";
import { StaffWorkspaceShell } from "@/components/layout/staff-workspace-shell";
import { adminActions, useAdminData } from "@/hooks/use-admin";
import { AdminAnalyticsSection } from "./admin-analytics-section";
import { AdminAuditSection } from "./admin-audit-section";
import { AdminDepartmentsSection } from "./admin-departments-section";
import { AdminLoadError } from "./admin-load-error";
import { AdminOperationsOverview } from "./admin-operations-overview";
import { AdminPanelHeading } from "./admin-panel-heading";
import { AdminSchedulesSection } from "./admin-schedules-section";
import { AdminSettingsSection } from "./admin-settings-section";
import { AdminUsersSection } from "./admin-users-section";
import { ROLE_LABELS } from "./admin-shared";
import styles from "./admin-workspace.module.css";

export function AdminWorkspace({ section }: { section: string }) {
  return (
    <StaffWorkspaceShell
      workspace="admin"
      section={section}
      stationLabel="Trung tâm Quản trị Hệ thống"
    >
      <div className={styles.container}>
        {section === "" && <AdminOverviewSection />}
        {section === "users" && <AdminUsersSection />}
        {section === "departments" && <AdminDepartmentsSection />}
        {section === "schedules" && <AdminSchedulesSection />}
        {section === "analytics" && <AdminAnalyticsSection />}
        {section === "audit-logs" && <AdminAuditSection />}
        {section === "settings" && <AdminSettingsSection />}
      </div>
    </StaffWorkspaceShell>
  );
}

// -------------------------------------------------------------
// 1. OVERVIEW SECTION
// -------------------------------------------------------------
function AdminOverviewSection() {
  const [operationsRevision, setOperationsRevision] = useState(0);
  const { data: stats, loading, error, refresh } = useAdminData(adminActions.getStats, 30_000);

  return (
    <>
      <div className={styles.pageHeading}>
        <div>
          <h1>Tổng quan quản trị</h1>
          <p>Theo dõi tài khoản, khoa/phòng và lịch trực.</p>
        </div>
        <div className={styles.quickActions}>
          <Button type="primary" href="/dashboard/admin/users">
            Quản lý tài khoản
          </Button>
          <Button
            loading={loading}
            disabled={loading}
            onClick={() => {
              void refresh();
              setOperationsRevision((value) => value + 1);
            }}
          >
            Làm mới
          </Button>
        </div>
      </div>

      <AdminLoadError error={error} refresh={refresh} />
      {loading && !stats && (
        <div role="status" aria-label="Đang tải tổng quan" className={styles.overviewLoading}>
          <div className={styles.statsGrid}>
            {[0, 1, 2, 3].map((key) => (
              <div className={styles.statCard} key={key}>
                <Skeleton active title paragraph={{ rows: 1 }} />
              </div>
            ))}
          </div>
          <Skeleton active paragraph={{ rows: 7 }} />
        </div>
      )}
      {stats && (
        <>
          <div className={styles.statsGrid}>
            {[
              {
                tone: "cyan",
                label: "Tổng tài khoản",
                value: stats.users.total,
                detail: `${stats.users.active} đang hoạt động`,
              },
              {
                tone: "green",
                label: "Khoa / Phòng",
                value: stats.departments.total,
                detail: `${stats.departments.active} đang hoạt động`,
              },
              { tone: "cyan", label: "Lịch trực bác sĩ", value: stats.schedules.total },
              ...(stats.visits
                ? [{ tone: "blue", label: "Tổng lượt khám", value: stats.visits.total }]
                : []),
            ].map(({ label, value, detail, tone }) => (
              <div key={label} className={styles.statCard} data-tone={tone}>
                <span className={styles.statTitle}>{label}</span>
                <strong className={styles.statValue}>{value.toLocaleString("vi-VN")}</strong>
                {detail && <span className={styles.statDesc}>{detail}</span>}
              </div>
            ))}
          </div>

          <div className={styles.overviewGrid}>
            <section className={styles.tableCard}>
              <AdminPanelHeading title="Theo dõi vận hành" meta="Hôm nay và gần đây" />
              <AdminOperationsOverview key={operationsRevision} />
            </section>
            <section className={styles.tableCard}>
              <AdminPanelHeading title="Tài khoản theo vai trò" meta="Toàn hệ thống" />
              <dl className={styles.roleBreakdown}>
                {Object.entries(stats.users.byRole ?? {}).map(([role, count]) => (
                  <div key={role}>
                    <dt>
                      <span>{ROLE_LABELS[role] || role}</span>
                      <span className={styles.roleTrack} aria-hidden="true">
                        <span
                          style={{
                            width: `${stats.users.total > 0 ? Math.min(100, (count / stats.users.total) * 100) : 0}%`,
                          }}
                        />
                      </span>
                    </dt>
                    <dd>
                      <span className={styles.roleCount}>{count.toLocaleString("vi-VN")}</span>
                    </dd>
                  </div>
                ))}
              </dl>
              {Object.keys(stats.users.byRole ?? {}).length === 0 && (
                <p>Chưa có dữ liệu vai trò.</p>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
