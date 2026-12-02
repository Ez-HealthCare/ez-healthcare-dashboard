"use client";
import { isLaboratoryRoom } from "@/lib/constants/room-types";

import { useEffect, useRef, useState } from "react";
import { Alert, Button, Checkbox, Empty, Form, Input, Modal, Select, Tag } from "antd";
import { useSearchParams } from "next/navigation";
import { StaffWorkspaceShell } from "@/components/layout/staff-workspace-shell";
import { ResultDetail } from "@/components/doctor/doctor-results";
import { clinicalActions, useClinicalData } from "@/hooks/use-clinical";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { labError } from "@/lib/lab-error";
import { formatDateTime } from "@/lib/display-format";
import type { LabResultInput, LabSubmitResponse, LabWorkItem } from "@/lib/types/lab";
import styles from "./lab-workspace.module.css";

type FormValues = {
  findings?: string;
  measurements?: Array<{ name: string; value: string; unit?: string; referenceRange?: string }>;
  isPanicValue?: boolean;
  panicAlertDetails?: string;
  imageUrls?: string;
};

export function LabWorkspace({ section }: { section: string }) {
  return (
    <StaffWorkspaceShell workspace="lab" section={section} stationLabel="Trạm cận lâm sàng">
      <LabPanel key={section} completed={section === "results"} />
    </StaffWorkspaceShell>
  );
}

