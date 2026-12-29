"use client";
import Link from "next/link";
import { Icon } from "./icons";

/** A first go at the playground: three things to do, ticked off as they happen. */
export function FirstTry({ done, onClose }: { done: [boolean, boolean, boolean]; onClose: () => void }) {
  const steps = ["Drag the traffic up until something turns red", "Fix it with the button in the advice below", "Select any part and take it down"];
  const next = done.indexOf(false);
  return (
    <section aria-label="First try" className="rounded-xl bg-raised p-4">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg">{next < 0 ? "That’s the whole idea" : "Break your first system"}</h2>
        <button aria-label="Hide this guide" onClick={onClose} className="-mr-2 -mt-2 grid size-9 place-items-center rounded-md text-mute hover:text-ink"><Icon name="close" size={16} /></button>
      </div>
      {next < 0 ? (
        <div className="mt-1.5 text-[15px]"><p>Load it, find what gives way, fix it, and check it survives a loss. Every design here works that way.</p><Link href="/playground?challenge=first-thousand" onClick={onClose} className="btn btn-main btn-sm mt-3">Try the first challenge</Link></div>
      ) : (
        <ol className="mt-2.5 space-y-2 text-[15px]">
          {steps.map((s, i) => (
            <li key={s} className={`flex gap-2.5 ${done[i] ? "text-mute" : i === next ? "font-medium" : "text-mute"}`}>
              <span aria-hidden className={`num mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-xs ${done[i] ? "bg-inv text-inv-ink" : i === next ? "bg-load font-semibold text-black" : "shadow-[inset_0_0_0_1.5px_var(--line)]"}`}>{done[i] ? "✓" : i + 1}</span>
              <span>{s}{done[i] && <span className="sr-only">, done</span>}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
