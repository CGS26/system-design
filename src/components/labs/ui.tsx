"use client";
import type { ReactNode } from "react";

export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-[15px]">{label}</legend>
      <div className="flex flex-wrap gap-1 rounded-lg bg-sunk p-1">
        {options.map(([v, text]) => (
          <button key={v} aria-pressed={v === value} onClick={() => onChange(v)} className={`min-h-9 grow rounded-md px-3 text-[15px] ${v === value ? "bg-raised font-semibold" : "text-mute hover:text-ink"}`}>{text}</button>
        ))}
      </div>
    </fieldset>
  );
}

export function Panel({ stage, controls }: { stage: ReactNode; controls: ReactNode }) {
  return (
    <div className="wide my-8 grid overflow-hidden rounded-xl bg-panel md:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 p-5 sm:p-7">{stage}</div>
      <div className="space-y-5 border-t border-line p-5 sm:p-6 md:border-l md:border-t-0">{controls}</div>
    </div>
  );
}

export function Bar({ label, value, text, max = 1, tone = "ink" }: { label: string; value: number; text: string; max?: number; tone?: "ink" | "load" | "fail" | "mute" }) {
  return (
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)_4.5rem] items-center gap-3 text-[15px]">
      <span className="truncate">{label}</span>
      <span className="h-3 rounded-sm bg-sunk"><span className="block h-full rounded-sm" style={{ width: `${Math.min(100, (value / (max || 1)) * 100)}%`, background: `var(--${tone})` }} /></span>
      <span className="num text-right font-medium">{text}</span>
    </div>
  );
}

export const Big = ({ children, note }: { children: ReactNode; note: ReactNode }) => (
  <p aria-live="polite" className="mb-5"><span className="num block text-4xl font-semibold tracking-tight">{children}</span><span className="text-mute">{note}</span></p>
);

/** Names colours by showing them, since ink is black in one theme and white in the other. */
export const Legend = ({ items }: { items: readonly (readonly [string, string])[] }) => (
  <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-mute">
    {items.map(([text, color]) => <span key={text} className="flex items-center gap-2"><span aria-hidden className={`size-3 shrink-0 rounded-sm ${color === "hatch" ? "hatch" : ""}`} style={color === "hatch" ? undefined : { background: `var(--${color})` }} />{text}</span>)}
  </p>
);