function LabPanel({ completed }: { completed: boolean }) {
  const requestedVisit = useSearchParams().get("visitId");
  const [department, setDepartment] = useState<string>();
  const [search, setSearch] = useState("");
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
  const [selected, setSelected] = useState<LabWorkItem>();
  const [submitted, setSubmitted] = useState<LabSubmitResponse>();
  const [pending, setPending] = useState<LabResultInput>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const changes = useUnsavedChanges();
  const [form] = Form.useForm<FormValues>();
  const panic = Form.useWatch("isPanicValue", form);
  const current = worklist.data?.find((row) => row.stepId === selected?.stepId);
  const editable =
    !!selected && !completed && !submitted && !!current?.canSubmitResult && !worklist.error;
  const filtered = (worklist.data ?? []).filter(
    (row) =>
      `${row.patientName} ${row.visitId} ${row.hallTicketNumber} ${row.clinicTicketNumber} ${row.departmentCode}`
        .toLocaleLowerCase("vi-VN")
        .includes(search.toLocaleLowerCase("vi-VN")) &&
      (!requestedVisit || row.visitId === requestedVisit)
  );
  const select = (row: LabWorkItem) => {
    if (busy || !changes.confirmDiscard()) return;
    setSelected(row);
    setSubmitted(undefined);
    setPending(undefined);
    setError("");
    form.resetFields();
    form.setFieldsValue({ isPanicValue: false, measurements: [] });
  };
  const prepare = async () => {
    if (!editable || busy) return;
    try {
      const values = await form.validateFields();
      const measurements = values.measurements ?? [];
      const names = measurements.map((item) => item.name.trim().toLocaleLowerCase());
      if (new Set(names).size !== names.length) {
        setError("Tên chỉ số bị trùng. Mỗi chỉ số chỉ nhập một lần.");
        return;
      }
      if (!values.findings?.trim() && !measurements.length) {
        setError("Nhập ít nhất một chỉ số định lượng hoặc nội dung mô tả kết quả.");
        return;
      }
      const urls = (values.imageUrls ?? "")
        .split("\n")
        .map((value) => value.trim())
        .filter(Boolean);
      if (
        urls.some((value) => {
          try {
            return !["http:", "https:"].includes(new URL(value).protocol);
          } catch {
            return true;
          }
        })
      ) {
        setError("Liên kết hình ảnh phải là địa chỉ HTTP hoặc HTTPS hợp lệ, mỗi dòng một địa chỉ.");
        return;
      }
      setError("");
      setPending({
        findings: values.findings?.trim(),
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
        isPanicValue: !!values.isPanicValue,
        panicAlertDetails: values.isPanicValue ? values.panicAlertDetails?.trim() : undefined,
        dicomImageUrls: urls,
      });
    } catch {
      setError("Kiểm tra các trường được đánh dấu trước khi tiếp tục.");
    }
  };
  const submit = async () => {
    if (!selected || !pending || lock.current || !editable) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await clinicalActions.submitLabResult(selected.stepId, pending);
      setSubmitted(result);
      setPending(undefined);
      changes.markSaved();
      await refresh();
    } catch (failure) {
      setPending(undefined);
      setError(labError(failure));
      await refresh();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <section className={styles.workspace}>
      <header className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>Cận lâm sàng · Xét nghiệm & chẩn đoán hình ảnh</p>
          <h1>{completed ? "Kết quả đã trả" : "Bàn làm việc cận lâm sàng"}</h1>
          <p>
            {completed
              ? "Xem lại các bước đã hoàn tất; không sửa kết quả đã xác nhận."
              : "Đối chiếu đúng người bệnh, đúng chỉ định và bước tiên quyết trước khi trả kết quả."}
          </p>
        </div>
        <Button onClick={() => void refresh()}>Làm mới</Button>
      </header>
      {worklist.error && (
        <Alert
          showIcon
          type="warning"
          title="Danh sách chưa được cập nhật"
          description="Đang giữ dữ liệu lần tải trước. Chưa thể trả kết quả cho tới khi kết nối được xác nhận lại."
          action={<Button onClick={() => void refresh()}>Thử lại</Button>}
        />
      )}
      {stations.error && (
        <Alert
          showIcon
          type="warning"
          title="Chưa tải được danh mục trạm"
          action={<Button onClick={() => void stations.refresh()}>Thử lại</Button>}
        />
      )}
      {requestedVisit && (
        <Alert
          showIcon
          type="info"
          title="Đang lọc chỉ định của lượt khám từ thông báo"
          description={requestedVisit}
        />
      )}
      <div className={styles.filters}>
        <label>
          Trạm thực hiện
          <Select
            aria-label="Trạm thực hiện"
            allowClear
            value={department}
            loading={stations.loading}
            placeholder="Tất cả trạm"
            options={(stations.data ?? [])
              .filter((item) => isLaboratoryRoom(item.roomType))
              .map((item) => ({ value: item.code, label: `${item.code} · ${item.name}` }))}
            onChange={(value) => {
              if (changes.confirmDiscard()) {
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
            placeholder="Tên, mã lượt, số tiếp nhận hoặc số khám"
            allowClear
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <span className={styles.count}>{filtered.length} chỉ định</span>
      </div>
      <div className={styles.grid}>
        <section className={styles.card} aria-label="Danh sách chỉ định">
          <h2>{completed ? "Các bước đã hoàn tất" : "Chỉ định chờ kết quả"}</h2>
          {worklist.loading ? (
            <p role="status">Đang tải chỉ định…</p>
          ) : filtered.length ? (
            <div className={styles.list}>
              {filtered.map((row) => (
                <button
                  type="button"
                  key={row.stepId}
                  className={styles.item}
                  aria-pressed={selected?.stepId === row.stepId}
                  onClick={() => select(row)}
                >
                  <div>
                    <strong>{row.patientName || "Chưa có tên"}</strong>
                    <Tag color={completed ? "cyan" : row.canSubmitResult ? "green" : "gold"}>
                      {completed
                        ? "Đã trả kết quả"
                        : row.canSubmitResult
                          ? "Sẵn sàng nhập"
                          : "Chờ bước trước"}
                    </Tag>
                  </div>
                  <span>
                    {row.departmentCode} · {row.departmentName}
                  </span>
                  <small>
                    {row.clinicTicketNumber || row.hallTicketNumber} · Bước {row.sequenceOrder}
                  </small>
                </button>
              ))}
            </div>
          ) : (
            <Empty
              description={
                search || department || requestedVisit
                  ? "Không có chỉ định phù hợp bộ lọc"
                  : completed
                    ? "Chưa có kết quả đã trả"
                    : "Chưa có chỉ định chờ thực hiện"
              }
            />
          )}
          <p className={styles.hint}>
            {completed
              ? "Hiển thị tối đa 200 bước hoàn tất gần nhất."
              : "Danh sách cập nhật mỗi 10 giây. Phiếu đang nhập được giữ nguyên."}
          </p>
        </section>
        <section className={styles.card} aria-label="Chi tiết chỉ định">
          {!selected ? (
            <Empty description="Chọn một chỉ định ở danh sách để xem chi tiết" />
          ) : (
            <>
              <div className={styles.identity}>
                <div>
                  <span className={styles.eyebrow}>
                    {selected.departmentCode} · {selected.departmentName}
                  </span>
                  <h2>{selected.patientName}</h2>
                  <p>
                    Số khám: {selected.clinicTicketNumber || "Chưa có"} · Số tiếp nhận:{" "}
                    {selected.hallTicketNumber || "Chưa có"}
                  </p>
                </div>
                <Tag>Bước {selected.sequenceOrder}</Tag>
              </div>
              <details className={styles.identifiers}>
                <summary>Mã đối chiếu lượt & chỉ định</summary>
                <p>Mã lượt: {selected.visitId}</p>
                <p>Mã chỉ định: {selected.stepId}</p>
              </details>
              {(selected.workingDiagnosis || selected.doctorNotes) && (
                <div className={styles.note}>
                  <h3>Thông tin từ bác sĩ</h3>
                  {selected.workingDiagnosis && (
                    <p>Chẩn đoán làm việc: {selected.workingDiagnosis}</p>
                  )}
                  {selected.doctorNotes && <p>Hướng dẫn: {selected.doctorNotes}</p>}
                </div>
              )}
              {submitted && (
                <Alert
                  showIcon
                  type="success"
                  title="Đã xác nhận và trả kết quả"
                  description={
                    submitted.autoRecallTriggered
                      ? "Đã đủ kết quả CLS. Lượt khám được chuyển sang chờ khám lại; chưa có nghĩa bác sĩ đã bắt đầu khám."
                      : `Còn ${submitted.remainingDiagnosticSteps} bước CLS chưa hoàn tất.`
                  }
                />
              )}
              {error && (
                <Alert
                  showIcon
                  type="error"
                  title="Chưa thể hoàn tất thao tác"
                  description={error}
                />
              )}
              {completed || submitted ? (
                <ResultDetail key={selected.stepId} stepId={selected.stepId} />
              ) : (
                <>
                  {!editable && (
                    <Alert
                      showIcon
                      type="info"
                      title={
                        current
                          ? "Chưa được nhập kết quả cho bước này"
                          : "Chỉ định không còn trong danh sách chờ"
                      }
                      description={
                        current?.prerequisiteStepId
                          ? "Cần hoàn tất và lưu kết quả bước tiên quyết trước. Hãy tải lại danh sách sau khi bước trước đã xong."
                          : "Kiểm tra trạng thái hiện tại hoặc xem mục Kết quả đã trả. Không gửi lại khi chưa xác minh."
                      }
                    />
                  )}
                  <Form
                    form={form}
                    layout="vertical"
                    disabled={!editable || busy}
                    onValuesChange={() => changes.markDirty()}
                    initialValues={{ isPanicValue: false, measurements: [] }}
                    scrollToFirstError={{ focus: true }}
                  >
                    <h3>Chỉ số định lượng</h3>
                    <p className={styles.hint}>
                      Nhập theo chỉ định và biểu mẫu của trạm. Có thể bỏ qua bảng nếu chỉ có kết quả
                      mô tả.
                    </p>
                    <Form.List name="measurements">
                      {(fields, { add, remove }) => (
                        <>
                          {fields.map((field) => (
                            <div className={styles.measurement} key={field.key}>
                              <Form.Item
                                name={[field.name, "name"]}
                                label="Tên chỉ số"
                                rules={[
                                  { required: true, whitespace: true, message: "Nhập tên chỉ số" },
                                ]}
                              >
                                <Input maxLength={100} />
                              </Form.Item>
                              <Form.Item
                                name={[field.name, "value"]}
                                label="Giá trị"
                                rules={[
                                  { required: true, whitespace: true, message: "Nhập giá trị" },
                                ]}
                              >
                                <Input maxLength={200} />
                              </Form.Item>
                              <Form.Item name={[field.name, "unit"]} label="Đơn vị">
                                <Input maxLength={50} />
                              </Form.Item>
                              <Form.Item
                                name={[field.name, "referenceRange"]}
                                label="Khoảng tham chiếu"
                              >
                                <Input maxLength={100} />
                              </Form.Item>
                              <Button
                                aria-label={`Xóa chỉ số ${field.name + 1}`}
                                onClick={() => {
                                  remove(field.name);
                                  changes.markDirty();
                                }}
                              >
                                Xóa
                              </Button>
                            </div>
                          ))}
                          <Button
                            onClick={() => {
                              add();
                              changes.markDirty();
                            }}
                          >
                            Thêm chỉ số
                          </Button>
                        </>
                      )}
                    </Form.List>
                    <Form.Item name="findings" label="Mô tả / nhận xét kết quả">
                      <Input.TextArea rows={4} maxLength={10000} showCount />
                    </Form.Item>
                    <Form.Item name="isPanicValue" valuePropName="checked">
                      <Checkbox>Đánh dấu kết quả nguy cấp (panic value)</Checkbox>
                    </Form.Item>
                    {panic && (
                      <Form.Item
                        name="panicAlertDetails"
                        label="Chi tiết cảnh báo nguy cấp"
                        rules={[
                          { required: true, whitespace: true, message: "Nhập nội dung cảnh báo" },
                        ]}
                      >
                        <Input.TextArea rows={2} maxLength={2000} />
                      </Form.Item>
                    )}
                    <Form.Item
                      name="imageUrls"
                      label="Liên kết hình ảnh / PACS"
                      extra="Mỗi dòng một liên kết HTTP/HTTPS. Đây là liên kết tham chiếu, không phải tải tệp lên hệ thống."
                    >
                      <Input.TextArea rows={2} />
                    </Form.Item>
                    <div className={styles.actions}>
                      <Button
                        onClick={() => {
                          if (changes.confirmDiscard()) {
                            form.resetFields();
                            setError("");
                          }
                        }}
                      >
                        Xóa nội dung đang nhập
                      </Button>
                      <Button
                        type="primary"
                        disabled={!editable}
                        loading={busy}
                        onClick={() => void prepare()}
                      >
                        Kiểm tra & trả kết quả
                      </Button>
                    </div>
                  </Form>
                </>
              )}
              {selected.createdAt && (
                <p className={styles.hint}>Chỉ định lúc: {formatDateTime(selected.createdAt)}</p>
              )}
            </>
          )}
        </section>
      </div>
      <Modal
        title="Xác nhận trả kết quả cận lâm sàng"
        open={!!pending}
        okText="Xác nhận & trả kết quả"
        cancelText="Kiểm tra lại"
        confirmLoading={busy}
        onCancel={() => !busy && setPending(undefined)}
        onOk={() => void submit()}
        okButtonProps={{ disabled: !editable }}
      >
        <p>
          <strong>{selected?.patientName}</strong> · {selected?.departmentCode} · Bước{" "}
          {selected?.sequenceOrder}
        </p>
        <p>Số khám: {selected?.clinicTicketNumber || selected?.hallTicketNumber}</p>
        <p>
          Đối chiếu đúng người bệnh và nội dung kết quả. Sau khi xác nhận, giao diện chỉ cho xem lại
          kết quả đã trả.
        </p>
        {pending?.isPanicValue && (
          <Alert
            showIcon
            type="warning"
            title="Kết quả có đánh dấu nguy cấp"
            description={pending.panicAlertDetails}
          />
        )}
      </Modal>
    </section>
  );
}
