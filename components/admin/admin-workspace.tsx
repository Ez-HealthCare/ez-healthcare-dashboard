"use client";

import { DiagnosticCatalog } from "./diagnostic-catalog";
import { ServicePointManager } from "./service-point-manager";
import { servicePoints } from "@/hooks/use-service-points";
import { ROOM_TYPE_OPTIONS, roomTypeLabel } from "@/lib/constants/room-types";
import { adminErrorText, isAdminConflict } from "@/lib/admin-error";
import { vietnameseSymptomName } from "@/lib/symptom-labels";
import { useState } from "react";
import { useAdminMutation, useAdminSessionState } from "@/hooks/use-admin-interaction";
import { AdminFormModal } from "./admin-form-modal";
import { useAdminRouteTab } from "@/hooks/use-admin-route-tab";
import { isPastAdminDate, isPastAdminShift, adminShiftPhase } from "@/lib/admin-schedule";
import { useIdentity } from "@/hooks/use-auth-session";
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Radio,
  Select,
  Skeleton,
  Switch,
  Table,
  Tabs,
  Tag,
  Typography,
  App,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import type { Dayjs } from "dayjs";
import { StaffWorkspaceShell } from "@/components/layout/staff-workspace-shell";
import {
  ADMIN_LIST_PAGINATION,
  adminActions,
  useAdminData,
  type AdminDepartmentItem,
  type AdminUserItem,
  type SystemConfigItem,
  type TriageRuleItem,
} from "@/hooks/use-admin";
import { AdminAnalyticsSection } from "./admin-analytics-section";
import { AdminLoadError } from "./admin-load-error";
import { AdminShiftGrid } from "./admin-shift-grid";
import { AdminPanelHeading } from "./admin-panel-heading";
import { AdminOperationsOverview } from "./admin-operations-overview";
import { AdminAuditSection } from "./admin-audit-section";
import styles from "./admin-workspace.module.css";

const { Title } = Typography;

const ROLE_COLORS: Record<string, string> = {
  ADMIN: "magenta",
  DOCTOR: "purple",
  NURSE: "cyan",
  RECEPTIONIST: "orange",
  LAB_TECHNICIAN: "blue",
  EMERGENCY_STAFF: "volcano",
  PATIENT: "green",
};

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Quản trị viên",
  DOCTOR: "Bác sĩ",
  NURSE: "Điều dưỡng",
  RECEPTIONIST: "Lễ tân tiếp đón",
  LAB_TECHNICIAN: "KTV Cận lâm sàng",
  EMERGENCY_STAFF: "Nhân viên Cấp cứu",
  PATIENT: "Bệnh nhân",
};

function SpecialtyField({ room = false }: { room?: boolean }) {
  const { data, loading, error, refresh } = useAdminData(adminActions.getSpecialties, 0);
  return (
    <Form.Item noStyle shouldUpdate>
      {({ getFieldValue }) => {
        if (
          room ? getFieldValue("roomType") !== "CONSULTATION" : getFieldValue("role") !== "DOCTOR"
        )
          return null;
        return (
          <Form.Item
            name="specialtyId"
            label="Chuyên khoa"
            preserve={false}
            rules={[{ required: true, message: "Vui lòng chọn chuyên khoa" }]}
            extra={
              error ? (
                <Button type="link" onClick={() => void refresh()}>
                  Không tải được chuyên khoa. Thử lại
                </Button>
              ) : undefined
            }
          >
            <Select
              placeholder="Chọn chuyên khoa"
              loading={loading}
              disabled={!!error}
              options={data?.map((s) => ({ value: s.id, label: s.name }))}
            />
          </Form.Item>
        );
      }}
    </Form.Item>
  );
}

interface CreateStaffFormValues {
  specialtyId?: string;
  name: string;
  email: string;
  role: string;
  phone?: string;
  nationalId?: string;
  gender?: string;
  dateOfBirth?: string;
}

interface UpdateStaffFormValues {
  specialtyId?: string;
  name?: string;
  phone?: string;
  role?: string;
  nationalId?: string;
  gender?: string;
  isActive?: boolean;
}

interface RoleChangeFormValues {
  specialtyId?: string;
  role: string;
  roleChangeReason: string;
  confirmAdminGrant?: boolean;
  handoverConfirmed: boolean;
}

function adminErrorMessage(error: unknown) {
  return adminErrorText(error);
}

interface DepartmentFormValues {
  specialtyId?: string;
  code?: string;
  name: string;
  roomType: string;
  floor?: number;
  avgServiceTimeMin?: number;
  maxQuotaPerSlot?: number;
  isActive?: boolean;
}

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

