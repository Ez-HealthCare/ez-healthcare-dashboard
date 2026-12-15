"use client";

import { Skeleton } from "antd";

export default function DashboardLoading() {
  return (
    <main
      aria-label="Đang tải không gian làm việc"
      style={{ maxWidth: 1200, margin: "0 auto", padding: "32px 24px" }}
    >
      <Skeleton active title={{ width: "32%" }} paragraph={{ rows: 2 }} />
      <div style={{ marginTop: 24 }}>
        <Skeleton active paragraph={{ rows: 6 }} />
      </div>
    </main>
  );
}
