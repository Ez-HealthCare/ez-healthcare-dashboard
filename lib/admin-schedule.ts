/** Date-only arithmetic uses UTC, while 'today' is supplied in the hospital timezone. */
export function scheduleDayOffset(day: string, offset: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function scheduleWeekStart(day: string): string {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return scheduleDayOffset(day, -(weekday === 0 ? 6 : weekday - 1));
}

export function scheduleWeekDays(day: string): string[] {
  const start = scheduleWeekStart(day);
  return Array.from({ length: 7 }, (_, index) => scheduleDayOffset(start, index));
}

/** Endpoints use the hospital's fixed UTC+07 business time, independent of host timezone. */
export function isPastAdminShift(day: string | Date, type: string, now = new Date()): boolean {
  const date = day instanceof Date ? day.toISOString().slice(0, 10) : day.slice(0, 10);
  const end = type === "MORNING" ? "11:30" : type === "AFTERNOON" ? "17:00" : undefined;
  if (!end) return true;
  const endAt = Date.parse(date + "T" + end + ":00+07:00");
  return !Number.isFinite(endAt) || now.getTime() >= endAt;
}

/** Display phase is independent from the setting that permits new arrivals. */
export function adminShiftPhase(day: string, type: string, now = new Date()): string {
  const start = type === "MORNING" ? "07:00" : type === "AFTERNOON" ? "13:00" : undefined;
  if (!start) return "Ca không hợp lệ";
  const from = Date.parse(`${day.slice(0, 10)}T${start}:00+07:00`);
  if (!Number.isFinite(from)) return "Ngày không hợp lệ";
  return now.getTime() < from
    ? "Chưa đến ca"
    : isPastAdminShift(day, type, now)
      ? "Đã kết thúc"
      : "Trong ca";
}

/** Compare date-only values against the hospital calendar, never the browser timezone. */
export function isPastAdminDate(day: string, now = new Date()): boolean {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format(now);
  return day < today;
}
