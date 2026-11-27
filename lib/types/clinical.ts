export type VisitStatus =
  | "HALL_WAITING"
  | "RECEPTION_VERIFIED"
  | "TRIAGE_PENDING"
  | "CLINIC_WAITING"
  | "CLINIC_CALLED"
  | "TEMPORARILY_ABSENT"
  | "IN_EXAMINATION"
  | "PARACLINICAL_PENDING"
  | "RE_EXAM_CALLING"
  | "COMPLETED"
  | "EMERGENCY_DISPATCHED"
  | "CANCELLED";

export interface SymptomDeclaration {
  chiefComplaint: string;
  symptomCodes: string[];
  noCurrentSymptoms: boolean;
  symptomOnset?: string;
  symptomDuration?: string;
  symptomSeverity?: string;
  patientNote?: string;
  completed: boolean;
  revision: number;
  savedAt?: string;
  recordedBy?: string;
}
export interface VisitSymptoms {
  visitId: string;
  patientDeclaration: SymptomDeclaration | null;
  nurseDeclaration?: SymptomDeclaration | null;
  triageStartedAt: string | null;
  patientEditable: boolean;
  nurseEditable: boolean;
}
export interface TriageRecommendation {
  status: "RECOMMENDED" | "REVIEW_REQUIRED" | "INSUFFICIENT_DATA";
  recommendedDepartment: { code: string; name: string } | null;
  candidates: Array<{ code: string; name: string }>;
  evidence: Array<{ symptomCode: string; symptomName: string; departmentCode: string }>;
  missingInformation: string[];
  message: string;
  revision: number;
  source: string;
}
export interface CurrentVisit {
  stageEta?: {
    station: "triage" | "clinic";
    status: "travelling" | "waiting" | "in-service";
    estimatedStartAt: string | null;
    calculatedAt: string;
  };
  receptionEta?: {
    estimatedStartAt: string | null;
    calculatedAt: string;
  };
  returnReportedAt?: string | null;
  canReportReturn?: boolean;
  visitId: string;
  hallTicketNumber: string;
  clinicTicketNumber?: string;
  status: VisitStatus;
  room?: { code: string; name: string } | null;
  canPatientReissue: boolean;
  intakeCompleted: boolean;
  ticketStatus?: "ACTIVE" | "CALLED" | "PAUSED" | "EXPIRED" | "COMPLETED";
  businessDate?: string;
  expiresAt?: string;
}

export interface PatientProfile {
  id: string;
  email: string;
  name: string;
  phone?: string;
  gender?: string;
  dateOfBirth?: string;
  nationalId?: string;
  insuranceCardNumber?: string;
  allergies?: string[];
}

export interface UpdatePatientProfileInput {
  name: string;
  dateOfBirth: string;
  gender: string;
  phone: string;
  nationalId: string;
  insuranceCardNumber?: string;
  allergies: string[];
}

export type ReceptionRequestStatus =
  "DRAFT" | "RECEPTION_PENDING" | "CONVERTED_TO_VISIT" | "CANCELLED" | "REJECTED" | "EXPIRED";
export interface ReceptionRequest {
  id: string;
  status: ReceptionRequestStatus;
  chiefComplaint?: string;
  symptomCodes?: string[];
  symptomOnset?: string;
  symptomDuration?: string;
  symptomSeverity?: string;
  patientNote?: string;
  requestedServiceNote?: string;
  rejectionReason?: string;
  submittedAt?: string;
  patient?: { id: string; name: string; nationalId?: string; phone?: string };
}
export type ReceptionRequestDraft = Omit<
  ReceptionRequest,
  "id" | "status" | "rejectionReason" | "submittedAt"
>;

export interface ReceptionVisit {
  receptionWorkflowEnabled?: boolean;
  intakeCompletedAt?: string | null;
  triageNurseId?: string;
  historyUnfinished?: boolean;
  historyLabel?: string;
  vital?: Partial<IntakeInput> | null;
  intakeNeedsCompletion?: boolean;
  triageStartedAt?: string | null;
  patientDeclaration?: SymptomDeclaration | null;
  nurseDeclaration?: SymptomDeclaration | null;
  canStartTriage?: boolean;
  triageNeedsArrivalConfirmation?: boolean;
  triageArrival?: "travelling" | "waiting" | "in-service";
  visitId: string;
  hallTicketNumber: string;
  clinicTicketNumber?: string;
  status: VisitStatus;
  ticketKind?: "HALL" | "CLINIC";
  patient: {
    id: string;
    name: string;
    dateOfBirth?: string;
    nationalId?: string;
    insuranceCardNumber?: string;
    allergies?: string[];
  };
  chiefComplaint?: string;
  symptomOnset?: string;
  symptomDuration?: string;
  symptomSeverity?: string;
  intakeCompleted: boolean;
  isPriority: boolean;
  priorityReason?: string;
  createdAt: string;
  room?: { code: string; name: string } | null;
  ticketStatus?: "ACTIVE" | "CALLED" | "PAUSED" | "EXPIRED" | "COMPLETED";
  callAttempts?: number;
  lastCalledAt?: string;
  businessDate?: string;
  expiresAt?: string;
}

