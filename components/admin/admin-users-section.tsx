"use client";

import { useState } from "react";
import {
  Alert,
  App,
  Badge,
  Button,
  Checkbox,
  Form,
  Input,
  Popconfirm,
  Radio,
  Select,
  Switch,
  Table,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { adminErrorText } from "@/lib/admin-error";
import { useAdminMutation, useAdminSessionState } from "@/hooks/use-admin-interaction";
import { useIdentity } from "@/hooks/use-auth-session";
import {
  ADMIN_LIST_PAGINATION,
  adminActions,
  useAdminData,
  type AdminUserItem,
  type StaffProfileInput,
} from "@/hooks/use-admin";
import { AdminFormModal } from "./admin-form-modal";
import { AdminLoadError } from "./admin-load-error";
import { ROLE_COLORS } from "./admin-roles";
import { ROLE_LABELS, SpecialtyField } from "./admin-shared";
import styles from "./admin-workspace.module.css";

type CreateStaffFormValues = Parameters<typeof adminActions.createStaffUser>[0];

interface RoleChangeFormValues {
  specialtyId?: string;
  role: string;
  roleChangeReason: string;
  confirmAdminGrant?: boolean;
  handoverConfirmed: boolean;
}

export function AdminUsersSection() {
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
      message.error(adminErrorText(err));
    }
  });

  const handleUpdateStaff = guard(async (values: StaffProfileInput) => {
    if (!editingUser) return;
    try {
      const { role: _role, ...profile } = values;
      await adminActions.updateStaffUser(editingUser.id, profile);
      message.success("Cập nhật thông tin nhân viên thành công!");
      setEditingUser(null);
      void refresh();
    } catch (err: unknown) {
      const msg = adminErrorText(err);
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
      setRoleError(adminErrorText(error));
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
      const msg = adminErrorText(err);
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
      message.error(adminErrorText(err));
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
