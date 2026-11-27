/** Canonical room types. Legacy aliases are display/read compatibility only. */
export const ROOM_TYPE_LABELS: Record<string, string> = {
  RECEPTION: "Khu tiếp nhận",
  TRIAGE: "Khu sàng lọc",
  CONSULTATION: "Phòng khám",
  LABORATORY: "Phòng xét nghiệm",
  EMERGENCY: "Phòng cấp cứu",
};
export const ROOM_TYPE_OPTIONS = Object.entries(ROOM_TYPE_LABELS).map(([value, label]) => ({
  value,
  label,
}));
export function roomTypeLabel(type: string): string {
  return (
    ROOM_TYPE_LABELS[type === "IMAGING" || type === "PARACLINICAL" ? "LABORATORY" : type] ??
    "Chưa xác định"
  );
}
export function isLaboratoryRoom(type: string): boolean {
  return ["LABORATORY", "IMAGING", "PARACLINICAL"].includes(type);
}
