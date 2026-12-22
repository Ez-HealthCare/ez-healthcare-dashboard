"use client";

import { useState } from "react";
import { App, Badge, Button, Form, InputNumber, Popconfirm, Select, Tabs } from "antd";
import type { Dayjs } from "dayjs";
import { adminErrorText } from "@/lib/admin-error";
import { isPastAdminShift, adminShiftPhase } from "@/lib/admin-schedule";
import { useAdminMutation } from "@/hooks/use-admin-interaction";
import { useAdminRouteTab } from "@/hooks/use-admin-route-tab";
import { servicePoints } from "@/hooks/use-service-points";
import { adminActions, useAdminData } from "@/hooks/use-admin";
import { AdminFormModal } from "./admin-form-modal";
import { AdminLoadError } from "./admin-load-error";
import { AdminShiftGrid } from "./admin-shift-grid";
import { AdminShiftFields } from "./admin-shift-fields";
import { ServicePointManager } from "./service-point-manager";
import styles from "./admin-workspace.module.css";

interface ScheduleFormValues {
  doctorId: string;
  departmentCode: string;
  shiftDate: Dayjs;
  shiftType: string;
  maxQuota?: number;
  slotDurationMin?: number;
}

interface ReceptionShiftFormValues {
  receptionistId: string;
  deskCode: string;
  shiftDate: Dayjs;
  shiftType: string;
}

