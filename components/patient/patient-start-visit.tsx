"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Alert, Button, Checkbox } from "antd";
import { clinicalActions, useClinicalData } from "@/hooks/use-clinical";
import { clinicalErrorMessage } from "@/lib/clinical-error";
import { ROUTES } from "@/lib/constants/routes";
import type { CurrentVisit } from "@/lib/types/clinical";
import styles from "./patient-journey.module.css";

export function PatientStartVisit({
  error,
  onRefresh,
}: {
  error?: string;
  requestStatus?: string;
  requestLoading?: boolean;
  requestError?: string;
  onRefresh: () => Promise<void>;
}) {
  const profile = useClinicalData(clinicalActions.myProfile, 60_000, true);
  const [atFacility, setAtFacility] = useState(false);
  const [issuing, setIssuing] = useState(false);
  const [issueError, setIssueError] = useState("");
  const [issued, setIssued] = useState<CurrentVisit>();
  const lock = useRef(false);
  const key = useRef<string | undefined>(undefined);
  const p = profile.data;
  const complete = !!(
    p?.name &&
    p.dateOfBirth &&
    ["MALE", "FEMALE"].includes(p.gender || "") &&
    p.nationalId &&
    p.phone &&
    p.allergies != null
  );
  const issue = async () => {
    if (lock.current || !atFacility || !complete || error || profile.error || issued) return;
    lock.current = true;
    setIssuing(true);
    setIssueError("");
    try {
      key.current ||= crypto.randomUUID();
      setIssued(await clinicalActions.requestHallTicket(key.current));
      await onRefresh();
      window.requestAnimationFrame(() =>
        document
          .querySelector("[data-visit-declaration]")
          ?.scrollIntoView({ behavior: "smooth", block: "start" })
      );
    } catch (failure) {
      setIssueError(clinicalErrorMessage(failure));
      await onRefresh();
    } finally {
      lock.current = false;
      setIssuing(false);
    }
  };
  return (
    <section className={`${styles.overview} ${styles.empty}`} aria-label="Lượt khám hiện tại">
      <span className={styles.label}>Bắt đầu hành trình khám tại viện</span>
      <h2>{issued ? "Đã cấp số tiếp nhận" : "Bạn chưa có lượt khám hôm nay"}</h2>
      <p>
        Hoàn tất thông tin cá nhân ở lần đầu, lấy số khi có mặt tại viện, sau đó khai triệu chứng
        cho lượt vừa tạo. Những lần sau bạn dùng lại hồ sơ và có thể sửa tại Hồ sơ cá nhân.
      </p>
      {(error || profile.error) && (
        <Alert
          type="warning"
          showIcon
          title="Chưa thể kiểm tra thông tin"
          description={error || profile.error}
          action={
            <Button
              onClick={() => {
                void onRefresh();
                void profile.refresh();
              }}
            >
              Thử lại
            </Button>
          }
        />
      )}
      {p && !complete && (
        <Alert
          type="info"
          showIcon
          title="Bổ sung thông tin cá nhân trước khi lấy số"
          description={
            <Link href={ROUTES.PATIENT_PROFILE}>Mở hồ sơ cá nhân để bổ sung phần còn thiếu</Link>
          }
        />
      )}
      {issued ? (
        <>
          <p role="status">
            Số tiếp nhận: <strong>{issued.hallTicketNumber}</strong>. Tiếp tục khai triệu chứng
            trong lượt khám hiện tại; không cần lấy lại số.
          </p>
          <Button onClick={() => void onRefresh()}>Mở lượt khám và khai triệu chứng</Button>
        </>
      ) : (
        <>
          <p>
            Chuẩn bị CCCD hoặc giấy tờ tùy thân; BHYT nếu có. Chưa khai xong triệu chứng không chặn
            Lễ tân xác minh.
          </p>
          <Checkbox
            checked={atFacility}
            disabled={issuing || !complete}
            onChange={(event) => setAtFacility(event.target.checked)}
          >
            Tôi đã có mặt tại cơ sở y tế
          </Checkbox>
          {issueError && (
            <Alert type="error" showIcon title="Chưa lấy được số" description={issueError} />
          )}
          <div className={styles.actionRow}>
            <Button
              type="primary"
              loading={issuing || profile.loading}
              disabled={!complete || !atFacility || !!error || !!profile.error}
              onClick={() => void issue()}
            >
              Lấy số tiếp nhận
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
