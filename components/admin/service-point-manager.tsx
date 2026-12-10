"use client";
import { useRef, useState } from "react";
import {
  App,
  Alert,
  Button,
  DatePicker,
  Form,
  Input,
  Popconfirm,
  Select,
  Table,
  Badge,
  Tabs,
  Skeleton,
} from "antd";
import type { Dayjs } from "dayjs";
import { useAdminSessionState } from "@/hooks/use-admin-interaction";
import { AdminShiftGrid } from "./admin-shift-grid";
import { formatDate, formatDateTime } from "@/lib/display-format";
import { adminShiftPhase } from "@/lib/admin-schedule";
import { useAdminData, adminActions } from "@/hooks/use-admin";
import { adminErrorText } from "@/lib/admin-error";
import { isPastAdminDate, isPastAdminShift } from "@/lib/admin-schedule";
import {
  servicePoints,
  type ServicePoint,
  type PointKind,
  type PointStatus,
  type PointClosureCheck,
} from "@/hooks/use-service-points";
import { AdminFormModal } from "./admin-form-modal";
import styles from "./service-point-manager.module.css";
const labels = { RECEPTION: "Quầy tiếp đón", TRIAGE: "Bàn sàng lọc" };
const statuses = { ACTIVE: "Hoạt động", PAUSED: "Tạm dừng", ARCHIVED: "Đã lưu trữ" };
interface PointValues {
  kind: PointKind;
  code: string;
  name: string;
  location?: string;
}
interface ShiftValues {
  pointId: string;
  nurseId: string;
  shiftDate: Dayjs;
  shiftType: string;
}
export function ServicePointManager({
  mode = "points",
  createOpen = false,
  onCreateClose,
}: {
  mode?: "points" | "nurse";
  createOpen?: boolean;
  onCreateClose?: () => void;
}) {
  const tab = mode;
  const { message } = App.useApp();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [kind, setKind] = useAdminSessionState<PointKind | "ALL">("points.kind", "ALL");
  const [view, setView] = useAdminSessionState<"managed" | "archived">("points.view", "managed");
  const archivedView = view === "archived";
  const [status, setStatus] = useAdminSessionState<PointStatus | "ALL">(
    "points.managed-status",
    "ALL"
  );
  const [search, setSearch] = useAdminSessionState("points.search", "");
  const [page, setPage] = useAdminSessionState("points.page:" + view, 1);
  const [closure, setClosure] = useState<{
    point: ServicePoint;
    archive: boolean;
    check?: PointClosureCheck;
    error?: string;
  } | null>(null);
  const [closureLoading, setClosureLoading] = useState(false);
  const openClosure = async (point: ServicePoint, archive = false, clearError = true) => {
    if (clearError) setError("");
    setClosure({ point, archive });
    setClosureLoading(true);
    try {
      setClosure({ point, archive, check: await servicePoints.closure(point.id) });
    } catch (e) {
      setClosure({ point, archive, error: adminErrorText(e) });
    } finally {
      setClosureLoading(false);
    }
  };
  const [pointOpen, setPointOpen] = useState(false);
  const [editing, setEditing] = useState<ServicePoint>();
  const setShiftOpen = (open: boolean) => {
    if (!open) onCreateClose?.();
  };
  const [editorSession, setEditorSession] = useState(0);
  const [shiftForm] = Form.useForm<ShiftValues>();
  const points = useAdminData(servicePoints.list, 30000);
  const shifts = useAdminData(
    () => (mode === "nurse" ? servicePoints.shifts() : Promise.resolve([])),
    30000,
    mode
  );
  const nurses = useAdminData(
    async () =>
      mode === "nurse"
        ? adminActions.getUsers({ role: "NURSE", isActive: true, limit: 100 })
        : null,
    60000,
    mode
  );
  const run = async (fn: () => Promise<unknown>, done?: () => void) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
      done?.();
      await Promise.all([points.refresh(), shifts.refresh()]);
      void message.success("Đã lưu thay đổi.");
    } catch (e) {
      setError(adminErrorText(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const filtered = (points.data ?? []).filter(
    (p) =>
      (kind === "ALL" || p.kind === kind) &&
      (archivedView
        ? p.status === "ARCHIVED"
        : p.status !== "ARCHIVED" && (status === "ALL" || p.status === status)) &&
      `${p.name} ${p.code} ${p.location}`
        .toLocaleLowerCase("vi")
        .includes(search.toLocaleLowerCase("vi"))
  );
  const open = (p?: ServicePoint) => {
    setEditorSession((value) => value + 1);
    setEditing(p);
    setError("");
    setPointOpen(true);
  };
  return (
    <section
      className={mode === "points" ? styles.panel : undefined}
      aria-label={mode === "points" ? "Danh mục điểm phục vụ" : "Lịch điều dưỡng"}
    >
      {mode === "points" && (
        <div className={styles.heading}>
          <div>
            <h1>Điểm phục vụ</h1>
            <p>
              {tab === "points"
                ? "Quản lý vị trí phục vụ; lịch phân công được quản lý riêng."
                : "Mỗi bàn và mỗi Điều dưỡng chỉ có một phân công trong cùng ca."}
            </p>
          </div>
          {!archivedView && (
            <Button type="primary" disabled={busy} onClick={() => open()}>
              Thêm điểm phục vụ
            </Button>
          )}
        </div>
      )}
      {(error || (tab === "points" ? points.error : nurses.error)) && (
        <Alert
          type="error"
          showIcon
          title="Chưa thực hiện được"
          description={error || points.error || shifts.error || nurses.error}
          action={
            <Button
              onClick={() => {
                void points.refresh();
                void shifts.refresh();
                void nurses.refresh();
              }}
            >
              Thử lại
            </Button>
          }
        />
      )}
      {tab === "points" ? (
        <>
          <Tabs
            aria-label="Trạng thái danh mục điểm"
            activeKey={view}
            onChange={(v) => {
              if (!busy) setView(v as "managed" | "archived");
            }}
            items={[
              { key: "managed", label: "Đang quản lý" },
              { key: "archived", label: "Đã lưu trữ" },
            ]}
          />
          <div className={styles.filters}>
            <Input
              aria-label="Tìm điểm phục vụ"
              placeholder="Tìm tên, mã hoặc vị trí"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <Select
              aria-label="Loại điểm"
              value={kind}
              onChange={(v) => {
                setKind(v);
                setPage(1);
              }}
              options={[
                { value: "ALL", label: "Tất cả loại" },
                { value: "RECEPTION", label: labels.RECEPTION },
                { value: "TRIAGE", label: labels.TRIAGE },
              ]}
            />
            {!archivedView && (
              <Select
                aria-label="Trạng thái điểm"
                value={status}
                onChange={(v) => {
                  setStatus(v);
                  setPage(1);
                }}
                options={[
                  { value: "ALL", label: "Tất cả trạng thái" },
                  ...Object.entries(statuses)
                    .filter(([value]) => value !== "ARCHIVED")
                    .map(([value, label]) => ({ value, label })),
                ]}
              />
            )}
          </div>
          <Table
            rowKey="id"
            loading={points.loading}
            dataSource={filtered}
            scroll={{ x: 1000 }}
            pagination={{
              current: Math.min(page, Math.max(1, Math.ceil(filtered.length / 10))),
              pageSize: 10,
              onChange: setPage,
              showSizeChanger: false,
            }}
            columns={[
              { title: "Loại", dataIndex: "kind", render: (k: PointKind) => labels[k] },
              { title: "Mã", dataIndex: "code" },
              { title: "Tên điểm", dataIndex: "name" },
              { title: "Vị trí", dataIndex: "location", render: (v) => v || "Chưa cập nhật" },
              {
                title: "Trạng thái",
                dataIndex: "status",
                render: (value: PointStatus) => (
                  <Badge
                    status={value === "ACTIVE" ? "success" : "default"}
                    text={statuses[value]}
                  />
                ),
              },
              ...(archivedView
                ? [
                    {
                      title: "Thời điểm lưu trữ",
                      dataIndex: "archivedAt",
                      width: 190,
                      render: (value?: string | null) =>
                        value ? formatDateTime(value) : "Chưa ghi nhận",
                    },
                  ]
                : []),
              {
                title: "Thao tác",
                width: archivedView ? 150 : 290,
                render: (_, point) =>
                  archivedView ? (
                    <Popconfirm
                      title={`Khôi phục ${point.name}?`}
                      description="Điểm sẽ trở về Tạm dừng. Cần mở lại và phân ca phù hợp trước khi nhận lượt mới."
                      okText="Xác nhận khôi phục"
                      cancelText="Giữ lưu trữ"
                      onConfirm={() =>
                        run(() => servicePoints.status(point.id, "PAUSED", "ARCHIVED"))
                      }
                    >
                      <Button size="small" disabled={busy}>
                        Khôi phục
                      </Button>
                    </Popconfirm>
                  ) : (
                    <div className={styles.rowActions}>
                      <Button
                        size="small"
                        disabled={busy || closureLoading}
                        onClick={() => open(point)}
                      >
                        Sửa
                      </Button>
                      {point.status === "ACTIVE" ? (
                        <Button
                          size="small"
                          disabled={busy || closureLoading}
                          onClick={() => void openClosure(point)}
                        >
                          Tạm dừng
                        </Button>
                      ) : (
                        <Popconfirm
                          title={`Mở lại ${point.name}?`}
                          description="Sau khi mở lại, cần phân ca phù hợp để vận hành."
                          okText="Mở lại"
                          cancelText="Giữ lại"
                          onConfirm={() =>
                            run(() => servicePoints.status(point.id, "ACTIVE", "PAUSED"))
                          }
                        >
                          <Button size="small" disabled={busy || closureLoading}>
                            Mở lại
                          </Button>
                        </Popconfirm>
                      )}
                      <Button
                        size="small"
                        danger
                        disabled={busy || closureLoading || point.status !== "PAUSED"}
                        onClick={() => void openClosure(point, true)}
                      >
                        Lưu trữ
                      </Button>
                    </div>
                  ),
              },
            ]}
          />
          <p className={styles.note}>
            Tạm dừng: ngừng vận hành nhưng vẫn trong danh sách quản lý. Chỉ lưu trữ sau khi tạm
            dừng; lịch sử được giữ nguyên.
          </p>
        </>
      ) : (
        <AdminShiftGrid
          contextKey="nurse"
          loading={shifts.loading}
          error={shifts.error || points.error}
          refresh={async () => {
            await Promise.all([shifts.refresh(), points.refresh()]);
          }}
          stations={(points.data ?? [])
            .filter((p) => p.kind === "TRIAGE")
            .map((p) => ({ id: p.id, label: p.name }))}
          shifts={(shifts.data ?? []).map((s) => ({
            id: s.id,
            date: s.shiftDate,
            type: s.shiftType,
            station: s.pointId,
            stationLabel: s.pointName,
            summary: s.nurseName,
            content: (
              <>
                <strong>{s.nurseName}</strong>
                <span>
                  {s.pointName}
                  {s.location ? ` · ${s.location}` : ""}
                </span>
                <span>
                  Ngày trực: {formatDate(s.shiftDate)} · {adminShiftPhase(s.shiftDate, s.shiftType)}
                </span>
                <span>
                  Nhận lượt mới: {s.acceptingCalls ? "Cho phép khi trong ca" : "Đã tạm dừng"}
                </span>
                {s.hasActivity ? (
                  <small>Ca đã phục vụ bệnh nhân — giữ lịch sử phân công.</small>
                ) : isPastAdminShift(s.shiftDate, s.shiftType) ? (
                  <small>Ca đã kết thúc — không thể hủy phân công.</small>
                ) : (
                  <Popconfirm
                    title="Hủy phân công bàn sàng lọc?"
                    description="Chỉ hủy khi ca chưa kết thúc và chưa phục vụ bệnh nhân."
                    okText="Hủy phân công"
                    cancelText="Giữ lại"
                    onConfirm={() => run(() => servicePoints.cancel(s.id))}
                  >
                    <Button danger disabled={busy}>
                      Hủy phân công
                    </Button>
                  </Popconfirm>
                )}
              </>
            ),
          }))}
        />
      )}
      <AdminFormModal
        title={closure ? `${closure.archive ? "Lưu trữ" : "Tạm dừng"} ${closure.point.name}` : ""}
        open={!!closure}
        pending={busy}
        isPending={() => lock.current}
        onCancel={() => {
          if (!busy && !closureLoading) {
            setClosure(null);
            setError("");
          }
        }}
        footer={null}
        destroyOnHidden
      >
        {error && (
          <Alert type="error" showIcon title="Chưa hoàn tất thao tác" description={error} />
        )}
        {closureLoading ? (
          <Skeleton active />
        ) : closure?.error ? (
          <Alert
            type="error"
            showIcon
            title="Chưa kiểm tra được điều kiện"
            description={closure.error}
            action={
              <Button
                disabled={busy}
                onClick={() => void openClosure(closure.point, closure.archive)}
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
                showIcon
                title={
                  closure.check.canPause
                    ? "Đủ điều kiện để xác nhận"
                    : "Chưa thể thay đổi trạng thái"
                }
                description={
                  closure.check.canPause ? (
                    closure.archive ? (
                      "Điểm sẽ ẩn khỏi danh mục vận hành. Toàn bộ lịch sử phân công và phục vụ được giữ nguyên."
                    ) : (
                      "Điểm sẽ ngừng nhận phân ca và lượt mới; vẫn nằm trong danh sách đang quản lý."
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
                  href={`/dashboard/admin/schedules?tab=${closure.point.kind === "TRIAGE" ? "nurse" : "reception"}&point=${encodeURIComponent(closure.point.kind === "TRIAGE" ? closure.point.id : closure.point.code)}&date=${closure.check.schedules[0].date}`}
                >
                  Kiểm tra lịch trực
                </Button>
              )}
              <p className={styles.confirmNote}>
                Hệ thống sẽ kiểm tra lại điều kiện khi bạn xác nhận.
              </p>
            </>
          )
        )}
        <div className={`${styles.actions} ${styles.confirmActions}`}>
          <Button
            disabled={busy || closureLoading}
            onClick={() => {
              setClosure(null);
              setError("");
            }}
          >
            Quay lại
          </Button>
          <Button
            type="primary"
            danger={closure?.archive}
            loading={busy}
            disabled={busy || closureLoading || !closure?.check?.canPause}
            onClick={() => {
              if (lock.current || !closure) return;
              const selection = closure;
              void run(
                async () => {
                  try {
                    await servicePoints.status(
                      selection.point.id,
                      selection.archive ? "ARCHIVED" : "PAUSED",
                      selection.point.status
                    );
                  } catch (e) {
                    await openClosure(selection.point, selection.archive, false);
                    throw e;
                  }
                },
                () => setClosure(null)
              );
            }}
          >
            {closure?.archive ? "Xác nhận lưu trữ" : "Xác nhận tạm dừng"}
          </Button>
        </div>
      </AdminFormModal>
      <AdminFormModal
        title={editing ? "Sửa điểm phục vụ" : "Thêm điểm phục vụ"}
        open={pointOpen}
        pending={busy}
        isPending={() => lock.current}
        onCancel={() => {
          setPointOpen(false);
          setError("");
        }}
        footer={null}
        destroyOnHidden
      >
        <Form<PointValues>
          key={`point-editor-${editorSession}`}
          clearOnDestroy
          initialValues={
            editing
              ? { name: editing.name, location: editing.location }
              : { kind: "RECEPTION", code: "", name: "", location: "" }
          }
          layout="vertical"
          onFinish={(v) =>
            run(
              () =>
                servicePoints.save(
                  {
                    kind: editing?.kind ?? v.kind,
                    code: editing?.code ?? v.code,
                    name: v.name,
                    location: v.location ?? "",
                  },
                  editing?.id
                ),
              () => setPointOpen(false)
            )
          }
        >
          {error && <Alert type="error" showIcon title={error} />}
          {editing ? (
            <>
              <Form.Item label="Loại điểm">
                <Input aria-label="Loại điểm" value={labels[editing.kind]} disabled />
              </Form.Item>
              <Form.Item
                label="Mã 01–99"
                extra="Loại và mã định danh được giữ cố định. Bạn có thể sửa tên và vị trí của điểm."
              >
                <Input aria-label="Mã 01–99" value={editing.code} disabled />
              </Form.Item>
            </>
          ) : (
            <>
              <Form.Item name="kind" label="Loại điểm" rules={[{ required: true }]}>
                <Select
                  options={Object.entries(labels).map(([value, label]) => ({ value, label }))}
                />
              </Form.Item>
              <Form.Item
                name="code"
                label="Mã 01–99"
                rules={[
                  { required: true },
                  { pattern: /^(0[1-9]|[1-9][0-9])$/, message: "Nhập 2 chữ số từ 01 đến 99." },
                ]}
              >
                <Input maxLength={2} />
              </Form.Item>
            </>
          )}
          <Form.Item
            name="name"
            label="Tên điểm phục vụ"
            rules={[{ required: true, whitespace: true }]}
          >
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item
            name="location"
            label="Vị trí / tầng"
            rules={[{ required: true, whitespace: true, message: "Vui lòng nhập vị trí / tầng." }]}
          >
            <Input maxLength={255} />
          </Form.Item>
          <div className={styles.actions}>
            <Button type="primary" htmlType="submit" loading={busy}>
              Lưu điểm phục vụ
            </Button>
          </div>
        </Form>
      </AdminFormModal>
      <AdminFormModal
        title="Phân ca bàn sàng lọc"
        open={createOpen}
        pending={busy}
        isPending={() => lock.current}
        onCancel={() => {
          setShiftOpen(false);
          setError("");
        }}
        footer={null}
        destroyOnHidden
      >
        <Form
          form={shiftForm}
          clearOnDestroy
          layout="vertical"
          initialValues={{ shiftType: "MORNING" }}
          onFinish={(v) =>
            run(
              () => servicePoints.assign({ ...v, shiftDate: v.shiftDate.format("YYYY-MM-DD") }),
              () => setShiftOpen(false)
            )
          }
        >
          {error && <Alert type="error" showIcon title={error} />}
          <Form.Item name="pointId" label="Bàn sàng lọc" rules={[{ required: true }]}>
            <Select
              showSearch
              optionFilterProp="label"
              options={(points.data ?? [])
                .filter((p) => p.kind === "TRIAGE" && p.status === "ACTIVE")
                .map((p) => ({ value: p.id, label: p.name }))}
            />
          </Form.Item>
          <Form.Item name="nurseId" label="Điều dưỡng" rules={[{ required: true }]}>
            <Select
              showSearch
              optionFilterProp="label"
              loading={nurses.loading}
              options={(nurses.data?.items ?? []).map((n) => ({ value: n.id, label: n.name }))}
            />
          </Form.Item>
          <Form.Item name="shiftDate" label="Ngày trực" rules={[{ required: true }]}>
            <DatePicker
              format="DD/MM/YYYY"
              className={styles.date}
              disabledDate={(date) => isPastAdminDate(date.format("YYYY-MM-DD"))}
            />
          </Form.Item>
          <Form.Item name="shiftType" label="Ca trực" rules={[{ required: true }]}>
            <Select
              options={[
                { value: "MORNING", label: "Sáng · 07:00–11:30" },
                { value: "AFTERNOON", label: "Chiều · 13:00–17:00" },
              ]}
            />
          </Form.Item>
          <div className={styles.actions}>
            <Button htmlType="submit" type="primary" loading={busy}>
              Xác nhận phân ca
            </Button>
          </div>
        </Form>
      </AdminFormModal>
    </section>
  );
}
