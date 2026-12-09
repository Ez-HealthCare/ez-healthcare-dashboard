import { http } from "@/lib/api/http";
export type PointKind = "RECEPTION" | "TRIAGE";
export type PointStatus = "ACTIVE" | "PAUSED" | "ARCHIVED";
export interface ServicePoint {
  id: string;
  kind: PointKind;
  code: string;
  name: string;
  location: string;
  status: PointStatus;
  archivedAt?: string | null;
}
export interface PointClosureCheck {
  pointId: string;
  code: string;
  kind: PointKind;
  canPause: boolean;
  blockers: string[];
  schedules: { id: string; date: string; type: string }[];
  currentShift: string | null;
  businessDate: string;
  work: { visits: number; tickets: number };
}
export interface NurseShift {
  id: string;
  pointId: string;
  nurseId: string;
  pointName: string;
  nurseName: string;
  code: string;
  location: string;
  shiftDate: string;
  shiftType: string;
  shiftStartsAt: string;
  shiftEndsAt: string;
  hasActivity: boolean;
  acceptingCalls: boolean;
}
export interface NurseDesk {
  id: string;
  name: string;
  code: string;
  location: string;
  shiftDate: string;
  shiftType: string;
  shiftEndsAt: string;
  inShift: boolean;
  acceptingCalls: boolean;
  currentVisitId?: string;
  ticketNumber?: string;
}
const base = "/clinical/";
export const servicePoints = {
  list: () => http.get<ServicePoint[]>(base + "admin/service-points").then((r) => r.data),
  save: (data: Omit<ServicePoint, "id" | "status">, id?: string) =>
    http
      .request({
        url: base + "admin/service-points" + (id ? "/" + id : ""),
        method: id ? "PUT" : "POST",
        data,
      })
      .then((r) => r.data),
  closure: (id: string) =>
    http
      .get<PointClosureCheck>(base + "admin/service-points/" + id + "/closure-check")
      .then((r) => r.data),
  status: (id: string, status: PointStatus, expectedStatus?: PointStatus) =>
    http.patch(base + "admin/service-points/" + id + "/status", { status, expectedStatus }),
  shifts: () => http.get<NurseShift[]>(base + "admin/nurse-shifts").then((r) => r.data),
  assign: (data: { pointId: string; nurseId: string; shiftDate: string; shiftType: string }) =>
    http.post(base + "admin/nurse-shifts", data),
  cancel: (id: string) => http.delete(base + "admin/nurse-shifts/" + id),
  desk: () => http.get<NurseDesk | null>(base + "visits/triage/desk").then((r) => r.data),
  availability: (acceptingCalls: boolean) =>
    http.post(base + "visits/triage/desk/availability", { acceptingCalls }),
};
