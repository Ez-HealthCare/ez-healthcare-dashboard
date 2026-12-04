"use client";
import { vietnameseSymptomName } from "@/lib/symptom-labels";

import { KeywordReviewPanel } from "./keyword-review";
import { NurseSymptoms } from "./nurse-symptoms";
import type { TriageRecommendation } from "@/lib/types/clinical";
import { useSearchParams } from "next/navigation";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Form,
  Input,
  InputNumber,
  Modal,
  Radio,
  Select,
  Space,
  Table,
  Tag,
  message,
} from "antd";
import { DoctorWorkspace } from "@/components/doctor/doctor-workspace";
import { FAST_RED_FLAG_REASON, NURSE_CASES } from "@/lib/constants/nurse";
import { useReceptionLive } from "@/hooks/use-reception-live";
import { clinicalActions, useClinicalData } from "@/hooks/use-clinical";
import { clinicalErrorMessage } from "@/lib/clinical-error";
import { news2Preview } from "@/lib/news2-preview";
import type { IntakeInput, ReceptionVisit } from "@/lib/types/clinical";
import styles from "./staff-clinical-panel.module.css";
import nurseStyles from "./nurse-workspace.module.css";
import { NurseOverview, PatientIdentity, VitalSummary } from "./nurse-overview";

export function NursePanel({ section = "" }: { section?: string }) {
  const visitId = useSearchParams().get("visitId") || "";
  return <NursePanelContent key={section + visitId} section={section} requestedVisit={visitId} />;
}