export function AdminSchedulesSection() {
  const { message } = App.useApp();
  const { pending, guard, isPending } = useAdminMutation();
  const [scheduleTab, setScheduleTab] = useAdminRouteTab(
    "schedules.tab",
    ["doctor", "reception", "nurse"] as const,
    "doctor"
  );
  const [nurseModalOpen, setNurseModalOpen] = useState(false);

  // Doctor schedules state
  const [doctorModalOpen, setDoctorModalOpen] = useState(false);
  const [doctorForm] = Form.useForm<ScheduleFormValues>();
  const schedulesState = useAdminData(() => adminActions.getSchedules(), 30_000);
  const doctorsState = useAdminData(
    () => adminActions.getUsers({ role: "DOCTOR", isActive: true, limit: 100 }),
    60_000
  );
  const deptsState = useAdminData(adminActions.getDepartments, 60_000);

  const servicePointState = useAdminData(servicePoints.list, 30000);
  // Reception shifts state
  const [receptionModalOpen, setReceptionModalOpen] = useState(false);
  const [receptionForm] = Form.useForm<ReceptionShiftFormValues>();
  const receptionShiftsState = useAdminData(() => adminActions.getReceptionShifts(), 30_000);
  const receptionistsState = useAdminData(
    () => adminActions.getUsers({ role: "RECEPTIONIST", isActive: true, limit: 100 }),
    60_000
  );

  const doctors =
    doctorsState.data?.items.filter((d) => !d.mustChangePassword && d.specialtyId) ?? [];
  const selectedDoctorId = Form.useWatch("doctorId", doctorForm);
  const selectedDoctor = doctors.find((d) => d.id === selectedDoctorId);
  const receptionists = receptionistsState.data?.items.filter((r) => !r.mustChangePassword) ?? [];
  const departments = (deptsState.data || []).filter(
    (d) => d.roomType === "CONSULTATION" && d.isActive
  );

  const handleCreateDoctorSchedule = guard(async (values: ScheduleFormValues) => {
    try {
      await adminActions.createSchedule({
        doctorId: values.doctorId,
        departmentCode: values.departmentCode,
        shiftDate: values.shiftDate.format("YYYY-MM-DD"),
        shiftType: values.shiftType,
        maxQuota: values.maxQuota ?? undefined,
        slotDurationMin: values.slotDurationMin ?? undefined,
      });
      message.success("Phân công ca trực cho bác sĩ thành công!");
      setDoctorModalOpen(false);
      doctorForm.resetFields();
      void schedulesState.refresh();
    } catch (err: unknown) {
      message.error(adminErrorText(err));
    }
  });

  const handleDeleteDoctorSchedule = guard(async (id: string) => {
    try {
      await adminActions.deleteSchedule(id);
      message.success("Đã hủy phân công ca trực bác sĩ.");
      void schedulesState.refresh();
    } catch (err: unknown) {
      message.error(adminErrorText(err));
    }
  });

  const handleCreateReceptionShift = guard(async (values: ReceptionShiftFormValues) => {
    try {
      await adminActions.createReceptionShift({
        receptionistId: values.receptionistId,
        deskCode: values.deskCode,
        shiftDate: values.shiftDate.format("YYYY-MM-DD"),
        shiftType: values.shiftType,
      });
      message.success("Phân công quầy tiếp đón thành công!");
      setReceptionModalOpen(false);
      receptionForm.resetFields();
      void receptionShiftsState.refresh();
    } catch (err: unknown) {
      message.error(adminErrorText(err));
    }
  });

  const handleDeleteReceptionShift = guard(async (id: string) => {
    try {
      await adminActions.deleteReceptionShift(id);
      message.success("Đã hủy phân công quầy tiếp đón.");
      void receptionShiftsState.refresh();
    } catch (err: unknown) {
      message.error(adminErrorText(err));
    }
  });

  const boardState = scheduleTab === "doctor" ? schedulesState : receptionShiftsState;
  const shifts =
    scheduleTab === "doctor"
      ? (schedulesState.data ?? []).map((record) => ({
          id: record.id,
          date: record.shiftDate.slice(0, 10),
          summary: record.doctor?.name ?? record.doctorName ?? "Bác sĩ",
          type: record.shiftType,
          station: record.department?.code ?? record.departmentCode ?? record.departmentId,
          stationLabel:
            [
              record.department?.code ?? record.departmentCode,
              record.department?.name ?? record.departmentName,
            ]
              .filter(Boolean)
              .join(" · ") || "Phòng khám",
          content: (
            <>
              <strong>{record.doctor?.name ?? record.doctorName ?? "Bác sĩ"}</strong>
              <small>{record.doctor?.email ?? record.doctorEmail}</small>
              <span>{adminShiftPhase(record.shiftDate, record.shiftType)}</span>
              <span>
                Định mức: {record.maxQuota} lượt · {record.slotDurationMin} phút/lượt
              </span>
              {isPastAdminShift(record.shiftDate, record.shiftType) ? (
                <small>Ca đã kết thúc — không thể hủy phân công.</small>
              ) : (
                <Popconfirm
                  title="Hủy ca trực này?"
                  description="Chỉ hủy khi ca chưa kết thúc và chưa tiếp nhận bệnh nhân. Bác sĩ sẽ không còn phụ trách phòng trong ca này."
                  onConfirm={() => handleDeleteDoctorSchedule(record.id)}
                  okText="Đồng ý"
                  cancelText="Hủy"
                >
                  <Button disabled={pending} danger>
                    Hủy phân công
                  </Button>
                </Popconfirm>
              )}
            </>
          ),
        }))
      : (receptionShiftsState.data ?? []).map((record) => ({
          id: record.id,
          date: record.shiftDate.slice(0, 10),
          summary: record.receptionist?.name || "Lễ tân",
          type: record.shiftType,
          station: record.deskCode,
          stationLabel:
            (servicePointState.data ?? []).find(
              (p) => p.kind === "RECEPTION" && p.code === record.deskCode
            )?.name ?? `Quầy tiếp đón ${record.deskCode}`,
          content: (
            <>
              <strong>{record.receptionist?.name || "Lễ tân"}</strong>
              <small>{record.receptionist?.email || record.receptionistId}</small>
              <span>{adminShiftPhase(record.shiftDate, record.shiftType)}</span>
              <Badge
                status={record.acceptingCalls ? "success" : "default"}
                text={
                  record.acceptingCalls
                    ? "Nhận mới: cho phép khi trong ca"
                    : "Nhận mới: đã tạm dừng"
                }
              />

              {isPastAdminShift(record.shiftDate, record.shiftType) ? (
                <small>Ca đã kết thúc — không thể hủy phân công.</small>
              ) : (
                <Popconfirm
                  title="Hủy phân ca quầy này?"
                  description="Chỉ hủy ca chưa kết thúc và chưa gọi/xử lý bệnh nhân. Ca đã phát sinh tiếp nhận cần giữ lịch sử; có thể tạm dừng nhận gọi mới."
                  onConfirm={() => handleDeleteReceptionShift(record.id)}
                  okText="Đồng ý"
                  cancelText="Hủy"
                >
                  <Button disabled={pending} danger>
                    Hủy phân công
                  </Button>
                </Popconfirm>
              )}
            </>
          ),
        }));

  return (
    <>
      <div className={`${styles.pageHeading} ${styles.scheduleHeading}`}>
        <div>
          <h1>Lịch trực</h1>
          <p>Phân ca bác sĩ, quầy tiếp đón và bàn sàng lọc theo ngày làm việc.</p>
        </div>
        <div>
          {scheduleTab === "doctor" ? (
            <Button disabled={pending} type="primary" onClick={() => setDoctorModalOpen(true)}>
              Phân ca bác sĩ
            </Button>
          ) : scheduleTab === "nurse" ? (
            <Button type="primary" onClick={() => setNurseModalOpen(true)}>
              Phân ca điều dưỡng
            </Button>
          ) : (
            <Button
              disabled={pending}
              type="primary"
              onClick={() => {
                void servicePointState.refresh();
                setReceptionModalOpen(true);
              }}
            >
              Phân ca lễ tân
            </Button>
          )}
        </div>
      </div>

      <div className={styles.scheduleTabs}>
        <Tabs
          aria-label="Loại lịch trực"
          activeKey={scheduleTab}
          onChange={(key) => {
            if (!isPending()) setScheduleTab(key as "doctor" | "reception" | "nurse");
          }}
          items={[
            { key: "doctor", label: "Lịch bác sĩ" },
            { key: "reception", label: "Lịch lễ tân" },
            { key: "nurse", label: "Lịch điều dưỡng" },
          ]}
        />
      </div>

      {scheduleTab === "nurse" ? (
        <ServicePointManager
          mode="nurse"
          createOpen={nurseModalOpen}
          onCreateClose={() => setNurseModalOpen(false)}
        />
      ) : (
        <>
          <AdminShiftGrid
            key={scheduleTab}
            contextKey={scheduleTab}
            shifts={shifts}
            stations={
              scheduleTab === "doctor"
                ? departments.map((department) => ({
                    id: department.code,
                    label: `${department.code} · ${department.name}`,
                  }))
                : (servicePointState.data ?? [])
                    .filter((p) => p.kind === "RECEPTION")
                    .map((p) => ({ id: p.code, label: p.name }))
            }
            loading={boardState.loading}
            error={boardState.error}
            refresh={boardState.refresh}
          />
          <AdminLoadError
            error={scheduleTab === "doctor" ? doctorsState.error : receptionistsState.error}
            refresh={scheduleTab === "doctor" ? doctorsState.refresh : receptionistsState.refresh}
          />
          {scheduleTab === "doctor" && (
            <AdminLoadError error={deptsState.error} refresh={deptsState.refresh} />
          )}

          {/* DOCTOR SCHEDULE MODAL */}
        </>
      )}
      <AdminFormModal
        pending={pending}
        isPending={isPending}
        centered
        className={styles.dialog}
        width={760}
        title="Phân công bác sĩ vào ca trực"
        open={doctorModalOpen}
        onCancel={() => setDoctorModalOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <Form
          className={styles.formGrid}
          form={doctorForm}
          layout="vertical"
          onFinish={(vals) => void handleCreateDoctorSchedule(vals)}
        >
          <Form.Item
            name="doctorId"
            label="Bác sĩ phụ trách"
            rules={[{ required: true, message: "Vui lòng chọn bác sĩ" }]}
          >
            <Select
              placeholder="Chọn bác sĩ"
              onChange={() => doctorForm.resetFields(["departmentCode"])}
              options={doctors.map((d) => ({
                label: `${d.name} (${d.email})`,
                value: d.id,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="departmentCode"
            label="Phòng khám chuyên khoa"
            rules={[{ required: true, message: "Vui lòng chọn phòng khám" }]}
          >
            <Select
              placeholder="Chọn phòng khám"
              disabled={!selectedDoctor}
              notFoundContent="Không có phòng khám phù hợp với chuyên khoa"
              options={departments
                .filter((dept) => dept.specialtyId === selectedDoctor?.specialtyId)
                .map((dept) => ({
                  label: `${dept.code} - ${dept.name}`,
                  value: dept.code,
                }))}
            />
          </Form.Item>

          <AdminShiftFields />

          <Form.Item
            name="maxQuota"
            label="Định mức tiếp nhận / ca"
            extra="Để trống: sử dụng định mức mặc định của phòng. Lịch đã tạo giữ nguyên định mức khi phòng thay đổi."
          >
            <InputNumber min={1} max={100} style={{ width: "100%" }} />
          </Form.Item>

          <Form.Item
            name="slotDurationMin"
            label="Thời lượng phục vụ (phút/lượt)"
            extra="Để trống: lấy thời gian phục vụ trung bình của phòng. Lịch đã tạo giữ cấu hình riêng của ca."
          >
            <InputNumber min={1} precision={0} style={{ width: "100%" }} />
          </Form.Item>

          <div className={styles.formActions}>
            <Button disabled={pending} onClick={() => setDoctorModalOpen(false)}>
              Hủy
            </Button>
            <Button disabled={pending} type="primary" htmlType="submit">
              Xác nhận phân ca
            </Button>
          </div>
        </Form>
      </AdminFormModal>

      {/* RECEPTION SHIFT MODAL */}
      <AdminFormModal
        pending={pending}
        isPending={isPending}
        centered
        className={styles.dialog}
        width={760}
        title="Phân công ca trực quầy tiếp đón"
        open={receptionModalOpen}
        onCancel={() => setReceptionModalOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <Form
          className={styles.formGrid}
          form={receptionForm}
          layout="vertical"
          onFinish={(vals) => void handleCreateReceptionShift(vals)}
        >
          <Form.Item
            name="receptionistId"
            label="Nhân viên lễ tân"
            rules={[{ required: true, message: "Vui lòng chọn lễ tân" }]}
          >
            <Select
              placeholder="Chọn nhân viên lễ tân"
              options={receptionists.map((r) => ({
                label: `${r.name} (${r.email})`,
                value: r.id,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="deskCode"
            label="Mã quầy sảnh"
            rules={[{ required: true, message: "Vui lòng chọn mã quầy" }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              placeholder="Chọn quầy tiếp đón hoạt động"
              options={(servicePointState.data ?? [])
                .filter((p) => p.kind === "RECEPTION" && p.status === "ACTIVE")
                .map((p) => ({ label: p.name, value: p.code }))}
            />
          </Form.Item>

          <AdminShiftFields />

          <div className={styles.formActions}>
            <Button disabled={pending} onClick={() => setReceptionModalOpen(false)}>
              Hủy
            </Button>
            <Button disabled={pending} type="primary" htmlType="submit">
              Xác Nhận Phân Quầy
            </Button>
          </div>
        </Form>
      </AdminFormModal>
    </>
  );
}
