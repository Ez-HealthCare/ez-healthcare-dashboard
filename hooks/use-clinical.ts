"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { clinicalService } from "@/services/clinical.service";

export const clinicalActions = clinicalService;

export function useClinicalData<T>(load: () => Promise<T>, pollMs = 5_000, refreshOnFocus = false) {
  const loader = useRef(load);
  const requestId = useRef(0);
  const mounted = useRef(false);
  const pending = useRef(false);
  const hasData = useRef(false);
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string>();
  const run = useCallback(async (background: boolean) => {
    if (background && pending.current) return;
    pending.current = true;
    const id = ++requestId.current;
    // Keep existing data visible during refreshes (stale-while-revalidate) so
    // button actions and focus refreshes do not flash full-page spinners.
    if (!background && !hasData.current) {
      queueMicrotask(() => {
        if (mounted.current && id === requestId.current) setLoading(true);
      });
    }
    try {
      const next = await loader.current();
      if (!mounted.current || id !== requestId.current) return;
      hasData.current = true;
      setData(next);
      setLastUpdatedAt(new Date().toISOString());
      setError("");
    } catch (error) {
      if (!mounted.current || id !== requestId.current) return;
      setError(error instanceof Error ? error.message : "Không thể tải dữ liệu.");
    } finally {
      if (mounted.current && id === requestId.current) {
        pending.current = false;
        setLoading(false);
      }
    }
  }, []);
  const refresh = useCallback(() => run(false), [run]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      pending.current = false;
      requestId.current += 1;
    };
  }, []);

  useEffect(() => {
    loader.current = load;
  }, [load]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void run(true);
    }, pollMs);
    return () => window.clearInterval(timer);
  }, [pollMs, refresh, run]);

  useEffect(() => {
    if (!refreshOnFocus) return;
    let frame: number | undefined;
    const refreshVisible = () => {
      if (document.visibilityState !== "visible" || frame !== undefined) return;
      frame = window.requestAnimationFrame(() => {
        frame = undefined;
        void refresh();
      });
    };
    window.addEventListener("focus", refreshVisible);
    document.addEventListener("visibilitychange", refreshVisible);
    return () => {
      window.removeEventListener("focus", refreshVisible);
      document.removeEventListener("visibilitychange", refreshVisible);
      if (frame !== undefined) window.cancelAnimationFrame(frame);
    };
  }, [refresh, refreshOnFocus]);

  return { data, loading, error, refresh, lastUpdatedAt };
}