function NursePanelContent({
  section,
  requestedVisit,
}: {
  section: string;
  requestedVisit: string;
}) {
  const queue = useClinicalData(clinicalActions.triageQueue);
  useReceptionLive(true, queue.refresh);
  const expired = useClinicalData(
    () =>
      clinicalActions.expiredReceptionQueue(
        new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Ho_Chi_Minh",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date())
      ),
    30_000
  );
  const departments = useClinicalData(clinicalActions.departments, 30_000);
  const [selectedSnapshot, setSelected] = useState<ReceptionVisit>();
  const selectedQueueRow = queue.data?.find((row) => row.visitId === selectedSnapshot?.visitId);
  const selectedUnavailable =
    !!selectedSnapshot && !queue.loading && !!queue.data && !selectedQueueRow;
  const selected = selectedSnapshot
    ? {
        ...selectedSnapshot,
        ...(selectedQueueRow
          ? {
              canStartTriage: selectedQueueRow.canStartTriage,
              triageArrival: selectedQueueRow.triageArrival,
              triageNeedsArrivalConfirmation: selectedQueueRow.triageNeedsArrivalConfirmation,
            }
          : {}),
      }
    : undefined;
  const [intakes, setIntakes] = useState<Record<string, IntakeInput>>({});
  const [completed, setCompleted] = useState<ReceptionVisit>();
  const [completedRoom, setCompletedRoom] = useState("");

  const [assigning, setAssigning] = useState<ReceptionVisit>();
  const [recommendation, setRecommendation] = useState<TriageRecommendation>();
  const [confirmedKeywordToken, setConfirmedKeywordToken] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewNeedsReload, setReviewNeedsReload] = useState(false);
  const assignmentRequest = useRef(0);
  const [overrideReason, setOverrideReason] = useState("");
  const [departmentCode, setDepartmentCode] = useState<string>();
  const [suggestedDepartmentCode, setSuggestedDepartmentCode] = useState<string>();
  const [suggestedDepartments, setSuggestedDepartments] = useState<
    Record<string, string | undefined>
  >({});
  const [reissuing, setReissuing] = useState<ReceptionVisit>();
  const [reissueReason, setReissueReason] = useState("");
  const changes = useUnsavedChanges();
  const lock = useRef(false);
  const [actionError, setActionError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<IntakeInput>();
  const values = Form.useWatch([], form);
  const preview = news2Preview(values || {});
  const reloadAssignment = async () => {
    if (!assigning || reviewLoading) return;
    const request = ++assignmentRequest.current;
    setReviewLoading(true);
    setConfirmedKeywordToken("");
    try {
      const result = await clinicalActions.visitRecommendation(assigning.visitId);
      if (request !== assignmentRequest.current) return;
      setRecommendation(result);
      setReviewNeedsReload(false);
      setSuggestedDepartmentCode(result.recommendedDepartment?.code);
      setActionError("");
    } catch (error) {
      if (request === assignmentRequest.current) {
        setRecommendation(undefined);
        setActionError(clinicalErrorMessage(error));
      }
    } finally {
      if (request === assignmentRequest.current) setReviewLoading(false);
    }
  };
  const assignmentBlocked = submitting
    ? "Đang xác nhận phân phòng…"
    : reviewLoading
      ? "Đang tải thông tin phân phòng…"
      : !assigning?.intakeCompleted
        ? "Cần hoàn tất sàng lọc trước khi phân phòng."
        : reviewNeedsReload
          ? "Tải lại đề xuất và đối chiếu trước khi thử lại."
          : !recommendation?.keywordReview
            ? "Chưa tải được đề xuất. Hãy thử tải lại."
            : !departmentCode
              ? "Chọn phòng tiếp nhận để tiếp tục."
              : !departments.data?.some(
                    (item) =>
                      item.code === departmentCode &&
                      item.roomType === "CONSULTATION" &&
                      item.isActive !== false
                  )
                ? "Phòng đã chọn không còn tiếp nhận. Hãy chọn phòng khác."
                : departmentCode !== suggestedDepartmentCode && !overrideReason.trim()
                  ? "Nhập lý do chọn khác gợi ý hoặc chọn thủ công."
                  : recommendation.keywordReview.required &&
                      confirmedKeywordToken !== recommendation.keywordReview.token
                    ? "Tích xác nhận đã đối chiếu để tiếp tục."
                    : "";
  const assignmentErrorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (assigning && actionError) assignmentErrorRef.current?.focus({ preventScroll: true });
  }, [assigning, actionError]);
  const [assignmentDirty, setAssignmentDirty] = useState(false);
  const assignmentKey = useRef<{ fingerprint: string; key: string } | null>(null);
  const [toast, context] = message.useMessage();
  const [sampleModal, sampleModalContext] = Modal.useModal();

  const act = async (
    action: () => Promise<unknown>,
    success: string | ((result: unknown) => string)
  ) => {
    if (lock.current) return false;
    lock.current = true;
    setActionError("");
    try {
      setSubmitting(true);
      const result = await action();
      toast.success(typeof success === "function" ? success(result) : success);
      await Promise.all([queue.refresh(), expired.refresh()]);
      return true;
    } catch (error) {
      setActionError(clinicalErrorMessage(error));
      return false;
    } finally {
      lock.current = false;
      setSubmitting(false);
    }
  };
  const linkedVisit = (queue.data || []).find((row) => row.visitId === requestedVisit);
  const openRequest = useRef(0);
  const openVisit = async (row: ReceptionVisit) => {
    if (row.intakeCompleted) return;
    const request = ++openRequest.current;
    try {
      const source = await clinicalActions.visitSymptoms(row.visitId);
      if (request !== openRequest.current) return;
      row = { ...row, ...source };
    } catch (error) {
      setActionError(clinicalErrorMessage(error));
      return;
    }
    setSelected(row);
    setRecommendation(undefined);
    setSuggestedDepartmentCode(suggestedDepartments[row.visitId]);
    form.resetFields();
    form.setFieldsValue(
      intakes[row.visitId] || {
        ...row.vital,
        chiefComplaint:
          row.nurseDeclaration?.chiefComplaint ||
          row.patientDeclaration?.chiefComplaint ||
          row.chiefComplaint,
        symptomCodes:
          row.nurseDeclaration?.symptomCodes ?? row.patientDeclaration?.symptomCodes ?? [],
        noCurrentSymptoms:
          row.nurseDeclaration?.noCurrentSymptoms ??
          row.patientDeclaration?.noCurrentSymptoms ??
          false,
        symptomOnset:
          row.nurseDeclaration?.symptomOnset ??
          row.patientDeclaration?.symptomOnset ??
          row.symptomOnset,
        symptomDuration:
          row.nurseDeclaration?.symptomDuration ??
          row.patientDeclaration?.symptomDuration ??
          row.symptomDuration,
        symptomSeverity:
          row.nurseDeclaration?.symptomSeverity ??
          row.patientDeclaration?.symptomSeverity ??
          row.symptomSeverity,
        patientNote: row.nurseDeclaration?.patientNote ?? row.patientDeclaration?.patientNote,
        allergies: row.patient.allergies,
        isPregnant: row.patient.isPregnant,
      }
    );
  };
  return (
    <>
      {context}
      {sampleModalContext}
      {requestedVisit && !queue.loading && !selected && (
        <Alert
          type="info"
          showIcon
          title={
            linkedVisit
              ? `Lượt từ thông báo: ${linkedVisit.patient.name} · ${linkedVisit.hallTicketNumber}`
              : "Lượt từ thông báo không còn trong hàng đợi sàng lọc"
          }
          description={
            linkedVisit
              ? "Kiểm tra định danh trước khi mở phiếu sàng lọc."
              : "Lượt có thể đã được bàn giao hoặc hoàn tất; hệ thống không tự mở người bệnh khác."
          }
          action={
            linkedVisit ? (
              <Button onClick={() => openVisit(linkedVisit)}>Mở phiếu sàng lọc liên quan</Button>
            ) : undefined
          }
        />
      )}
      {actionError && !assigning && (
        <Alert type="error" showIcon title="Chưa lưu được thao tác" description={actionError} />
      )}
      {changes.dirty && <p role="status">Phiếu sàng lọc có nội dung chưa lưu.</p>}
      {queue.error && (
        <Alert type="error" showIcon title="Không tải được hàng đợi" description={queue.error} />
      )}
      {!selected && !completed && (
        <NurseOverview
          section={section}
          rows={queue.data || []}
          loading={queue.loading}
          busy={submitting}
          intakes={intakes}
          onRefresh={() => {
            void queue.refresh();
            void expired.refresh();
          }}
          onOpen={openVisit}
          onAssign={async (row) => {
            const request = ++assignmentRequest.current;
            setConfirmedKeywordToken("");
            setReviewNeedsReload(false);
            try {
              const result = await clinicalActions.visitRecommendation(row.visitId);
              if (request !== assignmentRequest.current) return;
              setRecommendation(result);
              setSuggestedDepartmentCode(result.recommendedDepartment?.code);
              setDepartmentCode(
                departments.data?.find(
                  (item) =>
                    item.code === result.recommendedDepartment?.code &&
                    item.roomType === "CONSULTATION"
                )?.code
              );
              setOverrideReason("");
              setActionError("");
              setAssignmentDirty(false);
              setAssigning(row);
            } catch (error) {
              setActionError(clinicalErrorMessage(error));
            }
          }}
          onReissue={(row) => {
            setReissuing(row);
            setReissueReason("");
          }}
        />
      )}
      {!selected && completed && (
        <section className={nurseStyles.completion}>
          <div className={nurseStyles.breadcrumb}>
            Bàn làm việc sàng lọc › Phiếu sàng lọc › Đã hoàn tất
          </div>
          <div className={nurseStyles.pageHeading}>
            <div>
              <h1>Đã hoàn tất sàng lọc</h1>
              <p>Lượt khám đã được chuyển thành công đến phòng khám chuyên khoa.</p>
            </div>
          </div>
          <div className={nurseStyles.successBanner}>
            <span>✓</span>
            <div>
              <h2>Hoàn tất sàng lọc & Điều chuyển thành công</h2>
              <p>Dữ liệu đã được xác nhận bởi hệ thống.</p>
            </div>
          </div>
          <div className={nurseStyles.card}>
            <h2>Chỉ định điều chuyển tiếp theo</h2>
            <div className={nurseStyles.soft}>
              <h3>{completedRoom}</h3>
              <p>Số khám mới sẽ được hệ thống cập nhật trong hàng đợi và tài khoản bệnh nhân.</p>
            </div>
          </div>
          <div className={nurseStyles.card}>
            <PatientIdentity visit={completed} />
            <h2>Thông số sinh hiệu tiếp nhận</h2>
            <VitalSummary values={completed.vital ?? intakes[completed.visitId]} />
          </div>
          <div className={nurseStyles.actions}>
            <Button type="primary" onClick={() => setCompleted(undefined)}>
              Tiếp tục sàng lọc
            </Button>
            <Button onClick={() => setCompleted(undefined)}>Xem hàng đợi sàng lọc</Button>
          </div>
        </section>
      )}
      {!selected && !completed && (
        <section className={nurseStyles.expired}>
          <h3 style={{ marginTop: 24 }}>Lượt hết hạn</h3>
          <p>Danh sách lượt hết hiệu lực gần nhất; chỉ nhân viên được cấp lại.</p>
          <Table
            rowKey={(row) => `expired-${row.visitId}`}
            loading={expired.loading}
            dataSource={expired.data || []}
            pagination={false}
            columns={[
              {
                title: "Số cũ",
                render: (_, row) => row.clinicTicketNumber || row.hallTicketNumber,
              },
              { title: "Bệnh nhân", render: (_, row) => row.patient.name },
              { title: "Trạng thái", render: () => <Tag color="red">Hết hiệu lực</Tag> },
              {
                title: "Thao tác",
                render: (_, row) => (
                  <Button
                    danger
                    loading={submitting}
                    onClick={() => {
                      setReissuing(row);
                      setReissueReason("");
                    }}
                  >
                    Cấp lại
                  </Button>
                ),
              },
            ]}
          />
        </section>
      )}
      {selected && (
        <section className={nurseStyles.formPage}>
          <div className={nurseStyles.breadcrumb}>
            Bàn làm việc sàng lọc › Phiếu sàng lọc › Triệu chứng & sinh hiệu
          </div>
          <div className={nurseStyles.pageHeading}>
            <div>
              <h1>Phiếu sàng lọc</h1>
              <p>
                Đối chiếu thông tin và ghi nhận số đo trước khi chuyển bệnh nhân đến phòng khám.
              </p>
            </div>
            <Button
              disabled={submitting}
              onClick={() => {
                if (changes.confirmDiscard()) setSelected(undefined);
              }}
            >
              Quay lại hàng đợi
            </Button>
          </div>
          <div className={nurseStyles.card}>
            <PatientIdentity visit={selected} />
          </div>
          <div className={nurseStyles.stepTabs}>
            <span data-active="true" aria-current="step">
              1. Triệu chứng & sinh hiệu
            </span>
            <span>2. Xác nhận phân phòng</span>
          </div>
          <div className={nurseStyles.formColumns}>
            <div className={nurseStyles.card}>
              {!selected.intakeCompleted && !selected.triageStartedAt && selected.triageArrival && (
                <Alert
                  showIcon
                  type="info"
                  title={
                    selected.triageNeedsArrivalConfirmation ||
                    selected.triageArrival === "travelling"
                      ? "Cần xác nhận có mặt tại bàn sàng lọc hôm nay"
                      : selected.canStartTriage
                        ? "Đã đến lượt sàng lọc"
                        : "Đang chờ lượt hoặc bàn sàng lọc trống"
                  }
                  description="Các ô nhập sẽ mở sau khi bắt đầu sàng lọc. Hàng đợi tự cập nhật; bạn cũng có thể kiểm tra lại."
                  action={
                    <Space wrap>
                      {(selected.triageNeedsArrivalConfirmation ||
                        selected.triageArrival === "travelling") && (
                        <Button
                          loading={submitting}
                          onClick={() =>
                            void act(
                              () => clinicalActions.confirmStageArrival(selected.visitId, "triage"),
                              "Đã xác nhận bệnh nhân có mặt hôm nay"
                            )
                          }
                        >
                          Xác nhận bệnh nhân có mặt hôm nay
                        </Button>
                      )}
                      <Button disabled={submitting} onClick={() => void queue.refresh()}>
                        Kiểm tra lại hàng đợi
                      </Button>
                    </Space>
                  }
                />
              )}
              {selectedUnavailable && (
                <Alert
                  showIcon
                  type="warning"
                  title="Lượt không còn trong hàng đợi hôm nay"
                  description="Ca có thể đã qua ngày hoặc được bàn giao. Xem Lịch sử sàng lọc để đối soát; không tiếp tục nhập trên phiếu này."
                />
              )}
              {!selectedUnavailable &&
                !selected.intakeCompleted &&
                (!selected.triageStartedAt || selected.intakeNeedsCompletion) &&
                (selected.canStartTriage ||
                  !selected.triageArrival ||
                  (selected.intakeNeedsCompletion && !!selected.triageStartedAt)) && (
                  <Button
                    loading={submitting}
                    onClick={async () => {
                      if (
                        await act(
                          () => clinicalActions.startTriage(selected.visitId),
                          "Đã bắt đầu sàng lọc"
                        )
                      ) {
                        const source = await clinicalActions.visitSymptoms(selected.visitId);
                        form.setFieldsValue({
                          ...source.patientDeclaration,
                          ...source.nurseDeclaration,
                        });
                        setSelected((current) =>
                          current?.visitId === selected.visitId
                            ? {
                                ...current,
                                ...source,
                                canStartTriage: false,
                                intakeNeedsCompletion: false,
                              }
                            : current
                        );
                      }
                    }}
                  >
                    Bắt đầu sàng lọc
                  </Button>
                )}
              <Form
                form={form}
                className={nurseStyles.intakeForm}
                layout="vertical"
                onValuesChange={(changed) => {
                  if (
                    ["chiefComplaint", "patientNote", "symptomCodes", "noCurrentSymptoms"].some(
                      (key) => key in changed
                    )
                  )
                    form.setFieldValue("freeTextSymptomsVerified", false);
                  changes.markDirty();
                  setRecommendation(undefined);
                  setSuggestedDepartmentCode(undefined);
                }}
                scrollToFirstError={{ focus: true }}
                initialValues={{ isRedFlag: false }}
                disabled={
                  submitting ||
                  selectedUnavailable ||
                  !selected.triageStartedAt ||
                  selected.intakeCompleted ||
                  selected.intakeNeedsCompletion
                }
                onFinish={async (values) => {
                  if (!selected || submitting) return;
                  let emergency = false;
                  let nextDepartment: string | undefined;
                  const saved = await act(async () => {
                    const result = await clinicalActions.intake(selected.visitId, {
                      ...values,
                      declarationRevision: selected.nurseDeclaration?.revision,
                      isRedFlag: !!values.isRedFlag,
                      redFlagReason: values.isRedFlag ? FAST_RED_FLAG_REASON : undefined,
                    });
                    emergency = result.status === "EMERGENCY_DISPATCHED";
                    if (!emergency) {
                      try {
                        const mapping = await clinicalActions.visitRecommendation(selected.visitId);
                        nextDepartment = mapping.recommendedDepartment?.code;
                        setRecommendation(mapping);
                        setSuggestedDepartmentCode(nextDepartment);
                      } catch {
                        setRecommendation(undefined);
                        setSuggestedDepartmentCode(undefined);
                        setActionError(
                          "Đã lưu sàng lọc nhưng chưa tải được gợi ý phân phòng. Có thể tải lại phiếu hoặc chọn thủ công kèm lý do."
                        );
                      }
                    }
                    setIntakes((previous) => ({ ...previous, [selected.visitId]: values }));
                    setSuggestedDepartments((previous) => ({
                      ...previous,
                      [selected.visitId]:
                        result.status === "EMERGENCY_DISPATCHED"
                          ? undefined
                          : suggestedDepartmentCode,
                    }));
                    if (result.status === "EMERGENCY_DISPATCHED") {
                      toast.warning(
                        "Đã chuyển cấp cứu STAT P.001. Không phân phòng khám thường.",
                        8
                      );
                    }
                  }, "Đã lưu thông tin bệnh.");
                  if (saved) {
                    changes.markSaved();
                    setSelected(undefined);
                    if (!emergency) {
                      setActionError("");
                      setConfirmedKeywordToken("");
                      setReviewNeedsReload(false);
                      setAssignmentDirty(false);
                      setAssigning({
                        ...selected,
                        vital: values,
                        intakeCompleted: true,
                        intakeNeedsCompletion: false,
                      });
                      setDepartmentCode(
                        departments.data?.find(
                          (item) => item.code === nextDepartment && item.roomType === "CONSULTATION"
                        )?.code
                      );
                      setOverrideReason("");
                    }
                  }
                }}
              >
                <NurseSymptoms
                  key={selected.visitId}
                  visit={selected}
                  form={form}
                  busy={submitting}
                  onSaved={(value) =>
                    setSelected((current) =>
                      current?.visitId === value.visitId ? { ...current, ...value } : current
                    )
                  }
                  onRecommendation={(value) => {
                    setRecommendation(value);
                    setSuggestedDepartmentCode(value.recommendedDepartment?.code);
                  }}
                />
                <Alert
                  type={recommendation?.status === "RECOMMENDED" ? "success" : "info"}
                  showIcon
                  title={
                    recommendation
                      ? recommendation.status === "INSUFFICIENT_DATA"
                        ? "Chưa đủ căn cứ gợi ý"
                        : recommendation.status === "REVIEW_REQUIRED"
                          ? "Cần Điều dưỡng xem xét"
                          : "Gợi ý từ triệu chứng đã xác minh"
                      : "Lưu bổ sung để cập nhật gợi ý phân phòng"
                  }
                  description={
                    <>
                      <p>{recommendation?.message}</p>
                      {recommendation?.evidence.map((item) => (
                        <p key={item.symptomCode}>
                          {vietnameseSymptomName(item.symptomName)} → {item.departmentCode}
                        </p>
                      ))}
                      <p>
                        {recommendation?.recommendedDepartment
                          ? recommendation.recommendedDepartment.code +
                            " · " +
                            recommendation.recommendedDepartment.name
                          : recommendation?.missingInformation.join(" ")}
                      </p>
                    </>
                  }
                />
                <details className={nurseStyles.samples}>
                  <summary id="nurse-cases-label">Ca mẫu kiểm thử · 4 bệnh / 3 chuyên khoa</summary>
                  <p>
                    Chỉ dùng trên hồ sơ giả lập. Mỗi ca điền triệu chứng và sinh hiệu mẫu; bạn cần
                    lưu bổ sung để cập nhật gợi ý. Tên ca không phải kết luận chẩn đoán.
                  </p>
                  <Space wrap role="group" aria-labelledby="nurse-cases-label">
                    {NURSE_CASES.map((sample) => (
                      <Button
                        key={sample.label}
                        size="small"
                        shape="round"
                        danger={sample.intake.isRedFlag}
                        onClick={() => {
                          sampleModal.confirm({
                            title: "Điền ca mẫu vào phiếu đang mở?",
                            content:
                              "Thao tác thay nội dung triệu chứng và sinh hiệu đang nhập bằng dữ liệu giả lập. Chưa ghi vào hồ sơ; bản tự khai của bệnh nhân được giữ nguyên.",
                            okText: "Điền ca mẫu",
                            cancelText: "Giữ phiếu hiện tại",
                            onOk: () => {
                              changes.markDirty();
                              form.setFieldsValue(sample.intake);
                              setSuggestedDepartmentCode(undefined);
                              setRecommendation(undefined);
                              setConfirmedKeywordToken("");
                            },
                          });
                        }}
                      >
                        {sample.label}
                      </Button>
                    ))}
                  </Space>
                  {suggestedDepartmentCode && !values?.isRedFlag && (
                    <p>
                      Gợi ý phòng khám chuyên khoa: <strong>{suggestedDepartmentCode}</strong>
                    </p>
                  )}
                </details>
                <div aria-live="polite" className={nurseStyles.clinicalPreview}>
                  <Tag
                    color={
                      preview.risk === "HIGH"
                        ? "red"
                        : preview.risk === "MEDIUM"
                          ? "orange"
                          : preview.risk === "LOW"
                            ? "green"
                            : "default"
                    }
                  >
                    Điểm sinh hiệu tham khảo (5 thông số): {preview.score ?? "chưa đủ dữ liệu"}
                    {preview.risk &&
                      ` · ${preview.risk === "HIGH" ? "Cảnh báo cao" : preview.risk === "MEDIUM" ? "Cần chú ý" : "Theo ngưỡng phần mềm"}`}
                  </Tag>
                  <p>
                    Đây là tổng điểm tham khảo từ nhịp thở, SpO₂, huyết áp tâm thu, mạch và nhiệt
                    độ; chưa phải NEWS2 đầy đủ.
                  </p>
                  <details>
                    <summary>NEWS2 là gì?</summary>
                    <p>
                      NEWS2 là thang cảnh báo sớm tình trạng người bệnh diễn biến nặng. Thang đầy đủ
                      còn đánh giá ý thức/lú lẫn mới xuất hiện và việc sử dụng oxy bổ sung. Điểm ở
                      đây chưa có hai dữ liệu đó, không thay thế đánh giá trực tiếp và không dùng để
                      chẩn đoán bệnh hoặc chọn chuyên khoa.
                    </p>
                    <a
                      href="https://www.rcp.ac.uk/resources/national-early-warning-score-news-2/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Tài liệu NEWS2 của Royal College of Physicians
                    </a>
                  </details>
                  <Form.Item name="isRedFlag" valuePropName="checked">
                    <Checkbox>Dấu hiệu F.A.S.T (Đột quỵ não cấp)</Checkbox>
                  </Form.Item>
                  {values?.isRedFlag && (
                    <Alert
                      type="error"
                      showIcon
                      role="alert"
                      title="Dấu hiệu F.A.S.T tích cực: Hệ thống sẽ chuyển ngay sang Cấp cứu STAT P.001 khi Lưu"
                    />
                  )}
                  {preview.risk === "HIGH" && (
                    <Alert
                      type="error"
                      showIcon
                      title="Nguy cơ cao — điều phối cấp cứu STAT P.001 khi lưu"
                    />
                  )}
                </div>
                <Form.Item name="chiefComplaint" label="Lý do khám" rules={[{ required: true }]}>
                  <Input.TextArea />
                </Form.Item>
                <div className={nurseStyles.vitalFields}>
                  <div className={nurseStyles.measurementCard}>
                    <h3>Huyết áp</h3>
                    <div className={nurseStyles.inputPair}>
                      <Form.Item
                        name="bloodPressureSystolic"
                        label="HA tâm thu"
                        rules={[{ required: true }, { type: "number", min: 40, max: 260 }]}
                      >
                        <InputNumber min={40} max={260} />
                      </Form.Item>
                      <Form.Item
                        name="bloodPressureDiastolic"
                        label="HA tâm trương"
                        rules={[{ required: true }, { type: "number", min: 30, max: 160 }]}
                      >
                        <InputNumber min={30} max={160} />
                      </Form.Item>
                    </div>
                    <small>mmHg</small>
                  </div>
                  <div className={nurseStyles.measurementCard}>
                    <Form.Item
                      name="heartRate"
                      label="Mạch"
                      rules={[{ required: true }, { type: "number", min: 30, max: 240 }]}
                    >
                      <InputNumber min={30} max={240} />
                    </Form.Item>
                    <small>lần/phút</small>
                  </div>
                  <div className={nurseStyles.measurementCard}>
                    <Form.Item
                      name="spo2"
                      label="SpO₂"
                      rules={[{ required: true }, { type: "number", min: 50, max: 100 }]}
                    >
                      <InputNumber min={50} max={100} />
                    </Form.Item>
                    <small>%</small>
                  </div>
                  <div className={nurseStyles.measurementCard}>
                    <Form.Item
                      name="temperature"
                      label="Nhiệt độ"
                      rules={[{ required: true }, { type: "number", min: 34, max: 43 }]}
                    >
                      <InputNumber min={34} max={43} step={0.1} />
                    </Form.Item>
                    <small>°C</small>
                  </div>
                  <div className={nurseStyles.measurementCard}>
                    <Form.Item
                      name="respiratoryRate"
                      label="Nhịp thở"
                      rules={[{ required: true }, { type: "number", min: 8, max: 60 }]}
                    >
                      <InputNumber min={8} max={60} />
                    </Form.Item>
                    <small>lần/phút</small>
                  </div>
                  <div className={nurseStyles.measurementCard}>
                    <h3>Thể trạng & BMI</h3>
                    <div className={nurseStyles.inputPair}>
                      <Form.Item
                        name="weightKg"
                        label="Cân nặng (kg)"
                        rules={[{ type: "number", min: 0.5, max: 500 }]}
                      >
                        <InputNumber min={0.5} max={500} step={0.1} />
                      </Form.Item>
                      <Form.Item
                        name="heightCm"
                        label="Chiều cao (cm)"
                        rules={[{ type: "number", min: 20, max: 280 }]}
                      >
                        <InputNumber min={20} max={280} />
                      </Form.Item>
                    </div>
                    <small>
                      {values?.heightCm && values?.weightKg
                        ? "BMI: " + (values.weightKg / (values.heightCm / 100) ** 2).toFixed(1)
                        : "Nhập chiều cao và cân nặng"}
                    </small>
                  </div>
                </div>
                <Form.Item name="patientNote" label="Thông tin bổ sung đã đối chiếu">
                  <Input.TextArea rows={2} maxLength={2000} />
                </Form.Item>
                <Form.Item name="symptomOnset" label="Thời điểm khởi phát">
                  <Input maxLength={100} placeholder="Ví dụ: sáng nay, lúc 7 giờ" />
                </Form.Item>
                <Form.Item name="symptomSeverity" label="Mức độ triệu chứng">
                  <Select
                    allowClear
                    options={[
                      { value: "Nhẹ", label: "Nhẹ" },
                      { value: "Vừa", label: "Vừa" },
                      { value: "Nặng", label: "Nặng" },
                    ]}
                  />
                </Form.Item>
                <Form.Item name="symptomDuration" label="Thời gian triệu chứng">
                  <Input />
                </Form.Item>
                <Form.Item
                  name="isPregnant"
                  label="Thai kỳ đã đối chiếu"
                  extra="Chỉ chọn Có khi hồ sơ giới tính Nữ đã được xác minh."
                >
                  <Radio.Group
                    options={[
                      { value: true, label: "Có mang thai" },
                      { value: false, label: "Không mang thai" },
                    ]}
                  />
                </Form.Item>
                <Form.Item
                  name="allergies"
                  label="Dị ứng đã đối chiếu"
                  extra="Đối chiếu với người bệnh; danh sách trống sau xác minh nghĩa là chưa biết dị ứng nào."
                >
                  <Select mode="tags" />
                </Form.Item>
                <Form.Item name="notes" label="Ghi chú">
                  <Input.TextArea />
                </Form.Item>
                <div className={nurseStyles.formActions}>
                  <Button
                    disabled={submitting}
                    onClick={() => {
                      if (changes.confirmDiscard()) setSelected(undefined);
                    }}
                  >
                    Quay lại hàng đợi
                  </Button>
                  <Button type="primary" htmlType="submit" loading={submitting}>
                    Lưu sàng lọc
                  </Button>
                </div>
              </Form>
            </div>
            <aside className={nurseStyles.stack}>
              <div className={nurseStyles.card}>
                <h2>Thông tin tiếp đón tại quầy</h2>
                <div className={nurseStyles.soft}>
                  <strong>{selected.hallTicketNumber}</strong>
                  <p>
                    {selected.patient.insuranceCardNumber
                      ? "BHYT: " + selected.patient.insuranceCardNumber
                      : "Chưa có thông tin BHYT"}
                  </p>
                  <p>{selected.chiefComplaint || "Chưa ghi nhận lý do khám"}</p>
                </div>
              </div>
              <div className={nurseStyles.safety}>
                <h2>An toàn phân luồng</h2>
              </div>
            </aside>
          </div>
        </section>
      )}
      <Modal
        className={nurseStyles.confirmModal}
        width={672}
        centered
        title="Xác nhận phân phòng khám"

        open={!!assigning}
        closable={!submitting && !reviewLoading}
        keyboard={!submitting && !reviewLoading}
        mask={{ closable: !submitting && !reviewLoading }}
        okText="Xác nhận phân phòng"
        cancelText="Quay lại"
        confirmLoading={submitting}
        footer={(buttons) => (
          <>
            {actionError ? (
              <div ref={assignmentErrorRef} tabIndex={-1} className={nurseStyles.assignmentError}>
                <Alert
                  role="alert"
                  type="error"
                  showIcon
                  title="Chưa phân phòng được"
                  description={actionError}
                />
              </div>
            ) : (
              <p className={nurseStyles.assignmentHint} role="status">
                {assignmentBlocked || "Số khám được cấp sau khi xác nhận thành công."}
              </p>
            )}
            {actionError && reviewNeedsReload && (
              <p className={nurseStyles.assignmentHint}>
                Giữ nguyên lựa chọn. Tải lại đề xuất trước khi thử lại.
              </p>
            )}
            {actionError && (
              <Button
                type="link"
                disabled={submitting}
                loading={reviewLoading}
                onClick={() => void reloadAssignment()}
              >
                Tải lại đề xuất
              </Button>
            )}
            <div className={nurseStyles.assignmentFooterActions}>{buttons}</div>
          </>
        )}
        okButtonProps={{ disabled: !!assignmentBlocked }}
        onOk={async () => {
          if (assignmentBlocked || !assigning || !departmentCode || !recommendation?.keywordReview)
            return;
          const fingerprint = JSON.stringify([
            assigning.visitId,
            departmentCode,
            overrideReason.trim(),
            recommendation.keywordReview.token,
          ]);
          if (assignmentKey.current?.fingerprint !== fingerprint)
            assignmentKey.current = { fingerprint, key: crypto.randomUUID() };
          const keywordReview = recommendation.keywordReview;
          const saved = await act(
            () =>
              clinicalActions.assign(
                assigning.visitId,
                departmentCode,
                overrideReason.trim() || undefined,
                {
                  keywordReviewConfirmed:
                    !keywordReview.required || confirmedKeywordToken === keywordReview.token,
                  keywordReviewToken: keywordReview.token,
                },
                assignmentKey.current!.key
              ),
            (result) => {
              const response = result as { departmentCode?: string; clinicTicketNumber?: string };
              return response.clinicTicketNumber
                ? `Đã phân ${response.departmentCode || departmentCode} · Số khám ${response.clinicTicketNumber}`
                : "Đã phân phòng và cấp số khám.";
            }
          );
          if (!saved) {
            setConfirmedKeywordToken("");
            setReviewNeedsReload(true);
          }
          if (saved) {
            setCompleted(assigning);
            const room = departments.data?.find((item) => item.code === departmentCode);
            setCompletedRoom(room ? room.code + " · " + room.name : departmentCode);
            setAssigning(undefined);
          }
        }}
        onCancel={() => {
          if (submitting || reviewLoading) return;
          const close = () => {
            assignmentRequest.current++;
            setAssigning(undefined);
            setConfirmedKeywordToken("");
            setAssignmentDirty(false);
          };
          if (assignmentDirty)
            sampleModal.confirm({
              title: "Bỏ lựa chọn phân phòng?",
              content: "Phòng và lý do đang nhập chưa được lưu.",
              okText: "Bỏ lựa chọn",
              cancelText: "Tiếp tục chỉnh",
              onOk: close,
            });
          else close();
        }}
      >
        {assigning && (
          <div className={nurseStyles.assignmentIdentity}>
            <strong>{assigning.patient.name}</strong>
            <span>Số tiếp nhận {assigning.hallTicketNumber}</span>
            <details>
              <summary>Xem sinh hiệu đã lưu</summary>
              <VitalSummary values={assigning.vital ?? intakes[assigning.visitId]} />
            </details>
          </div>
        )}
        <div className={nurseStyles.assignmentSuggestion}>
          <strong>
            {recommendation?.recommendedDepartment
              ? `Gợi ý: ${recommendation.recommendedDepartment.code} · ${recommendation.recommendedDepartment.name}`
              : recommendation?.keywordReview?.candidates.length
                ? `Ứng viên từ bản khai: ${recommendation.keywordReview.candidates.map((item) => item.code + " · " + item.name).join("; ")}`
                : "Chưa có gợi ý phòng phù hợp"}
          </strong>
          <p>
            {recommendation?.recommendedDepartment
              ? "Đối chiếu với người bệnh trước khi bàn giao."
              : "Chọn phòng sau đối chiếu và ghi lý do; hệ thống không tự phân phòng."}
          </p>
        </div>
        <label className={nurseStyles.assignmentLabel} htmlFor="assignment-department">
          Phòng tiếp nhận <span aria-hidden="true">*</span>
        </label>
        <Select
          id="assignment-department"
          style={{ width: "100%" }}
          aria-label="Phòng khám chuyên khoa"
          loading={departments.loading}
          disabled={submitting}
          value={departmentCode}
          placeholder="Chọn phòng khám"
          options={(departments.data || [])
            .filter((item) => item.roomType === "CONSULTATION" && item.isActive !== false)
            .map((item) => ({ value: item.code, label: `${item.code} · ${item.name}` }))}
          onChange={(code) => {
            setAssignmentDirty(true);
            setDepartmentCode(code);
            setConfirmedKeywordToken("");
          }}
        />
        {(departmentCode !== suggestedDepartmentCode || !!overrideReason) && (
          <Form layout="vertical">
            <Form.Item
              label="Lý do chọn khác gợi ý / chọn thủ công"
              required={departmentCode !== suggestedDepartmentCode}
            >
              <Input.TextArea
                disabled={submitting}
                value={overrideReason}
                maxLength={2000}
                rows={2}
                onChange={(event) => {
                  setAssignmentDirty(true);
                  setOverrideReason(event.target.value);
                }}
              />
            </Form.Item>
          </Form>
        )}

        {departments.error && (
          <Alert
            type="error"
            showIcon
            title="Không tải được danh sách phòng khám"
            description="Vui lòng tải lại thông tin trước khi chọn phòng."
          />
        )}
        {recommendation?.keywordReview && (
          <KeywordReviewPanel
            review={recommendation.keywordReview}
            disabled={submitting || reviewLoading || reviewNeedsReload}
            confirmed={confirmedKeywordToken === recommendation.keywordReview.token}
            onConfirm={(checked) =>
              setConfirmedKeywordToken(checked ? recommendation.keywordReview!.token : "")
            }
          />
        )}
        {!actionError && (
          <Button
            type="link"
            disabled={submitting}
            loading={reviewLoading}
            onClick={() => void reloadAssignment()}
          >
            Tải lại đề xuất
          </Button>
        )}

        {reviewNeedsReload && !actionError && (
          <Alert
            type="warning"
            showIcon
            title="Cần tải lại đề xuất trước khi thử phân phòng lại"
            description="Thông tin có thể đã thay đổi. Phòng và lý do bạn nhập được giữ lại."
          />
        )}
        {!recommendation?.keywordReview && !reviewLoading && (
          <Alert
            type="warning"
            showIcon
            title="Chưa có bản đề xuất để xác minh"
            description="Tải lại đề xuất. Nếu chưa tải được, giữ phiếu và thử lại khi kết nối ổn định."
          />
        )}
      </Modal>
      <Modal
        title={reissuing?.clinicTicketNumber ? "Cấp lại số khám?" : "Cấp lại số tiếp nhận?"}
        open={!!reissuing}
        okText="Cấp số mới"
        confirmLoading={submitting}
        okButtonProps={{ danger: true, disabled: !reissueReason.trim() || submitting }}
        cancelText="Giữ số hiện tại"
        onCancel={() => !submitting && setReissuing(undefined)}
        onOk={() =>
          reissuing &&
          act(
            () =>
              reissuing.ticketStatus === "EXPIRED"
                ? clinicalActions.reissueExpiredTicket(
                    reissuing.visitId,
                    reissuing.clinicTicketNumber ? "CLINIC" : "HALL",
                    reissueReason
                  )
                : clinicalActions.reissueClinicTicket(reissuing.visitId, reissueReason),
            "Đã cấp lại số."
          ).then((saved) => saved && setReissuing(undefined))
        }
      >
        <Alert
          type="warning"
          showIcon
          title={`Số ${reissuing?.clinicTicketNumber || reissuing?.hallTicketNumber || ""} sẽ mất hiệu lực; bệnh nhân chuyển xuống cuối hàng.`}
        />
        <Input.TextArea
          style={{ marginTop: 16 }}
          value={reissueReason}
          onChange={(event) => setReissueReason(event.target.value)}
          placeholder="Lý do cấp lại (bắt buộc)"
        />
      </Modal>
    </>
  );
}

export function StaffClinicalPanel({ workspace }: { workspace: "nurse" | "doctor" }) {
  return (
    <section
      className={styles.panel}
      aria-label={workspace === "nurse" ? "Bàn làm việc điều dưỡng" : "Bàn làm việc bác sĩ"}
    >
      <div className={styles.intro}>
        <span className={styles.live}>Đồng bộ trực tiếp</span>
        <div>
          <h2>{workspace === "nurse" ? "Bàn làm việc sàng lọc" : "Bàn làm việc khám lâm sàng"}</h2>
          <p>
            {workspace === "nurse"
              ? "Tiếp nhận, ghi nhận dấu hiệu sinh tồn và điều phối bệnh nhân an toàn."
              : "Theo dõi hàng đợi, tiếp nhận người bệnh và hoàn tất y lệnh trong một không gian làm việc."}
          </p>
        </div>
      </div>
      <div className={styles.content}>
        {workspace === "nurse" ? <NursePanel /> : <DoctorWorkspace />}
      </div>
    </section>
  );
}
