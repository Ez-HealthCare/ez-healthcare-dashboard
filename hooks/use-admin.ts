"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { adminErrorText } from "@/lib/admin-error";
import { adminService } from "@/services/admin.service";

export const adminActions = adminService;
export const ADMIN_LIST_PAGINATION = { pageSize: 10, showSizeChanger: false };

export function useAdminData<T>(load: () => Promise<T>, pollMs = 15_000, queryKey = "") {
  const loader = useRef({ load, queryKey });
  const request = useRef({ sequence: 0 });
  const inFlight = useRef<{ key: string; id: number; promise: Promise<void> } | undefined>(
    undefined
  );
  const [fetchingKey, setFetchingKey] = useState<string>();
  const [result, setResult] = useState<{
    key: string;
    data?: T;
    error: string;
    updatedAt?: string;
  }>();
  useEffect(() => {
    loader.current = { load, queryKey };
  }, [load, queryKey]);
  const refresh = useCallback(async () => {
    const { load, queryKey } = loader.current;
    if (inFlight.current?.key === queryKey) return inFlight.current.promise;
    const id = ++request.current.sequence;
    const promise = (async () => {
      await Promise.resolve();
      if (id !== request.current.sequence) return;
      setFetchingKey(queryKey);
      try {
        const data = await load();
        if (id === request.current.sequence)
          setResult({ key: queryKey, data, error: "", updatedAt: new Date().toISOString() });
      } catch (error) {
        if (id === request.current.sequence)
          setResult((previous) => ({
            key: queryKey,
            data: previous?.key === queryKey ? previous.data : undefined,
            error: adminReadError(error),
            updatedAt: previous?.key === queryKey ? previous.updatedAt : undefined,
          }));
      } finally {
        if (id === request.current.sequence) setFetchingKey(undefined);
        if (inFlight.current?.id === id) inFlight.current = undefined;
      }
    })();
    inFlight.current = { key: queryKey, id, promise };
    return promise;
  }, []);
  useEffect(() => {
    const active = request.current;
    void refresh();
    const timer =
      pollMs > 0
        ? window.setInterval(() => {
            if (document.visibilityState === "visible") void refresh();
          }, pollMs)
        : undefined;
    return () => {
      active.sequence++;
      inFlight.current = undefined;
      window.clearInterval(timer);
    };
  }, [pollMs, queryKey, refresh]);
  const current = result?.key === queryKey ? result : undefined;
  const isFetching = !current || fetchingKey === queryKey;
  return {
    data: current?.data,
    loading: isFetching,
    initialLoading: !current,
    refreshing: fetchingKey === queryKey && !!current?.data,
    error: current?.error ?? "",
    updatedAt: current?.updatedAt,
    refresh,
  };
}

function adminReadError(error: unknown) {
  return adminErrorText(error, "Chưa tải được dữ liệu mới. Vui lòng thử lại.");
}

export type {
  StaffProfileInput,
  AdminUserItem,
  AdminUsersResponse,
  AdminStats,
  AdminDepartmentItem,
  AdminScheduleItem,
  ReportSummary,
  DepartmentReportItem,
  EtaPerformanceReport,
  TriageRiskReport,
  AuditLogItem,
  AuditLogsResponse,
  SystemConfigItem,
  TriageRuleItem,
  ReceptionShiftItem,
} from "@/services/admin.service";

export type { DiagnosticInput, DiagnosticItem } from "@/services/admin.service";
