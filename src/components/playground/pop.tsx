"use client";
import { useEffect, useRef, type ReactNode } from "react";

/** A button that opens a small panel above itself. Closes on Escape, a click elsewhere, or a click on anything marked data-close. */
export function Pop({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const away = (e: Event) => { if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false; };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !ref.current?.open) return;
      ref.current.open = false;
      ref.current.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, []);
  return (
    <details ref={ref} className="sm:relative">
      <summary className="btn btn-soft btn-sm list-none [&::-webkit-details-marker]:hidden">{label}</summary>
      <div onClick={(e) => { if ((e.target as HTMLElement).closest("[data-close]") && ref.current) ref.current.open = false; }}
        className={`absolute bottom-full left-3 right-3 z-20 mb-2 max-h-[60vh] overflow-y-auto rounded-xl bg-raised p-4 shadow-xl sm:left-0 sm:right-auto ${wide ? "sm:w-96" : "sm:w-72"}`}>{children}</div>
    </details>
  );
}
