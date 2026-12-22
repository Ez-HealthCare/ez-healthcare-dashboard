"use client";

import { useState } from "react";
import {
  Alert,
  App,
  Badge,
  Button,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Select,
  Skeleton,
  Table,
  Tabs,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { ROOM_TYPE_OPTIONS, roomTypeLabel } from "@/lib/constants/room-types";
import { adminErrorText } from "@/lib/admin-error";
import { filterDepartments } from "@/lib/admin-catalog";
import { useAdminMutation, useAdminSessionState } from "@/hooks/use-admin-interaction";
import { useAdminRouteTab } from "@/hooks/use-admin-route-tab";
import {
  ADMIN_LIST_PAGINATION,
  adminActions,
  useAdminData,
  type AdminDepartmentItem,
} from "@/hooks/use-admin";
import { DiagnosticCatalog } from "./diagnostic-catalog";
import { ServicePointManager } from "./service-point-manager";
import { AdminFormModal } from "./admin-form-modal";
import { AdminLoadError } from "./admin-load-error";
import { AdminPanelHeading } from "./admin-panel-heading";
import { SpecialtyField } from "./admin-shared";
import styles from "./admin-workspace.module.css";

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

export function AdminDepartmentsSection() {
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
  const visibleDepartments = filterDepartments(
    departments ?? [],
    roomSearch,
    roomTypeFilter,
    archivedView ? undefined : roomStatusFilter
  );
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
      setClosure({ room, archive, error: adminErrorText(error) });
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
      message.error(adminErrorText(error));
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
      message.error(adminErrorText(error));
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
      message.error(adminErrorText(error));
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
      message.error(adminErrorText(err));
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
