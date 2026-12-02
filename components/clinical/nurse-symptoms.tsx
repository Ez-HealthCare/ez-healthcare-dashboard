"use client";

import { useRef, useState } from "react";
import { Alert, Button, Checkbox, Form, Select } from "antd";
import type { FormInstance } from "antd";
import { clinicalActions, useClinicalData } from "@/hooks/use-clinical";
import { clinicalErrorMessage } from "@/lib/clinical-error";
import type {
  IntakeInput,
  ReceptionVisit,
  TriageRecommendation,
  VisitSymptoms,
} from "@/lib/types/clinical";

export function NurseSymptoms({
  visit,
  form,
  onRecommendation,
  onSaved,
  busy,
}: {
  visit: ReceptionVisit;
  form: FormInstance<IntakeInput>;
  onRecommendation: (value: TriageRecommendation) => void;
  onSaved: (value: VisitSymptoms) => void;
  busy: boolean;
}) {
  const options = useClinicalData(clinicalActions.symptomOptions, 60_000);
  const [revision, setRevision] = useState(visit.nurseDeclaration?.revision ?? 0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedNotice, setSavedNotice] = useState("");
  const noSymptoms = Form.useWatch("noCurrentSymptoms", form);
  const draft = visit.patientDeclaration;
  const lock = useRef(false);
  const save = async () => {
    if (lock.current || saving || busy) return;
    lock.current = true;
    setSaving(true);
    setError("");
    setSavedNotice("");
    try {
      const values = form.getFieldsValue();
      const result = await clinicalActions.saveVisitSymptoms(visit.visitId, {
        revision,
        chiefComplaint: values.chiefComplaint ?? "",
        symptomCodes: values.symptomCodes ?? [],
        noCurrentSymptoms: !!values.noCurrentSymptoms,
        symptomOnset: values.symptomOnset,
        symptomDuration: values.symptomDuration,
        symptomSeverity: values.symptomSeverity,
        completed: false,
      });
      setRevision(result.nurseDeclaration?.revision ?? revision);
      onSaved(result);
      const mapping = await clinicalActions.visitRecommendation(visit.visitId);
      const current = form.getFieldsValue();
      if (
        JSON.stringify(current.symptomCodes ?? []) === JSON.stringify(values.symptomCodes ?? []) &&
        current.noCurrentSymptoms === values.noCurrentSymptoms
      )
        onRecommendation(mapping);
      setSavedNotice(
        "Đã lưu bổ sung và cập nhật gợi ý phân phòng. Bản tự khai của bệnh nhân không thay đổi."
      );
    } catch (failure) {
      setError(clinicalErrorMessage(failure));
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };
  return (
    <>
      <h3>Bản tự khai của bệnh nhân</h3>
      <p>
        {draft
          ? `${draft.completed ? "Đã hoàn tất" : "Bản nháp"} · ${draft.chiefComplaint || "Chưa nhập lý do khám"}`
          : "Bệnh nhân chưa khai; Điều dưỡng hỗ trợ ghi nhận trước khi hoàn tất sàng lọc."}
      </p>
      {draft && (
        <>
          <p>
            {draft.noCurrentSymptoms
              ? "Hiện không có triệu chứng"
              : draft.symptomCodes
                  .map((code) => options.data?.find((item) => item.code === code)?.name || code)
                  .join(", ") || "Chưa chọn triệu chứng"}
          </p>
          <p>
            Khởi phát: {draft.symptomOnset || "Chưa khai"} · Diễn biến:{" "}
            {draft.symptomDuration || "Chưa khai"} · Mức độ: {draft.symptomSeverity || "Chưa khai"}
          </p>
          <p>{draft.patientNote}</p>
        </>
      )}
      <h3>Điều dưỡng bổ sung và xác minh</h3>
      {error && <Alert type="error" showIcon title="Chưa lưu được bổ sung" description={error} />}
      {options.error && (
        <Alert type="warning" showIcon title="Chưa tải được danh mục triệu chứng" />
      )}
      {savedNotice && <p role="status">{savedNotice}</p>}
      <Form.Item name="noCurrentSymptoms" valuePropName="checked">
        <Checkbox
          onChange={(event) => {
            if (event.target.checked) form.setFieldValue("symptomCodes", []);
          }}
        >
          Hiện không có triệu chứng
        </Checkbox>
      </Form.Item>
      <Form.Item name="symptomCodes" label="Triệu chứng đã xác minh">
        <Select
          mode="multiple"
          disabled={!!noSymptoms || !visit.triageStartedAt || busy || saving}
          loading={options.loading}
          options={(options.data ?? []).map((item) => ({ value: item.code, label: item.name }))}
          optionFilterProp="label"
        />
      </Form.Item>
      <Button
        disabled={!visit.triageStartedAt || busy}
        loading={saving}
        onClick={() => void save()}
      >
        Lưu bổ sung và xem gợi ý phân phòng
      </Button>
    </>
  );
}
