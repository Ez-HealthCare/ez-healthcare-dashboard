"use client";
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useIdentity } from "./use-auth-session";

export function useAdminMutation() {
  const lock = useRef(false);
  const [pending, setPending] = useState(false);
  const isPending = useCallback(() => lock.current, []);
  const guard = useCallback(
    <A extends unknown[]>(work: (...args: A) => Promise<unknown>) =>
      async (...args: A): Promise<void> => {
        if (lock.current) return;
        lock.current = true;
        setPending(true);
        try {
          await work(...args);
        } finally {
          lock.current = false;
          setPending(false);
        }
      },
    []
  );
  return { pending, guard, isPending };
}

const memory = new Map<string, string>();
function subscribe(notify: () => void) {
  window.addEventListener("admin-context", notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener("admin-context", notify);
    window.removeEventListener("storage", notify);
  };
}
// Account-scoped tab-session context. Do not store form drafts or passwords here.
export function useAdminSessionState<T>(key: string, initial?: T | (() => T)) {
  const identity = useIdentity();
  const storageKey = "admin-context:" + identity.id + ":" + key;
  const [fallback] = useState<T>(() =>
    typeof initial === "function" ? (initial as () => T)() : (initial as T)
  );
  const read = useCallback(() => {
    try {
      return sessionStorage.getItem(storageKey) ?? memory.get(storageKey) ?? "";
    } catch {
      return memory.get(storageKey) || "";
    }
  }, [storageKey]);
  const raw = useSyncExternalStore(subscribe, read, () => "");
  const parse = useCallback(
    (text: string): T => {
      try {
        return text ? JSON.parse(text).value : fallback;
      } catch {
        return fallback;
      }
    },
    [fallback]
  );
  const value = useMemo(() => parse(raw), [parse, raw]);
  const setValue = useCallback(
    (next: T | ((previous: T) => T)) => {
      const previous = parse(read());
      const updated = typeof next === "function" ? (next as (v: T) => T)(previous) : next;
      memory.set(storageKey, JSON.stringify({ value: updated }));
      try {
        sessionStorage.setItem(storageKey, JSON.stringify({ value: updated }));
      } catch {
        /* Storage disabled: keep this context ephemeral. */
      }
      window.dispatchEvent(new Event("admin-context"));
    },
    [parse, read, storageKey]
  );
  return [value, setValue] as const;
}
