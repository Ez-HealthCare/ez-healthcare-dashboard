"use client";
import { useState } from "react";
import { App, Alert, Badge, Button, Form, Input, Popconfirm, Select, Table } from "antd";
import { adminActions, useAdminData, ADMIN_LIST_PAGINATION } from "@/hooks/use-admin";
import { useAdminMutation } from "@/hooks/use-admin-interaction";
import type { DiagnosticItem, DiagnosticInput } from "@/hooks/use-admin";
import { adminErrorText } from "@/lib/admin-error";
import { AdminFormModal } from "./admin-form-modal";
import styles from "./service-point-manager.module.css";

export function DiagnosticCatalog() {
  const { message } = App.useApp();
  const list = useAdminData(adminActions.getDiagnostics, 30000);
  const rooms = useAdminData(adminActions.getDepartments, 30000);
  const { guard, isPending, pending } = useAdminMutation();
  const [search, setSearch] = useState("");
  const [room, setRoom] = useState<string>();
  const [status, setStatus] = useState<string>();
  const [editing, setEditing] = useState<DiagnosticItem | "new">();
  const [error, setError] = useState("");
  const selected = editing === "new" ? undefined : editing;
  const fixed = !!selected && ["LAB_US_ABD", "LAB_URINE", "LAB_XR_CHEST"].includes(selected.code);
  const choices = (rooms.data ?? [])
    .filter((d) => d.roomType === "LABORATORY" && !d.archivedAt)
    .map((d) => ({ label: d.code + " · " + d.name, value: d.id, disabled: !d.isActive }));
  const open = (value: DiagnosticItem | "new") => {
    setError("");
    setEditing(value);
  };
  const save = guard(async (values: DiagnosticInput) => {
    setError("");
    try {
      const input = { name: values.name.trim(), departmentId: values.departmentId };
      if (selected)
        await adminActions.updateDiagnostic(selected.id, {
          ...input,
          isActive: selected.isActive,
          revision: selected.revision,
        });
      else await adminActions.addDiagnostic({ ...input, code: values.code.trim().toUpperCase() });
      setEditing(undefined);
      void message.success(selected ? "Đã cập nhật dịch vụ" : "Đã thêm dịch vụ");
      await list.refresh();
    } catch (e) {
      setError(adminErrorText(e));
      await list.refresh();
    }
  });
  const toggle = guard(async (row: DiagnosticItem) => {
    try {
      await adminActions.updateDiagnostic(row.id, {
        name: row.name,
        departmentId: row.departmentId,
        isActive: !row.isActive,
        revision: row.revision,
      });
      void message.success(row.isActive ? "Đã tạm dừng dịch vụ" : "Đã mở lại dịch vụ");
    } catch (e) {
      void message.error(adminErrorText(e));
    }
    await list.refresh();
  });
  const rows = (list.data ?? []).filter(
    (row) =>
      (!room || row.departmentId === room) &&
      (!status || row.isActive === (status === "active")) &&
      [row.name, row.code, row.department.code, row.department.name]
        .join(" ")
        .toLocaleLowerCase("vi")
        .includes(search.trim().toLocaleLowerCase("vi"))
  );
  return (
    <section className={styles.panel}>
      <div className={styles.heading}>
        <div>
          <h1>Dịch vụ cận lâm sàng</h1>
          <p>Quản lý dịch vụ bác sĩ có thể chỉ định và phòng thực hiện.</p>
        </div>
        <Button type="primary" disabled={pending} onClick={() => open("new")}>
          Thêm dịch vụ
        </Button>
      </div>
      {(list.error || rooms.error) && (
        <Alert
          type="error"
          title={list.error || rooms.error}
          action={
            <Button onClick={() => void Promise.all([list.refresh(), rooms.refresh()])}>
              Thử lại
            </Button>
          }
        />
      )}
      <div className={styles.filters}>
        <Input
          allowClear
          placeholder="Tìm dịch vụ, mã hoặc phòng"
          aria-label="Tìm dịch vụ"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select
          allowClear
          placeholder="Tất cả phòng"
          aria-label="Lọc phòng"
          value={room}
          onChange={setRoom}
          options={choices.map(({ label, value }) => ({ label, value }))}
        />
        <Select
          allowClear
          placeholder="Tất cả trạng thái"
          aria-label="Lọc trạng thái"
          value={status}
          onChange={setStatus}
          options={[
            { value: "active", label: "Hoạt động" },
            { value: "paused", label: "Tạm dừng" },
          ]}
        />
        <Button onClick={() => void Promise.all([list.refresh(), rooms.refresh()])}>Làm mới</Button>
      </div>
      <Table<DiagnosticItem>
        rowKey="id"
        dataSource={rows}
        loading={!list.data && list.loading}
        scroll={{ x: 930 }}
        pagination={ADMIN_LIST_PAGINATION}
        locale={{ emptyText: "Không có dịch vụ phù hợp" }}
        columns={[
          { title: "Mã dịch vụ", dataIndex: "code" },
          { title: "Tên dịch vụ", dataIndex: "name" },
          {
            title: "Phòng thực hiện",
            render: (_, r) => (
              <>
                {r.department.code} · {r.department.name}
                {(!r.department.isActive ||
                  r.department.archivedAt ||
                  r.department.roomType !== "LABORATORY") && <div>Phòng không khả dụng</div>}
              </>
            ),
          },
          {
            title: "Trạng thái",
            render: (_, r) => (
              <Badge
                status={r.isActive ? "success" : "default"}
                text={r.isActive ? "Hoạt động" : "Tạm dừng"}
              />
            ),
          },
          {
            title: "Thao tác",
            width: 210,
            render: (_, r) => (
              <div className={styles.actions}>
                <Button size="small" disabled={pending} onClick={() => open(r)}>
                  Sửa
                </Button>
                <Popconfirm
                  key={String(r.isActive)}
                  title={(r.isActive ? "Tạm dừng " : "Mở lại ") + r.name + "?"}
                  description={
                    r.isActive
                      ? "Chỉ định đã gửi vẫn được thực hiện."
                      : "Bác sĩ có thể chọn dịch vụ khi phòng hoạt động."
                  }
                  okText="Xác nhận"
                  cancelText="Quay lại"
                  onConfirm={() => toggle(r)}
                >
                  <Button size="small" disabled={pending}>
                    {r.isActive ? "Tạm dừng" : "Mở lại"}
                  </Button>
                </Popconfirm>
              </div>
            ),
          },
        ]}
      />
      {editing && (
        <AdminFormModal
          open
          title={selected ? "Sửa dịch vụ CLS" : "Thêm dịch vụ CLS"}
          pending={pending}
          isPending={isPending}
          onCancel={() => setEditing(undefined)}
          footer={null}
        >
          <Form<DiagnosticInput>
            layout="vertical"
            initialValues={selected ?? { code: "LAB_" }}
            onFinish={save}
          >
            <Form.Item
              label="Mã dịch vụ"
              name="code"
              normalize={(value: string) => value.toUpperCase()}
              rules={[
                {
                  required: true,
                  pattern: /^LAB_[A-Z0-9][A-Z0-9_]{0,59}$/,
                  message: "Nhập mã dạng LAB_CBC, dùng chữ không dấu, số hoặc dấu gạch dưới.",
                },
              ]}
            >
              <Input disabled={!!selected} maxLength={64} />
            </Form.Item>
            <Form.Item
              label="Tên dịch vụ"
              name="name"
              rules={[{ required: true, whitespace: true, message: "Nhập tên dịch vụ." }]}
            >
              <Input maxLength={255} />
            </Form.Item>
            <Form.Item
              label="Phòng thực hiện"
              name="departmentId"
              extra={fixed ? "Phòng cố định theo quy tắc phân luồng." : undefined}
              rules={[{ required: true, message: "Chọn phòng CLS." }]}
            >
              <Select
                disabled={fixed}
                showSearch
                optionFilterProp="label"
                options={choices}
                placeholder="Chọn phòng CLS"
              />
            </Form.Item>
            {error && <Alert type="error" showIcon title={error} />}
            <div className={styles.actions}>
              <Button onClick={() => setEditing(undefined)}>Quay lại</Button>
              <Button type="primary" htmlType="submit" loading={pending}>
                Lưu dịch vụ
              </Button>
            </div>
          </Form>
        </AdminFormModal>
      )}
    </section>
  );
}
