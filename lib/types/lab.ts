export interface LabWorkItem {
  serviceCode?: string | null;
  serviceName?: string | null;
  stepId: string;
  visitId: string;
  patientName: string;
  isPriority?: boolean;
  priorityReason?: string | null;
  hallTicketNumber?: string;
  clinicTicketNumber?: string;
  departmentCode: string;
  departmentName: string;
  roomType: string;
  floor?: number;
  sequenceOrder: number;
  status: string;
  createdAt?: string;
  updatedAt?: string;
  workingDiagnosis?: string;
  doctorNotes?: string;
  prerequisiteStepId?: string | null;
  prerequisiteStatus?: string | null;
  canStart: boolean;
  startedAt?: string | null;
  startedBy?: { id: string; name?: string } | null;
  blockedReason?: string | null;
  canSubmitResult: boolean;
}

export interface LabResultInput {
  quantitativeValues?: Record<string, { value: string; unit?: string; referenceRange?: string }>;
  findings?: string;
  isPanicValue: boolean;
  panicAlertDetails?: string;
  dicomImageUrls?: string[];
}

export interface LabSubmitResponse {
  resultId: string;
  stepId: string;
  stepStatus: string;
  remainingDiagnosticSteps: number;
  autoRecallTriggered: boolean;
  approvedAt?: string;
  replayed?: boolean;
  recovered?: boolean;
}

export interface LabStartResponse {
  stepId: string;
  status: string;
  startedAt: string;
  startedById: string;
  replayed: boolean;
}
