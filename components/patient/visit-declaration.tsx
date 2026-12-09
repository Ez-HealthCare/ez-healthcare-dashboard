"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, Button, Checkbox, Form, Input, Select, message } from "antd";
import { clinicalActions, useClinicalData } from "@/hooks/use-clinical";
import { formatDateTime } from "@/lib/display-format";
import { clinicalErrorMessage } from "@/lib/clinical-error";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { isFinalVisit } from "@/lib/visit-status";
import type { SymptomDeclaration, VisitStatus } from "@/lib/types/clinical";
import styles from "./patient-journey.module.css";
import declarationStyles from "./visit-declaration.module.css";

export function VisitDeclaration({ visitId, status }: { visitId: string; status: VisitStatus }) {
  // The completed visit's guidance already links to its record; no locked intake form is needed.
  if (isFinalVisit(status)) return null;
  // Isolate revisions, drafts and in-flight feedback even when callers reuse this component.
  return <VisitDeclarationForm key={visitId} visitId={visitId} />;
}

function VisitDeclarationForm({ visitId }: { visitId: string }) {
  const data = useClinicalData(() => clinicalActions.visitSymptoms(visitId), 5_000, true);
  const options = useClinicalData(clinicalActions.symptomOptions, 60_000);
  const [form] = Form.useForm<SymptomDeclaration>();
  const initialized = useRef(false);
  const lock = useRef(false);
  const [revision, setRevision] = useState(0);
  const [lastSaved, setLastSaved] = useState<SymptomDeclaration | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [feedback, feedbackContext] = message.useMessage();
  const [savingAction, setSavingAction] = useState<"draft" | "complete">();
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const changes = useUnsavedChanges();
  const noSymptoms = Form.useWatch("noCurrentSymptoms", form);
  useEffect(() => {
    if (!data.data || initialized.current) return;
    form.resetFields();
    form.setFieldsValue(
      data.data.patientDeclaration ?? { symptomCodes: [], noCurrentSymptoms: false }
    );
    setRevision(data.data.patientDeclaration?.revision ?? 0);
    setLastSaved(data.data.patientDeclaration);
    initialized.current = true;
  }, [data.data, form]);
  const save = async (completed: boolean) => {
    if (lock.current || !data.data?.patientEditable) return;
    if (!changes.dirty && (!completed || lastSaved?.completed)) return;
    const values = form.getFieldsValue();
    if (
      completed &&
      (!values.chiefComplaint?.trim() ||
        (!values.noCurrentSymptoms && !values.symptomCodes?.length))
    ) {
      setError("Nhập lý do khám và chọn triệu chứng hoặc Không có triệu chứng hiện tại.");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    setSavingAction(completed ? "complete" : "draft");
    try {
      const saved = await clinicalActions.saveVisitSymptoms(visitId, {
        ...values,
        revision,
        completed,
      });
      if (!saved.patientDeclaration)
        throw new Error("Chưa xác nhận được bản khai đã lưu. Vui lòng tải lại để kiểm tra.");
      if (!mounted.current) return;
      setRevision(saved.patientDeclaration.revision);
      setLastSaved(saved.patientDeclaration);
      form.setFieldsValue(saved.patientDeclaration);
      changes.markSaved();
      void feedback.success({
        key: `declaration-${visitId}`,
        duration: 5,
        content: (
          <div className={declarationStyles.feedback}>
            <strong>{completed ? "Đã hoàn tất khai triệu chứng" : "Đã lưu nháp"}</strong>
            <span>
              {completed
                ? "Bạn có thể sửa trước khi Điều dưỡng bắt đầu sàng lọc."
                : "Bản nháp đã lưu theo lượt khám. Số tiếp nhận được giữ nguyên."}
            </span>
          </div>
        ),
      });
      await data.refresh();
    } catch (failure) {
      if (!mounted.current) return;
      setError(clinicalErrorMessage(failure));
      await data.refresh();
    } finally {
      lock.current = false;
      if (mounted.current) {
        setBusy(false);
        setSavingAction(undefined);
      }
    }
  };
  return (
    <section
      className={`${styles.overview} ${declarationStyles.card}`}
      data-visit-declaration={visitId}
      aria-label="Khai triệu chứng theo lượt khám"
    >
      {feedbackContext}
      <div className={declarationStyles.content}>
        <div className={declarationStyles.heading}>
          <h2>Khai triệu chứng</h2>
          <span className={declarationStyles.savedState} role="status" aria-live="polite">
            {changes.dirty
              ? "Có thay đổi chưa lưu"
              : lastSaved
                ? `${lastSaved.completed ? "Đã hoàn tất" : "Đã lưu nháp"}${lastSaved.savedAt ? " · " + formatDateTime(lastSaved.savedAt) : ""}`
                : "Chưa có bản khai đã lưu"}
          </span>
        </div>
        {data.loading && <p role="status">Đang tải bản khai theo lượt khám…</p>}
        <p>
          Bản khai dành cho lượt khám hiện tại. Chưa khai xong không làm mất số hoặc chặn Lễ tân xác
          minh; Điều dưỡng có thể hỗ trợ bạn.
        </p>
        {data.error && (
          <Alert
            type="warning"
            showIcon
            title="Chưa tải được bản khai"
            description={data.error}
            action={<Button onClick={() => void data.refresh()}>Thử lại</Button>}
          />
        )}
        {options.error && (
          <Alert
            type="warning"
            showIcon
            title="Chưa tải được danh mục triệu chứng"
            description="Bạn có thể lưu nháp lý do khám hoặc nhờ Điều dưỡng hỗ trợ."
          />
        )}
        {data.data && !data.data.patientEditable && (
          <Alert
            type="info"
            showIcon
            title="Bản tự khai đã khóa"
            description="Điều dưỡng đã bắt đầu sàng lọc hoặc lượt đã chuyển bước. Vui lòng trao đổi để nhân viên ghi bổ sung; bản tự khai gốc vẫn được giữ."
          />
        )}
        {data.data && !data.data.patientEditable && changes.dirty && (
          <Alert
            type="warning"
            showIcon
            title="Có nội dung chưa lưu trước khi bản khai bị khóa"
            description="Nội dung đang nhập chưa được đưa vào hồ sơ. Vui lòng trao đổi với Điều dưỡng để bổ sung."
            action={
              <Button
                disabled={busy}
                onClick={() => {
                  if (changes.confirmDiscard()) {
                    initialized.current = false;
                    void data.refresh();
                  }
                }}
              >
                Xem bản đã lưu
              </Button>
            }
          />
        )}
        <Form
          form={form}
          layout="vertical"
          disabled={busy || !data.data?.patientEditable}
          onValuesChange={() => {
            changes.markDirty();
            setError("");
          }}
        >
          <Form.Item name="chiefComplaint" label="Lý do đến khám">
            <Input.TextArea maxLength={2000} rows={2} />
          </Form.Item>
          <Form.Item name="noCurrentSymptoms" valuePropName="checked">
            <Checkbox
              onChange={(event) => {
                if (event.target.checked) form.setFieldValue("symptomCodes", []);
              }}
            >
              Hiện không có triệu chứng
            </Checkbox>
          </Form.Item>
          <Form.Item name="symptomCodes" label="Triệu chứng đang gặp">
            <Select
              mode="multiple"
              disabled={!!noSymptoms || busy || !data.data?.patientEditable}
              loading={options.loading}
              options={(options.data ?? []).map((item) => ({ value: item.code, label: item.name }))}
              optionFilterProp="label"
              placeholder="Chọn triệu chứng phù hợp"
            />
          </Form.Item>
          <div className={declarationStyles.detailsGrid}>
            <Form.Item name="symptomOnset" label="Bắt đầu từ khi nào?">
              <Input maxLength={100} placeholder="Ví dụ: sáng nay, khoảng 3 ngày trước" />
            </Form.Item>
            <Form.Item name="symptomSeverity" label="Mức độ ảnh hưởng">
              <Input maxLength={50} />
            </Form.Item>
          </div>
          <Form.Item name="patientNote" label="Thông tin muốn bổ sung">
            <Input.TextArea maxLength={2000} rows={2} />
          </Form.Item>
          {data.data?.patientEditable && (
            <div className={declarationStyles.actions}>
              <Button
                disabled={busy}
                onClick={() => {
                  if (!changes.confirmDiscard()) return;
                  initialized.current = false;
                  void data.refresh();
                }}
              >
                Tải bản đã lưu
              </Button>
              <Button
                disabled={busy || !changes.dirty}
                loading={busy && savingAction === "draft"}
                onClick={() => void save(false)}
              >
                Lưu nháp
              </Button>
              <Button
                type="primary"
                className={declarationStyles.complete}
                disabled={busy || (!changes.dirty && !!lastSaved?.completed)}
                loading={busy && savingAction === "complete"}
                onClick={() => void save(true)}
              >
                Hoàn tất khai triệu chứng
              </Button>
            </div>
          )}
        </Form>
        {error && (
          <Alert type="error" showIcon title="Chưa lưu được bản khai" description={error} />
        )}
      </div>
    </section>
  );
}
