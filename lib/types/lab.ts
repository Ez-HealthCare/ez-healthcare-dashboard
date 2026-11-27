export interface LabWorkItem {
  stepId: string;
  visitId: string;
  patientName: string;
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
}
