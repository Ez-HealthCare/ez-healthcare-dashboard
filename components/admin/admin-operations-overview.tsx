"use client";

import Link from "next/link";
import { Button, Skeleton } from "antd";
import { adminActions, useAdminData } from "@/hooks/use-admin";
import styles from "./admin-workspace.module.css";

const STATUS_LABELS: Record<string, string> = {
  HALL_WAITING: "Chờ tiếp nhận",
  RECEPTION_VERIFIED: "Đã xác minh",
  TRIAGE_PENDING: "Chờ sàng lọc",
  CLINIC_WAITING: "Chờ khám",
  CLINIC_CALLED: "Đã gọi vào phòng",
  PARACLINICAL_PENDING: "Chờ cận lâm sàng",
  RE_EXAM_CALLING: "Đã gọi khám lại",
  IN_EXAMINATION: "Đang khám",
  COMPLETED: "Hoàn tất",
  CANCELLED: "Đã hủy",
  TEMPORARILY_ABSENT: "Tạm vắng",
  EMERGENCY_DISPATCHED: "Đã chuyển cấp cứu",
};

type Series = { label: string; value: number }[];
function Operation({
  title,
  href,
  description,
  state,
}: {
  title: string;
  href: string;
  description: string;
  state: {
    data: Series | null | undefined;
    loading: boolean;
    error: string | null;
    refresh: () => Promise<void>;
  };
}) {
  const max = Math.max(1, ...(state.data ?? []).map((row) => row.value));
  return (
    <section className={styles.operation} aria-label={title}>
      <Link href={href}>{title}</Link>
      <p>{description}</p>
      {state.loading ? (
        <Skeleton active title={false} paragraph={{ rows: 2 }} aria-label="Đang tải biểu đồ" />
      ) : state.error ? (
        <div role="status">
          Không tải được số liệu.{" "}
          <Button size="small" onClick={() => void state.refresh()}>
            Thử lại
          </Button>
        </div>
      ) : !state.data?.some((row) => row.value > 0) ? (
        <p>Chưa có dữ liệu trong phạm vi này.</p>
      ) : (
        <dl className={styles.operationBars}>
          {state.data.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <span className={styles.operationTrack} aria-hidden="true">
                <span style={{ width: `${(row.value / max) * 100}%` }} />
              </span>
              <dd>{row.value.toLocaleString("vi-VN")}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

export function AdminOperationsOverview() {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format(
    new Date()
  );
  const schedules = useAdminData(
    async () => {
      const [doctors, reception] = await Promise.all([
        adminActions.getSchedules(today),
        adminActions.getReceptionShifts(today),
      ]);
      return [
        { label: "Ca bác sĩ", value: doctors.length },
        { label: "Ca lễ tân", value: reception.length },
      ];
    },
    30_000,
    today
  );
  const visits = useAdminData(
    async () => {
      const result = await adminActions.getReportSummary({ startDate: today, endDate: today });
      return Object.entries(result.byStatus ?? {}).map(([status, value]) => ({
        label: STATUS_LABELS[status] ?? status,
        value,
      }));
    },
    30_000,
    today
  );
  const audit = useAdminData(async () => {
    const result = await adminActions.getAuditLogs({ page: 1, limit: 10 });
    const groups: Record<string, number> = {};
    for (const item of result.items)
      groups[item.actorRole ?? "SYSTEM"] = (groups[item.actorRole ?? "SYSTEM"] ?? 0) + 1;
    const labels: Record<string, string> = {
      ADMIN: "Quản trị viên",
      DOCTOR: "Bác sĩ",
      NURSE: "Điều dưỡng",
      RECEPTIONIST: "Lễ tân",
      PATIENT: "Bệnh nhân",
      LAB_TECHNICIAN: "KTV cận lâm sàng",
      SYSTEM: "Hệ thống",
      EMERGENCY_STAFF: "Nhân viên cấp cứu",
    };
    return Object.entries(groups).map(([role, value]) => ({ label: labels[role] ?? role, value }));
  }, 30_000);
  return (
    <div className={styles.operations}>
      <Operation
        title="Lịch bác sĩ và ca quầy"
        href="/dashboard/admin/schedules"
        description={`Số ca được phân công ngày ${today.split("-").reverse().join("/")}`}
        state={schedules}
      />
      <Operation
        title="Báo cáo lượt khám"
        href="/dashboard/admin/analytics"
        description="Lượt khám theo trạng thái trong hôm nay"
        state={visits}
      />
      <Operation
        title="Nhật ký hoạt động"
        href="/dashboard/admin/audit-logs"
        description="Phân bố vai trò trong tối đa 10 sự kiện gần nhất"
        state={audit}
      />
    </div>
  );
}
