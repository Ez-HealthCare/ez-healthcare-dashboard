"use client";
import { useSearchParams } from "next/navigation";
import { useAdminSessionState } from "./use-admin-interaction";
export function useAdminRouteTab<T extends string>(key: string, allowed: readonly T[], initial: T) {
  const query = useSearchParams();
  const [stored, setStored] = useAdminSessionState<T>(key, initial);
  const requested = query.get("tab");
  const tab = allowed.includes(requested as T)
    ? (requested as T)
    : allowed.includes(stored)
      ? stored
      : initial;
  const change = (next: T) => {
    if (!allowed.includes(next)) return;
    setStored(next);
    const params = new URLSearchParams(window.location.search);
    params.set("tab", next);
    params.delete("point");
    window.history.replaceState(null, "", window.location.pathname + "?" + params.toString());
  };
  return [tab, change] as const;
}
