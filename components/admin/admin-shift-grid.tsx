"use client";

import { useAdminSessionState } from "@/hooks/use-admin-interaction";
import { Button, DatePicker, Empty, Modal, Select, Skeleton } from "antd";
import dayjs from "dayjs";
import { useEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { scheduleDayOffset, scheduleWeekDays, scheduleWeekStart } from "@/lib/admin-schedule";
import { formatDate } from "@/lib/display-format";
import { AdminPanelHeading } from "./admin-panel-heading";
import { AdminLoadError } from "./admin-load-error";
import styles from "./admin-workspace.module.css";

export interface AdminShift {
  id: string;
  date: string;
  type: string;
  station: string;
  stationLabel: string;
  summary?: string;
  content: ReactNode;
}

export interface AdminShiftStation {
  id: string;
  label: string;
}
const slots = [
  { key: "MORNING", label: "Sáng", time: "07:00 – 11:30" },
  { key: "AFTERNOON", label: "Chiều", time: "13:00 – 17:00" },
];
const weekdays = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"];

export function AdminShiftGrid({
  shifts,
  contextKey = "doctor",
  stations: catalog = [],
  loading,
  error,
  refresh,
}: {
  shifts: AdminShift[];
  contextKey?: string;
  stations?: AdminShiftStation[];
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
}) {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }).format(
    new Date()
  );
  const query = useSearchParams();
  const stationLabel =
    contextKey === "doctor"
      ? "Phòng khám"
      : contextKey === "nurse"
        ? "Bàn sàng lọc"
        : "Quầy tiếp đón";
  const linkedPoint = query.get("tab") === contextKey ? query.get("point") : null;
  const requestedDate = query.get("date");
  const requestedWeek =
    requestedDate &&
    /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) &&
    Number.isFinite(Date.parse(requestedDate))
      ? scheduleWeekStart(requestedDate)
      : scheduleWeekStart(today);
  const [chosenWeek, setWeek] = useAdminSessionState<string | undefined>(
    "schedules.week:" + (query.get("date") || "default")
  );
  const week = chosenWeek ?? requestedWeek;
  const [chosenStation, setStationFilter] = useAdminSessionState<string | null | undefined>(
    "schedules.station:" + contextKey
  );
  const requestedStation =
    linkedPoint || (contextKey === "doctor" ? query.get("department") : null);
  useEffect(() => {
    if (requestedStation) setStationFilter(requestedStation);
  }, [requestedStation, setStationFilter]);
  const stationFilter =
    chosenStation === undefined ? requestedStation || undefined : chosenStation || undefined;
  const [selectedId, setSelectedId] = useState<string>();
  const days = scheduleWeekDays(week);
  const weekShifts = shifts.filter((shift) => shift.date >= days[0] && shift.date <= days[6]);
  const knownStations = new Map(catalog.map((station) => [station.id, station.label]));
  for (const shift of shifts) knownStations.set(shift.station, shift.stationLabel);
  const visibleStations = new Map(catalog.map((station) => [station.id, station.label]));
  for (const shift of weekShifts) visibleStations.set(shift.station, shift.stationLabel);
  if (stationFilter && knownStations.has(stationFilter))
    visibleStations.set(stationFilter, knownStations.get(stationFilter)!);
  const rows = [...visibleStations]
    .filter(([id]) => !stationFilter || id === stationFilter)
    .sort(([left], [right]) => left.localeCompare(right, "vi", { numeric: true }));
  const visibleShifts = weekShifts.filter(
    (shift) => !stationFilter || shift.station === stationFilter
  );
  const cells = new Map<string, AdminShift[]>();
  for (const shift of visibleShifts) {
    const key = `${shift.station}:${shift.date}:${shift.type}`;
    cells.set(key, [...(cells.get(key) ?? []), shift]);
  }
  const otherShifts = visibleShifts.filter(
    (shift) => !slots.some((slot) => slot.key === shift.type)
  );
  const selected = shifts.find((shift) => shift.id === selectedId);
  const range = `${formatDate(days[0])} – ${formatDate(days[6])}`;

  return (
    <section
      className={`${styles.tableCard} ${styles.schedulePanel}`}
      aria-label="Lịch Gantt theo tuần"
    >
      <AdminPanelHeading
        title="Lịch phân công theo tuần"
        meta={
          loading
            ? "Đang tải lịch"
            : error && !shifts.length
              ? "Chưa tải được lịch"
              : `${visibleShifts.length} phân công · ${rows.length} ${stationLabel.toLocaleLowerCase("vi")}`
        }
      />
      <div className={styles.ganttToolbar}>
        <div className={styles.ganttWeekNav} role="group" aria-label="Chuyển tuần">
          <Button aria-label="Tuần trước" onClick={() => setWeek(scheduleDayOffset(week, -7))}>
            Trước
          </Button>
          <Button onClick={() => setWeek(scheduleWeekStart(today))}>Hôm nay</Button>
          <Button aria-label="Tuần sau" onClick={() => setWeek(scheduleDayOffset(week, 7))}>
            Sau
          </Button>
          <Button aria-label="Làm mới lịch" onClick={() => void refresh()}>
            Làm mới
          </Button>
        </div>
        <label className={styles.ganttDateLabel}>
          Tuần có ngày
          <DatePicker
            aria-label="Tuần có ngày"
            value={dayjs(week)}
            allowClear={false}
            format="DD/MM/YYYY"
            onChange={(value) => {
              if (value) setWeek(scheduleWeekStart(value.format("YYYY-MM-DD")));
            }}
          />
        </label>
        <label className={styles.ganttFilterLabel}>
          {stationLabel}
          <Select
            className={styles.ganttStationFilter}
            aria-label={`Lọc ${stationLabel.toLocaleLowerCase("vi")}`}
            placeholder={`Tất cả ${stationLabel.toLocaleLowerCase("vi")}`}
            value={stationFilter}
            allowClear
            onChange={(value) => {
              setStationFilter(value ?? null);
              const params = new URLSearchParams(window.location.search);
              params.set("tab", contextKey);
              params.delete("department");
              if (value) params.set("point", value);
              else params.delete("point");
              window.history.replaceState(
                null,
                "",
                window.location.pathname + "?" + params.toString()
              );
            }}
            options={[...knownStations]
              .sort(([a], [b]) => a.localeCompare(b, "vi", { numeric: true }))
              .map(([value, label]) => ({ value, label }))}
          />
        </label>
      </div>
      {error && <AdminLoadError error={error} refresh={refresh} />}
      {loading ? (
        <Skeleton active aria-label="Đang tải lịch trực" />
      ) : (
        <>
          {!visibleShifts.length && !error && (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="Tuần này chưa có phân công phù hợp. Dùng nút phân ca ở đầu trang để thêm lịch."
            />
          )}
          {rows.length > 0 && (!error || shifts.length > 0) && (
            <>
              <div
                className={styles.ganttViewport}
                tabIndex={0}
                role="region"
                aria-label={`Lịch phân công từ ${range}`}
              >
                <table className={styles.ganttTable}>
                  <caption className={styles.ganttCaption}>
                    Lịch tuần {range}, mỗi ngày gồm ca sáng và ca chiều.
                  </caption>
                  <colgroup>
                    <col className={styles.ganttStationColumn} />
                    {days.flatMap((day) => slots.map((slot) => <col key={`${day}-${slot.key}`} />))}
                  </colgroup>
                  <thead>
                    <tr>
                      <th className={styles.ganttStation} scope="col" rowSpan={2}>
                        {stationLabel}
                      </th>
                      {days.map((day) => (
                        <th key={day} scope="colgroup" colSpan={2} data-today={day === today}>
                          <span>{weekdays[new Date(`${day}T00:00:00Z`).getUTCDay()]}</span>
                          <time dateTime={day} aria-current={day === today ? "date" : undefined}>
                            {formatDate(day).slice(0, 5)}
                          </time>
                        </th>
                      ))}
                    </tr>
                    <tr>
                      {days.flatMap((day) =>
                        slots.map((slot) => (
                          <th
                            key={`${day}-${slot.key}`}
                            scope="col"
                            data-today={day === today}
                            title={slot.time}
                          >
                            {slot.label}
                          </th>
                        ))
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(([id, label]) => (
                      <tr key={id}>
                        <th className={styles.ganttStation} scope="row">
                          {label}
                        </th>
                        {days.flatMap((day) =>
                          slots.map((slot) => {
                            const assignments = cells.get(`${id}:${day}:${slot.key}`) ?? [];
                            return (
                              <td
                                key={`${day}-${slot.key}`}
                                data-today={day === today}
                                data-day={day}
                                data-shift={slot.key}
                                aria-label={`${formatDate(day)}, ca ${slot.label.toLowerCase()}, ${assignments.length} phân công`}
                              >
                                {assignments.map((shift) => (
                                  <button
                                    type="button"
                                    key={shift.id}
                                    className={styles.ganttBar}
                                    data-shift={shift.type}
                                    onClick={() => setSelectedId(shift.id)}
                                    title={`${shift.summary || "Xem phân công"} · ${formatDate(day)} · ${slot.time}`}
                                    aria-label={`Xem ${shift.summary || "phân công"}, ${label}, ${formatDate(day)}, ca ${slot.label.toLowerCase()}`}
                                  >
                                    <span>{shift.summary || "Xem phân công"}</span>
                                  </button>
                                ))}
                              </td>
                            );
                          })
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className={styles.ganttLegend}>
                <span>
                  <i data-shift="MORNING" />
                  Sáng · 07:00 – 11:30
                </span>
                <span>
                  <i data-shift="AFTERNOON" />
                  Chiều · 13:00 – 17:00
                </span>
                <span>Ô trống: chưa phân công</span>
              </div>
            </>
          )}
          {otherShifts.length > 0 && (
            <div className={styles.ganttOther}>
              <h3>Phân công ngoài hai khung ca</h3>
              {otherShifts.map((shift) => (
                <Button key={shift.id} onClick={() => setSelectedId(shift.id)}>
                  {formatDate(shift.date)} · {shift.type} · {shift.summary || shift.stationLabel}
                </Button>
              ))}
            </div>
          )}
        </>
      )}
      <Modal
        centered
        className={styles.dialog}
        width={560}
        open={!!selected}
        title="Chi tiết phân công"
        onCancel={() => setSelectedId(undefined)}
        footer={<Button onClick={() => setSelectedId(undefined)}>Đóng</Button>}
        destroyOnHidden
      >
        {selected && (
          <div className={styles.ganttDetail}>
            <dl>
              <div>
                <dt>{stationLabel}</dt>
                <dd>{selected.stationLabel}</dd>
              </div>
              <div>
                <dt>Ngày trực</dt>
                <dd>{formatDate(selected.date)}</dd>
              </div>
              <div>
                <dt>Ca trực</dt>
                <dd>
                  {slots.find((slot) => slot.key === selected.type)?.label || selected.type} ·{" "}
                  {slots.find((slot) => slot.key === selected.type)?.time || ""}
                </dd>
              </div>
            </dl>
            {selected.content}
          </div>
        )}
      </Modal>
    </section>
  );
}
