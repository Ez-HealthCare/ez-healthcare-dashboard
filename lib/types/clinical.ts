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
  freeTextSymptomsVerified?: boolean;
  chiefComplaint: string;
  symptomCodes: string[];
  noCurrentSymptoms: boolean;
  symptomOnset?: string;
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
  triageDesk?: { name: string; code: string; location: string } | null;
  triageStartedAt: string | null;
  patientEditable: boolean;
  nurseEditable: boolean;
}
export interface KeywordReview {
  version: string;
  token: string;
  required: boolean;
  status: "SUGGESTION_AVAILABLE" | "REVIEW_REQUIRED" | "INSUFFICIENT_DATA";
  candidates: Array<{ code: string; name: string }>;
  reviewReasons: string[];
  evidence: Array<{
    ruleId: string;
    finding: string;
    label: string;
    alias: string;
    field: "chiefComplaint" | "patientNote";
    originalClause: string;
    assertion: "AFFIRMED" | "NEGATED" | "VERIFY";
    departmentCode: string | null;
    department: { code: string; name: string } | null;
    source: "PATIENT" | "NURSE";
    revision: number;
    kind: string;
  }>;
}

export interface TriageRecommendation {
  keywordReview?: KeywordReview;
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
  receptionDeskCode?: string | null;
  verificationStartedAt?: string | null;
  triageStartedAt?: string | null;
  triageDesk?: { name: string; code: string; location: string } | null;
  stageEta?: {
    waitingAhead?: number;
    reason?: "CLOSED" | "NO_DESK" | "DELAYED" | "SHIFT_LIMIT";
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
  profileComplete?: boolean;
  isPregnant?: boolean;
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
  isPregnant?: boolean;
  name: string;
  dateOfBirth: string;
  gender: string;
  phone: string;
  nationalId: string;
  insuranceCardNumber?: string;
  allergies: string[];
}

export interface ReceptionVisit {
  receptionDeskCode?: string | null;
  verificationStartedAt?: string | null;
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
    isPregnant?: boolean;
    gender?: string;
  };
  chiefComplaint?: string;
  symptomOnset?: string;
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
  acceptingNewPatients?: boolean;
  departmentCode: string;
  departmentName: string;
  queueLength: number;
  queue: ClinicQueueItem[];
}

export interface Department {
  diagnosticServices?: Array<{ code: string; name: string }>;
  id: string;
  code: string;
  name: string;
  roomType: string;
  floor?: number;
  isActive?: boolean;
  archivedAt?: string | null;
}

export interface ReceptionPatient {
  id: string;
  name: string;
  role: string;
  dateOfBirth?: string;
  nationalId?: string;
  insuranceCardNumber?: string;
}

export interface NotificationItem {
  metadata?: { level?: "info" | "call" | "warning" | "action"; eventKey?: string } | null;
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
  isPregnant?: boolean;
  freeTextSymptomsVerified?: boolean;
  patientNote?: string;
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
