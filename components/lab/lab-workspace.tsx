"use client";

import { useEffect, useRef, useState } from "react";
import {
  Alert,
  App,
  Button,
  Checkbox,
  Empty,
  Form,
  Input,
  Modal,
  Select,
  Skeleton,
  Tag,
} from "antd";
import { useSearchParams } from "next/navigation";
import { StaffWorkspaceShell } from "@/components/layout/staff-workspace-shell";
import { ResultDetail } from "@/components/doctor/doctor-results";
import { clinicalActions, useClinicalData } from "@/hooks/use-clinical";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { isLaboratoryRoom } from "@/lib/constants/room-types";
import { groupLabWorklist } from "@/lib/lab-worklist";
import { labError } from "@/lib/lab-error";
import { formatDateTime } from "@/lib/display-format";
import type { LabResultInput, LabSubmitResponse, LabWorkItem } from "@/lib/types/lab";
import { LabResultPreview } from "./lab-result-preview";
import styles from "./lab-workspace.module.css";

type FormValues = {
  findings?: string;
  measurements?: Array<{ name: string; value: string; unit?: string; referenceRange?: string }>;
  isPanicValue?: boolean;
  panicAlertDetails?: string;
  imageUrls?: string;
};
type QueueFilter = "all" | "waiting" | "progress";

export function LabWorkspace({ section }: { section: string }) {
  return (
    <StaffWorkspaceShell workspace="lab" section={section} stationLabel="Xét nghiệm">
      <LabPanel key={section} completed={section === "results"} />
    </StaffWorkspaceShell>
  );
}

