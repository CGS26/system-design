"use client";
import { useCallback, useSyncExternalStore } from "react";

/** Small localStorage-backed state shared across components and tabs. */
const cache = new Map<string, { raw: string | null; value: unknown }>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function subscribe(l: () => void) {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", l);
  };
}

function read<T>(key: string, fallback: T): T {
  let raw: string | null = null;
  try { raw = localStorage.getItem(key); } catch { /* storage blocked */ }
  const hit = cache.get(key);
  if (hit && hit.raw === raw) return hit.value as T;
  // With storage blocked, keep the in-memory value rather than losing it.
  if (hit && raw === null && hit.raw === "memory") return hit.value as T;
  let value = fallback;
  try { if (raw !== null) value = JSON.parse(raw) as T; } catch { /* corrupt entry */ }
  cache.set(key, { raw, value });
  return value;
}

export function useStored<T>(key: string, fallback: T): [T, (next: T | ((v: T) => T)) => void] {
  const k = `loadbearing:${key}`;
  const value = useSyncExternalStore(subscribe, () => read(k, fallback), () => fallback);
  const set = useCallback((next: T | ((v: T) => T)) => {
    const v = typeof next === "function" ? (next as (v: T) => T)(read(k, fallback)) : next;
    const raw = JSON.stringify(v);
    try {
      localStorage.setItem(k, raw);
      cache.set(k, { raw, value: v });
    } catch { cache.set(k, { raw: "memory", value: v }); }
    emit();
    // fallback is only a default, so callers may pass a literal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);
  return [value, set];
}

export const EMPTY: string[] = [];
export const useDone = () => useStored<string[]>("done", EMPTY);
