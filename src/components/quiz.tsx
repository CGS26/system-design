"use client";
import { useState } from "react";

export interface Question { q: string; options: { text: string; right: boolean }[]; why: string }

export function Quiz({ questions }: { questions: Question[] }) {
  return (
    <section className="wide my-10 rounded-xl bg-panel p-5 sm:p-7" aria-label="Check yourself">
      <h2 className="!m-0 !mb-5 text-xl">Check yourself</h2>
      <div className="space-y-9">{questions.map((q) => <One key={q.q} {...q} />)}</div>
    </section>
  );
}

function One({ q, options, why }: Question) {
  const [pick, setPick] = useState<number | null>(null);
  const right = pick !== null && options[pick].right;
  return (
    <fieldset>
      <legend className="mb-3 max-w-[60ch] text-lg font-medium leading-snug">{q}</legend>
      <div className="space-y-2">
        {options.map((o, i) => {
          const show = pick !== null && (o.right || i === pick);
          return (
            <button key={o.text} aria-pressed={i === pick} onClick={() => setPick(i)}
              className={`flex min-h-12 w-full items-center justify-between gap-4 rounded-lg bg-raised px-4 py-2.5 text-left text-base ${show ? (o.right ? "shadow-[inset_0_0_0_2px_var(--good)]" : "shadow-[inset_0_0_0_2px_var(--fail)]") : "shadow-[inset_0_0_0_1px_var(--line)] hover:bg-bg"}`}>
              {o.text}{show && <span className={`shrink-0 text-sm font-semibold ${o.right ? "text-good" : "text-fail"}`}>{o.right ? "Right" : "Not this"}</span>}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className={pick === null ? "sr-only" : "mt-3 max-w-[65ch] text-base"}>{pick !== null && <><strong>{right ? "Yes." : "Not quite."}</strong> {why}</>}</p>
    </fieldset>
  );
}