export interface ClinicQueueItem {
  clinicArrivedAt?: string | null;
  returnReportedAt?: string | null;
  currentDoctor?: { id: string; name: string } | null;
  visitId: string;
  clinicTicketNumber: string;
  hallTicketNumber: string;
  patientName: string;
  chiefComplaint?: string;
  status: VisitStatus;
  isPriority: boolean;
  priorityReason?: string;
  queuedAt: string;
  callAttempts: number;
  vitals?: { bp: string; hr: number; temp: number; spo2: number; isRedFlag: boolean } | null;
}

export interface ClinicQueue {
  departmentCode: string;
  departmentName: string;
  queueLength: number;
  queue: ClinicQueueItem[];
}

export interface Department {
  id: string;
  code: string;
  name: string;
  roomType: string;
}

export interface ReceptionPatient {
  id: string;
  name: string;
  role: string;
  dateOfBirth?: string;
  nationalId?: string;
  insuranceCardNumber?: string;
}

export type AppointmentStatus = "BOOKED" | "CHECKED_IN" | "CANCELLED" | "NO_SHOW";

export interface ReceptionAppointment {
  id: string;
  appointmentCode: string;
  scheduledAt: string;
  status: AppointmentStatus;
  chiefComplaint?: string;
  checkedInAt?: string;
  visitId?: string;
  cancelledAt?: string;
  cancellationReason?: string;
  patient: {
    id: string;
    name: string;
    nationalId?: string;
    insuranceCardNumber?: string;
    dateOfBirth?: string;
  };
  department?: { id: string; code: string; name: string } | null;
}

export interface AppointmentCheckInResult {
  visitId: string;
  hallTicketNumber: string;
  status: VisitStatus;
  ticket: {
    id: string;
    number: string;
    status: string;
    businessDate: string;
  };
}

export interface NotificationItem {
  visitId?: string | null;
  id: string;
  type: string;
  title: string;
  message: string;
  readAt?: string;
  createdAt: string;
}

export type NotificationFilter = "all" | "unread" | "read";
export interface NotificationPage {
  items: NotificationItem[];
  nextCursor: string | null;
  total: number;
  unreadCount: number;
}

export interface IntakeInput {
  declarationRevision?: number;
  symptomCodes?: string[];
  noCurrentSymptoms?: boolean;
  chiefComplaint: string;
  bloodPressureSystolic: number;
  bloodPressureDiastolic: number;
  heartRate: number;
  temperature: number;
  spo2: number;
  respiratoryRate: number;
  symptomOnset?: string;
  symptomDuration?: string;
  symptomSeverity?: string;
  allergies?: string[];
  weightKg?: number;
  heightCm?: number;
  notes?: string;
  isRedFlag?: boolean;
  redFlagReason?: string;
  isPriority?: boolean;
  priorityReason?: string;
}

// Legacy doctor widgets still compile while Phase B routes use ClinicQueueItem.
export interface PatientInfo {
  id: string;
  name: string;
  phone: string;
  gender?: string;
  allergies?: string[];
  dateOfBirth?: string;
}

export interface VisitQueueItem {
  id: string;
  ticketNumber: string;
  status: "WAITING" | "IN_SERVICE" | "COMPLETED";
  chiefComplaint: string;
  createdAt: string;
  patient: PatientInfo;
}

export interface DagStep {
  id: string;
  departmentCode: string;
  departmentName: string;
  floor: number;
  sequenceOrder: number;
  status: string;
  prerequisiteCode?: string;
}

export interface DagEdge {
  from: string;
  to: string;
  type: string;
  reason: string;
}

export interface DagResponse {
  visitId: string;
  ticketNumber: string;
  isAcyclic: boolean;
  isStat: boolean;
  vertices: string[];
  edges: DagEdge[];
  sortedOrder: string[];
  safetyAlerts: string[];
  steps: DagStep[];
}
