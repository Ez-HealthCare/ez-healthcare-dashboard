import type { Department } from "@/lib/types/clinical";
import { AVAILABLE_ORDERS } from "@/lib/constants/doctor";

export function availableLaboratoryOrders(departments: readonly Department[]) {
  return departments
    .filter((room) => room.roomType === "LABORATORY" && room.isActive !== false && !room.archivedAt)
    .map((room) => ({
      code: room.code,
      name: room.name,
      floor: room.floor,
      badge: AVAILABLE_ORDERS.find((order) => order.code === room.code)?.badge,
    }));
}
