import type { Department } from "@/lib/types/clinical";
import { AVAILABLE_ORDERS } from "@/lib/constants/doctor";

export function availableLaboratoryOrders(departments: readonly Department[]) {
  return departments
    .filter((room) => room.roomType === "LABORATORY" && room.isActive !== false && !room.archivedAt)
    .flatMap((room) =>
      (room.diagnosticServices
        ? room.diagnosticServices
        : [{ code: room.code, name: room.name }]
      ).map((service) => ({
        code: service.code,
        name: service.name,
        roomCode: room.code,
        roomName: room.name,
        floor: room.floor,
        // A room-level preparation label may not apply to every service.
        badge:
          room.diagnosticServices !== undefined
            ? undefined
            : AVAILABLE_ORDERS.find((order) => order.code === room.code)?.badge,
      }))
    );
}
