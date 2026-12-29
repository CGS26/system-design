"use client";
import { useEffect, useRef, type ReactNode } from "react";

/** A button that opens a small panel beside itself. Closes on Escape, a click elsewhere, or a click on anything marked data-close. */
export function Pop({ label, name, wide, down, quiet, id, children }: { label: ReactNode; /** Read out when the label is only an icon. */ name?: string; wide?: boolean; down?: boolean; quiet?: boolean; /** Lets a shortcut open it. */ id?: string; children: ReactNode }) {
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
    <details ref={ref} id={id} className="sm:relative">
      <summary aria-label={name} title={name} className={`btn btn-sm list-none [&::-webkit-details-marker]:hidden ${quiet ? "btn-quiet" : "btn-soft"}`}>{label}</summary>
      <div onClick={(e) => { if ((e.target as HTMLElement).closest("[data-close]") && ref.current) ref.current.open = false; }}
        className={`absolute left-3 right-3 z-30 max-h-[60vh] overflow-y-auto rounded-xl bg-raised p-4 shadow-xl sm:left-auto sm:right-0 ${down ? "top-full mt-1.5" : "bottom-full mb-2"} ${wide ? "sm:w-96" : "sm:w-64"}`}>{children}</div>
    </details>
  );
}
