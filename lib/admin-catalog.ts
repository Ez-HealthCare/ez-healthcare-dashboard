import type { AdminDepartmentItem } from "@/services/admin.service";
import type { PointKind, PointStatus, ServicePoint } from "@/services/service-point.service";

function normalizeRoomSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim();
}

export function filterDepartments(
  rooms: AdminDepartmentItem[],
  search: string,
  type?: string,
  status?: string
) {
  const query = normalizeRoomSearch(search);
  return rooms
    .filter(
      (room) =>
        (!type || room.roomType === type) &&
        (!status || room.isActive === (status === "active")) &&
        (!query || normalizeRoomSearch(`${room.code} ${room.name}`).includes(query))
    )
    .sort((a, b) => a.code.localeCompare(b.code, "vi", { numeric: true, sensitivity: "base" }));
}

export function filterServicePoints(
  points: ServicePoint[],
  search: string,
  kind: PointKind | "ALL",
  status: PointStatus | "ALL",
  archived: boolean
) {
  const query = search.toLocaleLowerCase("vi");
  return points.filter(
    (p) =>
      (kind === "ALL" || p.kind === kind) &&
      (archived
        ? p.status === "ARCHIVED"
        : p.status !== "ARCHIVED" && (status === "ALL" || p.status === status)) &&
      `${p.name} ${p.code} ${p.location}`.toLocaleLowerCase("vi").includes(query)
  );
}