// -------------------------------------------------------------
// 2. USERS MANAGEMENT SECTION
// -------------------------------------------------------------
function AdminUsersSection() {
  const { message } = App.useApp();
  const { pending, guard, isPending } = useAdminMutation();
  const identity = useIdentity();
  const [roleError, setRoleError] = useState("");
  const [search, setSearch] = useAdminSessionState("users.search", "");
  const [roleFilter, setRoleFilter] = useAdminSessionState<string | undefined>("users.role");
  const [statusFilter, setStatusFilter] = useAdminSessionState<boolean | undefined>("users.status");
  const [page, setPage] = useAdminSessionState("users.page", 1);
  const limit = ADMIN_LIST_PAGINATION.pageSize;

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUserItem | null>(null);
  const [roleUser, setRoleUser] = useState<AdminUserItem | null>(null);
  const [roleSaving, setRoleSaving] = useState(false);
  const [selectedRole, setSelectedRole] = useState<string | undefined>();
  const [resettingUser, setResettingUser] = useState<AdminUserItem | null>(null);

  const [createForm] = Form.useForm<CreateStaffFormValues>();
  const [resetForm] = Form.useForm<{ newPassword: string }>();

  const loadUsers = () =>
    adminActions.getUsers({
      search: search.trim() || undefined,
      role: roleFilter,
      isActive: statusFilter,
      page,
      limit,
    });

  const { data, loading, error, refresh } = useAdminData(
    loadUsers,
    20_000,
    JSON.stringify([search, roleFilter, statusFilter, page])
  );

  const handleCreateStaff = guard(async (values: CreateStaffFormValues) => {
    try {
      const created = await adminActions.createStaffUser(values);
      message.success(
        created.debugTemporaryPassword
          ? `Đã tạo tài khoản (chế độ dev — mật khẩu tạm: ${created.debugTemporaryPassword}).`
          : "Đã tạo tài khoản và gửi thông tin kèm mật khẩu tạm qua email!"
      );
      setCreateModalOpen(false);
      createForm.resetFields();
      void refresh();
    } catch (err: unknown) {
      message.error(adminErrorMessage(err));
    }
  });

  const handleUpdateStaff = guard(async (values: UpdateStaffFormValues) => {
    if (!editingUser) return;
    try {
      const { role: _role, ...profile } = values;
      await adminActions.updateStaffUser(editingUser.id, profile);
      message.success("Cập nhật thông tin nhân viên thành công!");
      setEditingUser(null);
      void refresh();
    } catch (err: unknown) {
      const msg = adminErrorMessage(err);
      message.error(msg);
    }
  });

  const handleRoleChange = guard(async (values: RoleChangeFormValues) => {
    if (!roleUser || roleSaving) return;
    setRoleSaving(true);
    setRoleError("");
    try {
      await adminActions.updateStaffUser(roleUser.id, {
        ...values,
        roleChangeReason: values.roleChangeReason.trim(),
        expectedRole: roleUser.role,
      });
      message.success("Đã thay đổi vai trò và thu hồi phiên. Nhân viên cần đăng nhập lại.");
      setRoleUser(null);
      setSelectedRole(undefined);
      void refresh();
    } catch (error) {
      setRoleError(adminErrorMessage(error));
    } finally {
      setRoleSaving(false);
    }
  });

  const handleToggleStatus = guard(async (user: AdminUserItem) => {
    try {
      const nextStatus = !user.isActive;
      if (nextStatus && user.role === "DOCTOR" && !user.specialtyId) {
        setEditingUser(user);
        message.info("Hãy lưu chuyên khoa cho bác sĩ trước khi mở khóa tài khoản.");
        return;
      }
      await adminActions.toggleUserStatus(user.id, nextStatus);
      message.success(
        nextStatus ? "Đã kích hoạt tài khoản" : "Đã vô hiệu hóa tài khoản và thu hồi phiên làm việc"
      );
      void refresh();
    } catch (err: unknown) {
      const msg = adminErrorMessage(err);
      message.error(msg);
    }
  });

  const handleResetPassword = guard(async (values: { newPassword: string }) => {
    if (!resettingUser) return;
    try {
      await adminActions.resetUserPassword(resettingUser.id, values.newPassword);
      message.success("Đổi mật khẩu thành công và đã thu hồi phiên đăng nhập cũ.");
      setResettingUser(null);
      resetForm.resetFields();
    } catch (err: unknown) {
      message.error(adminErrorMessage(err));
    }
  });

  const columns: ColumnsType<AdminUserItem> = [
    {
      title: "Họ và tên",
      dataIndex: "name",
      key: "name",
      width: 260,
      render: (name: string, record) => (
        <div>
          <strong>{name}</strong> {record.staffCode && <Tag>{record.staffCode}</Tag>}
          <div style={{ fontSize: "12px", color: "#64748b" }}>{record.email}</div>
        </div>
      ),
    },
    {
      title: "Vai trò",
      dataIndex: "role",
      key: "role",
      width: 160,
      render: (role: string) => (
        <Tag color={ROLE_COLORS[role] || "default"}>{ROLE_LABELS[role] || role}</Tag>
      ),
    },
    {
      title: "Số điện thoại",
      dataIndex: "phone",
      key: "phone",
      width: 140,
      render: (p?: string) => p || "—",
    },
    {
      title: "CCCD / Định danh",
      dataIndex: "nationalId",
      key: "nationalId",
      width: 160,
      render: (nid?: string) => nid || "—",
    },
    {
      title: "Trạng thái",
      dataIndex: "isActive",
      key: "isActive",
      width: 145,
      render: (active: boolean, record: AdminUserItem) =>
        !active ? (
          <Badge status="error" text="Đã khóa" />
        ) : record.mustChangePassword ? (
          <Badge status="warning" text="Chờ kích hoạt" />
        ) : (
          <Badge status="success" text="Hoạt động" />
        ),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 235,
      render: (_, record) => (
        <div className={styles.actionButtons}>
          <Button
            disabled={pending}
            size="small"
            onClick={() => {
              setEditingUser(record);
            }}
          >
            Sửa
          </Button>
          <Button
            size="small"
            disabled={
              pending ||
              record.id === identity.id ||
              record.role === "PATIENT" ||
              record.role === "EMERGENCY_STAFF"
            }
            onClick={() => {
              setRoleError("");
              setSelectedRole(undefined);
              setRoleUser(record);
            }}
          >
            Đổi vai trò
          </Button>
          <Button disabled={pending} size="small" onClick={() => setResettingUser(record)}>
            Đổi mật khẩu
          </Button>
          <Popconfirm
            title={record.isActive ? "Khóa tài khoản này?" : "Kích hoạt lại tài khoản này?"}
            description={
              record.isActive
                ? "Nhân viên sẽ bị đăng xuất ngay lập tức khỏi mọi thiết bị."
                : "Cho phép nhân viên tiếp tục đăng nhập hệ thống."
            }
            onConfirm={() => handleToggleStatus(record)}
            okText="Đồng ý"
            cancelText="Hủy"
          >
            <Button
              size="small"
              danger={record.isActive}
              disabled={pending || record.id === identity.id}
            >
              {record.isActive ? "Khóa" : "Mở"}
            </Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <>
      <div className={styles.pageHeading}>
        <div>
          <h1>Quản lý tài khoản</h1>
          <p>Tạo tài khoản cán bộ y tế, cấp phát vai trò RBAC và kiểm soát bảo mật truy cập.</p>
        </div>
        <Button disabled={pending} type="primary" onClick={() => setCreateModalOpen(true)}>
          Tạo tài khoản nhân viên
        </Button>
      </div>

      <div className={styles.filterBar}>
        <div className={styles.listFilters}>
          <Input.Search
            placeholder="Tên, mã nhân viên, email, SĐT, CCCD..."
            allowClear
            aria-label="Từ khóa tìm kiếm"
            defaultValue={search}
            key={"users-search:" + search}
            enterButton="Tìm"
            className={styles.searchField}
            onSearch={(val) => {
              setSearch(val.trim());
              setPage(1);
            }}
          />
          <Select
            aria-label="Lọc theo vai trò"
            placeholder="Lọc theo vai trò"
            allowClear
            style={{ width: 180 }}
            value={roleFilter}
            onChange={(val) => {
              setRoleFilter(val);
              setPage(1);
            }}
            options={[
              { label: "Bác sĩ", value: "DOCTOR" },
              { label: "Điều dưỡng", value: "NURSE" },
              { label: "Lễ tân tiếp đón", value: "RECEPTIONIST" },
              { label: "KTV Cận lâm sàng", value: "LAB_TECHNICIAN" },
              { label: "Nhân viên cấp cứu", value: "EMERGENCY_STAFF" },
              { label: "Quản trị viên", value: "ADMIN" },
              { label: "Bệnh nhân", value: "PATIENT" },
            ]}
          />
          <Select
            aria-label="Lọc theo trạng thái"
            placeholder="Lọc theo trạng thái"
            allowClear
            style={{ width: 160 }}
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            options={[
              { label: "Đang hoạt động", value: true },
              { label: "Đã khóa / Tạm dừng", value: false },
            ]}
          />
        </div>
        <Button disabled={pending} onClick={() => void refresh()}>
          Làm mới
        </Button>
      </div>

      <AdminLoadError error={error} refresh={refresh} />
      <div className={styles.tableCard}>
        <p className={styles.tableHint}>Cuộn ngang để xem đầy đủ các cột.</p>
        <Table
          scroll={{ x: 1000 }}
          tableLayout="fixed"
          rowKey="id"
          columns={columns}
          locale={{ emptyText: error ? "Dữ liệu chưa tải được." : "Không có tài khoản phù hợp." }}
          dataSource={data?.items || []}
          loading={loading}
          pagination={{
            current: page,
            ...ADMIN_LIST_PAGINATION,
            total: data?.total || 0,
            showTotal: (total) => `Tổng số ${total} người dùng`,
            onChange: (p) => setPage(p),
          }}
        />
      </div>

      {/* CREATE STAFF MODAL */}
      <AdminFormModal
        pending={pending}
        isPending={isPending}
        centered
        className={styles.dialog}
        width={760}
        title="Tạo tài khoản nhân viên"
        open={createModalOpen}
        onCancel={() => setCreateModalOpen(false)}
        footer={null}
        destroyOnHidden
      >
        <Form
          className={styles.formGrid}
          form={createForm}
          layout="vertical"
          onFinish={(vals) => void handleCreateStaff(vals)}
        >
          <Form.Item
            name="name"
            label="Họ và tên"
            rules={[{ required: true, message: "Vui lòng nhập họ tên" }]}
          >
            <Input placeholder="BS. Nguyễn Văn A" />
          </Form.Item>

          <Form.Item
            name="email"
            label="Email công vụ"
            rules={[
              { required: true, message: "Vui lòng nhập email" },
              { type: "email", message: "Email không đúng định dạng" },
            ]}
          >
            <Input placeholder="doctor.a@hospital.vn" />
          </Form.Item>

          <Form.Item
            name="role"
            label="Vai trò hệ thống (RBAC)"
            rules={[{ required: true, message: "Vui lòng chọn vai trò" }]}
          >
            <Select
              placeholder="Chọn vai trò"
              options={[
                { label: "Bác sĩ khám bệnh (DOCTOR)", value: "DOCTOR" },
                { label: "Điều dưỡng sàng lọc (NURSE)", value: "NURSE" },
                { label: "Lễ tân tiếp đón sảnh (RECEPTIONIST)", value: "RECEPTIONIST" },
                { label: "Kỹ thuật viên Cận lâm sàng (LAB_TECHNICIAN)", value: "LAB_TECHNICIAN" },
              ]}
            />
          </Form.Item>

          <SpecialtyField />
          <Form.Item name="dateOfBirth" label="Ngày sinh">
            <Input type="date" />
          </Form.Item>

          <Form.Item name="phone" label="Số điện thoại liên hệ">
            <Input maxLength={10} placeholder="0912345678" />
          </Form.Item>

          <Form.Item name="nationalId" label="Số CCCD / CMND">
            <Input maxLength={12} placeholder="079201000123" />
          </Form.Item>

          <Form.Item name="gender" label="Giới tính">
            <Radio.Group>
              <Radio value="MALE">Nam</Radio>
              <Radio value="FEMALE">Nữ</Radio>
            </Radio.Group>
          </Form.Item>

          <Alert
            type="info"
            showIcon
            style={{ gridColumn: "1 / -1", marginBottom: 8 }}
            title="Hệ thống sẽ tự sinh mật khẩu tạm thời và gửi cùng thông tin cá nhân tới email trên. Nhân viên cần đăng nhập và đổi mật khẩu lần đầu để kích hoạt tài khoản trước khi nhận lịch trực."
          />

          <div className={styles.formActions}>
            <Button disabled={pending} onClick={() => setCreateModalOpen(false)}>
              Hủy
            </Button>
            <Button disabled={pending} type="primary" htmlType="submit">
              Xác nhận tạo
            </Button>
          </div>
        </Form>
      </AdminFormModal>

      {/* EDIT STAFF DRAWER */}
      <AdminFormModal
        pending={pending}
        isPending={isPending}
        centered
        className={styles.dialog}
        width={760}
        title="Chỉnh sửa thông tin nhân viên"
        open={!!editingUser}
        onCancel={() => setEditingUser(null)}
        footer={null}
        destroyOnHidden
      >
        <Form
          className={styles.formGrid}
          key={editingUser?.id || "edit-user"}
          preserve={false}
          initialValues={
            editingUser
              ? {
                  name: editingUser.name,
                  phone: editingUser.phone,
                  role: editingUser.role,
                  specialtyId: editingUser.specialtyId,
                  nationalId: editingUser.nationalId,
                  gender: editingUser.gender,
                  isActive: editingUser.isActive,
                }
              : undefined
          }
          layout="vertical"
          onFinish={(vals) => void handleUpdateStaff(vals)}
        >
          <Form.Item
            name="name"
            label="Họ và tên"
            rules={[{ required: true, whitespace: true, message: "Vui lòng nhập họ tên" }]}
          >
            <Input />
          </Form.Item>

          <Form.Item
            name="role"
            label="Vai trò hệ thống"
            extra={
              editingUser?.role === "PATIENT"
                ? "Vai trò Patient cố định theo nguồn gốc tài khoản."
                : "Dùng thao tác Đổi vai trò trong danh sách để kiểm tra bàn giao và xác nhận riêng."
            }
            rules={[{ required: true, message: "Vui lòng chọn vai trò" }]}
          >
            <Select
              disabled
              options={[
                { label: "Bệnh nhân (PATIENT)", value: "PATIENT" },
                { label: "Nhân viên cấp cứu", value: "EMERGENCY_STAFF" },
                { label: "Bác sĩ (DOCTOR)", value: "DOCTOR" },
                { label: "Điều dưỡng (NURSE)", value: "NURSE" },
                { label: "Lễ tân tiếp đón (RECEPTIONIST)", value: "RECEPTIONIST" },
                { label: "Kỹ thuật viên (LAB_TECHNICIAN)", value: "LAB_TECHNICIAN" },
                { label: "Quản trị viên (ADMIN)", value: "ADMIN" },
              ]}
            />
          </Form.Item>

          <SpecialtyField />
          <Form.Item
            name="phone"
            label="Số điện thoại"
            rules={[
              {
                required: true,
                whitespace: true,
                max: 10,
                message: "Vui lòng nhập số điện thoại tối đa 10 ký tự.",
              },
            ]}
          >
            <Input />
          </Form.Item>

          <Form.Item
            name="nationalId"
            label="Số CCCD"
            rules={[
              {
                required: true,
                whitespace: true,
                max: 12,
                message: "Vui lòng nhập số CCCD tối đa 12 ký tự.",
              },
            ]}
          >
            <Input />
          </Form.Item>

          <Form.Item
            name="gender"
            label="Giới tính"
            rules={[
              {
                required: true,
                type: "enum",
                enum: ["MALE", "FEMALE"],
                message: "Vui lòng chọn Nam hoặc Nữ.",
              },
            ]}
          >
            <Radio.Group>
              <Radio value="MALE">Nam</Radio>
              <Radio value="FEMALE">Nữ</Radio>
            </Radio.Group>
          </Form.Item>

          <Form.Item
            name="isActive"
            label="Trạng thái tài khoản"
            valuePropName="checked"
            rules={[
              { required: true, type: "boolean", message: "Vui lòng chọn trạng thái tài khoản." },
            ]}
          >
            <Switch
              disabled={editingUser?.id === identity.id}
              checkedChildren="Hoạt động"
              unCheckedChildren="Khóa"
            />
          </Form.Item>

          <div className={styles.formActions}>
            <Button disabled={pending} onClick={() => setEditingUser(null)}>
              Hủy
            </Button>
            <Button disabled={pending} type="primary" htmlType="submit">
              Lưu thay đổi
            </Button>
          </div>
        </Form>
      </AdminFormModal>

      <AdminFormModal
        pending={pending}
        isPending={isPending}
        centered
        className={styles.dialog}
        width={640}
        title={
          selectedRole === "ADMIN" ? "Xác nhận cấp quyền quản trị" : "Thay đổi vai trò nhân viên"
        }
        open={!!roleUser}
        onCancel={() => {
          if (!roleSaving) setRoleUser(null);
        }}
        closable={!roleSaving}
        mask={{ closable: !roleSaving }}
        keyboard={!roleSaving}
        footer={null}
        destroyOnHidden
      >
        <p>
          <strong>{roleUser?.name}</strong> · {roleUser?.email}
        </p>
        <p>Vai trò hiện tại: {roleUser ? ROLE_LABELS[roleUser.role] || roleUser.role : ""}</p>
        <Form
          key={roleUser?.id || "role-change"}
          layout="vertical"
          onFinish={(values) => void handleRoleChange(values)}
          disabled={roleSaving}
          onValuesChange={(_changed, values: RoleChangeFormValues) => {
            setRoleError("");
            setSelectedRole(values.role);
          }}
        >
          {roleError && (
            <Alert
              type="error"
              showIcon
              title="Chưa đổi được vai trò"
              description={roleError}
              style={{ marginBottom: 16 }}
            />
          )}
          <Form.Item
            name="role"
            label="Vai trò mới"
            rules={[{ required: true, message: "Chọn vai trò mới." }]}
          >
            <Select
              placeholder="Chọn vai trò mới"
              options={["DOCTOR", "NURSE", "RECEPTIONIST", "LAB_TECHNICIAN", "ADMIN"]
                .filter((role) => role !== roleUser?.role)
                .map((value) => ({ value, label: ROLE_LABELS[value] }))}
            />
          </Form.Item>
          <SpecialtyField />
          {selectedRole === "ADMIN" && (
            <Alert
              type="warning"
              showIcon
              title="Cấp quyền quản trị hệ thống"
              description="Người này sẽ có quyền quản lý tài khoản, phân quyền và cấu hình. Chỉ xác nhận khi đã được phân công làm quản trị viên."
              style={{ marginBottom: 16 }}
            />
          )}
          <Form.Item
            name="roleChangeReason"
            label="Lý do thay đổi"
            rules={[{ required: true, whitespace: true, message: "Nhập lý do thay đổi vai trò." }]}
          >
            <Input.TextArea rows={3} maxLength={1000} showCount />
          </Form.Item>
          <Form.Item
            name="handoverConfirmed"
            valuePropName="checked"
            rules={[
              {
                validator: (_, value) =>
                  value === true
                    ? Promise.resolve()
                    : Promise.reject(new Error("Cần xác nhận đã bàn giao.")),
              },
            ]}
          >
            <Checkbox>
              Tôi đã đối soát việc bàn giao lịch trực, ca đang xử lý và thông báo cho nhân viên. KTV
              đã lưu hoặc bàn giao phần kết quả đang nhập.
            </Checkbox>
          </Form.Item>
          {selectedRole === "ADMIN" && (
            <Form.Item
              name="confirmAdminGrant"
              valuePropName="checked"
              rules={[
                {
                  validator: (_, value) =>
                    value === true
                      ? Promise.resolve()
                      : Promise.reject(new Error("Cần xác nhận cấp quyền Admin.")),
                },
              ]}
            >
              <Checkbox>Tôi xác nhận cấp quyền Admin cho nhân viên này.</Checkbox>
            </Form.Item>
          )}
          <Alert
            type="info"
            showIcon
            title="Điều kiện áp dụng"
            description="Hệ thống kiểm tra lại công việc phụ thuộc. Đổi quyền thành công sẽ thu hồi phiên và yêu cầu đăng nhập lại; không tự hủy lịch hoặc chuyển ca bệnh."
          />
          <div className={styles.formActions}>
            <Button disabled={pending || roleSaving} onClick={() => setRoleUser(null)}>
              Hủy
            </Button>
            <Button disabled={pending} loading={roleSaving} type="primary" htmlType="submit">
              {selectedRole === "ADMIN" ? "Xác nhận cấp quyền Admin" : "Xác nhận đổi vai trò"}
            </Button>
          </div>
        </Form>
      </AdminFormModal>

      {/* RESET PASSWORD MODAL */}
      <AdminFormModal
        pending={pending}
        isPending={isPending}
        centered
        className={styles.dialog}
        width={560}
        title={`Đặt lại mật khẩu: ${resettingUser?.name || ""}`}
        open={!!resettingUser}
        onCancel={() => setResettingUser(null)}
        footer={null}
        destroyOnHidden
      >
        <Alert
          title="Lưu ý bảo mật"
          description="Đổi mật khẩu sẽ lập tức thu hồi mọi phiên làm việc cũ của nhân viên này trên tất cả thiết bị."
          type="warning"
          showIcon
          style={{ marginBottom: "16px" }}
        />
        <Form
          form={resetForm}
          layout="vertical"
          onFinish={(vals) => void handleResetPassword(vals)}
        >
          <Form.Item
            name="newPassword"
            label="Mật khẩu mới"
            rules={[
              { required: true, message: "Vui lòng nhập mật khẩu mới" },
              { min: 6, message: "Tối thiểu 6 ký tự" },
            ]}
          >
            <Input.Password placeholder="Nhập mật khẩu mới" />
          </Form.Item>

          <div className={styles.formActions}>
            <Button disabled={pending} onClick={() => setResettingUser(null)}>
              Hủy
            </Button>
            <Button disabled={pending} type="primary" danger htmlType="submit">
              Xác nhận đổi
            </Button>
          </div>
        </Form>
      </AdminFormModal>
    </>
  );
}

// -------------------------------------------------------------
// 3. DEPARTMENTS SECTION
// -------------------------------------------------------------
function AdminDepartmentsSection() {
  const [tab, setTab] = useAdminRouteTab(
    "catalog.tab",
    ["departments", "points", "diagnostics"] as const,
    "departments"
  );
  return (
    <>
      <div className={styles.pageHeading}>
        <h1>Quản lý Phòng khám và Quầy phục vụ</h1>
      </div>
      <Tabs
        aria-label="Danh mục quản trị"
        activeKey={tab}
        onChange={(v) => setTab(v as "departments" | "points" | "diagnostics")}
        items={[
          { key: "departments", label: "Danh sách Khoa/Phòng" },
          { key: "points", label: "Điểm phục vụ" },
          { key: "diagnostics", label: "Dịch vụ CLS" },
        ]}
      />
      {tab === "departments" ? (
        <AdminDepartmentCatalog />
      ) : tab === "diagnostics" ? (
        <DiagnosticCatalog />
      ) : (
        <ServicePointManager mode="points" />
      )}
    </>
  );
}
function AdminDepartmentCatalog() {
  const { message } = App.useApp();
  const { pending, guard, isPending } = useAdminMutation();
  const [departmentTab, setDepartmentTab] = useAdminSessionState("departments.tab", "managed");
  const [managedPage, setManagedPage] = useAdminSessionState("departments.page.managed", 1);
  const [archivedPage, setArchivedPage] = useAdminSessionState("departments.page.archived", 1);
  const archivedView = departmentTab === "archived";
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<AdminDepartmentItem | null>(null);

  const {
    data: departments,
    loading,
    error,
    refresh,
  } = useAdminData(
    archivedView ? adminActions.getArchivedDepartments : adminActions.getDepartments,
    30_000,
    departmentTab
  );

  const [roomSearch, setRoomSearch] = useState("");
  const [roomTypeFilter, setRoomTypeFilter] = useState<string>();
  const [roomStatusFilter, setRoomStatusFilter] = useState<string>();
  const resetRoomPage = () => {
    setManagedPage(1);
    setArchivedPage(1);
  };
  const normalizeRoomSearch = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .trim();
  const visibleDepartments = (departments ?? [])
    .filter((room) => {
      const query = normalizeRoomSearch(roomSearch);
      return (
        (!query || normalizeRoomSearch(`${room.code} ${room.name}`).includes(query)) &&
        (!roomTypeFilter || room.roomType === roomTypeFilter) &&
        (archivedView || !roomStatusFilter || room.isActive === (roomStatusFilter === "active"))
      );
    })
    .sort((a, b) => a.code.localeCompare(b.code, "vi", { numeric: true, sensitivity: "base" }));
  const [closure, setClosure] = useState<{
    room: AdminDepartmentItem;
    archive: boolean;
    check?: Awaited<ReturnType<typeof adminActions.checkDepartmentClosure>>;
    error?: string;
  } | null>(null);
  const [closureLoading, setClosureLoading] = useState(false);
  const openClosure = async (room: AdminDepartmentItem, archive = false) => {
    setClosure({ room, archive });
    setClosureLoading(true);
    try {
      const check = await adminActions.checkDepartmentClosure(room.id);
      setClosure({ room, archive, check });
    } catch (error) {
      setClosure({ room, archive, error: adminErrorMessage(error) });
    } finally {
      setClosureLoading(false);
    }
  };
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const confirmClosure = guard(async () => {
    if (!closure?.check?.canPause) return;
    setDeletingId(closure.room.id);
    try {
      if (closure.archive) await adminActions.deleteDepartment(closure.room.id);
      else await adminActions.updateDepartment(closure.room.id, { isActive: false });
      message.success(
        closure.archive ? "Đã lưu trữ phòng. Lịch sử được giữ nguyên." : "Đã tạm dừng phòng."
      );
      setClosure(null);
      await refresh();
    } catch (error) {
      message.error(adminErrorMessage(error));
      await openClosure(closure.room, closure.archive);
    } finally {
      setDeletingId(null);
    }
  });
  const restoreRoom = guard(async (room: AdminDepartmentItem) => {
    setDeletingId(room.id);
    try {
      await adminActions.restoreDepartment(room.id);
      message.success("Đã khôi phục phòng về Tạm dừng. Xem tại tab Đang quản lý.");
      await refresh();
    } catch (error) {
      message.error(adminErrorMessage(error));
    } finally {
      setDeletingId(null);
    }
  });
  const resumeRoom = guard(async (room: AdminDepartmentItem) => {
    setDeletingId(room.id);
    try {
      await adminActions.updateDepartment(room.id, { isActive: true });
      message.success("Đã mở lại phòng. Hãy phân ca trước khi tiếp nhận bệnh nhân.");
      await refresh();
    } catch (error) {
      message.error(adminErrorMessage(error));
    } finally {
      setDeletingId(null);
    }
  });

  const handleSaveDepartment = guard(async (values: DepartmentFormValues) => {
    try {
      if (editingDept) {
        const { isActive: _status, ...details } = values;
        await adminActions.updateDepartment(editingDept.id, details);
        message.success("Cập nhật phòng khám thành công!");
      } else {
        await adminActions.createDepartment({
          code: values.code!,
          name: values.name,
          roomType: values.roomType,
          specialtyId: values.specialtyId,
          floor: values.floor,
          avgServiceTimeMin: values.avgServiceTimeMin,
          maxQuotaPerSlot: values.maxQuotaPerSlot,
        });
        message.success("Thêm phòng khám mới thành công!");
      }
      setModalOpen(false);
      setEditingDept(null);
      void refresh();
    } catch (err: unknown) {
      message.error(adminErrorMessage(err));
    }
  });

  const columns: ColumnsType<AdminDepartmentItem> = [
    {
      title: "Mã phòng",
      dataIndex: "code",
      key: "code",
      width: 100,
      render: (code: string) => <Tag color="blue">{code}</Tag>,
    },
    {
      title: "Tên phòng / khoa",
      dataIndex: "name",
      key: "name",
      width: 260,
      render: (name: string) => <strong>{name}</strong>,
    },
    {
      title: "Loại phòng",
      dataIndex: "roomType",
      key: "roomType",
      width: 160,
      render: (type: string) => roomTypeLabel(type),
    },
    {
      title: "Tầng",
      dataIndex: "floor",
      key: "floor",
      width: 80,
      render: (floor: number) => (floor === 0 ? "Tầng 0 (trệt)" : `Tầng ${floor}`),
    },
    {
      title: "Thời gian phục vụ TB",
      dataIndex: "avgServiceTimeMin",
      key: "avgServiceTimeMin",
      width: 130,
      render: (min: number) => `${min} phút`,
    },
    {
      title: "Định mức mặc định / ca",
      dataIndex: "maxQuotaPerSlot",
      key: "maxQuotaPerSlot",
      width: 140,
      render: (q: number) => `${q} bệnh nhân`,
    },
    {
      title: "Trạng thái",
      dataIndex: "isActive",
      key: "isActive",
      width: 150,
      render: (active: boolean, record) =>
        record.archivedAt ? (
          <Badge status="default" text="Đã lưu trữ" />
        ) : active ? (
          <Badge status="success" text="Hoạt động" />
        ) : (
          <Badge status="default" text="Tạm dừng" />
        ),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 270,
      render: (_, record) =>
        archivedView ? (
          <Popconfirm
            title={`Khôi phục phòng ${record.code}?`}
            description="Phòng sẽ trở về Tạm dừng. Cần mở lại và phân ca phù hợp trước khi tiếp nhận bệnh nhân mới."
            onConfirm={() => restoreRoom(record)}
            okText="Xác nhận khôi phục"
            cancelText="Giữ lưu trữ"
          >
            <Button
              size="small"
              loading={deletingId === record.id}
              disabled={pending || deletingId !== null}
            >
              Khôi phục
            </Button>
          </Popconfirm>
        ) : (
          <div className={styles.actionButtons}>
            <Button
              disabled={pending}
              size="small"
              onClick={() => {
                setEditingDept(record);
                setModalOpen(true);
              }}
            >
              Sửa
            </Button>
            {record.isActive ? (
              <Button
                size="small"
                disabled={
                  pending || ["P.001", "P.101"].includes(record.code) || deletingId !== null
                }
                onClick={() => void openClosure(record)}
              >
                Tạm dừng
              </Button>
            ) : (
              <Popconfirm
                title={`Mở lại phòng ${record.code}?`}
                description="Sau khi mở lại, cần phân ca phù hợp để vận hành."
                onConfirm={() => resumeRoom(record)}
                okText="Mở lại"
                cancelText="Giữ lại"
              >
                <Button size="small" disabled={pending || deletingId !== null}>
                  Mở lại
                </Button>
              </Popconfirm>
            )}
            <Button
              size="small"
              danger
              disabled={
                pending ||
                record.isActive ||
                ["P.001", "P.101"].includes(record.code) ||
                deletingId !== null
              }
              onClick={() => void openClosure(record, true)}
            >
              Lưu trữ
            </Button>
          </div>
        ),
    },
  ];

  return (
    <>
      <section className={styles.catalogPanel} aria-label="Danh mục khoa và phòng">
        <div className={styles.pageHeading}>
          <div>
            <h1>Khoa và phòng khám</h1>
            <p>
              Cấu hình buồng khám lâm sàng, phòng xét nghiệm, chụp chiếu và chỉ tiêu tiếp nhận định
              mức.
            </p>
          </div>
          <Button
            disabled={pending}
            type="primary"
            onClick={() => {
              setEditingDept(null);
              setModalOpen(true);
            }}
          >
            Thêm phòng khám mới
          </Button>
        </div>
        <Tabs
          activeKey={departmentTab}
          onChange={(key) => {
            if (!isPending()) setDepartmentTab(key);
          }}
          items={[
            { key: "managed", label: "Đang quản lý" },
            { key: "archived", label: "Đã lưu trữ" },
          ]}
        />
        <div className={styles.catalogFilters} role="group" aria-label="Lọc danh sách phòng">
          <Input
            aria-label="Tìm tên hoặc mã phòng"
            placeholder="Tìm tên hoặc mã phòng"
            allowClear
            value={roomSearch}
            onChange={(event) => {
              setRoomSearch(event.target.value);
              resetRoomPage();
            }}
          />
          <Select
            aria-label="Lọc loại phòng"
            placeholder="Tất cả loại phòng"
            allowClear
            value={roomTypeFilter}
            options={ROOM_TYPE_OPTIONS}
            onChange={(value) => {
              setRoomTypeFilter(value);
              resetRoomPage();
            }}
          />
          {!archivedView && (
            <Select
              aria-label="Lọc trạng thái phòng"
              placeholder="Tất cả trạng thái"
              allowClear
              value={roomStatusFilter}
              options={[
                { value: "active", label: "Hoạt động" },
                { value: "paused", label: "Tạm dừng" },
              ]}
              onChange={(value) => {
                setRoomStatusFilter(value);
                resetRoomPage();
              }}
            />
          )}
        </div>{" "}
        <AdminLoadError error={error} refresh={refresh} />
        <div className={`${styles.tableCard} ${styles.catalogTable}`}>
          <AdminPanelHeading
            title="Danh sách khoa và phòng"
            meta={
              departments
                ? `${visibleDepartments.length} / ${departments.length} khoa/phòng`
                : loading
                  ? "Đang tải danh sách"
                  : "Chưa tải được danh sách"
            }
          />
          <p className={styles.tableHint}>Cuộn ngang để xem đầy đủ các cột.</p>
          <Table
            scroll={{ x: 1000 }}
            tableLayout="fixed"
            rowKey="id"
            columns={
              archivedView
                ? [
                    ...columns.slice(0, -1),
                    {
                      title: "Thời điểm lưu trữ",
                      dataIndex: "archivedAt",
                      key: "archivedAt",
                      width: 190,
                      render: (value: string) =>
                        value
                          ? new Intl.DateTimeFormat("vi-VN", {
                              timeZone: "Asia/Ho_Chi_Minh",
                              dateStyle: "short",
                              timeStyle: "short",
                            }).format(new Date(value))
                          : "—",
                    },
                    columns[columns.length - 1],
                  ]
                : columns
            }
            locale={{
              emptyText: error
                ? "Dữ liệu chưa tải được."
                : departments?.length
                  ? "Không có phòng phù hợp với bộ lọc."
                  : archivedView
                    ? "Chưa có phòng đã lưu trữ."
                    : "Chưa có khoa/phòng.",
            }}
            dataSource={visibleDepartments}
            loading={loading}
            pagination={{
              ...ADMIN_LIST_PAGINATION,
              current: departments
                ? Math.min(
                    archivedView ? archivedPage : managedPage,
                    Math.max(
                      1,
                      Math.ceil(visibleDepartments.length / ADMIN_LIST_PAGINATION.pageSize)
                    )
                  )
                : archivedView
                  ? archivedPage
                  : managedPage,
              onChange: archivedView ? setArchivedPage : setManagedPage,
            }}
          />
        </div>
      </section>

      <AdminFormModal
        pending={pending}
        isPending={isPending}
        centered
        className={styles.dialog}
        width={760}
        title={editingDept ? `Chỉnh sửa phòng: ${editingDept.code}` : "Thêm phòng khám mới"}
        open={modalOpen}
        onCancel={() => {
          setModalOpen(false);
          setEditingDept(null);
        }}
        footer={null}
        destroyOnHidden
      >
        <Form
          className={styles.formGrid}
          key={editingDept?.id || "new-department"}
          initialValues={
            editingDept
              ? {
                  ...editingDept,
                  roomType: ["IMAGING", "PARACLINICAL"].includes(editingDept.roomType)
                    ? "LABORATORY"
                    : editingDept.roomType,
                }
              : { floor: 0, avgServiceTimeMin: 15, maxQuotaPerSlot: 40 }
          }
          layout="vertical"
          onFinish={(vals) => void handleSaveDepartment(vals)}
        >
          {!editingDept && (
            <Form.Item
              name="code"
              label="Mã phòng (duy nhất)"
              rules={[
                {
                  required: true,
                  whitespace: true,
                  max: 50,
                  message: "Nhập mã phòng hợp lệ, tối đa 50 ký tự.",
                },
              ]}
            >
              <Input placeholder="P.109" maxLength={50} />
            </Form.Item>
          )}

          <Form.Item
            name="name"
            label="Tên phòng khám / cận lâm sàng"
            rules={[
              {
                required: true,
                whitespace: true,
                max: 255,
                message: "Nhập tên phòng, tối đa 255 ký tự.",
              },
            ]}
          >
            <Input placeholder="Phòng khám Da liễu" maxLength={255} />
          </Form.Item>

          <Form.Item
            name="roomType"
            label="Loại phòng chức năng"
            rules={[{ required: true, message: "Vui lòng chọn loại phòng" }]}
          >
            <Select options={ROOM_TYPE_OPTIONS} />
          </Form.Item>

          <SpecialtyField room />
          <Form.Item
            name="floor"
            label="Tầng"
            extra="Tầng trệt là tầng 0."
            rules={[
              {
                required: true,
                type: "integer",
                min: 0,
                max: 5,
                message: "Nhập số tầng từ 0 đến 5.",
              },
            ]}
          >
            <InputNumber min={0} max={5} style={{ width: "100%" }} />
          </Form.Item>

          <Form.Item name="avgServiceTimeMin" label="Thời gian phục vụ TB (phút)">
            <InputNumber min={1} max={120} style={{ width: "100%" }} />
          </Form.Item>

          <Form.Item name="maxQuotaPerSlot" label="Định mức mặc định / ca">
            <InputNumber min={1} max={200} style={{ width: "100%" }} />
          </Form.Item>

          <div className={styles.formActions}>
            <Button
              disabled={pending}
              onClick={() => {
                setModalOpen(false);
                setEditingDept(null);
              }}
            >
              Hủy
            </Button>
            <Button disabled={pending} type="primary" htmlType="submit">
              Lưu cấu hình
            </Button>
          </div>
        </Form>
      </AdminFormModal>
      <AdminFormModal
        pending={pending}
        isPending={isPending}
        centered
        className={styles.dialog}
        width={640}
        open={!!closure}
        title={
          closure
            ? (closure.archive ? "Lưu trữ phòng " : "Tạm dừng phòng ") + closure.room.code
            : ""
        }
        onCancel={() => {
          if (!deletingId && !closureLoading) setClosure(null);
        }}
        footer={null}
        destroyOnHidden
      >
        {closureLoading ? (
          <Skeleton active />
        ) : closure?.error ? (
          <Alert
            type="error"
            title="Chưa kiểm tra được điều kiện"
            description={closure.error}
            action={
              <Button
                disabled={pending}
                onClick={() => void openClosure(closure.room, closure.archive)}
              >
                Thử lại
              </Button>
            }
          />
        ) : (
          closure?.check && (
            <>
              <Alert
                type={closure.check.canPause ? "info" : "warning"}
                title={
                  closure.check.canPause
                    ? "Đủ điều kiện để xác nhận"
                    : "Chưa thể thay đổi trạng thái"
                }
                description={
                  closure.check.canPause ? (
                    closure.archive ? (
                      "Phòng sẽ ẩn khỏi danh mục vận hành. Hồ sơ, kết quả và lịch sử vẫn được giữ."
                    ) : (
                      "Phòng sẽ ngừng nhận phân ca, bệnh nhân và chỉ định mới."
                    )
                  ) : (
                    <ul>
                      {closure.check.blockers.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )
                }
              />
              {!!closure.check.schedules.length && (
                <Button
                  disabled={pending}
                  href={`/dashboard/admin/schedules?department=${encodeURIComponent(closure.room.code)}&date=${closure.check.schedules[0].date}`}
                  style={{ marginTop: 16 }}
                >
                  Kiểm tra lịch trực
                </Button>
              )}
              <p>Hệ thống sẽ kiểm tra lại điều kiện khi bạn xác nhận.</p>
            </>
          )
        )}
        <div className={styles.formActions}>
          <Button
            disabled={pending || !!deletingId || closureLoading}
            onClick={() => setClosure(null)}
          >
            Quay lại
          </Button>
          <Button
            type="primary"
            danger={closure?.archive}
            disabled={pending || closureLoading || !closure?.check?.canPause}
            loading={!!deletingId}
            onClick={() => void confirmClosure()}
          >
            {closure?.archive ? "Xác nhận lưu trữ" : "Xác nhận tạm dừng"}
          </Button>
        </div>
      </AdminFormModal>
    </>
  );
}

// -------------------------------------------------------------
// 4. SCHEDULES SECTION (DOCTORS & RECEPTION DESKS)
// -------------------------------------------------------------
function AdminSchedulesSection() {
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
      message.error(adminErrorMessage(err));
    }
  });

  const handleDeleteDoctorSchedule = guard(async (id: string) => {
    try {
      await adminActions.deleteSchedule(id);
      message.success("Đã hủy phân công ca trực bác sĩ.");
      void schedulesState.refresh();
    } catch (err: unknown) {
      message.error(adminErrorMessage(err));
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
      message.error(adminErrorMessage(err));
    }
  });

  const handleDeleteReceptionShift = guard(async (id: string) => {
    try {
      await adminActions.deleteReceptionShift(id);
      message.success("Đã hủy phân công quầy tiếp đón.");
      void receptionShiftsState.refresh();
    } catch (err: unknown) {
      message.error(adminErrorMessage(err));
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

          <Form.Item
            name="shiftDate"
            label="Ngày trực"
            rules={[{ required: true, message: "Vui lòng chọn ngày trực" }]}
          >
            <DatePicker
              style={{ width: "100%" }}
              format="DD/MM/YYYY"
              disabledDate={(date) => isPastAdminDate(date.format("YYYY-MM-DD"))}
            />
          </Form.Item>

          <Form.Item
            name="shiftType"
            label="Ca trực"
            rules={[{ required: true, message: "Vui lòng chọn ca trực" }]}
          >
            <Select
              options={[
                { label: "Ca Sáng (07:00 - 11:30)", value: "MORNING" },
                { label: "Ca Chiều (13:00 - 17:00)", value: "AFTERNOON" },
              ]}
            />
          </Form.Item>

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

          <Form.Item
            name="shiftDate"
            label="Ngày trực"
            rules={[{ required: true, message: "Vui lòng chọn ngày trực" }]}
          >
            <DatePicker
              style={{ width: "100%" }}
              format="DD/MM/YYYY"
              disabledDate={(date) => isPastAdminDate(date.format("YYYY-MM-DD"))}
            />
          </Form.Item>

          <Form.Item
            name="shiftType"
            label="Ca trực"
            rules={[{ required: true, message: "Vui lòng chọn ca trực" }]}
          >
            <Select
              options={[
                { label: "Ca Sáng (07:00 - 11:30)", value: "MORNING" },
                { label: "Ca Chiều (13:00 - 17:00)", value: "AFTERNOON" },
              ]}
            />
          </Form.Item>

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

// -------------------------------------------------------------
// 5. SETTINGS SECTION (DYNAMIC CONFIGS & TRIAGE RULES)
// -------------------------------------------------------------
function AdminSettingsSection() {
  const { message } = App.useApp();
  const [settingsTab, setSettingsTab] = useAdminSessionState("settings.tab", "configs");
  const [configPage, setConfigPage] = useAdminSessionState("settings.configPage", 1);
  const [rulePage, setRulePage] = useAdminSessionState("settings.rulePage", 1);
  const { pending, guard, isPending } = useAdminMutation();
  const configsState = useAdminData(adminActions.getConfigs, 60_000);
  const triageRulesState = useAdminData(adminActions.getTriageRules, 60_000);
  const departmentsState = useAdminData(adminActions.getDepartments, 60_000);

  const [configConflict, setConfigConflict] = useState(false);

  // Config editing state
  const [editingConfig, setEditingConfig] = useState<SystemConfigItem | null>(null);

  // Triage rule state
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<TriageRuleItem | null>(null);

  const handleUpdateConfig = guard(
    async (values: { configValue: string; description?: string }) => {
      if (!editingConfig) return;
      try {
        await adminActions.updateConfig(editingConfig.configKey, {
          ...values,
          expectedVersion: editingConfig.version,
        });
        message.success("Cập nhật tham số cấu hình thành công!");
        setConfigConflict(false);
        setEditingConfig(null);
        void configsState.refresh();
      } catch (err: unknown) {
        if (isAdminConflict(err)) setConfigConflict(true);
        message.error(adminErrorMessage(err));
      }
    }
  );

  const reloadEditingConfig = guard(async () => {
    if (!editingConfig) return;
    try {
      const records = await adminActions.getConfigs();
      const current = records.find((record) => record.id === editingConfig.id);
      if (!current) throw new Error("Không còn tìm thấy cấu hình. Vui lòng tải lại danh sách.");
      setEditingConfig(current);
      setConfigConflict(false);
      void configsState.refresh();
    } catch (error: unknown) {
      message.error(adminErrorMessage(error));
    }
  });

  const handleSaveTriageRule = guard(
    async (values: {
      symptomCode?: string;
      symptomName: string;
      targetDepartmentId: string;
      isRedFlag?: boolean;
      priorityWeight?: number;
    }) => {
      try {
        if (editingRule) {
          await adminActions.updateTriageRule(editingRule.id, values);
          message.success("Cập nhật quy tắc sàng lọc thành công!");
        } else {
          await adminActions.createTriageRule({
            symptomCode: values.symptomCode!,
            symptomName: values.symptomName,
            targetDepartmentId: values.targetDepartmentId,
            isRedFlag: values.isRedFlag,
            priorityWeight: values.priorityWeight,
          });
          message.success("Tạo quy tắc sàng lọc mới thành công!");
        }
        setRuleModalOpen(false);
        setEditingRule(null);
        void triageRulesState.refresh();
      } catch (err: unknown) {
        message.error(adminErrorMessage(err));
      }
    }
  );

  const handleDeleteTriageRule = guard(async (id: string) => {
    try {
      await adminActions.deleteTriageRule(id);
      message.success("Đã xóa quy tắc sàng lọc.");
      void triageRulesState.refresh();
    } catch (err: unknown) {
      message.error(adminErrorMessage(err));
    }
  });

  const configColumns: ColumnsType<SystemConfigItem> = [
    {
      title: "Mã Cấu Hình (Key)",
      dataIndex: "configKey",
      key: "configKey",
      width: 220,
      render: (key: string) => <Tag color="blue">{key}</Tag>,
    },
    {
      title: "Giá Trị Cấu Hình (Value)",
      dataIndex: "configValue",
      key: "configValue",
      render: (val: string) => (
        <code style={{ fontSize: 12, background: "#f8fafc", padding: "2px 6px", borderRadius: 4 }}>
          {val.length > 80 ? `${val.substring(0, 80)}...` : val}
        </code>
      ),
    },
    {
      title: "Mô tả tham số",
      dataIndex: "description",
      key: "description",
      render: (desc?: string) => desc || "—",
    },
    {
      title: "Phiên bản",
      dataIndex: "version",
      key: "version",
      width: 90,
      align: "center",
      render: (v: number) => `v${v}`,
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 90,
      align: "center",
      render: (_, record) => (
        <Button
          disabled={pending}
          size="small"
          onClick={() => {
            setConfigConflict(false);
            setEditingConfig(record);
          }}
        >
          Sửa
        </Button>
      ),
    },
  ];

  const triageColumns: ColumnsType<TriageRuleItem> = [
    {
      title: "Mã triệu chứng",
      dataIndex: "symptomCode",
      key: "symptomCode",
      width: 230,
      render: (code: string) => (
        <Tag className={styles.symptomCodeTag} color="cyan">
          {code}
        </Tag>
      ),
    },
    {
      title: "Tên triệu chứng lâm sàng",
      dataIndex: "symptomName",
      key: "symptomName",
      render: (name: string) => <strong>{vietnameseSymptomName(name)}</strong>,
    },
    {
      title: "Khoa tiếp nhận chỉ định",
      key: "targetDept",
      render: (_, record) =>
        record.targetDepartment ? (
          <span>
            <Tag color="geekblue">{record.targetDepartment.code}</Tag>{" "}
            {record.targetDepartment.name}
          </span>
        ) : (
          record.targetDepartmentId
        ),
    },
    {
      title: "Cấp cứu STAT",
      dataIndex: "isRedFlag",
      key: "isRedFlag",
      width: 140,
      align: "center",
      render: (red: boolean) =>
        red ? <Tag color="red">CỜ ĐỎ (STAT)</Tag> : <Tag color="green">Tiêu chuẩn</Tag>,
    },
    {
      title: "Trọng số ưu tiên",
      dataIndex: "priorityWeight",
      key: "priorityWeight",
      width: 130,
      align: "center",
      sorter: (a, b) => a.priorityWeight - b.priorityWeight,
      render: (w: number) => <Tag color="gold">Mức {w}</Tag>,
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 140,
      align: "center",
      render: (_, record) => (
        <div className={styles.actionButtons}>
          <Button
            disabled={pending}
            size="small"
            onClick={() => {
              setEditingRule(record);
              setRuleModalOpen(true);
            }}
          >
            Sửa
          </Button>
          <Popconfirm
            title="Xóa quy tắc này?"
            description="Hệ thống sẽ không còn dùng rule này khi phân luồng sàng lọc."
            onConfirm={() => handleDeleteTriageRule(record.id)}
            okText="Xóa"
            cancelText="Hủy"
          >
            <Button disabled={pending} size="small" danger>
              Xóa
            </Button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  const items = [
    {
      key: "configs",
      label: "Cấu Hình Động Hệ Thống",
      children: (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <p className={styles.tableHint}>Cuộn ngang để xem đầy đủ các cột.</p>
          <Table
            scroll={{ x: 1000 }}
            tableLayout="fixed"
            locale={{
              emptyText: configsState.error ? "Dữ liệu chưa tải được." : "Chưa có cấu hình.",
            }}
            dataSource={configsState.data || []}
            columns={configColumns}
            rowKey="id"
            loading={configsState.loading}
            pagination={{
              ...ADMIN_LIST_PAGINATION,
              current: configsState.data
                ? Math.min(
                    configPage,
                    Math.max(
                      1,
                      Math.ceil(configsState.data.length / ADMIN_LIST_PAGINATION.pageSize)
                    )
                  )
                : configPage,
              onChange: setConfigPage,
            }}
            bordered
          />
        </div>
      ),
    },
    {
      key: "triage-rules",
      label: "Quy Tắc Sàng Lọc Lâm Sàng (Triage Rules)",
      children: (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <Button
              disabled={pending}
              type="primary"
              onClick={() => {
                setEditingRule(null);
                setRuleModalOpen(true);
              }}
            >
              + Thêm Quy Tắc Sàng Lọc
            </Button>
          </div>
          <p className={styles.tableHint}>Cuộn ngang để xem đầy đủ các cột.</p>
          <Table
            scroll={{ x: 1000 }}
            tableLayout="fixed"
            locale={{
              emptyText: triageRulesState.error
                ? "Dữ liệu chưa tải được."
                : "Chưa có quy tắc sàng lọc.",
            }}
            dataSource={triageRulesState.data || []}
            columns={triageColumns}
            rowKey="id"
            loading={triageRulesState.loading}
            pagination={{
              ...ADMIN_LIST_PAGINATION,
              current: triageRulesState.data
                ? Math.min(
                    rulePage,
                    Math.max(
                      1,
                      Math.ceil(triageRulesState.data.length / ADMIN_LIST_PAGINATION.pageSize)
                    )
                  )
                : rulePage,
              onChange: setRulePage,
            }}
            bordered
          />
        </div>
      ),
    },
    {
      key: "docs",
      label: "Tiêu Chuẩn & Quy Chuẩn Y Tế",
      children: (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className={styles.configCard}>
            <Title level={4} style={{ marginTop: 0 }}>
              1. Khung Giờ Phát Số Thứ Tự Tự Động
            </Title>
            <p style={{ color: "#64748b" }}>
              Hệ thống chỉ phát số thứ tự tiếp nhận khi cơ sở y tế đang trong khung giờ làm việc:
            </p>
            <ul style={{ lineHeight: "1.8", color: "#334155" }}>
              <li>
                <strong>Ca Sáng:</strong> 06:30 - 11:15 (Giờ tiếp nhận: 07:00 - 11:30)
              </li>
              <li>
                <strong>Ca Chiều:</strong> 12:45 - 16:30 (Giờ tiếp nhận: 13:00 - 17:00)
              </li>
            </ul>
          </div>

          <div className={styles.configCard}>
            <Title level={4} style={{ marginTop: 0 }}>
              2. Tham Số Thuật Toán Dự Báo ETA Sảnh (Queue Simulation)
            </Title>
            <p style={{ color: "#64748b" }}>
              Thời gian chờ dự kiến được tính toán động dựa trên mô hình xếp hàng đa quầy $M/M/c$:
            </p>
            <ul style={{ lineHeight: "1.8", color: "#334155" }}>
              <li>
                <strong>Thời gian phục vụ trung bình tại sảnh:</strong> 5 phút / lượt tiếp nhận.
              </li>
              <li>
                <strong>Cơ chế khóa đa quầy:</strong> Sử dụng PostgreSQL Advisory Transaction Lock
                để chống tranh chấp vé.
              </li>
              <li>
                <strong>Ưu tiên người cao tuổi:</strong> Bệnh nhân từ 75 tuổi trở lên được tự động
                xếp ưu tiên trong hàng đợi phòng khám.
              </li>
            </ul>
          </div>

          <div className={styles.configCard}>
            <Title level={4} style={{ marginTop: 0 }}>
              3. Cảnh báo và điều kiện sàng lọc
            </Title>
            <p style={{ color: "#64748b" }}>
              Các cảnh báo và điều kiện đang được hệ thống kiểm tra:
            </p>
            <ul style={{ lineHeight: "1.8", color: "#334155" }}>
              <li>
                <strong>Cờ đỏ F.A.S.T hoặc sinh hiệu vượt ngưỡng cảnh báo:</strong> Tự động điều
                phối khẩn sang buồng Cấp cứu P.001.
              </li>
              <li>
                <strong>Chống chỉ định bức xạ:</strong> Tự động chặn chụp X-quang P.302 đối với bệnh
                nhân nghi ngờ mang thai.
              </li>
              <li>
                <strong>Thứ tự sinh lý học:</strong> Tự động khóa Xét nghiệm nước tiểu P.203 cho đến
                khi Siêu âm bụng P.104 hoàn tất.
              </li>
            </ul>
          </div>
        </div>
      ),
    },
  ];

  return (
    <>
      <div className={styles.pageHeading}>
        <div>
          <h1>Cấu Hình Vận Hành & Quy Tắc Lâm Sàng</h1>
          <p>
            Quản trị tham số thuật toán hàng đợi ETA, điều chỉnh quy tắc phân luồng sàng lọc bệnh
            nhân.
          </p>
        </div>
      </div>

      <div className={styles.tableCard}>
        <AdminLoadError error={configsState.error} refresh={configsState.refresh} />
        <AdminLoadError error={triageRulesState.error} refresh={triageRulesState.refresh} />
        <AdminLoadError error={departmentsState.error} refresh={departmentsState.refresh} />
        <Tabs
          activeKey={settingsTab}
          onChange={(key) => {
            if (!isPending()) setSettingsTab(key);
          }}
          items={items.map((item) => ({ ...item, disabled: pending }))}
        />
      </div>

      {/* EDIT CONFIG MODAL */}
      <AdminFormModal
        pending={pending}
        isPending={isPending}
        centered
        className={styles.dialog}
        width={760}
        title={`Chỉnh Sửa Tham Số: ${editingConfig?.configKey || ""}`}
        open={!!editingConfig}
        onCancel={() => setEditingConfig(null)}
        footer={null}
        destroyOnHidden
      >
        {configConflict && (
          <Alert
            type="warning"
            showIcon
            title="Cấu hình đã có phiên bản mới"
            description="Nội dung đang nhập vẫn được giữ. Tải bản mới sẽ thay thế nội dung này; bạn có thể sao chép trước khi tải."
            action={
              <Popconfirm
                title="Thay nội dung đang nhập bằng bản mới nhất?"
                okText="Tải bản mới"
                cancelText="Giữ bản đang nhập"
                disabled={pending}
                onConfirm={() => {
                  void reloadEditingConfig();
                }}
              >
                <Button disabled={pending}>Tải bản mới</Button>
              </Popconfirm>
            }
          />
        )}
        <Form
          key={editingConfig ? `${editingConfig.id}:${editingConfig.version}` : "config"}
          preserve={false}
          initialValues={
            editingConfig
              ? { configValue: editingConfig.configValue, description: editingConfig.description }
              : {}
          }
          layout="vertical"
          onFinish={(vals) => void handleUpdateConfig(vals)}
        >
          <Form.Item
            name="configValue"
            label="Giá trị cấu hình (Text hoặc chuỗi JSON)"
            rules={[{ required: true, message: "Vui lòng nhập giá trị cấu hình" }]}
          >
            <Input.TextArea
              rows={5}
              placeholder='{"alphaWaitWeight": 0.7, "betaDistanceWeight": 0.3}'
            />
          </Form.Item>

          <Form.Item name="description" label="Mô tả nghiệp vụ">
            <Input.TextArea
              rows={2}
              placeholder="Ý nghĩa hoặc tài liệu tham khảo của tham số này"
            />
          </Form.Item>

          <div className={styles.formActions}>
            <Button disabled={pending} onClick={() => setEditingConfig(null)}>
              Hủy
            </Button>
            <Button disabled={pending || configConflict} type="primary" htmlType="submit">
              Lưu cấu hình
            </Button>
          </div>
        </Form>
      </AdminFormModal>

      {/* CREATE / EDIT TRIAGE RULE MODAL */}
      <AdminFormModal
        pending={pending}
        isPending={isPending}
        centered
        className={styles.dialog}
        width={760}
        title={
          editingRule ? `Sửa Quy Tắc: ${editingRule.symptomCode}` : "Thêm Quy Tắc Sàng Lọc Mới"
        }
        open={ruleModalOpen}
        onCancel={() => {
          setRuleModalOpen(false);
          setEditingRule(null);
        }}
        footer={null}
        destroyOnHidden
      >
        <Form
          key={editingRule?.id || "new-rule"}
          preserve={false}
          initialValues={
            editingRule
              ? {
                  symptomName: vietnameseSymptomName(editingRule.symptomName),
                  targetDepartmentId: editingRule.targetDepartmentId,
                  isRedFlag: editingRule.isRedFlag,
                  priorityWeight: editingRule.priorityWeight,
                }
              : { isRedFlag: false, priorityWeight: 1 }
          }
          layout="vertical"
          onFinish={(vals) => void handleSaveTriageRule(vals)}
        >
          {!editingRule && (
            <Form.Item
              name="symptomCode"
              label="Mã triệu chứng (duy nhất)"
              rules={[{ required: true, message: "Vui lòng nhập mã triệu chứng (vd: SYM_FEVER)" }]}
            >
              <Input placeholder="SYM_CHEST_PAIN" />
            </Form.Item>
          )}

          <Form.Item
            name="symptomName"
            label="Tên triệu chứng lâm sàng"
            rules={[{ required: true, message: "Vui lòng nhập tên triệu chứng" }]}
          >
            <Input placeholder="Đau thắt ngực cấp tính" />
          </Form.Item>

          <Form.Item
            name="targetDepartmentId"
            label="Phòng khám chuyên khoa chỉ định"
            rules={[{ required: true, message: "Vui lòng chọn phòng khám" }]}
          >
            <Select
              placeholder="Chọn phòng khám"
              options={(departmentsState.data || []).map((d) => ({
                label: `${d.code} - ${d.name} (${roomTypeLabel(d.roomType)})`,
                value: d.id,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="isRedFlag"
            label="Phân loại cấp cứu STAT (Cờ đỏ)"
            valuePropName="checked"
          >
            <Switch checkedChildren="STAT Cấp cứu" unCheckedChildren="Khám thường" />
          </Form.Item>

          <Form.Item name="priorityWeight" label="Trọng số ưu tiên sàng lọc (1 - 10)">
            <InputNumber min={1} max={10} style={{ width: "100%" }} />
          </Form.Item>

          <div className={styles.formActions}>
            <Button
              disabled={pending}
              onClick={() => {
                setRuleModalOpen(false);
                setEditingRule(null);
              }}
            >
              Hủy
            </Button>
            <Button disabled={pending} type="primary" htmlType="submit">
              Lưu Quy Tắc
            </Button>
          </div>
        </Form>
      </AdminFormModal>
    </>
  );
}
