"use client";

import { Alert, Button, Skeleton } from "antd";
import { clinicalActions, useClinicalData } from "@/hooks/use-clinical";
import { formatDateTime } from "@/lib/display-format";
import type { VisitDossier } from "@/lib/types/doctor";
import styles from "./visit-record.module.css";

type Step = NonNullable<VisitDossier["steps"]>[number];
function text(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

export function patientResultSteps(steps: Step[] = []) {
  return steps.filter(
    (step) =>
      !step.isReExam &&
      !["CONSULTATION", "RECEPTION", "TRIAGE", "EMERGENCY"].includes(
        step.department?.roomType || ""
      )
  );
}

export function PatientClsResults({ steps }: { steps: Step[] }) {
  return (
    <section id="record-results" className={styles.resultSection} aria-label="Kết quả cận lâm sàng">
      <h2>Kết quả CLS</h2>
      {steps.map((step) =>
        step.status === "COMPLETED" ? (
          <SavedResult key={step.stepId} step={step} />
        ) : (
          <section key={step.stepId} className={styles.card}>
            <h3>{step.serviceName || step.department?.name || "Dịch vụ cận lâm sàng"}</h3>
            <p>
              {step.status === "SKIPPED"
                ? "Chỉ định đã được bỏ qua."
                : "Chưa có kết quả được trả. Hồ sơ sẽ cập nhật khi nơi thực hiện hoàn tất."}
            </p>
          </section>
        )
      )}
    </section>
  );
}

function SavedResult({ step }: { step: Step }) {
  const result = useClinicalData(() => clinicalActions.diagnosticResult(step.stepId), 15000);
  if (result.error)
    return (
      <Alert
        type="error"
        showIcon
        title={`Chưa tải được kết quả ${step.serviceName || step.department?.name || "CLS"}`}
        description="Vui lòng thử lại để xem kết quả đã lưu."
        action={<Button onClick={() => void result.refresh()}>Thử lại</Button>}
      />
    );
  if (!result.data) return <Skeleton active aria-label="Đang tải kết quả CLS" />;
  const data = result.data;
  const values = Object.entries(data.quantitativeValues || {}).map(([name, raw]) => {
    const item =
      raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : undefined;
    return {
      name,
      value: text(item && "value" in item ? item.value : raw),
      unit: text(item?.unit),
      reference: text(item?.referenceRange ?? item?.normalRange),
      flag: text(item?.flag),
    };
  });
  return (
    <section className={styles.card} aria-label={`Kết quả ${data.serviceName}`}>
      <h3>{data.serviceName}</h3>
      <p className={styles.muted}>
        Thời điểm trả kết quả:{" "}
        {data.approvedAt ? (
          <time dateTime={data.approvedAt}>{formatDateTime(data.approvedAt)}</time>
        ) : (
          "Chưa ghi nhận"
        )}
      </p>
      {data.technician?.name && (
        <p className={styles.muted}>Người thực hiện: {data.technician.name}</p>
      )}
      {data.isPanicValue && (
        <Alert
          type="error"
          showIcon
          title="Kết quả có cảnh báo giá trị nguy cấp"
          description={data.panicAlertDetails || "Vui lòng trao đổi với bác sĩ điều trị."}
        />
      )}
      {values.length ? (
        <div
          className={styles.resultTableViewport}
          tabIndex={0}
          role="region"
          aria-label={`Bảng chỉ số ${data.serviceName}`}
        >
          <table className={styles.resultTable}>
            <caption className={styles.resultCaption}>Các chỉ số xét nghiệm đã được trả</caption>
            <thead>
              <tr>
                <th scope="col">Chỉ số</th>
                <th scope="col">Kết quả</th>
                <th scope="col">Đơn vị</th>
                <th scope="col">Khoảng tham chiếu</th>
                <th scope="col">Ghi chú / Cờ</th>
              </tr>
            </thead>
            <tbody>
              {values.map((item) => (
                <tr key={item.name}>
                  <th scope="row">{item.name}</th>
                  <td>{item.value}</td>
                  <td>{item.unit}</td>
                  <td>{item.reference}</td>
                  <td>{item.flag}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>Kết quả này không kèm chỉ số định lượng.</p>
      )}
      <h4>Nhận xét</h4>
      <p className={styles.preformatted}>
        {data.findings || data.resultSummary || "Không có nhận xét kèm theo."}
      </p>
      {data.findings && data.resultSummary && data.resultSummary !== data.findings && (
        <p className={styles.preformatted}>{data.resultSummary}</p>
      )}
    </section>
  );
}
