"use client";
import { useId, useState } from "react";

/** A number you type. It applies on Enter or when you leave the field, so half-typed values never reach the simulation. */
export function NumberField({ label, unit, value, min, max, onChange }: { label: string; unit: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const apply = () => {
    if (draft === null) return;
    const v = draft.trim() === "" ? NaN : Number(draft);
    setDraft(null);
    if (Number.isFinite(v) && v !== value) onChange(Math.min(max, Math.max(min, v)));
  };
  return (
    <div className="flex items-center justify-between gap-3">
      <label htmlFor={id} className="min-w-0 text-[15px]">{label}</label>
      <span className="flex shrink-0 items-center gap-2 text-sm text-mute">
        <input id={id} inputMode="decimal" className="field num !w-24 text-right text-ink" value={draft ?? String(value)} aria-describedby={`${id}-u`}
          onChange={(e) => setDraft(e.target.value.replace(/[^\d.]/g, ""))} onBlur={apply}
          onKeyDown={(e) => { if (e.key === "Enter") apply(); else if (e.key === "Escape") setDraft(null); }} />
        <span id={`${id}-u`} className="w-7">{unit}</span>
      </span>
    </div>
  );
}
