import { PATIENT_NAVIGATION, ROUTES } from "@/lib/constants/routes";
import { DOCTOR_LEGACY_SECTIONS } from "@/lib/doctor-navigation";

export const WORKSPACES = {
  patient: {
    label: "Bệnh nhân",
    path: ROUTES.PATIENT,
    description: "Theo dõi lượt khám và hồ sơ của bạn.",
    navigation: PATIENT_NAVIGATION,
  },
  receptionist: {
    label: "Lễ tân",
    path: ROUTES.RECEPTIONIST,
    description: "Tiếp nhận hành chính, xác minh hồ sơ và điều phối hàng đợi tại quầy.",
    navigation: [
      ["", "Bàn làm việc tiếp nhận"],
      ["records", "Tra cứu hồ sơ"],
    ],
  },
  nurse: {
    label: "Điều dưỡng",
    path: ROUTES.NURSE,
    description: "Ghi nhận dấu hiệu sinh tồn, sàng lọc nguy cơ và điều phối lâm sàng trước khám.",
    navigation: [
      ["", "Bàn làm việc"],
      ["history", "Lịch sử sàng lọc"],
      ["records", "Tra cứu hồ sơ"],
    ],
  },
  doctor: {
    label: "Bác sĩ",
    path: ROUTES.DOCTOR,
    description: "Hàng đợi và bàn khám. Hồ sơ bệnh nhân sẽ nằm trong ngữ cảnh lượt khám được chọn.",
    navigation: [
      ["", "Bàn khám"],
      ["results", "Kết quả CLS"],
      ["history", "Lịch sử khám bệnh"],
    ],
  },
  admin: {
    label: "Quản trị viên",
    path: ROUTES.ADMIN,
    description: "Quản lý tài khoản, danh mục, lịch trực, báo cáo thống kê và cấu hình hệ thống.",
    navigation: [
      ["", "Tổng quan"],
      ["users", "Tài khoản"],
      ["departments", "Khoa / Phòng"],
      ["schedules", "Lịch trực"],
      ["analytics", "Báo cáo & Phân tích"],
      ["audit-logs", "Nhật ký hoạt động"],
      ["settings", "Cấu hình"],
    ],
  },
  lab: {
    label: "Kỹ thuật viên cận lâm sàng",
    path: ROUTES.LAB,
    description: "Tiếp nhận chỉ định và trả kết quả cận lâm sàng.",
    navigation: [
      ["", "Bàn thực hiện"],
      ["results", "Kết quả đã trả"],
    ],
  },
} as const;

export type Workspace = keyof typeof WORKSPACES;

export function isWorkspace(value: string): value is Workspace {
  return Object.hasOwn(WORKSPACES, value);
}

export function workspaceForRole(role: string): Workspace | undefined {
  switch (role) {
    case "PATIENT":
      return "patient";
    case "NURSE":
      return "nurse";
    case "RECEPTIONIST":
      return "receptionist";
    case "DOCTOR":
      return "doctor";
    case "LAB_TECHNICIAN":
      return "lab";
    case "ADMIN":
      return "admin";
    default:
      return undefined;
  }
}

export function canAccessWorkspace(role: string, workspace: Workspace): boolean {
  return workspaceForRole(role) === workspace;
}

export function isWorkspaceSection(workspace: Workspace, section: string): boolean {
  return (
    WORKSPACES[workspace].navigation.some(([key]) => key === section) ||
    (workspace === "doctor" && DOCTOR_LEGACY_SECTIONS.includes(section))
  );
}
