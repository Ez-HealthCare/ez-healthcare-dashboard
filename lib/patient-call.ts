import type { CurrentVisit } from "./types/clinical";
export function patientCall(visit?: CurrentVisit | null) {
  if (!visit || visit.ticketStatus === "EXPIRED") return;
  const number = visit.clinicTicketNumber || visit.hallTicketNumber;
  const room = visit.room ? visit.room.code + " · " + visit.room.name : "phòng khám";
  switch (visit.status) {
    case "HALL_WAITING":
      if (visit.ticketStatus === "CALLED" && !visit.verificationStartedAt)
        return {
          type: "HALL_TICKET_CALLED",
          text: `Mời số ${visit.hallTicketNumber} đến quầy tiếp đón${visit.receptionDeskCode ? " " + visit.receptionDeskCode : ""}`,
        };
      break;
    case "TRIAGE_PENDING":
      if (
        !visit.intakeCompleted &&
        (visit.triageStartedAt || visit.stageEta?.status === "in-service")
      )
        return {
          type: "TRIAGE_STARTED",
          text: `Sàng lọc · ${visit.hallTicketNumber} · ${visit.triageDesk?.name || "Khu sàng lọc"}${visit.triageDesk?.location ? " · " + visit.triageDesk.location : ""}`,
        };
      break;
    case "CLINIC_CALLED":
      return { type: "PATIENT_CALLED", text: `Mời số ${number} vào ${room}` };
    case "RE_EXAM_CALLING":
      return {
        type: "RE_EXAM_READY",
        text: `Đã đủ kết quả CLS · Mời số ${number} quay lại ${room}`,
      };
  }
}
