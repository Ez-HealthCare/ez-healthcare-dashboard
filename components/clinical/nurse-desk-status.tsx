"use client";
import { useRef, useState } from "react";
import { Alert, Button, App } from "antd";
import { useAdminData } from "@/hooks/use-admin";
import { servicePoints } from "@/hooks/use-service-points";
import { adminErrorText } from "@/lib/admin-error";
export function NurseDeskStatus() {
  const desk = useAdminData(servicePoints.desk, 15000);
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const { message } = App.useApp();
  const toggle = async () => {
    if (lock.current || !desk.data) return;
    lock.current = true;
    setBusy(true);
    try {
      await servicePoints.availability(!desk.data.acceptingCalls);
      await desk.refresh();
    } catch (e) {
      void message.error(adminErrorText(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  if (desk.loading && !desk.data) return <Alert title="Đang kiểm tra phân công bàn sàng lọc…" />;
  if (desk.error)
    return (
      <Alert
        type="error"
        showIcon
        title="Chưa tải được phân công"
        description={desk.error}
        action={<Button onClick={() => void desk.refresh()}>Thử lại</Button>}
      />
    );
  if (!desk.data)
    return (
      <Alert
        type="info"
        showIcon
        title="Chưa có phân công bàn sàng lọc trong ca hiện tại"
        description="Liên hệ Admin để phân ca trước khi nhận lượt mới. Các lượt bạn đang phụ trách vẫn được phép hoàn tất."
      />
    );
  const d = desk.data;
  return (
    <Alert
      type={d.inShift && d.acceptingCalls ? "info" : "warning"}
      showIcon
      title={`${d.name}${d.location ? " · " + d.location : ""}`}
      description={`${d.shiftType === "MORNING" ? "Ca sáng" : "Ca chiều"} · ${d.inShift ? (d.acceptingCalls ? "Đang nhận lượt mới" : "Đã dừng nhận lượt mới") : "Đã hết ca — chỉ hoàn tất lượt hiện tại"}${d.currentVisitId ? " · Đang phụ trách " + (d.ticketNumber ?? "một lượt") : ""}`}
      action={
        d.inShift ? (
          <Button loading={busy} onClick={() => void toggle()}>
            {d.acceptingCalls ? "Dừng nhận mới" : "Mở nhận mới"}
          </Button>
        ) : undefined
      }
    />
  );
}
