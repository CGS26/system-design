"use client";
import Link from "next/link";
import { useState } from "react";
import { SUMS, parseAmount, partsOf, type Sum } from "@/lib/sums";

/** One sentence with numbers you can change, and its answer. */
function Line({ sum }: { sum: Sum }) {
  const [text, setText] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(sum.fields).map(([k, f]) => [k, f.start])));
  const values = Object.fromEntries(Object.entries(sum.fields).map(([k, f]) => [k, parseAmount(text[k], f.unit)]));
  const wrong = Object.keys(values).find((k) => values[k] === null);
  const answer = wrong ? { value: "?", note: `Try something like ${sum.fields[wrong].start}` } : sum.run(values as Record<string, number>);
  const changed = Object.entries(sum.fields).some(([k, f]) => text[k] !== f.start);
  return (
    <li className="keep grid items-center gap-x-6 gap-y-1 border-b border-line py-3.5 md:grid-cols-[9.500rem_minmax(0,1fr)_minmax(9rem,auto)]">
      <h3 className="text-[15px]"><Link href={sum.link} className="hover:underline">{sum.title}</Link></h3>
      <p className="num order-3 text-[15px] leading-9 text-mute md:order-none">
        {partsOf(sum.text).map((p, i) => p.field === undefined ? <span key={i}>{p.words}</span> : (
          <input key={i} aria-label={`${sum.title}: ${sum.fields[p.field].label}`} aria-invalid={values[p.field] === null} value={text[p.field]} maxLength={12} autoComplete="off" spellCheck={false}
            onFocus={(e) => e.target.select()} onChange={(e) => setText((t) => ({ ...t, [p.field]: e.target.value }))} style={{ width: `${Math.max(2, text[p.field].length) + 1.8}ch` }}
            className="mx-0.5 h-8 rounded-md bg-raised text-center text-base font-semibold text-ink shadow-[inset_0_0_0_1px_var(--line)] hover:shadow-[inset_0_0_0_1px_var(--mute)] aria-invalid:shadow-[inset_0_0_0_2px_var(--fail)] [@media(pointer:coarse)]:h-10" />
        ))}
        {changed && <button className="link no-print ml-3 text-sm" onClick={() => setText(Object.fromEntries(Object.entries(sum.fields).map(([k, f]) => [k, f.start])))}>Reset</button>}
      </p>
      <p className="md:text-right" aria-live="polite"><span className="num text-2xl font-semibold tracking-tight">{answer.value}</span>{answer.note && <span className="num block text-sm text-mute">{answer.note}</span>}</p>
    </li>
  );
}

export const Sums = ({ ids }: { ids: string[] }) => <ul className="border-t border-line">{SUMS.filter((s) => ids.includes(s.id)).map((s) => <Line key={s.id} sum={s} />)}</ul>;