function LabPanel({ completed }: { completed: boolean }) {
  const params = useSearchParams();
  const requestedVisit = params.get("visitId");
  const [department, setDepartment] = useState<string | undefined>(
    params.get("department") || undefined
  );
  const [search, setSearch] = useState(params.get("q") || "");
  const [stage, setStage] = useState<QueueFilter>(() =>
    ["waiting", "progress"].includes(params.get("stage") || "")
      ? (params.get("stage") as QueueFilter)
      : "all"
  );
  const [selected, setSelected] = useState<LabWorkItem>();
  const [submitted, setSubmitted] = useState<LabSubmitResponse>();
  const [busy, setBusy] = useState(false);
  const details = useRef<HTMLElement>(null);
  const changes = useUnsavedChanges();
  const worklist = useClinicalData(
    () => clinicalActions.labWorklist(department, completed),
    10_000,
    true
  );
  const stations = useClinicalData(clinicalActions.departments, 60_000);
  const { refresh } = worklist;
  useEffect(() => {
    void refresh();
  }, [department, completed, refresh]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const url = new URL(window.location.href);
      for (const [key, value] of [
        ["department", department],
        ["q", search],
        ["stage", stage === "all" ? "" : stage],
      ]) {
        if (value) url.searchParams.set(key!, value);
        else url.searchParams.delete(key!);
      }
      window.history.replaceState(window.history.state, "", url.pathname + url.search);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [department, search, stage]);
  const current = worklist.data?.find((row) => row.stepId === selected?.stepId);
  const row = current ?? selected;
  const filtered = (worklist.data ?? []).filter((item) => {
    const haystack =
      `${item.patientName} ${item.visitId} ${item.hallTicketNumber} ${item.clinicTicketNumber} ${item.departmentCode} ${item.departmentName} ${item.serviceName ?? ""} ${item.serviceCode ?? ""}`.toLocaleLowerCase(
        "vi-VN"
      );
    return (
      haystack.includes(search.trim().toLocaleLowerCase("vi-VN")) &&
      (!requestedVisit || item.visitId === requestedVisit) &&
      (completed ||
        stage === "all" ||
        (stage === "progress" ? item.status === "IN_PROGRESS" : item.status !== "IN_PROGRESS"))
    );
  });
  const groups = groupLabWorklist(filtered);
  const choose = (item?: LabWorkItem) => {
    if (busy || !changes.confirmDiscard()) return;
    changes.markSaved();
    setSelected(item);
    setSubmitted(undefined);
    if (item)
      window.requestAnimationFrame(() =>
        details.current?.querySelector<HTMLElement>("h2")?.focus()
      );
  };
  const stateLabel = (item: LabWorkItem) =>
    completed
      ? "Đã trả"
      : item.status === "IN_PROGRESS"
        ? "Đang thực hiện"
        : item.prerequisiteStepId && item.prerequisiteStatus !== "COMPLETED"
          ? "Chờ bước trước"
          : "Chờ thực hiện";
  return (
    <section className={`${styles.workspace} ${selected ? styles.hasSelection : ""}`}>
      <header className={styles.heading}>
        <div>
          <h1>{completed ? "Kết quả xét nghiệm" : "Bàn làm việc xét nghiệm"}</h1>
          <p>
            {completed
              ? "Tra cứu kết quả đã xác nhận; giữ nguyên nội dung đã trả."
              : "Đối chiếu chỉ định, bắt đầu thực hiện và trả kết quả cho bác sĩ."}
          </p>
        </div>
        <Button
          loading={worklist.loading && !!worklist.data}
          disabled={busy}
          onClick={() => void refresh()}
        >
          Làm mới
        </Button>
      </header>
      {worklist.error && (
        <Alert
          showIcon
          type="warning"
          title="Chưa kết nối được danh sách mới"
          description="Đang giữ dữ liệu lần tải trước. Hãy kết nối lại trước khi bắt đầu hoặc trả kết quả."
          action={
            <Button disabled={busy} onClick={() => void refresh()}>
              Thử lại
            </Button>
          }
        />
      )}
      {stations.error && (
        <Alert
          showIcon
          type="warning"
          title="Chưa tải được danh mục phòng"
          action={<Button onClick={() => void stations.refresh()}>Thử lại</Button>}
        />
      )}
      {requestedVisit && (
        <p className={styles.meta}>Đang xem các chỉ định của một lượt khám từ thông báo.</p>
      )}
      <div className={styles.filters}>
        <label>
          Phòng thực hiện
          <Select
            aria-label="Phòng thực hiện"
            allowClear
            value={department}
            disabled={busy}
            loading={stations.loading}
            placeholder="Tất cả phòng xét nghiệm"
            options={(stations.data ?? [])
              .filter((item) => isLaboratoryRoom(item.roomType))
              .map((item) => ({ value: item.code, label: `${item.code} · ${item.name}` }))}
            onChange={(value) => {
              if (changes.confirmDiscard()) {
                changes.markSaved();
                setDepartment(value);
                setSelected(undefined);
                setSubmitted(undefined);
              }
            }}
          />
        </label>
        <label>
          Tìm chỉ định
          <Input.Search
            aria-label="Tìm chỉ định"
            placeholder="Tên, số tiếp nhận hoặc mã lượt"
            allowClear
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        {!completed && (
          <label>
            Trạng thái
            <Select
              aria-label="Trạng thái chỉ định"
              value={stage}
              onChange={setStage}
              options={[
                { value: "all", label: "Tất cả" },
                { value: "waiting", label: "Chờ thực hiện" },
                { value: "progress", label: "Đang thực hiện" },
              ]}
            />
          </label>
        )}
      </div>
      <div className={styles.grid}>
        <section className={styles.worklist} aria-label="Danh sách chỉ định">
          <div className={styles.listHeading}>
            <h2>{completed ? "Kết quả đã trả" : "Danh sách chỉ định"}</h2>
            <span className={styles.count}>
              {groups.length} lượt · {filtered.length} chỉ định
            </span>
          </div>
          {worklist.loading && !worklist.data ? (
            <Skeleton active paragraph={{ rows: 6 }} />
          ) : filtered.length ? (
            <div className={styles.list}>
              {groups.map((group) => (
                <article key={group.visitId} className={styles.patientGroup}>
                  <div className={styles.itemTop}>
                    <strong>{group.patient.patientName || "Chưa có tên"}</strong>
                    {group.priority && (
                      <Tag color="gold">
                        Ưu tiên
                        {group.patient.priorityReason ? ` · ${group.patient.priorityReason}` : ""}
                      </Tag>
                    )}
                  </div>
                  <small>
                    Tiếp nhận {group.patient.hallTicketNumber || "—"} · {group.steps.length} chỉ
                    định
                  </small>
                  {group.steps.map((item) => (
                    <button
                      type="button"
                      key={item.stepId}
                      className={styles.serviceRow}
                      aria-pressed={selected?.stepId === item.stepId}
                      disabled={busy}
                      onClick={() => choose(item)}
                    >
                      <span>
                        {item.sequenceOrder}. {item.departmentCode} ·{" "}
                        {item.serviceName || item.departmentName}
                      </span>
                      <Tag
                        color={
                          item.status === "IN_PROGRESS" ? "cyan" : completed ? "green" : undefined
                        }
                      >
                        {stateLabel(item)}
                      </Tag>
                    </button>
                  ))}
                </article>
              ))}
            </div>
          ) : (
            <Empty
              description={
                search || department || stage !== "all"
                  ? "Không có chỉ định phù hợp bộ lọc"
                  : completed
                    ? "Chưa có kết quả đã trả"
                    : "Chưa có chỉ định chờ thực hiện"
              }
            >
              {(search || department || stage !== "all") && (
                <Button
                  onClick={() => {
                    if (changes.confirmDiscard()) {
                      changes.markSaved();
                      setSearch("");
                      setDepartment(undefined);
                      setStage("all");
                      setSelected(undefined);
                    }
                  }}
                >
                  Xóa bộ lọc
                </Button>
              )}
            </Empty>
          )}
          <p className={styles.hint}>
            {completed
              ? "Tối đa 200 bước hoàn tất gần nhất; chưa phải toàn bộ lịch sử."
              : "Tự cập nhật mỗi 10 giây; nội dung đang nhập được giữ trong phiên."}
          </p>
        </section>
        <section ref={details} className={styles.detail} aria-label="Chi tiết chỉ định">
          {!row ? (
            <Empty description="Chọn một chỉ định để đối chiếu và thực hiện" />
          ) : (
            <>
              <Button className={styles.mobileBack} disabled={busy} onClick={() => choose()}>
                Quay lại danh sách
              </Button>
              <header className={styles.identity}>
                <div>
                  <h2 tabIndex={-1}>{row.patientName || "Chưa có tên"}</h2>
                  <p>
                    Tiếp nhận <strong>{row.hallTicketNumber || "—"}</strong>
                    <span>
                      Số khám <strong>{row.clinicTicketNumber || "—"}</strong>
                    </span>
                  </p>
                </div>
                <Tag
                  color={
                    submitted || completed
                      ? "green"
                      : row.status === "IN_PROGRESS"
                        ? "cyan"
                        : "default"
                  }
                >
                  {submitted ? "Đã trả kết quả" : stateLabel(row)}
                </Tag>
              </header>
              <div className={styles.orderInfo}>
                <h3>{row.serviceName || "Chỉ định từ bác sĩ"}</h3>
                <dl>
                  <div>
                    <dt>Phòng thực hiện</dt>
                    <dd>
                      {row.departmentCode} · {row.departmentName}
                    </dd>
                  </div>
                  {row.workingDiagnosis && (
                    <div>
                      <dt>Chẩn đoán làm việc</dt>
                      <dd>{row.workingDiagnosis}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Hướng dẫn thực hiện</dt>
                    <dd>{row.doctorNotes || "Chưa có ghi chú bổ sung từ bác sĩ."}</dd>
                  </div>
                </dl>
              </div>
              <details className={styles.identifiers}>
                <summary>Mã đối chiếu và thời gian</summary>
                <dl>
                  <div>
                    <dt>Mã lượt</dt>
                    <dd>{row.visitId}</dd>
                  </div>
                  <div>
                    <dt>Mã bước</dt>
                    <dd>{row.stepId}</dd>
                  </div>
                  <div>
                    <dt>Chỉ định lúc</dt>
                    <dd>{row.createdAt ? formatDateTime(row.createdAt) : "Chưa có"}</dd>
                  </div>
                </dl>
              </details>
              {row.startedAt && (
                <p className={styles.execution}>
                  Thực hiện: <strong>{row.startedBy?.name || "Kỹ thuật viên"}</strong> · Bắt đầu{" "}
                  {formatDateTime(row.startedAt)}
                </p>
              )}
              {submitted && (
                <Alert
                  showIcon
                  type="success"
                  title={
                    submitted.replayed
                      ? "Đã đối chiếu kết quả lưu trước đó"
                      : "Đã xác nhận và trả kết quả"
                  }
                  description={
                    submitted.recovered
                      ? "Đã tìm thấy kết quả đã lưu. Xem lại nội dung và trạng thái bàn giao trên lượt khám."
                      : submitted.autoRecallTriggered
                        ? "Đã đủ kết quả. Lượt khám chuyển sang chờ khám lại; bác sĩ chưa bắt đầu khám."
                        : `Còn ${submitted.remainingDiagnosticSteps} bước xét nghiệm chưa hoàn tất.`
                  }
                />
              )}
              {completed || submitted ? (
                <div className={styles.result}>
                  <ResultDetail key={row.stepId} stepId={row.stepId} />
                </div>
              ) : (
                <LabEditor
                  key={row.stepId}
                  row={row}
                  available={!!current && !worklist.error}
                  onDirty={changes.markDirty}
                  confirmDiscard={changes.confirmDiscard}
                  onSaved={changes.markSaved}
                  onBusyChange={setBusy}
                  refresh={refresh}
                  onSubmitted={setSubmitted}
                />
              )}
            </>
          )}
        </section>
      </div>
    </section>
  );
}

function LabEditor({
  row,
  available,
  onDirty,
  confirmDiscard,
  onSaved,
  onBusyChange,
  refresh,
  onSubmitted,
}: {
  row: LabWorkItem;
  available: boolean;
  onDirty: () => void;
  confirmDiscard: () => boolean;
  onSaved: () => void;
  onBusyChange: (busy: boolean) => void;
  refresh: () => Promise<void>;
  onSubmitted: (value: LabSubmitResponse) => void;
}) {
  const { message } = App.useApp();
  const [form] = Form.useForm<FormValues>();
  const panic = Form.useWatch("isPanicValue", form);
  const [pending, setPending] = useState<LabResultInput>();
  const [operation, setOperation] = useState<"start" | "submit">();
  const [error, setError] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const lock = useRef(false);
  const editable = available && row.canSubmitResult;
  const execute = async (kind: "start" | "submit") => {
    if (lock.current || !available || (kind === "start" ? !row.canStart : !editable || !pending))
      return;
    lock.current = true;
    setOperation(kind);
    onBusyChange(true);
    setError("");
    try {
      if (kind === "start") {
        await clinicalActions.startLabExecution(row.stepId);
        void message.success("Đã bắt đầu thực hiện. Bạn có thể nhập kết quả.");
      } else {
        const result = await clinicalActions.submitLabResult(row.stepId, pending!);
        onSaved();
        setPending(undefined);
        setUncertain(false);
        onSubmitted(result);
        void message.success("Kết quả đã được lưu và bàn giao.");
      }
      await refresh();
    } catch (failure) {
      setPending(undefined);
      setError(labError(failure));
      if (kind === "submit") setUncertain(true);
      await refresh();
    } finally {
      lock.current = false;
      setOperation(undefined);
      onBusyChange(false);
    }
  };
  const checkSaved = async () => {
    if (lock.current) return;
    lock.current = true;
    setOperation("submit");
    onBusyChange(true);
    try {
      const result = await clinicalActions.diagnosticResult(row.stepId);
      if (result.approvedAt) {
        onSaved();
        setUncertain(false);
        setError("");
        onSubmitted({
          resultId: result.resultId,
          stepId: row.stepId,
          stepStatus: result.stepStatus || "COMPLETED",
          autoRecallTriggered: false,
          remainingDiagnosticSteps: 0,
          recovered: true,
        });
        await refresh();
      }
    } catch (failure) {
      setError(labError(failure));
    } finally {
      lock.current = false;
      setOperation(undefined);
      onBusyChange(false);
    }
  };
  const prepare = async () => {
    if (!editable || operation) return;
    try {
      const v = await form.validateFields();
      const measurements = v.measurements ?? [];
      const names = measurements.map((item) =>
        item.name.trim().normalize("NFKC").toLocaleLowerCase("vi-VN")
      );
      if (new Set(names).size !== names.length) {
        setError("Tên chỉ số bị trùng. Giữ mỗi chỉ số một dòng.");
        return;
      }
      if (!v.findings?.trim() && !measurements.length) {
        form.setFields([{ name: "findings", errors: ["Nhập nhận xét hoặc ít nhất một chỉ số."] }]);
        form.scrollToField("findings", { focus: true });
        return;
      }
      const urls = (v.imageUrls ?? "")
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      if (
        urls.length > 20 ||
        urls.some((url) => {
          try {
            return !["http:", "https:"].includes(new URL(url).protocol);
          } catch {
            return true;
          }
        })
      ) {
        form.setFields([
          { name: "imageUrls", errors: ["Tối đa 20 liên kết HTTP/HTTPS, mỗi dòng một địa chỉ."] },
        ]);
        form.scrollToField("imageUrls", { focus: true });
        return;
      }
      setError("");
      setPending({
        findings: v.findings?.trim(),
        quantitativeValues: Object.fromEntries(
          measurements.map((item) => [
            item.name.trim(),
            {
              value: item.value.trim(),
              unit: item.unit?.trim(),
              referenceRange: item.referenceRange?.trim(),
            },
          ])
        ),
        isPanicValue: !!v.isPanicValue,
        panicAlertDetails: v.isPanicValue ? v.panicAlertDetails?.trim() : undefined,
        dicomImageUrls: urls,
      });
    } catch {
      setError("Kiểm tra các trường được đánh dấu trước khi tiếp tục.");
    }
  };
  return (
    <>
      {!editable && (
        <div className={styles.startPanel}>
          <h3>{row.canStart ? "Sẵn sàng thực hiện" : "Chưa thể nhập kết quả"}</h3>
          <p>
            {!available
              ? "Chỉ định chưa được xác nhận lại từ hệ thống. Hãy tải lại danh sách."
              : row.blockedReason ||
                "Đối chiếu đúng người bệnh và chỉ định, sau đó bắt đầu để ghi nhận người và thời điểm thực hiện."}
          </p>
          {row.canStart && (
            <Button
              type="primary"
              disabled={!available}
              loading={operation === "start"}
              onClick={() => void execute("start")}
            >
              Bắt đầu thực hiện
            </Button>
          )}
        </div>
      )}
      <Form
        form={form}
        layout="vertical"
        disabled={!editable || !!operation}
        initialValues={{ isPanicValue: false, measurements: [] }}
        onValuesChange={() => {
          onDirty();
          form.setFields([
            { name: "findings", errors: [] },
            { name: "imageUrls", errors: [] },
          ]);
          setError("");
        }}
        scrollToFirstError={{ focus: true }}
      >
        <section className={styles.entrySection}>
          <h3>Kết quả xét nghiệm</h3>
          <p className={styles.hint}>
            Nhập chỉ số hoặc nhận xét theo chỉ định. Nội dung chưa xác nhận chỉ được giữ trong phiên
            này.
          </p>
          <Form.List name="measurements">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...rest }) => (
                  <div key={key} className={styles.measurement}>
                    <Form.Item
                      {...rest}
                      name={[name, "name"]}
                      label="Chỉ số"
                      rules={[{ required: true, whitespace: true, message: "Nhập tên chỉ số" }]}
                    >
                      <Input maxLength={100} />
                    </Form.Item>
                    <Form.Item
                      {...rest}
                      name={[name, "value"]}
                      label="Giá trị"
                      rules={[{ required: true, whitespace: true, message: "Nhập giá trị" }]}
                    >
                      <Input maxLength={500} />
                    </Form.Item>
                    <Form.Item {...rest} name={[name, "unit"]} label="Đơn vị">
                      <Input maxLength={64} />
                    </Form.Item>
                    <Form.Item {...rest} name={[name, "referenceRange"]} label="Khoảng tham chiếu">
                      <Input maxLength={255} />
                    </Form.Item>
                    <Button
                      disabled={!editable || !!operation}
                      aria-label={`Xóa chỉ số ${name + 1}`}
                      onClick={() => {
                        remove(name);
                        onDirty();
                      }}
                    >
                      Xóa
                    </Button>
                  </div>
                ))}
                <Button
                  disabled={!editable || !!operation || fields.length >= 100}
                  onClick={() => {
                    add();
                    onDirty();
                  }}
                >
                  Thêm chỉ số
                </Button>
              </>
            )}
          </Form.List>
          <Form.Item name="findings" label="Nhận xét kết quả">
            <Input.TextArea rows={4} maxLength={10000} showCount />
          </Form.Item>
          <Form.Item name="isPanicValue" valuePropName="checked">
            <Checkbox>Kết quả có cảnh báo nguy cấp</Checkbox>
          </Form.Item>
          {panic && (
            <Form.Item
              name="panicAlertDetails"
              label="Chi tiết cảnh báo nguy cấp"
              rules={[{ required: true, whitespace: true, message: "Nhập nội dung cảnh báo" }]}
            >
              <Input.TextArea rows={2} maxLength={2000} />
            </Form.Item>
          )}
          <details className={styles.optional}>
            <summary>Liên kết tham chiếu (tùy chọn)</summary>
            <Form.Item
              name="imageUrls"
              label="Liên kết hình ảnh hoặc tài liệu"
              extra="Mỗi dòng một địa chỉ HTTP/HTTPS. Đây là liên kết tham chiếu, không phải tải tệp lên."
            >
              <Input.TextArea rows={2} />
            </Form.Item>
          </details>
        </section>
      </Form>
      <footer className={styles.actionBar}>
        {error && (
          <Alert showIcon type="error" title="Chưa hoàn tất thao tác" description={error} />
        )}
        {uncertain && (
          <p className={styles.hint}>
            Nếu yêu cầu vừa gửi mất phản hồi, kiểm tra kết quả đã lưu trước khi gửi lại.
          </p>
        )}
        <div className={styles.actions}>
          {uncertain && (
            <Button
              loading={operation === "submit"}
              disabled={!!operation}
              onClick={() => void checkSaved()}
            >
              Kiểm tra kết quả đã lưu
            </Button>
          )}
          <Button
            disabled={!editable || !!operation}
            onClick={() => {
              if (confirmDiscard()) {
                form.resetFields();
                onSaved();
                setError("");
              }
            }}
          >
            Xóa nội dung nhập
          </Button>
          <Button type="primary" disabled={!editable || !!operation} onClick={() => void prepare()}>
            Kiểm tra kết quả
          </Button>
        </div>
      </footer>
      <Modal
        title="Kiểm tra và trả kết quả xét nghiệm"
        open={!!pending}
        width={720}
        okText="Xác nhận và trả kết quả"
        cancelText="Tiếp tục chỉnh sửa"
        confirmLoading={operation === "submit"}
        closable={!operation}
        keyboard={!operation}
        mask={{ closable: !operation }}
        onCancel={() => !operation && setPending(undefined)}
        onOk={() => void execute("submit")}
        okButtonProps={{ disabled: !editable }}
      >
        <p className={styles.reviewIdentity}>
          <strong>{row.patientName}</strong>
          <br />
          Tiếp nhận {row.hallTicketNumber} · {row.departmentCode} ·{" "}
          {row.serviceName && row.serviceName + " · "}Bước {row.sequenceOrder}
        </p>
        {pending && <LabResultPreview value={pending} />}
        <p className={styles.hint}>
          Kết quả đã xác nhận chỉ được xem lại. Đối chiếu nội dung trước khi trả cho bác sĩ.
        </p>
      </Modal>
    </>
  );
}
