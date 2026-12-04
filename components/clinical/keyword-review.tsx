"use client";

import { Alert, Checkbox } from "antd";
import type { KeywordReview } from "@/lib/types/clinical";
import styles from "./keyword-review.module.css";

const reviewLabels: Record<string, string> = {
  UNCERTAIN_CONTEXT: "Có thông tin chưa rõ, thuộc người thân hoặc cần hỏi lại ngữ cảnh.",
  DIRECT_REVIEW: "Có biểu hiện cần nhân viên y tế đánh giá trực tiếp.",
  NO_SYMPTOM_CONFLICT: "Văn bản có biểu hiện nhưng bản khai đánh dấu không có triệu chứng.",
  CONTRADICTORY_FINDING:
    "Có cùng biểu hiện được khẳng định và phủ định, hoặc mã triệu chứng đã chọn trái với nội dung phủ định. Đối chiếu các dòng bên dưới, bản tự khai và bản Điều dưỡng bổ sung trước khi xác nhận.",
  MULTIPLE_SPECIALTIES: "Có nhiều chuyên khoa phù hợp; đối chiếu và ghi lý do chọn phòng.",
  MAPPING_UNAVAILABLE: "Chưa có cấu hình phòng khám hoạt động cho một số nhận diện.",
};
const assertions = { AFFIRMED: "Có ghi nhận", NEGATED: "Phủ định", VERIFY: "Cần hỏi lại" };

export function KeywordReviewPanel({
  review,
  confirmed = false,
  disabled = false,
  onConfirm,
}: {
  review: KeywordReview;
  confirmed?: boolean;
  disabled?: boolean;
  onConfirm?: (confirmed: boolean) => void;
}) {
  const evidence = review.evidence.filter(
    (item, index, all) =>
      all.findIndex(
        (other) =>
          other.source === item.source &&
          other.finding === item.finding &&
          other.field === item.field &&
          other.originalClause === item.originalClause &&
          other.assertion === item.assertion
      ) === index
  );
  const groups = new Map<string, typeof evidence>();
  for (const item of evidence) {
    const key = [item.finding, item.assertion, item.department?.code ?? ""].join(":");
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return (
    <section className={styles.panel} aria-label="Đề xuất keyword cần xác minh">
      <h3>Đề xuất từ nội dung bản khai</h3>
      <p className={styles.note}>
        Đối chiếu nội dung gốc và nguồn bản khai. Gợi ý hỗ trợ chọn phòng, không phải kết luận chẩn
        đoán.
      </p>
      {review.reviewReasons.length > 0 && (
        <Alert
          type="warning"
          showIcon
          title="Cần Điều dưỡng xác minh"
          description={
            <ul className={styles.reasons}>
              {review.reviewReasons.map((reason) => (
                <li key={reason}>{reviewLabels[reason] ?? "Có thông tin cần đối chiếu lại."}</li>
              ))}
            </ul>
          }
        />
      )}
      {!evidence.length ? (
        <p>
          Chưa nhận diện được keyword trong từ điển. Tiếp tục xác minh triệu chứng hoặc chọn phòng
          có lý do.
        </p>
      ) : (
        <>
          <details open={review.reviewReasons.length > 0}>
            <summary>Xem căn cứ nhận diện ({groups.size})</summary>
            <ul className={styles.evidence}>
              {[...groups.entries()].map(([key, items]) => {
                const item = items[0];
                return (
                  <li key={key}>
                    <details
                      className={styles.finding}
                      open={
                        review.reviewReasons.includes("CONTRADICTORY_FINDING") ||
                        item.assertion === "VERIFY"
                      }
                    >
                      <summary>
                        <span className={styles.row}>
                          <strong>{item.label}</strong>
                          <span className={styles.assertion} data-state={item.assertion}>
                            {assertions[item.assertion]}
                          </span>
                        </span>
                        <span className={styles.sourceSummary}>
                          {item.department && item.assertion === "AFFIRMED"
                            ? item.department.code + " · "
                            : ""}
                          {items.length} căn cứ · Xem câu gốc
                        </span>
                      </summary>
                      {items.map((source, index) => (
                        <div key={index} className={styles.source}>
                          <p className={styles.note}>
                            {source.source === "PATIENT"
                              ? "Bệnh nhân tự khai"
                              : "Điều dưỡng bổ sung"}{" "}
                            ·{" "}
                            {source.field === "chiefComplaint" ? "Lý do khám" : "Thông tin bổ sung"}{" "}
                            · Bản {source.revision}
                          </p>
                          <blockquote>{source.originalClause}</blockquote>
                        </div>
                      ))}
                    </details>
                  </li>
                );
              })}
            </ul>
          </details>
          {onConfirm && review.required && (
            <div className={styles.confirm}>
              <Checkbox
                checked={confirmed}
                disabled={disabled}
                onChange={(event) => onConfirm(event.target.checked)}
              >
                Tôi đã đối chiếu đề xuất keyword với bản khai gốc và người bệnh; phòng được chọn là
                quyết định sau xác minh.
              </Checkbox>
              <p className={styles.note}>
                Xác nhận này chỉ áp dụng cho bản khai và cấu hình gợi ý đang hiển thị.
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
