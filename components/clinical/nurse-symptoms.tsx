"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, Button, Checkbox, Form, Select } from "antd";
import { KeywordReviewPanel } from "./keyword-review";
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
  const initialRecommendation = useClinicalData(
    () => clinicalActions.visitRecommendation(visit.visitId),
    60_000
  );
  const [savedRecommendation, setSavedRecommendation] = useState<TriageRecommendation>();
  const displayedReview =
    savedRecommendation?.keywordReview ?? initialRecommendation.data?.keywordReview;
  const options = useClinicalData(clinicalActions.symptomOptions, 60_000);
  const [revision, setRevision] = useState(visit.nurseDeclaration?.revision ?? 0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedNotice, setSavedNotice] = useState("");
  const noSymptoms = Form.useWatch("noCurrentSymptoms", form);
  const symptomCodes = Form.useWatch("symptomCodes", form);
  const draft = visit.patientDeclaration;
  const lock = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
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
        patientNote: values.patientNote,
        completed: false,
      });
      if (!mounted.current) return;
      setRevision(result.nurseDeclaration?.revision ?? revision);
      onSaved(result);
      setSavedNotice("Đã lưu bổ sung. Đang tải lại đề xuất từ bản đã lưu.");
      setSavedRecommendation(undefined);
      const mapping = await clinicalActions.visitRecommendation(visit.visitId);
      if (!mounted.current) return;
      setSavedRecommendation(mapping);
      const current = form.getFieldsValue();
      if (
        JSON.stringify(current.symptomCodes ?? []) === JSON.stringify(values.symptomCodes ?? []) &&
        current.noCurrentSymptoms === values.noCurrentSymptoms &&
        current.chiefComplaint === values.chiefComplaint &&
        current.patientNote === values.patientNote
      )
        onRecommendation(mapping);
      setSavedNotice(
        "Đã lưu bổ sung và cập nhật gợi ý phân phòng. Bản tự khai của bệnh nhân không thay đổi."
      );
    } catch (failure) {
      if (!mounted.current) return;
      setSavedNotice((previous) =>
        previous
          ? "Đã lưu bổ sung nhưng chưa tải được đề xuất. Tải lại trước khi phân phòng."
          : previous
      );
      setError(clinicalErrorMessage(failure));
    } finally {
      lock.current = false;
      if (mounted.current) setSaving(false);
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
      {initialRecommendation.loading && !displayedReview && (
        <p role="status">Đang tải đề xuất từ bản khai…</p>
      )}
      {initialRecommendation.error && (
        <Alert
          type="warning"
          showIcon
          title="Chưa cập nhật được đề xuất"
          description="Bạn vẫn có thể ghi bổ sung. Tải lại đề xuất trước khi xác nhận phân phòng."
          action={<Button onClick={() => void initialRecommendation.refresh()}>Thử lại</Button>}
        />
      )}
      {displayedReview && <KeywordReviewPanel review={displayedReview} />}
      <h3>Điều dưỡng bổ sung và xác minh</h3>
      {error && (
        <Alert
          type="error"
          showIcon
          title={savedNotice ? "Chưa cập nhật được đề xuất" : "Chưa lưu được bổ sung"}
          description={error}
        />
      )}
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
      {!noSymptoms && !symptomCodes?.length && (
        <Form.Item name="freeTextSymptomsVerified" valuePropName="checked">
          <Checkbox>
            Tôi đã xác minh triệu chứng mô tả bằng văn bản với người bệnh; chưa có mã danh mục phù
            hợp.
          </Checkbox>
        </Form.Item>
      )}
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
